use std::fs::OpenOptions;
use std::process::Stdio;
use std::time::{Duration, Instant};

use lan_discovery::beacon::{beacon_targets, run_announcer, Beacon, ANNOUNCE_INTERVAL, BEACON_PORT};
use lan_discovery::local_ifaces;
use tokio::net::TcpStream;
use tokio::process::{Child, Command};
use tokio::sync::watch;
use tokio::task::JoinHandle;

use crate::config::{next_backoff, HostConfig};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum HostState {
    Starting,
    /// Le sidecar répond sur ce port ; la balise est annoncée si `announce`.
    Ready { port: u16 },
    /// Le sidecar est tombé (ou n'a pas pu démarrer) ; redémarrage prévu après `restart_in`.
    Crashed { code: Option<i32>, restart_in: Duration },
    Stopped,
}

/// Hub en cours d'exécution. Abandonner la valeur (ou `stop`) arrête le sidecar.
pub struct HubHost {
    state: watch::Receiver<HostState>,
    task: Option<JoinHandle<()>>,
}

impl HubHost {
    pub fn start(cfg: HostConfig) -> Self {
        let (tx, rx) = watch::channel(HostState::Starting);
        let task = tokio::spawn(supervise(cfg, tx));
        Self { state: rx, task: Some(task) }
    }

    pub fn state(&self) -> HostState {
        self.state.borrow().clone()
    }

    pub fn subscribe(&self) -> watch::Receiver<HostState> {
        self.state.clone()
    }

    /// Arrête le sidecar et la balise.
    pub async fn stop(mut self) {
        if let Some(task) = self.task.take() {
            task.abort();
            let _ = task.await;
        }
    }
}

impl Drop for HubHost {
    fn drop(&mut self) {
        // Le sidecar est tué avec la tâche (`kill_on_drop`)
        if let Some(task) = &self.task {
            task.abort();
        }
    }
}

fn spawn_sidecar(cfg: &HostConfig) -> std::io::Result<Child> {
    let mut cmd = Command::new(&cfg.runtime);
    cmd.args(&cfg.args).envs(cfg.env()).stdin(Stdio::null()).kill_on_drop(true);
    if let Some(dir) = &cfg.cwd {
        cmd.current_dir(dir);
    }
    match &cfg.log_path {
        Some(path) => {
            if let Some(parent) = path.parent() {
                let _ = std::fs::create_dir_all(parent);
            }
            let out = OpenOptions::new().create(true).append(true).open(path)?;
            cmd.stderr(Stdio::from(out.try_clone()?)).stdout(Stdio::from(out));
        }
        None => {
            cmd.stdout(Stdio::null()).stderr(Stdio::null());
        }
    }
    #[cfg(windows)]
    cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    cmd.spawn()
}

