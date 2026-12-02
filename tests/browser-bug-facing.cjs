const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');

(async()=>{
  const root=path.resolve(__dirname,'..');
  const server=spawn('python3',['-m','http.server','8358','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('console',msg=>{if(/shader error|validate_status false/i.test(msg.text()))errors.push(msg.text())});
    await page.addInitScript(()=>{requestAnimationFrame=()=>0;localStorage.setItem('kub.navigator.v1','27')});
    await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,'game.js'),'utf8')+`
      window.detectTest={
        enter(level,index){
          goToIsland(level);
          this.bug=island.getObjectByName((level===1?'repair-bug-':'forge-bug-')+index);
          const g=this.bug, yaw=g.rotation.y;this.start=yaw;
          this.away=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
          this.origin=g.position.clone();
          this.approach(3);
          player.visible=false;
          renderer.setPixelRatio(1);renderer.setSize(520,340,false);
          camera.aspect=520/340;camera.updateProjectionMatrix();
          camera.position.copy(g.position).addScaledVector(this.away,3.1);
          camera.position.x+=.55*this.away.z;camera.position.z-=.55*this.away.x;
          camera.position.y=2.4;camera.lookAt(g.position.x,.64,g.position.z);
        },
        approach(range){player.position.copy(this.bug.position).addScaledVector(this.away,range)},
        tick(dt,reduced=false){
          if(workshop)workshop.tick(dt,true,reduced);
          if(forge)forge.update(player.position,dt,true,true,reduced,dt);
        },
        render(){renderer.render(scene,camera)},
        read(){
          const g=this.bug,fx=g.getObjectByName('bug-alert');
          const target=Math.atan2(player.position.x-g.position.x,player.position.z-g.position.z);
          return {facing:Math.cos(target-g.rotation.y),turned:Math.cos(this.start-g.rotation.y),
            drift:g.position.distanceTo(this.origin),on:fx.visible,floor:fx.children[0].visible};
        }
      };`}));
    await page.goto('http://127.0.0.1:8358/game.html');
    await page.click('#play');
    for(const level of [1,3])for(const bug of [0,1]){
      await page.evaluate(([level,bug])=>detectTest.enter(level,bug),[level,bug]);
      const result=await page.evaluate(()=>{
        const test=detectTest;
        test.tick(1/60);const far=test.read();
        test.approach(.85);test.tick(1/60);test.render();const start=test.read();
        for(let i=0;i<19;i++)test.tick(1/60);
        test.render();const turned=test.read();
        for(let i=0;i<40;i++)test.tick(1/60);
        const expired=test.read();
        test.approach(4);
        for(let i=0;i<28;i++)test.tick(1/60);
        test.approach(.85);test.tick(1/60,true);test.render();
        return {far,start,turned,expired,quiet:test.read()};
      });
      assert.equal(result.far.on,false);
      // An orange bug already starts turning during the first frame at three cells.
      assert.ok(result.start.on && result.start.floor && result.start.turned>Math.cos(2*14/60));
      if(level===3 || bug===0)assert.ok(result.expired.drift<1e-6,'guard stays planted after the reaction');
      assert.ok(result.turned.on && result.turned.facing>.999);
      assert.equal(result.expired.on,false);
      assert.ok(result.quiet.on && !result.quiet.floor);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS both workshop and both forge beetles face a player behind them, render one alert and rearm in reduced motion');
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
