{
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const CLE = "regie-eglise-v1";
const FAM = { son: ["Son", "#e67e22"], video: ["Projection", "#2d6cdf"], live: ["Live", "#8e44ad"], reseau: ["Réseau", "#27ae60"], autre: ["Autre", "#7f8c8d"] };
const TYPES = [["XLR", "#e67e22"], ["HDMI", "#2d6cdf"], ["USB-C", "#8e44ad"], ["RJ45", "#27ae60"], ["Jack", "#c0392b"], ["Wi-Fi", "#7f8c8d"], ["5G", "#16a085"]];
const SENS = { in: "Entrée", out: "Sortie", io: "Entrée et sortie" };
const sansFil = (t) => /wi-?fi|5g|4g|bluetooth|vdo/i.test(t || "");
const coul = (t) => (TYPES.find(([k]) => (t || "").toLowerCase().startsWith(k.toLowerCase().slice(0, 3))) || [0, "#666"])[1];
const tirets = (c) => c.occ || sansFil(c.type);

// ------------------------------------------------------------------ état
let S, hist = [], sel = null, attente = null, focusCab = null, V = null, Z = 1;
function charger() {
  try {
    const d = JSON.parse(localStorage.getItem(CLE));
    if (d && Array.isArray(d.appareils) && Array.isArray(d.cables)) {
      if ((d.version || 1) < 2) {
        // version 1 : position 3D au coin de la boîte et pas de modèle ; on reprend celles du schéma de départ
        for (const a of d.appareils) {
          const o = window.REGIE_INITIALE.appareils.find((x) => x.id === a.id);
          if (o) { a.iso = { ...o.iso }; a.modele = a.modele || o.modele; }
          else a.iso = { x: a.iso.x + (a.forme?.l || 0) / 2, y: a.iso.y + (a.forme?.p || 0) / 2 };
        }
        d.version = 2;
      }
      return d;
    }
  } catch (e) {}
  return structuredClone(window.REGIE_INITIALE);
}
S = charger();
const sauverLocal = () => { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) {} };
const sauver = () => { sauverLocal(); planifierEnvoi(); };

// ------------------------------------------------------------------ Google Sheets
const CLE_SYNC = "regie-eglise-sheets";
let sync = {};
try { sync = JSON.parse(localStorage.getItem(CLE_SYNC)) || {}; } catch (e) {}
let minuterie = null, envoiEnCours = false, enAttente = false;
function etatSync(txt, cls = "") {
  const el = document.getElementById("sync");
  el.textContent = txt; el.className = cls; el.hidden = !sync.url;
  const g = document.getElementById("gEtat"); if (g) g.textContent = sync.url ? txt : "Pas connecté : tout reste sur ce PC.";
}
function planifierEnvoi() {
  if (!sync.url) return;
  enAttente = true; etatSync("Modifications à enregistrer…", "attente");
  clearTimeout(minuterie); minuterie = setTimeout(envoyer, 1500);
}
async function envoyer() {
  if (!sync.url) return;
  if (envoiEnCours) { planifierEnvoi(); return; }
  envoiEnCours = true; enAttente = false;
  etatSync("Enregistrement dans Google Sheets…", "attente");
  try {
    const r = await fetch(sync.url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ cle: sync.cle || "", etat: S }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.erreur || "refusé");
    etatSync("Enregistré dans Google Sheets", "ok");
  } catch (e) {
    enAttente = true;
    etatSync(e.message === "mot de passe" ? "Google Sheets : mot de passe refusé" : "Google Sheets injoignable : gardé sur ce PC", "erreur");
  } finally { envoiEnCours = false; }
}
async function recharger() {
  if (!sync.url || enAttente || envoiEnCours) return;
  etatSync("Lecture de Google Sheets…", "attente");
  try {
    const u = sync.url + (sync.url.includes("?") ? "&" : "?") + "cle=" + encodeURIComponent(sync.cle || "");
    const j = await (await fetch(u)).json();
    if (j.erreur) throw new Error(j.erreur);
    if (j.vide) { await envoyer(); return; }          // Sheet tout neuf : on y met le schéma actuel
    if (enAttente) return;                            // une modification a été faite pendant la lecture
    S = j; if (sel && !app(sel)) sel = null;
    sauverLocal(); rendre();
    etatSync("À jour avec Google Sheets", "ok");
  } catch (e) {
    etatSync(e.message === "mot de passe" ? "Google Sheets : mot de passe refusé" : "Google Sheets injoignable : gardé sur ce PC", "erreur");
  }
}
function modif(fn) {
  hist.push(JSON.stringify(S));
  if (hist.length > 100) hist.shift();
  fn(); sauver(); rendre();
}
function annuler() {
  if (!hist.length) return;
  S = JSON.parse(hist.pop());
  if (sel && !app(sel)) sel = null;
  sauver(); rendre();
}
const app = (id) => S.appareils.find((a) => a.id === id);
const port = (a, pid) => a?.ports.find((p) => p.id === pid);
const nomPort = (e) => { const a = app(e.a); return `${a?.nom ?? "?"} · ${port(a, e.p)?.nom ?? "?"}`; };
const branche = (a, p) => S.cables.some((c) => (c.de.a === a.id && c.de.p === p.id) || (c.vers.a === a.id && c.vers.p === p.id));
const nouvelId = (pre) => pre + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
function prochainNumero() {
  const m = Math.max(0, ...S.cables.map((c) => parseInt((c.n || "").replace(/\D/g, "")) || 0));
  return "C" + String(m + 1).padStart(2, "0");
}

