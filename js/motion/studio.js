// One local WebGL context per visible demonstration. No audio, clock,
// network libraries or state writes. The owner supplies the playhead.
import {buildBody} from './anatomy.js';
import {Surface,stride} from './surface.js';
import {poseAt} from './pose.js';
import {bodyVertex,bodyFragment,groundVertex,groundFragment} from './light.js';
import {cameraFor,framing,shadowCount,shadows,matFor} from './camera.js';
import {dot,ramp} from './body.js';

let images;
const materials=['portrait','clothing','profileMap','armMap','kitMap'];
function textures(){
  if(images)return images;
  const local=document.getElementById('studio-materials')?.content.querySelectorAll('img');
  const extra=local?.length===3?Array.from(local,i=>i.src):[];
  return images=Promise.all(['face','kit',...extra].map(async(name,i)=>{
    const img=new Image();
    img.src=i<2?new URL('./'+name+'.jpg',import.meta.url).href:name;
    await img.decode();
    return img;
  }));
}

function program(gl,vs,fs){
  const out=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(out,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(out);
  if(!gl.getProgramParameter(out,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(out));
  const loc=k=>gl.getUniformLocation(out,k);
  return {out,view:loc('view'),bounds:loc('bounds'),lights:loc('occluder[0]'),maps:loc('maps'),
    textures:materials.map(loc),head:loc('head'),gaze:loc('gaze'),skull:loc('skull'),mat:loc('mat')};
}
export function createStudio(canvas,{lost=()=>{},observe=false}={}){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,powerPreference:'low-power'});
  if(!gl)throw Error('WebGL 2 unavailable');
  const figure=program(gl,bodyVertex,bodyFragment);
  const floor=program(gl,groundVertex,groundFragment);
  const surface=new Surface();
  const vertices=gl.createBuffer(),indices=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
  gl.bufferData(gl.ARRAY_BUFFER,surface.vertices.byteLength,gl.DYNAMIC_DRAW);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,surface.indices.byteLength,gl.DYNAMIC_DRAW);
  for(let i=0;i<4;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,i===3?2:3,gl.FLOAT,false,stride*4,i*12);
  }
  const maps=materials.map(()=>gl.createTexture());
  const lights=new Float32Array(shadowCount*4);
  let current=null,stamp='',camera,loaded=0,disposed=false,observer;
  const upload=(images=null)=>{
    maps.forEach((tex,i)=>{
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      if(images?.[i])gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[i]);
      else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
    });
  };
  upload();
  function draw(e,level,time,options={}){
    if(disposed||gl.isContextLost())return;
    current=[e,level,time,options];
    const b=poseAt(e,level,time,options);
    const next=[b.id,level,b.hands,b.id==='2:4'||b.id==='2:2'?b.side:0,
      options.angle,options.focus,options.yaw,options.tilt].join('/');
    if(stamp!==next){
      camera=cameraFor(e,level,{...options,side:b.side});
      stamp=next;
    }
    const {width,height}=canvas;
    if(!width||!height)return;
    // In the chapter comparison, share one scale and ground line across
    // the five levels. An individual study normally fills its own frame.
    const bounds=options.bounds?.slice()??framing(camera,width,height);
    if(options.zoom>1){
      bounds[2]/=options.zoom;bounds[3]/=options.zoom;
      bounds[0]-=(options.panX||0)*2*bounds[2];
      bounds[1]+=(options.panY||0)*2*bounds[3];
    }
    const view=[...camera.x,...camera.y,...camera.z];
    buildBody(b,surface);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,surface.vertices,0,surface.count*stride);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,surface.indices,0,surface.size);
    shadows(b,lights);
    gl.viewport(0,0,width,height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for(const p of [floor,figure]){
      gl.useProgram(p.out);
      gl.uniformMatrix3fv(p.view,false,view);
      gl.uniform4fv(p.bounds,bounds);
      gl.uniform4fv(p.lights,lights);
      if(p===floor){
        gl.uniform3fv(p.mat,matFor(b));
        gl.disable(gl.DEPTH_TEST);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }else{
        gl.enable(gl.DEPTH_TEST);
        p.textures.forEach((location,i)=>gl.uniform1i(location,i));
        gl.uniform1f(p.maps,loaded);
        gl.uniform3fv(p.head,b.head.p);
        gl.uniform3fv(p.skull,b.head.z);
        const blink=t=>ramp(t,-.09,0)*(1-ramp(t,.015,.145));
        gl.uniform3f(p.gaze,dot(camera.z,b.head.x),dot(camera.z,b.head.z),
          Math.max(blink(b.time-.93),blink(b.time-5.62)));
        gl.drawElements(gl.TRIANGLES,surface.size,gl.UNSIGNED_SHORT,0);
      }
    }
    return b;
  }
  function redraw(){
    if(!disposed&&current)draw(...current);
  }
  function resize(){
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    const limit=canvas.closest('.expanded')?1920:1024;
    const scale=Math.min(2.5,Math.max(1.5,window.devicePixelRatio||1),
      limit/Math.max(canvas.clientWidth,canvas.clientHeight));
    const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);
    if(canvas.width===w&&canvas.height===h)return;
    canvas.width=w;canvas.height=h;
    redraw();
  }
  function onLost(){if(!disposed)lost();}
  canvas.addEventListener('webglcontextlost',onLost);
  if(observe){
    resize();
    observer=new ResizeObserver(resize);
    observer.observe(canvas);
  }
  const ready=textures().then(imgs=>{
    if(disposed)return;
    upload(imgs);
    loaded=imgs.length===materials.length?2:1;
    redraw();
  });
  ready.catch(onLost);
  return {ready,draw,resize,dispose(){
    if(disposed)return;
    disposed=true;current=null;
    observer?.disconnect();
    canvas.removeEventListener('webglcontextlost',onLost);
    gl.deleteProgram(figure.out);gl.deleteProgram(floor.out);
    gl.deleteBuffer(vertices);gl.deleteBuffer(indices);
    for(const tex of maps)gl.deleteTexture(tex);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }};
}
