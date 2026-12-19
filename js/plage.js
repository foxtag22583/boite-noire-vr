import * as THREE from 'three';
import { PERSON_GLSL } from './silhouette.js';
import { Builder, curve, rng } from './formes.js';

// Monde « plage » : la boîte est posée sur le sable, la nuit.
// En face : la mer, et un croissant de lune juste au-dessus de l'horizon, dont le reflet vient jusqu'au sable.
// De petites vagues s'étalent sur la plage. Derrière, à une dizaine de mètres, des gens marchent
// sur la promenade, sous les lampadaires et les palmiers ; plus loin encore, la ville.

const MOON = new THREE.Vector3(0.07, 0.105, -1).normalize();
export const WAVE_PERIOD = 7.5;   // secondes entre deux vagues

// Ciel de nuit : couleur de l'horizon selon la direction (lune devant, ville derrière)
const NIGHT_GLSL = /* glsl */`
uniform vec3 uMoon;
float h11(float n){return fract(sin(n*91.345)*47453.5453);}
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 horizonCol(vec3 d){
  vec2 h=normalize(d.xz+vec2(1e-5));
  float m=max(dot(h,normalize(uMoon.xz)),0.0);
  float city=smoothstep(-0.9,1.0,h.y);
  return vec3(0.014,0.024,0.046)+vec3(0.1,0.12,0.16)*pow(m,5.0)+vec3(0.15,0.085,0.042)*city*city*city;
}
vec3 skyCol(vec3 d){
  float y=max(d.y,0.0);
  vec2 h=normalize(d.xz+vec2(1e-5));
  float m=max(dot(h,normalize(uMoon.xz)),0.0), city=smoothstep(-0.9,1.0,h.y);
  vec3 c=mix(vec3(0.014,0.024,0.046)+vec3(0.1,0.12,0.16)*pow(m,5.0),vec3(0.003,0.006,0.018),pow(y,0.42));
  return c+vec3(0.15,0.085,0.042)*city*city*city*exp(-y*4.5);
}
`;

// Le rivage : pente du sable, petites vagues qui arrivent, nappe d'eau qui monte et redescend
const SHORE_GLSL = /* glsl */`
uniform float uWT;
const float L0=-0.32; const float RISE=0.17; const float SPACING=11.0;
float sandH(vec2 p){
  float s=max(-p.y-3.0,0.0), b=max(p.y-2.0,0.0);
  float und=0.05*sin(p.x*0.31+0.7)*sin(p.y*0.27+1.9)*smoothstep(2.5,6.0,length(p));
  return -0.03-0.07*s*s/(s+1.0)+0.3*(1.0-exp(-b*0.1))+und;
}
// distance au large, en mètres, depuis le bord moyen de l'eau (positive dans la mer)
float offshore(vec2 p){ return (L0-sandH(p))/0.07+1.4*sin(p.x*0.07+0.4)+0.5*sin(p.x*0.21+1.0); }
float runShape(float u){ return u<0.16?sin(u/0.16*1.5708):pow(1.0-(u-0.16)/0.84,1.6); }
// niveau de l'eau : mer, crête de la vague (cr de 0 à 1), montée sur le sable (rise)
float waterLevel(vec2 p,out float cr,out float rise){
  float s=offshore(p);
  float ph=s/SPACING+uWT; float idx=floor(ph+0.5);
  float c=max(cos(6.2831853*fract(ph)),0.0); c=c*c; c=c*c*c;
  float A=0.13*smoothstep(0.0,3.0,s)*exp(-max(s,0.0)*0.05)*(0.6+0.4*h11(idx));
  cr=c*(0.6+0.4*h11(idx));
  float n=floor(uWT), u=fract(uWT);
  rise=RISE*(0.6+0.4*h11(n))*runShape(u)*(1.0+0.35*sin(p.x*0.45+n*2.1)+0.2*sin(p.x*1.1-n*1.3))*smoothstep(7.0,0.0,s);
  return L0+c*A+rise+0.012*sin(p.x*0.2+p.y*0.13+uWT*5.0)*smoothstep(0.0,6.0,s);
}
float lampPool(vec2 p){
  float dx=mod(p.x+4.5,9.0)-4.5, dz=p.y-13.4, a=0.0;
  for(int i=-1;i<=1;i++){ float x=dx+float(i)*9.0; float d2=x*x+dz*dz+17.6; a+=30.0/(d2*sqrt(d2)); }
  return a*smoothstep(100.0,88.0,abs(p.x));
}
`;

