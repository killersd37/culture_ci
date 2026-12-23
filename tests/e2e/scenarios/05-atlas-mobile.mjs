// Atlas — mobile : hub, journal, encyclopédie, paramètres, puzzle, musée, mission
export default async function (t) {
  const { ev, sleep, shot } = t;
  const waitMode = async m => { for (let i = 0; i < 60; i++) { await sleep(800); if (await ev("__game.mode") === m && !await ev("__game.busy")) return; } };
  const settle = async () => { for (let k = 0; k < 10; k++) { await sleep(600); if (await ev("__game.ui.top()") === 'reward') { await ev("__game.ui.closeReward()"); k = 0; } else if (k > 3) break; } };
  await t.go(t.url);
  for (let i = 0; i < 60; i++) { await sleep(1000); if (await ev("!!window.__game && document.querySelector('#scr-home').classList.contains('show')")) break; }
  await ev("__game.state.settings.voiceOn=false; __game.state.newSlot(1); __game.state.cines.add('prologue'); __game.state.collected.add('kita'); __game.state.save(); __game.ui.updateHome(); document.querySelector('#btn-continue').click()");
  await sleep(2500); await shot('c-hub');
  await ev("document.querySelector('[data-act=hub-journal]').click()"); await sleep(500); await shot('c-journal'); await ev("__game.ui.closeAll()");
  await ev("document.querySelector('.hub-tile[data-act=ency]').click()"); await sleep(1200); await shot('c-ency'); await ev("__game.ui.closeAll()");
  await ev("__game.action('settings')"); await sleep(300); await shot('c-settings'); await ev("__game.ui.closeAll()");
  await ev("document.querySelector('[data-act=hub-adventure]').click()"); await waitMode('play'); await settle(); await sleep(1500);
  await shot('c-play');
  console.log('marker', await ev("document.querySelector('#obj-marker').className"), '| mission', await ev("document.querySelector('#mission').innerText.replace(/\\n+/g,' / ')"));
  // Les boutons ne recouvrent pas la mini-carte, et le marqueur d'objectif laisse passer les clics
  console.log(await ev(`(() => { const a = document.querySelector('.minimap').getBoundingClientRect(), b = document.querySelector('.hud-col').getBoundingClientRect();
    return b.top >= a.bottom || b.right <= a.left ? 'mini-carte dégagée' : 'ERR: boutons sur la mini-carte ' + a.bottom + ' > ' + b.top; })()`));
  console.log(await ev(`(() => { const m = document.querySelector('#obj-marker'); if (m.classList.contains('hidden')) return 'ERR: marqueur absent';
    const r = m.querySelector('i').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return e && !m.contains(e) ? 'marqueur traversé par les clics' : 'ERR: le marqueur bloque les clics'; })()`));
  // Même avec le titre le plus long et l'heure la plus longue, le niveau et la mission ne touchent pas le compteur, l'heure ni la mini-carte
  console.log(await ev(`(() => { const lv = document.querySelector('#hud-level'), old = lv.textContent, n = document.querySelector('#hud-count'), on = n.textContent, R = s => document.querySelector(s).getBoundingClientRect(), bad = [];
    n.textContent = '16 / 16'; __game.ui.updateClock(0.75);
    for (const title of ['Jeune initié', 'Apprenti de la mémoire', 'Gardien du patrimoine']) { lv.textContent = 'Niveau 5 · ' + title;
      for (const a of ['.hud-tl', '.mission']) for (const b of ['.counter', '#hud-clock', '.minimap']) { const p = R(a), q = R(b); if (p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) bad.push(title + ' ' + a + '/' + b); }
      if (R('.hud-tl').bottom > R('.mission').top) bad.push(title + ' niveau/mission'); if (lv.scrollWidth > lv.clientWidth) bad.push(title + ' texte coupé'); }
    lv.textContent = old; n.textContent = on; return bad.length ? 'ERR: haut de l’écran : ' + bad.join(', ') : 'compteur dégagé'; })()`));
  await ev("__game.mg.open('korhogo')"); await ev("__game.action('mg-start')"); await sleep(600); await shot('c-kor');
  console.log('board right', await ev("document.querySelector('#kpz-board').getBoundingClientRect().right"), 'vw', await ev("innerWidth"));
  await ev("__game.mg.close()"); await settle();
  await ev("__game.action('museum')"); await waitMode('play'); await settle(); await sleep(800); await shot('c-museum');
  console.log('tabs rect', await ev("JSON.stringify(document.querySelector('#mus-tabs').getBoundingClientRect())"));
}
