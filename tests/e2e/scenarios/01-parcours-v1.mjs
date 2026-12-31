export default async (A) => {
  await A.go(A.url);
  await A.ev(`localStorage.clear()`); await A.go(A.url);
  for (let i = 0; i < 60; i++) { await A.sleep(500); if (await A.ev(`document.querySelector('#scr-home')?.classList.contains('show')`)) break; }
  const waitPlay = async () => { for (let i = 0; i < 60; i++) { await A.sleep(1000); if (await A.ev(`__game.mode==='play' && !__game.busy`)) return; if (await A.ev(`__game.mode`) === 'cine') await A.key('Escape', 'Escape'); } console.log('TIMEOUT play', await A.ev('__game.mode + " busy=" + __game.busy')); };
  await A.ev(`document.querySelector('[data-act=play]').click()`); await A.sleep(300);
  await A.ev(`document.querySelector('[data-act=slot-new][data-n="1"]').click()`);
  for (let i = 0; i < 60; i++) { await A.sleep(400); if (await A.ev(`__game.mode==='cine'`)) break; }
  await A.sleep(800); await A.key('Escape', 'Escape'); await waitPlay();
  await A.sleep(300); console.log('mission shown after skip:', await A.ev(`__game.ui.top()==='mission' ? 'ok' : 'ERR: ' + __game.ui.top()`)); await A.ev(`__game.ui.closeOverlay('mission')`);
  console.log('prologue skipped with Esc:', await A.ev(`__game.mode`), await A.ev(`__game.state.cines.has('prologue')`));
  await A.ev(`__game.ui.showReward = function(){ __game.audio.play('ok'); }; __game.state.settings.voiceOn=false`); // récompenses testées ailleurs
  const tp = (x, z) => A.ev(`(()=>{const g=__game;g.player.pos.x=${x};g.player.pos.z=${z};g.player.pos.y=g.world.heightAt(${x},${z});return 1})()`);
  // locked object test
  await tp(0, -18.5); await A.sleep(600);
  console.log('prompt near locked stool:', await A.ev(`document.querySelector('#prompt').classList.contains('show') + ' ' + document.querySelector('#prompt-text').textContent`));
  await A.key('KeyE', 'e'); await A.sleep(300);
  console.log('toast:', await A.ev(`[...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' | ')`));
  // Griot Nanan
  await tp(-4.5, -6); await A.sleep(700);
  console.log('prompt griot:', await A.ev(`document.querySelector('#prompt-text').textContent`));
  await A.key('KeyE', 'e'); await A.sleep(1500);
  console.log('dialog open:', await A.ev(`document.querySelector('#scr-dialog').classList.contains('show')`), await A.ev(`document.querySelector('#dlg-name').textContent`));
  await A.shot('10-dialog');
  for (let i = 0; i < 40 && await A.ev(`document.querySelector('#scr-dialog').classList.contains('show')`); i++) { await A.ev(`document.querySelector('#dlg-next').click()`); await A.sleep(250); if (i == 6) await A.shot('11-reveal'); }
  console.log('heard:', await A.ev(`[...__game.state.heard].join()`), 'stool status:', await A.ev(`__game.world.objects.find(o=>o.id==='bia').status`), 'xp', await A.ev('__game.state.xp'));
  // Discover stool
  await tp(0, -18.6); await A.sleep(600);
  console.log('prompt obj:', await A.ev(`document.querySelector('#prompt-text').textContent`));
  await A.shot('12-halo');
  await A.key('KeyE', 'e'); await A.sleep(400); await A.ev(`(()=>{document.querySelector('#defi-rep [data-k="0"]')?.click();document.querySelector('#defi-ok')?.click()})()`); await A.sleep(2600);
  console.log('discovery open:', await A.ev(`document.querySelector('#scr-discovery').classList.contains('show')`), await A.ev(`document.querySelector('#disc-name').textContent`));
  await A.shot('13-discovery');
  await A.ev(`document.querySelector('[data-act=collect]').click()`); await A.sleep(600); for (let k = 0; k < 60 && await A.ev(`!!__game.scene5`); k++) await A.sleep(250);
  console.log('collected:', await A.ev(`[...__game.state.collected].join()`), 'hud', await A.ev(`document.querySelector('#hud-count').textContent`));
  // inventory
  await A.key('KeyB', 'b'); await A.sleep(900); await A.shot('14-inventory');
  await A.key('Escape', 'Escape'); await A.sleep(300);
  await A.key('KeyM', 'm'); await A.sleep(600); await A.shot('15-map');
  await A.ev(`document.querySelector('[data-tab=local]').click()`); await A.sleep(400); await A.shot('16-localmap');
  await A.key('Escape', 'Escape'); await A.sleep(300);
  await A.ev(`document.querySelector('[data-act=pause]').click()`); await A.sleep(200);
  await A.ev(`document.querySelector('#scr-pause [data-act=settings]').click()`); await A.sleep(300); await A.shot('17-settings');
  await A.key('Escape', 'Escape'); await A.sleep(200); await A.key('Escape', 'Escape'); await A.sleep(200);
  console.log('overlays left:', await A.ev(`__game.ui.overlays.join()`));
  // Hear other two griots -> mission
  for (const [x, z] of [[-20, 7.5], [15.5, 3]]) { await tp(x, z); await A.sleep(500); await A.key('KeyE', 'e'); await A.sleep(400);
    for (let i = 0; i < 110 && await A.ev(`document.querySelector('#scr-dialog').classList.contains('show')`); i++) { await A.ev(`document.querySelector('#dlg-next').click()`); await A.sleep(120); } }
  await A.sleep(1200);
  console.log('mission dja:', await A.ev(`__game.world.objects.find(o=>o.id==='dja').status`), 'toasts:', await A.ev(`[...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' | ')`));
  console.log('mission text:', await A.ev(`document.querySelector('#mission-text').textContent`));
  // collect remaining 3 via interaction
  for (const id of ['kita', 'okyeame', 'dja']) {
    const p = await A.ev(`JSON.stringify(__game.world.objects.find(o=>o.id==='${id}').pos)`); const { x, z } = JSON.parse(p);
    await tp(x + 1.6, z + 0.8); await A.sleep(500); await A.ev(`['dja','kita'].forEach(k=>(__game.releves ||= new Set()).add(k))`); await A.key('KeyE', 'e'); await A.sleep(400); await A.ev(`(()=>{document.querySelector('#defi-rep [data-k="0"]')?.click();document.querySelector('#defi-ok')?.click()})()`); await A.sleep(2300);
    for (let k = 0; k < 60 && !await A.ev(`__game.ui.top() === 'discovery'`); k++) { await A.sleep(250); await A.ev(`__game.director.active && __game.director.skip()`); }
    await A.ev(`document.querySelector('[data-act=collect]').click()`); await A.sleep(400); for (let k = 0; k < 60 && await A.ev(`!!__game.scene5 || !!__game.ui.top()`); k++) { await A.ev(`__game.ui.top() === 'reward' && __game.ui.closeReward()`); await A.sleep(250); }
  }
  console.log('collected:', await A.ev(`[...__game.state.collected].join()`), 'world1 unlocked:', await A.ev('__game.state.isWorldUnlocked(1)'), 'level', await A.ev('__game.state.level'));
  // persistence
  await A.ev('__game.saveNow()'); await A.go(A.url);
  for (let i = 0; i < 60; i++) { await A.sleep(500); if (await A.ev(`document.querySelector('#scr-home')?.classList.contains('show')`)) break; }
  console.log('after reload collected:', await A.ev(`[...__game.state.collected].join()`), 'continue enabled:', await A.ev(`!document.querySelector('#btn-continue').disabled`));
  // load every world
  for (const wi of [1, 2, 3]) {
    await A.ev(`(()=>{const ids=${JSON.stringify(['kita','dja','bia','okyeame','korhogo','kpeliye','deble','porte','zaouli','balafon','dan','boubou'])}; ids.slice(0, ${wi * 4}).forEach(i=>__game.state.collected.add(i)); return 1})()`);
    await A.ev(`__game.mode = 'play'; __game.loadWorld(${wi}, 'play')`); await waitPlay(); await A.sleep(1500);
    console.log('world', wi, await A.ev('__game.world.def.id'), 'tris', await A.ev('__game.engine.renderer.info.render.triangles'), 'calls', await A.ev('__game.engine.renderer.info.render.calls'));
    await A.shot('20-world' + wi);
  }
};
