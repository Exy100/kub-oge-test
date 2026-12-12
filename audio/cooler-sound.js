const url=new URL('../assets/audio/gpu-coolers.wav',import.meta.url).href;

// The CPU and GPU share one decoded recording. Each runs its own sample-accurate
// loop so speed changes never seek the file or interrupt the other fan.
export function createCoolers(){
  const request=new AbortController();
  let context,buffer,fallback=false;
  function unlock(){
    if(context?.state==='suspended' || context?.state==='interrupted')context.resume().catch(()=>{});
  }
  function init(){
    try{context=new AudioContext()}catch{fallback=true;return}
    window.addEventListener('pointerdown',unlock);
    window.addEventListener('keydown',unlock);
    unlock();
    fetch(url,{signal:request.signal}).then(response=>{
      if(!response.ok)throw Error(response.statusText);
      return response.arrayBuffer();
    }).then(bytes=>context.decodeAudioData(bytes)).then(data=>{
      if(request.signal.aborted)return;
      buffer=data;gpu.sync();cpu.sync();
    }).catch(()=>{
      if(request.signal.aborted)return;
      fallback=true;gpu.sync();cpu.sync();
    });
  }
  function fan(gain){
    let source,level,media,volume=0,rate=1;
    function sync(){
      if(!volume)return;
      if(fallback){
        media??=mediaLoop();
        media.update(volume,rate);
        return;
      }
      if(!buffer)return;
      const now=context.currentTime;
      if(!source){
        source=context.createBufferSource();
        source.buffer=buffer;source.loop=true;source.playbackRate.value=rate;
        level=context.createGain();level.gain.value=0;
        source.connect(level).connect(context.destination);
        source.start();
      }
      level.gain.setTargetAtTime(volume,now,.035);
      source.playbackRate.setTargetAtTime(rate,now,.055);
    }
    function pause(){
      volume=0;media?.pause();
      if(!source)return;
      const now=context.currentTime;
      level.gain.setTargetAtTime(0,now,.006);
      source.stop(now+.035);
      source=level=null;
    }
    function update(speed,distance){
      const proximity=Math.max(0,1-Math.max(0,distance-3)/13);
      if(!speed || !proximity){pause();return}
      const load=Math.min(1,Math.max(0,(speed-1)/9));
      const nextVolume=gain*proximity*proximity*(.19+.25*load),nextRate=.84+.53*load;
      if(volume && Math.abs(nextVolume-volume)<.0005 && Math.abs(nextRate-rate)<.001)return;
      volume=nextVolume;rate=nextRate;
      if(!context && !fallback)init();
      sync();
    }
    return {update,sync,pause,dispose(){pause();media?.dispose()}};
  }
  const gpu=fan(1),cpu=fan(.32);
  return {gpu,cpu,dispose(){
    request.abort();gpu.dispose();cpu.dispose();
    window.removeEventListener('pointerdown',unlock);
    window.removeEventListener('keydown',unlock);
    context?.close().catch(()=>{});
  }};
}

// Older browsers or a failed decode can still use the media element.
function mediaLoop(){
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
    update(volume,rate){
      if(!clip){
        clip=new Audio(url);
        clip.loop=true;clip.preservesPitch=false;
      }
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
