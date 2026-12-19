// Les dessins du petit écran sous la vitre : un par étape de chaque histoire. Jamais de texte.
// Chaque dessin est une fonction (P, t) qui trace des traits sur une feuille de 160 × 100.
// P est une « plume » : l ligne, p suite de points, c cercle ou arc, q courbe, pt point plein, bon bonhomme.
// t est le temps en secondes : certains dessins bougent un peu.

const TAU = Math.PI * 2;

export class Plume {
  constructor() { this.traits = []; this._tirets = false; this._ep = 1; }
  tirets(b = true) { this._tirets = b; return this; }
  epais(e = 1) { this._ep = e; return this; }
  p(pts, ferme = false) { if (ferme) pts = [...pts, pts[0]]; this.traits.push({ pts, tirets: this._tirets, ep: this._ep }); return this; }
  l(x1, y1, x2, y2) { return this.p([[x1, y1], [x2, y2]]); }
  c(cx, cy, r, a0 = 0, a1 = TAU, n = 28) { const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return this.p(pts); }
  e(cx, cy, rx, ry, a0 = 0, a1 = TAU, n = 28) { const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return this.p(pts); }
  q(x1, y1, cx, cy, x2, y2, n = 14) { const pts = []; for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u; pts.push([v * v * x1 + 2 * v * u * cx + u * u * x2, v * v * y1 + 2 * v * u * cy + u * u * y2]); } return this.p(pts); }
  r(x, y, w, h) { return this.p([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true); }
  pt(x, y, r = 1.2) { this.traits.push({ point: [x, y, r] }); return this; }
  fleche(x1, y1, x2, y2, s = 5) { const a = Math.atan2(y2 - y1, x2 - x1); this.l(x1, y1, x2, y2); return this.p([[x2 - Math.cos(a - 0.5) * s, y2 - Math.sin(a - 0.5) * s], [x2, y2], [x2 - Math.cos(a + 0.5) * s, y2 - Math.sin(a + 0.5) * s]]); }
  etoile(x, y, r) { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; this.l(x - Math.cos(a) * r * (k % 2 ? 0.55 : 1), y - Math.sin(a) * r * (k % 2 ? 0.55 : 1), x + Math.cos(a) * r * (k % 2 ? 0.55 : 1), y + Math.sin(a) * r * (k % 2 ? 0.55 : 1)); } return this; }
  // bonhomme : (x, y) = les pieds, h = la taille. o.marche : phase du pas ; o.bras : 'bas', 'croises', 'leve', 'main' ; o.assis ; o.tete : penchée (-1 à 1)
  bon(x, y, h, o = {}) {
    const rt = h * 0.12, hanche = y - h * (o.assis ? 0.32 : 0.46), epaule = y - h * (o.assis ? 0.62 : 0.76), tete = epaule - rt * 1.25, debout = o.marche == null, s = debout ? 0 : Math.sin(o.marche), j = debout ? 0.55 : s;
    this.c(x + (o.tete || 0) * rt * 0.5, tete - (o.leveTete ? rt * 0.2 : 0), rt);
    this.l(x, epaule - rt * 0.25, x, hanche);
    if (o.assis) { this.p([[x, hanche], [x + h * 0.2, hanche], [x + h * 0.2, y]]); this.p([[x, hanche + 1], [x + h * 0.17, hanche + 1], [x + h * 0.17, y]]); }
    else { this.p([[x, hanche], [x + j * h * 0.13, y - h * 0.22], [x + j * h * 0.16, y]]); this.p([[x, hanche], [x - j * h * 0.13, y - h * 0.22], [x - j * h * 0.16, y]]); }
    const b = o.bras || 'bas';
    if (b === 'croises') { this.p([[x - h * 0.12, epaule], [x - h * 0.1, epaule + h * 0.14], [x + h * 0.08, epaule + h * 0.1]]); this.p([[x + h * 0.12, epaule], [x + h * 0.1, epaule + h * 0.14], [x - h * 0.08, epaule + h * 0.1]]); }
    else if (b === 'leve') { this.p([[x, epaule], [x + h * 0.14, epaule - h * 0.1], [x + h * 0.17, epaule - h * 0.26]]); this.p([[x, epaule], [x - h * 0.1, epaule + h * 0.14], [x - h * 0.12, hanche]]); }
    else if (b === 'main') { this.p([[x, epaule], [x + h * 0.16, epaule + h * 0.1], [x + h * 0.26, epaule + h * 0.16]]); this.p([[x, epaule], [x - h * 0.1, epaule + h * 0.14], [x - h * 0.12, hanche]]); }
    else { this.p([[x, epaule], [x + h * 0.1 - s * h * 0.06, epaule + h * 0.14], [x + h * 0.12 - s * h * 0.1, hanche]]); this.p([[x, epaule], [x - h * 0.1 + s * h * 0.06, epaule + h * 0.14], [x - h * 0.12 + s * h * 0.1, hanche]]); }
    return this;
  }
}

