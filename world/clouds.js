import * as T from '../vendor/three.module.js';

// Bake pearl highlights and blue-grey undersides into the facets once.
// Every bank shares the geometry, one opaque material and one draw call.
function cloudLobe(){
  const shape=new T.DodecahedronGeometry(1);
  const {position,normal}=shape.attributes;
  const colors=[],tint=new T.Color();
  const shade=new T.Color(0xa2bdce),mid=new T.Color(0xedf5f5),sun=new T.Color(0xfffbea);
  for(let i=0;i<position.count;i++){
    const y=position.getY(i);
    const light=.54*y+.27*normal.getY(i)-.18*normal.getX(i)+.08*normal.getZ(i);
    tint.copy(shade).lerp(mid,T.MathUtils.smoothstep(light,-.85,.12));
    tint.lerp(sun,T.MathUtils.smoothstep(light,.1,.67));
    colors.push(tint.r,tint.g,tint.b);
    // Give the cumulus a flat base with a gently stepped lower edge.
    if(y<0)position.setY(i,y*.35);
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return shape;
}

export function createClouds(scene){
  const banks=16,lobes=8;
  const mesh=new T.InstancedMesh(cloudLobe(),new T.MeshBasicMaterial({vertexColors:true}),banks*lobes);
  mesh.name='sky-clouds';
  const pose=new T.Object3D();
  for(let i=0;i<banks;i++){
    const angle=i*2*Math.PI/banks+.075*Math.cos(i*17);
    const radius=i%2?61:43;
    const height=i%2?8+(i%3)*1.4:12+(i%4)*2.2;
    const scale=.85+.24*Math.sin(i*7.4);
    const c=Math.cos(angle),s=Math.sin(angle);
    function puff(j,u,v,w,rx,ry,rz){
      pose.position.set(radius*s+scale*(u*c+w*s),height+scale*v,-radius*c+scale*(u*s-w*c));
      pose.rotation.y=-angle+.2*Math.sin(i+j);
      pose.scale.set(rx*scale,ry*scale,rz*scale);
      pose.updateMatrix();mesh.setMatrixAt(i*lobes+j,pose.matrix);
    }
    const peak=2.5*Math.sin(i*3.7);
    const heightScale=[1,.65,1.22,.82][i%4];
    puff(0,0,0,0,8,1.6,3.2);
    puff(1,-4.6,.65,.15,3.8,2.5,2.9);
    puff(2,4.2,.8,.4,4,2.6+1.1*Math.cos(i),2.9);
    puff(3,peak,1.4,0,4.3,heightScale*(4.1+Math.sin(i*4)),3.7);
    puff(4,peak-2.7,.45,-2.1,3.2,2.2,2.3);
    puff(5,peak+1.8,.3,-2.45,2.9,1.65,2.1);
    puff(6,-8.1,.1,.45,2.25,1.12,1.65);
    if(i%3===0)puff(7,-3.7,1.8,.5,3,2.9,2.7);
    else puff(7,(i%3===1?1:-1)*(10.4+Math.sin(i)),-.28,1.8,2.1,.64,1.5);
  }
  scene.add(mesh);
  return (player,center,time,reduced)=>{
    const wind=reduced?0:Math.sin(time*.026)*7;
    mesh.position.set(center+(player.x-center)*.85+wind,0,player.z*.85);
  };
}
