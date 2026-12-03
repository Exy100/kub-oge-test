import * as T from '../vendor/three.module.js';

// A single moulded piece. Extruding the U profile keeps the groove open at both ends.
export function createPlasticBlock(){
  const profile=new T.Shape();
  profile.moveTo(-.28,0);
  profile.lineTo(.28,0);
  profile.lineTo(.28,.53);
  profile.lineTo(.163,.53);
  profile.lineTo(.16,.374);
  profile.quadraticCurveTo(.156,.32,.106,.32);
  profile.lineTo(-.106,.32);
  profile.quadraticCurveTo(-.156,.32,-.16,.374);
  profile.lineTo(-.163,.53);
  profile.lineTo(-.28,.53);
  profile.closePath();
  const geometry=new T.ExtrudeGeometry(profile,{depth:.55,curveSegments:4,bevelEnabled:true,
    bevelSize:.017,bevelThickness:.017,bevelSegments:3,steps:1});
  geometry.translate(0,.017,-.275);
  const block=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0xe5e2d5,roughness:.48,metalness:0}));
  block.name='meadow-plastic';block.userData.objectId='plastic';
  block.castShadow=block.receiveShadow=true;
  return block;
}