// ------------------------------------------------------------------ vue 3D
let v3 = null, reAjuster = false;
try {
  v3 = Vue3D.init($("#scene3d"), {
    select: (id) => { sel = id; rendreIso(); rendreInfo(); },
    fin: (avant) => { hist.push(avant); sauver(); },
  });
} catch (e) {
  $("#scene3d").innerHTML = `<p class="aide" style="padding:20px">La vue 3D ne peut pas s'afficher sur cet ordinateur (WebGL indisponible). Les vues Câblage et Liste marchent.</p>`;
}
function rendreIso() {
  $("#scene3d").classList.toggle("avec-sel", !!sel);
  if (!v3) return;
  v3.rendre(S, sel);
  if (reAjuster) { reAjuster = false; v3.ajuster(); }
}
$("#bFit").onclick = () => v3?.ajuster();
// noms des appareils et des câbles : masquables pour y voir plus clair (l'appareil sélectionné garde les siens)
function noms(masquer) {
  $("#scene3d").classList.toggle("sans-noms", masquer);
  $("#bNoms").setAttribute("aria-pressed", masquer);
  $("#bNoms").textContent = masquer ? "Afficher les noms" : "Masquer les noms";
  try { localStorage.setItem("regie-eglise-noms", masquer ? "0" : "1"); } catch (e) {}
}
let nomsMasques = false;
try { nomsMasques = localStorage.getItem("regie-eglise-noms") === "0"; } catch (e) {}
noms(nomsMasques);
$("#bNoms").onclick = () => noms(!$("#scene3d").classList.contains("sans-noms"));
$("#bRotG").onclick = () => v3?.tourner(-1);
$("#bRotD").onclick = () => v3?.tourner(1);
$("#types").innerHTML = TYPES.map(([t, c]) => `<span><i class="${sansFil(t) ? "tir" : ""}" style="--c:${c}"></i>${t}</span>`).join("")
  + `<span><i class="tir" style="--c:#666"></i>à la demande</span>`;

