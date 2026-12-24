// The two portrait cameras are 45 degrees apart. Each horizontal slice
// constrains the surface in both views. The two U coordinates below are
// stored in the bind pose so lighting and limb occlusion stay in 3D.
inline void Figure::head(){
  const V right{.89100652f,0,.4539905f},forward{-.4539905f,0,.89100652f};
  const float scale=23.2f;
  auto slice=[&](Row r,float a,bool crown){
    float y=r[0];
    float u=mix(r[1],r[2],.5f+.5f*sinf(a));
    float v=mix(r[3],r[4],.5f+.5f*sinf(a+.76794f));
    if(!crown){
      // Carry the nose and lips out from the face, with the bridge and
      // cheekbones sharing the surface. Keep a recess under the chin.
      float tip=528.f+7.f*bump(y-399,25);
      float mask=smooth(.01f,.47f,cosf(a));
      float front=bump(u-tip,24.f)*mask;
      float detail=6*bump(y-281,21)-8*bump(y-326,15)+4*bump(y-361,24);
      v+=detail*mask*bump(u-446,43);
      if(y>=332&&y<=431)v=mix(v,min(r[5],1416.f),front*smooth(0,4,r[5]-r[4]));
    }
    float x=(u-399)/scale,z=(v-1144)/scale;
    V local=right*x+forward*(1.41421356f*z-x);
    local.y=(568-y)/scale;
    V base={0,147.4f+rise+.17f*shrug,shift+.38f};
    // Small cervical extension through the reach, around the neck.
    const float pitch=.011f*pose.breath+.014f*pose.stretch;
    float depth=local.z;
    local.z-=pitch*(local.y+1);
    local.y+=pitch*depth;
    return Vertex{base+local,{},{u,y,v}};
  };
  loft(Face,88,{
    {569,476,507,1293,1333},{565,433,520,1264,1350},
    {552,393,536,1217,1366},{531,354,546,1177,1371},
    {512,329,554,1136,1371},{497,303,560,1084,1382},
    {487,284,563,1046,1383},{478,270,563,1017,1379},
    {470,260,566,1004,1386},{461,254,569,991,1388},
    {449,247,572,980,1384,1384},{430,238,578,966,1384,1387},
    {421,233,580,960,1381,1404},{411,226,582,951,1378,1415},
    {401,221,584,946,1376,1414},{386,216,586,940,1372,1403},
    {356,205,581,932,1369,1382},{333,200,579,926,1367,1370},
    {316,198,580,923,1368,1368},{294,197,585,922,1379},
    {280,198,578,925,1376},{261,200,574,928,1371},
    {241,204,572,935,1367},{220,210,567,944,1362},
    {197,221,559,952,1350},{174,229,544,961,1335},
    {148,250,524,976,1317},{121,266,499,997,1290},
    {102,298,479,1029,1258},{86,335,465,1061,1225},
    {76,373,453,1087,1200},{71,398,433,1111,1177},
    {70,414,415,1131,1132}
  },[&](Row r,float a){return slice(r,a,false);},2);
  loft(Face,56,{
    {212,221,247,950,1004},{189,205,306,915,1043},{172,192,343,901,1053},
    {153,184,368,896,1060},{126,187,377,902,1078},{101,199,385,914,1085},
    {80,219,387,931,1088},{64,236,382,952,1084},{48,250,368,968,1071},
    {38,274,352,989,1050},{31,311,337,1012,1024},{30,321,322,1014,1015}
  },[&](Row r,float a){return slice(r,a,true);},2);
}
