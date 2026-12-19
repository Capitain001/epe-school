//! Bases SQLite locales des clients : une par (utilisateur, école), ouverte à la demande.
//! Le schéma et les requêtes restent côté TypeScript (`packages/local-db`).

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;

use rusqlite::types::{Value as SqlValue, ValueRef};
use rusqlite::{params_from_iter, Connection};
use serde::Deserialize;
use serde_json::{Map, Number, Value};

#[derive(Debug, Deserialize)]
pub struct SqlStatement {
    pub sql: String,
    #[serde(default)]
    pub values: Vec<Value>,
}

pub type SqlRow = Map<String, Value>;

pub struct LocalSqlite {
    directory: PathBuf,
    key_hex: String,
    connections: Mutex<HashMap<String, Connection>>,
}

impl LocalSqlite {
    /// Ouvre un magasin SQLCipher chiffré avec une clé aléatoire de 256 bits (64 caractères hex, D15).
    /// Aucun repli en clair : une clé invalide est refusée explicitement.
    pub fn new(directory: PathBuf, key_hex: String) -> Result<Self, String> {
        if !is_valid_key_hex(&key_hex) {
            return Err("Base locale : clé de chiffrement 256 bits invalide".into());
        }
        Ok(Self { directory, key_hex, connections: Mutex::default() })
    }

    pub fn query(&self, database: &str, statement: &SqlStatement) -> Result<Vec<SqlRow>, String> {
        self.with_connection(database, |connection| query_rows(connection, statement))
    }

    /// Tout passe ou rien ne passe.
    pub fn run_in_transaction(&self, database: &str, statements: &[SqlStatement]) -> Result<(), String> {
        self.with_connection(database, |connection| {
            let transaction = connection.transaction().map_err(to_message)?;
            for statement in statements {
                let values = to_sql_values(&statement.values)?;
                transaction
                    .execute(&statement.sql, params_from_iter(values))
                    .map_err(to_message)?;
            }
            transaction.commit().map_err(to_message)
        })
    }

    fn with_connection<T>(
        &self,
        database: &str,
        action: impl FnOnce(&mut Connection) -> Result<T, String>,
    ) -> Result<T, String> {
        if !is_valid_database_name(database) {
            return Err("Nom de base invalide".into());
        }
        let mut connections = self.connections.lock().map_err(|_| "Base locale indisponible".to_string())?;
        if !connections.contains_key(database) {
            connections.insert(database.to_string(), self.open(database)?);
        }
        action(connections.get_mut(database).expect("connexion ouverte"))
    }

    fn open(&self, database: &str) -> Result<Connection, String> {
        std::fs::create_dir_all(&self.directory).map_err(|e| e.to_string())?;
        let connection = Connection::open(self.directory.join(format!("{database}.sqlite"))).map_err(to_message)?;
        connection.busy_timeout(Duration::from_secs(5)).map_err(to_message)?;
        // D15 : clé brute 256 bits via SQLCipher ; la lecture de sqlite_master échoue immédiatement
        // si la clé est mauvaise, sans jamais écraser le fichier existant.
        connection
            .execute_batch(&format!("PRAGMA key = \"x'{}'\";", self.key_hex))
            .map_err(to_message)?;
        connection
            .query_row("SELECT count(*) FROM sqlite_master", [], |_| Ok(()))
            .map_err(|_| "Base locale : clé de chiffrement invalide ou base corrompue".to_string())?;
        Ok(connection)
    }
}

pub fn is_valid_key_hex(key: &str) -> bool {
    key.len() == 64 && key.bytes().all(|b| b.is_ascii_hexdigit())
}

/// Le nom vient de l'interface : il ne doit jamais pouvoir sortir du dossier des bases.
pub fn is_valid_database_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 128
        && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
}

fn to_message(error: rusqlite::Error) -> String {
    format!("Base locale : {error}")
}

fn to_sql_values(values: &[Value]) -> Result<Vec<SqlValue>, String> {
    values
        .iter()
        .map(|value| match value {
            Value::Null => Ok(SqlValue::Null),
            Value::String(text) => Ok(SqlValue::Text(text.clone())),
            Value::Number(number) => number
                .as_i64()
                .map(SqlValue::Integer)
                .or_else(|| number.as_f64().map(SqlValue::Real))
                .ok_or_else(|| "Nombre hors limites".to_string()),
            _ => Err("Type de valeur non pris en charge".to_string()),
        })
        .collect()
}

