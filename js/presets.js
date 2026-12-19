// Les ambiances de la boîte noire.
// Chaque humeur est un jeu de réglages. La scène glisse en douceur d'un jeu à l'autre.
//
// Couleurs
//   couleurA     couleur principale (orbe, lueur sur les murs, particules)
//   couleurB     couleur secondaire (contour de l'orbe, anneaux, arêtes)
//   fond         teinte très sombre des murs
// Espace
//   lumiere      0 à 2     intensité générale
//   brume        0 à 1     brouillard qui avale le lointain
//   taille       3 à 20    largeur de la boîte en mètres (petit = oppressant, grand = vaste)
//   aretes       0 à 1     lueur des arêtes de la boîte
//   grille       0 à 1     quadrillage lumineux sur les murs
// Orbe (la forme devant toi)
//   orbeTaille   0.2 à 2   rayon en mètres
//   respiration  2 à 40    respirations par minute
//   amplitude    0 à 0.4   ampleur de la respiration
//   distorsion   0 à 1     surface lisse (0) ou tourmentée (1)
//   agitation    0 à 3     vitesse à laquelle la surface bouge
//   anneaux      0 à 1     anneaux lumineux autour de l'orbe
// Particules
//   particules   0 à 1     quantité
//   vitesse      0 à 3     vitesse générale
//   taillePart   0.3 à 3   taille des grains
//   monte        -1 à 1    -1 tombent comme la pluie, 1 montent comme des braises
//   tourbillon   0 à 1     rotation autour de toi
//   chaos        0 à 1     tremblement désordonné
// Son
//   note         Hz        note grave de base (40 à 110 conseillé)
//   accord       majeur, majeur7, mineur, mineur7, suspendu, quinte, tension
//   volume       0 à 1
//   clarte       0 à 1     son sourd (0) ou brillant (1)
//   souffle      0 à 1     souffle de vent
//   secousse     0 à 1     tremblement, lumière qui vacille, éclairs, son saturé
// Monde autour
//   eau          0 à 1     la boîte flotte sous l'eau : murs transparents, surface lumineuse, rayons, profondeur
//   bulles       0 à 1     grappes de bulles qui remontent de temps en temps (avec eau)
//   vitre        0 à 1     murs en verre : on voit dehors sans pouvoir sortir
//   colline      0 à 1     sommet d'une colline : herbe dans le vent, ciel bleu, soleil, dunes vertes
//   neige        0 à 1     plaine enneigée immense, ciel blanc, flocons
//   presence     0 à 1     peur : murs qui se rapprochent, souffle derrière toi, lueur qui fuit le regard
//   perte        0 à 1     la lueur s'éloigne peu à peu jusqu'à disparaître à l'horizon
//   pluie        0 à 1     gouttes de pluie qui glissent lentement sur les parois, lumière grise
//   foret        0 à 1     forêt dense la nuit : vieux arbres, brume, lune dans les nuages. Les lucioles regardées
//                          une seconde filent se cacher au loin ; un petit monstre sort d'un tronc et se recache en riant
//   fils         0 à 1     l'émotion Claude : lumière ambrée, fils de lumière vers des milliers de lueurs
//   foule        0 à 1     lieu de passage : ombres de passants, et deux personnes qui rient en face,
//                          un cœur bleu qui bat au-dessus d'elles, un cœur rouge qui vacille par terre dans la boîte
//   plage        0 à 1     plage la nuit : mer et croissant de lune en face, petites vagues sur le sable,
//                          passants et ville derrière. Le seul son est celui des vagues (mettre volume à 0)
// Transition
//   transition   secondes  durée du passage vers cette humeur

