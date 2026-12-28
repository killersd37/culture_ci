// Téléphone debout et couché, première partie : menus, jeu, journal, carte, choix du sens
import { preparer } from '../orientation.mjs';
export default async function (t) {
  const { ev, sleep, waitMode, settle, voir } = await preparer(t);
  await voir('accueil');
  // Choix du sens : accepté (Android), puis refusé (iPhone). Le navigateur de test ne sait pas bloquer le sens : ses réponses sont imitées
  const reglage = "JSON.parse(localStorage.getItem('griots3d.settings')).ecran";
  await ev("window.__sens=[]; window.__refus=false; document.documentElement.requestFullscreen=async()=>{__sens.push('plein')}; screen.orientation.lock=async s=>{ if(__refus) throw new Error('refus'); __sens.push(s); }; screen.orientation.unlock=()=>__sens.push('libre')");
  await ev("document.querySelector('#home-tourner').click()"); await sleep(200);
  console.log('tourner', await ev("__sens.join()==='plein,portrait' && " + reglage + "==='portrait' ? 'ok' : 'ERR: ' + __sens.join() + ' ' + " + reglage));
  await ev("__game.action('settings')"); await sleep(200); await ev("__sens.length=0; document.querySelector('[data-sens=paysage]').click()"); await sleep(200);
  console.log('paysage', await ev("__sens.includes('landscape') && document.querySelector('[data-sens=paysage]').classList.contains('on') && " + reglage + "==='paysage' ? 'ok' : 'ERR: ' + __sens.join()"));
  await ev("__refus=true; document.querySelectorAll('.toast').forEach(e=>e.remove()); document.querySelector('[data-sens=portrait]').click()"); await sleep(200);
  console.log('refus', await ev("/Redresse ton téléphone/.test(document.querySelector('#toasts').textContent) ? 'ok' : 'ERR: pas de message'"));
  await ev("__refus=false; __sens.length=0; document.querySelector('[data-sens=auto]').click()"); await sleep(200);
  console.log('auto', await ev("__sens.join()==='libre' && " + reglage + "==='auto' ? 'ok' : 'ERR: ' + __sens.join()")); await ev("__game.ui.closeAll()");
  await ev("__game.action('about')"); await sleep(300); await voir('apropos'); await ev("__game.ui.closeAll()");
  await ev("__game.action('play')"); await sleep(300); await voir('parties');
  await ev("__game.showHub()"); await sleep(1200); await voir('hub');
  await ev("__game.action('hub-worlds')"); await sleep(300); await voir('mondes');
  await ev("__game.action('ency')"); await sleep(1200); await voir('encyclopedie'); await ev("__game.ui.closeAll()");
  await ev("__game.action('settings')"); await sleep(300); await voir('reglages'); await ev("__game.ui.closeAll()");
  await ev("__game.action('hub-adventure')"); await waitMode('play'); await settle(); await sleep(800);
  await ev("__game.ui.setPrompt && document.querySelector('#prompt').classList.add('show')"); await voir('jeu');
  for (const [act, nom] of [['pause', 'pause'], ['ma-mission', 'mission'], ['journal', 'journal'], ['map', 'carte'], ['inventory', 'besace']]) { await ev(`__game.action('${act}')`); await sleep(400); await voir(nom); await ev("__game.ui.closeAll()"); }
}
