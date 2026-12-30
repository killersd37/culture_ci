import { OBJECTS } from './10-config-data.js';
import { SAVOIRS, ENQUETE } from '../data/e-savoirs.js';
import { KORHOGO_MOTIFS, MASK_IDS, MASK_ORIGINS } from '../data/d-minigames.js';
import { $, buildObjectModel, esc } from './20-core.js';
import { WeavingGame, clothBg, drawMotif, normalizeModel, shuffle } from './50-minigames.js';
import { UI } from './90-game.js';
import { Game } from './92-game.js';
/* =====================================================================
   SAVOIR-FAIRE — pratiquer avant de recevoir un objet, un par monde :
   tissage (akan), toile de Korhogo (gour), balafon (mandé), masques (krou).
   Aucun échec possible : une erreur ne compte pas, puis la bonne réponse
   s'allume. Une partie où l'atelier est déjà réussi ne le redemande pas.
   Rien n'est ajouté aux sauvegardes : la réussite est celle du mini-jeu.
   L'enquête (fiction) se lit dans le journal ; elle suit les fins de chapitre.
   ===================================================================== */
const TXT = {
  fr: { titre: 'Savoir-faire', aide: 'Aide-moi', modele: 'Modèle', bande: 'Ta bande', toile: 'Ta toile', fictif: 'Personnage fictif',
    fils: '1. Trouve les 3 couleurs du modèle', filsAide: 'Touche les fils que tu vois sur le modèle.', pasFil: n => `${n} n’est pas dans le modèle.`, bonFil: (n, r) => `${n} : oui !${r ? ` Encore ${r}.` : ''}`,
    tisse: '2. Tisse de bas en haut', tisseAide: 'Touche la couleur du rang entouré sur le modèle.', non: 'Pas cette couleur : regarde le rang entouré.', cest: n => `Ce rang est ${n.toLowerCase()} : touche la couleur qui brille.`, oui: (k, n) => `Rang ${k} sur ${n}`,
    peins: 'Complète ta toile', peinsAide: 'Quel motif va dans la case entourée ?', peinsNon: 'Pas ce motif : regarde la même case sur le modèle.', peinsCest: n => `Ici, c’est : ${n}. Touche le motif qui brille.`, peinsOui: (k, n) => `Case ${k} sur ${n}`,
    joue: (k, n) => `Air ${k} sur ${n}`, ecoute: 'Écoute le maître…', atoi: 'À toi ! Joue les mêmes lames.', joueNon: 'Pas cette lame. Écoute encore…', joueCest: 'Touche la lame qui brille.', joueOui: 'Bien joué !', encore: 'Réécouter',
    masque: (k, n) => `Masque ${k} sur ${n}`, masqueQ: 'À quelle communauté ce masque est-il associé ?', masqueNon: 'Non : essaie une autre réponse.', masqueAide: 'Fais tourner le masque pour mieux le voir.', masqueCest: 'Touche la réponse qui brille.', masqueOui: 'Oui !', suivant: 'Suivant ▶' },
  en: { titre: 'Craft', aide: 'Help me', modele: 'Model', bande: 'Your strip', toile: 'Your cloth', fictif: 'Fictional character',
    fils: '1. Find the 3 colours of the model', filsAide: 'Tap the threads you can see on the model.', pasFil: n => `${n} is not in the model.`, bonFil: (n, r) => `${n}: yes!${r ? ` ${r} to go.` : ''}`,
    tisse: '2. Weave from bottom to top', tisseAide: 'Tap the colour of the framed row on the model.', non: 'Not this colour: look at the framed row.', cest: n => `This row is ${n.toLowerCase()}: tap the glowing colour.`, oui: (k, n) => `Row ${k} of ${n}`,
    peins: 'Complete your cloth', peinsAide: 'Which motif goes in the framed square?', peinsNon: 'Not this motif: look at the same square on the model.', peinsCest: n => `This one is: ${n}. Tap the glowing motif.`, peinsOui: (k, n) => `Square ${k} of ${n}`,
    joue: (k, n) => `Tune ${k} of ${n}`, ecoute: 'Listen to the master…', atoi: 'Your turn! Play the same bars.', joueNon: 'Not this bar. Listen again…', joueCest: 'Tap the glowing bar.', joueOui: 'Well played!', encore: 'Listen again',
    masque: (k, n) => `Mask ${k} of ${n}`, masqueQ: 'Which community is this mask associated with?', masqueNon: 'No: try another answer.', masqueAide: 'Turn the mask to see it better.', masqueCest: 'Tap the glowing answer.', masqueOui: 'Yes!', suivant: 'Next ▶' },
};
const EN = { or: 'Gold', vert: 'Green', rouge: 'Red', noir: 'Black', bleu: 'Blue', blanc: 'White', orange: 'Orange', violet: 'Purple' };
const EN_MOTIFS = { oiseau: 'Bird (hornbill)', poisson: 'Fish', tortue: 'Tortoise', cameleon: 'Chameleon', crocodile: 'Crocodile', serpent: 'Snake', personnage: 'Person', masque: 'Mask' };
const EN_ORIGINES = { kpeliye: 'Senufo (Gur Lands)', dan: 'Dan or Yacouba (Man region)', zaouli: 'Guro (centre-west)', we: 'Wè: Guéré and Wobé (west)' };
const lg = g => (g.state.settings.lang === 'en' ? 'en' : 'fr'), X = g => TXT[lg(g)], Y = (g, id) => SAVOIRS[id][lg(g)];

