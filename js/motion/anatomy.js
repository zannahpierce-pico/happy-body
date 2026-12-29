import {
  X,Y,Z,sides,mix,ramp,clamp,add,sub,mad,mul,lerp,unit,dir,dot,len,cross,perp,
  axial,angle,at,local,pelvisRows,heelRows,
} from './body.js';
import {
  Surface,stride,blendFrame,SKIN,FACE,HAIR,TOP,TIGHTS,NAIL,EAR,ARM,
} from './surface.js';
import {hand,dumbbell,platform} from './hands.js';

const {abs,exp,sqrt}=Math;
const bump=(v,w)=>exp(-((v/w)**2));

function crossSection(b,h){
  const rows=b.spine;
  if(h>=50.45)return {...b.chest,p:at(b.chest,0,h-50.45,0)};
  let i=0;
  while(h>rows[i+1].h)i++;
  const a=rows[i],c=rows[i+1];
  return blendFrame(a,c,(h-a.h)/(c.h-a.h));
}
// Waist and rib sections below the armholes. Each row is the height
// above the hip sockets, half width, rear, front and the fabric chart row.
const sections=[
  [-.77,17.35,-11.41,11.69,710],[-.64,17.85,-11.8,12.06,708],[-.27,18.22,-11.95,12.28,704],
  [.13,18.19,-11.91,12.39,701],[2.1,17.66,-11.48,12.45,679],[4.4,16.9,-10.28,12.04,649],
  [8,15.78,-8.88,12.01,617],[11.5,14.9,-8,11.86,590],[14.8,14.11,-7.79,11.72,558],
  [17.8,13.55,-7.73,11.24,535],[20.5,13.4,-8,10.97,513],[23,13.57,-8.54,11.03,495],
  [26,13.96,-9.26,11.1,465],[29.4,14.41,-10.23,11.44,441],[32,14.86,-10.9,11.8,417],
  [34.5,15.18,-11.13,12.3,398],[35.5,15.2,-11.17,12.32,389],
];

