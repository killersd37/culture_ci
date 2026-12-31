import * as THREE from 'three';
import { GRIOTS, OBJECTS, WORLDS } from './10-config-data.js';
import { BUILDINGS, CHAPTERS, NPCS, PLAQUES, ZONES } from '../data/a-story.js';
import { ACHIEVEMENTS, QUESTS } from '../data/b-quests.js';
import { MUSEUM_ROOMS, PISTES, ficheOf } from '../data/c-fiches.js';
import { KORHOGO_MOTIFS, KORHOGO_NOTE, KORHOGO_PUZZLE, MG_INFO } from '../data/d-minigames.js';
import { cadrer, $, $$, AudioEngine, GameState, TUNICS, clamp, esc, makeNPC } from './20-core.js';
import { PAL_KEYS, mixPal, periodName, setTimePalette, timePalette } from './35-living.js';
import { CAT_NAMES, NPC_BY_ID, QUEST_BY_ID, ZONE_BY_ID } from './40-systems.js';
import { BalafonGame, MG_CLASSES, MasksGame, WeavingGame, clothBg, drawMotif, shuffle } from './50-minigames.js';
import { ArtifactViewer, verifBadge } from './60-museum.js';
import { LOCK_SVG, UI } from './90-game.js';
import { Game } from './92-game.js';
import { PERIOD_ICON } from './95-v2.js';
/* =====================================================================
   ALIGNEMENT SUR L'ATLAS VISUEL (design.png, 24 écrans)
   3 menu principal · 7 journal par catégories · 8 objectif et distance ·
   9-12 mini-jeux (tisserande et chrono, points du balafon, « Valider »
   des masques, puzzle de Korhogo) · 15 salles du musée · 16 fiche
   « en bref » · 17 encyclopédie · 18 personnalisation · 19 badges ·
   21 paramètres par rubriques · 22 météo · 24 fin
   ===================================================================== */
const fmtClock = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const fieldText = v => (v && typeof v === 'object' ? v.v : v) || null;
const firstSentence = s => (s ? String(s).split(/(?<=[.!?])\s/)[0] : null);
function worldOfKey(map, id) { for (const [k, list] of Object.entries(map)) if (list.some(x => x.id === id)) return WORLDS.find(w => w.id === k) || null; return null; }

/* ---------------- 22 · Météo ---------------- */
const WEATHERS = {
  clair: { name: 'Ciel dégagé', icon: '☀️', cloud: 0, rain: 0 },
  nuageux: { name: 'Nuageux', icon: '⛅', cloud: 0.6, rain: 0 },
  pluie: { name: 'Pluie', icon: '🌧️', cloud: 1, rain: 1 },
};
const WX = { cloud: 0, rain: 0 }; // état courant, lissé, lu par la palette de lumière
const OVERCAST = { skyTop: 0x6c7480, skyHorizon: 0x9aa0a6, skyBottom: 0x4a4744, fog: 0x8c9196, sun: 0xb4bcc4, hemiSky: 0x98a2ac, hemiGround: 0x4a4038 };
const _wxC = new THREE.Color();
const timePaletteClear = timePalette;
// La palette jour/nuit reçoit la couverture nuageuse : ciel gris, soleil voilé, brume plus dense
setTimePalette(function (env, t) {
  const r = timePaletteClear(env, t), c = WX.cloud; if (c < 0.01) return r;
  const dark = 1 - r.night * 0.82, tgt = {};
  for (const k of PAL_KEYS) tgt[k] = OVERCAST[k] != null ? _wxC.set(OVERCAST[k]).multiplyScalar(dark).getHex() : r.pal[k];
  Object.assign(tgt, { fogDensity: r.pal.fogDensity + 0.016, sunInt: r.pal.sunInt * 0.3, hemiInt: r.pal.hemiInt * 0.92, exposure: r.pal.exposure * 0.96, envInt: (r.pal.envInt ?? 0.4) * 0.55 });
  r.pal = mixPal(r.pal, tgt, c * 0.85);
  return r;
});
/** Pluie : segments recyclés autour de la caméra (nombre selon la qualité graphique) */
class RainFX {
  constructor(scene) { this.scene = scene; this.mesh = null; this.n = 0; }
  ensure(n) {
    if (this.mesh && this.n === n) return; this.dispose();
    this.n = n; this.pos = new Float32Array(n * 6); this.v = new Float32Array(n); this.init = false;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xc8d6ea, transparent: true, opacity: 0.5, depthWrite: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.scene.add(this.mesh);
  }
  reset(i, c, top) {
    const x = c.x + (Math.random() - 0.5) * 44, z = c.z + (Math.random() - 0.5) * 44, y = top ? c.y + 8 + Math.random() * 12 : c.y - 10 + Math.random() * 28, p = this.pos, j = i * 6;
    this.v[i] = 17 + Math.random() * 8; p[j] = x; p[j + 1] = y; p[j + 2] = z; p[j + 3] = x + 0.08; p[j + 4] = y - 0.75; p[j + 5] = z + 0.04;
  }
  update(dt, k, cam, n) {
    if (k < 0.02) { if (this.mesh) this.mesh.visible = false; return; }
    this.ensure(n); const c = cam.position, p = this.pos;
    if (!this.init) { for (let i = 0; i < this.n; i++) this.reset(i, c, false); this.init = true; }
    for (let i = 0; i < this.n; i++) {
      const j = i * 6, d = this.v[i] * dt; p[j + 1] -= d; p[j + 4] -= d;
      if (p[j + 4] < c.y - 12 || Math.abs(p[j] - c.x) > 24 || Math.abs(p[j + 2] - c.z) > 24) this.reset(i, c, true);
    }
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = true; g.setDrawRange(0, Math.floor(this.n * k) * 2);
    this.mesh.material.opacity = 0.3 + 0.3 * k; this.mesh.visible = true;
  }
  dispose() { if (!this.mesh) return; this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; }
}
/** Bruit de pluie : bruit blanc filtré, sur le bus d'ambiance */
AudioEngine.prototype.setRain = function (k) {
  if (!this.ctx || !this.noiseBuf) return;
  if (!this.rainGain) {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
    this.rainGain = c.createGain(); this.rainGain.gain.value = 0;
    src.connect(hp).connect(lp).connect(this.rainGain).connect(this.ambBus); src.start();
  }
  this.rainGain.gain.setTargetAtTime(0.2 * k, this.ctx.currentTime, 0.6);
};

