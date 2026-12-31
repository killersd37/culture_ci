import * as THREE from 'three';
import { GRIOTS, OBJECTS } from './10-config-data.js';
import { CHAPTERS, CINEMATICS, ITEMS, NPCS, PLAQUES, QUESTIONS, VOICES, ZONES } from '../data/a-story.js';
import { ACHIEVEMENTS, QUESTS, XP } from '../data/b-quests.js';
import { MG_INFO } from '../data/d-minigames.js';
import { clamp, esc, smooth } from './20-core.js';

/* =====================================================================
   SYSTÈMES DE JEU — missions, succès, voix des Griots, cinématiques
   ===================================================================== */
export const QUEST_BY_ID = Object.fromEntries(QUESTS.map(q => [q.id, q]));
export const ZONE_BY_ID = Object.fromEntries(Object.values(ZONES).flat().map(z => [z.id, z]));
export const NPC_BY_ID = Object.fromEntries(Object.values(NPCS).flat().map(n => [n.id, n]));
export const CAT_NAMES = { main: 'Principale', side: 'Secondaire', collection: 'Collection', discovery: 'Découverte', adventure: 'Aventure' };

/* ---------- Gestionnaire de missions ---------- */
export class QuestManager {
  constructor(game) { this.g = game; }
  get S() { return this.g.state; }
  rec(id) { return this.S.quests[id]; }
  status(q) {
    const r = this.rec(q.id); if (r) return r.s;
    return this.requirementsMet(q) ? 'available' : 'locked';
  }
  requirementsMet(q) {
    const S = this.S;
    if (q.world != null && !S.isWorldUnlocked(q.world)) return false;
    if (q.world != null && q.cat !== 'main' && !S.visited.has(q.world)) return false;
    if ((q.requires || []).some(id => !S.questDone(id))) return false;
    if (q.requiresAll16 && S.collected.size < 16) return false;
    if (q.world != null && q.id.endsWith('-m1') && q.world > 0 && !S.visited.has(q.world)) return false;
    return true;
  }
  /** Objectif rempli ? (les objectifs « d'état » sont rétroactifs ; talk/answer viennent d'un événement) */
  objDone(q, i) {
    const o = q.objectives[i], S = this.S, r = this.rec(q.id);
    switch (o.t) {
      case 'listen': return S.heard.has(o.v);
      case 'collect': return S.collected.has(o.v);
      case 'fiche': return S.fiches.has(o.v);
      case 'visit': return S.zones.has(o.v);
      case 'minigame': return S.mgWon(o.v);
      case 'find': return S.items.has(o.v);
      case 'chapter': return S.chapterDone(o.v);
      case 'ceremony': return S.questDone('final') || !!(r && r.flags && r.flags.ceremony);
      case 'answer': return S.answers.has(o.v);
      case 'talk': return !!(r && r.flags && r.flags['talk:' + o.v]);
      case 'piste': case 'ramener': case 'suivre': case 'cache': case 'veillee': return !!(r && r.flags && r.flags['fait:' + o.t]); // aventures (98-aventures)
    }
    return false;
  }
  progress(q) { const n = q.objectives.length; let d = 0; for (let i = 0; i < n; i++) if (this.objDone(q, i)) d++; return { done: d, total: n }; }
  /** Index de l'objectif courant (missions séquentielles : le premier non rempli) */
  current(q) { for (let i = 0; i < q.objectives.length; i++) if (!this.objDone(q, i)) return i; return -1; }
  accept(id, silent) {
    const q = QUEST_BY_ID[id]; if (!q || this.rec(id) || !this.requirementsMet(q)) return false;
    this.S.quests[id] = { s: 'active', t0: Date.now(), flags: {} };
    const cur = this.S.tracked;
    if (!cur || (id !== 'memoire' && (cur === 'memoire' || this.S.questDone(cur) || (q.cat === 'main' && QUEST_BY_ID[cur]?.cat !== 'main')))) this.S.tracked = id;
    if (!silent) { this.g.ui.toast(`📜 Nouvelle mission : <b>${esc(q.title)}</b>`, true); this.g.audio.play('reveal'); }
    this.check(); return true;
  }
  /** Démarre les missions automatiques, termine celles dont tous les objectifs sont remplis */
  refresh(silent = false) {
    for (const q of QUESTS) if (q.auto && !this.rec(q.id) && this.requirementsMet(q)) {
      const cur = this.g.world && this.g.world.def.index;
      this.accept(q.id, silent || q.id === 'memoire' || (q.world != null && q.world !== cur));
    }
    this.check();
  }
  check() {
    let changed = false;
    for (const q of QUESTS) {
      const r = this.rec(q.id); if (!r || r.s !== 'active') continue;
      if (q.objectives.every((_, i) => this.objDone(q, i))) { r.s = 'done'; r.t1 = Date.now(); changed = true; this.complete(q); }
    }
    if (changed) { this.refresh(); }
    if (!this.S.tracked || this.S.tracked === 'memoire' || this.S.questDone(this.S.tracked)) this.S.tracked = this.pickTracked();
    this.g.onQuestChange && this.g.onQuestChange();
  }
  complete(q) {
    const S = this.S; S.addXP(q.reward.xp, 'quest');
    this.g.rewards.push({ kind: 'quest', title: q.cat === 'main' ? 'Mission principale accomplie' : 'Mission accomplie', name: q.title, xp: q.reward.xp, cat: q.cat });
    this.g.audio.play('levelup');
  }
  pickTracked() {
    const cur = this.g.world ? this.g.world.def.index : this.S.world;
    const act = QUESTS.filter(q => this.rec(q.id)?.s === 'active' && q.id !== 'memoire');
    const order = ['main', 'discovery', 'side', 'adventure', 'collection'];
    act.sort((a, b) => ((a.world === cur ? 0 : 10) + order.indexOf(a.cat)) - ((b.world === cur ? 0 : 10) + order.indexOf(b.cat)));
    return act[0] ? act[0].id : (this.rec('memoire') ? 'memoire' : null);
  }
  /** Événements de jeu : talk / answer / ceremony (les autres se lisent dans l'état) */
  event(type, v) {
    const S = this.S;
    for (const q of QUESTS) {
      const r = this.rec(q.id); if (!r || r.s !== 'active') continue;
      q.objectives.forEach((o, i) => {
        if (o.t !== type || (o.v != null && o.v !== v)) return;
        if (q.seq && this.current(q) !== i) return;
        r.flags ||= {}; if (type === 'talk') r.flags['talk:' + v] = true; if (type === 'ceremony') r.flags.ceremony = true;
      });
    }
    this.check();
  }
  objText(q, i) {
    const o = q.objectives[i]; if (o.text) return o.text;
    switch (o.t) {
      case 'listen': return `Écouter ${GRIOTS[o.v].name}`;
      case 'collect': return `Récupérer « ${OBJECTS[o.v].name} »`;
      case 'fiche': return OBJECTS[o.v] ? `Consulter la fiche « ${OBJECTS[o.v].name} »` : `Lire : ${PLAQUES[o.v]?.title || o.v}`;
      case 'visit': return `Visiter : ${ZONE_BY_ID[o.v]?.name || o.v}`;
      case 'minigame': return `Réussir « ${MG_INFO[o.v].name} »`;
      case 'talk': return `Parler à ${NPC_BY_ID[o.v]?.name || o.v}`;
      case 'find': return `Retrouver ${ITEMS[o.v].name}`;
      case 'chapter': return `Chapitre ${o.v + 1} : ${CHAPTERS[o.v].title}`;
      case 'ceremony': return 'Vivre la cérémonie de transmission';
      case 'answer': return 'Répondre à la question';
    }
    return '';
  }
  /** Quêtes proposées par un habitant / dont un objectif « parler » le concerne */
  forNpc(npcId) {
    const offers = [], turnIns = [], questions = [];
    for (const q of QUESTS) {
      const st = this.status(q);
      if (q.giver === npcId && st === 'available') offers.push(q);
      if (st !== 'active') continue;
      const ci = this.current(q);
      q.objectives.forEach((o, i) => {
        if (this.objDone(q, i) || (q.seq && ci !== i)) return;
        if (o.t === 'talk' && o.v === npcId) turnIns.push(q);
        if (o.t === 'answer' && QUESTIONS[o.v]?.npc === npcId) questions.push({ q, id: o.v });
      });
    }
    return { offers, turnIns, questions };
  }
  wantsItem(id) { return QUESTS.some(q => this.status(q) === 'active' && q.objectives.some(o => o.t === 'find' && o.v === id)) && !this.S.items.has(id); }
  counts() { let done = 0, active = 0; for (const q of QUESTS) { const s = this.status(q); if (s === 'done') done++; if (s === 'active') active++; } return { done, active, total: QUESTS.length }; }
}

