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
      window.remarks=[];
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){
        if(this.src.endsWith('/navigator-house.mp3'))remarks.push(this);
        return play.call(this);
      };
    });
    await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',
      body:readFileSync(path.join(root,'game.js'),'utf8')+`
        window.houseTest={
          enter:()=>goToIsland(masterIndex,''),
          at(x,y,z){player.position.set(stage.center+x,y,z);masterStation.tick(true,1/60)},
          walk(vx,vz,frames){
            for(let i=0;i<frames;i++)movePlayer(player.position,physics,{dt:1/60,vx,vz,
              limits:{x:[stage.center-10,stage.center+10],z:[-9,9]}},solids);
            return player.position.y;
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
    await page.keyboard.press('KeyE');
    await page.locator('#workshop-dialog[open]').waitFor();
    assert.equal(await page.evaluate(()=>remarks.length),1);
    await page.reload();await enter();
    await page.evaluate(()=>houseTest.at(0,0,0));
    assert.equal(await page.evaluate(()=>remarks.length),0,'visit survives reload');
    assert.deepEqual(errors,[]);
    console.log('PASS: house approach, recorded narration, return visit, four tracking heads, stairs and workshop');
  }finally{await browser?.close();server.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
