import * as THREE from 'three';
import { ENIGMES, PIROGUES, ROCHERS } from '../data/f-aventures.js';
import { CONFIG } from './10-config-data.js';
import { objetModele } from './15-modeles.js';
import { $, AudioEngine, M, esc, part, vcMesh } from './20-core.js';
import { Player, World } from './30-world.js';
import { badgeTex } from './35-living.js';
import { Game } from './92-game.js';
import { vibrer } from './98-ateliers.js';

/* =====================================================================
   PARCOURS — une énigme par monde, des rochers à grimper en sautant,
   une pirogue à conduire. Jeux de logique et d'adresse inventés.
   Réussites gardées dans la liste des objets trouvés (S.items).
   ===================================================================== */
const plat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), GAIN = 40;
const gagner = (g, id, texte) => { const S = g.state; if (S.items.has(id)) return; S.items.add(id); S.addXP(GAIN, 'parcours'); S.save(); g.audio.play('victory'); vibrer(g, [40, 60, 90]); g.ui.toast(`${texte} (+${GAIN} XP)`, true, 6000); };
const banniere = (titre, texte, etat = '') => { const b = $('#parcours'); b.classList.toggle('hidden', !titre); document.body.classList.toggle('a-parcours', !!titre); if (titre) { const h = `<b>${esc(titre)}</b><span>${esc(texte)}</span><i>${etat}</i>`; if (b.dataset.h !== h) { b.innerHTML = h; b.dataset.h = h; } } };

