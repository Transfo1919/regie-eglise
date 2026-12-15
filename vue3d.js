// Vue 3D de la régie : chaque appareil a son modèle (portable, Scarlett, console, enceintes…), dessiné avec Three.js.
window.Vue3D = (() => {
const T = window.THREE;
const COUL_FAM = { son: "#e67e22", video: "#2d6cdf", live: "#8e44ad", reseau: "#27ae60", autre: "#7f8c8d" };
const MODELES = {
  boite: "Boîte simple", laptop: "Ordinateur portable", scarlett: "Carte son (type Scarlett)", console: "Table de mixage",
  enceinte: "Enceinte sur pied", enceinte_mur: "Enceinte murale", retour: "Retour de scène", recepteur: "Récepteur micro HF",
  di: "Boîte DI", clavier: "Clavier / piano", batterie: "Batterie", percussion: "Percussion (tamtam)", micro: "Micro sur pied",
  melangeur: "Mélangeur vidéo (type ATEM)", camera: "Caméra PTZ", smartphone: "Smartphone sur trépied", ecran: "Écran / TV",
  projecteur: "Vidéoprojecteur", splitter: "Splitter HDMI", box: "Box internet", nuage: "Internet (nuage)",
};
const MULTI = new Set(["enceinte", "enceinte_mur", "retour", "recepteur", "di", "clavier", "smartphone", "micro", "ecran"]);
function devinerModele(a) {
  const t = (a.nom + " " + a.id).toLowerCase();
  const r = [[/\bpc\b|ordinateur|laptop|portable|obs|videopsalm/, "laptop"], [/scarlett|carte son|interface audio/, "scarlett"],
    [/x32|console|table de mix|mixage/, "console"], [/écran|ecran|\btv\b|moniteur/, "ecran"], [/retour/, "retour"],
    [/côté|cote|mural/, "enceinte_mur"], [/enceinte|façade|facade|\bsub/, "enceinte"], [/récepteur|recepteur|\bhf\b/, "recepteur"],
    [/\bdi\b|basse/, "di"], [/piano|clavier/, "clavier"], [/batterie/, "batterie"], [/tamtam|djemb|percu|conga/, "percussion"],
    [/atem|mélangeur|melangeur|switcher/, "melangeur"], [/caméra|camera|ptz/, "camera"], [/smartphone|téléphone|telephone/, "smartphone"],
    [/\bbox\b|routeur|meteor|wi-?fi/, "box"], [/splitter|répartiteur/, "splitter"], [/projecteur/, "projecteur"],
    [/youtube|facebook|internet|cloud/, "nuage"], [/micro/, "micro"]];
  for (const [re, m] of r) if (re.test(t)) return m;
  return "boite";
}
const modele = (a) => (a.modele && MODELES[a.modele] ? a.modele : devinerModele(a));
function quantite(a) {
  if (a.nb) return Math.max(1, Math.min(8, a.nb));
  const m = a.nom.match(/(\d+)\s*(enceinte|récepteur|recepteur|smartphone|retour|écran|ecran|micro|clavier|piano|basse)/i);
  if (m) return Math.min(8, +m[1]);
  return MULTI.has(modele(a)) ? Math.max(1, Math.min(8, a.ports.length)) : 1;
}

// ---------------------------------------------------------------- briques
function M(c, o = {}) {
  return new T.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.6, metalness: o.m ?? 0.05, emissive: o.e || 0x000000,
    map: o.map || null, transparent: o.op != null, opacity: o.op ?? 1, depthWrite: o.op == null });
}
function add(g, geo, c, o, x, y, z) {
  const m = new T.Mesh(geo, c && c.isMaterial ? c : M(c, o));
  m.position.set(x, y, z); m.castShadow = !o.ombre0; m.receiveShadow = true; g.add(m); return m;
}
const B = (g, w, h, d, c, x = 0, y = 0, z = 0, o = {}) => add(g, new T.BoxGeometry(w, h, d), c, o, x, y + h / 2, z);
const C = (g, rt, rb, h, c, x = 0, y = 0, z = 0, o = {}) => add(g, new T.CylinderGeometry(rt, rb, h, o.seg || 28), c, o, x, y + h / 2, z);
function CZ(g, r, l, c, x, y, z, o = {}) { const m = add(g, new T.CylinderGeometry(r, r, l, o.seg || 28), c, o, x, y, z); m.rotation.x = Math.PI / 2; return m; }
function CX(g, r, l, c, x, y, z, o = {}) { const m = add(g, new T.CylinderGeometry(r, r, l, o.seg || 20), c, o, x, y, z); m.rotation.z = Math.PI / 2; return m; }
const S = (g, r, c, x, y, z, o = {}) => add(g, new T.SphereGeometry(r, 24, 16), c, o, x, y, z);
const poteau = (g, x, z, h, c = "#2b2b2b", r = 0.8) => C(g, r, r, h, c, x, 0, z, { seg: 12 });
function trepied(g, x, z, h, c = "#232323") {
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * Math.PI / 3 + 0.4, L = h * 0.5;
    const m = add(g, new T.CylinderGeometry(0.5, 0.5, L, 8), c, {}, x + Math.cos(a) * h * 0.11, L * 0.45, z + Math.sin(a) * h * 0.11);
    m.rotation.set(-Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45);
  }
  C(g, 0.7, 0.7, h, c, x, h * 0.2, z, { seg: 10 });
}
function plan(g, w, h, tex, x, y, z, rx = 0) {
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex }));
  m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m;
}
const textures = {};
function ecranTex(type) {
  if (textures[type]) return textures[type];
  const c = document.createElement("canvas"); c.width = 256; c.height = 160;
  const x = c.getContext("2d");
  if (type === "paroles") {
    const gr = x.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, "#14306b"); gr.addColorStop(1, "#071530");
    x.fillStyle = gr; x.fillRect(0, 0, 256, 160);
    x.fillStyle = "#fff"; [[48, 160], [74, 190], [100, 150], [126, 120]].forEach(([y, w]) => x.fillRect(128 - w / 2, y, w, 9));
  } else if (type === "obs") {
    x.fillStyle = "#1c1d22"; x.fillRect(0, 0, 256, 160);
    x.fillStyle = "#3b3550"; x.fillRect(16, 10, 224, 96);
    x.fillStyle = "#8e6fd8"; x.fillRect(30, 22, 90, 70); x.fillStyle = "#e6e6e6"; x.fillRect(132, 22, 94, 34);
    x.fillStyle = "#2a2b31"; [16, 76, 136, 196].forEach((px) => x.fillRect(px, 114, 52, 38));
    x.fillStyle = "#d33"; x.fillRect(200, 140, 40, 10);
  } else if (type === "console") {
    x.fillStyle = "#0d2346"; x.fillRect(0, 0, 256, 160);
    for (let i = 0; i < 16; i++) { const h = 30 + ((i * 53) % 90); x.fillStyle = i % 5 === 0 ? "#f5b041" : "#2ecc71"; x.fillRect(10 + i * 15, 150 - h, 9, h); }
  } else {
    const gr = x.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, "#7aa7d8"); gr.addColorStop(1, "#3c4f2a");
    x.fillStyle = gr; x.fillRect(0, 0, 256, 160); x.fillStyle = "#e33"; x.beginPath(); x.arc(230, 20, 8, 0, 7); x.fill();
  }
  const t = new T.CanvasTexture(c);
  textures[type] = t; return t;
}

