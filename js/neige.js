import * as THREE from 'three';

// Monde « neige » (solitude) : la boîte seule sur une plaine enneigée, immense et silencieuse.
// Ciel blanc couvert, neige qui tombe lentement, aucun repère jusqu'à l'horizon.

export function createSnow(scene, U, NOISE) {
  const uN = { value: 0 };
  const group = new THREE.Group();
  scene.add(group);

  const SKY = `
    vec3 skyN(vec3 d){
      float y=max(d.y,0.0);
      return mix(vec3(0.68,0.71,0.77),vec3(0.34,0.38,0.47),pow(y,0.6));
    }`;

  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U, uN },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + SKY + `
      uniform float uN,uFade,uTime; varying vec3 vW;
      void main(){
        vec3 d=normalize(vW-cameraPosition);
        vec3 c=skyN(d);
        // voile nuageux très lent
        float n=snoise(vec3(d.xz/max(d.y,0.08)*0.35+uTime*0.004,uTime*0.01));
        c+=vec3(0.05)*n*smoothstep(0.02,0.4,d.y);
        if(d.y<0.0) c=vec3(0.78,0.8,0.84);
        gl_FragColor=vec4(c*uN*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -3; sky.frustumCulled = false;
  group.add(sky);

  // Plaine : légères congères, traces du vent, brume blanche au loin
  const pg = new THREE.PlaneGeometry(800, 800, 160, 160); pg.rotateX(-Math.PI / 2);
  const pp = pg.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    let x = pp.getX(i), z = pp.getZ(i);
    const r = Math.hypot(x, z), k = r > 0 ? Math.pow(r / 400, 1.7) * 400 / r : 0;
    x *= k; z *= k;
    const dr = Math.sin(x * 0.07 + Math.sin(z * 0.03) * 2) * 0.25 + Math.sin(z * 0.11 + x * 0.02) * 0.12;
    pp.setXYZ(i, x, dr * Math.min(1, Math.max(0, (Math.hypot(x, z) - 2.5) / 6)) - 0.02, z);
  }
  pg.computeVertexNormals();
  const plain = new THREE.Mesh(pg, new THREE.ShaderMaterial({
    uniforms: { ...U, uN },
    vertexShader: `varying vec3 vW; varying vec3 vN; void main(){ vN=normal; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + SKY + `
      uniform float uN,uFade; varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 n=normalize(vN);
        float l=0.75+0.25*dot(n,normalize(vec3(-0.3,1.0,0.2)));
        float g=snoise(vec3(vW.xz*2.5,0.0))*0.5+0.5;
        vec3 c=vec3(0.93,0.95,0.98)*l+vec3(0.04)*g;
        c+=vec3(1.0)*pow(g,30.0)*0.25;
        float dist=length(vW-cameraPosition);
        vec3 d=normalize(vW-cameraPosition);
        c=mix(c,skyN(vec3(d.x,0.0,d.z))*1.08,1.0-exp(-dist*0.008));
        gl_FragColor=vec4(c*uN*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  plain.renderOrder = -2;
  group.add(plain);

  // Flocons tout autour de la boîte (dehors), qui tombent en dérivant
  const F = 6000;
  const fg = new THREE.BufferGeometry();
  const fp = new Float32Array(F * 3), fs = new Float32Array(F * 4);
  for (let i = 0; i < F; i++) {
    fp.set([Math.random(), Math.random(), Math.random()], i * 3);
    fs.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  fg.setAttribute('seed', new THREE.BufferAttribute(fs, 4));
  const flakes = new THREE.Points(fg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...U, uN, uPR: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `
      attribute vec4 seed; uniform float uTime,uPR; varying float vA;
      void main(){
        float R=22.0,H=12.0;
        vec3 p=position;
        float y=fract(p.y-uTime*(0.018+0.012*seed.x))*H;
        vec3 w=vec3((p.x-0.5)*2.0*R, y, (p.z-0.5)*2.0*R);
        w.x+=sin(uTime*0.4+seed.y*30.0)*0.35+uTime*0.08; w.z+=cos(uTime*0.3+seed.z*30.0)*0.3;
        w.x=mod(w.x+R,2.0*R)-R;
        vec4 mv=viewMatrix*vec4(w,1.0);
        float dist=-mv.z;
        vA=smoothstep(0.3,1.2,dist)*smoothstep(0.0,0.6,y)*smoothstep(H,H-2.0,y)*exp(-dist*0.04);
        gl_PointSize=min(24.0,(0.5+seed.w)*uPR*14.0/max(dist,0.1));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform float uN,uFade; varying float vA;
      void main(){
        float r=length(gl_PointCoord-0.5);
        float a=smoothstep(0.5,0.1,r)*vA*0.9;
        gl_FragColor=vec4(vec3(1.0),a*uN*uFade);
      }`,
  }));
  flakes.frustumCulled = false;
  group.add(flakes);

  function update(dt, t, k) {
    uN.value = k;
    group.visible = k > 0.01;
  }
  return { update };
}
