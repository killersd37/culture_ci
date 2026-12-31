/* =====================================================================
   LE VOYAGE DES GRIOTS 3D — À la découverte du patrimoine ivoirien
   Fichier unique : HTML + CSS + JavaScript (Three.js r170 via CDN)
   Sections :
    1. Configuration générale        10. Interactions
    2. Initialisation Three.js       11. Gestion des Griots
    3. Gestion de la scène           12. Gestion des objets
    4. Gestion des lumières          13. Inventaire
    5. Création des environnements   14. Interface utilisateur
    6. Gestion des personnages       15. Audio
    7. Animations                    16. Sauvegarde
    8. Gestion de la caméra          17. Gestion des événements
    9. Déplacements                  18. Boucle de rendu
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* =====================================================================
   1. CONFIGURATION GÉNÉRALE
   ===================================================================== */
const PALETTE = { sand: 0xF9F5EB, ebony: 0x1E1610, terra: 0xB84A27, gold: 0xD49A2A, forest: 0x234E36 };

export const CONFIG = {
  saveKey: 'griots3d.save.v1',
  worldRadius: 50,          // rayon jouable
  walkSpeed: 4.2,
  runSpeed: 7.8,
  jumpSpeed: 6.0,
  gravity: 18,
  playerRadius: 0.38,
  interactDist: 2.9,
  xpPerLevel: 100,
  xpGriot: 40,
  xpObject: 60,
  waterY: -0.55,
  camera: { dist: 8.5, minDist: 3.5, maxDist: 15, pitch: 0.5, minPitch: 0.12, maxPitch: 1.2, fov: 55 },
  quality: {
    low:    { pr: 1,   shadows: false, shadowSize: 0,    grass: 260,  treeMul: 0.5,  villagers: 2, aa: false },
    medium: { pr: 1.5, shadows: true,  shadowSize: 1024, grass: 900,  treeMul: 0.8,  villagers: 4, aa: true },
    high:   { pr: 2,   shadows: true,  shadowSize: 2048, grass: 1800, treeMul: 1.0,  villagers: 6, aa: true },
  },
};

export const IS_TOUCH = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches;

export function defaultQuality() {
  const cores = navigator.hardwareConcurrency || 4;
  if (IS_TOUCH) return cores >= 6 ? 'medium' : 'low';
  return cores >= 4 ? 'high' : 'medium';
}

/* ---------------------------------------------------------------------
   Données culturelles : 4 mondes · 12 Griots · 16 objets
   Règles éditoriales : formulations prudentes, pas d'attribution sans
   source ; les termes incertains sont signalés dans le texte.
   --------------------------------------------------------------------- */
