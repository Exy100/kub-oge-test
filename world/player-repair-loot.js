import {createRgbMineral,RGB_CYCLE_SECONDS} from './rgb-mineral.js';
import {createGoldPouch} from './gold-pouch.js';

const drops=[
  {id:'gold',amount:15,x:-1.27,z:1.68},
  {id:'rgb1',x:.36,z:1.94},
  {id:'rgb2',x:1.45,z:1.29},
];

export function spawnPlayerLoot(parent,home,taken,animate,items=drops){
  const remaining=new Map();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let age=animate?0:1;
  for(const drop of items){
    const {id}=drop;
    if(taken.includes(id))continue;
    const mesh=id==='gold'?createGoldPouch():createRgbMineral(id==='rgb2');
    mesh.name='player-reward-'+id;parent.add(mesh);
    remaining.set(mesh,drop);
  }
  function tick(dt){
    age+=dt;
    const t=Math.min(1,age/.72);
    for(const [mesh,drop] of remaining){
      mesh.position.set(home.x+t*drop.x,.42+(1-t)*.62+2.8*t*(1-t),home.z+t*drop.z);
      mesh.rotation.y=drop.id==='gold'?.32+(t-1)*2:t*2+drop.x;
      if(drop.id!=='gold'){
        const motion=reduced.matches?0:age;
        mesh.material.uniforms.phase.value=(motion/RGB_CYCLE_SECONDS)%1;
        mesh.rotation.y+=motion*.23;
      }
    }
  }
  tick(0);
  return {tick,empty:()=>remaining.size===0,collect(ray,player,tool,solids,canStore,onCollect,notify){
    const hit=ray.intersectObjects([...remaining.keys()],true)[0];
    if(!hit || hit.point.distanceTo(player)>4)return false;
    const obstruction=ray.intersectObjects(solids,false)[0];
    if(obstruction && obstruction.distance<hit.distance)return false;
    if(tool!=='wand'){notify('Подбери награду жезлом сбора.');return true}
    let mesh=hit.object;while(!remaining.has(mesh))mesh=mesh.parent;
    const {id,amount}=remaining.get(mesh);
    if(id!=='gold' && !canStore('rgb-block')){notify('Освободи ячейку для RGB-блока.');return true}
    taken.push(id);remaining.delete(mesh);
    onCollect(mesh.clone(),amount);mesh.visible=false;
    notify(id==='gold'?'Золото +'+amount:'RGB-блок +1');
    return true;
  }};
}
