import * as THREE from 'three';
import { ALL_OBJECT_IDS, OBJECTS, WORLDS } from './10-config-data.js';
import { XP } from '../data/b-quests.js';
import { ARCHIVE_LECTERNS, MUSEUM_ROOMS, PISTES, VERIF, ficheOf } from '../data/c-fiches.js';
import { chargerLot, geometrieModele, objetModele, teinter } from './15-modeles.js';
import { $, FX, M, MATS, buildObjectModel, canvasTex, esc, hex, merge, part, sharedMat, vcMesh } from './20-core.js';
import { Colliders, tick } from './30-world.js';
import { signTex } from './35-living.js';
import { normalizeModel } from './50-minigames.js';

/* =====================================================================
   MUSÉE DES GRIOTS — galerie 3D octogonale : 6 salles, vitrines des
   objets collectés, lutrins d'archives, visionneuse 3D et fiches
   ===================================================================== */
const MUSEUM_ENV = { skyTop: 0x140e0a, skyHorizon: 0x3a2618, skyBottom: 0x140e0a, fog: 0x2a1c12, fogDensity: 0.008, sun: 0xfff0d8, sunInt: 2.1,
  hemiSky: 0xfff0e0, hemiGround: 0x6a4a2a, hemiInt: 1.15, exposure: 1.05, sunElev: 1.15, sunAz: 0.6, ambience: 'museum', music: { root: 146.8, tempo: 66, scale: [0, 3, 5, 7, 10] } };
export const MUSEUM_DEF = { id: 'museum', index: -1, name: 'Musée des Griots', region: 'Galerie de la mémoire', env: MUSEUM_ENV, spawn: [0, 15.5], spawnFacing: Math.PI, griots: [], objects: [] };

