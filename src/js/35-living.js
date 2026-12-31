import { objetModele } from './15-modeles.js';
import * as THREE from 'three';
import { BUILDINGS, ITEMS, NPCS, STATIONS, ZONES } from '../data/a-story.js';
import { FX, M, MATS, angleLerp, buildObjectModel, canvasTex, clamp, lerp, makeGriot, makeNPC, merge, part, sharedMat, smooth, vcMesh } from './20-core.js';
import { SUNSET, World, gable, texturedPlane } from './30-world.js';

/* =====================================================================
   VILLAGES VIVANTS — bâtiments visitables, habitants autonomes,
   animaux, vent dans la végétation, lieux à découvrir, objets perdus,
   cycle jour/nuit
   ===================================================================== */

/* ---------- Textures d'interface 3D ---------- */
export function badgeTex(key, char, bg, fg = '#3a1d06') {
  return canvasTex('badge:' + key, 128, 128, g => {
    g.fillStyle = '#3a1d06'; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill();
    g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 48, 0, 7); g.fill();
    g.fillStyle = fg; g.font = 'bold 72px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(char, 64, 70);
  }, { wrap: false });
}
export function signTex(text, w = 512, h = 128, bg = '#2a1a0e', fg = '#F5C760') {
  return canvasTex('sign:' + text + w, w, h, g => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#D49A2A'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = fg; let fs = Math.round(h * 0.42); g.font = `${fs}px "Lilita One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    while (g.measureText(text).width > w - 40 && fs > 14) { fs -= 2; g.font = `${fs}px "Lilita One", sans-serif`; }
    g.fillText(text, w / 2, h / 2 + 2);
  }, { wrap: false });
}

/* ---------- Cycle jour/nuit : palettes et interpolation ---------- */
const DAWN = { skyTop: 0x4a5f9a, skyHorizon: 0xf6b48a, skyBottom: 0x6a4a3a, fog: 0xc99a80, fogDensity: 0.012, sun: 0xffb98a, sunInt: 1.7, hemiSky: 0xb9a8c8, hemiGround: 0x5a3a28, hemiInt: 0.7, exposure: 0.95, envInt: 0.22 };
const NIGHT = { skyTop: 0x050816, skyHorizon: 0x18223e, skyBottom: 0x0a0810, fog: 0x10162a, fogDensity: 0.014, sun: 0x8aa2e0, sunInt: 0.55, hemiSky: 0x3a4a7a, hemiGround: 0x1a1410, hemiInt: 0.42, exposure: 0.9, envInt: 0.05 };
export const PAL_KEYS = ['skyTop', 'skyHorizon', 'skyBottom', 'fog', 'sun', 'hemiSky', 'hemiGround'], PAL_NUM = ['fogDensity', 'sunInt', 'hemiInt', 'exposure', 'envInt'], PAL_DEF = { envInt: 0.4, exposure: 1 };
const _ca = new THREE.Color(), _cb = new THREE.Color();
export function mixPal(a, b, k) {
  const o = {};
  for (const key of PAL_KEYS) o[key] = _ca.set(a[key]).lerp(_cb.set(b[key]), k).getHex();
  for (const key of PAL_NUM) o[key] = lerp(a[key] ?? PAL_DEF[key], b[key] ?? PAL_DEF[key], k);
  return o;
}
/** t ∈ [0,1[ : 0 minuit · 0.25 aube · 0.5 midi · 0.75 crépuscule */
/** Permet à un autre module (météo) d'envelopper la palette jour/nuit */
export function setTimePalette(fn) { timePalette = fn; }
export function timePalette(env, t) {
  const day = env, dusk = { ...env, ...SUNSET, envInt: 0.28 };
  const keys = [[0, NIGHT], [0.19, NIGHT], [0.26, DAWN], [0.34, day], [0.66, day], [0.75, dusk], [0.82, NIGHT], [1, NIGHT]];
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, p0] = keys[i], [t1, p1] = keys[i + 1], k = t1 > t0 ? clamp((t - t0) / (t1 - t0), 0, 1) : 0;
  const pal = mixPal(p0, p1, smooth(0, 1, k));
  const a = (t - 0.25) * Math.PI * 2, sy = Math.sin(a), sh = Math.cos(a), az = env.sunAz || 0;
  const dir = new THREE.Vector3(sh * Math.cos(az), sy, 0.45 + sh * Math.sin(az) * 0.3);
  if (sy < 0.05) dir.set(-dir.x, Math.max(0.35, -sy), dir.z);
  dir.y = Math.max(dir.y, 0.12); dir.normalize();
  const night = t < 0.22 || t > 0.8 ? 1 : t < 0.3 ? 1 - (t - 0.22) / 0.08 : t > 0.72 ? (t - 0.72) / 0.08 : 0;
  return { pal, dir, night: clamp(night, 0, 1) };
}
export function periodName(t) { return t < 0.21 || t >= 0.82 ? 'Nuit' : t < 0.32 ? 'Aube' : t < 0.68 ? 'Jour' : 'Coucher de soleil'; }

