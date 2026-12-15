// État de départ de la régie : appareils, prises et câbles.
// Le site garde ensuite vos modifications dans le navigateur ; "Exporter" en fait un fichier regie.json.
window.REGIE_INITIALE = (() => {
  const appareils = [];
  const sens = { "in": "in", "out": "out", "io": "io" };

  // ports : "in:Nom", "out:Nom" ou "io:Nom" ; iso = centre au sol en 3D ; cab = position dans le câblage ; forme = l, p, h en 3D
  function dev(id, nom, fam, ports, iso, cab, forme, modele) {
    appareils.push({
      id, nom, fam,
      ports: ports.map((s, i) => {
        const [k, ...r] = s.split(":");
        return { id: "p" + (i + 1), sens: sens[k], nom: r.join(":") };
      }),
      iso: { x: iso[0], y: iso[1] },
      cab: { x: cab[0], y: cab[1] },
      forme: { l: forme[0], p: forme[1], h: forme[2] },
      modele,
    });
  }
  const r = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
  const deux = (i) => String(i).padStart(2, "0");

  // ---- son
  dev("rec", "6 récepteurs HF", "son", r(6, (i) => `out:Récepteur ${i} · sortie XLR`), [0, 0], [0, 0], [50, 40, 30], "recepteur");
  dev("bas", "Basses (boîtes DI)", "son", ["out:Basse 1 · DI XLR", "out:Basse 2 · DI XLR"], [-50, 80], [0, 190], [40, 30, 14], "di");
  dev("pia", "Pianos", "son", ["out:Piano 1 · XLR", "out:Piano 2 · XLR"], [40, 185], [0, 290], [70, 30, 16], "clavier");
  dev("bat", "Batterie (≈ 7 micros ?)", "son",
    ["Grosse caisse", "Caisse claire", "Charleston", "Tom 1", "Tom 2", "Tom basse", "Overhead"].map((e) => `out:${e} · XLR`),
    [0, 290], [0, 390], [60, 60, 40], "batterie");
  dev("tam", "Tamtam", "son", ["out:Micro · XLR"], [0, 380], [0, 600], [30, 30, 30], "percussion");
  dev("x32", "Behringer X32 (modèle ?)", "son", [
    ...r(18, (i) => `in:IN ${deux(i)}`), "in:AUX IN 1-2 (jack)",
    "out:OUT façade ?", "out:OUT côtés ?", ...r(4, (i) => `out:OUT retour ${i} ?`),
    "out:OUT live G ?", "out:OUT live D ?", "io:Ethernet",
  ], [200, 170], [300, 0], [90, 60, 20], "console");
  dev("fac", "Façade · 3 enceintes", "son", ["in:Entrée XLR (enceinte ou ampli ?)"], [400, -40], [640, 410], [30, 30, 70], "enceinte");
  dev("cot", "Côtés · 4 enceintes", "son", ["in:Entrée XLR (enceinte ou ampli ?)"], [400, 70], [640, 485], [28, 28, 55], "enceinte_mur");
  dev("ret", "Retours · 4 enceintes", "son", r(4, (i) => `in:Retour ${i} · entrée XLR`), [400, 180], [640, 560], [36, 30, 24], "retour");

  // ---- live
  dev("sca", "Scarlett 4i4", "live", ["in:Entrée 1 (XLR)", "in:Entrée 2 (XLR)", "io:USB-C"], [580, 180], [640, 700], [36, 24, 10], "scarlett");
  dev("pcl", "PC live (OBS)", "live", ["in:USB-C 1", "in:USB-C 2", "io:Wi-Fi"], [740, 210], [1260, 700], [44, 30, 6], "laptop");
  dev("atem", "ATEM Mini Pro", "live", ["out:USB-C (webcam)", ...r(4, (i) => `in:HDMI IN ${i}`), "out:HDMI OUT"],
    [740, 330], [960, 780], [40, 20, 8], "melangeur");
  dev("ptz", "Caméra PTZ 360", "live", ["out:Sortie HDMI"], [900, 350], [640, 830], [20, 20, 26], "camera");
  dev("tels", "2 smartphones", "live", ["io:Smartphone 1 · Wi-Fi", "io:Smartphone 2 · Wi-Fi"], [900, 210], [640, 920], [16, 10, 30], "smartphone");

  // ---- réseau
  dev("box", "Box 5G Meteor", "reseau", ["io:Ethernet (RJ45)", "io:Wi-Fi", "out:5G"], [740, 60], [1560, 700], [30, 20, 30], "box");
  dev("yt", "YouTube · Facebook", "reseau", ["in:Internet"], [920, 40], [1860, 760], [40, 40, 8], "nuage");

  // ---- projection
  dev("pcp", "PC projection (VideoPsalm)", "video", ["out:Sortie HDMI", "out:Sortie jack (casque)", "io:Wi-Fi"],
    [200, 480], [640, 1040], [44, 30, 6], "laptop");
  dev("spl", "Splitter HDMI", "video", ["in:Entrée HDMI", "out:Sortie 1", "out:Sortie 2"], [380, 480], [960, 1040], [24, 16, 8], "splitter");
  dev("pch", "Projecteur chantres", "video", ["in:Entrée HDMI"], [560, 440], [1260, 1020], [40, 34, 16], "projecteur");
  dev("pas", "Projecteur assemblée", "video", ["in:Entrée HDMI"], [560, 560], [1260, 1110], [40, 34, 16], "projecteur");

  // ---- câbles
  const cables = [];
  const pid = (a, nom) => appareils.find((x) => x.id === a).ports.find((p) => p.nom === nom).id;
  function c(n, type, a, pa, b, pb, rem = "", occ = false) {
    cables.push({ id: "k" + (cables.length + 1), n, type, de: { a, p: pid(a, pa) }, vers: { a: b, p: pid(b, pb) }, rem, occ });
  }
  let k = 0;
  const num = () => "C" + deux(++k);
  const sources = [["rec", 6], ["bas", 2], ["pia", 2], ["bat", 7], ["tam", 1]];
  let entree = 1;
  for (const [a, nb] of sources) {
    const app = appareils.find((x) => x.id === a);
    for (let i = 0; i < nb; i++) c(num(), "XLR", a, app.ports[i].nom, "x32", `IN ${deux(entree++)}`);
  }
  c(num(), "XLR", "x32", "OUT façade ?", "fac", "Entrée XLR (enceinte ou ampli ?)", "3 enceintes : chaînées ou ampli ?");
  c(num(), "XLR", "x32", "OUT côtés ?", "cot", "Entrée XLR (enceinte ou ampli ?)", "4 enceintes : chaînées ou ampli ?");
  for (let i = 1; i <= 4; i++) c(num(), "XLR", "x32", `OUT retour ${i} ?`, "ret", `Retour ${i} · entrée XLR`);
  c(num(), "XLR", "x32", "OUT live G ?", "sca", "Entrée 1 (XLR)", "mix du live, gauche");
  c(num(), "XLR", "x32", "OUT live D ?", "sca", "Entrée 2 (XLR)", "mix du live, droite");
  c(num(), "RJ45", "x32", "Ethernet", "box", "Ethernet (RJ45)", "pilotage de la console");
  c(num(), "USB-C", "sca", "USB-C", "pcl", "USB-C 1", "son du live");
  c(num(), "USB-C", "atem", "USB-C (webcam)", "pcl", "USB-C 2", "image du live (webcam)");
  c(num(), "HDMI", "ptz", "Sortie HDMI", "atem", "HDMI IN 1", "pilotée à la télécommande");
  c(num(), "HDMI", "pcp", "Sortie HDMI", "spl", "Entrée HDMI");
  c(num(), "HDMI", "spl", "Sortie 1", "pch", "Entrée HDMI", "câble long ?");
  c(num(), "HDMI", "spl", "Sortie 2", "pas", "Entrée HDMI", "câble long ?");
  c(num(), "Jack", "pcp", "Sortie jack (casque)", "x32", "AUX IN 1-2 (jack)", "à la demande ; type de câble à vérifier", true);
  // liaisons sans fil (pas de numéro de câble)
  c("", "Wi-Fi", "pcl", "Wi-Fi", "box", "Wi-Fi", "flux live");
  c("", "Wi-Fi", "tels", "Smartphone 1 · Wi-Fi", "pcl", "Wi-Fi", "VDO.Ninja");
  c("", "Wi-Fi", "tels", "Smartphone 2 · Wi-Fi", "pcl", "Wi-Fi", "VDO.Ninja");
  c("", "Wi-Fi", "pcp", "Wi-Fi", "pcl", "Wi-Fi", "VDO.Ninja, écran de projection");
  c("", "5G", "box", "5G", "yt", "Internet", "diffusion en direct");

  return { version: 2, appareils, cables };
})();
