//crates\chat\relay\src\beacon.rs
use std::collections::HashMap;
use std::io;
use std::net::{Ipv4Addr, SocketAddr};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tokio::net::UdpSocket;

use crate::addr::{pick_addresses, Iface};

// Balise UDP : le hub école s'annonce sur chaque réseau local, les clients l'écoutent. Rien à
// saisir : l'adresse de l'hôte est celle d'où vient la balise (adresse source du datagramme),
// ce qui règle aussi le cas d'un hôte à plusieurs interfaces. Tout datagramme reçu est NON
// FIABLE : taille, format et adresse source sont vérifiés avant d'être affichés.
//
// La balise ne donne accès à rien : le hub exige toujours un jeton (Better Auth). Elle dit
// seulement « un hub existe là ». Durées en millisecondes dans les noms de constantes.

/// Port UDP des balises, fixe : tous les appareils l'écoutent. Distinct du port HTTP du hub.
pub const BEACON_PORT: u16 = 47811;
/// Une balise toutes les 2 s tant que le hub est ouvert
pub const ANNOUNCE_INTERVAL: Duration = Duration::from_secs(2);
/// Un hub sans balise depuis 6 s (trois manquées) disparaît de la liste
pub const HUB_TTL: Duration = Duration::from_secs(6);

const APP_ID: &str = "epe-school-hub";
const VERSION: u8 = 1;
// Au-delà, le datagramme est ignoré sans être lu : une balise légitime tient dans 300 octets
const MAX_DATAGRAM: usize = 512;
const MAX_NAME: usize = 50;
const MAX_HUB_ID: usize = 64;
// Nombre de hubs gardés : borne la mémoire face à des balises aux sources usurpées
const MAX_HUBS: usize = 64;
const DEFAULT_NAME: &str = "Hub";

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Beacon {
    pub app: String,
    pub v: u8,
    /// Identifiant stable du hub (école) : le client ignore les autres
    pub hub: String,
    /// Nom du hub, pour l'affichage
    pub name: String,
    /// Port HTTP du hub (Next.js)
    pub port: u16,
}

// Nom affichable : sans caractère de contrôle, borné, jamais vide
fn clean_name(raw: &str) -> String {
    let name: String = raw.chars().filter(|c| !c.is_control()).take(MAX_NAME).collect();
    let name = name.trim();
    if name.is_empty() {
        DEFAULT_NAME.to_string()
    } else {
        name.to_string()
    }
}

impl Beacon {
    pub fn new(hub: impl Into<String>, name: impl Into<String>, port: u16) -> Self {
        let hub: String = hub.into().chars().take(MAX_HUB_ID).collect();
        Self {
            app: APP_ID.into(),
            v: VERSION,
            hub,
            name: clean_name(&name.into()),
            port,
        }
    }
}

pub fn encode(beacon: &Beacon) -> Vec<u8> {
    serde_json::to_vec(beacon).unwrap_or_default()
}

/// None = pas une balise de cette application, ou balise invalide.
pub fn decode(bytes: &[u8]) -> Option<Beacon> {
    if bytes.len() > MAX_DATAGRAM {
        return None;
    }
    let b: Beacon = serde_json::from_slice(bytes).ok()?;
    if b.app != APP_ID
        || b.v != VERSION
        || b.port == 0
        || b.hub.is_empty()
        || b.hub.chars().count() > MAX_HUB_ID
    {
        return None;
    }
    Some(Beacon {
        name: clean_name(&b.name),
        ..b
    })
}

/// Interface réseau vue de l'appareil, avec son masque (la liste réelle vient de if-addrs).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NetIface {
    pub name: String,
    pub ip: Ipv4Addr,
    pub netmask: Ipv4Addr,
}

/// Où envoyer : `local` est l'adresse de l'interface qui émet (la balise part de CE réseau),
/// `dest` l'adresse de diffusion de son sous-réseau.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Target {
    pub local: Ipv4Addr,
    pub dest: SocketAddr,
}

/// Adresse de diffusion du sous-réseau. None sans diffusion possible : masque /32 (un seul hôte)
/// ou masque nul.
pub fn broadcast_of(ip: Ipv4Addr, netmask: Ipv4Addr) -> Option<Ipv4Addr> {
    let mask = u32::from(netmask);
    if mask == u32::MAX || mask == 0 {
        return None;
    }
    Some(Ipv4Addr::from(u32::from(ip) | !mask))
}

