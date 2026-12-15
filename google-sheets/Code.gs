// Régie de l'église : le site enregistre ses appareils et ses câbles dans ce Google Sheet.
// À coller dans Extensions > Apps Script, puis Déployer > Nouveau déploiement > Application Web.

// Facultatif : un mot de passe. S'il n'est pas vide, il faut le mettre aussi dans le site (Fichier > Google Sheets).
const CLE_ACCES = "";

const ENT_CABLES = ["N°", "Type", "De", "Prise de départ", "Vers", "Prise d'arrivée", "À la demande", "Remarque",
  "id", "de_id", "de_prise", "vers_id", "vers_prise"];
const ENT_APPAREILS = ["id", "Nom", "Famille", "Modèle 3D", "Nombre dessiné", "Rotation", "3D x", "3D y",
  "Câblage x", "Câblage y", "Largeur", "Profondeur", "Hauteur", "Prises (ne pas modifier)"];

function doGet(e) {
  if (CLE_ACCES && (e.parameter.cle || "") !== CLE_ACCES) return reponse({ erreur: "mot de passe" });
  return reponse(lire());
}

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  if (CLE_ACCES && d.cle !== CLE_ACCES) return reponse({ erreur: "mot de passe" });
  if (!d.etat || !Array.isArray(d.etat.appareils) || !Array.isArray(d.etat.cables)) return reponse({ erreur: "données invalides" });
  const verrou = LockService.getScriptLock();
  verrou.waitLock(15000);
  try {
    ecrire(d.etat);
  } finally {
    verrou.releaseLock();
  }
  return reponse({ ok: true });
}

function reponse(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function feuille(nom, position) {
  const ss = SpreadsheetApp.getActive();
  return ss.getSheetByName(nom) || ss.insertSheet(nom, position);
}

function texte(v) {
  return v === null || v === undefined ? "" : String(v);
}

function lire() {
  const va = feuille("Appareils", 1).getDataRange().getValues();
  const vc = feuille("Câbles", 0).getDataRange().getValues();
  if (va.length < 2) return { vide: true };
  const appareils = va.slice(1).filter(function (r) { return r[0] !== ""; }).map(function (r) {
    const a = {
      id: texte(r[0]), nom: texte(r[1]), fam: texte(r[2]) || "autre", ports: JSON.parse(r[13] || "[]"),
      iso: { x: Number(r[6]) || 0, y: Number(r[7]) || 0 }, cab: { x: Number(r[8]) || 0, y: Number(r[9]) || 0 },
      forme: { l: Number(r[10]) || 30, p: Number(r[11]) || 24, h: Number(r[12]) || 14 },
    };
    if (r[3] !== "") a.modele = texte(r[3]);
    if (r[4] !== "") a.nb = Number(r[4]);
    if (r[5] !== "") a.rot = Number(r[5]);
    return a;
  });
  const cables = vc.slice(1).filter(function (r) { return r[8] !== ""; }).map(function (r) {
    return {
      id: texte(r[8]), n: texte(r[0]), type: texte(r[1]),
      occ: r[6] === true || texte(r[6]).toLowerCase() === "oui", rem: texte(r[7]),
      de: { a: texte(r[9]), p: texte(r[10]) }, vers: { a: texte(r[11]), p: texte(r[12]) },
    };
  });
  return { version: 2, appareils: appareils, cables: cables };
}

function ecrire(e) {
  const parId = {};
  e.appareils.forEach(function (a) { parId[a.id] = a; });
  const nom = function (id) { return parId[id] ? parId[id].nom : "?"; };
  const prise = function (id, p) {
    const a = parId[id];
    const q = a ? a.ports.filter(function (x) { return x.id === p; })[0] : null;
    return q ? q.nom : "?";
  };
  const lc = e.cables.map(function (c) {
    return [texte(c.n), texte(c.type), nom(c.de.a), prise(c.de.a, c.de.p), nom(c.vers.a), prise(c.vers.a, c.vers.p),
      c.occ ? "oui" : "", texte(c.rem), c.id, c.de.a, c.de.p, c.vers.a, c.vers.p];
  });
  const la = e.appareils.map(function (a) {
    const f = a.forme || {};
    return [a.id, a.nom, a.fam, texte(a.modele), texte(a.nb), texte(a.rot), a.iso.x, a.iso.y, a.cab.x, a.cab.y,
      texte(f.l), texte(f.p), texte(f.h), JSON.stringify(a.ports)];
  });
  poser(feuille("Câbles", 0), ENT_CABLES, lc, 9);
  poser(feuille("Appareils", 1), ENT_APPAREILS, la, 0);
}

function poser(f, entetes, lignes, colonnesCachees) {
  f.clearContents();
  f.getRange(1, 1, 1, entetes.length).setValues([entetes]).setFontWeight("bold").setBackground("#111214").setFontColor("#ffffff");
  if (lignes.length) f.getRange(2, 1, lignes.length, entetes.length).setNumberFormat("@").setValues(lignes);
  f.setFrozenRows(1);
  // les colonnes techniques (identifiants) restent cachées pour garder l'onglet lisible
  if (colonnesCachees) f.hideColumns(colonnesCachees, entetes.length - colonnesCachees + 1);
}
