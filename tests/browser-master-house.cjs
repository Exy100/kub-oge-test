const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

(async()=>{
  const root=path.resolve(__dirname,'..'),port=8398;
  const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  let browser;
  try{
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',res=>{if(res.status()>=400)errors.push(res.url())});
    await page.addInitScript(()=>{
      requestAnimationFrame=()=>0;
      localStorage.setItem('kub.navigator.v1','27');
      window.remarks=[];window.masterClips=[];
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){
        if(this.src.endsWith('/master-assembly.mp3'))masterClips.push(this);
        if(this.src.endsWith('/navigator-house.mp3'))remarks.push(this);
        return play.call(this);
      };
    });
    await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',
      body:readFileSync(path.join(root,'game.js'),'utf8')+`
        window.houseTest={
          enter:()=>goToIsland(masterIndex,''),
          leave:()=>goToIsland(0,''),
          forest(){
            const treeParts=island.children.filter(mesh=>mesh.userData.treeKey);
            const clearing=new THREE.Box3(new THREE.Vector3(stage.center-4,0,-7.8),new THREE.Vector3(stage.center+4.8,8,3));
            const brush=island.getObjectByName('forest-undergrowth');
            return {
              trunks:new Set(trunks.map(mesh=>mesh.userData.treeKey)).size,
              oaks:trunks.filter(mesh=>mesh.userData.objectId==='tree.field-oak').length,
              clear:treeParts.every(mesh=>!clearing.intersectsBox(new THREE.Box3().setFromObject(mesh,true))),
              shrubs:brush.isInstancedMesh && brush.count>0 && !solids.includes(brush),
            };
          },
          exposedTreads(){
            island.updateMatrixWorld(true);
            const steps=solids.filter(mesh=>mesh.userData.stair);
            const direction=new THREE.Vector3(0,-1,0);
            const ray=new THREE.Raycaster();
            return steps.map(step=>{
              const rearEdge=step.position.z-step.scale.z/2;
              const top=step.position.y+step.scale.y/2;
              return [-.59,.59].every(offset=>{
                ray.set(new THREE.Vector3(step.position.x+offset,top+.10,rearEdge+.002),direction);
                return ray.intersectObjects(island.children,false)[0]?.object===step;
              });
            });
          },
          location:()=>stage.locationId,
          padHit(resonant,edgeOnly){
            return masterStation.scriptHit(p=>!edgeOnly || p.x===stage.center-5,7,1,resonant);
          },
          captive(){
            const bug=island.getObjectByName('captive-orange-bug'),speaker=island.getObjectByName('restored-music-player');
            const bounds=new THREE.Box3().setFromObject(bug,true);
            return {inside:bounds.min.x>=stage.center-5.44 && bounds.max.x<=stage.center-2.56 &&
                bounds.min.z>=.56 && bounds.max.z<=3.44,bug:bug.visible,speaker:speaker.visible,
              field:island.getObjectByName('capture-perimeter').visible,angle:speaker.getObjectByName('speaker-light-ring').rotation.z};
          },
          minerals:()=>['rgb1','rgb2'].map(id=>{
            const material=island.getObjectByName('player-reward-'+id).material;
            return [material.defines.COBALT===1,material.uniforms.phase.value];
          }),
          wallet:()=>[playerAccount.coins,bag.items().find(item=>item.id==='rgb-block')?.quantity??0],
          pickup(id,tool){
            const mesh=island.getObjectByName('player-reward-'+id);
            if(!mesh?.visible)return false;
            player.position.copy(mesh.position);player.position.z+=1.5;player.position.y=0;
            camera.position.copy(player.position);camera.position.y+=1.5;
            camera.lookAt(mesh.position);camera.updateMatrixWorld();island.updateMatrixWorld();
            const r=new THREE.Raycaster();r.setFromCamera(new THREE.Vector2(),camera);
            return masterStation.collect(r,tool,solids);
          },
          samples(){order.received=true},
          sceneTime:()=>order.workTime,
          pause:()=>masterStation.tick(false,1),
          timer:()=>island.getObjectByName('assembly-countdown').visible,
          advance(seconds){for(let i=0;i<60*seconds;i++)masterStation.tick(true,1/60)},
          reward(){return {work:order.work,owned:!!order.finished,visible:island.getObjectByName('resonance-pickup').visible}},
          collectWith(tool){
            bag.equip('build','tool',tool);
            const cube=island.getObjectByName('resonance-pickup');
            player.position.set(cube.position.x,2.4,cube.position.z+1.35);
            camera.position.copy(player.position);camera.position.y+=1.5;
            camera.lookAt(cube.position);camera.updateMatrixWorld();island.updateMatrixWorld();
            act(0);
          },
          at(x,y,z){player.position.set(stage.center+x,y,z);masterStation.tick(true,1/60)},
          walk(vx,vz,frames){
            for(let i=0;i<frames;i++)movePlayer(player.position,physics,{dt:1/60,vx,vz,
              limits:{x:[stage.center-10,stage.center+10],z:[-9,9]}},solids);
            return player.position.y;
          },
          swivelClearance(){
            const heads=island.getObjectsByProperty('name','watch-camera');
            const bridges=island.getObjectsByProperty('name','watch-yoke-bridge');
            const bounds=new THREE.Box3();
            let gap=Infinity,sideGap=Infinity,down=Infinity,up=Infinity,yawError=0;
            for(const head of heads){
              const bridge=bridges.find(mesh=>mesh.parent.position.equals(head.position));
              const bridgeTop=bounds.setFromObject(bridge,true).max.y;
              for(const [height,distance] of [[0,.65],[1,2],[2.4,1],[4,.9]]){
                for(const angle of [0,1.5,3.1,-1.5]){
                  player.position.set(head.position.x+distance*Math.sin(angle),height,
                    head.position.z+distance*Math.cos(angle));
                  masterStation.tick(true,2);
                  bridge.parent.updateWorldMatrix(true,true);
                  const shell=bounds.setFromObject(head,true);
                  gap=Math.min(gap,shell.min.y-bridgeTop);
                  if(angle===0){
                    const arms=bridge.parent.getObjectsByProperty('name','watch-yoke-arm');
                    const left=new THREE.Box3().setFromObject(arms[0],true);
                    const right=new THREE.Box3().setFromObject(arms[1],true);
                    sideGap=Math.min(sideGap,shell.min.x-left.max.x,right.min.x-shell.max.x);
                  }
                  yawError=Math.max(yawError,Math.abs(bridge.parent.rotation.y-head.rotation.y));
                }
                if(height===0)down=Math.min(down,head.rotation.x);
                if(height===4)up=Math.min(up,-head.rotation.x);
              }
            }
            return {count:heads.length,gap,sideGap,down,up,yawError};
          },
          alignment(){
            for(let i=0;i<150;i++)masterStation.tick(true,1/60);
            return island.getObjectsByProperty('name','watch-camera').map(head=>{
              const target=player.position.clone();target.y+=1.45;
              return target.sub(head.position).normalize().dot(head.getWorldDirection(new THREE.Vector3()));
            });
          }
        };
      `}));
    async function enter(){
      await page.locator('#play').click();
      await page.evaluate(()=>houseTest.enter());
    }
    await page.goto('http://127.0.0.1:'+port+'/game.html');await enter();
    assert.deepEqual(await page.evaluate(()=>houseTest.exposedTreads()),Array(12).fill(true),
      'at both stringers the wood must be the top surface up to the rear edge of each tread');
    assert.deepEqual(await page.evaluate(()=>houseTest.forest()),{trunks:8,oaks:2,clear:true,shrubs:true});
    await page.evaluate(()=>{houseTest.advance(12);houseTest.padHit(true,false)});
    const captured=await page.evaluate(()=>houseTest.captive());
    assert.ok(captured.inside && captured.bug && captured.field && !captured.speaker);
    await page.evaluate(()=>houseTest.at(0,0,1));
    assert.equal(await page.evaluate(()=>remarks.length),0,'exactly three cells');
    await page.evaluate(()=>houseTest.at(0,0,.99));
    await page.waitForFunction(()=>remarks[0]?.currentTime>0,null,{polling:50});
    assert.equal(await page.locator('#navigator-greeting').innerText(),'Лес, дом на ножках... классика!');
    for(const [x,z] of [[0,5],[3,-4],[-4,2]]){
      const alignment=await page.evaluate(([x,z])=>{houseTest.at(x,0,z);return houseTest.alignment()},[x,z]);
      assert.equal(alignment.length,4);
      assert.ok(alignment.every(dot=>dot>.999),'every lens faces the player');
    }
    await page.evaluate(()=>houseTest.at(3.78,0,4));
    assert.equal(await page.evaluate(()=>houseTest.walk(0,-4,106)),2.4);
    assert.equal(await page.evaluate(()=>houseTest.walk(-4,0,57)),2.4);
    await page.evaluate(()=>houseTest.samples());
    await page.keyboard.press('KeyE');
    await page.locator('#workshop-dialog[open]').waitFor();
    assert.equal(await page.evaluate(()=>remarks.length),1);
    await page.getByRole('button',{name:'Передать образцы мастеру'}).click();
    assert.deepEqual(await page.evaluate(()=>houseTest.reward()),{work:'machining',owned:false,visible:false});
    const speech=page.locator('.assembly-speech');
    await page.evaluate(()=>houseTest.advance(.25));
    await page.waitForFunction(()=>masterClips.at(-1)?.currentTime>0,null,{polling:50});
    assert.match(await speech.innerText(),/Люблю свою работу/);
    assert.ok(await page.evaluate(()=>houseTest.timer()));
    const pausedAt=await page.evaluate(()=>{houseTest.pause();return houseTest.sceneTime()});
    assert.ok(await speech.isHidden());
    assert.ok(await page.evaluate(()=>masterClips.at(-1).paused));
    await page.evaluate(()=>{houseTest.leave();houseTest.enter();houseTest.at(0,2.4,-3)});
    assert.ok(Math.abs(await page.evaluate(()=>houseTest.sceneTime())-pausedAt)<.02);
    await page.evaluate(()=>houseTest.advance(10));
    assert.match(await speech.innerText(),/Ты.*почему.*«Скрипт»/s);
    assert.equal(await page.evaluate(()=>houseTest.reward().visible),false);
    await page.evaluate(()=>houseTest.advance(4));
    assert.match(await speech.innerText(),/программисты называют код для отдельной задачи скриптом/);
    await page.evaluate(()=>houseTest.advance(4));
    assert.match(await speech.innerText(),/Наш Скрипт блокирует зловредные программы и мешает им вредить/);
    await page.evaluate(()=>houseTest.advance(4));
    assert.match(await speech.innerText(),/устойчивость/);
    await page.evaluate(()=>houseTest.advance(4));
    assert.match(await speech.innerText(),/Марье/);
    await page.evaluate(()=>houseTest.advance(6));
    assert.ok(await speech.isHidden());
    assert.deepEqual(await page.evaluate(()=>houseTest.reward()),{work:'ready',owned:false,visible:true});
    await page.evaluate(()=>{houseTest.enter();houseTest.advance(1);houseTest.collectWith(null)});
    assert.deepEqual(await page.evaluate(()=>houseTest.reward()),{work:'ready',owned:false,visible:true});
    await page.evaluate(()=>houseTest.collectWith('wand'));
    assert.equal(await page.evaluate(()=>houseTest.reward().owned),true);
    assert.equal(await page.evaluate(()=>houseTest.reward().visible),false);
    await page.evaluate(()=>{houseTest.padHit(false,false);houseTest.padHit(true,true);houseTest.advance(3)});
    assert.equal((await page.evaluate(()=>houseTest.captive())).bug,true,'sample and edge hits leave the bug captured');
    await page.evaluate(()=>{houseTest.padHit(true,false);houseTest.advance(2)});
    const panel=page.locator('#workshop-dialog'),slot=id=>panel.locator('[data-slot="'+id+'"]'),token=id=>panel.locator('[data-token="'+id+'"]');
    assert.equal((await page.evaluate(()=>houseTest.captive())).speaker,false);
    await token('input').dragTo(slot('assign'));
    assert.match(await panel.locator('[role=status]').innerText(),/Попробуй/);
    await token('input').dragTo(slot('input'));
    assert.ok(await slot('input').isDisabled());
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{houseTest.leave();houseTest.enter();houseTest.at(-4,0,4)});
    await page.keyboard.press('KeyE');
    assert.ok(await slot('input').isDisabled(),'correct answers survive closing and re-entry');
    for(const id of ['names','assign','int']){
      await token(id).press('Enter');await slot(id).press('Enter');
    }
    await panel.locator('.py-next').click();
    if(process.env.PYTHON_SHOT)await panel.screenshot({path:process.env.PYTHON_SHOT});
    await page.setViewportSize({width:390,height:844});
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    for(const id of ['if','gt','or','colon','print']){
      await token(id).click();await slot(id).click();
    }
    const before=await page.evaluate(()=>houseTest.wallet());
    await panel.locator('.py-next').click();
    await page.evaluate(()=>houseTest.advance(2));
    assert.deepEqual(await page.evaluate(()=>houseTest.wallet()),before);
    const start=await page.evaluate(()=>houseTest.minerals());
    assert.deepEqual(start.map(([cobalt])=>cobalt),[false,true]);
    const next=await page.evaluate(()=>{houseTest.advance(1);return houseTest.minerals()});
    next.forEach(([,phase],i)=>assert.ok(Math.abs((phase-start[i][1]+1)%1-.2)<1e-6));
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.evaluate(()=>houseTest.advance(1));
    assert.deepEqual(await page.evaluate(()=>houseTest.minerals()),[[false,0],[true,0]]);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>houseTest.pickup('gold',null));
    assert.deepEqual(await page.evaluate(()=>houseTest.wallet()),before);
    await page.evaluate(()=>{houseTest.pickup('gold','wand');houseTest.pickup('rgb1','wand');houseTest.leave();houseTest.enter()});
    assert.deepEqual(await page.evaluate(()=>houseTest.wallet()),[before[0]+15,1]);
    assert.equal(await page.evaluate(()=>houseTest.pickup('gold','wand')),false);
    await page.evaluate(()=>houseTest.pickup('rgb2','wand'));
    assert.deepEqual(await page.evaluate(()=>houseTest.wallet()),[before[0]+15,2]);
    const restored=await page.evaluate(()=>houseTest.captive());
    assert.ok(restored.speaker && !restored.bug && !restored.field);
    await page.evaluate(()=>{houseTest.padHit(true,false);houseTest.advance(1)});
    assert.notEqual((await page.evaluate(()=>houseTest.captive())).angle,restored.angle);
    await page.evaluate(()=>{houseTest.leave();houseTest.enter()});
    assert.equal((await page.evaluate(()=>houseTest.captive())).speaker,true,'repair survives rebuilding the island');
    await page.reload();await enter();
    await page.evaluate(()=>houseTest.at(0,0,0));
    assert.equal(await page.evaluate(()=>remarks.length),0,'visit survives reload');
    const swivel=await page.evaluate(()=>houseTest.swivelClearance());
    assert.equal(swivel.count,4);
    assert.ok(swivel.down>.94 && swivel.up>.79,'reaches both pitch limits');
    assert.ok(swivel.gap>.08,'moving shell and optics clear the yoke and broad post cap');
    assert.ok(swivel.sideGap>.015,'the tilted hood fits between both fork arms');
    assert.ok(swivel.yawError<1e-6,'the fork follows the horizontal turn');
    await page.evaluate(()=>{
      houseTest.at(0,0,5);
      houseTest.walk(0,4,30);
      houseTest.walk(4,0,90);
    });
    await page.keyboard.press('KeyE');
    assert.equal(await page.evaluate(()=>houseTest.location()),'island.meteor-meadow');
    assert.deepEqual(errors,[]);
    console.log('PASS: house approach, recorded narration, return visit, four tracking heads, stairs and workshop');
  }finally{await browser?.close();server.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
