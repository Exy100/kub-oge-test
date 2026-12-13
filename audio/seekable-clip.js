// A local blob lets an animation resume mid-clip even on static hosts without byte ranges.
export function seekableClip(url){
  const sound=new Audio();
  sound.dataset.track=url.pathname.split('/').pop();
  sound.preload='auto';
  const request=new AbortController();
  let clipUrl;
  fetch(url,{signal:request.signal}).then(response=>{
    if(!response.ok)throw Error(response.statusText);
    return response.blob();
  }).then(blob=>{
    if(request.signal.aborted)return;
    clipUrl=URL.createObjectURL(blob);
    sound.src=clipUrl;
  }).catch(()=>{
    if(!request.signal.aborted)sound.src=url.href;
  });
  function dispose(){
    request.abort();
    sound.pause();sound.removeAttribute('src');sound.load();
    if(clipUrl)URL.revokeObjectURL(clipUrl);
  }
  return {sound,dispose};
}
