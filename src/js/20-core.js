import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG, GRIOTS, OBJECTS, WORLDS, defaultQuality } from './10-config-data.js';
import { LEVELS } from '../data/b-quests.js';
import { modele, objetModele } from './15-modeles.js';
import { HerosModele } from './21-heros.js';
import { PersonnageModele } from './22-personnages.js';

/* =====================================================================
   16. SAUVEGARDE — état centralisé du jeu, 3 emplacements, données
       versionnées (v1 → v2 migrée automatiquement), paramètres séparés
   ===================================================================== */
const DEFAULT_SETTINGS = {
  master: 0.85, music: 0.5, sfx: 0.85, balafon: 0.9, balafonOn: true, musicOn: true,
  camSens: 1, quality: defaultQuality(), lang: 'fr', tunic: 'orange', weather: 'auto',
  voiceOn: true, voiceVol: 0.9, voiceRate: 1, textSize: 'm', dayNight: 'cycle', dayLength: 12, skipSeenCine: false, ecran: 'auto', vibrations: true, compagnon: true,
};
const SAVE = { version: 2, slots: 3, settings: 'griots3d.settings', meta: 'griots3d.v2.meta', slot: n => 'griots3d.v2.slot' + n, legacy: 'griots3d.save.v1' };
const SET_FIELDS = ['collected', 'heard', 'missionNotified', 'visited', 'zones', 'fiches', 'npcTalked', 'items', 'cines', 'answers'];

export class GameState {
  constructor() {
    this.listeners = new Set();
    this.settings = { ...DEFAULT_SETTINGS };
    this.slot = null;
    this.resetProgress();
    this.loadSettings();
    this.migrateLegacy();
  }
  resetProgress() {
    this.world = 0; this.collected = new Set(); this.heard = new Set(); this.seen = {};
    this.xp = 0; this.pos = null; this.started = false; this.missionNotified = new Set();
    this.quests = {}; this.tracked = null; this.minigames = {}; this.achievements = {};
    this.visited = new Set(); this.zones = new Set(); this.fiches = new Set(); this.npcTalked = new Set();
    this.items = new Set(); this.cines = new Set(); this.answers = new Set(); this.stories = {};
    this.playTime = 0; this.timeOfDay = 0.3; this.museumVisited = false; this.sawNight = false; this.created = Date.now();
  }
  on(fn) { this.listeners.add(fn); }
  emit(type, data) { this.listeners.forEach(fn => fn(type, data)); }
  // ---------- Progression ----------
  get level() { let l = 1; LEVELS.forEach((L, i) => { if (this.xp >= L.xp) l = i + 1; }); return l; }
  levelInfo() {
    const l = this.level, cur = LEVELS[l - 1], nx = LEVELS[l];
    return { level: l, title: cur.title, into: this.xp - cur.xp, span: nx ? nx.xp - cur.xp : 0, next: nx ? nx.xp : null, max: !nx };
  }
  addXP(n, reason) {
    if (!n) return; const before = this.level; this.xp += n;
    this.emit('xp', { n, reason });
    if (this.level > before) this.emit('levelup', this.level);
  }
  get chapter() {
    for (let i = 0; i < 4; i++) if (!this.chapterDone(i)) return i + 1;
    return 5;
  }
  chapterDone(i) { const w = WORLDS[i]; return this.questDone(w.id + '-m2') && this.worldCount(i) === 4; }
  questDone(id) { return this.quests[id]?.s === 'done'; }
  mgWon(id, level) { const m = this.minigames[id]; if (!m) return false; return level == null ? m.wins > 0 : !!(m.won || [])[level]; }
  isObjectUnlocked(id) {
    const o = OBJECTS[id]; if (!o || o.museumOnly) return false;
    if (o.mission) return WORLDS[o.world].griots.every(g => this.heard.has(g.id));
    return this.heard.has(o.griot);
  }
  worldCount(i) { return WORLDS[i].objects.filter(o => this.collected.has(o.id)).length; }
  isWorldUnlocked(i) { return i === 0 || this.worldCount(i - 1) === 4; }
  hasProgress() { return this.slot != null && (this.started || this.collected.size > 0 || this.heard.size > 0); }
  // ---------- Paramètres (communs à tous les emplacements) ----------
  loadSettings() {
    try {
      let s = JSON.parse(localStorage.getItem(SAVE.settings) || 'null');
      if (!s) { const old = JSON.parse(localStorage.getItem(SAVE.legacy) || 'null'); s = old && old.settings; }
      if (s) this.settings = { ...DEFAULT_SETTINGS, ...s };
      if (!CONFIG.quality[this.settings.quality]) this.settings.quality = defaultQuality();
    } catch (e) { console.warn('Paramètres illisibles', e); }
  }
  saveSettings() { try { localStorage.setItem(SAVE.settings, JSON.stringify(this.settings)); } catch (e) { } }
  // ---------- Emplacements ----------
  serialize() {
    const d = { v: SAVE.version, world: this.world, xp: this.xp, pos: this.pos, started: this.started, seen: this.seen, quests: this.quests, tracked: this.tracked,
      minigames: this.minigames, achievements: this.achievements, stories: this.stories, playTime: Math.round(this.playTime), timeOfDay: +this.timeOfDay.toFixed(3),
      museumVisited: this.museumVisited, sawNight: this.sawNight, created: this.created, updated: Date.now(), chapter: this.chapter, level: this.level };
    SET_FIELDS.forEach(k => d[k] = [...this[k]]);
    return d;
  }
  apply(d) {
    this.resetProgress();
    this.world = Math.min(WORLDS.length - 1, Math.max(0, d.world | 0));
    this.xp = Math.max(0, +d.xp || 0); this.pos = d.pos || null; this.started = !!d.started; this.seen = d.seen || {};
    this.quests = d.quests || {}; this.tracked = d.tracked || null; this.minigames = d.minigames || {}; this.achievements = d.achievements || {};
    this.stories = d.stories || {}; this.playTime = +d.playTime || 0; this.timeOfDay = Number.isFinite(d.timeOfDay) ? d.timeOfDay : 0.3;
    this.museumVisited = !!d.museumVisited; this.sawNight = !!d.sawNight; this.created = d.created || Date.now();
    SET_FIELDS.forEach(k => this[k] = new Set(d[k] || []));
    this.collected = new Set([...this.collected].filter(id => OBJECTS[id])); this.heard = new Set([...this.heard].filter(id => GRIOTS[id]));
    if (!this.isWorldUnlocked(this.world)) this.world = 0;
  }
  /** Conversion des anciennes versions de sauvegarde vers la version courante */
  static migrate(d) {
    if (!d || typeof d !== 'object') return null;
    if (d.v === 1) {
      // v1 : une seule partie, sans missions ni succès. Les mondes déjà ouverts sont marqués visités.
      const visited = []; WORLDS.forEach((w, i) => { if (i === 0 || (d.collected || []).some(id => OBJECTS[id] && OBJECTS[id].world === i)) visited.push(i); });
      d = { v: 2, world: d.world, xp: d.xp, pos: d.pos, started: d.started, seen: d.seen, collected: d.collected, heard: d.heard, missionNotified: d.missionNotified,
        visited: d.started ? visited : [], cines: d.started ? ['prologue'] : [], migratedFrom: 1 };
    }
    return d.v === SAVE.version ? d : null;
  }
  migrateLegacy() {
    try {
      const raw = localStorage.getItem(SAVE.legacy), meta = this.meta();
      if (!raw || meta.migrated) return;
      const d = GameState.migrate(JSON.parse(raw));
      if (d && !localStorage.getItem(SAVE.slot(1))) { d.updated = Date.now(); localStorage.setItem(SAVE.slot(1), JSON.stringify(d)); meta.last = meta.last || 1; }
      meta.migrated = true; localStorage.setItem(SAVE.meta, JSON.stringify(meta));
    } catch (e) { console.warn('Migration impossible', e); }
  }
  meta() { try { return JSON.parse(localStorage.getItem(SAVE.meta) || '{}') || {}; } catch (e) { return {}; } }
  static readSlot(n) {
    try { const d = GameState.migrate(JSON.parse(localStorage.getItem(SAVE.slot(n)) || 'null')); return d; } catch (e) { return null; }
  }
  loadSlot(n) {
    const d = GameState.readSlot(n); if (!d) return false;
    this.apply(d); this.slot = n; this.setLast(n); return true;
  }
  newSlot(n) { this.resetProgress(); this.slot = n; this.setLast(n); this.save(); }
  deleteSlot(n) {
    try { localStorage.removeItem(SAVE.slot(n)); const m = this.meta(); if (m.last === n) { delete m.last; localStorage.setItem(SAVE.meta, JSON.stringify(m)); } } catch (e) { }
    if (this.slot === n) { this.slot = null; this.resetProgress(); }
  }
  setLast(n) { try { const m = this.meta(); m.last = n; localStorage.setItem(SAVE.meta, JSON.stringify(m)); } catch (e) { } }
  save() {
    this.saveSettings();
    if (this.slot == null) return;
    try { localStorage.setItem(SAVE.slot(this.slot), JSON.stringify(this.serialize())); }
    catch (e) { console.warn('Sauvegarde impossible', e); }
  }
  /** Place une partie importée (déjà vérifiée) dans un emplacement. Faux si le navigateur refuse d'écrire. */
  importSlot(n, d) {
    try { localStorage.setItem(SAVE.slot(n), JSON.stringify(d)); } catch (e) { console.warn('Import impossible', e); return false; }
    // La partie en mémoire écraserait l'import à la prochaine sauvegarde automatique : on la recharge
    if (this.slot === n) this.loadSlot(n); else if (!this.meta().last) this.setLast(n);
    return true;
  }
  load() { const m = this.meta(); if (m.last && this.loadSlot(m.last)) return true; return false; }
}

/* =====================================================================
   15. AUDIO — Web Audio API : balafon synthétisé, percussions,
       ambiances (vent, oiseaux, insectes, pilons, eau)
   ===================================================================== */