const chestSlices=76,armSlices=40;
const phase=Math.PI/chestSlices;
// Give each armhole two edges by placing pairs of vertices exactly at
// its front and back. The entire boundary is also the first deltoid ring.
const perimeter=Array.from({length:chestSlices},(_,i)=>{
  const a=phase+2*i*phase;
  const u=clamp(Math.sin(a)/Math.cos(phase),-1,1);
  return [u,Math.cos(a)>0?1:-1,Math.sqrt(Math.max(0,1-u*u))];
});
function shirt(m,b){
  // When lying face down the ribs expand towards the back and sides.
  const frontBreath=b.inhale*(1-(b.frontLoad||0));
  const rearBreath=b.inhale*(b.frontLoad||0);
  // The front of the rib cage bears weight in the prone setups.
  const chestDepth=1.88-.53*(b.frontLoad||0);
  // Gather the front and sides of the waistband as the hips bend.
  // The back stays in place on the mat.
  const crease=b.legs.map(l=>ramp(angle(dir(l.knee,l.hip),b.spine[0].y),24,95));
  // In a supported row the resting arm is solved first, on either side.
  const shoulders=sides.map(s=>{
    const a=b.arms.find(arm=>arm.s===s);
    const elevation=dot(dir(a.shoulder,a.elbow),b.chest.y);
    const raised=ramp(elevation,-.95,1);
    const lift=1.35+3.26*ramp(elevation,-.77,.97);
    const delta=sub(a.shoulder,at(b.chest,a.s*16.55,0,0));
    return {raised,lift,delta,front:[],rear:[]};
  });
  m.begin(chestSlices,TOP);
  for(const [h,w,back,front,tex] of sections){
    const f=crossSection(b,h);
    let j=0;
    m.ring(f.p,f.x,f.z,w,(front-back)/2,(v,i,x,z,sn,cs,a)=>{
      const side=abs(sn),forward=ramp(cs,-.12,.64);
      const joint=shoulders[sn<0?0:1];
      const hem=1-ramp(h,-1,9);
      const gather=crease[sn<0?0:1]*(.22+4.85*ramp(cs,-.71,.6))*(1-ramp(h,-1,15));
      const dy=hem*(.55*sn*sn-.59*cs+.2)+gather+joint.lift*ramp(h,26,36.45)*side**4;
      const ripple=.12*Math.sin(h*1.82+2.56*Math.sin(a*2.4))*bump(h-17,9);
      const depth=(front+back)/2+cs*ripple+forward*(
        chestDepth*bump(abs(x)-6.8,6.42)*bump(h-36.4,5.7)+.37*frontBreath*ramp(h,6,32))
        -.42*rearBreath*ramp(h,12,32)*ramp(-cs,-.7,.95);
      const [u,frontSide,q]=perimeter[j++];
      const shift=ramp(h,31,36.45);
      const band=hem*(.16+.69*ramp(h,3,-1));
      const dx=sn*(ripple-band)+shift*(u-sn)*w;
      // The fabric and the soft tissue of the back spread out against
      // the support. Keep a shallow hollow under the waist.
      const settle=(b.backLoad||0)*ramp(-cs,.08,.99)*bump(h-17.2,10.2)*1.55;
      const dz=depth+shift*(q*frontSide-cs)*(front-back)/2-settle-band*.37*cs;
      for(let k=0;k<3;k++)v[i+k]+=f.z[k]*dz+f.y[k]*dy+f.x[k]*dx;
      v[i+10]=1;
      v[i+6]=.49+.00823*x;
      v[i+7]=tex/1536;
      v[i+8]=ramp(cs,.23,.86)*(1-ramp(abs(x),10,15.7));
    });
  }

  const first=m.count;
  for(let r=0;r<=armSlices/2;r++){
    const u=-Math.cos(Math.PI*r*2/armSlices),q=.5+.5*u;
    const h=36.45+17.55*q, f=crossSection(b,h);
    const half=15.22-4.24*ramp(q,0,.69)-2.63*ramp(q,.6,1.07);
    const depth=11.74-6.16*ramp(q,0,1);
    let j=0;
    m.ring(f.p,X,Z,0,0,(v,i)=>{
      const [t,front,radial]=perimeter[j++];
      const joint=shoulders[t<0?0:1];
      const {delta,lift,raised}=joint;
      const x=half*t;
      const edge=(5.82+.18*front-.49*raised)*Math.sqrt(Math.max(0,1-u*u));
      const contour=Math.hypot(depth*radial,edge*t);
      const z=front*contour+.56+(front<0?0:ramp(radial,0,.52)*(
        chestDepth*bump(abs(x)-6.8,6.42)*bump(h-36.4,5.7)+.37*frontBreath*(1-q)))
        -.42*rearBreath*ramp(-front*radial,-.7,.95)*(1-q);
      const dy=lift*(1-ramp(q,.01,.87))*t**4+.7*raised*q*t*t;
      const weight=t*t*ramp(q,0,.8);
      for(let k=0;k<3;k++)v[i+k]+=f.x[k]*x+f.y[k]*dy+f.z[k]*z+weight*delta[k];
      const neckline=front>0?47.2+1.6*raised+6.5*(x/7.13)**2:52.18+2.6*(x/6.42)**2;
      v[i+10]=Math.min(neckline-h,.21+(1-abs(t))*8.5);
      v[i+6]=.49+.00823*x;
      v[i+7]=(381-q*120)/1536;
      v[i+8]=front>0?ramp(radial,.15,.81)*(1-2*ramp(h,40,48)):0;
      if(abs(t)>.99999)(front>0?joint.front:joint.rear).push(i);
    });
  }

  // Form the neck and jaw as adjoining rings. Rotate each section in
  // its own local frame, keeping the neck full as the head turns.
  const last=m.count-chestSlices, f=b.head;
  const base={...b.chest,p:at(b.chest,0,3.55,.56)};
  const upper={...f,p:at(f,0,-9.54,-1.43)};
  const turn=dot(f.z,b.chest.x);
  const tendons=sides.map(s=>[at(b.chest,2.6*s,2.75,5.8),at(b.head,6*s,-2.8,-.85)]);
  for(const q of [.035,.084,.15,.23,.32,.43,.55,.68,.8,.91,1]){
    const h=9.3*q;
    const basis=blendFrame(base,upper,ramp(q,.02,1.11));
    const {p,x,z}=basis;
    const band=tendons.map(([a,c])=>dir(p,lerp(a,c,q*.73)));
    const rise=ramp(q,0,.42)*(1-ramp(q,.87,1.45));
    let j=0;
    m.ring(p,x,z,0,0,(v,i)=>{
      const start=(last+j)*stride;
      const [u,front,r]=perimeter[j];
      const {sn,cs}=angles[j++];
      const t=sn,c=cs;
      const muscle=band.reduce((sum,d,n)=>{
        const along=t*dot(d,x)+c*dot(d,z);
        return sum+(.27-.12*turn*sides[n])*ramp(along,.84,1);
      },0)*rise;
      const width=4.28+4.23*exp(-h*.38)+.41*ramp(q,.55,1);
      const thick=4.48+1.10*exp(-h*.27)+.36*ramp(q,.55,1);
      const slope=-1.97*c*ramp(q,.3,1);
      const nape=.28*bump(h-4.9,3)*Math.max(0,-c)*rise;
      for(let k=0;k<3;k++){
        const point=p[k]+x[k]*(width+muscle)*t+z[k]*((thick+muscle)*c-nape)+basis.y[k]*slope;
        const bias=v[start+k]-base.p[k]-base.x[k]*8.51*u-base.z[k]*5.58*front*r;
        v[i+k]=point+bias*(1-ramp(q,0,.74));
      }
      v[i+10]=-.7;v[i+6]=.49+.00823*width*t;
      v[i+7]=(261-h*120/17.55)/1536;v[i+8]=-Math.max(0,c)*(1-ramp(q,.39,.96));
    });
  }
  const seam=m.count-chestSlices;
  for(const q of [.36,.63,.8,.93,1]){
    let j=0;
    m.ring(f.p,X,Z,0,0,(v,i)=>{
      const {c,p}=faceRows[0][j];
      const target=at(f,...p),start=(seam+j++)*stride;
      const chin=ramp(c,.2,.95);
      for(let k=0;k<3;k++){
        const bend=-chin*Math.sin(Math.PI*q)*(.46*f.y[k]-.42*f.z[k]);
        v[i+k]=mix(v[start+k],target[k],q)+bend;
      }
      v[i+10]=-.7;v[i+6]=.49+.00823*p[0];v[i+7]=193/1536;v[i+8]=0;
    });
  }
  const v=m.vertices;
  // Ease the turns beneath the chin, at the collar and at the base of
  // the skull. Constrain these passes to the soft tissues of the neck.
  const prev=chestSlices*stride;
  for(let pass=0;pass<5;pass++){
    for(let j=0;j<chestSlices;j++){
      const t=(last+j)*stride, stop=(m.count-2*chestSlices+j)*stride;
      const target=at(f,...faceRows[1][j].p);
      for(let k=0;k<3;k++){
        let before=v[t+k];
        for(let i=t+k+prev;i<=stop+k+prev;i+=prev){
          const curr=v[i];
          const next=i>stop+k?target[k]:v[i+prev];
          v[i]=curr*.54+.23*(before+next);
          before=curr;
        }
      }
    }
  }
  // When the chin tucks, the front of the throat shortens. The back
  // shortens during extension. Distribute compression along that side
  // of the neck so the skin doesn't turn inside out.
  for(let j=0;j<chestSlices;j++){
    const t=(last+j)*stride,stop=(m.count-chestSlices+j)*stride;
    const axis=f.y;
    const coord=i=>v[i]*axis[0]+v[i+1]*axis[1]+v[i+2]*axis[2];
    const lo=coord(t),hi=coord(stop);
    const c=angles[j].cs;
    const amount=ramp(hi-lo,8,3);
    const release=ramp(c,.42,.94)*ramp(hi-lo,5.1,1.8)*.73;
    for(let i=t+prev;i<stop;i+=prev){
      const q=(i-t)/(stop-t);
      const distance=mix(lo,hi,q)-coord(i);
      for(let k=0;k<3;k++){
        const value=v[i+k]+axis[k]*amount*distance;
        v[i+k]=mix(value,mix(v[t+k],v[stop+k],q),release);
      }
    }
  }
  m.end(first,last);
  return shoulders;
}
// Face in chin-relative coordinates. A single UV chart moves rigidly with
// the skull. Nose bridge, orbits, lips and cheeks are real surface relief.
const profile=[
  [0,.5,.79,6.33],[.36,2.52,3.7,4.54],[1.38,4.22,5,3.2],[2.5,5.05,6.11,2.01],
  [3.16,5.52,6.65,1.41],[3.9,5.87,7.24,.96],[4.43,6.02,7.51,.71],
  [4.88,6.1,7.7,.49],[5.55,6.24,8,.12],[6.44,6.48,8.26,-.36],[6.96,6.58,8.36,-.53],
  [7.41,6.76,8.53,-.59],[7.97,6.93,8.68,-.64],[8.5,7.06,8.87,-.7],
  [9.2,7.25,9,-.77],[9.9,7.33,9.14,-.86],[10.57,7.37,9.2,-.95],
  [11.28,7.37,9.1,-1.03],[11.95,7.39,9.22,-1.02],[12.5,7.42,9.34,-1],
  [13.47,7.51,9.49,-1.03],[14.6,7.58,9.56,-1.1],[15.7,7.61,9.58,-1.17],
  [16.9,7.61,9.51,-1.23],[18.12,7.41,9.36,-1.34],[19.24,6.98,8.8,-1.48],
  [20.68,5.62,7.53,-1.6],[21.81,3.65,5.51,-1.7],[22.55,.15,.27,-1.8],
];
// Beneath the chin each successive section rises around the jaw
// toward the ear. At eye level the chart is unchanged.
const angles=Array.from({length:chestSlices},(_,j)=>{
  const a=phase+2*phase*j;
  return {sn:Math.sin(a),cs:Math.cos(a)};
});
const outline=contour(profile,8);
const faceRows=profile.map(([height],row)=>angles.map(({sn,cs:c})=>{
  const base=.52+2.61*(1-c)-1.73*ramp(-c,.23,1);
  const y=height<6.96?base+(6.96-base)*height/6.96:height;
  const index=outline.findIndex(a=>a[0]>=y);
  const a=outline[index-1],b=outline[index];
  const [,w,d,shift]=a.map((v,i)=>mix(v,b[i],(y-a[0])/(b[0]-a[0])));
  const tip=row===profile.length-1;
  const x=tip?0:w*sn,u=abs(x);
  const bump2=(cx,cy,rx,ry)=>bump(u-cx,rx)*bump(y-cy,ry);
  const offset=ramp(c,.3,.75)*(2.26*bump2(0,7.62,1.09,.83)+1.32*bump2(0,9.31,1.06,2.52)
    +.72*bump2(1.04,7.43,.71,.55)-.61*bump2(3,11.29,1.81,1.12)
    +.31*bump2(3,12.67,2.25,.8)+.46*bump2(.2,4.54,2.45,1.04)
    +.26*bump2(0,3.86,1.62,.51)+.49*bump2(4.11,8.91,1.81,1.44));
  const hairline=5+6.13*ramp(c,-.86,-.2)+5.7*ramp(c,.01,.57)+1.32*ramp(c,.57,1);
  const scalp=ramp(y-hairline,-.62,.7);
  const p=tip?[0,y-10.5,shift-.23]:[x+scalp*.51*sn,y-10.5,shift+d*c+offset+scalp*(c*.53-.23)];
  return {c,p,u:.496+x/22.3,v:.974-y/23.5,front:ramp(c,.05,.59)*ramp(y-base,0,.74),hair:y-hairline};
}));
// The rim tilts back from the lobe. Sculpt a shallow bowl, outer fold
// and tragus, keeping the inner edge attached to the head at all angles.
const auricle=[
  [-2.83,6.47,.46,.14,.14],[-2.65,6.67,.45,.56,.61],
  [-2.28,6.84,.34,.75,.95],[-1.91,6.9,.27,.79,1.1],
  [-1.35,7.04,.09,.77,1.26],[-.84,7.09,-.13,.84,1.43],
  [-.21,7.13,-.32,.92,1.57],[.41,7.12,-.43,1,1.63],
  [1.03,7.05,-.55,1.11,1.62],[1.69,7.08,-.65,1.09,1.54],
  [2.15,7.21,-.64,.91,1.33],[2.48,7.28,-.63,.56,.99],
  [2.71,7.29,-.65,.2,.45],[2.73,7.29,-.65,.05,.06],
];
function ear(m,f,s){
  m.begin(24,EAR);
  for(const [h,x,z,w,d] of auricle){
    m.ring(at(f,s*x,h-1,z),f.x,f.z,w,d,(v,i,dx,dz,sn,cs)=>{
      const fold=(.14*bump(abs(cs)-.78,.16)-.31*bump(cs-.28,.31)
        -.15*bump(cs+.43,.21))*bump(h-.08,1.7)*ramp(sn*s,0,.5);
      for(let j=0;j<3;j++)v[i+j]+=s*f.x[j]*fold;
      v[i+6]=(1117.4+19.72*(z+dz))/1536;
      v[i+7]=(375.3-21.2*h)/1024;
      v[i+8]=s*sn;
      v[i+10]=.95+.37*fold;
    });
  }
  m.end();
}
function hairBun(m,f,high){
  const p=at(f,0,high?11.95:9.34,high?-6.45:-9.56);
  const height=high?3.72:4.63,depth=high?3.52:4.5;
  m.begin(40,HAIR);
  for(let j=0;j<=20;j++){
    const latitude=(j-10)*Math.PI/20,y=Math.sin(latitude),r=Math.max(.006,Math.cos(latitude));
    m.ring(mad(p,f.y,height*y),f.x,f.z,4.82*r,depth*r,(v,i,dx,dz,sn,cs,a)=>{
      const twist=.039*Math.sin(5*a+3*y)+.02*Math.sin(8*a-5*y);
      for(let k=0;k<3;k++)v[i+k]+=twist*(f.z[k]*dz+f.x[k]*dx);
      v[i+6]=(1004+14*dz+3*dx)/1536;
      v[i+7]=(125-67*y+1.75*dx)/1024;
      v[i+8]=sn*r;
      v[i+10]=.96+twist*1.67;
    });
  }
  m.end();
}
function head(m,b){
  const f=b.head;
  const first=m.count,neck=first-chestSlices;
  m.begin(chestSlices,FACE);
  for(const ring of faceRows){
    let j=0;
    m.ring(f.p,X,Z,0,0,(v,i)=>{
      const {p,u,v:t,front,hair}=ring[j++];
      for(let k=0;k<3;k++)v[i+k]+=f.x[k]*p[0]+f.y[k]*p[1]+f.z[k]*p[2];
      if(ring===faceRows[0])for(let k=0;k<3;k++)v[i+k]=v[i-chestSlices*stride+k];
      v[i+6]=u;v[i+7]=t;v[i+8]=front;v[i+10]=hair;
    });
  }
  m.end();
  const v=m.vertices;
  for(let j=0;j<chestSlices;j++){
    const a=(neck+j)*stride,b=(first+j)*stride;
    const n=unit([3,4,5].map(k=>v[a+k]+v[b+k]));
    const top=(m.count-chestSlices+j)*stride;
    for(let k=0;k<3;k++){
      v[a+k+3]=v[b+k+3]=n[k];
      v[top+k+3]=f.y[k];
    }
  }
  for(const s of sides)ear(m,f,s);
  // A higher bun clears the mat during supine work.
  hairBun(m,f,b.supine);
}

