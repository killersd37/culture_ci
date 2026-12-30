import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ALL_OBJECT_IDS, GRIOTS, I18N, IS_TOUCH, OBJECTS, WORLDS } from './10-config-data.js';
import { ITEMS } from '../data/a-story.js';
import { MG_INFO } from '../data/d-minigames.js';
import { $, $$, GameState, TUNICS, buildObjectModel, clamp, esc, fmt, hex, lerp } from './20-core.js';

/* =====================================================================
   Prévisualisation 3D partagée : portrait des Griots, objets découverts,
   icônes de la Besace, trophée
   ===================================================================== */
export class Preview {
  constructor() {
    this.canvas = document.getElementById('preview'); this.renderer = null; this.obj = null; this.hum = null; this.active = false; this.mode = 'object'; this.t = 0;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
    const key = new THREE.DirectionalLight(0xfff0d0, 3.2); key.position.set(2, 4, 3); const rim = new THREE.DirectionalLight(0xffc060, 2.2); rim.position.set(-3, 2, -2);
    this.scene.add(new THREE.HemisphereLight(0xfff4e0, 0x4a3020, 1.3), key, rim); this.keyLight = key;
  }
  ensure() {
    if (this.renderer) return true;
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.setClearColor(0x000000, 0);
      const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.6; pm.dispose();
      return true;
    } catch (e) { console.warn('Prévisualisation indisponible', e); return false; }
  }
  clearObj() {
    if (this.obj) { this.obj.removeFromParent(); this.obj.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    if (this.hum) this.hum.dispose();
    this.obj = null; this.hum = null;
  }
  frame(obj, mode) {
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    if (mode === 'lineup') { this.camera.fov = 30; const t = Math.tan(THREE.MathUtils.degToRad(15)), d = Math.max(s.x / 2 / (t * Math.max(0.6, this.camera.aspect)), s.y / 2 / t) * 1.08 + s.z; this.camera.position.set(c.x, c.y + s.y * 0.15, c.z + d); this.camera.lookAt(c.x, c.y, c.z); }
    else if (mode === 'portrait') { this.camera.fov = 26; this.camera.position.set(0.55, 1.62, 2.6); this.camera.lookAt(0, 1.42, 0); }
    else { const m = Math.max(s.x, s.y * 1.05, s.z); const d = m / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov = 30) / 2)) * 1.25; this.camera.position.set(c.x + d * 0.2, c.y + m * 0.18, c.z + d); this.camera.lookAt(c); }
    this.camera.updateProjectionMatrix();
  }
  show(container, obj, mode = 'object', hum = null) {
    if (!this.ensure()) return;
    this.clearObj(); this.obj = obj; this.hum = hum; this.mode = mode; this.scene.add(obj);
    container.appendChild(this.canvas); this.canvas.style.display = 'block'; this.container = container;
    this.resize(); this.frame(obj, mode); this.active = true; this.t = 0;
  }
  resize() {
    if (!this.renderer || !this.container) return;
    const w = this.container.clientWidth || 300, h = this.container.clientHeight || 300;
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  /** Inspection 3D : glisser pour tourner, molette / pincement pour zoomer */
  enableInspect(el) {
    const box = new THREE.Box3().setFromObject(this.obj), c = box.getCenter(new THREE.Vector3());
    this.insp = { vy: this.obj.rotation.y, vx: 0, zoom: 1, base: this.camera.position.clone(), target: c, drag: false, auto: true };
    const I = this.insp, pts = new Map(); let lastD = 0;
    const down = e => { pts.set(e.pointerId, [e.clientX, e.clientY]); I.drag = true; I.auto = false; el.setPointerCapture && el.setPointerCapture(e.pointerId); };
    const move = e => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); pts.set(e.pointerId, [e.clientX, e.clientY]); const [c2, d2] = [...pts.values()]; const d1 = Math.hypot(c2[0] - d2[0], c2[1] - d2[1]); this.zoomBy(d0 / Math.max(1, d1)); return; }
      I.vy += (e.clientX - p[0]) * 0.012; I.vx = clamp(I.vx + (e.clientY - p[1]) * 0.008, -0.9, 0.9); pts.set(e.pointerId, [e.clientX, e.clientY]);
    };
    const up = e => { pts.delete(e.pointerId); if (!pts.size) I.drag = false; };
    const wheel = e => { e.preventDefault(); this.zoomBy(e.deltaY > 0 ? 1.1 : 0.9); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false });
    el.style.touchAction = 'none';
    this.inspOff = () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); };
  }
  zoomBy(k) { if (this.insp) this.insp.zoom = clamp(this.insp.zoom * k, 0.35, 1.6); }
  resetView() { if (this.insp) { this.insp.vy = 0; this.insp.vx = 0; this.insp.zoom = 1; } }
  hide() { if (this.inspOff) { this.inspOff(); this.inspOff = null; } this.insp = null; this.active = false; this.canvas.style.display = 'none'; document.body.appendChild(this.canvas); this.clearObj(); this.container = null; }
  update(dt) {
    if (!this.active || !this.obj) return; this.t += dt;
    if (this.mode === 'object' || this.mode === 'trophy' || (this.mode === 'lineup' && false)) this.obj.rotation.y += dt * 0.7;
    if (this.mode === 'inspect' && this.insp) {
      const I = this.insp; if (!I.drag) I.vy += dt * (I.auto ? 0.35 : 0);
      this.obj.rotation.y = lerp(this.obj.rotation.y, I.vy, 1 - Math.exp(-dt * 10)); this.obj.rotation.x = lerp(this.obj.rotation.x, I.vx, 1 - Math.exp(-dt * 10));
      const z = I.zoom; this.camera.position.lerpVectors(I.target, I.base, z); this.camera.lookAt(I.target);
    }
    if (this.hum) this.hum.update(dt, { talk: true });
    this.renderer.render(this.scene, this.camera);
  }
  snapshot(build, mode = 'object', size = 256) {
    if (!this.ensure()) return '';
    const wasActive = this.active, prev = this.obj, prevHum = this.hum; if (prev) prev.visible = false;
    const obj = build(); obj.rotation.y = -0.5; this.scene.add(obj); this.frame(obj, mode);
    this.renderer.setPixelRatio(1); this.renderer.setSize(size, size, false); this.camera.aspect = 1; this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera); const url = this.canvas.toDataURL('image/png');
    obj.removeFromParent(); obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    if (prev) { prev.visible = true; this.frame(prev, this.mode); }
    if (wasActive) this.resize();
    this.obj = prev; this.hum = prevHum; return url;
  }
}

