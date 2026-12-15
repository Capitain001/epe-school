// Commandes d'accès aux bases SQLite locales (voir `crates/local-sqlite`).
use std::sync::Arc;

use local_sqlite::{LocalSqlite, SqlRow, SqlStatement};
use tauri::async_runtime::spawn_blocking;
use tauri::State;

pub struct LocalDatabases(pub Arc<LocalSqlite>);

#[tauri::command]
pub async fn query_local_database(
    state: State<'_, LocalDatabases>,
    database: String,
    statement: SqlStatement,
) -> Result<Vec<SqlRow>, String> {
    let store = state.0.clone();
    spawn_blocking(move || store.query(&database, &statement))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn run_local_transaction(
    state: State<'_, LocalDatabases>,
    database: String,
    statements: Vec<SqlStatement>,
) -> Result<(), String> {
    let store = state.0.clone();
    spawn_blocking(move || store.run_in_transaction(&database, &statements))
        .await
        .map_err(|e| e.to_string())?
}