// Ease the fabric between the hip and thigh. Measure the other
// surface in its own moving frame, then distribute the fold over
// both sets of vertices. The skeleton and the support stay fixed.
function contour(rows,steps){
  const out=[];
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<steps;j++){
    const t=j/steps,u=1-t;
    out.push(rows[i].map((b,k)=>{
      const a=rows[Math.max(0,i-1)][k],c=rows[i+1][k],d=rows[Math.min(rows.length-1,i+2)][k];
      return (1+2*t)*u*u*b+(1+2*u)*t*t*c+.5*(u*u*t*(c-a)-t*t*u*(d-b));
    }));
  }
  out.push(rows.at(-1));
  return out;
}
const hipSections=contour(pelvisRows,3);
const legSections=contour([
  [14.2,7.49,8.64,1.52],[18.15,8.16,9.61,1.62],[22.1,8.93,10.11,1.67],
  [26.7,9.35,10.5,1.54],[31,9.47,10.72,1.1],[34.32,9.56,10.84,.68],
  [37.6,9.12,10.05,.37],[40,8.57,9.19,.1],[43,7.91,7.79,0],[45.9,6.41,6.66,0],
  [48.45,4.09,4.6,.12],[49.4,2.23,3.23,0],[50,.18,.26,0],
],3);
function fold(m,first,last,basis,sections,s,hip,waist,seat,flex){
  const {x,y,z,p}=basis,v=m.vertices;
  for(let i=first*stride;i<last*stride;i+=stride){
    if(hip&&v[i]*s<-1)continue;
    const dx=v[i]-p[0],dy=v[i+1]-p[1],dz=v[i+2]-p[2];
    const h=dx*y[0]+dy*y[1]+dz*y[2];
    if(h<=sections[0][0]||h>=sections.at(-1)[0])continue;
    let j=0;
    while(h>sections[j+1][0])j++;
    const [lo,w,r,cz]=sections[j],[hi,w2,r2,cz2]=sections[j+1];
    const a=(h-lo)/(hi-lo);
    const A=mix(w,w2,a),B=mix(r,r2,a);
    const u=(dx*x[0]+dy*x[1]+dz*x[2])/A;
    const d=(dx*z[0]+dy*z[1]+dz*z[2]-mix(cz,cz2,a))/B;
    const q=Math.sqrt(u*u+d*d);
    if(q<.25||q>2)continue;
    const nx=u/A, nz=d/B;
    const ny=-(u*nx*(w2-w)+d*nz*(r2-r)+nz*(cz2-cz))/(hi-lo);
    const scale=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
    const dist=(q-1)*q*scale;
    const k=3.93;
    if(dist>k||dist<-k)continue;
    const normal=local(basis,nx*scale,ny*scale,nz*scale);
    const n=[v[i+3],v[i+4],v[i+5]];
    const height=(v[i]-waist.p[0])*waist.y[0]+(v[i+1]-waist.p[1])*waist.y[1]+(v[i+2]-waist.p[2])*waist.y[2];
    const t=ramp(dot(n,normal),-.56,.4)*(1-ramp(height,-5+2.2*flex,-.65+2.2*flex));
    const weight=clamp(1-abs(dist)/k);
    // Standing, the fabric falls down the thigh. Only as the thigh
    // lifts does the underside of the pelvis form a visible fold.
    const drape=hip?weight*(2-weight):0;
    const both=unit(lerp(n,normal,mix(drape,.5-.5*dist/k,flex)*t));
    const offset=weight*weight*k*.25*t*flex*ramp(v[i+1]-seat,.7,3.1);
    for(let c=0;c<3;c++){
      v[i+c]+=both[c]*offset;
      v[i+3+c]=both[c];
    }
    v[i+8]*=1-ramp(weight,0,.65);
  }
}