const VW = `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

export function createBeach(scene, U, NOISE) {
  const uK = { value: 0 }, uMoon = { value: MOON }, uWT = { value: 0 };
  const group = new THREE.Group();
  scene.add(group);
  const R = rng(20261219);

  // --- Ciel : nuit profonde, étoiles, croissant de lune bas sur la mer -----------------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U, uK, uMoon },
    vertexShader: VW,
    fragmentShader: NOISE + NIGHT_GLSL + /* glsl */`
      uniform float uK,uFade,uTime; varying vec3 vW;
      float h31(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      void main(){
        vec3 d=normalize(vW-cameraPosition);
        vec3 c=skyCol(d);
        float md=acos(clamp(dot(d,uMoon),-1.0,1.0));
        float seaward=smoothstep(0.3,-0.6,d.z);
        // voie lactée, très pâle
        float band=exp(-pow(dot(d,normalize(vec3(0.75,0.35,0.55)))*3.2,2.0));
        float mw=snoise(d*3.5)*0.5+0.5;
        c+=vec3(0.012,0.015,0.022)*band*mw*(0.4+mw)*smoothstep(0.05,0.4,d.y);
        // étoiles : petites, nombreuses, quelques-unes plus vives, elles scintillent
        vec3 sp=d*130.0; vec3 id=floor(sp); vec3 f=fract(sp)-0.5;
        float h=h31(id), h2=h31(id+7.0);
        vec3 o=(vec3(h31(id+1.0),h31(id+2.0),h31(id+3.0))-0.5)*0.5;
        float st=smoothstep(0.22,0.0,length(f-o))*step(0.955-0.02*band,h);
        float tw=0.7+0.3*sin(uTime*(1.0+3.0*h2)+h*90.0);
        vec3 sc=mix(vec3(0.8,0.88,1.0),vec3(1.0,0.9,0.75),h2);
        c+=sc*st*tw*(0.15+1.4*pow(h2,5.0))*smoothstep(0.015,0.22,d.y)*(0.35+0.65*seaward)*smoothstep(0.03,0.2,md);
        // voiles de nuages fins près de l'horizon, éclairés par la lune
        float cl=snoise(vec3(d.x*2.6+uTime*0.003,d.y*13.0,d.z*2.6))*0.5+0.5;
        cl=smoothstep(0.5,0.95,cl)*smoothstep(0.0,0.05,d.y)*smoothstep(0.3,0.08,d.y);
        c=mix(c,c*0.6+vec3(0.05,0.06,0.085)*(0.4+2.5*exp(-md*5.0)),cl*0.8);
        // la lune : un croissant couché, doré d'être si bas
        vec3 mr=normalize(cross(vec3(0.0,1.0,0.0),uMoon)); vec3 mu=cross(uMoon,mr);
        vec2 mp=vec2(dot(d,mr),dot(d,mu))/0.034;
        float disc=smoothstep(1.0,0.95,length(mp));
        float shade=smoothstep(1.02,0.93,length(mp-vec2(-0.3,0.42)));
        float front=step(0.0,dot(d,uMoon));
        c+=front*(vec3(1.0,0.86,0.6)*disc*(1.0-shade)*2.6+vec3(0.16,0.2,0.3)*disc*shade*0.12)*(1.0-cl*0.5);
        c+=vec3(0.55,0.55,0.6)*(exp(-md*16.0)*0.3+exp(-md*4.5)*0.07);
        // au loin sur l'eau, les feux de deux bateaux
        for(int i=0;i<2;i++){
          vec3 b=normalize(i==0?vec3(-0.62,0.0035,-1.0):vec3(0.95,0.003,-0.72));
          float bd=length(d-b);
          c+=(i==0?vec3(1.0,0.8,0.5):vec3(0.6,1.0,0.7))*smoothstep(0.0035,0.0008,bd)*1.6*(0.8+0.2*sin(uTime*0.7+float(i)*2.0));
        }
        gl_FragColor=vec4(c*uK*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1.5; sky.frustumCulled = false;   // après le sable et la mer : on ne calcule que le ciel visible
  group.add(sky);

  // --- Le sable et la mer : une seule surface ---------------------------------------------
  const zs = [], xs = [];
  for (let z = 84; z > -2; z -= 3.4) zs.push(z);
  for (let z = -2; z > -24; z -= 0.22) zs.push(z);
  for (let k = 0, z = -24; k < 44; k++) { zs.push(z); z -= 0.5 * Math.pow(1.14, k); }
  for (let i = -90; i <= 90; i++) { const u = i / 90; xs.push(Math.sign(u) * Math.pow(Math.abs(u), 1.9) * 420); }
  const sp = new Float32Array(xs.length * zs.length * 3), si = [];
  zs.forEach((z, j) => xs.forEach((x, i) => sp.set([x, 0, z], (j * xs.length + i) * 3)));
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    const a = j * xs.length + i, b = a + 1, c = a + xs.length, d = c + 1;
    si.push(a, b, c, b, d, c);
  }
  const shoreGeo = new THREE.BufferGeometry();
  shoreGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); shoreGeo.setIndex(si);
  const shore = new THREE.Mesh(shoreGeo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uK, uMoon, uWT },
    vertexShader: `float h11(float n){return fract(sin(n*91.345)*47453.5453);}` + SHORE_GLSL + /* glsl */`
      varying vec3 vW;
      void main(){
        vec3 p=position; float cr,rise;
        p.y=max(sandH(p.xz),waterLevel(p.xz,cr,rise));
        vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: NOISE + NIGHT_GLSL + SHORE_GLSL + /* glsl */`
      uniform float uK,uFade,uTime; varying vec3 vW;
      void main(){
        vec2 p=vW.xz; vec3 v=normalize(vW-cameraPosition); float dist=length(vW-cameraPosition);
        float hS=sandH(p), cr, rise; float lvl=waterLevel(p,cr,rise); float depth=lvl-hS;
        float s=offshore(p), u=fract(uWT);
        vec3 moonCol=vec3(1.0,0.88,0.66);
        float near=exp(-dist*0.2);
        // ---- le sable : rides du vent éclairées en rasant par la lune, grain, sable mouillé près de l'eau
        float warp=snoise(vec3(p*0.3,0.0));
        float rph=p.y*19.0+p.x*2.3+warp*4.0;
        float rs=(cos(rph)*0.035*near+cos(p.y*2.1-p.x*0.9+warp*2.0)*0.02*exp(-dist*0.05)+0.02*warp)*(0.4+0.6*smoothstep(0.9,-0.2,warp));
        vec3 Ns=normalize(vec3(-rs*0.3,1.0,-rs));
        float grain=h21(floor(p*110.0));
        float dif=max(dot(Ns,uMoon),0.0);
        float wetTop=L0+RISE*1.1;
        float wet=smoothstep(wetTop+0.03,wetTop-0.05,hS+0.012*warp);
        vec3 alb=mix(vec3(0.4,0.36,0.3),vec3(0.52,0.48,0.41),0.5+0.5*warp)*(0.88+0.24*grain*near);
        alb*=mix(1.0,0.4,wet);
        float lp=lampPool(p);
        vec3 sand=alb*(vec3(0.016,0.024,0.042)+vec3(0.8,0.86,1.0)*dif*0.62+vec3(1.0,0.66,0.34)*(lp*1.5+0.012*smoothstep(-4.0,10.0,p.y)));
        vec3 Rw=reflect(v,normalize(vec3(-rs*0.03,1.0,-rs*0.2)));
        float mdw=max(dot(Rw,uMoon),0.0);
        float graze=pow(1.0-max(-v.y,0.0),3.0);
        sand+=wet*(moonCol*(pow(mdw,110.0)*1.0+pow(mdw,14.0)*0.05)+skyCol(Rw)*0.3)*graze;
        vec3 c=sand;
        // ---- l'eau
        if(depth>0.0){
          float fall=exp(-dist*0.03), t=uTime;
          vec2 sl=vec2(0.25,1.0)*0.045*cos(dot(p,vec2(0.25,1.0))*0.55+t*0.9);
          sl+=vec2(-0.4,1.0)*0.04*cos(dot(p,vec2(-0.4,1.0))*1.25+t*1.3);
          sl+=vec2(0.9,0.6)*0.03*fall*cos(dot(p,vec2(0.9,0.6))*2.7+t*1.9);
          sl+=vec2(-0.7,0.8)*0.025*fall*cos(dot(p,vec2(-0.7,0.8))*5.3+t*2.6);
          if(fall>0.03) sl+=vec2(snoise(vec3(p*2.4,t*0.45)),snoise(vec3(p*2.4+31.0,t*0.45)))*0.075*fall;
          sl*=0.25+0.75*smoothstep(0.0,0.25,depth);
          vec3 N=normalize(vec3(-sl.x,1.0,-sl.y));
          vec3 Rf=reflect(v,N); Rf.y=abs(Rf.y)+0.002; Rf=normalize(Rf);
          float fres=0.03+0.97*pow(1.0-max(dot(-v,N),0.0),5.0);
          float md=max(dot(Rf,uMoon),0.0);
          float rough=mix(0.2,1.0,fall);
          vec3 refl=skyCol(Rf)+moonCol*(pow(md,80.0+700.0*rough)*26.0*rough+pow(md,70.0)*1.5+pow(md,10.0)*0.06);
          vec3 water=vec3(0.003,0.011,0.02)*(1.0-fres)+refl*fres;
          water+=vec3(0.012,0.035,0.045)*cr*smoothstep(0.0,2.0,s);
          c=mix(sand*0.75+refl*fres*0.6,water,1.0-exp(-depth*7.0));
          // écume : dentelle au bord de la nappe, crête qui déferle juste avant le sable
          if(s<9.0){
            float lace=1.0-abs(snoise(vec3(p*2.6+vec2(0.0,rise*6.0),t*0.25)));
            lace=lace*lace*lace;
            float fine=snoise(vec3(p*7.0,t*0.4))*0.5+0.5;
            float edge=smoothstep(0.03,0.0,depth)*mix(1.0,0.3,smoothstep(0.16,0.75,u));
            float sheet=smoothstep(0.0,0.02,depth)*smoothstep(0.6,-0.6,s)*smoothstep(0.7,0.95,lace+0.3*(1.0-u))*(1.0-0.6*u);
            float brk=cr*cr*smoothstep(5.5,1.5,s)*smoothstep(-0.4,0.7,s)*smoothstep(0.3,0.75,lace*0.75+fine*0.5);
            float foam=clamp(edge*(0.3+0.7*fine)+sheet*0.75+brk*1.2,0.0,1.0);
            vec3 foamCol=vec3(0.5,0.55,0.63)*(0.3+0.55*moonCol)+vec3(1.0,0.66,0.34)*lp;
            c=mix(c,foamCol,foam*0.9);
          }
        }
        c=mix(c,horizonCol(v),1.0-exp(-dist*(depth>0.0?0.0032:0.012)));
        gl_FragColor=vec4(c*uK*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  shore.renderOrder = -2; shore.frustumCulled = false;
  group.add(shore);

  // --- La promenade : un quai de pierre lisse, un peu plus haut que le sable --------------
  const prof = [[9.25, -0.7], [9.5, 0.3], [9.56, 0.42], [9.68, 0.46], [47, 0.46]];
  const qp = [], qi = [], XL = 520;
  prof.forEach(([z, y]) => { qp.push(-XL, y, z, XL, y, z); });   // XL : demi-longueur du quai
  for (let k = 0; k < prof.length - 1; k++) { const a = k * 2; qi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const quayGeo = new THREE.BufferGeometry();
  quayGeo.setAttribute('position', new THREE.Float32BufferAttribute(qp, 3)); quayGeo.setIndex(qi);
  const quay = new THREE.Mesh(quayGeo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uK, uMoon, uWT },
    vertexShader: VW,
    fragmentShader: NOISE + NIGHT_GLSL + SHORE_GLSL + /* glsl */`
      uniform float uK,uFade; varying vec3 vW;
      void main(){
        vec2 p=vW.xz; float dist=length(vW-cameraPosition);
        float topM=smoothstep(0.4,0.455,vW.y);
        float n=snoise(vec3(p.x*0.7,vW.y*2.5,p.y*0.7))*0.5+0.5;
        // dessus : béton clair, joints espacés ; face : pierre patinée, éclairée de face par la lune
        float joint=smoothstep(0.03,0.0,abs(fract(p.x/3.0)-0.5)*3.0-1.47)*topM;
        vec3 alb=mix(vec3(0.3,0.29,0.27),vec3(0.42,0.4,0.37),n)*(1.0-0.35*joint);
        alb*=mix(0.75+0.25*smoothstep(-0.4,0.4,vW.y),1.0,topM);
        float lp=lampPool(p)*mix(0.35,1.0,topM);
        float street=topM*exp(-max(44.0-p.y,0.0)*0.22)*0.25;      // la lumière des vitrines sur le trottoir
        float road=topM*smoothstep(17.5,18.5,p.y)*smoothstep(40.0,39.0,p.y);
        alb=mix(alb,vec3(0.11,0.11,0.12)*(0.8+0.4*n),road);
        vec3 c=alb*(vec3(0.012,0.017,0.03)+vec3(1.0,0.88,0.66)*mix(0.42,0.06,topM)+vec3(1.0,0.66,0.34)*(lp*2.2+0.03+street));
        c=mix(c,horizonCol(normalize(vW-cameraPosition)),1.0-exp(-dist*0.012));
        gl_FragColor=vec4(c*uK*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  quay.renderOrder = -2; quay.frustumCulled = false;
  group.add(quay);

  // --- La ville : trois rangées de façades le long du front de mer, de plus en plus hautes et lointaines
  const cityMat = (layer, hmin, hmax) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...U, uK, uMoon, uLayer: { value: layer }, uHs: { value: new THREE.Vector2(hmin, hmax) } },
    vertexShader: VW,
    fragmentShader: NIGHT_GLSL + /* glsl */`
      uniform float uK,uFade,uTime,uLayer; uniform vec2 uHs; varying vec3 vW;
      void main(){
        float y=vW.y-0.46, dist=length(vW-cameraPosition);
        float W=mix(8.0,13.0,h11(uLayer*3.1+1.0))*(1.0+uLayer*0.35);
        float x0=vW.x+uLayer*37.0;
        float id=floor(x0/W), x=fract(x0/W)*W;
        float h1=h21(vec2(id,uLayer)), h2=h21(vec2(id,uLayer+7.0)), h3=h21(vec2(id,uLayer+13.0));
        float wB=mix(0.74+0.24*h2,0.4+0.25*h2,step(1.5,uLayer))*W;      // au fond : des tours plus fines
        float H=(uHs.x+(uHs.y-uHs.x)*h1*h1)*smoothstep(520.0,300.0,abs(vW.x));
        // le haut n'est jamais un simple rectangle : toit à deux pentes, étage en retrait, ou toit plat à acrotère
        float xc=abs(x-wB*0.5), top=H, inset=0.0;
        if(h3<0.3) top=H+max(0.0,(wB*0.5-xc))*0.42-wB*0.1;
        else if(h3>0.55) inset=(1.2+1.8*h2)*smoothstep(H-3.3,H-3.1,y);
        float e=0.02+dist*0.0012;
        float body=smoothstep(0.0,e,x-inset)*smoothstep(0.0,e,wB-inset-x)*smoothstep(0.0,e,top-y);
        float topA=H+2.0+5.0*h3;
        float ant=(h2>0.62&&uLayer>0.5)?smoothstep(0.12,0.03,abs(x-wB*0.36))*step(y,topA)*step(H-0.5,y):0.0;
        float a=max(body,ant*0.8);
        if(a<0.01||y<-0.6) discard;
        // façade : teinte propre à chaque immeuble, réchauffée en bas par la rue
        vec3 c=mix(vec3(0.016,0.017,0.022),vec3(0.03,0.026,0.022),h2)*(0.8+0.4*h1);
        c+=vec3(0.2,0.12,0.055)*exp(-max(y,0.0)*0.16)*0.5*(1.0-0.4*uLayer);
        // fenêtres : petites, à meneau, peu sont allumées ; les autres restent des rectangles sombres
        vec2 ws=vec2(mix(1.9,2.7,h2),mix(2.9,3.3,h3));
        vec2 wc=vec2(x-inset,y-3.9)/ws; vec2 wid=floor(wc), wf=fract(wc);
        float hw=h21(wid+vec2(id*13.0+uLayer*5.0,1.0));
        float inWall=step(3.9,y)*step(y,H-0.7)*step(0.4+inset,x)*step(x,wB-0.4-inset);
        vec2 aa=max(fwidth(wc)*1.5,vec2(0.03));
        float gx=h1>0.72?0.1:0.28;
        float win=smoothstep(gx,gx+aa.x,wf.x)*smoothstep(1.0-gx,1.0-gx-aa.x,wf.x)*smoothstep(0.24,0.24+aa.y,wf.y)*smoothstep(0.76,0.76-aa.y,wf.y)*inWall;
        float mull=1.0-0.75*smoothstep(aa.x,0.0,abs(wf.x-0.5))*step(h1,0.72);
        float lit=step(mix(0.6,0.8,h3),hw);
        vec3 wcol=mix(vec3(1.0,0.72,0.4),vec3(0.78,0.87,1.0),step(0.8,fract(hw*7.3)));
        wcol=mix(wcol,vec3(1.0,0.5,0.28),step(0.88,fract(hw*3.1)));
        float flick=fract(hw*5.7)>0.94?0.6+0.4*sin(uTime*(3.0+hw*5.0))*sin(uTime*1.7+hw*9.0):1.0;
        float curtain=0.55+0.45*smoothstep(0.2,0.8,wf.y+0.3*sin(hw*40.0));
        c=mix(c,c*0.45,win*(1.0-lit));
        c+=wcol*win*lit*mull*flick*curtain*(0.35+0.75*fract(hw*11.0));
        // balcons : une ligne d'ombre sous certaines rangées de fenêtres
        if(h1>0.45&&h1<0.72) c*=1.0-0.5*smoothstep(0.06,0.0,abs(wf.y-0.16))*inWall;
        // rez-de-chaussée : vitrines chaudes, stores, quelques enseignes
        if(uLayer<0.5&&y<3.6&&y>0.0){
          float sw=mix(3.0,5.0,h3); float sid=floor(x/sw), sf=fract(x/sw); float hs=h21(vec2(sid+id*7.0,2.0));
          float shop=smoothstep(0.1,0.14,sf)*smoothstep(0.9,0.86,sf)*smoothstep(0.25,0.4,y)*smoothstep(2.7,2.55,y)*step(0.3,hs)*body;
          vec3 scol=hs>0.86?vec3(0.55,0.95,0.9):hs>0.72?vec3(1.0,0.55,0.65):vec3(1.0,0.76,0.48);
          c+=scol*shop*(0.3+0.35*smoothstep(2.7,0.3,y))*(0.6+0.4*fract(hs*9.0));
          float sign=smoothstep(0.3,0.33,sf)*smoothstep(0.7,0.67,sf)*smoothstep(2.95,3.0,y)*smoothstep(3.35,3.3,y)*step(0.6,hs);
          c+=scol*sign*0.9;
        }
        if(ant>0.0){
          float rl=smoothstep(0.6,0.15,length(vec2(x-wB*0.36,y-topA)));
          c+=vec3(1.0,0.1,0.05)*rl*(0.5+0.5*sin(uTime*2.0+id))*2.2;
        }
        // brume de ville : les rangées lointaines et les bouts de la rue se fondent dans la lueur
        c=mix(c,horizonCol(normalize(vW-cameraPosition))*0.9,1.0-exp(-dist*0.0045));
        gl_FragColor=vec4(c*uK*uFade,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  [[2, 190, 38, 92], [1, 96, 18, 44], [0, 46, 9, 19]].forEach(([layer, z, hmin, hmax], k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1100, hmax + 12), cityMat(layer, hmin, hmax));
    m.material.extensions = { derivatives: true };
    m.position.set(0, (hmax + 12) / 2 - 0.2, z); m.renderOrder = 0.1 + k * 0.1; m.frustumCulled = false;
    group.add(m);
  });

  // --- Lampadaires et palmiers ---------------------------------------------------------
  const deco = new Builder(), lampPos = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (let k = -10; k <= 10; k++) {
    const x = k * 9, z = 14.3;
    // mât fin qui se courbe vers la plage, et sa lanterne
    deco.tube(curve([V(x, 0.46, z), V(x, 2.4, z), V(x, 4.0, z - 0.03), V(x, 4.52, z - 0.35), V(x, 4.62, z - 0.9)], 18),
      (i, a, t) => 0.085 - 0.045 * t + 0.05 * Math.exp(-t * 30), 8, [2, 0, 0, 0]);
    deco.tube([V(x, 4.66, z - 0.9), V(x, 4.6, z - 0.9), V(x, 4.5, z - 0.9), V(x, 4.4, z - 0.9), V(x, 4.33, z - 0.9)],
      i => [0.03, 0.13, 0.17, 0.12, 0.02][i], 10, [3, 0, 0, 0]);
    lampPos.push(x, 4.45, z - 0.9);
  }
  for (let k = -10; k < 10; k++) {
    if (R() < 0.22) continue;
    const x = k * 9 + 4.5 + (R() - 0.5) * 2, z = 15.4 + R() * 1.6, H = 6.5 + R() * 3.5;
    const lx = (R() - 0.5) * 3.2, lz = -0.6 - R() * 1.8, ph = R() * 6.28;
    const top = V(x + lx, H, z + lz);
    deco.tube(curve([V(x, 0.4, z), V(x + lx * 0.02, H * 0.3, z + lz * 0.02), V(x + lx * 0.38, H * 0.7, z + lz * 0.35), top], 16),
      (i, a, t) => 0.2 - 0.07 * t + 0.1 * Math.exp(-t * 14) + 0.012 * Math.sin(a * 3 + i), 9, [0, ph, 0, 0]);
    // la couronne : des palmes qui partent en étoile et retombent sous leur poids
    const n = 15 + Math.floor(R() * 4);
    for (let f = 0; f < n; f++) {
      const az = f / n * Math.PI * 2 + R() * 0.3, el = -0.35 + R() * 1.45, len = 3.0 + R() * 1.2;
      const dir = V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      const pts = [], pp = top.clone(), seg = len / 9;
      for (let j = 0; j < 10; j++) { pts.push(pp.clone()); pp.addScaledVector(dir, seg); dir.y -= 0.16 + 0.03 * j; dir.normalize(); }
      deco.ribbon(pts, 0.78, V(-Math.sin(az), 0, Math.cos(az)), [1, ph + f, 0, 0]);
    }
  }
  const palmTex = canvasTex(256, 512, (g, w, h) => {
    // une palme : la nervure, et des folioles fines qui s'en écartent et s'affinent vers la pointe
    g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round';
    g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 6); g.stroke();
    // folioles pleines, larges à la base : la palme est dense près de la nervure et se découpe en peigne au bord
    for (let k = 0; k < 30; k++) {
      const t = k / 29, y = h - 8 - t * (h - 30), l = (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.1))) * w * 0.48;
      const bw = 15 - 8 * t;
      for (const s of [-1, 1]) {
        const tx = w / 2 + s * l, ty = y - 8 + 22 * (1 - t);
        g.beginPath(); g.moveTo(w / 2, y + bw);
        g.quadraticCurveTo(w / 2 + s * l * 0.6, y - 4, tx, ty);
        g.quadraticCurveTo(w / 2 + s * l * 0.5, y - 30 - 10 * t, w / 2, y - bw);
        g.closePath(); g.fill();
      }
    }
  });
  const decoMesh = new THREE.Mesh(deco.build(), new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uK, uMoon, uWT, uTex: { value: palmTex } },
    vertexShader: /* glsl */`
      attribute vec4 aData; uniform float uTime; varying vec3 vW,vN; varying vec2 vUv; varying float vKind;
      void main(){
        vKind=aData.x; vUv=uv; vec3 p=position;
        // les palmes remuent à peine dans l'air de la nuit
        if(aData.x>0.5&&aData.x<1.5){ float k=uv.y*uv.y; p.y+=0.07*k*sin(uTime*0.9+aData.y*1.7); p.x+=0.05*k*sin(uTime*0.6+aData.y); }
        vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: NIGHT_GLSL + SHORE_GLSL + /* glsl */`
      uniform float uK,uFade; uniform sampler2D uTex; varying vec3 vW,vN; varying vec2 vUv; varying float vKind;
      void main(){
        vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vW);
        float lp=lampPool(vW.xz);
        vec3 warm=vec3(1.0,0.66,0.34);
        vec3 c;
        if(vKind>2.5){ c=vec3(1.0,0.82,0.55)*2.4; }                                  // lanterne
        else if(vKind>1.5){ c=vec3(0.03,0.032,0.036)+warm*0.05*lp+vec3(0.12,0.14,0.18)*pow(1.0-abs(dot(N,V)),2.0)*0.3; }   // mât
        else if(vKind>0.5){                                                           // palme
          if(texture2D(uTex,vUv).a<0.3) discard;
          float under=smoothstep(9.0,4.5,vW.y);
          c=vec3(0.008,0.018,0.01)+warm*vec3(0.5,0.6,0.25)*0.11*under*(0.4+lp*2.0)+vec3(0.1,0.13,0.16)*0.05*max(dot(N,uMoon),0.0);
        } else {                                                                      // tronc annelé
          float ring=0.5+0.5*sin(vW.y*26.0+0.6*sin(vUv.x*6.2832));
          float sideL=0.5+0.5*dot(N,normalize(vec3(0.0,0.2,-1.0)));
          c=mix(vec3(0.02,0.016,0.012),vec3(0.05,0.04,0.03),ring)*(0.4+1.2*sideL)+warm*0.08*sideL*smoothstep(9.0,1.0,vW.y)*(0.5+lp*3.0);
        }
        gl_FragColor=vec4(c*uK*uFade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  decoMesh.frustumCulled = false;
  group.add(decoMesh);

  // halos des lanternes
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lampPos, 3));
  const halos = new THREE.Points(lg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...U, uK, uPR: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `uniform float uPR; void main(){ vec4 mv=viewMatrix*vec4(position,1.0); gl_PointSize=min(220.0,uPR*1500.0/max(-mv.z,1.0)); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uK,uFade; void main(){ float r=length(gl_PointCoord-0.5)*2.0; float g=pow(max(1.0-r,0.0),2.6); gl_FragColor=vec4(vec3(1.0,0.72,0.4)*g*0.55*uK*uFade,1.0); }`,
  }));
  halos.frustumCulled = false; halos.renderOrder = 0.6;
  group.add(halos);

  // --- Les passants de la promenade ----------------------------------------------------
  const NP = 20;
  const pg = new THREE.PlaneGeometry(1.3, 1.95); pg.translate(0, 0.975, 0);
  const aPh = new Float32Array(NP), aSeed = new Float32Array(NP);
  const people = [];
  for (let i = 0; i < NP; i++) {
    const pair = i % 4 === 1;     // certains marchent à deux
    const prev = people[i - 1];
    people.push(pair ? { x: prev.x + 0.62, z: prev.z + 0.15, v: prev.v, h: 0.9 + R() * 0.16 }
      : { x: (R() - 0.5) * 130, z: 10.6 + R() * 3.0, v: (0.75 + R() * 0.55) * (R() < 0.5 ? -1 : 1), h: 0.9 + R() * 0.18 });
    aSeed[i] = R();
  }
  pg.setAttribute('aPh', new THREE.InstancedBufferAttribute(aPh, 1));
  pg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
  const walkers = new THREE.InstancedMesh(pg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...U, uK, uMoon, uWT },
    vertexShader: /* glsl */`
      attribute float aPh,aSeed; varying vec2 vQ; varying float vPh,vSeed; varying vec3 vW;
      void main(){
        vQ=(uv-vec2(0.5,0.0))*vec2(1.3,1.95); vPh=aPh; vSeed=aSeed;
        vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0); vW=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: PERSON_GLSL + NIGHT_GLSL + SHORE_GLSL + /* glsl */`
      uniform float uK,uFade,uTime; varying vec2 vQ; varying float vPh,vSeed; varying vec3 vW;
      void main(){
        float d=person(vQ,vPh,0.0,vSeed,uTime,0.0);
        float a=smoothstep(0.012,-0.012,d);
        if(a<0.01) discard;
        // silhouettes sombres ; les lampadaires leur posent un peu de lumière sur la tête et les épaules
        float lp=lampPool(vW.xz);
        float rim=smoothstep(-0.07,0.0,d);
        vec3 c=vec3(0.012,0.013,0.017)+vec3(1.0,0.66,0.34)*lp*(0.12+0.9*rim*smoothstep(0.9,1.75,vQ.y));
        gl_FragColor=vec4(c*uFade,a*uK);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), NP);
  walkers.frustumCulled = false; walkers.renderOrder = 1;
  group.add(walkers);

  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), sc = new THREE.Vector3(), camPos = new THREE.Vector3();
  const sea = { k: 0, u: 0, amp: 1 };

  function update(dt, t, k, cam) {
    uK.value = k; sea.k = k;
    group.visible = k > 0.01;
    if (!group.visible) return sea;
    uWT.value = t / WAVE_PERIOD;
    const n = Math.floor(uWT.value), s = Math.sin(n * 91.345) * 47453.5453;
    sea.u = uWT.value - n; sea.amp = 0.6 + 0.4 * (s - Math.floor(s));
    cam.getWorldPosition(camPos);
    people.forEach((p, i) => {
      p.x += p.v * dt;
      if (p.x > 70) p.x = -70; if (p.x < -70) p.x = 70;
      pos.set(p.x, 0.46, p.z);
      aPh[i] += dt * Math.abs(p.v) * 5.4;
      qt.setFromAxisAngle(up, Math.atan2(camPos.x - pos.x, camPos.z - pos.z));
      m4.compose(pos, qt, sc.setScalar(p.h));
      walkers.setMatrixAt(i, m4);
    });
    walkers.instanceMatrix.needsUpdate = true;
    pg.attributes.aPh.needsUpdate = true;
    return sea;
  }
  return { update };
}
