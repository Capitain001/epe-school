// Le backend reste Next.js : cet appareil en héberge un (hub embarqué, voir hub.rs) ou se connecte
// à un hub du réseau local / au cloud. Le jeton est gardé dans le coffre du système (crates/tauri-client).
mod hub;

use tauri_client::{hub_discovery, session_token};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .manage(hub::HubRuntime::default())
        .manage(hub_discovery::HubDiscovery::default())
        .invoke_handler(tauri::generate_handler![
            hub_discovery::discover_start,
            hub_discovery::discover_stop,
            hub_discovery::discovered_hubs,
            hub::start_hub,
            hub::stop_hub,
            hub::hub_status,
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
