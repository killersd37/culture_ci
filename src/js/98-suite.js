import * as THREE from 'three';
import DEFIS from '../donnees/defis.json';
import { OBJECTS, WORLDS, GRIOTS } from './10-config-data.js';
import { CINEMATICS } from '../data/a-story.js';
import { $, FX, clamp, esc, makeGriot } from './20-core.js';
import { Narrator } from './40-systems.js';
import { UI } from './90-game.js';
import { Game } from './92-game.js';
import { CheminDore, trajet, itineraire } from './98-debut.js';
/* =====================================================================
   SUITE DE LA PARTIE — garder le joueur curieux après les premiers pas.
   1. Chargement : une information des fiches pendant l'attente.
   2. « Montre-moi le chemin » (touche G) : chemin doré vers la mission suivie.
   3. Un défi avant chaque objet : question sur le récit, ou piste d'éclats.
   4. Dialogues en pages courtes, puis questions au choix du joueur.
   5. Une flamme s'allume sur la place à chaque objet trouvé.
   6. Repères : le « ! » doré est réservé aux griots.
   7. Voix enregistrées (public/voix), sinon voix de synthèse.
   Rien n'est ajouté aux sauvegardes.
   ===================================================================== */
const langue = g => g.state.settings.lang === 'en' ? 'en' : 'fr', T = g => DEFIS.textes[langue(g)], met = (s, n) => s.replace('%d', n);

/* ---------------- 1. Chargement ---------------- */
let minuteur = 0;
function savoir(monde) {
  clearInterval(minuteur); const L = Object.values(OBJECTS).filter(o => monde == null || o.world === monde), el = $('#savoir'); let i = Math.floor(Math.random() * L.length);
  const g = window.__game, titre = DEFIS.textes[g && langue(g) || 'fr'].savais;
  const dire = () => { const o = L[i++ % L.length]; el.innerHTML = `<b>${esc(titre)}</b><span>${esc(o.name)} — ${esc(o.text)}</span>`; };
  dire(); minuteur = setInterval(() => { if ($('#scr-loading').classList.contains('show')) dire(); else clearInterval(minuteur); }, 8000);
}
savoir(null);
const chargerBase = Game.prototype.loadWorld;
Game.prototype.loadWorld = function (i, mode) { if (!this.busy) { savoir(typeof i === 'number' ? i : null); this.piste = null; } return chargerBase.call(this, i, mode); };

/* ---------------- 4. Dialogues ---------------- */
/** Coupe un texte entre deux phrases : les mots ne changent pas, seules les pages sont plus courtes */
export function decouper(t, max = 130) {
  const R = []; for (const p of t.split(/(?<=[.!?…])\s+(?=[A-ZÀ-Ý«—])/)) { if (R.length && (R[R.length - 1] + ' ' + p).length <= max) R[R.length - 1] += ' ' + p; else R.push(p); } return R;
}
export const pages = t => (VOIX.has(TEXTES.get(t)) ? [t] : decouper(t)).map(x => ({ t: x })); // un texte enregistré reste entier
function questions(g, o, faites = []) {
  const X = T(g), L = [['quoi', o.func], ['ou', o.origin], ['pourquoi', o.imp]].filter(([k]) => !faites.includes(k));
  return [{ label: X.partir, then: () => g.adieu?.() || null }, ...L.map(([k, texte]) => ({ label: X[k], then: () => { const P = pages(texte), f = [...faites, k]; if (f.length < 3) P.push({ t: X.autre, choices: questions(g, o, f), libre: true }); return P; } }))];
}
Game.prototype.openDialog = function (rec) {
  const g = rec.def, premier = !this.state.heard.has(g.id); let P;
  if (premier) { const fin = pages(g.reveal).map(p => ({ ...p, reveal: true })); Object.assign(fin[fin.length - 1], { choices: questions(this, OBJECTS[g.unlocks]), libre: true }); P = [...g.pages.flatMap(pages), ...fin]; }
  else P = g.again.flatMap(pages);
  this.openConversation(rec, P, { name: g.name, role: `${g.role} · ${g.personality}`, voice: g.id, human: makeGriot(g), first: premier, griot: true });
};

const suiteBase = Game.prototype.dlgNext;
/** Les questions au griot sont facultatives : « suite » vaut « J'y vais ! » */
Game.prototype.dlgNext = function () { const d = this.dlg; if (d && d.pages[d.i].libre) return this.ui.finishTyping() ? undefined : this.dlgChoice(0); return suiteBase.call(this); };