export const WORLDS = [
  /* ============================ MONDE 1 ============================ */
  {
    id: 'akan', name: 'Royaume Akan', region: 'Centre & Est', emblem: '👑',
    short: 'Palais royaux, cours cérémonielles, or et tissages de Kita.',
    peoples: 'Baoulé, Agni, Abron et d’autres peuples akan',
    desc: "Au centre et à l'est de la Côte d'Ivoire, les sociétés akan se sont organisées en royaumes et chefferies, autour de cours royales, d'insignes de pouvoir et d'une riche culture de l'or et du tissage.",
    env: {
      skyTop: 0x3f86d6, skyHorizon: 0xf3d6a0, skyBottom: 0xb5835a, fog: 0xe9cf9e, fogDensity: 0.0105,
      sun: 0xffe0b0, sunInt: 2.9, sunElev: 0.75, sunAz: 0.9, hemiSky: 0xcfe3ff, hemiGround: 0x8a5a32, hemiInt: 1.15,
      ground: 0xb7743d, ground2: 0x8f8a3c, path: 0xc0582a, grass: [0x7d8f2f, 0xa59b3a, 0x5f7a2a], exposure: 1.0,
      terrainAmp: 0.7, music: { root: 196, tempo: 104, scale: [0, 2, 4, 7, 9] }, ambience: 'village',
    },
    spawn: [0, 34], spawnFacing: Math.PI,
    paths: [
      [[0, 46], [0, 20], [0, -10]],
      [[0, 12], [-12, 8], [-22, 2], [-27, -3]],
      [[0, 8], [10, 3], [19, 0], [24, 3]],
      [[-22, 2], [-25, -10], [-24.6, -19]],
      [[0, 26], [14, 24], [22, 18]],
    ],
    rivers: [], bridges: [],
    flat: [[0, -24, 20], [0, 28, 12], [-30, -19, 7]],
    griots: [
      { id: 'nanan', name: 'Nanan Kouassi Yao', role: 'Sage de la cour royale', personality: 'Solennel et bienveillant',
        pos: [-4.5, -8], face: 0, unlocks: 'bia', look: { robe: 'kita', hat: 'crown', beard: true, staff: 'gold', skin: 0x5a3220 },
        pages: [
          "Akwaba, jeune initié ! Bienvenue dans le royaume. « Akwaba » signifie « bienvenue » : chez les peuples akan, l'accueil est la première des politesses.",
          "Les Akan de Côte d'Ivoire — Baoulé, Agni, Abron et bien d'autres — vivent surtout au centre et à l'est du pays. Leurs royaumes et chefferies s'organisent autour d'une cour, d'un chef et de ses conseillers.",
          "Regarde ce palais. Ici, l'autorité ne repose pas d'abord sur un trône, mais sur un tabouret sculpté dans une seule pièce de bois.",
        ],
        reveal: "Dans de nombreuses sociétés akan, le tabouret est lié à la personne qui l'utilise. Certains tabourets de chefs défunts sont conservés et honorés : ils relient les vivants à leurs ancêtres. Le Tabouret Royal t'attend dans la cour du palais, sous le parasol.",
        again: [
          "Le tabouret repose sous le parasol royal, dans la cour. Les grands parasols de cérémonie accompagnent les chefs akan lors des sorties officielles.",
          "Écoute aussi les autres sages du royaume : chacun garde une part du savoir.",
        ] },
      { id: 'amenan', name: 'Mère Amenan Akissi', role: 'Gardienne des tissages', personality: 'Joyeuse et minutieuse',
        pos: [-20, 5.5], face: 0.6, unlocks: 'kita', look: { robe: 'kita2', hat: 'headwrap', female: true, staff: 'wood', skin: 0x6b3a22 },
        pages: [
          "Ah, te voilà ! Approche, regarde ce métier à tisser. Il est étroit, n'est-ce pas ? On y tisse de longues bandes de tissu, à peine plus larges que la main.",
          "Ensuite, on coud les bandes côte à côte. C'est ainsi qu'est fait le kita, notre tissu de prestige. Il est apparenté au kente que tissent les Akan du Ghana.",
          "Les motifs et les assemblages de couleurs portent souvent des noms. Un tisserand expérimenté compose son pagne fil après fil, selon l'occasion ou la personne qui le portera.",
        ],
        reveal: "Le kita se porte lors des fêtes, des grandes cérémonies et des intronisations. On le conserve précieusement, et il peut se transmettre. Un Pagne Kita Royal est exposé près de mon atelier : va le découvrir.",
        again: [
          "Observe les bandes du kita : chacune a été tissée séparément avant d'être assemblée aux autres.",
          "La patience du tisserand se lit dans chaque fil.",
        ] },
      { id: 'kouadio', name: 'Kouadio Anoh', role: 'Porte-parole du roi', personality: 'Éloquent et malicieux',
        pos: [17, 1.5], face: -1.2, unlocks: 'okyeame', look: { robe: 'stripes:0xf2efe6:0x1E1610', hat: 'kufi', hatColor: 0xD49A2A, beard: true, staff: 'okyeame', skin: 0x4e2b18 },
        pages: [
          "Silence… écoute bien. Dans une cour akan, on ne s'adresse pas directement au roi, et le roi ne parle pas toujours lui-même au public.",
          "C'est le rôle du porte-parole : il reçoit la parole, la met en forme et la transmet. En langue twi, on appelle cette fonction « okyeame ».",
          "Un bon porte-parole connaît l'histoire, les usages et surtout les proverbes. Une parole bien choisie peut apaiser un conflit.",
        ],
        reveal: "Ma canne est l'insigne de ma fonction. Son sommet sculpté, souvent recouvert de feuille d'or, illustre un proverbe ou une idée de sagesse. Une Canne de Linguiste repose sur la place cérémonielle, près du grand arbre.",
        again: [
          "Quand le porte-parole lève sa canne, chacun comprend qu'il parle au nom de la cour.",
          "La sculpture au sommet de la canne se « lit » comme on écoute un proverbe.",
        ] },
    ],
    mission: { object: 'dja', text: "Les trois sages ont parlé. Le dja, trésor familial, s'est révélé dans la maison du trésor, à gauche du palais." },
    objects: [
      { id: 'kita', name: 'Pagne Kita Royal', sub: 'Tissu de prestige tissé en bandes', pos: [-25.5, -1], model: 'kita',
        origin: "Aire culturelle akan, au centre et à l'est de la Côte d'Ivoire. Ce tissage est apparenté au kente des Akan du Ghana.",
        func: "Pagne de cérémonie porté lors des fêtes, des intronisations et des grands événements.",
        imp: "Ses couleurs et ses motifs, qui portent souvent des noms, peuvent exprimer le rang, l'occasion ou un message. C'est un tissu de prestige, conservé et parfois transmis.",
        text: "Le kita est tissé sur un métier étroit, en longues bandes ensuite cousues côte à côte. L'apprentissage est long : le tisserand compose les motifs fil après fil." },
      { id: 'dja', name: "Poids à peser l'or (Dja)", sub: 'Le trésor familial des Akan', pos: [-31.2, -17.6], model: 'dja',
        origin: "Aire culturelle akan (Baoulé, Agni, Abron…).",
        func: "Peser la poudre d'or, utilisée autrefois dans les échanges, à l'aide d'une petite balance à fléau et de poids en laiton.",
        imp: "Les poids, coulés à la cire perdue, représentent des formes géométriques, des animaux, des objets ou des scènes associées à des proverbes. Le dja — l'ensemble des poids, balances, cuillères et boîtes rangés dans un sac — constituait un bien familial transmis de génération en génération.",
        text: "Avant la monnaie moderne, l'or circulait en poudre. Aujourd'hui, ces petits poids sont conservés dans les familles et les musées comme témoins d'un savoir-faire de fonderie remarquable." },
      { id: 'bia', name: 'Tabouret Royal (Bia)', sub: "Siège de l'autorité et de la mémoire", pos: [0, -21], model: 'bia',
        origin: "Aire culturelle akan.",
        func: "Siège sculpté dans une seule pièce de bois, utilisé par les chefs et les rois, et symbole de leur charge.",
        imp: "Dans de nombreuses sociétés akan, le tabouret est associé à la personne qui l'utilise et à l'autorité qu'elle exerce. Certains tabourets de chefs défunts sont conservés et honorés en mémoire des ancêtres.",
        text: "On reconnaît le tabouret akan à son assise incurvée, posée sur un support central entouré de colonnettes, le tout reposant sur une base rectangulaire. La forme du support peut varier et porter une signification." },
      { id: 'okyeame', name: 'Canne de Linguiste (Okyeame)', sub: 'Le bâton du porte-parole royal', pos: [22, 5.5], model: 'okyeame',
        origin: "Cours royales akan. « Okyeame » est le nom de cette fonction en twi, une langue akan.",
        func: "Insigne du porte-parole du roi, qui transmet et met en forme la parole royale lors des audiences et des cérémonies.",
        imp: "Le sommet de la canne porte souvent une sculpture recouverte de feuille d'or, qui illustre un proverbe ou une idée de sagesse.",
        text: "Le porte-parole doit maîtriser l'art oratoire, les proverbes et l'histoire de la communauté. Sa canne est le signe visible de sa fonction." },
    ],
  },

  /* ============================ MONDE 2 ============================ */
  {
    id: 'gour', name: 'Terres Gour', region: 'Nord', emblem: '🎭',
    short: 'Savane, bois sacrés, sculpteurs et toiles peintes de Korhogo.',
    peoples: 'Sénoufo, ainsi que d’autres peuples de langues gour (Lobi, Koulango…)',
    desc: "Au nord, dans la savane, vivent notamment les Sénoufo, de langues gour (voltaïques), dans la région de Korhogo. Bois sacrés, sculpteurs et peintres de toiles font la renommée de la région.",
    env: {
      skyTop: 0x4f8fd0, skyHorizon: 0xf2dcb0, skyBottom: 0xc0884f, fog: 0xead3a4, fogDensity: 0.0095,
      sun: 0xfff0c8, sunInt: 3.2, sunElev: 0.95, sunAz: -0.6, hemiSky: 0xdfeaff, hemiGround: 0x9a5a2a, hemiInt: 1.2,
      ground: 0xc07a3c, ground2: 0xb39a52, path: 0xa8451f, grass: [0xb7a24a, 0xc9b45c, 0x8d8a3a], exposure: 1.0,
      terrainAmp: 0.5, music: { root: 174.6, tempo: 96, scale: [0, 3, 5, 7, 10] }, ambience: 'savanna',
    },
    spawn: [0, 36], spawnFacing: Math.PI,
    paths: [
      [[0, 46], [0, 22], [0, 6], [-4, -6], [-14, -12]],
      [[0, 8], [12, 9], [20, 10], [25, 8], [26, 10.6]],
      [[-4, -6], [8, -14], [16, -18], [21, -19]],
      [[0, 18], [-10, 20], [-19, 21]],
    ],
    rivers: [], bridges: [],
    flat: [[0, 8, 12], [-27, -22, 12], [26, 14.5, 7]],
    sacredGrove: [-27, -22, 10],
    griots: [
      { id: 'silue', name: 'Vieux Silué Nambongo', role: 'Ancien gardien du bois sacré', personality: 'Grave et mesuré',
        pos: [-16, -11], face: 1.8, unlocks: 'kpeliye', look: { robe: 'stripes:0xf3efe2:0x2a2018', hat: 'kufi', hatColor: 0x7a4a22, beard: true, staff: 'wood', skin: 0x4a2a18 },
        pages: [
          "Doucement, jeune initié. Derrière moi commence le bois sacré. C'est un lieu protégé : on n'y entre pas sans y avoir été invité.",
          "Chez les Sénoufo, le Poro est une institution d'initiation. Pendant de longues années, les jeunes hommes y apprennent les règles de la vie en société, le respect des anciens et l'histoire de la communauté.",
          "Une partie de ce savoir ne se transmet qu'aux initiés. Je ne te dirai donc pas tout — et ce silence, lui aussi, est un enseignement.",
        ],
        reveal: "Des masques comme le kpeliyé apparaissent lors de certaines cérémonies, notamment funéraires. Son visage fin, encadré de « jambes » et de cornes, est l'œuvre de nos sculpteurs. Un Masque Kpeliyé est exposé près de ma case, hors du bois sacré.",
        again: [
          "Le bois sacré n'est pas un lieu de promenade : respecte sa limite.",
          "Un masque ne se comprend pas seul : il vit avec la danse, la musique et la cérémonie.",
        ] },
      { id: 'sie', name: 'Maître Coulibaly Sié', role: 'Peintre de toiles de Korhogo', personality: 'Rêveur et passionné',
        pos: [19, 6], face: -0.6, unlocks: 'korhogo', look: { robe: 'korhogo', hat: 'kufi', hatColor: 0xe9dcc0, beard: true, staff: 'none', skin: 0x55301c },
        pages: [
          "Bienvenue dans mon atelier ! Regarde ces toiles qui sèchent au soleil. Elles sont tissées en coton, bande par bande, puis cousues.",
          "Ensuite vient la peinture. Nos pigments sont préparés avec de la boue fermentée et des décoctions de feuilles et d'écorces. Avec le temps et le soleil, la couleur se fixe.",
          "Je peins des animaux, des masques, des danseurs… Le village de Fakaha, près de Korhogo, est réputé pour ses peintres.",
        ],
        reveal: "La toile de Korhogo raconte l'univers sénoufo en images. Elle est aujourd'hui connue bien au-delà de la Côte d'Ivoire. Une Toile peinte t'attend près de mon atelier.",
        again: [
          "Un peintre expérimenté trace ses motifs d'une main sûre, souvent sans esquisse.",
          "Les animaux peints sont nombreux : oiseaux, poissons, tortues, crocodiles… chacun peut porter une idée.",
        ] },
      { id: 'yeo', name: 'Vieux Yéo Kolo', role: 'Sculpteur', personality: 'Taiseux et précis',
        pos: [15, -15], face: -2.2, unlocks: 'deble', look: { robe: 'plain:0x8a6a44', hat: 'none', beard: true, staff: 'none', skin: 0x4a2a18 },
        pages: [
          "Hm. Tu entends ce bruit ? C'est l'herminette qui taille le bois. Chez les Sénoufo, les sculpteurs forment des groupes spécialisés, comme les Kulebele.",
          "Nous sculptons des masques, des portes, des sièges et de grandes statues. Le bois doit être choisi avec soin, puis travaillé longtemps.",
          "Le déblé est l'une de ces grandes statues. Sa base est lourde, car il ne reste pas immobile.",
        ],
        reveal: "Lors de certaines cérémonies du Poro, notamment funéraires, les initiés tiennent le déblé et frappent le sol en rythme avec sa base. Selon les descriptions, ces coups sont associés à l'appel des ancêtres et à la fertilité de la terre. Une Statue Déblé se trouve près de mon atelier.",
        again: [
          "Regarde la base du déblé : elle est faite pour frapper la terre.",
          "Un sculpteur apprend longtemps auprès des anciens avant de tailler seul.",
        ] },
    ],
    mission: { object: 'porte', text: "Les trois sages ont parlé. Une porte sculptée s'est révélée parmi les greniers, au sud-ouest du village." },
    objects: [
      { id: 'korhogo', name: 'Toile peinte de Korhogo', sub: 'Des récits peints sur coton', pos: [25.5, 4], model: 'korhogo',
        origin: "Pays sénoufo, région de Korhogo (notamment le village de Fakaha).",
        func: "Toile de coton tissée à la main puis peinte. Selon les sources, les premières toiles peintes servaient à des vêtements portés lors de cérémonies ; elles sont aujourd'hui aussi une forme d'art reconnue.",
        imp: "Les pigments sont préparés à partir de boue fermentée et de décoctions de feuilles et d'écorces. Les motifs — animaux, masques, danseurs — puisent dans l'univers et les croyances sénoufo.",
        text: "La toile est faite de bandes de coton tissées puis cousues. Le peintre trace ses motifs au pinceau ou à la lame, souvent sans esquisse." },
      { id: 'kpeliye', name: 'Masque Kpeliyé', sub: 'Un visage de la sculpture sénoufo', pos: [-12, -14.5], model: 'kpeliye',
        origin: "Pays sénoufo, nord de la Côte d'Ivoire.",
        func: "Masque facial porté avec un costume lors de certaines cérémonies, notamment funéraires, en lien avec les institutions initiatiques.",
        imp: "Son visage fin est encadré de projections latérales, souvent appelées « jambes », et surmonté de cornes ou de motifs. Il associe des éléments humains et animaux.",
        text: "Un masque prend vie dans la danse, avec son costume, sa musique et son contexte rituel. Une partie de sa signification reste réservée aux initiés." },
      { id: 'deble', name: 'Statue Déblé', sub: 'La statue qui bat la terre', pos: [20.5, -15.5], model: 'deble',
        origin: "Pays sénoufo ; liée au Poro, institution initiatique masculine.",
        func: "Grande statue tenue par des initiés qui frappent le sol en rythme avec sa base, lors de certaines cérémonies, notamment funéraires.",
        imp: "Selon les descriptions, ces coups rythmés sont associés à l'appel des ancêtres et à la fertilité de la terre. Le déblé compte parmi les sculptures sénoufo les plus célèbres.",
        text: "Le déblé représente le plus souvent une figure féminine stylisée, posée sur une base massive. Il est sculpté par des artisans spécialisés, comme les Kulebele." },
      { id: 'porte', name: 'Porte sculptée de grenier', sub: 'Gardienne des récoltes', pos: [-17, 22], model: 'porte',
        origin: "Pays sénoufo.",
        func: "Porte de grenier ou de sanctuaire, sculptée en relief, qui protège les réserves et les lieux importants.",
        imp: "Beaucoup de ces portes présentent un motif central circulaire entouré d'animaux — crocodiles, tortues, oiseaux, serpents — et de personnages, qui renvoient à l'univers symbolique sénoufo.",
        text: "Dans une société agricole, le grenier conserve la nourriture de la famille. Sa porte sculptée était à la fois un objet utile et une œuvre." },
    ],
  },

  /* ============================ MONDE 3 ============================ */
  {
    id: 'mande', name: 'Vallées Mandé', region: 'Nord-Ouest & Centre-Ouest', emblem: '🪘',
    short: 'Montagnes, vallées verdoyantes, griots, masques et balafons.',
    peoples: 'Malinké, Dioula, Dan (Yacouba), Toura, Gouro et d’autres peuples mandé',
    desc: "Au nord-ouest et au centre-ouest, entre montagnes et vallées, vivent des peuples de langues mandé : Malinké et Dioula au nord-ouest ; Dan (Yacouba), Toura, Gouro et d'autres plus au sud.",
    env: {
      skyTop: 0x2f7fd0, skyHorizon: 0xd8ead2, skyBottom: 0x5b7a3a, fog: 0xc9dcc0, fogDensity: 0.0085,
      sun: 0xfff2d0, sunInt: 2.8, sunElev: 0.85, sunAz: 2.2, hemiSky: 0xd0e6ff, hemiGround: 0x4a5a2a, hemiInt: 1.25,
      ground: 0x5f8a34, ground2: 0x7b9a3a, path: 0xa9572a, grass: [0x4f8a2a, 0x6ea53a, 0x3c7424], exposure: 1.0,
      terrainAmp: 1.1, music: { root: 220, tempo: 112, scale: [0, 2, 4, 7, 9] }, ambience: 'valley',
    },
    spawn: [2, 16], spawnFacing: Math.PI,
    paths: [
      [[0, 22], [0, 6], [-2, -4]],
      [[0, 4], [-10, -8], [-20, -18], [-25, -22]],
      [[0, 2], [12, -2], [22, -6], [27, -10]],
      [[0, 6], [0, 30], [0, 36], [-4, 39], [-9, 41]],
      [[-10, -8], [-9, -15], [-9, -21.6]],
    ],
    rivers: [{ pts: [[-90, 24], [-50, 22], [-24, 31], [-8, 31], [8, 31], [26, 30], [50, 37], [90, 33]], w: 3.3 }],
    bridges: [{ x: 0, z: 31, len: 10.5, w: 2.6, axis: 'z' }],
    flat: [[0, 2, 12], [-26, -24, 8], [26, -8, 9], [-9, -25, 7]],
    mountains: true,
    griots: [
      { id: 'diabate', name: 'Djéli Mamadou Diabaté', role: 'Griot (djéli) malinké', personality: 'Chaleureux et musicien',
        pos: [-4, 1], face: 0.8, unlocks: 'balafon', look: { robe: 'indigo', hat: 'kufi', hatColor: 0xF9F5EB, beard: true, staff: 'none', skin: 0x3e2414 },
        pages: [
          "Ah, jeune initié ! Assieds-toi à l'ombre de l'arbre. Chez les Malinké, je suis un djéli — ce que l'on appelle en français un griot.",
          "Le djéli est un gardien de la mémoire. Il connaît les généalogies des familles, chante l'histoire, anime les cérémonies et conseille. Ce savoir se transmet de génération en génération, dans les familles de griots.",
          "Notre récit le plus célèbre est celui de Soundiata Keïta, fondateur de l'empire du Mali au XIIIe siècle, et de son griot Balla Fasséké.",
        ],
        reveal: "La tradition raconte que Balla Fasséké joua du balafon du roi Soumaoro Kanté, le Sosso Bala, aujourd'hui encore conservé en Guinée. Depuis des siècles, le balafon accompagne la parole des griots. Va voir celui qui repose près de l'arbre !",
        again: [
          "Un griot ne raconte pas seulement le passé : il relie les familles entre elles.",
          "Le balafon a une voix à la fois douce et vive. Écoute bien ses cinq notes.",
        ] },
      { id: 'gueu', name: 'Vieux Gueu Tia', role: 'Gardien des masques dan', personality: 'Mystérieux et bienveillant',
        pos: [-22, -19.5], face: 0.9, unlocks: 'dan', look: { robe: 'stripes:0x2a3a6a:0xe9dcc0', hat: 'kufi', hatColor: 0x8a2a1a, beard: true, staff: 'wood', skin: 0x3e2414 },
        pages: [
          "Tu as marché vers la montagne… Ici, dans le pays dan, autour de Man, les montagnes veillent sur les villages.",
          "Chez nous, le mot « glé » ne désigne pas seulement un objet de bois. Il désigne l'esprit qui se manifeste à travers le masque, son costume et sa danse.",
          "Il y a des masques qui jugent et apaisent les conflits, des masques qui chantent, d'autres qui courent, d'autres encore qui dansent perchés sur de hautes échasses.",
        ],
        reveal: "Beaucoup de nos masques ont un visage ovale et lisse, aux yeux étroits ou ronds. Chacun a son nom, son caractère et son rang. Un Masque Dan repose près de la case des masques, au pied de la montagne.",
        again: [
          "Un masque n'est jamais séparé de son contexte : il appartient à la communauté.",
          "Les masques échassiers de la région de Man sont célèbres pour leurs danses spectaculaires.",
        ] },
      { id: 'tralou', name: 'Mère Tra Lou Irié', role: 'Mémoire du Zaouli (Gouro)', personality: 'Vive et rieuse',
        pos: [21, -3.5], face: -1.4, unlocks: 'zaouli', look: { robe: 'stripes:0xD49A2A:0xB84A27', hat: 'headwrap', hatColor: 0x234E36, female: true, staff: 'none', skin: 0x4a2a18 },
        pages: [
          "Tu entends les tambours ? Chez les Gouro, au centre-ouest, rien ne vaut une sortie du Zaouli !",
          "Le danseur masqué bouge les jambes si vite qu'on a du mal à suivre ses pas. Tambours et flûtes l'accompagnent, et tout le village vient regarder.",
          "On raconte que ce masque porte le nom d'une jeune fille, Djela Lou Zaouli, dont la beauté inspira sa création. Le Zaouli célèbre la beauté féminine.",
        ],
        reveal: "Depuis 2017, le Zaouli, musique et danse populaires des communautés gouro, est inscrit par l'UNESCO sur la Liste représentative du patrimoine culturel immatériel de l'humanité. Un Masque Zaouli t'attend sur la place de danse !",
        again: [
          "Le Zaouli associe un visage à une coiffe pleine de couleurs et de formes animales.",
          "Danse, musique et masque forment un tout : c'est cela, le patrimoine immatériel.",
        ] },
    ],
    mission: { object: 'boubou', text: "Les trois sages ont parlé. Un boubou indigo s'est révélé chez les tisserands, de l'autre côté de la rivière." },
    objects: [
      { id: 'zaouli', name: 'Masque Zaouli', sub: 'La danse de la beauté gouro', pos: [27, -10], model: 'zaouli',
        origin: "Peuple gouro, centre-ouest de la Côte d'Ivoire (régions de Bouaflé, Zuénoula…).",
        func: "Masque porté par un danseur lors de fêtes, accompagné de tambours et de flûtes ; la danse se distingue par un jeu de jambes très rapide.",
        imp: "Le Zaouli, musique et danse populaires des communautés gouro, est inscrit depuis 2017 sur la Liste représentative du patrimoine culturel immatériel de l'humanité (UNESCO). Il célèbre la beauté féminine.",
        text: "Selon la tradition, le masque porte le nom de Djela Lou Zaouli, une jeune fille dont la beauté inspira sa création. Il associe un visage stylisé à une coiffe ornée de formes animales et de couleurs vives." },
      { id: 'balafon', name: 'Balafon pentatonique', sub: 'Le xylophone aux calebasses', pos: [3, -3], model: 'balafon',
        origin: "Joué notamment dans les aires mandé (Malinké…) et sénoufo, au nord et à l'ouest de la Côte d'Ivoire.",
        func: "Instrument de musique : des lames de bois frappées avec des mailloches, amplifiées par des calebasses placées dessous.",
        imp: "La tradition orale mandé associe le balafon à l'époque de Soundiata Keïta (XIIIe siècle). Les pratiques liées au balafon des communautés sénoufo du Mali, du Burkina Faso et de la Côte d'Ivoire sont inscrites au patrimoine culturel immatériel de l'UNESCO.",
        text: "De nombreux balafons sont accordés sur des gammes de cinq notes, dites pentatoniques. Une fine membrane posée sur les calebasses produit souvent un léger bourdonnement caractéristique." },
      { id: 'dan', name: 'Masque Dan (Glé)', sub: "Quand l'esprit prend un visage", pos: [-28, -21.5], model: 'dan',
        origin: "Peuple dan (ou yacouba), région de Man, ouest de la Côte d'Ivoire.",
        func: "Les masques dan ont des rôles variés : certains jugent et règlent les conflits, d'autres chantent, divertissent ou courent lors de compétitions.",
        imp: "En langue dan, le terme « glé » (ou « gle ») désigne l'esprit qui se manifeste à travers le masque et son costume. Beaucoup de masques dan ont un visage ovale et lisse, aux yeux étroits ou circulaires.",
        text: "La région de Man est aussi connue pour ses masques échassiers. Chaque masque a son nom, son caractère et son rang." },
      { id: 'boubou', name: "Boubou tissé à l'indigo", sub: 'Le bleu profond des tisserands', pos: [-7, 41], model: 'boubou',
        origin: "Aire mandé (Malinké, Dioula…), nord-ouest de la Côte d'Ivoire.",
        func: "Vêtement ample porté lors des fêtes et des grandes occasions.",
        imp: "Le tissu est fait de bandes de coton tissées sur des métiers étroits puis cousues. La teinture à l'indigo, extraite de plantes, donne toutes les nuances de bleu par bains successifs.",
        text: "Filage, tissage, teinture, broderie : le travail du textile mobilise des savoir-faire spécialisés, souvent transmis en famille. Le boubou brodé est un vêtement de prestige." },
    ],
  },

  /* ============================ MONDE 4 ============================ */
  {
    id: 'krou', name: 'Forêts Krou', region: 'Ouest & Sud-Ouest', emblem: '🌿',
    short: 'Forêt dense, clairières, rivières, masques wè et raphia.',
    peoples: 'Bété, Dida, Wè (Guéré, Wobé), Godié, Kroumen, Bakwé et d’autres peuples krou',
    desc: "À l'ouest et au sud-ouest, la forêt dense abrite des peuples de langues krou : Bété, Dida, Wè (Guéré et Wobé), Godié, Kroumen, Bakwé et d'autres.",
    env: {
      skyTop: 0x3c86c4, skyHorizon: 0xcfe3cf, skyBottom: 0x2e4a2a, fog: 0xa9c7a8, fogDensity: 0.016,
      sun: 0xfff0c8, sunInt: 2.7, sunElev: 1.0, sunAz: 0.3, hemiSky: 0xcfe8d8, hemiGround: 0x3a3a1e, hemiInt: 1.3,
      ground: 0x3f6a2c, ground2: 0x5a7a2e, path: 0x9a4a24, grass: [0x2f7a2a, 0x4c9a34, 0x23662a], exposure: 1.05,
      terrainAmp: 0.9, music: { root: 164.8, tempo: 100, scale: [0, 3, 5, 7, 10] }, ambience: 'forest',
    },
    spawn: [8, 36], spawnFacing: Math.PI,
    paths: [
      [[8, 46], [6, 24], [2, 8], [0, 0]],
      [[0, 2], [-10, 6], [-18, 9], [-22, 8]],
      [[2, -2], [12, -8], [22, -14], [29, -19]],
      [[-2, -2], [-14, -14], [-24, -24], [-29, -28]],
      [[2, 4], [10, 8], [16.1, 11.6]],
    ],
    rivers: [{ pts: [[-75, -70], [-48, -42], [-40, -14], [-45, 14], [-42, 40], [-60, 80]], w: 3.6 }],
    bridges: [],
    flat: [[0, 2, 16], [-18, 10, 7], [27, -17, 8], [-28, -27, 7], [7, 34, 8], [20, 12, 7]],
    clearings: [[0, 2, 18], [-18, 10, 8], [27, -17, 9], [-28, -27, 8], [7, 34, 9], [20, 12, 8.5]],
    griots: [
      { id: 'gnahore', name: 'Mère Gnahoré Zokou', role: 'Tisserande de raphia (Dida)', personality: 'Patiente et fière',
        pos: [-15.5, 11.5], face: 2.4, unlocks: 'raphia', look: { robe: 'raphia', hat: 'headwrap', hatColor: 0xB84A27, female: true, staff: 'none', skin: 0x4a2a18 },
        pages: [
          "Bonne arrivée, mon enfant. Tu es dans la forêt, au pays des peuples krou : Bété, Dida, Wè, Godié, Kroumen et d'autres encore.",
          "Chez les Dida, du côté de Lakota et de Divo, on tisse les fibres du palmier raphia. Il faut longuement les préparer avant de pouvoir les tisser.",
          "Vient ensuite la teinture par réserve : on ligature ou on coud certaines parties du tissu. Après le bain de teinture apparaissent losanges, cercles et points.",
        ],
        reveal: "Ces pagnes de raphia, souvent cousus en forme de tube, sont portés lors de grandes cérémonies et conservés comme des biens précieux. Un Pagne Raphia Dida sèche près de ma case : va le voir !",
        again: [
          "Le raphia vient d'un palmier : la forêt nous donne nos fibres, nos teintures et nos outils.",
          "Chaque pagne est unique : les motifs obtenus par réserve ne se répètent jamais tout à fait.",
        ] },
      { id: 'glao', name: 'Vieux Glao Tahé', role: 'Gardien des masques wè', personality: 'Impressionnant et juste',
        pos: [23.5, -14], face: -2.3, unlocks: 'we', look: { robe: 'stripes:0x8a2a1a:0x1E1610', hat: 'kufi', hatColor: 0x1E1610, beard: true, staff: 'wood', skin: 0x3a2012 },
        pages: [
          "Ne recule pas, jeune initié ! Nos masques impressionnent, mais ils protègent. Je suis un ancien du peuple wè — on dit aussi Guéré et Wobé.",
          "Nos masques mêlent le bois sculpté à bien des matières : tissu, fibres, dents d'animaux, clochettes, clous, cornes… Leurs yeux sont souvent tubulaires, leurs bouches grandes ouvertes.",
          "Selon leur rang, certains masques jugent et règlent les conflits, d'autres divertissent ou accompagnent les cérémonies.",
        ],
        reveal: "Dans plusieurs communautés wè, on emploie le terme glaé pour désigner ces masques et les forces qu'ils incarnent. Un Masque Wê t'attend dans la clairière, à l'est du village.",
        again: [
          "L'apparence d'un masque wè exprime une force qui veille sur la communauté.",
          "Les matériaux ajoutés au masque renforcent sa présence et son expression.",
        ] },
      { id: 'zadi', name: 'Vieux Zadi Gnagbo', role: 'Batteur et messager', personality: 'Rieur et rythmé',
        pos: [-3.5, -1], face: 0.9, unlocks: 'tambour', look: { robe: 'stripes:0xD49A2A:0x234E36', hat: 'kufi', hatColor: 0xB84A27, beard: true, staff: 'none', skin: 0x3e2414 },
        pages: [
          "Tok-tok… tok ! Tu as entendu ? Mon tambour vient d'annoncer ton arrivée à tout le village !",
          "Beaucoup de langues de Côte d'Ivoire sont des langues à tons : la hauteur de la voix change le sens des mots. Le tambour imite ces tons et ces rythmes.",
          "Ainsi, le batteur peut annoncer une nouvelle, appeler quelqu'un par son nom ou rappeler une devise. Chez les Akan, le tambour parleur s'appelle attoungblan.",
        ],
        reveal: "Le mien est un tambour à fente : un tronc évidé par une longue fente, dont les deux lèvres sonnent à des hauteurs différentes. Le Tambour parleur repose sur la place du village, près de moi. Va le découvrir !",
        again: [
          "Un bon batteur doit connaître la langue aussi bien que le rythme.",
          "Écoute : le tambour ne joue pas seulement de la musique, il parle.",
        ] },
    ],
    mission: { object: 'corne', text: "Les trois sages ont parlé. Une corne d'appel s'est révélée près de la rivière, au sud-ouest." },
    objects: [
      { id: 'raphia', name: 'Pagne Raphia Dida', sub: 'Le textile teint par réserve', pos: [-21.5, 7], model: 'raphia',
        origin: "Peuple dida (régions de Lakota et de Divo), sud de la Côte d'Ivoire.",
        func: "Tissu en fibres de palmier raphia, souvent cousu en forme tubulaire, porté lors de cérémonies importantes.",
        imp: "Les motifs — losanges, cercles, lignes, points — sont obtenus par réserve : on ligature ou on coud des parties du tissu avant la teinture. Ces pagnes sont des biens précieux, parfois conservés dans les familles.",
        text: "Le raphia est une fibre tirée des feuilles d'un palmier. Son tissage et la teinture par réserve demandent une grande habileté." },
      { id: 'we', name: 'Masque Wê (Glaé)', sub: 'Le masque aux mille matières', pos: [29.5, -19.5], model: 'we',
        origin: "Peuple wè (Guéré et Wobé), ouest de la Côte d'Ivoire (autour de Guiglo et de Duékoué).",
        func: "Selon leur rang, les masques wè peuvent juger, régler des conflits, divertir ou accompagner des cérémonies.",
        imp: "Ils associent le bois sculpté à de nombreux matériaux : tissu, fibres, dents d'animaux, clochettes, clous, cornes. Leurs yeux tubulaires et leurs grandes bouches leur donnent une expression puissante.",
        text: "Dans plusieurs communautés wè, le terme glaé désigne ces masques et les forces qu'ils incarnent. Leur apparence impressionnante exprime une force protectrice." },
      { id: 'tambour', name: 'Tambour parleur', sub: 'Le bois qui transmet la parole', pos: [3, -4.5], model: 'tambour',
        origin: "Présent dans plusieurs régions de Côte d'Ivoire. Le modèle présenté ici est un tambour à fente.",
        func: "Transmettre des messages, des annonces et des noms en reproduisant la mélodie et le rythme de la parole.",
        imp: "De nombreuses langues de Côte d'Ivoire sont des langues à tons : en imitant ces tons et ces rythmes, le batteur fait « parler » son instrument. Chez les Akan, le tambour parleur s'appelle attoungblan.",
        text: "Le tambour à fente est un tronc évidé par une longue fente, dont les deux lèvres sonnent à des hauteurs différentes. Les formes et les noms de ces instruments varient selon les communautés." },
      { id: 'corne', name: "Corne d'appel", sub: 'La voix qui rassemble', pos: [-29, -30], model: 'corne',
        origin: "Attestée dans plusieurs sociétés de Côte d'Ivoire, dont celles des régions forestières.",
        func: "Trompe traversière que l'on fait sonner par une embouchure latérale pour appeler, annoncer un événement ou accompagner un chef.",
        imp: "Taillées dans l'ivoire, la corne ou le bois, ces trompes produisent des sons puissants qui portent loin. Dans certaines traditions, elles peuvent aussi « dire » des phrases, comme les tambours parleurs.",
        text: "L'embouchure se trouve sur le côté et non au bout. Les musiciens savent en tirer des appels distincts, reconnus de tous." },
    ],
  },
];

