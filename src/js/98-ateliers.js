import { MG_INFO } from '../data/d-minigames.js';
import { esc } from './20-core.js';
import { MG_CLASSES, MiniGames, shuffle } from './50-minigames.js';

/* =====================================================================
   QUATRE MINI-JEUX REPRIS DU JEU PC/ANDROID — pesée de l'or, poterie,
   pas de fête et sauce graine ; difficulté qui s'adapte ; vibrations.
   Réglages et textes : data/f-aventures.js. Pas et formes : inventés.
   ===================================================================== */
const TAU = Math.PI * 2, borne = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const COULEUR = { or: '#ffd34d', nuit: '#1c120c', bord: '#6a4a22', sable: '#ffe9c4' };

/** Petite vibration du téléphone (réglage « Vibrations ») */
export function vibrer(g, motif) { if (g.state.settings.vibrations !== false && navigator.vibrate && navigator.userActivation?.hasBeenActive) try { navigator.vibrate(motif); } catch { /* interdit par le navigateur */ } }

/* ---------------- Difficulté qui s'adapte : après deux échecs, le jeu s'assouplit ---------------- */
const demarrerBase = MiniGames.prototype.start, finirBase = MiniGames.prototype.finish;
/** 0, 1 ou 2 : aide accordée au niveau en cours */
MiniGames.prototype.aide = function (id = this.id, lv = this.level) { return borne((this.echecs?.[id + lv] || 0) - 1, 0, 2); };
MiniGames.prototype.start = function (level = this.level) {
  demarrerBase.call(this, level); const k = this.aide(), c = this.cur; if (!k || !c) return;
  // jeux existants : une vie, du temps ou de la lenteur en plus, sans changer leurs règles
  if (this.id === 'balafon') { c.L = { ...c.L, lives: c.L.lives + k, tempo: c.L.tempo * (1 + 0.15 * k) }; c.lives = c.L.lives; c.hud(); }
  else if (c.L?.timer) c.L = { ...c.L, timer: c.L.timer * (1 + 0.4 * k) };
  else if (c.L?.hideAfter) c.L = { ...c.L, hideAfter: c.L.hideAfter * (1 + 0.5 * k) };
  this.g.ui.toast('🤝 Le maître ralentit un peu pour t’aider.');
};
MiniGames.prototype.finish = function (res) {
  const k = this.id + this.level; (this.echecs ||= {})[k] = res.success ? 0 : (this.echecs[k] || 0) + 1;
  vibrer(this.g, res.success ? [40, 60, 90] : 60); finirBase.call(this, res);
};

/* ---------------- Cadre commun ---------------- */
class Atelier {
  constructor(mg, level, souple) {
    this.mg = mg; this.g = mg.g; this.level = level; this.info = MG_INFO[mg.id]; const k = mg.aide(), L = { ...this.info.niveaux[level] };
    for (const c of souple.plus || []) L[c] *= 1 + 0.25 * k; for (const c of souple.moins || []) L[c] *= 1 - 0.15 * k; if (L.levees) L.levees += k * 2; if (L.erreurs) L.erreurs += k; this.L = L;
  }
  mount(el) { this.el = el; el.innerHTML = `<div class="at-jeu">${this.html()}</div>`; this.pret(); }
  $(q) { return this.el.querySelector(q); }
  dire(t, c = '') { const e = this.$('.mg-status'); if (e && e.textContent !== t) e.textContent = t; if (e) e.className = 'mg-status ' + c; }
  toucher(q, f) { this.el.querySelectorAll(q).forEach((b, i) => b.addEventListener('pointerdown', e => { e.preventDefault(); f(i, b); })); this.el.querySelectorAll(q).forEach((b, i) => b.addEventListener('click', e => { if (e.detail === 0) f(i, b); })); }
  /** Toile nette sur tous les écrans, dessinée dans un repère fixe */
  toile(w, h) { const c = this.$('canvas'), r = Math.min(2, devicePixelRatio || 1); c.width = w * r; c.height = h * r; const x = c.getContext('2d'); x.scale(r, r); this.W = w; this.H = h; return (this.x = x); }
  fond(a = '#3a2414', b = '#1c120c') { const x = this.x, d = x.createLinearGradient(0, 0, 0, this.H); d.addColorStop(0, a); d.addColorStop(1, b); x.fillStyle = d; x.fillRect(0, 0, this.W, this.H); }
  bon(n = 0) { this.g.audio.note(n % 5, 0.7); vibrer(this.g, 18); }
  faux() { this.g.audio.play('deny'); vibrer(this.g, [25, 40, 25]); }
  finir(success, stars, score, max, detail) { if (this.fini) return; this.fini = true; this.mg.finish({ success, stars: success ? stars : 0, score: Math.max(0, Math.round(score)), max, detail, notes: `<p>${esc(this.info.note)}</p><small>${esc(this.info.source)}</small>` }); }
}

