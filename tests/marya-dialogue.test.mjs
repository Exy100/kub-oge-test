import assert from 'node:assert/strict';
import test from 'node:test';
import {createMaryaDialogue} from '../audio/marya-dialogue.js';

test('Marya resumes the current line and supersedes it when the player advances', t=>{
  const page=new EventTarget(), dialog=new EventTarget(), clips=[];
  const previousAudio=Object.getOwnPropertyDescriptor(globalThis,'Audio');
  const previousDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
  class Clip {
    constructor(){this.starts=0;this.paused=true;this.currentTime=0;clips.push(this)}
    play(){this.starts++;this.paused=false;return Promise.resolve()}
    pause(){this.paused=true}
  }
  Object.defineProperty(globalThis,'Audio',{configurable:true,value:Clip});
  Object.defineProperty(globalThis,'document',{configurable:true,value:page});
  t.after(()=>{
    for(const [name,descriptor] of [['Audio',previousAudio],['document',previousDocument]]){
      if(descriptor)Object.defineProperty(globalThis,name,descriptor);
      else delete globalThis[name];
    }
  });
  const voice=createMaryaDialogue(dialog);
  voice.play('marya-cover');
  const battle=clips[0];battle.currentTime=1.2;
  voice.update(false);
  assert.ok(battle.paused);
  voice.update(true);voice.update(true);
  assert.equal(battle.starts,2);
  assert.equal(battle.currentTime,1.2);

  dialog.open=true;
  voice.play('marya-samples',true);
  assert.ok(battle.paused);
  const offer=clips[1];
  voice.update(false);
  assert.equal(offer.paused,false);
  page.hidden=true;page.dispatchEvent(new Event('visibilitychange'));
  assert.ok(offer.paused);
  page.hidden=false;voice.update(false);
  assert.equal(offer.paused,false);
  voice.play('marya-transmit',true);
  assert.ok(offer.paused);
  dialog.open=false;dialog.dispatchEvent(new Event('close'));
  assert.ok(clips[2].paused);
  voice.update(true);
  assert.equal(clips[2].starts,1);
});
