# Le Voyage des Griots 3D
*À la découverte du patrimoine ivoirien* (version 2)

Jeu d'exploration éducatif en 3D pour navigateur, sur ordinateur et sur mobile. Le joueur, jeune initié, mène « La Quête de la Mémoire Ancestrale » à travers quatre aires culturelles de Côte d'Ivoire. Il écoute 12 griots, accomplit des missions, joue à quatre mini-jeux, rassemble 16 objets du patrimoine et visite le Musée des Griots.

## Lancer le jeu
Le jeu livré est **`dist/index.html`** : un seul fichier, Three.js compris. Il suffit de le double-cliquer (Chrome, Edge, Firefox ou Safari récents). Seules les polices viennent d'Internet ; sans connexion, le navigateur utilise des polices de secours.

- **Sur mobile** : héberger `dist/index.html` (GitHub Pages, Netlify…).
- **Portrait ou paysage** : le jeu suit le téléphone. Pour choisir : bouton « Tourner l'écran » (accueil, menu Pause) ou Paramètres → Général → Sens de l'écran (`src/js/98-ecran.js`). Le navigateur passe alors en plein écran ; sur iPhone, où le sens ne peut pas être bloqué, un message invite à tourner le téléphone.
- Le fichier `index.html` à la racine est la **source** du jeu : il ne s'ouvre pas en double-clic.

## Développer
Prérequis : Node.js 20 ou plus récent.
```
npm install        # une seule fois : installe Vite et Three.js
npm run dev        # serveur de développement avec rechargement : http://localhost:5173
npm run build      # produit dist/index.html
npm test           # build puis tous les scénarios de bout en bout (Chrome headless)
npm run test:e2e 03   # un seul scénario (filtre sur le nom)
```
Les tests utilisent Chrome installé sur la machine (variable `CHROME_PATH` pour un autre chemin). Journaux dans `tests/e2e/out/`, captures dans `tests/e2e/shots/`.

GitHub Actions (`.github/workflows/tests.yml`) lance aussi ces tests à chaque push et pull request. L'image d'aperçu des liens partagés est `public/partage.jpg` (1200×630).

## Commandes
| Action | Ordinateur | Mobile |
|---|---|---|
| Se déplacer | ZQSD / WASD / flèches, ou clic au sol | Joystick, ou toucher le sol |
| Courir / sauter | Maj / Espace | Bouton course |
| Interagir | E / Entrée, ou clic | Bouton main, ou toucher |
| Caméra | Glisser la souris, molette | Glisser un doigt, pincer |
| Journal / Besace / Carte | J / B / M | Boutons du HUD |
| Chemin doré | G | Bouton aux trois chevrons |
| Choix d'un dialogue ou d'un défi | 1 à 4 | Toucher le choix |
| Cinématique | Entrée : plan suivant · Échap : passer | Toucher le sous-titre · bouton « Passer » |
| Menu | Échap | Bouton ☰ |

## Navigation (alignée sur l'atlas visuel `design.png`)
Accueil → **Jouer** (emplacements) ou **Continuer** → **Menu principal** : Aventure, Choisir un monde, Musée des Griots, Journal des missions, Succès & Badges, Encyclopédie culturelle. Dans le jeu, « Menu principal » (pause) ramène à ce menu.

## Déroulement (version 2)
- **Prologue** : l'Ancien confie la quête. Toutes les cinématiques peuvent être passées.
- **Chapitres 1 à 4** : Akan, Gour, Mandé, Krou. Chaque chapitre a une cinématique d'arrivée, une mission principale (écouter les 3 griots, puis retrouver l'objet exceptionnel), des missions secondaires, de collection et de découverte, et une cinématique de conclusion.
- **Chapitre final, « La cérémonie de transmission »** : une fois les 16 objets réunis, l'Ancien ouvre une cérémonie de nuit avec les 12 griots. La partie peut ensuite continuer.
- **Journal des missions** (touche J) : catégories Principales, Secondaires, Collection, Découverte et Terminées, avec difficulté, objectifs, récompense et progression. Les objectifs sont suivis automatiquement ; le HUD indique la mission en cours et la distance jusqu'à l'objectif, avec un repère à l'écran.
- **Mini-jeux**, chacun à 3 niveaux, à rejouer à volonté :
  - le défi du balafon (mémoire musicale) ;
  - l'art de Korhogo (puzzle : recomposer une toile découpée, avec rotation au niveau avancé ; la variante « compléter la toile » reste jouable) ;
  - la mémoire des masques (choisir une réponse puis « Valider ») ;
  - l'atelier du tissage (choix des fils et tissage des bandes, avec temps et score).
