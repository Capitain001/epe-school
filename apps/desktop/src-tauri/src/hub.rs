// Commandes natives du hub : découverte des hubs du réseau local et hub embarqué sur cet appareil
// (sidecar Next.js standalone + runtime, supervisé par `lan-host`).
use std::path::PathBuf;
use std::sync::{Arc, Mutex as StdMutex};

use lan_discovery::addr::is_pairable;
use lan_discovery::beacon::{bind_listener, run_listener, DiscoveredHub, BEACON_PORT, HUB_TTL};
use lan_host::{identity, pick_port, strip_verbatim, HostConfig, HostState, HubHost, DEFAULT_PORT};
use serde::Serialize;
use tauri::async_runtime::{self, JoinHandle, Mutex};
use tauri::{AppHandle, Emitter, Manager, State};

struct RunningHub {
    host: HubHost,
    hub_id: String,
}

#[derive(Default)]
pub struct HubRuntime {
    hub: Mutex<Option<RunningHub>>,
    discovery: Mutex<Option<JoinHandle<()>>>,
    seen: Arc<StdMutex<Vec<DiscoveredHub>>>,
}

/// Hub lancé sur cet appareil, tel que vu par l'interface.
#[derive(Serialize, Clone)]
pub struct LocalHub {
    url: String,
    port: u16,
    hub_id: String,
}

#[derive(Serialize, Clone)]
#[serde(tag = "state", rename_all = "lowercase")]
enum HubStateEvent {
    Starting,
    Ready { port: u16 },
    Crashed,
    Stopped,
}

fn event_of(state: &HostState) -> HubStateEvent {
    match state {
        HostState::Starting => HubStateEvent::Starting,
        HostState::Ready { port } => HubStateEvent::Ready { port: *port },
        HostState::Crashed { .. } => HubStateEvent::Crashed,
        HostState::Stopped => HubStateEvent::Stopped,
    }
}

fn local_hub(port: u16, hub_id: &str) -> LocalHub {
    LocalHub { url: format!("http://127.0.0.1:{port}"), port, hub_id: hub_id.to_string() }
}

// ── Découverte ─────────────────────────────────────────────────────────────

/// Écoute les balises du réseau local ; chaque changement est émis (`hubs-changed`). Idempotent.
#[tauri::command]
pub async fn discover_start(app: AppHandle, state: State<'_, HubRuntime>) -> Result<(), String> {
    let mut discovery = state.discovery.lock().await;
    if discovery.is_some() {
        return Ok(());
    }
    let socket = bind_listener(BEACON_PORT)
        .await
        .map_err(|e| format!("Écoute du réseau impossible : {e}"))?;
    let seen = state.seen.clone();
    let handle = async_runtime::spawn(run_listener(socket, is_pairable, HUB_TTL, move |list| {
        let _ = app.emit("hubs-changed", &list);
        *seen.lock().unwrap() = list;
    }));
    *discovery = Some(handle);
    Ok(())
}

#[tauri::command]
pub async fn discover_stop(state: State<'_, HubRuntime>) -> Result<(), String> {
    if let Some(handle) = state.discovery.lock().await.take() {
        handle.abort();
    }
    state.seen.lock().unwrap().clear();
    Ok(())
}

#[tauri::command]
pub fn discovered_hubs(state: State<'_, HubRuntime>) -> Vec<DiscoveredHub> {
    state.seen.lock().unwrap().clone()
}

// ── Hub sur cet appareil ───────────────────────────────────────────────────

/// Dossier du hub embarqué : `EPE_HUB_DIR`, sinon (dev) `src-tauri/resources/hub` s'il est préparé,
/// sinon les ressources de l'application installée.
fn hub_dir(app: &AppHandle) -> Result<PathBuf, String> {
    if let Ok(dir) = std::env::var("EPE_HUB_DIR") {
        return Ok(PathBuf::from(dir));
    }
    #[cfg(debug_assertions)]
    {
        let dev = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/hub");
        if dev.join("apps/web/server.js").exists() {
            return Ok(dev);
        }
    }
    let resources = app.path().resource_dir().map_err(|e| e.to_string())?;
    Ok(strip_verbatim(&resources).join("hub"))
}

