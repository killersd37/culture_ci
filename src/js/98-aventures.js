import * as THREE from 'three';
import { CACHES, GUIDES, TRACES } from '../data/f-aventures.js';
import { QUESTS } from '../data/b-quests.js';
import { objetModele } from './15-modeles.js';
import { $, angleLerp, esc, makeNPC } from './20-core.js';
import { World } from './30-world.js';
import { NPC_BY_ID, QUEST_BY_ID, QuestManager } from './40-systems.js';
import { UI } from './90-game.js';
import { Game } from './92-game.js';
import { itineraire } from './98-debut.js';
import { pages as couper } from './98-suite.js';

/* =====================================================================
   AVENTURES — suivre des traces, ramener la chèvre, suivre un guide,
   cache-cache, veillée au coin du feu. Reprises du jeu PC/Android ;
   histoires inventées. Données : data/f-aventures.js.
   ===================================================================== */
const plat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ORDRE_NOIR = 420; // ms : durée du fondu de l'écran

/* ---------------- Règles des missions ---------------- */
const texteBase = QuestManager.prototype.objText;
Object.assign(QuestManager.prototype, {
  /** Aventure du monde actuel dont l'étape en cours est de cette sorte */
  aventure(sorte) {
    const i = this.g.world?.def.index; for (const q of QUESTS) { if (q.cat !== 'adventure' || q.world !== i || this.status(q) !== 'active') continue; const o = q.objectives[this.current(q)]; if (o?.t === sorte) return { q, o, f: this.rec(q.id).flags ||= {} }; }
    return null;
  },
  /** L'étape est réussie */
  faire(sorte) { const c = this.aventure(sorte); if (!c) return; c.f['fait:' + sorte] = true; this.g.state.tracked = c.q.id; this.check(); this.g.state.save(); this.g.refreshWorldMarkers(); },
  objText(q, i) {
    const t = texteBase.call(this, q, i), o = q.objectives[i], f = this.rec(q.id)?.flags || {}, av = this.g.world?.av; if (q.cat !== 'adventure' || this.current(q) !== i) return t;
    if (o.t === 'piste') return `${t} (${f['pas:piste'] || 0} / ${TRACES[o.v].points.length})`;
    if (o.t === 'cache' && av?.chaleur) return `${t}. ${av.chaleur}`;
    if (o.t === 'suivre' && av?.guide?.attend) return `${NPC_BY_ID[GUIDES[o.v].npc].name} t’attend : rapproche-toi.`;
    return t;
  },
});
const accepterBase = QuestManager.prototype.accept;
QuestManager.prototype.accept = function (id, silent) { const ok = accepterBase.call(this, id, silent); if (ok && QUEST_BY_ID[id].cat === 'adventure') { this.S.tracked = id; this.g.savoir = false; this.g.retour = null; this.g.ui.updateHUD(); } return ok; };

