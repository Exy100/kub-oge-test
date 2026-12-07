import {BufferGeometry, Color, Float32BufferAttribute, Vector3} from '../vendor/three.module.js';

// Local-space sections are baked once per island, with one flat-shaded draw per section.
export function fieldOakGeometry(palette){
  const colors=palette.map(hex=>new Color(hex));
  let seed=7143;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const tau=2*Math.PI;
  const section=()=>({vertices:[],colors:[]});
  const trunk=section(),roots=section(),branches=section(),leaves=section();
  function triangle(part,a,b,c,color,light){
    for(const v of [a,b,c]){
      part.vertices.push(v.x,v.y,v.z);
      part.colors.push(color.r*light,color.g*light,color.b*light);
    }
  }
  function quad(part,a,b,c,d,color,tint){
    triangle(part,a,b,c,color,tint);
    triangle(part,a,c,d,color,tint);
  }
  // A four-sided tapered flake follows a single surface triangle. The raised
  // midrib gives both bark plates and small leaf sprays a readable catchlight.
  function flake(part,a,b,c,s,t,width,length,color,amount){
    const along=b.clone().sub(a),up=c.clone().sub(a);
    const normal=along.clone().cross(up).normalize();
    const centre=a.clone().addScaledVector(along,s).addScaledVector(up,t).addScaledVector(normal,.012);
    const bottom=centre.clone().addScaledVector(up,-length);
    const tip=centre.clone().addScaledVector(up,length).addScaledVector(along,width*.60);
    const left=centre.clone().addScaledVector(along,-width);
    const right=centre.clone().addScaledVector(along,width);
    const ridge=centre.clone().addScaledVector(normal,.022);
    triangle(part,bottom,right,ridge,color,amount);
    triangle(part,right,tip,ridge,color,amount);
    triangle(part,tip,left,ridge,color,amount*.86);
    triangle(part,left,bottom,ridge,color,amount*.86);
  }
  // Loft uneven concentric rings along a crooked centreline. The same grooves
  // continue from one ring to the next, so the bark grain follows the limb.
  function timber(part,path,sides,moss=false){
    const points=path.map(([x,y,z])=>new Vector3(x,y,z));
    const grain=Array.from({length:sides},()=>random());
    const guide=Math.abs(points.at(-1).clone().sub(points[0]).normalize().z)>.8?
      new Vector3(1,0,0):new Vector3(0,0,1);
    let previous;
    for(let k=0;k<path.length;k++){
      const tangent=points[Math.min(k+1,path.length-1)].clone().sub(points[Math.max(0,k-1)]).normalize();
      const side=tangent.clone().cross(guide).normalize(),across=tangent.clone().cross(side);
      const ring=grain.map((g,j)=>{
        const angle=tau*j/sides+.035*Math.sin(k+g*4);
        const r=path[k][3]*(.88+.2*g);
        return points[k].clone().addScaledVector(side,r*Math.cos(angle)).addScaledVector(across,r*Math.sin(angle));
      });
      if(previous)for(let j=0;j<sides;j++){
        const next=(j+1)%sides,g=grain[j];
        const litMoss=moss && g>.68 && ring[j].y>points[k].y;
        const color=colors[litMoss?3:g<.23?0:g<.74?1:2];
        quad(part,previous[j],previous[next],ring[next],ring[j],color,.86+.18*g+.05*random());
        if((part===trunk || (moss && k<3)) && (j+k)%3!==1){
          const lichen=(moss || k<3) && (j+2*k)%4===0;
          flake(part,previous[j],previous[next],ring[j],.38,.43,.14,.40,colors[lichen?3:2],lichen?1.16:.9);
          if(lichen)flake(part,previous[j],previous[next],ring[j],.64,.21,.08,.16,colors[3],1.24);
        }
      }
      if(k===path.length-1)for(let j=0;j<sides;j++)
        triangle(part,ring[j],ring[(j+1)%sides],points[k],colors[1],.9);
      previous=ring;
    }
  }

  timber(trunk,[[0,-.16,0,1.18],[-.04,.52,.01,1.00],[-.06,1.47,-.05,.79],
    [.14,2.23,.02,.84],[.09,2.98,0,.68],[-.24,3.73,-.06,.43],[-.44,4.81,0,.16]],16);
  // Buttresses flare from the trunk, then taper into the turf.
  for(let i=0;i<9;i++){
    const angle=tau*i/9+.16*random(),length=1.65+.65*random();
    const point=(distance,y,r,bend=0)=>[Math.cos(angle+bend)*distance,y,Math.sin(angle+bend)*distance,r];
    timber(roots,[point(.28,1.42+.13*Math.cos(angle),.29),point(.50,.92,.40),point(.72,.52,.45),point(1.14,.17,.29,.05),
      point(length*.84,.08,.17,.11),point(length+.15,-.07,.05,.07)],8,true);
  }

  // Each main bough has an elbow below the foliage and an upward fork.
  for(let i=0;i<8;i++){
    const angle=tau*i/8+.18*random(),reach=2.85+.52*random(),lift=.7*random(),crook=.28*(random()-.5);
    const point=(distance,y,r,bend)=>[distance*Math.cos(angle+bend),y+lift,distance*Math.sin(angle+bend),r];
    timber(branches,[point(.14,2.04,.52,0),point(.82,2.51,.43,.07),point(1.54,2.94,.33,.20+crook),
      point(reach*.82,2.88,.23,.12+crook),point(reach,3.62,.145,-.03),point(reach+.31,4.22,.05,-.10)],9);
    if(i%2===0)timber(branches,[point(1.7,2.93,.18,.16),point(2.26,2.76,.14,-.02),
      point(2.89,2.91,.11,-.19),point(3.34,3.39,.08,-.25),point(3.55,3.88,.03,-.27)],7);
    timber(branches,[point(1.42,2.84,.25,.17),point(1.75,3.49,.19,.42),
      point(2.14,3.86,.12,.52),point(2.48,4.49,.055,.60)],7);
  }

  // Faceted leaf pads overlap in irregular tiers; their skirt is darker than the sunlit cap.
  function tuft(x,y,z,rx,ry,rz,pigment){
    const sides=rx>1?9:7,turn=random()*tau,outline=Array.from({length:sides},()=>.82+.31*random());
    const pole=new Vector3(x,y-.66*ry,z),top=new Vector3(x+.09*rx,y+ry,z-.06*rz);
    let previous;
    for(const [level,radius] of [[-.51,.57],[-.12,1],[.42,.90],[.78,.52]]){
      const ring=outline.map((size,j)=>{
        const angle=turn+tau*j/sides;
        return new Vector3(x+rx*radius*size*Math.cos(angle),y+ry*(level+.30*(random()-.5)),
          z-rz*radius*size*Math.sin(angle));
      });
      for(let j=0;j<sides;j++){
        const n=(j+1)%sides;
        if(previous)quad(leaves,previous[j],previous[n],ring[n],ring[j],colors[pigment],
          (level<0?.71:level<.5?.91:1.02)+random()*.045);
        else triangle(leaves,pole,ring[n],ring[j],colors[pigment],.62);
        if(previous && rx>1 && level>0 && (j+Math.round(x*7))%3===0){
          const accent=colors[pigment===6?5:6];
          flake(leaves,previous[j],previous[n],ring[j],.29,.43,.14,.27,accent,1.06);
          flake(leaves,previous[j],previous[n],ring[j],.57,.33,.13,.21,accent,1.01);
        }
      }
      previous=ring;
    }
    for(let j=0;j<sides;j++)triangle(leaves,previous[j],previous[(j+1)%sides],top,colors[pigment],1.04);
  }
  for(const [count,radius,height,width,rise] of [[12,3.34,3.95,1.58,.97],[9,2.48,4.88,1.70,1.04],[6,1.42,5.65,1.54,1.04],[1,0,6.14,1.54,.94]]){
    const turn=random()*tau;
    for(let i=0;i<count;i++){
      const a=turn+tau*(i+.20*random())/count;
      const x=radius*Math.cos(a),z=.87*radius*Math.sin(a),y=height+.27*random();
      const pigment=4+Math.floor(random()*3);
      tuft(x,y,z,width,rise,width*.93,pigment);
      // Smaller bunches break the outline along the outer and upper edges.
      for(let j=0;j<3;j++){
        const b=a+(j-1)*1.24;
        tuft(x+Math.cos(b)*width*.73,y+.55*(random()-.5),z+Math.sin(b)*width*.63,
          width*(.48+.14*(j%2)),rise*(.49+.13*(j%2)),width*.51,pigment);
      }
    }
  }
  return [trunk,roots,branches,leaves].map(part=>{
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(part.vertices,3));
    geometry.setAttribute('color',new Float32BufferAttribute(part.colors,3));
    if(part===leaves)geometry.scale(.96,1,1);
    geometry.computeVertexNormals();
    return geometry;
  });
}
