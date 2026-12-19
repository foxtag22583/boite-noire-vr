import * as THREE from 'three';
import { Builder, rng } from './formes.js';

// Monde « forêt » (curiosité) : une forêt dense, la nuit, qui fait un peu peur.
// De vieux arbres tordus aux racines épaisses, des branches nues contre un ciel de lune et de nuages,
// des fougères, de la brume au ras du sol, des rais de lune entre les feuilles.
// Des lucioles s'approchent de la boîte : si on les regarde une seconde, elles filent se réfugier au loin.
// Et parfois, derrière un tronc, un petit monstre sort la tête… pour se recacher en riant dès qu'on le voit.

const MOON = new THREE.Vector3(-0.32, 0.78, -0.54).normalize();
const FOG = 'vec3(0.013,0.027,0.04)';

// relief du sol : petit bruit de valeur
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function ground(x, z) {
  const r = Math.hypot(x, z);
  return (vnoise(x * 0.17, z * 0.17) * 0.5 + vnoise(x * 0.47 + 9, z * 0.47) * 0.13) * smooth(2.7, 7, r) - 0.03;
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

// --- Un arbre : tronc à racines, grosses branches, rameaux, et (ou non) des touffes de feuilles ---------
// Renvoie la géométrie et le rayon du tronc à hauteur d'enfant (pour que le monstre puisse s'y cacher).
function makeTree(R, o) {
  const b = new Builder(), V = THREE.Vector3;
  const tips = [];
  const wood = (t, a) => [0, Math.cos(a), Math.sin(a), 0];
  function branch(start, dir, len, r0, depth) {
    const n = Math.max(3, Math.round(len / (depth ? 0.55 : 0.6))), pts = [start.clone()], d = dir.clone(), p = start.clone();
    for (let k = 1; k <= n; k++) {
      const g = o.gnarl * (depth ? 1 : o.crooked ? 0.75 : Math.min(1, p.y / 3.2) * 0.55);   // le bas des gros troncs reste droit
      d.x += (R() - 0.5) * g; d.y += (R() - 0.5) * g * 0.5 + (depth ? o.lift : 0.04); d.z += (R() - 0.5) * g; d.normalize();
      p.addScaledVector(d, len / n); pts.push(p.clone());
    }
    const last = depth >= o.depth, r1 = r0 * (last ? 0.1 : 0.5);
    const rad = t => r0 + (r1 - r0) * Math.pow(t, 0.85);
    const ph = R() * 6.28, nr = 4 + Math.floor(R() * 3);
    b.tube(pts, depth ? (k, a, t) => rad(t) * (1 + 0.07 * Math.sin(a * 3 + k * 0.9 + ph))
      // tronc : contreforts de racines en bas, bosses et creux sur toute la hauteur
      : (k, a, t) => rad(t) * (1 + 0.1 * Math.sin(a * 3 + k * 0.7 + ph) + 0.05 * Math.sin(a * 7 - k * 1.3)
        + 1.25 * Math.exp(-t * len / 0.42) * (0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.cos(a * nr + ph), 2))),
      [o.sides, Math.max(5, o.sides - 3), 5, 4][Math.min(3, depth)], wood);
    if (last) { tips.push(pts[n].clone()); if (n > 3) tips.push(pts[n - 2].clone()); return; }
    const kids = depth === 0 ? o.limbs : 2 + (R() < 0.45 ? 1 : 0);
    for (let c = 0; c < kids; c++) {
      const f = depth === 0 ? 0.45 + 0.55 * (c + R() * 0.6) / kids : 0.35 + 0.65 * (c + R()) / kids;
      const k = Math.min(n, Math.max(1, Math.round(f * n)));
      const az = (c / kids + R() * 0.25) * Math.PI * 2 + ph, up = depth === 0 ? 0.25 + R() * 0.5 : -0.1 + R() * 0.7;
      const cd = new V(Math.cos(az) * Math.cos(up), Math.sin(up), Math.sin(az) * Math.cos(up)).lerp(d, depth === 0 ? 0.25 : 0.35).normalize();
      branch(pts[k], cd, len * (depth === 0 ? 0.42 + R() * 0.2 : 0.5 + R() * 0.25), rad(k / n) * (0.5 + R() * 0.2), depth + 1);
    }
    // le tronc continue en cime
    if (depth === 0) tips.push(pts[n].clone());
    // vieilles branches mortes, basses, pointées comme des doigts
    if (depth === 0 && o.snags) for (let s = 0; s < o.snags; s++) {
      const k = Math.max(2, Math.round((0.22 + R() * 0.3) * n)), az = R() * 6.28;
      const sd = new V(Math.cos(az), 0.1 + R() * 0.35, Math.sin(az)).normalize(), sp = [pts[k].clone()], q = pts[k].clone();
      const sl = 0.7 + R() * 1.4;
      for (let j = 1; j <= 4; j++) { sd.y -= 0.07; sd.x += (R() - 0.5) * 0.3; sd.z += (R() - 0.5) * 0.3; sd.normalize(); q.addScaledVector(sd, sl / 4); sp.push(q.clone()); }
      b.tube(sp, (i, a, t) => rad(k / n) * 0.22 * (1 - 0.9 * t), 4, wood);
    }
  }
  branch(new V(0, -0.25, 0), new V((R() - 0.5) * 0.06, 1, (R() - 0.5) * 0.06).normalize(), o.height, o.radius, 0);
  // feuillage : des touffes accrochées au bout des rameaux
  if (o.leaves) for (const tp of tips) for (let c = 0; c < o.leaves; c++) {
    const s = o.leafSize * (0.7 + R() * 0.7), a = R() * Math.PI, tilt = (R() - 0.5) * 1.6;
    const ax = new V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(s);
    const ay = new V(-Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt)).multiplyScalar(s * (0.6 + R() * 0.5));
    b.card(new V(tp.x + (R() - 0.5) * s, tp.y + (R() - 0.3) * s * 0.6, tp.z + (R() - 0.5) * s), ax, ay, [1, R() * 6.28, 0, 0]);
  }
  // normales lissées : le bois est continu, les cartes de feuilles gardent leur normale plate
  return { geo: b.build(true), opts: o };
}

