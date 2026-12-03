// Sandstone is centred on its origin. Moulded drops can have their pivot at the base.
export function hoverPickup(mesh,seconds,phase,centreHeight=.65){
  mesh.rotation.y=phase+seconds*.8;
  mesh.position.y=centreHeight+Math.sin(seconds*2+phase)*.12;
}