// ---------------------------------------------------------------- modèles (devant = +z)
const DESSIN = {
  laptop(g, a) {
    const alu = { m: 0.5, r: 0.35 };
    B(g, 40, 2, 28, "#c3c6cc", 0, 0, 0, alu);
    B(g, 36, 0.3, 13, "#25272b", 0, 2, -4);
    B(g, 12, 0.2, 7, "#aeb1b7", 0, 2, 7.5);
    const piv = new T.Group(); piv.position.set(0, 2, -14); piv.rotation.x = -0.28; g.add(piv);
    B(piv, 40, 26, 1.4, "#c3c6cc", 0, 0, 0, alu);
    plan(piv, 36, 22, ecranTex(/obs|live/i.test(a.nom) ? "obs" : "paroles"), 0, 13, 0.75);
  },
  scarlett(g) {
    B(g, 30, 8, 17, "#c8102e", 0, 0, 0, { r: 0.35, m: 0.35 });
    for (const x of [-11, -5]) { CZ(g, 2.6, 0.8, "#111", x, 4, 8.7); CZ(g, 1.3, 0.9, "#666", x, 4, 8.9); }
    for (const x of [1.5, 6.5]) { CZ(g, 2.4, 0.5, "#3cd070", x, 4, 8.7, { e: "#1f8f40" }); CZ(g, 1.9, 2, "#151515", x, 4, 9.6); }
    CZ(g, 3, 2.4, "#151515", 12.5, 4, 9.8);
    B(g, 8, 0.2, 2, "#1a1a1a", -9, 8, -5);
  },
  console(g) {
    B(g, 90, 8, 58, "#2a2c30", 0, 0, 0, { r: 0.5 });
    B(g, 90, 7, 20, "#2a2c30", 0, 8, -19, { r: 0.5 });
    plan(g, 24, 13, ecranTex("console"), 6, 15.1, -19, -Math.PI / 2);
    for (let i = 0; i < 18; i++) {
      const x = -40 + i * 4.3 + (i >= 16 ? 4 : 0);
      B(g, 0.8, 0.3, 16, "#0c0c0c", x, 8, 15);
      B(g, 3, 1.6, 2.4, i >= 16 ? "#d84a3a" : "#dcdcdc", x, 8.3, 10 + ((i * 37) % 11));
      if (i < 16) {
        for (const k of [0, 1, 2]) C(g, 1.1, 1.1, 1.3, "#6b6e75", x, 8, -1 - k * 4.5, { seg: 12 });
        B(g, 2.6, 0.6, 1.6, i % 4 === 0 ? "#e74c3c" : "#5b5e66", x, 8, 4.5, { e: i % 4 === 0 ? "#6b150b" : 0 });
      }
    }
  },
  enceinte(g, a, n, mur = false) {
    const w = mur ? 20 : 26, h = mur ? 32 : 56, d = mur ? 18 : 24, y0 = mur ? 34 : 0, pas = w + 8;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * pas;
      if (mur) poteau(g, x, -4, y0, "#3a3a3a", 1.1);
      B(g, w, h, d, "#1d1e21", x, y0, 0, { r: 0.85 });
      CZ(g, w * 0.36, 1, "#0b0b0b", x, y0 + h * 0.36, d / 2 + 0.3);
      CZ(g, w * 0.17, 1.2, "#44464b", x, y0 + h * 0.36, d / 2 + 0.6);
      B(g, w * 0.5, h * 0.15, 1, "#0b0b0b", x, y0 + h * 0.7, d / 2 + 0.2);
    }
  },
  enceinte_mur(g, a, n) { DESSIN.enceinte(g, a, n, true); },
  retour(g, a, n) {
    const sh = new T.Shape(); sh.moveTo(10, 0); sh.lineTo(-10, 0); sh.lineTo(-10, 6); sh.lineTo(10, 17); sh.closePath();
    const geo = new T.ExtrudeGeometry(sh, { depth: 24, bevelEnabled: false });
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 30;
      const m = add(g, geo, "#1f2023", { r: 0.85 }, x - 12, 0, 0); m.rotation.y = Math.PI / 2;
      const grille = B(g, 20, 0.6, 15, "#3a3c40", x, 0, 0, { r: 0.9 });
      grille.position.set(x, 11.8, 1.2); grille.rotation.x = Math.atan2(11, 20);
    }
  },
  recepteur(g, a, n) {
    const rangs = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const x = i % 2 ? 11 : -11, y = Math.floor(i / 2) * 5;
      B(g, 20, 4.6, 16, "#30333a", x, y, 0, { m: 0.4, r: 0.4 });
      B(g, 6, 2, 0.3, "#3fa9f5", x - 4, y + 1.3, 8.1, { e: "#1d5f99" });
      CZ(g, 0.9, 0.8, "#999", x + 5, y + 2.3, 8.3, { seg: 12 });
      if (Math.floor(i / 2) === rangs - 1) for (const dx of [-7, 7]) {
        const an = C(g, 0.35, 0.35, 10, "#111", x + dx, y + 4.6, -7, { seg: 8 }); an.rotation.z = dx > 0 ? -0.35 : 0.35;
      }
    }
  },
  di(g, a, n) {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 15;
      B(g, 9, 5, 13, "#2f5d8c", x, 0, 0, { m: 0.5, r: 0.4 });
      CZ(g, 1.2, 0.8, "#111", x - 2, 2.5, 6.7); CZ(g, 1.6, 0.8, "#111", x + 2, 2.5, 6.7);
    }
  },
  clavier(g, a, n) {
    for (let i = 0; i < n; i++) {
      const z = (i - (n - 1) / 2) * 36;
      for (const sx of [-28, 28]) for (const s of [1, -1]) {
        const l = B(g, 1.5, 46, 1.5, "#222", sx, 0, z); l.position.y = 20; l.rotation.z = 0.55 * s;
      }
      B(g, 82, 7, 24, "#151515", 0, 38, z, { r: 0.5 });
      B(g, 76, 1.2, 10, "#f4f4f4", 0, 45, z + 5, { r: 0.4 });
      for (let k = 0; k < 34; k++) if ([0, 1, 3, 4, 5].includes(k % 7)) B(g, 1.2, 1.3, 6, "#111", -38 + (k + 1) * 76 / 35, 45.6, z + 3);
      B(g, 10, 0.4, 3, "#3fa9f5", -30, 45, z - 6, { e: "#1d5f99" });
    }
  },
  batterie(g) {
    const fut = "#8b1e2e", peau = "#efeae0", chrome = { m: 0.8, r: 0.25 }, or = "#c9a23a";
    CZ(g, 11, 14, fut, 0, 11, 0); CZ(g, 10.7, 0.4, peau, 0, 11, 7.1); CZ(g, 10.7, 0.4, peau, 0, 11, -7.1);
    for (const x of [-6, 6]) { C(g, 5.5, 5.5, 7, fut, x, 23, -2); C(g, 5.4, 5.4, 0.4, peau, x, 30, -2); }
    poteau(g, -16, 10, 24, "#888"); C(g, 7, 7, 6, "#c9ccd1", -16, 24, 10, chrome); C(g, 6.9, 6.9, 0.4, peau, -16, 30, 10);
    C(g, 8, 8, 14, fut, 17, 8, 8); C(g, 7.9, 7.9, 0.4, peau, 17, 22, 8);
    for (const [dx, dz] of [[6, 0], [-4, 5], [-4, -5]]) poteau(g, 17 + dx, 8 + dz, 8, "#888", 0.5);
    poteau(g, -26, 2, 36, "#888", 0.6); C(g, 6.5, 6.5, 0.4, or, -26, 36, 2, chrome); C(g, 6.5, 6.5, 0.4, or, -26, 37.4, 2, chrome);
    for (const [x, h] of [[-14, 48], [17, 50]]) { poteau(g, x, -13, h, "#888", 0.6); const cy = C(g, 9.5, 9.5, 0.35, or, x, h, -13, chrome); cy.rotation.x = 0.15; }
    poteau(g, 3, 22, 16, "#222", 1); C(g, 5.5, 5.5, 2.5, "#111", 3, 16, 22);
  },
  percussion(g) {
    C(g, 5, 6.5, 12, "#7a4b22", 0, 0, 0); C(g, 8.5, 5, 18, "#8a5a2b", 0, 12, 0); C(g, 8.6, 8.6, 0.6, "#e9dcc0", 0, 30, 0);
    DESSIN.micro(g, null, 1, 14, 6);
  },
  micro(g, a, n, ox = null, oz = 0) {
    for (let i = 0; i < n; i++) {
      const x = ox ?? (i - (n - 1) / 2) * 14;
      trepied(g, x, oz, 34);
      const b = B(g, 12, 0.8, 0.8, "#222", x - 5, 33.6, oz); b.rotation.z = -0.25;
      CX(g, 1.1, 5, "#3a3a3a", x - 11, 35.2, oz); S(g, 1.4, "#8d9096", x - 13.8, 35.2, oz, { m: 0.7, r: 0.3 });
    }
  },
  melangeur(g) {
    B(g, 30, 3.5, 14, "#26282c", 0, 0, 0, { r: 0.5 });
    const cols = ["#8a8d93", "#8a8d93", "#e74c3c", "#8a8d93"];
    cols.forEach((c, i) => B(g, 3, 1, 3, c, -12 + i * 4.5, 3.5, -2, { e: c === "#e74c3c" ? "#7a1a10" : 0 }));
    ["#8a8d93", "#2ecc71", "#8a8d93", "#8a8d93", "#8a8d93", "#8a8d93"].forEach((c, i) => B(g, 2.2, 0.8, 2.2, c, -12 + i * 3.4, 3.5, 3.5, { e: c === "#2ecc71" ? "#145a32" : 0 }));
    B(g, 8, 0.4, 5, "#1d3d6b", 9, 3.5, -2, { e: "#16365f" });
  },
  camera(g) {
    trepied(g, 0, 0, 40);
    C(g, 4, 4.5, 3, "#ececec", 0, 40, 0);
    for (const x of [-5, 5]) B(g, 1.2, 8, 6, "#ececec", x, 43, 0);
    S(g, 4.6, "#2c2e33", 0, 48, 0, { r: 0.4 });
    CZ(g, 2.6, 5, "#111", 0, 48, 4.5); CZ(g, 2, 0.3, "#3b6fb5", 0, 48, 7.1, { e: "#16304f" });
  },
  smartphone(g, a, n) {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 18;
      trepied(g, x, 0, 26); B(g, 3, 2, 2, "#222", x, 26, 0);
      B(g, 8, 15, 1, "#111", x, 27, 0, { r: 0.3 });
      plan(g, 7, 13.5, ecranTex("tel"), x, 34.5, 0.55);
    }
  },
  ecran(g, a, n) {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 52;
      B(g, 14, 1, 8, "#222", x, 0, 0); B(g, 2, 16, 2, "#222", x, 1, -1);
      B(g, 46, 28, 2, "#111", x, 14, 0, { r: 0.3 });
      plan(g, 43, 25, ecranTex("paroles"), x, 28, 1.05);
    }
  },
  projecteur(g) {
    C(g, 8, 8, 1, "#555", 0, 0, -6); poteau(g, 0, -6, 46, "#555", 1.2);
    B(g, 30, 10, 24, "#f2f2f2", 0, 46, -4, { r: 0.4 });
    CZ(g, 4, 3, "#222", -8, 51, 9.5); CZ(g, 3.2, 0.4, "#7fb3ff", -8, 51, 11.2, { e: "#4f86d6" });
    for (let i = 0; i < 5; i++) B(g, 0.8, 5, 0.3, "#bbb", 4 + i * 2, 48.5, 8.2);
    const faisceau = new T.Mesh(new T.ConeGeometry(14, 44, 32, 1, true),
      new T.MeshBasicMaterial({ color: "#cfe3ff", transparent: true, opacity: 0.16, depthWrite: false, side: T.DoubleSide }));
    faisceau.rotation.x = -Math.PI / 2; faisceau.position.set(-8, 51, 33.5); faisceau.userData.decor = true; g.add(faisceau);
  },
  splitter(g) {
    B(g, 16, 4, 9, "#1c1c1e", 0, 0, 0, { m: 0.4, r: 0.4 });
    for (const x of [-3, 1.5, 6]) B(g, 3, 1.2, 0.3, "#000", x, 1.4, 4.6);
    B(g, 0.8, 0.8, 0.2, "#3fa9f5", -6, 2.6, 4.6, { e: "#3fa9f5" });
  },
  box(g) {
    B(g, 13, 24, 13, "#f3f3f3", 0, 0, 0, { r: 0.35 });
    C(g, 5, 5, 0.3, "#c7c7c7", 0, 24, 0);
    for (let i = 0; i < 4; i++) B(g, 0.8, 0.8, 0.3, i < 3 ? "#2ecc71" : "#3fa9f5", -3 + i * 2, 18, 6.6, { e: i < 3 ? "#2ecc71" : "#3fa9f5" });
  },
  nuage(g) {
    for (const [x, y, z, r] of [[0, 60, 0, 10], [-10, 57, 2, 8], [10, 57, -2, 8], [0, 67, -3, 7], [-4, 55, 6, 7]]) S(g, r, "#ffffff", x, y, z, { r: 0.9 });
    CZ(g, 3, 0.6, "#e62117", -5, 60, 10.3); CZ(g, 3, 0.6, "#1877f2", 5, 60, 10.3);
    poteau(g, 0, 0, 48, "#9aa", 0.3);
  },
  boite(g, a) {
    const f = a.forme || { l: 30, p: 24, h: 14 };
    B(g, f.l, f.h, f.p, COUL_FAM[a.fam] || COUL_FAM.autre, 0, 0, 0, { r: 0.5 });
  },
};

