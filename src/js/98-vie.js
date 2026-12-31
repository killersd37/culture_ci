import * as THREE from 'three';
import VIE from '../donnees/vie.json';
import VILLAGE from '../donnees/village.json';
import { GRIOTS, OBJECTS, WORLDS } from './10-config-data.js';
import { ACHIEVEMENTS, QUESTS } from '../data/b-quests.js';
import { CINEMATICS } from '../data/a-story.js';
import { objetModele } from './15-modeles.js';
import { $, AudioEngine, FX, M, angleLerp, esc, part, vcMesh } from './20-core.js';
import { World } from './30-world.js';
import { Director } from './40-systems.js';
import { clothBg, drawMotif } from './50-minigames.js';
import { UI } from './90-game.js';
import { Game } from './92-game.js';
import { itineraire } from './98-debut.js';
import { pages } from './98-suite.js';

/* =====================================================================
   PLUS DE VIE — un compagnon de route, des mots à porter d'un griot à
   l'autre, un village qui se souvient, une fête et un choix à la fin de
   chaque monde, un grand moment à l'image par monde.
   Fiction : tout est inventé pour le jeu. Textes : donnees/vie.json.
   Rien de nouveau dans le format des sauvegardes : les faits sont notés
   dans S.cines (mot:, lien:, garde:, fete:, moment-, tam-tam).
   ===================================================================== */
const plat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), met = (s, ...v) => v.reduce((t, x) => t.replace(/%[sd]/, x), s), fr = L => L[0];
const L_TXT = VIE.liensTextes, XP_LIEN = 20, XP_GARDE = 30, idMonde = w => w.def.id;
const vu = (g, id) => g.state.cines.has(id), noter = (g, id) => { g.state.cines.add(id); g.state.save(); };
const garde = (S, m) => VIE.gardes[m].find(c => S.cines.has(`garde:${m}:${c.id}`));
const liensPortes = S => VIE.liens.filter(l => S.cines.has('lien:' + l.de)).length;