/* ---------------- Pesée de l'or ---------------- */
export class PeseeJeu extends Atelier {
  constructor(mg, level) { super(mg, level, {}); this.tour = 0; this.justes = 0; this.premiers = 0; this.angle = this.cible = -0.2; }
  html() { return `<div class="mg-hud"><span class="a-tour"></span><span class="a-lev"></span><span class="a-som"></span></div><canvas class="at-toile"></canvas><p class="mg-status"></p><div class="at-poids">${this.L.poids.map(p => `<button><b>${p}</b></button>`).join('')}</div><div class="at-boutons"><button class="btn green a-lever">⚖️ Lever la balance</button></div>`; }
  pret() { this.toile(560, 270); this.toucher('.at-poids button', i => this.poser(i)); this.toucher('.a-lever', () => this.lever()); this.suivant(); }
  suivant() {
    if (++this.tour > this.L.tours) { const n = this.L.tours, ok = this.justes >= Math.max(1, n - 1); return this.finir(ok, this.justes === n && this.premiers === n ? 3 : this.justes === n ? 2 : 1, this.justes * 100 + this.premiers * 20, n * 120, `Pesées justes : ${this.justes} / ${n}.${ok ? '' : ' Commence par le poids le plus proche, puis corrige.'}`); }
    const P = this.L.poids; let pris; do { pris = P.map(() => Math.random() < 0.5); } while (pris.filter(Boolean).length < 2);
    this.but = P.reduce((s, p, i) => s + (pris[i] ? p : 0), 0); this.levees = this.L.levees; this.poses = P.map(() => false); this.phase = 'jeu'; this.cible = -0.2; this.dire('Pose tes poids, puis lève la balance.'); this.maj();
  }
  somme() { return this.L.poids.reduce((s, p, i) => s + (this.poses[i] ? p : 0), 0); }
  maj() { this.$('.a-tour').textContent = `Pesée ${this.tour} / ${this.L.tours}`; this.$('.a-lev').textContent = `Levées : ${this.levees}`; this.$('.a-som').textContent = `Plateau : ${this.somme()} graine${this.somme() > 1 ? 's' : ''}`; this.el.querySelectorAll('.at-poids button').forEach((b, i) => { b.classList.toggle('on', this.poses[i]); b.setAttribute('aria-pressed', this.poses[i]); }); }
  poser(i) { if (this.phase !== 'jeu' || i >= this.poses.length) return; this.poses[i] = !this.poses[i]; this.g.audio.play('click'); vibrer(this.g, 10); this.cible = this.somme() ? 0 : -0.2; this.maj(); }
  lever() {
    if (this.phase !== 'jeu' || !this.somme()) return; this.levees--; const d = this.somme() - this.but; this.maj();
    this.cible = this.L.aveugle && !this.mg.aide() ? 0.17 * Math.sign(d) : borne(d * 0.035, -0.26, 0.26);
    if (!d) { this.justes++; if (this.L.levees - this.levees <= 3) this.premiers++; this.dire(`Le fléau est droit : ${this.but} graines. Pesée juste !`, 'oui'); this.g.audio.play('collect'); vibrer(this.g, [30, 40, 30]); this.phase = 'attente'; this.reste = 1.6; return; }
    this.dire(d > 0 ? 'Trop lourd : retire un peu de laiton.' : 'Trop léger : l’or pèse encore plus.', 'non'); this.faux();
    if (this.levees <= 0) { this.dire(`Plus de levée : il fallait ${this.but} graines.`, 'non'); this.phase = 'attente'; this.reste = 2.2; }
  }
  update(dt) {
    if (this.fini) return; this.angle = mix(this.angle, this.cible, 1 - Math.exp(-dt * 5)); this.dessiner(); if (this.phase === 'attente' && (this.reste -= dt) <= 0) this.suivant();
  }
  dessiner() {
    const x = this.x, cx = 280, cy = 70, r = 165; this.fond('#4a2f1a', '#24160c'); x.lineCap = 'round';
    x.fillStyle = '#7a4a26'; x.fillRect(0, 238, 560, 32); x.strokeStyle = '#c8963a'; x.lineWidth = 9; x.beginPath(); x.moveTo(cx, 236); x.lineTo(cx, cy); x.stroke(); x.lineWidth = 16; x.beginPath(); x.moveTo(cx - 46, 236); x.lineTo(cx + 46, 236); x.stroke();
    const bout = s => [cx + Math.cos(this.angle) * r * s, cy + Math.sin(this.angle) * r * s]; x.lineWidth = 8; x.strokeStyle = '#e0b050'; x.beginPath(); x.moveTo(...bout(-1)); x.lineTo(...bout(1)); x.stroke(); x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(cx, cy, 10, 0, TAU); x.fill();
    for (const s of [-1, 1]) {
      const [a, b] = bout(s), y = b + 108; x.strokeStyle = '#d8c39a'; x.lineWidth = 2; for (const k of [-46, 46]) { x.beginPath(); x.moveTo(a, b); x.lineTo(a + k, y); x.stroke(); }
      if (s < 0) { x.fillStyle = '#ffce3a'; const h = 12 + Math.min(26, this.but * 0.7); x.beginPath(); x.moveTo(a - 36, y); x.quadraticCurveTo(a, y - h * 2, a + 36, y); x.fill(); x.fillStyle = '#fff2b8'; for (let i = 0; i < 9; i++) x.fillRect(a - 24 + i * 6, y - 5 - (i * 7) % 11, 2, 2); }
      else { let n = 0; this.L.poids.forEach((p, i) => { if (!this.poses[i]) return; const w = 10 + Math.min(14, p), X = a - 38 + (n % 4) * 21, Y = y - Math.floor(n / 4) * 18; n++; x.fillStyle = '#c8963a'; x.strokeStyle = '#6a4416'; x.lineWidth = 2; x.fillRect(X, Y - w * 0.8, w, w * 0.8); x.strokeRect(X, Y - w * 0.8, w, w * 0.8); }); }
      x.fillStyle = '#b8862e'; x.beginPath(); x.moveTo(a - 54, y); x.quadraticCurveTo(a, y + 34, a + 54, y); x.fill(); x.strokeStyle = '#ffe08a'; x.lineWidth = 3; x.beginPath(); x.moveTo(a - 54, y); x.lineTo(a + 54, y); x.stroke();
    }
  }
  onKey(e) { const n = /^(Digit|Numpad)([1-8])$/.exec(e.code); if (n) this.poser(+n[2] - 1); else if (e.code === 'Space') { e.preventDefault(); this.lever(); } }
}

