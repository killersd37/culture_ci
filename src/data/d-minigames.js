
/* =====================================================================
   DONNÉES — MINI-JEUX CULTURELS
   Les explications reprennent les fiches du jeu ; aucune signification
   symbolique n'est inventée pour les motifs.
   ===================================================================== */
export const LEVEL_NAMES = ['Débutant', 'Intermédiaire', 'Avancé'];

export const MG_INFO = {
  balafon: { name: 'Le défi du balafon', icon: '🎶', world: 2,
    intro: "Le balafon est un xylophone : des lames de bois frappées avec des mailloches, amplifiées par des calebasses. On l'apprend souvent par l'écoute et l'imitation.",
    rules: ['Écoute la séquence jouée par le maître.', 'Reproduis-la en touchant les lames dans le même ordre (ou touches 1 à 7).', 'À chaque manche, la séquence s\'allonge.', 'Une erreur coûte une vie : la séquence est rejouée.'] },
  korhogo: { name: "L'art de Korhogo", icon: '🎨', world: 1,
    intro: "Sur les toiles de Korhogo, les peintres tracent animaux, personnages et masques sur un coton tissé à la main. Les significations varient selon les peintres : on se concentre ici sur la composition.",
    variants: [['puzzle', 'Puzzle : recomposer la toile'], ['motifs', 'Compléter la toile']],
    rules: ['Observe la toile modèle : elle a été découpée en pièces.', 'Choisis une pièce dans la réserve, puis touche la case où elle va. Touche une pièce posée pour la reprendre.', 'Au niveau avancé, certaines pièces sont tournées : touche de nouveau la pièce choisie (ou appuie sur R) pour la faire pivoter.', 'Appuie sur « Terminer » quand ta toile est recomposée.'],
    rulesMotifs: ['Observe la toile modèle.', 'Choisis un motif dans la palette, puis touche une case vide de ta toile pour l\'y peindre.', 'Reproduis le modèle, puis valide ta composition.', 'Au niveau avancé, le modèle disparaît après quelques secondes.'] },
  masks: { name: 'La mémoire des masques', icon: '🎭', world: 3,
    intro: "Chaque masque appartient à une communauté, à une institution et à un contexte précis. Les masques du jeu sont des évocations stylisées : on apprend à les distinguer, jamais à les confondre.",
    rules: ['Observe le modèle 3D (fais-le tourner en le faisant glisser).', 'Réponds aux questions à partir de ce que tu as appris dans les fiches.', 'Au niveau avancé, mémorise aussi la place de chaque masque avant qu\'ils soient voilés.', 'Chaque réponse est suivie d\'une explication.'] },
  weaving: { name: "L'atelier du tissage", icon: '🧵', world: 0,
    intro: "Le kita est tissé sur un métier étroit, en longues bandes ensuite cousues côte à côte. Les motifs de cet atelier sont des exercices inventés pour le jeu, pas des motifs traditionnels nommés.",
    rules: ['Choisis les bobines de fil nécessaires au modèle.', 'Pour chaque rang, sélectionne la couleur puis passe la navette (bouton ou Espace).', 'Reconstitue chaque bande comme sur le modèle.', 'Au niveau avancé, la navette passe toute seule au bout de quelques secondes.'] },
};

export const BALAFON_LEVELS = [
  { bars: 5, start: 3, rounds: 5, need: 3, lives: 3, tempo: 650 },
  { bars: 5, start: 4, rounds: 6, need: 4, lives: 2, tempo: 520 },
  { bars: 7, start: 4, rounds: 8, need: 6, lives: 1, tempo: 410 },
];

export const KORHOGO_MOTIFS = {
  oiseau: 'Oiseau (calao)', poisson: 'Poisson', tortue: 'Tortue', cameleon: 'Caméléon',
  crocodile: 'Crocodile', serpent: 'Serpent', personnage: 'Personnage', masque: 'Masque',
};
export const KORHOGO_NOTE = "Animaux, personnages et masques sont souvent cités parmi les motifs des toiles de Korhogo. Leurs significations varient selon les peintres et les récits : elles ne sont pas détaillées ici, faute de source vérifiée.";
// Puzzle de l'atlas : la toile est découpée en pièces à remettre en place (rotation au niveau avancé)
export const KORHOGO_PUZZLE = [{ cols: 3, rows: 2, rotate: false }, { cols: 4, rows: 3, rotate: false }, { cols: 4, rows: 3, rotate: true }];
export const KORHOGO_LEVELS = [
  { cols: 3, rows: 3, empty: 4, hideAfter: 0 },
  { cols: 4, rows: 3, empty: 6, hideAfter: 0 },
  { cols: 4, rows: 4, empty: 9, hideAfter: 8 },
];