/** Écran de réussite commun : étoiles, ouvrage du joueur, note tirée des fiches */
function reussir(mg, id, score, erreurs, image = '') {
  const g = mg.g, T = Y(g, id), stars = erreurs === 0 ? 3 : erreurs < 4 ? 2 : 1; mg.finish({ score, max: score, success: true, stars });
  const xp = mg.body().querySelector('.mg-xp')?.outerHTML || '';
  mg.header(X(g).titre); mg.body().innerHTML = `<div class="mg-result win wg-fin"><h2>${T.bravo}</h2><div class="mg-stars">${'★'.repeat(stars)}<span class="off">${'★'.repeat(3 - stars)}</span></div>${image && `<img src="${image}" alt="">`}${lg(g) === 'en' ? '' : xp}<p>${T.note}</p><div class="mg-actions"><button class="btn green" data-act="mg-close">${T.suite} ▶</button></div></div>`;
  mg.body().querySelector('.btn').focus({ preventScroll: true }); g.savoirFini(id);
}
const briller = (el, b) => { el.querySelectorAll('.brille').forEach(x => x.classList.remove('brille')); if (b) b.classList.add('brille'); };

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
    const n = this.rows, cv = document.createElement('canvas'); cv.width = 52; cv.height = n * 18 + 8; this.drawStrips(cv, this.woven, false);
    reussir(this.mg, 'kita', n, this.fautes + this.aides, cv.toDataURL());
  }
  onKey(e) {
    if (this.phase === 'weave') { const n = parseInt(e.key, 10); if (n >= 1 && n <= this.need.length) this.rang(n - 1); }
  }
  destroy() { clearTimeout(this.passe); this.phase = 'fin'; }
}

