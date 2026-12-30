import { OBJECTS } from './10-config-data.js';
import { $, esc } from './20-core.js';
import { WeavingGame } from './50-minigames.js';
import { UI } from './90-game.js';
import { Game } from './92-game.js';
/* =====================================================================
   SAVOIR-FAIRE — pratiquer avant de recevoir un objet.
   Monde akan : tisser une bande au métier avant de découvrir le pagne kita.
   Aucun échec possible : une mauvaise couleur n'est pas tissée, puis la bonne
   s'allume. Une partie où le tissage est déjà réussi ne le redemande pas.
   Le modèle est celui du niveau débutant (exercice du jeu, pas un motif nommé).
   Rien n'est ajouté aux sauvegardes : la réussite est celle du mini-jeu.
   ===================================================================== */
const TXT = {
  fr: { titre: 'Savoir-faire', quete: 'Tisse une bande de kita', but: 'Va au métier à tisser : le pagne kita t’attend ensuite.', avant: 'Avant de découvrir le pagne kita, tisse une bande au métier. Suis le trait doré.',
    fils: '1. Trouve les 3 couleurs du modèle', filsAide: 'Touche les fils que tu vois sur le modèle.', pasFil: n => `${n} n’est pas dans le modèle.`, bonFil: (n, r) => `${n} : oui !${r ? ` Encore ${r}.` : ''}`,
    tisse: '2. Tisse de bas en haut', tisseAide: 'Touche la couleur du rang entouré sur le modèle.', non: 'Pas cette couleur : regarde le rang entouré.', cest: n => `Ce rang est ${n.toLowerCase()} : touche la couleur qui brille.`, oui: (k, n) => `Rang ${k} sur ${n}`, aide: 'Aide-moi',
    bravo: 'Ta bande est tissée !', suite: 'Va découvrir le pagne ▶', retour: 'Ta bande est tissée : va découvrir le pagne kita.', modele: 'Modèle', bande: 'Ta bande', fictif: 'Personnage fictif', note: 'Le kita est tissé en longues bandes étroites, ensuite cousues côte à côte. Le motif de cet exercice est inventé pour le jeu.' },
  en: { titre: 'Craft', quete: 'Weave a strip of kita', but: 'Go to the loom: the kita cloth awaits you afterwards.', avant: 'Before discovering the kita cloth, weave a strip at the loom. Follow the golden line.',
    fils: '1. Find the 3 colours of the model', filsAide: 'Tap the threads you can see on the model.', pasFil: n => `${n} is not in the model.`, bonFil: (n, r) => `${n}: yes!${r ? ` ${r} to go.` : ''}`,
    tisse: '2. Weave from bottom to top', tisseAide: 'Tap the colour of the framed row on the model.', non: 'Not this colour: look at the framed row.', cest: n => `This row is ${n.toLowerCase()}: tap the glowing colour.`, oui: (k, n) => `Row ${k} of ${n}`, aide: 'Help me',
    bravo: 'Your strip is woven!', suite: 'Go and discover the cloth ▶', retour: 'Your strip is woven: go and discover the kita cloth.', modele: 'Model', bande: 'Your strip', fictif: 'Fictional character', note: 'Kita is woven in long narrow strips, then sewn side by side. The pattern in this exercise was invented for the game.' },
};
const EN = { or: 'Gold', vert: 'Green', rouge: 'Red', noir: 'Black', bleu: 'Blue', blanc: 'White', orange: 'Orange', violet: 'Purple' };
const lg = g => (g.state.settings.lang === 'en' ? 'en' : 'fr'), X = g => TXT[lg(g)];

