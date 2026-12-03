import test from 'node:test';
import assert from 'node:assert/strict';
import {playRewardDrop} from '../audio/reward-drop.js';

test('fresh drops select one cue per material, with bounded overlapping gold voices', t => {
  const played = [];
  class TestAudio {
    constructor(url){ this.file = new URL(url).pathname.split('/').pop(); }
    play(){ this.paused = false; played.push(this); return Promise.resolve(); }
  }
  const original = globalThis.Audio;
  globalThis.Audio = TestAudio;
  t.after(() => {
    if(original === undefined) delete globalThis.Audio;
    else globalThis.Audio = original;
  });

  playRewardDrop();
  playRewardDrop('coin','coin');
  playRewardDrop('coin','plastic','plastic');
  playRewardDrop('pc.ssd');
  assert.deepEqual(played.map(clip => clip.file),
    ['gold-drop.mp3','gold-drop.mp3','reward-drop.wav','reward-drop.wav']);
  assert.notEqual(played[0], played[1]);

  playRewardDrop('coin');
  playRewardDrop('coin');
  assert.equal(new Set([played[0], played[1], played[4]]).size, 3);
  assert.equal(played[5], played[0]);
  played[4].ended = true;
  playRewardDrop('coin');
  assert.equal(played[6], played[4]);
});
