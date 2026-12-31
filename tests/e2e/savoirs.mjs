// Terres Gour, Vallées Mandé et Forêts Krou : un atelier guidé avant l'objet ; puis l'enquête dans le journal
export default monde => async function (t) {
  const { ev, sleep, shot, size } = t, dit = (n, v) => console.log(n.padEnd(34), v === true ? 'ok' : 'ERR: ' + v);
  const attendre = async (js, n = 60, ms = 250) => { for (let i = 0; i < n; i++) { if (await ev(js)) return true; await sleep(ms); } return false; };
  const calme = async () => { for (let k = 0; k < 40; k++) { await sleep(250); if (await ev("__game.ui.top()") === 'reward') await ev("__game.ui.closeReward()"); else if (k > 3 && await ev("!__game.busy && !__game.ui.top() && !__game.rewards.pending()")) break; } };
  const pres = (kind, id) => ev(`(()=>{const g=__game,r=g.world.interactables.find(r=>r.kind==='${kind}'&&(r.id==='${id}'||r.def.game==='${id}')),p={x:r.pos.x,z:r.pos.z+1.6};g.world.col.resolve(p,.5);g.player.spawn(g.world,p.x,p.z,Math.PI);g.interact(r)})()`);
  const tient = q => ev(`(()=>{const L=[...document.querySelectorAll('${q}')];return L.length>0&&L.every(b=>{const r=b.getBoundingClientRect(),m=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&(m===b||b.contains(m))})||'dépasse ou caché : '+L.map(b=>{const r=b.getBoundingClientRect();return [r.x,r.y,r.right,r.bottom].map(Math.round)}).join(' / ')})()`);
  const partout = async (nom, q) => { for (const [w, h] of [[360, 640], [640, 320], [740, 340], [1280, 720], [412, 780]]) { await size(w, h); await sleep(150); dit(`${nom} ${w}x${h}`, await tient(q)); if (w !== 640 && w !== 360) await shot(`sm-${nom}-${w}`); } };
  await t.go(t.url); await attendre("!!window.__game && document.querySelector('#scr-home').classList.contains('show')", 120, 500);
  const mondes = [
    { i: 1, griot: 'sie', objet: 'korhogo', jeu: 'korhogo', q: '.wg-choix button,.wg-aide', b: '.wg-choix button' },
    { i: 2, griot: 'diabate', objet: 'balafon', jeu: 'balafon', q: '.bal-bar span,.wg-aide', b: '.bal-bar' },
    { i: 3, griot: 'glao', objet: 'we', jeu: 'masks', q: '.mk-a,.wg-aide', b: '.mk-a' }];
  for (const M of mondes.filter(m => m.i === monde)) {
    const n = M.objet;
    await ev(`(()=>{const g=__game,S=g.state;{S.settings.voiceOn=false;S.settings.quality='low';S.settings.weather='clair';S.newSlot(1);S.started=true;S.cines.add('prologue');g.world.def&&0}for(let k=0;k<${M.i};k++){S.cines.add('outro-'+k);S.visited.add(k)}for(const k of [1,2,3])S.cines.add('intro-'+k);const W=g.constructor;for(const id of ['bia','dja','okyeame','kita','korhogo','kpeliye','deble','porte','balafon','dan','zaouli','boubou'].slice(0,${M.i}*4))S.collected.add(id);S.world=${M.i};S.save();g.loadWorld(${M.i},'play')})()`);
    const pret = await attendre(`__game.mode==='play' && !__game.busy && __game.world?.def.index===${M.i}`, 80, 400); dit(n + ' : monde prêt', pret); if (!pret) return; await calme();
    await pres('griot', M.griot); for (let k = 0; k < 30 && await ev("!!__game.dlg"); k++) { await ev("__game.ui.finishTyping(); __game.dlgNext()"); await sleep(100); } await calme(); await sleep(500);
    dit(n + ' : mission vers l’atelier', await ev("__game.versAtelier() && /ensuite/.test(document.querySelector('#mission-text').textContent) || document.querySelector('#mission').innerText"));
    dit(n + ' : trajet sur la carte', await ev("(()=>{const c=__game.trajetCarte();return !!c&&(c.pts===null||c.pts.length>1)})()"));
    await pres('object', n); await sleep(300); dit(n + ' : pas encore', await ev(`!__game.ui.top() && !__game.state.collected.has('${n}')`)); await ev("document.querySelector('#toasts').innerHTML=''");
    await pres('station', M.jeu); if (n === 'balafon') await attendre("__game.mg.cur?.phase==='jeu'", 30); await sleep(400); dit(n + ' : atelier ouvert', await ev(`__game.ui.top()==='mg' && document.querySelectorAll('${M.b}').length>2`));
    // deux erreurs de suite : la bonne réponse s'allume
    const faux = `(()=>{const c=__game.mg.cur,k=[...document.querySelectorAll('${M.b}')].findIndex((b,i)=>i!==c.attendu()&&!b.disabled);c.${{ korhogo: 'peindre', balafon: 'frapper', we: 'repondre' }[n]}(k)})()`;
    await ev(faux); if (n === 'balafon') { await sleep(1100); await attendre("__game.mg.cur?.phase==='jeu'", 30); } await ev(faux);
    dit(n + ' : la bonne réponse brille', await ev(`[...document.querySelectorAll('${M.b}')].findIndex(b=>b.classList.contains('brille'))===__game.mg.cur.attendu()`)); await partout(n, M.q);
    for (let k = 0; k < 60 && !await ev("!!document.querySelector('.wg-fin')"); k++) {
      await ev({ korhogo: "__game.mg.cur.peindre?.(__game.mg.cur.attendu())", balafon: "__game.mg.cur.phase==='jeu' && document.querySelectorAll('.bal-bar')[__game.mg.cur.attendu()].dispatchEvent(new PointerEvent('pointerdown',{cancelable:true}))", we: "__game.mg.cur.ok ? document.querySelector('.wg-aide').click() : document.querySelectorAll('.mk-a')[__game.mg.cur.attendu()].click()" }[n]); await sleep(250);
    }
    dit(n + ' : réussi', await ev("!!document.querySelector('.wg-fin')")); await sleep(200); await partout(n + '-fin', '.wg-fin .btn'); await ev("document.querySelector('.wg-fin .btn').click()"); await calme(); await sleep(400);
    dit(n + ' : retour vers l’objet', await ev(`__game.state.mgWon('${M.jeu}') && !__game.aFaire() && __game.objectiveTarget()?.name===__game.world.objects.find(o=>o.id==='${n}').def.name`));
    await pres('object', n); await attendre("__game.director.active || __game.ui.top()==='discovery'", 12); await ev("__game.director.active && __game.director.skip()"); dit(n + ' : découvert', await attendre("__game.ui.top()==='discovery'")); await ev("__game.collect()"); await attendre("!__game.scene5"); await calme();
    dit(n + ' : enquête', await ev(`(()=>{__game.ui.renderJournal('missions');return document.querySelectorAll('.enquete:not(.mots) li.vu').length===${M.i}&&document.querySelectorAll('.enquete:not(.mots) li').length===4})()`));
  }
  await ev("__game.ui.openOverlay('journal')"); await sleep(400); if (monde === 3) await shot('sm-enquete'); await ev("__game.ui.closeAll()");
  if (monde === 1) for (const [d, n] of [['prologue', 6], ['outro-0', 3], ['outro-3', 3], ['ceremony', 5]]) { await ev(`(__game.director.play('${d}'),0)`); await sleep(400); const c = await ev("document.querySelector('#scr-cine')?.innerText||''"); dit('scène ' + d, c.length > 20 || 'texte absent'); if (d === 'outro-0') { await ev("__game.director.next?.()"); await sleep(500); await shot('sm-page'); } await ev("__game.director.skip()"); await sleep(500); }
}
