import * as THREE from 'three';
import CT from '../donnees/chez-toi.json';
import { OBJECTS, WORLDS } from './10-config-data.js';
import { ACHIEVEMENTS } from '../data/b-quests.js';
import { $, FX, M, TUNICS, buildObjectModel, esc, makeNPC, part, vcMesh } from './20-core.js';
import { signTex } from './35-living.js';
import { normalizeModel } from './50-minigames.js';
import { MuseumWorld } from './60-museum.js';
import { UI } from './90-game.js';
import { Game } from './92-game.js';
import { itineraire } from './98-debut.js';
import { etoffe, matTissu, matToile, ouvrages, potCuit } from './98-vie.js';

/* =====================================================================
   CHEZ TOI — une récompense par niveau (tenue, conte ou air), douze pages
   d'un carnet cachées loin des chemins, une case à soi, et ses créations
   signées au musée. Fiction : tout est inventé pour le jeu.
   Textes : donnees/chez-toi.json. Rien de nouveau dans les sauvegardes :
   les faits sont notés dans S.cines (page:, ma-case, natte:).
   ===================================================================== */
const met = (s, ...v) => v.reduce((t, x) => t.replace(/%[sd]/, x), s), tx = (g, L) => L[g.state.settings.lang === 'en' ? 1 : 0], plat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const idMonde = w => w.def.id, note = (g, id) => { g.state.cines.add(id); g.state.save(); };
const pagesLues = (S, m) => (m ? [m] : WORLDS.map(w => w.id)).reduce((n, w) => n + CT.carnet.pages[w].filter((p, i) => S.cines.has(`page:${w}:${i}`)).length, 0);
const niveauDe = (sorte, id) => +Object.entries(CT.niveaux).find(([, r]) => r.sorte === sorte && r.id === id)?.[0];
const acquis = (S, sorte, id) => S.level >= niveauDe(sorte, id);

/* ---------------- 1. Une récompense par niveau ---------------- */
for (const [k, t] of Object.entries(CT.tenues)) TUNICS[k] = t.couleur;
/** Pourquoi une tenue est encore fermée, ou '' si elle est acquise. D'autres modules peuvent compléter cette table. */
export const TENUES_FERMEES = Object.fromEntries(Object.keys(CT.tenues).map(k => [k, g => k === 'aube' ? (pagesLues(g.state) < 12 ? tx(g, CT.tenueCarnet) : '') : acquis(g.state, 'tenue', k) ? '' : met(tx(g, CT.tenueNiveau), niveauDe('tenue', k))]));
const NOMS = { orange: ['Orange', 'Orange'], indigo: ['Indigo', 'Indigo'], vert: ['Vert', 'Green'], rouge: ['Rouge', 'Red'], or: ['Or', 'Gold'] };
export const NOMS_TENUES = { ...NOMS, ...Object.fromEntries(Object.entries(CT.tenues).map(([k, t]) => [k, t.nom])) };
function fermerTenues(g, racine) {
  racine.querySelectorAll('[data-act=tunic]').forEach(b => { const k = b.dataset.tunic, f = TENUES_FERMEES[k]?.(g) || '', nom = NOMS_TENUES[k] ? tx(g, NOMS_TENUES[k]) : k; b.title = f ? `${nom} — ${f}` : nom; b.setAttribute('aria-label', b.title); b.disabled = !!f; b.classList.toggle('ferme', !!f); });
  const b = racine.querySelector('[data-act=tunic]'), n = racine.querySelector('.swatches .ferme') && b.parentElement; if (n) n.insertAdjacentHTML('afterend', `<small class="a-gagner">🔒 ${esc(tx(g, CT.tenuesAGagner))}</small>`);
}
const recompense = (g, n) => { const r = CT.niveaux[n]; if (!r) return null; const o = { tenue: CT.tenues, conte: CT.contes, air: CT.airs }[r.sorte][r.id]; return { ...r, nom: tx(g, o.nom || o.titre), texte: met(tx(g, CT.sortes[r.sorte]), tx(g, o.nom || o.titre)), aide: tx(g, CT.aide[r.sorte]) }; };
const montreBase = UI.prototype.showReward;
UI.prototype.showReward = function (r) {
  const s = montreBase.call(this, r), q = r?.kind === 'level' && recompense(this.g, this.S.level);
  if (q) $('#reward-body h2').insertAdjacentHTML('afterend', `<div class="gain-niveau">${{ tenue: '👕', conte: '📖', air: '🎶' }[q.sorte]} <b>${esc(q.texte)}</b><small>${esc(q.aide)}</small></div>`);
  return s;
};
const jouerAir = (g, id) => { const A = g.audio, a = CT.airs[id]; if (A.ctx?.state !== 'running') return; const t = A.ctx.currentTime + 0.1; a.notes.forEach(([d, b], i) => A.balafon(A.scaleFreq(d, 1), t + b * a.temps, i % 4 ? 0.55 : 0.75)); };