// The pelvis is separate from the mobile lumbar stations. The same
// width across the two hip sockets is retained even in a deep squat.
function pelvis(m,b){
  const f=b.spine[0];
  m.begin(40,TIGHTS);
  for(const [y,x,w,z] of hipSections){
    m.ring(at(f,0,y,z),f.x,f.z,x,w,(v,i,dx,dz,sn,cs)=>{
      const round=bump(y+4.9,4.3)*ramp(-cs,.09,.65);
      const delta=round*(.16*bump(dx,2)-.81*bump(abs(dx)-7.21,4.4));
      for(let j=0;j<3;j++)v[i+j]+=f.z[j]*delta;
    });
  }
  m.end();
}
// At a bent joint the calf folds onto the thigh or the forearm onto
// the upper arm. Taper the inside of the hinge and ease both surfaces
// up to their common contact plane before computing the skin normals.
function flexion(m,joint,incoming,outgoing,bend,mid,half,span,first){
  if(bend<=9)return;
  const tangent=unit(add(incoming,outgoing)),front=unit(sub(incoming,outgoing));
  const radians=bend*Math.PI/360,limit=Math.cos(radians);
  const v=m.vertices,amount=ramp(bend,9,37);
  for(let row=first;row<(m.count-m.start)/m.n;row++){
    const u=(row-mid)/half,side=Math.sign(u);
    const t=clamp(abs(u)),turn=t*radians;
    const crease=span*t*Math.sin(turn);
    const squeeze=1-limit/Math.cos(turn);
    const r=.78*t;
    const start=(m.start+row*m.n)*stride;
    for(let i=start;i<start+m.n*stride;i+=stride){
      const x=v[i]-joint[0],y=v[i+1]-joint[1],z=v[i+2]-joint[2];
      const depth=x*front[0]+y*front[1]+z*front[2];
      const pinch=Math.max(0,-depth-crease)*squeeze;
      const gap=(x*tangent[0]+y*tangent[1]+z*tangent[2])*side-.023*t;
      const push=gap>=r?0:gap<=-r?-gap:(r-gap)*(r-gap)/(4*r);
      if(!pinch&&!push)continue;
      for(let j=0;j<3;j++)v[i+j]+=amount*(pinch*front[j]+push*side*tangent[j]);
    }
  }
}
// Chart centres and usable half-widths in the clothing reference.
// Follow each leg from ankle to hip so the background between the
// thighs never wraps around a bent knee or across the inner calf.
const tightsRows=[
  [730,425,583,61],[790,421,585,68],[850,423,583,65],[910,421,584,54],
  [970,420,585,46],[1050,416,587,41],[1090,409,593,36],[1130,401,600,38],
  [1190,399,601,41],[1250,397,603,32],[1310,395,604,25],[1366,396,601,20],
];
function leg(m,l,b){
  const {hip,knee,ankle,forward,s}=l;
  const calf=dir(ankle,knee),thigh=dir(knee,hip);
  const x=unit(cross(thigh,calf),unit(cross(calf,forward)));
  const bent=angle(calf,thigh);
  const point=(p,axis,w,d,off=0,along=0)=>{
    const z=cross(x,axis);
    const row=mix(1395,730,clamp(along/81));
    let j=0;
    while(j<tightsRows.length-2&&tightsRows[j+1][0]<row)j++;
    const a=tightsRows[j],c=tightsRows[j+1],t=clamp((row-a[0])/(c[0]-a[0]));
    const col=s<0?1:2,u=mix(a[col],c[col],t),extent=mix(a[3],c[3],t);
    m.ring(mad(p,z,off),x,z,w,d,(v,i,dx,dz,sn,cs)=>{
      v[i+6]=(u+extent*sn)/1024;
      v[i+7]=row/1536;
      v[i+8]=(.32+.52*ramp(cs,-.15,.6))*(1-ramp(along,63,81));
    });
  };
  m.begin(28,TIGHTS);
  for(const [h,w,d,off] of [[3.7,2.86,3.3,0],[4.05,3.23,3.57,0],[4.45,3.19,3.55,0],[6.77,3.14,3.55,-.08],
    [10.33,3.4,3.94,-.32],[14.8,4.02,4.87,-.75],[21,5.15,5.97,-1.17],[25.83,5.71,6.37,-1.25],
    [29,5.74,6.21,-.95],[32.3,5.34,5.53,-.27],[35.6,4.89,5.14,.31],[38.32,5,5.35,.47]]){
    point(mad(ankle,calf,h),calf,w,d,off,h);
  }
  for(const t of [0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1]){
    const axis=axial(calf,x,-bent*t);
    const k=mad(knee,t<.5?calf:thigh,(2*t-1)*1.13);
    point(k,axis,5.16+.17*t,5.51+.34*t,.55+.35*t,39+2*t);
  }
  for(const [h,w,d,off] of [[3.05,5.52,6.15,1],[6,5.92,6.72,1.21],[9.5,6.54,7.48,1.36],
    ...legSections]){
    point(mad(knee,thigh,h),thigh,w,d,off,h+40);
  }
  flexion(m,knee,calf,thigh,bent,17,5,1.13,2);
  m.end();
  const waist=b.spine[0],flex=ramp(angle(thigh,waist.y),18,80);
  const seat=b.id.endsWith(':5')&&b.blocks.length?b.blocks[0].height:0;
  fold(m,m.start+24*28,m.count,waist,hipSections,s,false,waist,seat,flex);
  fold(m,0,m.parts[1][1],{p:knee,x,y:thigh,z:cross(x,thigh)},legSections,s,true,waist,seat,flex);

  // Soft tissue flattens at the inner thigh as the legs come together.
  // Ease into a common contact plane without moving the hip sockets or
  // affecting the shins, which can cross in the two raised-leg Waves.
  const v=m.vertices;
  for(let i=(m.start+20*28)*stride;i<m.count*stride;i+=stride){
    const gap=s*v[i];
    if(gap>=.9)continue;
    const t=clamp((gap+.9)/1.8);
    v[i]=s*(.003+.897*t*t);
    const x=t*v[i+3]-(1-t)*s,y=t*v[i+4],z=t*v[i+5];
    const inv=1/Math.sqrt(x*x+y*y+z*z+1e-16);
    v[i+3]=x*inv;v[i+4]=y*inv;v[i+5]=z*inv;
  }
  foot(m,l,calf);
}

