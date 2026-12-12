import { workshopModels } from '../world/repair-models.js?v=9';
import { createBugEncounter } from '../world/bug-encounter.js?v=9';
import { inWandArc } from './workshop.js?v=31';
import { orangeBug, UNARMED_DAMAGE } from '../catalog/bugs.js';
import { STAFF_ATTACK } from '../catalog/pulse-staff.js';
import { diagnostics } from './forge-tasks.js?v=3';
import { openDiagnostic } from './forge-diagnostic.js?v=4';

// The two copper beetles patrol opposite sides, clear of the press and both arches.
const trails = [
  [[-8,1],[-9,-1],[-10,-.5],[-10,3],[-8,5],[-6.5,4],[-7,2.5]],
  [[8,3],[9,2],[10.3,2.8],[10.4,5],[9,7.2],[8,6],[8.4,4.8]],
];

export function createForgeBugs({scene,geometry,player,camera,state,dialog,pause,changed,notify,onHit}) {
  const models = workshopModels(scene,geometry);
  const bugs = diagnostics.map((_,i)=>{
    const model = models.bug(0,0,0);
    model.g.name = 'forge-bug-'+i;
    model.encounter = createBugEncounter(0,model,80,undefined,trails[i]);
    return model;
  });
  let lastHit = -Infinity;
  function sync() {
    bugs.forEach(({g,hp,fill,pose},i)=>{
      const bug = state.bugs[i];
      g.visible = bug.solved < diagnostics[i].tasks.length;
      hp.visible = bug.hp > 0;
      fill.scale.x = .93*bug.hp/orangeBug.maxHp;
      fill.position.x = (fill.scale.x-.93)/2;
      if(bug.stoppedAt) {
        bugs[i].alert.clear();
        const {x,z,yaw} = bug.stoppedAt;
        g.position.set(x,0,z);g.rotation.y=yaw;pose(1,0,true);
      }
    });
  }
  function nearBug(stopped, wand=false,reach) {
    let best=-1, distance=stopped?2.6:wand?Infinity:3.2;
    if(player.position.y>=2.2)return best;
    bugs.forEach(({g},i)=>{
      const dx=g.position.x-player.position.x,dz=g.position.z-player.position.z;
      const d=Math.hypot(dx,dz);
      if(!g.visible || (state.bugs[i].hp===0)!==stopped || d>=distance)return;
      if(wand && !inWandArc(player.position,player.rotation.y,g.position,reach))return;
      best=i;distance=d;
    });
    return best;
  }
  function hit(i,damage,contact=true) {
    const bug=state.bugs[i],{g,encounter}=bugs[i];
    bug.hp=Math.max(0,bug.hp-damage);
    bug.hits++;
    if(contact)encounter.hit(player.position,bug.hits);
    if(!bug.hp){
      bug.stoppedAt={x:g.position.x,z:g.position.z,yaw:g.rotation.y};
      notify(diagnostics[i].name+' остановлен. Подойди и нажми E для диагностики.');
    }
    sync();
  }
  sync();
  return {
    update(dt,reduced) {
      bugs.forEach(({g,hp,encounter},i)=>{
        if(state.bugs[i].hp>0){
          encounter.update(dt,player.position,reduced);
          hp.quaternion.copy(g.quaternion).invert().multiply(camera.quaternion);
        }
      });
    },
    prompt(){
      const i=nearBug(true);
      if(i>=0)return 'E · Диагностика · '+diagnostics[i].name;
      if(nearBug(false)>=0)return 'Оранжевый баг · атакуй в режиме «Бой»';
    },
    interact(){
      const i=nearBug(true);
      if(i<0)return false;
      openDiagnostic(dialog,state,i,pause,()=>{sync();changed()});
      return true;
    },
    attack(wand=false,damage=UNARMED_DAMAGE,onContact,reach){
      const i=nearBug(false,wand,reach);
      if(i<0 || performance.now()-lastHit<250)return false;
      lastHit=performance.now();
      if(!wand)onHit();
      hit(i,damage);
      onContact?.(bugs[i].body);
      return true;
    },
    clawHit(push){
      bugs.forEach(({encounter},i)=>{if(state.bugs[i].hp)encounter.clawHit(push)});
    },
    scriptHit(contains,hold,damage,resonant){
      bugs.forEach(({g},i)=>{if(state.bugs[i].hp && contains(g.position)){hit(i,damage,false);bugs[i].encounter.bind(hold,resonant)}});
    },
    pulseHit(caster,applyDamage){
      let nearest=caster.far, index=-1;
      bugs.forEach(({body},i)=>{
        if(!state.bugs[i].hp)return;
        body.updateWorldMatrix(true,true);
        const contact=caster.intersectObject(body,true)[0];
        if(contact && contact.distance<nearest){nearest=contact.distance;index=i}
      });
      if(applyDamage && index>=0)hit(index,STAFF_ATTACK.damage);
      return nearest;
    },
    shoveVelocity(dt){
      for(const {encounter} of bugs){const velocity=encounter.shoveVelocity(dt);if(velocity)return velocity}
      return null;
    },
    reset(){
      bugs.forEach((model,i)=>{model.encounter=createBugEncounter(0,model,80,undefined,trails[i]);model.rest()});
      lastHit=-Infinity;
      sync();
    },
  };
}