/* =====================================================================
   14. INTERFACE UTILISATEUR
   ===================================================================== */
export const LOCK_SVG = '<svg viewBox="0 0 24 24" fill="#c9b48a"><path d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V7a3 3 0 0 0-6 0z"/></svg>';

function worldArt(i) {
  const w = WORLDS[i], E = w.env, sky = hex(E.skyTop), hor = hex(E.skyHorizon), g1 = hex(E.grass[0]), g2 = hex(E.grass[2]), gr = hex(E.ground);
  const hut = (x, y, s, c = '#b8743a', r = '#a88a4a') => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-10" y="-14" width="20" height="14" fill="${c}"/><path d="M-15 -13 L0 -30 L15 -13Z" fill="${r}"/><rect x="-3" y="-9" width="6" height="9" fill="#2a1a0e"/></g>`;
  const tree = (x, y, s, c = g2) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-2" y="-16" width="4" height="16" fill="#5a3a22"/><circle cx="0" cy="-22" r="12" fill="${c}"/><circle cx="-8" cy="-17" r="8" fill="${g1}"/></g>`;
  const palm = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 Q3 -20 6 -40" stroke="#6a5036" stroke-width="3" fill="none"/><path d="M6 -40 Q-10 -44 -20 -34 M6 -40 Q20 -46 30 -34 M6 -40 Q0 -54 -8 -56 M6 -40 Q16 -54 24 -52" stroke="${g2}" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
  let fg = '';
  if (w.id === 'akan') fg = `<rect x="70" y="58" width="100" height="40" fill="#d8a468"/><path d="M62 60 L120 32 L178 60Z" fill="#6e3e1e"/><rect x="104" y="30" width="32" height="30" fill="#c8884e"/><path d="M98 32 L120 12 L142 32Z" fill="#6e3e1e"/><circle cx="120" cy="10" r="4" fill="#f0b938"/>${[80, 95, 110, 125, 140, 155].map(x => `<rect x="${x}" y="62" width="5" height="34" fill="#f2e2c2"/>`).join('')}<rect x="112" y="70" width="16" height="28" fill="#3a1d0c"/>${palm(30, 112, 1)}${palm(215, 115, 0.9)}`;
  if (w.id === 'gour') fg = `${hut(60, 110, 1.4, '#bf7440', '#b39a5a')}${hut(110, 104, 1.1, '#bf7440', '#b39a5a')}${hut(185, 112, 1.5, '#bf7440', '#b39a5a')}<g transform="translate(150 70)"><rect x="-9" y="-30" width="18" height="40" fill="#8d7c6a"/><path d="M-9 -28 L-26 -44 M9 -28 L26 -46 M0 -30 L0 -50" stroke="#857565" stroke-width="6"/><circle cx="-26" cy="-48" r="8" fill="${g2}"/><circle cx="26" cy="-50" r="8" fill="${g2}"/><circle cx="0" cy="-54" r="8" fill="${g2}"/></g>${tree(225, 100, 0.8)}`;
  if (w.id === 'mande') fg = `<path d="M0 90 L60 30 L95 62 L140 12 L200 70 L240 40 L240 120 L0 120Z" fill="#4e7a34"/><path d="M128 28 L140 12 L152 26 L146 30Z" fill="#e9eee9"/><path d="M0 104 Q60 92 120 100 T240 98 L240 110 Q120 116 0 112Z" fill="#3f8ec4"/>${hut(50, 96, 1.0, '#a86e42', '#9e8a4e')}${hut(84, 92, 0.8, '#a86e42', '#9e8a4e')}${palm(190, 100, 0.9)}`;
  if (w.id === 'krou') fg = `${tree(20, 110, 1.6)}${tree(60, 100, 1.2, g1)}${tree(205, 112, 1.7)}${tree(170, 96, 1.1)}<path d="M0 112 Q60 104 120 110 T240 106 L240 120 L0 120Z" fill="#3f8c96"/>${hut(118, 100, 1.2, '#8a5a34', '#6e6230')}`;
  return `<svg viewBox="0 0 240 120" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sk${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="${hor}"/></linearGradient></defs><rect width="240" height="120" fill="url(#sk${i})"/><circle cx="200" cy="28" r="12" fill="#fff3c4" opacity=".9"/><path d="M0 96 Q60 80 120 92 T240 88 L240 120 L0 120Z" fill="${gr}"/>${fg}</svg>`;
}