// ---------------------------------------------------------------- scène
let cont, ren, scene, cam, sol, grille, lum, calqueEt, groupeApps, groupeFils, cb;
let S0 = null, sel = null, az = Math.PI / 4, cible = new T.Vector3(), ajusterEnAttente = true;
const objets = new Map(), etiquettes = [];
const ray = new T.Raycaster(), solPlan = new T.Plane(new T.Vector3(0, 1, 0), 0);

function init(conteneur, rappels) {
  cont = conteneur; cb = rappels;
  ren = new T.WebGLRenderer({ antialias: true });
  ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
  ren.outputEncoding = T.sRGBEncoding;
  cont.prepend(ren.domElement);
  calqueEt = document.createElement("div"); calqueEt.className = "etiquettes"; cont.append(calqueEt);
  scene = new T.Scene();
  cam = new T.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
  scene.add(new T.HemisphereLight(0xffffff, 0x8a8f99, 0.75));
  lum = new T.DirectionalLight(0xffffff, 0.75);
  lum.castShadow = true; lum.shadow.mapSize.set(2048, 2048);
  Object.assign(lum.shadow.camera, { left: -700, right: 700, top: 700, bottom: -700, near: 1, far: 3000 });
  scene.add(lum, lum.target);
  sol = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: "#f4f5f6", roughness: 1 }));
  sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; scene.add(sol);
  grille = new T.GridHelper(6000, 150, 0xd9dce0, 0xd9dce0); grille.position.y = 0.05; scene.add(grille);
  groupeApps = new T.Group(); groupeFils = new T.Group(); scene.add(groupeApps, groupeFils);
  new ResizeObserver(taille).observe(cont);
  const el = ren.domElement;
  el.addEventListener("pointerdown", bas);
  el.addEventListener("pointermove", bouge);
  el.addEventListener("pointerup", haut);
  el.addEventListener("pointercancel", haut);
  el.addEventListener("wheel", molette, { passive: false });
  return { rendre, ajuster, tourner, MODELES, modele, quantite };
}
function couleursTheme() {
  const fond = getComputedStyle(cont.parentElement).backgroundColor;
  sol.material.color.set(fond); ren.setClearColor(fond);
  const sombre = new T.Color(fond).getHSL({}).l < 0.4;
  grille.material.color.set(sombre ? 0x2a2d31 : 0xdadde1);
}
function cadre() {
  const w = cont.clientWidth, h = cont.clientHeight;
  if (!w || !h) return false;
  const c = ren.getSize(new T.Vector2());
  if (c.x !== w || c.y !== h) ren.setSize(w, h);
  const v = 330, r = w / h;
  Object.assign(cam, { left: -v * r, right: v * r, top: v, bottom: -v }); cam.updateProjectionMatrix();
  return true;
}
function taille() {
  if (!cadre()) return;
  if (ajusterEnAttente) ajuster(); else dessiner();
}
function placerCam() {
  const R = 1500;
  cam.position.set(cible.x + Math.sin(az) * R, R * 0.7, cible.z + Math.cos(az) * R);
  cam.lookAt(cible); cam.updateMatrixWorld();
}
function vider(g) {
  for (const o of [...g.children]) {
    o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); });
    g.remove(o);
  }
}

