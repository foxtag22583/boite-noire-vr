import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { creerSalle, TETE, HAUT_PARLEUR } from './salle.js';
import { creerVitre } from './vitre.js';
import { creerOrbe } from './orbe.js';
import { creerEcran } from './ecran.js';
import { creerSon, creerSeance } from './histoire.js';

// Boîte noire V2 : une séance, assis sur une chaise, face à une vitre dépolie.
// Cette page est à part de la première boîte : elle ne lit pas state.json et n'envoie rien.

const params = new URLSearchParams(location.search);
const ESSAI = params.has('essai'), VITE = params.has('vite');
const SEANCES = ['peu-importe', 'le-systeme', 'demain'];

// ---------------------------------------------------------------- rendu
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.8;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(0.6);
document.getElementById('scene').appendChild(renderer.domElement);

const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05070a);
// un environnement neutre, seulement pour que l'acier et le lino aient quelque chose à refléter
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.32;

// le « siège » : il porte la tête. En VR, on le recale pour que la tête soit sur la chaise, face à la vitre.
const siege = new THREE.Group(); scene.add(siege);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.03, 60);
siege.add(camera); camera.position.copy(TETE);

const salle = creerSalle(scene), vitre = creerVitre(scene), orbe = creerOrbe(scene), ecran = creerEcran(scene);
const son = creerSon(HAUT_PARLEUR);
let seance = null;

