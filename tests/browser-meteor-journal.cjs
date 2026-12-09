const assert = require('node:assert/strict');
const {writeFileSync}=require('node:fs');
const {spawn} = require('node:child_process');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '..');
  const server = spawn('python3', ['-m','http.server','8377','--bind','127.0.0.1'], {cwd:root,stdio:'ignore'});
  let browser;
  try {
    browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    const page = await browser.newPage({viewport:{width:1100,height:720}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console',message=>{
      if(message.type()==='error' && message.text().includes('THREE.WebGLProgram'))errors.push(message.text());
    });
    page.on('response', res => { if(res.status() >= 400 && res.url().includes('/meteor/')) errors.push(res.url()) });
    await page.addInitScript(() => {
      requestAnimationFrame=()=>0; localStorage.setItem('kub.navigator.v1','27');
      window.dialogueClips=new Map();
      window.dropSounds=[];window.droneSounds=[];window.runeCasts=[];window.mistLandings=[];window.maryaCalls=[];window.flightClips=[];window.gliderClips=[];
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){
        const line=this.src.match(/\/(marya-(?:cover|victory|samples|transmit|depart|return))\.mp3$/);
        if(line)dialogueClips.set(line[1],this);
        if(this.src.endsWith('/resonance-three-waves.wav'))mistLandings.push(this);
        if(this.src.endsWith('/reward-drop.wav'))dropSounds.push(this);
        if(this.src.endsWith('/grabber-discharge.wav'))droneSounds.push(this);
        if(this.dataset.track==='marya-gravity-pulse.mp3')gliderClips.push(this);
        if(this.dataset.track==='horseshoe-flight.mp3')flightClips.push(this);
        if(this.dataset.track==='marya-crystal-call.mp3')maryaCalls.push({clip:this,age:battle().time,offset:this.currentTime});
        if(this.src.endsWith('/marya-rune-seal.wav'))runeCasts.push({clip:this,age:battle()?.time});
        return play.call(this);
      };
    });
    async function heard(name,finished=false){
      await page.waitForFunction(([name,finished])=>{
        const clip=dialogueClips.get('marya-'+name);
        return clip && clip.duration>1 && (finished?clip.ended:clip.currentTime>0);
      },[name,finished],{polling:50,timeout:20000});
    }
    await page.route('**/game.js*', route => route.fulfill({contentType:'text/javascript',
      body:readFileSync(path.join(root,'game.js'),'utf8')+`
        window.aimAtEmptyGround=()=>{
          player.position.set(stage.center,0,4);third=false;yaw=Math.PI;pitch=.4;advance(1);
        };
        window.aimAtPads=longThrow=>{
          if(longThrow){
            player.position.set(stage.center+6,0,2);third=false;yaw=Math.PI/2;pitch=0;advance(1);return;
          }
          player.position.set(stage.center-4,0,5.5);third=false;yaw=0;pitch=Math.atan2(1.5,4);advance(1);
        };
        window.fogState=()=>{
          const field=island.getObjectByName('player-script-field');
          const fog=field?.getObjectByName('resonance-boiling-fog');
          return {visible:!!fog?.visible && field.visible,texture:fog?.material.uniforms.billows.value.image?.width??0};
        };
        window.playerRestored=()=>!!order.playerRepaired && island.getObjectByName('restored-music-player').visible;
        window.litPads=()=>island.getObjectsByProperty('name','script-test-pad').filter(p=>p.material.color.getHex()===0xa9e7cd).length;
        window.approachContact=name=>{
          const p=island.getObjectByName(name).position;
          player.position.set(p.x,p.y,p.z+1.4);advance(1);
        };
        window.commissionBag=()=>bag.items().filter(i=>['weapon.marya-script','meteor-shard','weapon.resonant-script'].includes(i.id)).map(i=>i.id);
        window.aimAtReward=()=>{
          const cube=island.getObjectByName('resonance-pickup');
          const point=cube.position;
          player.position.set(point.x,2.4,point.z+1.35);
          third=false;yaw=0;pitch=Math.atan2(player.position.y+1.5-point.y,1.35);
          advance(1);return cube.visible;
        };
        window.equipSample=()=>{if(!bag.equip('battle','weapon','weapon.marya-script'))throw Error('missing sample');refreshStrike()};
        window.aimScriptAtRobot=()=>{
          freshFight();
          if(!panel.isBattle())panel.toggleMode();
          const p=islandForTest().getObjectByName('grabber-1').position;
          player.position.set(p.x,0,p.z+3);third=false;yaw=0;pitch=Math.atan2(1.5,3);advance(1);
        };
        window.returnFromMaster=()=>{player.position.set(returnGlow.position.x,0,returnGlow.position.z+.5)};
        window.forgeGate=()=>{
          goToIsland(stages.find(s=>s.locationId==='island.data-forge').index);
          forgeState.unlocked=true;
          player.position.set(forge.exit.x,0,forge.exit.z+1);
        };
        window.journalCue=()=>{
          const mark=island.getObjectByName('journal-quest-mark'),glint=island.getObjectByName('journal-sun-glint');
          return {mark:mark.visible,glint:glint.visible,x:glint.position.x};
        };
        window.walkToGuard=[];
        window.advance=(steps,drawWorld=true)=>{
          const draw=renderer.render;
          renderer.render=()=>{};
          try {
            for(let i=0;i<steps;i++){
              frame(last+40);
              const age=stage.defense?.time;
              if(age>=3.36 && age<=8.55){
                const p=island.getObjectByName('engineer').position,site=LOCATIONS[stage.index].meteor;
                walkToGuard.push([p.x-stage.center-site.x,p.z-site.z]);
              }
            }
          } finally { renderer.render=draw }
          if(drawWorld)renderer.render(scene,camera);
        };
        window.battle=()=>stage.defense;
        window.freshFight=()=>{
          const i=stage.index;
          stages[i]=createStage(i);goToIsland(i);
          stage.meteorJournal.finishedReading=true;
          advance(240,false);
        };
        window.disableRobot=i=>{
          closeIn(i);
          if(!meadowDefense.attack(false,10) || battle().robots[i].hp)throw Error('Robot survived: '+i);
          player.position.set(stage.center,0,11);
          advance(7,false);
        };
        window.approachPlastic=()=>{
          const drop=stage.defense.plasticDrops.find(d=>!d.collected);
          const mesh=islandForTest().children.find(m=>m.name==='meadow-plastic' && m.visible && m.position.x===drop.x && m.position.z===drop.z);
          third=false;player.position.set(drop.x,0,drop.z+2);
          yaw=0;pitch=Math.atan2(1.5-mesh.position.y-.24,2);advance(1);
        };
        window.tryPickup=()=>act(0);
        window.buildTool=id=>{
          if(id==='wood-axe')bag.add({id,quantity:1});
          if(!bag.equip('build','tool',id))throw Error('Failed to equip '+id);
        };
        window.faceEngineer=p=>{
          third=false;yaw=Math.atan2(player.position.x-p.x,player.position.z-p.z);pitch=0;advance(1,false);
        };
        window.turnFromEngineer=()=>{yaw+=Math.PI;advance(1,false)};
        window.gripperAngles=()=>island.getObjectByName('meadow-defense').children
          .filter(m=>m.name.startsWith('grabber-') && m.isGroup)
          .map(m=>m.getObjectByName('grabber-hook').rotation.z);
        window.islandForTest=()=>island.getObjectByName('meadow-defense');
        window.visibleBeams=()=>island.getObjectByName('meadow-defense').children.some(m=>m.name==='shield-beam' && m.visible);
        window.placeLaneCover=()=>{
          const p=island.getObjectByName('grabber-1').position;
          return box(p.x-1.75,1.15,p.z,.42,2.2,1.05,0x444444,true);
        };
        window.sidestepPlayer=()=>{
          const p=island.getObjectByName('grabber-1').position;
          player.position.set(p.x,0,p.z+3.6);advance(1,false);
        };
        window.westOfRobot=distance=>{
          const p=island.getObjectByName('grabber-1').position;
          player.position.set(p.x-distance,0,p.z);
          advance(1,false);
          return battle().robots[0].alert;
        };
        window.closeIn=(i,distance=.68)=>{
          const p=island.getObjectByName('grabber-'+(i+1)).position;
          player.position.set(p.x,0,p.z+distance);yaw=player.rotation.y=0;pitch=0;
        };
        window.aimStaff=i=>{
          const drone=island.getObjectByName('grabber-'+(i+1));
          player.position.set(drone.position.x,0,drone.position.z+2.1);
          third=false;yaw=0;pitch=Math.atan2(1.5-drone.position.y,2.1);
          advance(1);
        };
        window.arm=id=>{
          if(id)bag.add({id,quantity:1});
          bag.equip('battle','weapon',id);refreshStrike();
        };
        window.viewBattle=()=>{
          player.position.set(stage.center+4,0,6);yaw=.22;pitch=-.05;third=false;
          advance(1);
        };
        window.photo=(subject='arena')=>{
          const shot=camera.clone(),m=island.getObjectByName('grabber-2');
          if(subject==='engineer'){
            const pilot=island.getObjectByName('engineer');
            shot.position.copy(pilot.position).add(new THREE.Vector3(1.2,1.48,1.8).applyAxisAngle(new THREE.Vector3(0,1,0),pilot.rotation.y));
            shot.lookAt(pilot.position.x,pilot.position.y+1.04,pilot.position.z);
          }else if(subject==='capture'){
            const field=island.getObjectByName('memory-field');
            const focus=field.localToWorld(new THREE.Vector3(0,.38,1));
            const caught=battle().robots.findIndex(robot=>robot.until>battle().time);
            const robot=island.getObjectByName('grabber-'+(caught+1));
            shot.position.copy(focus).add(new THREE.Vector3(1.05,2.35,3.65).applyAxisAngle(new THREE.Vector3(0,1,0),robot.rotation.y));
            shot.lookAt(focus);
          }else if(subject==='robot' || subject==='robot-front'){
            const offset=subject==='robot'?new THREE.Vector3(1.4,.39,2):new THREE.Vector3(0,.05,2.45);
            shot.position.copy(m.position).add(offset.applyAxisAngle(new THREE.Vector3(0,1,0),m.rotation.y));shot.lookAt(m.position);
          }
          else {shot.position.set(stage.center+9,4.3,6.1);shot.lookAt(stage.center+2.4,1.3,-2)}
          renderer.render(scene,shot);
          return renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1];
        };
        window.frameCosts=()=>{
          // Same camera, resolution, world and combat pose. Synchronize the GPU for every sample.
          const gl=renderer.getContext(), px=new Uint8Array(4), group=island.getObjectByName('meadow-defense');
          const info=gl.getExtension('WEBGL_debug_renderer_info'),rendererName=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'unknown';
          const realDefense=meadowDefense, result={idle:[],battle:[]};
          const time=stage.defense.time;
          try{
            for(let pass=0;pass<8;pass++)for(const enabled of (pass%2?[true,false]:[false,true])){
              group.visible=enabled;meadowDefense=enabled?realDefense:null;
              for(let i=0;i<5;i++){
                const start=performance.now();
                frame(last); // Fixed instant retains the simultaneous laser and immobilisation effect.
                gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
                if(pass && i)result[enabled?'battle':'idle'].push(performance.now()-start);
              }
            }
          }finally{group.visible=true;meadowDefense=realDefense}
          return {rendererName,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,time,
            ...Object.fromEntries(Object.entries(result).map(([k,v])=>{v.sort((a,b)=>a-b);return [k,{n:v.length,median:v[v.length>>1],p95:v[Math.ceil(v.length*.95)-1]}]}))};
        };
        window.drawNextFrame=()=>frame(last+40);
        window.fractureView=()=>meteorJournal.inspectionView(camera.aspect)?.name;
        window.fractureArc=()=>island.getObjectByName('sample-fracture-arc');
        window.journalState=()=>stage.meteorJournal;
        window.observation=()=>({pos:player.position.toArray(),yaw,stage:stage.locationId,modals:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),hidden:document.querySelector('#field-action').hidden});
      `}));
    await page.goto('http://127.0.0.1:8377/game.html');
    await page.locator('#play').click();
    async function enterMeadow() {
      await page.evaluate(()=>forgeGate());
      await page.keyboard.press('KeyE');
      await page.evaluate(()=>advance(1));
    }
    async function walk(key,steps) {
      await page.keyboard.down(key);
      await page.evaluate(n=>advance(n),steps);
      await page.keyboard.up(key);
    }
    const dialog = page.locator('#meteor-journal');
    const prompt = page.locator('#field-action');
    const action = page.locator('#quest-action');
    async function plate(name) {
      await page.waitForFunction(id=>{
        const dialog=document.querySelector('#meteor-journal'), image=dialog.querySelector('.mj-art');
        return dialog.open && dialog.dataset.page===id && image.complete && image.naturalWidth>0;
      },name,{polling:50});
    }
    await enterMeadow();
    assert.ok(await prompt.isHidden());
    const sweeps=await page.evaluate(()=>{
      const passes=[];let showing=false;
      for(let i=0;i<200;i++){
        advance(1,false);
        const cue=journalCue();
        if(!cue.mark)throw Error('Unread journal lost its marker');
        if(cue.glint){
          if(!showing)passes.push([]);
          passes.at(-1).push(cue.x);
        }
        showing=cue.glint;
      }
      return passes;
    });
    assert.equal(sweeps.length,2);
    assert.ok(sweeps.every(pass=>pass.at(-1)-pass[0]>.25));
    const trace=await page.evaluate(()=>{
      let seen=false,grew=false,previous=0;
      for(let i=0;i<138;i++){
        advance(1,false);const arc=fractureArc();
        if(arc.visible){seen=true;grew ||= previous>0 && arc.geometry.drawRange.count>previous;previous=arc.geometry.drawRange.count}
      }
      return {seen,grew,ended:!fractureArc().visible};
    });
    assert.deepEqual(trace,{seen:true,grew:true,ended:true});
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.ok(await page.evaluate(()=>{
      for(let i=0;i<130;i++){advance(1,false);if(!journalCue().mark || journalCue().glint || fractureArc().visible)return false}
      return true;
    }));
    await page.emulateMedia({reducedMotion:'no-preference'});
    await walk('KeyD',11);
    await walk('KeyW',77);
    assert.match(await prompt.innerText(),/Осмотреть скол/);
    await page.keyboard.press('KeyE');
    assert.ok(await dialog.isHidden());
    assert.match(await page.locator('#message').innerText(),/три зарубки/);
    assert.equal(await page.evaluate(()=>fractureView()),'sample-inspection-view');
    await page.evaluate(()=>drawNextFrame());
    assert.ok(await prompt.isHidden());
    if(process.env.FRACTURE_SHOT)await page.screenshot({path:process.env.FRACTURE_SHOT});
    await page.evaluate(()=>advance(44,false));
    assert.equal(await page.evaluate(()=>fractureView()),undefined);
    assert.match(await action.innerText(),/у входа в палатку/);
    await page.keyboard.press('KeyE');
    assert.ok(await dialog.isHidden());
    await walk('KeyS',13);
    await walk('KeyA',64);
    assert.match(await prompt.innerText(),/Прочитать дневник/);
    await page.keyboard.press('KeyE');
    const lock=dialog.locator('.jl-panel'),sockets=lock.locator('[data-slot]');
    const check=lock.getByRole('button',{name:'Проверить код'});
    const status=lock.getByRole('status');
    assert.ok(await lock.isVisible());
    assert.equal(await page.evaluate(()=>journalState().opened),undefined);
    await check.click();
    assert.match(await status.innerText(),/Заполни все/);
    async function dragBit(from,to){
      const start=await from.boundingBox(),end=await to.boundingBox();
      await page.mouse.move(start.x+start.width/2,start.y+start.height/2);
      await page.mouse.down();await page.mouse.move(end.x+end.width/2,end.y+end.height/2,{steps:8});
      assert.equal(await lock.locator('.jl-ghost').count(),1);
      await page.mouse.up();
    }
    await dragBit(lock.locator('[data-bit="1"]'),sockets.nth(1));
    assert.equal(await sockets.nth(1).innerText(),'1');
    await lock.locator('.jl-close').click();await page.evaluate(()=>advance(1));
    await prompt.click();
    assert.equal(await sockets.nth(1).innerText(),'1','partial combination survives closing');
    await sockets.first().click();await page.keyboard.press('0');
    for(let i=2;i<10;i++)await lock.locator('[data-bit="0"]').click();
    for(let attempt=0;attempt<3;attempt++){
      await check.click();
      assert.match(await status.innerText(),/Получилось 256/);
      assert.equal(await page.evaluate(()=>battle().phase),'quiet');
    }
    await page.setViewportSize({width:390,height:844});
    assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
    await dragBit(sockets.nth(1),sockets.first());
    assert.equal(await sockets.nth(1).innerText(),'0');
    assert.equal(await sockets.first().innerText(),'1');
    await page.setViewportSize({width:1100,height:720});
    await check.click();
    await plate('fall');
    await page.evaluate(()=>advance(1,false));
    assert.equal(await page.evaluate(()=>journalCue().mark),false);
    assert.ok(await dialog.locator('.mj-prev').isDisabled());
    await page.keyboard.press('ArrowRight');
    await plate('sample');
    const zoom = dialog.locator('input[type=range]');
    await zoom.focus();
    await page.keyboard.press('End');
    assert.equal(await dialog.locator('output').innerText(),'5×');
    await dialog.getByRole('button',{name:/Повернуть/}).click();
    assert.ok((await page.evaluate(()=>journalState())).turned);
    if(process.env.JOURNAL_SCREENSHOT) await dialog.screenshot({path:process.env.JOURNAL_SCREENSHOT});
    await dialog.locator('.mj-next').click();
    await plate('substrate');
    await dialog.getByText('Подать тепло',{exact:true}).click();
    assert.match(await dialog.getByRole('status').innerText(),/большей площади/);
    await dialog.getByText('Повторить опыт',{exact:true}).click();
    await dialog.locator('.mj-next').click();
    await plate('case');
    assert.match(await dialog.locator('blockquote').innerText(),/вызову подмогу/);
    assert.ok(await dialog.locator('.mj-order').isHidden());
    await dialog.getByRole('button',{name:/Осмотреть крышку/}).click();
    assert.ok(await dialog.locator('.mj-order').isVisible());
    assert.match(await dialog.locator('.mj-order').innerText(),/в обычную продажу/);
    assert.match(await dialog.locator('.mj-finding').innerText(),/команды издалека/);
    assert.equal((await page.evaluate(()=>battle())).phase,'quiet');
    await page.keyboard.press('Escape');
    const bubble=page.locator('.marya-call');
    const entry=await page.evaluate(()=>{
      advance(1,false);
      const group=islandForTest(),carrier=group.getObjectByName('horseshoe-carrier');
      const squad=Array.from({length:5},(_,i)=>group.getObjectByName('grabber-'+(i+1)));
      const loaded=[],released=[],settled=[],poses=[];
      const platform=group.getObjectByName('marya-lift'),pilot=group.getObjectByName('engineer');
      const upper=group.getObjectByName('marya-upper-ring'),lower=group.getObjectByName('marya-platform-ring');
      const liftHeights=[];
      let earlyShot=false, steps=0, penetration=0;
      const feet=pilot.children.filter(child=>child.children.some(part=>part.name==='marya-boot')).flatMap(leg=>leg.children);
      const vertex=pilot.position.clone();
      while(battle().time<6.48 && steps++<220){
        advance(1,false);
        if(battle().time<4.5){
          const other=group.getObjectByName('expedition-plane');
          if(other.position.x-carrier.position.x<20)throw new Error('Landing zones overlap');
        }
        if(battle().time>1 && battle().time<3.36){
          const deck=platform.getWorldPosition(platform.position.clone());
          if(Math.abs(deck.y+.13-pilot.position.y)>.001 || Math.hypot(deck.x-pilot.position.x,deck.z-pilot.position.z)>.001)
            throw new Error('Engineer detached from the descending platform');
          liftHeights.push(deck.y);
        }
        if(battle().time>=3.36 && battle().time<4.55){
          const deck=platform.getWorldPosition(platform.position.clone());
          pilot.updateWorldMatrix(true,true);
          for(const boot of feet){
            const positions=boot.geometry.attributes.position;
            for(let j=0;j<positions.count;j++){
              vertex.fromBufferAttribute(positions,j).applyMatrix4(boot.matrixWorld);
              const r=Math.hypot(vertex.x-deck.x,vertex.z-deck.z);
              if(r<1.05)penetration=Math.max(penetration,deck.y+(r<.84?.05:.065)-vertex.y);
            }
          }
        }
        if(battle().time>4.55 && battle().time<5.5){
          const deck=platform.getWorldPosition(platform.position.clone());
          if(Math.hypot(deck.x-pilot.position.x,deck.z-pilot.position.z)<1.25)
            throw new Error('Lift retracts before engineer clears the rim');
        }
        squad.forEach((body,i)=>{
          if(!body.visible)return;
          const gap=carrier.position.y-body.position.y;
          if(!loaded[i]){
            const local=carrier.worldToLocal(body.getWorldPosition(body.position.clone()));
            loaded[i]={time:battle().time,x:local.x,y:local.y,z:local.z};
          }
          if(!released[i] && gap>.65)released[i]=battle().time;
          if(!settled[i] && body.position.y<1.35)settled[i]=battle().time;
        });
        if(squad[0].visible && !settled[0])poses.push(squad[0].getObjectByName('grabber-hook').rotation.z);
        earlyShot ||= visibleBeams();
      }
      return {feet:feet.length,penetration,liftHeights,opposed:upper.rotation.y*lower.rotation.y<0,loaded,released,settled,poses,earlyShot,scale:carrier.scale.toArray(),phase:battle().phase};
    });
    assert.equal(entry.phase,'arrival');
    assert.equal(await page.evaluate(()=>journalCue().mark || journalCue().glint),false);
    assert.equal(entry.feet,2);
    assert.ok(entry.penetration<.001,'sole inside lift: '+entry.penetration);
    assert.ok(entry.opposed && entry.liftHeights.length>50);
    assert.ok(entry.liftHeights[0]>4 && entry.liftHeights.at(-1)<.11);
    assert.ok(entry.liftHeights.every((y,i,all)=>!i || y<=all[i-1]));
    assert.deepEqual(entry.scale,[1.25,1.25,1.25]);
    assert.equal(entry.loaded.length,5);
    assert.equal(entry.settled.length,5);
    for(let i=0;i<5;i++){
      const start=entry.loaded[i];
      assert.ok(Math.abs(start.x)<.02 && start.y>-.25 && Math.abs(start.z+1)<.03,'robot emerges inside the bay');
      assert.ok(start.time<entry.released[i] && entry.released[i]<entry.settled[i]);
      if(i)assert.ok(entry.released[i]-entry.released[i-1]>.65,'distinct successive drops');
    }
    assert.ok(Math.max(...entry.poses)-Math.min(...entry.poses)>.5,'claws unfold as the drone clears the bay');
    assert.equal(entry.earlyShot,false);
    assert.equal(await page.evaluate(()=>flightClips.length),1);
    assert.equal(await page.evaluate(()=>gliderClips.length),1);
    assert.ok(await page.evaluate(()=>Math.abs(gliderClips[0].duration-8)<.05));
    await page.waitForFunction(()=>flightClips[0].duration>8.7,null,{polling:50});
    await page.evaluate(()=>advance(19));
    const callTime=await page.evaluate(()=>maryaCalls[0].age);
    assert.ok(callTime>=3 && callTime<3.041);
    await page.evaluate(()=>{
      const pilot=islandForTest().getObjectByName('engineer');
      window.faceEngineer(pilot.position);
    });
    assert.equal(await bubble.innerText(),'Роботы идут к кристаллу! Помогите мне их сдержать!');
    assert.ok(await bubble.isVisible());
    await page.waitForFunction(()=>maryaCalls[0].clip.ended,null,{polling:50});
    assert.ok(Math.abs(await page.evaluate(()=>maryaCalls[0].clip.duration)-3.12)<.1);
    if(process.env.MARYA_CALL_SHOT)await page.screenshot({path:process.env.MARYA_CALL_SHOT});
    await page.evaluate(()=>turnFromEngineer());
    assert.ok(await bubble.isHidden());
    await page.evaluate(()=>turnFromEngineer());
    assert.ok(await bubble.isVisible());
    await page.evaluate(()=>{for(let i=0;i<80 && battle().phase==='arrival';i++)advance(1,false)});
    assert.match(await action.innerText(),/Помоги Марье отключить пять роботов ТК-501/);
    assert.deepEqual((await page.evaluate(()=>battle())).robots.map(r=>r.hp),Array(5).fill(10));
    const route=await page.evaluate(()=>walkToGuard);
    assert.ok(route.length>120 && route.every(([x,z])=>x>7.1 && Math.hypot(x,z)>8),
      'the entire walk stays on the east flank, clear of the central arena');
    assert.ok(route.every(([x,z],i)=>!i || Math.hypot(x-route[i-1][0],z-route[i-1][1])<.16),
      'no jump from the lift to the guard position');
    const [guardX,guardZ]=route.at(-1);
    assert.ok(Math.abs(Math.hypot(guardX-7.2,guardZ-5.7)-1)<.001 &&
      Math.abs(Math.hypot(guardX,guardZ)-Math.hypot(7.2,5.7)-1)<.001,
      'guard position is one cell directly outward from the previous mark');
    if(process.env.DEFENSE_SHOT){
      for(const view of ['robot','robot-front'])
        writeFileSync(process.env.DEFENSE_SHOT+'-'+view+'.jpg',Buffer.from(await page.evaluate(v=>photo(v),view),'base64'));
    }
    const volley=await page.evaluate(()=>{
      const group=islandForTest(), beams=group.children.filter(o=>o.name==='shield-beam');
      const chassis=Array.from({length:5},(_,i)=>group.getObjectByName('grabber-'+(i+1)).getObjectByName('grabber-chassis'));
      viewBattle();
      const shooters=new Set();
      const impacts=group.children.filter(o=>o.name==='grabber-impact');
      let flashes=0,matched=true,endpoints=true,maxForward=0,maxKick=0;
      for(let i=0;i<147;i++){
        const visible=beams.map(o=>o.visible), heard=droneSounds.length;
        advance(1,false);
        const starts=beams.filter((o,j)=>o.visible && !visible[j]).length;
        beams.forEach((beam,j)=>{
          if(!beam.visible)return;
          shooters.add(j);
          const point=(object,y,z)=>object.localToWorld(object.position.clone().set(0,y,z));
          endpoints &&= impacts[j].visible &&
            point(beam,-.5,0).distanceTo(point(chassis[j].getObjectByName('grabber-lens'),0,.024))<.001 &&
            point(beam,.5,0).distanceTo(point(impacts[j],0,0))<.001;
        });
        flashes+=starts;matched &&= droneSounds.length-heard===starts;
        for(const part of chassis){maxForward=Math.max(maxForward,part.position.z);maxKick=Math.min(maxKick,part.position.z)}
      }
      return {flashes,matched,endpoints,maxForward,maxKick,shooters:shooters.size,voices:new Set(droneSounds).size};
    });
    assert.ok(volley.matched && volley.flashes>=5,'one sound per beam onset');
    assert.equal(await page.evaluate(()=>islandForTest().getObjectByName('horseshoe-carrier').visible),false);
    assert.ok(volley.endpoints,'each rendered segment joins the live lens and the contact flash');
    assert.ok(volley.shooters>=3,'multiple open firing lanes');
    assert.equal(volley.voices,volley.shooters,'one independent voice per firing robot');
    assert.ok(volley.maxForward>.04 && volley.maxKick<-.09,'wind-up and recoil');
    await page.waitForFunction(()=>droneSounds.every(clip=>clip.ended),null,{polling:50,timeout:16000});
    await heard('cover');
    const grips=await page.evaluate(()=>gripperAngles());
    assert.equal(grips.length,5);
    assert.ok(Math.max(...grips)-Math.min(...grips)>.10,'each drone braces its hooks on its own firing cadence');
    assert.equal(await page.evaluate(()=>runeCasts.length),0);
    const samples=await page.evaluate(()=>{
      for(let i=0;i<120 && !battle().pulse;i++)advance(1,false);
      const path=[],orb=islandForTest().getObjectByName('memory-core');
      for(let i=0;i<25 && orb.visible;i++){
        path.push({t:battle().time-battle().pulse.time,p:orb.position.toArray(),bound:battle().robots.some(r=>r.until>battle().time)});
        advance(1,false);
      }
      return path;
    });
    assert.ok(samples.length>=17 && samples.every(s=>!s.bound),'targets remain mobile throughout flight');
    const cast=await page.evaluate(()=>battle());
    assert.deepEqual(await page.evaluate(()=>runeCasts.map(s=>s.age)),[cast.pulse.time],'one rune seal at launch, none at landing');
    await page.waitForFunction(()=>runeCasts[0].clip.ended,null,{polling:50,timeout:8000});
    assert.ok(await page.evaluate(()=>Math.abs(runeCasts[0].clip.duration-1.12)<.01),'selected audio decoded and played to completion');
    for(const {t,p} of samples){
      const u=t/.72,origin=cast.pulse.origin;
      assert.ok(Math.abs(p[0]-origin.x*(1-u))<1e-6);
      assert.ok(Math.abs(p[1]-(origin.y*(1-u)+.255*u+4*Math.max(1.1,.25*Math.hypot(origin.x,1-origin.z))*u*(1-u)))<1e-6,'parabolic height in the actual scene');
      assert.ok(Math.abs(p[2]-(origin.z+(1-origin.z)*u))<1e-6,'constant horizontal velocity');
    }
    assert.ok(cast.pulse.landed && cast.robots.some(r=>r.until>cast.time),'impact catches a drone');
    assert.ok(Math.abs(cast.nextPulse-cast.pulse.time-10)<.05);
    assert.ok(cast.robots.filter(r=>r.until).every(r=>Math.abs(r.until-cast.pulse.time-.72-5)<.00001));
    const mask=await page.evaluate(()=>{
      const field=islandForTest().getObjectByName('memory-field');
      return battle().robots.map((_,i)=>{
        const robot=islandForTest().getObjectByName('grabber-'+(i+1));
        const p=field.worldToLocal(robot.getWorldPosition(robot.position.clone()));
        return Math.abs(p.x)<=1.5 && p.z>=0 && p.z<=2;
      });
    });
    assert.deepEqual(cast.robots.map(r=>r.until>cast.time),mask,'only robots in the six addressed cells are locked');
    const weaponTip=await page.locator('.tip').innerText();
    assert.match(weaponTip,/Тип оружия Марьи — Скрипт/);
    assert.match(weaponTip,/по параболе и действует по площади/);
    assert.match(weaponTip,/Эффект «Магнитный захват»/);
    assert.match(weaponTip,/блокирует команды движения во всех шести ячейках/);
    if(process.env.DEFENSE_BENCH || process.env.DEFENSE_SHOT){
      const overlap=await page.evaluate(()=>{
        for(let i=0;i<19;i++){
          if(visibleBeams())return true;
          advance(1);
        }
        return false;
      });
      assert.ok(overlap,'simultaneous shield interception and cast');
      if(process.env.DEFENSE_SHOT)writeFileSync(process.env.DEFENSE_SHOT+'-arena.jpg',Buffer.from(await page.evaluate(()=>photo()),'base64'));
      if(process.env.DEFENSE_BENCH)console.log('Frame sample',await page.evaluate(()=>frameCosts()));
    }
    const held=cast.robots.findIndex(r=>r.until);
    const clamps=()=>page.evaluate(()=>battle().robots.map((_,i)=>
      islandForTest().getObjectByName('grabber-'+(i+1)).getObjectsByProperty('name','magnetic-clamp')
        .filter(cuff=>cuff.visible).map(cuff=>cuff.children[0].position.z)));
    assert.deepEqual((await clamps()).map(jaws=>jaws.length),mask.map(hit=>hit?2:0));
    assert.deepEqual(await page.evaluate(()=>{
      const plates=islandForTest().getObjectByName('contact-plates');
      return [plates.visible,plates.count,plates.material.map.image?.naturalWidth];
    }),[true,6,512],'all six textured plates deployed at impact');
    const heldAngle=await page.evaluate(i=>gripperAngles()[i],held);
    await page.evaluate(()=>advance(50));
    assert.equal(await page.evaluate(i=>gripperAngles()[i],held),heldAngle);
    assert.equal((await page.evaluate(()=>battle())).robots[held].motion,cast.robots[held].motion);
    const footprints=await page.evaluate(()=>['contact-plates','contact-bases'].map(name=>{
      const mesh=islandForTest().getObjectByName(name);
      mesh.geometry.computeBoundingBox();
      const matrix=mesh.matrix.clone();
      return Array.from({length:mesh.count},(_,i)=>{
        mesh.getMatrixAt(i,matrix);
        const {min,max}=mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
        return [min.x,min.z,max.x,max.z];
      });
    }));
    const cells=[[-1.5,0,-.5,1],[-.5,0,.5,1],[.5,0,1.5,1],
                 [-1.5,1,-.5,2],[-.5,1,.5,2],[.5,1,1.5,2]];
    assert.deepEqual(footprints,[cells,cells],'deployed faces and bases fill six adjacent unit cells');
    assert.deepEqual((await clamps())[held],[0,0],'both wrist clamps are closed during the hold');
    if(process.env.DEFENSE_SHOT)writeFileSync(process.env.DEFENSE_SHOT+'-capture.jpg',Buffer.from(await page.evaluate(()=>photo('capture')),'base64'));
    await page.evaluate(()=>advance(130));
    assert.ok((await clamps()).every(jaws=>!jaws.length),'clamps removed on release');
    assert.equal(await page.evaluate(()=>islandForTest().getObjectByName('memory-field').visible),false);
    assert.ok((await page.evaluate(()=>battle())).robots[held].motion>cast.robots[held].motion);
    await page.evaluate(()=>closeIn(0));
    await page.keyboard.press('Digit1');
    assert.equal((await page.evaluate(()=>battle())).robots[0].hp,10);
    await page.keyboard.press('KeyL');
    await page.evaluate(()=>{arm('weapon.blocker');closeIn(0,2)});
    await page.keyboard.press('Digit1');await page.evaluate(()=>advance(22));
    assert.equal((await page.evaluate(()=>battle())).robots[0].hp,8);
    const soundsBeforeReturn=await page.evaluate(()=>runeCasts.length);
    await enterMeadow();
    assert.equal(await page.evaluate(()=>runeCasts.length),soundsBeforeReturn,'re-entry does not replay the cast');
    assert.equal((await page.evaluate(()=>battle())).robots[0].hp,8);
    await page.evaluate(()=>{arm('weapon.pulse-staff');aimStaff(4)});
    await page.keyboard.press('Digit1');await page.evaluate(()=>advance(52));
    assert.equal((await page.evaluate(()=>battle())).robots[4].hp,8);
    await page.evaluate(()=>{arm(null);closeIn(0)});
    for(let i=0;i<5;i++){
      for(let hit=0;hit<15 && await page.evaluate(i=>battle().robots[i].hp,i);hit++){
        await page.evaluate(i=>closeIn(i),i);await page.keyboard.press('Digit1');
        await page.evaluate(()=>advance(8,false));
      }
    }
    assert.equal((await page.evaluate(()=>battle())).phase,'won',JSON.stringify(await page.evaluate(()=>battle())));
    await heard('victory',true);
    assert.equal((await page.evaluate(()=>battle())).plasticDrops.length,3);
    assert.equal(await page.evaluate(()=>dropSounds.length),2,'one cue per robot that released plastic');
    await page.waitForFunction(()=>dropSounds[0]?.readyState>=2 && Math.abs(dropSounds[0].duration-.4)<.005,null,{polling:50});
    await page.evaluate(()=>approachPlastic());
    const collected=()=>page.evaluate(()=>battle().plasticDrops.filter(d=>d.collected).length);
    await page.keyboard.press('KeyE');
    await page.evaluate(()=>tryPickup());
    assert.equal(await collected(),0,'approach, E and combat cannot collect plastic');
    await page.keyboard.press('KeyL');
    for(const tool of [null,'wood-axe']){
      await page.evaluate(id=>{buildTool(id);tryPickup()},tool);
      assert.equal(await collected(),0);
    }
    await page.evaluate(()=>{buildTool('wand');tryPickup()});
    assert.equal(await collected(),1,'aimed wand collects exactly one block');
    await enterMeadow();
    assert.equal(await collected(),1);
    for(let i=1;i<3;i++){
      await page.evaluate(()=>{approachPlastic();tryPickup()});
      assert.equal(await collected(),i+1);
    }
    await page.keyboard.press('KeyB');
    const plasticCell=page.locator('#inventory-dialog [data-item="plastic"]');
    assert.match(await plasticCell.innerText(),/×3$/);
    assert.equal(await page.evaluate(()=>dropSounds.length),2,'returning and collecting do not replay the drop');
    assert.ok(await plasticCell.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth>0}));
    await page.keyboard.press('Escape');
    assert.match(await action.innerText(),/Поговори с Марьей/);
    let releaseHand;
    const handDownload=new Promise(resolve=>releaseHand=resolve);
    await page.route('**/marya-sample-hand.webp',async route=>{await handDownload;await route.continue()});
    await page.evaluate(()=>approachContact('engineer'));
    await page.keyboard.press('KeyE');
    const work=page.locator('#workshop-dialog');
    await heard('samples');
    const handoff=work.getByRole('img',{name:/Марья подносит осколок/});
    assert.ok(await handoff.isVisible());
    const vein=handoff.locator('.commission-vein');
    await work.locator('.commission-samples.sample-cue').waitFor();
    assert.ok(await page.evaluate(()=>dialogueClips.get('marya-samples').currentTime>=2.54));
    assert.equal(await vein.evaluate(el=>el.getAnimations().length),0,'the light waits for the delayed hand');
    releaseHand();
    await work.locator('.commission-samples.art-ready').waitFor();
    assert.equal(await vein.evaluate(el=>el.getAnimations().length),1,'the decoded scene plays the sweep once');
    await handoff.locator('image').evaluateAll(nodes=>Promise.all(nodes.map(node=>{
      const image=new Image();image.src=node.getAttribute('href');return image.decode();
    })));
    await work.getByRole('button',{name:'Принять Скрипт и осколок'}).click();
    await heard('transmit',true);
    assert.ok(await page.evaluate(()=>dialogueClips.get('marya-samples').paused));
    assert.deepEqual(await page.evaluate(()=>commissionBag()),['weapon.marya-script','meteor-shard']);
    await work.getByRole('button',{name:'Остаться на поляне'}).click();
    await page.keyboard.press('KeyB');
    const shardCell=page.locator('#inventory-dialog [data-item="meteor-shard"]');
    assert.ok(await shardCell.locator('img').evaluate(async img=>{await img.decode();return img.naturalHeight>=128}));
    await shardCell.click();
    assert.equal(await page.locator('.bag-item-preview').evaluate(img=>img.src),await shardCell.locator('img').evaluate(img=>img.src));
    await page.keyboard.press('Escape');
    await page.evaluate(()=>equipSample());
    await page.keyboard.press('KeyE');
    await heard('depart');
    await work.getByRole('button',{name:'Сесть на корабль'}).click();
    assert.ok(await page.evaluate(()=>dialogueClips.get('marya-depart').paused));
    assert.equal(await page.evaluate(()=>observation().stage),'island.meteor-meadow');
    assert.ok(await page.locator('#shuttle-flight').isVisible());
    await page.evaluate(()=>advance(110,false));
    await page.keyboard.press('KeyM');
    assert.ok(!await page.locator('#world-atlas').isVisible());
    await page.evaluate(()=>advance(165,false));
    assert.equal(await page.evaluate(()=>observation().stage),'island.master-x');
    assert.ok(await page.locator('#shuttle-flight').isVisible());
    await page.evaluate(()=>advance(150,false));
    assert.ok(!await page.locator('#shuttle-flight').isVisible());
    assert.deepEqual(await page.evaluate(()=>observation().pos),[300,0,5]);
    assert.equal(await page.evaluate(()=>mistLandings.length),0,'Marya does not play the crafted weapon landing');
    async function practice(hold,cells){
      await page.keyboard.press('KeyL');
      await page.evaluate(longThrow=>aimAtPads(longThrow),cells===9);
      await page.keyboard.press('Digit1');
      await page.evaluate(()=>advance(12,false));
      assert.equal(await page.evaluate(()=>litPads()),0,'the throw is still airborne');
      assert.equal(await page.evaluate(()=>mistLandings.length),0);
      await page.evaluate(()=>advance(8,false));
      assert.equal(await page.evaluate(()=>litPads()),cells,'every target in the field responds on landing');
      if(cells===9){
        await work.locator('.python-repair').waitFor();
        assert.equal(await page.evaluate(()=>playerRestored()),false);
        for(const ids of [['names','assign','input','int'],['if','gt','or','colon','print']]){
          for(const id of ids){
            await work.locator('[data-token="'+id+'"]').click();
            await work.locator('[data-slot="'+id+'"]').click();
          }
          await work.locator('.py-next').click();
        }
      }
      await page.evaluate(()=>advance(1));
      assert.equal(await page.evaluate(()=>fogState().visible),cells===9);
      assert.equal(await page.evaluate(()=>mistLandings.length),cells===9?1:0);
      if(cells===9){
        await page.waitForFunction(()=>fogState().texture>0,null,{polling:50});
        await page.waitForFunction(()=>mistLandings[0].ended,null,{polling:50,timeout:10000});
        assert.ok(await page.evaluate(()=>Math.abs(mistLandings[0].duration-2.56)<.01));
      }
      await page.evaluate(n=>advance(n,false),(hold-1)*25);
      assert.equal(await page.evaluate(()=>litPads()),cells);
      await page.evaluate(()=>advance(28,false));
      assert.equal(await page.evaluate(()=>litPads()),0);
      await page.keyboard.press('KeyL');
    }
    await practice(5,6);
    assert.equal(await page.evaluate(()=>playerRestored()),false);
    await page.evaluate(()=>approachContact('master-x'));
    await page.keyboard.press('KeyE');
    await work.getByRole('button',{name:'Передать образцы мастеру'}).click();
    assert.ok(!await work.isVisible());
    assert.deepEqual(await page.evaluate(()=>commissionBag()),[]);
    await page.evaluate(()=>advance(805,false));
    assert.ok(await page.evaluate(()=>aimAtReward()));
    await page.evaluate(()=>tryPickup());
    assert.deepEqual(await page.evaluate(()=>commissionBag()),['weapon.resonant-script']);
    await practice(7,9);
    assert.equal(await page.evaluate(()=>playerRestored()),true);
    assert.equal(await page.evaluate(()=>mistLandings.length),1,'one cue throughout the seven-second field');
    await page.evaluate(()=>advance(260,false));
    await page.keyboard.press('KeyL');
    await page.evaluate(()=>aimAtEmptyGround());
    await page.keyboard.press('Digit1');
    await page.evaluate(()=>advance(24,false));
    assert.equal(await page.evaluate(()=>litPads()),0);
    assert.equal(await page.evaluate(()=>mistLandings.length),2,'an empty field still makes its landing sound');
    await page.keyboard.press('KeyL');
    await page.evaluate(()=>returnFromMaster());await page.keyboard.press('KeyE');
    assert.equal(await page.evaluate(()=>observation().stage),'island.meteor-meadow');
    assert.match(await action.innerText(),/Марья остаётся на поляне/);
    await page.evaluate(()=>{advance(1);approachContact('engineer')});
    await page.keyboard.press('KeyE');
    await heard('return');
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>dialogueClips.get('marya-return').paused,null,{polling:50});
    if(process.env.DEFENSE_SHOT)writeFileSync(process.env.DEFENSE_SHOT+'-engineer.jpg',Buffer.from(await page.evaluate(()=>photo('engineer')),'base64'));
    await enterMeadow();
    assert.equal((await page.evaluate(()=>battle())).phase,'won');
    assert.equal(await bubble.count(),0);
    assert.equal(await page.evaluate(()=>maryaCalls.length),1);
    await walk('KeyW',64);
    await walk('KeyA',53);
    assert.match(await prompt.innerText(),/Прочитать дневник/,JSON.stringify(await page.evaluate(()=>observation())));
    await prompt.click();
    await plate('case');
    for(const viewport of [{width:390,height:844},{width:660,height:375}]){
      await page.setViewportSize(viewport);
      assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
      await dialog.locator('.mj-prev').click();
      await dialog.locator('.mj-next').click();
      await plate('case');
    }
    await dialog.locator('.mj-close').click();
    await page.setViewportSize({width:1100,height:720});
    await page.locator('#reset').click();
    await page.locator('#restart-confirm').click();
    assert.deepEqual(await page.evaluate(()=>journalState()),{inspected:false,read:false,page:0,zoom:2,turned:false});
    assert.equal((await page.evaluate(()=>battle())).phase,'quiet');
    assert.match(await action.innerText(),/Осмотри свежий скол/);
    await walk('KeyW',64);
    await walk('KeyA',53);
    await prompt.click();
    assert.ok(await lock.isVisible(),'restart relocks the diary');
    if(process.env.LOCK_SCREENSHOT)await dialog.screenshot({path:process.env.LOCK_SCREENSHOT});
    await sockets.first().focus();await page.keyboard.type('1000000000');await check.click();
    await plate('fall');
    assert.equal((await page.evaluate(()=>journalState())).inspected,false);
    assert.match(await dialog.locator('.mj-finding').innerText(),/трижды ударила зубилом/);
    await dialog.locator('.mj-close').click();
    await walk('KeyD',64);await walk('KeyW',13);
    await page.keyboard.press('KeyE');
    assert.match(await page.locator('#message').innerText(),/Марья взяла образец/);
    assert.equal(await page.evaluate(()=>battle().phase),'quiet');
    await walk('KeyS',13);await walk('KeyA',64);
    assert.equal(await page.evaluate(()=>fractureView()),undefined);
    await prompt.click();await plate('fall');
    for(let i=0;i<3;i++)await dialog.locator('.mj-next').click();
    await dialog.locator('.mj-close').click();await page.evaluate(()=>advance(2));
    assert.equal((await page.evaluate(()=>battle())).phase,'arrival');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.evaluate(()=>advance(68,false));
    const beforeReturn=await page.evaluate(()=>battle().time);
    await enterMeadow();
    const resumed=await page.evaluate(()=>{
      const carrier=islandForTest().getObjectByName('horseshoe-carrier');
      const visible=Array.from({length:5},(_,i)=>islandForTest().getObjectByName('grabber-'+(i+1)).visible);
      return {time:battle().time,roll:carrier.rotation.z,visible};
    });
    assert.ok(resumed.time>=beforeReturn && resumed.time<beforeReturn+.1);
    assert.equal(resumed.roll,0);
    await page.waitForFunction(()=>{advance(1,false);return flightClips.length>=3 && gliderClips.length>=3},null,{polling:50});
    const sound=await page.evaluate(()=>{
      advance(1,false);
      return {previousPaused:flightClips.at(-2).paused,clipTime:flightClips.at(-1).currentTime,sceneTime:battle().time};
    });
    assert.ok(sound.previousPaused && Math.abs(sound.clipTime-sound.sceneTime)<.25,JSON.stringify(sound));
    assert.ok(await page.evaluate(()=>gliderClips.at(-2).paused && Math.abs(gliderClips.at(-1).currentTime-battle().time)<.25));
    assert.deepEqual(resumed.visible,[true,true,true,false,false]);
    await page.evaluate(()=>advance(8));
    assert.equal(await page.evaluate(()=>maryaCalls.length),2);
    await page.evaluate(()=>advance(22,false));
    await page.evaluate(()=>forgeGate());
    assert.equal(await bubble.count(),0);
    assert.ok(await page.evaluate(()=>maryaCalls[1].clip.paused));
    // Re-enter while Marya is speaking, then once more during the subtitle-only tail.
    await enterMeadow();
    await page.waitForFunction(()=>{advance(1,false);return maryaCalls.length===3},null,{polling:50});
    // Sample both clocks at play(): media time continues during Playwright round trips.
    const spoken=await page.evaluate(()=>({age:maryaCalls[2].age,offset:maryaCalls[2].offset}));
    assert.ok(Math.abs(spoken.offset-(spoken.age-3))<.15);
    assert.equal(await bubble.count(),1);
    await page.evaluate(()=>{while(battle().time<6.8)advance(1,false)});
    await enterMeadow();
    await page.evaluate(()=>advance(3,false));
    assert.equal(await bubble.count(),1);
    assert.equal(await page.evaluate(()=>maryaCalls.length),3);
    await page.evaluate(()=>advance(32,false));
    assert.equal(await bubble.count(),0);
    const reaction=await page.evaluate(()=>{
      while(battle().phase==='arrival')advance(1,false);
      const robot=islandForTest().getObjectByName('grabber-1');
      const beam=islandForTest().children.find(o=>o.name==='shield-beam');
      const squad=Array.from({length:5},(_,i)=>islandForTest().getObjectByName('grabber-'+(i+1)).position);
      const spacing=Math.min(...squad.flatMap((p,i)=>squad.slice(i+1).map(q=>p.distanceTo(q))));
      const entered=westOfRobot(3.8);
      // Change bearing between discharges. Facing should track on the very next frame.
      sidestepPlayer();
      const tracking=Math.abs(robot.rotation.y)<.06;
      const kept=westOfRobot(5);
      placeLaneCover();
      const startZ=robot.position.z;
      let early=false,aimed=false;
      for(let i=0;i<155;i++){
        advance(1,false);
        if(beam.visible){
          if(Math.abs(robot.position.z-startZ)<.4)early=true;
          else aimed=true;
        }
      }
      return {entered,kept,tracking,spaced:spacing>=3,early,aimed,left:westOfRobot(6.5),neutral:westOfRobot(5)};
    });
    assert.deepEqual(reaction,{entered:true,kept:true,tracking:true,spaced:true,early:false,aimed:true,left:false,neutral:false});
    for(const order of ['front-first','flanks-first']){
      const result=await page.evaluate(order=>{
        freshFight();
        const squad=battle().robots,scene=islandForTest(),pilot=scene.getObjectByName('engineer');
        const field=scene.getObjectByName('memory-field'),orb=scene.getObjectByName('memory-core');
        const position=i=>scene.getObjectByName('grabber-'+(i+1)).position;
        const range=i=>Math.hypot(position(i).x-pilot.position.x,position(i).z-pilot.position.z);
        const living=()=>squad.map((_,i)=>i).filter(i=>squad[i].hp).sort((a,b)=>range(a)-range(b));
        if(order==='flanks-first'){disableRobot(living().at(-1));disableRobot(living()[0])}
        const shots=[];
        for(let number=1;number<=5;number++){
          if(number===5)while(living().length>1)disableRobot(living()[0]);
          const previous=battle().pulse?.time;
          for(let i=0;i<260 && battle().pulse?.time===previous;i++)advance(1,false);
          const pulse=battle().pulse;
          if(pulse?.number!==number)throw Error('Missing cast '+number);
          const sorted=living(),target=number===4?sorted.at(-1):sorted[0];
          const aim=field.localToWorld(orb.position.clone().set(0,0,1));
          const error=Math.hypot(aim.x-position(target).x,aim.z-position(target).z);
          const launch=orb.getWorldPosition(orb.position.clone());
          const handDistance=Math.hypot(launch.x-pilot.position.x,launch.z-pilot.position.z);
          const interrupted=number===1 && order==='front-first';
          if(interrupted)disableRobot(target);
          advance(19,false);
          const locks=squad.map((r,i)=>r.hp>0 && r.until>battle().time?i:-1).filter(i=>i>=0);
          const centre=field.localToWorld(aim.clone().set(0,0,1));
          shots.push({error,handDistance,range:range(target),hit:locks.includes(target),interrupted,
            drift:aim.distanceTo(centre),
            locks:locks.length,alive:sorted.length});
        }
        disableRobot(living()[0]);
        const sounds=runeCasts.length;
        advance(260,false);
        return {shots,won:battle().phase==='won' && sounds===runeCasts.length};
      },order);
      for(const shot of result.shots){
        assert.ok(shot.error<1e-6 && shot.drift<1e-6,JSON.stringify(shot));
        assert.ok(shot.handDistance<1.2,'the core leaves Marya even for a distant target');
        assert.equal(shot.hit,!shot.interrupted,JSON.stringify(shot));
        if(shot.interrupted)assert.equal(shot.locks,0,'a cast already in flight stays on its ground target');
      }
      assert.ok(result.shots[3].alive>1 && result.shots[3].range>5,'the fourth cast reaches the distant flank');
      assert.equal(result.shots[4].alive,1);
      assert.ok(result.won,'victory stops further throws');
    }
    await page.evaluate(()=>aimScriptAtRobot());
    await page.keyboard.press('Digit1');
    const hit=await page.evaluate(()=>{advance(20,false);return {hp:battle().robots[0].hp,hold:battle().robots[0].until-battle().time}});
    assert.equal(await page.evaluate(()=>mistLandings.length),3,'a live robot receives one landing cue');
    assert.equal(hit.hp,9,'the crafted script damages a live target once on impact');
    assert.ok(hit.hold>6.8 && hit.hold<=7,'resonance binds a live robot for seven seconds');
    const lockState=()=>page.evaluate(()=>{
      const body=islandForTest().getObjectByName('grabber-1');
      const mark=body.getObjectByName('resonance-cross-lock');
      return {lock:mark?.visible,cuffs:body.getObjectsByProperty('name','magnetic-clamp').filter(c=>c.visible).length};
    });
    await page.evaluate(()=>advance(6));
    assert.deepEqual(await lockState(),{lock:true,cuffs:0});
    await page.evaluate(()=>{battle().nextPulse=battle().time+30;advance(185)});
    assert.deepEqual(await lockState(),{lock:false,cuffs:0});
    assert.deepEqual(errors,[]);
    console.log('PASS forge portal, walking to the chip, all journal pages, lens, thermal experiment, airborne arrival, tank pulse, player combat, re-entry, narrow viewports and island restart.');
  } finally { await browser?.close();server.kill(); }
})().catch(error=>{console.error(error);process.exitCode=1});
