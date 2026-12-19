// Jeton Bearer dans le coffre du système (Gestionnaire d'identification Windows, Trousseau macOS,
// Secret Service Linux). Android n'est pas pris en charge par ce mode de `keyring`.
use keyring::{Entry, Error};
use tauri::async_runtime::spawn_blocking;
use tauri::AppHandle;

const ACCOUNT: &str = "session-token";
const LOCAL_DB_KEY_ACCOUNT: &str = "local-db-key";

/// Charge ou génère une clé aléatoire 256 bits (64 hex) dans le coffre OS pour SQLCipher (D15).
/// Jamais dérivée du mot de passe utilisateur.
pub fn load_or_create_local_db_key(service: &str) -> Result<String, String> {
    let entry = Entry::new(service, LOCAL_DB_KEY_ACCOUNT)
        .map_err(|e| format!("Coffre du système (clé locale) : {e}"))?;
    match entry.get_password() {
        Ok(key) if key.len() == 64 && key.bytes().all(|b| b.is_ascii_hexdigit()) => Ok(key),
        Ok(_) => Err("Coffre du système : clé de base locale corrompue".into()),
        Err(Error::NoEntry) => {
            let mut bytes = [0u8; 32];
            getrandom::getrandom(&mut bytes).map_err(|e| format!("Génération clé locale : {e}"))?;
            let hex: String = bytes.iter().map(|b| format!("{b:02x}")).collect();
            entry
                .set_password(&hex)
                .map_err(|e| format!("Coffre du système (enregistrement clé locale) : {e}"))?;
            Ok(hex)
        }
        Err(e) => Err(format!("Coffre du système (clé locale) : {e}")),
    }
}

/// Les accès au coffre sont bloquants : ils sortent du fil de l'interface.
/// Une entrée par application (son identifiant) : les deux applications installées sur le même
/// poste ne s'écrasent pas leur jeton.
async fn with_token_entry<T: Send + 'static>(
    app: AppHandle,
    action: impl FnOnce(Entry) -> Result<T, Error> + Send + 'static,
) -> Result<T, String> {
    let service = app.config().identifier.clone();
    spawn_blocking(move || Entry::new(&service, ACCOUNT).and_then(action))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| format!("Coffre du système : {e}"))
}

#[tauri::command]
pub async fn save_session_token(app: AppHandle, token: String) -> Result<(), String> {
    with_token_entry(app, move |entry| entry.set_password(&token)).await
}

#[tauri::command]
pub async fn load_session_token(app: AppHandle) -> Result<Option<String>, String> {
    with_token_entry(app, |entry| match entry.get_password() {
        Ok(token) => Ok(Some(token)),
        Err(Error::NoEntry) => Ok(None),
        Err(e) => Err(e),
    })
    .await
}

#[tauri::command]
pub async fn delete_session_token(app: AppHandle) -> Result<(), String> {
    with_token_entry(app, |entry| match entry.delete_credential() {
        Ok(()) | Err(Error::NoEntry) => Ok(()),
        Err(e) => Err(e),
    })
    .await
}