// Open the top of the hindfoot and carry that rim into the lower leg.
// Position the heel and the ball independently of the ankle's flexion.
const soleRows=[...heelRows,
  [2.42,4.17,3.65,4.12],[4.76,4.07,3.78,3.7],[7.12,3.47,4.08,2.82],
  [9.75,2.63,4.48,2.45],[11.62,2.33,4.64,2.34],[13.47,2.04,4.7,2.05],
  [14.61,1.92,4.4,1.83],[15.46,1.77,3.83,1.39],[16.12,1.67,2.25,.97],[16.55,1.64,.14,.31],
];
const soleN=28,from=8,to=20,backRow=2,frontRow=7;
const rim=[];
for(let i=14;i>from;i--)rim.push(frontRow*soleN+i);
for(let i=frontRow;i>backRow;i--)rim.push(i*soleN+from);
for(let i=from;i<to;i++)rim.push(backRow*soleN+i);
for(let i=backRow;i<frontRow;i++)rim.push(i*soleN+to);
for(let i=to;i>14;i--)rim.push(frontRow*soleN+i);

function foot(m,l,calf){
  const {foot:f,ankle,s}=l;
  const start=m.count;
  m.begin(soleN,SKIN);
  for(const [z,h,w,d] of soleRows){
    m.ring(at(f,-.37*s*ramp(z,5,13),h-7.15,z),f.x,mul(f.y,-1),w,d,(v,i,x,y,sn,cs)=>{
      const arch=.89*bump(z-6,3.9)*ramp(-s*sn,-.44,1)*ramp(cs,-.3,.8);
      for(let j=0;j<3;j++)v[i+j]+=arch*f.y[j];
    });
  }
  m.end(Infinity,Infinity,{start:start+backRow*soleN,end:start+frontRow*soleN,from,to});

  const v=m.vertices;
  const path=rim.map(r=>{
    const i=(start+r)*stride, p=[v[i],v[i+1],v[i+2]];
    const delta=sub(p,ankle), u=dot(delta,f.x), a=dot(delta,f.z);
    const side=u/Math.hypot(u,a),forward=a/Math.hypot(u,a);
    return {i,p,side,forward};
  });
  m.begin(path.length,SKIN);
  const idx=m.count;
  for(const [h,w,d,t] of [
    [-3,3.46,4,0],[-2.26,3.45,4.12,.21],[-1.61,3.37,3.84,.49],
    [-.9,3.24,3.5,.77],[.05,3.12,3.38,.95],[.85,3.08,3.31,1],
    [1.56,3,3.22,1],[2.3,2.94,3.22,1],[3.3,2.95,3.27,1],[4.32,2.96,3.25,1],[5.36,2.85,3.03,1],
  ]){
    const up=unit(lerp(f.y,calf,ramp(h,-1.5,3.45)));
    const lateral=perp(up,f.x),front=cross(lateral,up);
    const base=mad(ankle,calf,Math.max(0,h));
    let column=0;
    m.ring(base,lateral,front,1,1,(v,i)=>{
      const {p,side,forward}=path[column++];
      const bone=.47*bump(forward+.11,.36)*bump(h+.67*s*side,1.16);
      const point=mad(mad(base,lateral,side*(w+bone)),front,forward*d);
      const bulge=(1-t)*t*1.18;
      for(let j=0;j<3;j++)v[i+j]=mix(p[j],point[j],t)+bulge*(
        side*lateral[j]+forward*front[j]-f.y[j]*.38);
    });
  }
  m.end();
  path.forEach(({i},j)=>{
    const k=(idx+j)*stride;
    const n=unit([v[i+3]+v[k+3],v[i+4]+v[k+4],v[i+5]+v[k+5]]);
    for(let r=0;r<3;r++)v[i+3+r]=v[k+3+r]=n[r];
  });
  // Toe pads flatten at the ball during the heel raise. The first toe
  // and second toe have separate lengths, nails and flexion angles.
  const rise=Math.asin(clamp(-f.z[1],0,1))*180/Math.PI;
  for(let j=0;j<5;j++){
    const x=s*[-3.59,-1.61,.24,1.94,3.4][j];
    const r=[1.18,.96,.88,.78,.72][j],length=[5.89,6.16,5.41,4.55,3.79][j];
    const base=at(f,x,1.55-7.15,14.05-.31*j);
    const curled=-l.curl*(24-1.5*j)+3;
    const pitch=calf[1]>.8?mix(curled,-rise-2,ramp(rise,0,9)):curled;
    const y=axial(f.y,f.x,pitch),z=axial(f.z,f.x,pitch);
    m.begin(14,SKIN);
    for(const [q,w,h,offset] of [[-.21,.67,.72,.13],[.09,.99,1.08,.13],[.38,.92,.96,0],
      [.53,.93,1.04,.02],[.69,.94,.98,-.04],[.82,.94,.92,-.1],[.93,.73,.74,-.14],
      [.986,.4,.38,-.13],[1.01,.06,.1,-.13]]){
      const point=mad(mad(base,z,length*q),y,offset);
      m.ring(point,f.x,mul(y,-1),r*w,r*h);
    }
    m.end();
    m.oval(mad(mad(base,z,length*.78),y,r*.88-.09),r*.67,.085,length*.12,NAIL,10,{x:f.x,y,z});
  }
}