/* ---------- Extensions du monde ---------- */
Object.assign(World.prototype, {
  /** Position libre la plus proche (spirale) : évite de placer un PNJ dans un mur */
  findFree(x, z, r = 0.4) {
    const test = (px, pz) => { if (!this.walkable(px, pz) || Math.hypot(px, pz) > this.limit - 1) return false; const p = { x: px, z: pz }; this.col.resolve(p, r); return Math.hypot(p.x - px, p.z - pz) < 0.01; };
    if (test(x, z)) return [x, z];
    for (let k = 1; k < 40; k++) { const a = k * 2.4, d = 0.35 * Math.sqrt(k) * 1.6; const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (test(px, pz)) return [px, pz]; }
    return [x, z];
  },
  // ---------- Bâtiments visitables ----------
  buildInteriors() {
    this.buildings = [];
    for (const b of BUILDINGS[this.def.id] || []) this.buildInterior(b);
  },
  buildInterior(b) {
    const { x, z, w, d } = b, y = this.h(x, z), T = 0.3, H = 2.5, DW = 1.9, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    const parts = [], wallCol = b.wall, band = b.band;
    const seg = (ax, az, bx, bz) => { // segment de mur aligné sur les axes
      const cx = (ax + bx) / 2, cz = (az + bz) / 2, lx = Math.abs(bx - ax) || T, lz = Math.abs(bz - az) || T;
      parts.push(part(new THREE.BoxGeometry(lx, H, lz), wallCol, { x: cx - x, y: H / 2, z: cz - z }, 0.04));
      parts.push(part(new THREE.BoxGeometry(lx + 0.04, 0.45, lz + 0.04), band, { x: cx - x, y: 0.22, z: cz - z }, 0.03));
      parts.push(part(new THREE.BoxGeometry(lx + 0.06, 0.16, lz + 0.06), 0xD49A2A, { x: cx - x, y: H - 0.08, z: cz - z }, 0));
      this.col.box(Math.min(ax, bx) - (ax === bx ? T / 2 : 0), Math.min(az, bz) - (az === bz ? T / 2 : 0), Math.max(ax, bx) + (ax === bx ? T / 2 : 0), Math.max(az, bz) + (az === bz ? T / 2 : 0));
      this.mapItems.push({ t: 'rect', x0: Math.min(ax, bx) - 0.2, z0: Math.min(az, bz) - 0.2, x1: Math.max(ax, bx) + 0.2, z1: Math.max(az, bz) + 0.2, c: '#5a2a10' });
    };
    const side = (s, ax, az, bx, bz) => { // côté avec ou sans porte
      if (b.door !== s) return seg(ax, az, bx, bz);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, hor = az === bz;
      if (hor) { seg(ax, az, mx - DW / 2, az); seg(mx + DW / 2, az, bx, bz); }
      else { seg(ax, az, ax, mz - DW / 2); seg(ax, mz + DW / 2, bx, bz); }
      // encadrement doré de la porte
      const lx = mx - x, lz = mz - z;
      if (hor) { parts.push(part(new THREE.BoxGeometry(DW + 0.5, 0.35, T + 0.1), 0xD49A2A, { x: lx, y: H - 0.3, z: lz }, 0)); }
      else { parts.push(part(new THREE.BoxGeometry(T + 0.1, 0.35, DW + 0.5), 0xD49A2A, { x: lx, y: H - 0.3, z: lz }, 0)); }
      this.doors = this.doors || []; this.doors.push({ x: mx, z: mz });
    };
    side('-z', x0, z0, x1, z0); side('+z', x0, z1, x1, z1); side('-x', x0, z0, x0, z1); side('+x', x1, z0, x1, z1);
    const walls = new THREE.Mesh(merge(parts), M.vc()); walls.position.set(x, y, z); this.addMesh(walls);
    // modèle Blender (murs, sol, mobilier ; toit à part) : l'ancien visuel est caché, collisions et zones inchangées
    const fichier = this.def.id === 'akan' ? 'batiments' : this.def.id, neuf = objetModele(`${fichier}:${b.id}`, 1, 30), neufToit = neuf && objetModele(`${fichier}:${b.id}_toit`, 1, 30);
    if (neuf) { neuf.position.set(x, y, z); this.group.add(neuf); walls.visible = false; }
    // sol
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w - T, d - T), b.floor && b.floor !== 'plain' ? M.cloth(b.floor) : new THREE.MeshStandardMaterial({ color: 0x9a6a3e, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(x, y + 0.035, z); floor.receiveShadow = true; floor.visible = !neuf; this.group.add(floor);
    // toit (masqué quand le joueur entre)
    const along = w >= d, rp = [part(new THREE.BoxGeometry(w + 0.9, 0.18, d + 0.9), b.roof, { y: H + 0.05 }, 0.06), along ? gable(w + 0.9, d + 0.9, 1.7, b.roof, { y: H + 0.12 }) : gable(d + 0.9, w + 0.9, 1.7, b.roof, { y: H + 0.12, ry: Math.PI / 2 })];
    const roof = neufToit || new THREE.Mesh(merge(rp), M.vc()); roof.position.set(x, y, z); roof.castShadow = true; this.group.add(roof);
    // enseigne au-dessus de la porte
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.6), new THREE.MeshBasicMaterial({ map: signTex(b.name), transparent: false }));
    const off = { '+x': [w / 2 + 0.17, 0, Math.PI / 2], '-x': [-w / 2 - 0.17, 0, -Math.PI / 2], '+z': [0, d / 2 + 0.17, 0], '-z': [0, -d / 2 - 0.17, Math.PI] }[b.door];
    sign.position.set(x + off[0] * (neuf ? 1.02 : 1), y + H + (neuf ? 0.08 : 0.45), z + off[1] * (neuf ? 1.02 : 1)); sign.rotation.y = off[2]; this.group.add(sign);
    this.keep.push({ x, z, r: Math.hypot(w, d) / 2 + 1.4 });
    const rec = { def: b, minx: x0 + T / 2, maxx: x1 - T / 2, minz: z0 + T / 2, maxz: z1 - T / 2, roof, y };
    this.buildings.push(rec);
    // mobilier
    for (const pr of b.props || []) this.buildProp(pr, y, !!neuf);
    if (b.station) this.addStation({ ...b.station, inside: b.id });
    if (b.plaque) this.addPlaque(b.plaque, b);
  },
  buildProp(pr, y, cache) {
    const P = [];
    if (pr.t === 'table') {
      P.push(part(new THREE.BoxGeometry(pr.w, 0.08, pr.d), 0x6a4426, { y: 0.78 }, 0.04));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(part(new THREE.BoxGeometry(0.08, 0.78, 0.08), 0x4a2e18, { x: sx * (pr.w / 2 - 0.08), y: 0.39, z: sz * (pr.d / 2 - 0.08) }));
      if (pr.items === 'goldweights') {
        for (let i = 0; i < 9; i++) { const gx = -pr.w / 2 + 0.2 + (i % 5) * 0.3, gz = -0.12 + Math.floor(i / 5) * 0.22; P.push(part(i % 3 ? new THREE.BoxGeometry(0.08, 0.07, 0.08) : new THREE.ConeGeometry(0.05, 0.1, 5), 0xc8963a, { x: gx, y: 0.86, z: gz }, 0.1)); }
        P.push(part(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 5), 0x3a2a1a, { x: pr.w / 2 - 0.3, y: 1.0 }), part(new THREE.BoxGeometry(0.4, 0.015, 0.015), 0xc8963a, { x: pr.w / 2 - 0.3, y: 1.17 }));
        for (const s of [-1, 1]) P.push(part(new THREE.CylinderGeometry(0.06, 0.05, 0.02, 10), 0xc8963a, { x: pr.w / 2 - 0.3 + s * 0.18, y: 1.02 }));
      }
      this.col.box(pr.x - pr.w / 2, pr.z - pr.d / 2, pr.x + pr.w / 2, pr.z + pr.d / 2);
    } else if (pr.t === 'chest') {
      P.push(part(new THREE.BoxGeometry(1.0, 0.55, 0.6), 0x5a3418, { y: 0.28 }, 0.05), part(new THREE.BoxGeometry(1.04, 0.08, 0.64), 0xD49A2A, { y: 0.5 }, 0), part(new THREE.BoxGeometry(0.12, 0.14, 0.05), 0xD49A2A, { y: 0.4, z: 0.31 }, 0));
      this.col.box(pr.x - 0.5, pr.z - 0.3, pr.x + 0.5, pr.z + 0.3);
    } else if (pr.t === 'jars') {
      for (let i = 0; i < 3; i++) P.push(part(new THREE.SphereGeometry(0.22 - i * 0.03, 10, 8), [0x8a4a22, 0xa8582a, 0x6a3a1a][i], { x: i * 0.42 - 0.42, y: 0.2, sy: 1.1 }, 0.1));
      this.col.circle(pr.x, pr.z, 0.6);
    } else if (pr.t === 'djembe') {
      P.push(part(new THREE.CylinderGeometry(0.2, 0.12, 0.38, 10), 0x6a4426, { y: 0.45 }), part(new THREE.CylinderGeometry(0.1, 0.16, 0.26, 10), 0x6a4426, { y: 0.13 }), part(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 12), 0xe9d8b4, { y: 0.65 }, 0));
      this.col.circle(pr.x, pr.z, 0.3);
    }
    if (pr.t === 'cloth') {
      const fr = new THREE.Group(); fr.position.set(pr.x, y, pr.z); fr.rotation.y = pr.ry || 0; this.group.add(fr);
      fr.add(texturedPlane(1.4, 1.5, pr.key, { y: 1.3, amp: 0.02 }));
      return;
    }
    if (!P.length) return;
    const m = new THREE.Mesh(merge(P), M.vc()); m.position.set(pr.x, y, pr.z); m.rotation.y = pr.ry || 0; this.addMesh(m); m.visible = !cache;
  },
  // ---------- Postes de mini-jeux et panneaux ----------
  buildStations() { for (const s of STATIONS[this.def.id] || []) this.addStation(s); },
  addStation(s) {
    const y = this.h(s.x, s.z); let mesh;
    if (s.game === 'korhogo') {
      mesh = vcMesh([part(new THREE.BoxGeometry(1.6, 0.08, 1.0), 0x6a4426, { y: 0.62 }), ...[-0.7, 0.7].flatMap(sx => [-0.4, 0.4].map(sz => part(new THREE.BoxGeometry(0.07, 0.62, 0.07), 0x4a2e18, { x: sx, y: 0.31, z: sz }))),
        part(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 8), 0x3a2414, { x: 0.6, y: 0.72, z: 0.3 }), part(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 8), 0x8a5a2a, { x: 0.6, y: 0.72, z: 0.1 })], M.vc());
      const cl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), M.cloth('korhogo')); cl.rotation.x = -Math.PI / 2; cl.position.set(-0.1, 0.67, 0);
      mesh = objetModele('gour:table_peintre', 1, 18) || mesh; mesh.add(cl);
      this.col.box(s.x - 0.8, s.z - 0.5, s.x + 0.8, s.z + 0.5);
    } else if (s.game === 'balafon') {
      mesh = buildObjectModel('balafon'); mesh.scale.setScalar(1.7); this.col.circle(s.x, s.z, 0.75);
    } else if (s.game === 'masks') {
      const P = [part(new THREE.BoxGeometry(1.8, 0.08, 0.8), 0x4a2e18, { y: 0.72 }), ...[-0.8, 0.8].flatMap(sx => [-0.3, 0.3].map(sz => part(new THREE.BoxGeometry(0.07, 0.72, 0.07), 0x3a2414, { x: sx, y: 0.36, z: sz })))];
      for (let i = 0; i < 4; i++) P.push(part(new THREE.ConeGeometry(0.18, 0.42, 8), [0xb8322a, 0xD49A2A, 0x234E36, 0xF9F5EB][i], { x: -0.63 + i * 0.42, y: 0.97 }, 0.1));
      mesh = objetModele('krou:table_masques', 1, 18) || vcMesh(P, M.vc()); this.col.box(s.x - 0.9, s.z - 0.4, s.x + 0.9, s.z + 0.4);
    } else { mesh = (s.modele && objetModele(s.modele, 1, 18)) || new THREE.Group(); if (s.modele && !s.dedans) this.col.circle(s.x, s.z, 0.8); }
    mesh.position.set(s.x, y, s.z); mesh.rotation.y = s.ry || s.face || 0; this.group.add(mesh);
    const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex('game', '★', '#7fd0ff'), depthWrite: false })); mark.scale.setScalar(0.55); mark.position.set(s.x, y + 2.1, s.z); this.group.add(mark);
    const proxy = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 2, 8), MATS.proxy || sharedMat('proxy', () => new THREE.MeshBasicMaterial({ visible: false }))); proxy.position.set(s.x, y + 1, s.z); this.group.add(proxy);
    const rec = { kind: 'station', id: s.id, def: s, pos: new THREE.Vector3(s.x, y, s.z), mark };
    proxy.userData.rec = rec; this.proxies.push(proxy); this.interactables.push(rec); (this.stations ||= []).push(rec);
  },
  addPlaque(p, b) {
    const y = this.h(p.x, p.z);
    const stand = vcMesh([part(new THREE.CylinderGeometry(0.05, 0.06, 1.1, 6), 0x3a2414, { y: 0.55 }), part(new THREE.BoxGeometry(0.9, 0.62, 0.06), 0x2a1a0e, { y: 1.25, rx: -0.3 }, 0)], M.vc());
    stand.position.set(p.x, y, p.z); stand.rotation.y = Math.atan2(b.x - p.x, b.z - p.z) + Math.PI; this.addMesh(stand);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.54), new THREE.MeshBasicMaterial({ map: signTex(p.title, 512, 340, '#f3e6c4', '#3a1d06') }));
    face.position.set(0, 1.26, 0.04); face.rotation.x = -0.3;
    const support = objetModele('communs:panneau', 1, 18); if (support) { support.position.copy(stand.position); support.rotation.y = stand.rotation.y; support.add(face); this.group.add(support); stand.visible = false; } else stand.add(face);
    this.col.circle(p.x, p.z, 0.3);
    const proxy = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.8, 8), MATS.proxy || sharedMat('proxy', () => new THREE.MeshBasicMaterial({ visible: false }))); proxy.position.set(p.x, y + 0.9, p.z); this.group.add(proxy);
    const rec = { kind: 'plaque', id: p.id, def: p, pos: new THREE.Vector3(p.x, y, p.z) };
    proxy.userData.rec = rec; this.proxies.push(proxy); this.interactables.push(rec);
  },
  insideBuilding(p) { for (const b of this.buildings || []) if (p.x > b.minx && p.x < b.maxx && p.z > b.minz && p.z < b.maxz) return b; return null; },
  // ---------- Lieux à découvrir ----------
  buildZones() {
    this.zones = (ZONES[this.def.id] || []).map(z => {
      if (!z.building) return z;
      const b = (this.buildings || []).find(b => b.def.id === z.building); return b ? { ...z, rect: b } : null;
    }).filter(Boolean);
  },
  zoneAt(p) {
    for (const z of this.zones || []) {
      if (z.rect) { if (p.x > z.rect.minx && p.x < z.rect.maxx && p.z > z.rect.minz && p.z < z.rect.maxz) return z; }
      else if (Math.hypot(p.x - z.x, p.z - z.z) < z.r) return z;
    }
    return null;
  },
  // ---------- Objets perdus (missions secondaires) ----------
  buildItems() {
    this.items = [];
    for (const [id, it] of Object.entries(ITEMS)) {
      if (it.world !== this.def.id) continue;
      const [x, z] = this.findFree(it.x, it.z, 0.5), y = this.h(x, z), g = new THREE.Group(); g.position.set(x, y, z);
      const P = id === 'nasse' ? [part(new THREE.ConeGeometry(0.32, 0.9, 10, 1, true), 0xb89a5a, { rz: Math.PI / 2, y: 0.3 }, 0.1), part(new THREE.TorusGeometry(0.3, 0.04, 6, 12), 0x8a6a3a, { x: 0.45, y: 0.3, ry: Math.PI / 2 })]
        : [part(new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xc89a4a, { rx: Math.PI, y: 0.3 }, 0.05), part(new THREE.TorusGeometry(0.29, 0.03, 6, 16), 0x6a3a1a, { y: 0.3, rx: Math.PI / 2 }, 0), part(new THREE.TorusGeometry(0.22, 0.02, 6, 16), 0xb8322a, { y: 0.18, rx: Math.PI / 2 }, 0)];
      const m = objetModele('communs:' + (id === 'nasse' ? 'nasse' : 'calebasse'), 1, 14) || vcMesh(P, M.vc()); g.add(m);
      const spk = this.makeSparkles(14); spk.scale.setScalar(0.6); g.add(spk); this.group.add(g);
      const proxy = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.2, 8), MATS.proxy || sharedMat('proxy', () => new THREE.MeshBasicMaterial({ visible: false }))); proxy.position.set(x, y + 0.6, z); this.group.add(proxy);
      const rec = { kind: 'item', id, def: it, pos: new THREE.Vector3(x, y, z), root: g, spk, active: false };
      proxy.userData.rec = rec; this.proxies.push(proxy); this.items.push(rec); g.visible = false;
    }
  },
  /** Les objets perdus n'apparaissent que si la mission correspondante est en cours */
  refreshItems(isWanted) {
    for (const r of this.items || []) {
      const on = isWanted(r.id); r.active = on; r.root.visible = on;
      const i = this.interactables.indexOf(r); if (on && i < 0) this.interactables.push(r); if (!on && i >= 0) this.interactables.splice(i, 1);
    }
  },
  // ---------- Habitants ----------
  buildNPCs() {
    this.npcs = [];
    const q = this.state.settings.quality, visR = { low: 20, medium: 26, high: 32 }[q] || 26; this.npcVis = visR * visR; this.npcCap = { low: 5, medium: 8, high: 11 }[q] || 8;
    for (const d of NPCS[this.def.id] || []) {
      const h = d.mentor ? makeGriot({ id: 'ancien', look: d.look }) : makeNPC(d, this.def.id);
      const [x, z] = this.findFree(d.x, d.z, 0.4);
      h.root.position.set(x, this.heightAt(x, z), z); h.root.rotation.y = d.face || 0; this.group.add(h.root);
      const rec = { kind: 'npc', id: d.id, def: d, h, pos: h.root.position, home: new THREE.Vector3(x, 0, z), face: d.face || 0, wait: Math.random() * 2, target: null, ri: 0,
        greetT: 0, talking: false, angle: d.phase || 0, last: new THREE.Vector3(x, 0, z), stuck: 0 };
      if (d.prop === 'mortar' || d.prop === 'djembe') this.npcProp(rec, d.prop);
      const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex('q-avail', '!', '#bfe3ff'), depthWrite: false })); marker.scale.setScalar(0.6); marker.visible = false; this.group.add(marker); rec.marker = marker;
      const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.talk(), depthWrite: false, transparent: true })); bubble.scale.setScalar(0.42); bubble.visible = false; this.group.add(bubble); rec.bubble = bubble;
      const proxy = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2, 8), MATS.proxy || sharedMat('proxy', () => new THREE.MeshBasicMaterial({ visible: false }))); proxy.position.copy(rec.pos); proxy.position.y += 1; this.group.add(proxy); rec.proxy = proxy;
      proxy.userData.rec = rec; this.proxies.push(proxy);
      if (d.behavior === 'post' || d.behavior === 'pair') this.col.circle(x, z, 0.32);
      this.npcs.push(rec); this.interactables.push(rec);
    }
    for (const r of this.npcs) if (r.def.partner) r.partner = this.npcs.find(o => o.id === r.def.partner);
  },
  npcProp(rec, kind) {
    const f = rec.face, x = rec.pos.x + Math.sin(f) * 0.62, z = rec.pos.z + Math.cos(f) * 0.62, y = this.h(x, z);
    if (kind === 'mortar') {
      const mort = objetModele('communs:mortier', 1, 14) || vcMesh([part(new THREE.CylinderGeometry(0.24, 0.16, 0.5, 10), 0x6a4426, { y: 0.25 }), part(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 10), 0x2a1a0e, { y: 0.5 }, 0)], M.vc());
      mort.position.set(x, y, z); this.group.add(mort);
      const pestle = objetModele('communs:pilon', 1, 14) || new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.5, 6), M.woodLight()); pestle.position.set(x, y + 1.0, z); pestle.castShadow = true; this.group.add(pestle);
      rec.pestle = pestle; rec.pestleY = y; this.col.circle(x, z, 0.28);
    } else {
      const dj = objetModele('communs:djembe', 1, 14) || vcMesh([part(new THREE.CylinderGeometry(0.22, 0.13, 0.42, 10), 0x6a4426, { y: 0.5 }), part(new THREE.CylinderGeometry(0.11, 0.18, 0.3, 10), 0x6a4426, { y: 0.15 }), part(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 12), 0xe9d8b4, { y: 0.72 }, 0)], M.vc());
      dj.position.set(x, y, z); this.group.add(dj); this.col.circle(x, z, 0.28);
    }
  },
  // ---------- Animaux de la basse-cour ----------
  buildAnimals() {
    this.animals = []; if (!this.fireSpot && !this.def.spawn) return;
    const kinds = { akan: ['poule', 'poule', 'poule', 'chevre'], gour: ['poule', 'poule', 'chevre', 'chevre'], mande: ['poule', 'poule', 'chevre'], krou: ['poule', 'poule', 'poule'] }[this.def.id] || [];
    const n = this.state.settings.quality === 'low' ? Math.ceil(kinds.length / 2) : kinds.length, c = this.fireSpot || [0, 0];
    for (let i = 0; i < n; i++) {
      const k = kinds[i], a = this.rnd() * 6.28, r = 4 + this.rnd() * 6, [x, z] = this.findFree(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, 0.3);
      const m = objetModele('decor:' + (k === 'poule' ? (i % 2 ? 'poule' : 'poule_rousse') : (i % 2 ? 'chevre_brune' : 'chevre')), 1) || (k === 'poule' ? vcMesh([part(new THREE.SphereGeometry(0.16, 8, 6), i % 2 ? 0xf2efe6 : 0x8a4a22, { y: 0.24, sz: 1.3 }), part(new THREE.SphereGeometry(0.08, 8, 6), i % 2 ? 0xf2efe6 : 0x8a4a22, { y: 0.4, z: 0.15 }), part(new THREE.ConeGeometry(0.025, 0.07, 4), 0xe8a020, { y: 0.4, z: 0.25, rx: Math.PI / 2 }), part(new THREE.BoxGeometry(0.03, 0.06, 0.06), 0xc0281a, { y: 0.49, z: 0.15 }), part(new THREE.ConeGeometry(0.08, 0.18, 5), 0x3a2a1a, { y: 0.32, z: -0.2, rx: -0.9 }), part(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 4), 0xe8a020, { x: 0.05, y: 0.08 }), part(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 4), 0xe8a020, { x: -0.05, y: 0.08 })], M.vc())
        : vcMesh([part(new THREE.BoxGeometry(0.34, 0.32, 0.72), i % 2 ? 0x5a4632 : 0xd8d0c0, { y: 0.55 }, 0.05), part(new THREE.BoxGeometry(0.2, 0.22, 0.3), i % 2 ? 0x5a4632 : 0xd8d0c0, { y: 0.78, z: 0.45, rx: 0.4 }, 0.05), part(new THREE.ConeGeometry(0.03, 0.18, 4), 0x3a2a1a, { x: 0.06, y: 0.98, z: 0.38, rx: -0.6 }), part(new THREE.ConeGeometry(0.03, 0.18, 4), 0x3a2a1a, { x: -0.06, y: 0.98, z: 0.38, rx: -0.6 }),
          ...[[-0.12, 0.25], [0.12, 0.25], [-0.12, -0.25], [0.12, -0.25]].map(([lx, lz]) => part(new THREE.BoxGeometry(0.06, 0.42, 0.06), 0x3a2a1a, { x: lx, y: 0.21, z: lz }))], M.vc()));
      m.position.set(x, this.heightAt(x, z), z); m.rotation.y = this.rnd() * 6.28; this.group.add(m);
      this.animals.push({ m, k, home: new THREE.Vector3(x, 0, z), target: null, wait: this.rnd() * 3, speed: k === 'poule' ? 0.7 : 0.55, ph: this.rnd() * 6 });
    }
  },
  // ---------- Mise à jour : PNJ, animaux, objets perdus, toits ----------
  updateLiving(dt, t, player) {
    const pp = player.pos, ns = this.npcs || [];
    // performance : seuls les habitants les plus proches sont dessinés (plafond selon la qualité)
    for (const r of ns) r.d2 = (r.pos.x - pp.x) ** 2 + (r.pos.z - pp.z) ** 2;
    const lim = [...ns].sort((a, b) => a.d2 - b.d2)[Math.min(ns.length, this.npcCap) - 1]?.d2 ?? 0;
    for (const r of ns) { r.capOK = r.d2 <= lim || r.talking; this.updateNPC(r, dt, t, pp); }
    for (const a of this.animals || []) {
      if (a.wait > 0) { a.wait -= dt; if (a.k === 'poule') a.m.rotation.x = Math.max(0, Math.sin(t * 7 + a.ph)) * 0.5; continue; }
      a.m.rotation.x = 0;
      if (!a.target) { const an = Math.random() * 6.28, rr = Math.random() * 4; a.target = new THREE.Vector3(a.home.x + Math.cos(an) * rr, 0, a.home.z + Math.sin(an) * rr); }
      const dx = a.target.x - a.m.position.x, dz = a.target.z - a.m.position.z, d = Math.hypot(dx, dz);
      if (d < 0.3) { a.target = null; a.wait = 1 + Math.random() * 4; continue; }
      const p = a.m.position, ox = p.x, oz = p.z; p.x += dx / d * a.speed * dt; p.z += dz / d * a.speed * dt; this.col.resolve(p, 0.25);
      if (!this.walkable(p.x, p.z) || Math.hypot(p.x - ox, p.z - oz) < a.speed * dt * 0.2) { p.x = ox; p.z = oz; a.target = null; a.wait = 0.5; }
      if (Math.hypot(p.x - pp.x, p.z - pp.z) < 1.4) { a.target = new THREE.Vector3(p.x + (p.x - pp.x) * 3, 0, p.z + (p.z - pp.z) * 3); }
      a.m.rotation.y = angleLerp(a.m.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-dt * 8)); p.y = this.heightAt(p.x, p.z) + (a.k === 'poule' ? Math.abs(Math.sin(t * 14)) * 0.03 : 0);
    }
    for (const it of this.items || []) if (it.active) { it.root.rotation.y += dt; const sp = it.spk.geometry.attributes.position, s = it.spk.geometry.userData.sp; for (let i = 0; i < sp.count; i++) { let y = sp.getY(i) + dt * s[i]; if (y > 3) y = 0; sp.setY(i, y); } sp.needsUpdate = true; }
    for (const s of this.stations || []) s.mark.position.y = s.pos.y + 2.1 + Math.sin(t * 2.2) * 0.08;
    const inside = this.insideBuilding(pp);
    for (const b of this.buildings || []) b.roof.visible = b !== inside;
    // cases du village : toit effacé et foyer allumé pour celle où entre le joueur
    const c = inside ? null : (this.cases || []).find(c => Math.abs(pp.x - c.it.x) < c.portee && Math.abs(pp.z - c.it.z) < c.portee && c.contient(pp.x, pp.z, this.caseOuverte === c ? 0.55 : 0.35)) || null;
    if (c !== this.caseOuverte) { this.caseOuverte = c; (this.lotsCases || []).forEach(l => l.ouvrir(c)); if (c) { const f = c.monde(...(c.int.foyer || [0, 0])); this.foyerCase?.position.set(f.x, c.it.y + (c.int.foyer ? 0.95 : 1.7), f.z); } }
    if (this.foyerCase) this.foyerCase.intensity += ((c?.int.foyer ? 5 + Math.sin(t * 11) * 0.6 + Math.sin(t * 17) * 0.4 : c ? 3 * (this.nuit || 0) : 0) - this.foyerCase.intensity) * Math.min(1, dt * 6);
    this.inside = inside || c;
  },
  updateNPC(r, dt, t, pp) {
    const d = r.def, h = r.h, dx = pp.x - r.pos.x, dz = pp.z - r.pos.z, d2 = dx * dx + dz * dz;
    if (this.hideChars) { h.root.visible = false; r.bubble.visible = false; r.marker.visible = false; return; }
    const vis = (d2 < this.npcVis && r.capOK) || r.talking; h.root.visible = vis; r.bubble.visible = false;
    r.marker.position.set(r.pos.x, r.pos.y + (d.look && d.look.child ? 1.6 : 2.35) + Math.sin(t * 2.5) * 0.06, r.pos.z);
    if (r.greetT > 0) r.greetT -= dt;
    const near = d2 < 12 && this.mode !== 'cine';
    let speed = 0, act = null, talk = false;
    if (r.talking) { r.face = Math.atan2(dx, dz); talk = true; }
    else if (d.behavior === 'post') {
      if (near) { r.face = Math.atan2(dx, dz); if (r.greetT <= 0) { h.play('wave', 1.5); r.greetT = 30; } }
      else { r.face = d.face || 0; act = d.anim || null; }
    } else if (d.behavior === 'pair' && r.partner) {
      const p = r.partner; r.face = near ? Math.atan2(dx, dz) : Math.atan2(p.pos.x - r.pos.x, p.pos.z - r.pos.z);
      const mine = Math.floor((t + (r.id < p.id ? 0 : 3.5)) / 3.5) % 2 === 0; talk = !near && mine;
      if (talk && vis) { r.bubble.visible = true; r.bubble.position.set(r.pos.x, r.pos.y + 2.15, r.pos.z); }
      if (near && r.greetT <= 0) { h.play('wave', 1.5); r.greetT = 30; }
    } else if (d.behavior === 'play') {
      if (near) { r.face = Math.atan2(dx, dz); if (r.greetT <= 0) { h.play('wave', 1.4); r.greetT = 20; } }
      else {
        const c = d.center, rad = 2.6; r.angle += dt * 2.6 / rad;
        const tx = c[0] + Math.cos(r.angle) * rad, tz = c[1] + Math.sin(r.angle) * rad;
        const mx = tx - r.pos.x, mz = tz - r.pos.z, md = Math.hypot(mx, mz);
        if (md > 0.01) { const st = Math.min(md, 3.2 * dt); r.pos.x += mx / md * st; r.pos.z += mz / md * st; speed = st / dt; r.face = Math.atan2(mx, mz); }
        this.col.resolve(r.pos, 0.25);
      }
    } else if (d.behavior === 'patrol' || d.behavior === 'wander') {
      if (d2 < 6) { r.face = Math.atan2(dx, dz); if (r.greetT <= 0) { h.play('wave', 1.4); r.greetT = 25; } }
      else if (r.wait > 0) r.wait -= dt;
      else {
        if (!r.target) {
          if (d.behavior === 'patrol') { const w = d.route[r.ri % d.route.length]; r.ri++; r.target = new THREE.Vector3(w[0], 0, w[1]); }
          else { const a = Math.random() * 6.28, rr = Math.random() * (d.radius || 4); r.target = new THREE.Vector3(r.home.x + Math.cos(a) * rr, 0, r.home.z + Math.sin(a) * rr); }
          r.stuck = 0;
        }
        const mx = r.target.x - r.pos.x, mz = r.target.z - r.pos.z, md = Math.hypot(mx, mz);
        if (md < 0.5 || r.stuck > 2.5) { r.target = null; r.wait = d.behavior === 'patrol' ? 1.5 : 2 + Math.random() * 3; }
        else {
          speed = 1.35; const ox = r.pos.x, oz = r.pos.z; r.pos.x += mx / md * speed * dt; r.pos.z += mz / md * speed * dt; r.face = Math.atan2(mx, mz);
          this.col.resolve(r.pos, 0.32); if (!this.walkable(r.pos.x, r.pos.z)) { r.pos.x = ox; r.pos.z = oz; }
          const mv = Math.hypot(r.pos.x - ox, r.pos.z - oz); r.stuck = mv < speed * dt * 0.3 ? r.stuck + dt : Math.max(0, r.stuck - dt);
        }
      }
    }
    if (speed > 0 && d2 < 0.8) { r.pos.x -= dx * 0.15; r.pos.z -= dz * 0.15; }
    r.pos.y = this.heightAt(r.pos.x, r.pos.z); r.proxy.position.set(r.pos.x, r.pos.y + 1, r.pos.z);
    h.root.rotation.y = angleLerp(h.root.rotation.y, r.face, 1 - Math.exp(-dt * 6));
    if (vis) {
      if (d2 < 900 || r.talking) h.update(dt, { speed, run: speed > 3, act, talk });
      else { r.skip = (r.skip || 0) + dt; if (r.skip > 0.1) { h.update(r.skip, { speed, act, talk }); r.skip = 0; } }
    }
    if (r.pestle) { const p2 = act === 'pound' ? (Math.sin(h.time * 4) + 1) / 2 : 1; r.pestle.position.y = r.pestleY + 0.55 + 0.75 * (1 - p2); }
  },
  /** Ambiance de nuit : feu plus vif, lucioles */
  setNight(k) {
    this.nuit = k;
    this.nightK = k;
    if (this.motes) this.motes.material.opacity = 0.7 + k * 0.3;
  },
});
