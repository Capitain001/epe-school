// Le backend reste Next.js (hub ou cloud) : ce binaire n'embarque que la webview et des
// plugins. Les commandes natives (découverte LAN, stockage sécurisé) viendront des crates/.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("erreur au lancement de l'application");
}
