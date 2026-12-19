import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Builder, curve } from '../../js/formes.js';
import { DESSINS, Plume } from './dessins.js';
import { VITRE } from './salle.js';

// Le petit écran fixé au mur, sous la vitre. Il illustre chaque question par un dessin au trait,
// qui se trace sous nos yeux. Jamais de texte.

export function creerEcran(scene) {
  const g = new THREE.Group(); scene.add(g);
  const LW = 0.96, LH = LW / 1.6, z = VITRE.z + 0.075, y = 0.57;
  const mNoir = new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.45, metalness: 0.2 });
  const mAcier = new THREE.MeshStandardMaterial({ color: 0x8e979c, metalness: 0.6, roughness: 0.45 });
  const V = (a, b, c) => new THREE.Vector3(a, b, c);

  const bloc = new THREE.Group(); bloc.position.set(0, y, z); bloc.rotation.x = -0.14; g.add(bloc);     // un peu incliné vers la chaise
  const coque = new THREE.Mesh(new RoundedBoxGeometry(LW + 0.07, LH + 0.07, 0.06, 4, 0.018), mNoir); bloc.add(coque);
  const W = 800, H = 500, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const dalle = new THREE.Mesh(new THREE.PlaneGeometry(LW, LH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); dalle.position.z = 0.031; bloc.add(dalle);
  const reflet = new THREE.Mesh(new THREE.PlaneGeometry(LW, LH), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, roughness: 0.08, metalness: 0.2 })); reflet.position.z = 0.0325; bloc.add(reflet);
  const voyant = new THREE.Mesh(new THREE.CircleGeometry(0.005, 10), new THREE.MeshBasicMaterial({ color: 0x30ff70, toneMapped: false })); voyant.position.set(LW / 2 - 0.03, -LH / 2 - 0.02, 0.031); bloc.add(voyant);
  // bras de fixation, platine au mur, câble sous goulotte qui descend jusqu'à la plinthe
  const bras = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.07), mAcier); bras.position.set(0, y, z - 0.045); g.add(bras);
  const platine = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.2, 0.012, 2, 0.006), mAcier); platine.position.set(0, y, VITRE.z + 0.006); g.add(platine);
  const bt = new Builder();
  bt.tube(curve([V(0.12, y - 0.2, z - 0.03), V(0.16, y - 0.3, z - 0.05), V(0.2, y - 0.4, VITRE.z + 0.02), V(0.2, 0.14, VITRE.z + 0.018)], 16), () => 0.008, 6, [0, 0, 0, 0]);
  g.add(new THREE.Mesh(bt.build(true), mNoir));
  const boitier = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.07, 0.04, 2, 0.008), mAcier); boitier.position.set(0.2, 0.15, VITRE.z + 0.02); g.add(boitier);

  const e = { cle: 'veille', ancien: null, prog: 1, fondu: 1, t0: 0, allume: 1, cibleAllume: 1, dernier: -1 };
  function montrer(cle) {
    if (!DESSINS[cle]) cle = 'veille';
    if (cle === e.cle) return;
    e.ancien = e.cle; e.cle = cle; e.prog = 0; e.fondu = 0;
  }
  function tracer(cle, t, prog, alpha) {
    const P = new Plume(); DESSINS[cle](P, t);
    const sx = W / 160, sy = H / 100;
    let total = 0; const longs = P.traits.map(tr => { if (tr.point) return 3; let l = 0; for (let i = 1; i < tr.pts.length; i++) l += Math.hypot(tr.pts[i][0] - tr.pts[i - 1][0], tr.pts[i][1] - tr.pts[i - 1][1]); return l; });
    longs.forEach(l => { total += l; });
    let reste = total * prog;
    c.globalAlpha = alpha; c.strokeStyle = c.fillStyle = '#d6f3ea'; c.lineCap = c.lineJoin = 'round'; c.shadowColor = 'rgba(120,255,215,0.9)'; c.shadowBlur = 10;
    P.traits.forEach((tr, k) => {
      if (reste <= 0) return;
      if (tr.point) { c.beginPath(); c.arc(tr.point[0] * sx, tr.point[1] * sy, tr.point[2] * sx, 0, 6.3); c.fill(); reste -= longs[k]; return; }
      c.lineWidth = 5 * tr.ep; c.setLineDash(tr.tirets ? [9, 9] : []);
      c.beginPath(); c.moveTo(tr.pts[0][0] * sx, tr.pts[0][1] * sy);
      let l = 0;
      for (let i = 1; i < tr.pts.length; i++) {
        const a = tr.pts[i - 1], b = tr.pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l + d > reste) { const u = (reste - l) / Math.max(d, 1e-6); c.lineTo((a[0] + (b[0] - a[0]) * u) * sx, (a[1] + (b[1] - a[1]) * u) * sy); break; }
        c.lineTo(b[0] * sx, b[1] * sy); l += d;
      }
      c.stroke(); reste -= longs[k];
    });
    c.setLineDash([]); c.shadowBlur = 0; c.globalAlpha = 1;
  }
  function update(dt, t) {
    e.allume += (e.cibleAllume - e.allume) * Math.min(1, dt * 1.5);
    e.fondu = Math.min(1, e.fondu + dt / 0.5);
    if (e.fondu >= 1) e.prog = Math.min(1, e.prog + dt / 2.4);
    // on redessine une quinzaine de fois par seconde : c'est assez pour un trait, et léger pour le casque
    if (t - e.dernier < 0.066) return; e.dernier = t;
    c.fillStyle = '#06100f'; c.fillRect(0, 0, W, H);
    const gr = c.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.62); gr.addColorStop(0, 'rgba(40,90,80,0.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    if (e.fondu < 1 && e.ancien) tracer(e.ancien, t, 1, 1 - e.fondu);
    else tracer(e.cle, t, e.prog, 1);
    c.fillStyle = 'rgba(0,0,0,0.16)'; for (let yy = (Math.floor(t * 30) % 4); yy < H; yy += 4) c.fillRect(0, yy, W, 1);
    if (e.allume < 0.99) { c.fillStyle = `rgba(2,4,4,${1 - e.allume})`; c.fillRect(0, 0, W, H); }
    tex.needsUpdate = true;
    voyant.visible = e.allume > 0.1;
  }
  return { update, montrer, eteindre: () => { e.cibleAllume = 0; }, allumer: () => { e.cibleAllume = 1; }, etat: e };
}
