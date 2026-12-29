import { shadowCount } from './camera.js';

// The light sources are large softboxes. Analytic ambient occlusion from
// the moving skeleton works at any magnification, including close ups.
const shared=`
precision highp float;
uniform mat3 view;
uniform vec4 bounds;
uniform vec4 occluder[${shadowCount}];
`;
export const groundVertex=`#version 300 es
out vec2 uv;
void main(){
  uv=gl_VertexID==0?vec2(-1.,-1.):gl_VertexID==1?vec2(3.,-1.):vec2(-1.,3.);
  gl_Position=vec4(uv,1.,1.);
}`;

export const groundFragment=`#version 300 es
${shared}
in vec2 uv;
out vec4 color;
uniform vec3 mat;
float border(vec2 p){
  vec2 q=abs(p-vec2(0.,mat.z))-mat.xy+2.2;
  return length(max(q,0.))+min(0.,max(q.x,q.y))-2.2;
}
void main(){
  vec3 ray=view[2];
  vec3 point=view*vec3(uv*bounds.zw+bounds.xy,0.);
  vec2 plane=point.xz-ray.xz*point.y/max(.04,ray.y);
  float occ=0.,soft=0.;
  for(int i=0;i<${shadowCount};i++){
    vec4 o=occluder[i];
    if(o.w<=0.)break;
    float h=max(0.,o.y-o.w);
    vec2 diff=plane-o.xz;
    float size=1.12*o.w+.38*h;
    float d2=dot(diff,diff);
    float influence=1./(1.+d2/(size*size));
    occ+=influence*influence*o.w/(o.w+2.7*h);
    vec2 shadow=diff-vec2(.32,-.16)*o.y;
    float width=1.7*o.w+o.y*.34;
    float fall=1./(1.+dot(shadow,shadow)/(width*width));
    soft+=fall*fall*o.w/(o.w+o.y);
  }
  vec3 base=vec3(.811,.817,.825)-.017*uv.y-.027*dot(uv,uv);
  float light=.295*(1.-exp(-occ*.73))+.128*(1.-exp(-soft*.42));
  base-=light;
  if(mat.x>0.){
    // Intersect the same world plane as the foot, head and hand
    // contacts. The rounded edge rises above the studio floor.
    vec2 under=plane-ray.xz*1.12/max(.04,ray.y);
    float d=border(plane),e=border(under);
    float aa=max(.015,.55*fwidth(d));
    float bottom=min(d,e);
    vec3 foam=vec3(.315,.355,.385);
    float rib=sin(plane.y*21.)*sin(plane.x*6.);
    foam+=.012*rib*(1.-smoothstep(.05,.28,fwidth(plane.y)));
    foam+=.018*(1.-smoothstep(0.,.31,abs(d+1.15)));
    foam+=.039*exp(-15.*abs(d+.15));
    foam*=exp(-2.72*light-.22*occ);
    base-=.24*exp(-.43*max(0.,e));
    base=mix(base,vec3(.161,.182,.204),1.-smoothstep(-aa,aa,bottom));
    base=mix(base,foam,1.-smoothstep(-aa,aa,d));
  }
  color=vec4(base,1.);
}`;

export const bodyVertex=`#version 300 es
${shared}
layout(location=0)in vec3 position;
layout(location=1)in vec3 normal;
layout(location=2)in vec3 chart;
layout(location=3)in vec2 material;
out vec3 N,P,tex;
out vec2 M;
void main(){
  vec3 projected=position*view;
  gl_Position=vec4((projected.xy-bounds.xy)/bounds.zw,-projected.z/380.,1.);
  P=position;N=normal;tex=chart;M=material;
}`;

