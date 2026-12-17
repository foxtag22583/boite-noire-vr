import * as THREE from 'three';

// Monde « foule » : la boîte est posée au milieu d'un lieu de passage.
// Des ombres de passants la frôlent, et en face, deux personnes parlent et rient ensemble,
// dans une lumière chaude, de l'autre côté de la vitre.

const HAZE = 'vec3(0.085,0.095,0.1)';
const COUPLE = [new THREE.Vector3(-0.36, 0, -4.4), new THREE.Vector3(0.36, 0, -4.55)];

export function createCrowd(scene, U, NOISE) {
  const uF = { value: 0 };
  const group = new THREE.Group();
  scene.add(group);

  // --- Fond : brume de grande salle, lumières floues au loin -------------------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U, uF },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + `
      uniform float uF,uFade,uTime; varying vec3 vW;
      void main(){
        vec3 d=normalize(vW-cameraPosition); float y=d.y;
        vec3 c=mix(${HAZE}*1.25,vec3(0.02,0.022,0.026),smoothstep(0.0,0.55,y));
        float band=smoothstep(0.25,0.0,abs(y-0.06));
        float band2=smoothstep(0.12,0.0,abs(y-0.05));
        float n=snoise(d*38.0);
        float lights=smoothstep(0.72,0.9,n)*band2;
        c+=mix(vec3(1.0,0.72,0.42),vec3(0.75,0.85,1.0),step(0.0,snoise(d*3.0)))*lights*0.5;
        c+=vec3(0.06,0.065,0.07)*smoothstep(0.3,0.0,abs(y-0.04));
        gl_FragColor=vec4(c*uF*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -3; sky.frustumCulled = false;
  group.add(sky);

  // --- Sol : dalles sombres, flaques de lumière, lumière chaude sous le couple --------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.ShaderMaterial({
    uniforms: { ...U, uF, uC: { value: COUPLE[0].clone().lerp(COUPLE[1], 0.5) } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      uniform float uF,uFade; uniform vec3 uC; varying vec3 vW;
      void main(){
        vec2 p=vW.xz;
        vec2 g=abs(fract(p/1.2)-0.5)/fwidth(p/1.2);
        float tile=1.0-clamp(min(g.x,g.y),0.0,1.0);
        vec3 c=vec3(0.035,0.037,0.04)+vec3(0.02)*tile;
        vec2 cell=fract(p/9.0)-0.5;
        c+=vec3(0.55,0.62,0.7)*0.05*smoothstep(0.32,0.0,length(cell));
        float dc=length(p-uC.xz);
        c+=vec3(1.0,0.62,0.32)*0.42*exp(-dc*dc*0.45);
        float dist=length(vW-cameraPosition);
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
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g2 = c.getContext('2d'); const gr = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,170,90,0.9)'); gr.addColorStop(0.4, 'rgba(255,140,70,0.25)'); gr.addColorStop(1, 'rgba(255,120,60,0)');
  g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  glow.position.set(0, 1.3, -5.4); glow.scale.set(4.5, 3.6, 1);
  group.add(glow);

  // --- Silhouettes : passants (mode 0) et le couple (modes 1 et 2) -----------------
  const WALKERS = 30, N = WALKERS + 2;
  const geo = new THREE.PlaneGeometry(0.8, 1.9); geo.translate(0, 0.95, 0);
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
  for (let k = 0; k < 2; k++) { aMode[WALKERS + k] = k + 1; aSeed[WALKERS + k] = 0.3 + k * 0.4; }
  geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(aPh, 1));
  geo.setAttribute('aMode', new THREE.InstancedBufferAttribute(aMode, 1));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...U, uF },
    vertexShader: `
      attribute float aPh,aMode,aSeed; uniform float uTime;
      varying vec2 vQ; varying float vPh,vMode,vLaugh,vDist,vSeed;
      void main(){
        vQ=(uv-vec2(0.5,0.0))*vec2(0.8,1.9); vPh=aPh; vMode=aMode; vSeed=aSeed;
        // éclats de rire du couple : par vagues, pas en continu
        float env=smoothstep(0.35,0.9,sin(uTime*0.33+aSeed*5.0)*0.6+sin(uTime*0.71+aSeed*2.0)*0.4);
        vLaugh=aMode>0.5?env:0.0;
        vec3 p=position;
        p.y+=vLaugh*abs(sin(uTime*9.0+aSeed*3.0))*0.035;
        vec4 w=modelMatrix*instanceMatrix*vec4(p,1.0);
        vDist=length(w.xyz-cameraPosition);
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      uniform float uF,uFade,uTime; varying vec2 vQ; varying float vPh,vMode,vLaugh,vDist,vSeed;
      float cap(vec2 p,vec2 a,vec2 b,float r){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);return length(pa-ba*h)-r;}
      float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b;return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r;}
      void main(){
        vec2 q=vQ;
        float talk=step(0.5,vMode);
        float side=vMode>1.5?-1.0:1.0;     // les deux se font face
        q.x*=mix(1.0,side,talk);
        float sw=sin(vPh)*(1.0-talk);
        // tête : penchée vers l'autre quand ils parlent, rejetée en arrière quand ils rient
        vec2 head=vec2(0.0,1.63)+talk*vec2(0.035+0.03*sin(uTime*1.3+vSeed*9.0),0.0)+vLaugh*vec2(-0.03,0.015);
        float d=length(q-head)-0.105;
        vec2 tq=vec2(q.x*(1.0+0.45*clamp(1.42-q.y,0.0,0.6)),q.y);
        d=min(d,box(tq-vec2(0.0,1.2),vec2(0.15,0.19),0.08));
        d=min(d,cap(q,vec2(-0.17,1.4),vec2(0.17,1.4),0.075));
        d=min(d,box(q-vec2(0.0,0.97),vec2(0.12,0.07),0.06));
        d=min(d,cap(q,vec2(0.0,1.45),vec2(0.0,1.55),0.05));
        d=min(d,cap(q,vec2(0.075,0.98),vec2(0.085+sw*0.2,0.06),0.085));
        d=min(d,cap(q,vec2(-0.075,0.98),vec2(-0.085-sw*0.2,0.06),0.085));
        // bras : balancés en marchant ; quand on parle, une main bouge et ponctue
        vec2 hand=mix(vec2(0.2-sw*0.16,0.82),vec2(0.3+0.06*sin(uTime*2.1+vSeed*7.0),1.12+0.1*sin(uTime*3.3+vSeed*4.0)),talk);
        d=min(d,cap(q,vec2(0.2,1.36),hand,0.06));
        d=min(d,cap(q,vec2(-0.19,1.36),vec2(-0.21+sw*0.16,0.82),0.06));
        float soft=mix(0.07,0.035,talk)+vDist*0.004;
        float a=smoothstep(soft,-soft,d);
        if(a<0.01) discard;
        vec3 col=vec3(0.012,0.012,0.014);
        float rim=smoothstep(-0.06,0.0,d)*talk;
        col=mix(col,vec3(0.06,0.035,0.022),talk)+vec3(1.0,0.6,0.3)*rim*0.35;
        float fogA=exp(-vDist*0.03);
        a*=mix(0.7,1.0,talk)*mix(0.45,1.0,fogA);
        gl_FragColor=vec4(col*uFade,a*uF);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.frustumCulled = false; mesh.renderOrder = 1;
  group.add(mesh);

  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), sc = new THREE.Vector3(), camPos = new THREE.Vector3();

  function update(dt, t, foule, cam) {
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
  }

  return { update };
}
