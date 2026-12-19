import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PERSON_GLSL } from '../../js/silhouette.js';
import { Builder, curve } from '../../js/formes.js';
import { NOISE } from './bruit.js';
import { SALLE, VITRE } from './salle.js';

// La vitre dépolie et celui qui se tient derrière.
// Tant que le verre est dépoli, on ne voit de lui qu'une ombre : elle respire, se penche quand il insiste,
// bouge une main quand il parle. À la fin, le verre peut s'éclaircir et montrer la pièce d'en face.

export function creerVitre(scene) {
  const g = new THREE.Group(); scene.add(g);
  const lv = VITRE.x1 - VITRE.x0, hv = VITRE.y1 - VITRE.y0, zg = VITRE.z - 0.09;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  const U = {
    uTime: { value: 0 }, uGeste: { value: 0 }, uClair: { value: 0 }, uParle: { value: 0 }, uProche: { value: 0 }, uPresence: { value: 1 },
    uPos: { value: new THREE.Vector2(0.1, 0) }, uTeinte: { value: new THREE.Color(0xd9e2e6) }, uLum: { value: 1 },
    uOrbePos: { value: new THREE.Vector3(0.85, 0.95, -1.2) }, uOrbeCol: { value: new THREE.Color(0x000000) },
    uY0: { value: VITRE.y0 }, uTaille: { value: new THREE.Vector2(lv, hv) },
  };
  const verre = new THREE.Mesh(new THREE.PlaneGeometry(lv, hv), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + PERSON_GLSL + /* glsl */`
      uniform float uTime,uGeste,uClair,uParle,uProche,uPresence,uLum,uY0; uniform vec2 uPos,uTaille; uniform vec3 uTeinte,uOrbePos,uOrbeCol;
      varying vec2 vUv; varying vec3 vW;
      void main(){
        float x=(vUv.x-0.5)*uTaille.x, y=uY0+vUv.y*uTaille.y;
        // l'ombre de l'homme : plus il s'approche du verre, plus elle est grande et nette
        float sc=1.12+0.12*uProche;
        vec2 q=vec2(x-uPos.x,y+0.02*(sc-1.0))/sc;
        q.x+=0.012*sin(uTime*0.45)+0.006*sin(uTime*1.1);            // il n'est jamais tout à fait immobile
        q.y-=0.006*sin(uTime*1.25);                                 // il respire
        float d=person(q,0.0,uParle,0.37,uGeste,0.0)*sc;
        float flou=mix(0.17,0.06,uProche);
        float ombre=smoothstep(flou,-flou,d);
        float penombre=smoothstep(0.55,-0.05,d);
        // la lumière de sa pièce, derrière lui, diffusée par le verre
        vec3 fond=uTeinte*(0.5+0.5*exp(-pow((x-0.25)/1.5,2.0)-pow((y-1.8)/0.75,2.0)));
        vec3 c=fond*(1.0-0.2*penombre*uPresence)*(1.0-0.84*ombre*uPresence);
        // grain du dépoli, coulures anciennes, bord sali près du cadre
        float gr=snoise(vec3(x*85.0,y*85.0,0.0))*0.55+snoise(vec3(x*21.0,y*21.0,3.0))*0.45;
        c*=0.93+0.07*gr;
        c*=0.94+0.06*smoothstep(0.2,0.9,snoise(vec3(x*3.0,y*0.6,7.0))*0.5+0.5);
        vec2 b=min(vUv,1.0-vUv)*uTaille; c*=0.82+0.18*smoothstep(0.0,0.09,min(b.x,b.y));
        // reflets de la salle sur le verre : les deux pavés du plafond, et la lueur de l'orbe
        vec3 Vd=normalize(vW-cameraPosition); vec3 R=reflect(Vd,vec3(0.0,0.0,1.0));
        float refl=0.0;
        if(R.y>0.0){ vec3 p=vW+R*((2.77-vW.y)/R.y);
          refl+=smoothstep(0.34,0.24,abs(p.x))*smoothstep(0.66,0.54,abs(p.z+0.75));
          refl+=smoothstep(0.34,0.24,abs(p.x))*smoothstep(0.66,0.54,abs(p.z-0.95)); }
        vec3 om=vec3(uOrbePos.xy,2.0*vW.z-uOrbePos.z), dir=om-cameraPosition;
        vec3 hit=cameraPosition+dir*((vW.z-cameraPosition.z)/dir.z);
        vec2 e=hit.xy-vW.xy;
        vec3 reflets=vec3(0.92,0.96,1.0)*refl*0.2*uLum+uOrbeCol*exp(-dot(e,e)/0.006)*0.45;
        c=c*(0.3+0.7*uLum)+reflets;
        float a=mix(1.0,0.06+refl*0.18+length(uOrbeCol)*exp(-dot(e,e)/0.006)*0.3,uClair);
        c=mix(c,reflets*3.0+vec3(0.75,0.85,0.9)*0.05,uClair);
        gl_FragColor=vec4(c,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  verre.position.set(0, (VITRE.y0 + VITRE.y1) / 2, zg); verre.renderOrder = 5;
  g.add(verre);

  // ---------------------------------------------------------------- la pièce d'en face (on ne la voit que si le verre s'éclaircit)
  const piece = new THREE.Group(); piece.visible = false; g.add(piece);
  const mMur = new THREE.MeshStandardMaterial({ color: 0x3c4246, roughness: 0.9, side: THREE.BackSide });
  const mBois = new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.6 });
  const mMetal = new THREE.MeshStandardMaterial({ color: 0x9aa1a5, metalness: 0.7, roughness: 0.35 });
  const mNoir = new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.6 });
  const mPapier = new THREE.MeshStandardMaterial({ color: 0xece8dc, roughness: 0.9 });
  const boite = (w, h, d, mat, x, y, z, r = 0) => { const m = new THREE.Mesh(r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); piece.add(m); return m; };
  const zc = zg - 1.3;
  const murs = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.7, 2.5), mMur); murs.position.set(0, 1.35, zc); piece.add(murs);
  // épaisseur du mur autour de la vitre
  for (const [w, h, x, y] of [[lv, 0.02, 0, VITRE.y0 - 0.01], [lv, 0.02, 0, VITRE.y1 + 0.01], [0.02, hv, VITRE.x0 - 0.01, 1.55], [0.02, hv, VITRE.x1 + 0.01, 1.55]]) boite(w, h, 0.19, mNoir, x, y, VITRE.z - 0.095);
  // un bureau contre la vitre : la lampe, le micro, un dossier, une tasse, la chaise repoussée
  boite(1.5, 0.04, 0.6, mBois, 0.15, 0.92, zg - 0.38, 0.008);
  for (const [x, z] of [[-0.55, -0.12], [0.85, -0.12], [-0.55, -0.62], [0.85, -0.62]]) boite(0.04, 0.9, 0.04, mMetal, x, 0.45, zg + z);
  const bt = new Builder();
  bt.tube(curve([V(0.72, 0.94, zg - 0.5), V(0.72, 1.2, zg - 0.52), V(0.66, 1.4, zg - 0.44), V(0.52, 1.46, zg - 0.36)], 16), () => 0.009, 7, [0, 0, 0, 0]);
  bt.tube(curve([V(-0.05, 0.94, zg - 0.2), V(-0.05, 1.05, zg - 0.2), V(-0.03, 1.17, zg - 0.14), V(0.0, 1.22, zg - 0.08)], 14), () => 0.006, 6, [0, 0, 0, 0]);
  piece.add(new THREE.Mesh(bt.build(true), mMetal));
  const abat = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.13, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x1f3a34, roughness: 0.5, side: THREE.DoubleSide })); abat.position.set(0.48, 1.43, zg - 0.34); abat.rotation.z = 0.5; piece.add(abat);
  const ampoule = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8, toneMapped: false })); ampoule.position.set(0.46, 1.4, zg - 0.33); piece.add(ampoule);
  boite(0.045, 0.07, 0.045, mNoir, 0.0, 1.24, zg - 0.06, 0.02);                                   // micro
  boite(0.24, 0.012, 0.32, mPapier, 0.3, 0.948, zg - 0.36, 0.003).rotation.y = 0.2;               // dossier
  boite(0.012, 0.012, 0.14, mNoir, 0.47, 0.96, zg - 0.3, 0.004).rotation.y = -0.5;                 // stylo
  const tasse = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.085, 18), mPapier); tasse.position.set(-0.32, 0.985, zg - 0.3); piece.add(tasse);
  // sa chaise, vide, tournée de côté comme si on venait de se lever
  const chaise = new THREE.Group(); chaise.position.set(0.25, 0, zg - 1.0); chaise.rotation.y = 0.7; piece.add(chaise);
  const cm = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.07, 0.44, 3, 0.03), mNoir); cm.position.y = 0.48; chaise.add(cm);
  const cd = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.5, 0.06, 3, 0.03), mNoir); cd.position.set(0, 0.84, -0.22); chaise.add(cd);
  const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 10), mMetal); pied.position.y = 0.24; chaise.add(pied);
  for (let k = 0; k < 5; k++) { const br = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.04), mMetal); br.position.set(Math.cos(k * 1.257) * 0.15, 0.04, Math.sin(k * 1.257) * 0.15); br.rotation.y = -k * 1.257; chaise.add(br); }
  const lampe = new THREE.PointLight(0xffd9a0, 0, 6, 1.5); lampe.position.set(0.42, 1.34, zg - 0.36); g.add(lampe);

  // ---------------------------------------------------------------- vie
  const e = { parle: 0, cibleParle: 0, proche: 0, cibleProche: 0, clair: 0, cibleClair: 0, presence: 1, ciblePresence: 1, x: 0.1, cibleX: 0.1, prochain: 8, aube: 0, cibleAube: 0 };
  const teinteBase = new THREE.Color(0xd9e2e6), teinteAube = new THREE.Color(0xffd79a), teinteLampe = new THREE.Color(0xffd9a0);
  function update(dt, t, lum) {
    const k = r => Math.min(1, dt * r);
    e.parle += (e.cibleParle - e.parle) * k(2.2);
    e.proche += (e.cibleProche - e.proche) * k(0.9);
    e.presence += (e.ciblePresence - e.presence) * k(0.6);
    e.clair += (e.cibleClair - e.clair) * k(0.35);
    e.aube += (e.cibleAube - e.aube) * k(0.25);
    // de temps en temps il change d'appui, fait un pas de côté
    e.prochain -= dt; if (e.prochain <= 0) { e.cibleX = -0.25 + Math.random() * 0.6; e.prochain = 9 + Math.random() * 14; }
    e.x += (e.cibleX - e.x) * k(0.35);
    U.uTime.value = t; U.uGeste.value += dt * (0.25 + 0.9 * e.parle);
    U.uParle.value = e.parle; U.uProche.value = e.proche; U.uPresence.value = e.presence; U.uClair.value = e.clair;
    U.uPos.value.x = e.x; U.uLum.value = lum;
    U.uTeinte.value.copy(teinteBase).lerp(teinteAube, e.aube).multiplyScalar(1 + 1.6 * e.aube);
    piece.visible = e.clair > 0.01;
    lampe.intensity = e.clair * (4 + e.aube * 10); lampe.color.copy(teinteLampe).lerp(teinteAube, e.aube);
  }
  return {
    update, etat: e,
    parle: k => { e.cibleParle = k; },                 // 0 il écoute, 1 il parle
    proche: k => { e.cibleProche = k; },               // il se penche vers le verre
    presence: k => { e.ciblePresence = k; },           // 0 : il n'y a plus personne
    eclaircir: k => { e.cibleClair = k; },             // le verre devient transparent
    aube: k => { e.cibleAube = k; },                   // la lumière dorée de « Demain »
    orbe: (pos, col) => { U.uOrbePos.value.copy(pos); U.uOrbeCol.value.copy(col); },
  };
}