export class MuseumWorld {
  constructor(engine, state) {
    this.def = MUSEUM_DEF; this.engine = engine; this.state = state; this.isMuseum = true;
    this.group = new THREE.Group(); this.group.name = 'museum';
    this.col = new Colliders(); this.R = 19; this.limit = 19;
    this.griots = []; this.objects = []; this.npcs = []; this.items = []; this.zones = []; this.villagers = [];
    this.interactables = []; this.proxies = []; this.camBlockers = []; this.rivers = []; this.updaters = []; this.vitrines = []; this.time = 0;
  }
  h() { return 0; } heightAt() { return 0; }
  /** Intérieur de l'octogone (apothème R), avec une marge pour les murs */
  walkable(x, z) { const a = Math.atan2(x, z), k = Math.round(a / (Math.PI / 4)), ang = k * Math.PI / 4; return x * Math.sin(ang) + z * Math.cos(ang) < this.R - 0.7; }
  insideBuilding() { return this.hall; }
  zoneAt() { return null; }
  refreshObjects() {} refreshItems() {} setNight() {}
  sideCenter(k, inset = 0) { const a = k * Math.PI / 4, r = this.R - inset; return { x: Math.sin(a) * r, z: Math.cos(a) * r, a }; }
  async build(progress = () => {}) {
    const R = this.R, H = 5.2;
    progress(0.2, 'Ouverture des portes du musée…'); await chargerLot('musee', mo => progress(0.2, `Ouverture des portes du musée… ${mo} Mo reçus`)); await tick();
    // sol en damier de terre cuite + tapis central
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R / Math.cos(Math.PI / 8), 8, Math.PI / 8), new THREE.MeshStandardMaterial({ map: this.floorTex(), roughness: 0.85 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.group.add(floor); this.terrain = floor; this.poser('sol', floor, 0, 0, 0, null, 200);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(5.2, 40), M.cloth('kita')); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.02; rug.receiveShadow = true; this.group.add(rug);
    // murs des 8 côtés (porte au sud, k = 0)
    const side = 2 * R * Math.tan(Math.PI / 8) + 0.6;
    for (let k = 0; k < 8; k++) {
      const c = this.sideCenter(k, -0.3), room = this.roomForSide(k), col = room ? room.color : 0x5a3a22;
      const P = [];
      if (k === 0) { // entrée : deux pans + linteau
        const seg = (side - 3.2) / 2;
        for (const s of [-1, 1]) P.push(part(new THREE.BoxGeometry(seg, H, 0.6), col, { x: s * (seg / 2 + 1.6), y: H / 2 }, 0.03));
        P.push(part(new THREE.BoxGeometry(3.4, 1.3, 0.6), col, { y: H - 0.65 }, 0.03), part(new THREE.BoxGeometry(3.6, 0.3, 0.7), 0xD49A2A, { y: H - 1.35 }, 0));
      } else P.push(part(new THREE.BoxGeometry(side, H, 0.6), col, { y: H / 2 }, 0.03));
      P.push(part(new THREE.BoxGeometry(side, 0.5, 0.7), 0x2a1a0e, { y: 0.25 }, 0), part(new THREE.BoxGeometry(side, 0.22, 0.7), 0xD49A2A, { y: H - 0.11 }, 0));
      const wall = new THREE.Mesh(merge(P), M.vc()); wall.position.set(c.x, 0, c.z); wall.rotation.y = c.a; wall.receiveShadow = true; this.group.add(wall); this.camBlockers.push(wall);
      if (this.poser(k ? 'mur_teinte' : 'entree_teinte', wall, c.x, c.z, c.a, col, 60)) this.poser(k ? 'mur_decor' : 'entree_decor', null, c.x, c.z, c.a, null, 60);
      // frise textile au-dessus des vitrines
      if (room) {
        const fr = new THREE.Mesh(new THREE.PlaneGeometry(side - 1.2, 0.9), M.cloth(room.pattern.startsWith('stripes') ? room.pattern : room.pattern));
        const ci = this.sideCenter(k, 0.02); fr.position.set(ci.x, H - 0.85, ci.z); fr.rotation.y = c.a + Math.PI; this.group.add(fr);
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.75), new THREE.MeshBasicMaterial({ map: signTex(room.name, 768, 128) }));
        sign.position.set(ci.x, 3.05, ci.z); sign.rotation.y = c.a + Math.PI; this.group.add(sign);
        const lamp = new THREE.PointLight(0xffd9a0, 10, 11, 2); const li = this.sideCenter(k, 3.2); lamp.position.set(li.x, 4.2, li.z); this.group.add(lamp);
      }
      // collisions : chaîne de cercles le long du mur
      const n = 14; for (let i = 0; i <= n; i++) { const t = (i / n - 0.5) * side; if (k === 0 && Math.abs(t) < 1.7) continue; this.col.circle(c.x + Math.cos(c.a) * t, c.z - Math.sin(c.a) * t, 0.75); }
    }
    this.hall = { roof: new THREE.Object3D(), def: { id: 'museum' } };
    progress(0.45, 'Installation des vitrines…'); await tick();
    this.buildTree(); this.buildRooms(); this.buildLecterns(); this.buildExit(); this.buildBench();
    progress(0.85, 'Allumage des lampes…'); this.buildMapLayer();
    this.buildParticles();
  }
  /** Pose un modèle Blender du musée et cache l'ancien volume ; renvoie false si le modèle manque */
  poser(nom, ancien, x, z, ry, couleur = null, distance = 14, fichier = 'musee') {
    const m = objetModele(`${fichier}:${nom}`, 1, distance); if (!m) return null;
    if (couleur !== null) teinter(m, couleur);
    m.position.set(x, 0, z); m.rotation.y = ry; this.group.add(m); if (ancien) ancien.visible = false; return m;
  }
  roomForSide(k) { const map = { 1: 'textiles', 2: 'masques', 3: 'instruments', 4: 'archives', 5: 'ceremonie', 6: 'sculptures' }; return MUSEUM_ROOMS.find(r => r.id === map[k]) || null; }
  sideOfRoom(id) { for (let k = 1; k < 8; k++) if (this.roomForSide(k)?.id === id) return k; return 4; }
  floorTex() {
    return canvasTex('museum-floor', 256, 256, (g, w) => {
      const s = 32; for (let y = 0; y < w; y += s) for (let x = 0; x < w; x += s) { g.fillStyle = ((x + y) / s) % 2 ? '#8a5530' : '#a8683a'; g.fillRect(x, y, s, s); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, y, s, 2); g.fillRect(x, y, 2, s); }
    }, { repeat: [10, 10] });
  }
  /** Arbre de la mémoire : une feuille dorée s'allume par objet collecté */
  buildTree() {
    const P = [part(new THREE.CylinderGeometry(0.35, 0.6, 3.2, 8), 0x5a3a22, { y: 1.6 }, 0.08), part(new THREE.CylinderGeometry(1.6, 1.8, 0.5, 12), 0x3a2414, { y: 0.25 }, 0.04)];
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; P.push(part(new THREE.CylinderGeometry(0.1, 0.18, 2, 5), 0x5a3a22, { x: Math.cos(a) * 0.8, y: 3.6, z: Math.sin(a) * 0.8, rz: Math.cos(a) * 0.7, rx: -Math.sin(a) * 0.7 })); }
    const trunk = new THREE.Mesh(merge(P), M.vc()); trunk.castShadow = true; this.group.add(trunk); this.col.circle(0, 0, 1.9); this.poser('arbre', trunk, 0, 0, 0, null, 40);
    this.leaves = [];
    const lm = new THREE.MeshStandardMaterial({ color: 0x6a5a3a, roughness: 0.6 }), on = new THREE.MeshStandardMaterial({ color: 0xf0b938, emissive: 0xd48a10, emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.3 });
    const feuille = geometrieModele('musee:feuille'); if (feuille) lm.side = on.side = THREE.DoubleSide;
    ALL_OBJECT_IDS.forEach((id, i) => {
      const a = i / 16 * Math.PI * 2, r = 1.4 + (i % 2) * 0.5, leaf = new THREE.Mesh(feuille || new THREE.SphereGeometry(0.32, 8, 6), this.state.collected.has(id) ? on : lm);
      leaf.scale.set(1, 0.5, 1.4); leaf.position.set(Math.cos(a) * r, 4.4 + (i % 3) * 0.35, Math.sin(a) * r); leaf.rotation.y = -a; this.group.add(leaf); this.leaves.push(leaf);
    });
    this.treeLight = new THREE.PointLight(0xffc860, 4 + this.state.collected.size * 0.6, 10, 2); this.treeLight.position.set(0, 4.5, 0); this.group.add(this.treeLight);
    const plaque = { id: 'plaque-arbre', x: 0, z: 2.6 }; this.addInter({ kind: 'plaque', id: 'museum-tree', def: { id: 'museum-tree', title: "L'arbre de la mémoire" }, pos: new THREE.Vector3(0, 0, 2.6) }, 1.2);
  }
  buildRooms() {
    const rooms = {}; for (const id of Object.keys(OBJECTS)) { const f = ficheOf(id); (rooms[f.room] ||= []).push(id); }
    for (const room of MUSEUM_ROOMS) {
      if (room.id === 'archives' && !(rooms.archives || []).length) continue;
      const k = this.sideOfRoom(room.id), ids = rooms[room.id] || [], n = ids.length; if (!n) continue;
      const c = this.sideCenter(k, room.id === 'archives' ? 6 : 2.6), ax = Math.cos(c.a), az = -Math.sin(c.a), sp = Math.min(3.3, 12 / Math.max(1, n));
      ids.forEach((id, i) => { const t = (i - (n - 1) / 2) * sp; this.addVitrine(id, c.x + ax * t, c.z + az * t, c.a + Math.PI, room); });
    }
  }
  addVitrine(id, x, z, face, room) {
    const got = this.state.collected.has(id) || !!OBJECTS[id].museumOnly, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face; this.group.add(g);
    const ped = vcMesh([part(new THREE.BoxGeometry(1.1, 1.0, 1.1), 0x2a1a0e, { y: 0.5 }, 0.02), part(new THREE.BoxGeometry(1.2, 0.08, 1.2), room.accent, { y: 1.02 }, 0), part(new THREE.BoxGeometry(1.16, 0.1, 1.16), room.accent, { y: 0.05 }, 0)], M.vc());
    g.add(ped);
    const base = objetModele('musee:vitrine', 1, 14); if (base) { ped.visible = false; g.add(base, teinter(objetModele('musee:vitrine_teinte', 1, 14), room.accent)); }
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 1.05), sharedMat('glass', () => new THREE.MeshStandardMaterial({ color: 0xcfe8f0, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false })));
    glass.position.y = 1.68; g.add(glass);
    let model = null;
    if (got) { model = normalizeModel(buildObjectModel(id), 0.85); model.position.y = 1.12; if (base) model.position.y += 1.065 - new THREE.Box3().setFromObject(model).min.y; g.add(model); }
    else { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.lock(), transparent: true, opacity: 0.85 })); q.scale.setScalar(0.5); q.position.y = 1.6; g.add(q); }
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.26), new THREE.MeshBasicMaterial({ map: signTex(got ? OBJECTS[id].name : '? ? ?', 512, 128, '#f3e6c4', '#3a1d06') }));
    lab.position.set(0, 0.75, 0.56); g.add(lab);
    this.col.box(x - 0.6, z - 0.6, x + 0.6, z + 0.6);
    const rec = { kind: 'vitrine', id, got, def: { id, name: OBJECTS[id].name }, pos: new THREE.Vector3(x, 0, z), model };
    this.addInter(rec, 1.0); this.vitrines.push(rec);
  }
  buildLecterns() {
    const k = this.sideOfRoom('archives'), c = this.sideCenter(k, 2.4), ax = Math.cos(c.a), az = -Math.sin(c.a);
    ARCHIVE_LECTERNS.forEach((L, i) => {
      const t = (i - 1.5) * 3.2, x = c.x + ax * t, z = c.z + az * t;
      const m = vcMesh([part(new THREE.CylinderGeometry(0.08, 0.14, 1.0, 6), 0x3a2414, { y: 0.5 }), part(new THREE.BoxGeometry(0.8, 0.06, 0.6), 0x5a3a22, { y: 1.08, rx: -0.45 }), part(new THREE.BoxGeometry(0.62, 0.04, 0.44), 0xf3e6c4, { y: 1.12, rx: -0.45 }, 0), part(new THREE.CylinderGeometry(0.35, 0.4, 0.06, 10), 0x3a2414, { y: 0.03 })], M.vc());
      m.position.set(x, 0, z); m.rotation.y = c.a + Math.PI; this.group.add(m); this.col.circle(x, z, 0.4); this.poser('lutrin', m, x, z, m.rotation.y);
      const sm = new THREE.MeshBasicMaterial({ map: signTex(L.name, 512, 110) }), s = new THREE.Group(); for (const ry of [0, Math.PI]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.3), sm); pl.rotation.y = ry; pl.position.z = ry ? -0.005 : 0.005; s.add(pl); } s.position.set(x, 1.75, z); s.rotation.y = c.a + Math.PI; this.group.add(s); // lisible des deux côtés
      this.addInter({ kind: 'lectern', id: L.id, def: L, pos: new THREE.Vector3(x, 0, z) }, 0.9);
    });
  }
  buildBench() {
    const c = this.sideCenter(7, 2.6), P = [part(new THREE.BoxGeometry(3, 0.12, 0.7), 0x6a4426, { y: 0.48 }), part(new THREE.BoxGeometry(0.12, 0.48, 0.6), 0x3a2414, { x: -1.3, y: 0.24 }), part(new THREE.BoxGeometry(0.12, 0.48, 0.6), 0x3a2414, { x: 1.3, y: 0.24 })];
    const b = vcMesh(P, M.vc()); b.position.set(c.x, 0, c.z); b.rotation.y = c.a; this.group.add(b); this.col.circle(c.x, c.z, 1.1); this.poser('banc', b, c.x, c.z, c.a);
    const p = this.sideCenter(7, 4.4);
    const stand = vcMesh([part(new THREE.CylinderGeometry(0.05, 0.06, 1.1, 6), 0x3a2414, { y: 0.55 }), part(new THREE.BoxGeometry(0.9, 0.62, 0.06), 0x2a1a0e, { y: 1.25, rx: -0.3 }, 0)], M.vc());
    stand.position.set(p.x, 0, p.z); stand.rotation.y = c.a + Math.PI; this.group.add(stand);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.54), new THREE.MeshBasicMaterial({ map: signTex('Fiction et patrimoine', 512, 340, '#f3e6c4', '#3a1d06') })); face.position.set(0, 1.26, 0.04); face.rotation.x = -0.3;
    const support = this.poser('panneau', stand, p.x, p.z, stand.rotation.y, null, 14, 'communs'); (support || stand).add(face);
    this.addInter({ kind: 'lectern', id: 'lect-fiction', def: { id: 'lect-fiction', name: 'Fiction et patrimoine', action: 'doc' }, pos: new THREE.Vector3(p.x, 0, p.z) }, 0.9);
  }
  buildExit() {
    const z = this.R - 1.6;
    const arch = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    arch.position.set(0, 1.7, this.R + 0.25); arch.rotation.y = Math.PI; this.group.add(arch);
    this.addInter({ kind: 'exit', id: 'exit', def: { name: 'Sortie du musée' }, pos: new THREE.Vector3(0, 0, z + 0.6) }, 1.2);
    this.col.box(-1.6, this.R - 0.2, 1.6, this.R + 1);
  }
  addInter(rec, r) {
    const proxy = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.2, 8), MATS.proxy || sharedMat('proxy', () => new THREE.MeshBasicMaterial({ visible: false })));
    proxy.position.set(rec.pos.x, 1.1, rec.pos.z); this.group.add(proxy); proxy.userData.rec = rec; this.proxies.push(proxy); this.interactables.push(rec);
  }
  buildParticles() {
    const n = 60, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 30; p[i * 3 + 1] = Math.random() * 5; p[i * 3 + 2] = (Math.random() - 0.5) * 30; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.motes = new THREE.Points(g, new THREE.PointsMaterial({ map: FX.glow(), size: 0.12, color: 0xffd890, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); this.group.add(this.motes);
  }
  buildMapLayer() {
    const S = 600, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), sc = S / 120, X = x => (x + 60) * sc, Z = z => (z + 60) * sc;
    g.fillStyle = '#1e1610'; g.fillRect(0, 0, S, S);
    const oct = r => { g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, rr = r / Math.cos(Math.PI / 8); const x = Math.sin(a) * rr, z = Math.cos(a) * rr; k ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)); } g.closePath(); };
    oct(this.R); g.fillStyle = '#9a6038'; g.fill();
    for (let k = 1; k < 8; k++) { const room = this.roomForSide(k); if (!room) continue; const a0 = (k - 0.5) * Math.PI / 4, a1 = (k + 0.5) * Math.PI / 4;
      g.beginPath(); g.moveTo(X(Math.sin(a0) * 13), Z(Math.cos(a0) * 13)); g.lineTo(X(Math.sin(a0) * this.R * 1.08), Z(Math.cos(a0) * this.R * 1.08)); g.lineTo(X(Math.sin(a1) * this.R * 1.08), Z(Math.cos(a1) * this.R * 1.08)); g.lineTo(X(Math.sin(a1) * 13), Z(Math.cos(a1) * 13)); g.closePath();
      g.fillStyle = hex(room.color); g.globalAlpha = 0.75; g.fill(); g.globalAlpha = 1; }
    g.fillStyle = '#f0b938'; g.beginPath(); g.arc(X(0), Z(0), 2 * sc, 0, 7); g.fill();
    for (const v of this.vitrines) { g.fillStyle = v.got ? '#f5c760' : '#5a4a3a'; g.fillRect(X(v.pos.x) - 0.6 * sc, Z(v.pos.z) - 0.6 * sc, 1.2 * sc, 1.2 * sc); }
    oct(this.R); g.strokeStyle = '#D49A2A'; g.lineWidth = 6; g.stroke();
    this.mapCanvas = c; this.mapScale = sc;
  }
  update(dt, player) {
    const t = (this.time += dt);
    for (const v of this.vitrines) if (v.model) v.model.rotation.y += dt * 0.5;
    this.leaves.forEach((l, i) => { if (this.state.collected.has(ALL_OBJECT_IDS[i])) l.position.y += Math.sin(t * 1.5 + i) * 0.0015; });
    if (this.motes) { const p = this.motes.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * 0.12; if (y > 5) y = 0.2; p.setY(i, y); } p.needsUpdate = true; }
    for (const fn of this.updaters) fn(dt, t);
  }
  updateLiving() {}
  dispose() {
    this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { if (!m.userData.keep) m.dispose(); }); } });
    this.group.removeFromParent();
  }
}