/* ---------------- Décor vivant d'une aventure, propre à chaque monde ---------------- */
class Aventures {
  constructor(g, w) { this.g = g; this.w = w; this.cle = ''; this.traces = []; this.recs = {}; this.t = 0; this.guide = null; this.cachettes = {}; }
  npc(id) { return this.w.npcs.find(n => n.id === id); }
  point(p) { const [x, z] = this.w.findFree(p[0], p[1], 0.5); return new THREE.Vector3(x, this.w.heightAt(x, z), z); }
  repere(nom, pos, invite) {
    let r = this.recs[nom]; const L = this.w.interactables; if (r) { const i = L.indexOf(r); if (i >= 0) L.splice(i, 1); delete this.recs[nom]; }
    if (pos) { r = this.recs[nom] = { kind: nom, id: nom, def: { name: invite }, invite, pos }; L.push(r); } return r;
  }
  /** Remet le décor en accord avec la partie */
  maj() {
    const Q = this.g.quests, P = Q.aventure('piste'), k = P ? P.f['pas:piste'] || 0 : 0, S = Q.aventure('suivre'), C = Q.aventure('cache'), V = Q.aventure('veillee'), R = Q.aventure('ramener');
    const cle = [P?.q.id, k, S?.q.id, C && C.q.id + Object.keys(C.f).length, V?.q.id, R?.q.id, this.g.state.quests['akan-a1']?.s, !!this.g.state.quests['akan-a1']?.flags?.['choix:enfants']].join('|'); if (cle === this.cle) return; this.cle = cle;
    this.effacer(); const T = P && TRACES[P.o.v];
    if (T) { const but = this.point(T.points[k]), fin = k === T.points.length - 1; this.piste = { P, T, k, but, fin }; this.repere('piste', but, fin ? T.prendre : T.invite); this.tracer(k ? this.point(T.points[k - 1]) : this.npc(P.q.giver).home, but, T, fin); } else { this.piste = null; this.repere('piste'); }
    if (R && !this.chevre) this.betail(this.g.player.pos.x + 1.6, this.g.player.pos.z + 1); if (R) this.chevre.suivre = true;
    else { const F = this.w.def.id === 'akan' && this.g.state.quests['akan-a1'], garde = F?.s === 'done' && F.flags?.['choix:enfants'] ? this.npc('akan-enfant1') : this.npc('akan-cause1'); if (F?.s === 'done' && !this.chevre) this.betail(garde.home.x + 3.2, garde.home.z + 2.2);
      if (this.chevre && !(P?.o.v === 'chevre')) { const m = garde.home; this.chevre.suivre = false; this.chevre.maison = this.point([m.x + 3.2, m.z + 2.2]); } }
    if (this.guide && !S) { this.guide.r.scene = null; this.guide = null; } if (S && !this.guide) { const r = this.npc(GUIDES[S.o.v].npc); r.scene = 'guide'; r.route = []; this.guide = { r, G: GUIDES[S.o.v], halte: 0, dit: -1 }; }
    const D = C ? CACHES[C.o.v].npcs : []; for (const id of Object.keys(this.cachettes)) if (!D.includes(id) || C.f['vu:' + id]) this.sortir(id); for (const [i, id] of D.entries()) if (!C.f['vu:' + id] && !this.cachettes[id]) this.cacher(id, i);
    if (!C) this.chaleur = ''; const f = this.w.fireSpot; this.repere('veillee', V && f ? new THREE.Vector3(f[0], this.w.h(f[0], f[1]), f[1]) : null, 'Ouvrir la veillée');
  }
  effacer() { this.traces.forEach(t => t.removeFromParent()); this.traces = []; }
  tracer(de, a, T, fin) {
    const w = this.w, L = itineraire(w, de, a) || [de, a]; let reste = 1.4;
    const poser = (x, z, cap, e) => { const g = objetModele(T.trace, e, 14); if (!g) return; const y = w.heightAt(x, z), n = new THREE.Vector3(w.heightAt(x - 0.4, z) - w.heightAt(x + 0.4, z), 0.8, w.heightAt(x, z - 0.4) - w.heightAt(x, z + 0.4)).normalize(); g.position.set(x, y + 0.04, z); g.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, n).multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, cap)); w.group.add(g); this.traces.push(g); };
    for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], l = plat(p, q); if (l < 0.01) continue; const ux = (q.x - p.x) / l, uz = (q.z - p.z) / l; let x = reste; for (; x < l - 0.7 || (i < L.length - 1 && x < l); x += 1.7) poser(p.x + ux * x, p.z + uz * x, Math.atan2(ux, uz), 1.5); reste = Math.max(0, x - l); }
    if (fin && T.fin.startsWith('decor:')) { this.betail(a.x, a.z); this.chevre.calme = true; } else { const g = objetModele(fin ? T.fin : T.trace, fin ? 1 : 1.8, 18); if (g) { g.position.set(a.x, a.y + 0.03, a.z); w.group.add(g); this.traces.push(g); } }
    const e = w.makeSparkles(16); e.scale.setScalar(0.7); e.position.copy(a); w.group.add(e); this.traces.push(e); this.eclat = e;
  }
  betail(x, z) { if (!this.chevre) { const m = objetModele('decor:chevre_brune', 1) || new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.7, 0.8), new THREE.MeshStandardMaterial({ color: 0x5a4632 })); this.w.group.add(m); this.chevre = { m }; } const [a, b] = this.w.findFree(x, z, 0.35); this.chevre.m.position.set(a, this.w.heightAt(a, b), b); this.chevre.maison = this.chevre.m.position.clone(); }
  examiner() {
    const { P, T, k, fin } = this.piste, g = this.g; g.faceTo(this.piste.but); g.player.h.play('interact', 0.9); g.audio.play(fin ? 'collect' : 'interact'); g.bursts.spawn(this.piste.but.clone().setY(this.piste.but.y + 0.6), 40); g.ui.toast(`${fin ? '✨' : '🐾'} ${esc(T.textes[k])}`, true, 5500);
    P.f['pas:piste'] = k + 1; if (fin) { if (this.chevre) { this.chevre.calme = false; this.chevre.suivre = true; } g.quests.faire('piste'); } g.state.save(); this.maj(); g.ui.updateMission();
  }
  /** Derrière une case, à l'opposé de la porte, dans un endroit que l'on peut rejoindre */
  cacher(id, i) {
    const w = this.w, r = this.npc(id), L = (w.cases || []).filter(c => { const d = Math.hypot(c.it.x, c.it.z); return d > 9 && d < 27; }).sort((a, b) => a.it.x - b.it.x), prises = Object.values(this.cachettes);
    const place = (x, z) => { const q = { x, z }; w.col.resolve(q, 0.35); return w.walkable(x, z) && plat(q, { x, z }) < 0.03 && !prises.some(p => plat(p, { x, z }) < 9) && itineraire(w, this.g.player.pos, { x, z }); };
    for (let e = 0; e < L.length; e++) { const c = L[(e + 1 + i * Math.floor(L.length / 2)) % L.length]; for (const d of [2.2, 2.7, 3.2, 3.8]) { const q = c.monde(0, -d); if (!place(q.x, q.z)) continue; this.cachettes[id] = { x: q.x, z: q.z }; r.scene = 'cache'; r.pos.set(q.x, w.heightAt(q.x, q.z), q.z); r.face = Math.atan2(q.x - c.it.x, q.z - c.it.z); return; } }
    this.cachettes[id] = { x: r.pos.x, z: r.pos.z }; r.scene = 'cache'; // aucune cachette : l'enfant reste sur place
  }
  sortir(id) { const r = this.npc(id); if (r) { r.scene = null; r.pos.set(r.home.x, this.w.heightAt(r.home.x, r.home.z), r.home.z); } delete this.cachettes[id]; }
  trouver(r) {
    const g = this.g, C = g.quests.aventure('cache'), D = CACHES[C.o.v].npcs; C.f['vu:' + r.id] = true; const n = D.filter(id => !C.f['vu:' + id]).length; g.faceTo(r.pos); g.audio.play('collect'); g.bursts.spawn(r.pos.clone().setY(r.pos.y + 1), 60); r.h.play('wave', 1.5);
    g.ui.toast(`🙈 Tu as trouvé <b>${esc(r.def.name)}</b> ! ${n ? 'Encore un enfant à trouver.' : 'Tout le monde est retrouvé.'}`, true, 5000); if (!n) g.quests.faire('cache'); g.state.save(); this.maj(); g.ui.updateMission();
  }
  update(dt, t) {
    const g = this.g, p = g.player.pos, w = this.w; this.t += dt; if (this.eclat) this.eclat.rotation.y += dt;
    const c = this.chevre; if (c) {
      const m = c.m.position, d = c.suivre ? plat(m, p) : plat(m, c.maison), but = c.suivre ? p : c.maison, pres = c.suivre ? 2 : 0.4; if (c.suivre && d > 15) this.betail(p.x + 1.5, p.z + 1.2);
      else if (!c.calme && d > pres) { const v = Math.min(d - pres + 1, c.suivre ? 7 : 1.4) * dt, ux = (but.x - m.x) / d, uz = (but.z - m.z) / d, ox = m.x, oz = m.z; m.x += ux * v; m.z += uz * v; w.col.resolve(m, 0.3); if (!w.walkable(m.x, m.z)) { m.x = ox; m.z = oz; } c.m.rotation.y = angleLerp(c.m.rotation.y, Math.atan2(ux, uz), 1 - Math.exp(-dt * 8)); m.y = w.heightAt(m.x, m.z) + Math.abs(Math.sin(t * 11)) * 0.05; } else m.y = w.heightAt(m.x, m.z);
      if (c.suivre && g.mode === 'play') { const k = this.npc('akan-cause1'); if (k && plat(m, k.pos) < 5.5 && g.quests.aventure('ramener')) { g.quests.faire('ramener'); g.audio.play('reveal'); } }
    }
    const D = Object.values(this.cachettes); if (D.length && this.t > 0.4) { this.t = 0; const d = Math.min(...D.map(q => plat(q, p))), s = d < 7 ? 'Tu brûles ! Tu entends rire.' : d < 15 ? 'Tu chauffes…' : 'Tu es encore loin.'; if (s !== this.chaleur) { this.chaleur = s; g.ui.updateMission(); } }
    if (this.fete) { this.battre(dt); if (g.mode === 'play' && !g.dlg && plat(p, this.fete.o) > 9) this.finirFete(); }
  }
  /** Personnages mis en scène : appelée à la place de leur vie habituelle */
  jouer(r, dt, t, pp) {
    const w = this.w, h = r.h, d2 = (pp.x - r.pos.x) ** 2 + (pp.z - r.pos.z) ** 2; h.root.visible = !w.hideChars && d2 < 1600; r.bubble.visible = false; r.marker.visible = false; let speed = 0, act = null;
    if (r.scene === 'guide' && !r.talking) {
      const G = this.guide, c = this.g.quests.aventure('suivre'); if (G && c) {
        const k = c.f['pas:suivre'] || 0, but = G.but?.k === k ? G.but.p : (G.but = { k, p: this.point(G.G.points[Math.min(k, G.G.points.length - 1)]) }).p, loin = Math.sqrt(d2), attend = loin > 9, pause = (G.halte -= dt) > 0; if (attend !== G.attend) { G.attend = attend; this.g.ui.updateMission(); }
        if (pause || attend) { r.face = Math.atan2(pp.x - r.pos.x, pp.z - r.pos.z); if (attend && (r.greetT -= dt) <= 0) { h.play('wave', 1.4); r.greetT = 4; } }
        else if (plat(r.pos, but) < 0.9) { r.route = []; if (loin < 6.5) { this.g.ui.toast(`🌿 ${esc(G.G.textes[k])}`, true, 6000); this.g.audio.play('dialog'); h.play('wave', 1.4); G.halte = 3.6; c.f['pas:suivre'] = k + 1; if (k === G.G.points.length - 1) this.g.quests.faire('suivre'); else this.g.state.save(); } }
        else {
          if (!r.route?.length) { const L = itineraire(w, r.pos, but); r.route = L ? L.slice(1) : [but]; } const q = r.route[0], d = plat(q, r.pos); if (d < 0.5) r.route.shift();
          else { speed = 2.7; const ox = r.pos.x, oz = r.pos.z; r.pos.x += (q.x - ox) / d * speed * dt; r.pos.z += (q.z - oz) / d * speed * dt; w.col.resolve(r.pos, 0.3); r.face = Math.atan2(q.x - ox, q.z - oz); G.bloque = Math.hypot(r.pos.x - ox, r.pos.z - oz) < speed * dt * 0.3 ? (G.bloque || 0) + dt : 0; if (G.bloque > 1.2) { r.pos.set(q.x, 0, q.z); G.bloque = 0; } }
        }
      }
    } else if (r.scene === 'fete') act = this.fete?.danse && !r.talking ? 'danse' : null;
    r.pos.y = w.heightAt(r.pos.x, r.pos.z); r.proxy.position.set(r.pos.x, r.pos.y + 1, r.pos.z); h.root.rotation.y = angleLerp(h.root.rotation.y, r.face, 1 - Math.exp(-dt * 6)); if (h.root.visible) h.update(dt, { speed, act, talk: r.talking });
  }

  /* ---------- Veillée : contes inventés autour du feu, sans aucun rite ---------- */
  portrait(d) { return makeNPC(d); }
  /** Nuit, habitants en demi-cercle autour du feu, joueur face à eux. Faux si le monde a changé entre-temps */
  async rassembler(hote, invites) {
    const g = this.g, w = this.w; if (g.busy) return false; g.busy = true; g.player.frozen = true; const noir = $('#fade'); noir.classList.add('on'); await new Promise(f => setTimeout(f, ORDRE_NOIR)); if (g.world !== w) return false;
    if (g.state.settings.dayNight === 'cycle') g.state.timeOfDay = 0.86; g.applyEnv();
    const [fx, fz] = w.fireSpot, o = new THREE.Vector3(fx, w.h(fx, fz), fz), cote = this.coteDegage(o);
    const L = w.npcs.filter(n => !n.def.mentor && n !== hote && !n.scene).sort((a, b) => (invites.includes(a.id) ? -100 : plat(a.home, o)) - (invites.includes(b.id) ? -100 : plat(b.home, o))).slice(0, g.state.settings.quality === 'low' ? 5 : 7); L.splice(L.length >> 1, 0, hote);
    L.forEach((r, i) => { const a = cote + Math.PI + (i - (L.length - 1) / 2) * Math.PI * 1.05 / L.length, x = fx + Math.sin(a) * 3.7, z = fz + Math.cos(a) * 3.7; r.scene = 'fete'; r.pos.set(x, w.heightAt(x, z), z); r.face = Math.atan2(fx - x, fz - z); r.h.root.rotation.y = r.face; });
    this.fete = { o, gens: L, danse: false, t: 0 }; g.player.spawn(w, fx + Math.sin(cote) * 2.7, fz + Math.cos(cote) * 2.7, cote + Math.PI); g.rig.yaw = cote; g.rig.targetYaw = null; g.rig.snap(g.player, w); noir.classList.remove('on'); g.busy = false; g.player.frozen = false; return true;
  }
  async ouvrirVeillee() {
    const g = this.g, c = g.quests.aventure('veillee'); if (!c) return; const hote = this.npc(c.q.giver); if (!await this.rassembler(hote, c.q.objectives.filter(x => x.t === 'talk').map(x => x.v))) return;
    const choix = c.q.choix.map(x => ({ label: x.label, then: () => { c.f['choix:' + x.id] = true; this.conte = true; return [...x.reponse.map(t => ({ t })), { t: 'Et maintenant… tout le monde debout ! On danse !' }]; } }));
    const d = hote.def; g.openConversation(hote, [{ t: c.q.veillee, choices: choix }], { name: d.name, role: `${d.role} · conte inventé`, voice: d.look?.female ? 'npcF' : 'npc', human: makeNPC(d), npc: true, fiction: true });
    g.afterDialog = () => { if (!this.conte) return this.finirFete(); this.conte = false; this.fete.danse = true; g.player.danse = true; g.quests.faire('veillee'); g.audio.play('world'); g.ui.toast('🔥 La fête commence ! Reste danser, ou reprends ta route quand tu veux.', true, 6000); };
  }
  /** Côté du feu sans mur ni arbre derrière le joueur */
  coteDegage(o) {
    let mieux = 0, dm = -1; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; let d = 0; for (let r = 2.7; r < 12; r += 0.6) { const q = { x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r }, x = q.x, z = q.z; this.w.col.resolve(q, 1.4); if (Math.hypot(q.x - x, q.z - z) > 0.05) break; d = r; } if (d > dm) { dm = d; mieux = a; } } return mieux;
  }
  battre(dt) { const F = this.fete, A = this.g.audio; if (!F.danse || this.g.mode !== 'play') return; F.t += dt; const b = Math.floor(F.t / 0.32); if (b === F.b) return; F.b = b; if (A.ctx?.state === 'running' && [1, 0, 0.5, 0.5, 0.9, 0, 0.6, 0][b % 8]) A.drumSfx(A.ctx.currentTime, [1, 0, 0.5, 0.5, 0.9, 0, 0.6, 0][b % 8] * 0.7); }
  finirFete() {
    const F = this.fete, g = this.g; if (!F) return; this.fete = null;
    if (g.state.settings.dayNight === 'cycle') { const noir = $('#fade'); noir.classList.add('on'); setTimeout(() => { g.state.timeOfDay = 0.27; g.applyEnv(); noir.classList.remove('on'); g.ui.toast('🌅 La nuit a passé : le jour se lève sur le village.'); }, ORDRE_NOIR); }
    this.g.player.danse = false; for (const r of F.gens) { r.scene = null; r.target = null; r.pos.set(r.home.x, this.w.heightAt(r.home.x, r.home.z), r.home.z); } }
}