/* ---------------- 2. Journal ---------------- */
const recitsBase = UI.prototype.jr_recits, profilBase = UI.prototype.jr_profil, reglagesBase = UI.prototype.renderSettings, journalBase = UI.prototype.renderJournal;
UI.prototype.jr_recits = function () {
  const g = this.g, S = this.S, n = pagesLues(S), ligne = (sorte, id, nom, bouton) => { const ok = acquis(S, sorte, id); return `<div class="conte ${ok ? '' : 'locked'}"><b>${ok ? esc(nom) : '🔒 ' + esc(met(tx(g, CT.ferme), niveauDe(sorte, id)))}</b>${ok ? bouton : ''}</div>`; };
  return recitsBase.call(this) + `<h3 class="sec-h">📖 ${esc(tx(g, CT.contesTitre))}</h3><p>${esc(tx(g, CT.contesNote))}</p>${Object.entries(CT.contes).map(([id, c]) => ligne('conte', id, tx(g, c.titre), `<button class="btn" data-act="conte" data-id="${id}">${esc(tx(g, CT.lire))}</button>`)).join('')}
    <h3 class="sec-h">🎶 ${esc(tx(g, CT.airsTitre))}</h3><p>${esc(tx(g, CT.airsNote))}</p>${Object.entries(CT.airs).map(([id, a]) => ligne('air', id, tx(g, a.nom), `<button class="btn" data-act="air" data-id="${id}">${esc(tx(g, CT.ecouter))}</button>`)).join('')}
    <h3 class="sec-h">📒 ${esc(tx(g, CT.carnet.titre))} · ${n} / 12</h3><p>${esc(tx(g, n === 12 ? CT.carnet.complet : CT.carnet.aide))} <small>${esc(tx(g, CT.carnet.note))}</small></p>${WORLDS.map(w => { const L = CT.carnet.pages[w.id].filter((p, i) => S.cines.has(`page:${w.id}:${i}`)); return `<div class="carnet"><b>${esc(w.name)}</b> <small>${esc(met(tx(g, CT.carnet.compte), L.length))}</small>${L.map(p => `<p>${esc(tx(g, p.t))}</p>`).join('')}</div>`; }).join('')}`;
};
UI.prototype.jr_profil = function () {
  const g = this.g, q = recompense(g, this.S.level + 1), html = profilBase.call(this); if (!q) return html;
  const i = html.indexOf('<div class="stats">'), b = `<p class="gain-suivant">🎁 ${esc(met(tx(g, CT.prochain), this.S.level + 1, q.texte))}</p>`; return html.slice(0, i) + b + html.slice(i);
};
UI.prototype.renderSettings = function (...a) { const r = reglagesBase.apply(this, a); fermerTenues(this.g, $('#scr-settings')); return r; };
UI.prototype.renderJournal = function (...a) { const r = journalBase.apply(this, a); fermerTenues(this.g, $('#scr-journal')); return r; };

