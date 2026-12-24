// Sweep each variant without loading any private images. Use the same
// crown-to-floor reference for the whole figure, including overhead poses.
#include "../scripts/studio/figure.hpp"
#include <limits>
#include <map>
#include <stdexcept>

static float nearest(const Figure& fig, V p, const vector<int>& indices) {
  float d2=std::numeric_limits<float>::max();
  for(int i:indices) {
    V delta=fig.v[i].p-p;
    d2=min(d2,delta.dot(delta));
  }
  return sqrtf(d2);
}

// Compare opposite vertices in the local arm section, independent of
// camera angle, elbow flexion and which way the wrist is turning.
static float armDiameter(const Figure& fig,int first,int count,float chartRow){
  constexpr int ring=64;
  for(int j=first;j+ring<=first+count;j+=ring){
    if(fabsf(fig.v[j].uv.x-chartRow)>.01f)continue;
    float average=0;
    for(int i=0;i<ring/2;++i){
      V diameter=fig.v[j+i].p-fig.v[j+i+ring/2].p;
      average+=sqrtf(diameter.dot(diameter))/(ring/2);
    }
    return average;
  }
  throw std::runtime_error("arm section missing");
}

static void checkProportions(const Figure& fig, bool setup) {
  float crown=0, inseam=200, hem=200, hip=0, waist=0;
  float heel[2]={200,200};
  std::map<float,float> legEdges;
  // Measure the actual rendered silhouettes as the near dumbbell
  // passes the face. The side view is expected to overlap here.
  const Camera camera=Camera::studio(720,1280,27);
  std::array<float,1280> faceLeft,plateRight;
  faceLeft.fill(720);
  plateRight.fill(0);
  for(const auto& tri:fig.triangles){
    V p=fig.v[tri.a].p;
    if(tri.type==Face || (tri.type==Rubber && p.x<0)){
      V q=camera.project(p);
      int row=int(roundf(q.y));
      for(int j=max(0,row-2);j<=min(1279,row+2);j++){
        if(tri.type==Face)faceLeft[j]=min(faceLeft[j],q.x);
        else plateRight[j]=max(plateRight[j],q.x);
      }
    }
    float x=fabsf(p.x);
    if(tri.type==Face)crown=max(crown,p.y);
    if(tri.type==Skin && p.z<0 && p.y<10){
      auto& h=heel[p.x>0];
      h=min(h,p.y);
    }
    if(tri.type==Fabric){
      hem=min(hem,p.y);
      if(p.y>104 && p.y<110)waist=max(waist,x);
    }
    if(tri.type==Pants){
      if(x<.005f)inseam=min(inseam,p.y);
      hip=max(hip,x);
      if(p.y>42 && p.y<56)legEdges[p.y]=max(legEdges[p.y],x);
    }
  }
  for(size_t i=0;i<faceLeft.size();++i){
    if(faceLeft[i]-plateRight[i]<2)throw std::runtime_error("near weight overlaps head");
  }
  // The outside contour narrows at the knee between calf and thigh.
  if(legEdges.empty())throw std::runtime_error("missing leg sections");
  auto edge=std::min_element(legEdges.begin(),legEdges.end(),
    [](const auto& a,const auto& b){return a.second<b.second;});
  float knee=edge->first;
  if(setup)std::cout<<"Setup in cm: crown "<<crown<<", hem "<<hem
                   <<", inseam "<<inseam<<", knee "<<knee<<"\n";
  if(heel[0]>.01f || heel[1]>.01f)throw std::runtime_error("lost heel contact");
  // Tolerances describe this specific reference figure and allow for
  // breathing, the shirt lifting and the head moving with the shoulders.
  if(inseam/crown<.46f || inseam/crown>.48f)throw std::runtime_error("inseam height");
  if(knee/crown<.268f || knee/crown>.308f)throw std::runtime_error("knee height");
  if(hem-inseam<6.5f || hem-inseam>11.f)throw std::runtime_error("shirt length");
  if(hip/crown<.105f || hip/crown>.12f || waist/hip<.67f || waist/hip>.76f)
    throw std::runtime_error("waist or hip width");
}
int main(){
  Pose pose;
  int frames=0;
  float maxArm=0,maxWrist=0;
  vector<int> edge, arms, hands;
  int armSize=0;
  while(pose.read()){
    Figure fig(pose);
    checkProportions(fig,frames==0);
    if(!frames){
      // Rings use different angular resolutions. Compare nearest points
      // within one sampling interval, allowing for harmless roundoff.
      int torso=-1,last=-1;
      for(auto tri:fig.triangles){
        if(tri.type==Vest && torso<0)torso=tri.a;
        if(tri.type==Arm){
          if(last!=Arm)arms.push_back(tri.a);
          armSize=max(armSize,tri.c-arms.back()+1);
        }
        if(tri.type==Hand && hands.size()<arms.size())hands.push_back(tri.a);
        last=tri.type;
      }
      if(torso<0||arms.size()!=2||hands.size()!=2) return 2;
      for(int i=0;i<33;i++)for(int j:{20,21,62,63})edge.push_back(torso+i*84+j);
    }
    for(const auto& vertex:fig.v){
      for(auto v:{vertex.p,vertex.n,vertex.uv})
        if(!std::isfinite(v.x+v.y+v.z))throw std::runtime_error("nonfinite surface");
    }
    for(int side=0;side<2;side++){
      const float upper=armDiameter(fig,arms[side],armSize,455);
      const float forearm=armDiameter(fig,arms[side],armSize,854);
      const float wrist=armDiameter(fig,arms[side],armSize,1243);
      if(!frames&&!side)std::cout<<"Mean diameters in cm: upper arm "<<upper
        <<", forearm "<<forearm<<", wrist "<<wrist<<"\n";
      // Bounds for this figure's fitted mesh, not population estimates.
      if(upper<7.55f||upper>8.45f||forearm<6.25f||forearm>7.05f||wrist<3.85f||wrist>4.65f)
        throw std::runtime_error("unexpected arm contour");
      vector<int> palm;
      for(int j=0;j<56;++j)palm.push_back(hands[side]+j);
      for(int j=0;j<64;j++){
        maxArm=max(maxArm,nearest(fig,fig.v[arms[side]+j].p,edge));
        maxWrist=max(maxWrist,nearest(fig,fig.v[arms[side]+armSize-64+j].p,palm));
      }
    }
    frames++;
  }
  std::cout<<frames<<" poses, max separation in cm: "<<maxArm<<" shoulder, "<<maxWrist<<" wrist\n";
  return frames && maxArm<.015f && maxWrist<.18f ? 0 : 1;
}
