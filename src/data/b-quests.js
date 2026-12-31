
/* =====================================================================
   DONNÉES — MISSIONS
   cat : main (principale) · side (secondaire) · collection · discovery (découverte)
   Objectifs (évalués automatiquement) :
     listen:griot · collect:objet · fiche:objet|plaque · visit:zone · minigame:jeu
     talk:habitant · find:objet perdu · answer:question · chapter:monde · ceremony
   auto:true → la mission démarre seule ; sinon elle s'accepte (journal ou habitant).
   Pour ajouter une mission : ajouter une entrée ici, sans toucher au moteur.
   ===================================================================== */
import { WORLDS } from '../js/10-config-data.js';
export const QUESTS = [
  /* ----- Quête principale ----- */
  { id: 'memoire', cat: 'main', world: null, auto: true, diff: 3, title: 'La Quête de la Mémoire Ancestrale',
    desc: "L'Ancien t'a confié une mission : visiter les quatre territoires et reconstituer la mémoire en rassemblant leurs fragments.",
    objectives: [{ t: 'chapter', v: 0 }, { t: 'chapter', v: 1 }, { t: 'chapter', v: 2 }, { t: 'chapter', v: 3 }, { t: 'ceremony' }],
    reward: { xp: 300 } },

  /* ----- Chapitre 1 : Royaume Akan ----- */
  { id: 'akan-m1', cat: 'main', world: 0, auto: true, diff: 1, title: 'Rencontrer le premier Griot',
    desc: "L'Ancien t'envoie auprès de Nanan Kouassi Yao, sage de la cour royale.",
    objectives: [{ t: 'listen', v: 'nanan' }], reward: { xp: 50 } },
  { id: 'akan-m2', cat: 'main', world: 0, auto: true, requires: ['akan-m1'], diff: 2, title: 'Les voix de la cour',
    desc: 'Écoute les deux autres sages du royaume, puis retrouve le dja, révélé dans la maison du trésor, près du palais.',
    objectives: [{ t: 'listen', v: 'amenan' }, { t: 'listen', v: 'kouadio' }, { t: 'collect', v: 'dja', text: 'Retrouver le dja dans la maison du trésor' }], reward: { xp: 120 } },
  { id: 'akan-col', cat: 'collection', world: 0, auto: true, diff: 1, title: 'Les quatre trésors akan',
    desc: 'Rassemble les quatre objets du Royaume Akan dans ta Besace.', objectives: [{ t: 'collect', v: 'kita' }, { t: 'collect', v: 'bia' }, { t: 'collect', v: 'okyeame' }, { t: 'collect', v: 'dja' }], reward: { xp: 80 } },
  { id: 'akan-d1', cat: 'discovery', world: 0, auto: true, requires: ['akan-m1'], diff: 1, title: "L'histoire du tabouret royal",
    desc: 'Découvre le tabouret royal dans la cour du palais, puis consulte sa fiche complète (Besace ou Musée).',
    objectives: [{ t: 'collect', v: 'bia' }, { t: 'fiche', v: 'bia' }], reward: { xp: 50 } },
  { id: 'akan-d2', cat: 'discovery', world: 0, giver: 'akan-orfevre', requires: ['akan-m1'], diff: 2, title: "Le poids de l'or",
    desc: "Maître Kassi, l'orfèvre, veut vérifier que tu sais reconnaître un poids à peser l'or.", seq: true,
    objectives: [{ t: 'visit', v: 'akan-tresor' }, { t: 'fiche', v: 'plaque-or', text: "Lire le panneau sur les poids à peser l'or" }, { t: 'answer', v: 'q-dja', text: "Identifier un poids à peser l'or (Maître Kassi)" }],
    offer: "Tu t'intéresses aux poids à peser l'or ? Lis le panneau de la maison du trésor, puis reviens me voir : je te poserai une question.", reward: { xp: 80 } },
  { id: 'akan-mg', cat: 'discovery', world: 0, auto: true, requires: ['akan-m1'], diff: 2, title: "L'atelier du tissage",
    desc: "Près de l'atelier de Mère Amenan, essaie le métier à tisser : choisis les fils et reconstitue une bande de kita.",
    objectives: [{ t: 'visit', v: 'akan-tissage' }, { t: 'minigame', v: 'weaving' }], reward: { xp: 70 } },
  { id: 'akan-s1', cat: 'side', world: 0, giver: 'akan-marchande', diff: 1, title: 'La calebasse perdue', fiction: true,
    desc: "Adjoua, la commerçante, a égaré une calebasse décorée sur le chemin de la place cérémonielle.", seq: true,
    objectives: [{ t: 'find', v: 'calebasse' }, { t: 'talk', v: 'akan-marchande', text: 'Rapporter la calebasse à Adjoua' }],
    offer: "Aïe aïe… J'ai perdu ma calebasse décorée en revenant de la place cérémonielle, vers l'est. Tu pourrais la chercher ?",
    thanks: 'Ma calebasse ! Merci, voyageur. Tu as bon cœur.', reward: { xp: 60 } },

  /* ----- Chapitre 2 : Terres Gour ----- */
  { id: 'gour-m1', cat: 'main', world: 1, auto: true, diff: 1, title: 'Le gardien du bois sacré',
    desc: "Rejoins la lisière du bois sacré et écoute le Vieux Silué Nambongo.", objectives: [{ t: 'visit', v: 'gour-bois' }, { t: 'listen', v: 'silue' }], reward: { xp: 60 } },
  { id: 'gour-m2', cat: 'main', world: 1, auto: true, requires: ['gour-m1'], diff: 2, title: 'Les mains qui peignent et qui sculptent',
    desc: 'Écoute le peintre et le sculpteur, puis retrouve la porte sculptée révélée parmi les greniers.',
    objectives: [{ t: 'listen', v: 'sie' }, { t: 'listen', v: 'yeo' }, { t: 'collect', v: 'porte', text: 'Retrouver la porte sculptée près des greniers' }], reward: { xp: 120 } },
  { id: 'gour-col', cat: 'collection', world: 1, auto: true, diff: 1, title: 'Les quatre trésors des Terres Gour',
    desc: 'Rassemble les quatre objets des Terres Gour.', objectives: [{ t: 'collect', v: 'korhogo' }, { t: 'collect', v: 'kpeliye' }, { t: 'collect', v: 'deble' }, { t: 'collect', v: 'porte' }], reward: { xp: 80 } },
  { id: 'gour-d1', cat: 'discovery', world: 1, auto: true, requires: ['gour-m1'], diff: 2, title: 'Les techniques de peinture textile',
    desc: "Entre dans l'atelier du peintre, lis le panneau, puis compose une toile à la table du peintre.",
    objectives: [{ t: 'visit', v: 'gour-atelier' }, { t: 'fiche', v: 'plaque-korhogo', text: "Lire le panneau de l'atelier" }, { t: 'minigame', v: 'korhogo' }], reward: { xp: 90 } },
  { id: 'gour-d2', cat: 'discovery', world: 1, auto: true, requires: ['gour-m1'], diff: 1, title: 'Un visage de la sculpture sénoufo',
    desc: 'Découvre le masque kpeliyé révélé par le Vieux Silué, puis consulte sa fiche complète.',
    objectives: [{ t: 'collect', v: 'kpeliye' }, { t: 'fiche', v: 'kpeliye' }], reward: { xp: 50 } },
  { id: 'gour-s1', cat: 'side', world: 1, giver: 'gour-peintre', diff: 1, title: "Retrouver l'apprenti", fiction: true,
    desc: "Le peintre Ouattara Siaka cherche son apprenti, parti chercher des feuilles du côté des greniers.", seq: true,
    objectives: [{ t: 'talk', v: 'gour-apprenti', text: "Retrouver l'apprenti Tuo Nanga près des greniers" }, { t: 'talk', v: 'gour-peintre', text: "Revenir à l'atelier du peintre" }],
    offer: "Mon apprenti est parti chercher des feuilles pour les teintures, vers les greniers… Il n'est pas revenu. Peux-tu le retrouver ?",
    thanks: "Il arrive enfin ! Merci. Un artisan sans son apprenti, c'est un savoir qui s'arrête.", reward: { xp: 60 } },

  /* ----- Chapitre 3 : Vallées Mandé ----- */
  { id: 'mande-m1', cat: 'main', world: 2, auto: true, diff: 1, title: 'Rencontrer un musicien',
    desc: 'Le djéli Mamadou Diabaté t\'attend sur la place du village.', objectives: [{ t: 'listen', v: 'diabate' }], reward: { xp: 60 } },
  { id: 'mande-m2', cat: 'main', world: 2, auto: true, requires: ['mande-m1'], diff: 2, title: 'Les masques et la danse',
    desc: 'Écoute le gardien des masques dan et la mémoire du Zaouli, puis retrouve le boubou révélé de l\'autre côté de la rivière.',
    objectives: [{ t: 'listen', v: 'gueu' }, { t: 'listen', v: 'tralou' }, { t: 'collect', v: 'boubou', text: 'Retrouver le boubou chez les tisserands' }], reward: { xp: 120 } },
  { id: 'mande-col', cat: 'collection', world: 2, auto: true, diff: 1, title: 'Les quatre trésors des Vallées Mandé',
    desc: 'Rassemble les quatre objets des Vallées Mandé.', objectives: [{ t: 'collect', v: 'zaouli' }, { t: 'collect', v: 'balafon' }, { t: 'collect', v: 'dan' }, { t: 'collect', v: 'boubou' }], reward: { xp: 80 } },
  { id: 'mande-d1', cat: 'discovery', world: 2, auto: true, diff: 2, title: 'Découvrir le balafon',
    desc: 'Rencontre le musicien, écoute son explication, relève le défi du balafon dans la maison du balafon, puis consulte la fiche.', seq: true,
    objectives: [{ t: 'listen', v: 'diabate', text: 'Rencontrer le musicien et écouter son explication' }, { t: 'visit', v: 'mande-balafon' }, { t: 'minigame', v: 'balafon' }, { t: 'fiche', v: 'balafon' }],
    reward: { xp: 100 } },
  { id: 'mande-d2', cat: 'discovery', world: 2, auto: true, requires: ['mande-m1'], diff: 2, title: 'Un objet au pied de la montagne',
    desc: 'Rends-toi au pied de la montagne et retrouve le masque révélé par le gardien des masques dan.',
    objectives: [{ t: 'visit', v: 'mande-montagne' }, { t: 'collect', v: 'dan' }], reward: { xp: 60 } },
  { id: 'mande-s1', cat: 'side', world: 2, giver: 'mande-musicien', diff: 1, title: 'La calebasse du balafon', fiction: true,
    desc: 'Le joueur de balafon a besoin d\'une calebasse laissée près des rizières.', seq: true,
    objectives: [{ t: 'find', v: 'calebasse-b' }, { t: 'talk', v: 'mande-musicien', text: 'Rapporter la calebasse au joueur de balafon' }],
    offer: "Une de mes calebasses s'est fendue. J'en ai laissé une autre près des rizières, à l'est. Tu me la rapporterais ?",
    thanks: 'Parfait ! Écoute comme la lame sonne mieux maintenant.', reward: { xp: 60 } },

  /* ----- Chapitre 4 : Forêts Krou ----- */
  { id: 'krou-m1', cat: 'main', world: 3, auto: true, diff: 1, title: 'La clairière du village',
    desc: 'Explore la clairière du village et rencontre le Vieux Zadi, batteur et messager.', objectives: [{ t: 'visit', v: 'krou-village' }, { t: 'listen', v: 'zadi' }], reward: { xp: 60 } },
  { id: 'krou-m2', cat: 'main', world: 3, auto: true, requires: ['krou-m1'], diff: 3, title: 'Les voix de la forêt',
    desc: 'Explore la clairière des masques, écoute les deux autres sages et retrouve la corne d\'appel près de la rivière.',
    objectives: [{ t: 'visit', v: 'krou-masques' }, { t: 'listen', v: 'glao' }, { t: 'listen', v: 'gnahore' }, { t: 'collect', v: 'corne', text: "Retrouver la corne d'appel près de la rivière" }], reward: { xp: 130 } },
  { id: 'krou-col', cat: 'collection', world: 3, auto: true, diff: 1, title: 'Les quatre trésors des Forêts Krou',
    desc: 'Rassemble les quatre objets des Forêts Krou.', objectives: [{ t: 'collect', v: 'raphia' }, { t: 'collect', v: 'we' }, { t: 'collect', v: 'tambour' }, { t: 'collect', v: 'corne' }], reward: { xp: 80 } },
  { id: 'krou-d1', cat: 'discovery', world: 3, auto: true, requires: ['krou-m1'], diff: 2, title: 'Les traditions de fabrication',
    desc: "Visite l'atelier du raphia, parle à la tisserande et découvre le pagne de raphia et sa fiche.",
    objectives: [{ t: 'visit', v: 'krou-raphia' }, { t: 'talk', v: 'krou-tisserande' }, { t: 'collect', v: 'raphia' }, { t: 'fiche', v: 'raphia' }], reward: { xp: 80 } },
  { id: 'krou-d2', cat: 'discovery', world: 3, auto: true, requires: ['krou-m1'], diff: 3, title: 'La mémoire des masques',
    desc: 'Dans la case de la mémoire, lis le panneau puis apprends à reconnaître les masques sans les confondre.',
    objectives: [{ t: 'visit', v: 'krou-memoire' }, { t: 'fiche', v: 'plaque-masques', text: 'Lire le panneau de la case' }, { t: 'minigame', v: 'masks' }], reward: { xp: 100 } },
  { id: 'krou-s1', cat: 'side', world: 3, giver: 'krou-pecheur', diff: 1, title: 'La nasse du pêcheur', fiction: true,
    desc: 'Gnago, le pêcheur, a perdu sa nasse sur le sentier du fromager.', seq: true,
    objectives: [{ t: 'find', v: 'nasse' }, { t: 'talk', v: 'krou-pecheur', text: 'Rapporter la nasse à Gnago' }],
    offer: "Ma nasse ! Je l'ai posée sur le sentier du grand fromager, au sud-ouest, et je ne la retrouve plus…",
    thanks: 'Ah, merci ! Ce soir, il y aura du poisson pour tout le monde.', reward: { xp: 60 } },

  /* ----- Chapitre final ----- */
  { id: 'final', cat: 'main', world: 0, requiresAll16: true, auto: true, diff: 3, title: 'La cérémonie de transmission',
    desc: "Les seize objets sont réunis. Retourne au Royaume Akan et parle à l'Ancien, près de l'entrée du village, pour la cérémonie.",
    objectives: [{ t: 'ceremony', text: "Rejoindre l'Ancien au Royaume Akan pour la cérémonie" }], reward: { xp: 200 } },
];

