import * as THREE from 'three';
import { PRESETS, ACCORDS, resolve } from './presets.js';
import { createAudio } from './audio.js';
import { createLink } from './link.js';
import { createCrowd } from './foule.js';
import { createHill } from './colline.js';
import { createSnow } from './neige.js';
import { createForest } from './foret.js';
import { createThreads } from './fils.js';
import { createBeach } from './plage.js';

// ---------------------------------------------------------------------------
// Réglages courants (interpolés) et cibles
// ---------------------------------------------------------------------------
const NUM_KEYS = ['lumiere', 'brume', 'taille', 'aretes', 'grille', 'orbeTaille', 'respiration',
  'amplitude', 'distorsion', 'agitation', 'anneaux', 'particules', 'vitesse', 'taillePart',
  'monte', 'tourbillon', 'chaos', 'note', 'volume', 'clarte', 'souffle', 'secousse', 'eau', 'bulles', 'vitre', 'foule', 'colline', 'presence', 'perte', 'neige', 'pluie', 'foret', 'fils', 'plage'];
const COL_KEYS = ['couleurA', 'couleurB', 'fond'];

const clampMap = {
  lumiere: [0, 2], brume: [0, 1], taille: [3, 20], aretes: [0, 1], grille: [0, 1],
  orbeTaille: [0.2, 2], respiration: [2, 40], amplitude: [0, 0.4], distorsion: [0, 1],
  agitation: [0, 3], anneaux: [0, 1], particules: [0, 1], vitesse: [0, 3], taillePart: [0.3, 3],
  monte: [-1, 1], tourbillon: [0, 1], chaos: [0, 1], note: [30, 220], volume: [0, 1],
  clarte: [0, 1], souffle: [0, 1], secousse: [0, 1], eau: [0, 1], bulles: [0, 1], vitre: [0, 1], foule: [0, 1], colline: [0, 1], presence: [0, 1], perte: [0, 1], neige: [0, 1], pluie: [0, 1], foret: [0, 1], fils: [0, 1], plage: [0, 1],
};

function sanitize(p) {
  const out = { ...PRESETS.vide };
  for (const k of NUM_KEYS) {
    const v = Number(p[k]);
    if (Number.isFinite(v)) out[k] = Math.min(clampMap[k][1], Math.max(clampMap[k][0], v));
  }
  for (const k of COL_KEYS) if (/^#[0-9a-f]{6}$/i.test(p[k] || '')) out[k] = p[k];
  if (ACCORDS[p.accord]) out.accord = p.accord;
  const t = Number(p.transition);
  out.transition = Number.isFinite(t) ? Math.min(60, Math.max(0.5, t)) : 8;
  return out;
}

const target = sanitize(PRESETS.vide);
const cur = { ...target };
const curCol = {}; const tgtCol = {};
for (const k of COL_KEYS) { curCol[k] = new THREE.Color(target[k]); tgtCol[k] = new THREE.Color(target[k]); }

// Mise à jour du code sans quitter la boîte : quand Claude publie une nouvelle version,
// state.json porte un nouveau « code » et la page se recharge toute seule.
let loadedCode = new URLSearchParams(location.search).get('v');
function checkCode(state) {
  const c = typeof state?.code === 'string' ? state.code : null;
  if (!c) return;
  if (!loadedCode) { loadedCode = c; return; }
  if (c !== loadedCode) {
    const u = new URL(location.href);
    u.searchParams.set('v', c);
    if (renderer.xr.isPresenting) u.searchParams.set('vr', '1'); else u.searchParams.delete('vr');
    location.replace(u.href);
  }
}

// Petit message dans le casque à chaque humeur reçue, pour savoir que l'envoi est arrivé
function showToast(txt) {
  const g = toastCv.getContext('2d');
  g.clearRect(0, 0, 512, 96);
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.roundRect(8, 8, 496, 80, 40); g.fill();
  g.fillStyle = '#f2f2f6'; g.font = '300 40px Inter Tight, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(txt, 256, 50);
  toastTex.needsUpdate = true; toastT = 4;
}

function applyState(state) {
  checkCode(state);
  // Plus de message « Reçu : … » dans le casque (demande d'Oswaldo, 2026-12-18).
  // Pour le remettre : showToast(state?.humeur ? `Reçu : ${state.humeur}` : 'Reçu');
  const p = sanitize(resolve(state));
  // Même humeur, mêmes réglages, seul le texte change : on change juste le texte,
  // sans retour au noir ni redémarrage du monde (demande d'Oswaldo, 2026-12-19).
  const mood = JSON.stringify([state?.humeur ?? null, state?.reglages ?? null]);
  if (mood === lastMood && cleanMsg(state?.message) !== msgText) {
    setMessage(state?.message, p.couleurA);
    return;
  }
  lastMood = mood;
  // chaque envoi fait repartir du début les mondes qui évoluent avec le temps
  restart = 4; perteDist = 0;
  // renvoyer la même humeur (même texte) la fait renaître : retour au noir, puis elle réapparaît
  if (state?.humeur && state.humeur === lastHumeur) fade = 0;
  lastHumeur = state?.humeur;
  Object.assign(target, p);
  for (const k of COL_KEYS) tgtCol[k].set(p[k]);
  audio.setChord(p.note, ACCORDS[p.accord], p.transition);
  ui.humeur.textContent = state?.humeur || 'personnalisée';
  setMessage(state?.message, p.couleurA);
}

// ---------------------------------------------------------------------------
// Rendu
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(0.5);
document.getElementById('scene').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 1000);
camera.position.set(0, 1.6, 0);
scene.add(camera);
const toastCv = document.createElement('canvas'); toastCv.width = 512; toastCv.height = 96;
const toastTex = new THREE.CanvasTexture(toastCv);
const toast = new THREE.Sprite(new THREE.SpriteMaterial({ map: toastTex, transparent: true, depthTest: false, opacity: 0 }));
toast.scale.set(0.5, 0.094, 1); toast.position.set(0, -0.32, -1.1); toast.renderOrder = 10;
camera.add(toast);
let toastT = 0;