function rendre(Sx, selx) {
  S0 = Sx; sel = selx;
  couleursTheme();
  vider(groupeApps); objets.clear();
  const proches = new Set([sel]);
  if (sel) for (const c of S0.cables) { if (c.de.a === sel) proches.add(c.vers.a); if (c.vers.a === sel) proches.add(c.de.a); }
  for (const a of S0.appareils) {
    const g = new T.Group(), m = new T.Group();
    g.userData.id = a.id; g.add(m); m.rotation.y = ((a.rot || 0) * Math.PI) / 180;
    (DESSIN[modele(a)] || DESSIN.boite)(m, a, quantite(a));
    const bb = new T.Box3();
    m.updateMatrixWorld(true);
    m.traverse((o) => { if (o.isMesh && !o.userData.decor) bb.expandByObject(o); });
    const sz = bb.getSize(new T.Vector3()), ct = bb.getCenter(new T.Vector3());
    const fam = COUL_FAM[a.fam] || COUL_FAM.autre;
    const socle = B(g, sz.x + 10, 0.6, sz.z + 10, fam, ct.x, 0.1, ct.z, { op: a.id === sel ? 0.55 : 0.25, ombre0: true });
    socle.castShadow = false;
    g.userData.haut = bb.max.y; g.userData.centre = ct;
    g.position.set(a.iso.x, 0, a.iso.y);
    if (sel && !proches.has(a.id)) g.traverse((o) => { if (o.material) { o.material.transparent = true; o.material.opacity *= 0.18; o.material.depthWrite = false; o.castShadow = false; } });
    groupeApps.add(g); objets.set(a.id, g);
  }
  fils();
  if (ajusterEnAttente && cont.clientWidth) ajuster(); else dessiner();
}