/* ---------------- 1. Tam-Tam le cabri ---------------- */
AudioEngine.prototype.beler = function (k = 1) {
  const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime, o = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(610, t); o.frequency.linearRampToValueAtTime(520, t + 0.42); v.frequency.value = 23; vg.gain.value = 42; v.connect(vg); vg.connect(o.frequency); f.type = 'bandpass'; f.frequency.value = 1250; f.Q.value = 1.4;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13 * k, t + 0.05); g.gain.setValueAtTime(0.11 * k, t + 0.28); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.46); o.connect(f); f.connect(g); g.connect(this.sfxBus); o.start(t); v.start(t); o.stop(t + 0.5); v.stop(t + 0.5);
};
class Compagnon {
  constructor(g, w) {
    this.g = g; this.w = w; this.pas = []; this.t = 0; this.repos = 0; this.saut = 0; this.guide = null; this.m = new THREE.Group();
    const corps = objetModele('decor:chevre', 0.66, 22) || vcMesh([part(new THREE.BoxGeometry(0.24, 0.22, 0.46), 0xe9e0d0, { y: 0.38 }, 0.05), part(new THREE.BoxGeometry(0.14, 0.16, 0.2), 0xe9e0d0, { y: 0.56, z: 0.3 }, 0.05)], M.vc());
    this.corps = corps; this.m.add(corps); const col = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.017, 7, 16), new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.7 })), gre = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe0a93a, metalness: 0.5, roughness: 0.4 }));
    const boite = new THREE.Box3().setFromObject(corps), h = boite.max.y - boite.min.y; col.position.set(0, h * 0.70, boite.max.z * 0.53); col.rotation.x = 0.75; gre.position.set(0, h * 0.60, boite.max.z * 0.62); corps.add(col, gre); w.group.add(this.m);
    const p = g.player.pos; this.poser(p.x + 1.6, p.z + 1.2); this.rec = { kind: 'tam', id: 'tam', def: { name: VIE.compagnon.nom }, invite: fr(VIE.compagnon.invite), pos: this.m.position };
  }
  poser(x, z) { const [a, b] = this.w.findFree(x, z, 0.3); this.m.position.set(a, this.w.heightAt(a, b), b); this.pas = []; }
  caresser() {
    const g = this.g, t = g.lieuSuivant?.()?.pos; g.faceTo(this.m.position); g.player.h.play('interact', 0.8); this.saut = 1; g.audio.beler(); g.bursts.spawn(this.m.position.clone().setY(this.m.position.y + 0.7), 24);
    const but = t && plat(t, g.player.pos) > 5 && { x: t.x, z: t.z }, L = but && itineraire(this.w, this.m.position, but);
    if (L?.length > 1) { this.guide = { L: L.slice(1), but, t: 0 }; this.pas = []; } g.ui.toast('🐐 ' + esc(fr(this.guide ? VIE.compagnon.guide : VIE.compagnon.calme)), true, 4500);
  }
  avancer(q, v, dt) {
    const m = this.m.position, d = plat(q, m); if (d < 0.05) return d; const k = Math.min(v * dt, d); m.x += (q.x - m.x) / d * k; m.z += (q.z - m.z) / d * k; this.m.rotation.y = angleLerp(this.m.rotation.y, Math.atan2(q.x - m.x, q.z - m.z) || this.m.rotation.y, 1 - Math.exp(-dt * 9)); return d - k;
  }
  update(dt) {
    const g = this.g, w = this.w, p = g.player.pos, m = this.m.position; this.t += dt; this.saut = Math.max(0, this.saut - dt * 1.4); const barque = w.barque?.dedans, dedans = !!w.inside; this.m.visible = !w.hideChars && g.mode !== 'cine' || g.mode === 'cine' && !w.hideChars;
    let v = 0; const d = plat(m, p);
    if (!barque && !dedans) { const f = this.pas[this.pas.length - 1]; if (!f || plat(f, p) > 0.6) this.pas.push({ x: p.x, z: p.z }); if (d > 22 && !this.guide) this.poser(p.x - Math.sin(g.player.facing) * 2.4, p.z - Math.cos(g.player.facing) * 2.4); }
    const G = this.guide; if (G) {
      G.t += dt; const t = g.lieuSuivant?.()?.pos; if (G.t > 45 || !t || plat(t, G.but) > 3 || plat(p, G.but) < 3.4 || !G.L.length || barque) { this.guide = null; this.pas = [{ x: p.x, z: p.z }]; this.saut = 1; }
      else if (d > 7.5) { this.m.rotation.y = angleLerp(this.m.rotation.y, Math.atan2(p.x - m.x, p.z - m.z), 1 - Math.exp(-dt * 6)); if ((this.appel = (this.appel || 0) + dt) > 4) { this.appel = 0; this.saut = 1; g.audio.beler(0.6); } }
      else { v = d < 3 ? 7.4 : 5.2; if (this.avancer(G.L[0], v, dt) < 0.4) G.L.shift(); }
    } else if (d > 2.4 && this.pas.length && !barque) { v = d > 6 ? 8.4 : d > 3.6 ? 5.4 : 3; if (this.avancer(this.pas[0], v, dt) < 0.35 || this.pas.length > 60) this.pas.shift(); }
    if (v) this.repos = 0; else this.repos += dt; const broute = !v && this.repos > 3 && this.t % 9 > 4.5, fete = !!w.av?.fete?.danse;
    m.y = w.heightAt(m.x, m.z) + (v ? Math.abs(Math.sin(this.t * 13)) * 0.07 : 0) + Math.abs(Math.sin(this.saut * Math.PI * 2)) * 0.32 + (fete ? Math.abs(Math.sin(this.t * 9.8)) * 0.2 : 0);
    this.corps.rotation.x += ((broute ? 0.16 + Math.sin(this.t * 6) * 0.03 : 0) - this.corps.rotation.x) * Math.min(1, dt * 6); this.corps.rotation.z = v ? Math.sin(this.t * 13) * 0.05 : 0; if (fete) this.m.rotation.y += dt * 2.4;
  }
}

/* ---------------- 2. Les mots des griots ---------------- */
Object.assign(Game.prototype, {
  /** Mots à recevoir puis à confier, avant de quitter un griot. null : rien à dire */
  adieu(rec = this.dlg?.rec) {
    const id = rec?.id, S = this.state; if (!GRIOTS[id] || S.slot == null) return null; const recu = VIE.liens.find(l => l.a === id && vu(this, 'mot:' + l.de) && !vu(this, 'lien:' + l.de)), part2 = VIE.liens.find(l => l.de === id && !vu(this, 'mot:' + l.de));
    const mot = part2 ? pages(fr(part2.mot)).map((p, i, T) => i < T.length - 1 ? p : { ...p, onShow: () => { if (!vu(this, 'mot:' + id)) { noter(this, 'mot:' + id); (this.pendingToasts ||= []).push(`✉️ ${esc(met(fr(L_TXT.confie), GRIOTS[part2.a].name))}`); } } }) : [];
    if (!recu) return mot.length ? mot : null;
    return [{ t: fr(L_TXT.accueil), libre: true, choices: [{ label: met(fr(L_TXT.porter), GRIOTS[recu.de].name), then: () => { this.porterMot(recu); return [...pages(fr(recu.reponse)), ...mot]; } }] }];
  },
  porterMot(l) { const S = this.state; noter(this, 'lien:' + l.de); S.addXP(XP_LIEN, 'lien'); this.audio.play('collect'); const n = liensPortes(S); (this.pendingToasts ||= []).push(`✉️ ${met(fr(L_TXT.porte), n, VIE.liens.length)} (+${XP_LIEN} XP)`); this.achievements.check(); },
});
ACHIEVEMENTS.push({ id: 'fil', icon: '✉️', name: 'Le fil des paroles', desc: 'Porter les douze mots que les griots se confient.', test: S => liensPortes(S) === VIE.liens.length },
  { id: 'quatre-gardes', icon: '💛', name: 'Ce que je garde', desc: 'Dire à chaque village ce que tu garderas de lui.', test: S => WORLDS.every(w => garde(S, w.id)) });
