import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js';
import {addScrewHeads} from './processor-cooler.js?v=3';

// Local +Z faces the approach aisle. The transmission ends behind the bezel.
export function buildEthernetPort(island,x,z,reflections){
  const port=new T.Group();
  port.name='ethernet-port';port.position.set(x,0,z);island.add(port);
  const nickel=0x9baebc,edge=0xd6e3e3,insulator=0x182733,shadow=0x09141e;
  const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.62,roughness:.32,
    envMap:reflections,envMapIntensity:1.08});
  const polymer=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.13});
  paintedPart(port,'lan-shield',metal,({block})=>{
    block(0,1.73,-.82,6,2.18,2.42,nickel,.09);
    block(0,2.75,1.31,6,.14,1.84,edge,.025);
    block(0,.74,1.31,6,.2,1.84,nickel,.028);
    for(const side of [-1,1]){
      block(side*2.54,1.75,1.32,.92,1.94,1.82,nickel,.057);
      block(side*2.09,1.73,2.21,.12,1.86,.11,edge,.023);
      block(side*1.37,2.54,2.18,1.39,.28,.14,edge,.023);
      // Keep the front seam at z=.51 and bury the rail ends inside the back wall.
      block(side*2.65,1.79,-.70,.51,2.16,2.42,edge,.05);
      for(let j=0;j<3;j++)block(side*1.61,2.84,-1.43+j*.44,.85,.045,.17,0x748997,.018);
    }
    block(0,.88,2.19,4.23,.14,.14,edge,.024);
  });
  addScrewHeads(port,[-1,1].flatMap(side=>[-1.68,1.68].map(depth=>
    [side*2.56,depth>0?2.85:2.90,depth,-Math.PI/2,0,depth*.27,.89])));
  paintedPart(port,'lan-insulator',polymer,({block})=>{
    block(0,1.77,.65,4.19,1.87,.22,shadow);
    block(0,.97,1.5,4.15,.16,1.42,insulator);
    // Recessed network symbol on the stamped cover.
    block(0,2.829,1.27,1.14,.022,.075,0x49606b,.004);
    block(0,2.829,1.51,.073,.015,.48,0x49606b,.004);
    for(const u of [-.54,0,.54]){
      block(u,2.829,1.12,.069,.015,.3,0x49606b,.004);
      block(u,2.835,.93,.26,.02,.21,0x39505d,.005);
    }
    block(0,2.835,1.8,.34,.02,.24,0x39505d,.005);
    for(const side of [-1,1]){
      block(side*1.93,1.71,1.47,.28,1.62,1.38,insulator);
      // Only the narrow latch guides should be visible on the inner faces.
      block(side*1.24,2.46,1.47,1.33,.31,1.37,insulator);
      block(side*.61,2.51,1.47,.15,.37,1.38,0x334853);
      block(side*2.56,2.27,2.24,.63,.37,.11,insulator,.044);
      for(let j=0;j<4;j++)block(side*2.56,1.19+j*.19,2.235,.48,.078,.06,0x314552,.014);
      for(let j=0;j<5;j++)block(side*2.998,1.47,-1.63+j*.43,.04,.71,.18,insulator,.012);
    }
    for(let i=-4;i<=4;i++)block(i*.379,1.11,1.42,.105,.22,1.14,0x2e424b,.018);
  });
  const contacts=paintedPart(port,'lan-eight-contacts',metal,({block})=>{
    for(let i=0;i<8;i++){
      const u=(i-3.5)*.379;
      block(u,1.27,.84,.192,.67,.115,0xc98835,.022);
      block(u,1.095,1.96,.189,.102,.39,0xffc95a,.025);
    }
  });
  // Inclined gold leaf springs rise from the sill toward the rear of the socket.
  const springs=paintedPart(contacts,'lan-springs',metal,({block})=>{
    for(let i=0;i<8;i++)block((i-3.5)*.379,0,0,.19,.088,1.15,0xffcf65,.018);
  });
  springs.position.set(0,1.34,1.35);springs.rotation.x=.43;
  const lamps=[0x70ff90,0xffb23e].map((color,i)=>{
    const lamp=new T.Mesh(new T.BoxGeometry(.49,.22,.065),new T.MeshBasicMaterial({color}));
    lamp.name=i?'lan-activity':'lan-link';
    lamp.position.set(i?2.56:-2.56,2.27,2.307);port.add(lamp);return lamp;
  });
  const target=new T.Vector3(x,1.77,z+1.22);
  return {target,signal(strength){
    lamps[1].material.color.setHex(0xffb23e).multiplyScalar(.1+.9*strength);
  }};
}