// Carte stylisée de la Côte d'Ivoire (limites culturelles indicatives)
const CI_REGIONS = {
  gour: { pts: '150,28 190,30 240,20 300,35 330,60 345,110 343,140 260,150 180,145 150,120', lab: [255, 88], col: '#c8742e' },
  mande: { pts: '70,40 130,25 150,28 150,120 180,145 190,200 185,250 120,252 55,200 25,160 40,110 55,80', lab: [108, 150], col: '#5f9a3a' },
  akan: { pts: '180,145 260,150 343,140 340,170 350,230 345,290 360,330 300,345 240,350 232,292 185,250 190,200', lab: [278, 240], col: '#e0a22a' },
  krou: { pts: '55,200 120,252 185,250 232,292 240,350 180,360 120,375 75,385 70,340 50,300 35,250', lab: [140, 318], col: '#2f7a3a' },
};

/** Trajet doré bordé de brun, puis destination : communs à la petite carte et au plan du village */
function traceTrajet(g, P, l) { if (P.length < 2) return; g.save(); g.lineCap = g.lineJoin = 'round'; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = '#3a1d06'; g.lineWidth = l + 7; g.stroke(); g.strokeStyle = '#ffd34d'; g.lineWidth = l; g.stroke(); g.restore(); }
function traceBut(g, x, y, r) { for (const [k, c] of [[1.25, '#3a1d06'], [1, '#fff'], [0.72, '#d8401f'], [0.28, '#fff']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fill(); } }
export class UI {
  constructor(game) {
    this.g = game; this.overlays = []; this.typing = null; this.iconCache = {}; this.invSel = null; this.mapTab = 'country';
    document.documentElement.classList.toggle('touch', IS_TOUCH); document.body.classList.toggle('touch', IS_TOUCH);
    this.applyLang();
  }
  get S() { return this.g.state; }
  t(k, o) { const L = I18N[this.S.settings.lang] || I18N.fr; return o ? fmt(L[k] ?? I18N.fr[k] ?? k, o) : (L[k] ?? I18N.fr[k] ?? k); }
  applyLang() {
    document.documentElement.lang = this.S.settings.lang;
    $$('[data-i18n]').forEach(el => { el.textContent = this.t(el.dataset.i18n); });
    $('#keys-help').innerHTML = this.t('keys');
    this.updateBalafonBtns(); this.updateHUD();
  }
  // ---------- Écrans ----------
  showScreen(id) { ['scr-home', 'scr-hub', 'scr-worlds', 'scr-slots', 'hud', 'scr-loading'].forEach(s => $('#' + s).classList.toggle('show', s === id)); this.screen = id; }
  openOverlay(id) { if (!this.overlays.includes(id)) this.overlays.push(id); $('#scr-' + id).classList.add('show'); this.g.onOverlayChange(); }
  closeOverlay(id) {
    id = id || this.overlays[this.overlays.length - 1]; if (!id) return;
    $('#scr-' + id).classList.remove('show'); this.overlays = this.overlays.filter(o => o !== id);
    const PV = ['dialog', 'discovery', 'end', 'artifact', 'story', 'mg'];
    if (PV.includes(id) || (id === 'inventory' && !this.overlays.includes('discovery'))) { if (!this.overlays.some(o => PV.includes(o))) this.g.preview.hide(); }
    this.g.onOverlayChange();
  }
  closeAll() { [...this.overlays].forEach(o => this.closeOverlay(o)); }
  top() { return this.overlays[this.overlays.length - 1]; }
  toast(html, gold = false, ms = 3600) {
    const el = document.createElement('div'); el.className = 'toast' + (gold ? ' gold' : ''); el.innerHTML = html; $('#toasts').appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 450); }, ms);
    while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
    return el;
  }
  loading(p, msg) { $('#loadfill').style.width = Math.round(p * 100) + '%'; if (msg) $('#loadmsg').textContent = msg; }
  // ---------- Accueil ----------
  updateHome() { $('#btn-continue').disabled = !GameState.readSlot(this.S.meta().last || 0); $('#home-music').classList.toggle('off', !this.S.settings.musicOn); }
  updateBalafonBtns() {
    const on = this.S.settings.balafonOn;
    ['#home-balafon', '#hud-balafon'].forEach(s => { const b = $(s); if (b) { b.classList.toggle('off', !on); b.title = this.t(on ? 'balafonOn' : 'balafonOff'); } });
    const l = $('#hud-balafon-lbl'); if (l) l.textContent = this.t(on ? 'balafonOn' : 'balafonOff');
  }
  // ---------- Sélection des mondes ----------
  renderWorldCards() {
    $('#world-cards').innerHTML = WORLDS.map((w, i) => {
      const open = this.S.isWorldUnlocked(i), n = this.S.worldCount(i);
      return `<div class="card ${open ? '' : 'locked'}"><div class="art">${worldArt(i)}</div><div class="emblem">${open ? w.emblem : '🔒'}</div>
      <div class="body"><h3>${esc(w.name)}</h3><div class="reg">(${esc(w.region)})</div><p>${esc(w.short)}</p>
      <div class="prog">${this.t('collected', { n })}</div>
      ${open ? `<button class="btn" data-act="explore" data-world="${i}">${this.t('explore')} ›</button>` : `<div class="lockmsg">${esc(this.t('unlockCond', { w: WORLDS[i - 1].name }))}</div><button class="btn dark" data-act="explore" data-world="${i}">🔒 ${this.t('locked')}</button>`}</div></div>`;
    }).join('');
  }
  // ---------- HUD ----------
  updateHUD() {
    const S = this.S; if (!$('#hud-level')) return;
    const L = S.levelInfo();
    $('#hud-level').textContent = `${this.t('level', { n: L.level })} · ${L.title}`;
    $('#hud-xp').style.width = (L.max ? 100 : L.into / L.span * 100) + '%'; $('#hud-xptxt').textContent = L.max ? `${S.xp} XP` : `${L.into} / ${L.span} XP`;
    $('#hud-count').textContent = `${S.collected.size} / 16`;
    if (this.g.world) { $('#world-name').textContent = `${this.g.world.def.name} · ${this.g.world.def.region}`; this.updateMission(); }
  }
  setPrompt(rec) {
    const el = $('#prompt'), act = $('#btn-act');
    if (!rec) { el.classList.remove('show'); act.classList.remove('show'); this.promptRec = null; return; }
    if (this.promptRec === rec && rec.kind !== 'object' && rec.kind !== 'vitrine') return;
    let text, info = false;
    switch (rec.kind) {
      case 'griot': text = this.t('listen'); break;
      case 'npc': text = `${this.t('talk')} — ${rec.def.name}`; break;
      case 'station': text = `${this.t('play2')} — ${MG_INFO[rec.def.game].name}`; break;
      case 'plaque': text = this.t('read'); break;
      case 'item': text = `${this.t('pick')} — ${ITEMS[rec.id].name}`; break;
      case 'vitrine': if (rec.got) text = `${this.t('view')} — ${rec.def.name}`; else { info = true; text = 'VITRINE VIDE — objet à découvrir'; } break;
      case 'lectern': text = `${this.t('consult')} — ${rec.def.name}`; break;
      case 'exit': text = this.t('exitMuseum'); break;
      case 'case': text = this.S.settings.lang === 'en' ? 'ENTER THE HOUSE' : 'ENTRER DANS LA CASE'; break;
      default:
        if (rec.status === 'unlocked') text = this.t('examine');
        else { info = true; text = rec.def.mission ? this.t('sealedMission') : this.t('sealed', { g: GRIOTS[rec.def.griot].name }); }
    }
    $('#prompt-text').textContent = text; el.classList.toggle('info', info); el.classList.add('show'); act.classList.add('show'); this.promptRec = rec;
  }
  drawMinimap(world, player, yaw) {
    const c = $('#minimap'), g = c.getContext('2d'), S = c.width, R = S / 2, span = 34, sc = S / (span * 2);
    g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(R, R, R, 0, 7); g.clip();
    g.fillStyle = '#3b5a2a'; g.fillRect(0, 0, S, S);
    g.translate(R, R); g.rotate(yaw); g.scale(sc / world.mapScale, sc / world.mapScale);
    g.drawImage(world.mapCanvas, -(player.pos.x + 60) * world.mapScale, -(player.pos.z + 60) * world.mapScale);
    g.restore();
    const toScreen = (x, z) => { const dx = x - player.pos.x, dz = z - player.pos.z, cs = Math.cos(yaw), sn = Math.sin(yaw); const rx = dx * cs - dz * sn, rz = dx * sn + dz * cs; let px = rx * sc, pz = rz * sc; const d = Math.hypot(px, pz), edge = false; if (d > R - 14) { px *= (R - 14) / d; pz *= (R - 14) / d; return [R + px, R + pz, true]; } return [R + px, R + pz, edge]; };
    // GPS : trajet et destination ; les autres repères n'apparaissent qu'à portée, jamais au bord
    const but = this.g.trajetCarte?.(), estBut = q => but && Math.hypot(q.x - but.x, q.z - but.z) < 0.5;
    if (but?.pts) traceTrajet(g, but.pts.map((q, i) => { const dx = (i ? q.x : player.pos.x) - player.pos.x, dz = (i ? q.z : player.pos.z) - player.pos.z, cs = Math.cos(yaw), sn = Math.sin(yaw); return [R + (dx * cs - dz * sn) * sc, R + (dx * sn + dz * cs) * sc]; }), 11);
    for (const gr of world.griots) { if (this.S.heard.has(gr.id)) continue; const [x, y, e] = toScreen(gr.pos.x, gr.pos.z); if (e || estBut(gr.pos)) continue; g.fillStyle = '#3a1d06'; g.beginPath(); g.arc(x, y, e ? 9 : 11, 0, 7); g.fill(); g.fillStyle = '#f5c760'; g.beginPath(); g.arc(x, y, e ? 7 : 9, 0, 7); g.fill(); g.fillStyle = '#3a1d06'; g.font = 'bold 15px Nunito'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', x, y + 1); }
    for (const o of world.objects) { if (o.status !== 'unlocked') continue; const [x, y, e] = toScreen(o.pos.x, o.pos.z); if (e || estBut(o.pos)) continue; g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = '#fff3b0'; g.strokeStyle = '#8a4a0c'; g.lineWidth = 3; const s = e ? 7 : 9; g.fillRect(-s, -s, s * 2, s * 2); g.strokeRect(-s, -s, s * 2, s * 2); g.restore(); }
    const dot = (x0, z0, col, ch) => { const [x, y, e] = toScreen(x0, z0); if (e || estBut({ x: x0, z: z0 })) return; g.fillStyle = '#1e1610'; g.beginPath(); g.arc(x, y, e ? 8 : 10, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, y, e ? 6 : 8, 0, 7); g.fill(); if (ch) { g.fillStyle = '#1e1610'; g.font = 'bold 13px Nunito'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, x, y + 1); } };
    for (const n of world.npcs || []) if (n.marker.visible) dot(n.pos.x, n.pos.z, n.markKind === 'turnin' ? '#9fe07a' : '#bfe3ff', n.markKind === 'turnin' ? '?' : '!');
    for (const it of world.items || []) if (it.active) dot(it.pos.x, it.pos.z, '#ff9ad0', '●');
    for (const st of world.stations || []) dot(st.pos.x, st.pos.z, '#7fd0ff', '★');
    if (but) { const [x, y] = toScreen(but.x, but.z), m = Math.hypot(x - R, y - R), k = Math.min(1, (R - 26) / (m || 1)); traceBut(g, R + (x - R) * k, R + (y - R) * k, 17); }
    g.save(); g.translate(R, R); g.rotate(Math.PI - player.facing + yaw); g.fillStyle = '#fff'; g.strokeStyle = '#b84a27'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
    const n = $('#mm-north'), rr = c.clientWidth / 2 - 12; n.style.transform = `translate(${Math.sin(yaw) * rr}px, ${-Math.cos(yaw) * rr}px)`;
  }
  // ---------- Dialogue (effet machine à écrire) ----------
  typeText(text, onDone) {
    const el = $('#dlg-text'); if (this.typing) cancelAnimationFrame(this.typing.raf);
    const st = this.typing = { text, i: 0, t0: performance.now(), done: false, onDone };
    const step = () => {
      const n = Math.min(text.length, Math.floor((performance.now() - st.t0) / 22));
      if (n !== st.i) { if (Math.floor(n / 3) !== Math.floor(st.i / 3)) this.g.audio.play('type'); st.i = n; el.textContent = text.slice(0, n); }
      if (n >= text.length) { st.done = true; onDone && onDone(); return; }
      st.raf = requestAnimationFrame(step);
    };
    el.textContent = ''; step();
  }
  finishTyping() { const st = this.typing; if (!st || st.done) return false; cancelAnimationFrame(st.raf); st.done = true; $('#dlg-text').textContent = st.text; st.onDone && st.onDone(); return true; }
  // ---------- Découverte ----------
  renderDiscovery(def) {
    $('#disc-name').textContent = def.name; $('#disc-sub').textContent = def.sub;
    $('#disc-facts').innerHTML = [['origin', def.origin], ['func', def.func], ['imp', def.imp], ['more', def.text]].map(([k, v]) => `<div class="fact"><b>${this.t(k)}</b>${esc(v)}</div>`).join('');
    const instr = ['balafon', 'tambour', 'corne'].includes(def.model);
    $('#disc-hint').textContent = instr ? (this.S.settings.lang === 'en' ? 'Tap the instrument to hear it' : 'Touche l’instrument pour l’écouter') : (this.S.settings.lang === 'en' ? 'Rotating 3D model' : 'Modèle 3D en rotation');
    $('#disc-sparkles').innerHTML = Array.from({ length: 18 }, () => `<i style="left:${Math.random() * 100}%;bottom:${Math.random() * 30}%;animation-delay:${Math.random() * 2.4}s"></i>`).join('');
  }
  // ---------- 13. INVENTAIRE ----------
  icon(id) { return this.iconCache[id] ||= this.g.preview.snapshot(() => buildObjectModel(id)); }
  renderInventory() {
    const S = this.S, n = S.collected.size;
    $('#inv-bar').style.width = (n / 16 * 100) + '%'; $('#inv-count').textContent = `${n} / 16`;
    $('#inv-grid').innerHTML = ALL_OBJECT_IDS.map(id => {
      const o = OBJECTS[id], got = S.collected.has(id), sel = this.invSel === id ? ' sel' : '';
      return `<button class="slot${got ? ' got' : ' locked'}${sel}" data-act="inv-slot" data-id="${id}" title="${got ? esc(o.name) : this.t('unknown')}"><span class="wtag">${WORLDS[o.world].name.split(' ')[1]}</span>${got ? `<img alt="${esc(o.name)}" src="${this.icon(id)}">` : LOCK_SVG}</button>`;
    }).join('');
    this.renderInvDetail();
  }
  renderInvDetail() {
    const id = this.invSel || [...this.S.collected][0], d = $('#inv-detail');
    if (!id) { d.innerHTML = `<p style="text-align:center;opacity:.85;font-weight:700">${this.S.settings.lang === 'en' ? 'Your satchel is empty. Listen to the griots to reveal the objects!' : 'Ta Besace est vide. Écoute les Griots pour révéler les objets !'}</p>`; return; }
    const o = OBJECTS[id], got = this.S.collected.has(id);
    if (!got) { d.innerHTML = `<div style="align-self:center;width:90px;opacity:.7">${LOCK_SVG}</div><h3>${this.t('unknown')}</h3><div class="w">${esc(this.t('toFind', { w: WORLDS[o.world].name }))}</div>`; return; }
    d.innerHTML = `<img src="${this.icon(id)}" alt=""><h3>${esc(o.name)}</h3><div class="w">${esc(WORLDS[o.world].name)} · ${esc(o.sub)}</div><button class="btn dark" style="align-self:center;font-size:15px;padding:6px 14px" data-act="fiche" data-id="${id}">📜 ${this.S.fiches.has(id) ? 'Fiche complète' : 'Consulter la fiche complète'}</button>` +
      [['origin', o.origin], ['func', o.func], ['imp', o.imp], ['more', o.text]].map(([k, v]) => `<div class="fact"><b>${this.t(k)}</b>${esc(v)}</div>`).join('');
  }
  // ---------- Carte ----------
  renderMap() {
    const S = this.S, cur = this.g.world ? this.g.world.def.index : S.world;
    const regs = WORLDS.map((w, i) => { const R = CI_REGIONS[w.id], open = S.isWorldUnlocked(i), n = S.worldCount(i);
      return `<g class="region ${open ? '' : 'locked'}" data-act="travel" data-world="${i}"><polygon points="${R.pts}" fill="${R.col}" stroke="#3a1d06" stroke-width="3" stroke-linejoin="round"/>
      <text x="${R.lab[0]}" y="${R.lab[1]}" text-anchor="middle" font-family="Lilita One" font-size="17" fill="#fff" stroke="#3a1d06" stroke-width="3" paint-order="stroke">${esc(w.name.split(' ')[0])}</text>
      <text x="${R.lab[0]}" y="${R.lab[1] + 19}" text-anchor="middle" font-family="Lilita One" font-size="17" fill="#fff" stroke="#3a1d06" stroke-width="3" paint-order="stroke">${esc(w.name.split(' ').slice(1).join(' '))}</text>
      <text x="${R.lab[0]}" y="${R.lab[1] + 38}" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="13" fill="#fff3c4" stroke="#3a1d06" stroke-width="3" paint-order="stroke">${open ? n + ' / 4' : '🔒'}</text>
      ${i === cur ? `<circle cx="${R.lab[0]}" cy="${R.lab[1] - 26}" r="9" fill="#b84a27" stroke="#fff" stroke-width="3"><animate attributeName="r" values="7;11;7" dur="1.4s" repeatCount="indefinite"/></circle>` : ''}</g>`; }).join('');
    $('#map-country').innerHTML = `<svg viewBox="0 0 400 420"><path d="M0 395 Q200 360 400 340 L400 420 L0 420Z" fill="#7fb6c9"/><text x="250" y="400" font-family="Lilita One" font-size="14" fill="#2a5a6a" opacity=".8">Golfe de Guinée</text>${regs}
      <g transform="translate(370 40)"><circle r="18" fill="#f3e2b8" stroke="#8a5a1c" stroke-width="2"/><path d="M0 -15 L5 0 L0 15 L-5 0Z" fill="#b84a27"/><text y="-21" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="12" fill="#3a1d06">N</text></g>
      <text x="200" y="414" text-anchor="middle" font-family="Nunito" font-size="10" font-weight="700" fill="#3a1d06" opacity=".75">${S.settings.lang === 'en' ? 'Stylised map — cultural boundaries are indicative' : 'Carte stylisée — limites culturelles indicatives'}</text></svg>`;
    $('#map-side').innerHTML = WORLDS.map((w, i) => { const open = S.isWorldUnlocked(i);
      return `<div class="wrow ${i === cur ? 'cur' : ''}"><b>${w.emblem} ${esc(w.name)}</b><small>${esc(w.region)} — ${esc(w.peoples)}</small><small>${open ? this.t('collected', { n: S.worldCount(i) }) : '🔒 ' + esc(this.t('unlockCond', { w: WORLDS[Math.max(0, i - 1)].name }))}</small>
      ${i === cur && this.g.world ? `<small>Griots : ${w.griots.map(g => (S.heard.has(g.id) ? '✓ ' : '• ') + esc(g.name)).join(' · ')}</small>` : ''}</div>`; }).join('');
    this.setMapTab(this.mapTab);
  }
  setMapTab(tab) {
    this.mapTab = tab; $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === tab));
    $('#map-country').classList.toggle('hidden', tab !== 'country'); $('#map-local').classList.toggle('hidden', tab !== 'local');
    if (tab === 'local') this.drawLocalMap();
  }
  drawLocalMap() {
    const w = this.g.world; if (!w) return; const c = $('#localmap'), g = c.getContext('2d'), S = c.width, sc = S / 120;
    g.clearRect(0, 0, S, S); g.drawImage(w.mapCanvas, 0, 0, S, S);
    const X = x => (x + 60) * sc, Z = z => (z + 60) * sc;
    g.font = 'bold 20px Nunito'; g.textAlign = 'center';
    const label = (x, y, txt) => { g.lineWidth = 5; g.strokeStyle = 'rgba(30,22,16,.9)'; g.strokeText(txt, x, y); g.fillStyle = '#fff3c4'; g.fillText(txt, x, y); };
    for (const o of w.objects) { const x = X(o.pos.x), y = Z(o.pos.z); g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = o.status === 'collected' ? '#3fae4a' : o.status === 'unlocked' ? '#f5c760' : '#8a8070'; g.strokeStyle = '#2a1406'; g.lineWidth = 3; g.fillRect(-10, -10, 20, 20); g.strokeRect(-10, -10, 20, 20); g.restore(); label(x, y + 32, o.status === 'locked' ? '?' : o.def.name); }
    for (const gr of w.griots) { const x = X(gr.pos.x), y = Z(gr.pos.z), heard = this.S.heard.has(gr.id); g.fillStyle = '#2a1406'; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); g.fillStyle = heard ? '#c9b48a' : '#f5c760'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.fillStyle = '#2a1406'; g.fillText(heard ? '✓' : '!', x, y + 7); label(x, y - 22, gr.def.name); }
    const p = this.g.player.pos, but = this.g.trajetCarte?.(); if (but) { if (but.pts) traceTrajet(g, but.pts.map((q, i) => i ? [X(q.x), Z(q.z)] : [X(p.x), Z(p.z)]), 9); traceBut(g, X(but.x), Z(but.z), 17); }
    g.save(); g.translate(X(p.x), Z(p.z)); g.rotate(Math.PI - this.g.player.facing); g.fillStyle = '#fff'; g.strokeStyle = '#b84a27'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -18); g.lineTo(13, 14); g.lineTo(0, 7); g.lineTo(-13, 14); g.closePath(); g.fill(); g.stroke(); g.restore();
    const L = this.S.settings.lang === 'en';
    $('#map-side .legend')?.remove();
    $('#map-side').insertAdjacentHTML('afterbegin', `<div class="legend"><span><i style="background:#d8401f;border:2px solid #fff"></i>${L ? 'Where to go' : 'Où aller'}</span><span><i style="background:#f5c760"></i>${L ? 'Griot to hear' : 'Griot à écouter'}</span><span><i style="background:#f5c760;border-radius:2px"></i>${L ? 'Revealed object' : 'Objet révélé'}</span><span><i style="background:#8a8070;border-radius:2px"></i>${L ? 'Sealed' : 'Scellé'}</span><span><i style="background:#3fae4a;border-radius:2px"></i>${L ? 'Collected' : 'Collecté'}</span></div>`);
  }
  // ---------- Paramètres ----------
  renderSettings() {
    const s = this.S.settings, L = s.lang === 'en';
    const range = (k, label, min = 0, max = 1, step = 0.05) => `<div class="row"><label>${label}</label><input type="range" min="${min}" max="${max}" step="${step}" value="${s[k]}" data-set="${k}"></div>`;
    const sw = (k, label) => `<div class="row"><label>${label}</label><button class="switch ${s[k] ? 'on' : ''}" data-act="toggle-set" data-key="${k}" aria-label="${label}"></button></div>`;
    $('#settings-body').innerHTML =
      range('master', L ? 'Master volume' : 'Volume général') +
      sw('musicOn', L ? 'Music' : 'Musique') + range('music', L ? 'Music volume' : 'Volume de la musique') +
      range('sfx', L ? 'Game sounds' : 'Sons du jeu') +
      `<div class="row"><label id="bal-lbl">${this.t(s.balafonOn ? 'balafonOn' : 'balafonOff')}</label><button class="switch ${s.balafonOn ? 'on' : ''}" data-act="toggle-balafon"></button></div>` + range('balafon', L ? 'Balafon volume' : 'Volume du balafon') +
      range('camSens', L ? 'Camera sensitivity' : 'Sensibilité caméra', 0.3, 2.5, 0.1) +
      `<div class="row"><label>${L ? 'Graphics quality' : 'Qualité graphique'}</label><select data-set="quality">${['low', 'medium', 'high'].map(q => `<option value="${q}" ${s.quality === q ? 'selected' : ''}>${{ low: L ? 'Low' : 'Basse', medium: L ? 'Medium' : 'Moyenne', high: L ? 'High' : 'Haute' }[q]}</option>`).join('')}</select></div>` +
      `<div class="row"><label>${L ? 'Language' : 'Langue'}</label><select data-set="lang"><option value="fr" ${s.lang === 'fr' ? 'selected' : ''}>Français</option><option value="en" ${s.lang === 'en' ? 'selected' : ''}>English</option></select></div>` +
      `<div class="row"><label>${L ? 'Initiate’s tunic' : 'Tenue de l’Initié'}</label><div class="swatches">${Object.entries(TUNICS).map(([k, c]) => `<button class="swatch ${s.tunic === k ? 'on' : ''}" style="background:${c}" data-act="tunic" data-tunic="${k}" title="${k}"></button>`).join('')}</div></div>` +
      this.settingsV2() +
      `<p style="font-size:12.5px;opacity:.8">${L ? 'Vegetation density applies the next time a world loads. Stories are told in French.' : 'La densité de végétation s’applique au prochain chargement d’un monde.'}</p>` +
      `<button class="btn dark" data-act="reset">${L ? 'Reset progress' : 'Réinitialiser la progression'}</button>`;
  }
  renderAbout() {
    const L = this.S.settings.lang === 'en';
    $('#about-body').innerHTML = `
      <p><b>Le Voyage des Griots 3D</b> — ${L ? 'an educational 3D exploration game about the cultural heritage of Côte d’Ivoire.' : 'jeu éducatif d’exploration 3D consacré au patrimoine culturel de la Côte d’Ivoire.'}</p>
      <h3>${L ? 'Your quest' : 'Ta quête'}</h3>
      <ul><li>${L ? 'Explore four cultural areas: Akan, Gur, Mande and Kru.' : 'Explore quatre aires culturelles : akan, gour, mandé et krou.'}</li>
      <li>${L ? 'Listen to the 3 griots or elders of each world: each one reveals an object.' : 'Écoute les 3 Griots ou sages de chaque monde : chacun révèle un objet.'}</li>
      <li>${L ? 'Once the three have spoken, a fourth object appears.' : 'Quand les trois ont parlé, un quatrième objet se révèle.'}</li>
      <li>${L ? 'Collect the 4 objects of a world to open the next one — 16 in total.' : 'Rassemble les 4 objets d’un monde pour ouvrir le suivant — 16 au total.'}</li></ul>
      <h3>${L ? 'Controls' : 'Commandes'}</h3>
      <ul><li>${L ? 'Computer: WASD/ZQSD or arrows, Shift to run, Space to jump, E or Enter to interact, drag the mouse to turn the camera, wheel to zoom, click the ground to walk, Esc for the menu, B satchel, M map, C recenter.' : 'Ordinateur : ZQSD/WASD ou flèches, Maj pour courir, Espace pour sauter, E ou Entrée pour interagir, glisser la souris pour tourner la caméra, molette pour zoomer, clic sur le sol pour marcher, Échap pour le menu, B besace, M carte, C recentrer.'}</li>
      <li>${L ? 'Mobile: joystick, run and interact buttons, tap the ground to walk, swipe to turn the camera, pinch to zoom.' : 'Mobile : joystick, boutons courir et interagir, tape sur le sol pour marcher, glisse pour tourner la caméra, pince pour zoomer.'}</li></ul>
      <h3>${L ? 'About the cultural content' : 'À propos des contenus culturels'}</h3>
      <p>${L ? 'Texts are written with caution: uncertain terms are flagged and attributions are limited to well-documented facts. Griots and villagers are fictional characters. The four “worlds” are simplified cultural areas: in reality, peoples, languages and practices overlap and vary from one community to another. Content should be reviewed with heritage specialists and the communities concerned before educational use.' : 'Les textes sont rédigés avec prudence : les termes incertains sont signalés et les attributions se limitent à des faits documentés. Les Griots et villageois sont des personnages fictifs. Les quatre « mondes » sont des aires culturelles simplifiées : en réalité, peuples, langues et pratiques se côtoient et varient d’une communauté à l’autre. Une relecture par des spécialistes du patrimoine et par les communautés concernées est recommandée avant tout usage pédagogique.'}</p>
      ${this.docHTML()}
      <h3>${L ? 'Credits' : 'Crédits'}</h3>
      <p>${L ? '3D engine: Three.js (MIT licence). Fonts: Lilita One and Nunito (SIL Open Font Licence). All 3D models, textures, music and sounds are generated procedurally by the game.' : 'Moteur 3D : Three.js (licence MIT). Polices : Lilita One et Nunito (SIL Open Font Licence). Tous les modèles 3D, textures, musiques et sons sont générés de façon procédurale par le jeu.'}</p>`;
  }
  confirm(title, text, yesLabel, onYes) { $('#confirm-title').textContent = title; $('#confirm-text').textContent = text; $('#confirm-yes').textContent = yesLabel; this.onConfirm = onYes; this.openOverlay('confirm'); }
  renderEnd() {
    const L = this.S.settings.lang === 'en';
    $('#end-msg').textContent = this.S.questDone('final') ? 'La cérémonie de transmission est accomplie : tu es devenu passeur de mémoire. Tu peux continuer à explorer, terminer les missions et visiter le musée.' : (L ? 'You discovered 16 cultural objects and explored the 4 worlds!' : 'Tu as découvert 16 objets culturels et exploré les 4 mondes !');
    $('#end-sum').innerHTML = WORLDS.map((w, i) => `<div>✓ ${esc(w.name)} — ${this.S.worldCount(i)}/4</div>`).join('') + `<div style="grid-column:1/-1;border-color:var(--gold)">${this.t('level', { n: this.S.level })} · ${this.S.xp} XP · ${this.S.heard.size}/12 Griots · ${this.g.quests.counts().done} missions · ${Object.keys(this.S.achievements).length} succès</div>`;
    const cf = document.createElement('div'); cf.className = 'confetti'; cf.innerHTML = Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#D49A2A', '#B84A27', '#234E36', '#F9F5EB', '#f5c760'][i % 5]};animation-duration:${2.5 + Math.random() * 3}s;animation-delay:${Math.random() * 1.5}s"></i>`).join('');
    document.body.appendChild(cf); setTimeout(() => cf.remove(), 7000);
  }
}