/* ---------- Succès ---------- */
export class Achievements {
  constructor(game) { this.g = game; }
  check() {
    const S = this.g.state; let got = [];
    for (const a of ACHIEVEMENTS) if (!S.achievements[a.id] && a.test(S)) { S.achievements[a.id] = Date.now(); got.push(a); }
    for (const a of got) {
      this.g.ui.toast(`🏅 Succès débloqué : <b>${esc(a.name)}</b>`, true, 4200);
      S.addXP(XP.achievement, 'achievement');
      this.g.rewards.attachBadge(a);
    }
    if (got.length) S.save();
    return got;
  }
}

/* ---------- File de récompenses (affichées quand rien d'autre n'est ouvert) ---------- */
export class Rewards {
  constructor(game) { this.g = game; this.queue = []; }
  push(r) { r.badges = r.badges || []; this.queue.push(r); }
  attachBadge(a) { const last = this.queue[this.queue.length - 1]; if (last && !last.shown) last.badges.push(a); else this.push({ kind: 'badge', title: 'Succès débloqué', name: a.name, xp: XP.achievement, badges: [a], quiet: true }); }
  pending() { return this.queue.filter(r => !r.quiet).length > 0; }
  next() { while (this.queue.length && this.queue[0].quiet) this.queue.shift(); return this.queue.shift(); }
}

