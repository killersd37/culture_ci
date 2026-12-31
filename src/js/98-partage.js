import * as THREE from 'three';
import PA from '../donnees/partage.json';
import DEFIS from '../donnees/defis.json';
import { BALAFON_LEVELS, KORHOGO_LEVELS, MASK_LEVELS, MG_INFO, THREADS, WEAVING_LEVELS } from '../data/d-minigames.js';
import { ACHIEVEMENTS } from '../data/b-quests.js';
import { STATIONS } from '../data/a-story.js';
import { WORLDS } from './10-config-data.js';
import { $, esc, makeNPC } from './20-core.js';
import { MiniGames } from './50-minigames.js';
import { UI } from './90-game.js';
import { Game } from './92-game.js';
import { fenetre } from './98-chez-toi.js';

/* =====================================================================
   PARTAGE — défi du jour, mode sans fin, album photo, défi envoyé à un ami,
   jeu à deux et conteur de passage. Rien n'est envoyé tout seul : le partage
   ouvre l'application choisie par la personne, avec un message qu'elle relit.
   Textes : donnees/partage.json. Faits notés dans S.cines (jour:, photo:, conteur:) ;
   records du mode sans fin dans les réglages ; photos sur l'appareil.
   ===================================================================== */
const met = (s, ...v) => v.reduce((t, x) => t.replace(/%[sd]/, x), s), en = g => g.state.settings.lang === 'en', tx = (g, L) => L[en(g) ? 1 : 0];
const JEUX = Object.keys(MG_INFO).sort(), nomJeu = id => MG_INFO[id].name, SITE = 'https://culturecigame.vercel.app/';
export const date = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const semaine = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 + 3) / 7); // change le lundi
/** Hasard réglable : la même graine donne la même manche à tout le monde */
const graine = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0; let t = Math.imul(h ^ (h >>> 13), 3266489909); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }; };
const avecHasard = (r, f) => { const m = Math.random; Math.random = r; try { return f(); } finally { Math.random = m; } };
const melange = (L, r) => { const a = [...L]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------------- 1. Manches libres (mêmes règles que sur PC et Android) ---------------- */
function manche(id, p, r) {
  const n2 = x => Math.floor(x / 2); switch (id) {
    case 'weaving': { const F = melange(THREADS.map(t => t.id), r).slice(0, Math.min(2 + n2(p + 1), 4)), B = []; for (let b = 0; b < Math.min(1 + Math.floor(p / 3), 3); b++) { const s = F.map((_, i) => i); while (s.length < Math.min(5 + p, 12)) s.push(Math.floor(r() * F.length)); B.push(melange(s, r)); } return { threads: F, strips: B, timer: p < 4 ? 0 : Math.max(3, 9 - p) }; }
    case 'balafon': return { bars: p < 3 ? 5 : 7, start: 3 + p, rounds: 1, need: 1, lives: 1, tempo: Math.max(300, 650 - 35 * p) };
    case 'korhogo': return { cols: p < 2 ? 3 : 4, rows: p < 4 ? 3 : 4, empty: Math.min(4 + p, (p < 2 ? 3 : 4) * (p < 4 ? 3 : 4) - 2), hideAfter: Math.max(3, 11 - p) };
    case 'masks': return { origin: 1, feature: 1 + Math.min(n2(p), 2), memory: 1, timer: Math.max(5, 16 - p) };
    case 'pesee': return { poids: [1, 2, 3, 5, 8, 12, 17, 24].slice(0, Math.min(4 + n2(p), 8)), tours: 1, levees: Math.max(3, 6 - n2(p)), aveugle: p >= 4 };
    case 'poterie': { const n = Math.min(5 + p, 10); return { profil: Array.from({ length: n }, (_, i) => +Math.min(0.96, Math.max(0.25, 0.38 + 0.52 * Math.sin(Math.PI * (i + 0.6) / (n + 0.6)) + r() * 0.1 - 0.05)).toFixed(2)), vitesse: Math.min(1.5, 0.5 + 0.09 * p), tolerance: Math.max(0.045, 0.1 - 0.007 * p), cuisson: Math.max(3.5, 7 - 0.35 * p), marge: Math.max(0.1, 0.24 - 0.014 * p) }; }
    case 'danse': return { temps: Math.max(0.4, 0.75 - 0.03 * p), pas: 12 + 2 * p, besoin: Math.min(0.9, 0.6 + 0.03 * p), demi: Math.min(0.5, 0.06 * p) };
  } return { duree: 14 + p, zone: Math.max(0.12, 0.3 - 0.018 * p), baisse: 0.1 + 0.012 * p, remuer: Math.max(3, 7 - 0.35 * p), erreurs: Math.max(0, 2 - n2(p)) };
}
const niveaux = id => ({ weaving: WEAVING_LEVELS, balafon: BALAFON_LEVELS, korhogo: KORHOGO_LEVELS, masks: MASK_LEVELS }[id] || MG_INFO[id].niveaux), LIBRE = 3;
const mondeDe = id => WORLDS.findIndex(w => (STATIONS[w.id] || []).some(s => s.game === id));
export const jeuDuJour = g => { const L = JEUX.filter(k => { const m = mondeDe(k); return m < 1 || g.state.isWorldUnlocked(m); }), r = graine(date()); return L[Math.floor(r() * L.length)]; };
const introBase = MiniGames.prototype.renderIntro, fermerBase = MiniGames.prototype.close, finirBase = MiniGames.prototype.finish, libreBase = MiniGames.prototype.unlocked, variantes = MiniGames.prototype.start;
MiniGames.prototype.unlocked = function (n) { return !!this.libre || libreBase.call(this, n); };
/** mode : jour, infini, ami ou duo ; p : difficulté ; g0 : graine */
MiniGames.prototype.lancerLibre = function (id, o) {
  this.id = id; this.libre = o; const r = graine(o.graine), fixe = typeof o.p === 'string' ? +o.p[1] : -1; if (fixe < 0) niveaux(id)[LIBRE] = manche(id, o.p, r); // un niveau du jeu, ou une manche libre
  if (id === 'korhogo') { this.variantAvant ??= this.variant; this.variant = fixe < 0 || o.graine === 'motifs' ? 'motifs' : 'puzzle'; }
  if (!this.g.ui.overlays.includes('mg')) this.g.ui.openOverlay('mg'); avecHasard(r, () => variantes.call(this, fixe < 0 ? LIBRE : fixe)); const c = this.cur; if (c?.nextRound && id === 'balafon') { const n = c.nextRound; c.nextRound = function () { return avecHasard(r, () => n.call(this)); }; }
  this.header({ jour: '☀️ ' + tx(this.g, PA.jour.titre), infini: '♾️ ' + met(tx(this.g, PA.infini.manche), o.p + 1), ami: '🤝 ' + tx(this.g, PA.partage.relever), duo: '👥 ' + met(tx(this.g, PA.duo.joueur), (o.tour || 0) + 1) }[o.mode]);
};
const quitterLibre = m => { if (!m.libre) return; niveaux(m.id).length = 3; m.libre = null; if (m.variantAvant) { m.variant = m.variantAvant; m.variantAvant = undefined; } };
MiniGames.prototype.close = function () { quitterLibre(this); return fermerBase.call(this); };
MiniGames.prototype.renderIntro = function () {
  quitterLibre(this); if (this.level === LIBRE) this.level = 0; introBase.call(this); const g = this.g, rec = g.state.settings.infini?.[this.id] || 0, jour = jeuDuJour(g) === this.id;
  this.body().querySelector('.mg-actions').insertAdjacentHTML('beforebegin', `<div class="mg-libre">${jour ? `<button class="btn" data-act="defi-jour">☀️ ${esc(tx(g, PA.jour.titre))}</button>` : ''}<button class="btn" data-act="sans-fin">♾️ ${esc(tx(g, PA.infini.titre))}</button><small>${esc(tx(g, PA.infini.aide))}${rec ? ' ' + esc(met(tx(g, PA.infini.record), rec)) : ''}</small></div>`);
};
MiniGames.prototype.finish = function (res) {
  const o = this.libre, g = this.g, S = g.state; if (!o) { finirBase.call(this, res); this.dernier = { id: this.id, p: 'L' + this.level, graine: this.id === 'korhogo' ? this.variant : 'n', score: res.score }; if (res.success) this.body().querySelector('.mg-actions').insertAdjacentHTML('beforeend', `<button class="btn" data-act="partager">📣 ${esc(tx(g, PA.partage.bouton))}</button>`); return; }
  this.cur = null; g.audio.play(res.success ? 'victory' : 'deny'); if (o.mode === 'duo') return duoFini(g, res.score);
  const id = this.id; let t = '', boutons = ''; this.dernier = { id, p: o.p, graine: o.graine, score: res.score };
  if (o.mode === 'jour') { const c = 'jour:' + date(); if (res.success && !S.cines.has(c)) { S.cines.add(c); S.addXP(30, 'jour'); S.save(); g.achievements.check(); t = met(tx(g, PA.jour.gagne), 30); } else if (res.success) t = tx(g, PA.jour.fait); }
  if (o.mode === 'infini') { const n = o.p + (res.success ? 1 : 0), R = S.settings.infini ||= {}; if (n > (R[id] || 0)) { R[id] = n; S.saveSettings(); } t = met(tx(g, PA.infini.fin), n) + ' · ' + met(tx(g, PA.infini.record), R[id] || 0); if (res.success) boutons = `<button class="btn green" data-act="sans-fin-suite">${esc(tx(g, PA.infini.suite))}</button>`; }
  if (o.mode === 'ami') t = met(tx(g, res.score > o.cible ? PA.partage.gagne : PA.partage.perdu), res.score, o.cible);
  this.header(en(g) ? 'Result' : 'Résultat'); this.body().innerHTML = `<div class="mg-result ${res.success ? 'win' : 'lose'}"><div class="mg-badge">${res.success ? MG_INFO[id].icon : '🔁'}</div><h2>${res.success ? (en(g) ? 'Well done!' : 'Réussi !') : (en(g) ? 'Not quite…' : 'Pas tout à fait…')}</h2><p class="mg-score">Score : <b>${res.score}</b> / ${res.max}</p>${t ? `<p><b>${esc(t)}</b></p>` : ''}
    <div class="mg-actions">${boutons}<button class="btn" data-act="libre-encore">${en(g) ? 'Play again' : 'Rejouer'}</button><button class="btn" data-act="partager">📣 ${esc(tx(g, PA.partage.bouton))}</button><button class="btn dark" data-act="mg-close">${en(g) ? 'Quit' : 'Quitter'}</button></div></div>`;
};

/* ---------------- 2. Défi envoyé à un ami ---------------- */
export const lienDefi = d => `${SITE}?defi=${[d.id, d.p, encodeURIComponent(d.graine), d.score].join('.')}`;
/** Lit un lien reçu ; tout ce qui n'a pas la bonne forme est ignoré */
export function lireDefi(q) { const m = /^([a-z]+)\.(L[0-2]|\d{1,2})\.([\w-]{1,24})\.(\d{1,6})$/.exec(new URLSearchParams(q).get('defi') || ''); return m && JEUX.includes(m[1]) && (m[2][0] === 'L' || +m[2] < 20) ? { id: m[1], p: m[2][0] === 'L' ? m[2] : +m[2], graine: m[3], cible: +m[4] } : null; }
async function partager(g) {
  const d = g.mg.dernier; if (!d) return; const lien = lienDefi(d), text = met(tx(g, PA.partage.texte), d.score, nomJeu(d.id));
  if (navigator.share) { try { await navigator.share({ title: 'Le Voyage des Griots', text, url: lien }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const w = window.open('https://wa.me/?text=' + encodeURIComponent(text + ' ' + lien), '_blank', 'noopener'); if (!w) { try { await navigator.clipboard.writeText(text + ' ' + lien); g.ui.toast('📋 ' + esc(tx(g, PA.partage.copie)), true, 4000); } catch { /* rien à copier */ } }
}
let recu = typeof location === 'object' ? lireDefi(location.search) : null;

/* ---------------- 3. À deux, chacun son tour ---------------- */
let duo = null;
const panneauDuo = (g, html) => { if (g.ui.overlays.includes('bilan')) $('#bilan-corps').innerHTML = html; else fenetre(g, html); };
const quitterDuo = g => { duo = null; g.ui.closeOverlay('bilan'); };
function ouvrirDuo(g) { duo = null; panneauDuo(g, `<div class="ribbon">👥 ${esc(tx(g, PA.duo.titre))}</div><p>${esc(tx(g, PA.duo.aide))}</p><div class="bilan-b"><button class="btn green" data-act="duo-jeu" data-id="quiz">${esc(tx(g, PA.duo.quiz))}</button><button class="btn green" data-act="duo-jeu" data-id="balafon">${esc(tx(g, PA.duo.balafon))}</button><button class="btn dark" data-act="fenetre-ok">${en(g) ? 'Close' : 'Fermer'}</button></div>`); }
function duoTour(g) { panneauDuo(g, `<div class="ribbon">👥 ${esc(met(tx(g, PA.duo.joueur), duo.tour + 1))}</div><h2>${esc(met(tx(g, PA.duo.passe), duo.tour + 1))}</h2><p>${duo.pts.join(' – ')}</p><button class="btn green" data-act="duo-pret">${esc(tx(g, PA.duo.pret))}</button>`); }
function duoQuestion(g) { const k = duo.L[duo.n], Q = DEFIS.questions[k][en(g) ? 'en' : 'fr'], o = melange([0, 1, 2], Math.random); duo.bon = o.indexOf(0); panneauDuo(g, `<div class="ribbon">${esc(met(tx(g, PA.duo.joueur), duo.tour + 1))} · ${duo.pts.join(' – ')}</div><h2>${esc(Q.q.replace(/ ([?!:;»])/g, "\u00a0$1"))}</h2><div class="duo-r">${o.map((i, j) => `<button class="btn" data-act="duo-rep" data-id="${j}">${esc(Q.r[i])}</button>`).join('')}</div>`); }
function duoFin(g) { const [a, b] = duo.pts; panneauDuo(g, `<div class="ribbon">👥 ${esc(tx(g, PA.duo.titre))}</div><h2>${esc(a === b ? tx(g, PA.duo.egal) : met(tx(g, PA.duo.gagne), a > b ? 1 : 2))}</h2><p>${esc(met(tx(g, PA.duo.score), a, b))}</p><div class="bilan-b"><button class="btn green" data-act="duo-jeu" data-id="${duo.jeu}">${esc(tx(g, PA.duo.revanche))}</button><button class="btn dark" data-act="duo-fin">${en(g) ? 'Close' : 'Fermer'}</button></div>`); g.audio.play('victory'); }
function duoFini(g, score) { duo.pts[duo.tour] += score; g.mg.close(); duo.tour ^= 1; duo.n++; if (duo.n >= 6) duoFin(g); else duoTour(g); }

/* ---------------- 4. Album photo ---------------- */
const CLE = 'griots-album', V3 = new THREE.Vector3(), album = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } };
function sujetVu(g) {
  const w = g.world, cam = g.engine.camera, p = g.player.pos; let loin = null; for (const s of PA.album.sujets[w.def.id] || []) {
    const o = s.tam ? w.tam?.m.position : s; if (!o) continue; V3.set(o.x, (s.tam ? o.y : w.heightAt(o.x, o.z)) + s.h, o.z).project(cam); if (Math.abs(V3.x) > 0.7 || Math.abs(V3.y) > 0.8 || V3.z > 1) continue;
    if (Math.hypot(o.x - p.x, o.z - p.z) <= s.d) return { s }; loin ||= s;
  } return { loin };
}
function modePhoto(g, on) {
  document.body.classList.toggle('photo', on); let e = $('#photo'); if (!e) { e = document.createElement('div'); e.id = 'photo'; document.body.append(e); }
  e.innerHTML = on ? `<i></i><div><button class="btn green" data-act="photo-prendre">📷 ${esc(tx(g, PA.album.prendre))}</button><button class="btn dark" data-act="photo-fin">✕</button></div>` : ''; g.photo = on;
}
function prendrePhoto(g) {
  g.engine.render(); const c = g.engine.renderer.domElement, i = document.createElement('canvas'), k = Math.max(480 / c.width, 270 / c.height); i.width = 480; i.height = 270; i.getContext('2d').drawImage(c, (480 - c.width * k) / 2, (270 - c.height * k) / 2, c.width * k, c.height * k); g.audio.play('click');
  const { s, loin } = sujetVu(g); if (!s) return g.ui.toast('📷 ' + esc(loin ? met(tx(g, PA.album.loin), tx(g, loin.nom)) : tx(g, PA.album.rien)), true, 4000);
  const cle = `${g.world.def.id}:${s.id}`, A = album(); A[cle] = i.toDataURL('image/jpeg', 0.72); try { localStorage.setItem(CLE, JSON.stringify(A)); } catch { /* mémoire pleine : le sujet compte quand même */ }
  if (!g.state.cines.has('photo:' + cle)) { g.state.cines.add('photo:' + cle); g.state.addXP(10, 'photo'); g.state.save(); } g.audio.play('reveal'); g.ui.toast('📷 ' + esc(met(tx(g, PA.album.bien), tx(g, s.nom))), true, 4000); g.achievements.check();
}
const recitsBase = UI.prototype.jr_recits;
UI.prototype.jr_recits = function () {
  const g = this.g, A = album(), n = [...this.S.cines].filter(c => c.startsWith('photo:')).length;
  return recitsBase.call(this) + `<h3 class="sec-h">📷 ${esc(tx(g, PA.album.titre))} · ${n} / 16</h3><p>${esc(tx(g, PA.album.aide))} <small>${esc(tx(g, PA.album.local))}</small></p><button class="btn" data-act="photo">📷 ${esc(tx(g, PA.album.ouvrir))}</button><div class="album">${WORLDS.flatMap(w => PA.album.sujets[w.id].map(s => { const c = `${w.id}:${s.id}`, ok = this.S.cines.has('photo:' + c); return `<figure class="${ok ? '' : 'locked'}">${ok && A[c]?.startsWith('data:image/jpeg') ? `<img src="${A[c]}" alt="${esc(tx(g, s.nom))}">` : `<div>${ok ? '✓' : '?'}</div>`}<figcaption>${esc(tx(g, s.nom))}<small>${esc(w.name)}</small></figcaption></figure>`; })).join('')}</div>`;
};

/* ---------------- 5. Le conteur de passage ---------------- */
export const conteurDe = (s = semaine()) => ({ s, monde: WORLDS[s % 4].id, e: PA.conteur.enigmes[s % PA.conteur.enigmes.length] });
function poserConteur(g, w) {
  const c = conteurDe(); w.conteur = null; if (c.monde !== w.def.id) return; const [px, pz] = PA.conteur.places[c.monde], [x, z] = w.findFree(px, pz, 0.7), h = makeNPC({ id: 'conteur-passage', look: { outfit: 'stripes:0x2f6f94:0xf2efe6', elder: true } });
  h.root.position.set(x, w.heightAt(x, z), z); w.group.add(h.root); const r = { kind: 'conteur', id: 'conteur', def: { name: tx(g, PA.conteur.nom) }, invite: tx(g, PA.conteur.invite), pos: h.root.position, h }; w.interactables.push(r); w.updaters.push(dt => h.update(dt, {})); w.col.circle(x, z, 0.4); w.conteur = r;
}
function ecouterConteur(g, dit) {
  const C = PA.conteur, c = conteurDe(), fait = g.state.cines.has('conteur:' + c.s), o = melange([0, 1, 2], Math.random); if (g.world.conteur) g.world.conteur.bon = o.indexOf(0);
  fenetre(g, `<div class="ribbon">${esc(tx(g, C.nom))}</div><p><small>${esc(tx(g, C.role))}</small></p><p>${esc(tx(g, dit || (fait ? C.deja : C.accueil)))}</p>${fait || dit ? '' : `<h2>${esc(tx(g, c.e.q))}</h2><div class="duo-r">${o.map((i, j) => `<button class="btn" data-act="conteur-rep" data-id="${j}">${esc(tx(g, c.e.r[i]))}</button>`).join('')}</div>`}<button class="btn dark" data-act="fenetre-ok">${en(g) ? 'Goodbye' : 'Au revoir'}</button>`);
}
ACHIEVEMENTS.push({ id: 'photographe', icon: '📷', name: 'L’œil du voyageur', desc: 'Photographier les seize sujets de l’album.', test: S => [...S.cines].filter(c => c.startsWith('photo:')).length >= 16 },
  { id: 'jours', icon: '☀️', name: 'Un jour après l’autre', desc: 'Réussir trois défis du jour.', test: S => [...S.cines].filter(c => c.startsWith('jour:')).length >= 3 });

/* ---------------- Branchements ---------------- */
const actionBase = Game.prototype.action, interagirBase = Game.prototype.interact, majBase = Game.prototype.majVie;
Game.prototype.interact = function (rec = this.near) { if (rec?.kind !== 'conteur') return interagirBase.call(this, rec); if (this.mode !== 'play' || this.ui.overlays.length || this.busy) return; this.faceTo(rec.pos); this.audio.play('dialog'); ecouterConteur(this); };
Game.prototype.action = function (act, el) {
  const id = el?.dataset?.id, M = this.mg; switch (act) {
    case 'defi-jour': if (this.ui.overlays.includes('pause')) this.ui.closeOverlay('pause'); return M.lancerLibre(jeuDuJour(this), { mode: 'jour', p: 2, graine: date() });
    case 'sans-fin': return M.lancerLibre(M.id, { mode: 'infini', p: 0, graine: 'i' + Math.floor(Math.random() * 1e9) });
    case 'sans-fin-suite': return M.lancerLibre(M.id, { mode: 'infini', p: M.libre.p + 1, graine: 'i' + Math.floor(Math.random() * 1e9) });
    case 'libre-encore': return M.lancerLibre(M.id, { ...M.libre, p: M.libre.mode === 'infini' ? 0 : M.libre.p });
    case 'partager': return partager(this);
    case 'defi-ami': { const d = recu; recu = null; this.ui.closeOverlay('bilan'); return d && M.lancerLibre(d.id, { mode: 'ami', p: d.p, graine: d.graine, cible: d.cible }); }
    case 'duo': if (this.ui.overlays.includes('pause')) this.ui.closeOverlay('pause'); return ouvrirDuo(this);
    case 'duo-jeu': duo = { jeu: id, tour: 0, n: 0, pts: [0, 0], graine: 'd' + Math.floor(Math.random() * 1e9), L: melange(Object.keys(DEFIS.questions), Math.random).slice(0, 10) }; return duoTour(this);
    case 'duo-pret': if (!duo) return; if (duo.jeu === 'quiz') return duoQuestion(this); this.ui.closeOverlay('bilan'); return M.lancerLibre('balafon', { mode: 'duo', p: duo.n >> 1, graine: duo.graine + (duo.n >> 1), tour: duo.tour });
    case 'duo-rep': { if (!duo) return; const ok = +id === duo.bon, B = document.querySelectorAll('.duo-r .btn'); if (B[0].disabled) return; B.forEach((b, i) => { b.disabled = true; if (i === duo.bon) b.classList.add('green'); }); this.audio.play(ok ? 'reveal' : 'deny'); if (ok) duo.pts[duo.tour]++; duo.tour ^= 1; duo.n++; const d = duo; setTimeout(() => { if (duo === d) { if (duo.n >= duo.L.length) duoFin(this); else duoTour(this); } }, 1200); return; }
    case 'duo-fin': return quitterDuo(this);
    case 'photo': this.ui.closeAll(); return modePhoto(this, true); case 'photo-fin': return modePhoto(this, false); case 'photo-prendre': return prendrePhoto(this);
    case 'conteur-rep': { const c = conteurDe(), ok = +id === this.world.conteur?.bon; this.ui.closeOverlay('bilan'); this.audio.play(ok ? 'reveal' : 'deny'); if (ok && !this.state.cines.has('conteur:' + c.s)) { this.state.cines.add('conteur:' + c.s); this.state.addXP(25, 'conteur'); this.state.save(); } return ecouterConteur(this, ok ? PA.conteur.bravo : PA.conteur.non); }
    case 'mg-close': if (M.libre?.mode === 'duo') duo = null; break;
  } return actionBase.call(this, act, el);
};
Game.prototype.majVie = function (dt) {
  majBase.call(this, dt); const w = this.world; if (w.conteur === undefined) poserConteur(this, w); if (this.photo && this.ui.overlays.length) modePhoto(this, false);
  if (this.mode !== 'play' || this.busy || this.ui.overlays.length || this.debutant()) return;
  if (recu && !this.defiVu) { this.defiVu = true; fenetre(this, `<div class="ribbon">🤝</div><h2>${esc(met(tx(this, PA.partage.recu), nomJeu(recu.id), recu.cible))}</h2><div class="bilan-b"><button class="btn green" data-act="defi-ami">${esc(tx(this, PA.partage.relever))}</button><button class="btn dark" data-act="fenetre-ok">${en(this) ? 'Later' : 'Plus tard'}</button></div>`); return; }
  const c = conteurDe(); if (this.state.collected.size && !this.state.cines.has('annonce:' + c.s) && !this.state.cines.has('conteur:' + c.s)) { this.state.cines.add('annonce:' + c.s); this.ui.toast('🎒 ' + esc(met(tx(this, PA.conteur.arrive), WORLDS.find(m => m.id === c.monde).name)), true, 6000); }
};
