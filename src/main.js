/* Point d'entrée du jeu (modules ES, assemblés par Vite).
   L'ordre des imports reproduit l'ordre d'exécution historique : configuration, données,
   moteur, puis jeu. Certains modules complètent les classes des précédents (95-v2, 97-atlas). */
import './js/10-config-data.js';
import './data/a-story.js';
import './data/b-quests.js';
import './data/c-fiches.js';
import './data/d-minigames.js';
import './data/f-aventures.js';
import './js/20-core.js';
import './js/25-sauvegarde.js';
import './js/30-world.js';
import './js/35-living.js';
import './js/40-systems.js';
import './js/50-minigames.js';
import './js/60-museum.js';
import './js/90-game.js';
import './js/92-game.js';
import './js/95-v2.js';
import './js/97-atlas.js';
import './js/98-ecran.js';
import './js/98-debut.js';
import './js/98-suite.js';
import './js/98-savoir.js';
import './js/98-ateliers.js';
import './js/98-aventures.js';
import './js/98-parcours.js';
import './js/98-vie.js';
import './js/98-chez-toi.js';
import './js/98-partage.js';
import './js/99-boot.js';