export const bodyFragment=`#version 300 es
${shared}
uniform sampler2D portrait,clothing,profileMap,armMap,kitMap;
uniform vec3 head,gaze,skull;
uniform float maps;
in vec3 N,P,tex;
in vec2 M;
out vec4 color;

float grain(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z)-.5;
}
float bell(float x,float radius){
  float k=x/radius;
  return exp(-k*k);
}
vec3 skinTone(vec3 c,vec3 fallback){
  return mix(fallback,c,smoothstep(.043,.14,c.r-c.b)*smoothstep(.3,.58,c.r));
}
float portraitMask(vec3 c){
  return clamp(smoothstep(.036,.135,c.r-c.b)+1.-smoothstep(.28,.63,c.r),0.,1.);
}
vec3 features(vec3 front,float x,float y){
  // The original portrait sheet provides close and profile charts.
  // Read both in head space so a turning face never carries the camera
  // with it. Illumination and contact shadows still use the 3D mesh.
  float horizontal=-sign(gaze.x)*x;
  float depth=dot(P-head,skull)+1.66+1.23*bell(y,1.67);
  float main=399.+23.2*(.891*horizontal+.454*depth);
  float side=1144.+23.2*(.309*horizontal+.951*depth);
  float row=568.-21.87*y+3.5*bell(y-10.,2.4);
  float rotation=atan(abs(gaze.x)+.0001,gaze.y);
  // Match both iris centres across the portrait views. A plain
  // projection here would double the pupil as the head turns.
  float dist=abs(horizontal)-2.96;
  float eye=(1.-smoothstep(1.35,2.67,abs(dist)))*(1.-smoothstep(.68,2.24,abs(y-11.43)));
  float socket=horizontal<0.?445.-22.5*dist:557.+16.6*dist;
  main=mix(main,socket,eye);
  vec2 oblique=vec2(main,mix(row,321.-21.87*(y-11.43),eye));
  vec2 lateral=vec2(side,row);
  lateral=mix(lateral,vec2(1329.-15.8*dist,330.-19.8*(y-11.43)),eye*step(horizontal,0.));
  vec3 three=texture(profileMap,oblique/vec2(1536.,1024.)).rgb;
  vec3 profile=texture(profileMap,lateral/vec2(1536.,1024.)).rgb;
  float weight=smoothstep(.54,1.19,rotation);
  // Remove the neutral studio backdrop from each chart before blending.
  // Mixing it into skin first would leave silver patches at the jaw.
  // Stay inside the silhouette of the far cheek in the three-quarter
  // view. Feather out to the frontal portrait before the edge of the
  // source, particularly below the eye when a cheek rests on the mat.
  float limit=530.+6.*clamp(y,0.,8.)+6.*bell(y-8.,1.5)
              +4.*bell(y-12.3,1.14)-5.*max(y-13.,0.);
  float cheek=smoothstep(4.,27.,limit-main)*smoothstep(-.1,1.25,y);
  three=mix(front,three,portraitMask(three)*cheek);
  vec3 chart=mix(three,profile,weight*portraitMask(profile));
  float range=(1.-smoothstep(1.72,2.6,rotation))*smoothstep(.04,.35,length(gaze.xy));
  return mix(front,chart,smoothstep(.18,.55,rotation)*range);
}
vec3 hairColor(vec2 uv,float wave){
  vec3 brown=vec3(.123,.091,.076)+.012*sin(wave);
  if(maps<1.5)return brown;
  vec3 c=texture(profileMap,uv).rgb;
  float mask=(1.-smoothstep(.19,.38,c.r))*(1.-smoothstep(.061,.145,c.r-c.b));
  return mix(brown,c*1.15+.009,.94*mask);
}
vec3 eyelid(vec3 face,float x,float y){
  float span=(abs(x)-2.92)/1.46;
  float dy=y-11.44-.065*span;
  float edge=sqrt(max(0.,1.-span*span));
  float lash=mix(.67,-.50,gaze.z)*edge;
  float alpha=(1.-smoothstep(.82,1.14,abs(span)))*smoothstep(lash-.11,lash+.04,dy)
    *(1.-smoothstep(.64,.98,dy))*smoothstep(.01,.28,gaze.z);
  vec3 lid=vec3(.756,.515,.386)*(1.-.24*span*span-.68*bell(dy-lash,.12)-.09*bell(dy-.68,.08));
  return mix(face,lid,alpha);
}
void main(){
  vec3 n=normalize(N),eye=view[2];
  float v=max(0.,dot(n,eye));
  vec3 key=normalize(view*vec3(-.63,.74,.65)+vec3(0,.22,0));
  vec3 back=normalize(view*vec3(.82,.36,-.59));
  vec3 fill=normalize(view*vec3(.86,.13,.62));
  float shade=0.,shadow=0.;
  for(int i=0;i<${shadowCount};i++){
    vec4 o=occluder[i];
    if(o.w<=0.)break;
    vec3 delta=o.xyz-P;
    float inv=inversesqrt(dot(delta,delta)+.01);
    float size=min(1.,o.w*inv);
    vec3 towards=delta*inv;
    float side=max(0.,dot(n,towards)+.22*size);
    shade+=side*size*size;
    float mask=dot(towards,key);
    shadow+=side*size*smoothstep(1.-.78*size*size-.16,1.,mask);
  }
  float cavity=exp(-.42*shade)*(.85+.15*smoothstep(.0,5.,P.y));
  float direct=exp(-.73*shadow);
  vec3 albedo=vec3(.847,.622,.488);
  float surfaceShade=M.y;
  float shine=.063,power=25.,rim=.07,coverage=0.;
  int code=int(M.x+.5);
  float baseMaps=min(1.,maps);
  if(code==1){
    vec3 face=texture(portrait,tex.xy).rgb;
    float x=(tex.x-.496)*22.3, y=(.974-tex.y)*23.5;
    if(maps>1.5)face=features(face,x,y);
    if(gaze.z>.001)face=eyelid(face,x,y);
    float isFace=smoothstep(.022,.112,face.r-face.b)+1.-smoothstep(.1,.3,face.r);
    coverage=baseMaps*tex.z*clamp(isFace,0.,1.);
    float depth=dot(P-head,skull);
    if(maps<1.5){
      // The lightweight portrait is frontal. Blend into the lit skin
      // before its background or a second ear wraps onto the jaw.
      float jaw=1.-smoothstep(5.,10.,y);
      float lips=bell(y-4.5,1.7)*(1.-smoothstep(2.1,4.5,abs(x)));
      float edge=smoothstep(.7+3.8*jaw,5.8+1.9*jaw,depth);
      coverage*=max(lips,edge)*smoothstep(.45,2.85,y);
      vec3 warm=vec3(.834,.607,.476)+.3*(face.r-.78);
      face=mix(face,warm,jaw*.36*(1.-lips));
    }
    float u=1110.+15.52*depth+2.74*x;
    float row=min(562.-20.45*y,437.-148.*smoothstep(988.,1092.,u));
    float strands=38.*y+9.*depth+4.7*x+5.*sin(.7*depth+.3*x+.22*y);
    float hair=smoothstep(-.62,.42,M.y+.09*sin(strands));
    vec3 roots=hairColor(vec2(u,row)/vec2(1536.,1024.),strands);
    // Carry the swept-back strands across the centre lines, where a
    // profile projection alone would stretch the detail horizontally.
    vec2 rear=vec2(1000.+6.7*x,395.-13.3*(y-5.)+.4*x*x);
    vec3 nape=hairColor(rear/vec2(1536.,1024.),strands);
    roots=mix(nape,roots,smoothstep(-8.5,-4.,depth));
    vec2 scalp=vec2(.493+x/24.8,.017+.027*(22.55-y)-.0008*x*x);
    vec3 bangs=texture(portrait,scalp).rgb;
    float fade=smoothstep(1.9,5.51,depth)*(1.-smoothstep(.19,.35,bangs.r));
    roots=mix(roots,bangs*1.08+.014,baseMaps*fade);
    if(maps<1.5){
      // Keep the original fringe and carry a few strands to the nape.
      float hairline=11.44+1.04*smoothstep(1.8,3.85,depth)+3.38*smoothstep(2.,5.95,depth);
      float temple=smoothstep(-1.,.3,depth)*(1.-smoothstep(2.6,5.95,depth));
      hair=max(hair,temple*smoothstep(hairline-1.5,hairline+1.6,y+.13*sin(strands)));
      vec2 strandUV=vec2(.325+.020*(depth+3.2)+.008*y,
        .09+.04*sin(.31*(y+depth))+.017*cos(.37*(depth-1.34*y)));
      vec3 hairSample=texture(portrait,strandUV).rgb;
      roots=mix(roots,hairSample,baseMaps*.39*(1.-smoothstep(1.2,5.3,depth))*(1.-smoothstep(.22,.35,hairSample.r)));
    }
    albedo=mix(mix(albedo,face,coverage),roots,hair);
    coverage*=1.-hair;
    surfaceShade=1.;
    shine=.044;
  }else if(code==2){
    albedo=hairColor(tex.xy,tex.x*920.+tex.y*1106.+sin(tex.z*14.)*12.);
    shine=.035;power=14.;rim=.04;
  }else if(code==3){
    vec3 fabric=texture(clothing,tex.xy).rgb;
    coverage=baseMaps*max(0.,tex.z)*smoothstep(.075,.22,fabric.b-fabric.r);
    float top=smoothstep(-.09,.09,M.y);
    if(maps>1.5){
      float x=(tex.x-.49)/.00823;
      float height=36.45+(381.-tex.y*1536.)*(17.55/120.);
      vec2 p=vec2(clamp(416.+x*15.3,311.,576.),clamp(705.+(52.8-height)*10.,595.,806.));
      vec3 clavicle=texture(profileMap,p/vec2(1536.,1024.)).rgb;
      albedo=mix(albedo,skinTone(clavicle,albedo),max(0.,-tex.z)*.73);
      float row=tex.y*1536.;
      vec3 knit=texture(kitMap,vec2(.274+x*.0089,(773.-(708.-row)*.76)/1536.)).rgb;
      float clothMask=smoothstep(.09,.21,knit.b-knit.r)*smoothstep(440.,595.,row);
      fabric=mix(fabric,knit,.58*clothMask);
    }
    vec3 blue=mix(vec3(.13,.225,.527),fabric,coverage);
    blue*=.91+.09*smoothstep(.12,.36,M.y)-.11*bell(M.y-.76,.115)+.10*bell(M.y-.53,.14);
    // Continue the charcoal waistband over the lower torso. It sits
    // above the thigh crease even in a hip hinge or an overhead squat.
    float seam=626.-1536.*tex.y;
    float waistband=1.-smoothstep(-1.3,1.3,seam);
    blue*=1.-.09*bell(seam-3.,1.5)+.1*bell(seam-6.,1.6);
    vec3 elastic=vec3(.207,.207,.229)*(1.-.12*bell(seam+1.,3.2));
    albedo=mix(albedo,mix(blue,elastic,waistband),top);
    coverage*=top*(1.-waistband);surfaceShade=1.;
    shine=.038;power=16.;rim=.068;
  }else if(code==4){
    vec3 leg=texture(clothing,tex.xy).rgb;
    float useMap=(1.-smoothstep(.29,.51,leg.r))*(1.-smoothstep(.048,.14,abs(leg.b-leg.r)));
    coverage=baseMaps*tex.z*useMap;
    albedo=mix(vec3(.207,.207,.229),leg,.78*coverage);
    shine=.028;power=15.;rim=.052;
  }else if(code==5){
    albedo=vec3(.866,.668,.582);shine=.132;power=48.;
  }else if(code==6||code==8){
    albedo=code==6?vec3(.176,.176,.192):vec3(.24,.247,.268);
    shine=.081;power=29.;rim=.036;
  }else if(code==7){
    albedo=vec3(.525,.534,.553);
    shine=.47;power=45.;rim=.142;
  }else if(code==9){
    albedo=vec3(.73,.591,.425)+.022*sin(9.*P.y+.15*P.x+sin(.16*P.z));
    shine=.054;power=32.;rim=.04;
  }else if(code==10){
    albedo=vec3(.19,.225,.26);shine=.023;
  }else if(code==11){
    albedo=vec3(.82,.537,.406)*(.90+.10*tex.z);
    if(maps>1.5){
      vec3 ear=texture(profileMap,tex.xy).rgb;
      albedo=mix(albedo,skinTone(ear,albedo),.94*smoothstep(-.03,.46,tex.z));
    }else{
      // Reuse the outer ear from the frontal chart on the pinna.
      float height=(375.3-1024.*tex.y)/21.2;
      float front=(1536.*tex.x-1117.4)/19.72;
      vec2 samplePoint=vec2(.174+.015*front+.002*height,.57-.043*height);
      vec3 ear=texture(portrait,samplePoint).rgb;
      albedo=mix(albedo,skinTone(ear,albedo),.76*baseMaps*smoothstep(-.03,.46,tex.z));
    }
    shine=.032;
  }else if(code==12&&maps>1.5){
    float u=tex.x,across=tex.y;
    float shoulder=bell(u-235.,178.),joint=bell(u-695.,82.);
    float radius=72.+26.*shoulder-21.*joint-27.*smoothstep(895.,1207.,u);
    float outer=250.-27.*shoulder+25.*bell(u-422.,116.)+27.*bell(u-1035.,171.);
    float inner=760.-39.*bell(u-223.,118.)+18.*smoothstep(738.,892.,u);
    vec3 a=texture(armMap,vec2(u,outer-across*radius)/vec2(1536.,1024.)).rgb;
    vec3 b=texture(armMap,vec2(u,inner-across*radius)/vec2(1536.,1024.)).rgb;
    vec3 skin=mix(skinTone(a,albedo),skinTone(b,albedo),smoothstep(-.34,.47,tex.z));
    coverage=smoothstep(59.,211.,u)*(1.-smoothstep(1186.,1260.,u));
    albedo=mix(albedo,skin,coverage*(.65+.1*joint));
    shine=.04;
  }
  float diff=smoothstep(-.34,1.,dot(n,key));
  float edge=max(0.,dot(n,back));
  float side=max(0.,dot(n,fill));
  float spec=pow(max(0.,dot(n,normalize(key+eye))),power);
  float f=pow(1.-v,3.);
  float lighting=.676+.067*n.y+.104*side+.345*diff*direct+.16*edge;
  float relief=code==1?.88:code==12?.33:.47;
  vec3 rgb=albedo*mix(lighting,1.,relief*coverage);
  rgb+=shine*spec*direct+.36*shine*pow(max(0.,dot(n,normalize(fill+eye))),24.);
  rgb+=rim*(.7*f+.86*pow(edge,3.));
  rgb*=surfaceShade*mix(.44,1.,cavity);
  rgb+=.014*grain(gl_FragCoord.xy);
  color=vec4(rgb,1.);
}`;