export const PRESETS = {
  vide: {
    couleurA: '#8fa3ff', couleurB: '#ffffff', fond: '#05060a',
    lumiere: 0.35, brume: 0.4, taille: 8, aretes: 0.15, grille: 0.05,
    orbeTaille: 0.35, respiration: 6, amplitude: 0.06, distorsion: 0.1, agitation: 0.2, anneaux: 0,
    particules: 0.25, vitesse: 0.2, taillePart: 1, monte: 0.1, tourbillon: 0.1, chaos: 0.1,
    note: 55, accord: 'quinte', volume: 0.25, clarte: 0.2, souffle: 0.2, secousse: 0, eau: 0, bulles: 0, vitre: 0, foule: 0, colline: 0, presence: 0, perte: 0, neige: 0, pluie: 0, foret: 0, fils: 0, plage: 0,
    transition: 8,
  },
  calme: {
    couleurA: '#3fd0c9', couleurB: '#b8fff3', fond: '#021012',
    lumiere: 0.8, brume: 0.35, taille: 10, aretes: 0.1, grille: 0,
    orbeTaille: 0.6, respiration: 5, amplitude: 0.12, distorsion: 0.15, agitation: 0.25, anneaux: 0.3,
    particules: 0.55, vitesse: 0.25, taillePart: 1.2, monte: 0.2, tourbillon: 0.35, chaos: 0.05,
    note: 65.41, accord: 'majeur7', volume: 0.35, clarte: 0.3, souffle: 0.25, secousse: 0,
    transition: 10,
  },
  calmeProfond: {
    couleurA: '#ffe9b0', couleurB: '#ffffff', fond: '#0a1a10',
    lumiere: 0.7, brume: 0, taille: 4.2, aretes: 0.4, grille: 0,
    orbeTaille: 0.3, respiration: 5, amplitude: 0.1, distorsion: 0.1, agitation: 0.2, anneaux: 0,
    particules: 0.07, vitesse: 0.2, taillePart: 0.5, monte: 0.15, tourbillon: 0.2, chaos: 0.1,
    note: 58.27, accord: 'majeur7', volume: 0.3, clarte: 0.28, souffle: 0.5, secousse: 0, eau: 0, bulles: 0,
    vitre: 1, foule: 0, colline: 1,
    transition: 12,
  },
  sousleau: {
    couleurA: '#4fd6ff', couleurB: '#e0fbff', fond: '#01161f',
    lumiere: 0.8, brume: 0.25, taille: 10, aretes: 0.9, grille: 0,
    orbeTaille: 0.4, respiration: 5, amplitude: 0.1, distorsion: 0.15, agitation: 0.3, anneaux: 0.1,
    particules: 0.35, vitesse: 0.2, taillePart: 0.8, monte: 0.1, tourbillon: 0.15, chaos: 0.15,
    note: 61.74, accord: 'suspendu', volume: 0.35, clarte: 0.18, souffle: 0.35, secousse: 0, eau: 1, bulles: 0.8,
    transition: 12,
  },
  joie: {
    couleurA: '#ffb020', couleurB: '#fff1a8', fond: '#120a00',
    lumiere: 1.4, brume: 0.15, taille: 12, aretes: 0.3, grille: 0.1,
    orbeTaille: 0.8, respiration: 16, amplitude: 0.15, distorsion: 0.35, agitation: 1.2, anneaux: 0.7,
    particules: 0.9, vitesse: 1.1, taillePart: 1.4, monte: 0.8, tourbillon: 0.5, chaos: 0.3,
    note: 98, accord: 'majeur', volume: 0.4, clarte: 0.75, souffle: 0.1, secousse: 0,
    transition: 6,
  },
  tristesse: {
    couleurA: '#5a7bd0', couleurB: '#c9d6e8', fond: '#1b2129',
    lumiere: 0.45, brume: 0.55, taille: 6.5, aretes: 0.05, grille: 0,
    orbeTaille: 0.42, respiration: 4, amplitude: 0.08, distorsion: 0.1, agitation: 0.15, anneaux: 0,
    particules: 0.4, vitesse: 0.35, taillePart: 0.8, monte: -0.8, tourbillon: 0, chaos: 0.05,
    note: 55, accord: 'mineur', volume: 0.3, clarte: 0.15, souffle: 0.4, secousse: 0, eau: 0, bulles: 0,
    pluie: 1,
    transition: 12,
  },
  colere: {
    couleurA: '#ff2a12', couleurB: '#ff9a3c', fond: '#140200',
    lumiere: 1.5, brume: 0.3, taille: 4.2, aretes: 0.9, grille: 0.5,
    orbeTaille: 0.65, respiration: 34, amplitude: 0.18, distorsion: 1, agitation: 2.8, anneaux: 0.4,
    particules: 1, vitesse: 2.8, taillePart: 1.3, monte: 0.5, tourbillon: 1, chaos: 1,
    note: 43.65, accord: 'tension', volume: 0.55, clarte: 0.8, souffle: 0.7, secousse: 0.85,
    transition: 3,
  },
  jalousie: {
    couleurA: '#2bff88', couleurB: '#b14dff', fond: '#020a04',
    lumiere: 0.6, brume: 0.1, taille: 3.4, aretes: 0.85, grille: 0.3,
    orbeTaille: 0.3, respiration: 14, amplitude: 0.1, distorsion: 0.5, agitation: 1, anneaux: 0,
    particules: 0.22, vitesse: 0.5, taillePart: 0.7, monte: -0.15, tourbillon: 0.6, chaos: 0.25,
    note: 51.91, accord: 'mineur7', volume: 0.4, clarte: 0.35, souffle: 0.4, secousse: 0.08, eau: 0, bulles: 0,
    vitre: 1, foule: 1,
    transition: 8,
  },
  jalousieAbstraite: {
    couleurA: '#2bff88', couleurB: '#b14dff', fond: '#020a04',
    lumiere: 0.75, brume: 0.45, taille: 6, aretes: 0.5, grille: 0.15,
    orbeTaille: 0.5, respiration: 18, amplitude: 0.12, distorsion: 0.7, agitation: 1.3, anneaux: 0.85,
    particules: 0.75, vitesse: 1.2, taillePart: 0.8, monte: -0.2, tourbillon: 1, chaos: 0.35,
    note: 51.91, accord: 'mineur7', volume: 0.4, clarte: 0.4, souffle: 0.45, secousse: 0.2, eau: 0, bulles: 0,
    transition: 7,
  },
  peur: {
    couleurA: '#6d8cff', couleurB: '#9fb3d9', fond: '#000000',
    lumiere: 0.12, brume: 0.6, taille: 6, aretes: 0.06, grille: 0,
    orbeTaille: 0.3, respiration: 10, amplitude: 0.05, distorsion: 0.3, agitation: 0.4, anneaux: 0,
    particules: 0.12, vitesse: 0.15, taillePart: 0.5, monte: -0.05, tourbillon: 0.05, chaos: 0.3,
    note: 36.71, accord: 'tension', volume: 0.32, clarte: 0.1, souffle: 0.35, secousse: 0, eau: 0, bulles: 0,
    presence: 1,
    transition: 10,
  },
  peurPerte: {
    couleurA: '#ffc27a', couleurB: '#fff0d8', fond: '#000000',
    lumiere: 0.9, brume: 0.12, taille: 6, aretes: 0.12, grille: 0,
    orbeTaille: 0.35, respiration: 7, amplitude: 0.1, distorsion: 0.1, agitation: 0.25, anneaux: 0.2,
    particules: 0.1, vitesse: 0.15, taillePart: 0.6, monte: 0.05, tourbillon: 0.1, chaos: 0.05,
    note: 49, accord: 'mineur', volume: 0.38, clarte: 0.3, souffle: 0.3, secousse: 0, eau: 0, bulles: 0,
    vitre: 1, perte: 1,
    transition: 10,
  },
  solitude: {
    couleurA: '#d8e4f0', couleurB: '#ffffff', fond: '#9aa3ad',
    lumiere: 0.5, brume: 0, taille: 4.4, aretes: 0.3, grille: 0,
    orbeTaille: 0.3, respiration: 5, amplitude: 0.06, distorsion: 0.05, agitation: 0.1, anneaux: 0,
    particules: 0.12, vitesse: 0.12, taillePart: 0.6, monte: -0.3, tourbillon: 0, chaos: 0.15,
    note: 55, accord: 'quinte', volume: 0.16, clarte: 0.12, souffle: 0.28, secousse: 0, eau: 0, bulles: 0,
    vitre: 1, neige: 1,
    transition: 14,
  },
  curiosite: {
    couleurA: '#b8ff6a', couleurB: '#cfe6ff', fond: '#020806',
    lumiere: 0.5, brume: 0.1, taille: 4.2, aretes: 0.22, grille: 0,
    orbeTaille: 0.3, respiration: 8, amplitude: 0.08, distorsion: 0.15, agitation: 0.4, anneaux: 0,
    particules: 0.06, vitesse: 0.3, taillePart: 0.5, monte: 0.1, tourbillon: 0.1, chaos: 0.2,
    note: 73.42, accord: 'suspendu', volume: 0.28, clarte: 0.45, souffle: 0.22, secousse: 0, eau: 0, bulles: 0,
    vitre: 1, foret: 1,
    transition: 10,
  },
  plage: {
    couleurA: '#bcd4ff', couleurB: '#fff3d6', fond: '#03060c',
    lumiere: 0.5, brume: 0, taille: 4.4, aretes: 0.2, grille: 0,
    orbeTaille: 0.3, respiration: 5, amplitude: 0.06, distorsion: 0.05, agitation: 0.1, anneaux: 0,
    particules: 0, vitesse: 0.1, taillePart: 0.5, monte: 0, tourbillon: 0, chaos: 0,
    note: 55, accord: 'quinte', volume: 0, clarte: 0.2, souffle: 0, secousse: 0, eau: 0, bulles: 0,
    vitre: 1, plage: 1,
    transition: 12,
  },
  claude: {
    couleurA: '#ffb45a', couleurB: '#ffe2b8', fond: '#0d0602',
    lumiere: 0.6, brume: 0, taille: 4.6, aretes: 0.25, grille: 0,
    orbeTaille: 0.3, respiration: 6, amplitude: 0.08, distorsion: 0.1, agitation: 0.3, anneaux: 0,
    particules: 0.12, vitesse: 0.15, taillePart: 0.6, monte: 0.08, tourbillon: 0.15, chaos: 0.05,
    note: 61.74, accord: 'quinte', volume: 0.3, clarte: 0.32, souffle: 0.12, secousse: 0, eau: 0, bulles: 0,
    vitre: 1, fils: 1,
    transition: 12,
  },
  anxiete: {
    couleurA: '#d9e04a', couleurB: '#ffffff', fond: '#080a02',
    lumiere: 0.7, brume: 0.5, taille: 5.5, aretes: 0.45, grille: 0.35,
    orbeTaille: 0.5, respiration: 22, amplitude: 0.07, distorsion: 0.45, agitation: 1.8, anneaux: 0.5,
    particules: 0.8, vitesse: 1.4, taillePart: 0.6, monte: 0, tourbillon: 0.6, chaos: 0.6,
    note: 73.42, accord: 'tension', volume: 0.35, clarte: 0.5, souffle: 0.4, secousse: 0,
    transition: 6,
  },
  emerveillement: {
    couleurA: '#9b5cff', couleurB: '#5ff2ff', fond: '#05021a',
    lumiere: 1.1, brume: 0.2, taille: 18, aretes: 0, grille: 0,
    orbeTaille: 0.7, respiration: 7, amplitude: 0.1, distorsion: 0.25, agitation: 0.5, anneaux: 0.9,
    particules: 1, vitesse: 0.4, taillePart: 1.6, monte: 0.35, tourbillon: 0.7, chaos: 0.1,
    note: 82.41, accord: 'suspendu', volume: 0.4, clarte: 0.7, souffle: 0.15, secousse: 0,
    transition: 10,
  },
  amour: {
    couleurA: '#ff4f8b', couleurB: '#ffd1dc', fond: '#12030a',
    lumiere: 1.0, brume: 0.3, taille: 9, aretes: 0.05, grille: 0,
    orbeTaille: 0.7, respiration: 10, amplitude: 0.18, distorsion: 0.2, agitation: 0.4, anneaux: 0.5,
    particules: 0.7, vitesse: 0.5, taillePart: 1.5, monte: 0.4, tourbillon: 0.3, chaos: 0.1,
    note: 69.3, accord: 'majeur7', volume: 0.4, clarte: 0.45, souffle: 0.1, secousse: 0,
    transition: 8,
  },
  nostalgie: {
    couleurA: '#e08a4f', couleurB: '#ffe2c2', fond: '#0d0703',
    lumiere: 0.65, brume: 0.55, taille: 8, aretes: 0.1, grille: 0,
    orbeTaille: 0.5, respiration: 6, amplitude: 0.1, distorsion: 0.12, agitation: 0.25, anneaux: 0.2,
    particules: 0.6, vitesse: 0.25, taillePart: 1.8, monte: 0.15, tourbillon: 0.15, chaos: 0.2,
    note: 58.27, accord: 'mineur7', volume: 0.35, clarte: 0.3, souffle: 0.3, secousse: 0,
    transition: 10,
  },
};

export const ACCORDS = {
  majeur: [0, 4, 7, 12],
  majeur7: [0, 4, 7, 11],
  mineur: [0, 3, 7, 12],
  mineur7: [0, 3, 7, 10],
  suspendu: [0, 5, 7, 14],
  quinte: [0, 7, 12, 19],
  tension: [0, 1, 6, 11],
};

// Fusionne un état reçu ({ humeur, reglages }) avec l'humeur de base.
export function resolve(state) {
  const base = PRESETS[state?.humeur] || PRESETS.vide;
  return { ...base, ...(state?.reglages || {}) };
}
