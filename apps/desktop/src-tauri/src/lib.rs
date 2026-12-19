// Le backend reste Next.js : cet appareil en héberge un (hub embarqué, voir hub.rs) ou se connecte
// à un hub du réseau local / au cloud. Le jeton est gardé dans le coffre du système (crates/tauri-client).
mod hub;

use tauri::{AppHandle, Emitter, Manager};
use tauri_client::{hub_discovery, session_token};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_opener::OpenerExt;

/// Ouvre une URL http(s) dans le navigateur système (utilisé pour l'inscription Web).
#[tauri::command]
fn open_external_url(app: AppHandle, url: String) -> Result<(), String> {
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return Err("URL non autorisée".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

fn focus_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            focus_main_window(app);
        }))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .manage(hub::HubRuntime::default())
        .manage(hub_discovery::HubDiscovery::default())
        .setup(|app| {
            // Enregistre le schéma `epe-school://` (utile notamment en dev sous Windows/Linux).
            let _ = app.deep_link().register_all();

            let handle = app.handle().clone();
            app.deep_link().on_open_url(move |event| {
                focus_main_window(&handle);
                for url in event.urls() {
                    let _ = handle.emit("auth-deep-link", url.to_string());
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            hub_discovery::discover_start,
            hub_discovery::discover_stop,
            hub_discovery::discovered_hubs,
            hub::start_hub,
            hub::stop_hub,
            hub::hub_status,
            open_external_url,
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
