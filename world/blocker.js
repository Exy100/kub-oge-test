import * as THREE from '../vendor/three.module.js';
import { paintedPart } from './painted-part.js';

export function createBlocker(){
  const material=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.45,side:THREE.DoubleSide});
  return paintedPart(new THREE.Group(),'blocker',material,({block})=>{
    block(0,.12,0,.068,.43,.068,0x63504a);
    block(0,-.075,0,.095,.045,.095,0xb78148);
    block(0,.32,0,.19,.05,.11,0xc18c52);
    block(0,.47,0,.14,.27,.11,0x42545d);
    block(0,.56,0,.22,.18,.15,0x647480);
    for(const s of [-1,1])block(0,.55,s*.079,.12,.05,.014,0xf6b644);
  });
}