// Transport the upper arm's radial axes from the armhole. This rotation
// stays well-defined when an elbow points straight forward, as in a squat.
function armFrame(chest,s,up){
  const outward=mul(chest.x,s);
  const k=cross(outward,up),t=dot(outward,up);
  const y=chest.y;
  const side=mad(add(y,cross(k,y)),cross(k,cross(k,y)),1/Math.max(.0001,1+t));
  const x=mul(perp(up,side),-s);
  return {x,z:cross(x,up),outward};
}

function cap(m,h,b,joint,up,x,z,outward){
  const {s,shoulder}=h, {raised}=joint;
  const elevation=dot(up,b.chest.y);
  const down=1-ramp(elevation,-.96,-.15),reach=ramp(elevation,.61,.99);
  const {y:vertical,z:forward}=b.chest;
  const v=m.vertices;
  const end=mad(shoulder,up,12);
  // The four controls of each longitudinal curve start exactly on the
  // chest seam, round the deltoid and join the humerus tangentially.
  const curves=[];
  for(let i=0;i<armSlices;i++){
    const [sn,cs]=m.circle[i];
    const u=-s*sn,top=Math.max(0,u),under=Math.max(0,-u);
    const anchor=(cs>0?joint.front:joint.rear)[Math.round(Math.acos(clamp(-u,-1,1))*armSlices/(2*Math.PI))];
    const outside=mix(5.34+top*(1.83-4.72*raised)-under*(6.41-2.3*raised)
      +(1.93*top+1.49*under)*down,3.33-1.21*top,reach);
    const height=mix((-2.05+raised*5.04)*top+under*(9.1+2.1*raised)
      +(1.54*top-5.98*under)*down,8.25-5.57*top,reach);
    const p=[v[anchor],v[anchor+1],v[anchor+2]];
    const a=add(p,add(mul(outward,outside),mad(mul(vertical,height),forward,.17*cs)));
    const endPoint=add(end,mad(mul(x,3.9*sn),z,4.18*cs));
    const normal=mad(mul(x,sn),z,cs);
    const tangent=add(mul(up,-(5.98+.91*top-3.34*under)),mad(mul(x,sn*.49),z,cs*.59));
    const tilt=add(mul(vertical,2.42*top-1.6*under),mul(outward,.73*top+.89*under));
    const overhead=mad(mul(vertical,-6.41+3.13*top),normal,.3);
    const c=add(endPoint,lerp(mad(tangent,tilt,down),overhead,reach));
    const muscle=mad(mul(normal,.33),outward,top*down*.84);
    const rise=bump(u-.87,.47)*(.31+.44*raised)+bump(u+.98,.28)*.55;
    curves.push({p,a,c,endPoint,muscle,rise,u,cs,anchor});
  }
  const start=m.count;
  for(let r=0;r<=14;r++){
    const t=r/14,w=1-t,swell=Math.sin(t*Math.PI),bulk=bump(t-.54,.31)*swell;
    let j=0;
    m.ring(shoulder,X,Z,0,0,(buf,i)=>{
      const {p,a,c,endPoint,muscle,rise,u,cs}=curves[j++];
      const fold=bump(t-.32+.13*u,.113)*bump(u+.34,.54)*(.34+.28*reach);
      const arch=cs*swell*(.46*bump(t-.33,.23)*bump(u+.21,.4)-fold);
      for(let k=0;k<3;k++){
        buf[i+k]=w*w*w*p[k]+3*w*w*t*a[k]+3*w*t*t*c[k]+t*t*t*endPoint[k]
          +bulk*muscle[k]+vertical[k]*rise*swell+forward[k]*arch;
      }
    });
  }
  return {start,curves};
}