/* ---------------- Atelier guidé ---------------- */
class TissageGuide extends WeavingGame {
  constructor(mg) { super(mg, 0); this.g = mg.g; this.fautes = 0; this.raté = 0; this.aides = 0; }
  nom(t) { return lg(this.g) === 'en' ? EN[t.id] : t.name; }
  tete() { return `<div class="wv-hud"><img alt="" src="${this.weaverIcon()}"><div class="who"><b>Ahou, apprentie tisserande</b>${X(this.g).fictif}</div></div>`; }
  cadre(titre, aide, corps) {
    const n = this.strips[0].length;
    this.el.innerHTML = `${this.tete()}<div class="wv-guide"><h3>${titre}</h3><div class="wg-vues"><figure><figcaption>${X(this.g).modele}</figcaption><canvas id="wv-target" width="52" height="${n * 18 + 8}"></canvas></figure>
      ${this.phase === 'weave' ? `<figure><figcaption>${X(this.g).bande}</figcaption><canvas id="wv-loom" width="150" height="${n * 22 + 30}"></canvas></figure>` : ''}</div>
      <p class="wg-dit" id="wg-dit" aria-live="polite">${aide}</p>${corps}</div>`;
  }
  dire(t, c = '') { const e = $('#wg-dit'); e.textContent = t; e.className = 'wg-dit ' + c; }
  renderThreads() {
    const T = X(this.g);
    this.cadre(T.fils, T.filsAide, `<div class="wg-choix fils">${this.spools.map(t => `<button data-id="${t.id}"><i style="background:${t.c}"></i>${this.nom(t)}</button>`).join('')}</div>`);
    this.el.querySelectorAll('.wg-choix button').forEach(b => b.addEventListener('click', () => this.fil(b)));
    this.drawStrips($('#wv-target'), this.strips, true);
  }
  fil(b) {
    const T = X(this.g), t = this.spools.find(s => s.id === b.dataset.id), S = this.g.audio; if (this.chosen.has(t.id) || this.chosen.size === this.need.length) return;
    if (!this.need.includes(t)) { this.fautes++; b.classList.add('non'); b.disabled = true; S.play('click'); return this.dire(T.pasFil(this.nom(t)), 'non'); }
    this.chosen.add(t.id); b.classList.add('oui'); S.play('collect'); const reste = this.need.length - this.chosen.size; this.dire(T.bonFil(this.nom(t), reste), 'oui');
    if (!reste) this.passe = setTimeout(() => { this.phase = 'weave'; this.renderWeave(); }, 800);
  }
  renderWeave() {
    const T = X(this.g);
    this.cadre(T.tisse, T.tisseAide, `<div class="wg-choix">${this.need.map((t, k) => `<button data-k="${k}"><i style="background:${t.c}"></i>${this.nom(t)}</button>`).join('')}</div><button class="btn dark wg-aide">${T.aide}</button>`);
    this.el.querySelectorAll('.wg-choix button').forEach(b => b.addEventListener('click', () => this.rang(+b.dataset.k)));
    this.el.querySelector('.wg-aide').addEventListener('click', () => { this.aides++; this.montrer(); }); this.draw();
  }
  attendu() { return this.strips[0][this.woven[0].length]; }
  montrer() { const k = this.attendu(); if (k === undefined) return; this.el.querySelectorAll('.wg-choix button').forEach(b => b.classList.toggle('brille', +b.dataset.k === k)); this.dire(X(this.g).cest(this.nom(this.need[k]))); }
  rang(k) {
    if (this.phase !== 'weave') return; const T = X(this.g), s = this.woven[0], A = this.g.audio;
    if (k !== this.attendu()) { this.fautes++; A.note(0, 0.3); if (++this.raté > 1) return this.montrer(); return this.dire(T.non, 'non'); }
    s.push(k); this.raté = 0; this.tt = 0; A.note(s.length % 5, 0.6); this.el.querySelectorAll('.brille').forEach(b => b.classList.remove('brille')); this.dire(T.oui(s.length, this.rows), 'oui'); this.draw();
    if (s.length === this.rows) { this.phase = 'fin'; this.passe = setTimeout(() => this.terminer(), 700); }
  }
  draw() {
    const m = $('#wv-target'), titre = $('#wv-title'); if (!m || !$('#wv-loom')) return;
    if (!titre) { const h = document.createElement('i'); h.id = 'wv-title'; h.hidden = true; this.el.append(h); }
    super.draw(); const r = this.woven[0].length; if (r >= this.rows) return; const c = m.getContext('2d');
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(2.5, 3 + (this.rows - 1 - r) * 18, 43, 19);
  }
  update(dt) { if (this.phase === 'weave') { this.tt += dt; this.draw(); } }
  terminer() {
    const T = X(this.g), mg = this.mg, n = this.rows, stars = this.fautes + this.aides === 0 ? 3 : this.fautes + this.aides < 4 ? 2 : 1, cv = document.createElement('canvas'); cv.width = 52; cv.height = n * 18 + 8; this.drawStrips(cv, this.woven, false);
    mg.finish({ score: n, max: n, success: true, stars });
    const xp = mg.body().querySelector('.mg-xp')?.outerHTML || '';
    mg.header(T.titre); mg.body().innerHTML = `<div class="mg-result win wg-fin"><h2>${T.bravo}</h2><div class="mg-stars">${'★'.repeat(stars)}<span class="off">${'★'.repeat(3 - stars)}</span></div><img src="${cv.toDataURL()}" alt="">${lg(this.g) === 'en' ? '' : xp}<p>${T.note}</p><div class="mg-actions"><button class="btn green" data-act="mg-close">${T.suite}</button></div></div>`;
    mg.body().querySelector('.btn').focus({ preventScroll: true }); this.g.tissageFini();
  }
  onKey(e) {
    if (this.phase === 'weave') { const n = parseInt(e.key, 10); if (n >= 1 && n <= this.need.length) this.rang(n - 1); }
  }
  destroy() { clearTimeout(this.passe); this.phase = 'fin'; }
}