/** Petite fenêtre commune : elle réutilise l'écran du bilan */
export function fenetre(g, html) { $('#bilan-corps').innerHTML = html; g.ui.openOverlay('bilan'); }
const fermer = g => g.ui.closeOverlay('bilan');

/* ---------------- 3. Les pages du carnet ---------------- */
class Carnet {
  constructor(g, w) {
    this.g = g; this.w = w; this.t = 0; this.L = []; const m = idMonde(w); w.itineraire = (a, b) => itineraire(w, a, b);
    CT.carnet.pages[m].forEach((p, i) => {
      if (g.state.cines.has(`page:${m}:${i}`)) return; const [x, z] = w.findFree(p.x, p.z, 0.6), y = w.heightAt(x, z), o = new THREE.Group(); o.position.set(x, y, z);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.38), new THREE.MeshStandardMaterial({ map: signTex('~ ~ ~', 128, 160, '#f0dfb4', '#8a6a3a'), side: THREE.DoubleSide, roughness: 1, emissive: 0x5a4420 })); f.position.y = 0.42; f.rotation.x = -0.35;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glow(), color: 0xffd98a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(0.9); s.position.y = 0.42;
      const socle = vcMesh([part(new THREE.CylinderGeometry(0.2, 0.27, 0.24, 9), 0x8a7660, { y: 0.1 }, 0.1)], M.vc()); o.add(f, s, socle); w.group.add(o);
      const r = { kind: 'page', id: `page:${m}:${i}`, def: { name: tx(g, CT.carnet.titre) }, invite: tx(g, CT.carnet.invite), pos: o.position, p, o, f, s }; w.interactables.push(r); this.L.push(r);
    });
  }
  update(dt) {
    this.t += dt; const p = this.g.player.pos; for (const r of this.L) { const d = plat(r.pos, p); r.o.visible = d < 26; r.f.rotation.y += dt * 0.7; r.f.position.y = 0.44 + Math.sin(this.t * 2) * 0.04; r.s.material.opacity = 0.35 + 0.25 * Math.sin(this.t * 3); }
    if ((this.flair = (this.flair || 0) - dt) > 0 || !this.w.tam) return; const r = this.L.find(r => plat(r.pos, p) < 13); if (!r) return;
    this.flair = 14; this.w.tam.saut = 1; this.g.audio.beler(0.7); if (!r.dit) { r.dit = true; this.g.ui.toast('🐐 ' + esc(tx(this.g, CT.carnet.flair)), true, 4000); }
  }
  prendre(r) {
    const g = this.g, S = g.state; this.L.splice(this.L.indexOf(r), 1); this.w.interactables.splice(this.w.interactables.indexOf(r), 1); r.o.removeFromParent(); note(g, r.id); S.addXP(20, 'page'); g.audio.play('reveal'); const n = pagesLues(S);
    g.player.h.play('interact', 0.8); fenetre(g, `<div class="ribbon">${esc(met(tx(g, CT.carnet.trouve), n))}</div><p class="page-carnet">${esc(tx(g, r.p.t))}</p>${n === 12 ? `<p><b>${esc(tx(g, CT.carnet.complet))}</b></p>` : ''}<p><small>${esc(tx(g, CT.carnet.note))} +20 XP</small></p><button class="btn green" data-act="fenetre-ok">OK</button>`); g.achievements.check();
  }
}
ACHIEVEMENTS.push({ id: 'carnet', icon: '📒', name: 'Le carnet perdu', desc: 'Retrouver les douze pages cachées loin des chemins.', test: S => pagesLues(S) === 12 },
  { id: 'chez-soi', icon: '🏠', name: 'Chez toi', desc: 'Entrer dans la case que l’Ancien te prête.', test: S => S.cines.has('chez-soi') });

