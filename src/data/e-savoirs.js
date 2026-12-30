/* =====================================================================
   DONNÉES — SAVOIR-FAIRE ET ENQUÊTE (partagées avec la version native)
   SAVOIRS : dans chaque monde, un atelier guidé avant de découvrir un objet.
   Les notes reprennent les fiches du jeu ; rien n'est ajouté sur le plan culturel.
   ENQUETE : fil de l'histoire. C'est une FICTION : ni légende, ni rite réel.
   ===================================================================== */
export const SAVOIRS = {
  kita: { jeu: 'weaving', griot: 'amenan', icone: '🧵',
    fr: { quete: 'Tisse une bande de kita', but: 'Va au métier à tisser : le pagne kita t’attend ensuite.', avant: 'Avant de découvrir le pagne kita, tisse une bande au métier. Suis le trait doré.', bravo: 'Ta bande est tissée !', suite: 'Va découvrir le pagne', retour: 'Ta bande est tissée : va découvrir le pagne kita.',
      note: 'Le kita est tissé en longues bandes étroites, ensuite cousues côte à côte. Le motif de cet exercice est inventé pour le jeu.' },
    en: { quete: 'Weave a strip of kita', but: 'Go to the loom: the kita cloth awaits you afterwards.', avant: 'Before discovering the kita cloth, weave a strip at the loom. Follow the golden line.', bravo: 'Your strip is woven!', suite: 'Go and discover the cloth', retour: 'Your strip is woven: go and discover the kita cloth.',
      note: 'Kita is woven in long narrow strips, then sewn side by side. The pattern in this exercise was invented for the game.' } },
  korhogo: { jeu: 'korhogo', griot: 'sie', icone: '🎨',
    fr: { quete: 'Compose une toile', but: 'Va à la table du peintre : la toile de Korhogo t’attend ensuite.', avant: 'Avant de découvrir la toile de Korhogo, compose la tienne à la table du peintre. Suis le trait doré.', bravo: 'Ta toile est composée !', suite: 'Va découvrir la toile', retour: 'Ta toile est composée : va découvrir la toile de Korhogo.',
      note: 'Animaux, personnages et masques sont souvent cités parmi les motifs des toiles de Korhogo. Leurs significations varient selon les peintres et les récits.' },
    en: { quete: 'Compose a cloth', but: 'Go to the painter’s table: the Korhogo cloth awaits you afterwards.', avant: 'Before discovering the Korhogo cloth, compose your own at the painter’s table. Follow the golden line.', bravo: 'Your cloth is composed!', suite: 'Go and discover the cloth', retour: 'Your cloth is composed: go and discover the Korhogo cloth.',
      note: 'Animals, people and masks are often mentioned among the motifs of Korhogo cloths. Their meanings vary with painters and stories.' } },
  balafon: { jeu: 'balafon', griot: 'diabate', icone: '🎶',
    fr: { quete: 'Joue du balafon', but: 'Va au balafon du maître : celui de Mamadou Diabaté t’attend ensuite.', avant: 'Avant de découvrir ce balafon, joue sur celui du maître. Suis le trait doré.', bravo: 'Tu as bien écouté !', suite: 'Va découvrir le balafon', retour: 'Tu as bien joué : va découvrir le balafon pentatonique.',
      note: 'On apprend souvent le balafon par l’écoute et l’imitation. De nombreux balafons sont accordés sur des gammes de cinq notes, dites pentatoniques.' },
    en: { quete: 'Play the balafon', but: 'Go to the master’s balafon: Mamadou Diabaté’s awaits you afterwards.', avant: 'Before discovering this balafon, play the master’s one. Follow the golden line.', bravo: 'You listened well!', suite: 'Go and discover the balafon', retour: 'You played well: go and discover the pentatonic balafon.',
      note: 'The balafon is often learnt by listening and imitating. Many balafons are tuned to five-note scales, called pentatonic.' } },
  we: { jeu: 'masks', griot: 'glao', icone: '🎭',
    fr: { quete: 'Apprends à distinguer les masques', but: 'Va à la table des masques : le masque wè t’attend ensuite.', avant: 'Avant de découvrir ce masque, apprends à ne pas le confondre avec d’autres, à la table des masques. Suis le trait doré.', bravo: 'Tu sais les distinguer !', suite: 'Va découvrir le masque', retour: 'Tu sais distinguer les masques : va découvrir le masque wè.',
      note: 'Chaque masque appartient à une communauté, à une institution et à un contexte précis. Les modèles du jeu sont des évocations stylisées.' },
    en: { quete: 'Learn to tell the masks apart', but: 'Go to the mask table: the Wè mask awaits you afterwards.', avant: 'Before discovering this mask, learn not to confuse it with others, at the mask table. Follow the golden line.', bravo: 'You can tell them apart!', suite: 'Go and discover the mask', retour: 'You can tell the masks apart: go and discover the Wè mask.',
      note: 'Each mask belongs to a specific community, institution and context. The models in the game are stylised evocations.' } },
};

export const ENQUETE = {
  titre: 'L’enquête : la page déchirée', question: 'Qui a déplacé les seize objets, et pourquoi ?',
  morceaux: ['« Personne n’a volé les seize objets.', 'Je les ai confiés moi-même aux griots,', 'car un objet sans son récit devient muet.', 'Celui qui saura écouter saura les raconter. »'],
  vide: 'Morceau manquant', aide: 'Un morceau t’attend à la fin de chaque territoire.', complet: 'La page est complète. Reviens au Royaume Akan : la cérémonie dira qui l’a écrite.',
  resolu: 'Mystère résolu : c’est l’Ancien qui avait écrit la page.', note: 'Histoire inventée pour le jeu.',
};