/* ---------- Voix de synthèse (clairement identifiée comme telle) ---------- */
export class Narrator {
  constructor(state) {
    this.state = state; this.ok = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
    this.voice = null; this.voices = []; this.speaking = false; this.paused = false; this.cur = null;
    if (this.ok) { const load = () => { this.voices = speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang)); this.voice = this.voices.find(v => /fr-FR/i.test(v.lang) && v.localService) || this.voices.find(v => /fr-FR/i.test(v.lang)) || this.voices[0] || null; }; load(); speechSynthesis.onvoiceschanged = load; }
  }
  get available() { return this.ok && !!this.voice; }
  get enabled() { return this.available && this.state.settings.voiceOn; }
  /** Lit un texte ; onBoundary(charIndex) permet la synchronisation approximative des sous-titres */
  speak(text, profile = {}, onBoundary) {
    this.stop();
    return new Promise(resolve => {
      if (!this.enabled) { resolve(false); return; }
      const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; u.voice = this.voice;
      u.pitch = clamp(profile.pitch ?? 1, 0.1, 2); u.rate = clamp((profile.rate ?? 1) * this.state.settings.voiceRate, 0.5, 1.6); u.volume = clamp(this.state.settings.voiceVol * this.state.settings.master, 0, 1);
      let done = false; const fin = ok => { if (done) return; done = true; if (this.cur === u) { this.speaking = false; this.cur = null; } clearTimeout(guard); resolve(ok); };
      u.onend = () => fin(true); u.onerror = () => fin(false);
      if (onBoundary) u.onboundary = e => onBoundary(e.charIndex + (e.charLength || 0));
      // garde-fou : certains navigateurs ne déclenchent jamais « onend »
      const guard = setTimeout(() => fin(true), this.estimate(text, profile) * 1600 + 4000);
      this.cur = u; this.speaking = true; this.paused = false; speechSynthesis.speak(u);
    });
  }
  estimate(text, profile = {}) { return text.length / (14.5 * (profile.rate ?? 1) * (this.state.settings.voiceRate || 1)); }
  pause() { if (this.ok && this.speaking) { speechSynthesis.pause(); this.paused = true; } }
  resume() { if (this.ok && this.paused) { speechSynthesis.resume(); this.paused = false; } }
  stop() { if (this.ok && (this.speaking || speechSynthesis.speaking)) speechSynthesis.cancel(); this.speaking = false; this.paused = false; this.cur = null; }
}

