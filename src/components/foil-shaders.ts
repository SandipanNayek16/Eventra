// The three leaves share one parameterization. As the curvature approaches
// zero the circular arc tends to a line, leaving the UVs aligned on the pass.
export const foilVertex = /* glsl */ `
uniform float uTime, uProgress, uLayer, uBend;
uniform vec2 uPointer;
varying vec2 vUv;
varying vec3 vNormal, vView;
varying float vSeal;
void main(){
  vec2 st=vUv=uv;
  float u=st.x*2.-1., v=st.y*2.-1.;
  float release=smoothstep(.15,.35,uProgress);
  float unfold=smoothstep(.35,.675,uProgress);
  float seal=smoothstep(.65,.88,uProgress);
  float curl=1.-unfold;
  float spread=release*(1.-seal);
  float turn=2.89*curl;
  float phi=u*turn;
  float span=1.59+1.42*curl-.46*sin(curl*3.14159);
  float phase=2.35*u+uTime*.36;
  float wave=sin(phase+uLayer*.23);
  float twist=curl*(uBend*u+1.07*wave+.43+.22*sin(uTime*.4));
  float ridge=cos(v*2.75)*.076+.025*cos(v*7.3+u*1.8);
  float width=mix(.835,.42,curl);
  float radial=(cos(twist)*v*width+ridge*.6)*curl;
  float folded=width*v*sin(twist)+ridge*curl;
  float lamina=uLayer*(.024+.16*curl+.32*spread);
  radial+=lamina*curl*.45;
  float arcX=turn<.002?u:sin(phi)/turn;
  float arcY=turn<.002?0.:(cos(phi)-.5*(1.+cos(turn)))/turn;
  vec3 point=vec3(span*arcX,span*arcY,0.);
  point.xy+=vec2(sin(phi),cos(phi))*radial;
  point.y+=width*v*unfold;
  point.y+=uLayer*(.16*spread+.04*curl);
  point.x-=uLayer*.22*spread;
  point.z=curl*(.44*sin(2.*phi+.6+uTime*.31)+.21*u)+folded-lamina;
  point.z+=unfold*(.035+.075*uPointer.x)*(1.-u*u)+.038*uPointer.y*v*unfold;
  // Round over the polished lip on both the sculpture and the assembled foil.
  // Partial derivatives with respect to u,v reuse the surface's arc and twist.
  float lip=max(abs(u),abs(v));
  float edgeT=clamp((lip-.95)*20.,0.,1.);
  point.z-=.018*smoothstep(.95,1.,lip);
  float slope=2.16*edgeT*(1.-edgeT);
  float ripple=-.025*sin(v*7.3+u*1.8);
  float ru=1.8*ripple, rv=-.209*sin(v*2.75)+7.3*ripple;
  float tu=curl*(uBend+2.5145*cos(phase+uLayer*.23));
  vec2 radialAxis=vec2(sin(phi),cos(phi));
  vec2 tangentAxis=vec2(radialAxis.y,-radialAxis.x);
  vec3 du=vec3(tangentAxis*(span+turn*radial)+
    radialAxis*curl*(.6*ru-width*v*sin(twist)*tu),
    curl*(.88*turn*cos(2.*phi+.6+uTime*.31)+.21+ru)
      +width*v*cos(twist)*tu-2.*u*unfold*(.035+.075*uPointer.x));
  vec3 dv=vec3(radialAxis*curl*(cos(twist)*width+.6*rv)+vec2(0.,width*unfold),
    width*sin(twist)+rv*curl+.038*uPointer.y*unfold);
  if(abs(u)>abs(v)) du.z-=slope*sign(u);
  else dv.z-=slope*sign(v);
  vSeal=smoothstep(.63,.87,uProgress);
  vNormal=normalize(normalMatrix*cross(du,dv));
  vec4 positionVS=modelViewMatrix*vec4(point,1.);
  vView=-positionVS.xyz;
  gl_Position=projectionMatrix*positionVS;
}
`;

