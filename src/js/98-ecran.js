import { $, $$ } from './20-core.js';
import { IS_TOUCH } from './10-config-data.js';
import { UI } from './90-game.js';
import { Game } from './92-game.js';
/* =====================================================================
   SENS DE L'ÉCRAN (téléphones) — automatique, debout ou couché.
   Les navigateurs ne bloquent le sens qu'en plein écran, après un appui.
   Là où c'est impossible (iPhone, navigateur intégré à une application),
   un message invite à tourner le téléphone.
   ===================================================================== */
const SENS = { portrait: 'portrait', paysage: 'landscape' };
const couche = () => window.innerWidth > window.innerHeight;
const pleinEcran = () => document.fullscreenElement || document.webkitFullscreenElement;
export const Ecran = {
  /** Applique un sens ; renvoie vrai si le navigateur l'a accepté */
  async appliquer(sens) {
    const o = window.screen.orientation, d = document.documentElement;
    if (!SENS[sens]) { try { o && o.unlock && o.unlock(); } catch { } if (pleinEcran()) { try { await document.exitFullscreen(); } catch { } } return true; }
    if (!o || !o.lock) return false;
    const deja = pleinEcran();
    try { if (!deja && d.requestFullscreen) await d.requestFullscreen({ navigationUI: 'hide' }); await o.lock(SENS[sens]); return true; }
    catch { if (!deja && pleinEcran()) { try { await document.exitFullscreen(); } catch { } } return false; }
  },
};
Object.assign(Game.prototype, {
  async choisirSens(sens) {
    const S = this.state; S.settings.ecran = sens; S.save(); this.ui.majSens();
    const ok = await Ecran.appliquer(sens);
    if (!ok && couche() !== (sens === 'paysage')) this.ui.toast(this.ui.t(sens === 'paysage' ? 'tournePaysage' : 'tournePortrait'));
  },
  /** Le plein écran se perd à chaque rechargement : le choix est repris au premier appui sur Jouer, Continuer ou Aventure */
  reprendreSens() { const s = this.state.settings.ecran; if (IS_TOUCH && SENS[s] && !pleinEcran()) Ecran.appliquer(s); },
});
UI.prototype.majSens = function () { const s = this.S.settings.ecran || 'auto'; $$('[data-act=sens]').forEach(b => { b.classList.toggle('on', b.dataset.sens === s); b.setAttribute('aria-pressed', b.dataset.sens === s); }); };
const settingsBase = UI.prototype.renderSettings;
UI.prototype.renderSettings = function (...a) {
  settingsBase.apply(this, a); if (!IS_TOUCH || (this.setCat || 'general') !== 'general') return;
  const h = $('#scr-settings .set-pane h3'); if (!h) return;
  h.insertAdjacentHTML('afterend', `<div class="row sens"><label>${this.t('sensEcran')}</label><div class="mg-modes sens-choix">${['auto', 'portrait', 'paysage'].map(s => `<button data-act="sens" data-sens="${s}">${this.t('sens_' + s)}</button>`).join('')}</div></div>`);
  this.majSens();
};
const actionBase = Game.prototype.action;
Game.prototype.action = function (act, el) {
  if (act === 'sens') return this.choisirSens(el.dataset.sens);
  if (act === 'tourner') { if (this.ui.top() === 'pause') this.ui.closeOverlay('pause'); return this.choisirSens(couche() ? 'portrait' : 'paysage'); }
  if (['play', 'continue', 'hub-adventure', 'explore'].includes(act)) this.reprendreSens();
  return actionBase.call(this, act, el);
};