// Message affiché devant soi : champ facultatif « message » de state.json (texte seul, 80 caractères).
// Il apparaît en douceur, flotte un peu au-dessus de l'orbe, et s'efface quand le champ disparaît.
const msgCv = document.createElement('canvas'); msgCv.width = 2048; msgCv.height = 256;
const msgTex = new THREE.CanvasTexture(msgCv); msgTex.colorSpace = THREE.SRGBColorSpace;
const msgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.275),
  new THREE.MeshBasicMaterial({ map: msgTex, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
msgMesh.renderOrder = 9; msgMesh.visible = false;
scene.add(msgMesh);
let msgText = '', msgAlpha = 0;
function drawMessage(txt, glow) {
  const g = msgCv.getContext('2d');
  g.clearRect(0, 0, msgCv.width, msgCv.height);
  let size = 170;
  const font = s => `300 ${s}px 'Inter Tight', system-ui, sans-serif`;
  g.font = font(size);
  const w = g.measureText(txt).width;
  if (w > msgCv.width - 160) { size = Math.floor(size * (msgCv.width - 160) / w); g.font = font(size); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
  const x = msgCv.width / 2, y = msgCv.height / 2;
  g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 28; g.fillText(txt, x, y); // ombre : lisible sur un fond clair
  g.shadowColor = glow; g.shadowBlur = 44; g.fillText(txt, x, y);               // lueur de la couleur de l'humeur
  g.shadowBlur = 10; g.fillText(txt, x, y);
  msgTex.needsUpdate = true;
}

function cleanMsg(m) {
  return typeof m === 'string' ? m.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
}

function setMessage(m, glow) {
  const txt = cleanMsg(m);
  if (txt === msgText) return;
  msgText = txt;
  if (!txt) return; // l'ancien texte reste dessiné le temps de s'effacer
  msgAlpha = 0;
  const go = () => { if (msgText === txt) drawMessage(txt, glow); };
  if (document.fonts) document.fonts.load("300 170px 'Inter Tight'").then(go, go); else go();
}

const EYE = 1.6;
const ORB_POS = new THREE.Vector3(0, 1.45, -2.4);

// Bruit simplex 3D (Ashima Arts, licence MIT)
const NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const U = {
  uTime: { value: 0 },
  uA: { value: curCol.couleurA }, uB: { value: curCol.couleurB }, uFond: { value: curCol.fond },
  uLum: { value: 1 }, uFog: { value: 0.3 }, uFade: { value: 0 },
  uOrb: { value: ORB_POS }, uOrbR: { value: 0.5 }, uEau: { value: 0 }, uVitre: { value: 0 }, uPluie: { value: 0 },
};

// --- La boîte : un seul shader pour murs, sol, plafond, arêtes et grille ----
const boxMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { ...U, uHalf: { value: new THREE.Vector3(4, 2, 4) }, uEdge: { value: 0.1 }, uGrid: { value: 0 } },
  vertexShader: /* glsl */`
    varying vec3 vW;
    void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  transparent: true, depthWrite: false,
  fragmentShader: NOISE + /* glsl */`
    uniform vec3 uA,uB,uFond,uOrb,uHalf; uniform float uLum,uFog,uFade,uEdge,uGrid,uOrbR,uTime,uEau,uVitre,uPluie;
    varying vec3 vW;
    void main(){
      vec3 c=uFond*0.55;
      float d=distance(vW,uOrb);
      c+=uA*uLum*(0.32*uOrbR)/(0.35+d*d*0.6);
      vec3 q=uHalf-vec3(abs(vW.x), abs(vW.y-uHalf.y), abs(vW.z));
      vec3 s=1.0-smoothstep(0.0,0.02+0.004*length(vW-cameraPosition),q);
      float edge=max(max(s.x*s.y,s.y*s.z),s.x*s.z);
      vec3 ce=uB*edge*uEdge*0.9;
      vec3 g3=abs(fract(vW*2.0)-0.5)/fwidth(vW*2.0);
      float line=1.0-min(min(g3.x,g3.y),g3.z);
      float grid=clamp(line,0.0,1.0)*(0.6+0.4*sin(uTime*0.7+vW.y*1.3));
      c+=mix(uA,uB,0.5)*grid*uGrid*0.22;
      float dist=length(vW-cameraPosition);
      c*=exp(-uFog*uFog*dist*0.55);
      ce*=exp(-uFog*uFog*dist*0.55*(1.0-0.8*uEau));
      // sous l'eau : murs presque transparents, caustiques sur le sol
      float floorM=1.0-smoothstep(0.0,0.05,vW.y);
      float a=mix(1.0,mix(0.05,0.16,floorM),uEau);
      // pluie : gouttes qui glissent lentement sur les parois, lumière grise
      if(uPluie>0.01){
        float wallM=(1.0-floorM)*(1.0-smoothstep(-0.05,0.0,vW.y-2.0*uHalf.y+0.05));
        float u=abs(abs(vW.x)-uHalf.x)<abs(abs(vW.z)-uHalf.z)?vW.z:vW.x;
        float v=vW.y;
        float cw=0.11, col=floor(u/cw);
        float h=fract(sin(col*91.7+3.1)*437.58);
        float lx=(fract(u/cw)-0.5)*cw+0.025*sin(v*3.0+h*20.0);
        float P=1.6+h*2.4, sp=0.04+0.1*h;
        float ph=fract((v+uTime*sp)/P+h)*P;
        float head=smoothstep(0.02,0.008,length(vec2(lx,(ph-0.025)*0.7)));
        float trail=smoothstep(0.007,0.0,abs(lx))*smoothstep(0.7,0.03,ph)*0.55;
        vec2 gc=floor(vec2(u,v)*14.0); vec2 gl=fract(vec2(u,v)*14.0)-0.5;
        float hh=fract(sin(dot(gc,vec2(12.9898,78.233)))*43758.5453);
        float dots=step(0.86,hh)*smoothstep(0.16,0.06,length(gl+vec2(hh-0.9,0.0)*2.0));
        float drops=(head+trail+dots*0.6)*wallM;
        vec3 grey=vec3(0.32,0.35,0.4);
        c=mix(c,c+grey*0.18*(0.6+0.4*smoothstep(0.0,2.5,v)),uPluie);
        c+=mix(uB,vec3(0.85,0.9,1.0),0.5)*drops*uPluie*(0.7+0.6*uLum);
      }
      // vitre : on voit dehors, mais la paroi est bien là (reflets, voile)
      if(uVitre>0.01){
        float sheen=smoothstep(0.97,1.0,sin((vW.x+vW.y*0.6+vW.z)*1.7))*0.25+0.03;
        c+=uB*0.05*sheen*uVitre;
        a=min(a,mix(1.0,mix(0.05,0.7,floorM),uVitre));
        c+=vec3(sheen*0.12*uVitre);
      }
      if(uEau>0.01){
        vec2 cp=vW.xz*1.3;
        float k1=1.0-abs(snoise(vec3(cp,uTime*0.35)));
        float k2=1.0-abs(snoise(vec3(cp*1.7+3.0,uTime*0.42)));
        float caus=pow(k1*k2,6.0);
        c+=mix(uB,vec3(0.8,1.0,1.0),0.5)*caus*floorM*uEau*0.6*exp(-dist*0.08);
      }
      c+=ce;
      a=max(a,clamp(edge*uEdge*1.5,0.0,1.0));
      gl_FragColor=vec4(c*uFade,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
boxMat.extensions = { derivatives: true };
const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), boxMat);
box.renderOrder = -1;
scene.add(box);

// --- L'océan autour de la boîte (mode « eau ») ------------------------------
const oceanMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: U,
  vertexShader: /* glsl */`
    varying vec3 vW;
    void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: NOISE + /* glsl */`
    uniform vec3 uA,uB; uniform float uEau,uFade,uTime,uLum; varying vec3 vW;
    void main(){
      vec3 d=normalize(vW-cameraPosition); float y=d.y;
      vec3 deep=vec3(0.0,0.008,0.02);
      vec3 mid=mix(vec3(0.01,0.14,0.2),uA*0.18,0.35);
      vec3 c=mix(deep,mid,smoothstep(-0.9,0.05,y));
      c=mix(c,mid*2.2,smoothstep(0.05,0.7,y));
      if(y>0.2){
        vec2 uv=d.xz/max(y,0.2)*3.0;
        float r=snoise(vec3(uv*0.5,uTime*0.12))*0.5+snoise(vec3(uv*1.3,uTime*0.2))*0.3;
        float win=smoothstep(0.35,0.95,y);
        c+=vec3(0.65,0.92,1.0)*win*(0.35+0.3*r);
        c+=vec3(1.0,0.98,0.9)*pow(max(dot(d,normalize(vec3(0.25,1.0,-0.15))),0.0),30.0)*1.2;
      }
      // lueur très faible des profondeurs
      c+=uA*0.03*smoothstep(-0.2,-1.0,y)*(0.6+0.4*snoise(vec3(d.xz*3.0,uTime*0.05)));
      gl_FragColor=vec4(c*uEau*uFade*(0.6+0.4*uLum),1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const ocean = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), oceanMat);
ocean.renderOrder = -2; ocean.frustumCulled = false;
scene.add(ocean);

// Rayons de lumière : des puits de lumière parallèles qui tombent du soleil,
// se balancent doucement et s'allument ou s'éteignent comme sous la houle.
const SUN = new THREE.Vector3(0.25, 1, -0.15).normalize();
const RAYS = 34;
const rayGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true);
const raySeed = new Float32Array(RAYS);
const rayMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { ...U, uI: { value: 0 } },
  vertexShader: /* glsl */`
    attribute float rseed; uniform float uTime; varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying float vS;
    void main(){
      vUv=uv; vS=rseed;
      vec3 p=position;
      // balancement : le bas bouge, le haut reste accroché à la surface
      float sw=(0.5-p.y);
      p.x+=sw*0.05*sin(uTime*0.23+rseed*17.0);
      p.z+=sw*0.05*cos(uTime*0.19+rseed*11.0);
      vec4 w=modelMatrix*instanceMatrix*vec4(p,1.0); vW=w.xyz;
      vN=normalize(mat3(modelMatrix*instanceMatrix)*normal);
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
  fragmentShader: /* glsl */`
    uniform float uI,uTime; varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying float vS;
    void main(){
      vec3 V=normalize(cameraPosition-vW);
      float core=pow(abs(dot(normalize(vN),V)),2.5);
      float along=smoothstep(0.0,0.55,vUv.y)*(0.55+0.45*vUv.y);
      float f1=sin(uTime*0.31+vS*23.0), f2=sin(uTime*0.17+vS*7.0);
      float life=smoothstep(-0.3,0.9,f1*0.6+f2*0.4);
      float streak=0.8+0.2*sin(vUv.y*40.0-uTime*0.8+vS*9.0);
      float a=core*along*life*streak*uI;
      gl_FragColor=vec4(vec3(0.78,0.96,1.0)*a,1.0);
    }`,
});
const rays = new THREE.InstancedMesh(rayGeo, rayMat, RAYS);
{
  const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), SUN);
  for (let i = 0; i < RAYS; i++) {
    const rad = Math.pow(Math.random(), 0.7) * 8, ang = Math.random() * Math.PI * 2;
    const hit = new THREE.Vector3(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
    const center = hit.addScaledVector(SUN, 9);
    const w = 0.25 + Math.random() * 0.5;
    m.compose(center, q, new THREE.Vector3(w, 30, w));
    rays.setMatrixAt(i, m);
    raySeed[i] = Math.random();
  }
}
rayGeo.setAttribute('rseed', new THREE.InstancedBufferAttribute(raySeed, 1));
rays.frustumCulled = false;
scene.add(rays);

// Bulles qui remontent par grappes, de temps en temps
const BMAX = 420;
const bGeo = new THREE.BufferGeometry();
const bPos = new Float32Array(BMAX * 3), bSeed = new Float32Array(BMAX * 4);
const clusters = Array.from({ length: 9 }, () => {
  let x, z; do { x = Math.random() * 2 - 1; z = Math.random() * 2 - 1; } while (Math.hypot(x, z) < 0.3);
  return [x, z, Math.random() * 6.28];
});
for (let i = 0; i < BMAX; i++) {
  const c = clusters[i % clusters.length];
  bPos.set([c[0] + (Math.random() - 0.5) * 0.06, 0, c[1] + (Math.random() - 0.5) * 0.06], i * 3);
  bSeed.set([c[2], Math.random(), Math.random(), Math.random()], i * 4);
}
bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
bGeo.setAttribute('seed', new THREE.BufferAttribute(bSeed, 4));
const bMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { ...U, uHalf: pMat_half(), uBul: { value: 0 }, uPR: { value: renderer.getPixelRatio() } },
  vertexShader: /* glsl */`
    attribute vec4 seed; uniform vec3 uHalf; uniform float uTime,uBul,uPR; varying float vA;
    void main(){
      float sp=0.35+seed.z*0.5;
      float y=-8.0+fract(seed.w+uTime*sp/22.0)*26.0;
      vec3 w=vec3(position.x*uHalf.x*1.15, y, position.z*uHalf.z*1.15);
      w.x+=sin(uTime*2.2+seed.w*40.0)*0.06; w.z+=cos(uTime*1.9+seed.y*40.0)*0.06;
      float g=smoothstep(0.55,0.95,sin(uTime*0.22+seed.x)*0.5+0.5);
      vA=g*uBul*smoothstep(18.0,10.0,y);
      vec4 mv=viewMatrix*vec4(w,1.0);
      gl_PointSize=min(60.0,(0.25+seed.y*0.9)*uPR*22.0/max(-mv.z,0.1));
      gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader: /* glsl */`
    uniform float uFade; varying float vA;
    void main(){
      vec2 p=gl_PointCoord-0.5; float r=length(p);
      float ring=smoothstep(0.5,0.42,r)*(0.15+0.85*smoothstep(0.28,0.44,r));
      float spot=smoothstep(0.12,0.0,length(p-vec2(-0.15,-0.15)));
      gl_FragColor=vec4(vec3(0.8,0.97,1.0)*(ring*0.7+spot)*vA*uFade,1.0);
    }`,
});
function pMat_half() { return { value: new THREE.Vector3(4, 2, 4) }; }
const bubbles = new THREE.Points(bGeo, bMat);
bubbles.frustumCulled = false;
scene.add(bubbles);

const crowd = createCrowd(scene, U, NOISE);
const hill = createHill(scene, U, NOISE);
const snow = createSnow(scene, U, NOISE);
const forest = createForest(scene, U, NOISE, { laugh: p => audio.laugh(p) });
const threads = createThreads(scene, U, NOISE);
const beach = createBeach(scene, U, NOISE);

// Peur : une lueur froide au loin, qui s'éteint dès qu'on la regarde
const fear = new THREE.Sprite(new THREE.SpriteMaterial({
  map: radialTexture(), color: 0x9fc4ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0,
}));
fear.scale.setScalar(0.9);
scene.add(fear);
const fearS = { a: 0, unseen: 0, camP: new THREE.Vector3(), fwd: new THREE.Vector3(), dir: new THREE.Vector3() };
function fearGlow(dt, k) {
  fear.visible = k > 0.01;
  if (!fear.visible) { fearS.a = 0; return; }
  const cam = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera;
  cam.getWorldPosition(fearS.camP); cam.getWorldDirection(fearS.fwd);
  fearS.dir.copy(fear.position).sub(fearS.camP).normalize();
  const looked = fearS.fwd.dot(fearS.dir) > 0.93;
  if (looked) { fearS.a = Math.max(0, fearS.a - dt * 2.2); fearS.unseen = 0; }
  else {
    fearS.unseen += dt;
    if (fearS.a < 0.02 && fearS.unseen > 4) {
      // elle réapparaît ailleurs, hors du regard
      const half = box.scale.x / 2 * 0.97;
      for (let i = 0; i < 12; i++) {
        const ang = Math.random() * Math.PI * 2;
        const x = Math.cos(ang), z = Math.sin(ang), m = Math.max(Math.abs(x), Math.abs(z));
        fear.position.set(x / m * half, 0.25 + Math.random() * 1.6, z / m * half);
        fearS.dir.copy(fear.position).sub(fearS.camP).normalize();
        if (fearS.fwd.dot(fearS.dir) < 0.2) break;
      }
      fearS.unseen = 0.5;
    }
    if (fearS.unseen > 1.5) fearS.a = Math.min(0.75, fearS.a + dt * 0.12);
  }
  fear.material.opacity = fearS.a * k * (0.85 + 0.15 * Math.sin(performance.now() / 700));
}

// --- L'orbe ---------------------------------------------------------------
const orbMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uNoiseT: { value: 0 }, uDist: { value: 0.1 }, uScale: { value: 0.5 } },
  vertexShader: NOISE + /* glsl */`
    uniform float uNoiseT,uDist,uScale; varying vec3 vW; varying float vN;
    void main(){
      vec3 n=normalize(position);
      float a=snoise(n*1.4+vec3(0.0,uNoiseT,0.0));
      float b=snoise(n*4.2+vec3(uNoiseT*1.3));
      float disp=a*0.32*uDist+b*0.09*uDist*uDist;
      vN=a*0.5+0.5;
      vec3 p=n*(1.0+disp)*uScale;
      vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uA,uB; uniform float uLum,uFade,uFog; varying vec3 vW; varying float vN;
    void main(){
      vec3 N=normalize(cross(dFdx(vW),dFdy(vW)));
      vec3 V=normalize(cameraPosition-vW);
      float f=pow(1.0-abs(dot(N,V)),2.2);
      vec3 core=uA*(0.25+0.55*vN);
      vec3 c=mix(core,uB*1.3,f)*(0.35+uLum);
      float dist=length(vW-cameraPosition);
      c*=exp(-uFog*uFog*dist*0.35);
      gl_FragColor=vec4(c*uFade,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
orbMat.extensions = { derivatives: true };
const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 40), orbMat);
orb.position.copy(ORB_POS);
scene.add(orb);

// Halo : un disque toujours tourné vers toi
function radialTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.35)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const halo = new THREE.Sprite(new THREE.SpriteMaterial({
  map: radialTexture(), color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
}));
halo.position.copy(ORB_POS);
scene.add(halo);

// Anneaux
const rings = [];
for (let i = 0; i < 3; i++) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.006 + i * 0.002, 6, 160),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.copy(ORB_POS);
  m.userData = { r: 1.6 + i * 0.45, tilt: [0.9, -0.5, 0.25][i], speed: [0.35, -0.22, 0.15][i] };
  scene.add(m); rings.push(m);
}

// --- Particules ------------------------------------------------------------
const PMAX = 7000;
const pGeo = new THREE.BufferGeometry();
const pos = new Float32Array(PMAX * 3); const seed = new Float32Array(PMAX * 4);
for (let i = 0; i < PMAX; i++) {
  pos.set([Math.random(), Math.random(), Math.random()], i * 3);
  seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
}
pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
pGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
pGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1000);
const pMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { ...U, uHalf: { value: new THREE.Vector3(4, 2, 4) }, uRise: { value: 0 }, uSpin: { value: 0 },
    uChaosT: { value: 0 }, uChaos: { value: 0 }, uPt: { value: 1 }, uPR: { value: renderer.getPixelRatio() } },
  vertexShader: /* glsl */`
    attribute vec4 seed; uniform vec3 uHalf; uniform float uRise,uSpin,uChaosT,uChaos,uPt,uPR,uTime;
    varying float vMix; varying float vA;
    void main(){
      vec3 p=position;
      p.y=fract(p.y+uRise*(0.04+0.08*seed.x));
      vec3 w=vec3((p.x-0.5)*2.0*uHalf.x, p.y*2.0*uHalf.y, (p.z-0.5)*2.0*uHalf.z);
      float r=length(w.xz);
      float ang=uSpin*(0.15+0.35*seed.y)/max(r,0.8);
      float cs=cos(ang), sn=sin(ang);
      w.xz=mat2(cs,sn,-sn,cs)*w.xz;
      vec3 f=vec3(1.7,2.3,1.3)+seed.wzy*2.0;
      w+=vec3(sin(uChaosT*f.x+seed.z*6.28),cos(uChaosT*f.y+seed.x*6.28),sin(uChaosT*f.z+seed.w*6.28))*0.35*uChaos;
      vec4 mv=viewMatrix*modelMatrix*vec4(w,1.0);
      float dist=-mv.z;
      vA=smoothstep(0.25,0.9,dist)*smoothstep(0.0,0.08,p.y)*smoothstep(1.0,0.9,p.y);
      vA*=0.55+0.45*sin(uTime*(0.6+seed.w*1.8)+seed.x*30.0);
      vMix=seed.y;
      gl_PointSize=min(48.0,uPt*(0.4+seed.w*1.1)*uPR*28.0/max(dist,0.1));
      gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uA,uB; uniform float uLum,uFade,uFog; varying float vMix; varying float vA;
    void main(){
      vec2 d=gl_PointCoord-0.5; float r=length(d);
      float a=smoothstep(0.5,0.0,r); a*=a;
      vec3 c=mix(uA,uB,vMix*vMix)*(0.35+uLum*0.8);
      gl_FragColor=vec4(c*a*vA*uFade,1.0);
    }`,
});
const particles = new THREE.Points(pGeo, pMat);
particles.frustumCulled = false;
scene.add(particles);

// ---------------------------------------------------------------------------
// Animation
// ---------------------------------------------------------------------------
const audio = createAudio(ORB_POS);
const clock = new THREE.Clock();
let lastHumeur = null, lastMood = null, restart = 0, shrink = 0, perteDist = 0, flash = 0, breath = 0, noiseT = 0, rise = 0, spin = 0, chaosT = 0, fade = 0;
const tmp = new THREE.Color();

function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;

  // glisse vers la cible
  const k = 1 - Math.exp(-dt * 3 / target.transition);
  for (const key of NUM_KEYS) cur[key] += (target[key] - cur[key]) * k;
  for (const key of COL_KEYS) curCol[key].lerp(tmp.copy(tgtCol[key]), k);

  fade = Math.min(1, fade + dt / 4);
  breath += dt * cur.respiration / 60 * Math.PI * 2;
  noiseT += dt * cur.agitation * 0.35;
  rise += dt * cur.monte * cur.vitesse * 0.25;
  spin += dt * cur.tourbillon * cur.vitesse * 0.6;
  chaosT += dt * (0.3 + cur.vitesse);

  // peur : les murs se rapprochent, très lentement
  restart = Math.max(0, restart - dt);
  toastT = Math.max(0, toastT - dt); toast.material.opacity = Math.min(1, toastT);
  shrink = restart > 0 ? Math.max(0, shrink - dt * 0.15) : cur.presence > 0.05 ? Math.min(0.42, shrink + dt * cur.presence / 220) : Math.max(0, shrink - dt * 0.05);
  // peur de perdre : la lueur s'éloigne de plus en plus vite, jusqu'à l'horizon
  perteDist = cur.perte > 0.5 ? Math.min(140, perteDist + dt * (0.12 + perteDist * 0.035)) : Math.max(0, perteDist - dt * 6);
  const size = Math.max(2.1, cur.taille * (1 - shrink));
  const bw = size / 2, bh = Math.max(1.6, size * 0.28 + 1.1 - shrink * 0.6);
  box.scale.set(size, bh * 2, size); box.position.y = bh;
  ORB_POS.z = -Math.min(2.4, bw * 0.62) - perteDist;
  orb.position.z = halo.position.z = ORB_POS.z; rings.forEach(m => { m.position.z = ORB_POS.z; });
  audio.setOrb(ORB_POS);
  boxMat.uniforms.uHalf.value.set(bw, bh, bw);
  boxMat.uniforms.uEdge.value = cur.aretes; boxMat.uniforms.uGrid.value = cur.grille;
  pMat.uniforms.uHalf.value.set(bw, bh, bw);
  bMat.uniforms.uHalf.value.set(bw, bh, bw);

  const b = Math.sin(breath);
  // secousse : tremblement de l'orbe, lumière qui vacille, éclairs sur les murs
  const sx = cur.secousse;
  flash = Math.max(0, flash - dt * 6);
  if (sx > 0.05 && Math.random() < dt * sx * 2.5) flash = 0.6 + Math.random() * 0.8;
  const flick = 1 + sx * (0.35 * Math.sin(t * 23.0) * Math.sin(t * 7.3) + flash);
  orb.position.set(ORB_POS.x + sx * 0.06 * Math.sin(t * 41), ORB_POS.y + sx * 0.05 * Math.sin(t * 37 + 1), ORB_POS.z);
  orb.rotation.set(t * 0.3 * sx, t * 0.7 * sx, 0);
  const r = Math.min(cur.orbeTaille, -ORB_POS.z * 0.38) * (1 + cur.amplitude * b) * (1 - 0.97 * Math.max(cur.foule, cur.colline, cur.presence, cur.neige, cur.foret, cur.fils, cur.plage));
  U.uTime.value = t; U.uLum.value = cur.lumiere * flick * (1 - cur.perte * (1 - Math.exp(-perteDist * 0.05))); U.uFog.value = cur.brume; U.uFade.value = fade; U.uEau.value = cur.eau; U.uVitre.value = cur.vitre; U.uPluie.value = cur.pluie;
  U.uOrbR.value = r;
  orbMat.uniforms.uNoiseT.value = noiseT; orbMat.uniforms.uDist.value = cur.distorsion;
  orbMat.uniforms.uScale.value = r;

  halo.scale.setScalar(r * (5 + 1.5 * cur.lumiere));
  halo.material.color.copy(curCol.couleurA).multiplyScalar(0.55 * cur.lumiere * fade * (0.85 + 0.15 * b));

  rings.forEach((m, i) => {
    const d = m.userData;
    m.scale.setScalar(Math.min(r * d.r, 0.55 + 0.35 * i) * (1 + 0.04 * Math.sin(breath + i)));
    m.rotation.set(Math.PI / 2 + d.tilt + 0.2 * Math.sin(t * 0.1 + i), spin * d.speed * 2, t * d.speed * 0.3);
    m.material.color.copy(curCol.couleurB).multiplyScalar(cur.anneaux * 0.8 * fade);
    m.visible = cur.anneaux > 0.01;
  });

  // message devant soi : même taille apparente quelle que soit la taille de la boîte
  msgAlpha = msgText ? Math.min(1, msgAlpha + dt / 2) : Math.max(0, msgAlpha - dt / 2);
  msgMesh.visible = msgAlpha > 0.001;
  if (msgMesh.visible) {
    const md = Math.min(2.0, bw * 0.85), ms = md / 2.0;
    msgMesh.scale.setScalar(ms);
    msgMesh.position.set(0, EYE + 0.75 * ms + 0.02 * Math.sin(t * 0.6), -md);
    msgMesh.material.opacity = msgAlpha * fade;
  }

  pGeo.setDrawRange(0, Math.floor(PMAX * cur.particules));
  ocean.visible = cur.eau > 0.01;
  hill.update(cur.colline);
  snow.update(dt, t, cur.neige);
  threads.update(dt, t, cur.fils, renderer.xr.isPresenting ? renderer.xr.getCamera() : camera);
  forest.update(dt, t, cur.foret, renderer.xr.isPresenting ? renderer.xr.getCamera() : camera, bw);
  const sea = beach.update(dt, t, cur.plage, renderer.xr.isPresenting ? renderer.xr.getCamera() : camera);
  fearGlow(dt, cur.presence);
  crowd.update(dt, t, cur.foule, renderer.xr.isPresenting ? renderer.xr.getCamera() : camera, bw);
  orb.visible = halo.visible = r > 0.02;
  bMat.uniforms.uBul.value = cur.bulles * cur.eau; bubbles.visible = cur.bulles * cur.eau > 0.01;
  rayMat.uniforms.uI.value = cur.eau * 0.22 * (0.5 + 0.5 * cur.lumiere);
  rays.visible = cur.eau > 0.01;
  pMat.uniforms.uRise.value = rise; pMat.uniforms.uSpin.value = spin;
  pMat.uniforms.uChaosT.value = chaosT; pMat.uniforms.uChaos.value = cur.chaos;
  pMat.uniforms.uPt.value = cur.taillePart;

  audio.update(cur, b, renderer.xr.isPresenting ? renderer.xr.getCamera() : camera, sea);
  if (!renderer.xr.isPresenting) applyLook();
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Regard à la souris ou au doigt hors casque
let yaw = 0, pitch = 0, drag = null;
function applyLook() { camera.position.set(0, EYE, 0); camera.rotation.set(pitch, yaw, 0, 'YXZ'); }
renderer.domElement.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => {
  if (!drag) return;
  yaw += (e.clientX - drag[0]) * 0.004; pitch += (e.clientY - drag[1]) * 0.004;
  pitch = Math.max(-1.3, Math.min(1.3, pitch)); drag = [e.clientX, e.clientY];
});

// ---------------------------------------------------------------------------
// Interface
// ---------------------------------------------------------------------------
const ui = {
  intro: document.getElementById('intro'), enter: document.getElementById('enter'),
  screen: document.getElementById('screen'), status: document.getElementById('status'),
  humeur: document.getElementById('humeur'), presets: document.getElementById('presets'),
  hud: document.getElementById('hud'),
};

let xrOk = false;
if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => {
  xrOk = ok; if (!ok) ui.enter.textContent = 'Regarder sur cet écran';
}).catch(() => {});
else ui.enter.textContent = 'Regarder sur cet écran';

async function enterVR() {
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    await renderer.xr.setSession(session);
    // le son a besoin d'un geste : la gâchette ou un pincement le réveille
    session.addEventListener('select', () => audio.start());
    session.addEventListener('end', () => { ui.hud.hidden = false; });
    ui.intro.hidden = true; ui.hud.hidden = false;
  } catch (e) { ui.status.textContent = 'La VR a été refusée : ' + e.message; }
}

ui.enter.addEventListener('click', () => {
  audio.start();
  ui.intro.hidden = true; ui.hud.hidden = false;
  if (xrOk) enterVR();
});

// Après un rechargement automatique en plein casque, le navigateur du Quest
// rend la session VR à la page : on y retourne directement.
if (navigator.xr) navigator.xr.addEventListener?.('sessiongranted', () => { audio.start(); enterVR(); });
ui.screen?.addEventListener('click', () => { audio.start(); ui.intro.hidden = true; ui.hud.hidden = false; });

// Aperçu local des humeurs (ne change que cet écran)
ui.presets.innerHTML = Object.keys(PRESETS).map(n => `<button data-p="${n}">${n}</button>`).join('');
ui.presets.addEventListener('click', e => {
  const n = e.target.dataset?.p; if (n) { link.pause(); applyState({ humeur: n }); ui.status.textContent = 'Aperçu local. Recharge la page pour revenir au direct.'; }
});

const link = createLink({
  onState: s => applyState(s),
  onStatus: txt => { ui.status.textContent = txt; },
});
link.start();
