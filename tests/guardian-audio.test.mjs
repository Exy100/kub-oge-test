import test from 'node:test';
import assert from 'node:assert/strict';
import {guardianAudio} from '../audio/guardian-intercept.js';

test('the guardian drive and contact cues follow active time once, at audible range',()=>{
  const calls=[],clips=[];
  class Clip {
    constructor(url){this.name=new URL(url).pathname.split('/').pop();clips.push(this)}
    play(){this.paused=false;calls.push(this.name);return Promise.resolve()}
    pause(){this.paused=true}
    removeAttribute(){}
    load(){}
  }
  const old=globalThis.Audio;globalThis.Audio=Clip;
  try{
    const sound=guardianAudio();
    for(const outcome of ['miss','caught','empty']){
      calls.length=0;
      const reach={at:10,outcome};
      sound.advance(10,10.15,reach,4);
      sound.advance(10.15,10.5,reach,4);
      sound.advance(10.5,10.65,reach,4);
      sound.advance(10.65,10.65,reach,4);
      sound.advance(10.65,11,reach,4);
      const expected=['guardian-servo.wav','guardian-slide.wav'];
      if(outcome!=='empty')expected.push('guardian-'+outcome+'.wav');
      assert.deepEqual(calls,expected);
    }
    sound.pause();assert.ok(clips.every(c=>c.paused));
    calls.length=0;sound.advance(0,1,{at:0,outcome:'caught'},50);assert.deepEqual(calls,[]);
    sound.dispose();
  }finally{if(old===undefined)delete globalThis.Audio;else globalThis.Audio=old}
});