/* ---------------- Poterie ---------------- */
export class PoterieJeu extends Atelier {
  constructor(mg, level) { super(mg, level, { plus: ['tolerance', 'marge', 'cuisson'], moins: ['vitesse'] }); this.anneaux = []; this.t = 0; this.bons = 0; this.cuit = 0; this.phase = 'montage'; }
  html() { return `<canvas class="at-toile"></canvas><p class="mg-status">Anneau 1 / ${this.L.profil.length} : arrête le repère sur la ligne dorée.</p><div class="at-boutons"><button class="btn green a-agir">Poser l’anneau</button></div>`; }
  pret() { this.toile(560, 330); this.toucher('.a-agir', () => this.agir()); }
  largeur() { return 0.6 - 0.4 * Math.cos(this.t * Math.PI * this.L.vitesse); }
  agir() {
    const P = this.L.profil, n = P.length;
    if (this.phase === 'montage') {
      const v = P[this.anneaux.length], w = this.largeur(), ok = Math.abs(w - v) <= this.L.tolerance; this.anneaux.push(w); if (ok) { this.bons++; this.bon(this.anneaux.length); } else this.faux(); this.t = Math.random();
      if (this.anneaux.length < n) return this.dire(`${ok ? 'Bien rond !' : w > v ? 'Un peu trop large.' : 'Un peu trop étroit.'} Anneau ${this.anneaux.length + 1} / ${n}.`, ok ? 'oui' : 'non');
      this.phase = 'cuisson'; this.$('.a-agir').textContent = 'Sortir le pot'; this.dire('Le pot a séché. Sors-le quand la cendre devient blanche.');
    } else if (this.phase === 'cuisson') {
      const m = this.L.marge, r = this.res = this.cuit < 1 - m ? 'crue' : this.cuit > 1 + m ? 'brulee' : 'juste'; this.phase = 'fin'; this.reste = 1.5;
      this.dire({ crue: 'Trop tôt : la terre n’est pas cuite.', brulee: 'Trop tard : le pot a éclaté.', juste: 'Cendre blanche, pot bien cuit !' }[r], r === 'juste' ? 'oui' : 'non'); if (r === 'juste') { this.g.audio.play('collect'); vibrer(this.g, [30, 40, 30]); } else this.faux();
    }
  }
  update(dt) {
    if (this.fini) return;
    if (this.phase === 'montage') this.t += dt;
    else if (this.phase === 'cuisson') { this.cuit += dt / this.L.cuisson; if (this.cuit > 1.6) this.agir(); }
    else if ((this.reste -= dt) <= 0) { const n = this.L.profil.length, ok = this.res === 'juste' && this.bons >= Math.ceil(n * 0.6); return this.finir(ok, this.bons === n ? 3 : this.bons >= Math.ceil(n * 0.8) ? 2 : 1, this.bons * 100 + (this.res === 'juste' ? 100 : 0), n * 100 + 100, `Anneaux réussis : ${this.bons} / ${n} · cuisson ${{ crue: 'trop courte', brulee: 'trop longue', juste: 'juste' }[this.res]}.${ok ? '' : ' Il faut six anneaux réussis sur dix et une cuisson juste.'}`); }
    this.dessiner();
  }
  dessiner() {
    const x = this.x, P = this.L.profil, n = P.length, h = 250 / n, cx = 280, y0 = 292, R = 145; this.fond(this.phase === 'montage' ? '#5a3a20' : '#2e1a10', '#1c120c');
    const cendre = borne(this.cuit, 0, 1.6), gris = Math.round(borne(cendre, 0, 1) ** 2 * 215 + 25), terre = this.phase === 'montage' ? '#9a5a38' : cendre > 1 + this.L.marge ? '#3a2018' : `rgb(${mix(138, 206, borne(cendre, 0, 1))},${mix(82, 112, borne(cendre, 0, 1))},${mix(54, 62, borne(cendre, 0, 1))})`;
    x.fillStyle = this.phase === 'montage' ? '#7a4a2a' : `rgb(${gris},${gris},${gris * 0.97})`; x.beginPath(); x.ellipse(cx, y0 + 8, 215, 24, 0, 0, TAU); x.fill();
    if (this.phase !== 'montage' && cendre < 1.05) for (let i = 0; i < 9; i++) { const a = cx - 180 + i * 45, H = (34 + 26 * Math.sin(performance.now() / 130 + i * 2)) * (1.1 - cendre); x.fillStyle = i % 2 ? '#ff9a30cc' : '#ffd050aa'; x.beginPath(); x.moveTo(a - 15, y0 + 6); x.quadraticCurveTo(a, y0 - H * 2, a + 15, y0 + 6); x.fill(); }
    this.anneaux.forEach((w, i) => { const y = y0 - i * h; x.fillStyle = terre; x.beginPath(); x.roundRect(cx - w * R, y - h - 2, w * R * 2, h + 4, h * 0.45); x.fill(); x.fillStyle = '#ffffff22'; x.beginPath(); x.roundRect(cx - w * R * 0.72, y - h + 3, w * R * 0.36, h - 6, 6); x.fill(); x.strokeStyle = '#00000030'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx - w * R * 0.94, y - h); x.lineTo(cx + w * R * 0.94, y - h); x.stroke(); });
    if (this.phase !== 'montage') return;
    P.forEach((w, i) => { if (i < this.anneaux.length) return; const vif = i === this.anneaux.length, y = y0 - i * h; for (const s of [-1, 1]) { x.strokeStyle = vif ? COULEUR.or : '#ffd34d66'; x.lineWidth = vif ? 6 : 3; x.beginPath(); x.moveTo(cx + s * w * R, y - 3); x.lineTo(cx + s * w * R, y - h + 3); x.stroke(); } });
    const w = this.largeur(), y = y0 - (this.anneaux.length + 0.5) * h; x.fillStyle = '#9a5a3866'; x.fillRect(cx - w * R, y - h * 0.4, w * R * 2, h * 0.8); for (const s of [-1, 1]) { x.fillStyle = '#2a1508'; x.beginPath(); x.arc(cx + s * w * R, y, 12, 0, TAU); x.fill(); x.fillStyle = '#fff0cc'; x.beginPath(); x.arc(cx + s * w * R, y, 8.5, 0, TAU); x.fill(); }
  }
  onKey(e) { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); this.agir(); } }
}

