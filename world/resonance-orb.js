import * as T from '../vendor/three.module.js';

export function buildResonanceOrb(radius){
  const loader=new T.TextureLoader();
  function texture(file,color=false){
    const map=loader.load(new URL('../assets/resonance/'+file,import.meta.url).href);
    map.wrapS=T.RepeatWrapping;
    map.anisotropy=4;
    if(color)map.colorSpace=T.SRGBColorSpace;
    return map;
  }
  const material=new T.MeshStandardMaterial({
    map:texture('shell.webp',true),bumpMap:texture('relief.png'),bumpScale:radius*.028,
    emissiveMap:texture('circuits.webp',true),emissive:0xffffff,emissiveIntensity:.8,
    roughness:.38,metalness:.24,
  });
  const orb=new T.Mesh(new T.SphereGeometry(radius,40,24),material);
  orb.name='resonance-orb';orb.rotation.z=-.16;orb.castShadow=true;
  return orb;
}
