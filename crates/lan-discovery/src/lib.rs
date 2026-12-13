//! Découverte du hub école sur le réseau local.
//!
//! Le hub annonce une balise UDP ; les clients l'écoutent et se connectent à l'adresse
//! source du datagramme. La balise ne donne accès à rien : l'authentification reste celle
//! du hub (jeton Better Auth).

pub mod addr;
pub mod beacon;


use beacon::NetIface;

/// Interfaces IPv4 réelles de l'appareil, avec leur masque (pour `beacon_targets`).
pub fn local_ifaces() -> Vec<NetIface> {
    if_addrs::get_if_addrs()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|i| match i.addr {
            if_addrs::IfAddr::V4(v4) => Some(NetIface {
                name: i.name,
                ip: v4.ip,
                netmask: v4.netmask,
            }),
            _ => {
                None
            }
        })
        .collect()
}
