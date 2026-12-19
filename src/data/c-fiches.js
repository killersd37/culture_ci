import { OBJECTS } from '../js/10-config-data.js';

/* =====================================================================
   DONNÉES — FICHES CULTURELLES & MUSÉE
   Règle : aucun champ n'est rempli « pour remplir ». Une information non
   vérifiée porte status 'a-verifier' ; un champ inconnu vaut null et
   s'affiche « Non renseigné ». Les sources citées ont été consultées ;
   les « pistes » sont des institutions à consulter, pas des sources.
   Pour ajouter un objet au musée sans toucher au moteur :
     registerArtifact({ id, name, sub, model, room, world, ...fiche })
   ===================================================================== */
export const VERIF = {
  verifie: 'Vérifié (source citée)',
  partiel: 'Partiellement vérifié',
  synthese: 'Synthèse générale — à faire valider',
  'a-verifier': 'À vérifier',
};
export const PISTES = ["Musée des Civilisations de Côte d'Ivoire (Abidjan)", 'Collections en ligne des grands musées (catalogues, notices)', 'Spécialistes et détenteurs de la tradition concernée'];
export const UNESCO_BALAFON = { label: "UNESCO — Pratiques et expressions culturelles liées au balafon des communautés sénoufo du Mali, du Burkina Faso et de la Côte d'Ivoire (inscription 2012 ; élargie en 2024 : balafon et kolintang).", url: 'https://ich.unesco.org/fr/RL/les-pratiques-et-expressions-culturelles-liees-au-balafon-des-communautes-senoufo-du-mali-du-burkina-faso-et-de-cote-d-ivoire-00849', checked: '2026-12-14' };
export const UNESCO_ZAOULI = { label: "UNESCO — Zaouli, musique et danse populaires des communautés gouro de Côte d'Ivoire (inscription 2017, décision 12.COM 11.B.8).", url: 'https://ich.unesco.org/en/RL/zaouli-popular-music-and-dance-of-the-guro-communities-in-cte-divoire-01255', checked: '2026-12-14' };

export const MUSEUM_ROOMS = [
  { id: 'textiles', short: 'Textiles', name: 'Salle des textiles', color: 0xb8622e, accent: 0xD49A2A, pattern: 'kita' },
  { id: 'masques', short: 'Masques', name: 'Salle des masques', color: 0x3a2a1e, accent: 0xb8322a, pattern: 'stripes:0x3a2a1e:0x5a3a22' },
  { id: 'instruments', short: 'Instruments', name: 'Salle des instruments', color: 0x2f5a3a, accent: 0xf0b938, pattern: 'stripes:0x2f5a3a:0x234E36' },
  { id: 'ceremonie', short: 'Objets royaux', name: 'Salle des objets royaux et cérémoniels', color: 0x7a2a1a, accent: 0xf0b938, pattern: 'kita2' },
  { id: 'sculptures', short: 'Sculptures', name: 'Salle des sculptures', color: 0x8a6a44, accent: 0x1E1610, pattern: 'korhogo' },
  { id: 'archives', short: 'Archives', name: 'Salle des archives culturelles', color: 0x2a3a5a, accent: 0xF9F5EB, pattern: 'indigo' },
];