const missionsBase = UI.prototype.jr_missions;
UI.prototype.jr_missions = function () {
  const S = this.S, html = missionsBase.call(this), att = VIE.liens.filter(l => S.cines.has('mot:' + l.de) && !S.cines.has('lien:' + l.de)), n = liensPortes(S); if (!n && !att.length) return html;
  const bloc = `<section class="enquete mots"><h3>✉️ ${fr(L_TXT.titre)}</h3><p>${fr(L_TXT.aide)}</p><ul>${att.map(l => `<li>${esc(met(fr(L_TXT.attente), GRIOTS[l.de].name, GRIOTS[l.a].name))} · <small>${esc(WORLDS[OBJECTS[GRIOTS[l.a].unlocks].world].name)}</small></li>`).join('')}</ul><p><b>${met(fr(L_TXT.porte), n, VIE.liens.length)}</b> <small>${fr(L_TXT.note)}</small></p></section>`;
  const i = html.indexOf('</section>'); return i < 0 ? bloc + html : html.slice(0, i + 10) + bloc + html.slice(i + 10);
};

/* ---------------- 3. Le village se souvient ---------------- */
export const ouvrages = S => ({ tissu: S.mgWon('weaving'), toile: S.mgWon('korhogo'), pot: S.mgWon('poterie') });
function vrai(S, si) {
  const [k, a] = si.split(':'); switch (k) {
    case 'jeu': return S.mgWon(a); case 'etoiles': return (S.minigames[a]?.stars || []).some(n => n >= 3); case 'monde': return S.cines.has('outro-' + WORLDS.findIndex(w => w.id === a)); case 'fete': return S.cines.has('fete:' + a);
    case 'tissu': case 'toile': case 'pot': return ouvrages(S)[k];
  } return false; // défis du jour, mode sans fin et tenues à gagner : pas encore sur le web
}
function remarques(S, qui, monde) {
  const R = VILLAGE.REMARQUES.filter(r => r.qui.includes(qui) && (r.monde || monde) === monde && vrai(S, r.si)).map(r => r.texte);
  for (const [m, L] of Object.entries(VIE.rumeur.qui)) { const c = L.includes(qui) && garde(S, m); if (c) R.unshift(met(fr(VIE.rumeur.texte), fr(c.fin))); } return R;
}
const conversationBase = Game.prototype.openConversation;
Game.prototype.openConversation = function (rec, P, o) {
  if (o.griot && !o.first) { const suite = this.adieu(rec); if (suite) P = [...P, ...suite]; }
  else if (rec.kind === 'npc' && !rec.def.mentor && P.length === 1 && !P[0].choices && !this.tours?.length && (rec.def.lines || []).includes(P[0].t)) {
    const dits = this.dits ||= new Set(), R = remarques(this.state, rec.id, idMonde(this.world)), neuve = R.find(t => !dits.has(rec.id + t)); if (neuve) { dits.add(rec.id + neuve); P = [{ ...P[0], t: neuve }]; } else if (R.length && Math.random() < 0.3) P = [{ ...P[0], t: R[Math.floor(Math.random() * R.length)] }];
  }
  return conversationBase.call(this, rec, P, o);
};
const toile = (l, h, dessin) => { const c = document.createElement('canvas'); c.width = l; c.height = h; dessin(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: 1, side: THREE.DoubleSide }); };
export function etoffe(mat, l, h, phase) { const g = new THREE.PlaneGeometry(l, h, 14, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = 0.5 - p.getY(i) / h; p.setZ(i, 0.045 * v * Math.sin(p.getX(i) * 9 + phase)); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; }
export const matTissu = () => toile(256, 336, g => { const C = ['#d49a2a', '#1e6b3c', '#b8322a', '#1a1a2e']; for (let b = 0; b < 8; b++) for (let i = 0; i < 28; i++) { g.fillStyle = C[(i * 2 + b * 3 + (i % 5 === 0)) % 4]; g.fillRect(b * 32, i * 12, 32, 12); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(b * 32, i * 12, 32, 1); g.fillRect(b * 32, i * 12, 2, 12); } });
/** Pot de terre, comme celui de l'atelier */
export const potCuit = () => { const m = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.17, 0.08], [0.2, 0.17], [0.17, 0.27], [0.1, 0.34], [0.12, 0.39]].map(p => new THREE.Vector2(...p)), 22), new THREE.MeshStandardMaterial({ color: 0xb0623a, roughness: 0.85, side: THREE.DoubleSide })); m.castShadow = true; return m; };
export const matToile = motif => toile(256, 256, g => { clothBg(g, 256, 256); drawMotif(g, motif, 28, 28, 200); g.strokeStyle = '#2a1a0c'; g.lineWidth = 7; g.strokeRect(8, 8, 240, 240); });
class Etal {
  constructor(g, w) {
    const e = VILLAGE.ETALS[idMonde(w)]; this.g = g; this.w = w; const [x, z] = w.findFree(e.x, e.z, 1.1), m = this.m = new THREE.Group(); m.position.set(x, w.heightAt(x, z), z); m.rotation.y = e.face;
    const bois = 0x6a4426, P = [part(new THREE.CylinderGeometry(0.045, 0.045, 2.6, 7), bois, { y: 2.03, rz: Math.PI / 2 })]; for (const s of [-1.2, 1.2]) P.push(part(new THREE.CylinderGeometry(0.05, 0.065, 2.15, 7), 0x5a3a20, { x: s, y: 1.07 })); P.push(part(new THREE.BoxGeometry(2.1, 0.07, 0.42), bois, { y: 0.4, z: 0.42 })); for (const s of [-0.9, 0.9]) P.push(part(new THREE.BoxGeometry(0.09, 0.38, 0.36), 0x5a3a20, { x: s, y: 0.19, z: 0.42 }));
    m.add(vcMesh(P, M.vc())); this.o = new THREE.Group(); m.add(this.o); w.group.add(m); w.col.circle(x, z, 0.9); this.rec = { kind: 'etal', id: 'etal', def: { name: 'tes ouvrages' }, invite: 'Regarder tes ouvrages', pos: new THREE.Vector3(x + Math.sin(e.face) * 0.9, m.position.y, z + Math.cos(e.face) * 0.9) }; w.interactables.push(this.rec); this.maj();
  }
  maj() {
    const O = ouvrages(this.g.state), cle = JSON.stringify(O); if (cle === this.cle) return; this.cle = cle; this.o.clear();
    if (O.tissu) { const t = etoffe(matTissu(), 1.02, 1.35, 0); t.position.set(-0.6, 1.33, 0.03); this.o.add(t); } if (O.toile) { const t = etoffe(matToile('tortue'), 1.02, 1.02, 2); t.position.set(0.6, 1.5, 0.03); this.o.add(t); }
    if (O.pot) { const pot = potCuit(); pot.position.set(0.1, 0.44, 0.42); this.o.add(pot); }
  }
  lire() {
    const O = ouvrages(this.g.state), P = []; if (O.tissu) P.push('Une étoffe comme celle que tu as tissée pend à la barre. Le vent la fait un peu bouger.'); if (O.toile) P.push('Ta toile peinte est accrochée à côté : une tortue.'); if (O.pot) P.push('Et voici un pot, monté anneau par anneau.');
    if (!P.length) P.push('Le présentoir est encore vide. Réussis le tissage, la poterie ou la toile de Korhogo : le village y exposera ton travail.'); this.g.faceTo(this.m.position); this.g.audio.play('dialog'); this.g.ui.toast('🧵 ' + P.map(esc).join('<br>'), true, 6500);
  }
}
/** Ce que tes réponses ont changé dans le village */
function poserTrace(g, w, id) {
  const T = VIE.traces[id], F = g.state.quests[id]?.flags || {}, c = Object.keys(T).find(k => k !== 'npc' && F['choix:' + k]); if (!c || g.state.quests[id].s !== 'done') return null;
  const h = w.npcs.find(n => n.id === T.npc)?.home; if (!h) return null; const [x, z] = w.findFree(h.x + 1.9, h.z - 1.5, 0.7), m = new THREE.Group(), sorte = T[c]; m.position.set(x, w.heightAt(x, z), z);
  if (sorte === 'toile') { m.add(vcMesh([-0.5, 0.5].map(s => part(new THREE.CylinderGeometry(0.03, 0.04, 1.7, 6), 0x5a3a20, { x: s, y: 0.85 })).concat(part(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 6), 0x6a4426, { y: 1.62, rz: Math.PI / 2 })), M.vc())); const t = etoffe(matToile(c), 0.9, 0.9, 1); t.position.set(0, 1.14, 0.03); m.add(t); m.rotation.y = 0.6; }
  else if (sorte === 'parasol') { const P = [part(new THREE.CylinderGeometry(0.025, 0.035, 1.5, 6), 0x6a4426, { y: 0.75 })]; for (let k = 0; k < 9; k++) { const a = k * 0.698; P.push(part(new THREE.ConeGeometry(0.17, 0.72, 4), k % 2 ? 0x4f7a34 : 0x638f3e, { x: Math.sin(a) * 0.32, y: 1.42, z: Math.cos(a) * 0.32, rx: Math.cos(a) * 1.85, rz: -Math.sin(a) * 1.85, sz: 0.3 })); } m.add(vcMesh(P, M.vc())); m.rotation.z = 0.1; }
  else if (sorte === 'grenier') m.add(vcMesh([part(new THREE.CylinderGeometry(0.36, 0.32, 0.62, 14), 0xa8643a, { y: 0.45 }, 0.06), part(new THREE.ConeGeometry(0.52, 0.5, 14), 0xc09a50, { y: 1.0 }, 0.1), part(new THREE.BoxGeometry(0.2, 0.22, 0.05), 0x3a2414, { y: 0.5, z: 0.35 }), ...[0, 2.1, 4.2].map(a => part(new THREE.SphereGeometry(0.12, 7, 5), 0x7d6b58, { x: Math.sin(a) * 0.24, y: 0.08, z: Math.cos(a) * 0.24 }))], M.vc()));
  else { const o = objetModele(sorte === 'marmite' ? 'ateliers:cuisine' : 'ateliers:panier', sorte === 'marmite' ? 0.62 : 0.8, 16); if (!o) return null; m.add(o); }
  m.traverse(o => { if (o.isMesh) o.castShadow = true; }); w.group.add(m); w.col.circle(x, z, 0.45); m.userData.sorte = sorte; return m;
}

