// A scene transition or a new conversation page supersedes the previous line.
export function createMaryaDialogue(dialog){
  let clip=null, inDialog=false, suspended=false;

  function stop(){
    if(clip){
      clip.onended=clip.ontimeupdate=clip.onerror=null;
      clip.pause();
    }
    clip=null;
  }
  function start(current){
    current.play().catch(error=>{
      if(current===clip && error.name!=='AbortError')current.onerror?.();
    });
  }
  function play(filename,dialoguePage=false,cue){
    stop();
    inDialog=dialoguePage;
    clip=new Audio(new URL('../assets/audio/'+filename+'.mp3',import.meta.url).href);
    suspended=document.hidden;
    if(cue?.ended)clip.onended=cue.ended;
    if(cue?.run){
      const current=clip;
      const trigger=()=>{
        current.ontimeupdate=current.onerror=null;
        cue.run();
      };
      current.ontimeupdate=()=>{if(current.currentTime>=cue.at)trigger()};
      current.onerror=trigger;
    }
    if(!suspended)start(clip);
  }
  function update(worldActive){
    if(!clip || clip.ended)return;
    const pause=document.hidden || (!inDialog && !worldActive);
    if(pause===suspended)return;
    suspended=pause;
    if(pause)clip.pause();
    else start(clip);
  }
  dialog.addEventListener('close',()=>{
    if(inDialog && !dialog.open)stop();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)update(false)});
  return {play,stop,update};
}
