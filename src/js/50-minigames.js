import * as THREE from 'three';
import { OBJECTS } from './10-config-data.js';
import { PLAQUES } from '../data/a-story.js';
import { XP } from '../data/b-quests.js';
import { BALAFON_LEVELS, KORHOGO_LEVELS, KORHOGO_MOTIFS, KORHOGO_NOTE, LEVEL_NAMES, MASK_FEATURES, MASK_IDS, MASK_LEVELS, MASK_ORIGINS, MG_INFO, THREADS, WEAVING_LEVELS } from '../data/d-minigames.js';
import { $, $$, M, buildObjectModel, esc } from './20-core.js';
import { badgeTex } from './35-living.js';

/* =====================================================================
   MINI-JEUX CULTURELS — cadre commun (introduction, règles, niveaux,
   score, résultat, récompense, rejouer) + 4 activités
   ===================================================================== */
export const shuffle = (a, r = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const starsHtml = n => '★'.repeat(n) + '<span class="off">' + '★'.repeat(3 - n) + '</span>';
/** Ramène un modèle 3D à une taille donnée, posé sur y=0 et centré */
export function normalizeModel(obj, size = 1) {
  const box = new THREE.Box3().setFromObject(obj), s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = size / Math.max(s.x, s.y, s.z, 0.001), g = new THREE.Group(); obj.position.set(-c.x, -box.min.y, -c.z); g.add(obj); g.scale.setScalar(k); return g;
}

/** Classes de mini-jeux ajoutées par des modules chargés plus tard (ex. puzzle de Korhogo) */
export const MG_CLASSES = {};

export class MiniGames {
  constructor(game) { this.g = game; this.cur = null; this.id = null; this.variant = 'puzzle'; }
  get S() { return this.g.state; }
  body() { return $('#mg-body'); }
  rec(id = this.id) { return this.S.minigames[id] ||= { plays: 0, wins: 0, best: [0, 0, 0], stars: [0, 0, 0], won: [false, false, false] }; }
  unlocked(level) { return level === 0 || this.rec().won[level - 1]; }
  open(id) {
    this.id = id; const r = this.rec(); this.level = r.won[1] ? 2 : r.won[0] ? 1 : 0;
    this.renderIntro(); this.g.ui.openOverlay('mg');
  }
  header(sub) { const I = MG_INFO[this.id]; $('#mg-title').innerHTML = `${I.icon} ${esc(I.name)}`; $('#mg-sub').textContent = sub || ''; }
  renderIntro() {
    const I = MG_INFO[this.id], r = this.rec(); this.destroyCur(); this.header('Introduction');
    this.body().innerHTML = `<div class="mg-intro">
      <p class="mg-lead">${esc(I.intro)}</p>
      ${I.variants ? `<h3>Mode</h3><div class="mg-modes">${I.variants.map(([v, n]) => `<button class="${v === this.variant ? 'on' : ''}" data-act="mg-variant" data-v="${v}">${esc(n)}</button>`).join('')}</div>` : ''}
      <h3>Règles</h3><ol>${(I.variants && this.variant === 'motifs' ? I.rulesMotifs : I.rules).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <h3>Niveau</h3><div class="mg-levels">${LEVEL_NAMES.map((n, i) => `<button class="lvlbtn ${i === this.level ? 'on' : ''}" data-act="mg-level" data-level="${i}" ${this.unlocked(i) ? '' : 'disabled'}>
        <b>${n}</b><span class="st">${starsHtml(r.stars[i] || 0)}</span><small>${this.unlocked(i) ? (r.best[i] ? 'Record : ' + r.best[i] : 'Pas encore joué') : '🔒 Réussis le niveau précédent'}</small></button>`).join('')}</div>
      <div class="mg-actions"><button class="btn green" data-act="mg-start">Commencer ▶</button><button class="btn dark" data-act="mg-close">Quitter</button></div></div>`;
  }
  start(level = this.level) {
    if (!this.unlocked(level)) return; this.level = level; this.destroyCur();
    const G = { balafon: BalafonGame, korhogo: this.variant === 'motifs' ? KorhogoGame : MG_CLASSES.KorhogoPuzzle, masks: MasksGame, weaving: WeavingGame }[this.id] || MG_CLASSES[this.id];
    this.header(LEVEL_NAMES[level]); this.body().innerHTML = '';
    this.cur = new G(this, level); this.cur.mount(this.body());
  }
  finish(res) {
    const r = this.rec(), lv = this.level, first = res.success && !r.won[lv];
    r.plays++; if (res.success) { r.wins++; r.won[lv] = true; }
    r.best[lv] = Math.max(r.best[lv] || 0, res.score); r.stars[lv] = Math.max(r.stars[lv] || 0, res.stars);
    const xp = first ? XP.minigame[lv] : 0; if (xp) this.S.addXP(xp, 'minigame');
    this.S.save();
    this.header('Résultat');
    const I = MG_INFO[this.id];
    this.body().innerHTML = `<div class="mg-result ${res.success ? 'win' : 'lose'}">
      <div class="mg-badge">${res.success ? I.icon : '🔁'}</div>
      <h2>${res.success ? 'Réussi !' : 'Pas tout à fait…'}</h2>
      <div class="mg-stars">${starsHtml(res.stars)}</div>
      <p class="mg-score">Score : <b>${res.score}</b> / ${res.max} · Record : ${r.best[lv]}</p>
      ${res.detail ? `<p>${esc(res.detail)}</p>` : ''}
      ${xp ? `<p class="mg-xp">+${xp} XP (première réussite au niveau ${LEVEL_NAMES[lv].toLowerCase()})</p>` : ''}
      ${res.notes ? `<div class="mg-notes">${res.notes}</div>` : ''}
      <div class="mg-actions"><button class="btn" data-act="mg-retry">Rejouer</button>
      ${res.success && lv < 2 ? `<button class="btn green" data-act="mg-next">Niveau suivant</button>` : ''}
      <button class="btn dark" data-act="mg-close">Quitter</button></div></div>`;
    this.cur = null;
    this.g.audio.play(res.success ? 'victory' : 'deny');
    if (res.success) this.g.onMinigameWin(this.id, lv);
  }
  destroyCur() { if (this.cur && this.cur.destroy) this.cur.destroy(); this.cur = null; this.g.preview.hide(); }
  close() { this.destroyCur(); this.g.ui.closeOverlay('mg'); this.g.afterMinigame && this.g.afterMinigame(); }
  key(e) { if (this.cur && this.cur.onKey) this.cur.onKey(e); }
  update(dt) { if (this.cur && this.cur.update) this.cur.update(dt); }
}

/* ---------------- 4.1 Défi du balafon ---------------- */
export class BalafonGame {
  constructor(mg, level) { this.mg = mg; this.level = level; this.L = BALAFON_LEVELS[level]; this.round = 0; this.lives = this.L.lives; this.score = 0; this.max = 0; this.seq = []; this.input = []; this.phase = 'wait'; this.mistakes = 0; this.done = 0; this.timers = []; }
  get audio() { return this.mg.g.audio; }
  mount(el) {
    const n = this.L.bars;
    el.innerHTML = `<div class="mg-bal"><div class="mg-hud"><span id="bal-round"></span><span id="bal-lives"></span><span id="bal-score"></span></div>
      <p class="mg-status" id="bal-status">Prépare-toi…</p>
      <div class="bal-frame">${Array.from({ length: n }, (_, i) => `<button class="bal-bar" data-i="${i}" style="height:${150 - i * (60 / n)}px"><span>${i + 1}</span><i style="width:${46 - i * (14 / n)}px;height:${46 - i * (14 / n)}px"></i></button>`).join('')}</div>
      <p class="mg-hint">Touche les lames ou utilise les touches 1 à ${n}.</p></div>`;
    el.querySelectorAll('.bal-bar').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); this.press(+b.dataset.i); }));
    this.hud(); this.later(() => this.nextRound(), 800);
  }
  later(f, ms) { this.timers.push(setTimeout(f, ms)); }
  hud() { $('#bal-round').textContent = `Manche ${Math.max(1, this.round)} / ${this.L.rounds}`; $('#bal-lives').textContent = '❤'.repeat(Math.max(0, this.lives)) + '♡'.repeat(this.L.lives - Math.max(0, this.lives)); $('#bal-score').textContent = `Score ${this.score}`; }
  status(t) { const s = $('#bal-status'); if (s) s.textContent = t; }
  flash(i) { const b = this.mg.body().querySelectorAll('.bal-bar')[i]; if (!b) return; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 220); this.audio.note(i, 0.9); }
  nextRound() {
    this.round++; if (this.round > this.L.rounds) return this.end();
    const len = this.L.start + this.round - 1;
    while (this.seq.length < len) this.seq.push(Math.floor(Math.random() * this.L.bars));
    this.max += len * (this.level + 1) * 10; this.hud(); this.playSeq();
  }
  playSeq() {
    this.phase = 'listen'; this.input = []; this.status('Écoute le maître…');
    this.seq.forEach((n, k) => this.later(() => this.flash(n), 400 + k * this.L.tempo));
    this.later(() => { this.phase = 'input'; this.status('À toi ! Reproduis la séquence.'); }, 400 + this.seq.length * this.L.tempo);
  }
  press(i) {
    if (this.phase !== 'input') return; this.flash(i);
    if (i !== this.seq[this.input.length]) {
      this.lives--; this.mistakes++; this.audio.play('deny'); this.hud(); this.phase = 'wait';
      if (this.lives <= 0) { this.status('Oh non… plus de vies.'); this.later(() => this.end(), 900); }
      else { this.status('Ce n\'était pas la bonne lame. Écoute encore…'); this.later(() => this.playSeq(), 1100); }
      return;
    }
    this.input.push(i);
    if (this.input.length === this.seq.length) { this.score += this.seq.length * (this.level + 1) * 10; this.done++; this.phase = 'wait'; this.status('Bravo !'); this.hud(); this.later(() => this.nextRound(), 900); }
  }
  end() {
    const ok = this.done >= this.L.need, stars = ok ? (this.done === this.L.rounds ? (this.mistakes === 0 ? 3 : 2) : 1) : 0;
    this.mg.finish({ score: this.score, max: this.max, success: ok, stars, detail: `Manches réussies : ${this.done} / ${this.L.rounds} (objectif : ${this.L.need}).`,
      notes: `<p>${esc("De nombreux balafons sont accordés sur des gammes de cinq notes, dites pentatoniques. Le défi utilise une gamme de ce type.")}</p><p class="src">Référence : UNESCO, pratiques liées au balafon des communautés sénoufo (2012, élargie en 2024).</p>` });
  }
  onKey(e) { const n = parseInt(e.key, 10); if (n >= 1 && n <= this.L.bars) this.press(n - 1); }
  destroy() { this.timers.forEach(clearTimeout); this.timers = []; }
}