/* ---------------- 3. Défis ---------------- */
const interagirBase = Game.prototype.interact;
Object.assign(Game.prototype, {
  relever(rec) { const id = rec.id; this.releves ||= new Set(); if (this.releves.has(id)) return true; if (DEFIS.pistes[id]) { this.lancerPiste(rec); return false; } if (DEFIS.questions[id]) { this.ouvrirDefi(rec); return false; } return true; },
  ouvrirDefi(rec) {
    const X = T(this), Q = DEFIS.questions[rec.id][langue(this)], ordre = [0, 1, 2].sort(() => Math.random() - 0.5); this.defi = { rec, Q };
    $('#defi-titre').textContent = X.defi; $('#defi-qui').textContent = `${GRIOTS[rec.def.griot]?.name || ''} : ${X.consigne}`; $('#defi-q').textContent = Q.q; $('#defi-aide').textContent = X.defiAide; $('#defi-aide').className = '';
    $('#defi-rep').innerHTML = ordre.map(k => `<button data-act="defi-rep" data-k="${k}">${esc(Q.r[k])}</button>`).join(''); $('#defi-ok').classList.add('hidden'); $('#defi-ok').textContent = X.decouvrir;
    this.faceTo(rec.pos); this.audio.play('dialog'); this.ui.openOverlay('defi');
  },
  repondre(el) {
    const d = this.defi; if (!d || this.releves.has(d.rec.id)) return; const X = T(this), juste = el.dataset.k === '0', a = $('#defi-aide');
    el.classList.add(juste ? 'juste' : 'faux'); el.disabled = !juste; a.className = juste ? 'juste' : 'faux'; a.innerHTML = `<b>${esc(juste ? X.bien : X.non)}</b> ${esc(d.Q.aide)}`;
    if (!juste) { this.audio.play('deny'); return; }
    this.releves.add(d.rec.id); this.audio.play('collect'); $('#defi-rep').querySelectorAll('button').forEach(b => { b.disabled = true; }); const ok = $('#defi-ok'); ok.classList.remove('hidden'); ok.focus({ preventScroll: true });
  },
  finirDefi() { const d = this.defi; this.defi = null; this.ui.closeOverlay('defi'); if (d && this.releves.has(d.rec.id)) interagirBase.call(this, d.rec); },
  /** Trois éclats de lumière autour de l'objet, à rejoindre l'un après l'autre */
  lancerPiste(rec) {
    if (this.piste) { this.ui.toast(met(T(this).pisteBut, this.piste.k + 1)); return; }
    const w = this.world, o = rec.pos, pts = [], a0 = Math.atan2(this.player.pos.x - o.x, this.player.pos.z - o.z);
    for (const ecart of [5, 3, 0]) for (const r of [9, 11, 7, 13, 5]) for (let k = 0; k < 12 && pts.length < 3; k++) {
      const a = a0 + pts.length * 1.1 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, p = { x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r };
      const q = { ...p }; w.col.resolve(q, 0.6); if (Math.hypot(q.x - p.x, q.z - p.z) > 0.05 || !w.walkable(p.x, p.z) || Math.hypot(p.x, p.z) > w.limit - 2 || pts.some(b => Math.hypot(b.x - p.x, b.z - p.z) < ecart) || !itineraire(w, this.player.pos, p)) continue;
      pts.push(new THREE.Vector3(p.x, w.heightAt(p.x, p.z), p.z));
    }
    if (pts.length < 3) { this.releves.add(rec.id); return interagirBase.call(this, rec); }
    const g = new THREE.Group(), lueur = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glow(), blending: THREE.AdditiveBlending, depthWrite: false })), grain = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: 0xffe08a }));
    lueur.scale.setScalar(1.7); g.add(lueur, grain); w.group.add(g); this.piste = { rec, pts, k: 0, g, t: 0 }; g.position.copy(pts[0]);
    this.ui.toast('✨ ' + esc(T(this).piste), true, 5500); this.audio.play('reveal'); this.ui.updateMission(); this.objT = 1;
  },
  majPiste(dt) {
    const P = this.piste; if (!P) return; P.t += dt; const p = this.player.pos, c = P.pts[P.k]; P.g.position.set(c.x, c.y + 1.05 + Math.sin(P.t * 2.4) * 0.14, c.z); P.g.children[1].rotation.y += dt * 1.8;
    if (Math.hypot(p.x - c.x, p.z - c.z) > 1.5 || this.ui.overlays.length) return;
    const X = T(this); this.bursts.spawn(P.g.position.clone(), 60); this.audio.play('collect'); this.ui.toast(`✨ <b>${met(X.eclat, P.k + 1)}</b><br>${esc(DEFIS.pistes[P.rec.id][langue(this)][P.k])}`, true, 6000);
    if (++P.k === 3) { P.g.removeFromParent(); this.releves.add(P.rec.id); this.piste = null; this.retour = P.rec; this.ui.toast(esc(X.pisteFin), true, 5000); }
    this.ui.updateMission(); this.objT = 1;
  },
});
Game.prototype.interact = function (rec = this.near) {
  if (rec && rec.kind === 'object' && rec.status === 'unlocked' && this.mode === 'play' && !this.ui.overlays.length && !this.busy && !this.relever(rec)) return;
  return interagirBase.call(this, rec);
};