/// Réseaux sur lesquels annoncer : les mêmes que ceux publiés pour l'appairage (`pick_addresses` :
/// points d'accès et réseaux locaux, à défaut link-local, à défaut virtuelles), chacun avec sa
/// diffusion de sous-réseau. Une interface sans diffusion possible est ignorée.
pub fn beacon_targets(ifaces: &[NetIface], port: u16) -> Vec<Target> {
    let plain: Vec<Iface> = ifaces
        .iter()
        .map(|i| Iface {
            name: i.name.clone(),
            ip: i.ip,
        })
        .collect();

    pick_addresses(&plain)
        .into_iter()
        .filter_map(|candidate| {
            let iface = ifaces.iter().find(|i| i.ip == candidate.ip)?;
            let broadcast = broadcast_of(iface.ip, iface.netmask)?;
            Some(Target {
                local: iface.ip,
                dest: SocketAddr::from((broadcast, port)),
            })
        })
        .collect()
}

/// Hub vu sur le réseau, tel que transmis à l'interface.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct DiscoveredHub {
    /// Adresse d'où vient la balise : celle où se connecter
    pub host: String,
    pub port: u16,
    pub name: String,
    pub hub: String,
}

/// Hubs vus récemment. Pure (l'heure est passée en argument) : testable sans attendre.
pub struct HubTable {
    ttl: Duration,
    hubs: HashMap<(Ipv4Addr, u16), (DiscoveredHub, Instant)>,
}

impl HubTable {
    pub fn new(ttl: Duration) -> Self {
        Self {
            ttl,
            hubs: HashMap::new(),
        }
    }

    /// true si la liste visible change (nouveau hub, ou nom modifié) : une balise répétée
    /// ne fait que prolonger la vie du hub.
    pub fn observe(&mut self, source: Ipv4Addr, beacon: Beacon, now: Instant) -> bool {
        let key = (source, beacon.port);
        if !self.hubs.contains_key(&key) && self.hubs.len() >= MAX_HUBS {
            return false;
        }
        let hub = DiscoveredHub {
            host: source.to_string(),
            port: beacon.port,
            name: beacon.name,
            hub: beacon.hub,
        };
        match self.hubs.insert(key, (hub.clone(), now)) {
            Some((previous, _)) => previous != hub,
            None => true,
        }
    }

    /// true si au moins un hub a disparu
    pub fn expire(&mut self, now: Instant) -> bool {
        let ttl = self.ttl;
        let before = self.hubs.len();
        self.hubs
            .retain(|_, (_, seen)| now.saturating_duration_since(*seen) < ttl);
        self.hubs.len() != before
    }

    /// Triée (nom, adresse, port) : l'ordre ne saute pas d'une balise à l'autre
    pub fn list(&self) -> Vec<DiscoveredHub> {
        let mut hubs: Vec<DiscoveredHub> = self.hubs.values().map(|(hub, _)| hub.clone()).collect();
        hubs.sort_by(|a, b| (&a.name, &a.host, a.port).cmp(&(&b.name, &b.host, b.port)));
        hubs
    }
}

async fn bind_sender(local: Ipv4Addr) -> io::Result<UdpSocket> {
    let socket = UdpSocket::bind((local, 0)).await?;
    socket.set_broadcast(true)?;
    Ok(socket)
}

/// Annonce `beacon` toutes les `interval`, sur les réseaux que rend `resolve` à CHAQUE tour :
/// un partage de connexion activé ou un Wi-Fi perdu en cours de séance est suivi. Tourne
/// jusqu'à ce que la tâche soit abandonnée (`abort`). Une erreur d'envoi n'arrête rien : le
/// réseau peut revenir au tour suivant.
pub async fn run_announcer(
    resolve: impl Fn() -> Vec<Target> + Send + 'static,
    beacon: Beacon,
    interval: Duration,
) {
    let payload = encode(&beacon);
    let mut sockets: HashMap<Ipv4Addr, UdpSocket> = HashMap::new();
    let mut tick = tokio::time::interval(interval);

    loop {
        tick.tick().await;
        let targets = resolve();
        // Réseaux disparus : leur socket est rendue
        sockets.retain(|ip, _| targets.iter().any(|t| t.local == *ip));

        for target in &targets {
            if !sockets.contains_key(&target.local) {
                match bind_sender(target.local).await {
                    Ok(socket) => {
                        sockets.insert(target.local, socket);
                    }
                    Err(_) => continue,
                }
            }
            if let Some(socket) = sockets.get(&target.local) {
                let _ = socket.send_to(&payload, target.dest).await;
            }
        }
    }
}