function seg(par, p1, p2, r, mat) {
  const d = p2.clone().sub(p1), L = d.length();
  if (L < 0.01) return;
  const m = new T.Mesh(new T.CylinderGeometry(r, r, L, 8), mat);
  m.position.copy(p1).add(p2).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  m.castShadow = true; par.add(m);
}
function trace(par, pts, r, mat, tirets) {
  if (!tirets) { for (let i = 0; i < pts.length - 1; i++) seg(par, pts[i], pts[i + 1], r, mat); return; }
  let on = true, reste = 5;
  for (let i = 0; i < pts.length - 1; i++) {
    let a = pts[i].clone(); const b = pts[i + 1]; let L = a.distanceTo(b);
    while (L > 1e-6) {
      const k = Math.min(reste, L), c = a.clone().lerp(b, k / L);
      if (on) seg(par, a, c, r, mat);
      a = c; L -= k; reste -= k;
      if (reste <= 1e-6) { on = !on; reste = on ? 5 : 4; }
    }
  }
}
const sansFil = (t) => /wi-?fi|5g|4g|bluetooth|vdo/i.test(t || "");
const COUL_T = [["xlr", "#e67e22"], ["hdm", "#2d6cdf"], ["usb", "#8e44ad"], ["rj4", "#27ae60"], ["jac", "#c0392b"], ["wi-", "#7f8c8d"], ["5g", "#16a085"]];
const coul = (t) => (COUL_T.find(([k]) => (t || "").toLowerCase().startsWith(k)) || [0, "#666"])[1];

