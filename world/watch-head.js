import * as T from '../vendor/three.module.js';

// Four cameras share the optics, shell and yoke geometry for this island visit.
export function createWatchHeadFactory(loader,frame,bronze,lamp){
  function finish(file,roughness,metalness){
    const map=loader.load(new URL('../assets/master-house/'+file+'.webp',import.meta.url).href);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    return new T.MeshStandardMaterial({map,roughness,metalness});
  }
  const panel=finish('watch-shell',.68,.22);
  const cover=finish('watch-hood',.62,.28);
  const iris=finish('watch-iris',.21,.16);
  const shell=new T.BoxGeometry(.76,.49,.77);
  const hood=new T.BoxGeometry(.84,.065,.91);
  const arm=new T.BoxGeometry(.078,.81,.15);
  const bridge=new T.BoxGeometry(1.04,.11,.17);
  const bearing=new T.CylinderGeometry(.117,.117,1.06,24);
  const axlePin=new T.CylinderGeometry(.056,.056,1.072,6);
  const stem=new T.CylinderGeometry(.115,.145,.26,24);
  // Axial cross-section of the lens barrel, including the ridged focus ring and inner lip.
  const profile=[[.21,0],[.26,.03],[.26,.10],[.242,.112],[.242,.13],[.258,.14],
    [.258,.158],[.242,.167],[.242,.19],[.225,.215],[.192,.215],[.182,.20],[.182,.16]];
  const barrel=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),32);
  const glass=new T.CircleGeometry(.195,32);
  const indicator=new T.BoxGeometry(.068,.024,.017);

  return function buildWatchHead(island,x,z){
    function attach(parent,geometry,material,dx,dy,dz){
      const mesh=new T.Mesh(geometry,material);
      mesh.position.set(dx,dy,dz);mesh.castShadow=true;mesh.receiveShadow=true;
      parent.add(mesh);
      return mesh;
    }
    const axisHeight=3.39;
    const swivel=new T.Group();swivel.position.set(x,axisHeight,z);island.add(swivel);
    attach(swivel,stem,bronze,0,-.93,0);
    attach(swivel,bridge,frame,0,-.80,0).name='watch-yoke-bridge';
    for(const side of [-1,1])attach(swivel,arm,frame,side*.48,-.40,0).name='watch-yoke-arm';
    attach(swivel,bearing,bronze,0,0,0).rotation.z=Math.PI/2;

    attach(swivel,axlePin,frame,0,0,0).rotation.z=Math.PI/2;

    const head=new T.Group();
    head.name='watch-camera';head.rotation.order='YXZ';
    head.position.copy(swivel.position);island.add(head);
    attach(head,shell,[panel,panel,frame,frame,frame,panel],0,0,0);
    attach(head,hood,[frame,frame,cover,frame,frame,frame],0,.262,.018);
    attach(head,barrel,bronze,0,0,.38).rotation.x=Math.PI/2;
    attach(head,glass,iris,0,0,.565).name='watch-iris';
    attach(head,indicator,lamp,-.295,.165,.39);
    return {head,swivel};
  };
}
