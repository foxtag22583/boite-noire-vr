import * as THREE from 'three';

// Monde « fils » (l'émotion Claude) : la boîte flotte doucement dans une lumière ambrée.
// De fins fils de lumière partent de toi vers des milliers de petites lueurs lointaines,
// comme des idées qui se rejoignent. Ils s'animent quand tu bouges, comme s'ils t'écoutaient.

export function createThreads(scene, U, NOISE) {
  const uK = { value: 0 }, uAct = { value: 0 }, uO = { value: new THREE.Vector3(0, 1.2, 0) };
  const group = new THREE.Group();
  scene.add(group);
  const world = new THREE.Group(); // ce qui flotte autour de la boîte
  group.add(world);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U, uK },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + `
      uniform float uK,uFade,uTime; varying vec3 vW;
      void main(){
        vec3 d=normalize(vW-cameraPosition);
        float n=snoise(d*1.6+vec3(0.0,uTime*0.01,0.0))*0.5+0.5;
        float n2=snoise(d*4.0-vec3(uTime*0.015))*0.5+0.5;
        vec3 c=mix(vec3(0.03,0.015,0.005),vec3(0.32,0.16,0.04),pow(n,2.2));
        c+=vec3(0.5,0.3,0.1)*pow(n*n2,4.0)*0.6;
        c*=0.75+0.25*smoothstep(-0.6,0.4,d.y);
        gl_FragColor=vec4(c*uK*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -3; sky.frustumCulled = false;
  group.add(sky);

  // Milliers de lueurs lointaines
  const L = 3000, LINKED = 160;
  const lp = new Float32Array(L * 3), ls = new Float32Array(L);
  const far = [];
  for (let i = 0; i < L; i++) {
    const v = new THREE.Vector3().randomDirection();
    v.y = v.y * 0.8 + 0.1;
    v.normalize().multiplyScalar(14 + Math.pow(Math.random(), 0.6) * 60);
    lp.set([v.x, v.y + 1.2, v.z], i * 3); ls[i] = Math.random();
    far.push(v);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  lg.setAttribute('seed', new THREE.BufferAttribute(ls, 1));
  const lights = new THREE.Points(lg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...U, uK, uAct, uPR: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `
      attribute float seed; uniform float uTime,uPR,uAct; varying float vA; varying float vS;
      void main(){
        vS=seed;
        vec4 mv=viewMatrix*modelMatrix*vec4(position,1.0);
        vA=(0.45+0.55*sin(uTime*(0.4+seed)+seed*50.0))*(1.0+uAct*0.8);
        gl_PointSize=min(14.0,uPR*(1.0+seed*2.5)*55.0/max(-mv.z,1.0));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform float uK,uFade; varying float vA; varying float vS;
      void main(){
        float r=length(gl_PointCoord-0.5);
        float a=smoothstep(0.5,0.0,r); a*=a;
        vec3 c=mix(vec3(1.0,0.7,0.35),vec3(1.0,0.93,0.8),vS);
        gl_FragColor=vec4(c*a*vA*uK*uFade,1.0);
      }`,
  }));
  lights.frustumCulled = false;
  world.add(lights);

  // Fils : de toi vers une partie des lueurs ; une pulsation remonte le long de chaque fil
  const tp = new Float32Array(LINKED * 2 * 3), tt = new Float32Array(LINKED * 2), tsd = new Float32Array(LINKED * 2);
  for (let k = 0; k < LINKED; k++) {
    const i = Math.floor(Math.random() * L);
    tp.set([0, 0, 0, lp[i * 3], lp[i * 3 + 1], lp[i * 3 + 2]], k * 6);
    tt[k * 2] = 0; tt[k * 2 + 1] = 1;
    tsd[k * 2] = tsd[k * 2 + 1] = Math.random();
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(tp, 3));
  tg.setAttribute('along', new THREE.BufferAttribute(tt, 1));
  tg.setAttribute('seed', new THREE.BufferAttribute(tsd, 1));
  const threads = new THREE.LineSegments(tg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...U, uK, uAct, uO },
    vertexShader: `
      attribute float along,seed; uniform vec3 uO; varying float vT; varying float vS;
      void main(){
        vT=along; vS=seed;
        vec4 w=modelMatrix*vec4(position,1.0);
        if(along<0.5) w=vec4(uO,1.0);
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      uniform float uK,uFade,uTime,uAct; varying float vT; varying float vS;
      void main(){
        float base=(0.16+0.2*uAct)*(1.0-vT*0.7)*smoothstep(0.0,0.04,vT);
        float ph=fract(vT*2.0-uTime*(0.06+0.25*uAct)-vS);
        float pulse=smoothstep(0.06,0.0,abs(ph-0.5))*(0.6+1.0*uAct);
        float on=0.5+0.5*sin(uTime*0.2+vS*30.0);
        vec3 c=vec3(1.0,0.74,0.38)*(base+pulse*on);
        gl_FragColor=vec4(c*uK*uFade,1.0);
      }`,
  }));
  threads.frustumCulled = false;
  world.add(threads);

  const camP = new THREE.Vector3(), lastP = new THREE.Vector3(), q = new THREE.Quaternion(), lastQ = new THREE.Quaternion();
  let act = 0;
  function update(dt, t, k, cam) {
    uK.value = k;
    group.visible = k > 0.01;
    if (!group.visible) return;
    cam.getWorldPosition(camP); cam.getWorldQuaternion(q);
    // mouvement de la tête : position et rotation
    const move = camP.distanceTo(lastP) / Math.max(dt, 0.001) + q.angleTo(lastQ) / Math.max(dt, 0.001) * 0.6;
    lastP.copy(camP); lastQ.copy(q);
    act += (Math.min(1, move * 0.8) - act) * Math.min(1, dt * (move > act ? 4 : 0.7));
    uAct.value = act;
    uO.value.set(camP.x, camP.y - 0.45, camP.z);
    // la boîte flotte : le monde autour monte et descend doucement
    world.position.y = Math.sin(t * 0.22) * 0.35;
    world.rotation.y = t * 0.004;
  }
  return { update };
}