/* ---------------- 4. Fin de monde : bilan, fête et choix ---------------- */
const accompli = (g, w) => vu(g, 'outro-' + w.def.index) && !vu(g, 'fete:' + idMonde(w));
Object.assign(Game.prototype, {
  ouvrirBilan(i) {
    const w = WORLDS[i], S = this.state, B = VIE.bilan, fait = QUESTS.filter(q => q.world === i && S.questDone(q.id)).length, tout = QUESTS.filter(q => q.world === i).length, mots = VIE.liens.filter(l => w.griots.some(g => g.id === l.a) && S.cines.has('lien:' + l.de)).length;
    $('#bilan-corps').innerHTML = `<div class="ribbon">${fr(B.titre)}</div><h2>${esc(w.name)}</h2><ul class="bilan-l"><li><b>4 / 4</b> objets</li><li><b>${fait} / ${tout}</b> missions</li><li><b>${mots} / ${w.griots.length}</b> mots portés</li></ul><div class="bilan-q"><small>${fr(B.suite)}${WORLDS[i + 1] ? ' · ' + esc(WORLDS[i + 1].name) : ''}</small><p>${esc(fr(B.questions[w.id]))}</p></div><p>${fr(B.fete)}</p><div class="bilan-b"><button class="btn green" data-act="bilan-fete">🔥 ${fr(B.rester)}</button><button class="btn dark" data-act="bilan-route">🗺️ ${fr(B.partir)}</button></div>`;
    this.ui.openOverlay('bilan'); this.audio.play('world');
  },
  async ouvrirFete() {
    const g = this, w = this.world, id = idMonde(w), av = w.av, q = QUESTS.find(x => x.veillee && x.world === w.def.index); if (this.busy || !av) return; const hote = av.npc(q.giver); if (!await av.rassembler(hote, [])) return;
    const danser = { t: 'Et maintenant… tout le monde debout ! On danse !' }, choix = VIE.gardes[id].map(c => ({ label: fr(c.label), then: () => { g.state.cines.add(`garde:${id}:${c.id}`); g.state.addXP(XP_GARDE, 'garde'); av.conte = true; return [...pages(fr(c.reponse)), danser]; } })), d = hote.def;
    this.openConversation(hote, [{ t: VILLAGE.FETES[id] }, { t: fr(VIE.question), choices: choix }], { name: d.name, role: `${d.role} · fête inventée`, voice: d.look?.female ? 'npcF' : 'npc', human: av.portrait(d), npc: true, fiction: true });
    this.afterDialog = () => { if (!av.conte) return av.finirFete(); av.conte = false; noter(g, 'fete:' + id); av.fete.danse = true; g.player.danse = true; g.audio.play('world'); g.achievements.check(); av.cle = ''; g.ui.toast('🔥 La fête commence ! Reste danser, ou reprends ta route quand tu veux.', true, 6000); };
  },
});
const jouerBase = Director.prototype.play;
Director.prototype.play = function (id, extras = {}) {
  if (id === 'ceremony') { const S = this.g.state, D = CINEMATICS.ceremony, plus = [];
    for (const [k, F] of VIE.finale.entries()) { const L = F.mondes.map(m => garde(S, m)); if (L.every(Boolean)) plus.push({ from: `circle:${k}`, to: `circle:${k + 1}`, look: k ? 'mentor:head' : 'player:head', dur: 6, speaker: 'ancien', text: met(fr(F.texte), ...L.map(c => fr(c.fin))) }); }
    if (liensPortes(S) >= 6) plus.push({ from: 'circle:1', to: 'circle:2', look: [0, 1.6, 26], dur: 6, speaker: 'ancien', text: fr(VIE.finaleLiens) }); if (plus.length) extras = { ...extras, def: { ...D, shots: [...D.shots.slice(0, 3), ...plus, ...D.shots.slice(3)] } }; }
  const p = jouerBase.call(this, id, extras), m = /^outro-(\d)$/.exec(id); return m ? p.then(r => { if (this.g.world && !this.g.world.isMuseum && this.g.world.def.index === +m[1]) this.g.ouvrirBilan(+m[1]); return r; }) : p;
};