// ---------------------------------------------------------------- la tête
const dir = new THREE.Vector3(), posT = new THREE.Vector3(), hautT = new THREE.Vector3(), qT = new THREE.Quaternion();
const cam = () => (renderer.xr.isPresenting ? renderer.xr.getCamera() : camera);
function tete() {
  cam().getWorldDirection(dir);
  return { lacet: Math.atan2(-dir.x, -dir.z) * 180 / Math.PI, tangage: Math.asin(Math.max(-1, Math.min(1, dir.y))) * 180 / Math.PI };
}
// en VR : on remet la tête sur la chaise et le regard vers la vitre, où qu'on soit dans sa vraie pièce
let aRecaler = false;
function recaler() {
  // la pose de la tête dans la vraie pièce (matrice locale de la caméra du casque, sans le siège)
  const c = renderer.xr.getCamera();
  posT.setFromMatrixPosition(c.matrix); dir.set(0, 0, -1).transformDirection(c.matrix);
  const cap = Math.atan2(-dir.x, -dir.z);                 // où l'on regarde, autour de la verticale
  siege.rotation.set(0, -cap, 0);
  posT.applyAxisAngle(hautT.set(0, 1, 0), -cap);
  siege.position.set(TETE.x - posT.x, TETE.y - posT.y, TETE.z - posT.z);
}
// hors casque : on tourne la tête à la souris ou au doigt ; les flèches répondent aussi (gauche oui, droite non)
let lacet = 0, tangage = 0, glisse = null, touche = 0;
renderer.domElement.addEventListener('pointerdown', ev => { glisse = [ev.clientX, ev.clientY]; });
addEventListener('pointerup', () => { glisse = null; });
addEventListener('pointermove', ev => { if (!glisse) return; lacet += (ev.clientX - glisse[0]) * 0.0045; tangage += (ev.clientY - glisse[1]) * 0.0045; tangage = Math.max(-1.2, Math.min(1.2, tangage)); lacet = Math.max(-2.6, Math.min(2.6, lacet)); glisse = [ev.clientX, ev.clientY]; });
addEventListener('keydown', ev => { if (ev.key === 'ArrowLeft') touche = 1; if (ev.key === 'ArrowRight') touche = -1; });
addEventListener('keyup', ev => { if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') touche = 0; });
let lacetDoux = 0;
function regarder(dt) {
  const cible = touche ? touche * 0.75 : lacet;
  lacetDoux += (cible - lacetDoux) * Math.min(1, dt * (touche ? 5 : 30));
  camera.position.copy(TETE); camera.rotation.set(tangage, lacetDoux, 0, 'YXZ');
}

// ---------------------------------------------------------------- boucle
const horloge = new THREE.Clock(); let noir = 1, cibleNoir = 1;
const voile = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false }));
voile.renderOrder = 99; camera.add(voile);
function image() {
  const dt = Math.min(horloge.getDelta(), 0.1), t = horloge.elapsedTime;
  if (renderer.xr.isPresenting) { if (aRecaler) { recaler(); aRecaler = false; } } else regarder(dt);
  salle.update(dt, t); const lum = salle.etat.lumiere;
  const niveau = seance && seance.etat.parle ? (VITE ? 0.5 + 0.5 * Math.sin(t * 9) : son.niveau()) : 0;
  orbe.voix(niveau); orbe.update(dt, t, lum);
  vitre.orbe(orbe.position(), orbe.couleur()); vitre.update(dt, t, lum);
  ecran.update(dt, t);
  seance?.update(dt);
  const c = cam(); c.getWorldPosition(posT); c.getWorldDirection(dir); hautT.set(0, 1, 0).applyQuaternion(c.getWorldQuaternion(qT));
  son.oreille(posT, dir, hautT);
  noir += (cibleNoir - noir) * Math.min(1, dt * 0.7); voile.material.opacity = noir; voile.visible = noir > 0.004;
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(image);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------------------------------------------------------------- accueil et lancement
const $ = id => document.getElementById(id);
let choix = null, vrDispo = false;
if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => { vrDispo = ok; $('entrer').textContent = ok ? 'Entrer dans la salle' : 'Entrer (sur cet écran)'; $('ecran').hidden = !ok; }).catch(() => {});
else { $('entrer').textContent = 'Entrer (sur cet écran)'; $('ecran').hidden = true; }
document.querySelectorAll('[data-seance]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-seance]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  choix = b.dataset.seance === 'hasard' ? SEANCES[Math.floor(Math.random() * SEANCES.length)] : SEANCES[Number(b.dataset.seance)];
  $('entrer').disabled = false;
}));
async function lancer(id, enVR) {
  $('accueil').hidden = true; $('message').textContent = '';
  son.demarrer();
  const base = new URL('..', import.meta.url).href;
  const histoire = await fetch(`${base}histoires/${id}.json`).then(r => r.json());
  if (enVR) {
    try {
      const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
      await renderer.xr.setSession(session); aRecaler = true;
      // une pression longue sur la gâchette recale le regard vers la vitre
      let appui = 0; session.addEventListener('selectstart', () => { appui = performance.now(); son.demarrer(); });
      session.addEventListener('selectend', () => { if (performance.now() - appui > 900) aRecaler = true; });
      session.addEventListener('end', () => { seance?.arreter(); $('accueil').hidden = false; cibleNoir = 1; });
    } catch (err) { $('message').textContent = 'Le casque a refusé : ' + err.message; }
  }
  seance?.arreter();
  // essais : une façon de répondre toute seule (?auto=oui, non, alterne, silence)
  const mode = params.get('auto');
  const auto = !ESSAI || !mode ? null : (n, e) => mode === 'silence' ? (e.silences >= 7 ? 'oui' : null) : mode === 'alterne' ? (e.journal.filter(x => x === 'oui' || x === 'non').length % 2 ? 'non' : 'oui') : mode;
  seance = creerSeance({ id, histoire, base, son, salle, vitre, orbe, ecran, tete, vite: VITE, auto,
    fini: () => { cibleNoir = 1; setTimeout(() => { renderer.xr.getSession()?.end().catch(() => {}); $('accueil').hidden = false; $('message').textContent = 'La séance est terminée.'; }, 5000); } });
  cibleNoir = 0;
  seance.jouer();
}
$('entrer').addEventListener('click', () => { if (choix) lancer(choix, vrDispo); });
$('ecran')?.addEventListener('click', () => { if (choix) lancer(choix, false); });
// après un rechargement dans le casque, le navigateur rend la main à la page
if (navigator.xr) navigator.xr.addEventListener?.('sessiongranted', () => { if (choix) lancer(choix, true); });

// ---------------------------------------------------------------- essais (seulement avec ?essai dans l'adresse)
if (ESSAI) window.__v2 = {
  regarder: (y, p) => { lacet = y; lacetDoux = y; tangage = p; }, lancer, tete,
  voir: () => { $('accueil').hidden = true; cibleNoir = 0; noir = 0; },
  salle, vitre, orbe, ecran, son, seance: () => seance, camera, TETE,
  info: () => ({ appels: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
};
