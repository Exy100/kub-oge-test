import * as T from '../vendor/three.module.js';
import {createAcornPouch} from './acorn-pouch.js';

const drops=[
  {id:'gold',x:-1.27,z:1.68},
  {id:'rgb1',x:.36,z:1.94},
  {id:'rgb2',x:1.45,z:1.29},
];

// A material-sized luminous cube until the dedicated RGB block artwork is ready.
function lightBlock(){
  const mesh=new T.Mesh(new T.BoxGeometry(.36,.36,.36),new T.MeshStandardMaterial({color:0x34495e}));
  const band=new T.Mesh(new T.BoxGeometry(.374,.095,.374),
    new T.MeshBasicMaterial({color:0x87f4e3}));
  mesh.add(band);mesh.userData.objectId='rgb-block';
  return mesh;
}

export function spawnPlayerLoot(parent,home,taken,animate){
  const remaining=new Map();
  let age=animate?0:1;
  for(const {id,x,z} of drops){
    if(taken.includes(id))continue;
    const mesh=id==='gold'?createAcornPouch():lightBlock();
    mesh.name='player-reward-'+id;parent.add(mesh);
    remaining.set(mesh,{id,x,z});
  }
  function tick(dt){
    age+=dt;
    const t=Math.min(1,age/.72);
    for(const [mesh,drop] of remaining){
      mesh.position.set(home.x+t*drop.x,.42+(1-t)*.62+2.8*t*(1-t),home.z+t*drop.z);
      mesh.rotation.y=t*2+drop.x;
    }
  }
  tick(0);
  return {tick,collect(ray,player,tool,solids,canStore,onCollect,notify){
    const hit=ray.intersectObjects([...remaining.keys()],true)[0];
    if(!hit || hit.point.distanceTo(player)>4)return false;
    const obstruction=ray.intersectObjects(solids,false)[0];
    if(obstruction && obstruction.distance<hit.distance)return false;
    if(tool!=='wand'){notify('Подбери награду жезлом сбора.');return true}
    let mesh=hit.object;while(!remaining.has(mesh))mesh=mesh.parent;
    const {id}=remaining.get(mesh);
    if(id!=='gold' && !canStore('rgb-block')){notify('Освободи ячейку для RGB-блока.');return true}
    taken.push(id);remaining.delete(mesh);
    onCollect(mesh.clone());mesh.visible=false;
    notify(id==='gold'?'Золото +15':'RGB-блок +1');
    return true;
  }};
}