/* ---------------- Pas de fête ---------------- */
const AVANCE = 1.9, FLECHES = ['←', '↓', '↑', '→'], TEINTES = ['#e07a3a', '#4ab4bc', '#e8c040', '#a878d8'];
export class DanseJeu extends Atelier {
  constructor(mg, level) {
    super(mg, level, { plus: ['temps'], moins: ['besoin'] }); this.t = -1.2; this.bien = this.parfait = this.suite = this.mieux = 0; this.battu = -9; this.eclat = [0, 0, 0, 0]; this.pas = []; let q = AVANCE, avant = -1;
    for (let i = 0; i < this.L.pas; i++) { let s = Math.floor(Math.random() * 4); if (s === avant && Math.random() < 0.6) s = (s + 1 + Math.floor(Math.random() * 3)) % 4; avant = s; this.pas.push({ t: q, s, fait: 0 }); q += this.L.temps * (Math.random() < this.L.demi && i % 4 !== 3 ? 0.5 : 1); }
  }
  html() { return `<div class="mg-hud"><span class="a-pas"></span><span class="a-suite"></span></div><canvas class="at-toile at-danse"></canvas><p class="mg-status">Écoute le tambour…</p><div class="at-fleches">${FLECHES.map((f, i) => `<button style="--c:${TEINTES[i]}" aria-label="${['gauche', 'bas', 'haut', 'droite'][i]}">${f}</button>`).join('')}</div>`; }
  pret() { this.toile(480, 330); this.toucher('.at-fleches button', i => this.frapper(i)); this.maj(); }
  maj() { this.$('.a-pas').textContent = `Pas réussis : ${this.bien} / ${this.L.pas}`; this.$('.a-suite').textContent = `À la suite : ${this.suite}`; }
  frapper(s) {
    this.eclat[s] = 1; let m = null; for (const n of this.pas) if (!n.fait && n.s === s && Math.abs(n.t - this.t) < 0.24 && (!m || Math.abs(n.t - this.t) < Math.abs(m.t - this.t))) m = n;
    if (!m) return; const d = Math.abs(m.t - this.t); m.fait = 1; this.bien++; this.suite++; this.mieux = Math.max(this.mieux, this.suite); if (d < 0.1) this.parfait++; this.dire(d < 0.1 ? 'Parfait !' : 'Bien !', 'oui'); this.bon(s); this.maj();
  }
  update(dt) {
    if (this.fini) return; this.t += dt; const L = this.L, b = Math.floor(this.t / L.temps), A = this.g.audio;
    if (b > this.battu) { this.battu = b; if (A.ctx?.state === 'running') A.drumSfx(A.ctx.currentTime, b % 4 ? 0.45 : 0.9); }
    for (const n of this.pas) if (!n.fait && this.t - n.t > 0.24) { n.fait = -1; this.suite = 0; this.dire('Raté, continue !', 'non'); this.maj(); }
    this.eclat = this.eclat.map(e => Math.max(0, e - dt * 4)); this.dessiner();
    if (this.t > this.pas[this.pas.length - 1].t + 1) { const N = L.pas, p = this.bien / N, ok = p >= L.besoin; this.finir(ok, p >= 0.95 && this.parfait >= N * 0.5 ? 3 : p >= 0.82 ? 2 : 1, this.bien * 10 + this.parfait * 10 + this.mieux, N * 21, `Pas réussis : ${this.bien} / ${N} · parfaits : ${this.parfait} · meilleure suite : ${this.mieux}.${ok ? '' : ` Il en faut ${Math.ceil(L.besoin * N)}. Laisse-toi porter par le tambour.`}`); }
  }
  dessiner() {
    const x = this.x, l = 120, bas = 286; this.fond('#3a1d2a', '#1a0e14');
    for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#ffffff0a' : '#ffffff12'; x.fillRect(i * l, 0, l, 330); if (this.eclat[i]) { x.globalAlpha = this.eclat[i] * 0.5; x.fillStyle = TEINTES[i]; x.fillRect(i * l, bas - 90, l, 134); x.globalAlpha = 1; } }
    x.fillStyle = COULEUR.or; x.fillRect(0, bas - 3, 480, 6); x.font = '900 40px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const n of this.pas) { if (n.fait === 1) continue; const y = bas - (n.t - this.t) / AVANCE * bas; if (y < -30 || y > 350) continue; const X = n.s * l + l / 2; x.globalAlpha = n.fait ? 0.25 : 1; x.fillStyle = TEINTES[n.s]; x.beginPath(); x.roundRect(X - 40, y - 26, 80, 52, 14); x.fill(); x.fillStyle = '#1a0e14'; x.fillText(FLECHES[n.s], X, y + 2); x.globalAlpha = 1; }
  }
  onKey(e) { const k = { ArrowLeft: 0, KeyA: 0, ArrowDown: 1, KeyS: 1, ArrowUp: 2, KeyW: 2, ArrowRight: 3, KeyD: 3 }[e.code]; if (k == null || e.repeat) return; e.preventDefault(); this.frapper(k); }
}

