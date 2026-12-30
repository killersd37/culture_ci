import * as THREE from 'three';
import { IS_TOUCH, WORLDS } from './10-config-data.js';
import { $, clamp } from './20-core.js';
import { UI } from './90-game.js';
import { Game } from './92-game.js';
/* =====================================================================
   DÉBUT DE PARTIE — dire le but, puis guider les premiers pas.
   1. Écran « Ta mission », après le prologue (même passé) et depuis la pause.
   2. Premiers pas : marcher, suivre le chemin, écouter le griot, prendre l'objet.
   Rien n'est ajouté à la sauvegarde : le guidage dépend de ce que le joueur a
   déjà fait, et s'arrête au premier objet récupéré.
   ===================================================================== */
const TXT = {
  fr: {
    titre: 'Ta mission', but: 'Réunis les 16 objets de la mémoire ivoirienne',
    e1: ['Écoute les griots', 'Un « ! » doré les signale.'], e2: ['Récupère leurs objets', 'Chaque griot t’en révèle un.'], e3: ['Ouvre les 4 mondes', 'Réunis les 4 objets d’un monde pour passer au suivant.'],
    aide: IS_TOUCH ? 'Joystick à gauche : marcher · Main à droite : parler et ramasser' : 'Z Q S D ou flèches : marcher · E : parler et ramasser',
    ou: 'Pour commencer : suis le chemin doré au sol.', bilan: (n, t) => `Tu as <b>${n} objet${n > 1 ? 's' : ''} sur 16</b>.${t ? `<br>Maintenant : ${t}` : ''}`,
    go: 'C’est parti !', retour: 'Reprendre',
    pas: ['Avance vers le « ! »', 'Suis le chemin doré', 'Écoute le griot', 'Prends l’objet révélé'],
    quoi: [IS_TOUCH ? 'Pose ton pouce sur le joystick, en bas à gauche.' : 'Utilise Z Q S D ou les flèches.', 'Il mène à Nanan Kouassi Yao, le premier griot.', IS_TOUCH ? 'Touche la main orange.' : 'Appuie sur E.', 'Suis de nouveau le chemin doré.'],
    prendre: IS_TOUCH ? 'Touche la main orange pour le prendre.' : 'Appuie sur E pour le prendre.', titrePas: n => `Premiers pas · ${n}/4`,
    bravo: '<b>Bravo, premier objet trouvé !</b><br><small>Maintenant, suis le trait doré sur la petite carte, en haut à droite.</small>',
  },
  en: {
    titre: 'Your mission', but: 'Gather the 16 objects of Ivorian memory',
    e1: ['Listen to the griots', 'A golden “!” shows where they are.'], e2: ['Collect their objects', 'Each griot reveals one to you.'], e3: ['Open the 4 worlds', 'Gather the 4 objects of a world to unlock the next.'],
    aide: IS_TOUCH ? 'Left joystick: walk · Hand on the right: talk and pick up' : 'W A S D or arrows: walk · E: talk and pick up',
    ou: 'To begin: follow the golden path on the ground.', bilan: (n, t) => `You have <b>${n} of 16 objects</b>.${t ? `<br>Now: ${t}` : ''}`,
    go: 'Let’s go!', retour: 'Resume',
    pas: ['Walk towards the “!”', 'Follow the golden path', 'Listen to the griot', 'Take the revealed object'],
    quoi: [IS_TOUCH ? 'Put your thumb on the joystick, bottom left.' : 'Use W A S D or the arrows.', 'It leads to Nanan Kouassi Yao, the first griot.', IS_TOUCH ? 'Tap the orange hand.' : 'Press E.', 'Follow the golden path again.'],
    prendre: IS_TOUCH ? 'Tap the orange hand to take it.' : 'Press E to take it.', titrePas: n => `First steps · ${n}/4`,
    bravo: '<b>Well done, first object found!</b><br><small>From now on, follow the golden line on the small map, top right.</small>',
  },
};
const tx = g => TXT[g.state.settings.lang === 'en' ? 'en' : 'fr'];

