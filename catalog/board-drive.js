// Sector IDs start on the top platter and wind around each successive layer.
export const DRIVE_SCALE=1.5;
export const PLATTERS=4;
export const SECTORS_PER_PLATTER=12;
export const DRIVE_CAPACITY=PLATTERS*SECTORS_PER_PLATTER;
export const PLATTER_PITCH=.48; // model-space separation before scaling
export const platterHeight=id=>(PLATTERS-1-Math.floor(id/SECTORS_PER_PLATTER))*PLATTER_PITCH;
export const DRIVE_APPROACH=6.25;
export const consoleOffset=node=>node.id==='disk'?6.85:4.2;
