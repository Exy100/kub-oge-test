import * as T from '../vendor/three.module.js';
import {addScrewHeads} from './processor-cooler.js';
import {paintedPart} from './painted-part.js';

const metal=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness});
function polygon(points){
  return new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
}
function outline(w,h,corner){
  return polygon([[-w+corner,-h],[w-corner,-h],[w,-h+corner],[w,h-corner],
    [w-corner,h],[-w+corner,h],[-w,h-corner],[-w,-h+corner]]);
}
function vents(shape,x,y,count){
  for(let i=0;i<count;i++){
    const u=x+i*.27;
    shape.holes.push(polygon([[u,y],[u+.135,y],[u+.43,y+.85],[u+.295,y+.85]]));
  }
}

export function buildGpuHardware(parent){
  // A cold visit can render before the decal sheet arrives.
  const base=document.createElement('canvas');base.width=base.height=2;
  const ctx=base.getContext('2d');ctx.fillStyle='#48515c';ctx.fillRect(0,0,2,2);
  const atlas=new T.CanvasTexture(base);
  new T.ImageLoader().load(new URL('../assets/gpu/shroud.webp',import.meta.url).href,image=>{
    atlas.image=image;atlas.needsUpdate=true;
  });
  atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
  const panels=new T.MeshStandardMaterial({map:atlas,metalness:.30,roughness:.39});
  const machined=metal(0xa3adaf,.44,.33);
  function plate(shape,row,y,z,rx=0,ry=0){
    const geometry=new T.ExtrudeGeometry(shape,{depth:.075,bevelSize:.027,bevelThickness:.027,bevelSegments:1,curveSegments:24});
    const pos=geometry.attributes.position,uv=geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,.5+pos.getX(i)/7.4,1-(row+.5-pos.getY(i)/2.45)/3);
    const mesh=new T.Mesh(geometry,[panels,machined]);mesh.position.set(0,y,z);mesh.rotation.set(rx,ry,0);
    mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  }
  const front=outline(3.62,1.15,.22);
  for(const x of [-1.67,1.67]){
    const hole=new T.Path();hole.absarc(x,.045,1.02,0,2*Math.PI,true);front.holes.push(hole);
  }
  plate(front,0,1.22,1.09);
  const back=outline(3.57,1.1,.21);vents(back,1.22,-.43,6);
  plate(back,1,1.24,-1.09,0,Math.PI);
  const lid=outline(3.62,1.17,.16);vents(lid,2.17,-.48,4);vents(lid,-3.38,-.48,3);
  plate(lid,2,2.32,0,-Math.PI/2);

  const fins=new T.InstancedMesh(new T.BoxGeometry(.055,1.80,1.46),metal(0x54616b,.34,.52),48);
  const matrix=new T.Matrix4();
  for(let i=0;i<48;i++)fins.setMatrixAt(i,matrix.makeTranslation(-3.24+i*.137,1.26,.02));
  fins.receiveShadow=true;parent.add(fins);
  // Three separate copper runs turn around the fin stack and reach the backplate.
  const curve=new T.CatmullRomCurve3([[-3.31,.36,-.73],[-3.47,.55,-.49],[-3.46,1.70,.20],
    [-3.22,2.14,.31],[-2.62,2.16,.31],[2.90,2.16,.31],[3.28,2.01,.25],[3.43,1.62,-.16],[3.43,.62,-.60],[3.17,.37,-.76]].map(v=>new T.Vector3(...v)),false,'centripetal');
  const pipes=new T.InstancedMesh(new T.TubeGeometry(curve,72,.071,10,false),metal(0xdc935b,.43,.32),3);
  for(let i=0;i<3;i++)pipes.setMatrixAt(i,matrix.makeTranslation(0,-i*.083,-i*.28));
  pipes.castShadow=true;parent.add(pipes);
  const screws=[];
  for(const x of [-3.29,0,3.29])for(const y of [.29,2.13]){
    screws.push([x,y,1.211,0,0,x*.22,.63],[x,y,-1.209,0,Math.PI,x*.31,.68]);
  }
  for(const x of [-3.22,.45,3.22])for(const z of [-.84,.89])screws.push([x,2.42,z,-Math.PI/2,0,z*.6,.55]);
  addScrewHeads(parent,screws);

  paintedPart(parent,'gpu-pcb-and-ports',new T.MeshStandardMaterial({vertexColors:true,metalness:.24,roughness:.48}),({block,face})=>{
    // Forged corner wings and a raised central bridge frame the two intakes.
    // Their sloping silver edges reveal the thickness of the pressed shroud.
    function wing(points,color){
      const outside=points.map(([x,y])=>[x,y,1.205]);
      const cx=points.reduce((v,p)=>v+p[0],0)/points.length;
      const cy=points.reduce((v,p)=>v+p[1],0)/points.length;
      const inside=points.map(([x,y])=>[cx+(x-cx)*.90,cy+(y-cy)*.87,1.315]);
      const poly=points.map(([x,y])=>new T.Vector2(x,y));
      for(const tri of T.ShapeUtils.triangulateShape(poly,[]))face(tri.map(j=>inside[j]),color);
      const clockwise=T.ShapeUtils.isClockWise(poly);
      for(let j=0;j<points.length;j++){
        const n=(j+1)%points.length,strip=[outside[j],outside[n],inside[n],inside[j]];
        face(clockwise?strip.reverse():strip,0x979ca4);
      }
    }
    for(const side of [-1,1]){
      const profile=points=>points.map(([u,v])=>[side*u,v]);
      wing(profile([[3.53,1.92],[3.53,2.12],[3.32,2.33],[2.09,2.33],[2.47,2.12],[2.74,1.81],[3.31,1.81]]),0x7d858e);
      wing(profile([[3.54,.72],[3.54,.36],[3.28,.14],[2.13,.14],[2.58,.40],[2.81,.65]]),0x586570);
      for(let j=0;j<3;j++)block(side*(2.92+j*.12),2.03,1.323,.051,.22,.012,0x3e4652,.005,-side*.44);
    }
    wing([[-.75,2.31],[.74,2.31],[.42,1.96],[.27,1.59],[-.16,1.48],[-.34,1.86]],0x69747c);
    wing([[-.58,.18],[.68,.18],[.38,.49],[.25,.76],[-.03,.89],[-.26,.62]],0x56626c);
    for(let j=0;j<3;j++)block(-.055+j*.086,1.94,1.323,.044,.21,.018,0xd69767,.004,-.4);
    block(0,1.21,-.81,7.01,1.89,.075,0x325453);
    block(0,.24,.05,6.95,.18,1.92,0x36484f);
    for(let i=0;i<29;i++){
      if(i===8)continue;
      block(-3.10+i*.187,.13,.98,.13,.14,.058,0xd5aa62,.01);
    }
    // The I/O bracket is at the stair end. Dark sockets are recessed behind the lips.
    block(-3.54,1.22,0,.12,2.12,2.08,0xa0aaac);
    for(let j=0;j<3;j++){
      const z=-.71+j*.66;
      block(-3.623,1.72,z,.072,.26,.53,0x53636c);
      block(-3.665,1.72,z,.026,.17,.42,0x202634);
      block(-3.684,1.69,z,.012,.045,.30,0xa49f88);
    }
    for(let i=0;i<6;i++)block(3.36,.46+i*.15,-.88,.27,.07,.16,0xb5aba2,.02);
  });
}