/* ---------------- Chemin doré : itinéraire (A* sur une grille d'un mètre) et chevrons ---------------- */
const PAS = 1.5, NB = 22, RAYON = 0.55;
/** Points de passage de a vers b en contournant murs, arbres et eau ; null si aucun passage */
export function itineraire(world, a, b) {
  const libre = world.casesLibres ||= new Map(), cle = (x, z) => (x + 200) * 1000 + z + 200;
  const ok = (x, z) => { const k = cle(x, z); let v = libre.get(k); if (v === undefined) { const q = { x, z }; world.col.resolve(q, RAYON); v = Math.hypot(q.x - x, q.z - z) < 0.05 && Math.hypot(x, z) < world.limit && world.walkable(x, z); libre.set(k, v); } return v; };
  const sx = Math.round(a.x), sz = Math.round(a.z), but = (x, z) => Math.hypot(x - b.x, z - b.z);
  const ouverts = [{ x: sx, z: sz, g: 0, f: but(sx, sz), p: null }], vus = new Map([[cle(sx, sz), 0]]); let fin = null, n = 0;
  while (ouverts.length && n++ < 6000) {
    let m = 0; for (let i = 1; i < ouverts.length; i++) if (ouverts[i].f < ouverts[m].f) m = i;
    const c = ouverts[m]; ouverts[m] = ouverts[ouverts.length - 1]; ouverts.pop();
    if (but(c.x, c.z) < 2.2) { fin = c; break; }
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dz) continue; const x = c.x + dx, z = c.z + dz; if (!ok(x, z) || (dx && dz && (!ok(c.x + dx, c.z) || !ok(c.x, c.z + dz)))) continue;
      const g = c.g + Math.hypot(dx, dz), k = cle(x, z); if (vus.has(k) && vus.get(k) <= g) continue;
      vus.set(k, g); ouverts.push({ x, z, g, f: g + but(x, z), p: c });
    }
  }
  if (!fin) return null;
  const pts = []; for (let c = fin; c; c = c.p) pts.unshift({ x: c.x, z: c.z }); pts[0] = { x: a.x, z: a.z };
  const droit = (p, q) => { const d = Math.hypot(q.x - p.x, q.z - p.z), k = Math.ceil(d / 0.5); for (let i = 1; i < k; i++) if (!ok(Math.round(p.x + (q.x - p.x) * i / k), Math.round(p.z + (q.z - p.z) * i / k))) return false; return true; };
  const res = [pts[0]]; let i = 0; while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !droit(pts[i], pts[j])) j--; res.push(pts[j]); i = j; }
  res.push({ x: b.x, z: b.z }); return res; // jusqu'au lieu lui-même, à portée d'interaction
}
/** Dernier itinéraire gardé en mémoire : chemin au sol et petite carte partagent le même calcul */
let dernier = null;
export function trajet(world, p, but) {
  const d = dernier; if (d && d.world === world && Math.hypot(d.x - but.x, d.z - but.z) < 0.1 && Math.hypot(p.x - d.ox, p.z - d.oz) <= 1.2) return d.pts;
  dernier = { world, x: but.x, z: but.z, ox: p.x, oz: p.z, pts: itineraire(world, p, but) }; return dernier.pts;
}
export class CheminDore {
  constructor(scene) {
    const s = new THREE.Shape(); s.moveTo(0, 0.42); s.lineTo(0.46, -0.1); s.lineTo(0.46, -0.42); s.lineTo(0, 0.08); s.lineTo(-0.46, -0.42); s.lineTo(-0.46, -0.1); s.closePath();
    const geo = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); // pointe vers -z
    this.m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), NB);
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 2; scene.add(this.m); this.t = 0; this.o = new THREE.Object3D(); this.o.rotation.order = 'YXZ'; this.pts = null;
  }
  cacher() { this.m.visible = false; }
  suivre(dt, world, p, but) {
    this.t += dt;
    const L = this.pts = trajet(world, p, but); if (!L || L.length < 2) { this.m.visible = false; return; }
    let n = 0, reste = 1.6 + PAS * ((this.t * 0.7) % 1), fini = false; // les chevrons avancent vers le but
    for (let i = 0; i < L.length - 1 && !fini; i++) {
      const a = L[i], b = L[i + 1], d = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / (d || 1), uz = (b.z - a.z) / (d || 1);
      while (reste < d) {
        const x = a.x + ux * reste, z = a.z + uz * reste, o = this.o, e = 0.5;
        const dy = world.heightAt(x + ux * e, z + uz * e) - world.heightAt(x - ux * e, z - uz * e);
        o.position.set(x, world.heightAt(x, z) + 0.12, z); o.rotation.set(Math.atan2(clamp(dy, -0.8, 0.8), e * 2), Math.atan2(-ux, -uz), 0);
        o.scale.setScalar(clamp((NB - n) / 6, 0.25, 1)); o.updateMatrix(); this.m.setMatrixAt(n++, o.matrix);
        if (n >= NB) { fini = true; break; } reste += PAS;
      }
      reste -= d;
    }
    this.m.count = n; this.m.visible = n > 0; this.m.instanceMatrix.needsUpdate = true;
  }
}

