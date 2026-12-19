// Atlas — accueil, hub, journal, badges, encyclopédie, paramètres, profil, mission + distance, météo
export default async function (t) {
  const { ev, sleep, shot } = t;
  const waitMode = async m => { for (let i = 0; i < 60; i++) { await sleep(800); if (await ev("__game.mode") === m && !await ev("__game.busy")) return; } console.log('TIMEOUT', m); };
  await t.go(t.url);
  for (let i = 0; i < 60; i++) { await sleep(1000); if (await ev("!!window.__game && document.querySelector('#scr-home').classList.contains('show')")) break; }
  console.log('home buttons', await ev("[...document.querySelectorAll('#scr-home .menu .btn')].map(b=>b.textContent.trim()).join(' | ')"));
  await ev(`(()=>{const S=__game.state;S.settings.voiceOn=false;S.newSlot(1);['nanan','amenan'].forEach(g=>S.heard.add(g));['kita','bia'].forEach(o=>S.collected.add(o));S.cines.add('prologue');S.started=true;S.visited.add(0);S.save();})()`);
  await ev("__game.ui.updateHome()"); await shot('a-home');
  await ev("document.querySelector('#btn-continue').click()"); await sleep(2500);
  console.log('screen', await ev("__game.ui.screen"), '|', await ev("document.querySelector('#hub-info').textContent"), '|', await ev("[...document.querySelectorAll('.hub-tile b')].map(b=>b.textContent).join(' | ')"));
  console.log('hub sub', await ev("document.querySelector('#hub-chapter').textContent"), '|', await ev("document.querySelector('#hub-missions').textContent"), '|', await ev("document.querySelector('#hub-ach').textContent"));
  await shot('a-hub');
  await ev("document.querySelector('[data-act=hub-journal]').click()"); await sleep(500); await shot('a-journal');
  console.log('journal cats', await ev("[...document.querySelectorAll('.jr-cat')].map(b=>b.textContent.replace(/\\s+/g,' ').trim()).join(' | ')"), '| chap', await ev("document.querySelector('.jr-chap').textContent"));
  await ev("document.querySelector('[data-act=jr-cat][data-cat=side]').click()"); await sleep(200); console.log('side cards', await ev("document.querySelectorAll('.qcard').length"));
  await ev("__game.ui.renderJournal('succes')"); await sleep(300); await shot('a-badges');
  await ev("__game.ui.renderJournal('profil')"); await ev("document.querySelector('[data-act=customize]').click()"); await sleep(400); await shot('a-profil');
  console.log('custom swatches', await ev("document.querySelectorAll('.custom-panel .swatch').length"));
  await ev("document.querySelectorAll('.custom-panel .swatch')[2].click()"); await sleep(500); console.log('tunic now', await ev("__game.state.settings.tunic"), 'panel still', await ev("!!document.querySelector('.custom-panel')"));
  await ev("__game.ui.closeAll()");
  await ev("document.querySelector('.hub-tile[data-act=ency]').click()"); await sleep(1500); await shot('a-ency');
  for (const c of ['textiles', 'archi', 'oral']) { await ev(`document.querySelector('[data-act=ency-cat][data-cat=${c}]').click()`); await sleep(800); console.log('ency', c, await ev("document.querySelectorAll('.ency-card').length"), 'locked', await ev("document.querySelectorAll('.ency-card.locked').length")); if (c === 'textiles') await shot('a-ency-textiles'); }
  await ev("document.querySelector('[data-act=ency-cat][data-cat=textiles]').click()"); await sleep(500);
  await ev("document.querySelector('.ency-card [data-act=fiche]').click()"); await sleep(1500); console.log('fiche from ency', await ev("__game.ui.top()"), await ev("document.querySelector('.fiche-brief') && document.querySelector('.fiche-brief').innerText.replace(/\\n+/g,' / ')"));
  await shot('a-fiche'); await ev("__game.ui.closeAll()");
  await ev("__game.action('settings')"); await sleep(400);
  for (const c of ['general', 'audio', 'controls', 'save']) { await ev(`document.querySelector('[data-act=set-cat][data-cat=${c}]').click()`); await sleep(200); if (c === 'general' || c === 'save') await shot('a-set-' + c); }
  await ev("document.querySelector('[data-act=set-cat][data-cat=general]').click()"); await sleep(200);
  await ev("(()=>{const s=document.querySelector('select[data-set=weather]');s.value='pluie';s.dispatchEvent(new Event('input',{bubbles:true}));})()");
  console.log('weather setting', await ev("__game.state.settings.weather"), await ev("localStorage.getItem('griots3d.settings')?.includes('pluie')"));
  await ev("__game.ui.closeAll()");
  // Aventure
  await ev("document.querySelector('[data-act=hub-adventure]').click()"); await waitMode('play');
  for (let k = 0; k < 6; k++) { await sleep(700); if (await ev("__game.ui.top()") === 'reward') await ev("__game.ui.closeReward()"); }
  await ev("__game.player.spawn(__game.world,0,24,Math.PI); __game.rig.yaw=0; __game.state.timeOfDay=0.5"); await sleep(9000);
  console.log('mission', await ev("document.querySelector('#mission').innerText.replace(/\\n+/g,' / ')"));
  console.log('marker', await ev("document.querySelector('#obj-marker').className"), await ev("document.querySelector('#obj-dist').textContent"));
  console.log('weather', await ev("__game.weatherName()"), 'clock', await ev("document.querySelector('#hud-clock').textContent"), 'rain visible', await ev("!!(__game.rain && __game.rain.mesh && __game.rain.mesh.visible)"));
  await shot('a-play-rain');
  await ev("(()=>{const s=__game.state.settings;s.weather='clair';})()"); await sleep(6000); await shot('a-play-clear');
  console.log('after clear', await ev("__game.weatherName()"));
  // pause -> menu principal -> hub
  await ev("__game.action('pause')"); await sleep(300); console.log('pause has ency', await ev("!!document.querySelector('#scr-pause [data-act=ency]')"));
  await ev("document.querySelector('#scr-pause [data-act=main-menu]').click()"); await sleep(3000); console.log('after main-menu', await ev("__game.ui.screen"), await ev("__game.mode"));
  await ev("document.querySelector('[data-act=hub-worlds]').click()"); await sleep(500); await shot('a-worlds'); await ev("document.querySelector('[data-act=worlds-back]').click()"); await sleep(1500); console.log('worlds back ->', await ev("__game.ui.screen"));
  await ev("document.querySelector('[data-act=hub-back]').click()"); await sleep(2500); console.log('hub back ->', await ev("__game.ui.screen"));
}
