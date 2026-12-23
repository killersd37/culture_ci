import * as THREE from 'three';
import { ALL_OBJECT_IDS, GRIOTS, OBJECTS, WORLDS } from './10-config-data.js';
import { CHAPTERS, ITEMS, MENTOR, PLAQUES, QUESTIONS, STORY_SUBJECTS, VILLAGER_LINES, VOICES, ZONES } from '../data/a-story.js';
import { ACHIEVEMENTS, LEVELS, QUESTS, XP } from '../data/b-quests.js';
import { FICHES, MUSEUM_ROOMS, PISTES, UNESCO_BALAFON, UNESCO_ZAOULI, VERIF, ficheOf } from '../data/c-fiches.js';
import { MG_INFO } from '../data/d-minigames.js';
import { cadrer, $, GameState, buildObjectModel, esc, hex, makeGriot, makeNPC, sharedMat } from './20-core.js';
import { exportSave, readSaveFile } from './25-sauvegarde.js';
import { badgeTex, periodName } from './35-living.js';
import { CAT_NAMES, NPC_BY_ID, QUEST_BY_ID } from './40-systems.js';
import { normalizeModel } from './50-minigames.js';
import { fmtDate } from './60-museum.js';
import { LOCK_SVG, UI } from './90-game.js';
import { Game } from './92-game.js';

/* =====================================================================
   VERSION 2 — interfaces (emplacements, journal, profil, succès, récits,
   musée personnel, récompenses), habitants, récit et cinématiques
   ===================================================================== */
