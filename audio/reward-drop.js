// Play once per fresh ground drop, even when it contains several items.
let clip;
export function playRewardDrop(...itemIds){
  if(!itemIds.some(id=>id!=='coin'))return;
  if(!clip){
    clip=new Audio(new URL('../assets/audio/reward-drop.wav',import.meta.url).href);
    clip.volume=.7;
  }
  clip.currentTime=0;
  clip.play().catch(()=>{});
}
