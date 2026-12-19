// Atlas — mini-jeux (tissage, balafon, masques, puzzle de Korhogo), musée (onglets des salles), fin
export default async function (t) {
  const { ev, sleep, shot } = t;
  const waitMode = async m => { for (let i = 0; i < 60; i++) { await sleep(800); if (await ev("__game.mode") === m && !await ev("__game.busy")) return; } console.log('TIMEOUT', m); };
  const settle = async () => { for (let k = 0; k < 10; k++) { await sleep(600); if (await ev("__game.ui.top()") === 'reward') { await ev("__game.ui.closeReward()"); k = 0; } else if (k > 3) break; } };
  await t.go(t.url);
  for (let i = 0; i < 60; i++) { await sleep(1000); if (await ev("!!window.__game && document.querySelector('#scr-home').classList.contains('show')")) break; }
  await ev("__game.state.settings.voiceOn=false; __game.state.settings.weather='clair'; __game.state.newSlot(1); __game.state.cines.add('prologue'); __game.state.save(); document.querySelector('#btn-continue').click()");
  await sleep(2500); await ev("document.querySelector('[data-act=hub-adventure]').click()"); await waitMode('play'); await settle();
  console.log('hub hidden in play', await ev("!document.querySelector('#scr-hub').classList.contains('show') && getComputedStyle(document.querySelector('#scr-hub')).display"));
  await shot('b-play');
  // tissage
  await ev("__game.mg.open('weaving')"); await ev("__game.action('mg-start')"); await sleep(1500);
  console.log('weave hud', await ev("document.querySelector('.wv-hud') && document.querySelector('.wv-hud').innerText.replace(/\\n+/g,' / ')"), 'headings', await ev("[...document.querySelectorAll('.mg-weave h4')].map(h=>h.textContent).join(' | ')"));
  await shot('b-weave');
  await ev("['or','vert','rouge'].forEach(id=>document.querySelector('.wv-spool[data-id='+id+']').click()); __game.mg.cur.checkThreads()"); await sleep(600);
  await ev("(()=>{const c=__game.mg.cur;c.strips[0].slice(0,3).forEach(v=>{c.color(v);c.pass();});})()"); await sleep(700);
  console.log('weave live', await ev("document.querySelector('#wv-time').textContent"), await ev("document.querySelector('#wv-score').textContent")); await shot('b-weave-loom');
  await ev("__game.mg.close()"); await settle();
  // balafon
  await ev("__game.mg.open('balafon')"); await ev("__game.action('mg-start')");
  for (let k = 0; k < 40 && await ev("__game.mg.cur.phase") !== 'input'; k++) await sleep(250);
  await ev("(()=>{const c=__game.mg.cur;c.press(c.seq[0]);})()"); await sleep(150);
  console.log('balafon dots', await ev("[...document.querySelectorAll('#bal-dots i')].map(i=>i.className||'-').join(',')"), '|', await ev("document.querySelector('#bal-score').textContent"), '|', await ev("document.querySelector('.mg-title2').textContent"));
  await shot('b-balafon'); await ev("__game.mg.close()"); await settle();
  // masques : choisir puis valider
  await ev("__game.mg.open('masks')"); await ev("__game.action('mg-start')"); await sleep(1500);
  console.log('validate disabled', await ev("document.querySelector('#mk-validate').disabled"));
  await ev("document.querySelectorAll('#mk-answers .mk-a')[1].click()"); await sleep(200);
  console.log('after pick: answered', await ev("__game.mg.cur.answered"), 'sel', await ev("__game.mg.cur.sel"), 'validate enabled', await ev("!document.querySelector('#mk-validate').disabled"));
  await shot('b-masks-pick');
  await ev("document.querySelector('#mk-validate').click()"); await sleep(300);
  console.log('after validate: answered', await ev("__game.mg.cur.answered"), 'validate gone', await ev("!document.querySelector('#mk-validate')"), '|', await ev("document.querySelector('#mk-ex').textContent.slice(0,60)"));
  await ev("__game.mg.close()"); await settle();
  // Korhogo : intro (modes), puzzle
  await ev("__game.mg.open('korhogo')"); await sleep(300);
  console.log('modes', await ev("[...document.querySelectorAll('.mg-modes button')].map(b=>b.textContent+(b.classList.contains('on')?'*':'')).join(' | ')"), '| rule1', await ev("document.querySelector('.mg-intro ol li').textContent.slice(0,50)"));
  await shot('b-kor-intro');
  await ev("__game.action('mg-start')"); await sleep(600); await shot('b-kor-puzzle');
  console.log('puzzle', await ev("JSON.stringify({n:__game.mg.cur.n,tray:__game.mg.cur.tray.length})"));
  // erreur volontaire puis reprise : poser la mauvaise pièce en case 0, la reprendre
  await ev("(()=>{const c=__game.mg.cur;const wrong=c.tray.find(x=>x!==0);c.pickTray(wrong);c.cell(0);})()"); console.log('wrong placed', await ev("__game.mg.cur.board[0]"));
  await ev("__game.mg.cur.cell(0)"); console.log('picked back sel', await ev("__game.mg.cur.sel"), 'board0', await ev("__game.mg.cur.board[0]"));
  await ev("(()=>{const c=__game.mg.cur;c.sel=null;for(let i=0;i<c.n;i++){c.pickTray(i);c.cell(i);}})()"); await sleep(300); await shot('b-kor-solved');
  await ev("__game.mg.cur.validate()"); await sleep(500);
  console.log('korhogo result', await ev("document.querySelector('.mg-result h2').textContent"), await ev("document.querySelector('.mg-score').textContent"));
  await shot('b-kor-result');
  // niveau avancé : rotation
  await ev("__game.state.minigames.korhogo.won=[true,true,false]; __game.mg.start(2)"); await sleep(500);
  console.log('rot level rots', await ev("__game.mg.cur.rot.join('')"));
  await ev("(()=>{const c=__game.mg.cur;for(let i=0;i<c.n;i++){c.pickTray(i);while(c.rot[i]%4)c.rotate();c.cell(i);}})()"); await sleep(200); await shot('b-kor-rot');
  await ev("__game.mg.cur.validate()"); await sleep(400); console.log('rot result', await ev("document.querySelector('.mg-score').textContent"));
  // variante « compléter la toile » toujours jouable
  await ev("__game.mg.renderIntro(); document.querySelector('.mg-modes button[data-v=motifs]').click()"); await sleep(200); await ev("__game.action('mg-start')"); await sleep(400);
  console.log('variant motifs', await ev("!!document.querySelector('#kor-cloth')"));
  await ev("__game.mg.close()"); await settle();
  // musée : onglets des salles
  await ev("__game.action('museum')"); await waitMode('play'); await settle();
  console.log('mus tabs', await ev("[...document.querySelectorAll('#mus-tabs button')].map(b=>b.textContent).join(' | ')"), 'visible', await ev("!document.querySelector('#mus-tabs').classList.contains('hidden')"));
  for (const r of ['masques', 'ceremonie', 'archives']) { await ev(`document.querySelector('#mus-tabs [data-room=${r}]').click()`); await sleep(1600); console.log('room', r, await ev("JSON.stringify([+__game.player.pos.x.toFixed(1),+__game.player.pos.z.toFixed(1)])"), 'on:', await ev("document.querySelector('#mus-tabs .on') && document.querySelector('#mus-tabs .on').dataset.room")); await shot('b-mus-' + r); }
  // fin de partie
  await ev(`(()=>{const S=__game.state;['kita','bia','okyeame','dja','korhogo','kpeliye','deble','porte','zaouli','balafon','dan','boubou','raphia','we','tambour','corne'].forEach(o=>S.collected.add(o));})()`);
  await ev("__game.ui.renderEnd(); __game.ui.openOverlay('end')"); await sleep(800);
  console.log('end list', await ev("document.querySelector('.end-list').innerText.replace(/\\n+/g,' / ')"), '| buttons', await ev("[...document.querySelectorAll('#scr-end .endbtns .btn')].map(b=>b.textContent.trim()).join(' | ')"));
  await shot('b-end');
}