/* ---------------- Énigmes ---------------- */
class Enigme {
  constructor(g, w, D) {
    Object.assign(this, { g, w, D, id: 'enigme-' + w.def.id, mis: [], phase: 'jeu', t: 0, n: -1 }); this.fait = g.state.items.has(this.id);
    const [cx, cz] = w.findFree(D.x, D.z, 1.5); this.c = new THREE.Vector3(cx, w.heightAt(cx, cz), cz); this.P = [0, 1, 2, 3].map(i => this.piece(i, cx + (i - 1.5) * 1.9, cz + (i % 3 ? 0 : 0.7)));
    this.ordre = D.ordre || (D.total ? [] : this.tirer());
  }
  tirer() { const L = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } this.suite = L; return [...L].reverse(); }
  piece(i, x0, z0) {
    const { w, D } = this, [x, z] = w.findFree(x0, z0, 0.4), y = w.heightAt(x, z), s = D.sorte; let m;
    if (s === 'jarre') m = objetModele('decor:jar', D.tailles[i], 14); else if (s === 'tambour') m = objetModele('communs:djembe', 1, 14); else if (s === 'panier') m = objetModele('ateliers:panier', 1, 14);
    m ||= vcMesh([part(new THREE.DodecahedronGeometry(0.42, 0), D.couleurs?.[i] ?? 0x9a5a32, { y: 0.34, sy: (D.tailles?.[i] || 1) })], M.vc());
    m.position.set(x, y, z); w.group.add(m); w.col.circle(x, z, 0.32);
    const haut = new THREE.Sprite(new THREE.SpriteMaterial({ map: s === 'panier' ? badgeTex('nb' + D.nombres[i], String(D.nombres[i]), '#ffe08a') : badgeTex('enigme', '?', '#d8b8ff'), depthWrite: false, transparent: true })); haut.scale.setScalar(s === 'panier' ? 0.6 : 0.36); haut.position.set(x, y + 1.35 * (D.tailles?.[i] || 1) + (s === 'jarre' ? 0.1 : 0), z); w.group.add(haut);
    const rec = { kind: 'enigme', id: this.id + i, i, enigme: this, def: { name: D.nom }, invite: { jarre: 'Toucher la jarre', pierre: 'Toucher la pierre', tambour: 'Frapper le tambour', panier: 'Choisir le panier' }[s], pos: new THREE.Vector3(x, y, z), m, haut, y }; w.interactables.push(rec); return rec;
  }
  allumer(i, oui = true) { const p = this.P[i]; p.vif = oui; p.haut.material.color.set(oui ? 0x9dff8a : 0xffffff); }
  jouerSuite() { this.phase = 'suite'; this.t = -0.5; this.n = -1; }
  toucher(r) {
    const g = this.g, D = this.D, i = r.i; if (this.fait) return g.ui.toast(`Tu as déjà résolu « ${esc(D.nom)} ».`); if (this.phase !== 'jeu') return; g.faceTo(r.pos); g.player.h.play('interact', 0.7); r.saut = 1;
    if (D.sorte === 'panier') {
      const k = this.mis.indexOf(i); if (k >= 0) this.mis.splice(k, 1); else this.mis.push(i); this.allumer(i, k < 0); g.audio.note(i, 0.7); vibrer(g, 12); const s = this.somme(); if (s === D.total) return this.reussir(); if (s > D.total) this.rater(`${s}, c’est trop. On repose tout.`); return;
    }
    if (i !== this.ordre[this.mis.length]) return this.rater('Pas dans cet ordre. Relis l’indice et recommence.'); if (this.mis.includes(i)) return;
    this.mis.push(i); this.allumer(i); g.audio.note(i, 0.8); vibrer(g, 12); if (this.mis.length === 4) this.reussir();
  }
  somme() { return this.mis.reduce((s, i) => s + this.D.nombres[i], 0); }
  rater(t) { this.mis = []; this.P.forEach((_, i) => this.allumer(i, false)); this.g.audio.play('deny'); this.g.ui.toast(esc(t)); if (this.suite) this.jouerSuite(); }
  reussir() { this.fait = true; this.g.bursts.spawn(this.c.clone().setY(this.c.y + 1), 120); gagner(this.g, this.id, `🧩 Énigme résolue : <b>${esc(this.D.nom)}</b> !`); }
  update(dt) {
    const d = plat(this.g.player.pos, this.c), pres = d < 6.5; for (const p of this.P) { p.saut = Math.max(0, (p.saut || 0) - dt * 3); p.m.position.y = p.y + Math.sin(p.saut * Math.PI) * 0.16; p.haut.visible = !this.fait && d < 26; }
    if (this.fait) return false; if (this.suite && pres && !this.vu) { this.vu = true; this.jouerSuite(); } if (!pres) this.vu = false;
    if (this.phase === 'suite') { this.t += dt; const n = Math.floor(this.t / 0.75); if (n !== this.n) { if (this.suite[this.n] != null) this.allumer(this.suite[this.n], false); this.n = n; if (n > 3) this.phase = 'jeu'; else if (n >= 0) { const i = this.suite[n]; this.allumer(i); this.P[i].saut = 1; this.g.audio.note(i, 0.9); } } }
    if (pres) banniere('🧩 ' + this.D.nom, this.phase === 'suite' ? 'Regarde bien…' : this.D.texte, this.D.total ? `Total : ${this.somme()} / ${this.D.total}` : '●'.repeat(this.mis.length) + '○'.repeat(4 - this.mis.length)); return pres;
  }
}

