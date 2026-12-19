// Silhouette humaine dessinée dans le shader (formes arrondies fondues entre elles).
// Partagée par les mondes qui montrent des gens : « foule » (jalousie) et « plage ».
//
// person(q, ph, talk, seed, t, laugh) renvoie la distance au bord de la silhouette (négative dedans).
//   q      position en mètres, pieds en (0,0), tête vers 1,7
//   ph     phase de marche
//   talk   0 = passant qui marche, 1 = personne arrêtée qui parle
//   seed   0 à 1 : carrure, coiffure, manteau
//   t      temps
//   laugh  0 à 1 : éclat de rire (buste rejeté en arrière)

export const PERSON_GLSL = /* glsl */`
float smin(float a,float b,float k){float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0);return mix(b,a,h)-k*h*(1.0-h);}
float sdE(vec2 p,vec2 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.0)/max(k1,1e-4);}
float sdC(vec2 p,vec2 a,vec2 b,float ra,float rb){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);return length(pa-ba*h)-mix(ra,rb,h);}
float person(vec2 q,float ph,float talk,float seed,float t,float laugh){
  float s1=fract(seed*7.13), s2=fract(seed*13.7), s3=fract(seed*29.3);
  float wide=0.88+0.22*s1;
  float walk=1.0-talk;
  float sw=sin(ph)*walk;
  q.y-=abs(cos(ph))*0.018*walk;
  // le haut du corps se penche vers l'autre en parlant, part en arrière en riant
  float lean=talk*(0.05+0.03*sin(t*1.3+seed*9.0))-laugh*0.075+sw*0.012;
  float up=clamp((q.y-0.95)/0.75,0.0,1.0);
  vec2 qb=vec2(q.x-lean*up*up,q.y);
  vec2 hc=vec2(0.0,1.63+laugh*0.012);
  float d=sdE(qb-hc,vec2(0.098,0.118));
  if(s2>0.55) d=smin(d,sdE(qb-hc+vec2(0.0,0.045),vec2(0.122,0.165)),0.02);
  else if(s2>0.35) d=smin(d,sdE(qb-hc-vec2(0.0,0.112),vec2(0.055,0.042)),0.02);
  d=smin(d,sdC(qb,vec2(0.0,1.47),vec2(0.0,1.55),0.055,0.05),0.03);
  d=smin(d,sdC(qb,vec2(-0.155*wide,1.4),vec2(0.155*wide,1.4),0.075,0.075),0.04);
  d=smin(d,sdC(qb,vec2(0.0,1.33),vec2(0.0,1.08),0.165*wide,0.13*wide),0.05);
  d=smin(d,sdE(qb-vec2(0.0,0.97),vec2(0.165*wide,0.12)),0.04);
  if(s3>0.55) d=smin(d,sdC(q,vec2(0.0,1.0),vec2(0.0,0.62-0.2*s1),0.15*wide,0.2*wide),0.04);
  // jambes : une se lève pendant que l'autre porte
  float lL=max(sw,0.0), lR=max(-sw,0.0);
  vec2 kL=vec2(-0.092-lL*0.02,0.5+lL*0.05), kR=vec2(0.092+lR*0.02,0.5+lR*0.05);
  vec2 fL=vec2(-0.098-sw*0.035,0.055+lL*0.085), fR=vec2(0.098-sw*0.035,0.055+lR*0.085);
  d=smin(d,sdC(q,vec2(-0.082,0.93),kL,0.1,0.072),0.03);
  d=smin(d,sdC(q,vec2(0.082,0.93),kR,0.1,0.072),0.03);
  d=smin(d,sdC(q,kL,fL,0.07,0.05),0.02);
  d=smin(d,sdC(q,kR,fR,0.07,0.05),0.02);
  d=smin(d,sdE(q-fL-vec2(-0.014,-0.022),vec2(0.068,0.036)),0.015);
  d=smin(d,sdE(q-fR-vec2(0.014,-0.022),vec2(0.068,0.036)),0.015);
  // bras : balancés en marchant ; en parlant, une main ponctue les phrases
  vec2 shL=vec2(-0.205*wide,1.39), shR=vec2(0.205*wide,1.39);
  vec2 eL=vec2(-0.25*wide,1.13+sw*0.02), hL=vec2(-0.26*wide+sw*0.02,0.86-sw*0.03);
  vec2 eR=mix(vec2(0.25*wide,1.13-sw*0.02),vec2(0.29,1.15),talk);
  vec2 hR=mix(vec2(0.26*wide-sw*0.02,0.86+sw*0.03),vec2(0.4+0.05*sin(t*2.1+seed*7.0),1.22+0.09*sin(t*3.3+seed*4.0)+laugh*0.06),talk);
  d=smin(d,sdC(qb,shL,eL,0.062,0.052),0.03); d=smin(d,sdC(qb,eL,hL,0.052,0.044),0.02);
  d=smin(d,sdC(qb,shR,eR,0.062,0.052),0.03); d=smin(d,sdC(qb,eR,hR,0.052,0.044),0.02);
  return d;
}`;
