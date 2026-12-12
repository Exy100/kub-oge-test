const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');

(async()=>{
  const root=path.resolve(__dirname,'..');
  const server=spawn('python3',['-m','http.server','8652','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  let browser;
  try{
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:800,height:540}});
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/shader error|validate_status false/i.test(m.text()))errors.push(m.text())});
    await page.addInitScript(()=>{
      requestAnimationFrame=()=>0;localStorage.setItem('kub.navigator.v1','27');
      window.clawAudio=[];
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){
        if(/antivirus-(throw|landing)\.wav/.test(this.src))clawAudio.push(this.src.split('/').pop());
        return play.call(this);
      };
    });
    await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,'game.js'),'utf8')+`
      window.clawTest={
        setup(){
          forgeState.rewardEarned=true;
          goToIsland(dangerIndex);
          const state=stage.board;
          state.crabTime=-100;
          for(const [i,e] of state.enemies.entries()){
            e.hp=i<2?10:0;e.clock=2.99;
          }
          player.position.set(stage.center-35.3,0,27.15);player.rotation.y=yaw=0;
          computer.tick(2.51,true,false);
          bag.add({id:AMULET_ID,quantity:1});
          bag.equip('battle','weapon',BLOCKER_ID);
          refreshStrike();
        },
        equip(yes){
          bag.equip('battle','talisman',yes?AMULET_ID:null);
          refreshStrike();
        },
        advance(n){
          for(let i=0;i<n;i++){
            playerClaw.tick(1/60,false);
            computer.tick(1/60,true,false);
          }
          refreshClaw();
          return this.read();
        },
        read(){
          const effect=scene.getObjectByName('antivirus-throw');
          return {cooldown:playerClaw.cooldown(),active:!!effect?.visible,
            sectors:stage.board.sectors,lost:stage.board.lostSectors,
            enemies:stage.board.enemies.slice(0,2).map(e=>{
              const body=island.getObjectByName('board-'+e.id);
              return {z:body.position.z,hp:e.hp,held:e.hold>0,carrying:e.carrying,
                parcel:body.getObjectByName('disk-bite-fragment').visible};
            })};
        },
        readyAgain(){
          playerClaw.tick(39,false);refreshClaw();
          return playerClaw.cooldown();
        },
        tailHit(){
          const worm=stage.board.enemies.find(e=>e.id==='worm');
          worm.hp=10;worm.clock=2;
          computer.tick(0,true,false);
          const root=island.getObjectByName('board-worm');
          root.position.set(stage.center,0,28);root.rotation.y=0;
          // Only the tail reaches the three-cell area in front of the player.
          player.position.set(stage.center,0,23.6);player.rotation.y=Math.PI;
          this.readyAgain();
          throwClaw();playerClaw.tick(.27,false);
          return {distance:worm.repel?.z,hp:worm.hp};
        },
        defeat(){computer.scriptHit(()=>true,1,10,false);return this.read()},
      };`}));
    await page.goto('http://127.0.0.1:8652/game.html');
    await page.click('#play');
    await page.evaluate(()=>clawTest.setup());
    const slot=page.locator('.combat-slot').nth(1);
    await page.keyboard.press('KeyL');
    await page.keyboard.press('Digit2');
    assert.equal((await page.evaluate(()=>clawTest.read())).cooldown,0);
    await page.evaluate(()=>clawTest.equip(true));
    assert.equal(await slot.getAttribute('aria-disabled'),'false');
    await page.keyboard.press('Digit2');
    const before=await page.evaluate(()=>clawTest.advance(15));
    assert.equal(before.cooldown,40);
    assert.ok(before.active && before.enemies.every(e=>e.carrying && e.parcel));
    assert.equal(before.sectors,70);
    const contact=await page.evaluate(()=>clawTest.advance(1));
    assert.ok(contact.enemies.every(e=>e.held && !e.carrying && !e.parcel && e.hp===10),JSON.stringify(contact));
    const landed=await page.evaluate(()=>clawTest.advance(24));
    landed.enemies.forEach((e,i)=>assert.ok(Math.abs(before.enemies[i].z-e.z-3)<.001,JSON.stringify(landed)));
    await page.evaluate(()=>{clawTest.equip(false);clawTest.equip(true)});
    assert.equal(await slot.getAttribute('aria-disabled'),'true');
    await page.keyboard.press('Digit2');
    const after=await page.evaluate(()=>clawTest.advance(40));
    assert.equal(after.cooldown,39);assert.ok(!after.active);
    assert.deepEqual(await page.evaluate(()=>window.clawAudio),['antivirus-throw.wav','antivirus-landing.wav']);
    const defeated=await page.evaluate(()=>clawTest.defeat());
    assert.deepEqual(defeated.lost,before.lost);
    assert.equal(defeated.sectors,70);
    assert.equal(await page.evaluate(()=>clawTest.readyAgain()),0);
    await page.evaluate(()=>document.exitPointerLock());
    await slot.click();
    await page.evaluate(()=>clawTest.advance(60));
    assert.deepEqual(await page.evaluate(()=>window.clawAudio),['antivirus-throw.wav','antivirus-landing.wav','antivirus-throw.wav']);
    assert.deepEqual(await page.evaluate(()=>clawTest.tailHit()),{distance:3,hp:10});
    assert.deepEqual(errors,[]);
    console.log('PASS antivirus claw equipment, group push, cooldown and lost HDD sectors');
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
