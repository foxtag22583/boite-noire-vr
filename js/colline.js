import * as THREE from 'three';

// Monde « colline » : la boîte est posée au sommet d'une colline d'herbe.
// L'herbe se couche sous le vent, des dunes vertes roulent jusqu'à l'horizon,
// ciel bleu sans nuages, soleil visible avec ses rayons.

const SUN = new THREE.Vector3(0.45, 0.32, -0.83).normalize();
const SKY_GLSL = `
  vec3 skyCol(vec3 d){
    float y=max(d.y,0.0);
    vec3 hor=vec3(0.6,0.78,0.95), zen=vec3(0.04,0.22,0.72);
    vec3 c=mix(hor,zen,pow(y,0.55));
    return c;
  }`;

// petit bruit de valeur 2D pour le relief
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function height(x, z) {
  const r = Math.hypot(x, z);
  const hill = -9 * (1 - Math.exp(-Math.max(r - 2.6, 0) / 22));
  const dunes = (vnoise(x * 0.025, z * 0.025) * 5 + vnoise(x * 0.07 + 7, z * 0.07) * 1.4) * smooth(10, 70, r);
  const swell = vnoise(x * 0.12, z * 0.12) * 0.35 * smooth(3, 12, r);
  return hill + dunes + swell - 0.02;
}