function rendreInfo() {
  const a = app(sel), el = $("#info");
  if (!a) {
    el.innerHTML = `<h2>${S.appareils.length} appareils, ${S.cables.filter((c) => c.n).length} câbles</h2>
      <p class="aide">Cliquez un appareil pour voir où chaque prise est branchée. Glissez un appareil pour le déplacer, glissez le sol pour vous promener. Pour zoomer : la molette, ou deux doigts sur téléphone.</p>
      <p class="aide">Pour ajouter un appareil ou un câble, passez par « + Appareil » ou « + Câble » : la vue câblage s'ouvre.</p>`;
    return;
  }
  const f = FAM[a.fam] || FAM.autre;
  const lignes = a.ports.map((p) => {
    const cs = S.cables.filter((c) => (c.de.a === a.id && c.de.p === p.id) || (c.vers.a === a.id && c.vers.p === p.id));
    const txt = cs.length ? cs.map((c) => {
      const autre = c.de.a === a.id && c.de.p === p.id ? c.vers : c.de;
      return `<span class="pastille" style="--c:${coul(c.type)}">${esc(c.n || c.type)}</span> ${esc(nomPort(autre))}`;
    }).join("<br>") : `<span class="libre">libre</span>`;
    return `<tr><td>${esc(p.nom)}</td><td>${txt}</td></tr>`;
  }).join("");
  el.innerHTML = `<h2>${esc(a.nom)}</h2><p class="fam" style="--c:${f[1]}">${f[0]}</p><table>${lignes}</table>
    <div class="ligne-b"><button id="allerCab" class="prim">Modifier dans le câblage</button><button id="tourneApp">Tourner l'appareil</button></div>`;
  $("#allerCab").onclick = () => { focusCab = a.id; location.hash = "cablage"; };
  $("#tourneApp").onclick = () => modif(() => { a.rot = ((a.rot || 0) + 90) % 360; });
}

// ------------------------------------------------------------------ vue câblage
const HT = 30, HL = 22;
// disposition des prises : entrées à gauche, sorties à droite, côte à côte ;
// les prises « entrée et sortie » prennent toute la largeur, en bas
function dispo(a) {
  const ins = a.ports.filter((p) => p.sens === "in"), outs = a.ports.filter((p) => p.sens === "out");
  const ios = a.ports.filter((p) => p.sens === "io");
  const deux = ins.length > 0 && outs.length > 0, pos = {};
  if (deux) { ins.forEach((p, i) => (pos[p.id] = { r: i, c: "g" })); outs.forEach((p, i) => (pos[p.id] = { r: i, c: "d" })); }
  else a.ports.filter((p) => p.sens !== "io").forEach((p, i) => (pos[p.id] = { r: i, c: "1" }));
  const base = deux ? Math.max(ins.length, outs.length) : ins.length + outs.length;
  ios.forEach((p, i) => (pos[p.id] = { r: base + i, c: "io" }));
  return { deux, pos, lignes: base + ios.length };
}
const larg = (a) => a.cab.w || (dispo(a).deux ? 280 : 230);
const hauteur = (a) => HT + dispo(a).lignes * HL + 6;
function dot(a, pid, cote) {
  const r = dispo(a).pos[pid]?.r ?? 0;
  return [a.cab.x + (cote === "d" ? larg(a) : 0), a.cab.y + HT + r * HL + HL / 2];
}
function rendreCab() {
  let W = 600, H = 400;
  const cartes = S.appareils.map((a) => {
    W = Math.max(W, a.cab.x + larg(a)); H = Math.max(H, a.cab.y + hauteur(a));
    const c = (FAM[a.fam] || FAM.autre)[1], d = dispo(a);
    const ports = a.ports.map((p) => {
      const pr = branche(a, p) ? " pris" : "";
      const at = (cote) => attente && attente.a === a.id && attente.p === p.id && attente.cote === cote ? " attente" : "";
      const { r, c: col } = d.pos[p.id];
      const place = `grid-row:${r + 1};grid-column:${col === "d" ? 2 : col === "g" ? 1 : "1 / -1"}`;
      return `<div class="port${col === "d" ? " s" : col === "io" ? " io" : ""}" data-p="${esc(p.id)}" title="${esc(p.nom)} (${esc(SENS[p.sens].toLowerCase())})" style="${place}">${p.sens !== "out" ? `<i class="dot g${pr}${at("g")}" data-cote="g"></i>` : ""}<span>${esc(p.nom)}</span>${p.sens !== "in" ? `<i class="dot d${pr}${at("d")}" data-cote="d"></i>` : ""}</div>`;
    }).join("");
    return `<div class="carte${a.id === sel ? " sel" : ""}" data-id="${esc(a.id)}" style="left:${a.cab.x}px;top:${a.cab.y}px;width:${larg(a)}px;--c:${c}"><header>${esc(a.nom)}</header><div class="corps${d.deux ? " duo" : ""}">${ports}</div></div>`;
  }).join("");
  $("#cartes").innerHTML = cartes;
  rendreFils();
  W += 300; H += 300;
  tailleToile = { W, H };
  const t = $("#toile");
  t.style.width = W + "px"; t.style.height = H + "px";
  $("#fils").setAttribute("width", W); $("#fils").setAttribute("height", H);
  appliquerZoom();
  if (focusCab) {
    const el = document.querySelector(`.carte[data-id="${CSS.escape(focusCab)}"]`);
    focusCab = null;
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" }));
  }
}
function rendreFils() {
  $("#fils").innerHTML = S.cables.map((c) => {
    const a = app(c.de.a), b = app(c.vers.a), pa = port(a, c.de.p), pb = port(b, c.vers.p);
    if (!pa || !pb) return "";
    // une prise "entrée et sortie" se branche du côté où se trouve l'autre appareil
    const droite = b.cab.x >= a.cab.x + larg(a) / 2;
    const ca = pa.sens === "in" ? "g" : pa.sens === "out" ? "d" : (droite ? "d" : "g");
    const cb = pb.sens === "out" ? "d" : pb.sens === "in" ? "g" : (droite ? "g" : "d");
    const [x1, y1] = dot(a, pa.id, ca), [x2, y2] = dot(b, pb.id, cb);
    const k = Math.max(40, Math.abs(x2 - x1) / 2), c1 = x1 + (ca === "d" ? k : -k), c2 = x2 + (cb === "d" ? k : -k);
    const d = `M${x1},${y1}C${c1},${y1} ${c2},${y2} ${x2},${y2}`;
    const lab = [c.n, c.type].filter(Boolean).join(" ");
    return `<g class="fil" data-c="${esc(c.id)}" style="--c:${coul(c.type)}"><path d="${d}"${tirets(c) ? ' stroke-dasharray="6 4"' : ""}/><path class="zone" d="${d}"/><text x="${(x1 + 3 * c1 + 3 * c2 + x2) / 8}" y="${(y1 + y2) / 2 - 4}">${esc(lab)}</text><title>${esc(nomPort(c.de))} → ${esc(nomPort(c.vers))}${c.rem ? "\n" + esc(c.rem) : ""}</title></g>`;
  }).join("");
}
function aide() {
  const el = $("#aide");
  if (attente) { el.textContent = `Départ : ${nomPort(attente)}. Cliquez maintenant la prise d'arrivée (Échap pour annuler).`; el.className = "attente"; }
  else { el.textContent = "Cliquez une prise (rond) puis une autre pour tirer un câble. Glissez un titre pour déplacer l'appareil, cliquez-le pour le modifier."; el.className = ""; }
}