/* ---------------- Dans la partie ---------------- */
Object.assign(Game.prototype, {
  /** Pagne révélé mais pas encore mérité : { pagne, metier }, ou null. Pendant les premiers pas, la question simple suffit */
  aTisser() {
    const S = this.state, w = this.world; if (!w || w.isMuseum || !S.collected.size || S.mgWon('weaving') || this.releves?.has('kita')) return null;
    const pagne = w.objects.find(o => o.id === 'kita' && o.status === 'unlocked'), metier = (w.stations || []).find(s => s.def.game === 'weaving'); return pagne && metier ? { pagne, metier } : null;
  },
  /** Vrai quand le repère de la mission est le métier à tisser */
  versMetier() { const a = this.aTisser(); return !!a && !this.piste && this.objectiveTarget()?.pos === a.metier.pos; },
  ouvrirTissage() {
    const mg = this.mg; mg.destroyCur(); mg.id = 'weaving'; mg.level = 0; mg.header(X(this).titre); mg.body().innerHTML = ''; mg.cur = new TissageGuide(mg); this.ui.openOverlay('mg'); mg.cur.mount(mg.body());
  },
  tissageFini() { (this.releves ||= new Set()).add('kita'); this.savoir = false; this.pagneTisse = true; if (!this.piste) this.retour = this.world.objects.find(o => o.id === 'kita') || null; this.ui.updateMission(); this.objT = 1; },
});
const dialogueBase = Game.prototype.openDialog;
Game.prototype.openDialog = function (rec) { if (rec.def.id === 'amenan' && !this.state.heard.has('amenan')) this.savoir = true; return dialogueBase.call(this, rec); };
const releverBase = Game.prototype.relever;
Game.prototype.relever = function (rec) {
  if (rec.id !== 'kita') return releverBase.call(this, rec);
  if (this.aTisser()) { this.savoir = true; this.faceTo(rec.pos); this.audio.play('dialog'); this.ui.toast('🧵 ' + esc(X(this).avant), true, 5500); this.ui.updateMission(); this.objT = 1; return false; }
  return this.state.mgWon('weaving') || releverBase.call(this, rec);
};
const interagirBase = Game.prototype.interact;
Game.prototype.interact = function (rec = this.near) {
  if (rec && rec.kind === 'station' && rec.def.game === 'weaving' && this.mode === 'play' && !this.ui.overlays.length && !this.busy && this.aTisser()) { this.faceTo(rec.pos); return this.ouvrirTissage(); }
  return interagirBase.call(this, rec);
};
const objectifBase = Game.prototype.objectiveTarget;
Game.prototype.objectiveTarget = function () {
  const o = objectifBase.call(this), a = !this.piste && this.aTisser(); if (!a || (this.retour && o?.pos === this.retour.pos && this.retour !== a.pagne)) return o;
  return this.savoir || o?.pos === a.pagne.pos ? { pos: a.metier.pos, name: a.metier.def.name } : o;
};
const lieuBase = Game.prototype.lieuSuivant;
Game.prototype.lieuSuivant = function () { const o = lieuBase.call(this), a = this.aTisser(); return a && o?.pos === a.pagne.pos ? { pos: a.metier.pos, name: a.metier.def.name } : o; };
/** Choisir une autre mission dans le journal rend la main au joueur */
const actionBase = Game.prototype.action;
Game.prototype.action = function (act, el) { if (act === 'track') this.savoir = false; return actionBase.call(this, act, el); };
const majBase = Game.prototype.update;
Game.prototype.update = function (dt) {
  majBase.call(this, dt); if (!this.world || (this.savoirT = (this.savoirT || 0) + dt) < 0.3) return; this.savoirT = 0;
  const v = this.versMetier(); if (v !== this.savoirVu) { this.savoirVu = v; this.ui.updateMission(); }
};
const missionBase = UI.prototype.updateMission;
UI.prototype.updateMission = function () {
  missionBase.call(this); const g = this.g; if (!g.world || g.debutant()) return; const T = X(g);
  if (g.versMetier()) { $('#mission-title').textContent = T.titre; $('#mission-quest').textContent = T.quete; $('#mission-text').textContent = T.but; }
  else if (g.pagneTisse && g.retour?.id === 'kita' && g.retour.status === 'unlocked') { $('#mission-title').textContent = T.titre; $('#mission-quest').textContent = OBJECTS.kita.name; $('#mission-text').textContent = T.retour; }
};
