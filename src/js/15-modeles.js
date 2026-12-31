import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/* =====================================================================
   MODÈLES BLENDER (.glb) — chargés par lots : « commun » au démarrage, puis
   un lot par monde. Un modèle absent ou en échec renvoie null : le jeu garde
   alors l'ancien visuel généré par le code.
   Sources (scripts Blender, références culturelles) : dossier cultureci_blender.
   ===================================================================== */
const LOTS = {
  commun: { heros: 'models/commun/heros.glb', bia: 'models/commun/bia.glb', personnages: 'models/commun/personnages_akan.glb', objets: 'models/commun/objets.glb', communs: 'models/commun/communs.glb', ateliers: 'models/commun/ateliers.glb' },
  decor: { decor: 'models/commun/decor.glb', manguier: 'models/akan/manguier.glb' }, // végétation, objets et animaux des quatre mondes
  akan: { case: 'models/akan/case.glb', batiments: 'models/akan/batiments.glb', cases_akan: 'models/akan/cases.glb' },
  gour: { gour: 'models/gour/batiments.glb', cases_gour: 'models/gour/cases.glb' },
  mande: { mande: 'models/mande/batiments.glb', cases_mande: 'models/mande/cases.glb', pirogue: 'models/commun/pirogue.glb' }, krou: { krou: 'models/krou/batiments.glb', cases_krou: 'models/krou/cases.glb' },
  musee: { musee: 'models/musee/musee.glb' },
};
const SILENCE_MAX = 20000, DELAI_MAX = 240000; // ms : sans aucune donnée reçue, ou au total, avant de garder les anciens visuels
const prets = {}, enCours = {};
let dernierOctet = 0, recus = 0; // communs à tous les fichiers : le navigateur peut les recevoir l'un après l'autre

function lire(nom, url) {
  let vu = 0, veille; const debut = dernierOctet = performance.now();
  const chargement = new GLTFLoader().loadAsync(url, e => { dernierOctet = performance.now(); recus += e.loaded - vu; vu = e.loaded; }).then(gltf => {
    // Matériaux et géométries sont partagés par toutes les copies : jamais libérés avec un monde
    gltf.scene.traverse(o => { if (o.isMesh) { o.material.userData.keep = true; o.material.shadowSide = THREE.DoubleSide; o.castShadow = o.receiveShadow = true; } });
    prets[nom] = gltf;
  });
  const delai = new Promise((_, non) => { veille = setInterval(() => { const t = performance.now(); if (t - dernierOctet > SILENCE_MAX || t - debut > DELAI_MAX) non(new Error('délai dépassé')); }, 1000); });
  return Promise.race([chargement, delai]).catch(e => console.info(`Modèle « ${nom} » indisponible, ancien visuel conservé (${e.message || e})`)).finally(() => clearInterval(veille));
}
/** Charge un lot (une seule fois ; un fichier manqué est redemandé au chargement suivant) ; ne rejette jamais. */
export function chargerLot(lot, suivi) {
  if (!LOTS[lot] || location.protocol === 'file:') return Promise.resolve(); // double-clic : le navigateur interdit la lecture de fichiers voisins
  const manquants = Object.entries(LOTS[lot]).filter(([nom]) => !prets[nom]);
  enCours[lot] ||= Promise.all(manquants.map(([nom, url]) => lire(nom, url))).finally(() => { enCours[lot] = null; });
  if (!suivi || !manquants.length) return enCours[lot];
  const affichage = setInterval(() => suivi((recus / 1e6).toFixed(1).replace('.', ',')), 400); // Mo reçus, pour l'écran de chargement
  return enCours[lot].finally(() => clearInterval(affichage));
}
export const modele = nom => prets[nom] || null;

/** Maillages d'un niveau de détail : [{ geometry, material }] */
export function niveau(nom, n) {
  const [fichier, piece] = nom.split(':'); // « decor:palm » : pièce d'un fichier groupé
  const racine = modele(fichier)?.scene.getObjectByName(`${piece || nomObjet[fichier]}_LOD${n}`), liste = [];
  racine?.traverse(o => { if (o.isMesh) liste.push(o); });
  return liste;
}
const nomObjet = { case: 'case_akan', manguier: 'manguier', bia: 'bia' };

/** Objet isolé (musée, inventaire, monde) avec version allégée au loin ; null si le modèle manque */
export function objetModele(nom, echelle, distance = 9) {
  const pres = niveau(nom, 0), loin = niveau(nom, 1); if (!pres.length) return null;
  const g = new THREE.Group(), lod = new THREE.LOD(), copie = l => { const n = new THREE.Group(); l.forEach(m => n.add(m.clone())); return n; };
  lod.addLevel(copie(pres), 0); if (loin.length) lod.addLevel(copie(loin), distance);
  lod.scale.setScalar(echelle); g.add(lod); return g;
}

/** Géométrie seule d'une pièce, pour garder une matière propre au jeu ; null si le modèle manque */
export const geometrieModele = (nom, n = 0) => niveau(nom, n)[0]?.geometry || null;
/** Colore une pièce claire (salles du musée) ; une seule matière par couleur */
const teintes = {};
export function teinter(objet, couleur) {
  objet?.traverse(o => { if (o.isMesh) { const cle = o.material.name + couleur; o.material = teintes[cle] ||= Object.assign(o.material.clone(), { color: new THREE.Color(couleur) }); o.material.userData.keep = true; } });
  return objet;
}

/** Copies multiples (cases, arbres) : détaillées près de la caméra, allégées au loin. Les positions viennent du jeu. */
export class CopiesModele {
  constructor(nom, matrices, couleurs, distance, materiau = null) {
    this.matrices = matrices; this.couleurs = couleurs; this.d2 = distance * distance; this.minuteur = 0;
    this.niveaux = [0, 1].map(n => niveau(nom, n).map(src => {
      const im = new THREE.InstancedMesh(src.geometry, materiau || src.material, matrices.length);
      matrices.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, couleurs[i]); });
      im.computeBoundingSphere(); // toutes les copies : reste valable quel que soit le tri
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = im.receiveShadow = true; im.name = `glb:${nom}:${n}`;
      return im;
    }));
    this.proches = matrices.map(() => null);
  }
  static possible(nom) { return niveau(nom, 0).length > 0 && niveau(nom, 1).length > 0; }
  get maillages() { return this.niveaux.flat(); }
  /** Répartit les copies entre les deux niveaux (4 fois par seconde ; marge de 10 % contre le clignotement) */
  trier(dt, cam) {
    if ((this.minuteur -= dt) > 0) return; this.minuteur = 0.25;
    let change = false;
    this.matrices.forEach((m, i) => {
      const e = m.elements, dx = e[12] - cam.x, dy = e[13] - cam.y, dz = e[14] - cam.z, d2 = dx * dx + dy * dy + dz * dz;
      const p = d2 < this.d2 * (this.proches[i] ? 1.21 : 1); if (p !== this.proches[i]) { this.proches[i] = p; change = true; }
    });
    if (!change) return;
    this.niveaux.forEach((liste, n) => liste.forEach(im => {
      let k = 0; this.matrices.forEach((m, i) => { if (this.proches[i] === (n === 0)) { im.setMatrixAt(k, m); im.setColorAt(k++, this.couleurs[i]); } });
      im.count = k; im.visible = k > 0; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    }));
  }
}