/* ---------------- Rochers : on ne monte qu'en sautant ---------------- */
class Rochers {
  constructor(g, w, D) {
    this.g = g; this.w = w; this.D = D; this.id = 'sommet-' + w.def.id; this.fait = g.state.items.has(this.id); this.L = []; const [cx, cz] = this.place(D.x, D.z); let y0 = 99; for (let k = 0; k < 12; k++) y0 = Math.min(y0, w.h(cx - 1.2 + Math.cos(k * 0.52) * 1.9, cz - 1.8 + Math.sin(k * 0.52) * 1.9)); // sol le plus bas au pied de la première pierre
    [[0, 0, 0.66], [1.9, 0.5, 1.4], [2.9, 2.2, 2.15], [1.7, 3.9, 2.9], [-0.6, 3.7, 3.65]].forEach(([dx, dz, h], i) => {
      const r = i === 4 ? 1.35 : 0.98, x = cx - 1.2 + dx, z = cz - 1.8 + dz, b = Math.min(w.h(x, z), y0) - 0.6, H = y0 + h - b, ton = [0x8d7a62, 0x9a8468, 0x85725a][i % 3];
      const m = vcMesh([part(new THREE.CylinderGeometry(r, r * 1.22, H, 9, 3), ton, { y: H / 2, ry: i }, 0.14), part(new THREE.CylinderGeometry(r * 0.96, r, 0.1, 9), 0xb39a76, { y: H - 0.03, ry: i }, 0.08)], M.vc()); m.position.set(x, b, z); m.castShadow = m.receiveShadow = true; w.group.add(m); this.L.push({ x, z, r, y: y0 + h });
    });
    const s = this.L[4]; this.c = new THREE.Vector3(cx, y0, cz); this.haut = new THREE.Vector3(s.x, s.y, s.z); this.e = w.makeSparkles(20); this.e.position.copy(this.haut); this.e.visible = !this.fait; w.group.add(this.e); w.marches = this.L;
  }
  /** Endroit plat et vide, au plus près du point demandé */
  place(x, z) { const w = this.w, libre = (a, b) => { for (const r of [0, 1.6, 3.2, 4.6]) for (let k = 0; k < 10; k++) { const q = { x: a + Math.cos(k * 0.628) * r, z: b + Math.sin(k * 0.628) * r }, o = { ...q }; w.col.resolve(q, 0.5); if (plat(q, o) > 0.02 || !w.walkable(o.x, o.z)) return false; } const H = [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].map(([u, v]) => w.h(a + u, b + v)); return Math.max(...H) - Math.min(...H) < 0.7 && w.pathDist(a, b) > 3.5 && w.npcs.every(n => Math.hypot(n.home.x - a, n.home.z - b) > 6) && Math.hypot(a, b) < w.limit - 8; }; for (let k = 0; k < 260; k++) { const a = k * 2.4, d = 1.3 * Math.sqrt(k), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (libre(X, Z)) return [X, Z]; } return [x, z]; }
  update(dt) {
    const p = this.g.player.pos, d = plat(p, this.c), pres = d < 7; document.body.classList.toggle('a-sauter', pres && !this.g.world.barque?.dedans); if (this.fait) return false; this.e.rotation.y += dt;
    if (plat(p, this.haut) < 1.3 && Math.abs(p.y - this.haut.y) < 0.3) { this.fait = true; this.e.visible = false; this.g.bursts.spawn(this.haut.clone().setY(this.haut.y + 1), 140); gagner(this.g, this.id, '⛰️ Tu es au sommet ! Regarde tout le village d’ici'); return false; }
    if (pres) banniere('⛰️ ' + 'Le grand rocher', matchMedia('(pointer:coarse)').matches ? 'Avance vers une pierre et touche « Sauter » pour monter.' : 'Avance vers une pierre et appuie sur Espace pour monter.', ''); return pres;
  }
}
const marche = (w, x, z) => { let y = null; for (const m of w.marches || []) if (Math.hypot(x - m.x, z - m.z) < m.r && (y === null || m.y > y)) y = m.y; return y; };
const hauteurBase = World.prototype.heightAt, passeBase = World.prototype.walkable, joueurBase = Player.prototype.update;
World.prototype.heightAt = function (x, z) { const y = hauteurBase.call(this, x, z); if (this.barque?.dedans && this.duJoueur) return CONFIG.waterY + 0.12; const m = this.marches && marche(this, x, z); return m == null ? y : Math.max(y, m); };
World.prototype.walkable = function (x, z) {
  if (this.duJoueur && this.barque?.dedans) return this.inWater(x, z, -0.75) && !this.onBridge(x, z) && Math.hypot(x, z) < this.limit - 1;
  if (!passeBase.call(this, x, z)) return false; const m = this.marches && marche(this, x, z); return m == null || (!!this.duJoueur && m <= this.duJoueur.pos.y + 0.35);
};
Player.prototype.update = function (dt, input, yaw, world) {
  world.duJoueur = this; const b = world.barque?.dedans; if (b) { input = { ...input, jump: false, run: false }; }
  try { joueurBase.call(this, dt, input, yaw, world); } finally { world.duJoueur = null; }
};