/* ---------------- 4. Une case à toi ---------------- */
const natteDe = S => Object.keys(CT.nattes).find(k => S.cines.has('natte:' + k)) || 'paille';
class ChezToi {
  constructor(g, w) {
    this.g = g; this.w = w; const c = this.c = [...w.cases].sort((a, b) => plat(a.it, CT.case) - plat(b.it, CT.case))[0]; if (!c) return; const { it, plan } = c;
    this.m = new THREE.Group(); this.m.position.set(it.x, it.y + plan.sol * it.sy, it.z); this.m.rotation.y = it.ry; this.m.scale.set(it.s, it.sy, it.s); w.group.add(this.m); this.o = new THREE.Group(); this.m.add(this.o);
    const bois = 0x6a4426; this.m.add(vcMesh([part(new THREE.BoxGeometry(2.0, 0.05, 0.28), bois, { x: 0.86, y: 1.12, z: -1.3 }), ...[-0.02, 1.74].map(x => part(new THREE.BoxGeometry(0.05, 0.22, 0.2), 0x4a2e18, { x, y: 1.0, z: -1.34 }))], M.vc()));
    this.natte = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.9), new THREE.MeshStandardMaterial({ map: signTex('', 64, 64, '#ffffff', '#ffffff'), roughness: 1 })); this.natte.rotation.x = -Math.PI / 2; this.natte.position.set(-0.45, 0.022, 0.35); this.natte.receiveShadow = true; this.m.add(this.natte);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.24), new THREE.MeshStandardMaterial({ map: signTex(tx(g, CT.case.nom), 384, 108), roughness: 0.9 })); p.position.set((plan.px || 0) + 1.05, 1.3, plan.d + 0.03); this.m.add(p);
    const q = c.monde(0.35, -0.75); this.rec = { kind: 'chez-toi', id: 'chez-toi', def: { name: tx(g, CT.case.nom) }, invite: tx(g, CT.case.invite), pos: new THREE.Vector3(q.x, it.y, q.z) }; this.maj();
  }
  maj() {
    const S = this.g.state, O = ouvrages(S), L = CT.souvenirs.filter(id => S.collected.has(id)), cle = JSON.stringify([O, L, natteDe(S)]); if (cle === this.cle) return; this.cle = cle; this.o.clear(); this.natte.material.color.set(CT.nattes[natteDe(S)]);
    if (O.tissu) { const t = etoffe(matTissu(), 0.72, 0.95, 0); t.position.set(-0.72, 1.22, -1.40); this.o.add(t); } if (O.toile) { const t = etoffe(matToile('tortue'), 0.72, 0.72, 2); t.position.set(1.9, 1.32, -0.92); t.rotation.y = -Math.PI / 2; this.o.add(t); }
    if (O.pot) { const p = potCuit(); p.scale.setScalar(0.85); p.position.set(0.3, 0, -1.22); this.o.add(p); }
    L.forEach((id, i) => { const m = normalizeModel(buildObjectModel(id), 0.24), b = new THREE.Box3().setFromObject(m); m.position.x += 0.04 + i * 0.27; m.position.y += 1.15 - b.min.y; m.position.z += -1.28; this.o.add(m); });
  }
  ouvrir() {
    const g = this.g, S = g.state, C = CT.case, O = ouvrages(S), vide = !O.tissu && !O.toile && !O.pot && !S.collected.size, k0 = natteDe(S);
    fenetre(g, `<div class="ribbon">🏠 ${esc(tx(g, C.titre))}</div><p>${esc(tx(g, vide ? C.vide : C.texte))} <small>${esc(tx(g, C.copies))}</small></p><b>${esc(tx(g, C.natte))}</b><div class="swatches">${Object.entries(CT.nattes).map(([k, c]) => `<button class="swatch ${k === k0 ? 'on' : ''}" style="background:${c}" data-act="natte" data-id="${k}" aria-label="${k}"></button>`).join('')}</div>
      <label class="nomme"><b>${esc(tx(g, C.nomme))}</b><input id="nom-joueur" maxlength="16" autocomplete="off" value="${esc(S.settings.nom || '')}"><small>${esc(tx(g, C.nommeAide))}</small></label>
      <div class="bilan-b"><button class="btn green" data-act="nommer">${esc(tx(g, C.valider))}</button>${S.settings.dayNight === 'cycle' ? `<button class="btn" data-act="dormir" data-id="0.3">🌅 ${esc(tx(g, C.matin))}</button><button class="btn" data-act="dormir" data-id="0.76">🌇 ${esc(tx(g, C.soir))}</button>` : ''}<button class="btn dark" data-act="fenetre-ok">OK</button></div>`);
  }
}