/* ---------------- 4.2 L'art de Korhogo ---------------- */
export function drawMotif(g, id, x, y, s, ink = '#2a1a0c') {
  g.save(); g.translate(x + s / 2, y + s / 2); g.scale(s / 100, s / 100); g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
  const P = () => g.beginPath();
  switch (id) {
    case 'oiseau': P(); g.ellipse(-2, 6, 26, 15, -0.2, 0, 7); g.fill(); P(); g.arc(22, -12, 10, 0, 7); g.fill(); P(); g.moveTo(30, -16); g.lineTo(46, -4); g.lineTo(29, -6); g.fill(); P(); g.moveTo(-26, 2); g.lineTo(-44, -10); g.lineTo(-40, 14); g.fill(); P(); g.moveTo(-4, 20); g.lineTo(-8, 38); g.moveTo(6, 20); g.lineTo(6, 38); g.stroke(); break;
    case 'poisson': P(); g.ellipse(-4, 0, 32, 16, 0, 0, 7); g.fill(); P(); g.moveTo(26, 0); g.lineTo(44, -16); g.lineTo(44, 16); g.fill(); g.fillStyle = '#efe3c8'; P(); g.arc(-22, -4, 4, 0, 7); g.fill(); g.strokeStyle = '#efe3c8'; g.lineWidth = 3; P(); for (let k = -8; k < 20; k += 8) { g.moveTo(k, -12); g.lineTo(k + 4, 12); } g.stroke(); break;
    case 'tortue': P(); g.ellipse(0, 0, 28, 22, 0, 0, 7); g.fill(); [[-26, -20], [26, -20], [-26, 20], [26, 20]].forEach(([a, b]) => { P(); g.ellipse(a, b, 8, 5, Math.atan2(b, a), 0, 7); g.fill(); }); P(); g.arc(0, -30, 8, 0, 7); g.fill(); g.strokeStyle = '#efe3c8'; g.lineWidth = 3; P(); g.moveTo(-14, -12); g.lineTo(14, -12); g.lineTo(18, 4); g.lineTo(0, 14); g.lineTo(-18, 4); g.closePath(); g.stroke(); break;
    case 'cameleon': P(); g.ellipse(-4, -4, 24, 14, 0, 0, 7); g.fill(); P(); g.moveTo(-26, -2); g.quadraticCurveTo(-46, 16, -30, 26); g.arc(-32, 18, 8, 1.2, 6); g.stroke(); P(); g.moveTo(18, -8); g.lineTo(34, -12); g.lineTo(20, 2); g.fill(); [[-14, 8], [6, 8]].forEach(([a, b]) => { P(); g.moveTo(a, b); g.lineTo(a - 4, b + 18); g.stroke(); }); g.fillStyle = '#efe3c8'; P(); g.arc(20, -8, 3, 0, 7); g.fill(); break;
    case 'crocodile': P(); g.ellipse(-4, 0, 34, 9, 0, 0, 7); g.fill(); P(); g.moveTo(28, -6); g.lineTo(48, -2); g.lineTo(28, 6); g.fill(); P(); g.moveTo(-36, 0); g.lineTo(-48, 8); g.lineTo(-34, 6); g.fill(); [[-20, 1], [-20, -1], [12, 1], [12, -1]].forEach(([a, sgn]) => { P(); g.moveTo(a, 0); g.lineTo(a - 6, sgn * 20); g.stroke(); }); g.strokeStyle = '#efe3c8'; g.lineWidth = 2.5; P(); for (let k = -26; k < 22; k += 7) { g.moveTo(k, -6); g.lineTo(k + 3, -1); } g.stroke(); break;
    case 'serpent': g.lineWidth = 10; P(); g.moveTo(-42, 18); g.bezierCurveTo(-20, -30, 0, 40, 20, -4); g.quadraticCurveTo(30, -20, 38, -14); g.stroke(); P(); g.ellipse(40, -14, 9, 6, -0.3, 0, 7); g.fill(); break;
    case 'personnage': P(); g.arc(0, -30, 11, 0, 7); g.fill(); P(); g.moveTo(-10, -16); g.lineTo(10, -16); g.lineTo(14, 16); g.lineTo(-14, 16); g.closePath(); g.fill(); P(); g.moveTo(-10, -12); g.lineTo(-30, -32); g.moveTo(10, -12); g.lineTo(30, -32); g.moveTo(-6, 16); g.lineTo(-12, 42); g.moveTo(6, 16); g.lineTo(12, 42); g.stroke(); break;
    case 'masque': P(); g.ellipse(0, 4, 20, 30, 0, 0, 7); g.fill(); P(); g.moveTo(-14, -22); g.quadraticCurveTo(-34, -40, -26, -46); g.moveTo(14, -22); g.quadraticCurveTo(34, -40, 26, -46); g.stroke(); g.fillStyle = '#efe3c8'; [[-8, -4], [8, -4]].forEach(([a, b]) => { P(); g.ellipse(a, b, 5, 3, 0, 0, 7); g.fill(); }); P(); g.ellipse(0, 18, 7, 3, 0, 0, 7); g.fill(); break;
  }
  g.restore();
}
export function clothBg(g, w, h) { g.fillStyle = '#efe3c8'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(160,120,70,.08)'; for (let i = 0; i < 260; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2); g.strokeStyle = 'rgba(120,90,50,.18)'; g.lineWidth = 1; for (let x = 0; x < w; x += 46) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } }

class KorhogoGame {
  constructor(mg, level) {
    this.mg = mg; this.level = level; this.L = KORHOGO_LEVELS[level];
    const n = this.L.cols * this.L.rows, ids = Object.keys(KORHOGO_MOTIFS);
    this.tpl = shuffle([...ids, ...ids, ...ids]).slice(0, n);
    this.empty = new Set(shuffle([...Array(n).keys()]).slice(0, this.L.empty));
    this.grid = this.tpl.map((m, i) => this.empty.has(i) ? null : m);
    this.sel = null; this.peeks = this.L.hideAfter ? 2 : 0; this.showModel = true; this.t = 0; this.usedPeek = false;
  }
  mount(el) {
    const { cols, rows } = this.L, cs = Math.min(96, Math.floor(380 / cols));
    this.cs = cs;
    el.innerHTML = `<div class="mg-kor"><div class="kor-col"><h4>Modèle</h4><canvas id="kor-model" width="${cols * 60}" height="${rows * 60}"></canvas>
      ${this.L.hideAfter ? `<button class="btn dark small" data-act="mg-peek" id="kor-peek">Revoir le modèle (${this.peeks})</button><p class="mg-hint" id="kor-timer"></p>` : ''}</div>
      <div class="kor-col"><h4>Ta toile</h4><canvas id="kor-cloth" width="${cols * cs}" height="${rows * cs}"></canvas></div>
      <div class="kor-side"><h4>Palette des motifs</h4><div class="kor-pal">${Object.entries(KORHOGO_MOTIFS).map(([k, n]) => `<button class="kor-m" data-m="${k}" title="${esc(n)}"><canvas width="64" height="64"></canvas><small>${esc(n)}</small></button>`).join('')}</div>
      <p class="mg-hint">Choisis un motif, puis touche une case vide (en pointillés).</p><button class="btn green" data-act="mg-validate">Valider ma toile ✓</button></div></div>`;
    el.querySelectorAll('.kor-m').forEach(b => { const c = b.querySelector('canvas').getContext('2d'); clothBg(c, 64, 64); drawMotif(c, b.dataset.m, 6, 6, 52); b.addEventListener('click', () => { this.sel = b.dataset.m; el.querySelectorAll('.kor-m').forEach(x => x.classList.toggle('on', x === b)); this.mg.g.audio.play('click'); }); });
    const cv = $('#kor-cloth'); cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(), cx = Math.floor((e.clientX - r.left) / r.width * this.L.cols), cy = Math.floor((e.clientY - r.top) / r.height * this.L.rows); this.place(cy * this.L.cols + cx); });
    this.draw();
  }
  place(i) { if (!this.empty.has(i) || !this.sel) { if (!this.sel) this.mg.g.ui.toast('Choisis d\'abord un motif dans la palette.'); return; } this.grid[i] = this.grid[i] === this.sel ? null : this.sel; this.mg.g.audio.play('type'); this.draw(); }
  draw() {
    const { cols, rows } = this.L;
    const m = $('#kor-model'); if (m) { const g = m.getContext('2d'); clothBg(g, m.width, m.height); if (this.showModel) this.tpl.forEach((id, i) => drawMotif(g, id, (i % cols) * 60 + 4, Math.floor(i / cols) * 60 + 4, 52)); else { g.fillStyle = 'rgba(30,22,16,.75)'; g.fillRect(0, 0, m.width, m.height); g.fillStyle = '#F5C760'; g.font = '700 16px Nunito'; g.textAlign = 'center'; g.fillText('Modèle masqué', m.width / 2, m.height / 2); } }
    const c = $('#kor-cloth'); if (!c) return; const g = c.getContext('2d'), s = this.cs; clothBg(g, c.width, c.height);
    this.grid.forEach((id, i) => { const x = (i % cols) * s, y = Math.floor(i / cols) * s; if (this.empty.has(i)) { g.save(); g.setLineDash([6, 5]); g.strokeStyle = '#b84a27'; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, s - 6, s - 6); g.restore(); } if (id) drawMotif(g, id, x + 6, y + 6, s - 12); });
    g.strokeStyle = '#6a4a22'; g.lineWidth = 4; g.strokeRect(0, 0, c.width, c.height);
  }
  peek() { if (!this.peeks) return; this.peeks--; this.usedPeek = true; this.showModel = true; this.t = this.L.hideAfter - 3; this.draw(); const b = $('#kor-peek'); if (b) b.textContent = `Revoir le modèle (${this.peeks})`; }
  update(dt) {
    if (!this.L.hideAfter || !this.showModel) return; this.t += dt;
    const left = Math.ceil(this.L.hideAfter - this.t), tm = $('#kor-timer'); if (tm) tm.textContent = `Le modèle disparaît dans ${Math.max(0, left)} s`;
    if (this.t >= this.L.hideAfter) { this.showModel = false; if (tm) tm.textContent = ''; this.draw(); }
  }
  validate() {
    let ok = 0; this.empty.forEach(i => { if (this.grid[i] === this.tpl[i]) ok++; });
    const n = this.empty.size, success = ok / n >= 0.75, stars = success ? (ok === n ? (this.usedPeek ? 2 : 3) : 1) : 0;
    const used = [...new Set(this.tpl)].map(k => KORHOGO_MOTIFS[k]).join(', ');
    this.mg.finish({ score: ok, max: n, success, stars, detail: `Cases justes : ${ok} / ${n}.`, notes: `<p><b>Motifs de ta toile :</b> ${esc(used)}.</p><p>${esc(KORHOGO_NOTE)}</p>` });
  }
}