/* ---------------- 2. Chemin ---------------- */
const objectifBase = Game.prototype.objectiveTarget;
Game.prototype.objectiveTarget = function () {
  if (this.piste) return { pos: this.piste.pts[this.piste.k], name: langue(this) === 'en' ? 'the spark' : 'l’éclat' };
  const r = this.retour; if (r) { if (r.status === 'unlocked' && this.world.objects.includes(r)) return { pos: r.pos, name: r.def.name }; this.retour = null; }
  return objectifBase.call(this);
};
Object.assign(Game.prototype, {
  /** Lieu à rejoindre : la mission suivie, sinon un objet révélé, sinon le prochain griot */
  lieuSuivant() {
    const o = this.objectiveTarget(); if (o) return o; const w = this.world, S = this.state; if (!w || w.isMuseum) return null;
    const r = w.objects.find(x => x.status === 'unlocked') || w.griots.find(g => !S.heard.has(g.id)); return r ? { pos: r.pos, name: r.def.name } : null;
  },
  basculerChemin() {
    const X = T(this), t = this.lieuSuivant(), oui = !this.cheminActif();
    if (oui && !t?.pos) { this.audio.play('deny'); return this.ui.toast(t?.worldName ? `→ ${esc(t.worldName)}` : esc(X.cheminRien)); }
    this.guide = oui; this.butChemin = null; this.ui.toast(esc(oui ? X.cheminOui : X.cheminNon));
  },
  /** Au sol : seulement si le joueur le demande. Après les premiers pas, c'est la petite carte qui guide */
  cheminActif() { return !!this.guide; },
  /** Destination et trajet pour la petite carte et le plan du village */
  trajetCarte() {
    const w = this.world; if (!w || w.isMuseum || !this.player) return null; const t = this.lieuSuivant()?.pos; if (!t) return null;
    const p = this.player.pos; return { x: t.x, z: t.z, pts: Math.hypot(t.x - p.x, t.z - p.z) < 2.9 ? null : trajet(w, p, t) };
  },
  majChemin(dt) {
    const oui = this.cheminActif() && !this.debutant(), b = $('#hud-chemin'); if (b.classList.contains('on') !== !!oui) { b.classList.toggle('on', !!oui); b.setAttribute('aria-pressed', !!oui); }
    this.trace ||= new CheminDore(this.engine.scene);
    if (!oui || this.mode !== 'play' || this.busy || this.ui.overlays.length || !this.world || this.world.isMuseum) { this.trace.m.visible = false; return; }
    if ((this.cheminT = (this.cheminT ?? 1) + dt) > 0.4) { this.cheminT = 0; const t = this.lieuSuivant()?.pos, a = this.butChemin; this.butChemin = t && a && Math.hypot(a.x - t.x, a.z - t.z) < 1 ? a : t ? { x: t.x, z: t.z } : null; }
    const c = this.butChemin, p = this.player.pos; if (!c || Math.hypot(c.x - p.x, c.z - p.z) < 2.9) { this.trace.m.visible = false; return; }
    this.trace.suivre(dt, this.world, p, c);
  },
});