export function createHill(scene, U, NOISE) {
  const uH = { value: 0 }, uSun = { value: SUN };
  const group = new THREE.Group();
  scene.add(group);

  // --- Ciel -------------------------------------------------------------------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U, uH, uSun },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + SKY_GLSL + `
      uniform float uH,uFade,uTime; uniform vec3 uSun; varying vec3 vW;
      void main(){
        vec3 d=normalize(vW-cameraPosition);
        vec3 c=skyCol(d);
        float s=max(dot(d,uSun),0.0);
        c+=vec3(1.0,0.93,0.78)*(pow(s,8.0)*0.25+pow(s,90.0)*0.6);
        c=mix(c,vec3(1.0,0.98,0.92)*3.0,smoothstep(0.9993,0.9997,s));
        // rayons : stries qui tournent doucement autour du soleil
        vec3 t1=normalize(cross(uSun,vec3(0.0,1.0,0.0))); vec3 t2=cross(t1,uSun);
        float ang=atan(dot(d,t2),dot(d,t1));
        float st=0.5+0.5*sin(ang*21.0+uTime*0.05)*sin(ang*13.0-uTime*0.03+1.7);
        st+=0.35*snoise(vec3(ang*4.0,uTime*0.04,0.0));
        c+=vec3(1.0,0.95,0.82)*max(st,0.0)*pow(s,6.0)*0.32*smoothstep(0.9997,0.996,s);
        if(d.y<0.0) c=mix(c,vec3(0.5,0.66,0.55),smoothstep(0.0,-0.05,d.y));
        gl_FragColor=vec4(c*uH*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -3; sky.frustumCulled = false;
  group.add(sky);

  // --- Relief : colline et dunes ---------------------------------------------
  const tg = new THREE.PlaneGeometry(500, 500, 220, 220); tg.rotateX(-Math.PI / 2);
  const tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    // resserre la grille près du centre pour garder du détail autour de la boîte
    let x = tp.getX(i), z = tp.getZ(i);
    const r = Math.hypot(x, z), k = r > 0 ? Math.pow(r / 250, 1.6) * 250 / r : 0;
    x *= k; z *= k;
    tp.setXYZ(i, x, height(x, z), z);
  }
  tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, new THREE.ShaderMaterial({
    uniforms: { ...U, uH, uSun },
    vertexShader: `varying vec3 vW; varying vec3 vN; void main(){ vN=normal; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + SKY_GLSL + `
      uniform float uH,uFade,uTime; uniform vec3 uSun; varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 n=normalize(vN);
        float dif=max(dot(n,uSun),0.0);
        // vagues de vent qui courent sur l'herbe des dunes
        float w=snoise(vec3(vW.xz*0.045+vec2(uTime*0.09,uTime*0.05),uTime*0.05));
        float w2=snoise(vec3(vW.xz*0.16+vec2(uTime*0.25,uTime*0.12),0.0));
        vec3 g=mix(vec3(0.16,0.36,0.09),vec3(0.36,0.56,0.16),0.5+0.35*w+0.15*w2);
        vec3 c=g*(0.32+0.95*dif)+vec3(0.06,0.09,0.12)*n.y;
        float dist=length(vW-cameraPosition);
        vec3 d=normalize(vW-cameraPosition);
        c=mix(c,skyCol(vec3(d.x,0.02,d.z))*0.92,1.0-exp(-dist*0.004));
        gl_FragColor=vec4(c*uH*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  terrain.renderOrder = -2;
  group.add(terrain);

  // --- Herbe : brins qui se couchent dans le vent ----------------------------
  const BLADES = 22000;
  const bg = new THREE.BufferGeometry();
  // un brin : bande effilée de 4 segments
  const v = [], idx = [];
  for (let j = 0; j <= 4; j++) { const y = j / 4, w = 0.5 * (1 - y * 0.92); v.push(-w, y, 0, w, y, 0); }
  for (let j = 0; j < 4; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  bg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); bg.setIndex(idx);
  const ig = new THREE.InstancedBufferGeometry().copy(bg);
  const off = new Float32Array(BLADES * 4), prm = new Float32Array(BLADES * 4);
  for (let i = 0; i < BLADES; i++) {
    const r = 2.3 + Math.pow(Math.random(), 1.9) * 30, a = Math.random() * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    off.set([x, height(x, z), z, Math.random() * Math.PI * 2], i * 4);
    prm.set([0.02 + Math.random() * 0.025, 0.22 + Math.random() * 0.35, Math.random(), Math.random()], i * 4);
  }
  ig.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  ig.setAttribute('aPrm', new THREE.InstancedBufferAttribute(prm, 4));
  ig.instanceCount = BLADES;
  const grass = new THREE.Mesh(ig, new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uH, uSun },
    vertexShader: NOISE + `
      attribute vec4 aOff,aPrm; uniform float uTime; varying float vY; varying float vT; varying float vD;
      void main(){
        vec3 p=position; vY=p.y; vT=aPrm.z;
        float cs=cos(aOff.w), sn=sin(aOff.w);
        vec3 b=vec3(p.x*aPrm.x*cs, p.y*aPrm.y, p.x*aPrm.x*sn);
        // vent : rafales qui traversent le champ, plus un frémissement
        float gust=snoise(vec3(aOff.xz*0.12-vec2(uTime*0.55,uTime*0.3),uTime*0.1))*0.5+0.5;
        float lean=(0.25+0.75*gust)*0.55+0.08*sin(uTime*3.1+aPrm.w*20.0);
        float k=p.y*p.y;
        b.x+=lean*k*aPrm.y*0.9; b.z+=lean*k*aPrm.y*0.5; b.y-=lean*lean*k*aPrm.y*0.3;
        vec3 w=aOff.xyz+b;
        vD=length(w-cameraPosition);
        gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(w,1.0);
      }`,
    fragmentShader: `
      uniform float uH,uFade; varying float vY; varying float vT; varying float vD;
      void main(){
        vec3 base=mix(vec3(0.05,0.14,0.03),vec3(0.12,0.27,0.06),vT);
        vec3 tip=mix(vec3(0.45,0.66,0.2),vec3(0.62,0.74,0.3),vT);
        vec3 c=mix(base,tip,vY*vY);
        c*=0.85+0.3*smoothstep(0.6,1.0,vY);
        gl_FragColor=vec4(c*uH*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  grass.frustumCulled = false; grass.renderOrder = -1;
  group.add(grass);

  function update(h) {
    uH.value = h;
    group.visible = h > 0.01;
  }
  return { update };
}
