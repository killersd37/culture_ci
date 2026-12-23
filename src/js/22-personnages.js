import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { modele } from './15-modeles.js';
import { HerosModele } from './21-heros.js';
import { TUNICS } from './20-core.js';

/* Griots et habitants modélisés dans Blender : corps, tête, coiffe et canne combinés sur le squelette du héros.
   Une seule géométrie par combinaison ; peau, coiffe et tissu sont teints dans le shader (aucune texture en plus). */
const COIFFES = { kufi: 'coiffe_kufi', crown: 'coiffe_couronne', headwrap: 'coiffe_foulard' }, CANNES = { wood: 'canne_bois', gold: 'canne_or', okyeame: 'canne_okyeame' };
const PEAU_BASE = new THREE.Color(0x7a4a2e); // couleur de peau peinte dans le modèle
// [fond, fil 1, fil 2, motif] — motif 0 : bandes à blocs, 1 : rayures. Aucun motif nommé.
const TISSUS = { kita: [0xd9a02c, 0x2f6b34, 0x8a2a1c, 0], kita2: [0x9a3a22, 0xe0ac38, 0x1e1a16, 0], indigo: [0x24386e, 0xdfe3ea, 0x16234a, 1], raphia: [0xc9a562, 0x8a6430, 0xb58d4a, 1], korhogo: [0xeadfc4, 0x4a2e1a, 0xcbb890, 1] }; // korhogo : bandes de coton et brun de teinture, sans figure
const DISTANCE = 22; // m : au-delà, version allégée
const _r = new THREE.Quaternion(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _c = new THREE.Color();
const PENTE_G = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -THREE.MathUtils.degToRad(38)), PENTE_G_INV = PENTE_G.clone().invert();

function tissu(cle = 'kita') {
  if (TISSUS[cle]) return TISSUS[cle];
  const [genre, a, b] = cle.split(':');
  if (genre === 'stripes') return [+a, +b, +b, 1];
  if (genre === 'plain') { const t = new THREE.Color(+a); return [t.getHex(), _c.copy(t).multiplyScalar(0.78).getHex(), _c.copy(t).multiplyScalar(0.6).getHex(), 1]; }
  const c = new THREE.Color(TUNICS[a] || TUNICS.orange); // tunique unie, fines rayures ton sur ton
  return [c.getHex(), _c.copy(c).lerp(new THREE.Color(0xf0dcae), 0.75).getHex(), _c.copy(c).multiplyScalar(0.45).getHex(), 1];
}
let gabarit = null; const geometries = {};
/** Squelette sans maillage et pièces du fichier, préparés une seule fois */
function preparerGabarit() {
  const racine = modele('personnages').scene, pieces = {}; let peau = null;
  racine.updateMatrixWorld(true);
  racine.traverse(o => {
    if (!o.isMesh) return; peau ||= o.skeleton;
    let n = o; while (n && !/_LOD[01]$/.test(n.name)) n = n.parent; if (!n) return;
    const p = pieces[n.name] ||= {}; p[o.material.name === 'pagne' ? 'pagne' : 'acc'] = o.geometry;
    if (o.material.map) { o.material.map.colorSpace = THREE.NoColorSpace; o.material.map.needsUpdate = true; }
    (gabarit ||= {})[o.material.name === 'pagne' ? 'matPagne' : 'matAcc'] = o.material;
  });
  let haut = peau.bones[0]; while (haut.parent.isBone) haut = haut.parent;
  Object.assign(gabarit, { pieces, os: haut.parent, noms: peau.bones.map(b => b.name), inverses: peau.boneInverses });
}
/** Copie de l'arbre des os seulement */
function copierOs(o) { const c = o.isBone ? new THREE.Bone() : new THREE.Group(); c.name = o.name; c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); for (const e of o.children) if (e.isBone) c.add(copierOs(e)); return c; }
function geometrieAcc(noms, n) {
  return geometries[noms.join('+') + n] ||= mergeGeometries(noms.map(x => gabarit.pieces[`${x}_LOD${n}`].acc), false);
}