/* =====================================================================
   PROGRESSION — niveaux (configurables), XP et succès
   ===================================================================== */
export const LEVELS = [
  { xp: 0, title: 'Jeune initié' },
  { xp: 250, title: 'Explorateur' },
  { xp: 700, title: 'Apprenti de la mémoire' },
  { xp: 1400, title: 'Disciple des Griots' },
  { xp: 2300, title: 'Gardien du patrimoine' },
  { xp: 2900, title: 'Porteur de paroles' },
  { xp: 3500, title: 'Ami des quatre terres' },
  { xp: 4100, title: 'Veilleur du feu' },
  { xp: 4700, title: 'Voix du voyage' },
  { xp: 5300, title: 'Passeur de mémoire' },
];
export const XP = { griot: 40, object: 60, zone: 15, fiche: 10, npc: 5, answer: 20, minigame: [40, 60, 90], achievement: 25 };

export const ACHIEVEMENTS = [
  { id: 'premier-pas', icon: '👣', name: 'Premier pas', desc: 'Découvrir un village.', test: S => S.visited.size >= 1 },
  { id: 'premiere-memoire', icon: '🏺', name: 'Première mémoire', desc: 'Collecter un premier objet.', test: S => S.collected.size >= 1 },
  { id: 'disciple', icon: '🗣️', name: 'Disciple des Griots', desc: "Rencontrer les trois sages d'un monde.", test: S => WORLDS.some(w => w.griots.every(g => S.heard.has(g.id))) },
  { id: 'explorateur', icon: '🧭', name: 'Explorateur', desc: 'Visiter les quatre territoires.', test: S => S.visited.size >= 4 },
  { id: 'gardien', icon: '🛡️', name: 'Gardien des traditions', desc: 'Terminer toutes les missions de découverte.', test: S => QUESTS.filter(q => q.cat === 'discovery').every(q => S.questDone(q.id)) },
  { id: 'memoire-vivante', icon: '🌳', name: 'Mémoire vivante', desc: 'Découvrir les 16 objets.', test: S => S.collected.size >= 16 },
  { id: 'balafoniste', icon: '🎶', name: 'Doigts de balafoniste', desc: 'Réussir le défi du balafon.', test: S => S.mgWon('balafon') },
  { id: 'virtuose', icon: '🌟', name: 'Virtuose', desc: 'Réussir le défi du balafon au niveau avancé.', test: S => S.mgWon('balafon', 2) },
  { id: 'peintre', icon: '🎨', name: 'Main de peintre', desc: 'Réussir une toile de Korhogo.', test: S => S.mgWon('korhogo') },
  { id: 'regard', icon: '🎭', name: 'Regard attentif', desc: 'Réussir la mémoire des masques.', test: S => S.mgWon('masks') },
  { id: 'tisserand', icon: '🧵', name: 'Fil après fil', desc: "Réussir l'atelier du tissage.", test: S => S.mgWon('weaving') },
  { id: 'conservateur', icon: '🏛️', name: 'Conservateur', desc: 'Visiter le musée et consulter 5 fiches.', test: S => S.museumVisited && S.fiches.size >= 5 },
  { id: 'douze-voix', icon: '👂', name: 'Les douze voix', desc: 'Écouter les douze Griots.', test: S => S.heard.size >= 12 },
  { id: 'ami', icon: '🤝', name: 'Ami du village', desc: 'Parler à 10 habitants.', test: S => S.npcTalked.size >= 10 },
  { id: 'serviable', icon: '🧺', name: 'Coup de main', desc: 'Terminer les 4 missions secondaires.', test: S => QUESTS.filter(q => q.cat === 'side').every(q => S.questDone(q.id)) },
  { id: 'veillee', icon: '🌙', name: 'Veillée', desc: 'Explorer un village à la nuit tombée.', test: S => !!S.sawNight },
  { id: 'transmission', icon: '🔥', name: 'Passeur de mémoire', desc: 'Vivre la cérémonie de transmission.', test: S => S.questDone('final') },
];