/* ---------------- Sauce graine ---------------- */
export class CuisineJeu extends Atelier {
  constructor(mg, level) { super(mg, level, { plus: ['zone', 'remuer'], moins: ['baisse'] }); this.ordre = 0; this.erreurs = 0; this.feu = 0.5; this.pretK = 0; this.brule = 0; this.colle = 0; this.coup = 0; this.phase = 'ordre'; this.melange = shuffle(this.info.etapes.map((_, i) => i)); }
  html() { return `<div class="at-ordre"><p class="mg-status">Par quoi commence-t-on ?</p><div class="at-etapes">${this.melange.map(e => `<button><i></i><span>${esc(this.info.etapes[e])}</span></button>`).join('')}</div><p class="mg-hint">Erreurs permises : ${this.L.erreurs}</p></div>`; }
  pret() { this.toucher('.at-etapes button', (i, b) => this.choisir(i, b)); }
  choisir(i, b) {
    if (this.phase !== 'ordre' || b.disabled) return;
    if (this.melange[i] !== this.ordre) { this.erreurs++; this.faux(); this.dire('Pas encore ! Que faut-il avoir fait avant ?', 'non'); if (this.erreurs > this.L.erreurs) this.finir(false, 0, 0, 300, 'Trop de gestes dans le désordre. Relis les étapes dans ta tête : bouillir, piler, filtrer…'); return; }
    b.disabled = true; b.querySelector('i').textContent = ++this.ordre; this.bon(this.ordre); this.dire('Oui ! Et ensuite ?', 'oui'); if (this.ordre >= this.info.etapes.length) this.cuire();
  }
  cuire() {
    this.phase = 'cuisson'; this.$('.at-jeu').innerHTML = `<canvas class="at-toile"></canvas><p class="mg-status">Garde le feu dans la zone dorée.</p><div class="at-boutons"><button class="btn green a-bois">🪵 Ajouter du bois</button><button class="btn a-remuer">🥄 Remuer</button></div>`;
    this.toile(560, 300); this.toucher('.a-bois', () => this.bois()); this.toucher('.a-remuer', () => this.remuer());
  }
  bois() { if (this.phase !== 'cuisson') return; this.feu = Math.min(1, this.feu + 0.13); this.g.audio.play('step'); vibrer(this.g, 12); }
  remuer() { if (this.phase !== 'cuisson') return; this.colle = 0; this.coup = 1; this.g.audio.play('jump'); vibrer(this.g, 12); }
  update(dt) {
    if (this.fini || this.phase !== 'cuisson') return; const L = this.L; this.coup = Math.max(0, this.coup - dt * 1.4); this.feu = Math.max(0, this.feu - L.baisse * dt); this.colle += dt / L.remuer;
    const dans = Math.abs(this.feu - 0.62) <= L.zone / 2, trop = this.feu > 0.62 + L.zone / 2; if (dans) this.pretK += dt / L.duree; else if (this.feu < 0.3) this.pretK = Math.max(0, this.pretK - dt * 0.01);
    if (trop) this.brule += dt * 0.09; if (this.colle > 1) this.brule += dt * 0.07;
    this.$('.a-remuer').classList.toggle('brille', this.colle > 1); this.$('.a-bois').classList.toggle('brille', !dans && !trop);
    this.dire(this.colle > 1 ? 'La sauce accroche : remue !' : trop ? 'Trop de feu : attends un peu.' : dans ? 'Ça mijote doucement…' : 'Le feu faiblit : ajoute du bois.', this.colle > 1 || trop ? 'non' : dans ? 'oui' : ''); this.dessiner();
    if (this.brule >= 1) this.finir(false, 0, 0, 300, 'La sauce a brûlé. Ajoute le bois par petites touches, et remue dès que la sauce accroche.');
    else if (this.pretK >= 1) this.finir(true, this.erreurs === 0 && this.brule < 0.12 ? 3 : this.erreurs <= 1 && this.brule < 0.45 ? 2 : 1, 300 - this.erreurs * 30 - this.brule * 150, 300, `La sauce graine est prête ! Erreurs de gestes : ${this.erreurs}.`);
  }
  dessiner() {
    const x = this.x, t = performance.now() / 1000, z = this.L.zone; this.fond('#4a2a18', '#1c100a');
    for (let i = 0; i < 7; i++) { const a = 190 + i * 30, H = this.feu * (46 + 18 * Math.sin(t * 9 + i * 1.7)); x.fillStyle = i % 2 ? '#ff8a28' : '#ffc84a'; x.beginPath(); x.moveTo(a - 17, 272); x.quadraticCurveTo(a, 272 - H * 2, a + 17, 272); x.fill(); }
    x.strokeStyle = '#4a2c16'; x.lineWidth = 15; x.lineCap = 'round'; x.beginPath(); x.moveTo(170, 284); x.lineTo(392, 266); x.moveTo(392, 284); x.lineTo(170, 266); x.stroke();
    x.fillStyle = '#2a201c'; x.beginPath(); x.moveTo(168, 118); x.bezierCurveTo(140, 262, 420, 262, 392, 118); x.fill(); const k = borne(this.pretK, 0, 1), b = borne(this.brule, 0, 1); x.fillStyle = `rgb(${mix(mix(226, 178, k), 60, b)},${mix(mix(128, 66, k), 30, b)},${mix(mix(48, 22, k), 18, b)})`; x.beginPath(); x.ellipse(280, 120, 108, 27, 0, 0, TAU); x.fill();
    if (this.feu > 0.3) for (let i = 0; i < 6; i++) { const p = (t * (0.7 + i * 0.13) + i * 0.37) % 1; x.strokeStyle = `rgba(255,225,160,${0.7 * (1 - p)})`; x.lineWidth = 2; x.beginPath(); x.ellipse(206 + (i * 53) % 150, 116 + (i * 7) % 12, 3 + p * 9, 2 + p * 3, 0, 0, TAU); x.stroke(); }
    const a = this.coup * TAU; x.strokeStyle = '#b8824a'; x.lineWidth = 9; x.beginPath(); x.moveTo(280 + Math.cos(a) * 56, 122 + Math.sin(a) * 12); x.lineTo(330 + Math.cos(a) * 24, 28); x.stroke(); x.strokeStyle = '#4a3a32'; x.lineWidth = 8; x.beginPath(); x.ellipse(280, 118, 112, 30, 0, 0, TAU); x.stroke();
    const jauge = (X, v, c, nom) => { x.fillStyle = COULEUR.nuit; x.fillRect(X, 34, 34, 214); x.fillStyle = c; const h = 214 * borne(v, 0, 1); x.fillRect(X, 248 - h, 34, h); x.strokeStyle = '#c89a4a'; x.lineWidth = 2; x.strokeRect(X, 34, 34, 214); x.fillStyle = COULEUR.sable; x.font = '800 15px Nunito,sans-serif'; x.textAlign = 'center'; x.fillText(nom, X + 17, 268); };
    jauge(56, this.feu, '#e0702a', 'Feu'); x.strokeStyle = COULEUR.or; x.lineWidth = 4; x.fillStyle = '#ffd34d44'; x.fillRect(50, 248 - 214 * (0.62 + z / 2), 46, 214 * z); x.strokeRect(50, 248 - 214 * (0.62 + z / 2), 46, 214 * z); jauge(446, this.pretK, '#7ab04a', 'Cuit'); jauge(500, this.brule, '#d03020', 'Brûlé');
  }
  onKey(e) { if (this.phase !== 'cuisson' || e.repeat) return; if (e.code === 'Space') { e.preventDefault(); this.bois(); } else if (e.code === 'KeyR') this.remuer(); }
}
Object.assign(MG_CLASSES, { pesee: PeseeJeu, poterie: PoterieJeu, danse: DanseJeu, cuisine: CuisineJeu });
