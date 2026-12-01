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
        arrive(){forgeState.rewardEarned=true;goToIsland(3);this.approach(1)},
        approach(distance){
          const p=island.getObjectByName('forge-bug-0').position;
          player.position.set(p.x,0,p.z+distance);player.rotation.y=0;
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
          return {hp:forgeState.bugs[0].hp,confirm:u.confirm.value,closure:u.closure.value,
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
    await page.keyboard.press('1');await sample(.16);
    assert.equal((await sample(.5,true,false)).hp,20);
    const hit=await sample(.12,true);
    assert.equal(hit.hp,18);assert(hit.confirm>.98);assert(hit.closure>.99 && hit.left && hit.right);
    await sample(.4);await page.evaluate(()=>blockerTest.approach(4));
    await page.keyboard.press('1');
    const miss=await sample(.28,false,true,true);
    assert.equal(miss.hp,18);assert.equal(miss.confirm,0);
    await sample(.5);
    assert.deepEqual(await page.evaluate(()=>blockerSounds),['blocker-swing.wav','blocker-impact.wav','blocker-swing.wav']);
    assert.deepEqual(errors,[]);
    console.log('PASS paired blocker equipped, camera switch before contact, single hit, miss and reduced motion');
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