fn build_config(app: &AppHandle, name: String) -> Result<(HostConfig, String), String> {
    let dir = hub_dir(app)?;
    let runtime = dir.join(if cfg!(windows) { "node.exe" } else { "node" });
    let standalone = dir.join("apps/web");
    if !runtime.exists() || !standalone.join("server.js").exists() {
        return Err("Serveur de l'école non préparé : lancer « bun run hub:prepare » dans apps/desktop".into());
    }

    let base = strip_verbatim(&app.path().app_data_dir().map_err(|e| e.to_string())?).join("hub");
    let identity = identity::load_or_create(&base).map_err(|e| format!("Identité du serveur : {e}"))?;
    let data_dir = base.join("data");
    std::fs::create_dir_all(&data_dir).map_err(|e| e.to_string())?;
    let port = pick_port(DEFAULT_PORT).map_err(|e| e.to_string())?;

    let mut cfg = HostConfig::next_standalone(runtime, standalone, data_dir, identity.hub_id.clone(), name, port);
    let mut extra_env = vec![
        ("BETTER_AUTH_SECRET".into(), identity.secret),
        ("BETTER_AUTH_URL".into(), format!("http://127.0.0.1:{port}")),
        ("NEXT_TELEMETRY_DISABLED".into(), "1".into()),
    ];
    // En `tauri:dev`, la webview charge `http://localhost:1420` : Better Auth et CORS doivent l'accepter.
    let dev_origins = if cfg!(debug_assertions) {
        "http://localhost:1420,http://127.0.0.1:1420"
    } else {
        ""
    };
    let custom_origins = std::env::var("RPC_ALLOWED_ORIGINS").unwrap_or_default();
    let allowed_origins = [dev_origins, custom_origins.as_str()]
        .into_iter()
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join(",");
    if !allowed_origins.is_empty() {
        extra_env.push(("RPC_ALLOWED_ORIGINS".into(), allowed_origins));
    }
    cfg.extra_env = extra_env;
    cfg.log_path = Some(base.join("hub.log"));
    Ok((cfg, identity.hub_id))
}

/// Démarre le hub de cet appareil (s'il ne tourne pas déjà), attend qu'il réponde et rend son
/// adresse locale. L'état est aussi émis (`hub-state`).
#[tauri::command]
pub async fn start_hub(
    app: AppHandle,
    state: State<'_, HubRuntime>,
    name: Option<String>,
) -> Result<LocalHub, String> {
    let mut slot = state.hub.lock().await;
    if slot.is_none() {
        let name = name.filter(|n| !n.trim().is_empty()).unwrap_or_else(|| "Serveur de l'école".into());
        let (cfg, hub_id) = build_config(&app, name)?;
        let host = HubHost::start(cfg);

        let mut events = host.subscribe();
        let emitter = app.clone();
        async_runtime::spawn(async move {
            while events.changed().await.is_ok() {
                let _ = emitter.emit("hub-state", event_of(&events.borrow_and_update().clone()));
            }
        });
        *slot = Some(RunningHub { host, hub_id });
    }

    let running = slot.as_ref().expect("hub présent");
    let hub_id = running.hub_id.clone();
    let mut rx = running.host.subscribe();
    let outcome = loop {
        match rx.borrow_and_update().clone() {
            HostState::Ready { port } => break Ok(port),
            HostState::Crashed { .. } => break Err("Le serveur de l'école n'a pas pu démarrer (voir hub.log)".to_string()),
            HostState::Stopped => break Err("Le serveur de l'école est arrêté".to_string()),
            HostState::Starting => {}
        }
        if rx.changed().await.is_err() {
            break Err("Le serveur de l'école est arrêté".to_string());
        }
    };

    match outcome {
        Ok(port) => Ok(local_hub(port, &hub_id)),
        Err(message) => {
            // Un démarrage raté ne reste pas en boucle de redémarrage derrière une erreur affichée
            if let Some(failed) = slot.take() {
                failed.host.stop().await;
            }
            Err(message)
        }
    }
}

#[tauri::command]
pub async fn stop_hub(state: State<'_, HubRuntime>) -> Result<(), String> {
    if let Some(running) = state.hub.lock().await.take() {
        running.host.stop().await;
    }
    Ok(())
}

#[tauri::command]
pub async fn hub_status(state: State<'_, HubRuntime>) -> Result<Option<LocalHub>, String> {
    let slot = state.hub.lock().await;
    Ok(slot.as_ref().and_then(|r| match r.host.state() {
        HostState::Ready { port } => Some(local_hub(port, &r.hub_id)),
        _ => None,
    }))
}

/// À la fermeture de l'application : arrête le sidecar (sinon il resterait orphelin, port et base pris).
pub fn shutdown(app: &AppHandle) {
    let state = app.state::<HubRuntime>();
    async_runtime::block_on(async {
        if let Some(running) = state.hub.lock().await.take() {
            running.host.stop().await;
        }
        if let Some(handle) = state.discovery.lock().await.take() {
            handle.abort();
        }
    });
}
