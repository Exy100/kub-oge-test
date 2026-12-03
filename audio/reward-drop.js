let itemClip;
const goldVoices = [];
const maxGoldVoices = 3;

function playGoldDrop(){
  // Reuse finished clips; at capacity, recycle the oldest active one.
  let index = goldVoices.findIndex(voice => voice.paused || voice.ended);
  if(index < 0 && goldVoices.length === maxGoldVoices) index = 0;
  const clip = index < 0
    ? new Audio(new URL('../assets/audio/gold-drop.mp3', import.meta.url).href)
    : goldVoices.splice(index, 1)[0];
  goldVoices.push(clip);
  clip.volume = .6;
  clip.currentTime = 0;
  clip.play().catch(()=>{});
}

// Play each material's cue once per fresh ground drop.
export function playRewardDrop(...itemIds){
  if(itemIds.includes('coin')) playGoldDrop();
  if(!itemIds.some(id=>id!=='coin'))return;
  if(!itemClip){
    itemClip=new Audio(new URL('../assets/audio/reward-drop.wav',import.meta.url).href);
    itemClip.volume=.7;
  }
  itemClip.currentTime=0;
  itemClip.play().catch(()=>{});
}