/* ---------- Réalisateur de cinématiques ---------- */
export class Director {
  constructor(game) { this.g = game; this.cur = null; this.cam = new THREE.Vector3(); this.look = new THREE.Vector3(); }
  get active() { return !!this.cur; }
  resolve(spec, which) {
    if (Array.isArray(spec)) return new THREE.Vector3(...spec);
    const [kind, a, b] = spec.split(':'), w = this.g.world, P = this.g.player;
    let base, face = 0, head = 1.55;
    if (kind === 'player') { base = P.pos; face = P.facing; }
    else if (kind === 'mentor') { const n = this.cur.extras?.mentor || (w.npcs || []).find(n => n.def.mentor); base = n ? n.pos : P.pos; face = n ? n.h.root.rotation.y : 0; }
    else if (kind === 'griot') { const gr = (this.cur.extras?.griots || []).find(g => g.id === a) || w.griots.find(g => g.id === a); base = gr ? gr.pos : P.pos; face = gr ? gr.h.root.rotation.y : 0; spec = kind + ':' + b; }
    else if (kind === 'circle') { const k = +a, R = 9.5, an = k * 1.4 + 0.3; return new THREE.Vector3(Math.sin(an) * R, 2.6 - k * 0.6, 26 + Math.cos(an) * R); }
    else if (kind === 'object') { const o = this.cur.extras?.object; base = o.pos; head = 1.1; }
    const mode = spec.split(':').pop();
    if (mode === 'head') return new THREE.Vector3(base.x, base.y + head, base.z);
    // cherche un angle de vue dégagé (aucun obstacle entre la caméra et le sujet)
    const key = spec.split(':').slice(0, -1).join(':'), offs = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI], cache = (this.cur.offs ||= {});
    const tryOff = o => { const v = this.shot(base, face + o, mode, head); return this.clear(v, base, head) ? v : null; };
    if (cache[key] != null) { const v = tryOff(cache[key]); if (v) return v; }
    for (const o of offs) { const v = tryOff(o); if (v) { cache[key] = o; return v; } }
    return this.shot(base, face, mode, head);
  }
  clear(cam, base, head) {
    const w = this.g.world; if (!w || !w.col) return true;
    if (cam.y < w.heightAt(cam.x, cam.z) + 0.5) return false;
    const tmax = clamp(1 - 1.3 / Math.max(0.01, Math.hypot(base.x - cam.x, base.z - cam.z)), 0, 0.85);
    for (let k = 0; k <= 6; k++) { const t = k / 6 * tmax, p = { x: cam.x + (base.x - cam.x) * t, z: cam.z + (base.z - cam.z) * t }, q = { x: p.x, z: p.z }; w.col.resolve(q, 0.45); if (Math.hypot(q.x - p.x, q.z - p.z) > 0.01) return false; }
    const ray = this.ray ||= new THREE.Raycaster(), tgt = new THREE.Vector3(base.x, base.y + head, base.z), dir = tgt.clone().sub(cam), d = dir.length();
    ray.set(cam, dir.normalize()); ray.far = d - 0.6;
    return !(w.camBlockers || []).length || !ray.intersectObjects(w.camBlockers, false).length;
  }
  shot(base, face, mode, head) {
    const f = new THREE.Vector3(Math.sin(face), 0, Math.cos(face)), r = new THREE.Vector3(f.z, 0, -f.x), v = new THREE.Vector3(base.x, base.y, base.z);
    switch (mode) {
      case 'head': return v.setY(base.y + head);
      case 'front': return v.addScaledVector(f, 4.2).addScaledVector(r, 1.2).setY(base.y + 2.1);
      case 'close': return v.addScaledVector(f, 2.3).addScaledVector(r, 0.5).setY(base.y + 1.75);
      case 'side': return v.addScaledVector(f, 2.0).addScaledVector(r, -2.2).setY(base.y + 1.6);
      case 'wide': return v.addScaledVector(f, 6).addScaledVector(r, -3).setY(base.y + 3.2);
      case 'back': return v.addScaledVector(f, -3.2).setY(base.y + 2.2);
      case 'high': return v.addScaledVector(f, -6).setY(base.y + 6);
      case 'orbit': return v.addScaledVector(r, 3).addScaledVector(f, 1.5).setY(base.y + 1.8);
    }
    return v.setY(base.y + 2);
  }
  /** Lance une cinématique ; renvoie une promesse résolue à la fin (ou au passage) */
  play(id, extras = {}) {
    const def = extras.def || CINEMATICS[id]; if (!def) return Promise.resolve();
    return new Promise(resolve => {
      this.cur = { id, def, i: -1, t: 0, dur: 0, extras, resolve, speechDone: true };
      this.g.state.cines.add(id);
      this.g.enterCine(def);
      this.nextShot();
    });
  }
  nextShot() {
    const c = this.cur; c.i++;
    if (c.i >= c.def.shots.length) return this.end();
    const s = c.def.shots[c.i];
    c.from = this.resolve(s.from); c.to = this.resolve(s.to || s.from); c.lookA = this.resolve(s.look); c.lookB = this.resolve(s.lookTo || s.look);
    c.t = 0; c.dur = Math.max(s.dur || 5, 2 + (s.text || '').length / 17);
    this.g.ui.cineText(s, c.i, c.def.shots.length);
    c.speechDone = true;
    if (s.text && this.g.narrator.enabled) {
      c.speechDone = false; const prof = VOICES[s.speaker] || { pitch: 0.95, rate: 0.95 };
      const my = c.i; this.g.narrator.speak(s.text, prof).then(() => { if (this.cur === c && c.i === my) c.speechDone = true; });
    }
  }
  update(dt) {
    const c = this.cur; if (!c) return;
    if (!this.g.ui.overlays.length || this.g.ui.top() === 'cine') c.t += dt;
    const k = smooth(0, 1, clamp(c.t / c.dur, 0, 1));
    this.cam.lerpVectors(c.from, c.to, k); this.look.lerpVectors(c.lookA, c.lookB, k);
    const cam = this.g.engine.camera; cam.position.copy(this.cam); cam.lookAt(this.look);
    if (c.t >= c.dur && (c.speechDone || c.t > c.dur * 3)) this.nextShot();
  }
  skip() { if (!this.cur) return; this.g.narrator.stop(); this.end(); }
  end() {
    const c = this.cur; if (!c) return; this.cur = null;
    this.g.narrator.stop(); this.g.exitCine(c.def); c.resolve();
  }
}