// quelques motifs qui reviennent
const horizon = P => P.l(8, 78, 152, 78);
const porte = (P, x, y, w, h, ouv = 0) => { P.r(x, y, w, h); if (ouv > 0) { P.p([[x, y], [x + w * (1 - ouv), y + h * 0.06 * ouv], [x + w * (1 - ouv), y + h - h * 0.06 * ouv], [x, y + h]]); } else P.pt(x + w * 0.82, y + h * 0.55, 1.3); };
const fenetre = (P, x, y, w, h) => { P.r(x, y, w, h); P.l(x + w / 2, y, x + w / 2, y + h); P.l(x, y + h / 2, x + w, y + h / 2); };
const oeilFerme = (P, x, y, r) => { P.q(x - r, y, x, y + r * 0.8, x + r, y); for (let k = -2; k <= 2; k++) P.l(x + k * r * 0.35, y + r * 0.45 - Math.abs(k) * r * 0.12, x + k * r * 0.45, y + r * 0.85 - Math.abs(k) * r * 0.14); };
const oeil = (P, x, y, r) => { P.q(x - r, y, x, y - r * 0.9, x + r, y); P.q(x - r, y, x, y + r * 0.9, x + r, y); P.c(x, y, r * 0.38); P.pt(x, y, r * 0.16); };
const profil = (P, x, y, s, d) => P.p([[x - d * 2 * s, y - 17 * s], [x + d * 5 * s, y - 19 * s], [x + d * 10 * s, y - 13 * s], [x + d * 10 * s, y - 6 * s], [x + d * 14 * s, y], [x + d * 10 * s, y + 2 * s], [x + d * 10 * s, y + 6 * s], [x + d * 11.5 * s, y + 8 * s], [x + d * 9.5 * s, y + 10 * s], [x + d * 9 * s, y + 15 * s], [x + d * 3 * s, y + 18 * s], [x + d * 2 * s, y + 26 * s]]).q(x - d * 2 * s, y - 17 * s, x - d * 16 * s, y - 14 * s, x - d * 13 * s, y + 6 * s).q(x - d * 13 * s, y + 6 * s, x - d * 12 * s, y + 16 * s, x - d * 8 * s, y + 26 * s);
const question = (P, x, y, s) => { P.q(x - 5 * s, y - 8 * s, x - 5 * s, y - 16 * s, x, y - 16 * s); P.q(x, y - 16 * s, x + 6 * s, y - 16 * s, x + 6 * s, y - 10 * s); P.q(x + 6 * s, y - 10 * s, x + 6 * s, y - 5 * s, x, y - 3 * s); P.l(x, y - 3 * s, x, y + 2 * s); P.pt(x, y + 7 * s, 1.4 * s); };

