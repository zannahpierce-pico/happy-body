// Local, deterministic studio renderer. Depth-tested triangle meshes, a
// 3D lighting pass from a softbox and sky, and a fixed long-lens camera.
#include "figure.hpp"
#include <cstdint>
struct Texture {
  int w=1024,h=1536;
  vector<unsigned char> bytes;
  Texture(const char* file,int width=1024,int height=1536):w(width),h(height),bytes(w*h*3){
    if(!std::ifstream(file,std::ios::binary).read((char*)bytes.data(),bytes.size()))throw std::runtime_error("Cannot read RGB texture");
  }
  V texel(int x,int y)const{
    auto p=&bytes[(x+y*w)*3];return {float(p[0]),float(p[1]),float(p[2])};
  }
  V sample(float x,float y)const{
    x=std::clamp(x,0.f,float(w-2));y=std::clamp(y,0.f,float(h-2));
    int i=x,j=y;
    return mix(mix(texel(i,j),texel(i+1,j),x-i),mix(texel(i,j+1),texel(i+1,j+1),x-i),y-j);
  }
};
template<class Fill>void raster(const Scene& scene,const vector<V>& v,int w,int h,vector<float>& z,Fill fill){
  for(const auto& tri:scene.triangles){
    V a=v[tri.a],b=v[tri.b],c=v[tri.c];
    int x0=max(0,(int)ceilf(min({a.x,b.x,c.x}))),x1=min(w-1,(int)max({a.x,b.x,c.x}));
    int y0=max(0,(int)ceilf(min({a.y,b.y,c.y}))),y1=min(h-1,(int)max({a.y,b.y,c.y}));
    if(x0>x1||y0>y1)continue;
    b=b-a;c=c-a;float d=b.x*c.y-b.y*c.x;
    if(fabsf(d)<1e-6f)continue;
    float ux=c.y/d,uy=-c.x/d,vx=-b.y/d,vy=b.x/d;
    for(int j=y0;j<=y1;j++){
      float u=ux*(x0-a.x)+uy*(j-a.y),q=vx*(x0-a.x)+vy*(j-a.y);
      int k=j*w+x0;
      for(int i=x0;i<=x1;i++,u+=ux,q+=vx,k++){
        if(u<-.00001f||q<-.00001f||u+q>1.00001f)continue;
        float depth=a.z+u*b.z+q*c.z;
        if(depth<z[k])continue;
        z[k]=depth;
        fill(tri,k,1-u-q,u,q);
      }
    }
  }
}
inline float power(float a,int k){float b=sat(a);for(int j=0;j<k;++j)b*=b;return b;}
inline float noise(int x,int y){
  uint32_t a=uint32_t(x)*2246822519u+uint32_t(y)*3266489917u;
  a^=a>>15;a*=2246822519u;a^=a>>13;
  return float(a&65535u)/65535.f-.5f;
}
struct Light {float blocked=0,weight=0,occlusion=0,total=0;};
struct Render{
  int w,h,ss,samples;
  Camera cam;
  const Texture &map,&portrait,&armMap,&clothMap;
  vector<V> frame,projected;
  vector<float> depth;
  vector<Light> lights;
  vector<unsigned char> out;
  Render(int width,int height,int ss,float yaw,int samples,const Texture& tex,const Texture& head,const Texture& arm,const Texture& cloth):
   w(width*ss),h(height*ss),ss(ss),samples(samples),
   cam(Camera::studio(w,h,yaw)),
   map(tex),portrait(head),armMap(arm),clothMap(cloth),frame(w*h),depth(w*h),out(width*height*3){}
  void illuminate(const Scene& scene){
    lights.assign(scene.v.size(),{});
    constexpr int n=684;
    vector<float> shadow(n*n);
    vector<V> p(scene.v.size());
    for(int s=0;s<samples;s++){
      // A broad key above camera left. The second hemisphere accounts for
      // nearby occluders (limbs, weights and the underside of the jaw).
      bool key=s%2==0;
      float a=(s/2)*2.39996323f,r=sqrtf((s+.65f)/(samples+1));
      V dir=key?V{-.52f+r*.55f*cosf(a),.7f+r*.5f*sinf(a),.75f-.26f*r*sinf(a)}
               :V{cosf(a)*sinf(r*pi*.59f),cosf(r*pi*.59f),sinf(a)*sinf(r*pi*.59f)};
      Camera light(n,n,dir,n/240.f);
      for(size_t i=0;i<p.size();i++)p[i]=light.project(scene.v[i].p);
      std::fill(shadow.begin(),shadow.end(),-500);
      raster(scene,p,n,n,shadow,[](auto&,int,float,float,float){});
      for(size_t i=0;i<p.size();i++){
        auto q=p[i];int x=int(q.x+.5f),y=int(q.y+.5f);
        float cosine=scene.v[i].n.dot(light.dir);
        if(cosine<.04f || x<0 || y<0 || x>=n || y>=n)continue;
        float gap=shadow[n*y+x]-q.z;
        float block=smooth(.22f,.95f,gap*sqrtf(cosine));
        if(key){
          lights[i].blocked+=cosine*block;lights[i].weight+=cosine;
        }else{
          lights[i].occlusion+=cosine*block*sat(1-gap/27);lights[i].total+=cosine;
        }
      }
    }
    for(auto& l:lights){
      l.blocked/=max(l.weight,1.5f);
      l.occlusion/=max(l.total,1.5f);
    }
  }
  void backdrop(const Figure& figure){
    const auto& state=figure.pose;
    V feet[2],heel[2],ball[2];
    for(int i=0;i<2;i++){
      float x=i?11.6f:-11.6f;
      feet[i]=cam.project({x,0,6});
      heel[i]=cam.project({x,0,-1.6f});
      ball[i]=cam.project({x,0,12.5f});
    }
    for(int j=0;j<h;j++)for(int i=0;i<w;i++){
      float x=(i-w*.5f)/cam.scale,v=(j-h*.5f)/cam.scale;
      float base=207+.043f*v-.00142f*sq(v+6)-.0012f*sq(x+16)+4*smooth(42,101,v);
      if(v>58){
        float sh=.07f*bump(x-13,45)*bump(v-101,7.8f)+.065f*bump(x-28,32)*bump(v-99+x*.081f,2.6f);
        for(int jFoot=0;jFoot<2;jFoot++){
          V p=feet[jFoot];
          float dx=(i-p.x)/cam.scale,dy=(j-p.y)/cam.scale;
          sh+=.26f*bump(dx-1,6.95f)*bump(dy+.24f,1.77f)+.115f*bump(dx-6,11)*bump(dy+.3f,2.66f);
          auto contact=[&](V q,float radius){
            return bump((i-q.x)/cam.scale,radius)*bump((j-q.y)/cam.scale-.11f,.49f);
          };
          sh+=.39f*contact(heel[jFoot],3.61f)+(.31f-.23f*state.stretch)*contact(ball[jFoot],4.94f);
        }
        base*=1-sh;
      }
      frame[j*w+i]={base+.8f,base,base+2.2f};
    }
  }
  V shade(Material mat,V normal,V uv,V p,float shade,float occ)const{
    const V n=normal.unit();
    const V key={-.53,.64,.55},secondary={.74,.32,.59};
    float k=sat(n.dot(key)),fill=sat(n.dot(secondary)),rim=power(n.dot({.77,.47,-.41}),2);
    float spec=power(n.dot((key+cam.dir).unit()),5);
    float side=power(n.dot((secondary+cam.dir).unit()),5);
    float floor=smooth(0,4,p.y);
    float light=(.762f+.294f*k+.107f*fill+.11f*rim+.048f*n.y);
    float gloss=7*spec+4*side;
    V color={218,161,129};
    bool skin=(mat==Skin||mat==Face);
    switch(mat){
      case Fabric:color={36,60,136};gloss*=.36f;break;
      case Pants:color={51,51,57};gloss*=.37f;break;
      case Nail:color={232,176,151};gloss*=2.5f;break;
      case Metal:color={125,125,128};gloss=68*spec+41*side;break;
      case Seam:color={47,46,48};gloss=6*spec;break;
      case Rubber:color={53,53,56};gloss=18*spec+8*side+9*rim;break;
      default:break;
    }
    // A shared strip of skin and a shared knit across material boundaries.
    auto collar=[&](){
      // Both surfaces meet the jaw in the same bind-pose coordinates.
      V q=p-neckBase;
      float height=std::clamp(568.f-q.y*23.2f,433.f,746.f);
      float sideU=1144+23.2f*(.309017f*q.x+.95106f*q.z);
      float mainU=399+23.2f*(.891007f*q.x+.45399f*q.z);
      float t=smooth(471,550,height);
      float mainCenter=399+22*smooth(642,750,height);
      float mainEdge=mainU-mainCenter;
      float profileCenter=1144-10*smooth(540,647,height);
      float profileEdge=sideU-profileCenter;
      float w=93.f+height*.001f;
      auto limit=[&](float v){return w*tanhf(v/w);};
      float u=cam.dir.z>.6f?mix(mainU,mainCenter+limit(mainEdge),t):
                               mix(sideU,profileCenter+limit(profileEdge),t);
      V c=portrait.sample(u,height);
      if(c.x-c.z<23 && c.x>140)c=mix(c,V{193,139,106},smooth(23,0,c.x-c.z));
      float a=smooth(637,505,height);
      return c*(1.f-mix(.14f,.055f,a)*shade-mix(.08f,.021f,a)*occ);
    };
    auto blue=[&](){
      V tex=map.sample(502+p.x*6.39f,374-4*(p.y-124.5f));
      V c=mix(V{35,57,137},tex,smooth(20,55,tex.z-tex.x)*smooth(16,11,fabsf(p.x)));
      return c*(.94f+.055f*k+.04f*fill-.13f*occ-.13f*shade);
    };
    if(mat==Throat){
      float h=uv.y;
      float strap=smooth(7.12f,7.28f,fabsf(p.x))*smooth(1.1f,.49f,h);
      return mix(collar(),V{33,53,133}*light,strap);
    }
    if(mat==Face){
      // Each camera has its own UV chart. Preserve locally photographed
      // shading, apply contact shadows from hands, loads and shoulders.
      V albedo=portrait.sample(cam.dir.z>.6f?uv.x:uv.z,uv.y);
      if(uv.y>538.f)albedo=mix(albedo,V{161,110,81},smooth(36,7,albedo.x-albedo.z));
      if(blink>0 && uv.y>297&&uv.y<362){
        // The two lens charts specify the eyelid margins on the facial
        // surface. A curved lid covers the eye and casts a lash shadow.
        bool profile=cam.dir.z<.6f;
        float x=profile?uv.z:uv.x;
        float mid=profile?1325.f:(x<500?441.5f:555.f);
        float dx=(x-mid)/(profile?26.f:(x<500?40.f:31.f));
        float dy=uv.y-(profile?331.f:325.f)+(profile?6.f:1.6f)*dx;
        if(fabsf(dx)<1.18f){
          float curve=sqrtf(sat(1.f-dx*dx));
          float top=-17*curve-1,base=14*curve;
          float lash=mix(top,base,blink);
          float cover=smooth(1.1f,.8f,fabsf(dx))*smooth(-25,-15,dy)*smooth(lash+4,lash+1,dy)*smooth(0,.32f,blink);
          V lid=portrait.sample(x,profile?308.f:301.f);
          lid=mix(lid,V{218,156,122},.58f);
          float crease=bump(dy+14,2.f)*.13f;
          float line=bump(dy-lash,2.85f)*.76f;
          albedo=mix(albedo,lid*(1.04f-crease-line-.11f*sq(dx)),cover);
        }
      }
      float blend=smooth(599,666,uv.y);
      albedo=mix(albedo,color*(.72f+.28f*light),blend*.84f);
      float t=smooth(425,492,uv.y);
      return albedo*((.95f+.05f*light)*(1-mix(.23f,.055f,t)*shade)*(1-mix(.09f,.021f,t)*occ));
    }
    if(mat==Arm || mat==Hand){
      float x=uv.x, h=uv.y, inner=uv.z;
      float palm=smooth(1208,1269,x);
      if(mat==Arm)inner*=mix(1.f,-1.f,smooth(110,250,x)*(1-palm));
      // Follow the centre lines of the two arm charts. The shoulder
      // and elbow creases are offset from the centre of the forearm.
      float shoulder=bump(x-235,178),joint=bump(x-695,82);
      float radius=72+26*shoulder-21*joint-27*smooth(895,1207,x);
      float y0=250-27*shoulder+25*bump(x-422,116)+27*bump(x-1035,171);
      float y1=760-39*bump(x-223,118)+18*smooth(738,892,x);
      float lo=y0-h*radius,hi=y1-h*radius;
      lo=mix(lo,240-h*101,palm);
      hi=mix(hi,740-h*99,palm);
      V outer=armMap.sample(x,lo),inside=armMap.sample(x,hi);
      auto skinOnly=[](V c){
        float b=smooth(20,44,c.x-c.z)*smooth(92,151,c.x);
        return mix(V{213,153,119},c,b);
      };
      V albedo=mix(skinOnly(outer),skinOnly(inside),smooth(-.36f,.48f,inner)*smooth(181,331,x));
      albedo=mix(V{219,161,125},albedo,.46f+.09f*joint+.28f*palm);
      if(mat==Arm && x<1269 && elevation>0){
        // Register the shoulder, elbow and wrist in the two standing
        // views. Fixed coordinates along the arm carry small variations
        // in skin colour around the joint as the mesh bends.
        float axial=uv.z;
        float y=x<716 ? 251+(716-x)*.362f : 251-(x-716)*.264f;
        y-=axial*52*(1-smooth(41,371,x));
        bool near=p.x<0,profile=near&&cam.dir.z<.6f;
        float rot=profile?.31f:.89f;
        float u=(near?rot:-rot)*axial+(profile?.95f:.454f)*h;
        float upper=smooth(286,357,y),shoulderTop=smooth(385,452,y);
        float shaft=bump(y-210,42);
        float breadth=16+8*shaft+7*smooth(146,260,y)+7*upper+13*shoulderTop;
        float mid=near?166+4*bump(y-305,42)+15*shoulderTop:378-10*upper-5*shoulderTop;
        if(profile){
          mid=735-4*shoulderTop;
          breadth+=3+4*shaft+6*shoulderTop;
        }
        float tx=mid+u*breadth;
        V detail=clothMap.sample(tx,y);
        float use=smooth(21,49,detail.x-detail.z)*smooth(126,173,detail.x)
          *smooth(71,188,x)*smooth(1247,1149,x)*smooth(463,386,y);
        if(!near)use*=smooth(401,351,y);
        albedo=mix(albedo,detail,use*elevation*(.51f+.13f*joint));
      }
      if(mat==Arm&&x<110){
        float fade=smooth(41,103,x);
        albedo=mix(V{215,152,115},albedo,.27f+.73f*fade);
        float border=41+(1-smooth(-.97f,-.22f,inner))*24;
        float bottom=smooth(-.22f,-.45f,inner);
        float mask=smooth(.23f,-.62f,x-border)*bottom;
        albedo=mix(albedo,V{34,55,134}*(.89f+.17f*bump(x-border+3,2)),mask);
      }
      float irradiance=.791f+.018f*palm+.244f*k+.102f*fill+.051f*rim+.018f*n.y;
      return albedo*(irradiance*(1-.20f*shade)*(1-.24f*occ))+V{1,.94f,.89f}*(gloss*(1-shade));
    }
    if(mat==Vest){
      float x=fabsf(uv.x),y=uv.y;
      float neck=136.3f+1.87f*elevation;
      float radius=6.90f*sqrtf(sat((y-neck)/(143.95f-neck)));
      float seam=x-radius;
      if(uv.z<0)seam=x-5.9f*sqrtf(sat((y-140.f)/4.f));
      float edge=15.06f-4.24f*smooth(122,137,y)-2.8f*smooth(135,146,y)-x;
      float d=min(edge,y>neck?seam:80.f);
      float tank=(y<(uv.z<0?140:neck))?1:smooth(-.08f,.02f,seam);
      tank*=smooth(144.89f,144.49f,y);
      float tx=502+uv.x*(7.6f-.58f*smooth(122,135,y));
      float ty=374-1.86f*(y-122);
      V atlas=map.sample(tx,ty);
      V knit=mix(V{34,57,140},atlas,smooth(10,55,atlas.z-atlas.x)*.87f);
      float trim=(1-.23f*bump(d-.89f,.13f)+.19f*bump(d-.56f,.21f)-.24f*bump(d,.13f));
      if(y>133||edge<1)knit=knit*trim;
      V clavicle=portrait.sample(std::clamp(413+uv.x*17.3f,310.f,575.f),std::clamp(705+(141-y)*10,618.f,802.f));
      if(clavicle.x<114||clavicle.z>clavicle.x)clavicle={219,158,118};
      V skinColor=mix(V{218,161,125},clavicle,.72f);
      V painted=mix(skinColor,knit,tank)*((.81f*light+.19f)*(1-.23f*shade)*(1-.20f*occ))+V{1,1,1}*(gloss*.29f);
      painted=mix(painted,collar(),smooth(138,144,y)*(1-tank));
      return mix(blue(),painted,smooth(122,127,y));
    }
    if(mat==Fabric){
      // Keep the side seam on the flank. Only sample the knit inside
      // its row, including at the curved hem and beneath the arm.
      bool profile=cam.dir.z<.6f;
      float t=profile?uv.z:uv.x;
      float y=uv.y;
      float chest=1-smooth(557,645,y),hip=smooth(661,766,y);
      float lo=profile?717-22*chest-36*hip:201-21*chest-38*hip;
      float hi=profile?838+7*chest+1*hip:370+6*chest+14*hip;
      float end=profile?758+17*t:778+9*t-23*sq(t);
      y=mix(y,end-(778-y)*.62f,smooth(715,778,y));
      V tex=clothMap.sample(mix(lo,hi,.5f+.5f*t),min(y,end));
      V knit=mix(V{34,56,132},tex,smooth(19,52,tex.z-tex.x));
      knit=knit*(.86f+.13f*k+.081f*fill-.19f*occ-.13f*shade);
      return mix(knit,blue(),smooth(585,548,y));
    }
    if(uv.z>.01f){
      V tex=map.sample(uv.x,uv.y);
      float strength=uv.z;
      if(mat==Skin){
        if(tex.x-tex.z<14 || tex.x<105)strength=0;
        else if(p.y>24&&p.y<149)strength*=.72f;
      }
      if(mat==Pants)strength*=smooth(142,81,tex.x)*smooth(21,10,tex.z-tex.x);
      color=mix(color,tex,strength);
      light=mix(light,1.f,strength*.72f);
      gloss*=1-.82f*strength;
    }
    if(mat==Skin){
      light*=.907f+.14f*k+.06f*fill;
      if(p.y<13){
        color=mix(V{214,149,113},color,.46f);
        light=mix(light,.81f+.18f*k+.113f*fill+.064f*n.y,.72f);
      }
    }
    float softness=skin?.22f:.28f;
    light*=(1-softness*shade)*(1-.33f*occ)*(.56f+.44f*floor);
    if(mat==Pants)light*=1-.085f*bump(p.y-88.6f,1.4f);
    V rgb=color*light+V{1,.97f,.96f}*(gloss*(1-shade));
    if(skin)rgb.x+=5.2f*occ;
    return rgb;
  }
  float blink=0,elevation=0;
  V neckBase;
  void draw(const Figure& scene){
    blink=scene.pose.blink;
    elevation=smooth(-.06f,.94f,(scene.pose.elbow.y-scene.pose.shoulder.y)/30.f);
    neckBase={0,147.4f+scene.rise+.17f*scene.shrug,scene.shift+.38f};
    illuminate(scene);
    backdrop(scene);
    projected.resize(scene.v.size());
    for(size_t i=0;i<scene.v.size();i++)projected[i]=cam.project(scene.v[i].p);
    std::fill(depth.begin(),depth.end(),-500);
    raster(scene,projected,w,h,depth,[&](const Tri& t,int k,float wa,float wb,float wc){
      auto &a=scene.v[t.a],&b=scene.v[t.b],&c=scene.v[t.c];
      V n=a.n*wa+b.n*wb+c.n*wc;
      if(n.dot(cam.dir)<0)n=n*(-1);
      auto &l=lights[t.a],&m=lights[t.b],&r=lights[t.c];
      frame[k]=shade(t.type,n,a.uv*wa+b.uv*wb+c.uv*wc,a.p*wa+b.p*wb+c.p*wc,
           l.blocked*wa+m.blocked*wb+r.blocked*wc,l.occlusion*wa+m.occlusion*wb+r.occlusion*wc);
    });
    int at=0;
    for(int y=0;y<h;y+=ss)for(int x=0;x<w;x+=ss){
      V col;
      for(int j=y;j<y+ss;j++)for(int i=x;i<x+ss;i++)col=col+frame[j*w+i];
      float grain=noise(x,y)*(depth[y*w+x]>-400?3.2f:1.53f);
      for(float value:{col.x,col.y,col.z})out[at++]=std::clamp(value/(ss*ss)+.5f+grain,0.f,255.f);
    }
  }
};
int main(int argc,char**argv){
  if(argc!=10){std::cerr<<"usage: render texture.rgb width height ss angle lightSamples portrait.rgb arm.rgb cloth.rgb\n";return 1;}
  Texture texture(argv[1]),head(argv[7],1536,1024),arm(argv[8],1536,1024),cloth(argv[9]);
  Render renderer(atoi(argv[2]),atoi(argv[3]),atoi(argv[4]),atof(argv[5]),atoi(argv[6]),texture,head,arm,cloth);
  Pose p,previous{};
  bool first=true;
  while(p.read()){
    // Partial lifts reach different poses at the same point on the
    // timeline. Reuse a hold only when the joints also match.
    auto moved=[](V a,V b){return a.x!=b.x || a.y!=b.y || a.z!=b.z;};
    if(first||previous.arm!=p.arm||previous.stretch!=p.stretch||
       previous.breath!=p.breath||previous.toes!=p.toes||previous.blink!=p.blink||
       moved(p.shoulder,previous.shoulder)||moved(p.elbow,previous.elbow)||
       moved(p.hand,previous.hand)||moved(p.axis,previous.axis)) renderer.draw(Figure(p));
    first=false;
    previous=p;
    if(fwrite(renderer.out.data(),1,renderer.out.size(),stdout)!=renderer.out.size())return 2;
    fflush(stdout);
  }
}