/* ---------------- 4.3 La mémoire des masques ---------------- */
export class MasksGame {
  constructor(mg, level) {
    this.mg = mg; this.level = level; this.L = MASK_LEVELS[level]; this.i = 0; this.ok = 0; this.answered = false; this.timer = 0;
    const origins = Object.values(MASK_ORIGINS), q = [];
    shuffle(MASK_IDS).slice(0, this.L.origin).forEach(m => q.push({ t: 'origin', mask: m, q: 'Dans ce jeu, à quelle communauté ce masque est-il associé ?', answers: shuffle(origins), correct: MASK_ORIGINS[m],
      ex: `Il s'agit du masque « ${OBJECTS[m].name} ». ${OBJECTS[m].func}` }));
    shuffle(MASK_FEATURES).slice(0, this.L.feature).forEach(f => q.push({ t: 'feature', mask: f.mask, q: f.q, answers: shuffle([f.a, ...f.w]), correct: f.a, ex: f.ex }));
    this.qs = shuffle(q);
    for (let k = 0; k < this.L.memory; k++) this.qs.push({ t: 'memory' });
  }
  mount(el) {
    el.innerHTML = `<div class="mg-masks"><div class="mk-stage" id="mk-stage"></div><div class="mk-panel"><div class="mg-hud"><span id="mk-n"></span><span id="mk-score"></span><span id="mk-timer"></span></div>
      <p class="mk-q" id="mk-q"></p><div class="mk-answers" id="mk-answers"></div><div class="mk-ex" id="mk-ex"></div></div></div>`;
    this.show();
  }
  stage(obj, inspect = true) { const st = $('#mk-stage'); this.mg.g.preview.show(st, obj, inspect ? 'inspect' : 'lineup'); if (inspect) this.mg.g.preview.enableInspect(st); }
  lineup(order, veiled) {
    const g = new THREE.Group();
    order.forEach((m, k) => { const x = (k - 1.5) * 1.15; let o; if (veiled) { o = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 10), M.cloth('kita2')); o.position.set(x, 0.55, 0); } else { o = normalizeModel(buildObjectModel(m), 0.95); o.position.x = x; } g.add(o);
      const lab = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex('pos' + (k + 1), String(k + 1), '#F5C760') })); lab.scale.setScalar(0.3); lab.position.set(x, -0.25, 0.3); g.add(lab); });
    return g;
  }
  show() {
    const q = this.qs[this.i]; this.answered = false; this.timer = this.L.timer; $('#mk-ex').innerHTML = '';
    $('#mk-n').textContent = `Question ${this.i + 1} / ${this.qs.length}`; $('#mk-score').textContent = `Bonnes réponses : ${this.ok}`;
    if (q.t === 'memory') {
      this.order = shuffle(MASK_IDS); this.target = this.order[Math.floor(Math.random() * 4)];
      this.stage(this.lineup(this.order, false), false); $('#mk-q').textContent = 'Mémorise la place de chaque masque…'; $('#mk-answers').innerHTML = ''; this.memT = 6; this.timer = 0; return;
    }
    this.stage(q.mask ? normalizeModel(buildObjectModel(q.mask), 1) : this.lineup(MASK_IDS, false), !!q.mask);
    $('#mk-q').textContent = q.q;
    $('#mk-answers').innerHTML = q.answers.map((a, k) => `<button class="mk-a" data-act="mg-answer" data-k="${k}">${esc(a)}</button>`).join('');
  }
  askMemory() {
    this.stage(this.lineup(this.order, true), false); this.timer = this.L.timer;
    $('#mk-q').textContent = `Où se trouvait le masque « ${OBJECTS[this.target].name} » ?`;
    $('#mk-answers').innerHTML = [1, 2, 3, 4].map(k => `<button class="mk-a" data-act="mg-answer" data-k="${k - 1}">Position ${k}</button>`).join('');
  }
  answer(k) {
    if (this.answered) return; const q = this.qs[this.i]; this.answered = true;
    let good, ex;
    if (q.t === 'memory') { good = this.order[k] === this.target; ex = `Le masque « ${OBJECTS[this.target].name} » était en position ${this.order.indexOf(this.target) + 1}.`; this.stage(this.lineup(this.order, false), false); }
    else { good = k >= 0 && q.answers[k] === q.correct; ex = (good ? '' : `Réponse attendue : ${q.correct}. `) + q.ex; }
    if (good) this.ok++; this.mg.g.audio.play(good ? 'collect' : 'deny');
    $$('#mk-answers .mk-a').forEach((b, j) => { b.disabled = true; const txt = q.t === 'memory' ? this.order[j] === this.target : q.answers[j] === q.correct; b.classList.toggle('good', txt); b.classList.toggle('bad', j === k && !good); });
    $('#mk-ex').innerHTML = `<p><b>${good ? '✓ Juste.' : (k < 0 ? '⏱ Temps écoulé.' : '✗ Pas tout à fait.')}</b> ${esc(ex)}</p><button class="btn" data-act="mg-qnext">${this.i < this.qs.length - 1 ? 'Question suivante →' : 'Voir le résultat'}</button>`;
    $('#mk-score').textContent = `Bonnes réponses : ${this.ok}`;
  }
  nextQ() { this.i++; if (this.i >= this.qs.length) return this.end(); this.show(); }
  update(dt) {
    if (this.memT > 0) { this.memT -= dt; $('#mk-timer').textContent = `⏳ ${Math.ceil(this.memT)} s`; if (this.memT <= 0) { $('#mk-timer').textContent = ''; this.askMemory(); } return; }
    if (this.timer > 0 && !this.answered) { this.timer -= dt; $('#mk-timer').textContent = `⏱ ${Math.ceil(this.timer)} s`; if (this.timer <= 0) { $('#mk-timer').textContent = ''; this.answer(-1); } }
  }
  end() {
    const n = this.qs.length, success = this.ok / n >= 0.75, stars = success ? (this.ok === n ? 3 : this.ok >= n - 1 ? 2 : 1) : 0;
    this.mg.finish({ score: this.ok, max: n, success, stars, detail: `Bonnes réponses : ${this.ok} / ${n}.`, notes: `<p>${esc(PLAQUES['plaque-masques'].body[0])}</p><p>${esc(PLAQUES['plaque-masques'].body[2])}</p>` });
  }
  destroy() { this.mg.g.preview.hide(); }
}