/* ---------------- Toile : quatre motifs à retrouver, case par case ---------------- */
class ToileGuide {
  constructor(mg) {
    this.mg = mg; this.g = mg.g; this.fautes = this.aides = this.rate = 0; this.k = 0; const M = shuffle(Object.keys(KORHOGO_MOTIFS)).slice(0, 4);
    this.tpl = shuffle([...M, ...M, M[0]]); this.choix = shuffle(M); this.vides = shuffle([...this.tpl.keys()]).slice(0, 4).sort((a, b) => a - b); this.grille = this.tpl.map((m, i) => (this.vides.includes(i) ? null : m));
  }
  nom(m) { return lg(this.g) === 'en' ? EN_MOTIFS[m] : KORHOGO_MOTIFS[m]; }
  mount(el) {
    const T = X(this.g); this.el = el;
    el.innerHTML = `<div class="wv-guide wg-toile"><h3>${T.peins}</h3><div class="wg-vues"><figure><figcaption>${T.modele}</figcaption><canvas id="tg-modele" width="174" height="174"></canvas></figure><figure><figcaption>${T.toile}</figcaption><canvas id="tg-toile" width="174" height="174"></canvas></figure></div>
      <p class="wg-dit" id="wg-dit" aria-live="polite">${T.peinsAide}</p><div class="wg-choix fils">${this.choix.map((m, k) => `<button data-k="${k}"><canvas width="56" height="56"></canvas>${esc(this.nom(m))}</button>`).join('')}</div><button class="btn dark wg-aide">${T.aide}</button></div>`;
    el.querySelectorAll('.wg-choix button').forEach((b, k) => { const c = b.firstChild.getContext('2d'); clothBg(c, 56, 56); drawMotif(c, this.choix[k], 4, 4, 48); b.addEventListener('click', () => this.peindre(k)); });
    el.querySelector('.wg-aide').addEventListener('click', () => { this.aides++; this.montrer(); }); this.dessiner();
  }
  attendu() { return this.choix.indexOf(this.tpl[this.vides[this.k]]); }
  dire(t, c = '') { const e = $('#wg-dit'); e.textContent = t; e.className = 'wg-dit ' + c; }
  montrer() { const k = this.attendu(); if (k < 0) return; briller(this.el, this.el.querySelector(`.wg-choix [data-k="${k}"]`)); this.dire(X(this.g).peinsCest(this.nom(this.choix[k]))); }
  peindre(k) {
    if (this.k >= this.vides.length) return; const T = X(this.g), A = this.g.audio;
    if (k !== this.attendu()) { this.fautes++; A.note(0, 0.3); return ++this.rate > 1 ? this.montrer() : this.dire(T.peinsNon, 'non'); }
    this.grille[this.vides[this.k++]] = this.choix[k]; this.rate = 0; A.play('collect'); briller(this.el); this.dire(T.peinsOui(this.k, this.vides.length), 'oui'); this.dessiner();
    if (this.k === this.vides.length) this.passe = setTimeout(() => reussir(this.mg, 'korhogo', 4, this.fautes + this.aides, $('#tg-toile').toDataURL()), 800);
  }
  dessiner() {
    for (const [id, L] of [['#tg-modele', this.tpl], ['#tg-toile', this.grille]]) {
      const c = $(id).getContext('2d'), v = this.vides[this.k]; clothBg(c, 174, 174); L.forEach((m, i) => { if (m) drawMotif(c, m, (i % 3) * 58 + 4, Math.floor(i / 3) * 58 + 4, 50); });
      if (v !== undefined) { c.strokeStyle = '#b84a27'; c.lineWidth = 4; c.strokeRect((v % 3) * 58 + 3, Math.floor(v / 3) * 58 + 3, 52, 52); }
    }
  }
  onKey(e) { const n = parseInt(e.key, 10); if (n >= 1 && n <= 4) this.peindre(n - 1); }
  destroy() { clearTimeout(this.passe); }
}

