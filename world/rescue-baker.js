import * as T from '../vendor/three.module.js';
import {makeSoftBox} from '../character-face.js?v=19';

export function createRescueBaker(){
  const box=makeSoftBox();
  const metal=new T.MeshMatcapMaterial({vertexColors:true});
  // UVs repeat a small deterministic scuff pattern on the armour, claws and fuselage.
  const wear=document.createElement('canvas');wear.width=wear.height=128;
  const paint=wear.getContext('2d');paint.fillStyle='#faf9f6';paint.fillRect(0,0,128,128);
  for(let i=0;i<160;i++){
    const x=(i*47)%128,y=(i*i*13+i*7)%128;
    paint.strokeStyle=i%5?'#eeeae4':'#bdb4a2';paint.lineWidth=i%5?.6:1;
    paint.beginPath();paint.moveTo(x,y);paint.lineTo(x+2+i%7,y-i%4);paint.stroke();
  }
  metal.map=new T.CanvasTexture(wear);metal.map.colorSpace=T.SRGBColorSpace;
  metal.map.wrapS=metal.map.wrapT=T.RepeatWrapping;
  // A prelit alloy swatch supplies a soft sky and two strip highlights in one lookup.
  const swatch=document.createElement('canvas');swatch.width=swatch.height=96;
  const ctxMetal=swatch.getContext('2d'),pixels=ctxMetal.createImageData(96,96);
  for(let y=0;y<96;y++)for(let x=0;x<96;x++){
    const nx=(x+.5)/48-1,ny=1-(y+.5)/48,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));
    const light=Math.max(0,-.48*nx+.71*ny+.49*nz);
    const strip=Math.exp(-32*((nx+.41)**2+(ny-.53)**2));
    const rim=.15*(1-nz)**2, value=.50+.43*light+.27*strip+rim;
    const i=(y*96+x)*4;
    pixels.data.set([255*value,252*value,248*value+8*(1-light),255],i);
  }
  ctxMetal.putImageData(pixels,0,0);
  metal.matcap=new T.CanvasTexture(swatch);metal.matcap.colorSpace=T.SRGBColorSpace;
  function baked(describe,material=metal){
    const pos=[],nor=[],uv=[],colors=[],pose=new T.Object3D();
    function piece(x,y,z,w,h,d,color,rz=0,rx=0,shape=box){
      pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,0,rz);pose.updateMatrix();
      append(shape.clone().applyMatrix4(pose.matrix),color);
    }
    function append(geometry,color){
      const tex=geometry.attributes.uv;
      if(tex)uv.push(...tex.array);
      else for(let i=0;i<geometry.attributes.position.count;i++)uv.push(0,0);
      const tint=new T.Color(color);
      pos.push(...geometry.attributes.position.array);nor.push(...geometry.attributes.normal.array);
      const normals=geometry.attributes.normal;
      for(let i=0;i<normals.count;i++){
        const shade=.79+.15*normals.getY(i)+.06*normals.getZ(i);
        const c=geometry.attributes.color;
        colors.push(tint.r*shade*(c?c.getX(i):1),tint.g*shade*(c?c.getY(i):1),tint.b*shade*(c?c.getZ(i):1));
      }
      geometry.dispose();
    }
    // Cross sections in the front elevation define the actual cut of each armour plate.
    function plate(points,back,front,color,bevel=.025,slope=0){
      const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
      const g=new T.ExtrudeGeometry(outline,{depth:front-back,bevelEnabled:bevel>0,
        bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,steps:1});
      const v=g.attributes.position;
      for(let i=0;i<v.count;i++)v.setZ(i,v.getZ(i)+back+slope*v.getY(i));
      g.computeVertexNormals();append(g,color);
    }
    describe(piece,plate,append);
    const geometry=new T.BufferGeometry();
    for(const [key,data] of [['position',pos],['normal',nor],['color',colors]])geometry.setAttribute(key,new T.Float32BufferAttribute(data,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    return new T.Mesh(geometry,material);
  }
  return {baked,dispose(){box.dispose()}};
}