/// Attend que le port accepte une connexion locale.
async fn wait_ready(port: u16, timeout: Duration) -> bool {
    let deadline = Instant::now() + timeout;
    loop {
        if TcpStream::connect(("127.0.0.1", port)).await.is_ok() {
            return true;
        }
        if Instant::now() >= deadline {
            return false;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
}

fn spawn_announcer(cfg: &HostConfig) -> JoinHandle<()> {
    let beacon = Beacon::new(cfg.hub_id.clone(), cfg.name.clone(), cfg.port);
    tokio::spawn(run_announcer(
        || beacon_targets(&local_ifaces(), BEACON_PORT),
        beacon,
        ANNOUNCE_INTERVAL,
    ))
}

async fn supervise(cfg: HostConfig, tx: watch::Sender<HostState>) {
    let mut delay = cfg.initial_backoff;
    loop {
        let _ = tx.send(HostState::Starting);
        let started = Instant::now();
        let mut code = None;

        if let Ok(mut child) = spawn_sidecar(&cfg) {
            tokio::select! {
                status = child.wait() => {
                    code = status.ok().and_then(|s| s.code());
                }
                ready = wait_ready(cfg.port, cfg.ready_timeout) => {
                    if ready {
                        let _ = tx.send(HostState::Ready { port: cfg.port });
                        let announcer = cfg.announce.then(|| spawn_announcer(&cfg));
                        code = child.wait().await.ok().and_then(|s| s.code());
                        if let Some(a) = announcer {
                            a.abort();
                        }
                    } else {
                        let _ = child.kill().await;
                    }
                }
            }
        }

        delay = next_backoff(delay, started.elapsed(), cfg.initial_backoff, cfg.max_backoff);
        let _ = tx.send(HostState::Crashed { code, restart_in: delay });
        tokio::time::sleep(delay).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::ffi::OsString;
    use tokio::net::TcpListener;

    /// Faux sidecar : ce même binaire de test relancé sur `helper_server`.
    /// `HELPER_MODE` = `serve` (écoute sur PORT) ou `exit` (quitte avec le code 3).
    #[test]
    fn helper_server() {
        let Ok(mode) = std::env::var("HELPER_MODE") else { return };
        if mode == "exit" {
            std::process::exit(3);
        }
        let port: u16 = std::env::var("PORT").unwrap().parse().unwrap();
        let _l = std::net::TcpListener::bind(("127.0.0.1", port)).unwrap();
        std::thread::sleep(Duration::from_secs(30));
    }

    fn cfg(mode: &str, port: u16) -> HostConfig {
        let mut c = HostConfig::next_standalone(
            std::env::current_exe().unwrap(),
            ".",
            std::env::temp_dir(),
            "hub-test",
            "Hub test",
            port,
        );
        c.args = ["host::tests::helper_server", "--exact", "--nocapture"].map(OsString::from).to_vec();
        c.cwd = None;
        c.announce = false;
        c.ready_timeout = Duration::from_secs(10);
        c.initial_backoff = Duration::from_millis(100);
        c.max_backoff = Duration::from_millis(400);
        c.extra_env.push(("HELPER_MODE".into(), mode.into()));
        c
    }

    async fn free_port() -> u16 {
        TcpListener::bind("127.0.0.1:0").await.unwrap().local_addr().unwrap().port()
    }

    async fn until(rx: &mut watch::Receiver<HostState>, f: impl Fn(&HostState) -> bool) -> HostState {
        tokio::time::timeout(Duration::from_secs(15), async {
            loop {
                let s = rx.borrow_and_update().clone();
                if f(&s) {
                    return s;
                }
                rx.changed().await.unwrap();
            }
        })
        .await
        .expect("état attendu non atteint")
    }

    #[tokio::test]
    async fn becomes_ready_when_port_answers() {
        let port = free_port().await;
        let host = HubHost::start(cfg("serve", port));
        let mut rx = host.subscribe();
        let s = until(&mut rx, |s| matches!(s, HostState::Ready { .. })).await;
        assert_eq!(s, HostState::Ready { port });
        host.stop().await;
    }

    #[tokio::test]
    async fn restarts_with_growing_delay_after_crash() {
        let port = free_port().await;
        let host = HubHost::start(cfg("exit", port));
        let mut rx = host.subscribe();
        let first = until(&mut rx, |s| matches!(s, HostState::Crashed { .. })).await;
        assert!(matches!(first, HostState::Crashed { code: Some(3), .. }));
        // Le superviseur relance : on repasse par Starting puis on retombe
        until(&mut rx, |s| *s == HostState::Starting).await;
        let second = until(&mut rx, |s| matches!(s, HostState::Crashed { .. })).await;
        if let (HostState::Crashed { restart_in: a, .. }, HostState::Crashed { restart_in: b, .. }) = (first, second) {
            assert!(b > a);
        }
        host.stop().await;
    }

    #[tokio::test]
    async fn missing_runtime_is_reported_as_crash() {
        let mut c = cfg("serve", free_port().await);
        c.runtime = "/introuvable/runtime".into();
        let host = HubHost::start(c);
        let mut rx = host.subscribe();
        let s = until(&mut rx, |s| matches!(s, HostState::Crashed { .. })).await;
        assert!(matches!(s, HostState::Crashed { code: None, .. }));
        host.stop().await;
    }

    #[tokio::test]
    async fn not_ready_in_time_kills_and_restarts() {
        let mut c = cfg("serve", free_port().await);
        c.args = ["--list"].map(OsString::from).to_vec(); // ne sert aucun port avant la fin
        c.ready_timeout = Duration::from_millis(300);
        c.extra_env.clear();
        let host = HubHost::start(c);
        let mut rx = host.subscribe();
        until(&mut rx, |s| matches!(s, HostState::Crashed { .. })).await;
        host.stop().await;
    }
}