/* ---------------- Balafon : trois airs courts, sans vies ---------------- */
class BalafonGuide {
  constructor(mg) { this.mg = mg; this.g = mg.g; this.fautes = this.aides = this.rate = 0; this.air = 0; this.t = []; this.airs = [2, 3, 4].map(n => { const L = []; while (L.length < n) { const k = Math.floor(Math.random() * 5); if (k !== L[L.length - 1]) L.push(k); } return L; }); }
  mount(el) {
    const T = X(this.g); this.el = el;
    el.innerHTML = `<div class="wv-guide wg-bal"><h3 id="bg-titre"></h3><p class="wg-dit" id="wg-dit" aria-live="polite"></p><div class="bal-dots" id="bal-dots"></div><div class="bal-frame">${[0, 1, 2, 3, 4].map(i => `<button class="bal-bar" data-i="${i}" style="height:${150 - i * 12}px"><span>${i + 1}</span><i style="width:${44 - i * 3}px;height:${44 - i * 3}px"></i></button>`).join('')}</div>
      <div class="wg-boutons"><button class="btn dark wg-aide" id="bg-encore">${T.encore}</button><button class="btn dark wg-aide" id="bg-aide">${T.aide}</button></div></div>`;
    el.querySelectorAll('.bal-bar').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); this.frapper(+b.dataset.i); }));
    $('#bg-encore').addEventListener('click', () => { if (this.phase === 'jeu') this.jouer(); }); $('#bg-aide').addEventListener('click', () => { if (this.phase === 'jeu') { this.aides++; this.montrer(); } }); this.jouer();
  }
  plusTard(f, ms) { this.t.push(setTimeout(f, ms)); }
  dire(t, c = '') { const e = $('#wg-dit'); e.textContent = t; e.className = 'wg-dit ' + c; }
  lame(i) { return this.el.querySelectorAll('.bal-bar')[i]; }
  sonner(i) { const b = this.lame(i); b.classList.add('hit'); this.plusTard(() => b.classList.remove('hit'), 240); this.g.audio.note(i, 0.9); }
  points() { $('#bal-dots').innerHTML = this.airs[this.air].map((_, i) => `<i class="${i < this.k ? 'done' : i === this.k && this.phase === 'jeu' ? 'cur' : ''}">${i < this.k ? '♪' : ''}</i>`).join(''); }
  jouer() {
    const T = X(this.g), L = this.airs[this.air]; this.phase = 'ecoute'; this.k = 0; briller(this.el); $('#bg-titre').textContent = T.joue(this.air + 1, this.airs.length); this.dire(T.ecoute); this.points();
    L.forEach((n, i) => this.plusTard(() => this.sonner(n), 700 + i * 750)); this.plusTard(() => { this.phase = 'jeu'; this.dire(T.atoi); this.points(); if (this.rate > 1) this.montrer(); }, 700 + L.length * 750);
  }
  attendu() { return this.airs[this.air][this.k]; }
  montrer() { briller(this.el, this.lame(this.attendu())); this.dire(X(this.g).joueCest); }
  frapper(i) {
    if (this.phase !== 'jeu') return; const T = X(this.g); this.sonner(i);
    if (i !== this.attendu()) { this.fautes++; if (++this.rate > 1) return this.montrer(); this.phase = 'attente'; this.dire(T.joueNon, 'non'); return this.plusTard(() => this.jouer(), 1000); }
    const guide = !!this.el.querySelector('.brille'); this.k++; briller(this.el); this.points(); if (this.k < this.airs[this.air].length) { if (guide) this.montrer(); return; }
    this.phase = 'attente'; this.rate = 0; this.dire(T.joueOui, 'oui'); this.plusTard(() => { if (++this.air < this.airs.length) this.jouer(); else reussir(this.mg, 'balafon', 3, this.fautes + this.aides); }, 900);
  }
  onKey(e) { const n = parseInt(e.key, 10); if (n >= 1 && n <= 5) this.frapper(n - 1); }
  destroy() { this.t.forEach(clearTimeout); }
}

