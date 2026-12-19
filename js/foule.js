import * as THREE from 'three';
import { PERSON_GLSL } from './silhouette.js';

// Monde « foule » (jalousie) : la boîte est posée au milieu d'un lieu de passage.
// Des ombres de passants la frôlent, et en face, deux personnes parlent et rient ensemble,
// dans une lumière chaude, de l'autre côté de la vitre. Au-dessus d'elles bat un cœur bleu.
// Dans la boîte, par terre, un cœur rouge vacille comme s'il allait s'éteindre.

const HAZE = 'vec3(0.085,0.095,0.1)';
const COUPLE = [new THREE.Vector3(-0.36, 0, -4.4), new THREE.Vector3(0.36, 0, -4.55)];
const HEART_POS = new THREE.Vector3(0, 2.5, -4.47);

// lumières floues au loin : des disques doux posés sur une bande à l'horizon
const BOKEH_GLSL = /* glsl */`
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 bokeh(vec3 d,float t){
  float az=atan(d.x,d.z)/6.2831853; vec3 acc=vec3(0.0);
  for(int L=0;L<2;L++){
    float n=L==0?84.0:140.0;
    vec2 uv=vec2(az*n,d.y*n/6.2831853+float(L)*0.37);
    vec2 id=floor(uv); vec2 f=fract(uv)-0.5;
    float h=h21(id+float(L)*17.0), h2=h21(id+3.7), h3=h21(id+9.1);
    float band=smoothstep(0.0,0.01,d.y)*smoothstep(0.16,0.02,d.y+h3*0.07);
    float r=0.14+0.2*h2;
    float disc=smoothstep(r,r*0.55,length(f-vec2(h2-0.5,h3-0.5)*0.35));
    float tw=0.75+0.25*sin(t*(0.4+h*1.3)+h*40.0);
    vec3 col=h3>0.62?vec3(0.72,0.84,1.0):h3>0.2?vec3(1.0,0.72,0.42):vec3(1.0,0.5,0.4);
    acc+=col*disc*band*tw*step(0.62,h)*(L==0?0.42:0.28);
  }
  return acc;
}`;

// Un cœur en volume : une sphère déformée (forme d'Inigo Quilez), normales calculées sur la surface
function heartGeometry(nu = 56, nv = 36) {
  const f = (u, v, out) => {
    const th = Math.min(Math.PI - 1e-3, Math.max(1e-3, v * Math.PI)), ph = u * Math.PI * 2 + Math.PI / 2;
    const sx = Math.sin(th) * Math.cos(ph) * 15, sy = Math.cos(th) * 15, sz = Math.sin(th) * Math.sin(ph) * 15;
    const ax = Math.abs(sx);
    const y = (sy - 4 + ax * Math.sqrt((20 - ax) / 15)) / 1.2;
    return out.set(sx / 15, y / 15 + 0.12, sz / (2 - y / 15) / 15 * 1.25);
  };
  const pos = [], nor = [], idx = [];
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), e = 1e-3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv;
    f(u, v, p);
    f(u + e, v, a).sub(f(u - e, v, n)); f(u, Math.min(1, v + e), b).sub(f(u, Math.max(0, v - e), n));
    n.crossVectors(b, a).normalize();
    if (!Number.isFinite(n.x) || n.lengthSq() < 0.5) n.copy(p).normalize();
    if (n.dot(p) < 0) n.negate();
    pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = j * (nu + 1) + i;
    idx.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function glowTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// battement « poum-poum » : x de 0 à 1 sur un cycle
const pulse = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
const lubdub = x => pulse(x, 0.08, 0.045) + 0.6 * pulse(x, 0.3, 0.055);