/* ---------------- 5. Flammes de la place (décor du jeu, sans valeur rituelle) ---------------- */
Object.assign(Game.prototype, {
  poserFlammes() {
    const w = this.world; if (!w || w.isMuseum || w.flammes) return; w.flammes = []; const [sx, sz] = w.def.spawn, f = w.def.spawnFacing, dx = Math.sin(f), dz = Math.cos(f);
    const bois = new THREE.MeshStandardMaterial({ color: 0x6b3f1e, roughness: 0.9 }), terre = new THREE.MeshStandardMaterial({ color: 0xa8552c, roughness: 0.85 });
    const pied = new THREE.CylinderGeometry(0.07, 0.1, 1.15, 8), vase = new THREE.CylinderGeometry(0.32, 0.16, 0.26, 14);
    for (const d of [7, 11]) for (const c of [-1, 1]) {
      let p = null; for (const e of [3, 3.8, 2.4, 4.8, 5.8]) { const q = { x: sx + dx * d + dz * c * e, z: sz + dz * d - dx * c * e }, r = { ...q }; w.col.resolve(r, 0.7); if (Math.hypot(r.x - q.x, r.z - q.z) < 0.05 && w.walkable(q.x, q.z)) { p = q; break; } }
      if (!p) p = { x: sx + dx * d + dz * c * 3, z: sz + dz * d - dx * c * 3 };
      const g = new THREE.Group(), a = new THREE.Mesh(pied, bois), b = new THREE.Mesh(vase, terre), feu = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glow(), blending: THREE.AdditiveBlending, depthWrite: false })), coeur = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.55, 9), new THREE.MeshBasicMaterial({ color: 0xffb52e }));
      a.position.y = 0.57; b.position.y = 1.26; coeur.position.y = 1.6; feu.position.y = 1.62; feu.scale.setScalar(1.9); a.castShadow = b.castShadow = true; g.add(a, b, feu, coeur); g.position.set(p.x, w.heightAt(p.x, p.z), p.z); w.group.add(g); w.col.circle(p.x, p.z, 0.2); w.flammes.push({ g, feu, coeur });
    }
  },
  majFlammes(dt) {
    const w = this.world; if (!w || w.isMuseum) return; this.poserFlammes(); this.feuT = (this.feuT || 0) + dt; const n = this.flammesVues ?? w.def.objects.filter(o => this.state.collected.has(o.id)).length;
    w.flammes.forEach((f, i) => { const on = this.mode !== 'home' && i < n; f.feu.visible = f.coeur.visible = on; if (on) { const s = 1 + Math.sin(this.feuT * 9 + i * 2) * 0.1; f.coeur.scale.set(s, 1.1 + Math.sin(this.feuT * 13 + i) * 0.18, s); f.feu.scale.setScalar(1.9 * s); } });
    const c = this.scene5; if (!c) return; c.t += dt;
    if (c.t > 0.7 && this.flammesVues != null) { this.flammesVues = null; const f = w.flammes[c.n - 1]; this.bursts.spawn(f.g.position.clone().setY(f.g.position.y + 1.6), 120); this.audio.play(c.n === 4 ? 'world' : 'reveal'); for (const x of [...w.griots, ...(w.npcs || [])]) if (x.pos.distanceTo(f.g.position) < 26) x.h.play?.('wave', 1.6); }
    if (c.t > 3.4) this.finFlamme();
  },
  sceneFlamme(n) {
    const w = this.world; this.poserFlammes(); if (!w.flammes) return; const [sx, sz] = w.def.spawn, f = w.def.spawnFacing, dx = Math.sin(f), dz = Math.cos(f), y = w.heightAt(sx, sz);
    this.scene5 = { t: 0, n }; this.flammesVues = n - 1; this.busy = true; this.player.frozen = true; this.ui.setPrompt(null);
    const f1 = w.flammes[n - 1].g.position, mx = sx + dx * 9, mz = sz + dz * 9, lx = mx + (f1.x - mx) * 0.55, lz = mz + (f1.z - mz) * 0.55; // la vue se tourne vers la flamme qui s'allume
    this.focus = { cam: new THREE.Vector3(sx - dx * 1.5, y + 3.2, sz - dz * 1.5), look: new THREE.Vector3(lx, w.heightAt(lx, lz) + 1.3, lz) }; document.body.classList.add('scene-flamme'); this.focusK = 1;
    const X = T(this), b = $('#bandeau'); b.textContent = n === 4 ? X.flammes : met(X.flamme, n); b.classList.add('show');
  },
  finFlamme() { if (!this.scene5) return; this.scene5 = null; this.flammesVues = null; this.busy = false; this.player.frozen = this.ui.overlays.length > 0; this.focus = null; this.focusK = 0; $('#bandeau').classList.remove('show'); document.body.classList.remove('scene-flamme'); },
});
const collecterBase = Game.prototype.collect;
Game.prototype.collect = function () { const rec = this.discRec; if (!rec) return; collecterBase.call(this); if (this.world && !this.world.isMuseum) this.sceneFlamme(this.state.worldCount(rec.def.world)); };
const passer = e => { const g = window.__game; if (g?.scene5 && g.scene5.t > 0.9) { e.stopPropagation(); e.preventDefault(); g.finFlamme(); } };
window.addEventListener('keydown', passer, true); window.addEventListener('pointerdown', passer, true);