/* ---------------- Masques : les observer et ne pas les confondre (fiches du jeu) ---------------- */
class MasquesGuide {
  constructor(mg) { this.mg = mg; this.g = mg.g; this.fautes = this.aides = 0; this.i = 0; this.L = [...shuffle(MASK_IDS.filter(m => m !== 'we')).slice(0, 2), 'we']; }
  mount(el) { this.el = el; el.innerHTML = '<div class="mg-masks wg-masques"><div class="mk-stage" id="mk-stage"></div><div class="mk-panel" id="mg-panneau"></div></div>'; this.montrerMasque(); }
  origine(m) { return lg(this.g) === 'en' ? EN_ORIGINES[m] : MASK_ORIGINS[m]; }
  montrerMasque() {
    const T = X(this.g), m = this.L[this.i], st = $('#mk-stage'); this.rate = 0; this.ok = false; this.rep = shuffle([m, ...shuffle(MASK_IDS.filter(x => x !== m)).slice(0, 2)]);
    this.g.preview.show(st, normalizeModel(buildObjectModel(m), 1), 'inspect'); this.g.preview.enableInspect(st);
    $('#mg-panneau').innerHTML = `<b>${T.masque(this.i + 1, this.L.length)}</b><p class="mk-q">${T.masqueQ}</p><div class="mk-answers">${this.rep.map((r, k) => `<button class="mk-a" data-k="${k}">${esc(this.origine(r))}</button>`).join('')}</div><p class="wg-dit" id="wg-dit" aria-live="polite">${T.masqueAide}</p><button class="btn dark wg-aide">${T.aide}</button>`;
    this.el.querySelectorAll('.mk-a').forEach((b, k) => b.addEventListener('click', () => this.repondre(k))); this.el.querySelector('.wg-aide').addEventListener('click', () => this.ok ? this.suivant() : (this.aides++, this.montrer()));
  }
  attendu() { return this.rep.indexOf(this.L[this.i]); }
  dire(t, c = '') { const e = $('#wg-dit'); e.textContent = t; e.className = 'wg-dit ' + c; }
  montrer() { briller(this.el, this.el.querySelectorAll('.mk-a')[this.attendu()]); this.dire(X(this.g).masqueCest); }
  repondre(k) {
    if (this.ok) return; const T = X(this.g), B = this.el.querySelectorAll('.mk-a');
    if (k !== this.attendu()) { this.fautes++; this.g.audio.play('click'); B[k].disabled = true; B[k].classList.add('non'); return ++this.rate > 1 ? this.montrer() : this.dire(T.masqueNon, 'non'); }
    this.ok = true; briller(this.el); B[k].classList.add('good'); B.forEach(b => { b.disabled = true; }); this.g.audio.play('collect'); this.dire(`${T.masqueOui} ${OBJECTS[this.L[this.i]].name}.`, 'oui'); const s = this.el.querySelector('.wg-aide'); s.textContent = T.suivant; s.classList.replace('dark', 'green'); s.focus({ preventScroll: true });
  }
  suivant() { if (++this.i < this.L.length) this.montrerMasque(); else { this.g.preview.hide(); reussir(this.mg, 'we', 3, this.fautes + this.aides); } }
  onKey(e) { const n = parseInt(e.key, 10); if (n >= 1 && n <= 3 && !this.el.querySelectorAll('.mk-a')[n - 1].disabled) this.repondre(n - 1); }
  destroy() { this.g.preview.hide(); }
}
const GUIDES = { kita: TissageGuide, korhogo: ToileGuide, balafon: BalafonGuide, we: MasquesGuide };