/* ---------------- 17 · Encyclopédie culturelle ---------------- */
const ENCY_CATS = [
  { id: 'instruments', icon: '🥁', name: 'Instruments', rooms: ['instruments'], plaques: ['plaque-balafon'], intro: 'Instruments présentés dans le jeu. Chaque fiche indique son statut de vérification et ses sources.' },
  { id: 'textiles', icon: '🧵', name: 'Textiles & Tissages', rooms: ['textiles'], plaques: ['plaque-korhogo'], intro: 'Tissus, pagnes et toiles peintes rencontrés pendant le voyage.' },
  { id: 'masques', icon: '🎭', name: 'Masques', rooms: ['masques'], plaques: ['plaque-masques'], intro: 'Chaque masque appartient à une communauté et à un contexte précis : ils ne sont pas interchangeables.' },
  { id: 'sculptures', icon: '🗿', name: 'Sculptures', rooms: ['sculptures'], intro: 'Sculptures et objets sculptés du voyage.' },
  { id: 'royaux', icon: '👑', name: 'Objets royaux', rooms: ['ceremonie'], plaques: ['plaque-or'], intro: 'Insignes et objets liés aux cours royales et aux cérémonies.' },
  { id: 'archi', icon: '🛖', name: 'Architectures', special: 'archi', intro: "L'habitat tel qu'il est représenté dans le jeu." },
  { id: 'oral', icon: '🎙️', name: 'Traditions orales', special: 'oral', intro: 'La parole, sa transmission et la place des récits dans le jeu.' },
];
Object.assign(UI.prototype, {
  renderEncy(cat = this.encyCat || 'instruments') {
    this.encyCat = cat; const C = ENCY_CATS.find(c => c.id === cat) || ENCY_CATS[0];
    $('#ency-cats').innerHTML = ENCY_CATS.map(c => `<button class="${c.id === C.id ? 'on' : ''}" data-act="ency-cat" data-cat="${c.id}">${c.icon} ${esc(c.name)}</button>`).join('');
    let h = `<p class="ency-intro">${esc(C.intro)}</p>`;
    if (C.rooms) h += Object.keys(OBJECTS).filter(id => C.rooms.includes(ficheOf(id).room)).map(id => this.encyObject(id)).join('');
    if (C.special === 'archi') h += this.encyArchi();
    if (C.special === 'oral') h += this.encyOral();
    for (const pid of C.plaques || []) { const P = PLAQUES[pid]; if (P) h += `<div class="ency-card text"><div><h4>📜 ${esc(P.title)}</h4><div class="meta">Panneau d'information du jeu</div>${P.body.map(b => `<p>${esc(b)}</p>`).join('')}</div></div>`; }
    $('#ency-body').innerHTML = h; $('#ency-body').scrollTop = 0;
  },
  encyObject(id) {
    const o = OBJECTS[id]; if (!o) return ''; const f = ficheOf(id), w = o.world != null ? WORLDS[o.world] : null, got = this.S.collected.has(id) || o.museumOnly;
    if (!got) return `<div class="ency-card locked"><div class="pic">${LOCK_SVG}</div><div><h4>${esc(o.name)}</h4><div class="meta">${w ? esc(w.name) : ''}</div><p>Découvre cet objet${w ? ` dans ${esc(w.name)}` : ''} pour lire sa fiche complète.</p></div></div>`;
    const where = [fieldText(f.community), fieldText(f.region)].filter(Boolean).map(esc).join(' · ');
    return `<div class="ency-card"><div class="pic"><img alt="" src="${this.icon(id)}"></div><div><h4>${esc(o.name)}</h4><div class="meta">${where} ${verifBadge(f.status)}</div>
      <p>${esc(o.text || o.sub || '')}</p><button class="btn" data-act="fiche" data-id="${id}">Voir la fiche du musée</button></div></div>`;
  },
  encyArchi() {
    const rows = WORLDS.map(w => { const b = (BUILDINGS[w.id] || []).map(x => x.name); return `<li><b>${esc(w.name)}</b> : ${b.length ? `bâtiment visitable : ${b.map(esc).join(', ')}` : 'cases et cours représentées'}.</li>`; }).join('');
    return `<div class="ency-card text"><div><h4>🛖 L'habitat dans le jeu</h4><div class="meta">Évocations stylisées · ${verifBadge('a-verifier')}</div>
      <p>Les cases, palais, greniers et ateliers du jeu sont des évocations stylisées en 3D : ce ne sont pas des reproductions de bâtiments réels. Aucune fiche architecturale vérifiée n'est encore disponible ; cette rubrique sera complétée à partir de sources documentées.</p>
      <ul>${rows}</ul><p><b>Pistes pour compléter :</b> ${PISTES.map(esc).join(' · ')}</p></div></div>` + this.encyObject('porte');
  },
  encyOral() {
    return this.encyObject('okyeame') + `<div class="ency-card text"><div><h4>🎙️ Les voix des anciens</h4><div class="meta">Fiction · voix de synthèse</div>
      <p>Les 12 griots du jeu sont des personnages inventés. Leurs récits présentent des informations générales sur le patrimoine. Ils sont lus par la synthèse vocale du navigateur et sous-titrés : ce ne sont pas des enregistrements de détenteurs de tradition.</p>
      <button class="btn" data-act="ency-recits">Écouter les récits débloqués</button></div></div>`;
  },
});

