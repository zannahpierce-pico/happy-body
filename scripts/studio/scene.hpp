// Offline figure study. Centimetres, Y up, Z toward the front of the room.
// A surface is a grid of vertices carrying normals and studio texture coordinates.
#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <vector>
using std::vector;
using std::max;
using std::min;
constexpr float pi=3.14159265f;
inline float sq(float x){return x*x;}
inline float sat(float x){return std::clamp(x,0.f,1.f);}
inline float smooth(float a,float b,float v){float x=sat((v-a)/(b-a));return x*x*(3-2*x);}
inline float bump(float x,float w){return expf(-sq(x/w));}
struct V {
  float x=0,y=0,z=0;
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(float s)const{return {x*s,y*s,z*s};}
  V operator*(V s)const{return {x*s.x,y*s.y,z*s.z};}
  float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
  V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
  V unit()const{return *this*(1/sqrtf(max(1e-20f,dot(*this))));}
};
constexpr V X{1,0,0},Y{0,1,0},Z{0,0,1};
template<class T>T mix(T a,T b,float u){return a+(b-a)*u;}
enum Material{Skin,Face,Throat,Arm,Hand,Vest,Fabric,Pants,Rubber,Metal,Nail,Seam};
struct Vertex {V p,n,uv;};
struct Tri {int a,b,c;Material type;};
using Row=std::array<float,6>;
struct Scene{
  vector<Vertex> v;
  vector<Tri> triangles;
  // Loft smooth cross sections through anatomical measurements. A row
  // can include a tangent-frame offset and a pair of texture coordinates.
  template<class F>void grid(Material m,int slices,int rows,F point,bool flip=false){
    int base=(int)v.size();
    for(int i=0;i<rows;i++)for(int j=0;j<slices;j++){
      v.push_back(point(i,j*2*pi/slices));
    }
    for(int i=0;i<rows;i++)for(int j=0;j<slices;j++){
      int k=base+i*slices+j,prev=k+(j? -1:slices-1),next=k+(j+1<slices?1:1-slices);
      V ta=v[next].p-v[prev].p, tb=v[i<rows-1?k+slices:k].p-v[i?k-slices:k].p;
      v[k].n=ta.cross(tb).unit()*(flip?-1.f:1.f);
      if(i+1<rows){
        triangles.push_back({k,next,k+slices,m});
        triangles.push_back({k+slices,next,next+slices,m});
      }
    }
  }
  template<class F>void loft(Material m,int slices,const vector<Row>& knots,F point,int div=3,bool flip=false){
    vector<Row> rows;
    for(int i=0;i<(int)knots.size()-1;i++){
      const auto &a=knots[max(i-1,0)],&b=knots[i],&c=knots[i+1],&d=knots[min((int)knots.size()-1,i+2)];
      for(int j=0;j<div;j++){
        float t=(float)j/div;
        Row r;
        for(int k=0;k<6;k++){
          float s1=(c[k]-a[k])*.5f, s2=(d[k]-b[k])*.5f;
          r[k]=mix(b[k],c[k],t*t*(3-2*t))+t*(1-t)*((1-t)*s1-t*s2);
        }
        rows.push_back(r);
      }
    }
    rows.push_back(knots.back());
    grid(m,slices,rows.size(),[&](int i,float a){return point(rows[i],a);},flip);
  }
  void oval(Material m,V center,V x,V y,V z,int sides=24){
    grid(m,sides,15,[&](int i,float a){
      float t=(i/14.f-.5f)*pi*.999f;
      return Vertex{center+(x*sinf(a)+z*cosf(a))*cosf(t)+y*sinf(t),{},{}};
    },x.cross(y).dot(z)<0);
  }
  void cylinder(Material m,V base,V axis,const vector<Row>& knots,int n=36){
    V x=axis.cross(fabsf(axis.x)<.8f?X:Z).unit(),z=x.cross(axis);
    loft(m,n,knots,[&](Row r,float a){
      return Vertex{base+axis*r[0]+(x*sinf(a)+z*cosf(a))*max(.005f,r[1]),{},{}};
    },2);
  }
};
struct Pose{
  float arm,stretch,breath,toes,blink;
  V shoulder,elbow,hand,axis;
  bool read(){
    if(!(std::cin>>arm>>stretch>>breath>>toes>>blink))return false;
    for(V* p:{&shoulder,&elbow,&hand,&axis})std::cin>>p->x>>p->y>>p->z;
    return (bool)std::cin;
  }
};

struct Camera{
  int w,h;
  V dir,x,y;
  float scale;
  bool lens;
  Camera(int w,int h,V dir,float scale,bool lens=false):w(w),h(h),dir(dir.unit()),scale(scale),lens(lens){
    x=Y.cross(this->dir).unit();y=this->dir.cross(x).unit();
  }
  static Camera studio(int w,int h,float yaw){
    return Camera(w,h,{-sinf(yaw*pi/180),.026f,cosf(yaw*pi/180)},h/225.f,true);
  }
  V project(V p)const{
    p.y-=105;
    float d=p.dot(dir),s=scale*(lens?935.f/(935.f-d):1.f);
    return {w*.5f+s*p.dot(x),h*.5f-s*p.dot(y),d};
  }
};
