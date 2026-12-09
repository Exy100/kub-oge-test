import * as T from '../vendor/three.module.js';

// Only the outer three rows can be seen beneath the installed package.
export function addSocketContacts(parent,x,z,seatY,substrateY,span){
  const rows=32,margin=.083,pitch=(span-2*margin)/(rows-1);
  const height=substrateY-seatY;
  const layout=new T.LOD();
  layout.name='cpu-socket-contacts';layout.position.set(x,seatY,z);parent.add(layout);
  const close=new T.Group();
  // The inner wall and floor form a dark, countersunk mouth around each pin.
  const mouth=new T.LatheGeometry([[.067,0],[.064,.018],[.046,.018],[.034,.002],[0,.002]]
    .map(([r,y])=>new T.Vector2(r,y)),10);
  const count=rows*rows-(rows-6)**2;
  const holes=new T.InstancedMesh(mouth,new T.MeshStandardMaterial({color:0x26312e,roughness:.78}),count);
  const pins=new T.InstancedMesh(new T.CylinderGeometry(.032,.026,height+.044,8),
    new T.MeshStandardMaterial({color:0xcf8853,metalness:.47,roughness:.46}),count);
  pins.name='cpu-copper-pins';holes.name='cpu-pin-recesses';
  const matrix=new T.Matrix4();
  let slot=0;
  for(let i=0;i<rows;i++)for(let j=0;j<rows;j++){
    if(Math.min(i,j,rows-1-i,rows-1-j)>=3)continue;
    const px=(i-(rows-1)/2)*pitch,pz=(j-(rows-1)/2)*pitch;
    pins.setMatrixAt(slot,matrix.makeTranslation(px,height/2,pz));
    holes.setMatrixAt(slot,matrix.makeTranslation(px,.001,pz));slot++;
  }
  close.add(holes,pins);layout.addLevel(close,0);
  // At a distance the individual terminals cover less than a pixel.
  const band=new T.Mesh(new T.BoxGeometry(span-2*margin,height,span-2*margin),
    new T.MeshStandardMaterial({color:0x73523c,roughness:.82}));
  band.position.y=height/2;layout.addLevel(band,30,.12);
}