function fils() {
  vider(groupeFils);
  for (const e of etiquettes) e.el.remove();
  etiquettes.length = 0;
  const paq = new Map();
  for (const c of S0.cables) {
    if (!objets.has(c.de.a) || !objets.has(c.vers.a) || c.de.a === c.vers.a) continue;
    const t = (c.type || "?").split(" ")[0], k = [c.de.a, c.vers.a].sort().join("|") + "|" + t;
    if (!paq.has(k)) paq.set(k, { a: c.de.a, b: c.vers.a, t, liste: [] });
    paq.get(k).liste.push(c);
  }
  const parPaire = new Map();
  for (const q of paq.values()) {
    const pk = [q.a, q.b].sort().join("|");
    q.i = parPaire.get(pk) || 0; parPaire.set(pk, q.i + 1);
    const ga = objets.get(q.a), gb = objets.get(q.b);
    const pa = ga.position.clone().add(ga.userData.centre).setY(0), pb = gb.position.clone().add(gb.userData.centre).setY(0);
    const off = q.i * 5, n = q.liste.length, coulq = coul(q.t);
    const terne = sel && q.a !== sel && q.b !== sel;
    const mat = new T.MeshStandardMaterial({ color: coulq, roughness: 0.5, transparent: terne, opacity: terne ? 0.15 : 1 });
    const r = 0.7 + Math.min(n, 8) * 0.18, tir = sansFil(q.t) || q.liste.every((x) => x.occ);
    let pos;
    if (sansFil(q.t)) {
      const h1 = ga.userData.haut, h2 = gb.userData.haut;
      const courbe = new T.QuadraticBezierCurve3(new T.Vector3(pa.x, h1, pa.z),
        new T.Vector3((pa.x + pb.x) / 2, Math.max(h1, h2) + 70 + off * 2, (pa.z + pb.z) / 2), new T.Vector3(pb.x, h2, pb.z));
      trace(groupeFils, courbe.getPoints(40), 0.6, mat, true);
      pos = courbe.getPoint(0.5);
    } else {
      const y = 0.9 + q.i * 0.1;
      const p1 = new T.Vector3(pa.x + off, y, pa.z + off), p2 = new T.Vector3(pb.x + off, y, pa.z + off), p3 = new T.Vector3(pb.x + off, y, pb.z + off);
      trace(groupeFils, [p1, p2, p3], r, mat, tir);
      pos = p2.clone();
    }
    if (!terne) etiquette(`${n > 1 ? n + " × " : ""}${q.t}`, pos.setY(pos.y + 3), "etq-c", coulq);
  }
  for (const [id, g] of objets) {
    const a = S0.appareils.find((x) => x.id === id);
    const p = g.position.clone().add(g.userData.centre).setY(g.userData.haut + 6);
    etiquette(a.nom, p, "etq-a" + (id === sel ? " sel" : "") + (sel && !estProche(id) ? " terne" : ""));
  }
}
function estProche(id) {
  return id === sel || S0.cables.some((c) => (c.de.a === sel && c.vers.a === id) || (c.vers.a === sel && c.de.a === id));
}
function etiquette(txt, pos, cls, c) {
  const el = document.createElement("div");
  el.className = cls; el.textContent = txt; if (c) el.style.color = c;
  calqueEt.append(el); etiquettes.push({ el, pos });
}
function dessiner() {
  if (!cadre()) return;
  placerCam();
  ren.render(scene, cam);
  const w = cont.clientWidth, h = cont.clientHeight;
  for (const { el, pos } of etiquettes) {
    const v = pos.clone().project(cam);
    el.style.transform = `translate(${((v.x + 1) / 2) * w}px,${((1 - v.y) / 2) * h}px) translate(-50%,-100%)`;
  }
}
function ajuster() {
  if (!objets.size || !cadre()) { ajusterEnAttente = true; return; }
  ajusterEnAttente = false;
  const bb = new T.Box3().setFromObject(groupeApps);
  bb.getCenter(cible); cible.y = 0;
  lum.position.set(cible.x - 350, 700, cible.z + 250); lum.target.position.copy(cible);
  cam.zoom = 1; cam.updateProjectionMatrix(); placerCam();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const x of [bb.min.x, bb.max.x]) for (const y of [0, bb.max.y + 15]) for (const z of [bb.min.z, bb.max.z]) {
    const v = new T.Vector3(x, y, z).project(cam);
    x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
  }
  cam.zoom = Math.min(1.85 / (x1 - x0), 1.8 / (y1 - y0));
  cam.updateProjectionMatrix();
  dessiner();
}
function surSol(nx, ny) {
  ray.setFromCamera({ x: nx, y: ny }, cam);
  const p = new T.Vector3();
  return ray.ray.intersectPlane(solPlan, p) ? p : null;
}
function ndc(e) {
  const r = ren.domElement.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 };
}
function tourner(sens) {
  az += (sens * Math.PI) / 4; dessiner();
}

