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
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){
        if(this.loop && this.src.endsWith('/marya-gravity-pulse.mp3'))window.engine=this;
        return play.call(this);
      };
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
          advance(n){for(let i=0;i<n && shuttle;i++)shuttle.tick(.04)},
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
      assert.ok(await page.evaluate(()=>engine.paused));
    }
    await board();
    await page.evaluate(()=>flightTest.advance(40));
    const before=await page.evaluate(()=>flightTest.state());
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));flightTest.advance(300);
    });
    assert.deepEqual(await page.evaluate(()=>flightTest.state()),before);
    assert.ok(await page.evaluate(()=>engine.paused));
    await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
    await page.keyboard.press('Escape');await verifyLanding();
    await board();await page.evaluate(()=>flightTest.advance(145));
    assert.equal((await page.evaluate(()=>flightTest.state()))[0],'island.master-x');
    await flight.getByRole('button',{name:'Пропустить полёт'}).click();await verifyLanding();
    assert.deepEqual(errors,[]);
    console.log('PASS: reduced-motion boarding, hidden-tab pause, skip on either island and repeat flight');
  }finally{await browser?.close();server.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