export class AudioEngine {
  constructor(state) { this.state = state; this.ctx = null; this.mood = 'home'; this.waterLevel = 0; this.step = 0; }
  get s() { return this.state.settings; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC();
    const g = () => ctx.createGain();
    this.master = g(); this.musicBus = g(); this.musicBalafon = g(); this.sfxBus = g(); this.balafonBus = g(); this.ambBus = g();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.musicBalafon.connect(this.musicBus); this.musicBus.connect(this.master);
    this.balafonBus.connect(this.sfxBus); this.sfxBus.connect(this.master); this.ambBus.connect(this.master);
    // Réverbération légère (impulsion générée)
    const len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    this.reverb = ctx.createConvolver(); this.reverb.buffer = ir; this.revSend = g(); this.revSend.gain.value = 0.22;
    this.revSend.connect(this.reverb).connect(this.master);
    // Bruit blanc partagé
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    this.applyVolumes();
    this.startAmbience();
    this.nextTime = ctx.currentTime + 0.15;
    this.timer = setInterval(() => this.schedule(), 60);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
    });
  }
  applyVolumes() {
    if (!this.ctx) return; const s = this.s, t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.master, t, 0.05);
    this.musicBus.gain.setTargetAtTime(s.musicOn ? s.music * 0.55 : 0, t, 0.1);
    this.musicBalafon.gain.setTargetAtTime(s.balafonOn ? 1 : 0, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(s.sfx, t, 0.05);
    this.balafonBus.gain.setTargetAtTime(s.balafonOn ? s.balafon : 0, t, 0.05);
    this.ambBus.gain.setTargetAtTime(0.55 * s.sfx, t, 0.1);
  }
  setMood(mood, musicDef) {
    this.mood = mood; this.musicDef = musicDef || { root: 196, tempo: 90, scale: [0, 2, 4, 7, 9] };
    if (this.ctx) this.updateAmbienceMix();
  }
  noise(dur, t, { type = 'bandpass', freq = 1000, q = 1, gain = 0.3, attack = 0.002, dest = this.sfxBus } = {}) {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noiseBuf;
    src.loopStart = 0; const off = Math.random() * 1.5;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest); src.start(t, off, dur + 0.05);
    return g;
  }
  // ---- Note de balafon : partiels inharmoniques + bourdonnement de membrane + attaque de mailloche
  balafon(freq, t, vel = 1, dest) {
    if (!this.ctx) return; const c = this.ctx; t = t ?? c.currentTime; dest = dest || this.balafonBus;
    const out = c.createGain(); out.gain.value = vel; out.connect(dest); out.connect(this.revSend);
    const env = (node, peak, dec) => { const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(peak, t + 0.004); gg.gain.exponentialRampToValueAtTime(0.0001, t + dec); node.connect(gg).connect(out); return gg; };
    const o1 = c.createOscillator(); o1.frequency.value = freq; env(o1, 0.42, 0.75);
    const o2 = c.createOscillator(); o2.frequency.value = freq * 3.94; env(o2, 0.14, 0.12);
    const o3 = c.createOscillator(); o3.type = 'triangle'; o3.frequency.value = freq * 2.01; env(o3, 0.05, 0.25);
    [o1, o2, o3].forEach(o => { o.start(t); o.stop(t + 0.9); });
    this.noise(0.16, t, { freq: freq * 2.2, q: 6, gain: 0.05 * vel, dest: out });   // membrane (mirliton)
    this.noise(0.02, t, { type: 'highpass', freq: 2500, gain: 0.08 * vel, dest: out }); // mailloche
  }
  drum(kind, t, vel = 1) {
    if (!this.ctx) return; const c = this.ctx; t = t ?? c.currentTime; const dest = this.musicBus;
    const o = c.createOscillator(), g = c.createGain(); o.connect(g).connect(dest);
    if (kind === 'bass') { o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.14); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55 * vel, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); }
    else if (kind === 'tone') { o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(190, t + 0.1); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28 * vel, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); this.noise(0.08, t, { freq: 900, q: 1.2, gain: 0.12 * vel, dest }); }
    else if (kind === 'slap') { o.frequency.value = 420; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08 * vel, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); this.noise(0.07, t, { type: 'highpass', freq: 1800, gain: 0.2 * vel, dest }); }
    else if (kind === 'shaker') { g.gain.value = 0; this.noise(0.05, t, { type: 'highpass', freq: 6500, gain: 0.05 * vel, attack: 0.01, dest }); }
    else if (kind === 'bell') { o.type = 'square'; o.frequency.value = 1180; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 8; o.disconnect(); o.connect(f).connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 * vel, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); }
    else if (kind === 'wood') { o.frequency.setValueAtTime(vel > 1 ? 260 : 190, t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); this.noise(0.03, t, { freq: 1400, q: 2, gain: 0.15, dest }); }
    o.start(t); o.stop(t + 0.5);
  }
  horn(t, dur = 1.2, f = 233) {
    if (!this.ctx) return; const c = this.ctx; t = t ?? c.currentTime;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.92, t); o.frequency.linearRampToValueAtTime(f, t + 0.12);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5; lg.gain.value = 3; lfo.connect(lg).connect(o.frequency);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 850; lp.Q.value = 2;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.1); g.gain.setValueAtTime(0.22, t + dur - 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(g); g.connect(this.sfxBus); g.connect(this.revSend);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }
  scaleFreq(deg, octave = 0) {
    const d = this.musicDef || { root: 196, scale: [0, 2, 4, 7, 9] }; const n = d.scale.length;
    const o = Math.floor(deg / n), i = ((deg % n) + n) % n;
    return d.root * Math.pow(2, (d.scale[i] + 12 * (o + octave)) / 12);
  }
  // ---- Séquenceur génératif (croches)
  schedule() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const d = this.musicDef || { tempo: 90 }; const stepDur = 60 / d.tempo / 2;
    if (this.nextTime < this.ctx.currentTime - 0.5) this.nextTime = this.ctx.currentTime + 0.05;
    while (this.nextTime < this.ctx.currentTime + 0.25) {
      if (this.s.musicOn) this.playStep(this.step % 16, this.nextTime, Math.floor(this.step / 16));
      this.nextTime += stepDur; this.step++;
    }
  }
  playStep(i, t, bar) {
    const home = this.mood === 'home';
    const mb = this.musicBalafon;
    // Ostinato de balafon
    const ost = [0, null, 2, 4, null, 2, 3, null, 0, null, 2, 4, 5, null, 4, 2];
    if (ost[i] !== null && (!home || i % 2 === 0)) this.balafon(this.scaleFreq(ost[i] + (bar % 4 === 3 ? 1 : 0)), t, 0.45, mb);
    // Basse grave
    if (i === 0 || i === 8 || (i === 11 && !home)) this.balafon(this.scaleFreq(0, -1), t, 0.55, mb);
    // Improvisation mélodique
    if (!home && bar % 2 === 1 && Math.random() < 0.38) this.balafon(this.scaleFreq(5 + Math.floor(Math.random() * 6)), t, 0.32, mb);
    if (home) { if (i % 4 === 2) this.drum('shaker', t, 0.7); return; }
    // Percussions
    if (i === 0 || i === 6 || i === 10) this.drum('bass', t, 0.8);
    if (i === 4 || i === 12) this.drum('tone', t, 0.8);
    if ((i === 3 || i === 7 || i === 14) && Math.random() < 0.8) this.drum('slap', t, 0.7);
    if ([0, 3, 6, 8, 11, 14].includes(i)) this.drum('bell', t, 0.6);
    this.drum('shaker', t, i % 2 ? 0.5 : 0.9);
  }
  // ---- Ambiances
  startAmbience() {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    this.windGain = c.createGain(); this.windGain.gain.value = 0.0;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.09; lg.gain.value = 0.05; lfo.connect(lg).connect(this.windGain.gain);
    src.connect(lp).connect(this.windGain).connect(this.ambBus); src.start(); lfo.start();
    // eau
    const ws = c.createBufferSource(); ws.buffer = this.noiseBuf; ws.loop = true; ws.loopStart = 0.5;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1200; bp.Q.value = 0.6;
    this.waterGain = c.createGain(); this.waterGain.gain.value = 0;
    ws.connect(bp).connect(this.waterGain).connect(this.ambBus); ws.start();
    // insectes (grillons) : sinus modulé
    const cr = c.createOscillator(); cr.frequency.value = 4300;
    const am = c.createGain(); am.gain.value = 0;
    const lfo2 = c.createOscillator(); lfo2.type = 'square'; lfo2.frequency.value = 28;
    const lfo2g = c.createGain(); lfo2g.gain.value = 0.5; lfo2.connect(lfo2g).connect(am.gain);
    this.insectGain = c.createGain(); this.insectGain.gain.value = 0;
    cr.connect(am).connect(this.insectGain).connect(this.ambBus); cr.start(); lfo2.start();
    this.updateAmbienceMix();
    const tick = () => {
      if (!this.ctx) return;
      const m = this.mood; const t = this.ctx.currentTime;
      if (this.ctx.state === 'running') {
        const birdRate = ({ forest: 0.85, valley: 0.65, village: 0.5, savanna: 0.3, home: 0.45, museum: 0 }[m] ?? 0.4) * (1 - 0.85 * (this.night || 0));
        if (Math.random() < birdRate) this.bird(t + Math.random() * 0.5);
        if ((m === 'village' || m === 'savanna' || m === 'home') && Math.random() < 0.12) this.pestle(t + 0.2);
      }
      this.ambTimer = setTimeout(tick, 1200 + Math.random() * 1800);
    };
    tick();
  }
  updateAmbienceMix() {
    if (!this.ctx) return; const t = this.ctx.currentTime, m = this.mood;
    const wind = { savanna: 0.16, village: 0.1, valley: 0.12, forest: 0.05, home: 0.09 }[m] ?? 0.08;
    const ins = { savanna: 0.018, home: 0.02, forest: 0.012, valley: 0.008, village: 0.01 }[m] ?? 0.01;
    this.windGain.gain.setTargetAtTime(wind, t, 0.8);
    this.insectGain.gain.setTargetAtTime(m === 'museum' ? 0 : ins * (1 + 2.2 * (this.night || 0)), t, 0.8);
  }
  setNight(k) { if (Math.abs((this.night || 0) - k) < 0.02) return; this.night = k; this.updateAmbienceMix(); }
  /** Note de mini-jeu : degré de gamme pentatonique (indépendant du monde) */
  note(deg, vel = 0.8) { if (!this.ctx) return; const sc = [0, 3, 5, 7, 10], o = Math.floor(deg / 5), i = deg % 5; this.balafon(220 * Math.pow(2, (sc[i] + 12 * o) / 12), this.ctx.currentTime, vel); }
  setWater(level) { if (!this.ctx) return; this.waterGain.gain.setTargetAtTime(0.13 * level, this.ctx.currentTime, 0.4); }
  bird(t) {
    const c = this.ctx, n = 2 + Math.floor(Math.random() * 4), base = 2200 + Math.random() * 1800;
    const pan = c.createStereoPanner ? c.createStereoPanner() : null; if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(this.ambBus); }
    for (let k = 0; k < n; k++) {
      const s = t + k * (0.09 + Math.random() * 0.05);
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(base, s); o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.5), s + 0.05);
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.05, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.08);
      o.connect(g).connect(pan || this.ambBus); o.start(s); o.stop(s + 0.1);
    }
  }
  pestle(t) { // pilon dans le mortier, au loin
    const c = this.ctx;
    for (let k = 0; k < 4; k++) {
      const s = t + k * 0.62, o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(90, s); o.frequency.exponentialRampToValueAtTime(45, s + 0.1);
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.12, s + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.18);
      o.connect(g).connect(this.ambBus); o.start(s); o.stop(s + 0.2);
    }
  }
  // ---- Effets de jeu
  play(name, opt) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime;
    switch (name) {
      case 'click': { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(g).connect(this.sfxBus); o.start(t); o.stop(t + 0.08); break; }
      case 'type': this.noise(0.025, t, { freq: 2400, q: 3, gain: 0.025 }); break;
      case 'step': this.noise(0.09, t, { type: 'lowpass', freq: 380, gain: 0.07 }); break;
      case 'interact': this.balafon(this.scaleFreq(4, 1), t, 0.6); this.balafon(this.scaleFreq(7, 1), t + 0.08, 0.5); break;
      case 'dialog': [0, 2, 4].forEach((d, k) => this.balafon(this.scaleFreq(d, 1), t + k * 0.09, 0.45)); break;
      case 'reveal': [0, 2, 4, 7, 9].forEach((d, k) => this.balafon(this.scaleFreq(d, 1), t + k * 0.1, 0.55)); this.shimmer(t + 0.4); break;
      case 'discovery': [0, 1, 2, 3, 4, 5, 6, 7].forEach((d, k) => this.balafon(this.scaleFreq(d, 1), t + k * 0.075, 0.6)); this.shimmer(t + 0.5); break;
      case 'collect': [0, 2, 4].forEach(d => this.balafon(this.scaleFreq(d, 1), t, 0.5)); this.balafon(this.scaleFreq(5, 1), t + 0.2, 0.6); this.shimmer(t + 0.15); break;
      case 'levelup': [0, 2, 4, 5].forEach((d, k) => this.balafon(this.scaleFreq(d, 2), t + k * 0.12, 0.55)); break;
      case 'world': for (let k = 0; k < 8; k++) this.drumSfx(t + k * 0.07, 0.4 + k * 0.08); this.horn(t + 0.6, 1.3, 233); break;
      case 'deny': { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(240, t); o.frequency.linearRampToValueAtTime(170, t + 0.18); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); o.connect(g).connect(this.sfxBus); o.start(t); o.stop(t + 0.3); break; }
      case 'jump': this.noise(0.12, t, { type: 'lowpass', freq: 600, gain: 0.08 }); break;
      case 'victory': [0, 2, 4, 7, 9, 7, 9, 12].forEach((d, k) => this.balafon(this.scaleFreq(d, 1), t + k * 0.14, 0.6)); this.horn(t + 1.2, 1.6, 262); this.shimmer(t + 0.3); this.shimmer(t + 1.3); break;
      case 'instrument': this.instrument(opt, t); break;
    }
  }
  drumSfx(t, v) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.1); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3 * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g).connect(this.sfxBus); o.start(t); o.stop(t + 0.25); }
  shimmer(t) {
    const c = this.ctx;
    for (let k = 0; k < 6; k++) {
      const s = t + k * 0.05, o = c.createOscillator(), g = c.createGain();
      o.frequency.value = 2600 + k * 380; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.025, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.4);
      o.connect(g).connect(this.sfxBus); g.connect(this.revSend); o.start(s); o.stop(s + 0.45);
    }
  }
  instrument(model, t) {
    if (model === 'tambour') { const c = this.ctx; [0, 0.18, 0.3, 0.55].forEach((d, k) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(k % 2 ? 250 : 175, t + d); g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.45, t + d + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25); o.connect(g).connect(this.sfxBus); g.connect(this.revSend); o.start(t + d); o.stop(t + d + 0.3); }); }
    else if (model === 'corne') this.horn(t, 1.4, 196);
    else this.balafon(this.scaleFreq(Math.floor(Math.random() * 8), 1), t, 0.8);
  }
}

/* =====================================================================
   Utilitaires : aléatoire déterministe, bruit, géométrie colorée
   ===================================================================== */