/* ---------------- 5. Tes créations au musée ---------------- */
export const nomJoueur = g => (g.state.settings.nom || '').trim() || tx(g, CT.musee.anonyme);
const batirBase = MuseumWorld.prototype.build;
MuseumWorld.prototype.build = async function (...a) {
  const r = await batirBase.apply(this, a), g = window.__game, S = this.state, O = ouvrages(S), c = this.sideCenter(7, 0.55), m = new THREE.Group(), nom = nomJoueur(g), rien = !O.tissu && !O.toile && !O.pot; if (!g) return r;
  m.position.set(c.x, 0, c.z); m.rotation.y = c.a + Math.PI; this.group.add(m); const bois = 0x5a3a22;
  m.add(vcMesh([part(new THREE.CylinderGeometry(0.045, 0.045, 5.6, 7), bois, { y: 2.75, rz: Math.PI / 2 }), part(new THREE.BoxGeometry(0.9, 0.5, 0.5), 0x2a1a0e, { x: 3.5, y: 0.25, z: 0.2 }), part(new THREE.BoxGeometry(1, 0.06, 0.6), 0xd49a2a, { x: 3.5, y: 0.52, z: 0.2 })], M.vc()));
  const pan = (t, w, h, y, z = 0.05) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTex(t, 768, Math.round(768 * h / w), '#2a1a0e', '#F5C760') })); p.position.set(0, y, z); m.add(p); };
  pan(tx(g, CT.musee.titre), 3.4, 0.6, 3.5); pan(met(tx(g, CT.musee.auteur), nom), 2.4, 0.34, 3.02);
  if (O.tissu) { const t = etoffe(matTissu(), 1.35, 1.75, 0); t.position.set(-1.75, 1.86, 0.06); m.add(t); } if (O.toile) { const t = etoffe(matToile('tortue'), 1.5, 1.5, 2); t.position.set(1.75, 1.98, 0.06); m.add(t); } if (O.pot) { const p = potCuit(); p.scale.setScalar(1.5); p.position.set(3.5, 0.55, 0.2); m.add(p); }
  const p = this.sideCenter(7, 2.6); this.addInter({ kind: 'creations', id: 'creations', def: { name: tx(g, CT.musee.titre) }, invite: tx(g, CT.musee.invite), pos: new THREE.Vector3(p.x, 0, p.z), rien }, 1.2);
  // trois visiteurs regardent les salles
  const V = [[1, 5.2, { id: 'v1', look: { female: true, outfit: 'tunic:vert' } }], [6, 5.4, { id: 'v2', look: { outfit: 'stripes:0xf2efe6:0x1E1610' } }], [rien ? 3 : 7, rien ? 5.4 : 3.6, { id: 'v3', look: { child: true, outfit: 'tunic:rouge' } }]];
  V.forEach(([k, retrait, d], i) => { const q = this.sideCenter(k, retrait), h = makeNPC(d), dx = i === 2 ? 1.6 : 0, x = q.x + Math.cos(q.a) * dx, z = q.z - Math.sin(q.a) * dx; h.root.position.set(x, 0, z); h.root.rotation.y = q.a; this.group.add(h.root); this.col.circle(x, z, 0.35); this.updaters.push(dt => h.update(dt, {})); this.addInter({ kind: 'visiteur', id: d.id, def: { name: 'Visiteur' }, invite: g.state.settings.lang === 'en' ? 'Listen' : 'Écouter', pos: new THREE.Vector3(x, 0, z), t: CT.musee.visiteurs[rien ? 2 : (i + 1) % 3] }, 0.9); });
  return r;
};

