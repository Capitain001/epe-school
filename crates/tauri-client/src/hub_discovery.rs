// Découverte des hubs du réseau local (balise UDP de `lan-discovery`).
use std::sync::{Arc, Mutex as StdMutex};

use lan_discovery::addr::is_pairable;
use lan_discovery::beacon::{bind_listener, run_listener, DiscoveredHub, BEACON_PORT, HUB_TTL};
use tauri::async_runtime::{self, JoinHandle, Mutex};
use tauri::{AppHandle, Emitter, State};

#[derive(Default)]
pub struct HubDiscovery {
    listener: Mutex<Option<JoinHandle<()>>>,
    seen: Arc<StdMutex<Vec<DiscoveredHub>>>,
}

/// Écoute les balises du réseau local ; chaque changement est émis (`hubs-changed`). Idempotent.
#[tauri::command]
pub async fn discover_start(app: AppHandle, state: State<'_, HubDiscovery>) -> Result<(), String> {
    let mut listener = state.listener.lock().await;
    if listener.is_some() {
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
    *listener = Some(handle);
    Ok(())
}

#[tauri::command]
pub async fn discover_stop(state: State<'_, HubDiscovery>) -> Result<(), String> {
    if let Some(handle) = state.listener.lock().await.take() {
        handle.abort();
    }
    state.seen.lock().unwrap().clear();
    Ok(())
}

#[tauri::command]
pub fn discovered_hubs(state: State<'_, HubDiscovery>) -> Vec<DiscoveredHub> {
    state.seen.lock().unwrap().clone()
}
