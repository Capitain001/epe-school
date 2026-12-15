// Jeton Bearer dans le coffre du système (Gestionnaire d'identification Windows, Trousseau macOS,
// Secret Service Linux). Android n'est pas pris en charge par ce mode de `keyring`.
use keyring::{Entry, Error};
use tauri::async_runtime::spawn_blocking;
use tauri::AppHandle;

const ACCOUNT: &str = "session-token";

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