// ---------------------------------------------------------------- souris et doigts
let gl = null, pince = null;
const doigts = new Map();
function milieuEcart() {
  const [a, b] = [...doigts.values()];
  return { m: ndc({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }), d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
}
function bas(e) {
  doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  ren.domElement.setPointerCapture(e.pointerId);
  if (doigts.size >= 2) {
    // deux doigts : on abandonne le déplacement d'appareil en cours et on passe en zoom / déplacement de la vue
    if (gl && gl.id && gl.bouge) {
      const a = S0.appareils.find((x) => x.id === gl.id);
      a.iso.x = gl.orig.x; a.iso.y = gl.orig.z; gl.g.position.copy(gl.orig); fils();
    }
    gl = null;
    if (doigts.size === 2) {
      const { m, d } = milieuEcart();
      pince = { d0: d, z0: cam.zoom, cible0: cible.clone(), p0: surSol(m.x, m.y) };
    }
    return;
  }
  const n = ndc(e);
  ray.setFromCamera(n, cam);
  const hit = ray.intersectObjects(groupeApps.children, true).find((h) => !h.object.userData.decor);
  let g = hit?.object; while (g && !g.userData.id) g = g.parent;
  gl = { id: g?.userData.id, g, x: e.clientX, y: e.clientY, bouge: false, p0: surSol(n.x, n.y), cible0: cible.clone(),
    orig: g ? g.position.clone() : null, avant: JSON.stringify(S0) };
}
function bouge(e) {
  if (doigts.has(e.pointerId)) doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pince && doigts.size === 2) {
    const { m, d } = milieuEcart();
    cam.zoom = Math.min(12, Math.max(0.15, pince.z0 * d / pince.d0)); cam.updateProjectionMatrix();
    cible.copy(pince.cible0); placerCam();
    const p = surSol(m.x, m.y);
    if (p && pince.p0) cible.copy(pince.cible0).add(pince.p0.clone().sub(p));
    dessiner();
    return;
  }
  if (!gl) return;
  if (!gl.bouge && Math.hypot(e.clientX - gl.x, e.clientY - gl.y) > 4) gl.bouge = true;
  if (!gl.bouge || !gl.p0) return;
  const n = ndc(e);
  if (gl.id) {
    const p = surSol(n.x, n.y); if (!p) return;
    const a = S0.appareils.find((x) => x.id === gl.id);
    a.iso.x = Math.round((gl.orig.x + p.x - gl.p0.x) / 5) * 5;
    a.iso.y = Math.round((gl.orig.z + p.z - gl.p0.z) / 5) * 5;
    gl.g.position.set(a.iso.x, 0, a.iso.y);
    fils(); dessiner();
  } else {
    // déplacement de la vue : le point du sol saisi reste sous la souris
    cible.copy(gl.cible0); placerCam();
    const p = surSol(n.x, n.y); if (!p) return;
    cible.copy(gl.cible0).add(gl.p0.clone().sub(p)); dessiner();
  }
}
function haut(e) {
  doigts.delete(e.pointerId);
  if (pince) { if (doigts.size < 2) pince = null; return; }
  if (e.type === "pointercancel") { gl = null; return; }
  if (!gl) return;
  const g = gl; gl = null;
  if (g.bouge && g.id) cb.fin(g.avant);
  else if (!g.bouge) cb.select(g.id || null);
}
function molette(e) {
  e.preventDefault();
  const n = ndc(e), avant = surSol(n.x, n.y);
  cam.zoom = Math.min(12, Math.max(0.15, cam.zoom * (e.deltaY > 0 ? 1 / 1.12 : 1.12)));
  cam.updateProjectionMatrix(); placerCam();
  const apres = surSol(n.x, n.y);
  if (avant && apres) cible.add(avant.sub(apres));
  dessiner();
}

return { init, MODELES, devinerModele };
})();
