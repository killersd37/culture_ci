
/* =====================================================================
   DONNÉES — SCÉNARIO « LA QUÊTE DE LA MÉMOIRE ANCESTRALE »
   Tout ce fichier est de la FICTION (personnages, dialogues, événements),
   sauf mention contraire. Les informations patrimoniales vérifiables
   sont dans les fiches (d-fiches.js) et signalées comme telles.
   ===================================================================== */

// Mentor fictif : il n'appartient à aucune communauté précise.
export const MENTOR = {
  id: 'ancien', name: "L'Ancien", role: 'Gardien des récits du voyage (personnage fictif)',
  look: { robe: 'stripes:0xf2efe6:0x2a4a9a', hat: 'kufi', hatColor: 0xF9F5EB, beard: true, staff: 'wood', skin: 0x4a2a18 },
  voice: { pitch: 0.78, rate: 0.92 },
};

// Profils de voix de synthèse (hauteur/débit) — aucune voix réelle n'est imitée.
export const VOICES = {
  nanan: { pitch: 0.82, rate: 0.92 }, amenan: { pitch: 1.18, rate: 1.0, female: true }, kouadio: { pitch: 0.95, rate: 1.02 },
  silue: { pitch: 0.75, rate: 0.88 }, sie: { pitch: 0.98, rate: 0.98 }, yeo: { pitch: 0.8, rate: 0.9 },
  diabate: { pitch: 0.92, rate: 1.0 }, gueu: { pitch: 0.74, rate: 0.9 }, tralou: { pitch: 1.22, rate: 1.04, female: true },
  gnahore: { pitch: 1.12, rate: 0.96, female: true }, glao: { pitch: 0.72, rate: 0.9 }, zadi: { pitch: 0.9, rate: 1.04 },
  ancien: MENTOR.voice, npc: { pitch: 1.0, rate: 1.0 }, npcF: { pitch: 1.2, rate: 1.0, female: true }, child: { pitch: 1.5, rate: 1.08 },
};

// Sujet de chaque récit (bibliothèque « Les voix des anciens »)
export const STORY_SUBJECTS = {
  nanan: "L'accueil et le tabouret royal", amenan: 'Le tissage du kita', kouadio: 'La parole du porte-parole',
  silue: 'Le bois sacré et le masque kpeliyé', sie: 'Les toiles peintes de Korhogo', yeo: 'Le sculpteur et la statue déblé',
  diabate: 'Le djéli et le balafon', gueu: 'Les masques dan', tralou: 'La danse du Zaouli',
  gnahore: 'Le pagne de raphia', glao: 'Les masques wè', zadi: 'Le tambour parleur',
};

export const CHAPTERS = [
  { world: 0, num: 1, title: 'Les secrets du Royaume Akan' },
  { world: 1, num: 2, title: 'Les mémoires des Terres Gour' },
  { world: 2, num: 3, title: 'Les traditions des Vallées Mandé' },
  { world: 3, num: 4, title: 'Les voix des Forêts Krou' },
  { world: 0, num: 5, title: 'La cérémonie de transmission', final: true },
];

/* ---------- Cinématiques ----------
   Plan : { from:[x,y,z], to:[x,y,z], look:[x,y,z], lookTo?, dur, text, speaker?, voice? }
   Les coordonnées sont celles du monde courant. 'player:'/'npc:' sont résolus à l'exécution. */