export function createCrowd(scene, U, NOISE) {
  const uF = { value: 0 }, uBeat = { value: 0 };
  const group = new THREE.Group();
  scene.add(group);

  // --- Fond : brume de grande salle, lumières floues au loin -------------------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U, uF },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: BOKEH_GLSL + `
      uniform float uF,uFade,uTime; varying vec3 vW;
      void main(){
        vec3 d=normalize(vW-cameraPosition); float y=d.y;
        vec3 c=mix(${HAZE}*1.25,vec3(0.02,0.022,0.026),smoothstep(0.0,0.55,y));
        c+=vec3(0.06,0.065,0.07)*smoothstep(0.3,0.0,abs(y-0.04));
        c+=bokeh(d,uTime);
        gl_FragColor=vec4(c*uF*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -3; sky.frustumCulled = false;
  group.add(sky);

  // --- Sol : pierre polie, un peu mouillée, où se reflètent les lumières --------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.ShaderMaterial({
    uniforms: { ...U, uF, uBeat, uC: { value: COUPLE[0].clone().lerp(COUPLE[1], 0.5) } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + BOKEH_GLSL + `
      uniform float uF,uFade,uTime,uBeat; uniform vec3 uC; varying vec3 vW;
      void main(){
        vec2 p=vW.xz;
        vec3 v=normalize(vW-cameraPosition);
        float dist=length(vW-cameraPosition);
        // grandes dalles aux joints à peine visibles, pierre légèrement nuagée
        vec2 g=abs(fract(p/2.4)-0.5)/fwidth(p/2.4);
        float seam=(1.0-clamp(min(g.x,g.y),0.0,1.0))*exp(-dist*0.12);
        float n=snoise(vec3(p*0.35,0.0))*0.5+0.5;
        vec3 c=vec3(0.03,0.032,0.036)*(0.75+0.5*n)-vec3(0.012)*seam;
        // reflets : les lumières du fond s'étirent sur le sol mouillé
        float fres=pow(1.0-max(-v.y,0.0),4.0);
        vec3 r=normalize(vec3(v.x+0.006*snoise(vec3(p*1.2,1.0)),-v.y*0.3,v.z));
        c+=bokeh(r,uTime)*fres*0.6+${HAZE}*fres*0.5;
        // lumière chaude sous le couple, et la lueur bleue du cœur qui bat au-dessus d'eux
        float dc=length(p-uC.xz);
        c+=vec3(1.0,0.62,0.32)*0.4*exp(-dc*dc*0.45)*(0.8+0.4*n);
        c+=vec3(0.25,0.5,1.0)*(0.05+0.09*uBeat)*exp(-dc*dc*0.22);
        c=mix(c,${HAZE},1.0-exp(-dist*0.045));
        gl_FragColor=vec4(c*uF*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  ground.material.extensions = { derivatives: true };
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.renderOrder = -2;
  group.add(ground);

  // Halo chaud derrière le couple
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture([[0, 'rgba(255,170,90,0.9)'], [0.4, 'rgba(255,140,70,0.25)'], [1, 'rgba(255,120,60,0)']]),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  glow.position.set(0, 1.3, -5.4); glow.scale.set(4.5, 3.6, 1);
  group.add(glow);

  // --- Silhouettes : passants (mode 0) et le couple (modes 1 et 2) -----------------
  const WALKERS = 30, N = WALKERS + 2;
  const geo = new THREE.PlaneGeometry(1.3, 1.95); geo.translate(0, 0.975, 0);
  const aPh = new Float32Array(N), aMode = new Float32Array(N), aSeed = new Float32Array(N);
  const people = [];
  for (let i = 0; i < WALKERS; i++) {
    const near = i < 9;
    const d = near ? 2.4 + Math.random() * 2.4 : 5 + Math.random() * 18;
    const ang = Math.random() * Math.PI * 2;
    people.push({
      n: new THREE.Vector2(Math.cos(ang), Math.sin(ang)), d,
      s: Math.random() * 50 - 25, v: (0.9 + Math.random() * 0.6) * (Math.random() < 0.5 ? -1 : 1),
      h: 0.9 + Math.random() * 0.18,
    });
    aSeed[i] = Math.random();
  }
  for (let k = 0; k < 2; k++) { aMode[WALKERS + k] = k + 1; aSeed[WALKERS + k] = k ? 0.72 : 0.13; }
  geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(aPh, 1));
  geo.setAttribute('aMode', new THREE.InstancedBufferAttribute(aMode, 1));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...U, uF, uBeat },
    vertexShader: `
      attribute float aPh,aMode,aSeed; uniform float uTime;
      varying vec2 vQ; varying float vPh,vMode,vLaugh,vDist,vSeed;
      void main(){
        vQ=(uv-vec2(0.5,0.0))*vec2(1.3,1.95); vPh=aPh; vMode=aMode; vSeed=aSeed;
        // éclats de rire du couple : par vagues, pas en continu
        float env=smoothstep(0.35,0.9,sin(uTime*0.33+aSeed*5.0)*0.6+sin(uTime*0.71+aSeed*2.0)*0.4);
        vLaugh=aMode>0.5?env:0.0;
        vec3 p=position;
        p.y+=vLaugh*abs(sin(uTime*9.0+aSeed*3.0))*0.03;
        vec4 w=modelMatrix*instanceMatrix*vec4(p,1.0);
        vDist=length(w.xyz-cameraPosition);
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: PERSON_GLSL + `
      uniform float uF,uFade,uTime,uBeat; varying vec2 vQ; varying float vPh,vMode,vLaugh,vDist,vSeed;
      void main(){
        vec2 q=vQ;
        float talk=step(0.5,vMode);
        float side=vMode>1.5?-1.0:1.0;     // les deux se font face
        q.x*=mix(1.0,side,talk);
        float d=person(q,vPh,talk,vSeed,uTime,vLaugh);
        float soft=mix(0.05,0.012,talk)+vDist*0.003;
        float a=smoothstep(soft,-soft,d);
        if(a<0.01) discard;
        // passants : ombres ; couple : corps tièdes, éclairés par la lumière entre eux et par le cœur bleu
        vec3 col=vec3(0.012,0.012,0.014);
        float rim=smoothstep(-0.07,0.0,d);
        float inner=smoothstep(-0.02,-0.2,d);
        vec3 warm=vec3(0.085,0.05,0.03)*(0.55+0.6*smoothstep(-0.3,0.35,q.x))*(0.6+0.4*inner);
        warm+=vec3(1.0,0.62,0.3)*rim*0.3*smoothstep(-0.25,0.3,q.x);
        warm+=vec3(0.3,0.55,1.0)*rim*smoothstep(1.1,1.75,q.y)*(0.12+0.3*uBeat);
        col=mix(col,warm,talk);
        float fogA=exp(-vDist*0.03);
        a*=mix(0.72,1.0,talk)*mix(0.45,1.0,fogA);
        gl_FragColor=vec4(col*uFade,a*uF);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.frustumCulled = false; mesh.renderOrder = 1;
  group.add(mesh);

  // --- Les deux cœurs --------------------------------------------------------------
  const heartGeo = heartGeometry();
  const heartMat = col => new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide,
    uniforms: { ...U, uF, uCol: { value: new THREE.Color(col) }, uI: { value: 1 } },
    vertexShader: `varying vec3 vW,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      uniform vec3 uCol; uniform float uI,uF,uFade; varying vec3 vW,vN;
      void main(){
        vec3 N=normalize(vN), V=normalize(cameraPosition-vW);
        float ndv=max(dot(N,V),0.0), fres=pow(1.0-ndv,2.2);
        // cœur de verre lumineux : cœur sombre et saturé, bord qui s'embrase, un reflet net
        vec3 c=uCol*(0.1+0.5*ndv*ndv)*(0.35+0.65*uI);
        c+=mix(uCol,vec3(1.0),0.45)*fres*1.15*uI;
        c+=vec3(1.0)*pow(max(dot(N,normalize(V+vec3(-0.35,0.8,0.25))),0.0),60.0)*(0.12+0.4*uI);
        gl_FragColor=vec4(c*uFade,smoothstep(0.0,0.6,uF));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const blue = new THREE.Mesh(heartGeo, heartMat('#2f7dff'));
  blue.position.copy(HEART_POS); blue.renderOrder = 2;
  group.add(blue);
  const blueGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture([[0, 'rgba(120,180,255,0.85)'], [0.3, 'rgba(60,120,255,0.3)'], [1, 'rgba(40,90,255,0)']]),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  blueGlow.position.copy(HEART_POS); blueGlow.position.z -= 0.25;
  group.add(blueGlow);

  // le cœur rouge, posé par terre dans la boîte, tombé un peu de travers
  const red = new THREE.Mesh(heartGeo, heartMat('#ff1626'));
  red.rotation.set(-1.18, 0.5, 0.22); red.renderOrder = 2;
  group.add(red);
  const redGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: glowTexture([[0, 'rgba(255,60,50,0.9)'], [0.35, 'rgba(255,30,30,0.28)'], [1, 'rgba(255,20,20,0)']]),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
  redGlow.rotation.x = -Math.PI / 2;
  group.add(redGlow);
  // il vacille comme une ampoule en fin de vie : battement lent et faible, coupures, presque éteint par moments
  const dying = { life: 0.4, goal: 0.4, next: 0, drop: 0, out: 0, nextOut: 14 + Math.random() * 10, i: 0.3 };

  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), sc = new THREE.Vector3(), camPos = new THREE.Vector3();

  function update(dt, t, foule, cam, half = 1.7) {
    uF.value = foule;
    group.visible = foule > 0.01;
    if (!group.visible) return;
    cam.getWorldPosition(camPos);
    people.forEach((p, i) => {
      p.s += p.v * dt;
      if (p.s > 26) p.s = -26; if (p.s < -26) p.s = 26;
      pos.set(p.n.x * p.d - p.n.y * p.s, 0, p.n.y * p.d + p.n.x * p.s);
      aPh[i] += dt * Math.abs(p.v) * 5.2;
      qt.setFromAxisAngle(up, Math.atan2(camPos.x - pos.x, camPos.z - pos.z));
      m4.compose(pos, qt, sc.setScalar(p.h));
      mesh.setMatrixAt(i, m4);
    });
    COUPLE.forEach((p, k) => {
      qt.setFromAxisAngle(up, Math.atan2(camPos.x - p.x, camPos.z - p.z));
      m4.compose(p, qt, sc.setScalar(k ? 0.95 : 1.0));
      mesh.setMatrixAt(WALKERS + k, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
    geo.attributes.aPh.needsUpdate = true;
    glow.material.opacity = foule * (0.8 + 0.2 * Math.sin(t * 0.5));

    // cœur bleu : vivant, régulier, il bat fort au-dessus d'eux
    const bb = lubdub((t * 1.18) % 1);
    uBeat.value = bb;
    blue.scale.setScalar(0.31 * (1 + 0.13 * bb));
    blue.position.y = HEART_POS.y + 0.04 * Math.sin(t * 0.8);
    blue.rotation.set(0.06 * Math.sin(t * 0.5), Math.atan2(camPos.x - HEART_POS.x, camPos.z - HEART_POS.z) + 0.25 * Math.sin(t * 0.35), 0);
    blue.material.uniforms.uI.value = 0.85 + 0.5 * bb;
    blueGlow.scale.setScalar(1.7 + 0.5 * bb);
    blueGlow.material.opacity = foule * (0.45 + 0.4 * bb);

    // cœur rouge : il faiblit, clignote, manque de s'éteindre, repart à peine
    const s = dying;
    s.next -= dt; if (s.next <= 0) { s.goal = 0.12 + Math.random() * 0.6; s.next = 1.5 + Math.random() * 3.5; }
    s.life += (s.goal - s.life) * Math.min(1, dt * 0.7);
    if (s.drop > 0) s.drop -= dt; else if (Math.random() < dt * 2.2) s.drop = 0.04 + Math.random() * 0.16;
    s.nextOut -= dt;
    if (s.nextOut <= 0) { s.out = 2.6 + Math.random() * 1.6; s.nextOut = 16 + Math.random() * 14; }
    let k = 0.1 + 0.85 * s.life * (0.4 + 0.6 * lubdub((t * 0.62) % 1));
    if (s.drop > 0) k *= 0.18;
    if (s.out > 0) {
      // presque éteint… puis quelques sursauts avant de se rallumer
      s.out -= dt;
      k = s.out > 1.1 ? 0.03 : (Math.sin(s.out * 31) > 0.2 ? 0.55 : 0.04);
    }
    s.i += (k - s.i) * Math.min(1, dt * 22);
    const rz = -Math.max(0.9, half - 0.42);
    red.position.set(0.12, 0.085, rz);
    red.scale.setScalar(0.135 * (1 + 0.05 * s.i));
    red.material.uniforms.uI.value = s.i;
    redGlow.position.set(0.12, 0.006, rz);
    redGlow.scale.setScalar(1.5);
    redGlow.material.opacity = foule * Math.min(1, 0.06 + 0.75 * s.i);
  }

  return { update };
}