export function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function hash2(x, z, seed) { let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
export function vnoise(x, z, seed) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi, seed), b = hash2(xi + 1, zi, seed), c = hash2(xi, zi + 1, seed), d = hash2(xi + 1, zi + 1, seed);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function fbm(x, z, seed, oct = 3) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += vnoise(x * f, z * f, seed + i * 17) * a; n += a; a *= 0.5; f *= 2.03; } return s / n; }
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function angleLerp(a, b, t) { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; }
function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz; let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = clamp(t, 0, 1);
  const x = ax + dx * t - px, z = az + dz * t - pz; return Math.sqrt(x * x + z * z);
}
export function distToPolyline(px, pz, pts) { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, distToSeg(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return m; }
export const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

export const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _col = new THREE.Color();
/** Géométrie non indexée avec couleur de sommet (pour fusion low-poly) */
export function part(geo, color, o = {}, jitter = 0.06, rnd = Math.random) {
  let g = geo.index ? geo.toNonIndexed() : geo; if (g !== geo) geo.dispose();
  _e.set(o.rx || 0, o.ry || 0, o.rz || 0); _q.setFromEuler(_e);
  _m4.compose(_v1.set(o.x || 0, o.y || 0, o.z || 0), _q, _v2.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1));
  g.applyMatrix4(_m4);
  if (g.attributes.uv) g.deleteAttribute('uv'); if (g.attributes.uv1) g.deleteAttribute('uv1');
  const n = g.attributes.position.count, arr = new Float32Array(n * 3);
  _col.set(color);
  for (let i = 0; i < n; i += 3) {
    const k = 1 + (rnd() * 2 - 1) * jitter;
    for (let j = 0; j < 3 && i + j < n; j++) { arr[(i + j) * 3] = _col.r * k; arr[(i + j) * 3 + 1] = _col.g * k; arr[(i + j) * 3 + 2] = _col.b * k; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.clearGroups();
  return g;
}
export function merge(parts) { const g = mergeGeometries(parts, false); parts.forEach(p => p.dispose()); g.computeBoundingSphere(); return g; }
/** Segment cylindrique entre deux points */
export function segment(a, b, r1, r2, color, seg = 6) {
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
  const g = new THREE.CylinderGeometry(r2, r1, len, seg, 1); g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  g.applyQuaternion(q); g.translate(a.x, a.y, a.z);
  return part(g, color);
}

/* ---------- Matériaux partagés (jamais libérés entre mondes) ---------- */
export const MATS = {};
export function sharedMat(key, make) { if (!MATS[key]) { const m = make(); m.userData.keep = true; MATS[key] = m; } return MATS[key]; }
export const M = {
  vc: () => sharedMat('vc', () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 })),
  vcSmooth: () => sharedMat('vcs', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })),
  vcGloss: () => sharedMat('vcg', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.05 })),
  wood: () => sharedMat('wood', () => new THREE.MeshStandardMaterial({ color: 0x8a5530, roughness: 0.65 })),
  woodLight: () => sharedMat('woodL', () => new THREE.MeshStandardMaterial({ color: 0xb98550, roughness: 0.55 })),
  darkWood: () => sharedMat('dwood', () => new THREE.MeshStandardMaterial({ color: 0x2e1c10, roughness: 0.32, metalness: 0.05 })),
  gold: () => sharedMat('gold', () => new THREE.MeshStandardMaterial({ color: 0xf0b938, roughness: 0.25, metalness: 1, emissive: 0x3a2400, emissiveIntensity: 0.6 })),
  brass: () => sharedMat('brass', () => new THREE.MeshStandardMaterial({ color: 0xc8963a, roughness: 0.35, metalness: 0.9, emissive: 0x201400 })),
  ivory: () => sharedMat('ivory', () => new THREE.MeshStandardMaterial({ color: 0xefe2c2, roughness: 0.4 })),
  black: () => sharedMat('black', () => new THREE.MeshStandardMaterial({ color: 0x0d0906, roughness: 0.6 })),
  locked: () => sharedMat('locked', () => new THREE.MeshStandardMaterial({ color: 0x5a4d40, roughness: 1, emissive: 0x0a0806 })),
  cloth: (key) => sharedMat('cloth:' + key, () => new THREE.MeshStandardMaterial({ map: TEXF(key), roughness: 0.9, side: THREE.DoubleSide })),
};

/* =====================================================================
   Textures procédurales (canvas) — motifs textiles et effets
   ===================================================================== */
