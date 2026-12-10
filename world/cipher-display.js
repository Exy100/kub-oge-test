import * as T from '../vendor/three.module.js';

// Three independent optical surfaces share one coordinate system. The lens
// floats above the emitters so its bevel and reflections shift with the camera.
export function createCipherDisplay(load,reflections){
  const backing=load('cipher-display-matrix.webp'),emission=load('cipher-display-emission.webp');
  for(const map of [backing,emission]){map.colorSpace=T.SRGBColorSpace;map.anisotropy=4}
  const matrix=new T.MeshStandardMaterial({map:backing,roughness:.73,metalness:.10});
  const pixels=new T.MeshBasicMaterial({map:emission,transparent:true,depthWrite:false,toneMapped:false});
  const glass=new T.MeshPhysicalMaterial({color:0xaac4cd,metalness:0,roughness:.16,
    envMap:reflections,envMapIntensity:.95,clearcoat:.85,clearcoatRoughness:.09,
    transparent:true,opacity:.12,depthWrite:false});
  const panel=new T.PlaneGeometry(.655,.218);
  const outline=new T.Shape();
  const corners=[[-.323,-.100],[-.312,-.111],[.312,-.111],[.323,-.100],[.323,.100],[.312,.111],[-.312,.111],[-.323,.100]];
  corners.forEach(([x,y],i)=>i?outline.lineTo(x,y):outline.moveTo(x,y));
  outline.closePath();
  const lens=new T.ExtrudeGeometry(outline,{depth:.003,bevelThickness:.004,bevelSize:.005,bevelSegments:1});
  return head=>{
    function layer(name,geometry,material,z){
      const surface=new T.Mesh(geometry,material);
      surface.name=name;surface.position.z=z;head.add(surface);
    }
    layer('cipher-display-matrix',panel,matrix,.346);
    layer('cipher-display-emitters',panel,pixels,.351);
    layer('cipher-display-glass',lens,glass,.363);
  };
}