/// Ouvre l'écoute. Séparée de `run_listener` : un échec (port déjà pris) est signalé tout de suite
/// à l'appelant, au lieu de se perdre dans une tâche de fond.
pub async fn bind_listener(port: u16) -> io::Result<UdpSocket> {
    UdpSocket::bind((Ipv4Addr::UNSPECIFIED, port)).await
}

/// Écoute les balises et rend la liste des hubs à chaque changement. `accept` filtre l'adresse
/// source (en production : `is_pairable`, réseaux locaux seulement). Tourne jusqu'à `abort` ;
/// abandonner la tâche rend le port.
pub async fn run_listener(
    socket: UdpSocket,
    accept: fn(Ipv4Addr) -> bool,
    ttl: Duration,
    on_change: impl Fn(Vec<DiscoveredHub>) + Send + 'static,
) {
    let mut table = HubTable::new(ttl);
    // Plus grand que MAX_DATAGRAM : un datagramme trop long est lu en entier puis rejeté par
    // decode(), sans erreur de lecture (certains systèmes en renvoient une quand il est tronqué)
    let mut buf = [0u8; 2048];
    let mut sweep = tokio::time::interval((ttl / 4).max(Duration::from_millis(50)));

    loop {
        tokio::select! {
            received = socket.recv_from(&mut buf) => match received {
                Ok((len, SocketAddr::V4(from))) => {
                    if !accept(*from.ip()) {
                        continue;
                    }
                    if let Some(beacon) = decode(&buf[..len]) {
                        if table.observe(*from.ip(), beacon, Instant::now()) {
                            on_change(table.list());
                        }
                    }
                }
                Ok(_) => {}
                // Erreur de lecture : on ne tourne pas à vide
                Err(_) => tokio::time::sleep(Duration::from_millis(100)).await,
            },
            _ = sweep.tick() => {
                if table.expire(Instant::now()) {
                    on_change(table.list());
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::sync::mpsc;

    fn ip(a: u8, b: u8, c: u8, d: u8) -> Ipv4Addr {
        Ipv4Addr::new(a, b, c, d)
    }

    fn beacon() -> Beacon {
        Beacon::new("hub-1", "Prof", 47800)
    }

    fn net(name: &str, addr: [u8; 4], mask: [u8; 4]) -> NetIface {
        NetIface {
            name: name.into(),
            ip: Ipv4Addr::from(addr),
            netmask: Ipv4Addr::from(mask),
        }
    }

    // ───────────── encodage ─────────────

    #[test]
    fn aller_retour() {
        let b = beacon();
        assert_eq!(decode(&encode(&b)), Some(b));
    }

    #[test]
    fn le_nom_est_nettoye_et_borne_a_l_envoi_comme_a_la_reception() {
        let b = Beacon::new("r", "  Pro\u{0007}f\n  ", 1);
        assert_eq!(b.name, "Prof");
        assert_eq!(Beacon::new("r", "x".repeat(200), 1).name.chars().count(), MAX_NAME);
        assert_eq!(Beacon::new("r", "   ", 1).name, DEFAULT_NAME);

        // Un pair malveillant n'est pas passé par `new` : la réception nettoie aussi
        let raw = br#"{"app":"epe-school-hub","v":1,"hub":"r","name":"A\u0000B\u001b","port":5}"#;
        assert_eq!(decode(raw).unwrap().name, "AB");
    }

    #[test]
    fn le_nom_compte_des_caracteres_pas_des_octets() {
        let name = "é".repeat(80);
        assert_eq!(Beacon::new("r", name, 1).name.chars().count(), MAX_NAME);
    }

    #[test]
    fn refuse_ce_qui_n_est_pas_une_balise_valide() {
        let ok = |s: &str| decode(s.as_bytes()).is_some();
        assert!(ok(r#"{"app":"epe-school-hub","v":1,"hub":"r","name":"n","port":5}"#));
        assert!(!ok(r#"{"app":"autre","v":1,"hub":"r","name":"n","port":5}"#));
        assert!(!ok(r#"{"app":"epe-school-hub","v":2,"hub":"r","name":"n","port":5}"#));
        assert!(!ok(r#"{"app":"epe-school-hub","v":1,"hub":"r","name":"n","port":0}"#));
        assert!(!ok(r#"{"app":"epe-school-hub","v":1,"hub":"","name":"n","port":5}"#));
        assert!(!ok(&format!(
            r#"{{"app":"epe-school-hub","v":1,"hub":"{}","name":"n","port":5}}"#,
            "r".repeat(65)
        )));
        assert!(!ok("pas du json"));
        assert!(!ok(""));
        assert!(!ok(r#"{"app":"epe-school-hub"}"#));
    }

    #[test]
    fn refuse_un_datagramme_trop_gros() {
        let mut big = encode(&beacon());
        big.resize(MAX_DATAGRAM + 1, b' ');
        assert!(decode(&big).is_none());
    }

    #[test]
    fn une_balise_maximale_tient_dans_la_limite() {
        let b = Beacon::new("r".repeat(64), "n".repeat(50), 65535);
        assert!(encode(&b).len() < MAX_DATAGRAM);
    }

    // ───────────── réseaux ─────────────

    #[test]
    fn diffusion_du_sous_reseau() {
        assert_eq!(broadcast_of(ip(192, 168, 1, 20), ip(255, 255, 255, 0)), Some(ip(192, 168, 1, 255)));
        assert_eq!(broadcast_of(ip(10, 1, 2, 3), ip(255, 0, 0, 0)), Some(ip(10, 255, 255, 255)));
        assert_eq!(broadcast_of(ip(172, 20, 10, 1), ip(255, 255, 255, 240)), Some(ip(172, 20, 10, 15)));
        assert_eq!(broadcast_of(ip(169, 254, 3, 4), ip(255, 255, 0, 0)), Some(ip(169, 254, 255, 255)));
        // pas de diffusion sans réseau
        assert_eq!(broadcast_of(ip(192, 168, 1, 20), ip(255, 255, 255, 255)), None);
        assert_eq!(broadcast_of(ip(192, 168, 1, 20), ip(0, 0, 0, 0)), None);
    }

    #[test]
    fn annonce_sur_les_memes_reseaux_que_l_appairage() {
        let targets = beacon_targets(
            &[
                net("lo", [127, 0, 0, 1], [255, 0, 0, 0]),
                net("docker0", [172, 17, 0, 1], [255, 255, 0, 0]),
                net("Ethernet", [192, 168, 1, 20], [255, 255, 255, 0]),
                net("Local Area Connection* 10", [192, 168, 137, 1], [255, 255, 255, 0]),
            ],
            47811,
        );
        // le point d'accès d'abord, puis le réseau local ; ni loopback ni docker
        assert_eq!(
            targets,
            vec![
                Target {
                    local: ip(192, 168, 137, 1),
                    dest: "192.168.137.255:47811".parse().unwrap()
                },
                Target {
                    local: ip(192, 168, 1, 20),
                    dest: "192.168.1.255:47811".parse().unwrap()
                },
            ]
        );
    }

    #[test]
    fn une_interface_sans_diffusion_possible_est_ignoree() {
        let targets = beacon_targets(
            &[
                net("Wi-Fi", [192, 168, 1, 20], [255, 255, 255, 255]),
                net("Ethernet", [10, 0, 0, 5], [255, 255, 255, 0]),
            ],
            47811,
        );
        assert_eq!(targets.len(), 1);
        assert_eq!(targets[0].local, ip(10, 0, 0, 5));
    }

    #[test]
    fn aucun_reseau_aucune_cible() {
        assert!(beacon_targets(&[], 47811).is_empty());
        assert!(beacon_targets(&[net("lo", [127, 0, 0, 1], [255, 0, 0, 0])], 47811).is_empty());
    }

    // ───────────── table des hubs ─────────────

    #[test]
    fn table_nouveau_repete_renomme() {
        let t0 = Instant::now();
        let mut table = HubTable::new(Duration::from_secs(6));
        let src = ip(192, 168, 1, 20);

        assert!(table.observe(src, beacon(), t0), "nouveau hub");
        assert!(!table.observe(src, beacon(), t0 + Duration::from_secs(2)), "balise répétée");
        assert!(
            table.observe(src, Beacon::new("hub-1", "Autre nom", 47800), t0 + Duration::from_secs(4)),
            "nom modifié"
        );
        assert_eq!(table.list().len(), 1);
        assert_eq!(table.list()[0].name, "Autre nom");
        assert_eq!(table.list()[0].host, "192.168.1.20");
    }

    #[test]
    fn table_expiration_et_prolongation() {
        let t0 = Instant::now();
        let mut table = HubTable::new(Duration::from_secs(6));
        table.observe(ip(10, 0, 0, 1), beacon(), t0);
        table.observe(ip(10, 0, 0, 2), beacon(), t0 + Duration::from_secs(4));

        assert!(!table.expire(t0 + Duration::from_secs(5)), "rien d'expiré");
        // le premier est silencieux depuis 7 s, le second depuis 3 s
        assert!(table.expire(t0 + Duration::from_secs(7)));
        assert_eq!(table.list().iter().map(|r| r.host.as_str()).collect::<Vec<_>>(), vec!["10.0.0.2"]);
        assert!(!table.expire(t0 + Duration::from_secs(8)));
        assert!(table.expire(t0 + Duration::from_secs(11)));
        assert!(table.list().is_empty());
    }

    #[test]
    fn table_une_balise_prolonge_la_vie_du_hub() {
        let t0 = Instant::now();
        let mut table = HubTable::new(Duration::from_secs(6));
        let src = ip(10, 0, 0, 1);
        table.observe(src, beacon(), t0);
        table.observe(src, beacon(), t0 + Duration::from_secs(5));
        assert!(!table.expire(t0 + Duration::from_secs(10)));
        assert!(table.expire(t0 + Duration::from_secs(12)));
    }

    #[test]
    fn table_bornee() {
        let t0 = Instant::now();
        let mut table = HubTable::new(Duration::from_secs(6));
        for i in 0..MAX_HUBS {
            assert!(table.observe(ip(10, 0, (i / 250) as u8, (i % 250) as u8 + 1), beacon(), t0));
        }
        assert!(!table.observe(ip(10, 9, 9, 9), beacon(), t0), "table pleine : ignoré");
        // un hub déjà connu reste mis à jour
        assert!(!table.observe(ip(10, 0, 0, 1), beacon(), t0));
        assert_eq!(table.list().len(), MAX_HUBS);
    }

    #[test]
    fn table_deux_ports_deux_hubs_ordre_stable() {
        let t0 = Instant::now();
        let mut table = HubTable::new(Duration::from_secs(6));
        table.observe(ip(10, 0, 0, 2), Beacon::new("r", "B", 1), t0);
        table.observe(ip(10, 0, 0, 1), Beacon::new("r", "B", 2), t0);
        table.observe(ip(10, 0, 0, 3), Beacon::new("r", "A", 1), t0);
        let order: Vec<_> = table.list().iter().map(|r| (r.name.clone(), r.host.clone())).collect();
        assert_eq!(
            order,
            vec![
                ("A".into(), "10.0.0.3".into()),
                ("B".into(), "10.0.0.1".into()),
                ("B".into(), "10.0.0.2".into())
            ]
        );
    }

    // ───────────── réseau réel (boucle locale) ─────────────

    fn any_source(_: Ipv4Addr) -> bool {
        true
    }
    fn no_source(_: Ipv4Addr) -> bool {
        false
    }

    async fn listener(
        accept: fn(Ipv4Addr) -> bool,
        ttl: Duration,
    ) -> (u16, mpsc::UnboundedReceiver<Vec<DiscoveredHub>>, tokio::task::JoinHandle<()>) {
        let socket = UdpSocket::bind("127.0.0.1:0").await.unwrap();
        let port = socket.local_addr().unwrap().port();
        let (tx, rx) = mpsc::unbounded_channel();
        let task = tokio::spawn(run_listener(socket, accept, ttl, move |hubs| {
            let _ = tx.send(hubs);
        }));
        (port, rx, task)
    }

    async fn next(rx: &mut mpsc::UnboundedReceiver<Vec<DiscoveredHub>>) -> Vec<DiscoveredHub> {
        tokio::time::timeout(Duration::from_secs(3), rx.recv())
            .await
            .expect("délai")
            .expect("canal fermé")
    }

    fn loopback_target(port: u16) -> Vec<Target> {
        vec![Target {
            local: Ipv4Addr::LOCALHOST,
            dest: SocketAddr::from((Ipv4Addr::LOCALHOST, port)),
        }]
    }

    #[tokio::test]
    async fn l_invite_voit_le_hub_puis_le_perd_quand_l_hote_se_tait() {
        let (port, mut rx, listener_task) = listener(any_source, Duration::from_millis(400)).await;
        let announcer = tokio::spawn(run_announcer(
            move || loopback_target(port),
            Beacon::new("hub-1", "Prof", 47800),
            Duration::from_millis(50),
        ));

        let hubs = next(&mut rx).await;
        assert_eq!(
            hubs,
            vec![DiscoveredHub {
                host: "127.0.0.1".into(),
                port: 47800,
                name: "Prof".into(),
                hub: "hub-1".into()
            }]
        );

        announcer.abort();
        assert!(next(&mut rx).await.is_empty(), "le hub disparaît après le délai");
        listener_task.abort();
    }

    #[tokio::test]
    async fn les_balises_repetees_ne_relancent_pas_la_liste() {
        let (port, mut rx, listener_task) = listener(any_source, Duration::from_secs(5)).await;
        let announcer = tokio::spawn(run_announcer(
            move || loopback_target(port),
            beacon(),
            Duration::from_millis(30),
        ));
        assert_eq!(next(&mut rx).await.len(), 1);
        tokio::time::sleep(Duration::from_millis(300)).await;
        assert!(rx.try_recv().is_err(), "dix balises, un seul changement");
        announcer.abort();
        listener_task.abort();
    }

    #[tokio::test]
    async fn source_refusee_et_datagrammes_invalides_ignores() {
        // adresse source refusée
        let (port, mut rx, task) = listener(no_source, Duration::from_secs(5)).await;
        let announcer = tokio::spawn(run_announcer(
            move || loopback_target(port),
            beacon(),
            Duration::from_millis(30),
        ));
        tokio::time::sleep(Duration::from_millis(300)).await;
        assert!(rx.try_recv().is_err());
        announcer.abort();
        task.abort();

        // adresse acceptée, mais contenu invalide ou trop gros
        let (port, mut rx, task) = listener(any_source, Duration::from_secs(5)).await;
        let sender = UdpSocket::bind("127.0.0.1:0").await.unwrap();
        for junk in [&b"hello"[..], &[0u8; 1500][..], &b"{}"[..]] {
            sender.send_to(junk, ("127.0.0.1", port)).await.unwrap();
        }
        tokio::time::sleep(Duration::from_millis(200)).await;
        assert!(rx.try_recv().is_err());

        // la suite reste traitée
        sender.send_to(&encode(&beacon()), ("127.0.0.1", port)).await.unwrap();
        assert_eq!(next(&mut rx).await.len(), 1);
        task.abort();
    }

    #[tokio::test]
    async fn l_annonceur_suit_les_changements_de_reseau() {
        let (port, mut rx, listener_task) = listener(any_source, Duration::from_secs(5)).await;
        let online = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
        let flag = online.clone();
        let announcer = tokio::spawn(run_announcer(
            move || {
                if flag.load(std::sync::atomic::Ordering::SeqCst) {
                    loopback_target(port)
                } else {
                    Vec::new()
                }
            },
            beacon(),
            Duration::from_millis(30),
        ));

        // aucun réseau : rien n'est annoncé
        tokio::time::sleep(Duration::from_millis(200)).await;
        assert!(rx.try_recv().is_err());

        // le réseau apparaît : l'annonce démarre sans relancer la tâche
        online.store(true, std::sync::atomic::Ordering::SeqCst);
        assert_eq!(next(&mut rx).await.len(), 1);
        announcer.abort();
        listener_task.abort();
    }

    #[tokio::test]
    async fn abandonner_l_ecoute_rend_le_port() {
        let socket = bind_listener(0).await.unwrap();
        let port = socket.local_addr().unwrap().port();
        let task = tokio::spawn(run_listener(socket, any_source, Duration::from_secs(5), |_| {}));
        assert!(bind_listener(port).await.is_err(), "port occupé pendant l'écoute");

        task.abort();
        let _ = task.await;
        assert!(bind_listener(port).await.is_ok(), "port rendu après abort");
    }
}
