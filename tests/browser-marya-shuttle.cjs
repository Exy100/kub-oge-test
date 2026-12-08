const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

(async()=>{
  const root=path.resolve(__dirname,'..'),port=8873;
  const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  let browser;
  try{
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:390,height:760},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{
      localStorage.setItem('kub.navigator.v1','27');requestAnimationFrame=()=>0;
      window.engineStarts=[];
      const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.start=function(when,offset){
        window.engineStarts.push({node:this,offset,clock:this.context.currentTime});window.engineActive=true;
        return start.call(this,when,offset);
      };
      AudioBufferSourceNode.prototype.stop=function(...args){window.engineActive=false;return stop.apply(this,args)};
    });
    await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',
      body:readFileSync(path.join(root,'game.js'),'utf8')+`
        window.flightTest={
          talk(){
            goToIsland(meadowIndex,'');
            stage.defense.phase='won';stage.defense.time=60;
            stage.defense.robots.forEach(robot=>robot.hp=0);
            order.received=true;meadowDefense.tick(.04,true,false);
            player.position.copy(meadowDefense.pilotPosition());player.position.z+=1.2;
            meteorJournal.interact();
          },
          sync(){shuttle?.tick(0)},
          advance(n){for(let i=0;i<n && shuttle;i++)shuttle.tick(.04)},
          async realtime(seconds){
            const from=performance.now();let prev=from;
            const render=renderer.render;renderer.render=()=>{};
            try{
              while(prev-from<seconds*1000){
                await new Promise(resolve=>setTimeout(resolve,175));
                const now=performance.now();frame(last+now-prev);prev=now;
              }
            }finally{renderer.render=render}
          },
          slowFrames(n){
            const render=renderer.render;renderer.render=()=>{};
            try{for(let i=0;i<n && shuttle;i++)frame(last+200)}finally{renderer.render=render}
          },
          noseClosed(){
            const hull=scene.getObjectByName('marya-passenger-shuttle').children[0];
            hull.updateWorldMatrix(true,false);
            const intersects=(x,y,z,dx,dy,dz)=>{
              const origin=new THREE.Vector3(x,y,z).applyMatrix4(hull.matrixWorld);
              const dir=new THREE.Vector3(dx,dy,dz).transformDirection(hull.matrixWorld);
              return new THREE.Raycaster(origin,dir).intersectObject(hull,false)[0]?.distance;
            };
            return [-.4,0,.4].every(x=>intersects(x,.45,3,0,0,-1)<1.8)
              && intersects(0,-1.2,0,0,1,0)>2;
          },
          state(){return [stage.locationId,player.position.toArray(),scene.getObjectsByProperty('name','marya-passenger-shuttle').length]}
        };`}));
    const flight=page.locator('#shuttle-flight');
    await page.goto('http://127.0.0.1:'+port+'/game.html');await page.locator('#play').click();
    async function board(){
      await page.evaluate(()=>flightTest.talk());
      await page.getByRole('button',{name:'Сесть на корабль'}).click();
      assert.ok(await flight.isVisible());
    }
    async function verifyLanding(){
      assert.ok(!await flight.isVisible());
      assert.deepEqual(await page.evaluate(()=>flightTest.state()),['island.master-x',[300,0,5],0]);
      assert.ok(await page.evaluate(()=>!engineActive));
    }
    await board();
    assert.ok(await page.evaluate(()=>flightTest.noseClosed()));
    await page.waitForFunction(()=>{flightTest.advance(1);return window.engineActive},null,{polling:50});
    assert.deepEqual(await page.evaluate(()=>{const {node}=engineStarts.at(-1);return [node.loop,node.playbackRate.value,node.buffer.duration.toFixed(1)]}),[false,1,'8.3']);
    const firstOffset=await page.evaluate(()=>engineStarts.at(-1).offset);
    await page.evaluate(()=>flightTest.advance(40));
    const before=await page.evaluate(()=>flightTest.state());
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));flightTest.advance(300);
    });
    assert.deepEqual(await page.evaluate(()=>flightTest.state()),before);
    assert.ok(await page.evaluate(()=>!engineActive));
    await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
    const resumedAt=await page.evaluate(()=>{flightTest.sync();return engineStarts.at(-1).offset});
    assert.ok(Math.abs(resumedAt-firstOffset-1.6)<.001,'short track resumes at its real-time offset');
    await page.keyboard.press('Escape');await verifyLanding();
    await board();await page.evaluate(()=>flightTest.advance(145));
    assert.equal((await page.evaluate(()=>flightTest.state()))[0],'island.master-x');
    await flight.getByRole('button',{name:'Пропустить полёт'}).click();await verifyLanding();
    await page.emulateMedia({reducedMotion:'no-preference'});
    await board();
    await page.waitForFunction(()=>{flightTest.sync();return window.engineActive},null,{polling:50});
    assert.deepEqual(await page.evaluate(()=>{
      const {node}=engineStarts.at(-1);return [node.playbackRate.value,node.buffer.duration.toFixed(1)];
    }),[1,'16.6']);
    const midpoint=await page.evaluate(async()=>{
      const starts=engineStarts.length,voice=engineStarts.at(-1);
      await flightTest.realtime(8.6);
      return {played:voice.node.context.currentTime-voice.clock+voice.offset,
        restarts:engineStarts.length-starts,active:window.engineActive};
    });
    assert.ok(midpoint.played>8,'audio clock crossed the former loop point');
    assert.equal(midpoint.restarts,0,'uninterrupted engine at low frame rate');
    assert.ok(midpoint.active);
    assert.match(await flight.textContent(),/Курс на мастерскую/);
    await page.evaluate(()=>flightTest.slowFrames(6));
    assert.match(await flight.textContent(),/Подлетаем к лесной мастерской/);
    await page.evaluate(()=>flightTest.slowFrames(37));await verifyLanding();
    assert.deepEqual(errors,[]);
    console.log('PASS: closed nose, clear lift, continuous engine across mid-flight, low FPS, reduced motion, hidden tab, skip and arrival');
  }finally{await browser?.close();server.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
