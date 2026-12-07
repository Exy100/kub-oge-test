import * as T from '../vendor/three.module.js';
import {scriptGrip} from './player-script.js?v=4';

const smooth=t=>T.MathUtils.smoothstep(t,0,1);

// Times follow the handoff, keyboard adjustment, ejection and landing in that order.
export function buildFabricator(island,bench,center,deck,npc,screen){
  const steel=0x3c5356,trim=0xc79864;
  const x=1.38;
  bench(.40,1.00,-5.10,.72,.055,.26,steel);
  for(let i=0;i<3;i++)bench(.40,1.035,-5.17+i*.065,.55,.016,.025,trim);
  bench(x,.995,-5.49,.78,.05,.57,steel);
  for(const side of [-1,1])bench(x+side*.347,1.36,-5.49,.09,.72,.57,steel,true);
  bench(x,1.74,-5.49,.79,.10,.60,steel,true);
  bench(x,1.37,-5.75,.65,.66,.05,0x17272d);
  const indicator=bench(x,1.74,-5.18,.43,.032,.02,trim);
  const cube=new T.Mesh(new T.BoxGeometry(.42,.42,.42),
    new T.MeshStandardMaterial({color:0x9edcd0,transparent:true,opacity:.22,depthWrite:false,roughness:.28}));
  cube.name='resonance-pickup';
  const edges=new T.LineSegments(new T.EdgesGeometry(cube.geometry),new T.LineBasicMaterial({color:0x9bded1}));
  const orb=scriptGrip(2);orb.position.y=-.105;
  orb.children[0].material.color.setHex(0x9676da);
  cube.add(edges,orb);island.add(cube);cube.visible=false;

  // The two received components briefly pass from the master's hands into the machine.
  const input=new T.Group();input.name='commission-samples';island.add(input);input.visible=false;
  const oldCore=scriptGrip();oldCore.scale.setScalar(.68);oldCore.position.x=-.09;input.add(oldCore);
  oldCore.children[0].material.color.setHex(0x326551);
  const shard=new T.Mesh(new T.OctahedronGeometry(.08),new T.MeshStandardMaterial({color:0xb297bd}));
  shard.scale.y=1.5;shard.position.set(.13,.12,0);input.add(shard);

  const start=npc.position.clone(),facing=npc.rotation.y;
  const body=npc.getObjectByName('body'),head=body.getObjectByName('head');
  const arms=body.getObjectsByProperty('name','shoulder'),elbows=body.getObjectsByProperty('name','elbow');
  const hand=arms[1].getObjectByName('glove');
  const inlet=new T.Vector3(center+x,deck+1.43,-5.42);
  const restArms=arms.map(joint=>joint.rotation.x),restElbows=elbows.map(joint=>joint.rotation.x);
  function pose(t){
    const atDesk=smooth(t/.95)*(1-smooth((t-3.12)/.88));
    const typing=smooth((t-.9)/.35)*(1-smooth((t-2.85)/.35));
    npc.position.set(start.x+1.25*atDesk,start.y,start.z-.58*atDesk);
    npc.rotation.y=facing+(Math.PI*2+.06-facing)*atDesk;
    head.rotation.x=.20*atDesk;body.rotation.x=-.07*atDesk;
    arms.forEach((joint,i)=>{
      joint.rotation.x=restArms[i]+atDesk*.8+typing*Math.sin(t*13+i*Math.PI)*.13;
      elbows[i].rotation.x=restElbows[i]+atDesk*.62;
    });
    input.visible=t>0 && t<1.35;
    if(input.visible){
      const u=smooth((t-.70)/.65);
      hand.getWorldPosition(input.position);
      input.position.y+=.055;
      input.position.lerp(inlet,u);
      input.position.y+=.12*Math.sin(Math.PI*u);
      input.scale.setScalar(1-smooth((t-1.12)/.23));
    }
    screen.material.emissive.setHex(0x268f79);
    screen.material.emissiveIntensity=typing*(.65+.28*Math.sin(t*9));
    indicator.material.color.setHex(t>=2.9?0x89e7c4:trim);
  }
  let lastTime;
  return {cube,update(order){
    const t=order.work==='ready'?4:order.workTime??0;
    if(t===lastTime)return;
    lastTime=t;pose(t);
    cube.visible=!!order.work && t>=3.0;
    if(!cube.visible)return;
    const emerge=smooth((t-3)/.42),fall=Math.min(1,Math.max(0,(t-3.42)/.45));
    const bounce=Math.sin(Math.PI*smooth((t-3.87)/.13))*.035;
    cube.position.set(center+x,deck+1.50-.32*fall*fall+bounce,-5.51+.44*emerge);
    cube.scale.setScalar(.12+.88*emerge);
    orb.rotation.y=t*1.7;
  },aimedAtCube(ray,player,solids){
    if(!cube.visible || player.y<deck-.02 || player.distanceTo(cube.position)>3.5)return false;
    cube.updateWorldMatrix(true,false);
    const hit=ray.intersectObject(cube,false)[0];
    if(!hit)return false;
    const obstruction=ray.intersectObjects(solids,false)[0];
    return !obstruction || hit.distance<=obstruction.distance;
  }};
}