// Parallel-transport the width of the hand down the forearm, then draw
// through the wrist into the palm as one continuous sheet of skin.
// Keeping the same ring phase avoids flips as the thumb turns over.
function transport(v,from,to){
  return mad(v,add(from,to),-dot(v,to)/(1+dot(from,to)));
}
function wristBridge(m,h,lower,lowerX,thumb){
  const a=dot(lowerX,thumb),b=dot(cross(lowerX,lower),thumb);
  const ring=(p,x,z,w,d)=>m.ring(p,
    mad(mul(x,w*a),z,-d*b),mad(mul(x,w*b),z,d*a),1,1);
  let connected=false;
  return (p,x,z,w,d)=>{
    if(!connected){
      const along=unit(cross(z,x));
      // Interpolate between the two skin sections on either side of
      // the joint. The end tangents follow the forearm and the palm.
      const start=mad(h.wrist,lower,-3.97);
      const p1=mad(start,lower,2.47),p2=mad(p,along,-1.84);
      for(const [q,width,depth] of [[.17,2.32,1.88],[.34,2.3,1.85],[.51,2.32,1.86],
        [.68,2.39,1.89],[.84,mix(2.4,w,.4),mix(1.9,d,.48)]]){
        const u=lerp(start,p1,q),v=lerp(p1,p2,q),r=lerp(p2,p,q);
        const position=lerp(lerp(u,v,q),lerp(v,r,q),q);
        const axis=unit(lerp(lower,along,q));
        const wide=transport(thumb,lower,axis);
        ring(position,wide,cross(wide,axis),width,depth);
      }
      connected=true;
    }
    ring(p,x,z,w,d);
    // Continue the arm material into the palm, beyond the textured area.
    for(let j=m.count-m.n;j<m.count;j++)m.vertices[j*stride+6]=1272;
  };
}

