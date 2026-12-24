// Front and back of the torso terminate on two oval armholes. The first
// deltoid loop samples the same curve as the vest so there is no open seam.
inline V Figure::yoke(float s,float h,float f,float t)const{
  float raised=smooth(-.95f,1.f,(pose.elbow.y-pose.shoulder.y)/30);
  float y=133+11*h;
  float physical=133.05f+8.55f*h;
  float rx=15.06f-4.24f*smooth(122,137,y)-2.8f*smooth(135,146,y);
  float x=rx*t;
  float front=sat(f*16);
  float arc=sqrtf(max(0.f,1-h*h));
  float edge=(5.64f+.36f*front-.49f*raised)*arc;
  float rz=11.6f+.38f*pose.breath*smooth(144,122,y)-6.35f*smooth(122,146,y);
  float z=f*sqrtf(max(0.f,sq(rz)*(1-t*t)+sq(edge*t)))+
        1.55f-.94f*smooth(122,142,y);
  z+=front*1.97f*bump(x-7.25f,7.6f)*bump(physical-124.5f,6.34f)*smooth(0,.52f,sqrtf(sat(1-t*t)));
  y=physical+rise*smooth(89,136,physical)+(.59f*shrug+.68f*raised)*t*t*smooth(122,139,y);
  y+=armholeLift()*sq(sq(t))*(1-smooth(124.5f,140.f,physical));
  return {s*x,y,shift+z};
}
inline void Figure::chest(){
  // Circular perimeter sampled mid-interval so each complete front edge
  // and back edge has a vertex at the seam.
  grid(Vest,84,33,[&](int i,float a){
    float h=-cosf(pi*i/32);
    float phase=a+pi/84;
    float t=std::clamp(sinf(phase)/cosf(pi/84),-1.f,1.f);
    float f=cosf(phase)>0?1:-1;
    V p=yoke(t<0?-1:1,h,f,fabsf(t));
    return Vertex{p,{},{p.x,133+11*h,f}};
  });
  // Continue the chest up to the nape, relaxing the shoulder elevation
  // towards the jaw. The first section shares the exact upper vest ring.
  grid(Throat,84,30,[&](int i,float a){
    float phase=a+pi/84;
    float t=std::clamp(sinf(phase)/cosf(pi/84),-1.f,1.f);
    float f=cosf(phase)>0?1:-1;
    V bottom=yoke(t<0?-1:1,1,f,fabsf(t));
    float d=i/29.f,h=d*13.4f;
    float radius=4.84f+3.47f*expf(-h*.42f)+.23f*smooth(4,11,h);
    float depth=4.90f+.69f*expf(-h*.4f)+.25f*smooth(3,9,h);
    V q={radius*t,141.6f+h+rise+shrug*.17f,shift+depth*cosf(phase)+.61f+.19f*smooth(1,9,h)};
    float shoulder=smooth(0,6.3f,h);
    q.y+=(1-shoulder)*(bottom.y-141.6f-rise-shrug*.17f);
    V p=mix(bottom,q,smooth(0,.75f,h));
    V local=p-V{0,147.4f+rise+.17f*shrug,shift+.38f};
    float u=399+local.dot({.89100652f,0,.4539905f})*20.3f;
    float v=1144+local.dot({.309017f,0,.9510565f})*20.3f;
    return Vertex{p,{},{u,h,v}};
  });
}