// The twist, camber and rounded blade tips are continuous across the pressure face.
// All nine vanes share one indexed surface and both motors share this geometry.
export function gpuImpeller(){
  const positions=[],colors=[],indices=[],span=10,chord=5;
  const root=new T.Color(0x414d5d),tip=new T.Color(0x8392a0),edge=new T.Color(0xaab7bb);
  const color=new T.Color();
  for(let blade=0;blade<9;blade++){
    const offset=positions.length/3;
    for(let i=0;i<=span;i++)for(let j=0;j<=chord;j++){
      const u=i/span,v=j/chord;
      const radius=.207+.775*u-.07*u**5*(2*v-1)**2;
      const angle=blade*Math.PI*2/9+.57*u*u-.14*u+(v-.5)*(.50+.12*Math.sin(u*Math.PI)-.16*u);
      const z=.04+.07*u+(.14-.07*u)*(.5-v)+.06*Math.sin(v*Math.PI);
      positions.push(radius*Math.cos(angle),radius*Math.sin(angle),z);
      color.copy(root).lerp(tip,.16+.60*u).lerp(edge,j===0?.57:0);colors.push(color.r,color.g,color.b);
      if(i<span && j<chord){
        const a=offset+i*(chord+1)+j,b=a+chord+1;
        indices.push(a,b,b+1,a,b+1,a+1);
      }
    }
  }
  const geometry=new T.BufferGeometry();geometry.setIndex(indices);
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();return geometry;
}
