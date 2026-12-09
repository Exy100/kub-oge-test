import {GUARDIAN_SLIDE,GUARDIAN_CONTACT} from '../world/guardian-motion.js';

// Trigger at crossed game-time boundaries, including a frame exactly on contact.
export function guardianAudio(){
  const clips=new Map();
  for(const cue of ['servo','slide','miss','caught']){
    const clip=new Audio(new URL('../assets/audio/guardian-'+cue+'.wav',import.meta.url).href);
    clip.preload='auto';clips.set(cue,clip);
  }
  function play(cue,gain){
    const clip=clips.get(cue);
    clip.volume=gain;clip.currentTime=0;clip.play().catch(()=>{});
  }
  return {
    advance(from,to,reach,distance){
      if(!reach || distance>=22 || to<=from)return;
      const before=from-reach.at,after=to-reach.at;
      const gain=.68*(1-Math.min(1,Math.max(0,(distance-4)/18)))**2;
      if(before<.14 && after>=.14)play('servo',gain*.63);
      if(before<GUARDIAN_SLIDE && after>=GUARDIAN_SLIDE)play('slide',gain*.68);
      if(before+1e-10<GUARDIAN_CONTACT && after+1e-10>=GUARDIAN_CONTACT && clips.has(reach.outcome))play(reach.outcome,gain);
    },
    pause(){for(const clip of clips.values())if(!clip.paused)clip.pause()},
    dispose(){for(const clip of clips.values()){clip.pause();clip.removeAttribute('src');clip.load()}clips.clear()}
  };
}
