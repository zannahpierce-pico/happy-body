// Standing Tall. The skeleton is sampled by render.mjs from the workout
// timeline. Each bone drives 3D cross sections, including during the return.
#pragma once
#include "scene.hpp"
struct Figure:Scene {
  Pose pose;
  float shift,rise,shrug;
  static V mirror(V a,float s){return {a.x*s,a.y,a.z};}
  Figure(Pose p):pose(p),shift(-3.7f*p.stretch),rise(.9f*p.breath),shrug(p.shoulder.y-138.6f-rise){
    v.reserve(48000);triangles.reserve(95000);
    // A fixed clavicle offset seats the original motion on the fitted rig.
    // Hands, elbows and shoulders move together, preserving bone lengths.
    const V seat{0,-1.2f,.95f};
    pose.shoulder=pose.shoulder+seat;
    pose.elbow=pose.elbow+seat;
    pose.hand=pose.hand+seat;
    trunk();chest();head();
    for(float s:{-1.f,1.f}){leg(s);foot(s);arm(s);grip(s);}
  }
  void trunk();
  float armholeLift()const{
    return 1.35f+3.26f*smooth(-.77f,.97f,(pose.elbow.y-pose.shoulder.y)/30);
  }
  void chest();
  V yoke(float s,float h,float f,float t)const;
  void head();
  void leg(float s);
  void foot(float s);
  void arm(float s);
  void grip(float s);
};

#include "body.hpp"
#include "head.hpp"
#include "shoulders.hpp"

inline void Figure::foot(float s){
  V origin={s*11.6f,0,0};
  const float tilt=.051f*pose.stretch;
  V fore={0,sinf(tilt),cosf(tilt)}, up={0,cosf(tilt),-sinf(tilt)};
  // One surface for the heel, instep and ankle. Low horizontal
  // slices broaden across the metatarsals. The arch is higher medially.
  // Columns are height, heel, instep, width and section exponent.
  loft(Skin,64,{
    {-.17,-2.93,11.34,1.3,5.1},{-.01,-3.97,13.37,2.24,5.2},
    {.36,-4.72,14.53,2.85,5.1},{1.12,-5.18,15.03,3.29,5.1},
    {1.84,-5.33,14.84,3.46,4.96},{2.69,-5.38,14.17,3.55,4.93},
    {3.25,-5.37,13.28,3.53,4.79},{3.86,-5.21,10.64,3.45,4.3},
    {4.67,-4.94,8.87,3.34,3.37},{5.69,-4.49,7.33,3.20,2.79},
    {6.87,-4.04,5.88,3.01,2.31},{7.8,-3.82,4.81,2.88,2.19},
    {9.17,-3.59,3.96,2.80,2.11},{10.45,-3.49,3.51,2.78,2.04},
    {11.6,-3.46,3.31,2.81,2},{13.42,-3.46,3.28,2.84,2}
  },[&](Row r,float a){
    float cs=cosf(a),sn=sinf(a),h=r[0];
    float z=mix(r[1],r[2],.5f+.5f*cs);
    float ball=smooth(3.1f,11.3f,z);
    float width=r[3]+1.21f*ball-.56f*ball*smooth(2,3.56f,h);
    width-=.61f*bump(z-4,3.6f)*bump(h-.6f,1.84f);
    float ankle=bump(h-7.02f+s*sn*.57f,1.34f)*bump(z+.48f,1.72f);
    width+=.43f*ankle;
    float x=copysignf(width*sqrtf(sat(1-powf(fabsf(cs),r[4]))),sn)-s*.41f*ball;
    float arch=smooth(.2f,-.79f,s*sn)*bump(z-4.13f,3.38f);
    h+=arch*1.1f*(1-smooth(0,4,h));
    z-=smooth(9.3f,13.8f,z)*(.94f+.36f*s*x+.054f*x*x);
    float lift=1-smooth(5,11,h);
    V q=mix(V{x,h,z},X*x+fore*z+up*h+Y*(tilt*2),lift);
    q.y=max(0.f,q.y);
    // Neutral ankle and instep skin from the standing material chart.
    float u=502+s*102+x*7.41f;
    return Vertex{origin+q,{},{u,1475-h*8.16f-.33f*z,.68f}};
  },3);
  for(int i=0;i<5;i++){
    float w=1.16f-.092f*i,len=5.38f-.09f*i-.155f*i*i;
    float b=tilt+(.44f-.019f*i)*pose.toes;
    V axis={0,sinf(b),cosf(b)},normal={0,cosf(b),-sinf(b)};
    V base=origin+X*(s*(-3.42f+2.18f*i-.072f*i*i))+up*(w+.06f)+fore*(13.35f-.25f*i)+Y*(2*tilt);
    loft(Skin,22,{{-.25,.36},{0,.94},{.24,1.04},{.47,.92},{.58,.94},{.75,.97},{.89,.91},{.975,.51},{1,.07}},
      [&](Row r,float a){
        V p=base+axis*(len*r[0])+X*(w*r[1]*sinf(a))+normal*(w*r[1]*cosf(a)*.78f+.14f*sinf(r[0]*pi));
        return Vertex{p,{},{0,0,0}};
      },2,true);
    oval(Nail,base+axis*(len*.77f)+normal*(w*.73f),X*(w*.58f),normal*.14f,axis*(len*.112f),16);
  }
}

#include "grip.hpp"