/* ---------------- 5. Grands moments à l'image ---------------- */
class Spectacle {
  constructor(g, w, sorte) {
    this.g = g; this.w = w; this.sorte = sorte; this.t = 0; this.grp = new THREE.Group(); w.group.add(this.grp); const bas = g.state.settings.quality === 'low', R = Math.random; this.L = []; this.o = new THREE.Object3D();
    if (sorte === 'oiseaux') { const n = bas ? 130 : 230, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.28, 0, 0, -0.2, -0.95, 0.34, -0.12, 0, 0, 0.28, 0.95, 0.34, -0.12, 0, 0, -0.2], 3)); this.im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0x2a1c16, side: THREE.DoubleSide }), n); for (let i = 0; i < n; i++) this.L.push({ r: 5 + R() * 13, a: R() * 6.28, y: 10 + R() * 9, d: R() * 26, v: 0.24 + R() * 0.12, b: 8 + R() * 5, s: 0.7 + R() * 0.45 }); }
    else if (sorte === 'feuilles') { const n = bas ? 260 : 560, geo = new THREE.CircleGeometry(0.2, 6).scale(1.15, 0.5, 1); this.im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), n); const c = new THREE.Color(); for (let i = 0; i < n; i++) { this.L.push({ r: 1.5 + R() * 15, a: R() * 6.28, y: 0.4 + R() * R() * 10, v: 0.5 + R() * 0.8, b: 3 + R() * 6, s: 0.7 + R() * 0.8 }); this.im.setColorAt(i, c.set([0xd9a441, 0xb5651d, 0x8f8a3c, 0xe0b060][i % 4])); } this.nuages(bas ? 14 : 26, 0xe8bb70, 5, 0.3); }
    else if (sorte === 'brume') this.nuages(bas ? 70 : 120, 0xe4ecf6, 11, 0.9);
    else { const n = bas ? 420 : 900, P = new Float32Array(n * 3), C = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { const a = R() * 6.28, r = 1 + Math.sqrt(R()) * 20, x = Math.sin(a) * r, z = 8 + Math.cos(a) * r; this.L.push({ x, z, y: w.heightAt(x, z) + 0.2 + R() * 3.4, p: R() * 6.28, v: 0.8 + R() * 1.6, d: 0.4 + R() * 3.6 }); } geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); this.pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: FX.glow(), size: 0.6, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.pts.frustumCulled = false; this.grp.add(this.pts); }
    if (this.im) { this.im.frustumCulled = false; this.grp.add(this.im); } this.maj = dt => this.update(dt); w.updaters.push(this.maj); this.update(0);
  }
  nuages(n, couleur, taille, op) { this.N = []; for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glow(), color: couleur, transparent: true, depthWrite: false, opacity: op })), a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 27, x = Math.sin(a) * r, z = -4 + Math.cos(a) * r; s.scale.set(taille * (1.6 + Math.random()), taille * (0.55 + Math.random() * 0.3), 1); s.position.set(x, this.w.heightAt(x, z) + 1 + Math.random() * 2.4, z); this.N.push({ s, x, y: s.position.y, op, v: 0.3 + Math.random() * 0.6 }); this.grp.add(s); } }
  update(dt) {
    this.t += dt; const t = this.t, o = this.o, im = this.im, fin = Math.max(0, Math.min(1, (this.fin ?? 99) - t));
    if (this.sorte === 'oiseaux') this.L.forEach((q, i) => { const k = t * 5.2 - q.d, a = q.a + t * q.v; o.position.set(-34 + k * 1.9 + Math.sin(a) * q.r * 0.6, q.y + Math.sin(a * 2) * 1.6, -22 + Math.cos(a) * q.r * 0.7); o.rotation.set(0, 1.35 + Math.cos(a) * 0.35, Math.sin(a) * 0.25); o.scale.set(q.s, q.s * (0.2 + 1.5 * Math.sin(t * q.b + i)), q.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    if (this.sorte === 'feuilles') { const f = Math.min(1, t / 2.5) * (t > 8 ? Math.max(0.15, 1 - (t - 8) / 5) : 1); this.L.forEach((q, i) => { const a = q.a + t * q.v * (0.5 + f), x = -2 + t * 0.5 + Math.sin(a) * q.r, z = 14 + Math.cos(a) * q.r; o.position.set(x, this.w.heightAt(x, z) + 0.06 + q.y * f + Math.sin(t * 2 + i) * 0.2 * f, z); o.rotation.set(t * q.b * f + i, a, t * q.b * 0.7 * f); o.scale.setScalar(q.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); }
    if (this.N) for (const n of this.N) { const k = this.sorte === 'brume' ? Math.max(0, 1 - Math.max(0, t - 3.5) * n.v * 0.3) : Math.min(1, t / 2) * (t > 8 ? Math.max(0, 1 - (t - 8) / 4) : 1); n.s.material.opacity = n.op * k * fin; n.s.position.x = n.x + t * (this.sorte === 'brume' ? 0.35 : 1.6) * n.v; n.s.position.y = n.y + (this.sorte === 'brume' ? (1 - k) * 4 : 0); }
    if (this.pts) { const P = this.pts.geometry.attributes.position, C = this.pts.geometry.attributes.color; this.L.forEach((q, i) => { const on = Math.max(0, Math.min(1, (t - q.d) / 1.2)) * Math.pow(0.5 + 0.5 * Math.sin(t * q.v + q.p), 2) * fin; P.setXYZ(i, q.x + Math.sin(t * 0.5 + q.p) * 0.7, q.y + Math.sin(t * 0.8 + q.p * 2) * 0.4 + t * 0.04, q.z + Math.cos(t * 0.4 + q.p) * 0.7); C.setXYZ(i, on * 0.95, on, on * 0.35); }); P.needsUpdate = C.needsUpdate = true; }
    if (im) im.instanceMatrix.needsUpdate = true; if (this.fin != null && t > this.fin) this.finir();
  }
  finir() { const U = this.w.updaters, i = U.indexOf(this.maj); if (i < 0) return; U.splice(i, 1); this.grp.removeFromParent(); this.grp.traverse(o => { o.geometry && !o.isSprite && o.geometry.dispose(); o.material?.dispose(); }); }
}
Game.prototype.grandMoment = async function () {
  const w = this.world, id = idMonde(w), D = VIE.moments[id]; if (this.busy || this.director.active) return; const noir = $('#fade'), dort = f => new Promise(ok => setTimeout(ok, f)); this.busy = true; this.player.frozen = true; noir.classList.add('on'); await dort(420); if (this.world !== w) { this.busy = false; return; }
  const pluie = this.state.settings.weather; this.cineTime = D.heure; this.applyEnv(); const s = this.spectacle = new Spectacle(this, w, D.sorte); setTimeout(() => noir.classList.remove('on'), 60); this.busy = false; void pluie; const joue = this.director.play('moment-' + id, { def: { title: fr(D.titre), note: 'Scène inventée pour le jeu.', shots: D.plans.map((p, i) => ({ ...p, dur: 7, text: D.textes[i] })) } });
  this.audio.play('reveal'); await joue; if (this.world === w) { this.cineTime = null; this.applyEnv(); s.fin = s.t + 1; } this.spectacle = null;
};

/* ---------------- Branchements ---------------- */
const interagirBase = Game.prototype.interact, presBase = Game.prototype.findNear, actionBase = Game.prototype.action, lieuBase = Game.prototype.lieuSuivant, majBase = Game.prototype.update, flammeBase = Game.prototype.finFlamme;
Game.prototype.interact = function (rec = this.near) {
  if (rec && ['tam', 'etal', 'feter'].includes(rec.kind)) { if (this.mode !== 'play' || this.ui.overlays.length || this.busy) return; return rec.kind === 'tam' ? this.world.tam.caresser() : rec.kind === 'etal' ? this.world.etal.lire() : this.ouvrirFete(); } return interagirBase.call(this, rec);
};
/** Tam-Tam et le présentoir ne prennent jamais la place d'une personne, d'un objet ou d'une porte */
Game.prototype.findNear = function () { const r = presBase.call(this); if (r) return r; const t = this.world?.tam; return t && !this.world.inside && !t.guide && !this.debutant() && plat(t.m.position, this.player.pos) < 1.75 ? t.rec : null; };
Game.prototype.action = function (act, el) {
  if (act === 'bilan-fete' || act === 'bilan-route') { this.ui.closeOverlay('bilan'); if (act === 'bilan-route') { this.ui.renderMap(); this.ui.openOverlay('map'); } else this.ui.toast('🔥 Suis le trajet de la petite carte jusqu’au feu du village.', true, 5000); return; } return actionBase.call(this, act, el);
};
/** Quand le monde est accompli, le feu de la fête devient le lieu à rejoindre */
Game.prototype.lieuSuivant = function () { const o = lieuBase.call(this), w = this.world; if (o?.pos || !w || w.isMuseum) return o; return w.recFete ? { pos: w.recFete.pos, name: 'le feu du village' } : o; };
Game.prototype.finFlamme = function () { const n = this.scene5?.n; flammeBase.call(this); if (n === 2 && this.world && !vu(this, 'moment-' + idMonde(this.world))) this.momentDu = this.world; };
Game.prototype.majVie = function (dt) {
  const w = this.world, S = this.state, id = idMonde(w); if (!w.etal) { w.etal = new Etal(this, w); w.tracesVie = {}; this.vieT = 1; }
  if ((this.vieT = (this.vieT || 0) + dt) > 0.5) {
    this.vieT = 0; w.etal.maj(); for (const q of Object.keys(VIE.traces)) if (q.startsWith(id) && !w.tracesVie[q] && S.quests[q]?.s === 'done') { const m = poserTrace(this, w, q); if (m) w.tracesVie[q] = m; }
    const veut = S.settings.compagnon !== false && (S.collected.size > 0) && !this.debutant() && !this.scene5; if (veut && !w.tam) { w.tam = new Compagnon(this, w); if (!vu(this, 'tam-tam')) { noter(this, 'tam-tam'); w.tam.saut = 1; this.audio.beler(); this.ui.toast('🐐 ' + esc(fr(VIE.compagnon.arrivee)), true, 8000); } } else if (w.tam && S.settings.compagnon === false) { w.tam.m.removeFromParent(); w.tam = null; }
    const fete = accompli(this, w) && w.fireSpot && !w.av?.recs.veillee && !w.av?.fete; if (fete && !w.recFete) { const [x, z] = w.fireSpot; w.recFete = { kind: 'feter', id: 'feter', def: { name: 'le feu du village' }, invite: 'Rejoindre la fête', pos: new THREE.Vector3(x, w.h(x, z), z) }; w.interactables.push(w.recFete); } else if (!fete && w.recFete) { w.interactables.splice(w.interactables.indexOf(w.recFete), 1); w.recFete = null; }
  }
  w.tam?.update(dt); if (this.momentDu && this.momentDu !== w) this.momentDu = null;
  if (this.momentDu && this.mode === 'play' && !this.busy && !this.ui.overlays.length && !this.dlg && !this.scene5 && !this.pendingStory && !this.rewards.pending() && !w.barque?.dedans && !w.av?.fete) { this.momentDu = null; this.grandMoment(); }
};
Game.prototype.update = function (dt) { majBase.call(this, dt); const w = this.world; if (w && this.player && !w.isMuseum && this.mode !== 'loading' && this.mode !== 'home' && this.state.slot != null) this.majVie(dt); };
/** Le cabri se réjouit d'un objet trouvé */
const collecterBase = Game.prototype.collect;
Game.prototype.collect = function () { const r = collecterBase.call(this), t = this.world?.tam; if (t) { t.saut = 1; this.audio.beler(0.7); } return r; };
void World;