const TEXCACHE = {};
export function canvasTex(key, w, h, draw, { repeat = [1, 1], srgb = true, wrap = true } = {}) {
  if (TEXCACHE[key]) return TEXCACHE[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4; t.userData.keep = true; TEXCACHE[key] = t; return t;
}
export const hex = n => '#' + n.toString(16).padStart(6, '0');
function drawKita(g, w, h, pal) {
  const sw = w / 8, bh = h / 8;
  for (let s = 0; s < 8; s++) for (let b = 0; b < 8; b++) {
    const x = s * sw, y = b * bh, k = (s + b) % 4;
    g.fillStyle = pal[0]; g.fillRect(x, y, sw, bh);
    if (k === 0) { for (let i = 0; i < 6; i++) { g.fillStyle = pal[1 + i % 3]; g.fillRect(x, y + i * bh / 6, sw, bh / 12); } }
    else if (k === 1) { g.fillStyle = pal[1]; g.fillRect(x + sw * 0.15, y + bh * 0.15, sw * 0.7, bh * 0.7); g.fillStyle = pal[2]; g.fillRect(x + sw * 0.35, y + bh * 0.35, sw * 0.3, bh * 0.3); }
    else if (k === 2) { g.fillStyle = pal[3]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(x + i * sw / 4, y + j * bh / 4, sw / 4, bh / 4); }
    else { g.fillStyle = pal[2]; g.fillRect(x, y + bh * 0.4, sw, bh * 0.2); g.fillStyle = pal[1]; g.fillRect(x + sw * 0.45, y, sw * 0.1, bh); }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y, 1.5, bh);
  }
  g.globalAlpha = 0.08; for (let y = 0; y < h; y += 2) { g.fillStyle = y % 4 ? '#000' : '#fff'; g.fillRect(0, y, w, 1); } g.globalAlpha = 1;
}
function drawKorhogo(g, w, h) {
  g.fillStyle = '#e9dcbc'; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.12; for (let y = 0; y < h; y += 3) { g.fillStyle = '#8a7a5a'; g.fillRect(0, y, w, 1); } g.globalAlpha = 1;
  const ink = '#2e1d12';
  g.fillStyle = ink; for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 12, 16); g.lineTo(x + 24, 0); g.fill(); g.beginPath(); g.moveTo(x, h); g.lineTo(x + 12, h - 16); g.lineTo(x + 24, h); g.fill(); }
  const dots = (cx, cy, r) => { g.fillStyle = '#e9dcbc'; for (let i = 0; i < 14; i++) { const a = i * 2.4, rr = r * Math.sqrt((i + 0.5) / 14); g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2.2, 0, 7); g.fill(); } };
  g.fillStyle = ink;
  // oiseau
  g.beginPath(); g.ellipse(140, 140, 55, 26, -0.2, 0, 7); g.fill(); g.beginPath(); g.moveTo(120, 130); g.lineTo(70, 70); g.lineTo(160, 120); g.fill();
  g.beginPath(); g.moveTo(190, 125); g.lineTo(240, 100); g.lineTo(195, 140); g.fill(); g.beginPath(); g.moveTo(90, 150); g.lineTo(50, 175); g.lineTo(95, 160); g.fill(); dots(140, 142, 18);
  // tortue
  g.beginPath(); g.arc(370, 150, 50, 0, 7); g.fill(); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { g.fillRect(370 + a * 42 - 8, 150 + b * 42 - 8, 16, 16); });
  g.beginPath(); g.arc(370, 90, 14, 0, 7); g.fill(); g.strokeStyle = '#e9dcbc'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(370, 150); g.lineTo(370 + Math.cos(i) * 44, 150 + Math.sin(i) * 44); g.stroke(); }
  // poisson
  g.fillStyle = ink; g.beginPath(); g.ellipse(140, 340, 70, 28, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(205, 340); g.lineTo(245, 310); g.lineTo(245, 370); g.fill(); dots(130, 340, 20);
  // crocodile
  g.beginPath(); g.moveTo(290, 330); g.lineTo(470, 320); g.lineTo(480, 345); g.lineTo(300, 352); g.fill(); g.beginPath(); g.moveTo(470, 322); g.lineTo(500, 338); g.lineTo(478, 348); g.fill();
  for (let i = 0; i < 4; i++) g.fillRect(320 + i * 40, 350, 8, 22); for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(300 + i * 18, 326); g.lineTo(309 + i * 18, 312); g.lineTo(318 + i * 18, 326); g.fill(); }
  // danseur masqué
  g.beginPath(); g.arc(256, 225, 18, 0, 7); g.fill(); g.fillRect(246, 242, 20, 60); g.beginPath(); g.moveTo(256, 255); g.lineTo(212, 230); g.lineTo(216, 222); g.lineTo(256, 248); g.fill(); g.beginPath(); g.moveTo(256, 255); g.lineTo(300, 230); g.lineTo(296, 222); g.lineTo(256, 248); g.fill();
  g.beginPath(); g.moveTo(230, 300); g.lineTo(282, 300); g.lineTo(296, 318); g.lineTo(216, 318); g.fill(); g.fillRect(238, 205, 4, -24); g.fillRect(270, 205, 4, -24);
  g.fillStyle = '#7a4a22'; for (let i = 0; i < 40; i++) { g.globalAlpha = 0.15; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() * 20 + 5, 0, 7); g.fill(); } g.globalAlpha = 1;
}
function drawIndigo(g, w, h) {
  g.fillStyle = '#1d2f6e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${40 + Math.random() * 40},${70 + Math.random() * 50},${150 + Math.random() * 60},.25)`; g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 30, 2); }
  for (let x = 0; x < w; x += w / 6) { g.fillStyle = '#122253'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(160,190,255,.25)'; g.fillRect(x + 3, 0, 1, h); }
  g.fillStyle = 'rgba(240,240,255,.7)'; for (let y = 20; y < h; y += 64) for (let x = 20; x < w; x += w / 6) { g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x + 18, y + 8); g.lineTo(x + 10, y + 16); g.lineTo(x + 2, y + 8); g.fill(); }
}
function drawRaphia(g, w, h) {
  g.fillStyle = '#c9ab74'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 4) { g.fillStyle = y % 8 ? 'rgba(120,90,40,.25)' : 'rgba(255,240,200,.2)'; g.fillRect(0, y, w, 2); }
  for (let x = 0; x < w; x += 4) { g.fillStyle = 'rgba(100,70,30,.15)'; g.fillRect(x, 0, 1, h); }
  const cols = ['#4a2414', '#8c2b1a', '#1e140c'];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const cx = (i + 0.5) * w / 4, cy = (j + 0.5) * h / 4, c = cols[(i + j) % 3];
    g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.moveTo(cx, cy - 26); g.lineTo(cx + 26, cy); g.lineTo(cx, cy + 26); g.lineTo(cx - 26, cy); g.closePath(); g.stroke();
    g.fillStyle = c; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.arc(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, 3, 0, 7); g.fill(); }
    g.globalAlpha = 0.25; g.beginPath(); g.arc(cx, cy, 30, 0, 7); g.fill(); g.globalAlpha = 1;
  }
}
function drawTunic(g, w, h, base) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1a120c';
  for (let y = 10; y < h; y += 64) { for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y + 10); g.lineTo(x + 16, y); g.lineTo(x + 16, y + 4); g.lineTo(x + 8, y + 14); g.lineTo(x, y + 4); g.fill(); } }
  for (let y = 40; y < h; y += 64) for (let x = 8; x < w; x += 32) { g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 9, y); g.lineTo(x, y + 9); g.lineTo(x - 9, y); g.fill(); g.fillStyle = base; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); g.fillStyle = '#1a120c'; }
  for (let y = 26; y < h; y += 64) for (let x = 0; x < w; x += 10) { g.beginPath(); g.arc(x + 5, y, 2, 0, 7); g.fill(); }
}
function drawStripes(g, w, h, c1, c2) { g.fillStyle = c1; g.fillRect(0, 0, w, h); g.fillStyle = c2; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 7, h); g.globalAlpha = .1; for (let y = 0; y < h; y += 3) { g.fillStyle = '#000'; g.fillRect(0, y, w, 1); } g.globalAlpha = 1; }
export const TUNICS = { orange: '#e07a1f', indigo: '#2a4a9a', vert: '#2f7a3a', rouge: '#b8322a', or: '#d4a02a' };
function TEXF(key) {
  if (key === 'kita') return canvasTex('kita', 256, 256, (g, w, h) => drawKita(g, w, h, ['#e8b030', '#2e7d32', '#c0392b', '#1a1410']), { repeat: [1, 1] });
  if (key === 'kita2') return canvasTex('kita2', 256, 256, (g, w, h) => drawKita(g, w, h, ['#d9a12a', '#1f4f9a', '#2e7d32', '#1a1410']), { repeat: [1, 1] });
  if (key.startsWith('initie:')) { const base = TUNICS[key.slice(7)] || TUNICS.orange; return canvasTex(key, 256, 256, (g, w, h) => drawKita(g, w, h, [base, '#f3d89a', '#5b2e1d', '#234E36']), { repeat: [1, 1] }); }
  if (key === 'korhogo') return canvasTex('korhogo', 512, 512, drawKorhogo);
  if (key === 'indigo') return canvasTex('indigo', 256, 256, drawIndigo);
  if (key === 'raphia') return canvasTex('raphia', 256, 256, drawRaphia);
  if (key.startsWith('tunic:')) { const c = TUNICS[key.slice(6)] || TUNICS.orange; return canvasTex(key, 256, 256, (g, w, h) => drawTunic(g, w, h, c), { repeat: [2, 1] }); }
  if (key.startsWith('stripes:')) { const [, a, b] = key.split(':'); return canvasTex(key, 128, 128, (g, w, h) => drawStripes(g, w, h, hex(+a), hex(+b)), { repeat: [3, 1] }); }
  if (key.startsWith('plain:')) { const c = hex(+key.split(':')[1]); return canvasTex(key, 16, 16, g => { g.fillStyle = c; g.fillRect(0, 0, 16, 16); }); }
  return TEXF('kita');
}
export const FX = {
  glow: () => canvasTex('glow', 128, 128, (g, w) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.25, 'rgba(255,210,110,.8)'); gr.addColorStop(1, 'rgba(255,170,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, { wrap: false }),
  ring: () => canvasTex('ring', 128, 128, (g, w) => { const gr = g.createRadialGradient(64, 64, 30, 64, 64, 64); gr.addColorStop(0, 'rgba(255,200,80,0)'); gr.addColorStop(0.6, 'rgba(255,215,120,.95)'); gr.addColorStop(0.75, 'rgba(255,190,60,.5)'); gr.addColorStop(1, 'rgba(255,170,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, { wrap: false }),
  beam: () => canvasTex('beam', 4, 128, (g, w, h) => { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,215,120,.85)'); gr.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, { wrap: false }),
  mark: () => canvasTex('mark', 128, 128, g => { g.fillStyle = '#3a1d06'; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill(); const gr = g.createLinearGradient(0, 10, 0, 118); gr.addColorStop(0, '#ffe58a'); gr.addColorStop(1, '#d48a1a'); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.fill(); g.fillStyle = '#3a1d06'; g.font = 'bold 80px Nunito, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 64, 68); }, { wrap: false }),
  talk: () => canvasTex('talk', 128, 128, g => { g.fillStyle = 'rgba(249,245,235,.95)'; g.strokeStyle = '#3a1d06'; g.lineWidth = 6; g.beginPath(); g.ellipse(64, 56, 50, 38, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(44, 88); g.lineTo(36, 112); g.lineTo(66, 92); g.fill(); g.fillStyle = '#3a1d06'; [44, 64, 84].forEach(x => { g.beginPath(); g.arc(x, 56, 7, 0, 7); g.fill(); }); }, { wrap: false }),
  lock: () => canvasTex('lock', 128, 128, g => { g.fillStyle = 'rgba(30,22,16,.85)'; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill(); g.strokeStyle = '#c9b48a'; g.lineWidth = 10; g.beginPath(); g.arc(64, 54, 18, Math.PI, 0); g.stroke(); g.fillStyle = '#c9b48a'; g.fillRect(38, 54, 52, 38); g.fillStyle = '#3a2a1a'; g.fillRect(60, 64, 8, 16); }, { wrap: false }),
  water: () => canvasTex('water', 128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(150,200,210,${Math.random() * 0.5})`; g.fillRect(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 2); } }, { repeat: [1, 1] }),
};

/* =====================================================================
   6. GESTION DES PERSONNAGES — humanoïde articulé procédural
   7. ANIMATIONS — idle, marche, course, rotation, interaction,
      découverte, saut, parole (mélange de poses)
   ===================================================================== */
export const JOINTS = ['hipsY', 'torsoX', 'torsoY', 'torsoZ', 'headX', 'headY', 'shLX', 'shLZ', 'elLX', 'shRX', 'shRZ', 'elRX', 'hipLX', 'knLX', 'hipRX', 'knRX'];
export class Humanoid {
  /** opts.outfit : clé de texture du vêtement — modifiable via setOutfit() (système d'apparence) */
  constructor(opts = {}) {
    const o = this.o = Object.assign({ skin: 0x5a3320, outfit: 'tunic:orange', pants: 0x3a2a1c, hair: 0x15100b, height: 1, long: false, old: false, beard: false, female: false,
      hat: 'none', hatColor: 0xD49A2A, scarf: null, bag: false, staff: 'none', necklace: false, stoop: 0, sandals: 0x4a2a14 }, opts);
    this.root = new THREE.Group(); this.root.name = 'humanoid';
    this.mats = {
      skin: new THREE.MeshStandardMaterial({ color: o.skin, roughness: 0.55 }),
      cloth: new THREE.MeshStandardMaterial({ map: TEXF(o.outfit), roughness: 0.85, side: THREE.DoubleSide }),
    };
    const S = this.mats.skin, C = this.mats.cloth, VC = M.vcSmooth();
    const add = (parent, geo, mat, p = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(p.x || 0, p.y || 0, p.z || 0); if (p.rx || p.ry || p.rz) m.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); if (p.sx || p.sy || p.sz) m.scale.set(p.sx || 1, p.sy || 1, p.sz || 1); m.castShadow = true; parent.add(m); return m; };
    const G = () => new THREE.Group();
    const j = this.j = {};
    j.hips = G(); j.hips.position.y = 0.95; this.root.add(j.hips);
    j.torso = G(); j.hips.add(j.torso);
    add(j.torso, new THREE.CylinderGeometry(0.21, 0.26, 0.62, 16), C, { y: 0.31, sz: 0.74 });
    add(j.torso, new THREE.SphereGeometry(0.215, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), C, { y: 0.6, sy: 0.45, sz: 0.74 });
    // jupe / robe
    const skirtLen = o.long ? 0.86 : 0.36, skirtR = o.long ? 0.44 : 0.31;
    add(j.hips, new THREE.CylinderGeometry(0.262, skirtR, skirtLen, 18, 1, true), C, { y: -skirtLen / 2 + 0.01, sz: 0.8 });
    // cou et tête
    add(j.torso, new THREE.CylinderGeometry(0.055, 0.065, 0.14, 8), S, { y: 0.69 });
    j.head = G(); j.head.position.y = 0.74; j.torso.add(j.head);
    add(j.head, new THREE.SphereGeometry(0.135, 18, 14), S, { y: 0.13, sx: 0.92, sy: 1.08 });
    const hairCol = o.old ? 0xd8d4cc : o.hair;
    const parts = [];
    if (!o.female || o.hat !== 'headwrap') parts.push(part(new THREE.SphereGeometry(0.142, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), hairCol, { y: 0.15, z: -0.01, sx: 0.94, sy: 1.02 }, 0.15));
    parts.push(part(new THREE.SphereGeometry(0.024, 8, 6), 0xf6f0e6, { x: -0.048, y: 0.15, z: 0.112 }, 0), part(new THREE.SphereGeometry(0.024, 8, 6), 0xf6f0e6, { x: 0.048, y: 0.15, z: 0.112 }, 0));
    parts.push(part(new THREE.SphereGeometry(0.014, 6, 5), 0x120a05, { x: -0.048, y: 0.15, z: 0.13 }, 0), part(new THREE.SphereGeometry(0.014, 6, 5), 0x120a05, { x: 0.048, y: 0.15, z: 0.13 }, 0));
    parts.push(part(new THREE.BoxGeometry(0.05, 0.01, 0.012), o.old ? 0xcfcac0 : 0x15100b, { x: -0.05, y: 0.185, z: 0.118, rz: 0.1 }, 0), part(new THREE.BoxGeometry(0.05, 0.01, 0.012), o.old ? 0xcfcac0 : 0x15100b, { x: 0.05, y: 0.185, z: 0.118, rz: -0.1 }, 0));
    parts.push(part(new THREE.BoxGeometry(0.06, 0.012, 0.01), 0x5a1d14, { y: 0.065, z: 0.125 }, 0));
    if (o.beard) {
      parts.push(part(new THREE.ConeGeometry(0.085, 0.17, 10), 0xe9e5dc, { y: 0.0, z: 0.07, rx: Math.PI, sz: 0.7 }, 0.08));
      parts.push(part(new THREE.BoxGeometry(0.1, 0.022, 0.03), 0xe9e5dc, { y: 0.085, z: 0.12 }, 0.05));
      parts.push(part(new THREE.TorusGeometry(0.1, 0.03, 6, 14, Math.PI), 0xe9e5dc, { y: 0.06, z: 0.03, rz: Math.PI, sz: 0.8 }, 0.08));
    }
    if (o.hat === 'kufi') parts.push(part(new THREE.CylinderGeometry(0.128, 0.138, 0.1, 14), o.hatColor, { y: 0.26 }, 0.08));
    if (o.hat === 'crown') { parts.push(part(new THREE.CylinderGeometry(0.145, 0.145, 0.06, 14, 1, true), 0xf0b938, { y: 0.22 }, 0.1)); for (let i = 0; i < 7; i++) parts.push(part(new THREE.ConeGeometry(0.022, 0.07, 4), 0xf0b938, { x: Math.sin(i * 0.9 - 2.7) * 0.145, z: Math.cos(i * 0.9 - 2.7) * 0.145, y: 0.27 }, 0.1)); }
    if (o.hat === 'headwrap') { parts.push(part(new THREE.SphereGeometry(0.16, 12, 8), o.hatColor, { y: 0.22, z: -0.02, sy: 0.75, sx: 1.05 }, 0.12)); parts.push(part(new THREE.SphereGeometry(0.07, 8, 6), o.hatColor, { y: 0.32, z: -0.05 }, 0.1)); }
    const headDeco = new THREE.Mesh(merge(parts), VC); headDeco.castShadow = true; j.head.add(headDeco);
    add(j.head, new THREE.ConeGeometry(0.022, 0.05, 6), S, { y: 0.11, z: 0.135, rx: Math.PI / 2 });
    add(j.head, new THREE.SphereGeometry(0.03, 8, 6), S, { x: 0.128, y: 0.12, sz: 0.6 }); add(j.head, new THREE.SphereGeometry(0.03, 8, 6), S, { x: -0.128, y: 0.12, sz: 0.6 });
    // bras
    const sleeveW = o.long ? 0.15 : 0.09, sleeveL = o.long ? 0.36 : 0.22;
    for (const side of [1, -1]) {
      const k = side > 0 ? 'L' : 'R';
      const sh = j['sh' + k] = G(); sh.position.set(side * 0.27, 0.56, 0); j.torso.add(sh);
      add(sh, new THREE.CylinderGeometry(0.075, sleeveW, sleeveL, 10, 1, true), C, { y: -sleeveL / 2 + 0.03 });
      add(sh, new THREE.SphereGeometry(0.078, 10, 8), C, { y: 0.0 });
      add(sh, new THREE.CylinderGeometry(0.05, 0.047, 0.3, 8), S, { y: -0.15 });
      const el = j['el' + k] = G(); el.position.y = -0.3; sh.add(el);
      add(el, new THREE.CylinderGeometry(0.046, 0.04, 0.27, 8), S, { y: -0.135 });
      const hand = j['hand' + k] = G(); hand.position.y = -0.29; el.add(hand);
      add(hand, new THREE.SphereGeometry(0.05, 10, 8), S, { sy: 1.2, sz: 0.8 });
      if (side < 0 || o.necklace) { const b = add(el, new THREE.TorusGeometry(0.045, 0.012, 6, 12), M.gold(), { y: -0.24, rx: Math.PI / 2 }); b.castShadow = false; }
    }
    // jambes
    for (const side of [1, -1]) {
      const k = side > 0 ? 'L' : 'R';
      const hp = j['hip' + k] = G(); hp.position.set(side * 0.11, 0, 0); j.hips.add(hp);
      const pantsMat = o.long ? S : sharedMat('pants' + o.pants, () => new THREE.MeshStandardMaterial({ color: o.pants, roughness: 0.9 }));
      add(hp, new THREE.CylinderGeometry(0.08, 0.064, 0.46, 10), pantsMat, { y: -0.23 });
      const kn = j['kn' + k] = G(); kn.position.y = -0.46; hp.add(kn);
      add(kn, new THREE.CylinderGeometry(0.06, 0.048, 0.44, 8), S, { y: -0.22 });
      add(kn, new THREE.BoxGeometry(0.1, 0.035, 0.25), sharedMat('sandal', () => new THREE.MeshStandardMaterial({ color: 0x4a2a14, roughness: 0.8 })), { y: -0.465, z: 0.045 });
      add(kn, new THREE.SphereGeometry(0.048, 8, 6), S, { y: -0.43, z: 0.06, sy: 0.6, sz: 1.5 });
    }
    // accessoires : écharpe, besace, collier, bâton
    const acc = [];
    if (o.scarf) {
      acc.push(part(new THREE.BoxGeometry(0.09, 0.8, 0.025), o.scarf, { x: 0.02, y: 0.36, z: 0.2, rz: 0.62 }, 0.05));
      acc.push(part(new THREE.BoxGeometry(0.09, 0.8, 0.025), o.scarf, { x: 0.02, y: 0.36, z: -0.2, rz: -0.62 }, 0.05));
      acc.push(part(new THREE.BoxGeometry(0.11, 0.5, 0.02), o.scarf, { x: 0.18, y: 0.3, z: -0.21, rz: 0.08 }, 0.05));
      acc.push(part(new THREE.BoxGeometry(0.1, 0.06, 0.03), 0xD49A2A, { x: 0.02, y: 0.36, z: 0.215, rz: 0.62 }, 0));
    }
    if (o.necklace || o.old) for (let i = 0; i < 14; i++) { const a = i / 13 * Math.PI * 1.1 - Math.PI * 0.55; acc.push(part(new THREE.SphereGeometry(0.022, 6, 5), i % 2 ? 0xb84a27 : 0xf0b938, { x: Math.sin(a) * 0.15, y: 0.6 - Math.cos(a) * 0.06 - 0.02, z: Math.cos(a) * 0.12 + 0.03 }, 0)); }
    if (acc.length) { const m = new THREE.Mesh(merge(acc), VC); m.castShadow = true; j.torso.add(m); }
    if (o.bag) {
      const bag = new THREE.Mesh(merge([
        part(new THREE.BoxGeometry(0.24, 0.22, 0.09), 0x8a4a1c, { x: -0.3, y: -0.08, z: 0.02 }, 0.1),
        part(new THREE.BoxGeometry(0.25, 0.08, 0.1), 0xD49A2A, { x: -0.3, y: 0.02, z: 0.025 }, 0.05),
        part(new THREE.BoxGeometry(0.035, 0.95, 0.02), 0x5a2e12, { x: -0.06, y: 0.33, z: 0.19, rz: -0.6 }, 0.05),
        part(new THREE.BoxGeometry(0.035, 0.95, 0.02), 0x5a2e12, { x: -0.06, y: 0.33, z: -0.19, rz: 0.6 }, 0.05),
      ]), VC); bag.castShadow = true; j.torso.add(bag);
    }
    if (o.staff !== 'none') {
      this.staff = new THREE.Group(); j.handL.add(this.staff);
      const sm = o.staff === 'gold' || o.staff === 'okyeame' ? M.gold() : M.wood();
      add(this.staff, new THREE.CylinderGeometry(0.022, 0.028, 1.7, 7), sm, { y: -0.35 });
      if (o.staff === 'okyeame') { add(this.staff, new THREE.SphereGeometry(0.06, 10, 8), M.gold(), { y: 0.55, sx: 0.8, sz: 1.4 }); add(this.staff, new THREE.ConeGeometry(0.025, 0.07, 6), M.gold(), { y: 0.57, z: 0.09, rx: Math.PI / 2 }); }
      else if (o.staff === 'gold') add(this.staff, new THREE.SphereGeometry(0.05, 10, 8), M.gold(), { y: 0.52 });
      else add(this.staff, new THREE.SphereGeometry(0.045, 8, 6), M.wood(), { y: 0.5 });
    }
    this.root.scale.setScalar(o.height);
    Humanoid.compact(this.root);
    // état d'animation
    this.cur = {}; this.tgt = {}; JOINTS.forEach(k => { this.cur[k] = 0; this.tgt[k] = 0; }); this.cur.hipsY = 0.95;
    this.phase = 0; this.time = Math.random() * 10; this.one = null; this.lastStepSign = 0; this.onStep = null;
  }
  /** Fusionne les maillages d'un même matériau attachés à la même articulation (moins d'appels de dessin) */
  static compact(group) {
    const byMat = new Map();
    for (const c of [...group.children]) {
      if (c.isMesh && !c.isSkinnedMesh) { if (!byMat.has(c.material)) byMat.set(c.material, []); byMat.get(c.material).push(c); }
      else if (c.children.length) Humanoid.compact(c);
    }
    for (const [mat, list] of byMat) {
      if (list.length < 2) continue;
      const geos = list.map(m => { m.updateMatrix(); let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrix); m.geometry.dispose(); m.removeFromParent(); return g; });
      const keys = Object.keys(geos[0].attributes); geos.forEach(g => Object.keys(g.attributes).forEach(k => { if (!keys.includes(k)) g.deleteAttribute(k); }));
      const merged = new THREE.Mesh(mergeGeometries(geos, false), mat); geos.forEach(g => g.dispose());
      merged.castShadow = true; group.add(merged);
    }
  }
  setOutfit(key) { this.o.outfit = key; this.mats.cloth.map = TEXF(key); this.mats.cloth.needsUpdate = true; }
  play(name, dur) { this.one = { name, t: 0, dur }; }
  /** st : { speed, run, air, turn, talk } */
  update(dt, st = {}) {
    const t = (this.time += dt), T = this.tgt, o = this.o;
    const speed = st.speed || 0, w = clamp(speed / 1.6, 0, 1);
    const run = st.run && speed > 4.5;
    this.phase += dt * (speed * (run ? 1.75 : 2.35) + (speed > 0.1 ? 0 : 0));
    const p = this.phase, s = Math.sin(p), c = Math.cos(p);
    const A = run ? 0.95 : 0.55, B = run ? 1.5 : 0.9, AR = run ? 0.85 : 0.45;
    // base idle
    const holdStaff = o.staff !== 'none';
    T.hipsY = 0.95 + 0.006 * Math.sin(t * 1.7);
    T.torsoX = o.stoop + 0.015 * Math.sin(t * 1.6); T.torsoY = 0; T.torsoZ = 0;
    T.headX = 0.03 * Math.sin(t * 0.7); T.headY = (st.talk ? 0 : 0.25 * Math.sin(t * 0.33)) * (1 - w);
    T.shLX = holdStaff ? -0.35 : 0.04; T.shLZ = holdStaff ? 0.12 : 0.09; T.elLX = holdStaff ? -0.95 : -0.12;
    T.shRX = 0.04; T.shRZ = -0.09; T.elRX = -0.12;
    T.hipLX = 0; T.knLX = 0; T.hipRX = 0; T.knRX = 0;
    // marche / course
    if (w > 0.01) {
      T.hipLX = lerp(T.hipLX, -s * A, w); T.hipRX = lerp(T.hipRX, s * A, w);
      T.knLX = lerp(0, B * Math.max(0, c), w) + 0.1 * w; T.knRX = lerp(0, B * Math.max(0, -c), w) + 0.1 * w;
      if (!holdStaff) { T.shLX = lerp(T.shLX, s * AR, w); T.elLX = lerp(T.elLX, run ? -1.3 : -0.35, w); }
      T.shRX = lerp(T.shRX, -s * AR, w); T.elRX = lerp(T.elRX, run ? -1.3 : -0.35, w);
      T.hipsY = 0.95 - 0.04 * w + 0.05 * w * Math.abs(s) * (run ? 1.4 : 1);
      T.torsoX += (run ? 0.2 : 0.06) * w; T.torsoY = 0.12 * s * w;
      const sign = Math.sign(s); if (sign !== this.lastStepSign && speed > 0.5) { this.lastStepSign = sign; this.onStep && this.onStep(); }
    } else if (st.turn) {
      const q = Math.sin(t * 13);
      T.hipLX = 0.25 * Math.max(0, q); T.knLX = 0.45 * Math.max(0, q); T.hipRX = 0.25 * Math.max(0, -q); T.knRX = 0.45 * Math.max(0, -q);
      T.torsoZ = 0.04 * q;
    }
    if (st.air) { T.hipLX = -0.7; T.knLX = 1.1; T.hipRX = -0.15; T.knRX = 0.5; T.shLX = -0.9; T.shRX = -0.9; T.shLZ = 0.4; T.shRZ = -0.4; T.elLX = -0.4; T.elRX = -0.4; }
    if (st.talk) {
      T.shRX = -0.75 + 0.28 * Math.sin(t * 3.1); T.shRZ = -0.28 + 0.1 * Math.sin(t * 1.7); T.elRX = -0.9 + 0.35 * Math.sin(t * 2.3);
      T.headX = 0.07 * Math.sin(t * 4.2); T.headY = 0.12 * Math.sin(t * 1.3);
      if (!holdStaff) { T.shLX = -0.25 + 0.1 * Math.sin(t * 2.1); T.elLX = -0.5; }
    }
    // gestes de métier (PNJ à l'arrêt)
    const act = st.act;
    if (act && w < 0.05 && !st.talk) {
      const p2 = (Math.sin(t * 4) + 1) / 2;
      if (act === 'pound') { T.shLX = T.shRX = lerp(-2.7, -1.05, p2); T.shLZ = 0.12; T.shRZ = -0.12; T.elLX = T.elRX = -0.35; T.torsoX = 0.08 + 0.16 * p2; T.hipsY = 0.95 - 0.035 * p2; T.headX = 0.1 * p2; }
      else if (act === 'drum') { T.torsoX = 0.28; T.shLX = -0.55 + 0.28 * Math.sin(t * 9); T.shRX = -0.55 + 0.28 * Math.sin(t * 9 + Math.PI); T.elLX = T.elRX = -1.05; T.headX = 0.07 * Math.sin(t * 4.5); T.knLX = T.knRX = 0.15; }
      else if (act === 'work') { T.torsoX = 0.42; T.shLX = -0.95 + 0.3 * Math.sin(t * 3); T.shRX = -0.95 + 0.3 * Math.sin(t * 3 + 1.6); T.elLX = T.elRX = -0.6; T.knLX = T.knRX = 0.22; T.hipLX = T.hipRX = -0.1; T.headX = 0.2; }
      else if (act === 'paint') { T.torsoX = 0.22; T.shRX = -1.15 + 0.25 * Math.sin(t * 2.5); T.shRZ = -0.2 + 0.15 * Math.sin(t * 1.7); T.elRX = -0.55; T.shLX = -0.3; T.elLX = -0.9; T.headX = 0.18; }
      else if (act === 'carve') { T.torsoX = 0.36; T.shRX = -1.0 + 0.55 * Math.max(0, Math.sin(t * 5)); T.elRX = -0.8; T.shLX = -0.85; T.elLX = -0.95; T.headX = 0.22; }
      else if (act === 'danse') { const k = Math.sin(t * 6.5); T.hipsY = 0.95 - 0.045 * Math.abs(k); T.torsoZ = 0.1 * k; T.torsoX = 0.08; T.shLX = -1.5 - 0.5 * k; T.shRX = -1.5 + 0.5 * k; T.shLZ = 0.35; T.shRZ = -0.35; T.elLX = T.elRX = -0.9; T.hipLX = -0.35 * Math.max(0, k); T.knLX = 0.6 * Math.max(0, k); T.hipRX = -0.35 * Math.max(0, -k); T.knRX = 0.6 * Math.max(0, -k); }
      else if (act === 'sell') { T.shRX = -0.6 + 0.2 * Math.sin(t * 2.2); T.elRX = -0.9; T.shRZ = -0.25; T.headY = 0.25 * Math.sin(t * 0.6); }
    }
    // animations ponctuelles
    if (this.one) {
      const one = this.one; one.t += dt; const k = clamp(one.t / one.dur, 0, 1), e = Math.sin(Math.PI * k);
      if (one.name === 'interact') { T.shRX = lerp(T.shRX, -1.35, e); T.elRX = lerp(T.elRX, -0.25, e); T.torsoX += 0.32 * e; T.headX += 0.35 * e; T.knLX += 0.3 * e; T.knRX += 0.3 * e; T.hipLX -= 0.2 * e; T.hipRX -= 0.2 * e; T.hipsY -= 0.08 * e; }
      if (one.name === 'discovery') { T.shLX = lerp(T.shLX, -2.75, e); T.shRX = lerp(T.shRX, -2.75, e); T.shLZ = lerp(T.shLZ, 0.35, e); T.shRZ = lerp(T.shRZ, -0.35, e); T.elLX = lerp(T.elLX, -0.2, e); T.elRX = lerp(T.elRX, -0.2, e); T.headX -= 0.4 * e; T.torsoX -= 0.12 * e; T.hipsY += 0.12 * Math.max(0, Math.sin(k * Math.PI * 3)) * e; }
      if (one.name === 'bow') { T.torsoX += 0.45 * e; T.headX += 0.3 * e; }
      if (one.name === 'wave') { T.shRZ = lerp(T.shRZ, -2.55, e); T.shRX = lerp(T.shRX, -0.25, e); T.elRX = lerp(T.elRX, -0.3 + 0.45 * Math.sin(t * 11), e); T.headX -= 0.08 * e; }
      if (one.name === 'cheer') { T.shLZ = lerp(T.shLZ, 2.6, e); T.shRZ = lerp(T.shRZ, -2.6, e); T.elLX = T.elRX = -0.2; T.hipsY += 0.08 * Math.max(0, Math.sin(k * Math.PI * 4)) * e; }
      if (one.t >= one.dur) this.one = null;
    }
    // mélange
    const kk = 1 - Math.exp(-dt * 14), C = this.cur, J = this.j;
    for (const key of JOINTS) C[key] += (T[key] - C[key]) * kk;
    J.hips.position.y = C.hipsY;
    J.torso.rotation.set(C.torsoX, C.torsoY, C.torsoZ);
    J.head.rotation.set(C.headX - C.torsoX * 0.5, C.headY, 0);
    J.shL.rotation.set(C.shLX, 0, C.shLZ); J.elL.rotation.x = C.elLX;
    J.shR.rotation.set(C.shRX, 0, C.shRZ); J.elR.rotation.x = C.elRX;
    J.hipL.rotation.x = C.hipLX; J.knL.rotation.x = C.knLX; J.hipR.rotation.x = C.hipRX; J.knR.rotation.x = C.knRX;
    if (this.staff) this.staff.rotation.set(-(C.shLX + C.elLX + C.torsoX), 0, -C.shLZ);
  }
  dispose() { this.mats.skin.dispose(); this.mats.cloth.dispose(); }
}
export function makePlayer(tunic = 'orange') {
  if (modele('heros')) return new HerosModele(tunic);
  // Signature visuelle du jeune initié : tissu à motifs, bandoulière et accessoires visibles.
  return new Humanoid({ outfit: 'initie:' + tunic, skin: 0x5c3520, scarf: 0xD49A2A, bag: true, necklace: true, height: 1.02, pants: 0x3a2618 });
}
/** Personnage modélisé dans Blender ; null si le modèle manque (ancien visuel conservé) */
const GRIOTS_AKAN = new Set(['nanan', 'amenan', 'kouadio', 'ancien']);
const akan = o => (PersonnageModele.possible() ? new PersonnageModele(o) : null);
/** Rapproche de l'objectif un personnage modélisé, plus petit que l'ancien, pour les portraits */
export function cadrer(h) { if (h.cadrage) h.root.position.set(...h.cadrage); return h; }
export function makeGriot(g) {
  const L = g.look || {};
  if (g.look) {
    // le grand drapé reste propre au monde akan ; ailleurs, robe ample ou tunique
    const h = akan({ corps: L.female ? 'femme' : g.id !== 'ancien' && GRIOTS_AKAN.has(g.id) ? 'drape' : /^plain/.test(L.robe) ? 'tunique' : 'robe', tete: L.female ? 'femme' : 'age', coiffe: L.hat, coiffeCouleur: L.hatColor ?? 0xD49A2A, tissu: L.robe || 'kita', peau: L.skin, canne: L.staff || 'wood', voute: 0.08, taille: L.female ? 0.95 : 0.98 });
    if (h) return h;
  }
  const robe = L.robe || 'kita';
  return new Humanoid({ outfit: robe, long: true, old: true, beard: !!L.beard, female: !!L.female, hat: L.hat || 'none', hatColor: L.hatColor ?? 0xD49A2A,
    staff: L.staff || 'wood', necklace: true, stoop: 0.08, skin: L.skin ?? 0x4a2a18, height: L.female ? 0.95 : 0.98 });
}
const VILLAGER_OUTFITS = ['kita', 'kita2', 'stripes:0xf2efe6:0x1E1610', 'stripes:0xD49A2A:0xB84A27', 'indigo', 'tunic:vert', 'tunic:rouge', 'raphia', 'stripes:0x234E36:0xF9F5EB'];
const NPC_SKINS = [0x5c3520, 0x4a2a18, 0x6b3f26, 0x3e2414, 0x55301c];
export function makeNPC(d, monde = (d.id || '').startsWith('akan-') ? 'akan' : null) {
  const L = d.look || {};
  const h = (d.id || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  if (monde === 'akan' || !L.robe) {
    const p = akan({ corps: L.female ? 'femme' : L.robe || /^kita/.test(L.outfit) ? 'drape' : monde !== 'akan' && /^(stripes|indigo|korhogo)/.test(L.outfit) ? 'robe' : 'tunique', tete: L.female ? 'femme' : L.beard ? 'age' : 'homme', coiffe: L.hat || (L.female && !L.child ? 'headwrap' : 'none'), coiffeCouleur: L.hatColor ?? [0xB84A27, 0xD49A2A, 0x234E36, 0xF9F5EB][h % 4],
      tissu: L.robe || L.outfit || 'tunic:vert', peau: L.skin ?? NPC_SKINS[h % NPC_SKINS.length], canne: L.staff || 'none', enfant: !!L.child, taille: L.child ? 0.68 : L.female ? 0.95 : 1 });
    if (p) return p;
  }
  if (L.robe) return makeGriot({ look: L });
  return new Humanoid({ outfit: L.outfit || 'tunic:vert', long: !!L.female && !L.child, female: !!L.female, beard: !!L.beard,
    hat: L.hat || (L.female && !L.child ? 'headwrap' : 'none'), hatColor: L.hatColor ?? [0xB84A27, 0xD49A2A, 0x234E36, 0xF9F5EB][h % 4],
    staff: L.staff || 'none', skin: L.skin ?? NPC_SKINS[h % NPC_SKINS.length], height: L.child ? 0.64 : (L.female ? 0.95 : 1) });
}
export function makeVillager(rnd, monde) {
  const female = rnd() < 0.5;
  const palette = [0xB84A27, 0xD49A2A, 0x234E36, 0xF9F5EB, 0x2a4a6a];
  const hat = female ? 'headwrap' : (rnd() < 0.42 ? 'kufi' : 'none');
  const outfit = VILLAGER_OUTFITS[Math.floor(rnd() * VILLAGER_OUTFITS.length)];
  const o = { outfit, long: female, female, hat,
    hatColor: palette[Math.floor(rnd() * palette.length)], skin: [0x5c3520, 0x4a2a18, 0x6b3f26, 0x3e2414, 0x70452d][Math.floor(rnd() * 5)],
    necklace: rnd() < 0.35, scarf: rnd() < 0.22 ? palette[Math.floor(rnd() * palette.length)] : null,
    height: 0.88 + rnd() * 0.16 };
  return akan({ corps: female ? 'femme' : /^(kita|stripes)/.test(outfit) ? (monde === 'akan' ? 'drape' : 'robe') : 'tunique', tete: female ? 'femme' : 'homme', coiffe: hat, coiffeCouleur: o.hatColor, tissu: outfit, peau: o.skin, canne: 'none', taille: o.height }) || new Humanoid(o);
}

/* =====================================================================
   12. GESTION DES OBJETS — 16 modèles 3D procéduraux distincts
   ===================================================================== */
export function mk(geo, mat, p = {}) { const m = new THREE.Mesh(geo, mat); m.position.set(p.x || 0, p.y || 0, p.z || 0); m.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); if (p.s) m.scale.setScalar(p.s); if (p.sx || p.sy || p.sz) m.scale.set(p.sx || 1, p.sy || 1, p.sz || 1); m.castShadow = true; m.receiveShadow = true; return m; }
export function vcMesh(parts, mat = M.vcSmooth()) { const m = new THREE.Mesh(merge(parts), mat); m.castShadow = true; m.receiveShadow = true; return m; }
export function wavyPlane(w, h, amp = 0.04, freq = 12) {
  const g = new THREE.PlaneGeometry(w, h, 18, 18), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, amp * Math.sin(x * freq) * (0.35 + (h / 2 - y) / h)); }
  g.computeVertexNormals(); return g;
}
function standRod(h = 0.75) { return [part(new THREE.CylinderGeometry(0.025, 0.03, h, 6), 0x3a2414, { y: h / 2 }, 0.05), part(new THREE.CylinderGeometry(0.13, 0.15, 0.05, 10), 0x3a2414, { y: 0.025 }, 0.05)]; }

const OBJECT_MODELS = {
  kita() {
    const g = new THREE.Group();
    g.add(vcMesh([part(new THREE.CylinderGeometry(0.035, 0.045, 1.7, 6), 0x6a3e1c, { x: -0.62, y: 0.85 }), part(new THREE.CylinderGeometry(0.035, 0.045, 1.7, 6), 0x6a3e1c, { x: 0.62, y: 0.85 }),
      part(new THREE.CylinderGeometry(0.03, 0.03, 1.36, 6), 0x7a4a22, { y: 1.62, rz: Math.PI / 2 })], M.vc()));
    g.add(mk(wavyPlane(1.12, 1.25, 0.05, 13), M.cloth('kita'), { y: 0.98 }));
    const fold = new THREE.BoxGeometry(0.75, 0.07, 0.45); g.add(mk(fold, M.cloth('kita2'), { y: 0.04, z: 0.38 })); g.add(mk(new THREE.BoxGeometry(0.7, 0.06, 0.42), M.cloth('kita'), { y: 0.105, z: 0.38, ry: 0.12 }));
    return g;
  },
  dja() {
    const g = new THREE.Group(), B = M.brass();
    g.add(vcMesh([part(new THREE.BoxGeometry(1.0, 0.04, 0.7), 0x9a7a44, { y: 0.02 }, 0.12)], M.vc()));
    g.add(mk(new THREE.CylinderGeometry(0.014, 0.02, 0.62, 6), B, { y: 0.33 }));
    g.add(mk(new THREE.BoxGeometry(0.66, 0.018, 0.02), B, { y: 0.64, rz: 0.05 }));
    for (const sx of [-1, 1]) { g.add(mk(new THREE.CylinderGeometry(0.004, 0.004, 0.24, 4), B, { x: sx * 0.31, y: 0.52 + sx * 0.015 })); g.add(mk(new THREE.CylinderGeometry(0.1, 0.075, 0.025, 14), B, { x: sx * 0.31, y: 0.4 + sx * 0.015 })); }
    const W = [
      [new THREE.ConeGeometry(0.05, 0.08, 4), -0.32, 0.18], [new THREE.BoxGeometry(0.07, 0.05, 0.07), -0.12, 0.24], [new THREE.CylinderGeometry(0.04, 0.04, 0.035, 8), 0.08, 0.25],
      [new THREE.TetrahedronGeometry(0.05), 0.28, 0.2], [new THREE.OctahedronGeometry(0.04), 0.38, -0.05], [new THREE.BoxGeometry(0.05, 0.08, 0.04), -0.38, -0.05],
    ];
    W.forEach(([geo, x, z]) => { const m = mk(geo, B, { x, z, y: 0.07 }); m.rotation.y = x * 5; g.add(m); });
    // petit oiseau et poisson en laiton
    g.add(mk(new THREE.SphereGeometry(0.035, 8, 6), B, { x: 0.05, y: 0.08, z: 0.08, sz: 1.5 })); g.add(mk(new THREE.ConeGeometry(0.012, 0.04, 5), B, { x: 0.05, y: 0.09, z: 0.14, rx: Math.PI / 2 }));
    g.add(mk(new THREE.SphereGeometry(0.03, 8, 6), B, { x: -0.2, y: 0.07, z: -0.12, sx: 2, sy: 0.8 })); g.add(mk(new THREE.ConeGeometry(0.03, 0.04, 4), B, { x: -0.28, y: 0.07, z: -0.12, rz: Math.PI / 2 }));
    // boîte, cuillère et sac (le dja)
    g.add(mk(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 12), B, { x: 0.25, y: 0.075, z: -0.2 })); g.add(mk(new THREE.SphereGeometry(0.07, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), B, { x: 0.25, y: 0.11, z: -0.2, sy: 0.4 }));
    g.add(mk(new THREE.BoxGeometry(0.2, 0.01, 0.025), B, { x: 0.05, y: 0.05, z: -0.25, ry: 0.4 }));
    g.add(vcMesh([part(new THREE.SphereGeometry(0.16, 12, 10), 0x7a4a24, { x: -0.25, y: 0.16, z: -0.22, sy: 0.85 }, 0.12), part(new THREE.CylinderGeometry(0.05, 0.08, 0.1, 10), 0x6a3a1c, { x: -0.25, y: 0.33, z: -0.22 }), part(new THREE.TorusGeometry(0.055, 0.012, 6, 12), 0xD49A2A, { x: -0.25, y: 0.33, z: -0.22, rx: Math.PI / 2 })]));
    return g;
  },
  bia() {
    const g = new THREE.Group(), W = M.woodLight();
    const top = x => 0.64 + 0.15 * Math.pow(x / 0.42, 2), bot = x => 0.56 + 0.1 * Math.pow(x / 0.42, 2);
    const sh = new THREE.Shape(); sh.moveTo(-0.42, bot(-0.42));
    for (let i = 0; i <= 20; i++) { const x = -0.42 + i * 0.042; sh.lineTo(x, top(x)); }
    for (let i = 20; i >= 0; i--) { const x = -0.42 + i * 0.042; sh.lineTo(x, bot(x)); }
    const seat = new THREE.ExtrudeGeometry(sh, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }); seat.translate(0, 0, -0.17);
    g.add(mk(seat, W)); g.add(mk(new THREE.BoxGeometry(0.72, 0.07, 0.34), W, { y: 0.035 }));
    g.add(mk(new THREE.CylinderGeometry(0.075, 0.09, 0.5, 12), W, { y: 0.31 }));
    [[-0.22, -0.1], [0.22, -0.1], [-0.22, 0.1], [0.22, 0.1]].forEach(([x, z]) => g.add(mk(new THREE.CylinderGeometry(0.025, 0.03, 0.5, 6), W, { x, z, y: 0.31 })));
    [0.15, 0.31, 0.47].forEach(y => g.add(mk(new THREE.TorusGeometry(0.085, 0.014, 6, 16), M.gold(), { y, rx: Math.PI / 2 })));
    g.add(mk(new THREE.BoxGeometry(0.74, 0.02, 0.36), M.gold(), { y: 0.075 }));
    return g;
  },
  okyeame() {
    const g = new THREE.Group(), G = M.gold();
    g.add(mk(new THREE.CylinderGeometry(0.022, 0.03, 1.45, 8), G, { y: 0.73 }));
    [0.25, 0.55, 0.85, 1.15].forEach(y => g.add(mk(new THREE.TorusGeometry(0.03, 0.009, 6, 12), M.darkWood(), { y, rx: Math.PI / 2 })));
    g.add(mk(new THREE.CylinderGeometry(0.07, 0.05, 0.05, 12), G, { y: 1.48 }));
    g.add(mk(new THREE.SphereGeometry(0.08, 12, 10), G, { y: 1.6, sz: 1.5, sx: 0.85 }));
    g.add(mk(new THREE.SphereGeometry(0.045, 10, 8), G, { y: 1.69, z: 0.1 }));
    g.add(mk(new THREE.ConeGeometry(0.018, 0.07, 6), G, { y: 1.69, z: 0.17, rx: Math.PI / 2 }));
    g.add(mk(new THREE.BoxGeometry(0.1, 0.015, 0.1), G, { y: 1.62, z: -0.13, rx: -0.4 }));
    for (const s of [-1, 1]) g.add(mk(new THREE.BoxGeometry(0.02, 0.04, 0.16), G, { x: s * 0.07, y: 1.62, z: -0.01, rz: s * 0.6 }));
    g.add(vcMesh(standRod(0.05)));
    return g;
  },
  korhogo() {
    const g = new THREE.Group();
    g.add(vcMesh([part(new THREE.CylinderGeometry(0.035, 0.045, 1.75, 6), 0x6a4a2a, { x: -0.6, y: 0.875 }), part(new THREE.CylinderGeometry(0.035, 0.045, 1.75, 6), 0x6a4a2a, { x: 0.6, y: 0.875 }), part(new THREE.CylinderGeometry(0.028, 0.028, 1.3, 6), 0x7a5a32, { y: 1.68, rz: Math.PI / 2 })], M.vc()));
    g.add(mk(wavyPlane(1.1, 1.3, 0.035, 9), M.cloth('korhogo'), { y: 1.0 }));
    return g;
  },
  kpeliye() {
    const D = 0x2a1a10, p = [...standRod(0.72)];
    p.push(part(new THREE.SphereGeometry(0.16, 16, 12), D, { y: 0.92, sx: 0.72, sy: 1.15, sz: 0.42 }, 0.03));
    p.push(part(new THREE.BoxGeometry(0.08, 0.012, 0.02), 0x070403, { x: -0.05, y: 0.96, z: 0.065, rz: 0.3 }, 0), part(new THREE.BoxGeometry(0.08, 0.012, 0.02), 0x070403, { x: 0.05, y: 0.96, z: 0.065, rz: -0.3 }, 0));
    p.push(part(new THREE.BoxGeometry(0.022, 0.13, 0.03), D, { y: 0.89, z: 0.068 }, 0.03));
    p.push(part(new THREE.CylinderGeometry(0.02, 0.026, 0.06, 8), D, { y: 0.79, z: 0.065, rx: Math.PI / 2 }, 0.03));
    for (const s of [-1, 1]) {
      p.push(part(new THREE.BoxGeometry(0.035, 0.22, 0.025), D, { x: s * 0.13, y: 0.76, rz: s * 0.45 }, 0.03));
      p.push(part(new THREE.SphereGeometry(0.025, 6, 5), D, { x: s * 0.19, y: 0.66 }, 0.03));
      p.push(part(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10), D, { x: s * 0.13, y: 0.97, rz: Math.PI / 2, sz: 1.4 }, 0.03));
      p.push(part(new THREE.TorusGeometry(0.12, 0.016, 6, 12, Math.PI * 0.62), D, { x: s * 0.04, y: 1.08, rz: s > 0 ? 0 : Math.PI * 0.38 }, 0.03));
      p.push(part(new THREE.BoxGeometry(0.012, 0.05, 0.01), 0x0a0604, { x: s * 0.06, y: 0.88, z: 0.058, rz: s * 0.2 }, 0));
    }
    p.push(part(new THREE.BoxGeometry(0.025, 0.16, 0.025), D, { y: 1.13 }, 0.03), part(new THREE.SphereGeometry(0.035, 8, 6), D, { y: 1.22, sz: 1.6 }, 0.03));
    return vcMesh(p, M.vcGloss());
  },
  deble() {
    const D = 0x241810, p = [];
    p.push(part(new THREE.CylinderGeometry(0.14, 0.18, 0.28, 12), D, { y: 0.14 }), part(new THREE.TorusGeometry(0.15, 0.015, 6, 14), 0x3a2414, { y: 0.24, rx: Math.PI / 2 }));
    for (const s of [-1, 1]) {
      p.push(part(new THREE.CylinderGeometry(0.045, 0.05, 0.3, 8), D, { x: s * 0.06, y: 0.42 }));
      p.push(segment(new THREE.Vector3(s * 0.12, 1.0, 0), new THREE.Vector3(s * 0.13, 0.66, 0.04), 0.03, 0.025, D));
      p.push(part(new THREE.ConeGeometry(0.03, 0.07, 8), D, { x: s * 0.05, y: 0.9, z: 0.075, rx: Math.PI / 2 }));
      p.push(part(new THREE.SphereGeometry(0.028, 6, 5), D, { x: s * 0.13, y: 0.64, z: 0.05 }));
    }
    p.push(part(new THREE.SphereGeometry(0.11, 10, 8), D, { y: 0.6, sy: 0.8, sz: 0.85 }));
    p.push(part(new THREE.CylinderGeometry(0.085, 0.065, 0.42, 10), D, { y: 0.82 }));
    p.push(part(new THREE.SphereGeometry(0.1, 10, 6), D, { y: 1.0, sy: 0.4, sz: 0.7, sx: 1.25 }));
    p.push(part(new THREE.CylinderGeometry(0.03, 0.035, 0.1, 8), D, { y: 1.07 }));
    p.push(part(new THREE.SphereGeometry(0.075, 10, 8), D, { y: 1.19, sy: 1.3, sz: 1.0, sx: 0.8 }));
    p.push(part(new THREE.ConeGeometry(0.03, 0.08, 6), D, { y: 1.16, z: 0.07, rx: Math.PI / 2 }));
    p.push(part(new THREE.BoxGeometry(0.018, 0.08, 0.18), D, { y: 1.3, z: -0.01 }));
    for (const s of [-1, 1]) p.push(part(new THREE.BoxGeometry(0.02, 0.05, 0.03), D, { x: s * 0.07, y: 1.2 }));
    return vcMesh(p, M.vcGloss());
  },
  porte() {
    const W = 0x7a5232, Wd = 0x4a301a, p = [];
    p.push(part(new THREE.BoxGeometry(0.82, 1.3, 0.07), W, { y: 0.72 }, 0.04));
    p.push(part(new THREE.BoxGeometry(0.09, 1.5, 0.11), Wd, { x: -0.47, y: 0.75 }), part(new THREE.BoxGeometry(0.09, 1.5, 0.11), Wd, { x: 0.47, y: 0.75 }), part(new THREE.BoxGeometry(1.03, 0.1, 0.12), Wd, { y: 1.46 }));
    p.push(part(new THREE.CylinderGeometry(0.14, 0.15, 0.05, 16), Wd, { y: 0.76, z: 0.05, rx: Math.PI / 2 }), part(new THREE.TorusGeometry(0.11, 0.012, 6, 18), 0x2e1c0e, { y: 0.76, z: 0.08 }), part(new THREE.SphereGeometry(0.04, 8, 6), 0x2e1c0e, { y: 0.76, z: 0.08 }));
    // crocodile
    p.push(part(new THREE.BoxGeometry(0.34, 0.05, 0.025), Wd, { y: 1.18, z: 0.045 }), part(new THREE.ConeGeometry(0.03, 0.09, 4), Wd, { x: 0.21, y: 1.18, z: 0.045, rz: -Math.PI / 2 }), part(new THREE.ConeGeometry(0.025, 0.12, 4), Wd, { x: -0.23, y: 1.18, z: 0.045, rz: Math.PI / 2 }));
    for (const x of [-0.1, 0.1]) for (const s of [-1, 1]) p.push(part(new THREE.BoxGeometry(0.015, 0.05, 0.02), Wd, { x, y: 1.18 + s * 0.04, z: 0.045, rz: s * 0.4 }));
    // tortue, oiseau, personnage, serpent
    p.push(part(new THREE.SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), Wd, { x: -0.22, y: 0.42, z: 0.035, rx: Math.PI / 2, sy: 0.4 }));
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.push(part(new THREE.BoxGeometry(0.025, 0.025, 0.02), Wd, { x: -0.22 + a * 0.065, y: 0.42 + b * 0.055, z: 0.045 }));
    p.push(part(new THREE.SphereGeometry(0.035, 8, 6), Wd, { x: 0.22, y: 0.42, z: 0.045, sx: 1.6 }), part(new THREE.ConeGeometry(0.05, 0.1, 3), Wd, { x: 0.2, y: 0.48, z: 0.045, rz: 0.4 }), part(new THREE.ConeGeometry(0.01, 0.05, 4), Wd, { x: 0.29, y: 0.43, z: 0.045, rz: -Math.PI / 2 }));
    p.push(part(new THREE.SphereGeometry(0.03, 8, 6), Wd, { x: 0.24, y: 1.0, z: 0.045 }), part(new THREE.BoxGeometry(0.05, 0.1, 0.02), Wd, { x: 0.24, y: 0.92, z: 0.045 }), part(new THREE.BoxGeometry(0.1, 0.015, 0.02), Wd, { x: 0.24, y: 0.94, z: 0.045 }));
    p.push(part(new THREE.SphereGeometry(0.03, 8, 6), Wd, { x: -0.24, y: 1.0, z: 0.045 }), part(new THREE.BoxGeometry(0.05, 0.1, 0.02), Wd, { x: -0.24, y: 0.92, z: 0.045 }));
    for (let i = 0; i < 12; i++) p.push(part(new THREE.SphereGeometry(0.018, 6, 4), Wd, { x: -0.3 + i * 0.055, y: 0.2 + Math.sin(i * 1.1) * 0.035, z: 0.045 }, 0));
    for (let i = 0; i < 10; i++) { p.push(part(new THREE.SphereGeometry(0.012, 5, 4), 0x2e1c0e, { x: -0.36, y: 0.15 + i * 0.13, z: 0.045 }, 0)); p.push(part(new THREE.SphereGeometry(0.012, 5, 4), 0x2e1c0e, { x: 0.36, y: 0.15 + i * 0.13, z: 0.045 }, 0)); }
    p.push(part(new THREE.BoxGeometry(0.05, 0.16, 0.05), 0x5a3a20, { x: 0.3, y: 0.72, z: 0.05 }));
    return vcMesh(p);
  },
  zaouli() {
    const p = [...standRod(0.68)];
    p.push(part(new THREE.SphereGeometry(0.16, 16, 12), 0x5a1a10, { y: 0.92, sx: 0.78, sy: 1.1, sz: 0.48 }, 0.03));
    p.push(part(new THREE.BoxGeometry(0.22, 0.05, 0.03), 0xe8b030, { y: 1.04, z: 0.055 }, 0.02));
    for (const s of [-1, 1]) {
      p.push(part(new THREE.ConeGeometry(0.035, 0.07, 3), 0xf3efe2, { x: s * 0.055, y: 0.95, z: 0.065, rx: Math.PI / 2, rz: s * 0.3 }, 0), part(new THREE.SphereGeometry(0.016, 6, 5), 0x080404, { x: s * 0.055, y: 0.95, z: 0.1 }, 0));
      p.push(part(new THREE.ConeGeometry(0.03, 0.08, 3), 0xe8b030, { x: s * 0.085, y: 0.83, z: 0.05, rx: -0.3 }, 0));
      p.push(part(new THREE.TorusGeometry(0.15, 0.02, 6, 14, Math.PI * 0.55), s > 0 ? 0xc0392b : 0xe8b030, { x: s * 0.02, y: 1.08, z: -0.02, rz: s > 0 ? 0 : Math.PI * 0.45, sx: 1 }, 0.02));
      p.push(part(new THREE.ConeGeometry(0.03, 0.09, 6), 0x1a1410, { x: s * 0.17, y: 1.26, rz: -s * 0.5 }, 0));
    }
    p.push(part(new THREE.BoxGeometry(0.03, 0.12, 0.035), 0xc0392b, { y: 0.92, z: 0.07 }, 0));
    p.push(part(new THREE.BoxGeometry(0.06, 0.02, 0.02), 0x080404, { y: 0.8, z: 0.06 }, 0));
    // oiseau sur la coiffe
    p.push(part(new THREE.SphereGeometry(0.05, 10, 8), 0xe8b030, { y: 1.22, sz: 1.6 }, 0.02), part(new THREE.SphereGeometry(0.03, 8, 6), 0xe8b030, { y: 1.26, z: 0.07 }, 0), part(new THREE.ConeGeometry(0.012, 0.05, 5), 0xc0392b, { y: 1.26, z: 0.11, rx: Math.PI / 2 }, 0));
    for (let i = 0; i < 5; i++) p.push(part(new THREE.ConeGeometry(0.025, 0.06, 3), [0xc0392b, 0xf3efe2, 0x2e7d32][i % 3], { x: -0.1 + i * 0.05, y: 1.1, z: 0.06 }, 0));
    for (let i = 0; i < 26; i++) { const a = (i / 25 - 0.5) * 2.6; p.push(part(new THREE.ConeGeometry(0.008, 0.22, 3), i % 2 ? 0x9a7a44 : 0x7a5a30, { x: Math.sin(a) * 0.12, y: 0.68, z: Math.cos(a) * 0.05, rx: Math.PI }, 0.08)); }
    return vcMesh(p, M.vcGloss());
  },
  balafon() {
    const p = [];
    for (let i = 0; i < 12; i++) {
      const x = -0.5 + i * 0.09, L = 0.36 - i * 0.012, r = 0.085 - i * 0.004;
      p.push(part(new THREE.BoxGeometry(0.068, 0.028, L), i % 2 ? 0xc08a50 : 0xb07a44, { x, y: 0.58 }, 0.05));
      p.push(part(new THREE.SphereGeometry(r, 10, 8), 0xd9a85a, { x, y: 0.47 - r * 0.6, z: 0 }, 0.06));
      p.push(part(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.02, 8), 0x3a2414, { x, y: 0.47 - r * 0.6 + r * 0.98 }, 0));
    }
    for (const z of [-0.15, 0.15]) p.push(part(new THREE.BoxGeometry(1.18, 0.035, 0.035), 0x6a3e1c, { y: 0.55, z, ry: z * 0.12 }));
    for (const x of [-0.58, 0.58]) for (const z of [-0.15, 0.15]) p.push(part(new THREE.CylinderGeometry(0.018, 0.022, 0.55, 6), 0x5a3418, { x, y: 0.275, z }));
    p.push(part(new THREE.TorusGeometry(0.2, 0.018, 6, 12, Math.PI), 0x5a3418, { x: -0.64, y: 0.55, ry: Math.PI / 2 }), part(new THREE.TorusGeometry(0.17, 0.018, 6, 12, Math.PI), 0x5a3418, { x: 0.64, y: 0.55, ry: Math.PI / 2 }));
    for (const s of [-1, 1]) { p.push(part(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 5), 0x8a6a40, { x: s * 0.15, y: 0.62, z: 0.08, rz: Math.PI / 2 + s * 0.3, ry: 0.4 })); p.push(part(new THREE.SphereGeometry(0.025, 8, 6), 0x1a1410, { x: s * 0.15 + 0.17 * s * 0.95, y: 0.62 + s * 0.05, z: 0.08 + 0.02 }, 0)); }
    return vcMesh(p);
  },
  dan() {
    const D = 0x16100b, p = [...standRod(0.7)];
    p.push(part(new THREE.SphereGeometry(0.16, 18, 14), D, { y: 0.93, sx: 0.7, sy: 1.0, sz: 0.5 }, 0.02));
    for (const s of [-1, 1]) { p.push(part(new THREE.TorusGeometry(0.028, 0.009, 6, 12), 0x080504, { x: s * 0.052, y: 0.96, z: 0.068 }, 0)); p.push(part(new THREE.CircleGeometry(0.022, 12), 0x020101, { x: s * 0.052, y: 0.96, z: 0.072 }, 0)); }
    p.push(part(new THREE.BoxGeometry(0.014, 0.14, 0.02), D, { y: 1.02, z: 0.072 }, 0.02));
    p.push(part(new THREE.TorusGeometry(0.03, 0.012, 6, 12), 0x3a0c08, { y: 0.83, z: 0.068, sy: 0.6 }, 0));
    p.push(part(new THREE.ConeGeometry(0.02, 0.05, 6), D, { y: 0.9, z: 0.08, rx: Math.PI / 2 }, 0));
    p.push(part(new THREE.SphereGeometry(0.2, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), 0x1a1a2e, { y: 0.96, z: -0.06, sx: 0.95, sz: 0.8 }, 0.1));
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.2; p.push(part(new THREE.SphereGeometry(0.018, 6, 5), 0xf3ead2, { x: Math.sin(a) * 0.15, y: 1.1 - Math.abs(a) * 0.05, z: Math.cos(a) * 0.08 - 0.02, sx: 0.7 }, 0)); }
    for (let i = 0; i < 30; i++) { const a = (i / 29 - 0.5) * 3.0; p.push(part(new THREE.ConeGeometry(0.009, 0.3, 3), i % 3 ? 0x6a4a2a : 0x4a3018, { x: Math.sin(a) * 0.13, y: 0.66, z: Math.cos(a) * 0.06 - 0.03, rx: Math.PI }, 0.1)); }
    return vcMesh(p, M.vcGloss());
  },
  boubou() {
    const g = new THREE.Group();
    const s = new THREE.Shape(); s.moveTo(-0.38, 0); s.lineTo(-0.38, 0.62); s.lineTo(-0.78, 0.66); s.lineTo(-0.78, 1.05); s.lineTo(-0.1, 1.12);
    s.quadraticCurveTo(0, 1.02, 0.1, 1.12); s.lineTo(0.78, 1.05); s.lineTo(0.78, 0.66); s.lineTo(0.38, 0.62); s.lineTo(0.38, 0); s.lineTo(-0.38, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }); geo.translate(0, 0.42, -0.012);
    g.add(mk(geo, M.cloth('indigo')));
    const emb = [];
    emb.push(part(new THREE.TorusGeometry(0.11, 0.012, 6, 16, Math.PI), 0xf3efe2, { y: 1.5, z: 0.02, rz: Math.PI }, 0));
    for (let i = 0; i < 6; i++) emb.push(part(new THREE.BoxGeometry(0.012, 0.18 - i * 0.02, 0.01), 0xf3efe2, { x: -0.07 + i * 0.028, y: 1.25, z: 0.02 }, 0));
    emb.push(part(new THREE.BoxGeometry(0.22, 0.014, 0.01), 0xf3efe2, { y: 1.15, z: 0.02 }, 0), part(new THREE.BoxGeometry(0.26, 0.2, 0.012), 0x2a3f8a, { x: 0.15, y: 0.85, z: 0.02 }, 0.02));
    emb.push(part(new THREE.CylinderGeometry(0.03, 0.04, 1.85, 6), 0x6a3e1c, { x: -0.85, y: 0.92 }), part(new THREE.CylinderGeometry(0.03, 0.04, 1.85, 6), 0x6a3e1c, { x: 0.85, y: 0.92 }), part(new THREE.CylinderGeometry(0.025, 0.025, 1.72, 6), 0x7a4a22, { y: 1.52, rz: Math.PI / 2 }));
    g.add(vcMesh(emb));
    return g;
  },
  raphia() {
    const g = new THREE.Group();
    g.add(vcMesh([part(new THREE.CylinderGeometry(0.03, 0.04, 1.6, 6), 0x5a3a1c, { y: 0.8 }), part(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 6), 0x5a3a1c, { y: 1.45, rz: Math.PI / 2 }), part(new THREE.CylinderGeometry(0.15, 0.18, 0.05, 10), 0x5a3a1c, { y: 0.025 })], M.vc()));
    const tube = new THREE.CylinderGeometry(0.3, 0.34, 0.85, 22, 6, true), tp = tube.attributes.position;
    for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), z = tp.getZ(i), y = tp.getY(i), a = Math.atan2(z, x), k = 1 + 0.04 * Math.sin(a * 7) * (0.5 - y); tp.setX(i, x * k); tp.setZ(i, z * k); }
    tube.computeVertexNormals(); g.add(mk(tube, M.cloth('raphia'), { y: 1.0 }));
    const fr = []; for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; fr.push(part(new THREE.ConeGeometry(0.012, 0.16, 3), 0xb8975e, { x: Math.cos(a) * 0.34, z: Math.sin(a) * 0.34, y: 0.5, rx: Math.PI }, 0.1)); }
    g.add(vcMesh(fr, M.vc()));
    g.add(mk(new THREE.BoxGeometry(0.55, 0.05, 0.36), M.cloth('raphia'), { y: 0.05, x: 0.35, z: 0.25, ry: 0.4 }));
    return g;
  },
  we() {
    const p = [...standRod(0.72)], D = 0x3a2416;
    p.push(part(new THREE.SphereGeometry(0.2, 16, 12), D, { y: 1.0, sx: 0.9, sy: 1.1, sz: 0.62 }, 0.05));
    p.push(part(new THREE.SphereGeometry(0.15, 12, 8), D, { y: 1.13, z: 0.04, sy: 0.6, sz: 0.7 }, 0.05));
    for (const s of [-1, 1]) {
      p.push(part(new THREE.CylinderGeometry(0.042, 0.048, 0.14, 12), 0x2a180c, { x: s * 0.085, y: 1.05, z: 0.14, rx: Math.PI / 2 }, 0.03));
      p.push(part(new THREE.TorusGeometry(0.04, 0.01, 6, 12), 0xf3efe2, { x: s * 0.085, y: 1.05, z: 0.21 }, 0), part(new THREE.CircleGeometry(0.03, 10), 0x050302, { x: s * 0.085, y: 1.05, z: 0.212 }, 0));
      p.push(part(new THREE.ConeGeometry(0.045, 0.26, 8), 0xe9dcc0, { x: s * 0.2, y: 1.28, z: -0.02, rz: -s * 0.55 }, 0.05));
      for (let k = 0; k < 3; k++) p.push(part(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 6), 0xc8963a, { x: s * (0.12 + k * 0.025), y: 0.93 - k * 0.03, z: 0.13, rx: Math.PI / 2 }, 0));
      p.push(part(new THREE.BoxGeometry(0.06, 0.3, 0.02), 0xb8322a, { x: s * 0.2, y: 0.88, z: -0.06, rz: s * 0.2 }, 0.05));
    }
    p.push(part(new THREE.ConeGeometry(0.06, 0.12, 6), D, { y: 0.98, z: 0.16, rx: Math.PI / 2 }, 0.03));
    p.push(part(new THREE.BoxGeometry(0.2, 0.08, 0.07), 0x4a0c08, { y: 0.86, z: 0.12 }, 0.03));
    for (let i = 0; i < 7; i++) { p.push(part(new THREE.ConeGeometry(0.011, 0.04, 4), 0xf8f4e6, { x: -0.075 + i * 0.025, y: 0.88, z: 0.16, rx: Math.PI }, 0)); p.push(part(new THREE.ConeGeometry(0.011, 0.035, 4), 0xf8f4e6, { x: -0.075 + i * 0.025, y: 0.835, z: 0.16 }, 0)); }
    for (let i = 0; i < 5; i++) p.push(part(new THREE.SphereGeometry(0.025, 8, 6), 0xd4a63a, { x: -0.1 + i * 0.05, y: 0.76, z: 0.1 }, 0));
    for (let i = 0; i < 34; i++) { const a = (i / 33 - 0.5) * 3.2; p.push(part(new THREE.ConeGeometry(0.01, 0.34, 3), i % 2 ? 0xa88a54 : 0x7a5a30, { x: Math.sin(a) * 0.19, y: 0.72, z: Math.cos(a) * 0.08 - 0.02, rx: Math.PI }, 0.1)); }
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 1.6; p.push(part(new THREE.ConeGeometry(0.025, 0.34, 4), [0xf3efe2, 0xb8322a, 0x1a1410][i % 3], { x: Math.sin(a) * 0.15, y: 1.42 + Math.cos(a) * 0.04, z: -0.05, rz: -a * 0.6, sz: 0.3 }, 0.03)); }
    return vcMesh(p, M.vcGloss());
  },
  tambour() {
    const p = [], W = 0x6a4224;
    p.push(part(new THREE.CylinderGeometry(0.24, 0.24, 1.3, 18), W, { y: 0.55, rz: Math.PI / 2 }, 0.04));
    p.push(part(new THREE.CylinderGeometry(0.245, 0.245, 0.02, 18), 0x3a2414, { x: 0.66, y: 0.55, rz: Math.PI / 2 }, 0), part(new THREE.CylinderGeometry(0.245, 0.245, 0.02, 18), 0x3a2414, { x: -0.66, y: 0.55, rz: Math.PI / 2 }, 0));
    p.push(part(new THREE.BoxGeometry(0.9, 0.03, 0.05), 0x0a0604, { y: 0.785 }, 0), part(new THREE.CylinderGeometry(0.045, 0.045, 0.031, 10), 0x0a0604, { x: 0.45, y: 0.785 }, 0), part(new THREE.CylinderGeometry(0.045, 0.045, 0.031, 10), 0x0a0604, { x: -0.45, y: 0.785 }, 0));
    for (const x of [-0.56, -0.5, 0.5, 0.56]) p.push(part(new THREE.TorusGeometry(0.243, 0.012, 6, 18), 0x3a2414, { x, y: 0.55, ry: Math.PI / 2 }, 0));
    for (let i = 0; i < 10; i++) p.push(part(new THREE.BoxGeometry(0.04, 0.04, 0.02), 0x3a2414, { x: -0.36 + i * 0.08, y: 0.55, z: 0.24, rz: Math.PI / 4 }, 0));
    for (const x of [-0.42, 0.42]) { p.push(part(new THREE.CylinderGeometry(0.04, 0.05, 0.36, 6), 0x4a2e18, { x, y: 0.18 })); p.push(part(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 6), 0x4a2e18, { x, y: 0.4, z: 0.12, rx: 0.6 })); p.push(part(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 6), 0x4a2e18, { x, y: 0.4, z: -0.12, rx: -0.6 })); }
    for (const s of [-1, 1]) p.push(part(new THREE.CylinderGeometry(0.016, 0.022, 0.5, 6), 0xc8a070, { x: s * 0.15, y: 0.82, z: 0.12 * s, rz: Math.PI / 2, ry: 0.5 * s }));
    return vcMesh(p);
  },
  corne() {
    const p = [], I = 0xefe2c2, pts = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16, a = t * 1.5; pts.push(new THREE.Vector3(0.62 * Math.sin(a) - 0.36, 0.55 + 0.62 * (1 - Math.cos(a)), 0)); }
    for (let i = 0; i < 16; i++) p.push(segment(pts[i], pts[i + 1], 0.018 + i / 16 * 0.075, 0.018 + (i + 1) / 16 * 0.075, I, 12));
    const end = pts[16], dir = new THREE.Vector3().subVectors(pts[16], pts[15]).normalize();
    const disc = new THREE.CircleGeometry(0.085, 14); disc.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir)); disc.translate(end.x + dir.x * 0.002, end.y + dir.y * 0.002, 0); p.push(part(disc, 0x2a1a0c, {}, 0));
    p.push(part(new THREE.BoxGeometry(0.05, 0.02, 0.035), 0x1a0e06, { x: pts[3].x + 0.01, y: pts[3].y + 0.02, z: 0.02, rz: 0.2 }, 0));
    [5, 9, 13].forEach(i => { const tor = new THREE.TorusGeometry(0.018 + i / 16 * 0.075 + 0.006, 0.008, 6, 14); const d2 = new THREE.Vector3().subVectors(pts[i + 1], pts[i]).normalize(); tor.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d2)); tor.translate(pts[i].x, pts[i].y, 0); p.push(part(tor, 0x5a2e12, {}, 0)); });
    for (const x of [-0.2, 0.15]) { p.push(part(new THREE.CylinderGeometry(0.02, 0.025, x < 0 ? 0.6 : 0.65, 6), 0x4a2e18, { x, y: x < 0 ? 0.3 : 0.33 })); }
    p.push(part(new THREE.BoxGeometry(0.6, 0.04, 0.25), 0x4a2e18, { y: 0.02 }));
    return vcMesh(p);
  },
};
const ECHELLE_OBJET = { bia: 1.62 }; // modèles à taille réelle, agrandis à l'échelle des socles du jeu
/** Les tissus des modèles reçoivent les textures du jeu (matière « toile_… ») */
function habiller(o) { o?.traverse(m => { if (m.isMesh && m.material.name.startsWith('toile_')) m.material = M.cloth(m.material.name.slice(6)); }); return o; }
export function buildObjectModel(id) {
  const glb = ECHELLE_OBJET[id] ? objetModele(id, ECHELLE_OBJET[id]) : habiller(objetModele('objets:' + OBJECTS[id].model, 1)); if (glb) return glb;
  const def = OBJECTS[id]; const g = OBJECT_MODELS[def.model] ? OBJECT_MODELS[def.model]() : null;
  if (g) return g;
  // Ressource de remplacement : jamais d'objet essentiel invisible
  const fb = new THREE.Group(); fb.add(mk(new THREE.IcosahedronGeometry(0.4, 1), M.gold(), { y: 0.6 })); return fb;
}
export function buildTrophy() {
  const glb = objetModele('objets:trophee', 1); if (glb) return glb;
  const g = new THREE.Group(), G = M.gold();
  const prof = [[0, 0], [0.32, 0], [0.32, 0.06], [0.12, 0.12], [0.08, 0.35], [0.06, 0.5], [0.1, 0.56], [0.36, 0.72], [0.44, 1.05], [0.42, 1.1], [0.36, 0.78], [0, 0.66]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mk(new THREE.LatheGeometry(prof, 32), G));
  for (const s of [-1, 1]) g.add(mk(new THREE.TorusGeometry(0.17, 0.03, 8, 20, Math.PI * 1.2), G, { x: s * 0.44, y: 0.85, rz: s > 0 ? -Math.PI * 0.6 : Math.PI * 0.4 }));
  g.add(mk(new THREE.BoxGeometry(0.5, 0.14, 0.5), M.darkWood(), { y: -0.07 }));
  g.add(mk(new THREE.OctahedronGeometry(0.1), M.cloth('kita'), { y: 0.88, z: 0.4, sz: 0.3 }));
  return g;
}

/* ---------- Aides DOM (sélecteurs, échappement HTML) ---------- */
export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
