import * as T from '../vendor/three.module.js';

// One mipmapped atlas serves the casting, recording surface and exposed controller board.
export function loadDriveAtlas(){
  const tile=document.createElement('canvas');tile.width=4;tile.height=4;
  const ctx=tile.getContext('2d');
  ctx.fillStyle='#a3b7c2';ctx.fillRect(0,0,2,4);
  ctx.fillStyle='#46515a';ctx.fillRect(2,0,2,2);
  ctx.fillStyle='#27594d';ctx.fillRect(2,2,2,2);
  const atlas=new T.CanvasTexture(tile);
  atlas.name='hdd-surface-atlas';atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
  new T.ImageLoader().load(new URL('../assets/hdd/drive-surfaces.webp',import.meta.url).href,image=>{
    atlas.image=image;atlas.needsUpdate=true;
  });
  return atlas;
}

export function finishDrive(atlas,halves,wedge,silver,board){
  // Box meshes on the island share a unit cube. Only the HDD needs these UVs.
  const shell=halves[0].geometry.clone(),uv=shell.attributes.uv;
  for(let i=0;i<uv.count;i++){
    const top=Math.abs(shell.attributes.normal.getY(i))>.5;
    const x=772+760*uv.getX(i),y=(top?244:4)+(top?136:232)*(1-uv.getY(i));
    uv.setXY(i,x/1536,1-y/768);
  }
  const steel=new T.MeshStandardMaterial({map:atlas,bumpMap:atlas,bumpScale:.018,metalness:.32,roughness:.54});
  for(const half of halves){half.geometry=shell;half.material=steel}
  const points=wedge.attributes.position;
  for(let i=0;i<points.count;i++){
    wedge.attributes.uv.setXY(i,(384+126*points.getX(i))/1536,1-(384+126*points.getZ(i))/768);
  }
  silver.map=atlas;silver.color.setHex(0xffffff);
  const pcb=board.geometry,coords=[],maskColor=new T.Color(0x305652);
  for(let i=0;i<pcb.attributes.position.count;i++){
    const {position,color}=pcb.attributes;
    if(Math.abs(color.getX(i)-maskColor.r)<.00001 && Math.abs(color.getY(i)-maskColor.g)<.00001){
      coords.push((1152+(position.getX(i)+.8)*138)/1536,1-(576+position.getZ(i)*88)/768);
      color.setXYZ(i,1,1,1);
    }else coords.push(1520/1536,16/768); // neutral swatch for pre-painted hardware
  }
  pcb.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  board.material.map=atlas;
}