// Fiches structurées (s : statut de vérification du champ)
export const FICHES = {
  kita: { room: 'textiles', localName: { v: 'kita', s: 'a-verifier', note: "Terme d'usage courant en Côte d'Ivoire pour ce tissage ; orthographe et usage selon les communautés à vérifier." },
    community: 'Aire culturelle akan (notamment Baoulé, Agni, Abron)', region: "Centre et est de la Côte d'Ivoire",
    materials: { v: "Coton ; d'autres fibres ont pu être utilisées selon les époques.", s: 'a-verifier' },
    technique: { v: 'Tissage sur métier étroit en longues bandes, ensuite cousues côte à côte.', s: 'synthese' },
    sources: [{ label: "AIP (Agence ivoirienne de presse), 2023 — inscription du savoir-faire lié au tissage du pagne en Côte d'Ivoire sur la liste du patrimoine culturel immatériel de l'UNESCO (portée exacte à vérifier dans le dossier UNESCO).", url: 'https://www.aip.ci/cote-divoire-aip-le-savoir-faire-traditionnel-lie-au-tissage-du-pagne-desormais-inscrit-sur-la-liste-du-patrimoine-culturel-immateriel-de-lhumanite-de-lunesco/', checked: '2026-12-14' }], status: 'partiel' },
  dja: { room: 'ceremonie', localName: { v: 'dja', s: 'a-verifier', note: "Désigne l'ensemble (poids, balance, cuillères, boîtes, sac) ; terme à confirmer selon les langues akan." },
    community: 'Aire culturelle akan', region: "Centre et est de la Côte d'Ivoire",
    materials: { v: 'Poids en laiton (alliage de cuivre) ; balance, cuillères et boîtes métalliques ; sac en tissu ou en peau.', s: 'synthese' },
    technique: { v: 'Fonte à la cire perdue pour les poids.', s: 'synthese' }, sources: [], status: 'synthese' },
  bia: { room: 'ceremonie', localName: { v: 'bia', s: 'a-verifier', note: 'Nom utilisé dans le jeu ; à confirmer selon les langues akan de Côte d\'Ivoire.' },
    community: 'Aire culturelle akan', region: "Centre et est de la Côte d'Ivoire",
    materials: { v: 'Bois, sculpté dans une seule pièce.', s: 'synthese' }, technique: { v: 'Sculpture sur bois.', s: 'synthese' }, sources: [], status: 'synthese' },
  okyeame: { room: 'ceremonie', localName: { v: 'okyeame (twi)', s: 'partiel', note: 'Terme twi désignant la fonction de porte-parole ; les équivalents dans les langues akan de Côte d\'Ivoire sont à vérifier.' },
    community: 'Cours royales akan', region: "Centre et est de la Côte d'Ivoire ; Ghana",
    materials: { v: "Bois sculpté, souvent recouvert de feuille d'or au sommet.", s: 'synthese' }, technique: { v: "Sculpture, puis application de feuille d'or.", s: 'synthese' }, sources: [], status: 'synthese' },
  korhogo: { room: 'textiles', localName: null, community: 'Sénoufo', region: "Région de Korhogo (nord de la Côte d'Ivoire)",
    materials: { v: 'Toile de coton tissée à la main ; teintures souvent décrites comme à base de boue fermentée et de décoctions végétales.', s: 'synthese' },
    technique: { v: 'Bandes de coton cousues, puis motifs peints au pinceau ou à la lame.', s: 'synthese' }, sources: [], status: 'synthese' },
  kpeliye: { room: 'masques', localName: { v: 'kpeliyé', s: 'partiel', note: 'Terme employé dans la littérature muséale ; orthographe variable.' },
    community: 'Sénoufo', region: "Nord de la Côte d'Ivoire",
    materials: { v: 'Bois sculpté ; costume associé.', s: 'synthese' }, technique: { v: 'Sculpture sur bois.', s: 'synthese' }, sources: [], status: 'synthese' },
  deble: { room: 'sculptures', localName: { v: 'déblé', s: 'partiel', note: 'Terme employé dans la littérature muséale.' },
    community: 'Sénoufo', region: "Nord de la Côte d'Ivoire",
    materials: { v: 'Bois.', s: 'synthese' }, technique: { v: 'Sculpture sur bois, par des sculpteurs spécialisés.', s: 'synthese' }, sources: [], status: 'synthese' },
  porte: { room: 'sculptures', localName: null, community: 'Sénoufo', region: "Nord de la Côte d'Ivoire",
    materials: { v: 'Bois.', s: 'synthese' }, technique: { v: 'Sculpture en relief.', s: 'synthese' }, sources: [], status: 'synthese' },
  zaouli: { room: 'masques', localName: { v: 'Zaouli', s: 'verifie', note: 'Nom de la danse et du masque.' },
    community: 'Gouro', region: "Centre-ouest de la Côte d'Ivoire (départements de Bouaflé et de Zuénoula)",
    materials: { v: 'Bois sculpté et peint ; costume.', s: 'synthese' }, technique: { v: 'Sculpture et peinture.', s: 'synthese' }, sources: [UNESCO_ZAOULI], status: 'partiel' },
  balafon: { room: 'instruments', localName: { v: 'bala (langues mandé)', s: 'a-verifier', note: 'Les noms varient selon les langues et les communautés.' },
    community: 'Aires mandé et sénoufo notamment', region: "Nord et ouest de la Côte d'Ivoire",
    materials: { v: 'Lames de bois, calebasses servant de résonateurs, cadre en bois, liens ; fines membranes sur les calebasses (matériaux variables).', s: 'synthese' },
    technique: { v: 'Les lames sont taillées et accordées ; les calebasses sont choisies selon la note.', s: 'synthese' }, sources: [UNESCO_BALAFON], status: 'partiel' },
  dan: { room: 'masques', localName: { v: 'glé / gle', s: 'partiel', note: "Terme dan désignant l'esprit qui se manifeste par le masque ; orthographe variable." },
    community: 'Dan (Yacouba)', region: "Région de Man, ouest de la Côte d'Ivoire",
    materials: { v: 'Bois sculpté ; costume en fibres et tissu.', s: 'synthese' }, technique: { v: 'Sculpture sur bois.', s: 'synthese' }, sources: [], status: 'synthese' },
  boubou: { room: 'textiles', localName: null, community: 'Aire mandé (Malinké, Dioula…)', region: "Nord-ouest de la Côte d'Ivoire",
    materials: { v: "Coton teint à l'indigo.", s: 'synthese' }, technique: { v: "Tissage en bandes étroites cousues, teinture à l'indigo par bains successifs, broderie possible.", s: 'synthese' }, sources: [], status: 'synthese' },
  raphia: { room: 'textiles', localName: null, community: 'Dida', region: "Régions de Lakota et de Divo (sud de la Côte d'Ivoire)",
    materials: { v: 'Fibres de palmier raphia.', s: 'synthese' }, technique: { v: 'Tissage, puis teinture par réserve (ligatures ou coutures avant la teinture).', s: 'synthese' }, sources: [], status: 'synthese' },
  we: { room: 'masques', localName: { v: 'glaé', s: 'a-verifier', note: 'Terme cité dans le jeu ; à confirmer auprès des communautés wè.' },
    community: 'Wè (Guéré, Wobé)', region: "Ouest de la Côte d'Ivoire (autour de Guiglo et de Duékoué)",
    materials: { v: "Bois sculpté associé à de nombreux matériaux : tissu, fibres, dents d'animaux, clochettes, clous, cornes.", s: 'synthese' }, technique: { v: 'Sculpture et assemblage.', s: 'synthese' }, sources: [], status: 'synthese' },
  tambour: { room: 'instruments', localName: null, community: "Plusieurs communautés de Côte d'Ivoire", region: "Divers (le modèle présenté est un tambour à fente)",
    materials: { v: 'Tronc de bois évidé.', s: 'synthese' }, technique: { v: 'Évidement par une longue fente aux deux lèvres de hauteurs différentes.', s: 'synthese' }, sources: [], status: 'a-verifier' },
  corne: { room: 'instruments', localName: null, community: "Plusieurs sociétés de Côte d'Ivoire", region: 'Divers',
    materials: { v: 'Ivoire, corne ou bois selon les cas.', s: 'a-verifier' }, technique: { v: 'Trompe traversière à embouchure latérale.', s: 'synthese' }, sources: [], status: 'a-verifier' },
};

// Lutrins de la salle des archives
export const ARCHIVE_LECTERNS = [
  { id: 'lect-voix', name: 'Les voix des anciens', desc: 'Réécouter les récits des Griots', action: 'library' },
  { id: 'lect-doc', name: 'Note documentaire', desc: 'Sources, vérifications et limites', action: 'doc' },
  { id: 'lect-carte', name: 'Carte des aires culturelles', desc: "La Côte d'Ivoire du voyage", action: 'map' },
  { id: 'lect-registre', name: 'Registre des fiches', desc: 'Toutes les fiches du musée', action: 'register' },
];

/** Ajoute un objet au catalogue (et au musée) sans modifier le moteur. */
export function registerArtifact(a) {
  if (OBJECTS[a.id]) { Object.assign(FICHES[a.id] ||= {}, a); return; }
  OBJECTS[a.id] = { world: a.world ?? null, museumOnly: true, ...a };
  FICHES[a.id] = { room: a.room || 'archives', sources: [], status: 'a-verifier', ...a };
}
export function ficheOf(id) { return FICHES[id] || { room: 'archives', sources: [], status: 'a-verifier' }; }
