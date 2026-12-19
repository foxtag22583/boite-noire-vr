import * as THREE from 'three';

// Petits outils pour fabriquer des formes organiques sans modèles 3D à télécharger :
// des tubes courbes dont le rayon change (troncs, branches, lampadaires) et des feuilles (cartes).
// Tout est réuni dans une seule géométrie, pour un seul appel de dessin.

export class Builder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.d = []; this.i = []; }

  get count() { return this.p.length / 3; }

  // Tube le long de points. rad(k, ang, t) donne le rayon au point k (t de 0 à 1) pour l'angle ang.
  // data : quatre nombres copiés sur chaque sommet (attribut aData), ou fonction (t, ang) => [a, b, c, d].
  tube(pts, rad, sides = 8, data = [0, 0, 0, 0], closeTip = true) {
    const n = pts.length, base = this.count;
    const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), v = new THREE.Vector3(), prevT = new THREE.Vector3();
    const q = new THREE.Quaternion();
    for (let k = 0; k < n; k++) {
      T.copy(pts[Math.min(n - 1, k + 1)]).sub(pts[Math.max(0, k - 1)]).normalize();
      if (k === 0) {
        N.set(1, 0, 0); if (Math.abs(T.x) > 0.9) N.set(0, 0, 1);
        N.addScaledVector(T, -N.dot(T)).normalize();
      } else {
        q.setFromUnitVectors(prevT, T); N.applyQuaternion(q).addScaledVector(T, -N.dot(T)).normalize();
      }
      prevT.copy(T); B.crossVectors(T, N);
      const t = k / (n - 1), fn = typeof data === 'function';
      for (let s = 0; s < sides; s++) {
        const a = s / sides * Math.PI * 2, r = rad(k, a, t), dd = fn ? data(t, a) : data;
        v.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
        this.p.push(pts[k].x + v.x * r, pts[k].y + v.y * r, pts[k].z + v.z * r);
        this.n.push(v.x, v.y, v.z); this.uv.push(s / sides, t); this.d.push(dd[0], dd[1], dd[2], dd[3]);
      }
    }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < sides; s++) {
      const a = base + k * sides + s, b = base + k * sides + (s + 1) % sides, c = a + sides, e = b + sides;
      this.i.push(a, b, c, b, e, c);
    }
    if (closeTip) {
      const tip = this.count, last = pts[n - 1], dd = typeof data === 'function' ? data(1, 0) : data;
      this.p.push(last.x, last.y, last.z); this.n.push(T.x, T.y, T.z); this.uv.push(0.5, 1); this.d.push(dd[0], dd[1], dd[2], dd[3]);
      for (let s = 0; s < sides; s++) this.i.push(base + (n - 1) * sides + s, base + (n - 1) * sides + (s + 1) % sides, tip);
    }
    return this;
  }

  // Bande courbe (une feuille de palme, une fronde) : points de l'axe, demi-largeur, direction « côté ».
  ribbon(pts, half, side, data = [0, 0, 0, 0]) {
    const n = pts.length, base = this.count, T = new THREE.Vector3(), S = new THREE.Vector3(), Nn = new THREE.Vector3();
    for (let k = 0; k < n; k++) {
      T.copy(pts[Math.min(n - 1, k + 1)]).sub(pts[Math.max(0, k - 1)]).normalize();
      S.copy(side).addScaledVector(T, -side.dot(T)).normalize(); Nn.crossVectors(S, T);
      const t = k / (n - 1), w = typeof half === 'function' ? half(t) : half;
      for (const e of [-1, 1]) {
        this.p.push(pts[k].x + S.x * w * e, pts[k].y + S.y * w * e, pts[k].z + S.z * w * e);
        this.n.push(Nn.x, Nn.y, Nn.z); this.uv.push(e * 0.5 + 0.5, t); this.d.push(data[0], data[1], data[2], data[3]);
      }
    }
    for (let k = 0; k < n - 1; k++) { const a = base + k * 2; this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    return this;
  }

  // Carte plate (touffe de feuilles, fougère) : centre, deux demi-axes.
  card(c, ax, ay, data = [0, 0, 0, 0]) {
    const base = this.count, nn = new THREE.Vector3().crossVectors(ax, ay).normalize();
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      this.p.push(c.x + ax.x * u + ay.x * v, c.y + ax.y * u + ay.y * v, c.z + ax.z * u + ay.z * v);
      this.n.push(nn.x, nn.y, nn.z); this.uv.push(u * 0.5 + 0.5, v * 0.5 + 0.5); this.d.push(data[0], data[1], data[2], data[3]);
    }
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    return this;
  }

  build(smooth = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aData', new THREE.Float32BufferAttribute(this.d, 4));
    g.setIndex(this.i);
    if (smooth) g.computeVertexNormals();
    return g;
  }
}

// Courbe lisse passant par quelques points de contrôle
export function curve(points, n) {
  return new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5).getPoints(n - 1);
}

// Générateur aléatoire reproductible (les arbres restent les mêmes d'une visite à l'autre)
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