let gC = null;
$("#cartes").addEventListener("pointerdown", (e) => {
  const h = e.target.closest("header");
  if (!h) return;
  const a = app(h.parentElement.dataset.id);
  gC = { a, cx: e.clientX, cy: e.clientY, orig: { ...a.cab }, avant: JSON.stringify(S), bouge: false, el: h.parentElement };
  e.preventDefault();
});
window.addEventListener("pointermove", (e) => {
  if (!gC) return;
  if (!gC.bouge && Math.hypot(e.clientX - gC.cx, e.clientY - gC.cy) > 4) gC.bouge = true;
  if (!gC.bouge) return;
  gC.a.cab.x = Math.max(0, Math.round((gC.orig.x + (e.clientX - gC.cx) / Z) / 10) * 10);
  gC.a.cab.y = Math.max(0, Math.round((gC.orig.y + (e.clientY - gC.cy) / Z) / 10) * 10);
  gC.el.style.left = gC.a.cab.x + "px"; gC.el.style.top = gC.a.cab.y + "px";
  rendreFils();
});
window.addEventListener("pointerup", () => {
  if (!gC) return;
  const g = gC; gC = null;
  if (g.bouge) { hist.push(g.avant); sauver(); rendreCab(); }
  else ouvrirApp(g.a.id);
});
$("#cartes").addEventListener("click", (e) => {
  const d = e.target.closest(".dot");
  if (!d) return;
  const a = d.closest(".carte").dataset.id, p = d.closest(".port").dataset.p, cote = d.dataset.cote;
  if (!attente) attente = { a, p, cote };
  else if (attente.a === a && attente.p === p) attente = null;
  else {
    let de = { a: attente.a, p: attente.p }, vers = { a, p };
    // une prise d'entrée cliquée en premier : on remet le câble dans le sens sortie → entrée
    if (port(app(de.a), de.p).sens === "in" && port(app(a), p).sens !== "in") [de, vers] = [vers, de];
    attente = null;
    ouvrirCable(null, { de, vers });
  }
  aide(); rendreCab();
});
$("#fils").addEventListener("click", (e) => {
  const g = e.target.closest(".fil");
  if (g) ouvrirCable(g.dataset.c);
});
$("#plan").addEventListener("wheel", (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault(); zoomer(e.deltaY > 0 ? 1 / 1.1 : 1.1);
}, { passive: false });
function zoomer(f) { Z = Math.min(2, Math.max(0.3, Z * f)); rendreCab(); }
let tailleToile = { W: 600, H: 400 };
function appliquerZoom() {
  $("#toile").style.transform = `scale(${Z})`;
  $("#espace").style.width = tailleToile.W * Z + "px"; $("#espace").style.height = tailleToile.H * Z + "px";
}
// téléphone : un doigt fait défiler, deux doigts zooment (pincer) et déplacent
let pinceC = null, glisseC = null;
const plan = $("#plan");
function deuxDoigts(e) {
  const r = plan.getBoundingClientRect(), [a, b] = e.touches;
  return { mx: (a.clientX + b.clientX) / 2 - r.left, my: (a.clientY + b.clientY) / 2 - r.top, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 };
}
plan.addEventListener("touchstart", (e) => {
  if (e.touches.length === 1) {
    const t = e.touches[0];
    glisseC = e.target.closest(".carte header, .dot") ? null : { x: t.clientX, y: t.clientY, sl: plan.scrollLeft, st: plan.scrollTop };
    return;
  }
  glisseC = null;
  if (e.touches.length !== 2) return;
  // on n'a pas le droit de redessiner ici : les doigts posés sur une carte perdraient leurs événements
  if (gC) { Object.assign(gC.a.cab, gC.orig); gC.el.style.left = gC.orig.x + "px"; gC.el.style.top = gC.orig.y + "px"; gC = null; rendreFils(); }
  const { mx, my, d } = deuxDoigts(e);
  pinceC = { d0: d, z0: Z, cx: (plan.scrollLeft + mx) / Z, cy: (plan.scrollTop + my) / Z };
}, { passive: true });
plan.addEventListener("touchmove", (e) => {
  if (glisseC && e.touches.length === 1) {
    e.preventDefault();
    const t = e.touches[0];
    plan.scrollLeft = glisseC.sl - (t.clientX - glisseC.x); plan.scrollTop = glisseC.st - (t.clientY - glisseC.y);
    return;
  }
  if (!pinceC || e.touches.length !== 2) return;
  e.preventDefault();
  const { mx, my, d } = deuxDoigts(e);
  Z = Math.min(2, Math.max(0.3, pinceC.z0 * d / pinceC.d0));
  appliquerZoom();
  plan.scrollLeft = pinceC.cx * Z - mx; plan.scrollTop = pinceC.cy * Z - my;
}, { passive: false });
plan.addEventListener("touchend", (e) => { if (e.touches.length < 2) pinceC = null; if (!e.touches.length) glisseC = null; });
plan.addEventListener("touchcancel", () => { pinceC = null; glisseC = null; });
$("#zPlus").onclick = () => zoomer(1.15);
$("#zMoins").onclick = () => zoomer(1 / 1.15);