/* ---------- Visionneuse d'objets et fiches structurées ---------- */
const FICHE_TABS = [['pres', 'Présentation'], ['origine', 'Origine & usages'], ['tech', 'Matériaux & technique'], ['sources', 'Sources & vérification']];
export function verifBadge(s) { return s ? `<span class="vbadge v-${s}">${esc(VERIF[s] || s)}</span>` : ''; }
function ficheField(label, val) {
  if (val == null || val === '') return `<div class="ff"><b>${esc(label)}</b><span class="nr">Non renseigné</span></div>`;
  if (typeof val === 'object') return `<div class="ff"><b>${esc(label)}</b><span>${esc(val.v)} ${verifBadge(val.s)}</span>${val.note ? `<small>${esc(val.note)}</small>` : ''}</div>`;
  return `<div class="ff"><b>${esc(label)}</b><span>${esc(val)}</span></div>`;
}
export class ArtifactViewer {
  constructor(game) { this.g = game; this.id = null; this.tab = 'pres'; }
  open(id) {
    const S = this.g.state; if (!OBJECTS[id]) return;
    this.id = id; this.tab = 'pres';
    if (!S.fiches.has(id)) { S.fiches.add(id); S.addXP(XP.fiche, 'fiche'); S.save(); }
    this.render(); this.g.ui.openOverlay('artifact');
    const st = $('#art-stage'); this.g.preview.show(st, normalizeModel(buildObjectModel(id), 1), 'inspect'); this.g.preview.enableInspect(st);
    this.g.quests.check(); this.g.achievements.check();
  }
  render() {
    const o = OBJECTS[this.id], f = ficheOf(this.id), w = o.world != null ? WORLDS[o.world] : null;
    $('#art-name').textContent = o.name; $('#art-sub').innerHTML = `${esc(o.sub || '')} ${verifBadge(f.status)}`;
    $('#art-tabs').innerHTML = FICHE_TABS.map(([k, n]) => `<button class="tab ${k === this.tab ? 'on' : ''}" data-act="art-tab" data-tab="${k}">${n}</button>`).join('');
    let h = '';
    if (this.tab === 'pres') h = ficheField('Nom', o.name) + ficheField('Nom local', f.localName) + ficheField('Communauté', f.community) + ficheField('Région', f.region) + ficheField('Monde du jeu', w ? w.name : null) + ficheField('Salle du musée', MUSEUM_ROOMS.find(r => r.id === f.room)?.name) + ficheField('Description', o.text);
    if (this.tab === 'origine') h = ficheField('Origine', o.origin) + ficheField('Fonction', o.func) + ficheField('Importance culturelle', o.imp) + ficheField('Contexte d\'utilisation', f.context || null);
    if (this.tab === 'tech') h = ficheField('Matériaux', f.materials) + ficheField('Technique de fabrication', f.technique) + ficheField('Références iconographiques', f.iconography || 'Modèle 3D stylisé, généré par le jeu : ce n\'est pas la reproduction d\'une pièce réelle.');
    if (this.tab === 'sources') {
      h = `<div class="ff"><b>Statut de la fiche</b><span>${verifBadge(f.status)}</span></div>`;
      h += `<div class="ff"><b>Sources consultées</b>${f.sources && f.sources.length ? `<ul>${f.sources.map(s => `<li>${esc(s.label)}<br><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a><br><small>Consultée le ${esc(fmtDate(s.checked))}</small></li>`).join('')}</ul>` : '<span class="nr">Aucune source citée pour l\'instant : les informations sont une synthèse générale à faire valider.</span>'}</div>`;
      h += ficheField('Date de vérification', f.verifiedOn || (f.sources && f.sources[0] ? fmtDate(f.sources[0].checked) : null));
      h += ficheField('Validateur', f.validator || null);
      h += `<div class="ff"><b>Pistes pour compléter la fiche</b><ul>${PISTES.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>`;
      h += `<p class="fic-note">Ce champ distingue le patrimoine documenté de la fiction : les personnages, dialogues et missions du jeu sont inventés ; les fiches signalent ce qui reste à vérifier.</p>`;
    }
    $('#art-body').innerHTML = h;
  }
  setTab(t) { this.tab = t; this.render(); }
}
export function fmtDate(iso) { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; }