fn query_rows(connection: &Connection, statement: &SqlStatement) -> Result<Vec<SqlRow>, String> {
    let mut prepared = connection.prepare(&statement.sql).map_err(to_message)?;
    let columns: Vec<String> = prepared.column_names().into_iter().map(String::from).collect();
    let values = to_sql_values(&statement.values)?;
    let mut rows = prepared.query(params_from_iter(values)).map_err(to_message)?;
    let mut result = Vec::new();
    while let Some(row) = rows.next().map_err(to_message)? {
        let mut object = Map::new();
        for (index, column) in columns.iter().enumerate() {
            let value = match row.get_ref(index).map_err(to_message)? {
                ValueRef::Null => Value::Null,
                ValueRef::Integer(n) => Value::from(n),
                ValueRef::Real(n) => Number::from_f64(n).map_or(Value::Null, Value::Number),
                ValueRef::Text(text) => Value::String(String::from_utf8_lossy(text).into_owned()),
                ValueRef::Blob(_) => return Err("Colonne binaire non prise en charge".into()),
            };
            object.insert(column.clone(), value);
        }
        result.push(object);
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn statement(sql: &str, values: &[Value]) -> SqlStatement {
        SqlStatement { sql: sql.into(), values: values.to_vec() }
    }

    const TEST_KEY: &str = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const WRONG_KEY: &str = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";

    fn temporary_store(label: &str) -> LocalSqlite {
        let directory = std::env::temp_dir().join(format!("local-sqlite-{label}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&directory);
        LocalSqlite::new(directory, TEST_KEY.into()).unwrap()
    }

    #[test]
    fn writes_and_reads_typed_values() {
        let store = temporary_store("types");
        store
            .run_in_transaction("epe_a", &[
                statement("CREATE TABLE t (a TEXT, b INTEGER, c TEXT)", &[]),
                statement("INSERT INTO t VALUES (?, ?, ?)", &[json!("x"), json!(3), Value::Null]),
            ])
            .unwrap();
        let rows = store.query("epe_a", &statement("SELECT * FROM t", &[])).unwrap();
        assert_eq!(Value::Object(rows[0].clone()), json!({"a": "x", "b": 3, "c": null}));
    }

    #[test]
    fn failed_transaction_leaves_nothing() {
        let store = temporary_store("rollback");
        store.run_in_transaction("epe_a", &[statement("CREATE TABLE t (a TEXT NOT NULL)", &[])]).unwrap();
        let result = store.run_in_transaction("epe_a", &[
            statement("INSERT INTO t VALUES (?)", &[json!("x")]),
            statement("INSERT INTO t VALUES (?)", &[Value::Null]),
        ]);
        assert!(result.is_err());
        assert!(store.query("epe_a", &statement("SELECT * FROM t", &[])).unwrap().is_empty());
    }

    #[test]
    fn databases_are_isolated_and_names_checked() {
        let store = temporary_store("names");
        store.run_in_transaction("epe_a", &[statement("CREATE TABLE t (a)", &[])]).unwrap();
        assert!(store.query("epe_b", &statement("SELECT * FROM t", &[])).is_err());
        for name in ["", "../x", "a/b", "a\\b", "a.b"] {
            assert!(!is_valid_database_name(name), "{name}");
        }
    }

    #[test]
    fn database_is_encrypted_and_rejects_wrong_key_without_overwriting() {
        let directory = std::env::temp_dir().join(format!("local-sqlite-cipher-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&directory);

        {
            let store = LocalSqlite::new(directory.clone(), TEST_KEY.into()).unwrap();
            store
                .run_in_transaction("secret_db", &[
                    statement("CREATE TABLE notes (val TEXT)", &[]),
                    statement("INSERT INTO notes VALUES (?)", &[json!("confidentiel")]),
                ])
                .unwrap();
        }

        // Le fichier sur disque ne commence pas par l'en-tête SQLite en clair
        let raw = std::fs::read(directory.join("secret_db.sqlite")).unwrap();
        assert!(!raw.starts_with(b"SQLite format 3\0"));

        // Mauvaise clé refusée explicitement
        let wrong = LocalSqlite::new(directory.clone(), WRONG_KEY.into()).unwrap();
        assert!(wrong.query("secret_db", &statement("SELECT * FROM notes", &[])).is_err());

        // La base n'a pas été écrasée : la bonne clé relit toujours les données
        let reopened = LocalSqlite::new(directory.clone(), TEST_KEY.into()).unwrap();
        let rows = reopened.query("secret_db", &statement("SELECT val FROM notes", &[])).unwrap();
        assert_eq!(Value::Object(rows[0].clone()), json!({"val": "confidentiel"}));
    }
}