export const CINEMATICS = {
  prologue: { title: 'La Quête de la Mémoire Ancestrale', note: 'Récit fictif — les personnages sont inventés. Les informations patrimoniales sont présentées dans les fiches.', shots: [
    { from: [-30, 34, 70], to: [26, 26, 52], look: [0, 0, 0], dur: 6, text: "Il existe des savoirs qui ne s'écrivent pas : ils se racontent, se chantent, se tissent et se sculptent." },
    { from: [24, 9, -4], to: [12, 7, -9], look: [0, 4, -35], dur: 6, text: "Mais cette nuit, dans quatre territoires de Côte d'Ivoire, seize objets ont quitté leur place. Aucune porte forcée. Aucun bruit." },
    { from: 'mentor:front', to: 'mentor:close', look: 'mentor:head', dur: 5, speaker: 'ancien', text: "Approche, jeune initié. On m'appelle l'Ancien. Tu veux savoir qui a déplacé ces objets, et pourquoi ? Une page déchirée le dit." },
    { from: 'mentor:close', to: 'mentor:side', look: 'mentor:head', dur: 6, speaker: 'ancien', text: "Ses quatre morceaux sont dispersés : le Royaume Akan, les Terres Gour, les Vallées Mandé et les Forêts Krou en gardent chacun un." },
    { from: 'mentor:side', to: 'mentor:wide', look: 'mentor:head', dur: 6, speaker: 'ancien', text: "Écoute les sages, apprends leurs gestes, retrouve les objets. Chaque territoire accompli te rendra un morceau de la page." },
    { from: 'player:back', to: 'player:high', look: [0, 2, -12], dur: 6, speaker: 'ancien', text: "Ton voyage commence ici. Chapitre 1 : les secrets du Royaume Akan. Nanan Kouassi Yao, sage de la cour, t'attend devant le palais." },
  ] },
  'intro-1': { title: 'Chapitre 2 — Les mémoires des Terres Gour', shots: [
    { from: [40, 30, 50], to: [-10, 26, 52], look: [0, 0, 0], dur: 6, text: "Au nord, la savane s'étend à perte de vue. Les Sénoufo et d'autres peuples de langues gour y cultivent la terre et les arts." },
    { from: [-12, 8, -6], to: [-14, 7, -12], look: [-27, 3, -22], dur: 6, text: "Le bois sacré est un lieu protégé : on ne le traverse pas sans y être invité." },
    { from: 'griot:silue:front', to: 'griot:silue:close', look: 'griot:silue:head', dur: 6, speaker: 'ancien', text: "Commence par le Vieux Silué, gardien du bois sacré. Respecte les limites qu'il t'indiquera." },
  ] },
  'intro-2': { title: 'Chapitre 3 — Les traditions des Vallées Mandé', shots: [
    { from: [-50, 36, 40], to: [10, 30, 58], look: [0, 4, -20], dur: 6, text: "À l'ouest, montagnes et vallées verdoyantes. Les peuples mandé y côtoient d'autres communautés, comme les Dan, les Toura ou les Gouro." },
    { from: [10, 4, 10], to: [6, 3.5, 5], look: [2, 1, -3], dur: 5, text: "Ici, la musique accompagne la vie du village : le balafon résonne sur la place." },
    { from: 'griot:diabate:front', to: 'griot:diabate:close', look: 'griot:diabate:head', dur: 6, speaker: 'ancien', text: "Le djéli Mamadou Diabaté t'attend sous le grand manguier. Écoute-le bien : un ancien qui parle, c'est une bibliothèque qui s'ouvre." },
  ] },
  'intro-3': { title: 'Chapitre 4 — Les voix des Forêts Krou', shots: [
    { from: [30, 32, 60], to: [-20, 28, 50], look: [0, 0, 0], dur: 6, text: "Au sud-ouest, la forêt dense abrite des clairières, des rivières et des villages." },
    { from: [-28, 5, 0], to: [-30, 4, -12], look: [-42, 0, -16], dur: 5, text: "Les peuples de langues krou — Bété, Dida, Wè et bien d'autres — y entretiennent des savoir-faire anciens." },
    { from: 'griot:zadi:front', to: 'griot:zadi:close', look: 'griot:zadi:head', dur: 6, speaker: 'ancien', text: "Le Vieux Zadi fait parler son tambour au centre du village. Suis le rythme, jeune initié." },
  ] },
  'outro-0': { title: 'Fragment de mémoire restauré', shots: [
    { from: [8, 6, -6], to: [18, 22, 30], look: [0, 3, -25], dur: 6, text: "Les quatre trésors du Royaume Akan sont réunis. Un premier fragment de mémoire est restauré." },
    { from: [18, 22, 30], to: [0, 18, 28], look: [0, 2, 0], dur: 6, text: "Sous le dernier objet, un morceau de page t'attendait. On y lit : « Personne n'a volé les seize objets. » Alors, qui les a déplacés ?" },
    { from: [-20, 30, 40], to: [20, 34, 40], look: [0, 0, 0], dur: 6, speaker: 'ancien', text: "Tu as écouté la cour et honoré ses insignes. Au nord, les Terres Gour t'attendent : ouvre la carte quand tu seras prêt." },
  ] },
  'outro-1': { title: 'Fragment de mémoire restauré', shots: [
    { from: [20, 8, 4], to: [10, 24, 34], look: [0, 2, 0], dur: 6, text: "Peintres, sculpteurs et gardiens t'ont confié leurs savoirs. Le deuxième fragment de mémoire est restauré." },
    { from: [10, 24, 34], to: [0, 18, 28], look: [0, 2, 0], dur: 6, text: "Voici le deuxième morceau : « Je les ai confiés moi-même aux griots… » Quelqu'un a donc écrit cette page. Mais qui ?" },
    { from: [-30, 30, 40], to: [20, 34, 40], look: [0, 0, 0], dur: 6, speaker: 'ancien', text: "La musique t'appelle à présent : les Vallées Mandé sont ouvertes." },
  ] },
  'outro-2': { title: 'Fragment de mémoire restauré', shots: [
    { from: [6, 5, 8], to: [0, 24, 36], look: [0, 2, -4], dur: 6, text: "Le balafon, les masques et la danse t'ont révélé une part de la mémoire mandé. Le troisième fragment est restauré." },
    { from: [0, 24, 36], to: [0, 18, 28], look: [0, 2, 0], dur: 6, text: "Troisième morceau : « … car un objet sans son récit devient muet. » L'auteur de la page voulait que quelqu'un écoute." },
    { from: [-30, 34, 40], to: [20, 36, 40], look: [0, 6, -40], dur: 6, speaker: 'ancien', text: "Il reste un territoire : la forêt, au sud-ouest. Les Forêts Krou sont ouvertes." },
  ] },
  'outro-3': { title: 'Les quatre fragments sont réunis', shots: [
    { from: [8, 6, 6], to: [0, 26, 34], look: [0, 2, 0], dur: 6, text: "Les seize objets sont réunis. La mémoire ancestrale est presque reconstituée." },
    { from: [0, 26, 34], to: [0, 18, 28], look: [0, 2, 0], dur: 6, text: "Dernier morceau : « Celui qui saura écouter saura les raconter. » La page est complète, mais elle n'est pas signée." },
    { from: [-24, 30, 40], to: [24, 34, 40], look: [0, 0, 0], dur: 6, speaker: 'ancien', text: "Reviens au Royaume Akan, jeune initié. À la tombée de la nuit, les sages se réuniront autour du feu pour la cérémonie de transmission." },
  ] },
  ceremony: { title: 'Chapitre final — La cérémonie de transmission', note: 'Scène de fiction : elle ne reproduit aucun rituel réel.', shots: [
    { from: [0, 24, 52], to: [14, 9, 38], look: [0, 1.5, 26], dur: 6, text: "La nuit est tombée sur le Royaume Akan. Autour du feu, les douze sages se sont réunis." },
    { from: 'circle:0', to: 'circle:1', look: [0, 1.6, 26], dur: 7, text: "Chacun des seize objets porte une part de la mémoire d'une communauté : un savoir-faire, une parole, un art." },
    { from: 'mentor:front', to: 'mentor:close', look: 'mentor:head', dur: 6, speaker: 'ancien', text: "Tu as reconnu l'écriture de la page ? C'est la mienne. J'ai confié les objets aux griots, car une mémoire enfermée dans un coffre finit par se taire." },
    { from: 'player:front', to: 'player:close', look: 'player:head', dur: 6, speaker: 'ancien', text: "Tu n'es plus un simple initié. Tu as écouté, tissé, peint et joué : tu es devenu un passeur de mémoire. À ton tour de raconter." },
    { from: [0, 6, 34], to: [0, 30, 60], look: [0, 3, 26], dur: 7, text: "Fin du récit. Merci d'avoir voyagé avec les Griots." },
  ] },
};

