// Application enseignant : cliente d'un hub (jamais serveur). Appel saisi dans la base SQLite de
// l'appareil (local_database.rs), envoyé au hub dès qu'il est joignable.
mod local_database;

use std::sync::Arc;

use local_sqlite::LocalSqlite;
use tauri::Manager;
use tauri_client::{hub_discovery, session_token};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .manage(hub_discovery::HubDiscovery::default())
        .setup(|app| {
            let directory = app.path().app_data_dir()?.join("local");
            let key_hex = session_token::load_or_create_local_db_key(&app.config().identifier)
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;
            let store = LocalSqlite::new(directory, key_hex)
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;
            app.manage(local_database::LocalDatabases(Arc::new(store)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            hub_discovery::discover_start,
            hub_discovery::discover_stop,
            hub_discovery::discovered_hubs,
            local_database::query_local_database,
            local_database::run_local_transaction,
            session_token::save_session_token,
            session_token::load_session_token,
            session_token::delete_session_token,
        ])
        .run(tauri::generate_context!())
        .expect("erreur au lancement de l'application");
}