/* ---------------- Pirogue ---------------- */
class Barque {
  constructor(g, w, D) {
    this.g = g; this.w = w; this.D = D; this.id = 'pirogue-' + w.def.id; this.fait = g.state.items.has(this.id); this.dedans = false; this.pris = new Set();
    this.m = objetModele(D.modele, 1, 30) || vcMesh([part(new THREE.CylinderGeometry(0.5, 0.5, 5, 10, 1, true, 0, Math.PI), 0x5a3a1c, { rz: Math.PI / 2, rx: Math.PI, sz: 0.7 }, 0.08)], M.vc()); w.group.add(this.m);
    const { eau, rive } = this.accoster(D.x, D.z, 9); this.pos = new THREE.Vector3(eau.x, CONFIG.waterY + 0.32, eau.z); this.cap = 0; this.rec = { kind: 'pirogue', id: 'pirogue', def: { name: 'la pirogue' }, invite: 'Monter dans la pirogue', pos: new THREE.Vector3(rive.x, w.heightAt(rive.x, rive.z), rive.z) }; w.interactables.push(this.rec);
    this.C = D.calebasses.map(([x, z]) => { const c = objetModele('communs:calebasse', 1.25, 20) || vcMesh([part(new THREE.SphereGeometry(0.3, 10, 8), 0xc89a4a, { y: 0.1 })], M.vc()); const e = this.eauPres(x, z); c.position.set(e.x, CONFIG.waterY - 0.02, e.z); w.group.add(c); c.visible = !this.fait; return c; });
  }
  eauPres(x, z) { let m = null; for (let r = 0; r < 14 && !m; r += 0.5) for (let k = 0; k < 16 && !m; k++) { const a = k * Math.PI / 8, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (this.w.inWater(X, Z, -1.2) && !this.w.onBridge(X, Z)) m = { x: X, z: Z }; } return m || { x, z }; }
  /** Terre ferme et eau les plus proches d'un point */
  accoster(x, z, max) {
    let rive = null; for (let r = 0; r < max && !rive; r += 0.35) for (let k = 0; k < 20 && !rive; k++) { const a = k * Math.PI / 10, q = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }, o = { ...q }; if (this.w.inWater(o.x, o.z, 0.5) || this.w.inWater(o.x, o.z, 0.5) || Math.hypot(o.x, o.z) > this.w.limit - 2) continue; this.w.col.resolve(q, 0.45); if (plat(q, o) < 0.02) rive = o; }
    return { rive, eau: rive && this.eauPres(rive.x, rive.z) };
  }
  monter() { const g = this.g, p = g.player; this.retour = this.rec.pos.clone(); this.dedans = true; p.target = null; p.onArrive = null; p.vel.set(0, 0); p.pos.set(this.pos.x, CONFIG.waterY + 0.12, this.pos.z); g.audio.play('interact'); vibrer(g, 20); document.body.classList.add('en-pirogue'); g.ui.toast(this.fait ? '🛶 Pagaie où tu veux, puis reviens sur la rive.' : '🛶 Pagaie comme tu marches. Ramasse les cinq calebasses emportées par le courant.', true, 5500); this.rec.invite = 'Descendre'; }
  descendre() {
    const g = this.g, p = g.player, { rive } = this.accoster(p.pos.x, p.pos.z, 6.5); if (!rive) return g.ui.toast('Approche-toi de la rive pour descendre.');
    this.dedans = false; document.body.classList.remove('en-pirogue'); this.pos.set(p.pos.x, CONFIG.waterY + 0.32, p.pos.z); this.rec.pos.set(rive.x, this.w.heightAt(rive.x, rive.z), rive.z); this.rec.invite = 'Monter dans la pirogue'; p.spawn(this.w, rive.x, rive.z, p.facing); g.audio.play('jump');
  }
  update(dt, t) {
    const g = this.g, p = g.player; if (this.dedans) {
      this.pos.x = p.pos.x; this.pos.z = p.pos.z; this.cap = p.facing; if (p.speed > 0.6 && (this.eau = (this.eau || 0) + dt) > 0.85) { this.eau = 0; if (g.audio.ctx?.state === 'running') g.audio.noise(0.28, g.audio.ctx.currentTime, { type: 'lowpass', freq: 900, gain: 0.05 }); }
      this.C.forEach((c, i) => { if (!this.fait && c.visible && plat(c.position, p.pos) < 1.7) { c.visible = false; this.pris.add(i); g.audio.play('collect'); vibrer(g, 20); g.bursts.spawn(c.position.clone().setY(0.4), 40); if (this.pris.size === this.C.length) { this.fait = true; gagner(g, this.id, '🛶 Toutes les calebasses sont repêchées. Bien pagayé !'); } } });
      banniere('🛶 La pirogue', this.fait ? 'Pagaie jusqu’à la rive, puis descends.' : 'Repêche les calebasses qui flottent.', this.fait ? '' : `${this.pris.size} / ${this.C.length}`);
    }
    this.C.forEach((c, i) => { c.position.y = CONFIG.waterY + 0.02 + Math.sin(t * 1.6 + i) * 0.05; c.rotation.y += dt * 0.3; }); this.m.position.set(this.pos.x, CONFIG.waterY + 0.3 + Math.sin(t * 1.3) * 0.04, this.pos.z); this.m.rotation.set(0, this.cap + Math.PI / 2, Math.sin(t * 0.9) * 0.03); return this.dedans;
  }
}

