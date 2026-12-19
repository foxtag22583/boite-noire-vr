import * as THREE from 'three';
import { Builder, curve } from '../../js/formes.js';
import { NOISE } from './bruit.js';

// L'orbe de la boîte noire, enfermée sous une cloche de verre, sur un petit guéridon.
// Elle ne fait aucun bruit. Elle réagit à la voix de l'homme et à nos réponses.
// Ses réactions sont écrites en français dans les histoires (« se ternit », « bat une fois », « monte »…) :
// on les lit ici mot par mot, pour que les textes d'Oswaldo suffisent à la piloter.

export const POS_ORBE = new THREE.Vector3(0.85, 0, -1.2);
const COULEURS = { bleu: 0x2f6bff, dore: 0xffa92e, rouge: 0xff3a2a, neutre: 0x7f95ff, vert: 0x4dff9a };
const sansAccent = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function creerOrbe(scene) {
  const g = new THREE.Group(); g.position.copy(POS_ORBE); scene.add(g);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mLaque = new THREE.MeshStandardMaterial({ color: 0xe6e9e7, roughness: 0.4 });
  const mAcier = new THREE.MeshStandardMaterial({ color: 0xaab1b5, metalness: 0.75, roughness: 0.3 });
  const mBois = new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.55 });

  // guéridon : plateau rond, fût fin, trois pieds courbes
  const HT = 0.74;
  const plateau = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.255, 0.028, 48), mLaque); plateau.position.y = HT - 0.014; g.add(plateau);
  const chant = new THREE.Mesh(new THREE.TorusGeometry(0.258, 0.014, 10, 48), mAcier); chant.rotation.x = Math.PI / 2; chant.position.y = HT - 0.014; g.add(chant);
  const bt = new Builder();
  bt.tube([V(0, 0.2, 0), V(0, HT - 0.03, 0)], (k, a, t) => 0.022 - 0.004 * Math.sin(t * Math.PI), 12, [0, 0, 0, 0]);
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.4, c = Math.cos(a), s = Math.sin(a);
    bt.tube(curve([V(0, 0.24, 0), V(c * 0.07, 0.2, s * 0.07), V(c * 0.2, 0.06, s * 0.2), V(c * 0.27, 0.012, s * 0.27)], 14), (i, an, t) => 0.016 - 0.005 * t, 8, [0, 0, 0, 0]); }
  g.add(new THREE.Mesh(bt.build(true), mAcier));
  // ombre douce du guéridon sur le lino
  const oc = document.createElement('canvas'); oc.width = oc.height = 128; const og = oc.getContext('2d'), gr = og.createRadialGradient(64, 64, 6, 64, 64, 62);
  gr.addColorStop(0, 'rgba(20,26,28,0.42)'); gr.addColorStop(1, 'rgba(20,26,28,0)'); og.fillStyle = gr; og.fillRect(0, 0, 128, 128);
  const ombre = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(oc), transparent: true, depthWrite: false }));
  ombre.rotation.x = -Math.PI / 2; ombre.position.y = 0.004; g.add(ombre);

  // socle de bois tourné, avec sa gorge
  const socle = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.135, 0], [0.14, 0.008], [0.14, 0.02], [0.128, 0.03], [0.118, 0.034], [0.118, 0.04], [0, 0.04]].map(p => new THREE.Vector2(p[0], p[1])), 48), mBois);
  socle.position.y = HT; g.add(socle);

  // la cloche : un verre fin, qu'on devine surtout à ses bords et à ses reflets
  const profil = []; const R = 0.108, HC = 0.19;
  profil.push(new THREE.Vector2(R, 0));
  for (let i = 0; i <= 8; i++) profil.push(new THREE.Vector2(R, HC * i / 8));
  for (let i = 1; i <= 14; i++) { const a = i / 14 * Math.PI / 2; profil.push(new THREE.Vector2(R * Math.cos(a), HC + R * Math.sin(a))); }
  const cloche = new THREE.Group(); cloche.position.y = HT + 0.036; g.add(cloche);
  const uCloche = { uLum: { value: 1 }, uOrbe: { value: new THREE.Color() } };
  const dome = new THREE.Mesh(new THREE.LatheGeometry(profil, 56), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uCloche,
    vertexShader: `varying vec3 vN,vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      uniform float uLum; uniform vec3 uOrbe; varying vec3 vN,vW;
      void main(){
        vec3 N=normalize(vN), Vd=normalize(cameraPosition-vW); if(dot(N,Vd)<0.0) N=-N;
        float f=pow(1.0-max(dot(N,Vd),0.0),2.6);
        // reflets des deux pavés du plafond, étirés par la courbure
        vec3 Rf=reflect(-Vd,N); float pan=0.0;
        if(Rf.y>0.05){ vec3 p=vW+Rf*((2.77-vW.y)/Rf.y); pan=smoothstep(0.5,0.2,abs(p.x))*(smoothstep(0.9,0.4,abs(p.z+0.75))+smoothstep(0.9,0.4,abs(p.z-0.95))); }
        vec3 c=vec3(0.86,0.93,0.96)*(f*0.55+pan*0.55)*uLum+uOrbe*(0.1+f*0.5);
        gl_FragColor=vec4(c,clamp(0.035+f*0.4+pan*0.4,0.0,0.85));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  dome.renderOrder = 7; cloche.add(dome);
  const bouton = new THREE.Mesh(new THREE.SphereGeometry(0.017, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05 })); bouton.position.y = HC + R + 0.012; bouton.renderOrder = 7; cloche.add(bouton);

  // l'orbe : la même matière vivante que dans la première boîte, en tout petit
  const uO = { uT: { value: 0 }, uDist: { value: 0.2 }, uA: { value: new THREE.Color(COULEURS.neutre) }, uLum: { value: 0.6 } };
  const orbe = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 24), new THREE.ShaderMaterial({ uniforms: uO,
    vertexShader: NOISE + /* glsl */`
      uniform float uT,uDist; varying vec3 vN,vW; varying float vB;
      void main(){ vec3 n=normalize(position);
        float a=snoise(n*1.5+vec3(0.0,uT,0.0)), b=snoise(n*4.0+vec3(uT*1.3));
        vB=a*0.5+0.5; vec3 p=n*(1.0+a*0.3*uDist+b*0.08*uDist);
        vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uA; uniform float uLum; varying vec3 vN,vW; varying float vB;
      void main(){ vec3 Vd=normalize(cameraPosition-vW); float f=pow(1.0-abs(dot(normalize(vN),Vd)),2.0);
        vec3 c=uA*(0.35+0.75*vB)+mix(uA,vec3(1.0),0.45)*f*0.9;
        gl_FragColor=vec4(c*uLum,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  g.add(orbe);
  const hc = document.createElement('canvas'); hc.width = hc.height = 128; const hg = hc.getContext('2d'), h2 = hg.createRadialGradient(64, 64, 0, 64, 64, 64);
  h2.addColorStop(0, 'rgba(255,255,255,0.9)'); h2.addColorStop(0.3, 'rgba(255,255,255,0.25)'); h2.addColorStop(1, 'rgba(255,255,255,0)'); hg.fillStyle = h2; hg.fillRect(0, 0, 128, 128);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); halo.renderOrder = 6; g.add(halo);
  const lueur = new THREE.PointLight(COULEURS.neutre, 0.2, 2.2, 1.8); g.add(lueur);

  // ---------------------------------------------------------------- comportement
  const BASE = HT + 0.036 + 0.125;                         // hauteur de repos, au milieu de la cloche
  const e = { col: new THREE.Color(COULEURS.neutre), cibleCol: new THREE.Color(COULEURS.neutre), lum: 0.55, cibleLum: 0.55, taille: 1, cibleTaille: 1,
    haut: 0, cibleHaut: 0, agit: 0.35, cibleAgit: 0.35, vers: 0, cibleVers: 0, tourne: 0, penche: 0, ciblePenche: 0, vacille: 0, rebond: 0, tic: 0, souffle: 1,
    pulses: [], coup: 0, voix: 0, cloche: 0, cibleCloche: 0, bruitT: 0, angle: 0, eclair: new THREE.Color(0, 0, 0) };
  const a = (texte, mots) => mots.some(m => texte.includes(m));

  // lit une phrase comme « Se ternit. La couleur glisse vers le bleu. » et règle l'orbe
  function reagir(phrase) {
    const t = sansAccent(phrase); if (!t.trim()) return;
    e.cibleAgit = 0.35; e.tourne = 0; e.ciblePenche = 0; e.vacille = 0; e.rebond = 0; e.tic = 0; e.souffle = 1; e.cibleTaille = 1; e.cibleLum = 0.6; e.cibleHaut = 0; e.cibleVers = 0;
    if (a(t, ['bleu', 'veilleuse'])) e.cibleCol.setHex(COULEURS.bleu);
    if (a(t, ['dore', ' or', 'chaud', 'soleil'])) e.cibleCol.setHex(COULEURS.dore);
    if (a(t, ['rougit', 'rouge'])) e.cibleCol.setHex(COULEURS.rouge);
    if (a(t, ['couleur', 'calme', 'apaise', 'detend', 'relache']) && !a(t, ['bleu', 'dore', ' or'])) e.cibleCol.lerp(new THREE.Color(COULEURS.neutre), 0.5);
    if (a(t, ['ternit', 'palit', 'assombrit', 'baisse', 'pale', 'basse', 'a moitie', 'lueur de veille', 'a peine'])) e.cibleLum = 0.28;
    if (a(t, ['illumine', 'brille', 'eclaire', 'rayonne', 'vive', 'lumiere revient', 'fort', 'pleine', 'fiere', 'claire'])) e.cibleLum = 1.05;
    if (a(t, ['eteint presque'])) { e.cibleLum = 0.05; setTimeout(() => { e.cibleLum = 0.9; }, 1800); }
    if (a(t, ['retrecit', 'contracte', 'petite', 'plus dure'])) e.cibleTaille = 0.7;
    if (a(t, ['grossit', 'grande', 'large'])) e.cibleTaille = 1.3;
    if (a(t, ['monte', 'remonte', 'en haut'])) e.cibleHaut = a(t, ['tout en haut', 'en haut de la cloche']) ? 1 : 0.6;
    if (a(t, ['descend', 'redescend', 'basse', 'pesait', 'lourd'])) e.cibleHaut = a(t, ['mi-hauteur']) ? 0 : -0.7;
    if (a(t, ['fige', 'immobile', 'arrete net', 'ne bouge', 'sans bouger', 'stable', 'droite', 'attend'])) { e.cibleAgit = 0.02; e.souffle = 0.1; }
    if (a(t, ['vacille', 'clignote', 'eclats', 'faux contact'])) e.vacille = 1;
    if (a(t, ['tourne', 'aiguille'])) e.tourne = a(t, ['lent']) ? 0.5 : 1.2;
    if (a(t, ['rebondi'])) e.rebond = 1;
    if (a(t, ['penche'])) e.ciblePenche = 0.55;
    if (a(t, ['fretille', 'sursaut', 'impatiente', 'accelere', 'joyeuse'])) { e.cibleAgit = 1.4; e.coup = 1; }
    if (a(t, ['ralentit', 'lentement', 'doucement', 'tranquille', 'patiente'])) e.cibleAgit = Math.min(e.cibleAgit, 0.18);
    if (a(t, ['tic'])) e.tic = 1;
    if (a(t, ['vitre', "l'homme"])) e.cibleVers = -1;
    if (a(t, ['vous', 'votre cote'])) e.cibleVers = 1;
    if (a(t, ['recule', 'detourne'])) e.cibleVers = -0.6;
    const bat = t.match(/bat|battement|pulse|sceau|coeur/);
    if (bat) { const n = a(t, ['deux fois']) ? 2 : a(t, ['coeur']) ? 3 : 1; for (let i = 0; i < n; i++) e.pulses.push(0.25 + i * 0.75); }
    if (a(t, ['cloche se souleve'])) e.cibleCloche = 1;
  }
  const reponse = oui => { e.eclair.setHex(oui ? 0x9fffd0 : 0xffb37a); e.coup = 0.6; };

  const tmp = new THREE.Color();
  function update(dt, t, lum) {
    const k = r => Math.min(1, dt * r);
    e.col.lerp(e.cibleCol, k(0.8)); e.lum += (e.cibleLum - e.lum) * k(1.1); e.taille += (e.cibleTaille - e.taille) * k(1.2);
    e.haut += (e.cibleHaut - e.haut) * k(0.7); e.agit += (e.cibleAgit - e.agit) * k(1.5); e.vers += (e.cibleVers - e.vers) * k(0.8);
    e.penche += (e.ciblePenche - e.penche) * k(1.2); e.cloche += (e.cibleCloche - e.cloche) * k(0.4);
    e.coup = Math.max(0, e.coup - dt * 1.6); e.eclair.multiplyScalar(Math.max(0, 1 - dt * 1.4));
    let pulse = 0;
    e.pulses = e.pulses.map(p => p - dt).filter(p => p > -0.5);
    for (const p of e.pulses) if (p <= 0) pulse = Math.max(pulse, Math.exp(p * 7));       // p négatif : le battement vient d'avoir lieu
    if (e.tic) pulse = Math.max(pulse, Math.exp(-(t % 1) * 7) * 0.6);
    const vac = e.vacille ? (Math.sin(t * 37) * Math.sin(t * 11.3) > 0.25 ? 0.45 : 1) : 1;
    e.bruitT += dt * (0.15 + e.agit * 0.9 + e.voix * 0.8); e.angle += dt * e.tourne;
    const souffle = Math.sin(t * 1.5) * 0.04 * e.souffle;
    const r = 0.05 * e.taille * (1 + souffle + pulse * 0.22 + e.coup * 0.12 + e.voix * 0.06);
    const jx = Math.sin(t * 23) * 0.004 * e.coup, rebond = e.rebond ? Math.abs(Math.sin(t * 2.6)) * 0.05 : 0;
    orbe.position.set(e.vers * 0.03 * -0.3 + jx + Math.sin(e.angle) * 0.012 * Math.min(1, e.tourne), BASE + e.haut * 0.07 + rebond + Math.sin(t * 0.9) * 0.004 * e.souffle, e.vers * 0.045 + Math.cos(e.angle) * 0.012 * Math.min(1, e.tourne));
    orbe.scale.setScalar(r); orbe.rotation.set(0, e.angle * 2, e.penche);
    const L = Math.max(0.03, e.lum * vac * (1 + pulse * 0.9 + e.voix * 0.35));
    uO.uT.value = e.bruitT; uO.uDist.value = 0.12 + e.agit * 0.25 + e.coup * 0.3; uO.uLum.value = 0.3 + L * 0.95;
    tmp.copy(e.col).add(e.eclair); uO.uA.value.copy(tmp);
    halo.position.copy(orbe.position); halo.scale.setScalar(r * (5 + 3 * L)); halo.material.color.copy(tmp).multiplyScalar(0.35 * L);
    lueur.position.copy(orbe.position); lueur.color.copy(tmp); lueur.intensity = 0.1 + 0.55 * L;
    uCloche.uLum.value = lum; uCloche.uOrbe.value.copy(tmp).multiplyScalar(0.5 * L);
    cloche.position.y = HT + 0.036 + e.cloche * 0.09; cloche.rotation.z = e.cloche * 0.05;
  }
  const monde = new THREE.Vector3();
  return { update, reagir, reponse, etat: e,
    voix: v => { e.voix += (v - e.voix) * 0.35; },
    position: () => orbe.getWorldPosition(monde),
    couleur: () => tmp.clone().multiplyScalar(Math.min(1.5, e.lum)) };
}