inline void Figure::arm(float s){
  const V shoulder=mirror(pose.shoulder,s),elbow=mirror(pose.elbow,s),hand=mirror(pose.hand,s);
  V upper=(elbow-shoulder).unit(),lower=(hand-elbow).unit();
  V hinge=upper.cross(lower);
  float bend=acosf(std::clamp(upper.dot(lower),-1.f,1.f));
  V u=Z.cross(upper).unit(), f=upper.cross(u);
  auto rotate=[&](V v,float angle){
    V n=hinge.unit();
    return v*cosf(angle)+n.cross(v)*sinf(angle)+n*(n.dot(v)*(1-cosf(angle)));
  };
  // Surface landmarks along the outside of the arm, in centimetres.
  // The skin chart follows the elbow, independently of camera orientation.
  loft(Arm,64,{
    {-10,4.43,5.05,41},{-8,4.52,5.07,78},{-6,4.61,5.12,112},{-4,4.7,5.17,140},
    {-2,4.78,5.21,166},{0,4.79,5.17,191},{2,4.71,5.09,223},{4,4.54,4.98,256},
    {6,4.26,4.73,285},{8,3.98,4.44,319},{10,3.81,4.16,356},{12,3.72,4.02,386},
    {14,3.65,3.94,417},{16,3.61,3.88,455},{19,3.56,3.79,511},{21,3.48,3.62,548},
    {24,3.27,3.31,602},{26,3.12,3.08,637},{28,3.03,2.93,677},{30,3.06,2.88,716},
    {32,3.09,2.99,756},{34,3.17,3.21,798},{36.5,3.19,3.37,854},
    {39,3.09,3.26,905},{42,2.89,2.93,967},{45,2.59,2.64,1029},
    {48,2.31,2.42,1095},{51,2.07,2.29,1151},{53,1.93,2.32,1199},
    {54.5,1.88,2.39,1243},{55.72,1.89,2.43,1269.728}
  },[&](Row r,float a){
    float d=r[0],up=s*sinf(a),front=cosf(a),k=smooth(25,35,d);
    float raised=smooth(-.92f,.91f,upper.y);
    float flex=sat(bend/2.5f);
    // Shape the biceps and triceps on opposite sides, with separate
    // volume changes along the inner arm when the elbow flexes.
    float biceps=bump(d-17.6f,5.6f)*(.29f+flex*.42f);
    float back=bump(d-14.f,6.7f);
    float radius=r[1]+(up<0?.22f*back:.5f*biceps);
    float depth=r[2]+(front>0?biceps*.74f:.29f*back);
    // The distal upper arm narrows before the bony points at the elbow.
    float elbowTaper=bump(d-26.9f,2.46f);
    radius+=.10f*bump(d-29.7f,1.58f)-.16f*elbowTaper;
    depth-=.13f*elbowTaper;
    // Offset the radial side of the forearm towards the thumb. This
    // gives the forearm an asymmetric taper on the way to the wrist.
    float twist=.28f*bump(d-35.5f,4.8f)-.12f*bump(d-47.f,4.5f);
    radius+=.2f*bump(d-35.7f,4.32f)*up;
    depth+=.09f*bump(d-36.7f,4.58f);
    V radial=rotate(u*(radius*sinf(a))+f*(depth*front+twist),bend*k);
    float tip=bump(d-30,1.52f)*bump(front+.85f,.46f);
    radial=radial+radial.unit()*(tip*.25f);
    V center=d<=30?shoulder+upper*d:elbow+lower*(d-30);
    if(d>25 && d<35){
      float t=(d-25)*.1f;
      center=elbow-upper*(5*sq(1-t))+lower*(5*sq(t));
      V outside=(upper-lower).unit();
      float q=radial.dot(outside);
      float w=bump(d-30,3.25f)*flex*smooth(5,3.6f,fabsf(d-30));
      if(q<0)radial=radial-outside*(q*w*.28f);
      center=center+outside*(w*1.61f);
      if(q>0)center=center+outside*(bump(d-30.f,1.57f)*sq(q*.31f)*w*.39f);
    }
    V p=center+radial;
    if(d<12){
      float t=sat((d+10)/22),v=1-t;
      V base=yoke(s,up,front<0?-1:1,1);
      V end=shoulder+upper*12+u*(3.72f*sinf(a))+f*(4.02f*front);
      V outside=X*s;
      float top=sat(up),under=sat(-up);
      V out=outside*(5.34f+top*(1.83f-4.72f*raised)-under*(6.41f-2.3f*raised));
      V lift=Y*((-2.05f+raised*5.04f)*top+under*(9.1f+2.1f*raised));
      float down=1-smooth(-.96f,-.15f,upper.y);
      V guide=base+out+lift+Z*(.16f*front)
        +(Y*(1.54f*top-5.98f*under)+outside*(1.93f*top+1.49f*under))*down;
      V second=end-upper*(5.98f+.91f*top-3.34f*under)+u*(s*up*.49f)+f*(front*.59f);
      second=second+(Y*(2.42f*top-1.6f*under)+outside*(.73f*top+.89f*under))*down;
      V line=base*(v*v*v)+guide*(3*v*v*t)+second*(3*v*t*t)+end*(t*t*t);
      // Deltoid cap and the armpit crease move with the humerus.
      float deltoid=bump(t-.54f,.31f)*sinf(pi*t);
      line=line+(u*sinf(a)+f*front)*(.32f*deltoid);
      line=line+outside*(top*down*deltoid*.89f);
      line.y+=sinf(pi*t)*bump(up-.87f,.47f)*(.31f+.44f*raised);
      line.y+=bump(up+.98f,.28f)*sinf(pi*t)*.55f;
      line.z+=front*.46f*bump(t-.33f,.23f)*bump(up+.21f,.4f)*sinf(pi*t);
      // At full elevation the outside arm blends continuously into
      // the flank. Keep the deltoid round as the humerus rotates.
      V shoulderArc=base*(v*v*v)+(base+outside*(3.33f-1.21f*top)+Y*(8.25f-5.57f*top)+Z*(.19f*front))*(3*v*v*t)
        +(end-Y*(6.41f-3.13f*top)+u*(sinf(a)*.26f)+f*(front*.32f))*(3*v*t*t)+end*(t*t*t);
      float reach=smooth(.61f,.99f,upper.y);
      line=mix(line,shoulderArc,reach);
      float fold=bump(t-.32f+.13f*up,.113f)*bump(up+.34f,.54f);
      line.z-=front*fold*(.34f+.28f*reach);
      p=mix(line,p,smooth(mix(4.5f,7.f,reach),12,d));
    }
    // Tangents around the forearm rotate progressively into the wrist.
    float h=front,inner=up;
    if(d>48.f){
      // Match the final ring to the hand in handle coordinates. The
      // wrist blends from its anatomical orientation into this ring.
      float t=smooth(48,55.72f,d);
      V across=X*s;
      float dx=radial.dot(across),dz=radial.dot(pose.axis);
      float inv=1.f/sqrtf(max(.0001f,dx*dx+dz*dz));
      dx*=inv;dz*=inv;
      V wrist=center+across*(dx*r[1])+pose.axis*(dz*r[2]);
      p=mix(p,wrist,t);
      h=mix(h,dz*r[2]/4.92f,t);
      inner=mix(inner,-dx*r[1]*.54f,t);
    }
    return Vertex{p,{},{r[3],h,inner}};
  },3,true);
}