/* ---------------- Branchements ---------------- */
const constructionBase = World.prototype.buildZones;
World.prototype.buildZones = function () { constructionBase.call(this); this.parcours = null; };
const interagirBase = Game.prototype.interact, presBase = Game.prototype.findNear, majBase = Game.prototype.update, sauverBase = Game.prototype.saveNow, chargerBase = Game.prototype.loadWorld;
Game.prototype.interact = function (rec = this.near) {
  if (rec && (rec.kind === 'enigme' || rec.kind === 'pirogue')) { if (this.mode !== 'play' || this.ui.overlays.length || this.busy) return; if (rec.kind === 'enigme') return rec.enigme.toucher(rec); const b = this.world.barque; return b.dedans ? b.descendre() : b.monter(); }
  return interagirBase.call(this, rec);
};
Game.prototype.findNear = function () { const b = this.world?.barque; return b?.dedans ? b.rec : presBase.call(this); };
/** En pirogue, la partie se reprend sur la rive */
Game.prototype.saveNow = function () { const r = sauverBase.call(this), b = this.world?.barque, P = this.state.pos; if (b?.dedans && P) { P.x = +b.retour.x.toFixed(2); P.z = +b.retour.z.toFixed(2); this.state.save(); } return r; };
Game.prototype.loadWorld = function (i, mode) { const b = this.world?.barque; if (b?.dedans && !this.busy) { b.dedans = false; b.rec.invite = 'Monter dans la pirogue'; document.body.classList.remove('en-pirogue'); } document.body.classList.remove('a-sauter'); banniere(''); return chargerBase.call(this, i, mode); };
Game.prototype.update = function (dt) {
  majBase.call(this, dt); const w = this.world, p = this.player; if (!w || !p || w.isMuseum || this.mode === 'loading' || this.mode === 'home') return;
  if (!w.parcours) { const id = w.def.id; w.parcours = []; if (ENIGMES[id]) w.parcours.push(new Enigme(this, w, ENIGMES[id])); if (ROCHERS[id]) w.parcours.push(new Rochers(this, w, ROCHERS[id])); if (PIROGUES[id]) w.parcours.push(w.barque = new Barque(this, w, PIROGUES[id])); }
  const libre = this.mode === 'play' && !this.ui.overlays.length && !this.busy; let vu = false; for (const x of w.parcours) vu = x.update(dt, w.time) || vu; if (!vu || !libre || this.debutant()) banniere('');
};
/** Sensations : une vibration brève accompagne les moments forts */
const MOTIFS = { collect: 25, reveal: [15, 40, 15], discovery: [30, 50, 60], levelup: [25, 40, 25, 40, 50], deny: [20, 30, 20] };
const sonBase = AudioEngine.prototype.play;
AudioEngine.prototype.play = function (nom, opt) { const g = window.__game; if (g && MOTIFS[nom]) vibrer(g, MOTIFS[nom]); return sonBase.call(this, nom, opt); };