/* ---------------- Branchements ---------------- */
const interagirBase = Game.prototype.interact, presBase = Game.prototype.findNear, actionBase = Game.prototype.action, majBase = Game.prototype.majVie;
Game.prototype.interact = function (rec = this.near) {
  if (!rec || !['page', 'chez-toi', 'creations', 'visiteur'].includes(rec.kind)) return interagirBase.call(this, rec); if (this.mode !== 'play' || this.ui.overlays.length || this.busy) return; this.faceTo(rec.pos);
  if (rec.kind === 'page') return this.world.carnet.prendre(rec); if (rec.kind === 'chez-toi') return this.world.chezToi.ouvrir(); this.audio.play('dialog');
  this.ui.toast(rec.kind === 'visiteur' ? '🗣️ ' + esc(met(tx(this, rec.t), nomJoueur(this))) : esc(rec.rien ? tx(this, CT.musee.vide) : met(tx(this, CT.musee.auteur), nomJoueur(this))), true, 5000);
};
Game.prototype.findNear = function () { const w = this.world, c = w?.chezToi; if (c?.c && w.caseOuverte === c.c && c.contient !== false && plat(c.rec.pos, this.player.pos) < 1.9) return c.rec; return presBase.call(this); };
Game.prototype.action = function (act, el) {
  const S = this.state, id = el?.dataset?.id; switch (act) {
    case 'tunic': if (TENUES_FERMEES[el.dataset.tunic]?.(this)) return; break;
    case 'conte': { const c = CT.contes[id]; if (!acquis(S, 'conte', id)) return; return fenetre(this, `<div class="ribbon">📖 ${esc(tx(this, c.titre))}</div>${c.pages.map(p => `<p class="page-carnet">${esc(tx(this, p))}</p>`).join('')}<p><small>${esc(tx(this, CT.contesNote))}</small></p><button class="btn green" data-act="fenetre-ok">OK</button>`); }
    case 'air': if (acquis(S, 'air', id)) jouerAir(this, id); return;
    case 'fenetre-ok': return fermer(this);
    case 'natte': for (const k of Object.keys(CT.nattes)) S.cines.delete('natte:' + k); note(this, 'natte:' + id); this.world.chezToi?.maj(); return this.world.chezToi?.ouvrir();
    case 'nommer': S.settings.nom = $('#nom-joueur').value.replace(/[<>&"]/g, '').trim().slice(0, 16); S.saveSettings(); return fermer(this);
    case 'dormir': { fermer(this); const n = $('#fade'); this.busy = true; n.classList.add('on'); setTimeout(() => { S.timeOfDay = +id; this.applyEnv(); S.save(); this.busy = false; n.classList.remove('on'); }, 900); return; }
  } return actionBase.call(this, act, el);
};
Game.prototype.majVie = function (dt) {
  majBase.call(this, dt); const w = this.world, S = this.state, id = idMonde(w); if (!w.carnet) w.carnet = new Carnet(this, w); w.carnet.update(dt);
  if (id !== CT.case.monde || S.collected.size < 2 || this.debutant()) return; if (!w.chezToi) w.chezToi = new ChezToi(this, w); const c = w.chezToi; if (!c.c) return;
  if ((c.t = (c.t || 0) + dt) > 0.6) { c.t = 0; c.maj(); if (!S.cines.has('ma-case') && this.mode === 'play' && !this.busy && !this.ui.overlays.length && !this.momentDu && !this.scene5) { note(this, 'ma-case'); this.ui.toast('🏠 ' + esc(tx(this, CT.case.offre)), true, 8000); } if (w.caseOuverte === c.c && !S.cines.has('chez-soi')) { note(this, 'chez-soi'); this.achievements.check(); } }
};
void OBJECTS;
