import * as THREE from 'three';

// Monde « forêt » (curiosité) : une forêt la nuit, des troncs qui se perdent dans la brume bleue,
// et des lucioles qui s'approchent de la boîte, puis s'échappent dès qu'on les suit du regard.

export function createForest(scene, U, NOISE) {
  const uK = { value: 0 };
  const group = new THREE.Group();
  scene.add(group);
  const FOG = 'vec3(0.012,0.03,0.04)';

  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U, uK },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + `
      uniform float uK,uFade,uTime; varying vec3 vW;
      void main(){
        vec3 d=normalize(vW-cameraPosition);
        vec3 c=mix(${FOG}*1.3,vec3(0.005,0.012,0.03),smoothstep(0.0,0.6,d.y));
        // la lune, voilée derrière la canopée
        vec3 m=normalize(vec3(-0.3,0.75,-0.5));
        float s=max(dot(d,m),0.0);
        float leaves=smoothstep(-0.1,0.5,snoise(d*9.0))*smoothstep(0.15,0.5,d.y);
        c+=vec3(0.55,0.65,0.8)*(pow(s,40.0)*0.6+pow(s,6.0)*0.08)*(1.0-leaves*0.85);
        c*=1.0-leaves*0.7*smoothstep(0.2,0.6,d.y);
        gl_FragColor=vec4(c*uK*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -3; sky.frustumCulled = false;
  group.add(sky);

  // Sol : humus sombre, mousse, brume au ras du sol
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.ShaderMaterial({
    uniforms: { ...U, uK },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + `
      uniform float uK,uFade; varying vec3 vW;
      void main(){
        float n=snoise(vec3(vW.xz*0.6,0.0))*0.5+0.5, n2=snoise(vec3(vW.xz*3.0,1.0))*0.5+0.5;
        vec3 c=mix(vec3(0.012,0.02,0.012),vec3(0.03,0.055,0.03),n*n2);
        c+=vec3(0.04,0.06,0.09)*smoothstep(0.75,1.0,n)*0.4;
        float dist=length(vW-cameraPosition);
        c=mix(c,${FOG},1.0-exp(-dist*0.09));
        gl_FragColor=vec4(c*uK*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.renderOrder = -2;
  group.add(ground);

  // Troncs
  const TREES = 150;
  const tg = new THREE.CylinderGeometry(0.75, 1, 1, 10, 1, true); tg.translate(0, 0.5, 0);
  const trees = new THREE.InstancedMesh(tg, new THREE.ShaderMaterial({
    uniforms: { ...U, uK },
    vertexShader: `varying vec3 vW; varying vec3 vN; void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix*instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + `
      uniform float uK,uFade; varying vec3 vW; varying vec3 vN;
      void main(){
        float bark=snoise(vec3(atan(vN.z,vN.x)*3.0,vW.y*1.5,vW.x+vW.z))*0.5+0.5;
        vec3 c=vec3(0.008,0.007,0.006)*(0.6+0.8*bark);
        c+=vec3(0.1,0.14,0.2)*pow(max(dot(normalize(vN),normalize(vec3(-0.3,0.75,-0.5))),0.0),2.0)*0.06;
        float dist=length(vW-cameraPosition);
        c=mix(c,${FOG}*(0.6+0.8*smoothstep(3.0,0.0,vW.y)),1.0-exp(-dist*0.06));
        gl_FragColor=vec4(c*uK*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), TREES);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < TREES; i++) {
      const r = 3.6 + Math.pow(Math.random(), 0.9) * 45, a = Math.random() * Math.PI * 2;
      const w = 0.15 + Math.random() * 0.35, h = 14 + Math.random() * 10;
      q.setFromEuler(e.set((Math.random() - 0.5) * 0.06, Math.random() * 6, (Math.random() - 0.5) * 0.06));
      m.compose(new THREE.Vector3(Math.cos(a) * r, -0.05, Math.sin(a) * r), q, new THREE.Vector3(w, h, w));
      trees.setMatrixAt(i, m);
    }
  }
  trees.renderOrder = -1;
  group.add(trees);

  // Lucioles : chacune erre, s'approche de la boîte, et fuit quand on la regarde
  const FF = 46;
  const fg = new THREE.BufferGeometry();
  const fp = new Float32Array(FF * 3), fa = new Float32Array(FF), fs = new Float32Array(FF);
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  fg.setAttribute('aA', new THREE.BufferAttribute(fa, 1));
  fg.setAttribute('aS', new THREE.BufferAttribute(fs, 1));
  const flies = [];
  for (let i = 0; i < FF; i++) {
    const r = 4 + Math.random() * 14, a = Math.random() * Math.PI * 2;
    flies.push({ p: new THREE.Vector3(Math.cos(a) * r, 0.4 + Math.random() * 2.2, Math.sin(a) * r), v: new THREE.Vector3(),
      mode: 0, timer: Math.random() * 8, light: Math.random(), seed: Math.random() });
    fs[i] = Math.random();
  }
  const fMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...U, uK, uPR: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `
      attribute float aA,aS; uniform float uPR,uTime; varying float vA;
      void main(){
        vec4 mv=viewMatrix*vec4(position,1.0);
        float blink=0.35+0.65*pow(0.5+0.5*sin(uTime*(1.3+aS*1.7)+aS*40.0),3.0);
        vA=aA*blink;
        gl_PointSize=min(80.0,uPR*70.0/max(-mv.z,0.2));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform float uK,uFade; varying float vA;
      void main(){
        float r=length(gl_PointCoord-0.5);
        float core=smoothstep(0.1,0.0,r), glow=smoothstep(0.5,0.0,r);
        vec3 c=vec3(0.75,1.0,0.35)*(core*1.6+glow*glow*0.6);
        gl_FragColor=vec4(c*vA*uK*uFade,1.0);
      }`,
  });
  const fPts = new THREE.Points(fg, fMat); fPts.frustumCulled = false;
  group.add(fPts);

  const camP = new THREE.Vector3(), fwd = new THREE.Vector3(), d = new THREE.Vector3(), goal = new THREE.Vector3();
  function update(dt, t, k, cam, half) {
    uK.value = k;
    group.visible = k > 0.01;
    if (!group.visible) return;
    cam.getWorldPosition(camP); cam.getWorldDirection(fwd);
    flies.forEach((f, i) => {
      d.copy(f.p).sub(camP); const dist = d.length(); d.divideScalar(dist);
      const looked = fwd.dot(d) > 0.965 - Math.min(0.04, 0.4 / dist);
      f.timer -= dt;
      if (looked && f.mode !== 2) { f.mode = 2; f.timer = 2.5 + Math.random() * 2; }
      if (f.timer <= 0) { f.mode = f.mode === 1 ? 0 : (Math.random() < 0.45 ? 1 : 0); f.timer = 4 + Math.random() * 7; }
      if (f.mode === 1) {
        // curiosité : vient tout près de la vitre
        goal.set(f.p.x, 0, f.p.z).normalize().multiplyScalar(half + 0.35); goal.y = 1.1 + Math.sin(t * 0.5 + i) * 0.6;
        f.v.lerp(goal.sub(f.p).multiplyScalar(0.35), dt * 0.8);
      } else if (f.mode === 2) {
        // fuite : s'échappe loin du regard
        f.v.lerp(d.clone().multiplyScalar(3.2).add(new THREE.Vector3(Math.sin(i) * 0.8, 0.6, Math.cos(i) * 0.8)), dt * 3);
      } else {
        f.v.lerp(new THREE.Vector3(Math.sin(t * 0.3 + i * 1.7), Math.sin(t * 0.5 + i) * 0.3, Math.cos(t * 0.27 + i * 2.3)).multiplyScalar(0.35), dt * 0.6);
      }
      f.p.addScaledVector(f.v, dt);
      const r = Math.hypot(f.p.x, f.p.z);
      if (r < half + 0.25) { f.p.x *= (half + 0.25) / r; f.p.z *= (half + 0.25) / r; }
      if (r > 24) { f.p.x *= 23 / r; f.p.z *= 23 / r; f.mode = 1; }
      f.p.y = Math.min(4, Math.max(0.25, f.p.y));
      const target = f.mode === 2 ? 0.25 : 1;
      f.light += (target - f.light) * Math.min(1, dt * (f.mode === 2 ? 2 : 0.6));
      fp[i * 3] = f.p.x; fp[i * 3 + 1] = f.p.y; fp[i * 3 + 2] = f.p.z; fa[i] = f.light;
    });
    fg.attributes.position.needsUpdate = true; fg.attributes.aA.needsUpdate = true;
  }
  return { update };
}