// ------------------------------------------------------------------ liste des câbles
function rendreListe() {
  const f = $("#filtre").value.trim().toLowerCase();
  const lignes = S.cables.map((c) => [c, [c.n, c.type, nomPort(c.de), nomPort(c.vers), (c.occ ? "à la demande. " : "") + (c.rem || "")]])
    .filter(([, l]) => !f || l.join(" ").toLowerCase().includes(f));
  $("#tCables tbody").innerHTML = lignes.map(([c, l]) =>
    `<tr data-c="${esc(c.id)}">${l.map((v, i) => `<td>${i === 1 ? `<span class="pastille" style="--c:${coul(c.type)}">${esc(v)}</span>` : esc(v)}</td>`).join("")}</tr>`).join("");
  $("#compte").textContent = `${lignes.length} liaison${lignes.length > 1 ? "s" : ""}`;
}
$("#filtre").addEventListener("input", rendreListe);
$("#tCables").addEventListener("click", (e) => { const tr = e.target.closest("tr[data-c]"); if (tr) ouvrirCable(tr.dataset.c); });

// ------------------------------------------------------------------ fenêtre appareil
const dApp = $("#dApp");
let enCours = null;
$("#fFam").innerHTML = Object.entries(FAM).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join("");
$("#fMod").innerHTML = `<option value="">Automatique (d'après le nom)</option>` + Object.entries(Vue3D.MODELES).map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
function lignePort(p = { id: "", nom: "", sens: "in" }) {
  const d = document.createElement("div");
  d.className = "lp"; d.dataset.id = p.id;
  d.innerHTML = `<input placeholder="Nom de la prise, ex. Sortie HDMI" aria-label="Nom de la prise"><select aria-label="Sens">${Object.entries(SENS).map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select><button type="button">Retirer</button>`;
  d.querySelector("input").value = p.nom; d.querySelector("select").value = p.sens;
  d.querySelector("button").onclick = () => d.remove();
  $("#fPorts").append(d);
}
$("#fAddPort").onclick = () => { lignePort(); $("#fPorts").lastElementChild.querySelector("input").focus(); };
function ouvrirApp(id) {
  const a = id ? app(id) : null;
  enCours = id;
  $("#dAppT").textContent = a ? "Modifier l'appareil" : "Nouvel appareil";
  $("#fNom").value = a?.nom || "";
  $("#fFam").value = a?.fam || "live";
  $("#fMod").value = a?.modele || "";
  $("#fNb").value = a?.nb || "";
  $("#fPorts").innerHTML = "";
  (a?.ports || [{ id: "", nom: "", sens: "in" }]).forEach(lignePort);
  const fo = a?.forme || { l: 30, p: 24, h: 14 };
  $("#fL").value = fo.l; $("#fP").value = fo.p; $("#fH").value = fo.h;
  $("#fSupprApp").hidden = !a;
  dApp.returnValue = "";
  dApp.showModal();
}
$("#fSupprApp").onclick = () => {
  const id = enCours;
  dApp.close("annuler");
  modif(() => {
    S.appareils = S.appareils.filter((a) => a.id !== id);
    S.cables = S.cables.filter((c) => c.de.a !== id && c.vers.a !== id);
    if (sel === id) sel = null;
  });
};
dApp.addEventListener("close", () => {
  if (dApp.returnValue !== "ok") return;
  const nom = $("#fNom").value.trim();
  if (!nom) return;
  const lignes = [...$("#fPorts").children].map((d) => ({ id: d.dataset.id, nom: d.querySelector("input").value.trim(), sens: d.querySelector("select").value })).filter((p) => p.nom);
  const forme = { l: +$("#fL").value || 30, p: +$("#fP").value || 24, h: +$("#fH").value || 14 };
  modif(() => {
    let a = app(enCours);
    if (!a) {
      a = { id: nouvelId("a"), nom, fam: $("#fFam").value, ports: [], forme, iso: placeIso($("#fFam").value, forme), cab: placeCab() };
      S.appareils.push(a);
    }
    let n = Math.max(0, ...a.ports.map((p) => parseInt(p.id.slice(1)) || 0));
    const ports = lignes.map((p) => ({ id: p.id || "p" + ++n, nom: p.nom, sens: p.sens }));
    const gardes = new Set(ports.map((p) => p.id));
    S.cables = S.cables.filter((c) => !((c.de.a === a.id && !gardes.has(c.de.p)) || (c.vers.a === a.id && !gardes.has(c.vers.p))));
    Object.assign(a, { nom, fam: $("#fFam").value, ports, forme, modele: $("#fMod").value || undefined, nb: +$("#fNb").value || undefined });
    sel = a.id; focusCab = a.id;
  });
});
function libreIso(x, y) {
  return !S.appareils.some((b) => Math.hypot(b.iso.x - x, b.iso.y - y) < 80);
}
function placeIso(fam, f) {
  const meme = S.appareils.filter((a) => a.fam === fam);
  const base = meme.length ? meme : S.appareils;
  const cx = base.length ? base.reduce((s, a) => s + a.iso.x, 0) / base.length : 0;
  const cy = base.length ? base.reduce((s, a) => s + a.iso.y, 0) / base.length : 0;
  for (let r = 0; r < 1500; r += 40)
    for (let t = 0; t < 16; t++) {
      const x = Math.round((cx + r * Math.cos(t * Math.PI / 8)) / 10) * 10, y = Math.round((cy + r * Math.sin(t * Math.PI / 8)) / 10) * 10;
      if (libreIso(x, y)) return { x, y };
    }
  return { x: cx + 400, y: cy };
}
function placeCab() {
  // première place libre en partant du coin visible de la toile
  const pl = $("#plan");
  const x0 = Math.max(0, Math.round(pl.scrollLeft / Z / 10) * 10), y0 = Math.max(0, Math.round(pl.scrollTop / Z / 10) * 10);
  const libre = (x, y) => !S.appareils.some((b) => x < b.cab.x + larg(b) + 30 && b.cab.x < x + 260 && y < b.cab.y + hauteur(b) + 40 && b.cab.y < y + 140);
  for (let dy = 0; dy < 4000; dy += 40) for (let dx = 0; dx < 1600; dx += 60) if (libre(x0 + dx, y0 + dy)) return { x: x0 + dx, y: y0 + dy };
  return { x: x0, y: y0 };
}

