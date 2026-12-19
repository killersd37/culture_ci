import { VERIF, ficheOf, registerArtifact } from '../data/c-fiches.js';
import { esc } from './20-core.js';
import { Game } from './92-game.js';
/* ---------- Démarrage ---------- */
(async () => {
  try {
    // Point d'extension documenté (README) : ajouter des objets au musée sans modifier le moteur
    window.GRIOTS = { registerArtifact, ficheOf, VERIF };
    const game = window.__game = new Game();
    await game.start();
  } catch (e) {
    console.error(e);
    const m = document.getElementById('loadmsg'); document.getElementById('scr-loading').classList.add('show');
    m.innerHTML = 'Impossible de démarrer le jeu : ' + esc(e.message || e) + '<br><small>Vérifie que ton navigateur prend en charge WebGL et que la connexion Internet permet de charger Three.js.</small>';
  }
})();
