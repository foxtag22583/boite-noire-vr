import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Builder, curve } from '../../js/formes.js';

// La salle : mi-interrogatoire, mi-hôpital psychiatrique, mi-prison.
// Presque rien dedans. Tout est blanc, propre, un peu trop éclairé.
// Repère : on est assis contre le mur du fond (z positif) et on regarde vers -z, où se trouve la vitre.

export const SALLE = { L: 4.0, P: 4.2, H: 2.8 };          // largeur, profondeur, hauteur
export const VITRE = { x0: -1.3, x1: 1.3, y0: 1.0, y1: 2.1, z: -SALLE.P / 2 };
export const TETE = new THREE.Vector3(0, 1.22, 1.5);      // les yeux, une fois assis
export const HAUT_PARLEUR = new THREE.Vector3(1.62, 1.5, -SALLE.P / 2 + 0.03);

function toile(w, h, dessin) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  dessin(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function alea(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// peinture blanche : jamais vraiment unie, joints de panneaux, traces, ombre vers le sol et le plafond
function textureMur(seed) {
  return toile(1024, 704, (g, w, h) => {
    const r = alea(seed);
    g.fillStyle = '#eef1ee'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '190,200,196'},${0.02 + r() * 0.035})`; const s = 20 + r() * 110; g.fillRect(r() * w - s / 2, r() * h - s / 2, s, s * (0.4 + r())); }
    // soubassement : bande vert d'eau très pâle, comme dans les couloirs d'hôpital
    const yb = h * (1 - 1.0 / SALLE.H);
    g.fillStyle = 'rgba(196,214,206,0.55)'; g.fillRect(0, yb, w, h - yb);
    g.fillStyle = 'rgba(120,140,134,0.5)'; g.fillRect(0, yb - 3, w, 3);
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(0, yb - 5, w, 2);
    // joints verticaux des panneaux
    for (let x = 0; x < w; x += w / 4) { g.fillStyle = 'rgba(110,122,120,0.22)'; g.fillRect(x, 0, 1.5, h); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + 2, 0, 1, h); }
    // traces : chaises qu'on a traînées, mains, éraflures
    for (let i = 0; i < 26; i++) { const x = r() * w, y = yb + (r() - 0.25) * 150; g.strokeStyle = `rgba(90,98,96,${0.04 + r() * 0.07})`; g.lineWidth = 1 + r() * 2.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 120, y + (r() - 0.5) * 14); g.stroke(); }
    if (seed % 2 === 0) for (let k = 0; k < 9; k++) { const x0 = w * 0.07 + (k % 5) * 34, y0 = h * 0.7 + Math.floor(k / 5) * 44;
      g.strokeStyle = 'rgba(70,78,76,0.5)'; g.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x0 + i * 5 + r() * 1.5, y0 + r() * 3); g.lineTo(x0 + i * 5 + r() * 1.5, y0 + 26 + r() * 4); g.stroke(); }
      if (k < 8) { g.beginPath(); g.moveTo(x0 - 4, y0 + 20); g.lineTo(x0 + 20, y0 + 6); g.stroke(); } }
    for (let i = 0; i < 9; i++) { const x = r() * w, y = h * (0.35 + r() * 0.3), gr = g.createRadialGradient(x, y, 0, x, y, 40 + r() * 50); gr.addColorStop(0, 'rgba(150,150,140,0.06)'); gr.addColorStop(1, 'rgba(150,150,140,0)'); g.fillStyle = gr; g.fillRect(x - 90, y - 90, 180, 180); }
    // ombre des angles : plus sombre en bas, un peu en haut, et sur les côtés
    let gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(60,70,75,0.2)'); gr.addColorStop(0.08, 'rgba(60,70,75,0)'); gr.addColorStop(0.86, 'rgba(50,58,60,0)'); gr.addColorStop(1, 'rgba(50,58,60,0.3)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(50,58,62,0.22)'); gr.addColorStop(0.07, 'rgba(50,58,62,0)'); gr.addColorStop(0.93, 'rgba(50,58,62,0)'); gr.addColorStop(1, 'rgba(50,58,62,0.22)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

export function creerSalle(scene) {
  const { L, P, H } = SALLE, g = new THREE.Group(); scene.add(g);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---------------------------------------------------------------- matières
  const mAcier = new THREE.MeshStandardMaterial({ color: 0xaab1b5, metalness: 0.75, roughness: 0.32 });
  const mAcierMat = new THREE.MeshStandardMaterial({ color: 0x8e979c, metalness: 0.55, roughness: 0.55 });
  const mNoir = new THREE.MeshStandardMaterial({ color: 0x1b1d20, metalness: 0.2, roughness: 0.55 });
  const mCaoutchouc = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.9 });
  const mBlancLaque = new THREE.MeshStandardMaterial({ color: 0xe9ecea, roughness: 0.45 });
  const mPlinthe = new THREE.MeshStandardMaterial({ color: 0xb9c6c1, roughness: 0.5 });
  const mSkai = new THREE.MeshStandardMaterial({ color: 0x9fb0ab, roughness: 0.6 });
  const mTissu = new THREE.MeshStandardMaterial({ color: 0xc9d3d6, roughness: 0.95 });
  const mPeau = new THREE.MeshStandardMaterial({ color: 0xd9b49c, roughness: 0.8 });
  const mSangle = new THREE.MeshStandardMaterial({ color: 0x5a4a3c, roughness: 0.85 });
  const led = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });

  const boite = (w, h, d, mat, x, y, z, r = 0, parent = g) => {
    const m = new THREE.Mesh(r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); parent.add(m); return m;
  };
  // un pan de mur : sa texture reste alignée d'un pan à l'autre
  const mats = {};
  const pan = (cle, x0, x1, y0, y1, largeur, pos, rotY) => {
    mats[cle] ||= new THREE.MeshStandardMaterial({ map: textureMur(cle.length * 7919 + 13), roughness: 0.85 });
    const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0)) / largeur + 0.5, (y0 + uv.getY(i) * (y1 - y0)) / H);
    const m = new THREE.Mesh(geo, mats[cle]); m.position.copy(pos); m.rotation.y = rotY; g.add(m); return m;
  };

  // ---------------------------------------------------------------- murs
  const zv = -P / 2;
  // mur de la vitre : quatre pans autour de l'ouverture
  pan('vitre', -L / 2, VITRE.x0, 0, H, L, V((-L / 2 + VITRE.x0) / 2, H / 2, zv), 0);
  pan('vitre', VITRE.x1, L / 2, 0, H, L, V((VITRE.x1 + L / 2) / 2, H / 2, zv), 0);
  pan('vitre', VITRE.x0, VITRE.x1, 0, VITRE.y0, L, V(0, VITRE.y0 / 2, zv), 0);
  pan('vitre', VITRE.x0, VITRE.x1, VITRE.y1, H, L, V(0, (VITRE.y1 + H) / 2, zv), 0);
  pan('gauche', -P / 2, P / 2, 0, H, P, V(-L / 2, H / 2, 0), Math.PI / 2);
  pan('droite', -P / 2, P / 2, 0, H, P, V(L / 2, H / 2, 0), -Math.PI / 2);
  // mur du fond, derrière la chaise : deux pans autour de la porte
  const PORTE = { x0: 0.78, x1: 1.72, h: 2.06 };
  pan('fond', -L / 2, -PORTE.x1, 0, H, L, V((-L / 2 - PORTE.x1) / 2, H / 2, P / 2), Math.PI);
  pan('fond', -PORTE.x0, L / 2, 0, H, L, V((-PORTE.x0 + L / 2) / 2, H / 2, P / 2), Math.PI);
  pan('fond', -PORTE.x1, -PORTE.x0, PORTE.h, H, L, V(-(PORTE.x0 + PORTE.x1) / 2, (PORTE.h + H) / 2, P / 2), Math.PI);

  // ---------------------------------------------------------------- sol : lino clair, soudé, un peu brillant
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(L, P), new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.0,
    map: toile(1024, 1024, (c, w, h) => {
      const r = alea(42);
      c.fillStyle = '#cfd8d3'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.1 + r() * 0.25})` : `rgba(96,112,108,${0.08 + r() * 0.2})`; const s = 0.8 + r() * 2.2; c.fillRect(r() * w, r() * h, s, s); }
      for (let x = w / 2; x < w; x += w / 2) { c.fillStyle = 'rgba(90,104,100,0.35)'; c.fillRect(x - 1, 0, 2, h); }
      // usure : un chemin plus mat entre la porte et la chaise, des traînées, une auréole autour de la bonde
      for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(70,80,78,${0.03 + r() * 0.05})`; c.lineWidth = 1 + r() * 3; c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.quadraticCurveTo(x + (r() - 0.5) * 200, y + (r() - 0.5) * 200, x + (r() - 0.5) * 300, y + (r() - 0.5) * 300); c.stroke(); }
      let gr = c.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, 170); gr.addColorStop(0, 'rgba(120,128,116,0.22)'); gr.addColorStop(1, 'rgba(120,128,116,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      // ombre le long des murs
      for (const [x0, y0, x1, y1] of [[0, 0, 60, 0], [w, 0, w - 60, 0], [0, 0, 0, 60], [0, h, 0, h - 60]]) { gr = c.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(40,48,50,0.32)'); gr.addColorStop(1, 'rgba(40,48,50,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }
    }) }));
  sol.rotation.x = -Math.PI / 2; g.add(sol);
  // plinthe à gorge (le lino remonte sur le mur) et petite bonde au sol
  for (const [w, x, z, ry] of [[L, 0, -P / 2 + 0.012, 0], [L, 0, P / 2 - 0.012, 0], [P, -L / 2 + 0.012, 0, Math.PI / 2], [P, L / 2 - 0.012, 0, Math.PI / 2]]) {
    const p = boite(w, 0.11, 0.024, mPlinthe, x, 0.055, z, 0.01); p.rotation.y = ry;
  }
  const bonde = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.006, 28), mAcierMat); bonde.position.set(0, 0.003, -0.34); g.add(bonde);
  for (let i = -2; i <= 2; i++) boite(0.11 - Math.abs(i) * 0.018, 0.004, 0.008, mNoir, 0, 0.007, -0.34 + i * 0.024);

  // ---------------------------------------------------------------- plafond : dalles, deux pavés lumineux, bouche d'air, sprinkler, caméra
  const plafond = new THREE.Mesh(new THREE.PlaneGeometry(L, P), new THREE.MeshStandardMaterial({ roughness: 0.95,
    map: (() => { const t = toile(256, 256, (c, w) => {
      const r = alea(7); c.fillStyle = '#e4e7e4'; c.fillRect(0, 0, w, w);
      for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(120,128,126,${0.12 + r() * 0.2})`; c.beginPath(); c.arc(r() * w, r() * w, 0.5 + r() * 0.9, 0, 6.3); c.fill(); }
      c.strokeStyle = 'rgba(245,247,246,1)'; c.lineWidth = 7; c.strokeRect(0, 0, w, w); c.strokeStyle = 'rgba(120,128,126,0.5)'; c.lineWidth = 1; c.strokeRect(4, 4, w - 8, w - 8);
    }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(L / 0.6, P / 0.6); return t; })() }));
  plafond.rotation.x = Math.PI / 2; plafond.position.y = H; g.add(plafond);
  const paves = [], lampes = [];
  for (const [x, z] of [[0, -0.75], [0, 0.95]]) {
    boite(0.66, 0.03, 1.26, mBlancLaque, x, H - 0.012, z, 0.008);
    const pave = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.18), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false,
      map: toile(64, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#dfe6ea'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(1, '#dfe6ea'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(160,170,176,0.5)'; c.fillRect(w / 2 - 1, 0, 2, h); }) }));
    pave.rotation.x = Math.PI / 2; pave.position.set(x, H - 0.029, z); g.add(pave); paves.push(pave);
    const l = new THREE.PointLight(0xf1f6ff, 7.5, 9, 1.6); l.position.set(x, H - 0.25, z); g.add(l); lampes.push(l);
  }
  const ciel = new THREE.HemisphereLight(0xf6f9ff, 0xb9c4bf, 0.55); g.add(ciel);
  // bouche d'aération, avec ses traînées de poussière
  boite(0.5, 0.02, 0.5, mBlancLaque, -1.2, H - 0.01, 0.9, 0.006);
  for (let i = 0; i < 9; i++) boite(0.44, 0.006, 0.018, mAcierMat, -1.2, H - 0.022, 0.9 - 0.2 + i * 0.05);
  // sprinkler
  const spr = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.05, 10), mAcier); spr.position.set(1.1, H - 0.025, -0.2); g.add(spr);
  const sprT = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.004, 14), mAcier); sprT.position.set(1.1, H - 0.055, -0.2); g.add(sprT);
  const fumee = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.035, 24), mBlancLaque); fumee.position.set(0.9, H - 0.018, 1.35); g.add(fumee);
  const voyantFumee = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), led(0xff3020)); voyantFumee.position.set(0.93, H - 0.038, 1.35); g.add(voyantFumee);
  // caméra-dôme dans l'angle, son voyant rouge
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 12, 0, 6.3, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.12, metalness: 0.4 }));
  dome.position.set(-1.62, H - 0.02, -1.72); g.add(dome);
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.022, 24), mBlancLaque); socle.position.set(-1.62, H - 0.011, -1.72); g.add(socle);
  const voyantCam = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), led(0xff2018)); voyantCam.position.set(-1.585, H - 0.085, -1.685); g.add(voyantCam);

  // ---------------------------------------------------------------- le cadre de la vitre, côté salle
  const cadre = (w, h, x, y) => boite(w, h, 0.07, mAcierMat, x, y, zv + 0.02, 0.006);
  const lv = VITRE.x1 - VITRE.x0, hv = VITRE.y1 - VITRE.y0, cy = (VITRE.y0 + VITRE.y1) / 2;
  cadre(lv + 0.14, 0.07, 0, VITRE.y1 + 0.035); cadre(lv + 0.14, 0.07, 0, VITRE.y0 - 0.035);
  cadre(0.07, hv, VITRE.x0 - 0.035, cy); cadre(0.07, hv, VITRE.x1 + 0.035, cy);
  boite(lv + 0.22, 0.03, 0.11, mAcier, 0, VITRE.y0 - 0.085, zv + 0.045, 0.006);          // appui
  for (const x of [VITRE.x0 - 0.035, VITRE.x1 + 0.035]) for (const y of [VITRE.y0 + 0.08, cy, VITRE.y1 - 0.08]) {
    const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 10), mAcier); vis.rotation.x = Math.PI / 2; vis.position.set(x, y, zv + 0.057); g.add(vis);
  }

  // ---------------------------------------------------------------- l'interphone : grille, voyant, bouton
  const hp = HAUT_PARLEUR;
  boite(0.2, 0.3, 0.035, mAcierMat, hp.x, hp.y, zv + 0.018, 0.012);
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15), new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.5,
    map: toile(128, 128, (c, w) => { c.fillStyle = '#7d868a'; c.fillRect(0, 0, w, w); c.fillStyle = '#0c0d0e'; for (let y = 6; y < w; y += 9) for (let x = 6 + (y / 9 % 2) * 4.5; x < w; x += 9) { c.beginPath(); c.arc(x, y, 2.6, 0, 6.3); c.fill(); } }) }));
  grille.position.set(hp.x, hp.y + 0.05, zv + 0.037); g.add(grille);
  const voyantHP = new THREE.Mesh(new THREE.CircleGeometry(0.008, 14), led(0x2a0806)); voyantHP.position.set(hp.x - 0.05, hp.y - 0.095, zv + 0.037); g.add(voyantHP);
  const bouton = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.012, 18), mNoir); bouton.rotation.x = Math.PI / 2; bouton.position.set(hp.x + 0.04, hp.y - 0.095, zv + 0.04); g.add(bouton);

  // ---------------------------------------------------------------- l'horloge au-dessus de la vitre : un cadran sans chiffres
  const horloge = new THREE.Group(); horloge.position.set(0, 2.47, zv + 0.03); g.add(horloge);
  const cercle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.035, 40), mBlancLaque); cercle.rotation.x = Math.PI / 2; horloge.add(cercle);
  const cadran = new THREE.Mesh(new THREE.CircleGeometry(0.145, 40), new THREE.MeshStandardMaterial({ roughness: 0.5,
    map: toile(256, 256, (c, w) => { c.fillStyle = '#f7f8f6'; c.fillRect(0, 0, w, w); c.translate(w / 2, w / 2); for (let i = 0; i < 60; i++) { c.rotate(Math.PI / 30); c.fillStyle = '#23282b'; i % 5 === 4 ? c.fillRect(-2.5, -118, 5, 20) : c.fillRect(-0.8, -118, 1.6, 8); } }) }));
  cadran.position.z = 0.019; horloge.add(cadran);
  const aiguille = (l, e, c) => { const p = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(e, l, 0.003), new THREE.MeshBasicMaterial({ color: c })); m.position.y = l / 2 - 0.015; p.add(m); p.position.z = 0.023; horloge.add(p); return p; };
  const aH = aiguille(0.085, 0.009, 0x16191b), aM = aiguille(0.125, 0.006, 0x16191b), aS = aiguille(0.135, 0.002, 0xc02a20);
  const verre = new THREE.Mesh(new THREE.CircleGeometry(0.148, 40), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.05 })); verre.position.z = 0.03; horloge.add(verre);

  // ---------------------------------------------------------------- la porte, derrière soi
  const porte = new THREE.Group(); porte.position.set(-PORTE.x0, 0, P / 2 - 0.02); g.add(porte);     // charnières du côté de la chaise
  const lp = PORTE.x1 - PORTE.x0, mPorte = new THREE.MeshStandardMaterial({ color: 0xdfe4e1, roughness: 0.5 });
  const battant = boite(lp - 0.02, PORTE.h - 0.03, 0.055, mPorte, -lp / 2, PORTE.h / 2, 0, 0.004, porte);
  boite(lp - 0.02, 0.28, 0.058, mAcier, -lp / 2, 0.15, 0, 0.002, porte);                            // plaque de bas de porte
  // guichet : petit carreau armé, par où on surveille
  boite(0.3, 0.5, 0.062, mAcierMat, -lp / 2, 1.52, 0, 0.004, porte);
  const carreau = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.42), new THREE.MeshBasicMaterial({ toneMapped: false,
    map: toile(128, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#39424a'); gr.addColorStop(1, '#151a1f'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(10,12,14,0.8)'; c.lineWidth = 1.2; for (let i = -h; i < w + h; i += 14) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.moveTo(i + h, 0); c.lineTo(i, h); c.stroke(); } }) }));
  carreau.rotation.y = Math.PI; carreau.position.set(-lp / 2, 1.52, -0.033); porte.add(carreau);
  // pas de poignée de ce côté : seulement une barre lisse
  boite(0.035, 0.34, 0.035, mAcier, -lp + 0.11, 1.05, -0.06, 0.012, porte);
  for (const y of [0.9, 1.2]) boite(0.03, 0.03, 0.05, mAcier, -lp + 0.11, y, -0.035, 0.008, porte);
  for (const y of [0.25, 1.03, 1.8]) boite(0.03, 0.11, 0.03, mAcier, -0.005, y, -0.03, 0.01, porte);   // charnières
  // huisserie d'acier, ferme-porte, serrure à voyant
  const xm = -(PORTE.x0 + PORTE.x1) / 2;
  boite(0.07, PORTE.h + 0.07, 0.1, mAcierMat, -PORTE.x0 + 0.035, (PORTE.h + 0.07) / 2, P / 2 - 0.04, 0.006);
  boite(0.07, PORTE.h + 0.07, 0.1, mAcierMat, -PORTE.x1 - 0.035, (PORTE.h + 0.07) / 2, P / 2 - 0.04, 0.006);
  boite(lp + 0.14, 0.07, 0.1, mAcierMat, xm, PORTE.h + 0.035, P / 2 - 0.04, 0.006);
  boite(0.26, 0.05, 0.06, mAcierMat, -PORTE.x0 - 0.2, PORTE.h - 0.06, P / 2 - 0.085, 0.01);
  boite(lp + 0.1, 0.012, 0.09, mAcier, xm, 0.006, P / 2 - 0.05);                                   // seuil
  boite(0.09, 0.15, 0.03, mNoir, -PORTE.x1 - 0.17, 1.15, P / 2 - 0.016, 0.008);
  const voyantPorte = new THREE.Mesh(new THREE.CircleGeometry(0.009, 14), led(0xff2018)); voyantPorte.rotation.y = Math.PI; voyantPorte.position.set(-PORTE.x1 - 0.17, 1.2, P / 2 - 0.032); g.add(voyantPorte);
  for (let i = 0; i < 6; i++) boite(0.016, 0.016, 0.004, mAcierMat, -PORTE.x1 - 0.19 + (i % 2) * 0.04, 1.155 - Math.floor(i / 2) * 0.03, P / 2 - 0.033, 0.003);
  // au-dessus : le pictogramme vert de la sortie, un petit bonhomme qui court vers une porte. Pas un mot.
  boite(0.36, 0.17, 0.05, mBlancLaque, xm, PORTE.h + 0.2, P / 2 - 0.028, 0.008);
  const picto = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.14), new THREE.MeshBasicMaterial({ toneMapped: false,
    map: toile(264, 112, (c, w, h) => { c.fillStyle = '#0c8a4e'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#f2fff7'; c.lineWidth = 9; c.lineCap = c.lineJoin = 'round';
      c.fillRect(186, 16, 52, 82); c.fillStyle = '#0c8a4e'; c.fillRect(194, 24, 36, 74); c.fillStyle = '#f2fff7';
      c.beginPath(); c.arc(112, 26, 11, 0, 6.3); c.fill();
      c.beginPath(); c.moveTo(108, 44); c.lineTo(96, 66); c.moveTo(108, 44); c.lineTo(130, 52); c.lineTo(142, 42); c.moveTo(106, 46); c.lineTo(84, 50); c.lineTo(74, 62); c.moveTo(96, 66); c.lineTo(112, 80); c.lineTo(108, 100); c.moveTo(96, 66); c.lineTo(78, 82); c.lineTo(58, 82); c.stroke();
      c.beginPath(); c.moveTo(18, 56); c.lineTo(48, 56); c.moveTo(38, 46); c.lineTo(48, 56); c.lineTo(38, 66); c.stroke(); }) }));
  picto.rotation.y = Math.PI; picto.position.set(xm, PORTE.h + 0.2, P / 2 - 0.054); g.add(picto);
  // le couloir, qu'on ne voit que si la porte s'ouvre
  const couloir = new THREE.Group(); couloir.visible = false; g.add(couloir);
  const mCouloir = new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.9, side: THREE.BackSide });
  const cb = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 3.2), mCouloir); cb.position.set(xm, 1.3, P / 2 + 1.62); couloir.add(cb);
  const lumCouloir = new THREE.PointLight(0xffe2b0, 0, 8, 1.4); lumCouloir.position.set(xm, 2.1, P / 2 + 1.0); g.add(lumCouloir);
  // interrupteur sous capot, près de la porte
  boite(0.085, 0.085, 0.012, mBlancLaque, -0.45, 1.2, P / 2 - 0.007, 0.006);
  boite(0.03, 0.045, 0.008, mBlancLaque, -0.45, 1.2, P / 2 - 0.016, 0.003);

  // ---------------------------------------------------------------- la chaise : acier, skaï, sangles ouvertes, boulonnée au sol
  const ch = new THREE.Group(); ch.position.set(0, 0, TETE.z + 0.12); g.add(ch);
  const bt = new Builder();
  const tube = pts => bt.tube(curve(pts, 26), () => 0.014, 8, [0, 0, 0, 0]);
  for (const s of [-1, 1]) {
    const x = s * 0.29;
    // un seul tube plié : pied avant, accoudoir, pied arrière, dossier
    tube([V(x, 0.01, -0.3), V(x, 0.38, -0.3), V(x, 0.66, -0.29), V(x, 0.69, -0.22), V(x, 0.69, 0.14), V(x, 0.66, 0.21), V(x, 0.01, 0.24)]);
    tube([V(x * 0.9, 0.44, 0.22), V(x * 0.9, 0.8, 0.27), V(x * 0.9, 1.08, 0.31)]);
  }
  tube([V(-0.29, 0.2, -0.3), V(0.29, 0.2, -0.3)]); tube([V(-0.29, 0.2, 0.24), V(0.29, 0.2, 0.24)]); tube([V(-0.26, 1.08, 0.31), V(0.26, 1.08, 0.31)]);
  ch.add(new THREE.Mesh(bt.build(true), mAcier));
  boite(0.5, 0.07, 0.5, mSkai, 0, 0.455, -0.03, 0.03, ch);
  const dossier = boite(0.48, 0.52, 0.06, mSkai, 0, 0.8, 0.27, 0.03, ch); dossier.rotation.x = 0.12;
  for (const s of [-1, 1]) {
    boite(0.075, 0.03, 0.34, mSkai, s * 0.29, 0.712, -0.04, 0.012, ch);                             // manchette
    boite(0.085, 0.006, 0.05, mSangle, s * 0.29, 0.73, -0.16, 0.002, ch);                           // sangle, défaite
    const pend = boite(0.05, 0.2, 0.005, mSangle, s * 0.335, 0.63, -0.16, 0.002, ch); pend.rotation.z = s * 0.08;
    boite(0.03, 0.035, 0.008, mAcier, s * 0.337, 0.535, -0.16, 0.003, ch);                          // boucle
    for (const z of [-0.3, 0.24]) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.008, 16), mAcierMat); pl.position.set(s * 0.29, 0.004, z); ch.add(pl);
      for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 6), mAcier); b.position.set(s * 0.29 + Math.cos(k * 2.1) * 0.033, 0.01, z + Math.sin(k * 2.1) * 0.033); ch.add(b); } }
  }
  // soi : une tenue claire de patient, les avant-bras posés, les mains ouvertes
  const corps = new THREE.Group(); ch.add(corps);
  const membre = (a, b, r, mat) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CapsuleGeometry(r, d.length(), 6, 12), mat); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); corps.add(m); return m; };
  membre(V(0, 0.6, 0.08), V(0, 0.86, 0.12), 0.13, mTissu);                                            // buste
  for (const s of [-1, 1]) {
    membre(V(s * 0.1, 0.56, 0.05), V(s * 0.11, 0.57, -0.3), 0.075, mTissu);                          // cuisse
    membre(V(s * 0.11, 0.5, -0.33), V(s * 0.11, 0.12, -0.36), 0.055, mTissu);                        // jambe
    boite(0.09, 0.06, 0.22, mBlancLaque, s * 0.11, 0.035, -0.42, 0.028, corps);                      // chausson
    membre(V(s * 0.29, 0.76, 0.05), V(s * 0.29, 0.755, -0.14), 0.04, mTissu);                        // avant-bras
    const main = boite(0.075, 0.03, 0.1, mPeau, s * 0.29, 0.748, -0.21, 0.014, corps);
    for (let d = 0; d < 4; d++) boite(0.015, 0.016, 0.06, mPeau, s * 0.29 + (d - 1.5) * 0.018, 0.744, -0.285, 0.007, corps);
    const pouce = boite(0.016, 0.016, 0.05, mPeau, s * 0.245, 0.744, -0.225, 0.007, corps); pouce.rotation.y = s * 0.6;
    main.rotation.x = 0.04;
  }

  // ---------------------------------------------------------------- vie de la salle
  const etat = { lumiere: 1, cibleLumiere: 1, porte: 0, ciblePorte: 0, saute: 0, prochaine: 14, parle: 0, voyant: 0xff2018, tic: 0 };
  function update(dt, t) {
    const e = etat;
    e.lumiere += (e.cibleLumiere - e.lumiere) * Math.min(1, dt * 0.8);
    // le pavé du fond a un faux contact : il saute de temps en temps
    e.prochaine -= dt; if (e.prochaine <= 0) { e.saute = 0.25 + Math.random() * 0.5; e.prochaine = 9 + Math.random() * 26; }
    e.saute = Math.max(0, e.saute - dt);
    const faux = e.saute > 0 ? (Math.sin(t * 61) > 0.1 ? 0.45 : 1) : 1;
    lampes.forEach((l, i) => { const k = e.lumiere * (i === 0 ? faux : 1) * (0.985 + 0.015 * Math.sin(t * 314 + i)); l.intensity = 7.5 * k; paves[i].material.color.setScalar(0.25 + 0.75 * k); });
    ciel.intensity = 0.12 + 0.43 * e.lumiere;
    voyantCam.visible = (t % 2.4) < 1.2; voyantFumee.visible = (t % 6) < 0.12;
    // l'interphone s'allume quand il parle
    voyantHP.material.color.setHex(e.parle > 0.02 ? 0x30ff70 : 0x2a0806);
    // l'horloge avance par à-coups, sans bruit
    const sec = Math.floor(t + 37), tt = t + 37 - sec, tick = sec + Math.min(1, tt * 9) - 1;
    aS.rotation.z = -tick * Math.PI / 30; aM.rotation.z = -(17 + tick / 60) * Math.PI / 30; aH.rotation.z = -(3 + 17 / 60) * Math.PI / 6;
    // la porte
    e.porte += (e.ciblePorte - e.porte) * Math.min(1, dt * 0.7);
    porte.rotation.y = e.porte * 1.15;          // elle s'ouvre vers le couloir
    couloir.visible = e.porte > 0.005; lumCouloir.intensity = e.porte * 9;
    voyantPorte.material.color.setHex(e.voyant);
  }
  return {
    groupe: g, etat, update,
    lumiere: k => { etat.cibleLumiere = k; },
    parle: k => { etat.parle = k; },
    ouvrirPorte: () => { etat.ciblePorte = 1; etat.voyant = 0x30ff70; },
    corps,
  };
}
