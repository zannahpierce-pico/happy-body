// A neutral, closed grip. Thumb and index are at the positive end of
// the handle. The outward side of either hand shows the metacarpals.
inline void Figure::grip(float s){
  V center=mirror(pose.hand,s),axis=pose.axis,across=X*s;
  V normal={0,axis.z,-axis.y};
  cylinder(Metal,center,axis,{{-6.2,1.19},{-4,1.23},{0,1.25},{4,1.23},{6.2,1.19}});
  for(float end:{-1.f,1.f}){
    V a=axis*end;
    cylinder(Rubber,center,a,{{5.26,.01},{5.3,1.53},{5.5,2.52},{5.77,3.17},{6.06,3.50},
        {6.56,3.68},{9.22,3.68},{9.85,3.53},{10.11,3.20},{10.28,2.98},{10.32,2.69},
        {10.26,2.55},{10.24,2.31},{10.21,.05}},56);
    cylinder(Seam,center,a,{{10.18,.05},{10.21,1.24},{10.27,1.27},{10.31,1.21},{10.3,.02}});
    cylinder(Metal,center,a,{{4.77,1.24},{4.78,1.36},{5.18,1.44},{5.32,1.52}});
  }
  auto point=[&](float x,float h,float z){
    return center+across*x+normal*h+axis*z;
  };
  auto hand=[&](V p){
    V q=p-center;
    float x=q.dot(across),h=q.dot(normal),z=q.dot(axis);
    return Vertex{p,{},{std::clamp(1406.f-h*20.4f,1216.f,1473.f),z/4.92f,-x*.54f}};
  };
  // Taper from the wrist to the knuckles. Contours follow the four
  // metacarpals and fan out across the handle. No separate palm sphere.
  const V wrist=(mirror(pose.elbow,s)-center).unit();
  loft(Hand,56,{
      {6.68,1.89,2.43,0,0},{5.87,1.95,2.57,.12,.05},{4.83,2.09,3.04,.74,.11},
      {3.47,2.17,3.57,1.04,.08},{2.12,1.86,3.94,1.42,.10},
      {.71,1.49,4.01,2.02,.08},{-.53,1.41,3.97,2.13,.10},
      {-1.57,1.49,3.92,1.93,.15},{-2.28,1.27,3.42,1.74,.23},{-2.8,.57,2.87,1.47,.46},{-2.98,.08,2.65,1.5,.6}},
    [&](Row r,float a){
      float z=r[2]*sinf(a)+r[4],h=r[0]+.16f*bump(z+2,1.2f)*smooth(6.68f,0,r[0]),x=r[3]+r[1]*cosf(a);
      float ridges=0;
      for(int j=0;j<4;j++)ridges+=bump(z-(j-1.5f)*1.87f,.54f);
      x+=sat(cosf(a))*smooth(6.68f,5.87f,r[0])*ridges*(.32f*bump(h+1.5f,.98f)+.14f*bump(h-1.2f,2.14f));
      V p=point(x,h,z)+(wrist-normal)*(r[0]*smooth(1.3f,6.68f,r[0]));
      return hand(p);
    },3,s<0);
  // Four independently sized bent fingers, continuous through both joints.
  for(int j=0;j<4;j++){
    float z=(j-1.5f)*1.87f+.06f;
    float r=j==0?.836f:j==1?.903f:j==2?.971f:.957f;
    float shortness=j==0?.61f:j==1?.19f:j==2?0:.08f;
    loft(Hand,24,{{1.91,-.83,.89},{1.94,-1.62,1.04},{1.53,-2.22,1.03},{.73,-2.49,.94},
      {-.3,-2.45,.95},{-1.21,-2.16,1.05},{-1.84,-1.58,1},{-2.16,-.61,.91},
      {-2.15,.19,.93},{-2.03,.98,.85},{-1.86,1.55,.71},{-1.71,1.89,.4},{-1.64,2,.11}},
      [&](Row q,float a){
        float ang=atan2f(q[1],q[0]);
        float acrossGrip=r*q[2]*cosf(a);
        float x=q[0]+acrossGrip*cosf(ang);
        float h=q[1]+acrossGrip*sinf(ang)-shortness*smooth(-.72f,1.95f,q[1]);
        return hand(point(x,h,z+r*q[2]*sinf(a)+shortness*.34f));
      },2,s<0);
    oval(Nail,point(-2.8f+.4f*shortness,.92f-shortness,z+shortness*.29f),across*.09f,
         (normal+across*.29f)*.59f,axis*(.57f*r),18);
  }
  // The thumb crosses the two radial fingers and closes against them.
  loft(Hand,26,{{4.1,-.43,1.56,.39},{3.57,-1.23,2.02,1.29},{2.77,-1.72,2.49,1.42},
    {1.68,-2.17,2.89,1.29},{.6,-2.56,3.05,1.17},{-.36,-2.98,2.84,1.1},
    {-1.11,-3.15,2.34,1.03},{-1.68,-3.03,1.97,.81},{-2.05,-2.84,1.81,.47},{-2.19,-2.7,1.76,.1}},
    [&](Row q,float a){
      return hand(point(q[1]+q[3]*cosf(a),q[0],q[2]+q[3]*sinf(a)));
    },3,s<0);
  oval(Nail,point(-4.08f,-1.05f,2.47f),across*.125f,(normal+axis*.35f)*.66f,(axis-normal*.35f)*.56f,18);
}