export const MASK_IDS = ['kpeliye', 'dan', 'zaouli', 'we'];
export const MASK_ORIGINS = { kpeliye: 'Sénoufo (Terres Gour)', dan: 'Dan ou Yacouba (région de Man)', zaouli: 'Gouro (centre-ouest)', we: 'Wè : Guéré et Wobé (ouest)' };
export const MASK_FEATURES = [
  { mask: 'kpeliye', q: 'Quelle caractéristique décrit souvent le masque kpeliyé ?', a: 'Un visage fin encadré de projections latérales, souvent appelées « jambes »',
    w: ['Des yeux tubulaires et de nombreux matériaux ajoutés', 'Une coiffe aux couleurs vives ornée de formes animales'], ex: "Le kpeliyé sénoufo associe des éléments humains et animaux ; il est porté avec un costume lors de certaines cérémonies, notamment funéraires." },
  { mask: 'we', q: "Qu'est-ce qui caractérise de nombreux masques wè ?", a: 'Le bois sculpté associé à de nombreux matériaux : tissu, fibres, clochettes, clous…',
    w: ['Un visage ovale et parfaitement lisse', 'Des projections latérales appelées « jambes »'], ex: 'Les masques wè, selon leur rang, peuvent juger, régler des conflits, divertir ou accompagner des cérémonies.' },
  { mask: 'dan', q: 'Selon les fiches du jeu, que désigne le terme « glé » en langue dan ?', a: "L'esprit qui se manifeste à travers le masque et son costume",
    w: ['Le bois utilisé pour sculpter le masque', 'Le nom donné au sculpteur'], ex: 'Les masques dan ont des rôles variés : certains jugent, d\'autres chantent, divertissent ou courent lors de compétitions.' },
  { mask: 'zaouli', q: 'Quelle reconnaissance le Zaouli a-t-il reçue en 2017 ?', a: "Une inscription sur la Liste représentative du patrimoine culturel immatériel de l'humanité (UNESCO)",
    w: ['Un classement comme monument historique', 'Aucune : c\'est une danse inventée récemment'], ex: "Le Zaouli, musique et danse populaires des communautés gouro, est inscrit par l'UNESCO depuis 2017 (référence vérifiée)." },
  { mask: null, q: 'Pourquoi ne faut-il pas confondre ces masques ?', a: 'Chacun appartient à une communauté, une institution et un contexte précis',
    w: ['Ils ont tous la même fonction', 'Ce sont de simples objets de décoration'], ex: "Fête, justice, initiation, funérailles… chaque masque a son propre contexte, et une partie de sa signification est réservée aux initiés." },
];
export const MASK_LEVELS = [{ origin: 4, feature: 0, memory: 0, timer: 0 }, { origin: 3, feature: 3, memory: 0, timer: 0 }, { origin: 2, feature: 4, memory: 2, timer: 15 }];

export const THREADS = [
  { id: 'or', name: 'Or', c: '#e8b030' }, { id: 'vert', name: 'Vert', c: '#2e7d32' }, { id: 'rouge', name: 'Rouge', c: '#b8322a' },
  { id: 'noir', name: 'Noir', c: '#1e1610' }, { id: 'bleu', name: 'Bleu', c: '#2a4a9a' }, { id: 'blanc', name: 'Blanc', c: '#f2efe6' },
  { id: 'orange', name: 'Orange', c: '#e07a1f' }, { id: 'violet', name: 'Violet', c: '#6a3a8a' },
];
export const WEAVING_LEVELS = [
  { threads: ['or', 'vert', 'rouge'], strips: [[0, 0, 1, 2, 2, 1, 0, 0]], timer: 0 },
  { threads: ['or', 'vert', 'rouge', 'noir'], strips: [[0, 0, 3, 1, 1, 3, 0, 0, 2, 2], [2, 2, 0, 3, 3, 0, 2, 2, 1, 1]], timer: 0 },
  { threads: ['or', 'bleu', 'rouge', 'noir'], strips: [[0, 3, 0, 1, 1, 0, 3, 0, 2, 2, 0, 0], [3, 3, 2, 0, 0, 2, 3, 3, 1, 0, 1, 0], [0, 1, 1, 0, 2, 3, 2, 0, 1, 1, 0, 3]], timer: 4 },
];
