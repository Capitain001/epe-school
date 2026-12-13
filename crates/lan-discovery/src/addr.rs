//crates/chat/relay/src/addr.rs
use std::collections::HashSet;
use std::net::Ipv4Addr;

use serde::Serialize;

/// Interface réseau vue de l'appareil. La liste réelle vient de la couche native (if-addrs) ;
/// ce module reste pur pour être testé sur des listes écrites à la main.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Iface {
    pub name: String,
    pub ip: Ipv4Addr,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum AddrKind {
    /// Point d'accès / partage de connexion (adresses fixes des systèmes)
    Hotspot,
    Lan,
    LinkLocal,
    Virtual,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Candidate {
    pub ip: Ipv4Addr,
    pub name: String,
    pub kind: AddrKind,
}

const HOTSPOTS: [Ipv4Addr; 3] = [
    Ipv4Addr::new(192, 168, 43, 1),  // Android
    Ipv4Addr::new(172, 20, 10, 1),   // iOS
    Ipv4Addr::new(192, 168, 137, 1), // Windows
];

/// Adresses que le lien d'appairage accepte (sous-ensemble de `isLocalHost` côté TypeScript :
/// 10/8, 172.16/12, 192.168/16, 169.254/16). Le loopback est exclu : inutile à publier.
pub fn is_pairable(ip: Ipv4Addr) -> bool {
    let [a, b, ..] = ip.octets();
    a == 10 || (a == 172 && (16..=31).contains(&b)) || (a == 192 && b == 168) || (a == 169 && b == 254)
}

fn is_virtual(name: &str) -> bool {
    let n = name.to_lowercase();
    // `ipsec` : VPN d'iOS (comme `utun`)
    ["tun", "tap", "utun", "wg", "veth", "ipsec"].iter().any(|p| n.starts_with(p))
        || ["docker", "vmware", "virtualbox", "vpn"].iter().any(|p| n.contains(p))
}

/// Interfaces dont l'adresse ne mène jamais à un appareil du réseau local : elles ne sont
/// publiées en aucun cas, pas même en dernier recours. Noms d'iOS :
/// - `pdp_ip*` : réseau cellulaire (l'adresse 10.x de l'opérateur passerait pour un réseau local) ;
/// - `awdl*`, `llw*`, `anpi*` : liaisons pair-à-pair du système (AirDrop et services Apple).
fn is_unreachable_interface(name: &str) -> bool {
    let n = name.to_lowercase();
    ["pdp_ip", "awdl", "llw", "anpi"].iter().any(|p| n.starts_with(p))
}

/// Interface du partage de connexion d'iOS (`bridge100`, `bridge101`...), reconnue par son nom
/// en plus de l'IP fixe de `HOTSPOTS` (le plan d'adressage du point d'accès peut varier).
/// Nom observé sur iOS ; à confirmer sur appareil.
fn is_hotspot_interface(name: &str) -> bool {
    name.to_lowercase().starts_with("bridge10")
}

/// Candidats à publier, du meilleur au moins bon :
/// 1. points d'accès, puis réseaux locaux (interfaces réelles) ;
/// 2. à défaut, link-local (pairing sans DHCP) ;
/// 3. à défaut, interfaces virtuelles (dernier recours).
/// Une interface virtuelle n'est jamais un point d'accès. Doublons d'IP éliminés.
/// Les interfaces qui ne mènent à aucun appareil local (cellulaire, pair-à-pair) sont ignorées.
pub fn pick_addresses(ifaces: &[Iface]) -> Vec<Candidate> {
    let mut seen = HashSet::new();
    let (mut hotspot, mut lan, mut link_local, mut virtuals) = (vec![], vec![], vec![], vec![]);

    for i in ifaces {
        if is_unreachable_interface(&i.name) || !is_pairable(i.ip) || !seen.insert(i.ip) {
            continue;
        }
        let (kind, bucket) = if is_virtual(&i.name) {
            (AddrKind::Virtual, &mut virtuals)
        } else if HOTSPOTS.contains(&i.ip) || (is_hotspot_interface(&i.name) && !i.ip.is_link_local()) {
            (AddrKind::Hotspot, &mut hotspot)
        } else if i.ip.is_link_local() {
            (AddrKind::LinkLocal, &mut link_local)
        } else {
            (AddrKind::Lan, &mut lan)
        };
        bucket.push(Candidate {
            ip: i.ip,
            name: i.name.clone(),
            kind,
        });
    }

    let mut out = hotspot;
    out.extend(lan);
    if out.is_empty() {
        out = link_local;
    }
    if out.is_empty() {
        out = virtuals;
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn i(name: &str, ip: [u8; 4]) -> Iface {
        Iface {
            name: name.into(),
            ip: Ipv4Addr::from(ip),
        }
    }

    fn ips(v: &[Candidate]) -> Vec<String> {
        v.iter().map(|c| c.ip.to_string()).collect()
    }

    #[test]
    fn ignore_loopback_public_cgnat_et_non_specifiee() {
        let r = pick_addresses(&[
            i("lo", [127, 0, 0, 1]),
            i("Ethernet", [8, 8, 8, 8]),
            i("Tailscale", [100, 101, 2, 3]),
            i("x", [0, 0, 0, 0]),
            i("Wi-Fi", [192, 168, 1, 20]),
        ]);
        assert_eq!(ips(&r), vec!["192.168.1.20"]);
    }

    #[test]
    fn bornes_de_172_16_12() {
        for (ip, ok) in [
            ([172, 15, 0, 1], false),
            ([172, 16, 0, 1], true),
            ([172, 31, 255, 254], true),
            ([172, 32, 0, 1], false),
            ([169, 254, 1, 1], true),
            ([127, 0, 0, 1], false),
        ] {
            assert_eq!(is_pairable(Ipv4Addr::from(ip)), ok, "{ip:?}");
        }
    }

    #[test]
    fn interfaces_virtuelles_ecartees_si_un_vrai_reseau_existe() {
        let r = pick_addresses(&[
            i("docker0", [172, 17, 0, 1]),
            i("vEthernet (WSL)", [172, 28, 0, 1]),
            i("VMware Network Adapter VMnet8", [192, 168, 52, 1]),
            i("VirtualBox Host-Only Ethernet Adapter", [192, 168, 56, 1]),
            i("tun0", [10, 8, 0, 2]),
            i("utun3", [10, 9, 0, 2]),
            i("wg0", [10, 7, 0, 2]),
            i("TAP-Windows Adapter V9", [10, 6, 0, 2]),
            i("Wi-Fi", [192, 168, 1, 20]),
        ]);
        assert_eq!(ips(&r), vec!["192.168.1.20"]);
        assert_eq!(r[0].kind, AddrKind::Lan);
    }

    #[test]
    fn les_virtuelles_ne_servent_que_de_dernier_recours() {
        let r = pick_addresses(&[i("docker0", [172, 17, 0, 1])]);
        assert_eq!(ips(&r), vec!["172.17.0.1"]);
        assert_eq!(r[0].kind, AddrKind::Virtual);
    }

    #[test]
    fn points_d_acces_en_tete_puis_reseaux_locaux() {
        let r = pick_addresses(&[
            i("Ethernet", [192, 168, 1, 20]),
            i("Local Area Connection* 10", [192, 168, 137, 1]),
            i("wlan0", [192, 168, 43, 1]),
            i("en0", [172, 20, 10, 1]),
        ]);
        assert_eq!(
            ips(&r),
            vec!["192.168.137.1", "192.168.43.1", "172.20.10.1", "192.168.1.20"]
        );
        assert_eq!(r[0].kind, AddrKind::Hotspot);
        assert_eq!(r[3].kind, AddrKind::Lan);
    }

    #[test]
    fn une_interface_virtuelle_n_est_jamais_un_point_d_acces() {
        let r = pick_addresses(&[
            i("vEthernet (Default Switch)", [192, 168, 137, 1]),
            i("Wi-Fi", [192, 168, 1, 20]),
        ]);
        assert_eq!(ips(&r), vec!["192.168.1.20"]);
    }

    #[test]
    fn link_local_seulement_sans_autre_reseau() {
        let seul = pick_addresses(&[i("Ethernet", [169, 254, 3, 4])]);
        assert_eq!(seul[0].kind, AddrKind::LinkLocal);

        let avec_wifi = pick_addresses(&[i("Ethernet", [169, 254, 3, 4]), i("Wi-Fi", [192, 168, 1, 20])]);
        assert_eq!(ips(&avec_wifi), vec!["192.168.1.20"]);
    }

    #[test]
    fn doublons_et_liste_vide() {
        let r = pick_addresses(&[i("Wi-Fi", [192, 168, 1, 20]), i("Wi-Fi 2", [192, 168, 1, 20])]);
        assert_eq!(r.len(), 1);
        assert!(pick_addresses(&[]).is_empty());
    }

    // ───────────── iOS ─────────────

    #[test]
    fn ios_cellulaire_et_interfaces_pair_a_pair_ecartes() {
        let r = pick_addresses(&[
            i("lo0", [127, 0, 0, 1]),
            i("pdp_ip0", [10, 20, 30, 40]),
            i("PDP_IP1", [10, 21, 31, 41]),
            i("awdl0", [169, 254, 9, 9]),
            i("llw0", [169, 254, 1, 1]),
            i("anpi0", [169, 254, 2, 2]),
            i("en0", [192, 168, 1, 20]),
        ]);
        assert_eq!(ips(&r), vec!["192.168.1.20"]);
        assert_eq!(r[0].kind, AddrKind::Lan);
    }

    #[test]
    fn cellulaire_seul_ne_donne_aucune_adresse() {
        // Pas même en dernier recours : une adresse d'opérateur ne mène à aucun appareil local
        let r = pick_addresses(&[
            i("pdp_ip0", [10, 20, 30, 40]),
            i("awdl0", [169, 254, 9, 9]),
            i("llw0", [169, 254, 1, 1]),
        ]);
        assert!(r.is_empty());
    }

    #[test]
    fn ios_point_d_acces_reconnu_par_son_interface() {
        // Plan d'adressage hors de HOTSPOTS : seul le nom de l'interface dit que c'est un point d'accès
        let r = pick_addresses(&[
            i("en0", [192, 168, 1, 20]),
            i("pdp_ip0", [10, 1, 2, 3]),
            i("bridge100", [192, 168, 2, 1]),
        ]);
        assert_eq!(ips(&r), vec!["192.168.2.1", "192.168.1.20"]);
        assert_eq!(r[0].kind, AddrKind::Hotspot);
        assert_eq!(r[1].kind, AddrKind::Lan);
    }

    #[test]
    fn bridge100_en_link_local_n_est_pas_un_point_d_acces() {
        let r = pick_addresses(&[i("bridge100", [169, 254, 5, 5])]);
        assert_eq!(r[0].kind, AddrKind::LinkLocal);
    }

    #[test]
    fn vpn_ios_ecarte_si_un_vrai_reseau_existe() {
        let r = pick_addresses(&[
            i("utun3", [10, 9, 0, 2]),
            i("ipsec0", [10, 10, 0, 2]),
            i("en0", [192, 168, 1, 20]),
        ]);
        assert_eq!(ips(&r), vec!["192.168.1.20"]);

        let seul = pick_addresses(&[i("ipsec0", [10, 10, 0, 2])]);
        assert_eq!(seul[0].kind, AddrKind::Virtual);
    }
}