export const foilFragment = /* glsl */ `
uniform sampler2D uPrint;
uniform float uTime,uLayer,uDetail,uProgress;
uniform vec2 uPointer;
varying vec2 vUv;
varying vec3 vNormal,vView;
varying float vSeal;
float strip(float x,float radius,float softness){return 1.-smoothstep(radius,radius+softness,abs(x));}
vec3 studio(vec3 r){
  float horizon=r.y+.2*r.x+.11*r.z;
  vec3 col=mix(vec3(.008,.012,.026),vec3(.24,.31,.39),smoothstep(-.35,.92,horizon));
  col+=vec3(2.0,2.15,2.2)*strip(horizon-.64,.10,.16);
  col+=vec3(.63,.73,.9)*strip(horizon+.42,.015,.08);
  col+=vec3(1.5,1.43,1.3)*strip(r.x+r.z*.48-.43,.028,.11);
  col+=vec3(.38,.56,.67)*strip(r.x-r.z*.32+.76,.002,.05);
  col+=vec3(.88,1.16,.85)*strip(horizon+.88,.028,.20);
  // Broad softboxes retain detail between the narrow reflected strips.
  col+=vec3(.23,.29,.36)*strip(r.x*.72-r.y*.28+.16,.18,.31);
  col+=vec3(.35,.27,.19)*strip(r.z*.45+r.y*.8-.23,.012,.09);
  return col;
}
void main(){
  vec2 q=(vUv-.5)*vec2(1.91,1.);
  float radius=.064*vSeal;
  vec2 corner=abs(q)-vec2(.955,.5)+radius;
  float distanceToEdge=length(max(corner,0.))+min(max(corner.x,corner.y),0.)-radius;
  // Notches grow from outside the card, along the detachable stub.
  float notch=length(vec2(q.x-.504,abs(q.y)-(.58-.08*vSeal)))-.049*vSeal;
  distanceToEdge=max(distanceToEdge,-notch);
  float aa=max(.0004,fwidth(distanceToEdge));
  if(distanceToEdge>aa)discard;
  vec3 n=normalize(vNormal);
  if(!gl_FrontFacing)n=-n;
  vec3 eye=normalize(vView);
  vec3 reflection=reflect(-eye,n);
  reflection.xy+=uPointer*vec2(.21,.14);
  float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),3.);
  vec3 env=studio(reflection);
  // The studio reflection follows the unfolding timeline in both directions.
  float sweep=dot(q,vec2(1.,.68))+.44*reflection.x+.3*sin(uTime*.64+uProgress*1.4);
  float film=dot(n,eye);
  vec3 spectral=.5+.5*cos(6.28*(sweep*.48+film*.7+vec3(.09,.42,.73)));
  vec3 chrome=env*mix(vec3(.94),vec3(.74)+.35*spectral,.35+.45*fresnel)+.28*fresnel;
  vec3 col=chrome;
  if(vSeal>0.){
  float fine=0.;
  if(uDetail>.45 && uLayer<.5){
    float rings=length(vec2(q.x+.54,q.y*.89))+.04*sin(14.*q.y);
    fine=.5+.5*cos(230.*rings+6.*sin(8.*q.x));
    fine*=1.-smoothstep(.004,.015,fwidth(rings));
  }
  vec3 foil=vec3(.17,.24,.22)+spectral*.52+env*.13+.08*fine;
  foil+=.54*strip(sweep-.28,.008,.14);
  if(uLayer<.5){
    vec4 ink=texture2D(uPrint,vUv);
    foil=mix(foil,ink.rgb,clamp(ink.a*1.28,0.,1.));
  }else{
    foil=mix(foil,vec3(.037,.055,.08)+env,.65);
  }
  float beam=q.x+.28*q.y-mix(-1.4,1.4,smoothstep(.85,1.,uProgress));
  foil+=strip(beam,0.,.22)*vec3(.37,.43,.46);
  col=mix(chrome,foil,vSeal);
  }
  float edge=1.-smoothstep(.001,.009,abs(distanceToEdge));
  col+=edge*(.49+.57*spectral);
  gl_FragColor=vec4(col,1.-smoothstep(-aa,aa,distanceToEdge));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const lensFragment = /* glsl */ `
uniform sampler2D uPhoto;
uniform vec2 uPoint,uVelocity;
uniform float uAmount,uTime;
varying vec2 vUv;
void main(){
  vec2 delta=vUv-uPoint;
  float d=length(delta);
  float mask=(1.-smoothstep(.02,.42,d))*uAmount;
  if(mask<.001) discard;
  vec2 offset=mask*(.072*delta*sin(d*32.-uTime*4.)+.017*uVelocity);
  vec2 uv=(vUv+offset)*vec2(.62,.88)+vec2(.33,.055);
  vec3 c=texture2D(uPhoto,uv).rgb;
  c.r=texture2D(uPhoto,uv+.18*offset).r;
  c.b=texture2D(uPhoto,uv-.18*offset).b;
  float rim=1.-smoothstep(.32,.5,length(vUv-.5));
  gl_FragColor=vec4(c,mask*rim*.59);
  #include <colorspace_fragment>
}
`;