const fmtTime = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min ${String(s % 60).padStart(2, '0')} s`; };
const fmtDur = s => s < 60 ? `≈ ${Math.max(5, Math.round(s / 5) * 5)} s` : `≈ ${Math.floor(s / 60)} min ${String(Math.round(s % 60 / 5) * 5).padStart(2, '0')} s`;
const diffStars = n => '★'.repeat(n) + '<span style="opacity:.3">' + '★'.repeat(3 - n) + '</span>';
export const PERIOD_ICON = { Nuit: '🌙', Aube: '🌅', Jour: '☀️', 'Coucher de soleil': '🌇' };

Object.assign(UI.prototype, {
  applyTextSize() { const v = this.S.settings.textSize; document.body.classList.toggle('fs-l', v === 'l'); document.body.classList.toggle('fs-xl', v === 'xl'); },
  updateClock(t) { const el = $('#hud-clock'); if (!el) return; const w = this.g.world; if (!w || w.isMuseum) { el.classList.add('hidden'); return; } el.classList.remove('hidden'); const p = periodName(t); el.textContent = `${PERIOD_ICON[p]} ${p} · ${Math.floor(t * 24)} h`; },
  updateMission() {
    const Q = this.g.quests, S = this.S, q = S.tracked && QUEST_BY_ID[S.tracked];
    if (q && Q.status(q) === 'active' && !(this.g.world && this.g.world.isMuseum)) {
      const ci = Q.current(q), pr = Q.progress(q);
      $('#mission-title').textContent = `${CAT_NAMES[q.cat]} · ${q.title}`;
      $('#mission-text').textContent = (ci >= 0 ? Q.objText(q, ci) : 'Mission accomplie') + (pr.total > 1 ? ` (${pr.done}/${pr.total})` : '');
    } else { $('#mission-title').textContent = this.t('mission'); $('#mission-text').textContent = this.g.missionText(); }
  },
  renderVoiceBar() {
    const N = this.g.narrator, el = $('#dlg-voice'); if (!el) return;
    if (!N.available) { el.innerHTML = '<span class="lab" title="Ce navigateur ne propose pas de voix française de synthèse">Sous-titres seuls</span>'; return; }
    const on = this.S.settings.voiceOn;
    el.innerHTML = `<span class="lab" title="Voix générée par la synthèse vocale du navigateur : ce n'est pas un enregistrement">Voix de synthèse</span>
      <button data-act="voice-toggle" title="${on ? 'Couper la voix' : 'Activer la voix'}">${on ? '🔊' : '🔇'}</button>
      ${on ? `<button data-act="voice-pause" title="Pause / reprise">${N.paused ? '▶' : '⏸'}</button><button data-act="voice-replay" title="Réécouter">↻</button>` : ''}`;
  },
  settingsV2() {
    const s = this.S.settings, N = this.g.narrator;
    const range = (k, label, min, max, step) => `<div class="row"><label>${label}</label><input type="range" min="${min}" max="${max}" step="${step}" value="${s[k]}" data-set="${k}"></div>`;
    const sw = (k, label) => `<div class="row"><label>${label}</label><button class="switch ${s[k] ? 'on' : ''}" data-act="toggle-set" data-key="${k}" aria-label="${label}"></button></div>`;
    const sel = (k, label, opts) => `<div class="row"><label>${label}</label><select data-set="${k}">${opts.map(([v, n]) => `<option value="${v}" ${s[k] === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
    return `<h3>Voix et sous-titres</h3>` + sw('voiceOn', 'Voix de synthèse (narration)') +
      `<p style="font-size:12.5px;opacity:.85">${N.available ? `Voix utilisée : ${esc(N.voice.name)} — synthèse vocale du navigateur, clairement identifiée comme telle. Les sous-titres restent toujours affichés.` : "Aucune voix française de synthèse n'est disponible sur ce navigateur : la narration s'affiche en sous-titres."}</p>` +
      range('voiceVol', 'Volume de la voix', 0, 1, 0.05) + range('voiceRate', 'Débit de la voix', 0.7, 1.3, 0.05) +
      sel('textSize', 'Taille du texte', [['m', 'Normale'], ['l', 'Grande'], ['xl', 'Très grande']]) +
      `<h3>Monde</h3>` + sel('dayNight', 'Jour et nuit', [['cycle', 'Cycle (aube, jour, crépuscule, nuit)'], ['day', 'Toujours le jour'], ['dusk', 'Toujours le crépuscule'], ['night', 'Toujours la nuit']]) +
      range('dayLength', 'Durée d’une journée (minutes)', 4, 30, 1) + sw('skipSeenCine', 'Passer les cinématiques déjà vues');
  },
  docHTML() {
    const src = [UNESCO_BALAFON, UNESCO_ZAOULI, FICHES.kita.sources[0]];
    return `<h3>Fiction et patrimoine</h3>
      <p><b>Fiction :</b> l'Ancien, les Griots, les habitants, leurs dialogues, les missions, les objets perdus et la cérémonie de transmission sont inventés pour le jeu. Ils ne représentent ni des personnes réelles ni des rituels réels. Les éléments de fiction sont signalés par l'étiquette <span class="fic-tag">Fiction</span>.</p>
      <p><b>Patrimoine :</b> les fiches du musée présentent les informations culturelles avec un statut par champ : ${Object.values(VERIF).map(v => `« ${esc(v)} »`).join(', ')}. Un champ inconnu est affiché « Non renseigné » : rien n'est inventé pour le remplir. Les modèles 3D sont des évocations stylisées, pas des reproductions de pièces réelles.</p>
      <h3>Voix</h3><p>Les voix sont produites par la synthèse vocale du navigateur et annoncées comme telles. Aucun enregistrement de détenteurs de traditions n'est utilisé ni imité.</p>
      <h3>Sources consultées</h3><ul>${src.map(s => `<li>${esc(s.label)} — <a href="${esc(s.url)}" target="_blank" rel="noopener" style="color:#9fd0ff;word-break:break-all">${esc(s.url)}</a> (consultée le ${fmtDate(s.checked)})</li>`).join('')}</ul>
      <h3>Validation</h3><p>Aucune fiche n'a encore été relue par un spécialiste ou par les communautés concernées : le champ « Validateur » reste vide. Pistes : ${PISTES.map(esc).join(' ; ')}.</p>`;
  },
  // ---------- Emplacements de sauvegarde ----------
  renderSlots() {
    const last = this.S.meta().last;
    $('#slots').innerHTML = [1, 2, 3].map(n => {
      const d = GameState.readSlot(n);
      if (!d) return `<div class="slotcard empty"><h3>Emplacement ${n}</h3><div class="info">Emplacement libre.</div><button class="btn green" data-act="slot-new" data-n="${n}">Nouvelle partie</button><button class="btn dark" data-act="slot-import" data-n="${n}">📂 Importer</button></div>`;
      const ch = CHAPTERS[Math.min(4, (d.chapter || 1) - 1)], lv = LEVELS[Math.min(LEVELS.length, d.level || 1) - 1];
      return `<div class="slotcard"><h3>Emplacement ${n}${last === n ? ' <span class="chip">Dernière partie</span>' : ''}</h3>
        <div class="info">Chapitre ${ch.num} : ${esc(ch.title)}<br>Niveau ${d.level || 1} — ${esc(lv.title)} · ${d.xp || 0} XP<br>Objets : ${(d.collected || []).length} / 16 · Griots : ${(d.heard || []).length} / 12<br>Temps de jeu : ${fmtTime(d.playTime || 0)}<br><small>Sauvegardé le ${new Date(d.updated || Date.now()).toLocaleString('fr-FR')}${d.migratedFrom ? ' · importé de la version 1' : ''}</small></div>
        <button class="btn" data-act="slot-continue" data-n="${n}">Continuer</button>
        <div style="display:flex;gap:8px"><button class="btn dark" style="flex:1" data-act="slot-new" data-n="${n}">Nouvelle partie</button><button class="btn dark" data-act="slot-delete" data-n="${n}" title="Effacer">🗑</button></div>
        <div class="slot-files"><button class="btn dark" data-act="slot-export" data-n="${n}">💾 Exporter</button><button class="btn dark" data-act="slot-import" data-n="${n}">📂 Importer</button></div></div>`;
    }).join('');
  },
  // ---------- Récompenses ----------
  showReward(r) {
    if (!r) return; r.shown = true;
    const icon = { quest: r.cat === 'main' ? '📜' : r.cat === 'side' ? '🧺' : r.cat === 'collection' ? '🏺' : '🔎', level: '⭐', badge: '🏅' }[r.kind] || '🎁';
    $('#reward-body').innerHTML = `<div class="big">${icon}</div><div class="ribbon">${esc(r.title)}</div><h2>${esc(r.name)}</h2>${r.xp ? `<div class="xp">+${r.xp} XP</div>` : ''}
      ${r.badges && r.badges.length ? `<div class="badges">${r.badges.map(b => `<span class="chip">${b.icon} ${esc(b.name)}</span>`).join('')}</div>` : ''}
      <div style="font-weight:800">${esc(this.S.levelInfo().title)} · niveau ${this.S.level}</div><button class="btn green" data-act="reward-ok">Continuer</button>`;
    this.openOverlay('reward'); this.g.audio.play('victory');
  },
  closeReward() { this.closeOverlay('reward'); },
  // ---------- Cinématiques ----------
  cineShow(def) {
    $('#cine-title').textContent = def.title || ''; const n = $('#cine-note'); n.textContent = def.note || ''; n.classList.toggle('hidden', !def.note);
    const N = this.g.narrator; $('#cine-voice').textContent = N.enabled ? '🔊 Voix de synthèse du navigateur' : N.available ? '🔇 Voix désactivée — sous-titres' : '🔇 Synthèse vocale indisponible — sous-titres';
    $('#scr-cine').classList.add('show'); document.body.classList.add('cine');
  },
  cineHide() { $('#scr-cine').classList.remove('show'); document.body.classList.remove('cine'); },
  cineText(s, i, n) {
    const who = s.speaker ? (s.speaker === 'ancien' ? MENTOR.name : GRIOTS[s.speaker]?.name || '') : '';
    $('#cine-who').textContent = who; $('#cine-who').classList.toggle('hidden', !who); $('#cine-text').textContent = s.text || '';
    $('#cine-sub').classList.toggle('hidden', !s.text); $('#cine-dots').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('');
  },
  // ---------- Journal ----------
  renderJournal(tab = this.jrTab || 'missions') {
    this.jrTab = tab;
    const tabs = [['missions', '📜 Missions'], ['profil', '👤 Profil'], ['succes', '🏅 Succès'], ['recits', '🎙️ Récits'], ['musee', '🏛️ Musée']];
    $('#jr-tabs').innerHTML = tabs.map(([k, n]) => `<button class="tab ${k === tab ? 'on' : ''}" data-act="jr-tab" data-tab="${k}">${n}</button>`).join('');
    $('#jr-body').innerHTML = this['jr_' + tab]();
    $('#jr-body').scrollTop = 0;
  },
  questCard(q) {
    const Q = this.g.quests, st = Q.status(q), pr = Q.progress(q), ci = Q.current(q), S = this.S, w = q.world != null ? WORLDS[q.world] : null;
    const objs = q.objectives.map((o, i) => `<li class="${Q.objDone(q, i) ? 'ok' : i === ci && st === 'active' ? 'cur' : ''}">${esc(Q.objText(q, i))}</li>`).join('');
    const giver = q.giver && NPC_BY_ID[q.giver];
    return `<div class="qcard ${S.tracked === q.id ? 'tracked' : ''} ${st === 'done' ? 'done' : ''}">
      <h4><span class="chip ${q.cat}">${CAT_NAMES[q.cat]}</span>${esc(q.title)}${q.fiction ? '<span class="chip fiction">Fiction</span>' : ''}</h4>
      <div class="qmeta"><span>${w ? esc(w.name) : 'Tous les territoires'}</span><span title="Difficulté">Difficulté ${diffStars(q.diff || 1)}</span><span class="qreward">Récompense : ${q.reward.xp} XP${(n => n ? ` + ${n} objet${n > 1 ? 's' : ''}` : '')(q.objectives.filter(o => o.t === 'collect').length)}</span>${st === 'done' ? '<span style="color:#77d36a">✓ Terminée</span>' : ''}</div>
      <p>${esc(q.desc)}</p>
      ${st !== 'available' ? `<ul class="qobj">${objs}</ul><div class="qbar"><i style="width:${pr.done / pr.total * 100}%"></i></div>` : `<p style="font-weight:800;color:#ffe3a0">${giver ? `Parle à ${esc(giver.name)} (${esc(giver.role.toLowerCase())}) pour accepter cette mission.` : 'Cette mission démarrera bientôt.'}</p>`}
      ${st === 'active' && q.id !== 'memoire' ? `<div class="qbtns">${S.tracked === q.id ? '<span class="chip">Mission suivie</span>' : `<button class="btn dark" data-act="track" data-id="${q.id}">Suivre cette mission</button>`}</div>` : ''}</div>`;
  },
  jr_missions() {
    const Q = this.g.quests, by = { active: [], available: [], done: [], locked: [] };
    for (const q of QUESTS) by[Q.status(q)].push(q);
    const order = ['main', 'discovery', 'side', 'collection'], sort = a => a.sort((x, y) => (x.id === this.S.tracked ? -1 : 0) - (y.id === this.S.tracked ? -1 : 0) || order.indexOf(x.cat) - order.indexOf(y.cat));
    const c = Q.counts();
    return `<div class="qmeta"><span>${c.active} en cours</span><span>${by.available.length} disponibles</span><span>${c.done} / ${c.total} terminées</span><span>${by.locked.length} à débloquer en progressant</span></div>
      <h3 class="sec-h">En cours</h3>${sort(by.active).map(q => this.questCard(q)).join('') || '<p>Aucune mission en cours.</p>'}
      ${by.available.length ? `<h3 class="sec-h">Disponibles</h3>${sort(by.available).map(q => this.questCard(q)).join('')}` : ''}
      ${by.done.length ? `<h3 class="sec-h">Terminées</h3>${sort(by.done).map(q => this.questCard(q)).join('')}` : ''}`;
  },
  jr_profil() {
    const S = this.S, L = S.levelInfo(), Q = this.g.quests.counts(), ch = CHAPTERS[S.chapter - 1];
    const heardStories = Object.values(S.stories).filter(s => s.listened).length;
    const mg = Object.entries(MG_INFO).map(([id, I]) => { const r = S.minigames[id]; return `<div>${I.icon} ${esc(I.name)}<b>${r ? r.stars.map(s => '★'.repeat(s) || '—').join(' · ') : '—'}</b><small>${r ? `Records : ${r.best.join(' / ')} · ${r.wins} réussite(s)` : 'Pas encore joué'}</small></div>`; }).join('');
    return `<div class="prof-head"><div class="portrait" style="background-image:url(${this.g.portraitURL || ''})"></div><div><h3>Jeune voyageur${S.slot ? ` · emplacement ${S.slot}` : ''}</h3>
      <div style="font-weight:800;color:var(--gold-l)">Niveau ${L.level} — ${esc(L.title)}</div>
      <div class="bigxp"><i style="width:${L.max ? 100 : L.into / L.span * 100}%"></i><span>${L.max ? `${S.xp} XP — niveau maximal` : `${L.into} / ${L.span} XP vers « ${esc(LEVELS[L.level].title)} »`}</span></div></div></div>
      <div class="stats"><div>Chapitre<b>${ch.num} / 5</b><small>${esc(ch.title)}</small></div><div>Expérience<b>${S.xp} XP</b></div><div>Objets<b>${S.collected.size} / 16</b></div><div>Griots écoutés<b>${S.heard.size} / 12</b></div>
      <div>Missions<b>${Q.done} / ${Q.total}</b></div><div>Succès<b>${Object.keys(S.achievements).length} / ${ACHIEVEMENTS.length}</b></div><div>Temps de jeu<b>${fmtTime(S.playTime)}</b></div>
      <div>Lieux découverts<b>${S.zones.size} / ${Object.values(ZONES).flat().length}</b></div><div>Fiches consultées<b>${S.fiches.size}</b></div><div>Habitants rencontrés<b>${S.npcTalked.size}</b></div><div>Récits écoutés<b>${heardStories} / 12</b></div><div>Territoires visités<b>${S.visited.size} / 4</b></div></div>
      <h3 class="sec-h">Mini-jeux (étoiles par niveau)</h3><div class="stats">${mg}</div>
      <h3 class="sec-h">Niveaux</h3><div class="stats">${LEVELS.map((l, i) => `<div style="${i + 1 === L.level ? 'border-color:#77d36a' : ''}">Niveau ${i + 1}<b>${esc(l.title)}</b><small>dès ${l.xp} XP</small></div>`).join('')}</div>
      <p style="font-size:12.5px;opacity:.8">XP : Griot écouté ${XP.griot} · objet ${XP.object} · lieu ${XP.zone} · fiche ${XP.fiche} · habitant ${XP.npc} · bonne réponse ${XP.answer} · mini-jeu ${XP.minigame.join('/')} (1re réussite par niveau) · succès ${XP.achievement} · missions : voir chaque mission.</p>`;
  },
  jr_succes() {
    const S = this.S;
    return `<div class="qmeta"><span>${Object.keys(S.achievements).length} / ${ACHIEVEMENTS.length} succès débloqués</span></div><div class="ach-grid">${ACHIEVEMENTS.map(a => { const t = S.achievements[a.id];
      return `<div class="ach ${t ? 'on' : ''}"><div class="ic">${a.icon}</div><div><b>${esc(a.name)}</b><small>${esc(a.desc)}</small>${t ? `<small style="display:block;color:#77d36a">✓ ${new Date(t).toLocaleDateString('fr-FR')}</small>` : ''}</div></div>`; }).join('')}</div>`;
  },
  griotIcon(id) { return this.iconCache['g:' + id] ||= this.g.preview.snapshot(() => { const h = cadrer(makeGriot(GRIOTS[id])); h.update(0.016, {}); return h.root; }, 'portrait', 128); },
  jr_recits() {
    const S = this.S, N = this.g.narrator;
    return `<h3 class="sec-h" style="margin-top:0">Les voix des anciens</h3>
      <p style="font-weight:700;margin:0">${N.available ? 'Les récits sont lus par la <b>synthèse vocale du navigateur</b> (ce ne sont pas des enregistrements) et sous-titrés.' : "Aucune voix de synthèse française sur ce navigateur : les récits s'affichent en sous-titres, page après page."} Les Griots sont des personnages fictifs.</p>
      ${WORLDS.map(w => w.griots.map(g => { const st = S.stories[g.id] || {}, open = S.heard.has(g.id), text = [...g.pages, g.reveal].join(' '), dur = N.estimate(text, VOICES[g.id]);
        return `<div class="story-row ${open ? '' : 'locked'}">${open ? `<img alt="" src="${this.griotIcon(g.id)}">` : `<div style="width:56px;height:56px;padding:12px;border-radius:50%;border:2px solid #6a4a22">${LOCK_SVG}</div>`}<div><b>${open ? esc(g.name) : 'Récit verrouillé'}</b><small>${esc(w.name)} · ${open ? esc(STORY_SUBJECTS[g.id] || '') : 'Écoute ce Griot dans son territoire pour débloquer son récit'}</small><small>Durée ${fmtDur(dur)} · ${open ? (st.listened ? `<span class="badge-st ok">Écouté${st.plays > 1 ? ` ${st.plays} fois` : ''}</span>` : '<span class="badge-st new">Non écouté</span>') : '<span class="badge-st">Verrouillé</span>'}</small></div>
        ${open ? `<button class="btn" style="font-size:15px;padding:6px 12px" data-act="story-open" data-id="${g.id}">▶ Écouter</button>` : '<span>🔒</span>'}</div>`; }).join('')).join('')}`;
  },
  jr_musee() {
    const S = this.S, rooms = {}; for (const id of Object.keys(OBJECTS)) (rooms[ficheOf(id).room] ||= []).push(id);
    return `<div class="qmeta"><span>${S.collected.size} / 16 objets exposés</span><span>${S.fiches.size} fiche(s) consultée(s)</span></div>
      <p style="margin:0;font-weight:700">Ton musée personnel expose chaque objet collecté. Touche un objet pour ouvrir sa fiche structurée et son modèle 3D.</p>
      <div><button class="btn" data-act="museum">🏛️ Visiter le Musée des Griots en 3D</button></div>
      <div class="mus-rooms">${MUSEUM_ROOMS.map(r => { const ids = rooms[r.id] || [];
        return `<div class="mus-room" style="border-top-color:${hex(r.accent)}"><h4>${esc(r.name)}</h4><div class="mus-items">${ids.length ? ids.map(id => { const got = S.collected.has(id) || !!OBJECTS[id].museumOnly;
          return got ? `<button class="mus-item" data-act="fiche" data-id="${id}"><img alt="" src="${this.icon(id)}">${esc(OBJECTS[id].name)}${S.fiches.has(id) ? ' ✓' : ''}</button>` : `<div class="mus-item locked">${LOCK_SVG}À découvrir</div>`; }).join('') : '<small style="opacity:.8">Les documents de cette salle sont consultables sur les lutrins du musée (récits, note documentaire, carte, registre).</small>'}</div></div>`; }).join('')}</div>`;
  },
  renderPlaque(title, html) { $('#plaque-title').textContent = title; $('#plaque-body').innerHTML = html; this.openOverlay('plaque'); },
});

