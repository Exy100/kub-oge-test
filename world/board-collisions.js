import {PLAYER_RADIUS,PLAYER_HEIGHT} from '../physics.js';

const epsilon=1e-6;
function intersects(p,box){
  const {position:c,scale:s}=box;
  return Math.abs(p.x-c.x)<s.x/2+PLAYER_RADIUS-epsilon &&
    Math.abs(p.z-c.z)<s.z/2+PLAYER_RADIUS-epsilon &&
    p.y<c.y+s.y/2-epsilon && p.y+PLAYER_HEIGHT>c.y-s.y/2+epsilon;
}

// Swept movement handles approaching a solid. A moving creature or a repaired
// component can instead start a frame already overlapping the player's feet.
export function clearBoardContact(p,nearby,limits){
  if(!nearby.some(box=>intersects(p,box)))return;
  let best=null,cost=Infinity;
  function consider(x,y,z){
    if(y<p.y || x<limits.x[0] || x>limits.x[1] || z<limits.z[0] || z>limits.z[1])return;
    const distance=(x-p.x)**2+(y-p.y)**2+(z-p.z)**2;
    if(distance>=cost)return;
    const next={x,y,z};
    if(!nearby.some(box=>intersects(next,box))){best=next;cost=distance}
  }
  let top=p.y;
  for(const box of nearby){
    const {position:c,scale:s}=box;
    if(Math.abs(p.x-c.x)<s.x/2+PLAYER_RADIUS && Math.abs(p.z-c.z)<s.z/2+PLAYER_RADIUS){
      top=Math.max(top,c.y+s.y/2);
      consider(p.x,c.y+s.y/2,p.z);
    }
    if(!intersects(p,box))continue;
    for(const sign of [-1,1]){
      consider(c.x+sign*(s.x/2+PLAYER_RADIUS),p.y,p.z);
      consider(p.x,p.y,c.z+sign*(s.z/2+PLAYER_RADIUS));
    }
  }
  if(!best)consider(p.x,top,p.z);
  if(best)Object.assign(p,best);
  return !!best;
}

export function boardMovementContacts(solids,actors,enemies,guardian){
  const nearby=[];
  const shapes={ghost:[1.38,1.61,.88],rootkit:[1.24,1.85,1.03],miner:[1.22,1.50,1.70],cipher:[1.55,1.03,1.16]};
  function bodyBox(node,root,enemy,[width,height,depth]){
    return {node,root,enemy,width,height,depth,position:node.position.clone(),scale:{x:width,y:height,z:depth}};
  }
  // The plug and every link pivot independently. Keep the same boxes for
  // successive physics steps, transforming their local bounds after each pose.
  const bodies=actors.flatMap(({body,root,segments},i)=>{
    const enemy=enemies[i];
    if(!segments)return [bodyBox(body,root,enemy,shapes[enemy.id]??[.82,1.45,.68])];
    return segments.map(node=>{
      node.geometry.computeBoundingBox();
      return {node,root,enemy,bounds:node.geometry.boundingBox.clone(),
        position:node.position.clone(),scale:node.scale.clone()};
    });
  });
  bodies.push(bodyBox(guardian,guardian,null,[1.91,1.66,1.22]));

  return function contacts(p){
    nearby.length=0;
    function near(box){
      return Math.abs(box.position.x-p.x)<box.scale.x/2+2 && Math.abs(box.position.z-p.z)<box.scale.z/2+2;
    }
    for(const box of solids)if(near(box))nearby.push(box);
    for(const box of bodies){
      const {root,node,enemy}=box;
      if(!root.visible || (enemy && enemy.hp<=0))continue;
      if(box.bounds){
        node.updateWorldMatrix(true,false);
        box.bounds.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld);
        box.bounds.getCenter(box.position);
        box.bounds.getSize(box.scale);
        if(near(box))nearby.push(box);
        continue;
      }
      node.getWorldPosition(box.position);
      const width=box.width*node.scale.x,depth=box.depth*node.scale.z;
      const c=Math.abs(Math.cos(root.rotation.y)),s=Math.abs(Math.sin(root.rotation.y));
      box.scale.x=width*c+depth*s;
      box.scale.z=width*s+depth*c;
      box.scale.y=(node.userData.shellHeight??box.height)*node.scale.y;
      box.position.y+=box.scale.y/2;
      if(near(box))nearby.push(box);
    }
    return nearby;
  };
}