function arm(m,h,b,joint){
  const {s,shoulder,elbow,wrist}=h;
  const up=dir(shoulder,elbow),lower=dir(elbow,wrist);
  const bend=angle(up,lower), flex=clamp(bend/145);
  const {x,z,outward}=armFrame(b.chest,s,up);
  const hinge=unit(cross(up,lower),x);
  const lowerX=axial(x,hinge,bend);
  m.begin(armSlices,ARM);
  const {start,curves}=cap(m,h,b,joint,up,x,z,outward);
  for(const [height,w,d] of [[13.15,3.81,4.06],[15.34,3.78,4.08],[18.4,3.66,3.91],
    [21.6,3.45,3.67],[24.7,3.17,3.32],[27.6,3.02,3.09],[29.15,3.05,3.04]]){
    const bulk=bump(height-17.6,5.6)*(.25+.4*flex);
    m.ring(mad(shoulder,up,height),x,z,w+.45*bulk,d+.83*bulk);
  }
  for(const t of [0,.125,.25,.375,.5,.625,.75,.875,1]){
    const axis=axial(up,hinge,t*bend);
    const side=axial(x,hinge,t*bend);
    const p=mad(elbow,t<.5?up:lower,(t*2-1)*.73);
    m.ring(p,side,cross(side,axis),3.12,3.04);
  }
  const thumb=transport(mul(h.t,s),h.d,lower);
  for(const [height,w,d] of [[1.47,3.16,3.13],[3.6,3.32,3.31],[5.62,3.39,3.38],[8.6,3.23,3.15],
    [11,3.03,2.91],[14.52,2.81,2.52],[18.12,2.51,2.19],[21.75,2.33,1.93]]){
    // Align the wrist ellipse with the thumb. Blending the two axes as
    // an ellipse avoids a half-turn when a hand pronates through 90°.
    const roll=ramp(height,4,25.72);
    const centre=mad(mad(elbow,lower,height),thumb,s*.22*bump(height-5.5,4.6));
    const lateral=mad(mul(lowerX,mix(w,d,roll)),thumb,dot(lowerX,thumb)*(w-d)*roll);
    const forward=cross(lowerX,lower);
    const front=mad(mul(forward,d),thumb,dot(forward,thumb)*(w-d)*roll);
    m.ring(centre,lateral,front,1,1);
  }
  flexion(m,elbow,up,lower,bend,26,4,.73,15);
  const circle=m.circle;
  hand(m,h,wristBridge(m,h,lower,lowerX,thumb));
  // Keep the same tangent on both sides of the shared armhole.
  const v=m.vertices;
  // Axial chart landmarks stay attached through the elbow bend.
  for(let r=0;r<armChart.length;r++){
    const u=armChart[r];
    for(let j=0;j<armSlices;j++){
      const i=(start+r*armSlices+j)*stride;
      v[i+6]=u;v[i+7]=circle[j][1];v[i+8]=s*circle[j][0];
    }
  }
  for(let j=0;j<armSlices;j++){
    const {anchor}=curves[j],i=(start+j)*stride;
    for(let k=3;k<=5;k++)v[anchor+k]=v[i+k];
  }
}

const armChart=[
  41,67,93,121,150,178,204,230,257,286,313,338,357,369,386,
  407,443,501,561,616,663,697,
  702,705,708,711,715,720,724,728,732,
  747,789,831,891,946,1015,1080,1148,1182,1210,1239,1255,1269,
];


export function buildBody(b,m=new Surface()){
  m.reset();
  m.part('pelvis');pelvis(m,b);
  for(const l of b.legs){m.part('leg'+l.s);leg(m,l,b);}
  if(b.id.endsWith(':5')&&b.blocks.length)m.contact(0,b.blocks[0].height,b.blocks[0]);
  m.part('shirt');const joints=shirt(m,b);
  m.part('head');head(m,b);
  for(const a of b.arms){m.part('arm'+a.s);arm(m,a,b,joints[a.s<0?0:1]);}
  m.contact();
  for(const w of b.bells){m.part('dumbbell');dumbbell(m,w);}
  for(const p of b.blocks){m.part('platform');platform(m,p);}
  return m;
}
