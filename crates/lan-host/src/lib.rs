//! Hôte du hub école : lance le sidecar (build Next.js `standalone` + runtime embarqué),
//! le surveille (redémarrage avec délai croissant) et n'annonce la balise LAN que tant
//! qu'il répond. Un hub mort n'est jamais annoncé.

mod config;
mod host;
pub mod identity;

pub use config::{next_backoff, pick_port, strip_verbatim, HostConfig, DEFAULT_PORT};
pub use host::{HostState, HubHost};
