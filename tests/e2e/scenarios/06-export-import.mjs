// Export / import d'une partie : aller-retour, emplacement actif, fichiers refusés ou piégés
export default async function (t) {
  const { ev, sleep, shot } = t;
  const check = (name, ok, info = '') => console.log(ok ? 'ok ' + name : `ERR: ${name} ${info}`);
  const ready = async () => { for (let i = 0; i < 60; i++) { await sleep(500); if (await ev("!!window.__game && document.querySelector('#scr-home').classList.contains('show')")) return; } console.log('TIMEOUT accueil'); };
  // Le fichier est capté au lieu d'être téléchargé ; l'import passe par le vrai champ de fichier
  const hooks = () => ev(`(() => { const a = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.dlName = this.download; else a.call(this); };
    const c = URL.createObjectURL; URL.createObjectURL = b => { if (b.type === 'application/json') window.dlBlob = b; return c.call(URL, b); }; HTMLInputElement.prototype.click = function () { window.picked = true; };
    window.click = s => document.querySelector(s).click(); window.slot = n => JSON.parse(localStorage.getItem('griots3d.v2.slot' + n));
    window.toasts = () => [...document.querySelectorAll('.toast')].map(x => x.textContent).join(' | ');
    window.give = (n, text) => { document.querySelector('#toasts').innerHTML = ''; click('[data-act=slot-import][data-n="' + n + '"]'); const d = new DataTransfer(); d.items.add(new File([text], 's.json', { type: 'application/json' }));
      const i = document.querySelector('#save-file'); i.files = d.files; i.dispatchEvent(new Event('change')); }; return 1; })()`);
  await t.go(t.url); await ready(); await ev('localStorage.clear()'); await t.go(t.url); await sleep(500); await ready(); await hooks();
  await ev(`(() => { const S = __game.state; S.settings.voiceOn = false; S.newSlot(1); S.started = true; S.xp = 300; S.playTime = 754; S.tracked = 'akan-m2'; S.visited.add(0); S.cines.add('prologue'); S.missionNotified.add('dja');
    ['nanan'].forEach(x => S.heard.add(x)); ['bia', 'kita'].forEach(x => S.collected.add(x)); S.quests = { memoire: { s: 'active', t0: 5, flags: { 'talk:x': true } }, 'akan-m1': { s: 'done', t0: 5, t1: 9, flags: {} } };
    S.minigames = { korhogo: { plays: 3, wins: 1, best: [120, 0, 0], stars: [2, 0, 0], won: [true, false, false] } }; S.achievements = { 'premier-pas': 42 }; S.stories = { nanan: { unlocked: true, plays: 2 } }; S.save(); click('[data-act=play]'); return 1; })()`);
  await sleep(300); await shot('d-slots');
  // Aller-retour vers un emplacement libre
  await ev(`click('[data-act=slot-export][data-n="1"]')`); await sleep(200);
  const text = await ev('dlBlob.text()');
  check('nom du fichier', /^voyage-des-griots-partie1-\d{4}-\d\d-\d\d\.json$/.test(await ev('dlName')), await ev('dlName'));
  await ev(`give(2, ${JSON.stringify(text)})`); await sleep(400);
  check('sélecteur de fichier ouvert', await ev('picked === true'));
  const diff = await ev(`(() => { const a = JSON.parse(${JSON.stringify(text)}).save, b = slot(2); if (!b) return 'emplacement 2 vide'; const s = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x);
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => s(a[k]) !== s(b[k])).map(k => k + ' ' + s(a[k]) + ' -> ' + s(b[k])).join(' ; '); })()`);
  check('aller-retour identique', diff === '', diff);
  // Emplacement actif : confirmation, puis l'import résiste à la sauvegarde automatique
  await ev(`(() => { const S = __game.state; S.xp = 5; S.collected.clear(); S.save(); give(1, ${JSON.stringify(text)}); return 1; })()`); await sleep(400);
  check('confirmation avant remplacement', await ev("__game.ui.top() === 'confirm' && slot(1).xp === 5")); await shot('d-confirm');
  await ev("click('#confirm-yes')"); await sleep(300); await ev('__game.saveNow()');
  check('import dans l’emplacement actif', await ev("slot(1).xp === 300 && slot(1).collected.length === 2"), await ev('JSON.stringify(slot(1))'));
  // Fichiers refusés : rien ne change
  for (const [name, bad] of [['texte quelconque', 'bonjour'], ['autre JSON', '{"a":1}'], ['version plus récente', JSON.stringify({ app: 'voyage-des-griots-3d', format: 9, save: { v: 9 } })], ['JSON null', 'null']]) {
    await ev(`give(3, ${JSON.stringify(bad)})`); await sleep(250);
    check('refus : ' + name, await ev("slot(3) === null && toasts().length > 10"), await ev('toasts()'));
  }
  // Fichier piégé : types faux et HTML
  const x = '<img src=x onerror="window.pwned=1">';
  const evil = { app: 'voyage-des-griots-3d', format: 1, save: { v: 2, xp: x, level: x, chapter: x, playTime: x, pos: { x }, world: 99, tracked: x, collected: [x, 'bia', 5], heard: 'non', visited: [x, 77], quests: { [x]: 1, memoire: x, 'akan-m1': { s: x } }, minigames: { korhogo: { stars: [-5, 1e9, x], best: [x], wins: x, won: 1 } }, achievements: { [x]: x }, stories: { nanan: x, b: { c: x } }, seen: { [x]: x } } };
  await ev(`give(3, ${JSON.stringify(JSON.stringify(evil))})`); await sleep(400);
  check('fichier piégé nettoyé', await ev("!!slot(3) && !JSON.stringify(slot(3)).includes('<') && slot(3).collected.join() === 'bia' && slot(3).xp === 0"), await ev('JSON.stringify(slot(3))'));
  await ev(`click('[data-act=slot-continue][data-n="3"]')`); await sleep(1500);
  await ev("__game.ui.renderJournal('profil'); __game.ui.openOverlay('journal')"); await sleep(400);
  check('partie nettoyée jouable, aucun script lancé', await ev("window.pwned === undefined && document.querySelector('#scr-hub').classList.contains('show')"));
  await ev("__game.ui.closeAll(); __game.action('settings'); __game.ui.setCat = 'save'; __game.ui.renderSettings()"); await sleep(300); await shot('d-settings-save');
  check('export dans les paramètres', await ev("!!document.querySelector('#settings-body [data-act=slot-export]')"));
}