/* ---------------- 3 · Menu principal (hub) ---------------- */
Object.assign(UI.prototype, {
  renderHub() {
    const S = this.S, L = S.levelInfo(), ch = CHAPTERS[S.chapter - 1], c = this.g.quests.counts();
    $('#hub-info').innerHTML = `Emplacement ${S.slot} · Niveau ${L.level} — ${esc(L.title)} · ${S.collected.size} / 16 objets`;
    $('#hub-chapter').textContent = ch.final ? `Chapitre final : ${ch.title}` : `Chapitre ${ch.num} : ${ch.title}`;
    $('#hub-missions').textContent = `${c.active} en cours · ${c.done} / ${c.total} terminées`;
    $('#hub-ach').textContent = `${Object.keys(S.achievements).length} / ${ACHIEVEMENTS.length} obtenus`;
  },
});
Game.prototype.showHub = async function () {
  this.saveNow(); this.ui.closeAll(); this.dlg = null; this.narrator.stop(); if (this.director.active) this.director.skip();
  if (this.mode !== 'home' || !this.world || this.world.isMuseum) { this.mode = 'home'; await this.loadWorld(this.world && !this.world.isMuseum ? this.world.def.index : this.state.world, 'home'); }
  this.quests.refresh(true); this.ui.renderHub(); this.ui.showScreen('scr-hub');
};

/* ---------------- 7 · Journal : catégories à gauche, détail à droite ---------------- */
const JR_CATS = [['main', '⚔️', 'Principales'], ['side', '🤝', 'Secondaires'], ['adventure', '🐾', 'Aventures'], ['collection', '🧺', 'Collection'], ['discovery', '🔍', 'Découverte'], ['done', '✅', 'Terminées']];
Object.assign(UI.prototype, {
  jr_missions() {
    const Q = this.g.quests, S = this.S, list = { main: [], side: [], adventure: [], collection: [], discovery: [], done: [] }; let locked = 0;
    for (const q of QUESTS) { const s = Q.status(q); if (s === 'locked') locked++; else if (s === 'done') list.done.push(q); else list[q.cat].push(q); }
    let cat = this.jrCat; if (!list[cat]) { const tq = S.tracked && QUEST_BY_ID[S.tracked]; cat = tq && Q.status(tq) !== 'done' ? tq.cat : 'main'; } this.jrCat = cat;
    const rank = q => (q.id === S.tracked ? 0 : Q.status(q) === 'active' ? 1 : 2), items = [...list[cat]].sort((a, b) => rank(a) - rank(b));
    const ch = CHAPTERS[S.chapter - 1];
    return `<div class="jr-mis"><nav class="jr-cats">${JR_CATS.map(([k, ic, n]) => `<button class="jr-cat ${k === cat ? 'on' : ''}" data-act="jr-cat" data-cat="${k}"><span>${ic} ${n}</span><b>(${list[k].length})</b></button>`).join('')}
      <small>${locked} mission(s) se débloqueront en progressant.</small></nav>
      <div class="jr-detail"><h3 class="jr-chap">${ch.final ? 'Chapitre final' : `Chapitre ${ch.num}`} : Missions</h3>${items.map(q => this.questCard(q)).join('') || '<p style="text-align:center;font-weight:700">Aucune mission dans cette catégorie pour le moment.</p>'}</div></div>`;
  },
  /* 19 · Succès & badges : médaillons */
  jr_succes() {
    const S = this.S, n = Object.keys(S.achievements).length;
    return `<div class="qmeta"><span>${n} / ${ACHIEVEMENTS.length} succès obtenus</span></div><div class="badge-grid">${ACHIEVEMENTS.map(a => { const t = S.achievements[a.id];
      return `<div class="badge ${t ? 'on' : ''}">${t ? '<span class="ok">✓</span>' : ''}<div class="medal">${t ? a.icon : LOCK_SVG}</div><b>${esc(a.name)}</b><small>${esc(a.desc)}</small>${t ? `<small style="color:#77d36a">${new Date(t).toLocaleDateString('fr-FR')}</small>` : ''}</div>`; }).join('')}</div>`;
  },
});
/* 18 · Profil : bouton « Personnaliser » */
const jrProfilBase = UI.prototype.jr_profil;
UI.prototype.jr_profil = function () {
  const html = jrProfilBase.call(this), S = this.S;
  const custom = `<div class="prof-actions"><button class="btn" data-act="customize">${this.jrCustom ? '✓ Terminer' : '🎨 Personnaliser'}</button></div>` + (this.jrCustom ? `<div class="custom-panel"><div class="portrait" style="background-image:url(${this.g.portraitURL || ''})"></div>
    <div><b>Tenue de l'initié</b><div class="swatches">${Object.entries(TUNICS).map(([k, c]) => `<button class="swatch ${S.settings.tunic === k ? 'on' : ''}" style="background:${c}" data-act="tunic" data-tunic="${k}" title="${k}"></button>`).join('')}</div><small>La tenue change aussi dans le jeu.</small></div></div>` : '');
  const i = html.indexOf('<div class="stats">'); return i < 0 ? custom + html : html.slice(0, i) + custom + html.slice(i);
};

