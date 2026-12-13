//! Identité persistante d'un hub : identifiant (annoncé sur le LAN) et secret Better Auth.
//! Générés une fois, puis relus à chaque démarrage : changer le secret déconnecterait tout le monde.

use std::fs;
use std::io;
use std::path::Path;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Identity {
    /// 32 caractères hexadécimaux (≤ 64, limite de la balise).
    pub hub_id: String,
    /// 64 caractères hexadécimaux, à passer en `BETTER_AUTH_SECRET`.
    pub secret: String,
}

fn random_hex(bytes: usize) -> io::Result<String> {
    let mut buf = vec![0u8; bytes];
    getrandom::getrandom(&mut buf).map_err(io::Error::from)?;
    Ok(buf.iter().map(|b| format!("{b:02x}")).collect())
}

fn read_or_create(path: &Path, bytes: usize, secret: bool) -> io::Result<String> {
    if let Ok(existing) = fs::read_to_string(path) {
        let value = existing.trim();
        if !value.is_empty() {
            return Ok(value.to_string());
        }
    }
    let value = random_hex(bytes)?;
    fs::write(path, &value)?;
    #[cfg(unix)]
    if secret {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(path, fs::Permissions::from_mode(0o600))?;
    }
    #[cfg(not(unix))]
    let _ = secret;
    Ok(value)
}

/// Lit l'identité dans `dir` (`hub-id`, `hub-secret`) ou la crée.
pub fn load_or_create(dir: &Path) -> io::Result<Identity> {
    fs::create_dir_all(dir)?;
    Ok(Identity {
        hub_id: read_or_create(&dir.join("hub-id"), 16, false)?,
        secret: read_or_create(&dir.join("hub-secret"), 32, true)?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir() -> std::path::PathBuf {
        std::env::temp_dir().join(format!("epe-identity-{}", random_hex(8).unwrap()))
    }

    #[test]
    fn creates_then_reloads_the_same_identity() {
        let dir = temp_dir();
        let a = load_or_create(&dir).unwrap();
        assert_eq!(a.hub_id.len(), 32);
        assert_eq!(a.secret.len(), 64);
        assert_ne!(a.hub_id, a.secret[..32]);
        assert_eq!(load_or_create(&dir).unwrap(), a);
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn regenerates_an_empty_file() {
        let dir = temp_dir();
        let a = load_or_create(&dir).unwrap();
        fs::write(dir.join("hub-id"), "  \n").unwrap();
        let b = load_or_create(&dir).unwrap();
        assert_eq!(b.hub_id.len(), 32);
        assert_ne!(b.hub_id, a.hub_id);
        assert_eq!(b.secret, a.secret);
        let _ = fs::remove_dir_all(dir);
    }
}