export function createForest(scene, U, NOISE, hooks = {}) {
  const uK = { value: 0 }, uMoonF = { value: MOON };
  const group = new THREE.Group();
  scene.add(group);
  const R = rng(7031);
  const VW = `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const FOGMIX = /* glsl */`
    vec3 fogged(vec3 c,vec3 w){
      float dist=length(w-cameraPosition);
      float f=1.0-exp(-dist*0.05*(1.0+1.1*exp(-max(w.y,0.0)*0.55)));
      return mix(c,${FOG}*(0.75+0.6*exp(-max(w.y,0.0)*0.3)),f);
    }`;

  // --- Ciel : nuit, étoiles, lune voilée, nuages qui passent ---------------------------------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U, uK, uMoonF },
    vertexShader: VW,
    fragmentShader: NOISE + /* glsl */`
      uniform float uK,uFade,uTime; uniform vec3 uMoonF; varying vec3 vW;
      float h31(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      void main(){
        vec3 d=normalize(vW-cameraPosition);
        float y=max(d.y,0.0);
        vec3 c=mix(${FOG}*1.5,vec3(0.006,0.012,0.032),pow(y,0.5));
        float md=acos(clamp(dot(d,uMoonF),-1.0,1.0));
        // nuages : deux couches qui glissent, bordées d'argent près de la lune
        vec2 cp=d.xz/(y+0.22);
        float n1=snoise(vec3(cp*0.9+vec2(uTime*0.006,uTime*0.002),uTime*0.004));
        float n2=snoise(vec3(cp*2.3-vec2(uTime*0.009,0.0),4.0+uTime*0.006));
        float cl=smoothstep(-0.05,0.75,n1*0.65+n2*0.35+0.12);
        // étoiles dans les trouées
        vec3 sp=d*120.0; vec3 id=floor(sp); vec3 f=fract(sp)-0.5;
        float h=h31(id), h2=h31(id+7.0);
        vec3 o=(vec3(h31(id+1.0),h31(id+2.0),h31(id+3.0))-0.5)*0.5;
        float st=smoothstep(0.22,0.0,length(f-o))*step(0.95,h);
        c+=mix(vec3(0.8,0.88,1.0),vec3(1.0,0.92,0.8),h2)*st*(0.7+0.3*sin(uTime*(1.0+3.0*h2)+h*90.0))*(0.2+1.3*pow(h2,5.0))*(1.0-cl)*smoothstep(0.02,0.3,d.y)*smoothstep(0.05,0.3,md);
        // la lune : disque froid, ses mers grises, un grand halo
        vec3 mr=normalize(cross(vec3(0.0,1.0,0.0),uMoonF)); vec3 mu=cross(uMoonF,mr);
        vec2 mp=vec2(dot(d,mr),dot(d,mu))/0.036;
        float disc=smoothstep(1.0,0.94,length(mp))*step(0.0,dot(d,uMoonF));
        float mare=snoise(vec3(mp*1.6,2.0))*0.5+0.5;
        vec3 moon=vec3(0.92,0.95,1.0)*(0.75+0.35*mare)*disc*2.2;
        vec3 lit=vec3(0.5,0.58,0.72)*(exp(-md*7.0)*0.55+exp(-md*2.2)*0.12);
        vec3 cloud=vec3(0.02,0.028,0.045)+lit*(0.5+0.8*(1.0-cl));
        c+=moon*(1.0-cl*0.92)+lit*0.5;
        c=mix(c,cloud,cl*0.92);
        gl_FragColor=vec4(c*uK*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -0.5; sky.frustumCulled = false;   // dessiné après les arbres : seuls les pixels de ciel visibles sont calculés
  group.add(sky);

  // --- Rais de lune : quelques puits de lumière qui tombent entre les arbres ------------------
  const SHAFTS = 10, spots = [];
  for (let i = 0; i < SHAFTS; i++) {
    const r = 4.2 + R() * 13, a = (i + R() * 0.8) / SHAFTS * Math.PI * 2;
    spots.push(new THREE.Vector3(Math.cos(a) * r, 0.7 + R() * 0.9, Math.sin(a) * r));   // x, rayon, z
  }
  const uSpots = { value: spots };

  // --- Sol : humus, mousse, feuilles mortes, taches de lune ---------------------------------
  const gg = new THREE.PlaneGeometry(160, 160, 104, 104); gg.rotateX(-Math.PI / 2);
  const gp = gg.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    let x = gp.getX(i), z = gp.getZ(i);
    const r = Math.hypot(x, z), k = r > 0 ? Math.pow(r / 80, 1.5) * 80 / r : 0;
    x *= k; z *= k;
    gp.setXYZ(i, x, ground(x, z), z);
  }
  gg.computeVertexNormals();
  const soil = new THREE.Mesh(gg, new THREE.ShaderMaterial({
    uniforms: { ...U, uK, uMoonF, uSpots },
    vertexShader: `varying vec3 vW,vN; void main(){ vN=normal; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + FOGMIX + /* glsl */`
      uniform float uK,uFade,uTime; uniform vec3 uMoonF; uniform vec3 uSpots[${SHAFTS}]; varying vec3 vW,vN;
      float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec2 p=vW.xz; float dist=length(vW-cameraPosition), near=exp(-dist*0.12);
        float n=snoise(vec3(p*0.45,0.0)), n2=snoise(vec3(p*2.1,3.0));
        vec3 c=mix(vec3(0.017,0.014,0.011),vec3(0.012,0.03,0.015),smoothstep(-0.2,0.5,n+0.3*n2));
        c=mix(c,vec3(0.034,0.024,0.013),smoothstep(0.25,0.8,n2-0.4*n)*0.7);
        // feuilles mortes et brindilles : un semis irrégulier, visible de près
        float lit=snoise(vec3(p*13.0,5.0));
        c*=1.0+lit*0.45*near;
        c+=vec3(0.016,0.011,0.006)*smoothstep(0.35,0.75,lit)*near;
        vec3 N=normalize(vN+vec3(n2,0.0,n)*0.12);
        float dl=max(dot(N,uMoonF),0.0);
        // taches de lune sous les trouées, qui respirent un peu avec les feuilles
        float sp=0.0;
        for(int i=0;i<${SHAFTS};i++){ vec2 q=p-uSpots[i].xz; float r=uSpots[i].y; sp+=exp(-dot(q,q)/(r*r))*(0.75+0.25*sin(uTime*0.4+float(i)*2.1)); }
        sp*=0.55+0.45*smoothstep(-0.3,0.4,snoise(vec3(p*1.4,uTime*0.08)));
        c=c*(0.55+1.1*dl)+c*vec3(0.75,0.9,1.25)*sp*6.0;
        c=fogged(c,vW);
        gl_FragColor=vec4(c*uK*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  soil.renderOrder = -0.8; soil.frustumCulled = false;
  group.add(soil);

  // --- Arbres -----------------------------------------------------------------------------
  const leafTex = canvasTex(256, 256, (g, w) => {
    // une touffe : des dizaines de petites feuilles en amande, plus denses au milieu
    const L = rng(11);
    for (let i = 0; i < 150; i++) {
      const a = L() * 6.28, r = Math.pow(L(), 0.75) * w * 0.44, x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r;
      const s = 9 + L() * 12, sh = 120 + Math.floor(L() * 135);
      g.save(); g.translate(x, y); g.rotate(L() * 6.28);
      g.fillStyle = `rgb(${sh},${sh},${sh})`;
      g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.55, s, 0); g.quadraticCurveTo(0, s * 0.55, -s, 0); g.fill();
      g.restore();
    }
  });
  const foliageMat = (tex, tint) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uK, uMoonF, uLeaf: { value: tex }, uTint: { value: new THREE.Color(...tint) } },
    vertexShader: /* glsl */`
      attribute vec4 aData; uniform float uTime; varying vec3 vW,vN; varying vec2 vUv,vAng; varying float vKind;
      void main(){
        vKind=aData.x; vUv=uv; vAng=aData.yz;
        vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0);
        // le feuillage remue, lentement
        if(aData.x>0.5){ w.x+=0.07*sin(uTime*0.7+aData.y+w.y*0.3); w.y+=0.05*sin(uTime*0.9+aData.y*1.7); }
        vW=w.xyz; vN=normalize(mat3(modelMatrix*instanceMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: NOISE + FOGMIX + /* glsl */`
      uniform float uK,uFade; uniform sampler2D uLeaf; uniform vec3 uMoonF,uTint;
      varying vec3 vW,vN; varying vec2 vUv,vAng; varying float vKind;
      void main(){
        vec3 V=normalize(cameraPosition-vW), c;
        if(vKind>0.5){
          vec4 tx=texture2D(uLeaf,vUv); if(tx.a<0.35) discard;
          // feuilles : presque noires, un peu translucides quand la lune est derrière
          float back=pow(max(dot(-V,uMoonF),0.0),3.0);
          c=uTint*(0.5+tx.r)+vec3(0.04,0.08,0.07)*back*0.45*tx.r;
        } else {
          vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
          // écorce : crevasses qui suivent le tronc, nœuds, mousse du côté humide et vers le pied
          float n=snoise(vec3(vW.x*2.6,vW.y*0.7,vW.z*2.6));
          float ang=atan(vAng.y,vAng.x);
          float dist=length(vW-cameraPosition), det=exp(-dist*0.09);
          float ridge=0.5+0.5*sin(ang*11.0+n*3.0+vW.y*1.3);
          float grain=0.5+0.5*sin(ang*31.0+n*5.0+vW.y*4.0);
          ridge=mix(0.45,ridge*ridge,0.3+0.7*det);
          vec3 bark=mix(vec3(0.007,0.006,0.005),vec3(0.075,0.064,0.055),ridge*(0.5+0.5*n))*(0.82+0.3*grain*det*det);
          float moss=smoothstep(0.35,0.95,n+N.x*0.5+0.2)*smoothstep(2.4,0.05,vW.y);
          bark=mix(bark,vec3(0.016,0.034,0.017),moss*0.5);
          float dl=max(dot(N,uMoonF),0.0);
          float rim=pow(1.0-max(dot(N,V),0.0),3.0);
          c=bark*(0.55+0.5*max(N.y,0.0)+1.9*dl)+vec3(0.1,0.14,0.2)*(dl*0.02+rim*0.025);
        }
        c=fogged(c,vW);
        gl_FragColor=vec4(c*uK*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const treeMat = foliageMat(leafTex, [0.006, 0.014, 0.008]);
  const fernTex = canvasTex(128, 256, (g, w, h) => {
    // une fronde de fougère : la tige, et des pennes qui raccourcissent vers la pointe
    g.strokeStyle = g.fillStyle = '#ddd'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 4); g.stroke();
    for (let k = 0; k < 22; k++) {
      const t = k / 21, y = h - 6 - t * (h - 16), l = (1 - 0.85 * t) * w * 0.47, bw = 6.5 - 3.5 * t;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, y + bw); g.lineTo(w / 2 + s * l, y - 7); g.lineTo(w / 2, y - bw); g.closePath(); g.fill(); }
    }
  });
  const fernMat = foliageMat(fernTex, [0.01, 0.03, 0.013]);

  // variantes : vieux arbres (proches), arbres moyens, silhouettes lointaines, jeunes arbres grêles
  const kinds = {
    old: [0, 1, 2, 3].map(i => makeTree(R, { height: 7.5 + R() * 3, radius: 0.36 + R() * 0.2, gnarl: 0.55, lift: 0.05, limbs: 4, depth: 3, sides: 12, snags: 2 + i % 2, leaves: i % 2 ? 0 : 2, leafSize: 1.5 })),
    mid: [0, 1, 2].map(i => makeTree(R, { height: 8 + R() * 3, radius: 0.24 + R() * 0.12, gnarl: 0.5, lift: 0.06, limbs: 3, depth: 2, sides: 9, snags: 1, leaves: i === 1 ? 0 : 2, leafSize: 1.9 })),
    far: [0, 1, 2].map(i => makeTree(R, { height: 9 + R() * 3, radius: 0.22 + R() * 0.12, gnarl: 0.45, lift: 0.06, limbs: 2, depth: 1, sides: 5, snags: 0, leaves: i === 2 ? 0 : 2, leafSize: 2.8 })),
    thin: [0, 1, 2].map(() => makeTree(R, { height: 4.5 + R() * 3, radius: 0.05 + R() * 0.035, gnarl: 0.42, crooked: true, lift: 0.08, limbs: 2, depth: 1, sides: 5, snags: 0, leaves: 1, leafSize: 0.9 })),
  };
  const placed = [], hideTrees = [];
  const free = (x, z, gap) => placed.every(p => (p.x - x) ** 2 + (p.z - z) ** 2 > (gap + p.g) ** 2);
  function scatter(list, count, rMin, rMax, gap, pow, sMin, sMax, tag) {
    const inst = list.map(() => []);
    for (let i = 0, tries = 0; i < count && tries < count * 40; tries++) {
      const r = rMin + Math.pow(R(), pow) * (rMax - rMin), a = tag === 'old' ? (i + R() * 0.9) / count * Math.PI * 2 : R() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!free(x, z, gap)) continue;
      placed.push({ x, z, g: gap });
      const v = Math.floor(R() * list.length), s = sMin + R() * (sMax - sMin), yaw = R() * 6.28;
      inst[v].push({ x, z, s, yaw });
      if (tag === 'old') hideTrees.push({ x, z, r: list[v].opts.radius * s * 1.05 });
      i++;
    }
    list.forEach((k, v) => {
      if (!inst[v].length) return;
      const m = new THREE.InstancedMesh(k.geo, treeMat, inst[v].length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      inst[v].forEach((t, j) => {
        q.setFromEuler(e.set((R() - 0.5) * 0.08, t.yaw, (R() - 0.5) * 0.08));
        m4.compose(new THREE.Vector3(t.x, ground(t.x, t.z), t.z), q, new THREE.Vector3(t.s, t.s * (0.9 + R() * 0.25), t.s));
        m.setMatrixAt(j, m4);
      });
      m.frustumCulled = false; m.renderOrder = -1;
      group.add(m);
    });
  }
  scatter(kinds.old, 15, 4.7, 10.5, 1.5, 1, 0.9, 1.25, 'old');
  scatter(kinds.thin, 90, 3.7, 26, 0.5, 1.2, 0.8, 1.5);
  scatter(kinds.mid, 44, 9, 30, 1.2, 1, 0.9, 1.5);
  scatter(kinds.far, 130, 24, 60, 1.0, 1, 1.0, 1.8);

  // la voûte : de grandes touffes très haut, qui ne laissent le ciel passer que par trouées
  {
    const b = new Builder(), V = THREE.Vector3;
    for (let i = 0; i < 230; i++) {
      const r = Math.sqrt(R()) * 46, a = R() * 6.28, s = 2.6 + R() * 3.2, ya = R() * Math.PI, tilt = (R() - 0.5) * 0.9;
      const ax = new V(Math.cos(ya), 0, Math.sin(ya)).multiplyScalar(s);
      const ay = new V(-Math.sin(ya) * Math.cos(tilt), Math.sin(tilt), Math.cos(ya) * Math.cos(tilt)).multiplyScalar(s);
      b.card(new V(Math.cos(a) * r, 10.5 + R() * 6.5, Math.sin(a) * r), ax, ay, [1, R() * 6.28, 0, 0]);
    }
    const m = new THREE.InstancedMesh(b.build(true), treeMat, 1);
    m.setMatrixAt(0, new THREE.Matrix4()); m.frustumCulled = false; m.renderOrder = -1;
    group.add(m);
  }

  // fougères au pied des arbres
  {
    const b = new Builder(), V = THREE.Vector3;
    for (let f = 0; f < 8; f++) {
      const az = f / 8 * Math.PI * 2 + R() * 0.5, len = 0.75 + R() * 0.45, d = new V(Math.cos(az) * 0.45, 0.9, Math.sin(az) * 0.45).normalize();
      const pts = [], p = new V(0, 0, 0);
      for (let j = 0; j < 5; j++) { pts.push(p.clone()); p.addScaledVector(d, len / 4); d.y -= 0.36; d.normalize(); }
      b.ribbon(pts, t => 0.03 + 0.2 * Math.pow(Math.sin(Math.PI * (0.08 + 0.92 * t)), 0.8), new V(-Math.sin(az), 0, Math.cos(az)), [1, f, 0, 0]);
    }
    const n = 260, m = new THREE.InstancedMesh(b.build(true), fernMat, n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V(0, 1, 0);
    for (let i = 0; i < n; i++) {
      // souvent contre un tronc, parfois en clairière
      const t = placed[Math.floor(R() * placed.length)], near = R() < 0.6;
      const a = R() * 6.28, r = near ? 0.5 + R() * 0.9 : 0;
      let x = near ? t.x + Math.cos(a) * r : Math.cos(a) * (3.4 + R() * 22), z = near ? t.z + Math.sin(a) * r : Math.sin(a) * (3.4 + R() * 22);
      if (Math.hypot(x, z) < 3.3) { x *= 3.4 / Math.hypot(x, z); z *= 3.4 / Math.hypot(x, z); }
      const s = 0.7 + R() * 0.9;
      m4.compose(new V(x, ground(x, z) - 0.02, z), q.setFromAxisAngle(up, R() * 6.28), new V(s, s * (0.8 + R() * 0.4), s));
      m.setMatrixAt(i, m4);
    }
    m.frustumCulled = false; m.renderOrder = -1;
    group.add(m);
  }

  // les rais de lune eux-mêmes : des colonnes de lumière très pâles, dans l'axe de la lune
  {
    const sg = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
    const seed = new Float32Array(SHAFTS);
    const sm = new THREE.InstancedMesh(sg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { ...U, uK },
      vertexShader: /* glsl */`
        attribute float aSeed; varying vec3 vW,vN; varying vec2 vUv; varying float vS;
        void main(){ vUv=uv; vS=aSeed; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0); vW=w.xyz;
          vN=normalize(mat3(modelMatrix*instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: /* glsl */`
        uniform float uK,uFade,uTime; varying vec3 vW,vN; varying vec2 vUv; varying float vS;
        void main(){
          vec3 V=normalize(cameraPosition-vW);
          float core=pow(abs(dot(normalize(vN),V)),2.2);
          float along=smoothstep(0.0,0.08,vUv.y)*smoothstep(1.0,0.35,vUv.y);
          float life=0.65+0.35*sin(uTime*0.35+vS*20.0);
          float dust=0.85+0.15*sin(vUv.y*60.0-uTime*0.5+vS*9.0);
          gl_FragColor=vec4(vec3(0.5,0.62,0.85)*core*along*life*dust*0.085*uK*uFade,1.0);
        }`,
    }), SHAFTS);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), MOON);
    spots.forEach((s, i) => {
      const L = 26, c = new THREE.Vector3(s.x, ground(s.x, s.z), s.z).addScaledVector(MOON, L / 2);
      m4.compose(c, q, new THREE.Vector3(s.y * 0.8, L, s.y * 0.8)); sm.setMatrixAt(i, m4); seed[i] = R();
    });
    sg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
    sm.frustumCulled = false; sm.renderOrder = 0.4;
    group.add(sm);
  }

  // --- Lucioles ------------------------------------------------------------------------
  // Chacune erre et clignote. Regardée, elle se fige une seconde, puis file se réfugier loin dans la forêt.
  const FF = 64, GH = 3;                // GH : la luciole et deux images de traîne
  const fg = new THREE.BufferGeometry();
  const fp = new Float32Array(FF * GH * 3), fa = new Float32Array(FF * GH);
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  fg.setAttribute('aA', new THREE.BufferAttribute(fa, 1));
  const flies = [];
  for (let i = 0; i < FF; i++) {
    const r = 3.8 + R() * 13, a = R() * Math.PI * 2;
    flies.push({ p: new THREE.Vector3(Math.cos(a) * r, 0.5 + R() * 2.2, Math.sin(a) * r), v: new THREE.Vector3(), goal: new THREE.Vector3(),
      mode: 0, timer: R() * 8, gaze: 0, light: 0, ph: R() * 5, per: 2.4 + R() * 3, seed: R() * 100 });
  }
  const fPts = new THREE.Points(fg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...U, uK, uPR: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: /* glsl */`
      attribute float aA; uniform float uPR; varying float vA;
      void main(){
        vec4 mv=viewMatrix*vec4(position,1.0);
        vA=aA;
        gl_PointSize=clamp(uPR*120.0/max(-mv.z,0.3),2.0,110.0);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uK,uFade; varying float vA;
      void main(){
        float r=length(gl_PointCoord-0.5)*2.0;
        // un point presque blanc, une lueur jaune-vert douce autour
        float core=smoothstep(0.16,0.0,r), glow=pow(max(1.0-r,0.0),2.4);
        vec3 c=vec3(1.0,1.0,0.75)*core*1.6+vec3(0.72,1.0,0.28)*glow*0.55;
        gl_FragColor=vec4(c*vA*uK*uFade,1.0);
      }`,
  }));
  fPts.frustumCulled = false; fPts.renderOrder = 0.6;
  group.add(fPts);

  // --- Le petit monstre qui se cache derrière un tronc -------------------------------------
  const monTex = canvasTex(256, 256, (g, w) => {
    const c = w / 2;
    // cornes
    g.fillStyle = '#efe6ff';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(c + s * 52, 62); g.quadraticCurveTo(c + s * 96, 18, c + s * 86, 4); g.quadraticCurveTo(c + s * 60, 30, c + s * 28, 44); g.closePath(); g.fill(); }
    // tête ronde
    const gr = g.createRadialGradient(c - 22, c - 20, 12, c, c + 6, 106);
    gr.addColorStop(0, '#a56bff'); gr.addColorStop(0.65, '#6a2fe0'); gr.addColorStop(1, '#35118a');
    g.fillStyle = gr; g.beginPath(); g.arc(c, c + 8, 100, 0, 6.2832); g.fill();
    g.lineWidth = 6; g.strokeStyle = '#1e0750'; g.stroke();
    // yeux : grands, jaunes, pupilles fendues, sourcils malicieux
    for (const s of [-1, 1]) {
      g.fillStyle = '#fff36b'; g.beginPath(); g.ellipse(c + s * 40, c - 8, 26, 31, s * 0.18, 0, 6.2832); g.fill();
      g.lineWidth = 4; g.strokeStyle = '#1e0750'; g.stroke();
      g.fillStyle = '#12032e'; g.beginPath(); g.ellipse(c + s * 37, c - 5, 8, 21, 0, 0, 6.2832); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(c + s * 37 - 5, c - 15, 4.5, 0, 6.2832); g.fill();
      g.lineWidth = 9; g.lineCap = 'round'; g.strokeStyle = '#1e0750';
      g.beginPath(); g.moveTo(c + s * 70, c - 50); g.lineTo(c + s * 16, c - 34); g.stroke();
    }
    // grand sourire plein de dents pointues
    g.fillStyle = '#16032e'; g.beginPath(); g.moveTo(c - 64, c + 36); g.quadraticCurveTo(c, c + 62, c + 64, c + 36);
    g.quadraticCurveTo(c, c + 118, c - 64, c + 36); g.fill();
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) { const x = c - 52 + i * 20.8, y = c + 40 + 9 * Math.sin((i + 0.5) / 6 * Math.PI); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20, y + (i < 5 ? 9 * (Math.sin((i + 1.5) / 6 * Math.PI) - Math.sin((i + 0.5) / 6 * Math.PI)) : -9)); g.lineTo(x + 10, y + 21); g.closePath(); g.fill(); }
    g.fillStyle = '#ff6fa0'; g.beginPath(); g.ellipse(c, c + 84, 22, 9, 0, 0, 6.2832); g.fill();
  });
  monTex.colorSpace = THREE.SRGBColorSpace;
  const monster = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...U, uK, uTex: { value: monTex } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uK,uFade; uniform sampler2D uTex; varying vec2 vUv;
      void main(){
        vec4 t=texture2D(uTex,vUv); if(t.a<0.02) discard;
        // le visage reste sombre dans la nuit ; ce sont les yeux et les dents qui luisent
        float lum=dot(t.rgb,vec3(0.3,0.5,0.2));
        vec3 c=t.rgb*(0.3+0.9*smoothstep(0.5,0.9,lum));
        gl_FragColor=vec4(c*uFade,t.a*uK);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  monster.visible = false; monster.renderOrder = 0.5; monster.frustumCulled = false;
  group.add(monster);
  const mon = { state: 'wait', timer: 6 + R() * 5, tree: null, side: 1, off: 0, h: 1.3, seen: 0, hold: 0 };

  const camP = new THREE.Vector3(), fwd = new THREE.Vector3(), d = new THREE.Vector3(), tmp = new THREE.Vector3(), mp = new THREE.Vector3();
  const ease = x => x * x * (3 - 2 * x);

  function updateMonster(dt, t) {
    const m = mon;
    if (m.state === 'wait') {
      monster.visible = false;
      m.timer -= dt;
      if (m.timer > 0) return;
      // un tronc assez gros, pas trop loin, et plutôt au bord du regard : on l'aperçoit du coin de l'œil
      const ok = [], any = [];
      for (const tr of hideTrees) {
        if (tr.r < 0.3) continue;
        d.set(tr.x - camP.x, 0, tr.z - camP.z); const dist = d.length(); if (dist < 3.5 || dist > 9.5) continue;
        const dot = d.normalize().dot(tmp.set(fwd.x, 0, fwd.z).normalize());
        if (dot < 0.9) any.push(tr);
        if (dot > 0.25 && dot < 0.88) ok.push(tr);
      }
      const list = ok.length ? ok : any;
      if (!list.length) { m.timer = 2; return; }
      m.tree = list[Math.floor(Math.random() * list.length)];
      m.side = Math.random() < 0.5 ? -1 : 1; m.h = 1.0 + Math.random() * 0.55; m.off = 0; m.seen = 0; m.state = 'out';
    }
    const tr = m.tree;
    d.set(tr.x - camP.x, 0, tr.z - camP.z).normalize();
    tmp.set(-d.z, 0, d.x).multiplyScalar(m.side);
    if (m.state === 'out') { m.off = Math.min(1, m.off + dt / 1.3); if (m.off >= 1) { m.state = 'peek'; m.hold = 7 + Math.random() * 5; } }
    else if (m.state === 'peek') { m.hold -= dt; if (m.hold <= 0) m.state = 'in'; }
    else if (m.state === 'in') { m.off = Math.max(0, m.off - dt / 0.9); if (m.off <= 0) { m.state = 'wait'; m.timer = 5 + Math.random() * 7; } }
    else if (m.state === 'gone') { m.off = Math.max(0, m.off - dt * 6.5); if (m.off <= 0) { m.state = 'wait'; m.timer = 7 + Math.random() * 9; } }
    const e = ease(m.off);
    mp.set(tr.x, ground(tr.x, tr.z) + m.h + 0.025 * Math.sin(t * 2.3), tr.z).addScaledVector(d, tr.r + 0.12).addScaledVector(tmp, (tr.r + 0.05) * e);
    monster.position.copy(mp);
    monster.rotation.set(0, Math.atan2(camP.x - mp.x, camP.z - mp.z), -m.side * 0.42 * e + 0.05 * Math.sin(t * 3.1), 'YXZ');
    monster.visible = m.off > 0.01;
    // vu ? il faut l'avoir vraiment en face, un court instant : juste le temps de l'apercevoir
    if ((m.state === 'out' || m.state === 'peek') && m.off > 0.45) {
      tmp.copy(mp).sub(camP).normalize();
      m.seen = fwd.dot(tmp) > 0.972 ? m.seen + dt : Math.max(0, m.seen - dt * 2);
      if (m.seen > 0.3) { m.state = 'gone'; hooks.laugh?.(mp.clone()); }
    }
  }

  function update(dt, t, k, cam, half) {
    uK.value = k;
    group.visible = k > 0.01;
    if (!group.visible) { mon.state = 'wait'; mon.timer = 6; return; }
    cam.getWorldPosition(camP); cam.getWorldDirection(fwd);
    updateMonster(dt, t);
    flies.forEach((f, i) => {
      d.copy(f.p).sub(camP); const dist = d.length(); d.divideScalar(dist);
      const looked = dist < 28 && fwd.dot(d) > 0.975 - Math.min(0.03, 0.25 / dist);
      f.timer -= dt; f.ph += dt;
      let glow;
      if (f.mode <= 1) {
        // errance ; par moments, la curiosité l'amène tout près de la vitre
        if (f.timer <= 0) { f.mode = f.mode === 1 ? 0 : (Math.random() < 0.4 ? 1 : 0); f.timer = 4 + Math.random() * 7; }
        if (f.mode === 1) {
          f.goal.set(f.p.x, 0, f.p.z).normalize().multiplyScalar(half + 0.4); f.goal.y = 1.2 + Math.sin(t * 0.5 + i) * 0.5;
          f.v.lerp(tmp.copy(f.goal).sub(f.p).multiplyScalar(0.4), dt * 0.8);
        } else {
          tmp.set(Math.sin(t * 0.31 + f.seed), Math.sin(t * 0.53 + f.seed * 1.3) * 0.35, Math.cos(t * 0.27 + f.seed * 2.1)).multiplyScalar(0.4);
          f.v.lerp(tmp, dt * 0.7);
        }
        // petits crochets de vol
        f.v.x += Math.sin(t * 2.3 + f.seed * 7) * dt * 0.25; f.v.y += Math.cos(t * 2.9 + f.seed * 5) * dt * 0.2;
        const x = (f.ph % f.per);
        glow = 0.1 + 0.9 * (x < 0.18 ? x / 0.18 : Math.exp(-(x - 0.18) * 3.6));
        f.gaze = looked ? f.gaze + dt : Math.max(0, f.gaze - dt * 3);
        if (f.gaze > 0.05) { f.mode = 2; }
      } else if (f.mode === 2) {
        // repérée : elle se fige et brille, une seconde
        f.v.multiplyScalar(Math.max(0, 1 - dt * 6));
        f.gaze = looked ? f.gaze + dt : f.gaze - dt * 2.5;
        glow = 0.85 + 0.15 * Math.sin(t * 22 + f.seed);
        if (f.gaze <= 0) { f.mode = 0; f.timer = 2 + Math.random() * 4; }
        else if (f.gaze >= 1) {
          // elle file : droit devant elle, loin, derrière les arbres
          const a = Math.atan2(d.z, d.x) + (Math.random() - 0.5) * 1.1, r = 30 + Math.random() * 12;
          f.goal.set(camP.x + Math.cos(a) * r, 1 + Math.random() * 3.5, camP.z + Math.sin(a) * r);
          f.mode = 3; f.gaze = 0;
        }
      } else if (f.mode === 3) {
        tmp.copy(f.goal).sub(f.p); const left = tmp.length();
        f.v.lerp(tmp.multiplyScalar(Math.min(8, 2 + left) / Math.max(left, 0.001)), Math.min(1, dt * 3.5));
        glow = 0.75 * smooth(26, 9, dist);
        if (left < 1.5) { f.mode = 4; f.timer = 9 + Math.random() * 10; }
      } else if (f.mode === 4) {
        // réfugiée, éteinte ; elle attend que ça se calme
        f.v.multiplyScalar(Math.max(0, 1 - dt * 2)); glow = 0;
        if (f.timer <= 0) { const a = Math.random() * 6.28, r = 5 + Math.random() * 10; f.goal.set(Math.cos(a) * r, 0.6 + Math.random() * 2, Math.sin(a) * r); f.mode = 5; }
      } else {
        // elle revient, prudemment
        tmp.copy(f.goal).sub(f.p); const left = tmp.length();
        f.v.lerp(tmp.multiplyScalar(1.1 / Math.max(left, 0.001)), dt * 0.8);
        const x = (f.ph % f.per);
        glow = (0.1 + 0.9 * (x < 0.18 ? x / 0.18 : Math.exp(-(x - 0.18) * 3.6))) * smooth(30, 16, dist);
        f.gaze = looked ? f.gaze + dt : Math.max(0, f.gaze - dt * 3);
        if (f.gaze > 0.05 && dist < 20) f.mode = 2;
        else if (left < 1) { f.mode = 0; f.timer = 3 + Math.random() * 5; }
      }
      f.p.addScaledVector(f.v, dt);
      const r = Math.hypot(f.p.x, f.p.z);
      if (r < half + 0.25) { f.p.x *= (half + 0.25) / r; f.p.z *= (half + 0.25) / r; }
      if (f.mode <= 1 && r > 22) { f.p.x *= 21.5 / r; f.p.z *= 21.5 / r; f.mode = 1; f.timer = 6; }
      f.p.y = Math.min(5, Math.max(ground(f.p.x, f.p.z) + 0.25, f.p.y));
      f.light += (glow - f.light) * Math.min(1, dt * 9);
      for (let g = 0; g < GH; g++) {
        const j = (i * GH + g) * 3, lag = g * 0.06;
        fp[j] = f.p.x - f.v.x * lag; fp[j + 1] = f.p.y - f.v.y * lag; fp[j + 2] = f.p.z - f.v.z * lag;
        fa[i * GH + g] = f.light * [1, 0.4, 0.18][g];
      }
    });
    fg.attributes.position.needsUpdate = true; fg.attributes.aA.needsUpdate = true;
  }
  return { update, etat: { mon, monster, flies } };
}
