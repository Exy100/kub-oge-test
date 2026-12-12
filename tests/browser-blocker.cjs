const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');

(async()=>{
  const root=path.resolve(__dirname,'..');
  const server=spawn('python3',['-m','http.server','8345','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  let browser;
  try{
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:1000,height:700}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/shader error|validate_status false/i.test(m.text()))errors.push(m.text())});
    await page.addInitScript(()=>{
      requestAnimationFrame=()=>0;localStorage.setItem('kub.navigator.v1','27');
      window.blockerSounds=[];
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){
        if(this.src.includes('/blocker-'))blockerSounds.push(this.src.split('/').pop());
        return play.call(this);
      };
    });
    await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,'game.js'),'utf8')+`
      window.blockerTest={
        arrive(){forgeState.rewardEarned=true;goToIsland(3);this.approach(3)},
        approach(distance){
          const p=island.getObjectByName('forge-bug-0').position;
          player.position.set(p.x,0,p.z+distance);player.rotation.y=0;
        },
        pose(third=false){
          const rig=third?player:gathering.viewScene;
          const xyz=name=>rig.getObjectByName(name).getWorldPosition(new THREE.Vector3()).toArray();
          const frame=rig.getObjectByName('blocker-lock-frame');
          return {currents:rig.getObjectsByProperty('name','blocker-jaw-current').map(mesh=>mesh.visible),left:xyz('blocker-anvil'),right:xyz('blocker-clamp'),frame:xyz(frame.name),
            angle:rig.getObjectByName('orange-moving-jaw').rotation.z,travel:frame.material.uniforms.travel.value};
        },
        impact(){
          const fx=scene.getObjectByName('blocker-shell-impact');
          if(!fx?.visible)return null;
          const target=island.getObjectByName('forge-bug-0') ?? island.getObjectByName('repair-bug-0');
          const box=new THREE.Box3().setFromObject(target.children[0]);
          const clamp=fx.getObjectByName('blocker-shell-clamp');
          return {clamp:clamp.visible,lead:clamp.material.uniforms.lead.value.length(),offset:clamp.getWorldPosition(new THREE.Vector3()).distanceTo(target.position),
            id:fx.uuid,age:fx.children[0].material.uniforms.age.value,
            sparks:fx.getObjectByName('blocker-chain-sparks').visible,distance:box.distanceToPoint(fx.position)};
        },
        impactDraws(){
          const fx=scene.getObjectByName('blocker-shell-impact');
          fx.visible=false;renderer.render(scene,camera);const base=renderer.info.render.calls;
          fx.visible=true;renderer.render(scene,camera);return renderer.info.render.calls-base;
        },
        moveTarget(){island.getObjectByName('forge-bug-0').position.x+=.27},
        workshop(){
          goToIsland(1);const bug=island.getObjectByName('repair-bug-0');
          player.position.set(bug.position.x,0,bug.position.z+2);player.rotation.y=0;
        },
        ready(){
          return ['hammered-copper-ribbon','forged-anvil','enamel-lever','braided-sage-grip'].every(name=>{
            const m=gathering.viewScene.getObjectByName(name).material;
            return m.map.image?.width>1 && m.roughnessMap.image?.width>1;
          });
        },
        sample(dt,third,active,reduced){
          player.visible=third;
          character.animate(dt,{time:1});
          gathering.update(dt,1,{active,third,reducedMotion:reduced,combatWand:true,tool:bag.loadouts.battle.weapon});
          camera.position.copy(player.position);
          if(third){camera.position.add(new THREE.Vector3(1.5,1.6,-2.8));camera.lookAt(player.position.x,1,player.position.z)}
          else{camera.position.y+=1.5;camera.lookAt(player.position.x,1,player.position.z-2)}
          renderer.render(scene,camera);gathering.render();
          const rig=third?player:gathering.viewScene;
          const u=rig.getObjectByName('blocker-lock-frame').material.uniforms;
          return {hp:(stage.repair??forgeState).bugs[0].hp,confirm:u.confirm.value,closure:u.closure.value,
            left:!!rig.getObjectByName('blocker-anvil'),right:!!rig.getObjectByName('blocker-clamp')};
        }};`}));
    await page.goto('http://127.0.0.1:8345/game.html');
    await page.click('#play');await page.evaluate(()=>blockerTest.arrive());
    await page.keyboard.press('c');
    const menu=page.locator('#weapons-dialog');
    await menu.getByRole('button',{name:'Бой',exact:true}).click();
    await menu.locator('[data-slot="weapon"]').click();
    await menu.getByRole('button',{name:'Надеть · Блокиратор'}).click();
    await page.keyboard.press('Escape');
    const sample=(dt,third=false,active=true,reduced=false)=>page.evaluate(args=>blockerTest.sample(...args),[dt,third,active,reduced]);
    assert.deepEqual(await sample(0),{hp:20,confirm:0,closure:0,left:true,right:true});
    await page.waitForFunction(()=>blockerTest.ready(),null,{polling:50});await sample(0);
    const pose=(third=false)=>page.evaluate(third=>blockerTest.pose(third),third);
    const impact=()=>page.evaluate(()=>blockerTest.impact());
    const rest=await pose(),worldRest=await pose(true);
    assert.deepEqual(rest.currents,[false,false]);
    await page.evaluate(()=>{window.swingClock=10000;performance.now=()=>swingClock});
    await page.keyboard.press('1');await sample(.115);
    const brace=await pose(),worldBrace=await pose(true);
    assert.deepEqual(brace.currents,[true,true]);assert.deepEqual(worldBrace.currents,brace.currents);
    assert(brace.left[2]<rest.left[2]-.07 && brace.right[2]>rest.right[2]+.015,'left hand braces while right draws back');
    assert(worldBrace.left[2]<worldRest.left[2] && worldBrace.right[2]>worldRest.right[2]);
    assert(brace.angle<0 && brace.travel===0);
    assert.equal((await sample(.5,true,false)).hp,20);
    assert.deepEqual(await pose(),brace,'paused windup survives a camera switch');
    await page.keyboard.press('1');
    assert.equal((await sample(.154)).hp,20,'no early contact');
    const contact=await pose();
    const hit=await sample(.002,true);
    assert.equal(hit.hp,18);assert(hit.confirm>.98 && hit.closure>.99);
    const burst=await impact();
    assert(burst && burst.clamp && burst.offset<1e-6 && burst.age<.005 && !burst.sparks && burst.distance<.07,'discharge sits on the struck shell');
    assert.ok(burst.lead>.5,'the chain travels into the third cell');
    await sample(.45,false,false);
    assert.deepEqual(await impact(),burst,'switching camera while paused preserves the impact');
    const latched=await pose();
    await sample(.039);const rebound=await pose();
    assert(rebound.left[2]>contact.left[2]+.025,'braced wrist yields at contact');
    assert.equal(rebound.angle,latched.angle);
    assert(rebound.travel>0 && rebound.travel<1,'light travels from the jaws');
    await sample(.046);
    assert.equal((await pose()).travel,1);
    assert.deepEqual((await pose()).frame.slice(0,2),[0,0],'the first-person frame stays on the sight');
    await sample(.067,true);
    assert.ok((await impact()).sparks,'sparks cross between the tightened loops');
    assert.equal(await page.evaluate(()=>blockerTest.impactDraws()),3,'contact, both loops and all sparks use three draws');
    await page.evaluate(()=>blockerTest.moveTarget());
    await sample(.223);
    const tail=await impact();
    assert.ok(tail && tail.age>.37 && !tail.sparks && tail.offset<1e-6,'lock follows the shell through recovery');
    await sample(.12);
    assert.equal(await impact(),null);
    const recovered=await pose();
    for(const hand of ['left','right']){
      assert.equal(recovered[hand][0],rest[hand][0]);assert.equal(recovered[hand][2],rest[hand][2]);
    }
    assert.equal(recovered.angle,0);assert.equal(recovered.travel,0);

    await page.evaluate(()=>{blockerTest.approach(4);swingClock+=2999});
    await page.keyboard.press('1');
    assert.equal(await page.evaluate(()=>blockerSounds.length),2,'cooldown still active after 2999 ms');
    await page.evaluate(()=>swingClock++);
    await page.keyboard.press('1');
    const miss=await sample(.31);
    const missed=await pose();
    assert.equal(await impact(),null);
    assert.deepEqual(missed.currents,[true,true]);
    assert.equal(miss.hp,18);assert.equal(miss.confirm,0);assert.equal(missed.travel,0);
    assert(missed.right[2]<rebound.right[2]-.012 && missed.angle>rebound.angle,'miss follows through');
    await sample(.4);
    await page.evaluate(()=>{blockerTest.workshop();swingClock+=2999});
    await page.keyboard.press('1');
    assert.equal(await page.evaluate(()=>blockerSounds.length),3,'miss and travel preserve the cooldown');
    await page.evaluate(()=>swingClock++);
    await page.keyboard.press('1');await sample(.115,false,true,true);
    const gentle=await pose();
    assert.deepEqual(gentle.currents,[false,false]);
    assert(Math.abs(gentle.left[2]-rest.left[2])<.5*Math.abs(brace.left[2]-rest.left[2]));
    assert.equal((await sample(.16,true,true,true)).hp,18);
    const quiet=await impact();
    assert.ok(quiet.lead<.001,'normal reach does not shift the clamp');
    assert(quiet && !quiet.clamp && !quiet.sparks && quiet.id===burst.id && quiet.distance<.07,'same burst reused in workshop');
    assert.equal(await page.evaluate(()=>blockerTest.impactDraws()),1);
    await page.evaluate(()=>blockerTest.arrive());assert.equal(await impact(),null,'travel clears the effect');
    assert.deepEqual(await page.evaluate(()=>blockerSounds),['blocker-swing.wav','blocker-impact.wav','blocker-swing.wav','blocker-swing.wav','blocker-impact.wav']);
    assert.deepEqual(errors,[]);
    console.log('PASS paired blocker equipped, camera switch before contact, single hit, miss and reduced motion');
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
