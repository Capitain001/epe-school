use std::ffi::OsString;
use std::net::TcpListener;
use std::path::PathBuf;
use std::time::Duration;

/// Port HTTP préféré du hub. Un autre port est pris s'il est occupé (`pick_port`).
pub const DEFAULT_PORT: u16 = 3210;

/// Durée de marche stable après laquelle le délai de redémarrage repart du minimum.
pub const STABLE_RUN: Duration = Duration::from_secs(60);

#[derive(Clone, Debug)]
pub struct HostConfig {
    /// Binaire runtime embarqué (Node ou bun).
    pub runtime: PathBuf,
    /// Arguments passés au runtime (en général le `server.js` du build standalone).
    pub args: Vec<OsString>,
    /// Dossier de travail (racine du build standalone).
    pub cwd: Option<PathBuf>,
    /// Dossier des données PGlite (`PGLITE_DATA_DIR`).
    pub data_dir: PathBuf,
    /// Port HTTP d'écoute du sidecar.
    pub port: u16,
    /// Identifiant stable du hub (annoncé dans la balise).
    pub hub_id: String,
    /// Nom affiché du hub.
    pub name: String,
    /// Variables d'environnement supplémentaires (BETTER_AUTH_SECRET, RPC_ALLOWED_ORIGINS…).
    pub extra_env: Vec<(String, String)>,
    /// Fichier de journal (stdout + stderr du sidecar). Sans lui, la sortie est ignorée.
    pub log_path: Option<PathBuf>,
    /// Annonce la balise UDP une fois le hub prêt.
    pub announce: bool,
    /// Attente maximale du premier accès au port avant de considérer le démarrage raté.
    pub ready_timeout: Duration,
    pub initial_backoff: Duration,
    pub max_backoff: Duration,
}

impl HostConfig {
    /// Configuration pour un build Next.js `standalone` : `runtime server.js` dans `standalone_dir`.
    pub fn next_standalone(
        runtime: impl Into<PathBuf>,
        standalone_dir: impl Into<PathBuf>,
        data_dir: impl Into<PathBuf>,
        hub_id: impl Into<String>,
        name: impl Into<String>,
        port: u16,
    ) -> Self {
        let dir: PathBuf = standalone_dir.into();
        Self {
            runtime: runtime.into(),
            args: vec![dir.join("server.js").into_os_string()],
            cwd: Some(dir),
            data_dir: data_dir.into(),
            port,
            hub_id: hub_id.into(),
            name: name.into(),
            extra_env: Vec::new(),
            log_path: None,
            announce: true,
            ready_timeout: Duration::from_secs(60),
            initial_backoff: Duration::from_secs(1),
            max_backoff: Duration::from_secs(30),
        }
    }

    /// Environnement du sidecar : le hub écoute sur toutes les interfaces, base PGlite.
    pub(crate) fn env(&self) -> Vec<(String, String)> {
        let mut env = vec![
            ("NODE_ENV".to_string(), "production".to_string()),
            ("PORT".to_string(), self.port.to_string()),
            ("HOSTNAME".to_string(), "0.0.0.0".to_string()),
            ("DB_DRIVER".to_string(), "pglite".to_string()),
            (
                "PGLITE_DATA_DIR".to_string(),
                self.data_dir.to_string_lossy().into_owned(),
            ),
        ];
        env.extend(self.extra_env.iter().cloned());
        env
    }
}

/// Délai avant le prochain redémarrage : double jusqu'à `max`, repart de `initial` si le
/// sidecar a tourné de façon stable avant de tomber.
pub fn next_backoff(prev: Duration, ran_for: Duration, initial: Duration, max: Duration) -> Duration {
    if ran_for >= STABLE_RUN {
        initial
    } else {
        (prev * 2).clamp(initial, max)
    }
}

/// Retire le préfixe `\\?\` des chemins Windows : Node et certains outils le gèrent mal.
pub fn strip_verbatim(path: &std::path::Path) -> PathBuf {
    match path.to_str().and_then(|p| p.strip_prefix(r"\\?\")) {
        Some(rest) if !rest.starts_with("UNC\\") => PathBuf::from(rest),
        _ => path.to_path_buf(),
    }
}

/// Port libre : `preferred` s'il l'est, sinon un port attribué par le système.
pub fn pick_port(preferred: u16) -> std::io::Result<u16> {
    if TcpListener::bind(("0.0.0.0", preferred)).is_ok() {
        return Ok(preferred);
    }
    Ok(TcpListener::bind(("0.0.0.0", 0))?.local_addr()?.port())
}

#[cfg(test)]
mod tests {
    use super::*;

    const S: Duration = Duration::from_secs(1);

    #[test]
    fn backoff_doubles_then_caps() {
        let max = Duration::from_secs(30);
        let mut d = S;
        let mut seen = vec![];
        for _ in 0..7 {
            d = next_backoff(d, Duration::from_secs(2), S, max);
            seen.push(d.as_secs());
        }
        assert_eq!(seen, vec![2, 4, 8, 16, 30, 30, 30]);
    }

    #[test]
    fn backoff_resets_after_stable_run() {
        assert_eq!(next_backoff(Duration::from_secs(30), STABLE_RUN, S, Duration::from_secs(30)), S);
    }

    #[test]
    fn strip_verbatim_only_touches_drive_paths() {
        use std::path::Path;
        assert_eq!(strip_verbatim(Path::new(r"\\?\C:\app\hub")), PathBuf::from(r"C:\app\hub"));
        assert_eq!(strip_verbatim(Path::new(r"\\?\UNC\srv\share")), PathBuf::from(r"\\?\UNC\srv\share"));
        assert_eq!(strip_verbatim(Path::new("/usr/lib/hub")), PathBuf::from("/usr/lib/hub"));
    }

    #[test]
    fn pick_port_falls_back_when_taken() {
        let held = TcpListener::bind(("0.0.0.0", 0)).unwrap();
        let taken = held.local_addr().unwrap().port();
        let got = pick_port(taken).unwrap();
        assert_ne!(got, taken);
        assert_eq!(pick_port(got).unwrap(), got);
    }

    #[test]
    fn env_forces_pglite_and_lan_binding() {
        let mut c = HostConfig::next_standalone("node", "/s", "/d", "h", "n", 4000);
        c.extra_env.push(("X".into(), "1".into()));
        let env = c.env();
        let get = |k: &str| env.iter().find(|(a, _)| a == k).map(|(_, v)| v.as_str());
        assert_eq!(get("DB_DRIVER"), Some("pglite"));
        assert_eq!(get("HOSTNAME"), Some("0.0.0.0"));
        assert_eq!(get("PORT"), Some("4000"));
        assert_eq!(get("X"), Some("1"));
    }
}
