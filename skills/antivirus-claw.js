export const CLAW={width:5,depth:3,distance:3,cooldown:40,contact:.26,flight:.36,stun:2};
export const RECOVERY=CLAW.flight+CLAW.stun;

// First contact of a segment with a box. Expand the box for the moving hull,
// not for the sight line from the pendant to the target.
function entry(start,delta,box,padding){
  let near=0,far=1;
  for(const axis of ['x','z','y']){
    const gap=box.scale[axis]/2+padding[axis];
    const center=box.position[axis]-start[axis],step=delta[axis];
    if(Math.abs(step)<1e-8){
      if(Math.abs(center)>=gap)return Infinity;
    }else{
      const a=(center-gap)/step,b=(center+gap)/step;
      near=Math.max(near,Math.min(a,b));
      far=Math.min(far,Math.max(a,b));
      if(near>=far)return Infinity;
    }
  }
  return near;
}

const point={x:0,y:0,z:0};
export function clawSweep(origin,yaw,solids,stage){
  const x=-Math.sin(yaw),z=-Math.cos(yaw);
  const eye={x:origin.x,y:origin.y+.85,z:origin.z};
  const delta={x:x*CLAW.distance,y:0,z:z*CLAW.distance};
  let hits=0;
  function reachable(p){
    const dx=p.x-origin.x,dz=p.z-origin.z;
    const ahead=dx*x+dz*z,across=dx*z-dz*x;
    if(ahead<=0 || ahead>CLAW.depth || Math.abs(across)>CLAW.width/2 || Math.abs(p.y-origin.y)>=1.8)return;
    const ray={x:dx,y:p.y-origin.y,z:dz};
    return !solids.some(box=>entry(eye,ray,box,point)<1);
  }
  function travel(center,padding){
    let fraction=1;
    for(const box of solids)fraction=Math.min(fraction,entry(center,delta,box,padding));
    for(const axis of ['x','z']){
      if(Math.abs(delta[axis])<1e-8)continue;
      const limit=(axis==='x'?stage.walkHalfWidth:stage.walkHalfDepth)-padding[axis];
      const local=axis==='x'?center.x-stage.center:center.z;
      fraction=Math.min(fraction,(Math.sign(delta[axis])*limit-local)/delta[axis]);
    }
    return Math.max(0,fraction);
  }
  // One visible segment is enough to catch a worm, but every link must clear the wall.
  function pushGroup(parts){
    if(!parts.some(({center})=>reachable(center)))return;
    const fraction=Math.min(...parts.map(({center,padding})=>travel(center,padding)));
    hits++;
    return {x:delta.x*fraction,z:delta.z*fraction,age:0};
  }
  function push(p,rx=.68,rz=rx,height=1.5){
    if(!reachable(p))return;
    const center={x:p.x,y:p.y+height/2+.015,z:p.z};
    const fraction=travel(center,{x:rx,y:height/2,z:rz});
    hits++;
    const shift={x:delta.x*fraction,z:delta.z*fraction,age:0};
    // A grounded thief can leave a raised chip. Keep hovering targets at their
    // own altitude and lower feet only once the hull has cleared the ledge.
    if(p.y>0 && fraction>0){
      let supported=false,floor=0;
      for(const {position:c,scale:s} of solids){
        const top=c.y+s.y/2;
        if(top>p.y+.015)continue;
        const overlaps=(dx,dz)=>Math.abs(p.x+dx-c.x)<s.x/2+rx && Math.abs(p.z+dz-c.z)<s.z/2+rz;
        if(Math.abs(p.y-top)<.015 && overlaps(0,0))supported=true;
        if(overlaps(shift.x,shift.z))floor=Math.max(floor,top);
      }
      if(supported && floor<p.y-.015){
        const end={x:p.x+shift.x,y:(floor+p.y)/2,z:p.z+shift.z};
        const reverse={x:-shift.x,y:0,z:-shift.z};
        const hull={x:rx,y:(p.y-floor)/2-.005,z:rz};
        let clear=1;
        for(const box of solids)clear=Math.min(clear,entry(end,reverse,box,hull));
        if(clear>0){shift.drop=p.y-floor;shift.clear=clear}
      }
    }
    return shift;
  }
  return {push,pushGroup,get hits(){return hits}};
}

// Retrace the same clear segment before resuming a scripted patrol.
export function displacement(push,reduced=false){
  const t=Math.min(1,push.age/CLAW.flight);
  const back=Math.max(0,Math.min(1,(RECOVERY-push.age)/.7));
  const returning=back*back*(3-2*back);
  const amount=t*(2-t)*returning;
  const hop=reduced?0:Math.min(.52,Math.hypot(push.x,push.z)*.3)*4*t*(1-t);
  const fall=push.drop?Math.max(0,1-(1-amount)/push.clear):0;
  return {x:push.x*amount,z:push.z*amount,y:hop-(push.drop??0)*fall*fall,back:returning};
}
