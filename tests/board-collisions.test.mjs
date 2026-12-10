import test from 'node:test';
import assert from 'node:assert/strict';
import {clearBoardContact} from '../world/board-collisions.js';
import {PLAYER_RADIUS} from '../physics.js';

const limits={x:[-4,4],z:[-4,4]};
const box=(x,y,z,w,h,d)=>({position:{x,y,z},scale:{x:w,y:h,z:d}});

test('a rising disk lifts the feet to its new surface without drifting sideways',()=>{
  const p={x:0,y:2.1,z:0},disk=box(0,1.1,0,7,2.2,5);
  clearBoardContact(p,[disk],limits);
  assert.deepEqual(p,{x:0,y:2.2,z:0});
  clearBoardContact(p,[disk],limits);
  assert.deepEqual(p,{x:0,y:2.2,z:0});
});

test('a moving enemy cannot push the player through a wall or off the board',()=>{
  const p={x:3.85,y:0,z:0};
  const enemy=box(3.85,.8,0,1,1.6,1.4),wall=box(3.05,1.5,0,.5,3,2);
  clearBoardContact(p,[enemy,wall],limits);
  assert.equal(p.x,3.85);
  assert.equal(p.y,0);
  assert.equal(Math.abs(p.z),enemy.scale.z/2+PLAYER_RADIUS);
});