/* ---------------- Dans la partie ---------------- */
Object.assign(Game.prototype, {
  /** Objet révélé dont l'atelier reste à faire : { id, objet, atelier }, ou null. Pendant les premiers pas, la question simple suffit */
  aFaire() {
    const S = this.state, w = this.world; if (!w || w.isMuseum || !S.collected.size) return null;
    for (const [id, s] of Object.entries(SAVOIRS)) {
      const objet = w.objects.find(o => o.id === id && o.status === 'unlocked'); if (!objet || S.mgWon(s.jeu) || this.releves?.has(id)) continue;
      const atelier = (w.stations || []).find(x => x.def.game === s.jeu); if (atelier) return { id, objet, atelier };
    }
    return null;
  },
  /** Vrai quand le repère de la mission est l'atelier */
  versAtelier() { const a = this.aFaire(); return !!a && !this.piste && this.objectiveTarget()?.pos === a.atelier.pos; },
  ouvrirSavoir(id) {
    const mg = this.mg; mg.destroyCur(); mg.id = SAVOIRS[id].jeu; mg.level = 0; mg.header(X(this).titre); mg.body().innerHTML = ''; mg.cur = new GUIDES[id](mg); this.ui.openOverlay('mg'); mg.cur.mount(mg.body());
  },
  savoirFini(id) { (this.releves ||= new Set()).add(id); this.savoir = false; this.savoirFait = id; if (!this.piste) this.retour = this.world.objects.find(o => o.id === id) || null; this.ui.updateMission(); this.objT = 1; },
});
const dialogueBase = Game.prototype.openDialog;
Game.prototype.openDialog = function (rec) { if (Object.values(SAVOIRS).some(s => s.griot === rec.def.id) && !this.state.heard.has(rec.def.id)) this.savoir = true; return dialogueBase.call(this, rec); };
const releverBase = Game.prototype.relever;
Game.prototype.relever = function (rec) {
  const s = SAVOIRS[rec.id]; if (!s) return releverBase.call(this, rec);
  if (this.aFaire()?.id === rec.id) { this.savoir = true; this.faceTo(rec.pos); this.audio.play('dialog'); this.ui.toast(`${s.icone} ${esc(Y(this, rec.id).avant)}`, true, 5500); this.ui.updateMission(); this.objT = 1; return false; }
  return this.state.mgWon(s.jeu) || releverBase.call(this, rec);
};
const interagirBase = Game.prototype.interact;
Game.prototype.interact = function (rec = this.near) {
  if (rec && rec.kind === 'station' && this.mode === 'play' && !this.ui.overlays.length && !this.busy) { const a = this.aFaire(); if (a && a.atelier.def.game === rec.def.game) { this.faceTo(rec.pos); return this.ouvrirSavoir(a.id); } }
  return interagirBase.call(this, rec);
};
const objectifBase = Game.prototype.objectiveTarget;
Game.prototype.objectiveTarget = function () {
  const o = objectifBase.call(this), a = !this.piste && this.aFaire(); if (!a || (this.retour && o?.pos === this.retour.pos && this.retour !== a.objet)) return o;
  return this.savoir || o?.pos === a.objet.pos ? { pos: a.atelier.pos, name: a.atelier.def.name } : o;
};
const lieuBase = Game.prototype.lieuSuivant;
Game.prototype.lieuSuivant = function () { const o = lieuBase.call(this), a = this.aFaire(); return a && o?.pos === a.objet.pos ? { pos: a.atelier.pos, name: a.atelier.def.name } : o; };
/** Choisir une autre mission dans le journal rend la main au joueur */
const actionBase = Game.prototype.action;
Game.prototype.action = function (act, el) { if (act === 'track') this.savoir = false; return actionBase.call(this, act, el); };
const majBase = Game.prototype.update;
Game.prototype.update = function (dt) {
  majBase.call(this, dt); if (!this.world || (this.savoirT = (this.savoirT || 0) + dt) < 0.3) return; this.savoirT = 0;
  const v = this.versAtelier(); if (v !== this.savoirVu) { this.savoirVu = v; this.ui.updateMission(); }
};
const missionBase = UI.prototype.updateMission;
UI.prototype.updateMission = function () {
  missionBase.call(this); const g = this.g; if (!g.world || g.debutant()) return; const T = X(g);
  const a = g.versAtelier() && g.aFaire(), k = g.savoirFait, o = a ? Y(g, a.id) : null;
  if (o) { $('#mission-title').textContent = T.titre; $('#mission-quest').textContent = o.quete; $('#mission-text').textContent = o.but; }
  else if (k && g.retour?.id === k && g.retour.status === 'unlocked') { $('#mission-title').textContent = T.titre; $('#mission-quest').textContent = OBJECTS[k].name; $('#mission-text').textContent = Y(g, k).retour; }
};

/* ---------------- L'enquête : la page déchirée, en tête du journal des missions ---------------- */
const missionsBase = UI.prototype.jr_missions;
UI.prototype.jr_missions = function () {
  const S = this.S, vus = ENQUETE.morceaux.map((_, i) => S.cines.has('outro-' + i)), n = vus.filter(Boolean).length, fin = S.questDone('final');
  return `<section class="enquete"><h3>🔎 ${ENQUETE.titre}</h3><p>${ENQUETE.question.replace(' ?', '\u00a0?')}</p><ol>${ENQUETE.morceaux.map((m, i) => `<li class="${vus[i] ? 'vu' : ''}">${vus[i] ? m : `<span>${ENQUETE.vide}</span>`}</li>`).join('')}</ol><p><b>${fin ? ENQUETE.resolu : n === 4 ? ENQUETE.complet : ENQUETE.aide}</b> <small>${ENQUETE.note}</small></p></section>` + missionsBase.call(this);
};