/* ---------------- Premiers pas ---------------- */
Object.assign(Game.prototype, {
  /** Vrai tant que le joueur n'a récupéré aucun objet, dans le premier monde */
  debutant() { const S = this.state, w = this.world; return !!(w && !w.isMuseum && w.def.index === 0 && S.slot != null && !S.collected.size && this.mode !== 'home'); },
  /** Étape en cours (0 à 3) et lieu à rejoindre */
  premierPas() {
    const S = this.state, w = this.world, p = this.player.pos, objet = w.objects.find(o => S.isObjectUnlocked(o.id) && !S.collected.has(o.id));
    if (objet) return { n: 3, rec: objet };
    const griot = w.griots.find(g => g.id === 'nanan') || w.griots[0], d = Math.hypot(griot.pos.x - p.x, griot.pos.z - p.z);
    if (this.near && this.near.kind === 'griot') return { n: 2, rec: griot };
    if (this.departPas?.world !== w) this.departPas = { world: w, x: p.x, z: p.z };
    if (!this.aMarche && Math.hypot(p.x - this.departPas.x, p.z - this.departPas.z) > 2.5) this.aMarche = true;
    return { n: this.aMarche || d < 12 ? 1 : 0, rec: griot };
  },
  majDebut(dt) {
    const oui = this.debutant(), B = document.body.classList;
    B.toggle('debutant', oui && !this.state.heard.size);
    if (!oui) { if (this.pas) { this.pas = null; [0, 1, 2, 3].forEach(i => B.remove('pas-' + i)); this.ui.updateMission(); if (this.state.collected.size) this.bravo = true; } this.chemin && this.chemin.cacher(); }
    else {
      const e = this.premierPas(), pres = !!(this.near && this.near === e.rec), avant = this.pas; this.pas = { ...e, pres };
      if (!avant || avant.n !== e.n || avant.pres !== pres) { [0, 1, 2, 3].forEach(i => B.toggle('pas-' + i, i === e.n)); B.toggle('pas-main', pres); this.ui.updateMission(); }
      this.chemin ||= new CheminDore(this.engine.scene);
      if (this.mode === 'play' && !this.busy && !pres && e.n !== 2) this.chemin.suivre(dt, this.world, this.player.pos, e.rec.pos); else this.chemin.cacher();
    }
    if (!oui) B.remove('pas-main');
    if (this.bravo && this.mode === 'play' && !this.busy && !this.ui.overlays.length) { this.bravo = false; this.ui.toast(tx(this).bravo, true, 7000); const c = $('.minimap').classList; c.add('regarde'); setTimeout(() => c.remove('regarde'), 7000); }
  },
  montrerMission(premiere) {
    const T = tx(this), S = this.state, w = this.world, court = this.pas ? T.pas[this.pas.n] : $('#mission-text').textContent;
    $('#mis-titre').textContent = T.titre; $('#mis-but').textContent = T.but;
    $('#mis-etapes').innerHTML = [['!', T.e1], ['◆', T.e2], ['4', T.e3]].map(([i, [a, b]]) => `<li><i>${i}</i><span><b>${a}</b><small>${b}</small></span></li>`).join('');
    const bil = $('#mis-bilan'); if (premiere) bil.textContent = T.ou; else { bil.innerHTML = T.bilan(S.collected.size, ''); if (court && w && !w.isMuseum) { bil.append(document.createElement('br'), document.createTextNode((S.settings.lang === 'en' ? 'Now: ' : 'Maintenant : ') + court)); } }
    $('#mis-aide').textContent = T.aide; const b = $('#mis-ok'); b.textContent = premiere ? T.go : T.retour;
    this.ui.openOverlay('mission'); b.focus({ preventScroll: true });
  },
});
const updateBase = Game.prototype.update;
Game.prototype.update = function (dt) { updateBase.call(this, dt); if (this.world && this.player && this.mode !== 'loading') this.majDebut(dt); };
/** Au tout premier pas, l'habitant voisin ne propose pas encore de parler : la mission passe d'abord */
const findNearBase = Game.prototype.findNear;
Game.prototype.findNear = function () { const r = findNearBase.call(this); return r && r.kind === 'npc' && this.pas && this.pas.n === 0 ? null : r; };
const objectifBase = Game.prototype.objectiveTarget;
Game.prototype.objectiveTarget = function () { const e = this.debutant() && this.pas; return e ? { pos: e.rec.pos, name: e.rec.def?.name || 'ton objectif' } : objectifBase.call(this); };
const missionBase = UI.prototype.updateMission;
UI.prototype.updateMission = function () {
  missionBase.call(this); const g = this.g, e = g.debutant() && g.pas; if (!e) return; const T = tx(g);
  $('#mission-title').textContent = T.titrePas(e.n + 1); $('#mission-quest').textContent = T.pas[e.n]; $('#mission-text').textContent = e.n === 3 && e.pres ? T.prendre : T.quoi[e.n];
};
/** Pendant les premiers pas, les annonces secondaires ne couvrent pas la consigne (elles restent dans le journal) */
const toastBase = UI.prototype.toast;
UI.prototype.toast = function (html, ...a) {
  const el = toastBase.call(this, html, ...a);
  if (this.g.world && this.g.debutant() && /Lieu découvert|Succès débloqué|Nouvelle mission|📜 Mission/.test(html)) el.remove();
  return el;
};
const arriveeBase = Game.prototype.storyOnArrival;
Game.prototype.storyOnArrival = function (i) {
  const nouveau = i === 0 && this.state.slot != null && !this.state.cines.has('prologue');
  if (nouveau) { this.aMarche = false; this.departPas = null; $('#hint').classList.add('hidden'); const w = this.world, jouer = this.director.play;
    this.director.play = (...a) => { delete this.director.play; return jouer.apply(this.director, a).then(r => { if (this.world === w && this.mode === 'play' && this.debutant()) this.montrerMission(true); return r; }); }; }
  return arriveeBase.call(this, i);
};
const actionBase = Game.prototype.action;
Game.prototype.action = function (act, el) {
  if (act === 'ma-mission') { if (this.ui.top() === 'pause') this.ui.closeOverlay('pause'); return this.montrerMission(false); }
  return actionBase.call(this, act, el);
};