/* ---------------- 4.4 L'atelier du tissage ---------------- */
export class WeavingGame {
  constructor(mg, level) {
    this.mg = mg; this.level = level; this.L = WEAVING_LEVELS[level]; this.phase = 'threads'; this.chosen = new Set(); this.threadErrors = 0;
    this.need = this.L.threads.map(id => THREADS.find(t => t.id === id)); this.strips = this.L.strips; this.woven = this.strips.map(() => []); this.si = 0; this.sel = 0; this.tt = 0; this.anim = 0;
    this.spools = shuffle(THREADS);
  }
  get rows() { return this.strips[this.si].length; }
  mount(el) { this.el = el; this.renderThreads(); }
  renderThreads() {
    this.el.innerHTML = `<div class="mg-weave"><div class="wv-col"><h4>Motif à reproduire</h4><canvas id="wv-target" width="${this.strips.length * 44 + 8}" height="${this.strips[0].length * 18 + 8}"></canvas></div>
      <div class="wv-col"><h4>Fils disponibles</h4><p class="mg-hint">Sélectionne exactement les couleurs présentes dans le modèle.</p>
      <div class="wv-spools">${this.spools.map(t => `<button class="wv-spool" data-id="${t.id}"><i style="background:${t.c}"></i>${esc(t.name)}</button>`).join('')}</div>
      <p class="mg-status" id="wv-msg"></p><button class="btn green" data-act="mg-threads">✓ Valider les fils</button></div></div>`;
    this.el.querySelectorAll('.wv-spool').forEach(b => b.addEventListener('click', () => { const id = b.dataset.id; if (this.chosen.has(id)) this.chosen.delete(id); else this.chosen.add(id); b.classList.toggle('on', this.chosen.has(id)); this.mg.g.audio.play('click'); }));
    this.drawStrips($('#wv-target'), this.strips.map(s => s), true);
  }
  checkThreads() {
    const need = new Set(this.L.threads), ok = [...need].every(id => this.chosen.has(id)) && [...this.chosen].every(id => need.has(id));
    if (!ok) { this.threadErrors++; const miss = [...need].filter(id => !this.chosen.has(id)).length, extra = [...this.chosen].filter(id => !need.has(id)).length;
      $('#wv-msg').textContent = `Pas encore : ${miss ? miss + ' couleur(s) manquante(s)' : ''}${miss && extra ? ' et ' : ''}${extra ? extra + ' couleur(s) en trop' : ''}. Observe bien le modèle.`; this.mg.g.audio.play('deny'); return; }
    this.mg.g.audio.play('collect'); this.phase = 'weave'; this.renderWeave();
  }
  renderWeave() {
    this.el.innerHTML = `<div class="mg-weave"><div class="wv-col"><h4>Modèle</h4><canvas id="wv-target" width="${this.strips.length * 44 + 8}" height="${this.strips[0].length * 18 + 8}"></canvas></div>
      <div class="wv-col"><h4 id="wv-title"></h4><canvas id="wv-loom" width="150" height="${this.rows * 22 + 30}"></canvas></div>
      <div class="wv-col"><h4>2. Couleur du rang</h4><div class="wv-colors">${this.need.map((t, k) => `<button class="wv-color ${k === this.sel ? 'on' : ''}" data-act="mg-color" data-k="${k}"><i style="background:${t.c}"></i>${k + 1}. ${esc(t.name)}</button>`).join('')}</div>
      <button class="btn green" data-act="mg-pass">Passer la navette ⇄</button><p class="mg-hint">Touches 1 à ${this.need.length} pour la couleur, Espace pour passer la navette.</p><p class="mg-status" id="wv-timer"></p></div></div>`;
    this.draw();
  }
  color(k) { this.sel = k; $$('.wv-color').forEach((b, j) => b.classList.toggle('on', j === k)); }
  pass() {
    if (this.phase !== 'weave') return; const s = this.woven[this.si]; s.push(this.sel);
    const good = this.sel === this.strips[this.si][s.length - 1]; this.mg.g.audio.note(good ? (s.length % 5) : 0, good ? 0.6 : 0.3); this.anim = 1; this.tt = 0;
    if (s.length >= this.rows) { this.si++; if (this.si >= this.strips.length) return this.end(); this.mg.g.ui.toast(`Bande ${this.si} terminée ! Bande suivante.`); }
    this.draw();
  }
  draw() {
    const t = $('#wv-target'); if (t) this.drawStrips(t, this.strips, true);
    const l = $('#wv-loom'); if (!l) return; const g = l.getContext('2d'), W = l.width, H = l.height, rh = 22, x0 = 35, sw = 80;
    $('#wv-title').textContent = `Bande ${this.si + 1} / ${this.strips.length}`;
    g.fillStyle = '#3a2414'; g.fillRect(0, 0, W, H); g.fillStyle = '#5a3a1c'; g.fillRect(x0 - 12, 0, 8, H); g.fillRect(x0 + sw + 4, 0, 8, H);
    for (let k = 0; k < 9; k++) { g.strokeStyle = 'rgba(240,220,170,.5)'; g.beginPath(); g.moveTo(x0 + 4 + k * 9, 0); g.lineTo(x0 + 4 + k * 9, H); g.stroke(); }
    const s = this.woven[this.si] || [];
    s.forEach((c, r) => { const y = H - 14 - (r + 1) * rh; g.fillStyle = this.need[c].c; g.fillRect(x0, y, sw, rh - 2); });
    const r = s.length, y = H - 14 - (r + 1) * rh;
    g.strokeStyle = '#F5C760'; g.lineWidth = 3; g.strokeRect(x0 - 2, y - 2, sw + 4, rh + 2);
    const sx = x0 - 20 + ((Math.sin(this.tt * 2) + 1) / 2) * (sw + 20); g.fillStyle = '#d8a050'; g.beginPath(); g.ellipse(sx + 10, y + rh / 2, 14, 5, 0, 0, 7); g.fill();
  }
  drawStrips(cv, strips, target) {
    const g = cv.getContext('2d'); g.fillStyle = '#2a1a0e'; g.fillRect(0, 0, cv.width, cv.height);
    const n = this.strips[0].length; // premier rang en bas, comme sur le métier
    strips.forEach((st, k) => st.forEach((c, r) => { const y = 4 + (n - 1 - r) * 18; g.fillStyle = this.need[c].c; g.fillRect(4 + k * 44, y, 40, 17); g.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 0; x < 40; x += 6) g.fillRect(4 + k * 44 + x, y, 2, 17); }));
    if (!target) return;
  }
  update(dt) {
    if (this.phase !== 'weave') return; this.tt += dt; this.draw();
    if (this.L.timer) { const left = this.L.timer - this.tt, el = $('#wv-timer'); if (el) el.textContent = `La navette passe dans ${Math.max(0, Math.ceil(left))} s`; if (left <= 0) this.pass(); }
  }
  end() {
    this.phase = 'end'; let ok = 0, n = 0; this.strips.forEach((st, k) => st.forEach((c, r) => { n++; if (this.woven[k][r] === c) ok++; }));
    const pct = ok / n, success = pct >= 0.8 && this.threadErrors <= 2, stars = success ? (pct === 1 && this.threadErrors === 0 ? 3 : pct >= 0.9 ? 2 : 1) : 0;
    const res = document.createElement('canvas'); res.width = this.strips.length * 44 + 8; res.height = this.strips[0].length * 18 + 8; this.drawStrips(res, this.woven, false);
    this.mg.finish({ score: ok, max: n, success, stars, detail: `Rangs justes : ${ok} / ${n} · erreurs de bobines : ${this.threadErrors}.`,
      notes: `<div class="wv-result"><div><small>Ton tissage (bandes cousues)</small><img src="${res.toDataURL()}" alt=""></div></div><p>${esc("Le kita est tissé sur un métier étroit, en longues bandes ensuite cousues côte à côte. Les motifs et les assemblages de couleurs portent souvent des noms ; ceux de cet atelier sont des exercices.")}</p>` });
  }
  onKey(e) { if (this.phase !== 'weave') return; const n = parseInt(e.key, 10); if (n >= 1 && n <= this.need.length) this.color(n - 1); if (e.code === 'Space' || e.code === 'Enter') this.pass(); }
}