// ------------------------------------------------------------------ fenêtre câble
const dCable = $("#dCable");
let cableEnCours = null;
$("#lTypes").innerHTML = TYPES.map(([t]) => `<option value="${t}">`).join("");
function remplirApps(sAp) {
  sAp.innerHTML = [...S.appareils].sort((a, b) => a.nom.localeCompare(b.nom, "fr")).map((a) => `<option value="${esc(a.id)}">${esc(a.nom)}</option>`).join("");
}
function remplirPorts(sAp, sP, val) {
  const a = app(sAp.value);
  sP.innerHTML = (a?.ports || []).map((p) => `<option value="${esc(p.id)}">${esc(p.nom)}${branche(a, p) ? " (occupée)" : ""}</option>`).join("");
  if (val) sP.value = val;
}
$("#cDeA").onchange = () => remplirPorts($("#cDeA"), $("#cDeP"));
$("#cVersA").onchange = () => remplirPorts($("#cVersA"), $("#cVersP"));
function devinerType(...noms) {
  const t = noms.join(" ").toLowerCase();
  if (t.includes("wi-fi")) return "Wi-Fi";
  for (const [k] of TYPES) if (t.includes(k.toLowerCase())) return k;
  if (t.includes("ethernet")) return "RJ45";
  if (/\bin \d|retour|enceinte|micro/.test(t)) return "XLR";
  return "";
}
function ouvrirCable(id, neuf) {
  const c = id ? S.cables.find((k) => k.id === id) : null;
  cableEnCours = id;
  const de = c?.de || neuf?.de || { a: S.appareils[0]?.id }, vers = c?.vers || neuf?.vers || { a: S.appareils[1]?.id };
  for (const s of ["#cDeA", "#cVersA"]) remplirApps($(s));
  $("#cDeA").value = de.a; remplirPorts($("#cDeA"), $("#cDeP"), de.p);
  $("#cVersA").value = vers.a; remplirPorts($("#cVersA"), $("#cVersP"), vers.p);
  const type = c?.type ?? (neuf ? devinerType(nomPort(neuf.de), nomPort(neuf.vers)) : "");
  $("#cType").value = type;
  $("#cNum").value = c ? c.n : (sansFil(type) ? "" : prochainNumero());
  $("#cRem").value = c?.rem || "";
  $("#cOcc").checked = !!c?.occ;
  $("#dCableT").textContent = c ? `Câble ${c.n || c.type}` : "Nouveau câble";
  $("#cSuppr").hidden = !c;
  dCable.returnValue = "";
  dCable.showModal();
}
$("#cSuppr").onclick = () => {
  const id = cableEnCours;
  dCable.close("annuler");
  modif(() => { S.cables = S.cables.filter((c) => c.id !== id); });
};
dCable.addEventListener("close", () => {
  if (dCable.returnValue !== "ok") return;
  const v = {
    n: $("#cNum").value.trim(), type: $("#cType").value.trim() || "?",
    de: { a: $("#cDeA").value, p: $("#cDeP").value }, vers: { a: $("#cVersA").value, p: $("#cVersP").value },
    rem: $("#cRem").value.trim(), occ: $("#cOcc").checked,
  };
  if (!v.de.p || !v.vers.p) return;
  modif(() => {
    const c = S.cables.find((k) => k.id === cableEnCours);
    if (c) Object.assign(c, v); else S.cables.push({ id: nouvelId("k"), ...v });
  });
});

