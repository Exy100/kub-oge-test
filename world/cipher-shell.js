// Variant 03. The crown and jaws are faceted along their long axes.
const plum=0x542476, violet=0x79399a, orchid=0x9c54b8, shadow=0x3d214e;
export const cipherPaint={plum,violet,orchid,shadow,armor:0x753ca1,edge:0xa45ac0};
const graphite=0x34313c, steel=0x706775, gold=0xffbd43;

export function cipherArmor({face,band,block}){
  // Three polygonal courses rise to an off-centre ridge. Inset the upper
  // panels independently so the dark substrate shows through the seams.
  const rim=[[0,.63],[.57,.52],[.93,.20],[.91,-.37],[.54,-.68],[0,-.76],[-.54,-.68],[-.91,-.37],[-.93,.20],[-.57,.52]].reverse();
  const ring=(scale,y,z)=>rim.map(([x,d])=>[x*scale,y,d*scale+z]);
  const base=ring(.90,-.09,0),lip=ring(1,.08,0),shoulder=ring(.92,.32,-.01);
  const crown=ring(.53,.62,-.10),peak=[0,.84,-.19];
  for(const point of crown){
    const [x,,z]=point;
    point[1]+=.16*Math.abs(x)-.21*Math.max(0,z);
    point[2]-=.05*Math.abs(x);
  }
  band(base,lip,graphite);band(lip,shoulder,plum);band(shoulder,crown,shadow);
  face(base,graphite);
  const inset=(points,amount)=>{
    const center=[0,1,2].map(k=>points.reduce((sum,p)=>sum+p[k],0)/points.length);
    return points.map(p=>p.map((v,k)=>v+(center[k]-v)*amount));
  };
  for(let i=0;i<rim.length;i++){
    const j=(i+1)%rim.length;
    face([crown[i],peak,crown[j]],plum);
    const corners=inset([shoulder[i],crown[i],crown[j],shoulder[j]],.045);
    const raised=corners.map(([x,y,z])=>[x*1.014,y+.013,z*1.014]);
    band(raised,corners,shadow);
    const [a,b,c,d]=raised;
    face([a,b,c],i%3===0?orchid:violet);face([a,c,d],i%3===0?violet:plum);
    const basePlate=inset([crown[i],peak,crown[j]],.035);
    const topPlate=basePlate.map(([x,y,z])=>[x,y+.02,z]);
    band(topPlate,basePlate,plum);face(topPlate,i%2?violet:orchid);
  }
  for(const side of [-1,1]){
    // The links hang in a shallow arc between the shoulder rivets.
    for(let i=0;i<5;i++){
      const z=-.42+i*.18,y=.16-.075*Math.sin(i*Math.PI/4),angle=i%2?.87:.16;
      const loop=[];
      for(let j=0;j<10;j++){
        const t=j*Math.PI/5,section=[];
        for(let k=0;k<6;k++){
          const u=k*Math.PI/3,r=.084+.032*Math.cos(u),w=.032*Math.sin(u);
          section.push([side*(.924+r*Math.cos(t)*Math.sin(angle)+w*Math.cos(angle)),
            y+r*Math.cos(t)*Math.cos(angle)-w*Math.sin(angle),z+(.143+.032*Math.cos(u))*Math.sin(t)]);
        }
        loop.push(section);
      }
      if(side<0)loop.reverse();
      for(let j=0;j<10;j++)band(loop[j],loop[(j+1)%10],j<3?steel:graphite);
    }
    for(const z of [-.43,.31])block(side*.91,.20,z,.14,.14,.12,steel,.035);
  }
}

// In the local plane of the sloping breastplate, +Z points out of the shell.
export function cipherLock({block,band}){
  block(0,0,0,.39,.43,.085,shadow,.035);
  let previous;
  for(let i=0;i<=12;i++){
    const a=i*Math.PI/12,section=[];
    for(let j=0;j<8;j++){
      const b=j*Math.PI/4,r=.098+.026*Math.cos(b);
      section.push([r*Math.cos(a),.052+r*Math.sin(a),.078+.026*Math.sin(b)]);
    }
    if(previous)band(previous,section,gold);
    previous=section;
  }
  for(const side of [-1,1])block(side*.098,.041,.078,.052,.079,.052,gold,.012);
  block(0,-.042,.081,.274,.174,.072,gold,.025);
  block(0,-.032,.12,.050,.050,.009,graphite,.012);
  block(0,-.060,.12,.023,.044,.009,graphite,.004);
}

export function cipherPalm({face,band},side){
  const outline=[[.15,-.14],[.23,-.02],[.18,.13],[.05,.18],[-.12,.14],[-.20,.04],[-.16,-.12],[-.04,-.17]];
  const section=(scale,z,dx,dy)=>outline.map(([x,y])=>[side*(.18+dx+x*scale),dy+y*scale,z]);
  const wrist=section(.57,.31,-.02,0),knuckle=section(1.12,.55,0,.005),rim=section(.88,.72,.014,0);
  if(side>0)for(const ring of [wrist,knuckle,rim])ring.reverse();
  band(wrist,knuckle,plum);band(knuckle,rim,violet);face(rim.slice().reverse(),plum);face(wrist,shadow);
}

export function cipherFinger({face},side,upper){
  // Diamond cross-sections give each blade a cutting ridge and a tapered tip.
  const slices=upper
    ? [[0,0,0,.11,.115],[.07,.085,.14,.115,.13],[.22,.095,.25,.08,.09],[.34,-.01,.33,.008,.010]]
    : [[0,0,0,.13,.13],[.08,-.065,.13,.14,.14],[.25,-.10,.27,.105,.11],[.46,-.014,.42,.009,.012]];
  let previous;
  for(const [reach,lift,z,h,d] of slices){
    const x=-side*reach;
    const section=[[x,lift+h,z],[x,lift,z+d],[x,lift-h,z],[x,lift,z-d]];
    if(side<0)section.reverse();
    if(previous){
      const centerY=previous.reduce((sum,p)=>sum+p[1],0)/4;
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        const top=previous[j][1]+previous[k][1]>2*centerY;
        face([previous[j],section[j],section[k],previous[k]],top?(upper?orchid:violet):plum);
      }
    }else face(section,plum);
    previous=section;
  }
  face(previous.slice().reverse(),violet);
}
