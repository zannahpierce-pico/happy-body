// A rendering failure must never stop a workout, block a cue or advance
// the timer. Display the last requested pose once the studio is ready.
import { hasClips } from './clips.js';

export function hasModel(){
  return hasClips()||!!document.getElementById('studio-poses');
}
export function modelPlayer(canvas,display){
  let studio,latest,ready=false,failed=false,disposed=false,shown=false;
  function fail(){
    if(disposed||failed)return;
    failed=true;
    studio?.dispose();
    display(false);
  }
  function draw(){
    if(!ready||disposed||!latest||failed)return;
    try{
      studio.draw(...latest);
      if(!shown){
        shown=true;
        display(true);
        studio.resize();
      }
    }catch{fail();}
  }
  import('./studio.js').then(async ({createStudio})=>{
    if(disposed)return;
    const renderer=createStudio(canvas,{observe:true,lost:fail});
    studio=renderer;
    await renderer.ready;
    ready=true;
    draw();
  }).catch(fail);
  return {
    update(...input){latest=input;draw();},
    dispose(){disposed=true;latest=null;studio?.dispose();},
  };
}