/* ---------- Lieux à découvrir (missions de visite, XP d'exploration) ---------- */
export const ZONES = {
  akan: [
    { id: 'akan-village', name: 'Village akan', x: 0, z: 30, r: 9 },
    { id: 'akan-cour', name: 'Cour du palais', x: 0, z: -20, r: 7 },
    { id: 'akan-tissage', name: 'Atelier de tissage', x: -21, z: 3, r: 6 },
    { id: 'akan-place', name: 'Place cérémonielle', x: 22, z: 1, r: 7 },
    { id: 'akan-marche', name: 'Marché', x: 11, z: 22, r: 7 },
    { id: 'akan-tresor', name: 'Maison du trésor', building: 'tresor' },
  ],
  gour: [
    { id: 'gour-village', name: 'Place du village', x: 0, z: 9, r: 7 },
    { id: 'gour-bois', name: 'Lisière du bois sacré', x: -17, z: -13, r: 5 },
    { id: 'gour-atelier', name: 'Atelier du peintre', building: 'atelier' },
    { id: 'gour-greniers', name: 'Greniers', x: -21, z: 26, r: 6 },
    { id: 'gour-sculpteur', name: 'Atelier du sculpteur', x: 19, z: -19, r: 5 },
  ],
  mande: [
    { id: 'mande-place', name: 'Place du village', x: 0, z: 2, r: 8 },
    { id: 'mande-zaouli', name: 'Place du Zaouli', x: 25, z: -7, r: 6 },
    { id: 'mande-rive', name: 'Rive des tisserands', x: -5, z: 41, r: 6 },
    { id: 'mande-montagne', name: 'Pied de la montagne', x: -25, z: -23, r: 6 },
    { id: 'mande-balafon', name: 'Maison du balafon', building: 'balafon' },
    { id: 'mande-rizieres', name: 'Rizières', x: 22, z: 22, r: 6 },
  ],
  krou: [
    { id: 'krou-village', name: 'Clairière du village', x: 0, z: 2, r: 9 },
    { id: 'krou-masques', name: 'Clairière des masques', x: 27, z: -17, r: 7 },
    { id: 'krou-riviere', name: 'Fromager de la rivière', x: -31, z: -25, r: 6 },
    { id: 'krou-raphia', name: 'Atelier du raphia', x: -19, z: 9, r: 5 },
    { id: 'krou-memoire', name: 'Case de la mémoire', building: 'memoire' },
  ],
};

