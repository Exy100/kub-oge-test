import test from 'node:test';
import assert from 'node:assert/strict';
import {playRewardDrop} from '../audio/reward-drop.js';

test('only drops containing a non-coin item play the shared reward sound',()=>{
  // Coin-only and empty drops must return before audio is even requested.
  playRewardDrop('coin','coin');
  playRewardDrop();
  const played=[];
  class TestAudio {
    constructor(url){this.url=url}
    play(){played.push(this.url);return Promise.resolve()}
  }
  const original=globalThis.Audio;
  try{
    globalThis.Audio=TestAudio;
    playRewardDrop('coin','plastic','plastic');
    playRewardDrop('pc.ssd');
    playRewardDrop('coin');
    assert.equal(played.length,2);
    assert.ok(played.every(url=>url.endsWith('/assets/audio/reward-drop.wav')));
  }finally{
    if(original===undefined)delete globalThis.Audio;
    else globalThis.Audio=original;
  }
});
