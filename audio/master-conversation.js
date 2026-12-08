import {Vector3,MathUtils} from '../vendor/three.module.js';
import {assemblyLines} from '../quests/master-assembly-lines.js';

export function createMasterConversation(camera){
  const bubble=document.createElement('aside');
  bubble.className='assembly-speech';bubble.hidden=true;bubble.setAttribute('role','status');
  const who=document.createElement('strong'),words=document.createElement('span');
  bubble.append(who,words);document.body.append(bubble);
  const point=new Vector3();
  let clip,lastLine,playing=false;
  function hide(){
    bubble.hidden=true;
    if(playing){clip.pause();playing=false}
  }
  function visibility(){if(document.hidden)hide()}
  document.addEventListener('visibilitychange',visibility);
  return {
    update(order,active,npc,player){
      const distance=npc.distanceTo(player);
      if(!active || order.work!=='machining' || distance>9){hide();return}
      const t=order.workTime,line=assemblyLines.findLast(cue=>cue.at<=t);
      if(line!==lastLine){
        who.textContent=line.speaker;words.textContent=line.text;
        bubble.classList.toggle('player-line',line.speaker==='Ты');lastLine=line;
      }
      bubble.hidden=false;
      camera.updateMatrixWorld();
      point.copy(npc);point.y+=1.94;point.project(camera);
      const anchored=line.speaker!=='Ты' && Math.abs(point.x)<.94 && Math.abs(point.y)<.90 && Math.abs(point.z)<1;
      bubble.classList.toggle('anchored',anchored);
      const x=anchored?(1+point.x)*innerWidth/2:innerWidth/2;
      const y=anchored?(1-point.y)*innerHeight/2-9:innerHeight*.72;
      bubble.style.left=MathUtils.clamp(x,bubble.offsetWidth/2+8,innerWidth-bubble.offsetWidth/2-8)+'px';
      bubble.style.top=Math.max(y,bubble.offsetHeight+8)+'px';
      clip??=new Audio(new URL('../assets/audio/master-assembly.mp3',import.meta.url).href);
      clip.volume=.9/(1+(distance/6)**2);
      if(!playing){
        clip.currentTime=t;playing=true;clip.play().catch(()=>{});
      }else if(!clip.paused && clip.readyState>=2 && Math.abs(clip.currentTime-t)>.5){
        clip.currentTime=t;
      }
    },
    dispose(){hide();bubble.remove();document.removeEventListener('visibilitychange',visibility)},
  };
}