/* ---------- Bâtiments visitables (porte : '+x' '-x' '+z' '-z') ---------- */
export const BUILDINGS = {
  akan: [{ id: 'tresor', name: 'Maison du trésor', x: -30, z: -19, w: 7, d: 6, door: '+x', wall: 0xd09a5e, band: 0x8a3a1a, roof: 0x6e3e1e, floor: 'kita',
    station: null, plaque: { id: 'plaque-or', x: -28.2, z: -21.3, title: "Les poids à peser l'or", object: 'dja' },
    props: [{ t: 'table', x: -30.6, z: -21.1, w: 1.6, d: 0.7, items: 'goldweights' }, { t: 'chest', x: -32.6, z: -17.1 }, { t: 'cloth', x: -33.1, z: -19, ry: Math.PI / 2, key: 'kita' }] }],
  gour: [{ id: 'atelier', name: 'Atelier du peintre', x: 26, z: 14.5, w: 8, d: 6.5, door: '-z', wall: 0xbf7440, band: 0x5a2a12, roof: 0xb39a5a, floor: 'plain',
    station: { id: 'korhogo', x: 27.6, z: 16.1, name: 'Table du peintre', game: 'korhogo' }, plaque: { id: 'plaque-korhogo', x: 29.2, z: 12.4, title: 'Peindre une toile de Korhogo', object: 'korhogo' },
    props: [{ t: 'cloth', x: 23.2, z: 17.6, key: 'korhogo' }, { t: 'cloth', x: 29.3, z: 17.6, key: 'korhogo' }, { t: 'jars', x: 22.8, z: 12.4 }] }],
  mande: [{ id: 'balafon', name: 'Maison du balafon', x: -9, z: -25, w: 7, d: 6, door: '+z', wall: 0xa86e42, band: 0x2a4a9a, roof: 0x9e8a4e, floor: 'indigo',
    station: { id: 'balafon', x: -8.6, z: -26.7, name: 'Balafon du maître', game: 'balafon' }, plaque: { id: 'plaque-balafon', x: -6.5, z: -23.2, title: 'Le balafon', object: 'balafon' },
    props: [{ t: 'djembe', x: -11.6, z: -26.9 }, { t: 'djembe', x: -11.9, z: -24.4 }, { t: 'cloth', x: -12.1, z: -25, ry: Math.PI / 2, key: 'indigo' }] }],
  krou: [{ id: 'memoire', name: 'Case de la mémoire', x: 20, z: 12, w: 7, d: 6, door: '-x', wall: 0x8a5a34, band: 0x1E1610, roof: 0x6e6230, floor: 'raphia',
    station: { id: 'masks', x: 21.9, z: 12.6, name: 'Table des masques', game: 'masks' }, plaque: { id: 'plaque-masques', x: 17.6, z: 14.2, title: 'Les masques ne sont pas interchangeables', object: null },
    props: [{ t: 'cloth', x: 23.1, z: 10.2, ry: -Math.PI / 2, key: 'raphia' }, { t: 'jars', x: 22.6, z: 14.2 }] }],
};

