// A scene transition or a new conversation page supersedes the previous line.
export function createMaryaDialogue(dialog){
  let clip=null, inDialog=false, suspended=false;

  function stop(){
    if(clip)clip.pause();
    clip=null;
  }
  function play(filename,dialoguePage=false){
    stop();
    inDialog=dialoguePage;
    clip=new Audio(new URL('../assets/audio/'+filename+'.mp3',import.meta.url).href);
    suspended=document.hidden;
    if(!suspended)clip.play().catch(()=>{});
  }
  function update(worldActive){
    if(!clip || clip.ended)return;
    const pause=document.hidden || (!inDialog && !worldActive);
    if(pause===suspended)return;
    suspended=pause;
    if(pause)clip.pause();
    else clip.play().catch(()=>{});
  }
  dialog.addEventListener('close',()=>{
    if(inDialog && !dialog.open)stop();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)update(false)});
  return {play,stop,update};
}
