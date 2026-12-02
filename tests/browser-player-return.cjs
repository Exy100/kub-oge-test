const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');

(async()=>{
  const root=path.resolve(__dirname,'..');
  const server=spawn('python3',['-m','http.server','8381','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  let browser;
  try{
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:840,height:550}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/Shader Error/i.test(m.text()))errors.push(m.text())});
    await page.addInitScript(()=>{requestAnimationFrame=()=>0;localStorage.setItem('kub.navigator.v1','27')});
    await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',body:
      fs.readFileSync(path.join(root,'game.js'),'utf8')+`
      window.testReturn={
        setup(){
          goToIsland(stages.find(s=>s.locationId==='island.meteor-meadow').index);
          stage.meteorJournal.finishedReading=true;
          this.step(240);
          const body=island.getObjectByName('grabber-1');
          player.position.copy(body.position);player.position.x-=1.7;player.position.y=0;
          yaw=-Math.PI/2;third=false;pitch=.1;
          bag.add({id:'weapon.blocker',quantity:1});playerAccount.coins+=11;
        },
        step(n){
          const draw=renderer.render;renderer.render=()=>{};
          try{for(let i=0;i<n;i++)frame(last+40)}finally{renderer.render=draw}
        },
        status(){const cubes=scene.getObjectByName('player-glass-cubes');
          return {active:playerReturn.active,meter:Number(document.querySelector('#player-stability').getAttribute('aria-valuenow')),
            position:player.position.toArray(),hp:stage.defense.robots.map(r=>r.hp),journal:stage.meteorJournal.finishedReading,
            coins:playerAccount.coins,blocker:bag.equipmentItems().some(it=>it.id==='weapon.blocker'),phase:stage.defense.phase,
            firstPerson:!third,body:player.visible,glass:cubes?.visible,count:cubes?.count,at:stage.defense.time}},
        waitForHits(stopAt=0){
          const changes=[];
          let lastMeter=this.status().meter;
          for(let i=0;i<1100;i++){this.step(1);const state=this.status();
            if(state.meter!==lastMeter){changes.push(state);lastMeter=state.meter}
            if(state.active || state.meter===stopAt)break;
          }
          return changes;
        },
        photo(){renderer.render(scene,camera);return renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1]}
      };`}));
    await page.goto('http://127.0.0.1:8381/game.html');await page.locator('#play').click();
    await page.evaluate(()=>testReturn.setup());
    const nav=page.locator('#navigator-button'),meter=page.getByRole('meter',{name:'Устойчивость'});
    for(const width of [390,840]){
      await page.setViewportSize({width,height:550});
      const slot=await nav.boundingBox();
      await page.keyboard.press('KeyL');
      assert.ok(await nav.isHidden() && await meter.isVisible());
      assert.deepEqual(await meter.boundingBox(),slot,'meter occupies the navigator slot');
      assert.equal(await meter.locator('.charged').count(),10);
      assert.ok(await meter.evaluate(m=>m.scrollWidth<=m.clientWidth),'all ten segments fit');
      await page.keyboard.press('KeyL');
      assert.ok(await nav.isVisible() && await meter.isHidden());
    }
    await page.keyboard.press('KeyL');await page.keyboard.press('Digit1');
    const before=await page.evaluate(()=>testReturn.status());
    assert.ok(before.hp[0]<10,'player hit the western drone');
    const hits=await page.evaluate(()=>testReturn.waitForHits(6));
    assert.equal(await meter.locator('.charged').count(),6);
    await page.keyboard.press('KeyL');assert.ok(await nav.isVisible() && await meter.isHidden());
    await page.keyboard.press('KeyL');assert.equal(await meter.getAttribute('aria-valuenow'),'6');
    if(process.env.METER_SHOT)await page.locator('.dock-frame').screenshot({path:process.env.METER_SHOT});
    hits.push(...await page.evaluate(()=>testReturn.waitForHits()));
    assert.deepEqual(hits.map(h=>h.meter),Array.from({length:10},(_,i)=>9-i));
    assert.ok(hits.slice(0,9).every(s=>!s.active && Math.abs(s.position[0]-before.position[0])<.001 && Math.abs(s.position[2]-before.position[2])<.001));
    assert.ok(hits[9].active && hits[9].glass && hits[9].count>=40 && !hits[9].body);
    await page.evaluate(()=>testReturn.step(10));
    assert.equal(await meter.locator('.charged').count(),0);
    if(process.env.GLASS_SHOT)fs.writeFileSync(process.env.GLASS_SHOT,Buffer.from(await page.evaluate(()=>testReturn.photo()),'base64'));
    await page.evaluate(()=>testReturn.step(32));
    const after=await page.evaluate(()=>testReturn.status());
    assert.deepEqual(after.position,[240,0,10.5]);
    assert.ok(!after.active && !after.glass && after.firstPerson && after.journal && after.blocker);
    assert.equal(after.phase,'fight');assert.deepEqual(after.hp,before.hp);assert.equal(after.coins,before.coins);
    assert.equal(after.meter,10);assert.equal(await meter.locator('.charged').count(),10);
    assert.deepEqual(errors,[]);console.log('PASS ten distinct drone hits, uninterrupted controls, glass scatter, gate return and battle progress');
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
