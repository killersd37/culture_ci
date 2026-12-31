import * as THREE from 'three';
import { CONFIG, GRIOTS, IS_TOUCH, OBJECTS, WORLDS } from './10-config-data.js';
import { chargerLot } from './15-modeles.js';
import { VOICES } from '../data/a-story.js';
import { XP } from '../data/b-quests.js';
import { cadrer, $, AudioEngine, FX, GameState, _v1, buildObjectModel, buildTrophy, clamp, damp, distToPolyline, esc, makeGriot, makePlayer } from './20-core.js';
import { Bursts, CameraRig, Engine, Player, WIND, World, tick } from './30-world.js';
import { timePalette } from './35-living.js';
import { Achievements, Director, Narrator, QuestManager, Rewards } from './40-systems.js';
import { MiniGames } from './50-minigames.js';
import { ArtifactViewer, MUSEUM_DEF, MuseumWorld } from './60-museum.js';
import { Preview, UI } from './90-game.js';

/* =====================================================================
   Orchestration du jeu
   ===================================================================== */
export class Game {
  constructor() {
    this.state = new GameState();
    this.audio = new AudioEngine(this.state);
    this.engine = new Engine(document.getElementById('scene'), this.state);
    this.rig = new CameraRig(this.engine.camera);
    this.bursts = new Bursts(this.engine.scene);
    this.preview = new Preview();
    this.input = { keys: new Set(), joy: { x: 0, y: 0 }, run: false, jump: false };
    this.ui = new UI(this);
    this.quests = new QuestManager(this);
    this.achievements = new Achievements(this);
    this.rewards = new Rewards(this);
    this.narrator = new Narrator(this.state);
    this.director = new Director(this);
    this.mg = new MiniGames(this);
    this.viewer = new ArtifactViewer(this);
    this.world = null; this.player = null; this.mode = 'loading'; this.near = null; this.busy = false;
    this.clock = new THREE.Clock(); this.saveTimer = 0; this.fps = { t: 0, n: 0 }; this.mmTimer = 0; this.homeT = 0; this.envTimer = 0; this.zoneTimer = 0; this.achTimer = 0;
    this.raycaster = new THREE.Raycaster(); this.ndc = new THREE.Vector2();
    this.focus = null; this.focusK = 0; this.focusCam = new THREE.Vector3(); this.focusLook = new THREE.Vector3();
    const tm = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.6, 32), new THREE.MeshBasicMaterial({ map: FX.ring(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    tm.rotation.x = -Math.PI / 2; tm.visible = false; this.tapMarker = tm; this.engine.scene.add(tm);
    this.state.on((type, d) => {
      if (type === 'levelup') { const L = this.state.levelInfo(); this.ui.toast(`⭐ ${this.ui.t('level', { n: d })} — ${esc(L.title)} !`, true); this.audio.play('levelup'); this.rewards.push({ kind: 'level', title: 'Nouveau niveau !', name: `Niveau ${d} — ${L.title}`, xp: 0, quiet: false }); }
      if (type === 'xp') this.ui.updateHUD();
    });
    this.ui.applyTextSize();
  }
  async start() {
    this.ui.loading(0.05, 'Chargement…');
    this.bindEvents();
    this.loop();
    this.state.load();
    await chargerLot('commun', mo => this.ui.loading(0.1, `Chargement des modèles… ${mo} Mo reçus`));
    await this.loadWorld(this.state.world, 'home');
    this.ui.showScreen('scr-home'); this.ui.updateHome();
  }
  // ---------- Chargement des mondes (un seul monde en mémoire à la fois) ----------
  async loadWorld(i, mode) {
    if (this.busy) return; this.busy = true;
    const fade = $('#fade'), first = !this.world, museum = i === 'museum', key = museum ? 'museum' : i;
    if (!first) { fade.classList.add('on'); await new Promise(r => setTimeout(r, 460)); }
    if (!this.world || (this.world.isMuseum ? 'museum' : this.world.def.index) !== key) {
      this.ui.showScreen('scr-loading'); this.ui.loading(0.05, museum ? MUSEUM_DEF.name : WORLDS[i].name + ' — ' + WORLDS[i].region);
      fade.classList.remove('on');
      if (this.world) { this.world.dispose(); this.world = null; this.bursts.clear(); }
      await tick();
      const w = museum ? new MuseumWorld(this.engine, this.state) : new World(WORLDS[i], this.engine, this.state);
      await w.build((p, m) => this.ui.loading(p, m));
      this.engine.scene.add(w.group); this.world = w;
      this.ui.loading(1, museum ? 'Bienvenue au musée !' : 'Akwaba !'); await tick();
    }
    if (!this.player) { this.player = new Player(this.state.settings.tunic); this.player.h.onStep = () => { if (this.mode === 'play' && this.player.grounded) this.audio.play('step'); }; this.player.onJump = () => this.audio.play('jump'); this.engine.scene.add(this.player.h.root); this.makePortrait(); }
    const w = this.world, d = w.def;
    this.rig.blockers = w.camBlockers; this.focus = null; this.focusK = 0;
    const sp = this.state.pos;
    if (!museum && mode === 'play' && sp && sp.world === i && Number.isFinite(sp.x)) this.player.spawn(w, sp.x, sp.z, sp.f || 0);
    else this.player.spawn(w, d.spawn[0], d.spawn[1], d.spawnFacing);
    this.player.frozen = false; this.player.h.one = null;
    if (mode === 'home') { this.rig.yaw = this.player.facing + Math.PI + 0.45; this.rig.pitch = 0.16; this.rig.dist = 4.2; }
    else { this.rig.yaw = this.player.facing + Math.PI; this.rig.pitch = CONFIG.camera.pitch; this.rig.dist = CONFIG.camera.dist; }
    this.rig.targetYaw = null; this.rig.interior = false; this.rig.ik = 0;
    this.applyEnv(mode, true); this.rig.snap(this.player, w);
    this.audio.setMood(mode === 'home' ? 'home' : d.env.ambience, mode === 'home' ? { ...d.env.music, tempo: 78 } : d.env.music);
    this.mode = mode;
    if (mode === 'play') {
      const S = this.state;
      if (museum) { if (S.slot != null) S.museumVisited = true; }
      else { S.world = i; S.started = true; S.visited.add(i); }
      this.quests.refresh(true); this.refreshWorldMarkers(); S.save();
      this.ui.showScreen('hud'); this.ui.updateHUD();
      this.ui.toast(`<span style="font-family:'Lilita One';font-size:20px">${esc(d.name)}</span><br>${esc(museum ? 'Six salles, des vitrines et les archives de ton voyage. Les objets que tu as collectés y sont exposés.' : d.desc)}`, false, 6500).classList.add('intro');
      this.audio.play('world');
      if (!this.hintShown) { this.hintShown = true; const h = $('#hint'); h.textContent = this.ui.t(IS_TOUCH ? 'hintTouch' : 'hintDesk'); h.classList.remove('hidden'); setTimeout(() => h.classList.add('hidden'), 9000); }
      if (!museum) { this.checkMission(true); this.achievements.check(); }
      fade.classList.remove('on'); this.busy = false;
      if (!museum) this.storyOnArrival(i);
      return;
    }
    fade.classList.remove('on'); this.busy = false;
  }
  /** Lumière du monde : palette du moment de la journée (ou coucher de soleil sur l'accueil) */
  applyEnv(mode = this.mode, force = false) {
    const w = this.world; if (!w) return; const d = w.def;
    if (mode === 'home' || w.isMuseum) { this.engine.setEnv(d.env, mode === 'home' && !w.isMuseum); this.audio.setNight(0); w.setNight(0); this.nightK = 0; return; }
    const t = this.timeOfDay(), { pal, dir, night } = timePalette(d.env, t);
    this.engine.setEnv(pal, false, dir, night); this.audio.setNight(night); w.setNight(night); this.nightK = night;
    if (night > 0.75 && mode === 'play' && this.state.slot != null && !this.state.sawNight) { this.state.sawNight = true; }
    this.ui.updateClock(t);
  }
  timeOfDay() {
    const s = this.state.settings; if (this.cineTime != null) return this.cineTime;
    return { day: 0.45, dusk: 0.74, night: 0.92 }[s.dayNight] ?? this.state.timeOfDay;
  }
  makePortrait() {
    const t = this.state.settings.tunic;
    const url = this.preview.snapshot(() => { const h = makePlayer(t); h.update(0.016, {}); if (h.cadrage) h.root.position.set(...h.cadrage); return h.root; }, 'portrait', 160);
    if (url) { $('#hud-portrait').style.backgroundImage = `url(${url})`; this.portraitURL = url; }
  }
  // ---------- Mission du monde (révélation de l'objet de mission) ----------
  missionText() {
    const w = this.world; if (!w || w.isMuseum) return 'Parcours les salles et approche-toi des vitrines.'; const S = this.state, L = S.settings.lang === 'en', d = w.def;
    const ready = d.objects.find(o => S.isObjectUnlocked(o.id) && !S.collected.has(o.id));
    if (ready) return L ? `Collect “${ready.name}” — follow the golden light.` : `Récupère « ${ready.name} » — suis le halo doré.`;
    const g = d.griots.find(g => !S.heard.has(g.id));
    if (g) { const role = g.role[0].toLowerCase() + g.role.slice(1); return L ? `Listen to ${g.name}, ${role} (golden “!”).` : `Écoute ${g.name}, ${role} (le « ! » doré).`; }
    if (S.collected.size === 16) return L ? 'All 16 objects gathered. Well done!' : 'Les 16 objets sont réunis. Bravo !';
    const next = WORLDS[d.index + 1];
    if (next) return L ? `World complete! Open the map to travel to ${next.name}.` : `Monde terminé ! Ouvre la carte pour voyager vers ${next.name}.`;
    return L ? 'Explore the other worlds to complete your satchel.' : 'Explore les autres mondes pour compléter ta Besace.';
  }
  checkMission(silent) {
    const w = this.world; if (!w || w.isMuseum) return; const d = w.def, mo = d.mission.object;
    if (this.state.isObjectUnlocked(mo) && !this.state.missionNotified.has(mo)) {
      this.state.missionNotified.add(mo); this.state.save();
      if (!silent) setTimeout(() => { this.ui.toast('✦ ' + esc(d.mission.text), true, 6500); this.audio.play('reveal'); }, 900);
    }
  }
  // ---------- 10. INTERACTIONS ----------
  findNear() {
    if (!this.world || !this.player) return null; let best = null, bd = CONFIG.interactDist;
    for (const r of this.world.interactables) {
      if (r.kind === 'object' && r.status === 'collected') continue; if (r.kind === 'item' && !r.active) continue;
      const d = Math.hypot(r.pos.x - this.player.pos.x, r.pos.z - this.player.pos.z) - (r.kind === 'vitrine' || r.kind === 'exit' ? 0.6 : 0);
      if (d < bd) { bd = d; best = r; }
    }
    const porte = best && best.kind !== 'enigme' ? null : this.portePres(); // une porte plus proche passe avant une pièce d'énigme
    return porte && (!best || Math.hypot(porte.pos.x - this.player.pos.x, porte.pos.z - this.player.pos.z) < bd) ? porte : best;
  }
  /** Case dont la porte est à portée, vue de dehors */
  portePres() {
    const w = this.world, p = this.player.pos; if (w.caseOuverte) return null;
    for (const c of w.cases || []) { const q = c.monde(c.plan.px || 0, c.seuil + 0.4); if (Math.hypot(q.x - p.x, q.z - p.z) < 1.9) return c.invite ||= { kind: 'case', c, pos: q }; }
    return null;
  }
  /** Marche jusqu'à la porte puis entre */
  entrerCase(c) {
    const pts = c.chemin(this.player.pos.x, this.player.pos.z), suite = () => { const q = pts.shift(); if (q) this.player.moveTo(q.x, q.z, suite, pts.length ? 0.3 : 0.2); };
    suite();
  }
  interact(rec = this.near) {
    if (!rec || this.mode !== 'play' || this.ui.overlays.length || this.busy) return;
    const S = this.state, L = S.settings.lang === 'en';
    switch (rec.kind) {
      case 'case': return this.entrerCase(rec.c);
      case 'griot': return this.openDialog(rec);
      case 'npc': return this.openNpcDialog(rec);
      case 'station': this.faceTo(rec.pos); return this.mg.open(rec.def.game);
      case 'plaque': this.faceTo(rec.pos); return this.openPlaque(rec.id);
      case 'item': return this.pickItem(rec);
      case 'vitrine': if (rec.got) return this.viewer.open(rec.id); this.audio.play('deny'); return this.ui.toast(`Vitrine vide : découvre cet objet dans ${esc(WORLDS[OBJECTS[rec.id].world]?.name || 'un territoire')} pour l'exposer ici.`);
      case 'lectern': return this.lectern(rec.def.action);
      case 'exit': return this.leaveMuseum();
    }
    if (rec.status === 'unlocked') this.discover(rec);
    else if (rec.status === 'locked') {
      this.audio.play('deny');
      this.ui.toast(rec.def.mission ? (L ? 'This object will reveal itself when the three elders of this world have spoken.' : 'Cet objet se révélera quand les trois sages de ce monde auront parlé.') : (L ? `Sealed. Listen to ${GRIOTS[rec.def.griot].name} to reveal it.` : `Objet scellé. Écoute ${GRIOTS[rec.def.griot].name} pour le révéler.`));
    }
  }
  faceTo(pos) { this.player.facing = Math.atan2(pos.x - this.player.pos.x, pos.z - this.player.pos.z); this.player.h.root.rotation.y = this.player.facing; }
  /** Caméra rapprochée sur un personnage pendant un dialogue */
  focusOn(rec) {
    const p = rec.pos, f = Math.atan2(this.player.pos.x - p.x, this.player.pos.z - p.z), fx = Math.sin(f), fz = Math.cos(f), rx = fz, rz = -fx, head = rec.def.look && rec.def.look.child ? 1.0 : 1.55;
    this.focus = { cam: new THREE.Vector3(p.x + fx * 3.1 + rx * 1.3, p.y + head + 0.35, p.z + fz * 3.1 + rz * 1.3), look: new THREE.Vector3(p.x - rx * 0.5, p.y + head - 0.1, p.z - rz * 0.5) };
  }
  // ---------- Dialogues avec les Griots ----------
  openDialog(rec) {
    const g = rec.def, first = !this.state.heard.has(g.id);
    const pages = first ? [...g.pages.map(t => ({ t })), { t: g.reveal, reveal: true }] : g.again.map(t => ({ t }));
    this.openConversation(rec, pages, { name: g.name, role: `${g.role} · ${g.personality}`, voice: g.id, human: makeGriot(g), first, griot: true });
  }
  openConversation(rec, pages, o) {
    this.dlg = { rec, pages, i: 0, first: !!o.first, revealed: false, voice: o.voice, griot: !!o.griot, npc: o.npc };
    rec.talking = true; this.player.frozen = true; this.faceTo(rec.pos); this.player.h.play('bow', 0.9); this.player.vel && this.player.vel.set(0, 0);
    $('#dlg-name').textContent = o.name; $('#dlg-role').innerHTML = esc(o.role) + (o.fiction ? '<span class="fic-tag">Fiction</span>' : '');
    this.ui.openOverlay('dialog'); this.focusOn(rec);
    this.preview.show($('#dlg-portrait'), cadrer(o.human).root, 'portrait', o.human);
    this.audio.play('dialog'); this.renderPage();
  }
  renderPage() {
    const d = this.dlg, p = d.pages[d.i], last = d.i === d.pages.length - 1;
    $('#dlg-box').classList.toggle('reveal', !!p.reveal);
    $('#dlg-page').textContent = `${d.i + 1} / ${d.pages.length}${this.state.settings.lang === 'en' ? ' · ' + this.ui.t('narrFr') : ''}`;
    $('#dlg-next').firstElementChild.textContent = last ? this.ui.t('close') : this.ui.t('next');
    $('#dlg-next').classList.toggle('hidden', !!(p.choices && p.choices.length));
    $('#dlg-choices').innerHTML = (p.choices || []).map((c, k) => `<button data-act="dlg-choice" data-k="${k}">${esc(c.label)}</button>`).join('');
    const il = $('#dlg-illu'), illu = p.illu || (p.reveal && d.griot ? d.rec.def.unlocks : null);
    if (illu && OBJECTS[illu]) { il.style.backgroundImage = `url(${this.ui.icon(illu)})`; il.classList.remove('hidden'); } else il.classList.add('hidden');
    if (p.reveal && !d.revealed) { d.revealed = true; this.revealGriot(d.rec); }
    p.onShow && p.onShow();
    this.ui.typeText(p.t);
    this.speakPage();
  }
  speakPage() {
    const d = this.dlg; if (!d) return; this.ui.renderVoiceBar();
    if (this.narrator.enabled) this.narrator.speak(d.pages[d.i].t, VOICES[d.voice] || VOICES.npc).then(() => this.ui.renderVoiceBar());
  }
  revealGriot(rec) {
    const S = this.state, g = rec.def; if (S.heard.has(g.id)) return;
    S.heard.add(g.id); S.seen[g.id] = (S.seen[g.id] || 0) + 1; S.addXP(XP.griot, 'griot'); S.stories[g.id] = { ...(S.stories[g.id] || {}), unlocked: true }; S.save();
    this.world.refreshObjects(); this.audio.play('reveal');
    this.pendingToasts = [`✦ ${this.state.settings.lang === 'en' ? 'Object revealed' : 'Objet révélé'} : <b>${esc(OBJECTS[g.unlocks].name)}</b>`];
    this.ui.updateHUD();
  }
  dlgNext() {
    if (this.ui.finishTyping()) return;
    const d = this.dlg; if (!d) return; const p = d.pages[d.i];
    if (p.choices && p.choices.length) return;
    if (d.i < d.pages.length - 1) { d.i++; this.audio.play('click'); this.renderPage(); }
    else this.closeDialog();
  }
  dlgChoice(k) {
    const d = this.dlg; if (!d) return; const c = d.pages[d.i].choices[k]; if (!c) return;
    this.audio.play('click'); const next = c.then ? c.then() : null;
    if (next && next.length) { d.pages.splice(d.i + 1, d.pages.length, ...next); d.i++; this.renderPage(); }
    else this.closeDialog();
  }
  closeDialog() {
    const d = this.dlg; if (!d) return; this.dlg = null;
    if (this.ui.typing) { cancelAnimationFrame(this.ui.typing.raf); this.ui.typing = null; }
    this.narrator.stop(); this.focus = null;
    d.rec.talking = false; this.player.frozen = false;
    if (d.griot && !d.first) { this.state.seen[d.rec.id] = (this.state.seen[d.rec.id] || 0) + 1; }
    if (d.griot) { const st = this.state.stories[d.rec.id] ||= {}; if (d.first && d.revealed) st.listened = true; }
    this.state.save();
    this.ui.closeOverlay('dialog');
    (this.pendingToasts || []).forEach(t => this.ui.toast(t, true)); this.pendingToasts = null;
    this.checkMission(false); this.quests.check(); this.achievements.check(); this.ui.updateHUD();
    d.after && d.after();
    if (this.afterDialog) { const f = this.afterDialog; this.afterDialog = null; f(); }
  }
  // ---------- Découverte d'objet ----------
  discover(rec) {
    this.busy = true; this.player.frozen = true; this.faceTo(rec.pos);
    this.player.h.play('interact', 0.9); this.audio.play('interact'); this.ui.setPrompt(null);
    const exceptional = rec.def.mission && !this.state.cines.has('obj-' + rec.id);
    setTimeout(() => {
      this.bursts.spawn(new THREE.Vector3(rec.pos.x, rec.pos.y + 1.2, rec.pos.z), Math.round(160));
      this.player.h.play('discovery', 1.7); this.audio.play('discovery');
    }, 550);
    setTimeout(async () => {
      if (exceptional) await this.objectCinematic(rec);
      this.busy = false; this.discRec = rec; this.player.frozen = true; this.ui.renderDiscovery(rec.def); this.ui.openOverlay('discovery');
      this.preview.show($('#disc-stage'), buildObjectModel(rec.id), 'object');
    }, 1500);
  }
  collect() {
    const rec = this.discRec; if (!rec) return; this.discRec = null;
    const S = this.state, id = rec.id, wi = rec.def.world, wasOpen = S.isWorldUnlocked(wi + 1);
    S.collected.add(id); S.addXP(XP.object, 'object'); S.save();
    this.world.refreshObjects(); this.ui.closeOverlay('discovery'); this.player.frozen = false;
    this.audio.play('collect'); this.ui.updateHUD();
    const L = S.settings.lang === 'en';
    this.ui.toast(`🎒 ${L ? 'Added to your satchel' : 'Ajouté à ta Besace'} : <b>${esc(rec.def.name)}</b> (${S.collected.size}/16)`, true);
    if (S.worldCount(wi) === 4 && S.collected.size < 16) {
      setTimeout(() => { this.audio.play('world'); this.ui.toast(`🏆 ${L ? 'World complete' : 'Monde terminé'} : ${esc(WORLDS[wi].name)} !` + (!wasOpen && WORLDS[wi + 1] ? `<br>${L ? 'New world unlocked' : 'Nouveau monde débloqué'} : <b>${esc(WORLDS[wi + 1].name)}</b>` : ''), true, 6000); }, 900);
    }
    this.checkMission(false); this.quests.check(); this.achievements.check();
    this.storyCheck();
  }
  showEnd() {
    this.ui.closeAll(); this.ui.renderEnd(); this.ui.openOverlay('end'); this.audio.play('victory');
    this.preview.show($('#trophy'), buildTrophy(), 'trophy');
  }
  // ---------- Actions de l'interface ----------
  action(act, el) {
    const S = this.state, ui = this.ui;
    switch (act) {
      case 'play': ui.renderSlots(); ui.showScreen('scr-slots'); break;
      case 'continue': { const last = S.meta().last; if (last && (S.slot === last || S.loadSlot(last))) this.showHub(); break; }
      case 'about': ui.renderAbout(); ui.openOverlay('about'); break;
      case 'settings': ui.renderSettings(); ui.openOverlay('settings'); break;
      case 'quit': this.saveNow(); ui.openOverlay('quit'); try { window.close(); } catch (e) { } break;
      case 'quit-back': ui.closeOverlay('quit'); break;
      case 'worlds-back': if (this.mode === 'play') ui.showScreen('hud'); else if (S.slot != null) this.showHub(); else { ui.showScreen('scr-home'); ui.updateHome(); } break;
      case 'explore': { const i = +el.dataset.world; if (!S.isWorldUnlocked(i)) { this.audio.play('deny'); ui.toast(esc(ui.t('unlockCond', { w: WORLDS[i - 1].name }))); break; } this.loadWorld(i, 'play'); break; }
      case 'travel': { const i = +el.dataset.world; if (!S.isWorldUnlocked(i)) { this.audio.play('deny'); ui.toast(esc(ui.t('unlockCond', { w: WORLDS[i - 1].name }))); break; }
        if (this.world && !this.world.isMuseum && i === this.world.def.index && this.mode === 'play') { ui.setMapTab('local'); break; }
        ui.confirm(ui.t('travelTitle'), ui.t('travelText', { w: WORLDS[i].name }), ui.t('go'), () => { ui.closeAll(); this.saveNow(); this.loadWorld(i, 'play'); }); break; }
      case 'toggle-music': S.settings.musicOn = !S.settings.musicOn; this.audio.applyVolumes(); S.save(); ui.updateHome(); break;
      case 'toggle-balafon': S.settings.balafonOn = !S.settings.balafonOn; this.audio.applyVolumes(); S.save(); ui.updateBalafonBtns(); ui.toast(ui.t(S.settings.balafonOn ? 'balafonOn' : 'balafonOff')); if (ui.top() === 'settings') ui.renderSettings(); if (S.settings.balafonOn) this.audio.play('interact'); break;
      case 'toggle-set': { const k = el.dataset.key; S.settings[k] = !S.settings[k]; this.audio.applyVolumes(); if (k === 'voiceOn' && !S.settings.voiceOn) this.narrator.stop(); S.save(); ui.renderSettings(); ui.updateHome(); break; }
      case 'tunic': S.settings.tunic = el.dataset.tunic; S.save(); if (this.player) this.player.h.setOutfit('tunic:' + S.settings.tunic); this.makePortrait(); ui.renderSettings(); if (ui.top() === 'journal') ui.renderJournal(); break;
      case 'reset': if (S.slot == null) { ui.toast('Aucune partie en cours.'); break; } ui.confirm(ui.t('resetTitle'), `${ui.t('resetText')} (emplacement ${S.slot})`, ui.t('yes'), () => this.resetGame()); break;
      case 'confirm-yes': { const f = ui.onConfirm; ui.onConfirm = null; ui.closeOverlay('confirm'); f && f(); break; }
      case 'confirm-no': ui.closeOverlay('confirm'); break;
      case 'inventory': if (this.mode !== 'play') break; ui.closeOverlay('pause'); ui.renderInventory(); ui.openOverlay('inventory'); break;
      case 'inv-slot': ui.invSel = el.dataset.id; ui.renderInventory(); break;
      case 'map': if (this.mode !== 'play') break; ui.closeOverlay('pause'); ui.renderMap(); ui.openOverlay('map'); break;
      case 'map-tab': ui.setMapTab(el.dataset.tab); if (el.dataset.tab === 'country') ui.renderMap(); break;
      case 'recenter': if (this.player) this.rig.recenter(this.player.facing); break;
      case 'pause': if (this.mode === 'play') ui.openOverlay('pause'); break;
      case 'interact': this.interact(); break;
      case 'sauter': this.input.jump = true; break;
      case 'run': this.input.run = !this.input.run; $('#btn-run').classList.toggle('on', this.input.run); break;
      case 'dlg-next': this.dlgNext(); break;
      case 'dlg-close': this.closeDialog(); break;
      case 'dlg-choice': this.dlgChoice(+el.dataset.k); break;
      case 'collect': this.collect(); break;
      case 'close-overlay': ui.closeOverlay(); break;
      case 'change-world': if (this.world && this.world.isMuseum) { this.leaveMuseum(); break; } ui.closeAll(); ui.renderWorldCards(); ui.showScreen('scr-worlds'); break;
      case 'main-menu': if (S.slot != null) this.showHub(); else this.goHome(); break;
      case 'replay': ui.closeAll(); ui.renderSlots(); ui.showScreen('scr-slots'); break;
      default: this.actionV2(act, el);
    }
  }
  continueGame() { this.ui.closeAll(); this.loadWorld(this.state.world, 'play'); }
  saveNow() {
    if (this.mode === 'play' && this.player && this.world && !this.world.isMuseum) this.state.pos = { world: this.world.def.index, x: +this.player.pos.x.toFixed(2), z: +this.player.pos.z.toFixed(2), f: +this.player.facing.toFixed(2) };
    this.state.save();
  }
  async goHome() {
    this.saveNow(); this.ui.closeAll(); this.dlg = null; this.narrator.stop(); if (this.director.active) this.director.skip();
    this.mode = 'home'; await this.loadWorld(this.world && !this.world.isMuseum ? this.world.def.index : this.state.world, 'home'); this.ui.showScreen('scr-home'); this.ui.updateHome();
  }
  async resetGame() {
    const n = this.state.slot; this.state.newSlot(n);
    this.ui.closeAll(); this.ui.invSel = null; this.ui.iconCache = {};
    this.ui.toast(`Emplacement ${n} réinitialisé : nouvelle partie.`, true);
    await this.loadWorld(0, 'home'); this.ui.renderSlots(); this.ui.showScreen('scr-slots'); this.ui.updateHome();
  }
  onOverlayChange() {
    const blocking = this.ui.overlays.length > 0; if (this.player && !this.dlg && !this.discRec && !this.busy && this.mode !== 'cine') this.player.frozen = blocking;
    if (blocking) { document.querySelectorAll('.toast.intro').forEach(t => t.remove()); this.input.keys.clear(); this.input.joy.x = this.input.joy.y = 0; $('#joy-knob').style.transform = ''; }
  }
  // ---------- 17. GESTION DES ÉVÉNEMENTS ----------
  bindEvents() {
    const unlockAudio = () => { this.audio.init(); };
    window.addEventListener('pointerdown', unlockAudio, { capture: true }); window.addEventListener('keydown', unlockAudio, { capture: true });
    document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el || el.disabled) return; if (!['dlg-next', 'interact', 'run', 'cine-next'].includes(el.dataset.act)) this.audio.play('click'); this.action(el.dataset.act, el); });
    document.addEventListener('input', e => {
      const k = e.target.dataset && e.target.dataset.set; if (!k) return; const S = this.state.settings;
      if (k === 'quality') { S.quality = e.target.value; this.engine.dyn = 1; this.engine.applyQuality(); if (this.world) this.ui.toast(S.lang === 'en' ? 'Shadows and resolution applied now; vegetation and villagers at the next territory load.' : 'Ombres et résolution appliquées tout de suite ; végétation et villageois au prochain chargement de territoire.'); }
      else if (k === 'lang') { S.lang = e.target.value; this.ui.applyLang(); this.ui.renderSettings(); if (this.ui.screen === 'scr-worlds') this.ui.renderWorldCards(); }
      else if (k === 'textSize') { S.textSize = e.target.value; this.ui.applyTextSize(); }
      else if (k === 'dayNight') { S.dayNight = e.target.value; this.applyEnv(); }
      else if (k === 'weather') S.weather = e.target.value;
      else S[k] = +e.target.value;
      this.audio.applyVolumes(); this.state.save();
    });
    $('#disc-stage').addEventListener('pointerdown', () => { if (this.discRec) this.audio.play('instrument', this.discRec.def.model); });
    window.addEventListener('keydown', e => {
      const top = this.ui.top(), code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code) && e.target.tagName !== 'INPUT' && e.target.tagName !== 'SELECT') e.preventDefault();
      if (this.director.active && (!top || top === 'cine')) { if (code === 'Escape') this.director.skip(); else if (['Enter', 'NumpadEnter', 'Space'].includes(code)) { this.narrator.stop(); this.director.nextShot(); } return; }
      if (top) {
        if (top === 'mg') { if (code === 'Escape') this.mg.close(); else this.mg.key(e); return; }
        if (code === 'Escape') { if (top === 'dialog') this.closeDialog(); else if (top === 'discovery') this.collect(); else if (top === 'story') this.closeStory(); else if (top === 'reward') this.ui.closeReward(); else if (top !== 'end') this.ui.closeOverlay(); }
        else if (top === 'dialog' && ['Enter', 'Space', 'KeyE', 'NumpadEnter'].includes(code)) this.dlgNext();
        else if (top === 'dialog' && /^Digit[1-4]$/.test(code)) this.dlgChoice(+code.slice(5) - 1);
        else if (top === 'discovery' && ['Enter', 'NumpadEnter'].includes(code)) this.collect();
        else if (top === 'reward' && ['Enter', 'NumpadEnter', 'Space'].includes(code)) this.ui.closeReward();
        else if (top === 'inventory' && code === 'KeyB') this.ui.closeOverlay();
        else if (top === 'map' && code === 'KeyM') this.ui.closeOverlay();
        else if (top === 'journal' && code === 'KeyJ') this.ui.closeOverlay();
        return;
      }
      if (this.mode !== 'play' || this.ui.screen !== 'hud') return;
      if (code === 'Escape') { this.ui.openOverlay('pause'); return; }
      if (code === 'KeyE' || code === 'Enter' || code === 'NumpadEnter') { this.interact(); return; }
      if (code === 'Space') { this.input.jump = true; return; }
      if (code === 'KeyB' || code === 'KeyI') { this.action('inventory'); return; }
      if (code === 'KeyM') { this.action('map'); return; }
      if (code === 'KeyJ') { this.action('journal'); return; }
      if (code === 'KeyC') { this.action('recenter'); return; }
      this.input.keys.add(code);
    });
    window.addEventListener('keyup', e => this.input.keys.delete(e.code));
    window.addEventListener('blur', () => this.input.keys.clear());
    // Caméra et déplacement par clic / tap
    const cv = this.engine.canvas, ptrs = new Map(); let pinch = 0;
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false }); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
    cv.addEventListener('pointermove', e => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 7) p.moved = true;
      if (this.mode !== 'play' || this.ui.overlays.length) return;
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) this.rig.zoom(pinch / d); pinch = d; return; }
      if (p.moved) this.rig.rotate(dx, dy, this.state.settings.camSens);
    });
    const up = e => { const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = 0; if (!p) return; if (!p.moved && performance.now() - p.t < 450 && ptrs.size === 0) this.tap(e.clientX, e.clientY); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = 0; });
    cv.addEventListener('wheel', e => { if (this.mode === 'play' && !this.ui.overlays.length) { e.preventDefault(); this.rig.zoom(e.deltaY > 0 ? 1.1 : 0.9); } }, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    // Joystick tactile
    const joy = $('#joy'), knob = $('#joy-knob'); let jid = null;
    const setJoy = e => { const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, max = r.width * 0.36; let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy); if (d > max) { dx *= max / d; dy *= max / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; this.input.joy.x = dx / max; this.input.joy.y = -dy / max; };
    joy.addEventListener('pointerdown', e => { if (this.ui.overlays.length) return; jid = e.pointerId; joy.setPointerCapture(jid); setJoy(e); });
    joy.addEventListener('pointermove', e => { if (e.pointerId === jid) setJoy(e); });
    const jend = e => { if (e.pointerId !== jid) return; jid = null; this.input.joy.x = this.input.joy.y = 0; knob.style.transform = ''; };
    joy.addEventListener('pointerup', jend); joy.addEventListener('pointercancel', jend);
    window.addEventListener('resize', () => { this.engine.resize(); this.preview.resize(); });
    window.addEventListener('orientationchange', () => setTimeout(() => { this.engine.resize(); this.preview.resize(); }, 250));
    window.addEventListener('beforeunload', () => this.saveNow());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.saveNow(); this.narrator.pause(); } });
    window.addEventListener('gl-lost', () => { this.ui.showScreen('scr-loading'); this.ui.loading(0, this.state.settings.lang === 'en' ? 'The graphics context was lost. Please reload the page (your progress is saved).' : 'Le contexte graphique a été perdu. Recharge la page (ta progression est sauvegardée).'); });
  }
  tap(cx, cy) {
    if (this.mode !== 'play' || this.ui.overlays.length || this.busy || !this.world) return;
    const r = this.engine.canvas.getBoundingClientRect(); this.ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.engine.camera);
    const hit = this.raycaster.intersectObjects(this.world.proxies, false)[0];
    if (hit) {
      const rec = hit.object.userData.rec; if (rec.kind === 'object' && rec.status === 'collected') return; if (rec.kind === 'item' && !rec.active) return;
      const d = Math.hypot(rec.pos.x - this.player.pos.x, rec.pos.z - this.player.pos.z);
      if (d < CONFIG.interactDist) { this.interact(rec); return; }
      this.player.moveTo(rec.pos.x, rec.pos.z, () => { this.faceTo(rec.pos); this.interact(rec); }, CONFIG.interactDist - 0.6);
      this.showTapMarker(rec.pos.x, rec.pos.z); return;
    }
    const g = this.raycaster.intersectObject(this.world.terrain, false)[0];
    // clic sur une case : le personnage en fait le tour et entre
    const murs = this.world.cases?.length ? this.world.lotsCases.map(l => l.obstacle) : [], h = this.raycaster.intersectObjects(murs, false)[0], visee = h && h.object.userData.cases[h.instanceId];
    if (visee && visee !== this.world.caseOuverte && !(this.world.caseOuverte && g && this.world.caseOuverte.contient(g.point.x, g.point.z)) && (!g || h.distance < g.distance)) { const q = visee.monde(visee.plan.px || 0, visee.seuil + 0.6); this.entrerCase(visee); this.showTapMarker(q.x, q.z); return; }
    if (g && Math.hypot(g.point.x, g.point.z) < this.world.limit && this.world.walkable(g.point.x, g.point.z)) { this.player.moveTo(g.point.x, g.point.z); this.showTapMarker(g.point.x, g.point.z); }
  }
  showTapMarker(x, z) { this.tapMarker.position.set(x, this.world.heightAt(x, z) + 0.08, z); this.tapMarker.visible = true; this.tapT = 0; }
  // ---------- 18. BOUCLE DE RENDU ----------
  loop() {
    requestAnimationFrame(() => this.loop());
    const dt = Math.min(this.clock.getDelta(), 0.1);
    try { this.update(dt); } catch (e) { console.error(e); }
    if (this.finesse) { this.finesse = false; this.engine.applyFinesse(); }
    this.engine.render();
    this.preview.update(dt);
    // résolution dynamique : maintient la fluidité sur appareils modestes
    this.fps.t += dt; this.fps.n++;
    if (this.fps.t > 2) { const f = this.fps.n / this.fps.t; this.fps.t = 0; this.fps.n = 0; this.lastFps = f;
      if (f < 30 && this.engine.dyn > 0.6) { this.engine.dyn = Math.max(0.6, this.engine.dyn - 0.15); this.finesse = true; }
      else if (f > 57 && this.engine.dyn < 1) { this.engine.dyn = Math.min(1, this.engine.dyn + 0.1); this.finesse = true; } }
  }
  update(dt) {
    const w = this.world, p = this.player; if (!w || !p) return;
    WIND.time.value += dt;
    this.mg.update(dt);
    if (this.mode === 'home') {
      this.homeT += dt; p.update(dt, { keys: new Set(), joy: { x: 0, y: 0 } }, this.rig.yaw, w);
      this.rig.yaw = p.facing + Math.PI + 0.45 + Math.sin(this.homeT * 0.12) * 0.25; this.rig.update(dt, p, w);
    } else if (this.mode === 'cine') {
      p.update(dt, { keys: new Set(), joy: { x: 0, y: 0 } }, this.rig.yaw, w);
      this.director.update(dt);
      if ((this.envTimer += dt) > 0.25) { this.envTimer = 0; this.applyEnv(); }
      if (this.state.slot != null) this.state.playTime += dt;
    } else {
      const S = this.state;
      p.update(dt, this.input, this.rig.yaw, w);
      this.rig.interior = !!w.inside && !w.isMuseum; this.rig.plongee = w.caseOuverte ? 1.12 : 0.9; // musée : caméra libre (murs gérés par les bloqueurs)
      this.rig.update(dt, p, w);
      // caméra rapprochée pendant les dialogues
      this.focusK = damp(this.focusK, this.focus ? 1 : 0, 4, dt);
      if (this.focus) { this.focusCam.copy(this.focus.cam); this.focusLook.copy(this.focus.look); }
      if (this.focusK > 0.002) { const c = this.engine.camera; c.position.lerp(this.focusCam, this.focusK); _v1.copy(this.rig.look).lerp(this.focusLook, this.focusK); c.lookAt(_v1); }
      if (!this.ui.overlays.length && !this.busy) { this.near = this.findNear(); this.ui.setPrompt(this.near); } else this.ui.setPrompt(null);
      if (this.tapMarker.visible) { this.tapT += dt; this.tapMarker.scale.setScalar(1 + Math.sin(this.tapT * 8) * 0.15); if (!p.target) { this.tapMarker.material.opacity = Math.max(0, 1 - this.tapT * 2); if (this.tapMarker.material.opacity <= 0) this.tapMarker.visible = false; } else this.tapMarker.material.opacity = 1; }
      if ((this.mmTimer += dt) > 0.05) { this.mmTimer = 0; this.ui.drawMinimap(w, p, this.rig.yaw); }
      if ((this.saveTimer += dt) > 8) { this.saveTimer = 0; this.saveNow(); }
      if (w.rivers.length) { let d = 1e9; for (const rv of w.rivers) d = Math.min(d, distToPolyline(p.pos.x, p.pos.z, rv.pts)); this.audio.setWater(clamp(1 - (d - 3) / 18, 0, 1)); } else this.audio.setWater(0);
      // temps de jeu, cycle jour/nuit, lieux découverts, succès, récompenses
      if (S.slot != null) S.playTime += dt;
      if (!w.isMuseum && S.settings.dayNight === 'cycle' && !this.ui.overlays.length) S.timeOfDay = (S.timeOfDay + dt / (Math.max(2, S.settings.dayLength) * 60)) % 1;
      if ((this.envTimer += dt) > 0.25) { this.envTimer = 0; this.applyEnv(); }
      if ((this.zoneTimer += dt) > 0.3) { this.zoneTimer = 0; this.checkZone(); }
      if ((this.achTimer += dt) > 2) { this.achTimer = 0; this.achievements.check(); }
      if (!this.ui.overlays.length && !this.busy && !this.director.active && this.rewards.pending()) this.ui.showReward(this.rewards.next());
      else if (!this.ui.overlays.length && !this.busy && this.pendingStory) { const f = this.pendingStory; this.pendingStory = null; f(); }
    }
    w.update(dt, p, this.rig);
    if (w.fireLight) w.fireLight.intensity *= 1 + (this.nightK || 0) * 1.4;
    this.bursts.update(dt);
    this.engine.follow(p.pos);
  }
}
