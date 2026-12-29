// An expanded study has its own camera. None of these gestures alter
// the rep clock, change the pose, or write to the user's settings.
import {clamp} from './body.js';

export function inspectCamera(canvas,tools,preset,redraw){
  const reset=tools.querySelector('[data-reset]');
  const mode=tools.querySelector('[data-drag]');
  const pointers=new Map();
  let active=false,angle=null,zoom=1,x=0,y=0,pan=false,frame;
  const report=()=>{
    mode.disabled=zoom===1;
    mode.textContent=pan?'Drag to move':'Drag to rotate';
    mode.setAttribute('aria-pressed',String(pan));
    reset.textContent=Number(zoom.toFixed(1))+'×';
    tools.querySelector('[data-minus]').disabled=zoom===1;
    tools.querySelector('[data-plus]').disabled=zoom===4;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{if(active&&canvas.isConnected)redraw();});
  };
  function clear(){
    pointers.clear();
    angle=null;zoom=1;x=0;y=0;pan=false;
    report();
  }
  function orbit(dx,dy){
    const [,yaw,tilt]=preset();
    angle={yaw:((angle?.yaw??yaw)+dx)%360,tilt:clamp((angle?.tilt??tilt)+dy,-2,88)};
    report();
  }
  function move(dx,dy,scale=1,ox=0,oy=0){
    const next=clamp(zoom*scale,1,4),r=next/zoom,limit=(next-1)/2;
    x=clamp(x*r+ox*(1-r)+dx,-limit,limit);
    y=clamp(y*r+oy*(1-r)+dy,-limit,limit);
    zoom=next;
    if(zoom===1)pan=false;
    report();
  }
  reset.onclick=clear;
  mode.onclick=()=>{pan=!pan;report();};
  tools.querySelector('[data-minus]').onclick=()=>move(0,0,1/1.5);
  tools.querySelector('[data-plus]').onclick=()=>move(0,0,1.5);
  const point=ev=>{
    const r=canvas.getBoundingClientRect();
    return [(ev.clientX-r.left)/r.width-.5,(ev.clientY-r.top)/r.height-.5];
  };
  canvas.onpointerdown=ev=>{
    if(!active||ev.button!==0||pointers.size>=2)return;
    pointers.set(ev.pointerId,point(ev));
    canvas.setPointerCapture(ev.pointerId);
  };
  canvas.onlostpointercapture=ev=>pointers.delete(ev.pointerId);
  canvas.onpointermove=ev=>{
    const prev=pointers.get(ev.pointerId);
    if(!active||!prev)return;
    const [u,v]=point(ev),dx=u-prev[0],dy=v-prev[1];
    pointers.set(ev.pointerId,[u,v]);
    if(pointers.size===2){
      const [px,py]=Array.from(pointers.entries()).find(([id])=>id!==ev.pointerId)[1];
      const radius=(a,b)=>Math.hypot((a-px)*canvas.clientWidth,(b-py)*canvas.clientHeight);
      const ratio=radius(u,v)/Math.max(1,radius(...prev));
      move(dx/2,dy/2,ratio,(prev[0]+px)/2,(prev[1]+py)/2);
    }else if(pan||ev.shiftKey)move(dx,dy);
    else orbit(dx*240,dy*105);
  };
  canvas.addEventListener('wheel',ev=>{
    if(!active||ev.ctrlKey||ev.metaKey)return;
    ev.preventDefault();
    move(0,0,Math.exp(-ev.deltaY*.002),...point(ev));
  },{passive:false});
  canvas.onkeydown=ev=>{
    if(!active)return;
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[ev.key];
    if(dir){
      const [u,v]=dir;
      if(pan||ev.shiftKey)move(u*.1,v*.1);else orbit(u*10,v*10);
    }else if(['+','=','-'].includes(ev.key))move(0,0,ev.key==='-'?1/1.5:1.5);
    else if(ev.key==='Home')clear();else return;
    ev.preventDefault();ev.stopPropagation();
  };
  return {
    get active(){return active;},
    get custom(){return !!angle;},
    activate(value){
      active=value;
      canvas.tabIndex=value?0:-1;
      clear();
    },
    clear,
    options:()=>active?{...angle,zoom,panX:x,panY:y}:{},
  };
}