// ------------------------------------------------------------------ fichier
function telecharger(nom, texte, type) {
  const u = URL.createObjectURL(new Blob([texte], { type }));
  const l = Object.assign(document.createElement("a"), { href: u, download: nom });
  document.body.append(l); l.click(); l.remove();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
$("#bExport").onclick = () => telecharger("regie.json", JSON.stringify(S, null, 2), "application/json");
$("#bCsv").onclick = () => {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const l = [["N°", "Type", "De", "Vers", "À la demande", "Remarque"], ...S.cables.map((c) => [c.n, c.type, nomPort(c.de), nomPort(c.vers), c.occ ? "oui" : "", c.rem])];
  telecharger("cables.csv", "﻿" + l.map((r) => r.map(q).join(";")).join("\r\n"), "text/csv");
};
$("#fImport").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!Array.isArray(d.appareils) || !Array.isArray(d.cables)) throw new Error();
    modif(() => { S = d; sel = null; reAjuster = true; });
  } catch (err) { $("#aide").textContent = "Ce fichier n'est pas un export de la régie."; }
};
$("#bSheets").onclick = () => {
  $("#gUrl").value = sync.url || ""; $("#gCle").value = sync.cle || "";
  etatSync(document.getElementById("sync").textContent || "Pas encore lu.", document.getElementById("sync").className);
  $("#dSheets").returnValue = ""; $("#dSheets").showModal();
};
$("#dSheets").addEventListener("close", () => {
  if ($("#dSheets").returnValue !== "ok") return;
  const url = $("#gUrl").value.trim();
  sync = url ? { url, cle: $("#gCle").value } : {};
  try { localStorage.setItem(CLE_SYNC, JSON.stringify(sync)); } catch (e) {}
  enAttente = false; recharger();
});
$("#gCouper").onclick = () => {
  sync = {}; try { localStorage.removeItem(CLE_SYNC); } catch (e) {}
  clearTimeout(minuterie); enAttente = false; etatSync("");
  $("#dSheets").close("annuler");
};
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") recharger(); });
$("#bReset").onclick = () => { $("#dReset").returnValue = ""; $("#dReset").showModal(); };
$("#dReset").addEventListener("close", () => {
  if ($("#dReset").returnValue === "ok") modif(() => { S = structuredClone(window.REGIE_INITIALE); sel = null; reAjuster = true; });
});
document.querySelectorAll(".menu button, .menu label").forEach((b) => b.addEventListener("click", () => setTimeout(() => b.closest("details").open = false, 0)));

