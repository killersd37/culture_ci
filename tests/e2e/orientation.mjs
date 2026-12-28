// Téléphone — chaque écran est ouvert, puis le téléphone est tourné : rien ne doit sortir de l'écran ni se chevaucher
const TAILLES = [[740, 340, 'paysage'], [568, 280, 'petit-paysage'], [412, 780, 'portrait'], [360, 600, 'petit-portrait']]; // barres du navigateur déduites
const CONTROLE = `(() => { const W = innerWidth, H = innerHeight, bad = [], vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05 && r.width > 2 && r.height > 2; };
  const ui = __game.ui, haut = ui.top(), racine = haut ? document.querySelector('#scr-' + haut) : document.getElementById(ui.screen), nom = e => (e.id ? '#' + e.id : e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().split(/\\s+/).slice(0, 2).join('.') : e.tagName) + ' « ' + (e.textContent || e.title || '').trim().slice(0, 22) + ' »';
  const peutDefiler = (e, axe) => { for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll/.test(axe === 'y' ? s.overflowY : s.overflowX)) return p; if (p === racine) break; } return null; };
  for (const e of racine.querySelectorAll('button,select,input,h2,h3,.joy,.minimap,.counter,.mission,.hud-tl,.prompt.show')) { let p = e, caché = false; while (p && p !== racine.parentElement) { if (!vis(p)) { caché = true; break; } p = p.parentElement; } if (caché) continue;
    const r = e.getBoundingClientRect(); if ((r.left < -1 || r.right > W + 1) && !peutDefiler(e, 'x')) bad.push('hors écran (côté) ' + nom(e)); if ((r.top < -1 || r.bottom > H + 1) && !peutDefiler(e, 'y')) bad.push('hors écran (haut/bas) ' + nom(e)); }
  if (racine.id === 'hud') { const L = ['.hud-tl', '.mission', '.counter', '#hud-clock', '.minimap', '.hud-col', '.joy', '.mob-btns', '.prompt', '#mus-tabs'].map(s => [s, document.querySelector(s)]).filter(([, e]) => e && vis(e));
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i][1].getBoundingClientRect(), b = L[j][1].getBoundingClientRect(); if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push('chevauchement ' + L[i][0] + ' / ' + L[j][0]); } }
  return bad.length ? 'ERR: ' + [...new Set(bad)].slice(0, 6).join(' ; ') : 'ok'; })()`;
export async function preparer(t) {
  const { ev, sleep, shot, size } = t;
  const waitMode = async m => { for (let i = 0; i < 60; i++) { await sleep(500); if (await ev("__game.mode") === m && !await ev("__game.busy")) return; } console.log('TIMEOUT', m); };
  const settle = async () => { for (let k = 0; k < 8; k++) { await sleep(400); if (await ev("__game.ui.top()") === 'reward') { await ev("__game.ui.closeReward()"); k = 0; } else if (k > 3) break; } };
  const voir = async nom => { for (const [w, h, sens] of TAILLES) { await size(w, h); console.log(nom.padEnd(12), sens.padEnd(15), await ev(CONTROLE)); if (!sens.startsWith('petit')) await shot('o-' + nom + '-' + sens); } await size(TAILLES[0][0], TAILLES[0][1]); };
  await t.go(t.url);
  for (let i = 0; i < 120; i++) { await sleep(500); if (await ev("!!window.__game && document.querySelector('#scr-home').classList.contains('show')")) break; }
  await ev("(()=>{const S=__game.state;S.settings.voiceOn=false;S.settings.quality='low';S.settings.weather='clair';S.newSlot(1);['nanan','amenan'].forEach(g=>S.heard.add(g));['kita','bia'].forEach(o=>S.collected.add(o));S.cines.add('prologue');S.started=true;S.visited.add(0);S.save();__game.ui.updateHome();})()");
  return { ...t, waitMode, settle, voir };
}