- **Défis avant les objets** (`98-suite.js`, `src/donnees/defis.json`) : une question sur le récit du griot, ou une piste de trois éclats pour les 4 objets de mission. Une erreur ne coûte rien. Une flamme s'allume sur la place à chaque objet (décor inventé pour le jeu).
- **Voix enregistrées** : déposer les fichiers dans `public/voix` (voir son `LISEZMOI.md`).
- **Villages vivants** : habitants à leur poste, en conversation, qui saluent le joueur. Animaux, bâtiments visitables (le toit s'efface quand on entre), panneaux d'information. Cycle aube, jour, coucher de soleil et nuit, et météo (dégagé, nuageux, pluie), réglables.
- **Progression** : XP et 5 niveaux (Jeune initié → Gardien du patrimoine), 17 succès.
- **Musée des Griots** (menu principal) :
  - 6 salles avec vitrines ;
  - visionneuse 3D (rotation, zoom) et fiches structurées ;
  - onglets pour aller directement à une salle (Textiles, Masques, Instruments, Objets royaux, Sculptures, Archives) ;
  - archives « Les voix des anciens » : récits à réécouter, avec pause, reprise, passage et sous-titres.
- **Encyclopédie culturelle** : rubriques Instruments, Textiles & Tissages, Masques, Sculptures, Objets royaux, Architectures et Traditions orales, construites à partir des fiches et des panneaux du jeu. La rubrique Architectures signale qu'aucune fiche vérifiée n'existe encore.
- **Profil** : statistiques, temps de jeu et bouton « Personnaliser » (tenue).

## Sauvegardes
Trois emplacements dans le navigateur (`localStorage`), avec sauvegarde automatique. Depuis l'écran des emplacements, on peut **Continuer**, faire une **Nouvelle partie** ou **Effacer** (après confirmation). Les sauvegardes sont versionnées : une partie de la version 1 est convertie automatiquement dans l'emplacement 1.

**Exporter** enregistre une partie dans un fichier `.json` (aussi dans Paramètres → Sauvegarde). **Importer** la remet dans l'emplacement choisi, sur cet appareil ou un autre. Le contenu du fichier est vérifié : seuls les champs et identifiants connus du jeu sont repris (`src/js/25-sauvegarde.js`).

## Paramètres et accessibilité
Les paramètres sont rangés en rubriques : Général, Audio, Graphismes, Contrôles, Langue, Sauvegarde.
- Son : volumes (général, musique, effets, balafon, voix) et vitesse de la voix.
- Graphismes : qualité basse, moyenne ou haute. La végétation, les villageois visibles et les ombres changent ; un seul territoire est chargé à la fois.
- Lecture : taille du texte (3 niveaux), sous-titres toujours affichés, option pour passer les cinématiques déjà vues.
- Temps : moment de la journée (cycle ou heure fixe) et météo (variable ou fixe).
- Interface : langue (FR / EN pour l'interface ; les récits restent en français), tenue du personnage.

## Fiction et patrimoine
- **Fiction** : les griots, l'Ancien, les villageois, les dialogues, les missions et la cérémonie sont inventés. Ils sont signalés par l'étiquette « Fiction ». La cérémonie ne reproduit aucun rituel réel.
- **Patrimoine** : les fiches d'objets (Musée et Besace) séparent les champs de cette façon :
  - champs renseignés : nom, communauté, région, description, fonction, matériaux, technique, contexte ;
  - champs non renseignés, affichés « Non renseigné » plutôt que remplis par invention : nom local vérifié, date de vérification, validateur ;
  - un statut de vérification (vérifié, partiel, synthèse à faire valider, à vérifier).
- **Voix** : les récits sont lus par la synthèse vocale du navigateur, présentée comme telle. Ce ne sont pas des enregistrements de détenteurs de tradition. Sans voix disponible, le jeu passe aux sous-titres seuls.
- **Sources citées** dans les fiches concernées :
  - UNESCO, *Zaouli, musique et danse populaires des communautés gouro de Côte d'Ivoire*, inscrit en 2017 : https://ich.unesco.org/en/RL/zaouli-popular-music-and-dance-of-the-guro-communities-in-cte-divoire-01255 (décision 12.COM/11.B.8)
  - UNESCO, *Pratiques et expressions culturelles liées au balafon des communautés sénoufo du Mali, du Burkina Faso et de Côte d'Ivoire*, inscrit en 2012 : https://ich.unesco.org/fr/RL/les-pratiques-et-expressions-culturelles-liees-au-balafon-des-communautes-senoufo-du-mali-du-burkina-faso-et-de-cote-d-ivoire-00849 (décision 7.COM/11.21)
  - AIP (2023), sur l'inscription du savoir-faire du tissage du pagne : https://www.aip.ci/cote-divoire-aip-le-savoir-faire-traditionnel-lie-au-tissage-du-pagne-desormais-inscrit-sur-la-liste-du-patrimoine-culturel-immateriel-de-lhumanite-de-lunesco/
- Avant un usage pédagogique officiel, faire relire et compléter les fiches par des spécialistes : musées, chercheurs, porteurs de tradition.

## Structure du code
Le code est fait de **modules ES** : chaque fichier importe explicitement ce qu'il utilise et exporte ce qu'il partage. Vite les assemble au build.

| Fichier | Rôle |
|---|---|
| `index.html` | HTML et CSS de toutes les interfaces (entrée de Vite) |
| `src/main.js` | Point d'entrée : importe les modules dans l'ordre d'exécution |
| `src/js/10-config-data.js` | Configuration, mondes, griots, objets, textes d'interface |
| `src/data/a-story.js` | Scénario : cinématiques, zones, bâtiments, panneaux, habitants, questions, postes de mini-jeux |
| `src/data/b-quests.js` | Missions, niveaux, barème d'XP, succès |
| `src/data/c-fiches.js` | Fiches patrimoniales, sources, statuts de vérification, salles du musée |
| `src/data/d-minigames.js` | Contenu des mini-jeux (niveaux, motifs, masques, fils) |
| `src/js/20-core.js` | État et sauvegardes versionnées, audio, personnages |
| `src/js/25-sauvegarde.js` | Export et import d'une partie dans un fichier, avec vérification |
| `src/js/30-world.js` | Moteur 3D, terrain, décors, caméra |
| `src/js/35-living.js` | Villages vivants : habitants, animaux, intérieurs, jour et nuit |
| `src/js/40-systems.js` | Missions, succès, récompenses, narrateur (synthèse vocale), cinématiques |
| `src/js/50-minigames.js` | Les quatre mini-jeux |
| `src/js/60-museum.js` | Musée 3D et visionneuse d'objets |
| `src/js/90-game.js` · `92-game.js` · `95-v2.js` | Interface, boucle de jeu, écrans de la version 2 |
| `src/js/97-atlas.js` | Écrans de l'atlas : menu principal, journal par catégories, objectif et distance, encyclopédie, paramètres par rubriques, météo, puzzle de Korhogo, onglets du musée |
| `src/js/99-boot.js` | Démarrage |
| `tests/e2e/` | Banc de test Chrome (`cdp.mjs`), lanceur (`run.mjs`) et scénarios |
| `vite.config.js` | Build en fichier unique |

Règles pour garder le code modulaire :
- un fichier n'importe que des modules chargés **avant** lui dans `src/main.js` (pas de dépendance circulaire) ;
- une variable d'un autre module ne se réaffecte pas : son module propriétaire fournit une fonction (ex. `setTimePalette`) ;
- un module chargé plus tard s'enregistre dans un registre du module précédent (ex. `MG_CLASSES.KorhogoPuzzle`).

### Ajouter un objet au musée, sans toucher au moteur
Dans `src/data/c-fiches.js` (ou depuis un autre script, via `window.GRIOTS.registerArtifact`), appeler `registerArtifact` :
```js
registerArtifact({
  id: 'mon-objet', name: "Nom de l'objet", room: 'sculptures',   // salle : textiles, masques, instruments, archives, ceremonie, sculptures
  text: 'Description…', origin: '…', func: 'Fonction…', imp: 'Importance…',
  community: '…', region: '…', context: '…', materials: '…', technique: '…', iconography: '…',
  localName: null, verifiedOn: null, validator: null,   // inconnus : laisser vides
  status: 'a-verifier',            // verifie | partiel | synthese | a-verifier
  sources: [{ label: '…', url: 'https://…' }],
});
```
Ne pas remplir un champ inconnu : il s'affichera « Non renseigné ». L'objet apparaît dans une vitrine de sa salle. Sans modèle 3D dédié, un modèle de remplacement est affiché.

### Ajouter une mission
Ajouter une entrée à `QUESTS` dans `src/data/b-quests.js` : `id`, `cat` (main, side, collection, discovery), `world`, `giver`, `diff`, `title`, `desc` et `objectives`. Types d'objectifs : `listen` (griot), `collect` (objet), `visit` (lieu), `talk`, `find`, `fiche`, `minigame`, `answer`, `chapter`, `ceremony`. Le suivi est automatique.

## Crédits et licences
- [Three.js](https://threejs.org) : licence MIT.
- Polices [Lilita One](https://fonts.google.com/specimen/Lilita+One) et [Nunito](https://fonts.google.com/specimen/Nunito) : SIL Open Font License.
- Graphismes et sons procéduraux, créés pour ce projet. Voix : synthèse vocale du navigateur.