// Panneaux d'information des bâtiments (texte documentaire prudent)
export const PLAQUES = {
  'plaque-or': { title: "Les poids à peser l'or", body: [
    "Dans l'aire culturelle akan, la poudre d'or a longtemps servi dans les échanges. On la pesait sur une petite balance à fléau, à l'aide de poids en laiton.",
    "Ces poids étaient coulés selon la technique de la cire perdue : un modèle en cire est entouré d'argile, la cire fondue s'écoule, puis le métal prend sa place.",
    "Formes géométriques, animaux, objets du quotidien : de nombreux poids sont associés à des proverbes. L'ensemble — poids, balance, cuillères, boîtes, sac — formait un bien familial (dja).",
  ], status: 'Synthèse générale — sources à préciser et à faire valider.' },
  'plaque-korhogo': { title: 'Peindre une toile de Korhogo', body: [
    "Les toiles de Korhogo sont faites de bandes de coton tissées à la main puis cousues.",
    "Les peintres préparent leurs teintures, souvent décrites comme à base de boue fermentée et de décoctions de feuilles ou d'écorces, et tracent les motifs au pinceau ou à la lame.",
    "Animaux, personnages et masques reviennent souvent. Leurs significations varient selon les peintres et les récits : elles ne sont pas détaillées ici, faute de source vérifiée.",
  ], status: 'Synthèse générale — sources à préciser et à faire valider.' },
  'plaque-balafon': { title: 'Le balafon', body: [
    "Le balafon est un xylophone : des lames de bois frappées avec des mailloches, amplifiées par des calebasses placées dessous.",
    "Il est joué par de nombreux peuples d'Afrique de l'Ouest, notamment dans les aires mandé et sénoufo.",
    "En 2012, l'UNESCO a inscrit les pratiques et expressions culturelles liées au balafon des communautés sénoufo du Mali, du Burkina Faso et de la Côte d'Ivoire. Cette inscription a été élargie en 2024 (balafon et kolintang).",
  ], status: 'Référence UNESCO vérifiée en ligne le 14/12/2026 ; le reste est une synthèse à faire valider.' },
  'plaque-masques': { title: 'Les masques ne sont pas interchangeables', body: [
    "Chaque masque appartient à une communauté, à une institution et à un contexte précis : fête, justice, initiation, funérailles, divertissement…",
    "Une partie de leur signification est réservée aux initiés. Certains masques ne doivent pas être montrés hors de leur contexte.",
    "Les masques de ce jeu sont des évocations stylisées, pas des reproductions. Ils servent à apprendre à distinguer les traditions, jamais à les mélanger.",
  ], status: 'Note éditoriale du jeu.' },
};

/* ---------- Objets à retrouver (missions secondaires, fiction) ---------- */
export const ITEMS = {
  calebasse: { name: 'la calebasse décorée', world: 'akan', x: 23, z: 16.5 },
  'calebasse-b': { name: 'la calebasse du balafon', world: 'mande', x: 28, z: 18 },
  nasse: { name: 'la nasse du pêcheur', world: 'krou', x: -24, z: -21 },
};

/* ---------- Habitants (fiction) ----------
   behavior : post (reste à son poste) · patrol (chemin) · wander (zone) · play (enfants) · pair (conversation)
   anim : pound · drum · work · paint · carve · sell · wave · talk */