export const DESSINS = {
  // commun aux trois histoires : la règle, sans un mot
  consigne: (P, t) => { P.c(80, 52, 16); P.p([[76, 37], [80, 30], [84, 37]]); P.e(62, 52, 3, 6); P.e(98, 52, 3, 6);
    const k = 3 * Math.sin(t * 2); P.epais(1.6).fleche(52, 52, 22 - k, 52, 7); P.fleche(108, 52, 138 + k, 52, 7); },
  veille: (P, t) => { if (Math.floor(t * 1.2) % 2 === 0) P.pt(80, 50, 2.2); },

  // ------------------------------------------------------------ Peu importe
  'peu-importe/ouverture': (P, t) => DESSINS.veille(P, t),
  'peu-importe/routine': (P, t) => { P.c(80, 52, 30); porte(P, 73, 8, 14, 22); const a = t * 0.9; P.bon(80 + Math.cos(a) * 30, 52 + Math.sin(a) * 30 + 9, 18, { marche: t * 5 }); },
  'peu-importe/autres': (P, t) => { for (let i = 0; i < 7; i++) { const x = 6 + ((i * 25 + t * (8 + i % 3 * 3)) % 150); P.bon(x, 34 + (i % 2) * 26, 24, { marche: t * 7 + i }); } P.epais(1.8).bon(76, 96, 30, { assis: true }); },
  'peu-importe/triste': P => { P.r(38, 16, 84, 70); P.l(38, 28, 122, 28); for (let i = 1; i < 7; i++) P.l(38 + i * 12, 28, 38 + i * 12, 86); for (let j = 1; j < 5; j++) P.l(38, 28 + j * 11.6, 122, 28 + j * 11.6); P.l(54, 12, 54, 20); P.l(106, 12, 106, 20); },
  'peu-importe/visage': P => { for (const [x, k] of [[36, 1], [80, -1], [124, 0]]) { P.c(x, 50, 17); if (k) { P.pt(x - 6, 45, 1.4); P.pt(x + 6, 45, 1.4); if (k > 0) P.q(x - 8, 55, x, 63, x + 8, 55); else { P.q(x - 8, 60, x, 53, x + 8, 60); P.l(x - 10, 39, x - 3, 42); P.l(x + 10, 39, x + 3, 42); } } } },
  'peu-importe/regard': P => { oeilFerme(P, 44, 48, 16); oeilFerme(P, 116, 48, 16); P.epais(1.6).l(80, 12, 80, 88); P.epais(1).l(77, 20, 83, 26); P.l(77, 60, 83, 66); },
  'peu-importe/peu-importe-q': (P, t) => { porte(P, 62, 30, 34, 58, 0.45 + 0.08 * Math.sin(t * 0.8)); P.r(64, 12, 30, 12); P.l(40, 88, 120, 88); },
  'peu-importe/tetu': P => { P.r(18, 20, 44, 68); for (let j = 1; j < 5; j++) P.l(18, 20 + j * 13.6, 62, 20 + j * 13.6); for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) P.l(29 + i * 22 + (j % 2) * 8, 20 + j * 13.6, 29 + i * 22 + (j % 2) * 8, 33.6 + j * 13.6); P.epais(1.5).bon(104, 88, 44, { bras: 'croises' }); },
  'peu-importe/etoile': (P, t) => { P.epais(1.5).etoile(112, 24, 7 + Math.sin(t * 2)); P.epais(1); for (const [x, y] of [[24, 18], [50, 34], [140, 44], [78, 12]]) P.pt(x, y, 0.8); P.p([[30, 92], [30, 62], [62, 62], [62, 92]]); fenetre(P, 38, 68, 16, 16); P.l(10, 92, 150, 92); },
  'peu-importe/cycle': (P, t) => { P.c(64, 54, 28, 0.35, TAU - 0.35); const k = Math.min(1, (t % 9) / 5); P.l(64 + Math.cos(0.35) * 28, 54 + Math.sin(0.35) * 28, 100 + k * 30, 66); P.bon(100 + k * 30, 76, 18, { marche: t * 5 }); },
  'peu-importe/vrai': P => { P.r(46, 8, 68, 84); for (let j = 0; j < 5; j++) { P.l(54, 20 + j * 10, 106 - (j % 2) * 16, 20 + j * 10); if (j % 2) P.l(60, 18 + j * 10, 90, 23 + j * 10); } P.epais(1.5).p([[58, 80], [64, 70], [68, 82], [74, 72], [80, 82], [88, 74], [96, 80], [104, 76]]); },
  'peu-importe/fin-vrai': (P, t) => { porte(P, 58, 18, 44, 70, 0.9); for (let k = 0; k < 5; k++) P.l(66, 30 + k * 12, 66 + 30 + 6 * Math.sin(t + k), 26 + k * 13); P.l(30, 88, 130, 88); },
  'peu-importe/fin-fuite': P => { P.c(80, 52, 30); P.epais(1.5).bon(80, 90, 30, { leveTete: true, tete: 0.4 }); },
  'peu-importe/fin-silence': (P, t) => { oeilFerme(P, 44, 48, 16); const k = 0.35 + 0.25 * Math.sin(t * 0.7); P.q(100, 48, 116, 48 - 16 * k, 132, 48); P.q(100, 48, 116, 48 + 14 * k, 132, 48); P.pt(116, 48, 2.4 * k + 0.8); },

  // ------------------------------------------------------------ Le système
  'le-systeme/ouverture': (P, t) => { const pts = []; for (let x = 8; x <= 152; x += 4) pts.push([x, 52]); P.p(pts); P.pt(8 + ((t * 40) % 144), 52, 1.8); for (let x = 20; x < 150; x += 20) P.l(x, 86, x, 90); },
  'le-systeme/test': (P, t) => { P.l(20, 66, 104, 66); P.l(104, 66, 104, 92); const k = 6 + 5 * Math.sin(t * 1.1); P.r(82 + k, 46, 10, 20); P.p([[30 + k, 50], [64 + k, 52], [80 + k, 56]]); P.p([[30 + k, 58], [60 + k, 60]]); for (const [x, y] of [[126, 24], [142, 46], [24, 22]]) oeil(P, x, y, 7); },
  'le-systeme/attention': P => { P.l(26, 74, 134, 74); P.p([[26, 74], [18, 92]]); P.p([[134, 74], [142, 92]]); P.epais(1.5).bon(80, 74, 36); P.epais(1).tirets().p([[112, 6], [66, 74]]); P.p([[124, 6], [96, 74]]); P.tirets(false).r(108, 2, 20, 8); for (let i = 0; i < 6; i++) P.c(30 + i * 20, 90, 4, Math.PI, TAU); },
  'le-systeme/salle': (P, t) => { P.r(44, 12, 72, 76); P.epais(2).l(58, 12, 102, 12); P.epais(1).r(74, 70, 12, 10); P.c(98, 42, 5); P.pt(98, 42, 1.5); oeil(P, 80, 40, 9 + Math.sin(t * 1.5)); },
  'le-systeme/atout': (P, t) => { P.c(80, 26, 15, 2.2, TAU + 0.94); P.r(74, 39, 12, 7); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.5; P.l(80 + Math.cos(a) * 20, 26 + Math.sin(a) * 20, 80 + Math.cos(a) * 25, 26 + Math.sin(a) * 25); }
    P.q(80, 46, 70, 58, 80, 66); P.p([[80, 66], [74, 74], [70, 86]]); for (let d = 0; d < 4; d++) P.l(80 + d * 3, 66, 78 + d * 5 + Math.sin(t * 2 + d), 84 - d * 1.5); },
  'le-systeme/merci': (P, t) => { for (const [x, y] of [[20, 16], [138, 22], [120, 10], [34, 40]]) P.pt(x, y, 0.8); P.r(52, 26, 56, 56); P.l(80, 26, 80, 82); P.p([[86, 76], [94, 76]]); P.l(90, 76, 90, 62); P.p([[84, 62], [88, 52], [92, 52], [96, 62]], true); const k = 4 + Math.sin(t * 3); for (let a = 0; a < 5; a++) P.l(90 + Math.cos(a * 1.26) * 8, 57 + Math.sin(a * 1.26) * 8, 90 + Math.cos(a * 1.26) * (8 + k), 57 + Math.sin(a * 1.26) * (8 + k)); },
  'le-systeme/frigo': (P, t) => { P.r(54, 10, 40, 80); P.l(54, 36, 94, 36); P.p([[94, 38], [104, 42], [104, 88], [94, 90]]); P.l(60, 22, 60, 30); const k = 0.6 + 0.4 * Math.sin(t * 1.3); for (let j = 0; j < 4; j++) P.l(106, 48 + j * 10, 106 + 26 * k, 44 + j * 13); },
  'le-systeme/mort': P => { P.r(54, 10, 40, 80); P.l(54, 36, 94, 36); P.l(60, 22, 60, 30); P.l(60, 44, 60, 58); P.epais(1.5); question(P, 76, 68, 1.2); },
  'le-systeme/vieillir': (P, t) => { P.l(56, 10, 104, 10); P.l(56, 90, 104, 90); P.p([[60, 10], [60, 22], [78, 50], [60, 78], [60, 90]]); P.p([[100, 10], [100, 22], [82, 50], [100, 78], [100, 90]]); P.pt(80, 54 + ((t * 14) % 22), 0.9); P.q(64, 88, 80, 74, 96, 88); P.epais(1.5).l(80, 78, 80, 66); P.q(80, 70, 74, 64, 72, 68); P.q(80, 68, 86, 60, 89, 65); },
  'le-systeme/temps': (P, t) => { P.c(80, 50, 38); for (let k = 0; k < 12; k++) { const a = k * TAU / 12; P.r(80 + Math.cos(a) * 31 - 3, 50 + Math.sin(a) * 31 - 3, 6, 6); } const a = t * 0.6; P.epais(1.5).l(80, 50, 80 + Math.cos(a) * 22, 50 + Math.sin(a) * 22); P.l(80, 50, 80 + Math.cos(a / 12 - 1) * 14, 50 + Math.sin(a / 12 - 1) * 14); },
  'le-systeme/connaitre': P => { profil(P, 46, 44, 1.25, 1); profil(P, 114, 44, 1.25, -1); },
  'le-systeme/fin-reconnu': P => { profil(P, 76, 40, 1.9, 1); P.r(58, 22, 26, 28); P.epais(1.8).l(63, 22, 79, 22); P.epais(1).r(69, 42, 5, 5); P.c(77, 33, 2.4); },
  'le-systeme/fin-inconnu': (P, t) => { profil(P, 76, 40, 1.9, 1); const k = (Math.sin(t * 0.5) + 1) / 2; if (k < 0.5) question(P, 70, 40, 1.1); else { P.c(70, 34, 7, 2.2, TAU + 0.94); P.r(67, 40, 6, 4); for (let a = 0; a < 5; a++) { const an = -Math.PI / 2 + (a - 2) * 0.55; P.l(70 + Math.cos(an) * 10, 34 + Math.sin(an) * 10, 70 + Math.cos(an) * 13, 34 + Math.sin(an) * 13); } } },
  'le-systeme/fin-silence': (P, t) => { const x0 = 60 + ((t * 12) % 40); const pts = []; for (let x = 8; x <= 152; x += 2) { const d = x - x0; pts.push([x, 52 - (Math.abs(d) < 6 ? (6 - Math.abs(d)) * 4.5 * (d < 0 ? 1 : -0.4) : 0)]); } P.p(pts); },

  // ------------------------------------------------------------ Demain
  'demain/ouverture': P => { horizon(P); },
  'demain/soir': (P, t) => { P.p([[18, 88], [18, 20], [142, 20], [142, 88]]); P.l(8, 88, 152, 88); fenetre(P, 86, 32, 36, 34); P.c(112, 42, 5, 0.6, 4.4); P.pt(96, 40, 0.8); P.pt(104, 56, 0.8); P.p([[26, 88], [26, 70], [66, 70], [66, 88]]); P.p([[26, 70], [26, 60], [38, 60], [38, 70]]); },
  'demain/ecrire': P => { P.l(24, 60, 120, 60); P.l(32, 60, 32, 92); P.l(112, 60, 112, 92); P.p([[52, 56], [56, 40], [86, 40], [84, 56]], true); P.l(60, 45, 80, 45); P.l(59, 50, 76, 50); P.l(92, 54, 106, 46); P.p([[128, 92], [128, 56], [146, 56]]); P.p([[128, 72], [146, 72], [146, 92]]); },
  'demain/loto': (P, t) => { const y = 54 - Math.abs(Math.sin(t * 1.6)) * 30; P.epais(1.6).c(80, y, 15); P.epais(1).q(70, y - 6, 74, y - 12, 82, y - 12); P.tirets().e(80, 88, 14 - (54 - y) * 0.2, 3); },
  'demain/personne': P => { P.epais(1.4).bon(60, 92, 62, { bras: 'main' }); P.epais(1).tirets().bon(104, 92, 62, { bras: 'bas' }); P.tirets().l(76, 55, 96, 58); },
  'demain/jamais': P => { P.p([[66, 92], [66, 62], [62, 44], [66, 40], [70, 50]]); for (let d = 0; d < 4; d++) { const x = 70 + d * 7; P.p([[x, 52], [x + 1, 16 + Math.abs(d - 1.3) * 5], [x + 5, 16 + Math.abs(d - 1.3) * 5], [x + 6, 52]]); } P.p([[97, 56], [102, 44], [106, 46], [100, 62], [96, 74], [96, 92]]); },
  'demain/temps': (P, t) => { P.c(80, 50, 36); for (let k = 0; k < 12; k++) { const a = k * TAU / 12; P.l(80 + Math.cos(a) * 30, 50 + Math.sin(a) * 30, 80 + Math.cos(a) * 34, 50 + Math.sin(a) * 34); } P.l(56, 58, 104, 58); P.c(80, 58, 10, Math.PI, TAU); for (let k = 1; k < 6; k++) { const a = Math.PI + k * Math.PI / 6; P.l(80 + Math.cos(a) * 13, 58 + Math.sin(a) * 13, 80 + Math.cos(a) * (17 + Math.sin(t * 2 + k)), 58 + Math.sin(a) * (17 + Math.sin(t * 2 + k))); } },
  'demain/etoile': (P, t) => { P.epais(1.5).etoile(116, 20, 7 + Math.sin(t * 2)); P.epais(1); P.p([[26, 92], [26, 60], [60, 60], [60, 92]]); fenetre(P, 35, 66, 16, 16); P.l(10, 92, 150, 92); P.tirets().q(52, 66, 80, 26, 108, 22); },
  'demain/promesse': (P, t) => { horizon(P); const k = 0.5 + 0.5 * Math.sin(t * 0.6); P.c(80, 78, 10 + 8 * k, Math.PI, TAU); for (let a = 1; a < 8; a++) { const an = Math.PI + a * Math.PI / 8; P.l(80 + Math.cos(an) * (24 + 8 * k), 78 + Math.sin(an) * (24 + 8 * k), 80 + Math.cos(an) * (30 + 10 * k), 78 + Math.sin(an) * (30 + 10 * k)); } },
  'demain/fin-aube': (P, t) => { horizon(P); P.epais(1.6).c(80, 78, 26, Math.PI, TAU); P.epais(1); for (let a = 1; a < 12; a++) { const an = Math.PI + a * Math.PI / 12, k = 6 * Math.sin(t * 1.5 + a); P.l(80 + Math.cos(an) * 34, 78 + Math.sin(an) * 34, 80 + Math.cos(an) * (50 + k), 78 + Math.sin(an) * (50 + k)); } P.l(30, 86, 70, 86); P.l(92, 90, 126, 90); },
  'demain/fin-pres': P => { horizon(P); P.c(80, 78, 9, Math.PI, TAU); for (let a = 1; a < 6; a++) { const an = Math.PI + a * Math.PI / 6; P.l(80 + Math.cos(an) * 14, 78 + Math.sin(an) * 14, 80 + Math.cos(an) * 19, 78 + Math.sin(an) * 19); } },
  'demain/fin-silence': (P, t) => { horizon(P); P.pt(80, 76, 1.6 + 0.5 * Math.sin(t * 2)); },
};
// les trois histoires partagent le même dessin pour la règle
for (const h of ['peu-importe', 'le-systeme', 'demain']) DESSINS[h + '/consigne'] = DESSINS.consigne;
