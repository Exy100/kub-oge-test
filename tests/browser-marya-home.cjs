const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');

(async()=>{
  const root=path.resolve(__dirname,'..');
  const server=spawn('python3',['-m','http.server','8868','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  let browser;
  try {
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    const page=await browser.newPage();page.setDefaultTimeout(20000);
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{requestAnimationFrame=()=>0;localStorage.setItem('kub.navigator.v1','27');
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){
        if(this.src.includes('/marya-home-'))window.line=this;
        return play.call(this);
      };
    });
    await page.route('**/game.js*',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,'game.js'),'utf8')+`
      window.trip={
        start(){
          goToIsland(meadowIndex);
          const masonry=island.getObjectsByProperty('name','oak-gate-masonry');
          island.updateMatrixWorld(true);
          const hitStone=(dx,y)=>new THREE.Raycaster(
            new THREE.Vector3(boardGate.x+dx,y,boardGate.z+1),new THREE.Vector3(0,0,-1),0,2
          ).intersectObjects(masonry,false).length>0;
          const oakGate={position:[boardGate.x-stage.center,boardGate.z],solid:masonry.every(m=>solids.includes(m)),
            profile:[hitStone(-1.23,1.5),hitStone(0,1.5),hitStone(1.23,1.5),hitStone(0,3.28)],
            lit:island.getObjectByName('oak-gate-contact').material.emissive.getHex()!==0};
          stage.defense.phase='won';stage.defense.time=60;
          stage.defense.robots.forEach(robot=>robot.hp=0);
          Object.assign(order,{finished:true,received:true,playerRepaired:true,playerLoot:[]});
          goToIsland(masterIndex);return oakGate;
        },
        indicator(){
          const glass=island.getObjectByName('oak-gate-contact').material;
          const sample=(t,reduced)=>{boardGate.animate(t,reduced);return glass.emissiveIntensity};
          return {low:sample(0,false),high:sample(1.6,false),loop:sample(3.2,false),
            still:[sample(0,true),sample(1.6,true)]};
        },
        take(id,tool){
          const mesh=island.getObjectByName('player-reward-'+id);
          player.position.copy(mesh.position);player.position.y=0;player.position.z+=1;
          island.updateMatrixWorld(true);
          const origin=mesh.position.clone();origin.y+=1;
          masterStation.collect(new THREE.Raycaster(origin,new THREE.Vector3(0,-1,0)),tool,solids);
          return order.playerLoot.slice();
        },
        advance(n){const render=renderer.render;renderer.render=()=>{};try{while(n--)frame(last+40)}finally{renderer.render=render}},
        pad(){player.position.set(stage.center,0,4.1)},
        nearPilot(d){player.position.copy(meadowDefense.pilotPosition());player.position.z+=d},
        routeGate(){
          if(stage.index===meadowIndex)player.position.set(stage.center-7,0,-7.5);
          else player.position.set(returnGlow.position.x,0,returnGlow.position.z+.5);
        },
        state(){return {stage:stage.locationId,story:order.returnTrip,ship:!!island.getObjectByName('marya-passenger-shuttle'),
          master:island.getObjectByName('master-x')?.position.z,flying:!!shuttle,gate:!!island.getObjectByName('oak-gate-contact')?.material.emissive.getHex()}}
      };`}));
    await page.goto('http://127.0.0.1:8868/game.html');await page.locator('#play').click();
    assert.deepEqual(await page.evaluate(()=>trip.start()),{position:[-7,-8],solid:true,profile:[true,false,true,true],lit:false});
    await page.evaluate(()=>trip.advance(25));
    assert.deepEqual(await page.evaluate(()=>trip.take('gold','axe')),[]);
    assert.deepEqual(await page.evaluate(()=>{trip.take('rgb2','wand');return trip.take('gold','wand')}),['rgb2','gold']);
    await page.evaluate(()=>trip.advance(150));
    assert.equal((await page.evaluate(()=>trip.state())).ship,false);
    assert.equal((await page.evaluate(()=>trip.take('rgb1','wand'))).length,3);
    await page.evaluate(()=>trip.advance(50));
    const state=await page.evaluate(()=>trip.state());
    assert.ok(state.ship && state.master>-2.7 && !state.flying);
    assert.equal(await page.locator('.marya-call[aria-label="Мастер Икс"]').textContent(),'Спасибо! Удачного пути!');
    await page.keyboard.press('KeyE');
    await page.evaluate(()=>{trip.pad();trip.advance(1)});
    await page.keyboard.press('KeyE');assert.ok(!(await page.evaluate(()=>trip.state())).flying);
    await page.evaluate(()=>trip.advance(150));
    assert.match(await page.locator('#field-action').innerText(),/Метеоритную поляну/);
    await page.keyboard.press('KeyE');assert.ok((await page.evaluate(()=>trip.state())).flying);
    await page.evaluate(()=>trip.advance(370));
    assert.equal((await page.evaluate(()=>trip.state())).stage,'island.meteor-meadow');
    const dialog=page.locator('#workshop-dialog');
    await page.evaluate(()=>{trip.nearPilot(1.5);trip.advance(2)});
    assert.ok(!await dialog.isVisible());
    assert.equal((await page.evaluate(()=>trip.state())).gate,false);
    await page.evaluate(()=>trip.routeGate());await page.keyboard.press('KeyE');
    assert.equal((await page.evaluate(()=>trip.state())).stage,'island.meteor-meadow');
    await page.evaluate(()=>{trip.nearPilot(.95);trip.advance(1)});
    for(const id of ['hello','board','amulet','gate']){
      await page.waitForFunction(id=>window.line?.src.endsWith('marya-home-'+id+'.mp3') && line.currentTime>0,id,{polling:50});
      if(id==='amulet')assert.match(await dialog.textContent(),/Попроси у Антивируса амулет/);

    }
    await dialog.waitFor({state:'hidden'});
    await page.evaluate(()=>trip.advance(2));assert.ok(!await dialog.isVisible());
    assert.ok((await page.evaluate(()=>trip.state())).gate);
    await page.keyboard.press('KeyE');
    await dialog.getByRole('button',{name:'Напомни про амулет'}).click();
    await page.waitForFunction(()=>line.src.endsWith('/marya-home-amulet.mp3') && line.currentTime>0,null,{polling:50});
    assert.match(await dialog.textContent(),/Попроси у Антивируса амулет/);
    await dialog.getByRole('button',{name:'Дальше'}).click();
    await dialog.getByRole('button',{name:'В путь'}).click();
    const light=await page.evaluate(()=>trip.indicator());
    assert.ok(light.low>0 && light.high>light.low);
    assert.equal(light.loop,light.low);
    assert.equal(light.still[0],light.still[1]);
    await page.evaluate(()=>trip.routeGate());await page.keyboard.press('KeyE');
    assert.equal((await page.evaluate(()=>trip.state())).stage,'island.computer-in-danger');
    assert.equal((await page.evaluate(()=>trip.state())).story,'welcomed');
    assert.deepEqual(errors,[]);
    console.log('PASS: collect all prizes, master farewell, manual boarding, return flight, proximity greeting, four voiced lines and repaired gate');
  } finally {await browser?.close();server.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
