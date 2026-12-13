import * as T from '../vendor/three.module.js';

const tau=2*Math.PI;

// Two embroidered coin emblems leave the side seams clear.
function weave(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');
  const dye=c.createLinearGradient(0,0,0,512);
  for(const [t,color] of [[0,'#279995'],[.26,'#10505e'],[.6,'#197e82'],[.94,'#104655'],[1,'#112938']])dye.addColorStop(t,color);
  c.fillStyle=dye;c.fillRect(0,0,1024,512);
  c.fillStyle='#68362a';c.fillRect(0,427,1024,85);
  c.fillStyle='#c37a42';c.fillRect(0,425,1024,5);
  for(const x of [0,512,1024]){
    c.fillStyle='#093038';c.fillRect(x-12,0,24,428);
    c.fillStyle='#ffd575';
    for(let y=4;y<421;y+=16)c.fillRect(x-2,y,4,9);
  }
  c.fillStyle='#ffd78a';
  for(let x=0;x<1024;x+=18)c.fillRect(x,440,11,4);
  for(const x of [256,768]){
    c.save();c.translate(x,304);c.scale(.88,1);
    for(const [r,color] of [[102,'#073144'],[94,'#bc6017'],[86,'#ffe08a'],[76,'#ab511b'],[68,'#ffaf25']]){
      c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
    }
    c.rotate(Math.PI/4);
    c.fillStyle='#a94a1a';c.fillRect(-35,-35,70,70);
    c.fillStyle='#ffefa2';c.fillRect(-29,-29,58,58);
    c.fillStyle='#da7915';c.fillRect(-15,-15,30,30);
    c.restore();
  }
  for(let y=0;y<512;y+=6){
    c.fillStyle='#170c2024';c.fillRect(0,y,1024,2);
    c.fillStyle='#ffedc92b';
    for(let x=y%12;x<1024;x+=12)c.fillRect(x,y+2,5,3);
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  tex.wrapS=T.RepeatWrapping;
  return tex;
}

// Each row describes height, radius, drawstring folds and position on the fabric.
function sack(){
  const rows=[[-.378,.018,0,1],[-.378,.215,.003,.95],[-.315,.299,.006,.86],
    [-.225,.349,.009,.74],[-.095,.358,.012,.59],[.011,.317,.019,.46],
    [.08,.247,.022,.36],[.138,.172,.008,.28],[.17,.168,.005,.23],
    [.226,.216,.027,.12],[.288,.252,.041,.03],[.303,.239,.04,0],
    [.284,.21,.039,.03],[.19,.15,.016,.22],[.178,.012,0,.24]];
  const vertices=[],uv=[],index=[],colors=[],n=64;
  rows.forEach(([y,r,fold,v],j)=>{
    for(let i=0;i<=n;i++){
      const a=tau*(i/n-.25),f=Math.cos(a*8+1.5*y)+.35*Math.sin(5*a-3*y);
      const radius=r+fold*f;
      const h=y+Math.max(0,y-.18)*(.16*Math.sin(4*a)+.12*Math.cos(7*a));
      vertices.push(radius*Math.sin(a),h,radius*Math.cos(a)*.92);
      uv.push(i/n,1-v);
      const shade=j>11?.34:j>=10?1.18:1;
      colors.push(shade,shade,shade);
      if(j && i){
        const k=j*(n+1)+i;
        index.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
      }
    }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(index);geo.computeVertexNormals();
  return geo;
}

export function createGoldPouch(){
  const map=weave();
  const body=new T.Mesh(sack(),new T.MeshStandardMaterial({map,vertexColors:true,bumpMap:map,bumpScale:.006,roughness:.9}));
  body.name='gold-pouch';body.castShadow=body.receiveShadow=true;
  function add(parent,geo,mat,x,y,z){
    const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh;
  }
  const brass=new T.MeshStandardMaterial({color:0xe99613,roughness:.31,metalness:.36,emissive:0x552403});
  const gold=new T.MeshStandardMaterial({color:0xffdf62,roughness:.27,metalness:.33,emissive:0x743805});
  const cord=new T.MeshStandardMaterial({color:0xe49232,roughness:.81});
  const twist=new T.MeshStandardMaterial({color:0xffdc7b,roughness:.86});
  for(const phase of [0,Math.PI]){
    const points=Array.from({length:160},(_,i)=>{
      const a=tau*i/160,b=18*a+phase,r=.189+.008*Math.cos(b);
      return new T.Vector3(r*Math.sin(a),.151+.011*Math.sin(b),.927*r*Math.cos(a));
    });
    add(body,new T.TubeGeometry(new T.CatmullRomCurve3(points,true),160,.017,6,true),phase?cord:twist,0,0,0);
  }
  const knot=new T.Group();knot.rotation.y=-.92;body.add(knot);
  add(knot,new T.DodecahedronGeometry(.052),twist,0,.15,.195);
  for(const s of [-1,1]){
    const path=[[0,.15,.192],[s*.116,.211,.204],[s*.154,.142,.223],[s*.043,.137,.224],
      [s*.082,.045,.294],[s*.088,s<0?-.062:.006,.351]].map(p=>new T.Vector3(...p));
    add(knot,new T.TubeGeometry(new T.CatmullRomCurve3(path),24,.016,6,false),cord,0,0,0);
    const end=path.at(-1);
    add(knot,new T.CylinderGeometry(.023,.025,.051,8),gold,end.x,end.y,end.z).rotation.x=-.49;
  }
  const disk=new T.CylinderGeometry(.101,.101,.037,16),rim=new T.TorusGeometry(.084,.009,5,16);
  const stamp=new T.BoxGeometry(.067,.067,.009);
  function coin(x,y,z,pitch,yaw,tilt){
    const piece=add(body,disk,brass,x,y,z);piece.rotation.set(pitch,yaw,tilt,'YXZ');
    for(const side of [-1,1]){
      add(piece,rim,gold,0,.019*side,0).rotation.x=Math.PI/2;
      add(piece,stamp,gold,0,.02*side,0).rotation.set(Math.PI/2,0,.785);
    }
  }
  // Three staggered rows keep the raised rims clear of neighbouring coins.
  coin(.007,.359,-.111,1.31,.04,.02);
  coin(-.103,.317,.001,1.24,-.42,0);
  coin(.104,.302,.001,1.34,.37,0);
  coin(-.005,.283,.112,1.12,.05,0);
  return body;
}
