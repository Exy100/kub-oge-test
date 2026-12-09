// Sector IDs start on the top platter and wind around each successive layer.
export const DRIVE_SCALE=2.25;
export const PLATTERS=4;
export const SECTORS_PER_PLATTER=12;
export const DRIVE_CAPACITY=PLATTERS*SECTORS_PER_PLATTER;
export const PLATTER_PITCH=.48; // model-space separation before scaling
export const platterHeight=id=>(PLATTERS-1-Math.floor(id/SECTORS_PER_PLATTER))*PLATTER_PITCH;
export const DRIVE_APPROACH=3.55*DRIVE_SCALE+.7;
export const consoleOffset=node=>node.id==='disk'?DRIVE_APPROACH+.85:4.2;

// Perimeter pieces align with the twelve angular sectors, clockwise from the right end.
export const casePanels=[
  [4.8,-1.55],[3.63,-3.2],[1.21,-3.2],[-1.21,-3.2],[-3.63,-3.2],[-4.8,-1.55],
  [-4.8,1.55],[-3.63,3.2],[-1.21,3.2],[1.21,3.2],[3.63,3.2],[4.8,1.55],
].map(([x,z])=>{
  const end=Math.abs(x)===4.8;
  return {x,z,length:end?3.05:2.38,yaw:end?Math.sign(x)*Math.PI/2:z<0?Math.PI:0};
});