/* ---------------- 6. Repères et touches ---------------- */
const reperesBase = Game.prototype.refreshWorldMarkers;
Game.prototype.refreshWorldMarkers = function () { reperesBase.call(this); const w = this.world; if (w && !w.isMuseum) for (const n of w.npcs || []) if (n.markKind === 'offer' && !n.def.mentor) { n.marker.material.map = FX.talk(); n.marker.scale.setScalar(0.5); } else n.marker.scale.setScalar(0.6); };
const majBase = Game.prototype.update;
Game.prototype.update = function (dt) {
  majBase.call(this, dt); if (!this.world || !this.player || this.mode === 'loading') return;
  this.majPiste(dt); this.majChemin(dt); this.majFlammes(dt); const p = this.player.pos, w = this.world;
  if (!w.isMuseum) for (const n of w.npcs || []) if (n.markKind && !n.def.mentor) n.marker.visible = !w.hideChars && Math.hypot(n.pos.x - p.x, n.pos.z - p.z) < 18;
};
const actionBase = Game.prototype.action;
Game.prototype.action = function (act, el) { if (act === 'chemin') { if (this.ui.top() === 'pause') this.ui.closeOverlay('pause'); return this.basculerChemin(); } if (act === 'defi-rep') return this.repondre(el); if (act === 'defi-ok' || act === 'defi-non') return this.finirDefi(); return actionBase.call(this, act, el); };
window.addEventListener('keydown', e => {
  const g = window.__game; if (!g) return; const top = g.ui.top();
  if (!top && e.code === 'KeyG' && g.mode === 'play' && g.ui.screen === 'hud' && !g.debutant()) g.basculerChemin();
  else if (top === 'defi') { if (/^Digit[1-3]$/.test(e.code)) $('#defi-rep').children[+e.code.slice(5) - 1]?.click(); if (e.code === 'Escape') { e.stopPropagation(); g.finirDefi(); } }
}, true);
const missionBase = UI.prototype.updateMission;
UI.prototype.updateMission = function () { missionBase.call(this); const g = this.g; if (g.piste) $('#mission-text').textContent = met(T(g).pisteBut, g.piste.k + 1); else if (g.retour?.status === 'unlocked') $('#mission-text').textContent = T(g).pisteFin; };
const languesBase = UI.prototype.applyLang;
UI.prototype.applyLang = function (...a) { const r = languesBase.apply(this, a); document.querySelectorAll('[data-chemin]').forEach(b => { b.textContent = T(this.g).chemin; }); return r; };

/* ---------------- 7. Voix enregistrées : public/voix/<nom>.mp3 (liste faite par vite.config.js) ---------------- */
const FICHIERS = typeof __VOIX__ === 'undefined' ? [] : __VOIX__, VOIX = new Map(FICHIERS.map(f => [f.replace(/\.\w+$/, '').toLowerCase(), 'voix/' + f])), TEXTES = new Map();
for (const w of WORLDS) for (const g of w.griots) { [...g.pages, g.reveal].forEach((t, i) => TEXTES.set(t, `${g.id}-${i + 1}`)); g.again.forEach((t, i) => TEXTES.set(t, `${g.id}-retour-${i + 1}`)); }
for (const k in CINEMATICS) CINEMATICS[k].shots.forEach((s, i) => s.text && TEXTES.set(s.text, `scene-${k}-${i + 1}`));
if (VOIX.size) {
  const P = Narrator.prototype, D = n => Object.getOwnPropertyDescriptor(P, n).get, dispo = D('available'), { speak, stop, pause, resume } = P;
  Object.defineProperty(P, 'enabled', { get() { return !!this.state.settings.voiceOn; } });
  Object.defineProperty(P, 'available', { get() { return true; } });
  P.speak = function (t, profil, f) {
    const url = VOIX.get(TEXTES.get(t)); this.stop(); if (!this.enabled) return Promise.resolve(false);
    if (!url) return dispo.call(this) ? speak.call(this, t, profil, f) : Promise.resolve(false);
    return new Promise(ok => { const a = this.son = new Audio(url), S = this.state.settings; a.volume = clamp(S.voiceVol * S.master, 0, 1); this.speaking = true; const fin = r => { if (this.son === a) { this.son = null; this.speaking = false; } ok(r); }; a.onended = () => fin(true); a.onerror = () => fin(false); a.onpause = () => { if (!this.paused && !a.ended) fin(false); }; a.play().catch(() => fin(false)); });
  };
  P.stop = function () { const a = this.son; this.son = null; this.paused = false; if (a) a.pause(); stop.call(this); };
  P.pause = function () { if (this.son) { this.paused = true; this.son.pause(); } else pause.call(this); };
  P.resume = function () { if (this.son) { this.paused = false; this.son.play(); } else resume.call(this); };
}
