// Téléphone debout et couché, deuxième partie : dialogue, mini-jeux, fin, musée
import { preparer } from '../orientation.mjs';
export default async function (t) {
  const { ev, sleep, waitMode, settle, voir } = await preparer(t);
  await ev("__game.action('hub-adventure')"); await waitMode('play'); await settle(); await sleep(600);
  await ev("__game.openDialog(__game.world.interactables ? __game.world.interactables.find(r=>r.kind==='griot') : __game.world.recs.find(r=>r.kind==='griot'))"); await sleep(1500); console.log('dialogue', await ev("__game.ui.top()")); await voir('dialogue'); await ev("__game.closeDialog()"); await settle();
  for (const mg of ['weaving', 'balafon', 'masks', 'korhogo']) { await ev(`__game.mg.open('${mg}')`); await sleep(300); await voir('regle-' + mg); await ev("__game.action('mg-start')"); await sleep(900); await voir(mg); await ev("__game.mg.close()"); await settle(); }
  await ev("__game.showEnd()"); await sleep(500); await voir('fin'); await ev("__game.ui.closeAll()");
  await ev("__game.action('museum')"); await waitMode('play'); await settle(); await voir('musee');
}
