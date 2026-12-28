// Un nouveau joueur sur téléphone : passe le prologue, lit sa mission, suit le chemin doré jusqu'au premier objet
export default async function (t) {
  const { ev, sleep, shot, size } = t, dit = (n, v) => console.log(n.padEnd(22), v === true ? 'ok' : 'ERR: ' + v);
  const attendre = async (js, n = 60, ms = 300) => { for (let i = 0; i < n; i++) { if (await ev(js)) return true; await sleep(ms); } return false; };
  await t.go(t.url); await attendre("!!window.__game && document.querySelector('#scr-home').classList.contains('show')", 120, 500);
  await ev("(()=>{const s=__game.state.settings;s.voiceOn=false;s.quality='low';s.weather='clair'})(); document.querySelector('[data-act=play]').click()"); await sleep(300);
  await ev("document.querySelector('[data-act=slot-new][data-n=\"1\"]').click()");
  dit('prologue', await attendre("__game.mode==='cine'", 80)); await sleep(500); await ev("document.querySelector('[data-act=cine-skip]').click()");
  dit('mission affichée', await attendre("__game.ui.top()==='mission'", 30)); await sleep(400); await shot('pp-1-mission');
  await size(740, 340); await shot('pp-1-mission-paysage'); await size(412, 780);
  dit('bouton visible', await ev("(()=>{const r=document.querySelector('#mis-ok').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight||JSON.stringify(r)})()"));
  await ev("document.querySelector('#mis-ok').click()"); await sleep(900);
  dit('étape 1', await ev("__game.pas.n===0 && /1\\/4/.test(document.querySelector('#mission-title').textContent) || JSON.stringify([__game.pas&&__game.pas.n, document.querySelector('#mission').innerText])"));
  dit('invite cachée', await ev("!document.querySelector('#prompt').classList.contains('show') || document.querySelector('#prompt-text').textContent"));
  dit('aucun message', await ev("document.querySelectorAll('.toast').length===0 || document.querySelector('#toasts').innerText"));
  dit('boutons simplifiés', await ev("[...document.querySelectorAll('.hud-col .round')].filter(b=>b.offsetParent).length===1"));
  dit('chemin visible', await ev("__game.chemin.m.visible && __game.chemin.m.count>5 || __game.chemin.m.count"));
  await shot('pp-2-depart'); await size(740, 340); await sleep(300); await shot('pp-2-depart-paysage'); await size(412, 780);
  // le joueur suit les chevrons, sans aide : il ne doit être bloqué par aucun obstacle
  const marcher = async cond => { await ev("(()=>{window.__m=setInterval(()=>{const g=__game,L=g.chemin.pts;if(!g.chemin.m.visible||!L||L.length<2){g.player.target=null;return;}const p=g.player.pos;let i=1;while(i<L.length-1&&Math.hypot(L[i].x-p.x,L[i].z-p.z)<0.8)i++;g.player.moveTo(L[i].x,L[i].z);},150)})()"); const r = await attendre(cond, 200, 300); await ev("clearInterval(window.__m); __game.player.target=null"); return r; };
  dit('étape 2', await marcher("__game.pas.n===1")); await sleep(300); await shot('pp-3-chemin');
  dit('griot rejoint', await marcher("__game.pas.n===2") || await ev("JSON.stringify(__game.player.pos)")); await sleep(400); await shot('pp-4-griot');
  await ev("document.querySelector('#btn-act').click()"); await sleep(800);
  for (let k = 0; k < 10 && await ev("!!__game.dlg"); k++) { await ev("__game.ui.finishTyping(); __game.dlgNext()"); await sleep(250); }
  for (let k = 0; k < 12; k++) { await sleep(400); if (await ev("__game.ui.top()") === 'reward') await ev("__game.ui.closeReward()"); }
  dit('étape 4', await ev("__game.pas.n===3 && !__game.ui.top() || JSON.stringify([__game.pas&&__game.pas.n, __game.ui.top()])")); await shot('pp-5-objet');
  dit('objet rejoint', await marcher("__game.pas.pres") || await ev("JSON.stringify([__game.player.pos,__game.pas.rec.id,__game.pas.rec.pos])")); await sleep(300); await shot('pp-6-prendre');
  await ev("document.querySelector('#btn-act').click()"); dit('défi posé', await attendre("__game.ui.top()==='defi'", 20)); await ev("document.querySelector('#defi-rep [data-k=\"0\"]').click(); document.querySelector('#defi-ok').click()"); dit('fiche ouverte', await attendre("__game.ui.top()==='discovery'", 60)); await ev("__game.collect()");
  for (let k = 0; k < 12; k++) { await sleep(400); if (await ev("__game.ui.top()") === 'reward') await ev("__game.ui.closeReward()"); }
  dit('fin du guidage', await ev("!__game.pas && !__game.chemin.m.visible && __game.state.collected.size===1 && !/pas-|debutant/.test(document.body.className) || document.body.className")); await shot('pp-7-fin');
  await ev("__game.action('pause')"); await sleep(200); await ev("document.querySelector('#scr-pause [data-act=ma-mission]').click()"); await sleep(300);
  dit('mission en pause', await ev("__game.ui.top()==='mission' && /1 objet sur 16/.test(document.querySelector('#mis-bilan').textContent) || document.querySelector('#mis-bilan').textContent")); await shot('pp-8-rappel');
}
