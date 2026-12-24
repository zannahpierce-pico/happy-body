// Rest-pose landmarks in centimetres. From the standing reference, the
// crown-to-floor scale is about 8.6 pixels per cm. A ring stores its
// horizontal width and separate rear and front coordinates in the sagittal
// plane. The lower back and front of the thigh have different contours.
inline void Figure::trunk(){
  // Cross sections of the shirt. The top ring matches the armholes.
  // The last column indexes rows on the fabric chart.
  loft(Fabric,88,{
    {88.35,17.57,-10.99,13.48,778},{88.65,17.64,-10.88,13.54,776},
    {89.22,17.53,-10.61,13.42,771},{90.7,17.12,-9.93,13.32,760},
    {93.3,16.56,-8.80,13.36,742},{96.2,15.95,-7.74,13.21,723},
    {99.7,15.04,-6.68,12.97,701},{103,14.02,-6.19,12.66,681},
    {106,13.49,-6.07,12.53,663},{108.5,13.39,-6.09,12.34,646},
    {111,13.54,-6.55,12.26,628},{114.2,13.86,-7.24,12.19,607},
    {117.5,14.32,-8.15,12.47,585},{120,14.79,-8.94,13.04,566},
    {122.5,15.04,-9.61,13.27,548},{124.5,15.06,-10.05,13.15,533}
  },[&](Row r,float a){
    const float sn=sinf(a),cs=cosf(a),y=r[0];
    float x=r[1]*sn;
    float front=smooth(0,.52f,cs);
    float hem=1-smooth(88,98,y);
    float z=mix(r[2],r[3],.5f+.5f*cs);
    float folds=.127f*sinf((y-89)*2.44f+2.48f*sinf(a*2))*bump(y-105,8.6f);
    z+=cs*(folds+.38f*pose.breath*smooth(96,123,y));
    x+=sn*folds;
    z+=front*1.97f*bump(fabsf(x)-7.25f,7.6f)*bump(y-124.5f,6.34f);
    // The fabric slides up the lower back as the upper arm elevates.
    float h=y+rise*smooth(89,136,y)+hem*(.97f*sq(sn)-1.71f*cs+1.25f);
    h+=armholeLift()*smooth(114,124.5f,y)*sq(sq(sn));
    h+=shrug*(.38f*hem+.17f*bump(y-106,8));
    // Two sets of bind coordinates stay attached to the 3D rings.
    // Keep the folded edge within each material row at the sloping hem.
    float depth=(r[3]-r[2])*.5f;
    auto along=[&](float dx,float dz){
      float u=dx*r[1],v=dz*depth;
      return (u*sn+v*cs)/sqrtf(u*u+v*v);
    };
    float m=along(.891f,.454f),p=along(.309f,.951f);
    float fabricV=r[4]-hem*(14-12*cs+6*sq(sn));
    return Vertex{{x,h,z+shift},{},{m,fabricV,p}};
  },4);
}

inline void Figure::leg(float s){
  // Height, medial edge, lateral edge, rear, front and reference V.
  // The lower femur lands over the kneecap. Both upper thighs merge into
  // one pelvic surface instead of intersecting a separate hip ellipsoid.
  constexpr int slices=72;
  loft(Pants,slices,{
    {11.6,8.67,14.69,-3.67,3.58,1379},{12.05,8.60,14.76,-3.71,3.66,1373},
    {13.85,8.64,14.71,-3.72,3.74,1357},{15.05,8.51,14.89,-3.81,3.87,1348},
    {17.3,8.34,15.03,-4.24,4.08,1330},{22,7.74,15.81,-5.49,4.31,1288},
    {28,6.51,16.97,-7.31,4.72,1231},{33,5.72,17.38,-8.07,5.18,1191},
    {36,5.46,17.43,-7.89,5.45,1164},{39,5.27,17.09,-7.03,5.78,1139},
    {43,5.06,16.23,-5.51,6.21,1104},{46.8,4.76,15.83,-4.30,6.88,1070},
    {49.5,4.33,15.81,-4.08,7.61,1043},{52.4,3.93,15.97,-4.25,7.91,1016},
    {55.5,3.42,16.34,-4.95,8.78,992},{59.6,2.53,16.94,-6.21,10.19,955},
    {64.5,1.53,17.65,-7.20,11.31,912},
    {69,.80,18.36,-7.99,12.19,876},{74,.33,18.90,-8.66,12.62,835},
    {76.5,.19,19.09,-8.94,12.74,816},{78.1,.11,19.21,-9.14,12.68,802},
    {79.1,.07,19.25,-9.49,12.57,794},{80.25,0,19.27,-10.37,12.43,785},
    {82,0,19.19,-11.34,12.18,770},{84,0,18.94,-11.96,12.09,755},
    {86,0,18.57,-12.13,12.18,740},{88,0,18.04,-11.96,12.51,730},
    {90,0,17.35,-11.29,12.74,722},{92,0,16.56,-10.06,12.93,717},
    {94.5,0,15.76,-8.22,12.64,700},{97.5,0,14.68,-6.53,12.43,669},
    {100,0,14.17,-5.93,12.09,647}
  },[&](Row r,float angle){
    const float a=angle+pi/slices;
    float y=r[0],sn=std::clamp(s*sinf(a)/cosf(pi/slices),-1.f,1.f);
    float t=(sn+1)*.5f,cs=cosf(a);
    float x=s*mix(max(0.f,r[1]),r[2],t);
    float rear=sat(-cs*32);
    float leg=sqrtf(max(0.f,1-sn*sn));
    float pelvis=sqrtf(max(0.f,1-t*t));
    // Let the inner thighs converge first. Preserve two distinct
    // volumes through the gluteal fold and ease into the low back.
    float inner=1-smooth(.1f,.78f,t);
    float join=rear?smooth(80,93,y):smooth(79.7f,88.4f,y);
    float radial=mix(leg,pelvis,mix(smooth(75,94,y),join,inner));
    float z=mix(r[3],r[4],.5f+(cs>0?.5f:-.5f)*radial);
    z-=rear*.32f*bump(y-86,5.5f)*bump(t-.49f,.28f);
    z+=rear*.17f*bump(y-78,1.21f)*bump(t-.46f,.33f);
    z+=.52f*smooth(0,.66f,cs)*bump(y-50,2.6f)*bump(t-.51f,.31f);
    z+=shift*sat((y-11.6f)/(87.f-11.6f));
    float u=502+8.10f*x;
    return Vertex{{x,y,z},{},{u,r[5],smooth(.05f,.55f,cs)}};
  },3);
}