export const VILLAGER_LINES = {
  greet: ['Bonjour, voyageur !', 'Sois le bienvenu au village.', 'Bonne journée à toi.', 'Tu viens de loin ? Prends le temps de regarder autour de toi.'],
};
export const NPCS = {
  akan: [
    { id: 'ancien', mentor: true, name: MENTOR.name, role: MENTOR.role, x: 2.5, z: 29.5, face: -0.5, behavior: 'post', look: MENTOR.look, voice: 'ancien' },
    { id: 'akan-garde1', name: 'Garde du palais', role: 'Gardien', type: 'guard', x: -2.4, z: -10.6, face: 0, behavior: 'post', look: { outfit: 'kita', hat: 'kufi', hatColor: 0xD49A2A, staff: 'wood' },
      lines: ['Le palais est ouvert aux visiteurs respectueux.', "Nanan t'attend dans la cour, si tu viens l'écouter."] },
    { id: 'akan-garde2', name: 'Garde du palais', role: 'Gardien', type: 'guard', x: 2.4, z: -10.6, face: 0, behavior: 'post', look: { outfit: 'kita2', hat: 'kufi', hatColor: 0xB84A27, staff: 'wood' },
      lines: ['Les parasols de la cour protègent du soleil… et marquent le rang.', 'Avance, la cour est derrière nous.'] },
    { id: 'akan-marchande', name: 'Adjoua', role: 'Commerçante', type: 'merchant', x: 10.6, z: 20.3, face: 0.6, behavior: 'post', anim: 'sell', look: { outfit: 'kita', female: true },
      lines: ['Ignames, piments, gombo… viens voir mon étal !', 'Le marché, c\'est aussi là qu\'on apprend les nouvelles.'] },
    { id: 'akan-pileuse', name: 'Affoué', role: 'Habitante', type: 'resident', x: -6.6, z: 15.2, face: 1.2, behavior: 'post', anim: 'pound', prop: 'mortar', look: { outfit: 'stripes:0xD49A2A:0xB84A27', female: true },
      lines: ['Le pilon et le mortier rythment nos journées.', "Je prépare le repas. Reviens tout à l'heure !"] },
    { id: 'akan-batteur', name: 'Kouamé', role: 'Musicien', type: 'musician', x: 17.4, z: 8.4, face: 2.6, behavior: 'post', anim: 'drum', prop: 'djembe', look: { outfit: 'tunic:rouge', hat: 'kufi', hatColor: 0xF9F5EB },
      lines: ['Écoute ce rythme ! La musique accompagne nos fêtes.', 'Un jour, je jouerai devant toute la cour.'] },
    { id: 'akan-enfant1', name: 'Yao', role: 'Enfant', type: 'child', x: 6, z: 13, behavior: 'play', center: [6, 14], look: { outfit: 'tunic:vert', child: true } , lines: ['On joue à chat ! Tu veux jouer ?', 'Hi hi ! Tu ne m\'attraperas pas !'] },
    { id: 'akan-enfant2', name: 'Ama', role: 'Enfant', type: 'child', x: 7, z: 15, behavior: 'play', center: [6, 14], phase: Math.PI, look: { outfit: 'kita2', child: true, female: true }, lines: ['Tu es le voyageur dont tout le monde parle ?'] },
    { id: 'akan-cause1', name: 'Kofi', role: 'Habitant', type: 'resident', x: 8, z: 31, behavior: 'pair', partner: 'akan-cause2', look: { outfit: 'stripes:0xf2efe6:0x1E1610' }, lines: ['Nous parlions de la prochaine fête.'] },
    { id: 'akan-cause2', name: 'Akissi', role: 'Habitante', type: 'resident', x: 9.4, z: 31.6, behavior: 'pair', partner: 'akan-cause1', look: { outfit: 'kita', female: true }, lines: ['Bienvenue ! Le village est calme aujourd\'hui.'] },
    { id: 'akan-orfevre', name: 'Maître Kassi', role: 'Orfèvre', type: 'artisan', x: -32, z: -20.6, face: 0.7, behavior: 'post', anim: 'work', look: { outfit: 'stripes:0xD49A2A:0x1E1610', hat: 'kufi', hatColor: 0x1E1610, beard: true },
      lines: ['Le laiton se coule, le savoir se transmet.', 'Regarde ces petits poids : chacun a sa forme.'] },
    { id: 'akan-apprentie', name: 'Ahou', role: 'Apprentie tisserande', type: 'artisan', x: -22.4, z: 9.2, face: 2.8, behavior: 'post', anim: 'work', look: { outfit: 'kita', female: true },
      lines: ['Mère Amenan m\'apprend à tisser. Une bande à la fois !', 'Le métier à tisser est étroit, mais la patience est longue.'] },
    { id: 'akan-passant', name: 'Koffi', role: 'Habitant', type: 'resident', x: 0, z: 40, behavior: 'patrol', route: [[0, 40], [0, 16], [-10, 9], [-20, 3], [-10, 9], [0, 16]], look: { outfit: 'tunic:vert', hat: 'kufi' },
      lines: ['Je vais au marché. Belle journée, n\'est-ce pas ?'] },
  ],
  gour: [
    { id: 'gour-peintre', name: 'Ouattara Siaka', role: 'Peintre', type: 'artisan', x: 24, z: 16.3, face: 2.4, behavior: 'post', anim: 'paint', look: { outfit: 'korhogo', hat: 'kufi', hatColor: 0xe9dcc0 },
      lines: ['Un bon peintre trace ses motifs sans hésiter.', 'Les teintures doivent reposer avant de servir.'] },
    { id: 'gour-apprenti', name: 'Tuo Nanga', role: 'Apprenti peintre', type: 'artisan', x: -22, z: 21.5, behavior: 'wander', radius: 4, look: { outfit: 'stripes:0xf3efe2:0x2a2018' },
      lines: ['Oh ! Je cherchais des feuilles pour les teintures… et j\'ai oublié l\'heure.'] },
    { id: 'gour-gardien', name: 'Gardien du bois', role: 'Gardien', type: 'guard', x: -18.8, z: -15.3, face: -0.6, behavior: 'post', look: { outfit: 'plain:0x8a6a44', hat: 'kufi', hatColor: 0x5a3a1c, staff: 'wood' },
      lines: ['Ici commence le bois sacré. On ne le traverse pas sans y être invité.', 'Le respect des lieux fait partie du savoir.'] },
    { id: 'gour-sculpteur', name: 'Yéo Pierre', role: 'Apprenti sculpteur', type: 'artisan', x: 21.4, z: -19.6, face: -0.4, behavior: 'post', anim: 'carve', look: { outfit: 'plain:0x8a6a44' },
      lines: ['Le bois a un sens : il faut l\'écouter avant de le tailler.'] },
    { id: 'gour-paysanne', name: 'Soro Mariam', role: 'Cultivatrice', type: 'resident', x: -18.4, z: 25.5, face: -1.4, behavior: 'post', anim: 'pound', prop: 'mortar', look: { outfit: 'stripes:0xD49A2A:0xB84A27', female: true },
      lines: ['Les greniers gardent la récolte de toute la famille.'] },
    { id: 'gour-musicien', name: 'Silué Lassina', role: 'Musicien', type: 'musician', x: 4.6, z: 5.4, face: -0.8, behavior: 'post', anim: 'drum', prop: 'djembe', look: { outfit: 'stripes:0xf3efe2:0x2a2018', hat: 'kufi' },
      lines: ['La musique rythme le travail des champs comme les fêtes.'] },
    { id: 'gour-enfant1', name: 'Kolo', role: 'Enfant', type: 'child', x: -4, z: 20, behavior: 'play', center: [-4, 19], look: { outfit: 'plain:0x8a6a44', child: true }, lines: ['Regarde, je cours plus vite que le vent !'] },
    { id: 'gour-enfant2', name: 'Nawa', role: 'Enfant', type: 'child', x: -3, z: 18, behavior: 'play', center: [-4, 19], phase: 2, look: { outfit: 'korhogo', child: true, female: true }, lines: ['Bonjour ! Tu as vu les toiles peintes ?'] },
    { id: 'gour-passante', name: 'Fatou', role: 'Habitante', type: 'resident', x: 0, z: 36, behavior: 'patrol', route: [[0, 36], [0, 8], [12, 9], [20, 10], [12, 9], [0, 8]], look: { outfit: 'tunic:rouge', female: true },
      lines: ['Je porte de l\'eau au village.'] },
  ],
  mande: [
    { id: 'mande-musicien', name: 'Kouyaté Sékou', role: 'Joueur de balafon', type: 'musician', x: -11.2, z: -25.6, face: 1.2, behavior: 'post', anim: 'drum', look: { outfit: 'indigo', hat: 'kufi', hatColor: 0xF9F5EB },
      lines: ['Chaque lame a sa voix. Ensemble, elles racontent.'] },
    { id: 'mande-tisserand', name: 'Diomandé Ali', role: 'Tisserand', type: 'artisan', x: -3.6, z: 40.2, face: 1.6, behavior: 'post', anim: 'work', look: { outfit: 'indigo' },
      lines: ['Je tisse des bandes étroites ; on les coud ensuite côte à côte.'] },
    { id: 'mande-riziculteur', name: 'Bamba Awa', role: 'Riziculteur', type: 'resident', x: 20, z: 19.6, face: 0, behavior: 'post', anim: 'work', look: { outfit: 'tunic:vert', female: true },
      lines: ['Les rizières demandent beaucoup d\'eau et beaucoup de bras.'] },
    { id: 'mande-gardien', name: 'Gardien des masques', role: 'Gardien', type: 'guard', x: -24, z: -24.5, face: 0.8, behavior: 'post', look: { outfit: 'stripes:0x2a3a6a:0xe9dcc0', hat: 'kufi', hatColor: 0x8a2a1a, staff: 'wood' },
      lines: ['Les masques ont leurs gardiens. Approche avec respect.'] },
    { id: 'mande-pecheur', name: 'Touré Ibrahim', role: 'Pêcheur', type: 'resident', x: 14, z: 26.4, face: 0, behavior: 'post', look: { outfit: 'tunic:orange' },
      lines: ['La rivière nourrit le village. Attention au courant !'] },
    { id: 'mande-enfant1', name: 'Fanta', role: 'Enfant', type: 'child', x: -4, z: 11, behavior: 'play', center: [-4, 11], look: { outfit: 'indigo', child: true, female: true }, lines: ['Tu sais jouer du balafon ? Moi j\'apprends !'] },
    { id: 'mande-enfant2', name: 'Lamine', role: 'Enfant', type: 'child', x: -5, z: 12, behavior: 'play', center: [-4, 11], phase: 2.5, look: { outfit: 'tunic:orange', child: true }, lines: ['Attrape-moi si tu peux !'] },
    { id: 'mande-cause1', name: 'Konaté', role: 'Habitant', type: 'resident', x: 8, z: -1.2, behavior: 'pair', partner: 'mande-cause2', look: { outfit: 'stripes:0x2a3a6a:0xe9dcc0' }, lines: ['On parlait du marché de demain.'] },
    { id: 'mande-cause2', name: 'Kanté', role: 'Habitante', type: 'resident', x: 9.4, z: -0.6, behavior: 'pair', partner: 'mande-cause1', look: { outfit: 'indigo', female: true }, lines: ['As-tu entendu le balafon ce matin ?'] },
    { id: 'mande-passant', name: 'Cissé', role: 'Habitant', type: 'resident', x: 0, z: 22, behavior: 'patrol', route: [[0, 22], [0, 6], [12, -2], [22, -6], [12, -2], [0, 6]], look: { outfit: 'tunic:rouge', hat: 'kufi' }, lines: ['Bonne route, voyageur.'] },
  ],
  krou: [
    { id: 'krou-gardienne', name: 'Mère Dagbo', role: 'Gardienne de la case', type: 'sage', x: 21.8, z: 10.1, face: -1.2, behavior: 'post', look: { outfit: 'raphia', female: true, hat: 'headwrap', hatColor: 0x1E1610 },
      lines: ['Ici, on apprend à reconnaître les masques sans jamais les confondre.'] },
    { id: 'krou-pecheur', name: 'Gnago', role: 'Pêcheur', type: 'resident', x: -35, z: -6, face: -1.5, behavior: 'post', look: { outfit: 'tunic:orange' },
      lines: ['La rivière donne du poisson à qui sait attendre.'] },
    { id: 'krou-tisserande', name: 'Zokou Marie', role: 'Tisserande de raphia', type: 'artisan', x: -20.2, z: 8.2, face: 0.8, behavior: 'post', anim: 'work', look: { outfit: 'raphia', female: true },
      lines: ['Le raphia vient des feuilles du palmier. Il faut le préparer longtemps avant de tisser.'] },
    { id: 'krou-pileuse', name: 'Djédjé Odette', role: 'Habitante', type: 'resident', x: -7, z: 7.6, face: 1, behavior: 'post', anim: 'pound', prop: 'mortar', look: { outfit: 'stripes:0x8a2a1a:0x1E1610', female: true },
      lines: ['Le foutou se prépare au pilon. Il faut de la force !'] },
    { id: 'krou-chasseur', name: 'Gbalou', role: 'Gardien du sentier', type: 'guard', x: 5, z: 23, face: 3.2, behavior: 'post', look: { outfit: 'plain:0x5a4630', staff: 'wood' },
      lines: ['La forêt est belle, mais ne quitte pas les sentiers.'] },
    { id: 'krou-enfant1', name: 'Zadi Junior', role: 'Enfant', type: 'child', x: 4, z: -4, behavior: 'play', center: [5, -4], look: { outfit: 'tunic:vert', child: true }, lines: ['Grand-père Zadi m\'apprend les rythmes du tambour !'] },
    { id: 'krou-enfant2', name: 'Lou', role: 'Enfant', type: 'child', x: 6, z: -5, behavior: 'play', center: [5, -4], phase: 1.7, look: { outfit: 'raphia', child: true, female: true }, lines: ['Tu as vu les lucioles, la nuit ?'] },
    { id: 'krou-cause1', name: 'Gnépo', role: 'Habitant', type: 'resident', x: 6, z: 8.5, behavior: 'pair', partner: 'krou-cause2', look: { outfit: 'stripes:0xD49A2A:0x234E36' }, lines: ['On racontait une vieille histoire de la forêt.'] },
    { id: 'krou-cause2', name: 'Kipré', role: 'Habitante', type: 'resident', x: 7.3, z: 9.1, behavior: 'pair', partner: 'krou-cause1', look: { outfit: 'raphia', female: true }, lines: ['Bienvenue dans notre clairière.'] },
  ],
};

/* ---------- Questions posées par certains habitants ---------- */
export const QUESTIONS = {
  'q-dja': { npc: 'akan-orfevre', text: "Voyons si tu as bien regardé. Parmi ces objets, lequel servait à peser la poudre d'or ?",
    choices: ["Un petit poids en laiton coulé à la cire perdue", 'Un tabouret sculpté dans une seule pièce de bois', "Une canne recouverte de feuille d'or"], correct: 0,
    ok: "Exactement. Les poids en laiton se posaient sur une balance à fléau, face à la poudre d'or.", ko: "Non… cet objet a une autre fonction. Regarde encore les poids sur ma table." },
};

/* ---------- Postes de mini-jeux en plein air ---------- */
export const STATIONS = {
  akan: [{ id: 'weaving', x: -16.6, z: -1.9, name: 'Métier à tisser', game: 'weaving' }],
};
