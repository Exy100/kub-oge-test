// Each cooler plays the same seamless fan loop at its own distance and gain.
export function createCoolerSound(gain=1){
  let clip=null,audible=false,attempt=0;
  function clearRetry(){
    window.removeEventListener('pointerdown',start);
    window.removeEventListener('keydown',start);
  }
  function start(){
    clearRetry();
    const id=++attempt;
    clip.play().catch(error=>{
      if(id!==attempt || !audible || error.name!=='NotAllowedError')return;
      window.addEventListener('pointerdown',start);
      window.addEventListener('keydown',start);
    });
  }
  function pause(){
    if(!audible)return;
    audible=false;++attempt;clearRetry();clip.pause();
  }
  return {
    update(speed,distance){
      const proximity=Math.max(0,1-Math.max(0,distance-3)/13);
      if(!speed || !proximity){pause();return}
      if(!clip){
        clip=new Audio(new URL('../assets/audio/gpu-coolers.wav',import.meta.url).href);
        clip.loop=true;clip.preservesPitch=false;
      }
      const load=Math.min(1,Math.max(0,(speed-1)/9));
      const volume=gain*proximity*proximity*(.19+.25*load),rate=.84+.53*load;
      if(Math.abs(clip.volume-volume)>.001)clip.volume=volume;
      if(Math.abs(clip.playbackRate-rate)>.003)clip.playbackRate=rate;
      if(!audible){audible=true;start()}
    },
    pause,
    dispose(){
      pause();
      if(clip){clip.removeAttribute('src');clip.load();clip=null}
    }
  };
}
