// Le backend reste Next.js : cet appareil en héberge un (hub embarqué, voir hub.rs) ou se connecte
// à un hub du réseau local / au cloud. Le jeton est gardé dans le coffre du système (session_token.rs).
mod hub;
mod local_database;
mod session_token;

use std::sync::Arc;

use local_sqlite::LocalSqlite;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .manage(hub::HubRuntime::default())
        .setup(|app| {
            let directory = app.path().app_data_dir()?.join("local");
            app.manage(local_database::LocalDatabases(Arc::new(LocalSqlite::new(directory))));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            hub::discover_start,
            hub::discover_stop,
            hub::discovered_hubs,
            hub::start_hub,
            hub::stop_hub,
            hub::hub_status,
            local_database::query_local_database,
            local_database::run_local_transaction,
            session_token::save_session_token,
            session_token::load_session_token,
            session_token::delete_session_token,
        ])
        .build(tauri::generate_context!())
        .expect("erreur au lancement de l'application");

    app.run(|handle, event| {
        if let tauri::RunEvent::Exit = event {
            hub::shutdown(handle);
        }
    });
}