const MARK_TEX = { offer: () => badgeTex('q-offer', '!', '#F5C760'), turnin: () => badgeTex('q-turn', '?', '#9fe07a') };

Object.assign(Game.prototype, {
  // ---------- Export / import d'une partie ----------
  exportSlot(n) {
    if (n === this.state.slot) this.saveNow();
    const f = exportSave(n); if (!f) { this.ui.toast('Aucune partie à exporter.'); return; }
    const url = URL.createObjectURL(new Blob([f.text], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    this.ui.toast(`Partie de l'emplacement ${n} exportée : garde bien le fichier.`, true);
  },
  pickSave(n) {
    const inp = $('#save-file'); inp.value = '';
    inp.onchange = () => { if (inp.files[0]) this.importFile(n, inp.files[0]); }; inp.click();
  },
  async importFile(n, file) {
    const S = this.state, ui = this.ui; let d;
    try { d = await readSaveFile(file); } catch (e) { ui.toast(esc(e.message), false, 6000); return; }
    const go = () => {
      if (!S.importSlot(n, d)) { ui.toast('Import impossible : le navigateur refuse d’enregistrer la partie.', false, 6000); return; }
      if (S.slot === n) { ui.iconCache = {}; if (this.world && !this.world.isMuseum) this.world.refreshObjects(); }
      ui.renderSlots(); ui.updateHome(); ui.toast(`Partie importée dans l'emplacement ${n}.`, true);
    };
    if (GameState.readSlot(n)) ui.confirm('Importer la partie', `Partie du fichier : niveau ${d.level}, ${d.collected.length} / 16 objets. Elle remplacera définitivement celle de l'emplacement ${n}. Continuer ?`, 'Remplacer', go); else go();
  },
  actionV2(act, el) {
    const S = this.state, ui = this.ui, n = el && +el.dataset.n;
    switch (act) {
      case 'museum': this.enterMuseum(); break;
      case 'journal': if (this.mode !== 'play') break; ui.closeOverlay('pause'); ui.renderJournal(); ui.openOverlay('journal'); break;
      case 'jr-tab': ui.renderJournal(el.dataset.tab); break;
      case 'track': S.tracked = el.dataset.id; S.save(); ui.renderJournal(); ui.updateHUD(); break;
      case 'fiche': this.viewer.open(el.dataset.id); break;
      case 'art-tab': this.viewer.setTab(el.dataset.tab); break;
      case 'art-zoom': this.preview.zoomBy(+el.dataset.k); break;
      case 'art-reset': this.preview.resetView(); break;
      case 'slots-back': ui.showScreen('scr-home'); ui.updateHome(); break;
      case 'slot-continue': if (S.loadSlot(n)) { ui.iconCache = {}; if (this.world && !this.world.isMuseum) this.world.refreshObjects(); this.showHub(); } break;
      case 'slot-new': {
        const go = () => { S.newSlot(n); ui.iconCache = {}; if (this.world && !this.world.isMuseum) this.world.refreshObjects(); this.continueGame(); };
        if (GameState.readSlot(n)) ui.confirm('Nouvelle partie', `L'emplacement ${n} contient déjà une partie. Elle sera remplacée. Continuer ?`, 'Remplacer', go); else go(); break; }
      case 'slot-delete': ui.confirm('Effacer la partie', `Effacer définitivement la partie de l'emplacement ${n} ?`, 'Effacer', () => { S.deleteSlot(n); ui.renderSlots(); ui.updateHome(); ui.toast(`Emplacement ${n} effacé.`); }); break;
      case 'slot-export': this.exportSlot(n); break;
      case 'slot-import': this.pickSave(n); break;
      case 'reward-ok': ui.closeReward(); break;
      case 'cine-skip': this.director.skip(); break;
      case 'cine-next': if (this.director.active) { this.narrator.stop(); this.director.nextShot(); } break;
      case 'voice-toggle': S.settings.voiceOn = !S.settings.voiceOn; S.save(); if (S.settings.voiceOn) this.speakPage(); else { this.narrator.stop(); ui.renderVoiceBar(); } break;
      case 'voice-pause': if (this.narrator.paused) this.narrator.resume(); else this.narrator.pause(); ui.renderVoiceBar(); break;
      case 'voice-replay': this.speakPage(); break;
      case 'story-open': this.openStory(el.dataset.id); break;
      case 'story-close': this.closeStory(); break;
      case 'story-toggle': this.storyToggle(); break;
      case 'story-next': this.storyGo(1); break;
      case 'story-prev': this.storyGo(-1); break;
      case 'end-continue': ui.closeOverlay('end'); break;
      case 'mg-level': this.mg.level = +el.dataset.level; this.mg.renderIntro(); break;
      case 'mg-start': this.mg.start(); break;
      case 'mg-close': this.mg.close(); break;
      case 'mg-retry': this.mg.start(this.mg.level); break;
      case 'mg-next': this.mg.start(Math.min(2, this.mg.level + 1)); break;
      default: if (act.startsWith('mg-') && this.mg.cur) {
        const c = this.mg.cur, k = el && el.dataset.k;
        ({ 'mg-peek': () => c.peek(), 'mg-validate': () => c.validate(), 'mg-answer': () => (c.pick ? c.pick(+k) : c.answer(+k)), 'mg-qnext': () => c.nextQ(), 'mg-threads': () => c.checkThreads(), 'mg-color': () => c.color(+k), 'mg-pass': () => c.pass() })[act]?.();
      }
    }
  },
  // ---------- Musée ----------
  enterMuseum() {
    const S = this.state;
    if (S.slot == null) { const last = S.meta().last; if (last) S.loadSlot(last); }
    this.museumReturn = this.mode === 'play' && this.world && !this.world.isMuseum ? this.world.def.index : null;
    this.saveNow(); this.ui.closeAll(); this.loadWorld('museum', 'play');
  },
  leaveMuseum() { if (this.museumReturn != null) this.loadWorld(this.museumReturn, 'play'); else if (this.state.slot != null) this.showHub(); else this.goHome(); },
  lectern(action) {
    if (action === 'library') { this.ui.renderJournal('recits'); this.ui.openOverlay('journal'); }
    else if (action === 'register') { this.ui.renderJournal('musee'); this.ui.openOverlay('journal'); }
    else if (action === 'map') this.action('map');
    else this.ui.renderPlaque('Note documentaire', this.ui.docHTML());
  },
  // ---------- Panneaux, lieux, objets perdus ----------
  openPlaque(id) {
    const S = this.state;
    if (id === 'museum-tree') return this.ui.renderPlaque("L'arbre de la mémoire", `<p>Chaque feuille dorée de cet arbre s'allume quand un objet rejoint ta Besace : ${S.collected.size} / 16 feuilles sont allumées.</p><p>Autour de l'arbre, six salles présentent les objets selon leur nature : textiles, masques, instruments, objets cérémoniels, sculptures et archives.</p><p class="status-note">Élément de décor (fiction).</p>`);
    const P = PLAQUES[id]; if (!P) return;
    if (!S.fiches.has(id)) { S.fiches.add(id); S.addXP(XP.fiche, 'fiche'); S.save(); }
    this.ui.renderPlaque(P.title, P.body.map(t => `<p>${esc(t)}</p>`).join('') + `<p class="status-note">${esc(P.status)}</p>`);
    this.quests.check(); this.achievements.check();
  },
  checkZone() {
    const w = this.world, S = this.state; if (!w || w.isMuseum || !w.zoneAt || S.slot == null) return;
    const z = w.zoneAt(this.player.pos); if (!z || S.zones.has(z.id)) return;
    S.zones.add(z.id); S.addXP(XP.zone, 'zone'); S.save();
    this.ui.toast(`📍 Lieu découvert : <b>${esc(z.name)}</b> (+${XP.zone} XP)`); this.audio.play('reveal');
    this.quests.check();
  },
  pickItem(rec) {
    const S = this.state; this.faceTo(rec.pos); this.player.h.play('interact', 0.9);
    S.items.add(rec.id); S.save(); this.audio.play('collect');
    this.bursts.spawn(new THREE.Vector3(rec.pos.x, rec.pos.y + 0.6, rec.pos.z), 60);
    this.ui.toast(`🧺 Tu as retrouvé <b>${esc(ITEMS[rec.id].name)}</b>. Rapporte-la à son propriétaire.`, true);
    this.quests.check(); this.refreshWorldMarkers();
  },
  onQuestChange() { this.ui.updateHUD(); this.refreshWorldMarkers(); },
  refreshWorldMarkers() {
    const w = this.world; if (!w || w.isMuseum) return;
    w.refreshItems(id => this.quests.wantsItem(id));
    const fin = this.quests.status(QUEST_BY_ID.final) === 'active';
    for (const n of w.npcs || []) {
      let kind = null;
      if (n.def.mentor) kind = fin ? 'offer' : null;
      else { const f = this.quests.forNpc(n.id); kind = f.turnIns.length || f.questions.length ? 'turnin' : f.offers.length ? 'offer' : null; }
      n.markKind = kind; n.marker.visible = !!kind && !w.hideChars;
      if (kind) n.marker.material.map = MARK_TEX[kind]();
    }
  },
  // ---------- Habitants ----------
  openNpcDialog(rec) {
    const d = rec.def, S = this.state, Q = this.quests;
    if (d.mentor) return this.openMentor(rec);
    if (!S.npcTalked.has(d.id)) { S.npcTalked.add(d.id); S.addXP(XP.npc, 'npc'); }
    const { offers, turnIns, questions } = Q.forNpc(d.id), pages = [];
    const line = () => (d.lines && d.lines.length ? d.lines : VILLAGER_LINES.greet)[Math.floor(Math.random() * (d.lines || VILLAGER_LINES.greet).length)];
    if (turnIns.length) { Q.event('talk', d.id); for (const q of turnIns) pages.push({ t: Q.status(q) === 'done' && q.thanks ? q.thanks : line() }); }
    for (const { id } of questions) {
      const Qn = QUESTIONS[id];
      pages.push({ t: Qn.text, choices: Qn.choices.map((c, k) => ({ label: c, then: () => {
        if (k === Qn.correct) { if (!S.answers.has(id)) { S.answers.add(id); S.addXP(XP.answer, 'answer'); } this.audio.play('collect'); Q.check(); return [{ t: Qn.ok }]; }
        this.audio.play('deny'); return [{ t: Qn.ko + ' Tu peux revenir me répondre quand tu veux.' }];
      } })) });
    }
    for (const q of offers) pages.push({ t: q.offer || q.desc, choices: [
      { label: `Accepter la mission « ${q.title} »`, then: () => { Q.accept(q.id); this.refreshWorldMarkers(); return [{ t: 'Merci ! Je compte sur toi.' }]; } },
      { label: 'Pas maintenant', then: () => [{ t: 'Reviens me voir quand tu veux.' }] }] });
    if (!pages.length) pages.push({ t: line() });
    const vk = d.look && d.look.child ? 'child' : d.look && d.look.female ? 'npcF' : 'npc';
    rec.h.play && rec.h.play('wave', 1.2);
    this.openConversation(rec, pages, { name: d.name, role: d.role, voice: vk, human: makeNPC(d), npc: true, fiction: true });
  },
  openMentor(rec) {
    const S = this.state, Q = this.quests, fin = Q.status(QUEST_BY_ID.final) === 'active', ch = CHAPTERS[S.chapter - 1];
    if (!S.npcTalked.has('ancien')) { S.npcTalked.add('ancien'); S.addXP(XP.npc, 'npc'); }
    const pages = [];
    if (fin) pages.push({ t: "Les seize objets sont réunis, jeune initié. La nuit va tomber : les sages t'attendent autour du feu. Es-tu prêt pour la cérémonie de transmission ?", choices: [
      { label: 'Commencer la cérémonie', then: () => { this.afterDialog = () => this.startCeremony(); return null; } }, { label: 'Pas encore', then: () => [{ t: 'Prends ton temps. Reviens me voir quand tu seras prêt.' }] }] });
    else if (S.questDone('final')) pages.push({ t: "Tu es désormais un passeur de mémoire. Continue à visiter les villages, à écouter, et à raconter ce que tu as appris." });
    else {
      const tq = S.tracked && QUEST_BY_ID[S.tracked], ci = tq ? Q.current(tq) : -1;
      pages.push({ t: `Nous en sommes au chapitre ${ch.num} : « ${ch.title} ».` + (tq && ci >= 0 ? ` Ta mission du moment : ${Q.objText(tq, ci).toLowerCase()}.` : '') + ' Ouvre ton journal (touche J) pour suivre tes missions.' });
      pages.push({ t: 'Souviens-toi : je suis un personnage inventé pour ce voyage. Les informations sur le patrimoine, elles, sont dans les fiches du musée, avec leurs sources.', choices: [
        { label: 'Revoir le prologue', then: () => { this.afterDialog = () => this.director.play('prologue'); return null; } }, { label: 'Merci, Ancien', then: () => null }] });
    }
    this.openConversation(rec, pages, { name: MENTOR.name, role: MENTOR.role, voice: 'ancien', human: makeGriot({ id: 'ancien', look: MENTOR.look }), npc: true, fiction: true });
  },
  // ---------- Mini-jeux ----------
  onMinigameWin() { this.quests.check(); this.achievements.check(); },
  afterMinigame() { this.quests.check(); this.ui.updateHUD(); this.refreshWorldMarkers(); },
  // ---------- Récit et cinématiques ----------
  storyOnArrival(i) {
    const S = this.state, id = i === 0 ? 'prologue' : 'intro-' + i;
    if (S.slot == null || S.cines.has(id)) return this.storyCheck();
    this.director.play(id).then(() => {
      const q = S.tracked && QUEST_BY_ID[S.tracked];
      if (q) this.ui.toast(`📜 Mission : <b>${esc(q.title)}</b><br><small>${esc(q.desc)}</small>`, true, 6500);
      this.storyCheck();
    });
  },
  storyCheck() {
    const S = this.state;
    for (let i = 0; i < 4; i++) if (S.chapterDone(i) && !S.cines.has('outro-' + i)) {
      this.pendingStory = () => { if (this.world && !this.world.isMuseum) this.director.play('outro-' + i).then(() => this.storyCheck()); else this.pendingStory = null; };
      return;
    }
  },
  objectCinematic(rec) {
    const o = rec.def, def = { title: 'Objet exceptionnel', note: 'Le modèle 3D est une évocation stylisée.', shots: [
      { from: 'object:wide', to: 'object:orbit', look: 'object:head', dur: 3.5, text: `${o.name} — ${o.sub}` },
      { from: 'object:orbit', to: 'object:close', look: 'object:head', dur: 3, speaker: 'ancien', text: 'Approche, et regarde bien : cet objet porte une part de la mémoire de ce territoire.' }] };
    if (this.state.settings.skipSeenCine && this.state.cines.has('obj-' + rec.id)) return Promise.resolve();
    return this.director.play('obj-' + rec.id, { def, object: rec });
  },
  enterCine(def) {
    this.cinePrev = this.mode; this.mode = 'cine'; this.focus = null; this.focusK = 0;
    document.querySelectorAll('.toast.intro').forEach(t => t.remove()); this.ui.setPrompt(null);
    this.input.keys.clear(); this.input.joy.x = this.input.joy.y = 0; if (this.player) { this.player.frozen = true; this.player.target = null; }
    this.ui.cineShow(def);
  },
  exitCine() {
    this.ui.cineHide(); this.mode = 'play';
    if (this.player) { this.player.frozen = false; this.rig.yaw = this.player.facing + Math.PI; this.rig.snap(this.player, this.world); }
    this.state.save(); this.ui.updateHUD();
  },
  // ---------- Chapitre final : la cérémonie de transmission (fiction) ----------
  async startCeremony() {
    const w = this.world, S = this.state; if (!w || w.def.id !== 'akan') return;
    const c = { x: 0, z: 26 }, grp = new THREE.Group(), extras = { griots: [], mentor: null }, hums = [];
    this.cineTime = 0.93; this.applyEnv(); w.hideChars = true;
    w.griots.forEach(g => { g.h.root.visible = false; g.marker.visible = false; g.ring.visible = false; });
    const ring = [...Object.keys(GRIOTS), 'ancien'];
    ring.forEach((id, k) => {
      const a = k / ring.length * Math.PI * 2 + 0.24, x = c.x + Math.sin(a) * 5.6, z = c.z + Math.cos(a) * 5.6, y = w.heightAt(x, z);
      const h = id === 'ancien' ? makeGriot({ id: 'ancien', look: MENTOR.look }) : makeGriot(GRIOTS[id]); h.root.position.set(x, y, z); h.root.rotation.y = Math.atan2(c.x - x, c.z - z); grp.add(h.root); hums.push(h);
      const rec = { id, pos: h.root.position, h }; if (id === 'ancien') extras.mentor = rec; else extras.griots.push(rec);
    });
    const fy = w.heightAt(c.x, c.z), fm = sharedMat('flame', () => new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    const flames = [0, 1, 2].map(i => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.35 - i * 0.06, 1.2, 6), fm); f.position.set(c.x + (i - 1) * 0.18, fy + 0.6, c.z); grp.add(f); return f; });
    const light = new THREE.PointLight(0xff9a40, 30, 18, 2); light.position.set(c.x, fy + 1.6, c.z); grp.add(light);
    const objs = ALL_OBJECT_IDS.map((id, k) => { const m = normalizeModel(buildObjectModel(id), 0.55); grp.add(m); return m; });
    w.group.add(grp);
    const upd = (dt, t) => {
      hums.forEach(h => h.update(dt, {}));
      flames.forEach((f, i) => f.scale.set(1 + Math.sin(t * 13 + i) * 0.12, 0.8 + Math.abs(Math.sin(t * 9 + i * 2)) * 0.5, 1)); light.intensity = 28 + Math.sin(t * 17) * 4;
      objs.forEach((m, k) => { const a = k / objs.length * Math.PI * 2 + t * 0.25; m.position.set(c.x + Math.cos(a) * 3.2, fy + 2.1 + Math.sin(t * 1.5 + k) * 0.15, c.z + Math.sin(a) * 3.2); m.rotation.y = t * 0.8 + k; });
    };
    w.updaters.push(upd);
    this.player.spawn(w, c.x, c.z + 3.2, Math.PI);
    await this.director.play('ceremony', extras);
    w.updaters.splice(w.updaters.indexOf(upd), 1); grp.removeFromParent(); hums.forEach(h => h.dispose()); grp.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    w.hideChars = false; w.griots.forEach(g => { g.h.root.visible = true; g.ring.visible = true; });
    this.cineTime = null; S.timeOfDay = 0.9; this.applyEnv();
    this.quests.event('ceremony'); this.achievements.check(); S.save();
    this.pendingStory = () => this.showEnd();
  },
  // ---------- Bibliothèque des récits : lecteur ----------
  openStory(id) {
    const g = GRIOTS[id]; if (!g || !this.state.heard.has(id)) return;
    this.story = { id, pages: [...g.pages, g.reveal], i: 0, paused: false, timer: null };
    $('#story-title').textContent = `${g.name} — ${STORY_SUBJECTS[id] || ''}`;
    $('#story-meta').innerHTML = `${esc(WORLDS[g.world ?? OBJECTS[g.unlocks].world].name)} · ${esc(g.role)} <span class="fic-tag">Personnage fictif</span> · ${this.narrator.enabled ? '🔊 Voix de synthèse du navigateur' : '📝 Sous-titres (voix de synthèse désactivée ou indisponible)'}`;
    this.ui.openOverlay('story');
    const hm = cadrer(makeGriot(g)); this.preview.show($('#story-portrait'), hm.root, 'portrait', hm);
    this.storyPlay();
  },
  storyPlay() {
    const st = this.story; if (!st) return; clearTimeout(st.timer); this.narrator.stop();
    const text = st.pages[st.i], illu = GRIOTS[st.id].unlocks, last = st.i === st.pages.length - 1;
    $('#story-text').innerHTML = `${last ? `<img alt="" src="${this.ui.icon(illu)}" style="float:right;width:84px;height:84px;margin:0 0 6px 8px">` : ''}<span id="story-said"></span><span id="story-rest" style="opacity:.55">${esc(text)}</span>`;
    const said = $('#story-said'), rest = $('#story-rest');
    const hi = n => { said.textContent = text.slice(0, n); rest.textContent = text.slice(n); };
    this.storyCtrl();
    const done = () => { if (this.story !== st || st.paused) return; if (st.i < st.pages.length - 1) { st.i++; this.storyPlay(); } else this.storyEnd(); };
    if (this.narrator.enabled) this.narrator.speak(text, VOICES[st.id], hi).then(ok => { if (this.story === st && !st.paused) { hi(text.length); st.timer = setTimeout(done, 600); } });
    else { hi(text.length); st.timer = setTimeout(done, this.narrator.estimate(text, VOICES[st.id]) * 1000 + 1200); }
  },
  storyCtrl() {
    const st = this.story; if (!st) return;
    $('#story-ctrl').innerHTML = `<button class="btn dark" data-act="story-prev" ${st.i ? '' : 'disabled'}>⏮</button><button class="btn" data-act="story-toggle">${st.paused ? '▶ Reprendre' : '⏸ Pause'}</button><button class="btn dark" data-act="story-next">⏭ Passer</button><button class="btn dark" data-act="story-close">⏹ Arrêter</button><span style="font-weight:800">Page ${st.i + 1} / ${st.pages.length}</span>`;
  },
  storyToggle() {
    const st = this.story; if (!st) return; st.paused = !st.paused;
    if (st.paused) { clearTimeout(st.timer); this.narrator.pause(); }
    else if (this.narrator.paused) { this.narrator.resume(); }
    else this.storyPlay();
    this.storyCtrl();
  },
  storyGo(d) { const st = this.story; if (!st) return; st.paused = false; const n = st.i + d; if (n >= st.pages.length) return this.storyEnd(); st.i = Math.max(0, n); this.storyPlay(); },
  storyEnd() {
    const st = this.story; if (!st) return; clearTimeout(st.timer); this.narrator.stop();
    const S = this.state, r = S.stories[st.id] ||= {}; r.listened = true; r.plays = (r.plays || 0) + 1; r.last = Date.now(); S.save();
    $('#story-text').innerHTML = '<b>Fin du récit.</b> Tu peux le réécouter quand tu veux depuis la bibliothèque « Les voix des anciens ».';
    $('#story-ctrl').innerHTML = `<button class="btn" data-act="story-open" data-id="${st.id}">↻ Réécouter</button><button class="btn dark" data-act="story-close">Fermer</button>`;
    this.achievements.check();
  },
  closeStory() {
    const st = this.story; if (st) clearTimeout(st.timer); this.story = null; this.narrator.stop(); this.ui.closeOverlay('story');
    if (this.ui.top() === 'journal' && this.ui.jrTab === 'recits') this.ui.renderJournal('recits');
  },
});