/* ---------------- 21 · Paramètres par rubriques ---------------- */
const SET_CATS = [['general', '⚙️', 'Général'], ['audio', '🔊', 'Audio'], ['graphics', '🖥️', 'Graphismes'], ['controls', '🎮', 'Contrôles'], ['lang', '🌐', 'Langue'], ['save', '💾', 'Sauvegarde']];
UI.prototype.renderSettings = function () {
  const s = this.S.settings, S = this.S, N = this.g.narrator, cat = this.setCat || 'general';
  $('#scr-settings .panel').classList.add('setwin');
  const range = (k, label, min = 0, max = 1, step = 0.05) => `<div class="row"><label>${label}</label><input type="range" min="${min}" max="${max}" step="${step}" value="${s[k]}" data-set="${k}"></div>`;
  const sw = (k, label) => `<div class="row"><label>${label}</label><button class="switch ${s[k] ? 'on' : ''}" data-act="toggle-set" data-key="${k}" aria-label="${label}"></button></div>`;
  const sel = (k, label, opts) => `<div class="row"><label>${label}</label><select data-set="${k}">${opts.map(([v, n]) => `<option value="${v}" ${s[k] === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
  let pane = '';
  if (cat === 'general') pane = `<h3>Général</h3>` + sel('textSize', 'Taille du texte', [['m', 'Normale'], ['l', 'Grande'], ['xl', 'Très grande']]) +
    sel('dayNight', 'Jour et nuit', [['cycle', 'Cycle (aube, jour, coucher de soleil, nuit)'], ['day', 'Toujours le jour'], ['dusk', 'Toujours le coucher de soleil'], ['night', 'Toujours la nuit']]) +
    range('dayLength', 'Durée d’une journée (minutes)', 4, 30, 1) +
    sel('weather', 'Météo', [['auto', 'Variable (automatique)'], ['clair', 'Toujours dégagé'], ['nuageux', 'Toujours nuageux'], ['pluie', 'Toujours la pluie']]) +
    sw('vibrations', 'Vibrations du téléphone') + sw('compagnon', 'Tam-Tam le cabri t’accompagne') + sw('skipSeenCine', 'Passer les cinématiques déjà vues') +
    `<div class="row"><label>Tenue de l’Initié</label><div class="swatches">${Object.entries(TUNICS).map(([k, c]) => `<button class="swatch ${s.tunic === k ? 'on' : ''}" style="background:${c}" data-act="tunic" data-tunic="${k}" title="${k}"></button>`).join('')}</div></div>`;
  else if (cat === 'audio') pane = `<h3>Audio</h3>` + range('master', 'Volume général') + sw('musicOn', 'Musique') + range('music', 'Volume de la musique') + range('sfx', 'Effets sonores') +
    `<div class="row"><label id="bal-lbl">${this.t(s.balafonOn ? 'balafonOn' : 'balafonOff')}</label><button class="switch ${s.balafonOn ? 'on' : ''}" data-act="toggle-balafon"></button></div>` + range('balafon', 'Son du balafon') +
    sw('voiceOn', 'Voix de synthèse (narration)') + range('voiceVol', 'Volume de la voix', 0, 1, 0.05) + range('voiceRate', 'Débit de la voix', 0.7, 1.3, 0.05) +
    `<p class="note">${N.available ? `Voix utilisée : ${esc(N.voice.name)} — synthèse vocale du navigateur, clairement identifiée comme telle. Les sous-titres restent toujours affichés.` : 'Aucune voix française de synthèse disponible dans ce navigateur : les récits sont affichés en sous-titres.'}</p>`;
  else if (cat === 'graphics') pane = `<h3>Graphismes</h3>` + sel('quality', 'Qualité graphique', [['low', 'Basse'], ['medium', 'Moyenne'], ['high', 'Haute']]) +
    `<p class="note">Basse : moins de végétation et de villageois visibles, sans ombres. Ombres et résolution changent tout de suite ; végétation et villageois au prochain chargement de territoire. La résolution s’ajuste aussi automatiquement si l’appareil ralentit.</p>`;
  else if (cat === 'controls') pane = `<h3>Contrôles</h3>` + range('camSens', 'Sensibilité de la caméra', 0.3, 2.5, 0.1) +
    `<table class="keys-table"><tr><td>Se déplacer</td><td>ZQSD / WASD / flèches, clic au sol · mobile : joystick ou toucher le sol</td></tr><tr><td>Courir / sauter</td><td>Maj / Espace · mobile : bouton course</td></tr>
    <tr><td>Interagir</td><td>E ou Entrée, clic · mobile : bouton main ou toucher</td></tr><tr><td>Caméra</td><td>glisser la souris, molette · mobile : glisser un doigt, pincer</td></tr>
    <tr><td>Journal / Besace / Carte</td><td>J / B / M</td></tr><tr><td>Choix d’un dialogue</td><td>1 à 4</td></tr><tr><td>Cinématique</td><td>Entrée : plan suivant · Échap : passer</td></tr><tr><td>Menu</td><td>Échap</td></tr></table>`;
  else if (cat === 'lang') pane = `<h3>Langue</h3>` + sel('lang', 'Langue de l’interface', [['fr', 'Français'], ['en', 'English']]) + `<p class="note">Les récits des griots et les fiches restent en français.</p>`;
  else if (cat === 'save') { const d = S.slot != null ? GameState.readSlot(S.slot) : null;
    pane = `<h3>Sauvegarde</h3><p>${S.slot != null ? `Partie en cours : <b>emplacement ${S.slot}</b>${d && d.updated ? ` · dernière sauvegarde ${new Date(d.updated).toLocaleString('fr-FR')}` : ''}.` : 'Aucune partie chargée.'}</p>
      <p class="note">La partie est sauvegardée automatiquement toutes les quelques secondes, dans ce navigateur. Trois emplacements sont disponibles depuis « Jouer ».</p>
      <p class="note">Effacer les données du navigateur efface aussi les parties. Exporte la tienne dans un fichier pour la garder ou la reprendre sur un autre appareil : « Jouer », puis « Importer ».</p>
      <div class="endbtns" style="justify-content:flex-start"><button class="btn green" data-act="save-now">💾 Sauvegarder maintenant</button>${S.slot != null ? `<button class="btn dark" data-act="slot-export" data-n="${S.slot}">Exporter dans un fichier</button>` : ''}<button class="btn dark" data-act="reset">Réinitialiser cette partie</button></div>`; }
  $('#settings-body').innerHTML = `<div class="set-layout"><nav class="set-cats">${SET_CATS.map(([k, ic, n]) => `<button class="${k === cat ? 'on' : ''}" data-act="set-cat" data-cat="${k}">${ic} ${n}</button>`).join('')}</nav><div class="set-pane">${pane}</div></div>`;
};

/* ---------------- 22 · Horloge avec météo ---------------- */
UI.prototype.updateClock = function (t) {
  const el = $('#hud-clock'); if (!el) return; const w = this.g.world;
  if (!w || w.isMuseum) { el.classList.add('hidden'); return; } el.classList.remove('hidden');
  const p = periodName(t), wx = this.g.weatherName();
  el.innerHTML = `${PERIOD_ICON[p]} <span class="per">${p} · </span>${Math.floor(t * 24)} h <span class="wx" title="${wx.name}">${wx.icon}</span>`;
};

/* ---------------- 24 · Fin : liste des résultats ---------------- */
const renderEndBase = UI.prototype.renderEnd;
UI.prototype.renderEnd = function () {
  renderEndBase.call(this); const S = this.S, L = S.levelInfo(), c = this.g.quests.counts();
  $('#end-sum').innerHTML = `<ul class="end-list" style="grid-column:1/-1"><li>Objets collectés <b>${S.collected.size} / 16</b></li><li>Missions terminées <b>${c.done} / ${c.total}</b></li>
    <li>Succès obtenus <b>${Object.keys(S.achievements).length} / ${ACHIEVEMENTS.length}</b></li><li>Griots écoutés <b>${S.heard.size} / 12</b></li><li>Niveau final <b>${L.level} — ${esc(L.title)}</b></li></ul>`;
};

/* ---------------- 16 · Fiche d'objet : « En bref » ---------------- */
const artRenderBase = ArtifactViewer.prototype.render;
ArtifactViewer.prototype.render = function () {
  artRenderBase.call(this); if (this.tab !== 'pres') return;
  const o = OBJECTS[this.id], f = ficheOf(this.id);
  const rows = [['Origine', firstSentence(o.origin) || fieldText(f.community)], ['Fonction', firstSentence(o.func)], ['Matériau', firstSentence(fieldText(f.materials))], ['Histoire', firstSentence(o.imp)]].filter(r => r[1]);
  if (rows.length) $('#art-body').insertAdjacentHTML('afterbegin', `<div class="fiche-brief"><b>En bref</b><ul>${rows.map(([k, t]) => `<li><b>${k} :</b> ${esc(t)}</li>`).join('')}</ul></div>`);
};

/* ---------------- 10 · Défi du balafon : titre, points de séquence, niveau ---------------- */
const balMountBase = BalafonGame.prototype.mount, balHudBase = BalafonGame.prototype.hud, balPressBase = BalafonGame.prototype.press, balSeqBase = BalafonGame.prototype.playSeq;
Object.assign(BalafonGame.prototype, {
  mount(el) {
    balMountBase.call(this, el);
    el.querySelector('.mg-bal').insertAdjacentHTML('afterbegin', '<h3 class="mg-title2">Le Défi du Balafon</h3><p class="mg-sub2">Reproduis la séquence musicale</p>');
    $('#bal-status').insertAdjacentHTML('afterend', '<div class="bal-dots" id="bal-dots"></div>'); this.dots();
  },
  dots() {
    const d = $('#bal-dots'); if (!d) return; const k = this.phase === 'listen' ? 0 : this.input.length;
    d.innerHTML = this.seq.map((_, i) => `<i class="${i < k ? 'done' : i === k && this.phase === 'input' ? 'cur' : ''}">${i < k ? '♪' : ''}</i>`).join('');
  },
  hud() { balHudBase.call(this); const s = $('#bal-score'); if (s) s.textContent = `Score : ${this.score} · Niveau : ${this.level + 1}/3`; this.dots(); },
  press(i) { balPressBase.call(this, i); this.dots(); },
  playSeq() { balSeqBase.call(this); this.dots(); this.later(() => this.dots(), 400 + this.seq.length * this.L.tempo + 20); },
});

/* ---------------- 11 · Mémoire des masques : choisir puis « Valider » ---------------- */
const mkShowBase = MasksGame.prototype.show, mkAskBase = MasksGame.prototype.askMemory, mkAnswerBase = MasksGame.prototype.answer;
const mkAddValidate = () => { const a = $('#mk-answers'); if (a && a.children.length && !$('#mk-validate')) a.insertAdjacentHTML('beforeend', '<button class="btn green" id="mk-validate" data-act="mg-validate" disabled>✓ Valider</button>'); };
Object.assign(MasksGame.prototype, {
  show() { this.sel = null; mkShowBase.call(this); mkAddValidate(); },
  askMemory() { this.sel = null; mkAskBase.call(this); mkAddValidate(); },
  pick(k) {
    if (this.answered || this.memT > 0 || !$$('#mk-answers .mk-a').length) return; this.sel = k;
    $$('#mk-answers .mk-a').forEach((b, j) => b.classList.toggle('sel', j === k)); const v = $('#mk-validate'); if (v) v.disabled = false; this.mg.g.audio.play('click');
  },
  validate() { if (this.sel != null) this.answer(this.sel); },
  answer(k) { mkAnswerBase.call(this, k); const v = $('#mk-validate'); if (v) v.remove(); },
  onKey(e) { const n = parseInt(e.key, 10); if (n >= 1 && n <= 4) this.pick(n - 1); else if ((e.code === 'Enter' || e.code === 'Space') && this.sel != null && !this.answered) this.validate(); },
});

/* ---------------- 9 · Atelier du tissage : tisserande, temps, score ---------------- */
const wvThreadsBase = WeavingGame.prototype.renderThreads, wvWeaveBase = WeavingGame.prototype.renderWeave, wvUpdateBase = WeavingGame.prototype.update;
Object.assign(WeavingGame.prototype, {
  weaverIcon() { const ui = this.mg.g.ui; return ui.iconCache.weaver ||= this.mg.g.preview.snapshot(() => { const h = cadrer(makeNPC(NPC_BY_ID['akan-apprentie'])); h.update(0.016, {}); return h.root; }, 'portrait', 128); },
  liveScore() { let ok = 0; this.woven.forEach((st, k) => st.forEach((c, r) => { if (this.strips[k][r] === c) ok++; })); return ok * 10; },
  hudHTML() { return `<div class="wv-hud"><img alt="" src="${this.weaverIcon()}"><div class="who"><b>Ahou, apprentie tisserande</b>Personnage fictif</div><span id="wv-time">Temps : ${fmtClock(this.elapsed || 0)}</span><span id="wv-score">Score : ${this.liveScore()}</span></div>`; },
  renderThreads() { wvThreadsBase.call(this); this.el.insertAdjacentHTML('afterbegin', this.hudHTML()); },
  renderWeave() { wvWeaveBase.call(this); this.el.insertAdjacentHTML('afterbegin', this.hudHTML()); },
  update(dt) {
    if (this.phase !== 'end') { this.elapsed = (this.elapsed || 0) + dt; const t = $('#wv-time'); if (t) t.textContent = `Temps : ${fmtClock(this.elapsed)}`; const s = $('#wv-score'); if (s) s.textContent = `Score : ${this.liveScore()}`; }
    wvUpdateBase.call(this, dt);
  },
});

/* ---------------- 12 · Art de Korhogo : puzzle (la variante « motifs » reste jouable) ---------------- */
class KorhogoPuzzle {
  constructor(mg, level) {
    this.mg = mg; this.level = level; this.L = KORHOGO_PUZZLE[level]; const { cols, rows } = this.L; this.n = cols * rows; this.T = 120;
    const ids = Object.keys(KORHOGO_MOTIFS), big = ['crocodile', 'cameleon', 'tortue', 'oiseau', 'poisson'].filter(i => ids.includes(i));
    this.main = big[Math.floor(Math.random() * big.length)] || ids[0];
    this.img = document.createElement('canvas'); this.img.width = cols * this.T; this.img.height = rows * this.T; this.paint(ids);
    this.board = Array(this.n).fill(null);
    this.rot = Array.from({ length: this.n }, () => (this.L.rotate ? Math.floor(Math.random() * 4) : 0)); if (this.L.rotate && this.rot.every(r => r === 0)) this.rot[0] = 1;
    this.tray = shuffle([...Array(this.n).keys()]); this.sel = null; this.t = 0; this.tt = 0;
  }
  paint(ids) {
    const g = this.img.getContext('2d'), W = this.img.width, H = this.img.height, T = this.T, { cols } = this.L, others = shuffle(ids.filter(i => i !== this.main));
    clothBg(g, W, H);
    // un petit motif par pièce, à une place variable : chaque pièce reste reconnaissable
    for (let i = 0; i < this.n; i++) { const x = (i % cols) * T, y = Math.floor(i / cols) * T, c = (i * 3 + Math.floor(i / cols)) % 4, s = T * 0.34, ox = c % 2 ? T - s - 10 : 10, oy = c > 1 ? T - s - 10 : 10; drawMotif(g, others[i % others.length], x + ox, y + oy, s, '#6a4424'); }
    const S = Math.min(W, H * 1.5) * 0.92; drawMotif(g, this.main, (W - S) / 2, (H - S) / 2, S);
    g.strokeStyle = '#2a1a0c'; g.lineWidth = 6; g.strokeRect(5, 5, W - 10, H - 10); g.setLineDash([10, 8]); g.lineWidth = 3; g.strokeRect(16, 16, W - 32, H - 32); g.setLineDash([]);
  }
  mount(el) {
    const { cols, rows } = this.L;
    el.innerHTML = `<div class="mg-kpz"><h3 class="mg-title2">Art de Korhogo</h3><p class="mg-sub2">Recompose le motif traditionnel</p>
      <div class="kpz-main"><div class="kpz-left"><h4>Modèle</h4><canvas id="kpz-model" width="${cols * 60}" height="${rows * 60}"></canvas><p class="kpz-info" id="kpz-info"></p></div>
      <div class="kpz-left"><h4>Ta toile</h4><canvas id="kpz-board" width="${this.img.width}" height="${this.img.height}"></canvas></div>
      <div class="kpz-side"><h4>Pièces</h4><div class="kpz-tray" id="kpz-tray"></div>
      <p class="mg-hint">${this.L.rotate ? 'Touche une pièce pour la choisir, touche-la encore (ou R) pour la tourner, puis touche sa case.' : 'Touche une pièce, puis la case où elle va. Touche une pièce posée pour la reprendre.'}</p>
      <button class="btn green" data-act="mg-validate">Terminer ✓</button></div></div></div>`;
    $('#kpz-model').getContext('2d').drawImage(this.img, 0, 0, cols * 60, rows * 60);
    const b = $('#kpz-board');
    b.addEventListener('pointerdown', e => { const r = b.getBoundingClientRect(), cx = Math.floor((e.clientX - r.left) / r.width * cols), cy = Math.floor((e.clientY - r.top) / r.height * rows); if (cx >= 0 && cy >= 0 && cx < cols && cy < rows) this.cell(cy * cols + cx); });
    this.draw();
  }
  piece(g, idx, rot, x, y, s) { const T = this.T, sx = (idx % this.L.cols) * T, sy = Math.floor(idx / this.L.cols) * T; g.save(); g.translate(x + s / 2, y + s / 2); g.rotate(rot * Math.PI / 2); g.drawImage(this.img, sx, sy, T, T, -s / 2, -s / 2, s, s); g.restore(); }
  pickTray(idx) { if (this.sel === idx && this.L.rotate) return this.rotate(); this.sel = idx; this.mg.g.audio.play('click'); this.drawTray(); }
  rotate() { if (this.sel == null || !this.L.rotate) return; this.rot[this.sel] = (this.rot[this.sel] + 1) % 4; this.mg.g.audio.play('type'); this.drawTray(); }
  cell(i) {
    if (this.sel != null) { const prev = this.board[i]; this.board[i] = this.sel; this.tray = this.tray.filter(x => x !== this.sel); if (prev != null && prev !== this.sel) this.tray.push(prev); this.sel = null; this.mg.g.audio.play('type'); }
    else if (this.board[i] != null) { const p = this.board[i]; this.board[i] = null; this.tray.push(p); this.sel = p; this.mg.g.audio.play('click'); }
    else { this.mg.g.ui.toast("Choisis d'abord une pièce dans la réserve."); return; }
    this.draw();
  }
  draw() {
    const c = $('#kpz-board'); if (!c) return; const g = c.getContext('2d'), T = this.T, { cols } = this.L;
    g.fillStyle = '#3a2414'; g.fillRect(0, 0, c.width, c.height);
    this.board.forEach((p, i) => { const x = (i % cols) * T, y = Math.floor(i / cols) * T;
      if (p == null) { g.save(); g.setLineDash([7, 6]); g.strokeStyle = '#d8b878'; g.lineWidth = 2; g.strokeRect(x + 4, y + 4, T - 8, T - 8); g.restore(); }
      else this.piece(g, p, this.rot[p], x, y, T); });
    this.drawTray(); this.info();
  }
  drawTray() {
    const tr = $('#kpz-tray'); if (!tr) return;
    tr.innerHTML = this.tray.map(idx => `<button data-p="${idx}" class="${idx === this.sel ? 'on' : ''}" aria-label="Pièce"><canvas width="64" height="64"></canvas></button>`).join('') || '<small>Toutes les pièces sont posées.</small>';
    tr.querySelectorAll('button').forEach(b => { const idx = +b.dataset.p; this.piece(b.querySelector('canvas').getContext('2d'), idx, this.rot[idx], 0, 0, 64); b.addEventListener('click', () => this.pickTray(idx)); });
  }
  info() { const e = $('#kpz-info'); if (e) e.textContent = `Temps : ${fmtClock(this.t)} · ${this.board.filter(x => x != null).length} / ${this.n} pièces`; }
  update(dt) { this.t += dt; if ((this.tt += dt) > 0.5) { this.tt = 0; this.info(); } }
  validate() {
    let ok = 0; this.board.forEach((p, i) => { if (p === i && this.rot[p] % 4 === 0) ok++; });
    const n = this.n, placed = this.board.filter(x => x != null).length, success = ok / n >= 0.75, stars = success ? (ok === n ? (this.t < 50 * (this.level + 1) ? 3 : 2) : 1) : 0;
    this.mg.finish({ score: ok, max: n, success, stars, detail: `Pièces bien placées : ${ok} / ${n} (${placed} posées) · temps : ${fmtClock(this.t)}.`,
      notes: `<p><b>Motif principal :</b> ${esc(KORHOGO_MOTIFS[this.main])}.</p><p>${esc(KORHOGO_NOTE)}</p><img src="${this.img.toDataURL()}" style="max-width:260px;border-radius:8px;border:3px solid #6a4a22" alt="Toile recomposée">` });
  }
  onKey(e) { if (e.code === 'KeyR') this.rotate(); }
}
MG_CLASSES.KorhogoPuzzle = KorhogoPuzzle;

/* ---------------- 8 · Objectif suivi : cible, distance, repère à l'écran ---------------- */
const _objV = new THREE.Vector3();
Object.assign(Game.prototype, {
  objectiveTarget() {
    const S = this.state, q = S.tracked && QUEST_BY_ID[S.tracked], w = this.world;
    if (!q || !w || w.isMuseum || this.quests.status(q) !== 'active') return null;
    const i = this.quests.current(q); if (i < 0) return null; const o = q.objectives[i], find = (arr, f) => (arr || []).find(f);
    let r = null, name = '', home = null;
    switch (o.t) {
      case 'listen': r = find(w.griots, g => g.id === o.v); name = GRIOTS[o.v]?.name; home = WORLDS.find(W => W.griots.some(g => g.id === o.v)); break;
      case 'collect': r = find(w.objects, x => x.id === o.v); name = OBJECTS[o.v]?.name; home = OBJECTS[o.v] && WORLDS[OBJECTS[o.v].world]; break;
      case 'talk': r = find(w.npcs, n => n.id === o.v); name = NPC_BY_ID[o.v]?.name; home = worldOfKey(NPCS, o.v); break;
      case 'answer': r = find(w.npcs, n => n.id === q.giver); name = NPC_BY_ID[q.giver]?.name; home = worldOfKey(NPCS, q.giver); break;
      case 'find': r = find(w.items, x => x.id === o.v); name = r?.def?.name || "l'objet perdu"; break;
      case 'minigame': r = find(w.stations, s => s.def.game === o.v); name = r?.def?.name || MG_INFO[o.v]?.name; home = MG_INFO[o.v] && WORLDS[MG_INFO[o.v].world]; break;
      case 'visit': { const z = ZONE_BY_ID[o.v]; if (z) { name = z.name; home = worldOfKey(ZONES, o.v); if ((ZONES[w.def.id] || []).includes(z)) r = { pos: new THREE.Vector3(z.x, w.heightAt(z.x, z.z), z.z) }; } break; }
      case 'ceremony': r = find(w.npcs, n => n.def.mentor); name = "l'Ancien"; break;
      default: return null;
    }
    if (r && r.pos) return { pos: r.pos, name: name || 'ton objectif' };
    return home && home !== w.def ? { pos: null, worldName: home.name } : null;
  },
  updateObjective(dt) {
    const m = $('#obj-marker'), dEl = $('#mission-dist'); if (!m || !dEl) return;
    if ((this.objT = (this.objT || 0) + dt) > 0.25) { this.objT = 0; this.objTarget = this.objectiveTarget(); const mi = $('#mission'); this.objTop = Math.max(130, mi && mi.offsetParent ? mi.getBoundingClientRect().bottom + 52 : 130); }
    const tg = this.objTarget, p = this.player;
    if (!tg || this.mode !== 'play') { if (dEl.textContent) dEl.textContent = ''; m.classList.add('hidden'); return; }
    if (!tg.pos) { dEl.textContent = `→ Rends-toi dans : ${tg.worldName}`; m.classList.add('hidden'); return; }
    const d = Math.hypot(tg.pos.x - p.pos.x, tg.pos.z - p.pos.z), txt = `${Math.round(d)} m`;
    dEl.textContent = d < 3.5 ? `Tu y es : ${tg.name}` : `Dirige-toi vers ${tg.name} (${txt})`;
    if (d < 3.5 || this.ui.overlays.length || this.busy) { m.classList.add('hidden'); return; }
    const v = _objV.set(tg.pos.x, tg.pos.y + 2.9, tg.pos.z).project(this.engine.camera), W = innerWidth, H = innerHeight, behind = v.z > 1;
    let x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; if (behind) { x = W - x; y = H - 80; }
    const top = this.objTop || 130, edge = behind || x < 40 || x > W - 40 || y < top || y > H - 70;
    x = clamp(x, 40, W - 40); y = clamp(y, top, H - 70);
    m.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%,-100%)`; m.classList.toggle('edge', edge); m.classList.remove('hidden'); $('#obj-dist').textContent = txt;
  },
  /* ---------- 15 · Musée : onglets des salles ---------- */
  updateMuseumTabs() {
    const el = $('#mus-tabs'), w = this.world, on = !!(w && w.isMuseum && this.mode === 'play' && !this.ui.overlays.length);
    el.classList.toggle('hidden', !on); if (!on) return;
    if (el.dataset.built !== '1') { el.innerHTML = MUSEUM_ROOMS.map(r => `<button data-act="mus-room" data-room="${r.id}">${esc(r.short || r.name)}</button>`).join(''); el.dataset.built = '1'; }
    if ((this.musT = (this.musT || 0) + 1) % 10) return;
    const p = this.player.pos, k = ((Math.round(Math.atan2(p.x, p.z) / (Math.PI / 4)) % 8) + 8) % 8, room = Math.hypot(p.x, p.z) > 8 ? w.roomForSide(k)?.id : null;
    el.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.room === room));
  },
  gotoRoom(id) {
    const w = this.world; if (!w || !w.isMuseum) return;
    const k = w.sideOfRoom(id), c = w.sideCenter(k, id === 'archives' ? 9 : 6.4), face = Math.atan2(c.x, c.z);
    this.player.spawn(w, c.x, c.z, face); this.rig.recenter(face); this.rig.pitch = 0.35; this.audio.play('click');
    this.ui.toast(MUSEUM_ROOMS.find(r => r.id === id)?.name || '');
  },
  /* ---------- 22 · Météo ---------- */
  weatherName() { return WEATHERS[WX.rain > 0.5 ? 'pluie' : WX.cloud > 0.3 ? 'nuageux' : 'clair']; },
  updateWeather(dt) {
    const S = this.state, set = S.settings.weather || 'auto', w = this.world;
    if (set === 'auto' && this.mode === 'play' && !w.isMuseum) {
      this.wxT = (this.wxT ?? 60 + Math.random() * 60) - dt;
      if (this.wxT <= 0) { const cur = this.wxCur || 'clair', r = Math.random();
        this.wxCur = cur === 'clair' ? (r < 0.6 ? 'clair' : 'nuageux') : cur === 'nuageux' ? (r < 0.35 ? 'clair' : r < 0.7 ? 'nuageux' : 'pluie') : (r < 0.5 ? 'nuageux' : 'pluie');
        this.wxT = 90 + Math.random() * 120; }
    }
    const T = this.mode !== 'play' || w.isMuseum ? WEATHERS.clair : WEATHERS[set === 'auto' ? this.wxCur || 'clair' : set] || WEATHERS.clair, sp = dt * 0.25;
    WX.cloud += clamp(T.cloud - WX.cloud, -sp, sp); WX.rain += clamp(T.rain - WX.rain, -sp, sp);
    const inside = !!(w.inside || w.isMuseum), q = { low: 450, medium: 900, high: 1500 }[S.settings.quality] || 900;
    (this.rain ||= new RainFX(this.engine.scene)).update(dt, inside ? 0 : WX.rain, this.engine.camera, q);
    this.audio.setRain(this.mode === 'play' ? WX.rain * (inside ? 0.4 : 1) : 0);
  },
});
const gameUpdateBase = Game.prototype.update;
Game.prototype.update = function (dt) {
  gameUpdateBase.call(this, dt); if (!this.world || !this.player) return;
  this.updateWeather(dt); this.updateObjective(dt); this.updateMuseumTabs();
};

/* ---------------- Actions des nouveaux écrans ---------------- */
const actionV2Base = Game.prototype.actionV2;
Game.prototype.actionV2 = function (act, el) {
  const ui = this.ui, S = this.state;
  switch (act) {
    case 'hub-back': this.goHome(); return;
    case 'hub-adventure': this.continueGame(); return;
    case 'hub-worlds': ui.renderWorldCards(); ui.showScreen('scr-worlds'); return;
    case 'hub-journal': ui.renderJournal('missions'); ui.openOverlay('journal'); return;
    case 'hub-succes': ui.renderJournal('succes'); ui.openOverlay('journal'); return;
    case 'ency': ui.closeOverlay('pause'); ui.renderEncy(); ui.openOverlay('ency'); return;
    case 'ency-cat': ui.renderEncy(el.dataset.cat); return;
    case 'ency-recits': ui.closeOverlay('ency'); ui.renderJournal('recits'); ui.openOverlay('journal'); return;
    case 'jr-cat': ui.jrCat = el.dataset.cat; ui.renderJournal('missions'); return;
    case 'customize': ui.jrCustom = !ui.jrCustom; ui.renderJournal('profil'); return;
    case 'set-cat': ui.setCat = el.dataset.cat; ui.renderSettings(); return;
    case 'save-now': if (S.slot == null) { ui.toast('Aucune partie en cours.'); return; } this.saveNow(); ui.toast('Partie sauvegardée.'); ui.renderSettings(); return;
    case 'mus-room': this.gotoRoom(el.dataset.room); return;
    case 'mg-variant': this.mg.variant = el.dataset.v; this.mg.renderIntro(); return;
  }
  return actionV2Base.call(this, act, el);
};
const updateMissionBase = UI.prototype.updateMission;
UI.prototype.updateMission = function () {
  updateMissionBase.call(this); const Q = this.g.quests, S = this.S, q = S.tracked && QUEST_BY_ID[S.tracked], mq = $('#mission-quest');
  if (q && Q.status(q) === 'active' && !(this.g.world && this.g.world.isMuseum)) { $('#mission-title').textContent = `Mission en cours · ${CAT_NAMES[q.cat]}`; mq.textContent = q.title; }
  else mq.textContent = '';
};