// Index rapides
export const OBJECTS = {}; export const GRIOTS = {};
WORLDS.forEach((w, wi) => {
  w.index = wi;
  w.objects.forEach(o => { o.world = wi; OBJECTS[o.id] = o; });
  w.griots.forEach(g => { g.world = wi; GRIOTS[g.id] = g; const o = OBJECTS[g.unlocks]; if (o) o.griot = g.id; });
  OBJECTS[w.mission.object].mission = true;
});
export const ALL_OBJECT_IDS = WORLDS.flatMap(w => w.objects.map(o => o.id));

/* ---------------------------------------------------------------------
   Textes d'interface (FR / EN). Les récits culturels restent en français.
   --------------------------------------------------------------------- */
export const I18N = {
  fr: {
    subtitle: "À la découverte du patrimoine ivoirien", play: 'Jouer', continue: 'Continuer', about: 'À propos', site: 'Le Voyage des Griots sur PC et Android', settings: 'Paramètres', quit: 'Quitter',
    tagline: 'Notre culture, notre force !', chooseWorld: 'Choisissez votre monde', explore: 'Explorer', locked: 'Verrouillé',
    unlockCond: 'Récupère les 4 objets de « {w} » pour ouvrir ce monde.', collected: 'Objets collectés : {n} / 4',
    museum: 'Musée des Griots', journal: 'Journal', talk: 'PARLER', play2: 'JOUER', read: 'LIRE LE PANNEAU', pick: 'RAMASSER', view: 'VOIR LA VITRINE', exitMuseum: 'SORTIR DU MUSÉE', consult: 'CONSULTER',
    mission: 'Mission', bag: 'Ma Besace', bagTitle: 'Ma Besace', map: 'Carte', recenter: 'Recentrer caméra', menu: 'Menu',
    level: 'Niveau {n}', listen: 'ÉCOUTER LE GRIOT', examine: "EXAMINER L'OBJET", sealed: 'OBJET SCELLÉ — écoute {g}',
    sealedMission: 'OBJET SCELLÉ — écoute les 3 sages', next: 'Suivant', close: 'Fermer', found: 'Objet découvert !', addToBag: 'Ajouter à ma Besace',
    origin: 'Origine culturelle', func: 'Fonction', imp: 'Importance historique', more: 'En savoir plus',
    mapTitle: 'Carte du monde', mapCountry: "Côte d'Ivoire", mapLocal: 'Ce territoire', pauseTitle: 'Pause', resume: 'Reprendre', tourner: 'Tourner l’écran', maMission: 'Ma mission', sensEcran: 'Sens de l’écran', sens_auto: 'Automatique', sens_portrait: 'Portrait', sens_paysage: 'Paysage',
    tournePaysage: 'Tourne ton téléphone sur le côté. Si l’image ne suit pas, active la rotation automatique du téléphone.', tournePortrait: 'Redresse ton téléphone. Si l’image ne suit pas, active la rotation automatique du téléphone.',
    defiJour: 'Défi du jour', aDeux: 'Jouer à deux', appareil: 'Appareil photo', changeWorld: 'Changer de monde', mainMenu: 'Menu principal', bravo: 'Bravo, jeune initié !', replay: 'Rejouer', endTag: 'La culture ivoirienne, un trésor à partager…',
    cancel: 'Annuler', thanks: "Merci d'avoir joué !", quitText: 'Ta progression est sauvegardée. Tu peux fermer cet onglet ou revenir au jeu.', backToGame: 'Revenir au jeu',
    balafonOn: 'SON BALAFON : ACTIVÉ', balafonOff: 'SON BALAFON : MUET', unknown: 'Objet à découvrir', toFind: 'À découvrir dans « {w} ».',
    keys: '<kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> / flèches : se déplacer · <kbd>Maj</kbd> courir · <kbd>Espace</kbd> sauter · <kbd>E</kbd> interagir · <kbd>G</kbd> chemin · souris : caméra · <kbd>Échap</kbd> menu',
    hintTouch: 'Déplace-toi avec le joystick ou tapote sur le sol. Glisse ailleurs pour tourner la caméra.',
    hintDesk: 'Clique sur le sol pour te déplacer, ou utilise ZQSD / WASD. Fais glisser la souris pour tourner la caméra.',
    narrFr: '', resetTitle: 'Nouvelle partie ?', resetText: 'Toute la progression (objets, Griots, niveau) sera effacée. Les paramètres sont conservés.',
    travelTitle: 'Voyager ?', travelText: 'Partir vers « {w} » ?', go: 'Partir', yes: 'Oui, recommencer',
  },
  en: {
    subtitle: 'Discovering the heritage of Côte d’Ivoire', play: 'Play', continue: 'Continue', about: 'About', site: 'Le Voyage des Griots on PC and Android', settings: 'Settings', quit: 'Quit',
    tagline: 'Our culture, our strength!', chooseWorld: 'Choose your world', explore: 'Explore', locked: 'Locked',
    unlockCond: 'Collect the 4 objects of “{w}” to open this world.', collected: 'Objects collected: {n} / 4',
    museum: 'Griots Museum', journal: 'Journal', talk: 'TALK', play2: 'PLAY', read: 'READ THE PANEL', pick: 'PICK UP', view: 'VIEW THE SHOWCASE', exitMuseum: 'LEAVE THE MUSEUM', consult: 'CONSULT',
    mission: 'Quest', bag: 'My Satchel', bagTitle: 'My Satchel', map: 'Map', recenter: 'Recenter camera', menu: 'Menu',
    level: 'Level {n}', listen: 'LISTEN TO THE GRIOT', examine: 'EXAMINE THE OBJECT', sealed: 'SEALED OBJECT — listen to {g}',
    sealedMission: 'SEALED OBJECT — listen to the 3 elders', next: 'Next', close: 'Close', found: 'Object discovered!', addToBag: 'Add to my Satchel',
    origin: 'Cultural origin', func: 'Function', imp: 'Historical importance', more: 'Learn more',
    mapTitle: 'World map', mapCountry: 'Côte d’Ivoire', mapLocal: 'This territory', pauseTitle: 'Pause', resume: 'Resume', tourner: 'Rotate screen', maMission: 'My mission', sensEcran: 'Screen direction', sens_auto: 'Automatic', sens_portrait: 'Portrait', sens_paysage: 'Landscape',
    tournePaysage: 'Turn your phone sideways. If the picture does not follow, turn on auto-rotate on your phone.', tournePortrait: 'Hold your phone upright. If the picture does not follow, turn on auto-rotate on your phone.',
    defiJour: 'Daily challenge', aDeux: 'Two players', appareil: 'Camera', changeWorld: 'Change world', mainMenu: 'Main menu', bravo: 'Well done, young initiate!', replay: 'Play again', endTag: 'Ivorian culture, a treasure to share…',
    cancel: 'Cancel', thanks: 'Thanks for playing!', quitText: 'Your progress is saved. You can close this tab or return to the game.', backToGame: 'Back to the game',
    balafonOn: 'BALAFON SOUND: ON', balafonOff: 'BALAFON SOUND: MUTED', unknown: 'Object to discover', toFind: 'To be found in “{w}”.',
    keys: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / arrows: move · <kbd>Shift</kbd> run · <kbd>Space</kbd> jump · <kbd>E</kbd> interact · <kbd>G</kbd> path · mouse: camera · <kbd>Esc</kbd> menu',
    hintTouch: 'Move with the joystick or tap the ground. Swipe elsewhere to turn the camera.',
    hintDesk: 'Click the ground to walk, or use WASD. Drag the mouse to turn the camera.',
    narrFr: '(Stories are told in French.)', resetTitle: 'New game?', resetText: 'All progress (objects, griots, level) will be erased. Settings are kept.',
    travelTitle: 'Travel?', travelText: 'Leave for “{w}”?', go: 'Go', yes: 'Yes, start over',
  },
};