/* ---------------- Branchements ---------------- */
const pnjBase = World.prototype.updateNPC;
World.prototype.updateNPC = function (r, dt, t, pp) { return r.scene && this.av ? this.av.jouer(r, dt, t, pp) : pnjBase.call(this, r, dt, t, pp); };
const INVITE_OUI = ['Une veillée, ce soir ? J’y serai ! Merci de l’invitation.', 'Des histoires et de la danse ? Garde-moi une place près du feu !'];
/** Pages d'un habitant : choix en fin d'aventure, réponses aux invitations, souvenirs de ce que le joueur a décidé */
const dialogueBase = Game.prototype.openNpcDialog, conversationBase = Game.prototype.openConversation;
Game.prototype.openNpcDialog = function (rec) {
  const av = this.world.av; if (rec.scene === 'cache' && av) return av.trouver(rec);
  if (rec.def.mentor) return dialogueBase.call(this, rec); this.tours = this.quests.forNpc(rec.id).turnIns; try { return dialogueBase.call(this, rec); } finally { this.tours = null; }
};
Game.prototype.openConversation = function (rec, pages, o) {
  if (rec.kind === 'npc' && this.tours) {
    const Q = this.quests, F = q => Q.rec(q.id)?.flags || {};
    for (const [i, q] of this.tours.entries()) {
      const p = pages[i]; if (!p || q.cat !== 'adventure') continue;
      if (Q.status(q) === 'done' && q.choix && !q.veillee) p.choices = q.choix.map(c => ({ label: c.label, then: () => { F(q)['choix:' + c.id] = true; this.state.save(); return [].concat(c.reponse).map(t => ({ t })); } }));
      else if (q.veillee) p.t = INVITE_OUI[Q.current(q) % 2]; else if (rec.id === 'gour-apprenti') p.t = 'Le maître t’envoie ? Alors suis-moi : je connais tous les bons endroits !';
    }
    if (!this.tours.length && pages.length === 1 && !pages[0].choices && (rec.def.lines || []).includes(pages[0].t)) { const E = QUESTS.filter(q => q.echos).flatMap(q => q.echos.filter(e => e.npc === rec.id && F(q)['choix:' + e.si])); if (E.length) { rec.echo = (rec.echo ?? -1) + 1; if (rec.echo % 2 === 0) pages[0].t = E[(rec.echo / 2) % E.length].texte; } }
  }
  if (o.npc) pages = pages.flatMap(p => { const L = couper(p.t); return L.length < 2 ? [p] : [...L.slice(0, -1), { ...p, t: L[L.length - 1].t }]; }); // pages courtes, mêmes mots
  return conversationBase.call(this, rec, pages, o);
};
const interagirBase = Game.prototype.interact;
Game.prototype.interact = function (rec = this.near) {
  if (rec && (rec.kind === 'piste' || rec.kind === 'veillee')) { if (this.mode !== 'play' || this.ui.overlays.length || this.busy) return; return rec.kind === 'piste' ? this.world.av.examiner() : this.world.av.ouvrirVeillee(); }
  return interagirBase.call(this, rec);
};
/** Invite des repères ajoutés : leur propre texte */
const inviteBase = UI.prototype.setPrompt;
UI.prototype.setPrompt = function (rec) {
  if (rec && rec.kind === 'npc' && rec.scene === 'cache') rec = rec.inviteCache ||= { ...rec, kind: 'cache', invite: `Trouvé ! — ${rec.def.name}` };
  if (!rec || !rec.invite || rec.kind === 'case') return inviteBase.call(this, rec); if (this.promptRec === rec && this.promptTxt === rec.invite) return;
  $('#prompt-text').textContent = rec.invite.toUpperCase(); $('#prompt').classList.remove('info'); $('#prompt').classList.add('show'); $('#btn-act').classList.add('show'); this.promptRec = rec; this.promptTxt = rec.invite;
};
const objectifBase = Game.prototype.objectiveTarget;
Game.prototype.objectiveTarget = function () {
  const q = QUEST_BY_ID[this.state.tracked], av = this.world?.av; if (!av || q?.cat !== 'adventure' || this.quests.status(q) !== 'active' || this.piste || this.debutant()) return objectifBase.call(this);
  if (q.world !== this.world.def.index) return objectifBase.call(this); const o = q.objectives[this.quests.current(q)], suivi = r => { const s = this.suivi; if (!s || s.r !== r || plat(s.pos, r.pos) > 3) this.suivi = { r, pos: r.pos.clone() }; return { pos: this.suivi.pos, name: r.def.name }; };
  switch (o?.t) {
    case 'piste': return av.piste && av.piste.k === 0 ? { pos: av.piste.but, name: 'les premières traces' } : null;
    case 'ramener': return suivi(av.npc('akan-cause1')); case 'suivre': return av.guide ? suivi(av.guide.r) : null;
    case 'veillee': return av.recs.veillee ? { pos: av.recs.veillee.pos, name: 'le feu du village' } : null; case 'cache': return null;
  }
  return objectifBase.call(this);
};
/** Traces et cachettes : la carte ne donne pas la réponse */
const lieuBase = Game.prototype.lieuSuivant;
Game.prototype.lieuSuivant = function () { const q = QUEST_BY_ID[this.state.tracked]; if (q?.cat === 'adventure' && this.quests.status(q) === 'active' && q.world === this.world?.def.index && ['piste', 'cache'].includes(q.objectives[this.quests.current(q)]?.t)) return this.objectiveTarget(); return lieuBase.call(this); };
const majBase = Game.prototype.update;
Game.prototype.update = function (dt) {
  majBase.call(this, dt); const w = this.world, p = this.player; if (!w || !p || w.isMuseum || this.mode === 'loading' || this.mode === 'home') return;
  if (!w.av) { w.av = new Aventures(this, w); p.danse = false; } if ((this.avT = (this.avT || 0) + dt) > 0.25) { this.avT = 0; if (!this.busy) w.av.maj(); } w.av.update(dt, w.time);
};
