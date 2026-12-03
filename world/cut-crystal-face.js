import * as T from '../vendor/three.module.js';

// Open a convex window in the front of an unindexed crystal mesh. Barycentric weights
// keep its texture coordinates, surface normals and animated veins continuous up to the cut.
export function cutCrystalFace(mesh,outline,origin,edgePoints){
  const source=mesh.geometry,attrs=Object.entries(source.attributes);
  const output=Object.fromEntries(attrs.map(([name])=>[name,[]]));
  const replacement=new T.BufferGeometry(),position=source.attributes.position;
  const bounds=new T.Box2().setFromPoints(outline);
  const groups=source.groups.length?source.groups:[{start:0,count:position.count}];
  for(const group of groups){
    const start=output.position.length/3;
    for(let i=group.start;i<group.start+group.count;i+=3){
      const vertices=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(position,i+k).sub(origin));
      function emit(point){
        const w=point.weights;
        for(const [name,attr] of attrs)for(let j=0;j<attr.itemSize;j++){
          const offset=i*attr.itemSize+j;
          output[name].push(w.x*attr.array[offset]+w.y*attr.array[offset+attr.itemSize]+w.z*attr.array[offset+2*attr.itemSize]);
        }
      }
      const box=new T.Box2().setFromPoints(vertices);
      if(!bounds.intersectsBox(box) || vertices.every(v=>v.z<0)){
        for(const [name,attr] of attrs)output[name].push(...attr.array.subarray(i*attr.itemSize,(i+3)*attr.itemSize));
        continue;
      }
      let polygon=vertices.map((p,k)=>({p,weights:new T.Vector3(+(k===0),+(k===1),+(k===2))}));
      for(let edge=0;edge<outline.length && polygon.length;edge++){
        const a=outline[edge],b=outline[(edge+1)%outline.length];
        const distance=p=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
        const inside=[],outside=[];
        for(let j=0;j<polygon.length;j++){
          const v=polygon[j],next=polygon[(j+1)%polygon.length];
          const d=distance(v.p),e=distance(next.p);
          (d>=0?inside:outside).push(v);
          if((d>0 && e<0) || (d<0 && e>0)){
            const t=d/(d-e);
            const split={p:v.p.clone().lerp(next.p,t),weights:v.weights.clone().lerp(next.weights,t)};
            inside.push(split);outside.push(split);
          }else if(d===0)outside.push(v);
        }
        for(let j=1;j+1<outside.length;j++){emit(outside[0]);emit(outside[j]);emit(outside[j+1])}
        polygon=inside;
      }
      // Record exact edge crossings, including those between rind, mineral and luminous seams.
      for(const {p} of polygon)for(let j=0;j<outline.length;j++){
        const a=outline[j],b=outline[(j+1)%outline.length],dx=b.x-a.x,dy=b.y-a.y;
        if(Math.abs(dx*(p.y-a.y)-dy*(p.x-a.x))<1e-7)edgePoints[j].push(p);
      }
    }
    if(source.groups.length)replacement.addGroup(start,output.position.length/3-start,group.materialIndex);
  }
  for(const [name,attr] of attrs)replacement.setAttribute(name,new T.Float32BufferAttribute(output[name],attr.itemSize));
  mesh.geometry=replacement;source.dispose();
}