// ------------------------------------------------------------------ navigation
$("#bApp").onclick = () => { if (location.hash !== "#cablage") location.hash = "cablage"; ouvrirApp(null); };
$("#bCable").onclick = () => {
  if (location.hash !== "#cablage") location.hash = "cablage";
  ouvrirCable(null, sel ? { de: { a: sel, p: app(sel).ports[0]?.id }, vers: { a: S.appareils.find((a) => a.id !== sel)?.id } } : null);
};
$("#bUndo").onclick = annuler;
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.target.closest("input,select,dialog")) { e.preventDefault(); annuler(); }
  if (e.key === "Escape" && attente) { attente = null; aide(); rendreCab(); }
});
function vueActive() { return ["vue-3d", "cablage", "cables"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "vue-3d"; }
function rendre() {
  const v = vueActive();
  if (v === "vue-3d") { rendreIso(); rendreInfo(); }
  if (v === "cablage") { rendreCab(); aide(); }
  if (v === "cables") rendreListe();
}
function router() {
  const v = vueActive();
  document.querySelectorAll(".vue").forEach((s) => s.classList.toggle("visible", s.id === v));
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("actif", a.dataset.vue === v));
  rendre();
}
window.addEventListener("hashchange", router);
router();
if (sync.url) recharger();
}