export class PersonnageModele extends HerosModele {
  static possible() { return !!(modele('personnages') && modele('heros')); }
  /** o : { corps, tete, coiffe, coiffeCouleur, tissu, peau, canne, voute, taille, enfant } */
  constructor(o) {
    super(null, o);
  }
  construire(o) {
    if (!gabarit) preparerGabarit();
    const arbre = copierOs(gabarit.os), parNom = {}; arbre.traverse(b => { if (b.isBone) parNom[b.name] = b; });
    this.preparer(arbre);
    this.squelette = new THREE.Skeleton(gabarit.noms.map(n => parNom[n]), gabarit.inverses);
    this.enfant = !!o.enfant; this.voute = o.voute || 0; this.root.scale.setScalar(o.taille || 1);
    this.o = { staff: 'none', stoop: 0 };
    const [c0, c1, c2, motif] = tissu(o.tissu), p = new THREE.Color(o.peau ?? 0x4a2a18);
    this.mats = { acc: this.matAcc(new THREE.Vector3(p.r / PEAU_BASE.r, p.g / PEAU_BASE.g, p.b / PEAU_BASE.b), new THREE.Color(o.coiffeCouleur ?? 0xffffff)), cloth: this.matPagne([c0, c1, c2].map(c => new THREE.Color(c)), motif) };
    const noms = ['corps_' + o.corps, 'tete_' + o.tete, COIFFES[o.coiffe]].filter(Boolean), lod = new THREE.LOD();
    for (const n of [0, 1]) {
      const g = new THREE.Group();
      for (const [geo, mat] of [[geometrieAcc(noms, n), this.mats.acc], [gabarit.pieces[`corps_${o.corps}_LOD${n}`].pagne, this.mats.cloth]]) {
        const m = new THREE.SkinnedMesh(geo, mat); m.bind(this.squelette, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true;
        m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35); g.add(m); // assez large pour toutes les poses
      }
      if (CANNES[o.canne]) { const m = new THREE.Mesh(gabarit.pieces[`${CANNES[o.canne]}_LOD${n}`].acc, this.mats.acc); m.castShadow = true; g.add(m); (this.cannes ||= []).push(m); }
      lod.addLevel(g, n * DISTANCE, 0.08);
    }
    this.root.add(lod); this.cadrage = [0.22, this.enfant ? 0.5 : 0.02, 1.0];
  }
  // Le format glTF retourne l'axe vertical des UV : d'où 1 - uv.y
  matAcc(peau, coiffe) {
    const m = gabarit.matAcc.clone(); m.userData = {};
    m.onBeforeCompile = sh => {
      sh.uniforms.uPeau = { value: peau }; sh.uniforms.uCoiffe = { value: coiffe };
      sh.vertexShader = 'varying vec2 vZone;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vZone = vec2(uv.x, 1.0 - uv.y);');
      sh.fragmentShader = 'uniform vec3 uPeau; uniform vec3 uCoiffe; varying vec2 vZone;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= mix(vec3(1.0), uPeau, vZone.x) * mix(vec3(1.0), uCoiffe, vZone.y);');
    };
    m.customProgramCacheKey = () => 'perso-acc'; return m;
  }
  matPagne(c, motif) {
    const m = gabarit.matPagne.clone(); m.userData = {};
    m.onBeforeCompile = sh => {
      sh.uniforms.uTissu = { value: c }; sh.uniforms.uMotif = { value: motif };
      sh.fragmentShader = 'uniform vec3 uTissu[3]; uniform float uMotif;\n' + sh.fragmentShader.replace('#include <map_fragment>', `vec4 masque = texture2D(map, vMapUv); vec2 fils = mix(masque.rg, masque.ba, uMotif);
  diffuseColor = vec4(diffuse * mix(mix(uTissu[0], uTissu[1], fils.x), uTissu[2], fils.y), 1.0);`);
    };
    m.customProgramCacheKey = () => 'perso-pagne'; return m;
  }
  setOutfit() {}
  update(dt, st) {
    super.update(dt, st);
    if (this.enfant) this.os.tete.o.scale.setScalar(1.22);
    if (this.voute) { this.incliner('torse', this.voute); this.incliner('cou', -this.voute * 0.5); }
    if (this.cannes) this.tenirCanne();
  }
  /** Rotation ajoutée autour de l'axe des épaules */
  incliner(nom, a) { const b = this.os[nom]; b.o.quaternion.premultiply(_q.copy(b.Pi).multiply(_r.setFromEuler(_e.set(a, 0, 0))).multiply(b.P)); }
  /** Main gauche avancée ; la canne reste droite, posée au sol sous la main */
  tenirCanne() {
    this.poser('bras_G', _r.setFromEuler(_e.set(-0.38, 0, 0.26)).multiply(PENTE_G), 1);
    this.poser('avantbras_G', _r.copy(PENTE_G_INV).multiply(new THREE.Quaternion().setFromEuler(_e.set(-1.0, 0, 0))).multiply(PENTE_G), 1);
    const m = this.os.main_G.o; m.updateWorldMatrix(true, false); _v.set(0, 0.07, 0).applyMatrix4(m.matrixWorld); this.root.worldToLocal(_v);
    for (const c of this.cannes) c.position.set(_v.x, 0, _v.z);
  }
  dispose() { this.mixer.stopAllAction(); this.squelette.dispose(); this.mats.acc.dispose(); this.mats.cloth.dispose(); }
}
