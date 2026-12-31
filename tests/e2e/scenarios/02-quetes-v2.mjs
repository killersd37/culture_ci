// V2 — prologue plan par plan, Griot, intérieur, panneau, question, mission secondaire, récompenses
export default async function (t) {
  const { ev, sleep, shot } = t;
  await t.go(t.url);
  for (let i = 0; i < 60; i++) { await sleep(1000); if (await ev("document.querySelector('#scr-home').classList.contains('show')")) break; }
  await ev("__game.state.settings.voiceOn=false");
  await ev("document.querySelector('[data-act=play]').click()"); await sleep(300);
  await ev("document.querySelector('[data-act=slot-new][data-n=\"2\"]').click()");
  for (let i = 0; i < 60; i++) { await sleep(1000); if (await ev("__game.mode") === 'cine') break; }
  for (let k = 0; k < 6; k++) { await sleep(2600); await shot('v2b-pro' + k); console.log('shot', k, await ev("__game.director.cur && __game.director.cur.i"), await ev("JSON.stringify(__game.engine.camera.position.toArray().map(v=>+v.toFixed(1)))")); await ev("__game.director.nextShot()"); }
  await sleep(1500); await ev("__game.ui.closeOverlay('mission')"); await sleep(300);
  console.log('mode', await ev("__game.mode"), 'tracked', await ev("__game.state.tracked"), '|', await ev("document.querySelector('#mission-text').textContent"));
  console.log('draw', await ev("JSON.stringify(__game.engine.renderer.info.render)"), 'visible npcs', await ev("__game.world.npcs.filter(n=>n.h.root.visible).length"));
  // Griot Nanan
  await ev("(()=>{const g=__game.world.griots.find(g=>g.id==='nanan');__game.player.spawn(__game.world,g.pos.x,g.pos.z+2,Math.PI);})()"); await sleep(700);
  // Attendre que le jeu détecte le griot : le délai varie selon la charge de la machine
  for (let i = 0; i < 50 && await ev("__game.near && __game.near.id") !== 'nanan'; i++) await sleep(200);
  console.log('near griot', await ev("__game.near && __game.near.kind+':'+__game.near.id"));
  await ev("__game.interact()"); await sleep(2500); await shot('v2b-griot-dialog');
  for (let k = 0; k < 8 && await ev("!!__game.dlg"); k++) { await ev("__game.ui.finishTyping(); __game.dlgNext()"); await sleep(250); }
  await sleep(500);
  console.log('heard', await ev("[...__game.state.heard].join()"), 'quests', await ev("Object.entries(__game.state.quests).map(([k,v])=>k+':'+v.s).join(' ')"));
  console.log('rewards pending', await ev("__game.rewards.queue.length"), 'top', await ev("__game.ui.top()"));
  await sleep(1200); console.log('top after', await ev("__game.ui.top()"), await ev("document.querySelector('#reward-body h2') && document.querySelector('#reward-body h2').textContent"));
  await shot('v2b-reward');
  for (let k = 0; k < 6 && await ev("__game.ui.top()") === 'reward'; k++) { await ev("__game.ui.closeReward()"); await sleep(900); }
  console.log('tracked now', await ev("__game.state.tracked"), '|', await ev("document.querySelector('#mission-text').textContent"));
  // Maison du trésor : intérieur
  await ev("__game.player.spawn(__game.world,-30,-19,Math.PI/2)"); await sleep(2500);
  console.log('inside', await ev("__game.world.inside && __game.world.inside.def.id"), 'roof visible', await ev("__game.world.buildings[0].roof.visible"), 'rig ik', await ev("__game.rig.ik.toFixed(2)"));
  console.log('zones', await ev("[...__game.state.zones].join()"));
  await shot('v2b-interior');
  // orfèvre : offre de mission
  await ev("(()=>{const n=__game.world.npcs.find(n=>n.id==='akan-orfevre');__game.player.spawn(__game.world,n.pos.x+1.2,n.pos.z+0.6,-1.5);})()"); await sleep(800);
  console.log('near', await ev("__game.near && __game.near.kind+':'+__game.near.id"), 'marker', await ev("__game.world.npcs.find(n=>n.id==='akan-orfevre').markKind"));
  await ev("__game.dlg && __game.closeDialog()"); await sleep(300); // le griot confie encore un mot à porter
  await ev("__game.interact(__game.world.npcs.find(n=>n.id==='akan-orfevre'))"); await sleep(1200); await ev("__game.ui.finishTyping()");
  console.log('orfevre choices', await ev("[...document.querySelectorAll('#dlg-choices button')].map(b=>b.textContent).join(' | ')"));
  await shot('v2b-offer');
  await ev("__game.dlgChoice(0)"); await sleep(400); await ev("__game.ui.finishTyping(); __game.dlgNext()"); await sleep(400);
  console.log('akan-d2', await ev("JSON.stringify(__game.state.quests['akan-d2'])"));
  // plaque
  await ev("(()=>{const p=__game.world.interactables.find(r=>r.kind==='plaque');__game.player.spawn(__game.world,p.pos.x+0.8,p.pos.z+0.8,0);__game.interact(p)})()"); await sleep(700);
  console.log('plaque', await ev("__game.ui.top()"), await ev("document.querySelector('#plaque-title').textContent"));
  await shot('v2b-plaque');
  await ev("__game.ui.closeOverlay()"); await sleep(400);
  console.log('akan-d2 after plaque', await ev("JSON.stringify(__game.state.quests['akan-d2'])"));
  // question de l'orfèvre : mauvaise puis bonne réponse
  await ev("__game.interact(__game.world.npcs.find(n=>n.id==='akan-orfevre'))"); await sleep(800); await ev("__game.ui.finishTyping()");
  console.log('q choices', await ev("[...document.querySelectorAll('#dlg-choices button')].map(b=>b.textContent).join(' | ')"));
  await ev("__game.dlgChoice(1)"); await sleep(300); await ev("__game.ui.finishTyping()"); console.log('wrong ->', await ev("document.querySelector('#dlg-text').textContent"));
  await ev("__game.closeDialog()"); await sleep(400);
  await ev("__game.interact(__game.world.npcs.find(n=>n.id==='akan-orfevre'))"); await sleep(800); await ev("__game.ui.finishTyping()");
  await ev("__game.dlgChoice(0)"); await sleep(300); await ev("__game.ui.finishTyping()"); console.log('right ->', await ev("document.querySelector('#dlg-text').textContent"));
  await ev("__game.closeDialog()"); await sleep(400);
  console.log('akan-d2 final', await ev("__game.state.quests['akan-d2'].s"), 'answers', await ev("[...__game.state.answers].join()"));
  for (let k = 0; k < 6 && await ev("__game.ui.top()") === 'reward'; k++) { await ev("__game.ui.closeReward()"); await sleep(900); }
  // mission secondaire : calebasse
  await ev("(()=>{const n=__game.world.npcs.find(n=>n.id==='akan-marchande');__game.player.spawn(__game.world,n.pos.x,n.pos.z+1.4,Math.PI);__game.interact(n)})()"); await sleep(900); await ev("__game.ui.finishTyping()");
  console.log('marchande choices', await ev("[...document.querySelectorAll('#dlg-choices button')].map(b=>b.textContent).join(' | ')"));
  await ev("__game.dlgChoice(0)"); await sleep(300); await ev("__game.closeDialog()"); await sleep(500);
  console.log('item active', await ev("__game.world.items.map(i=>i.id+':'+i.active).join()"));
  await ev("(()=>{const it=__game.world.items[0];__game.player.spawn(__game.world,it.pos.x+1,it.pos.z,0);})()"); await sleep(1500);
  await shot('v2b-item');
  console.log('near item', await ev("__game.near && __game.near.kind"), await ev("document.querySelector('#prompt-text').textContent"));
  await ev("__game.interact()"); await sleep(600);
  console.log('items', await ev("[...__game.state.items].join()"), 'marker', await ev("__game.world.npcs.find(n=>n.id==='akan-marchande').markKind"));
  await ev("(()=>{const n=__game.world.npcs.find(n=>n.id==='akan-marchande');__game.player.spawn(__game.world,n.pos.x,n.pos.z+1.4,Math.PI);__game.interact(n)})()"); await sleep(900); await ev("__game.ui.finishTyping()");
  console.log('thanks', await ev("document.querySelector('#dlg-text').textContent"));
  await ev("__game.closeDialog()"); await sleep(500);
  console.log('akan-s1', await ev("__game.state.quests['akan-s1'].s"), 'xp', await ev("__game.state.xp"), 'lvl', await ev("__game.state.level"));
  console.log('achievements', await ev("Object.keys(__game.state.achievements).join()"));
}
