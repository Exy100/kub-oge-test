const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {chromium} = require('playwright');

(async () => {
  const root = path.resolve(__dirname,'..');
  const server = spawn('python3',['-m','http.server','8307','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  let browser;
  try {
    browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    const page = await browser.newPage({viewport:{width:960,height:640}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',msg=>{if(msg.text().includes('Shader Error')) errors.push(msg.text())});
    await page.addInitScript(()=>{requestAnimationFrame=()=>0;localStorage.setItem('kub.navigator.v1','27')});
    await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',
      body:readFileSync(path.join(root,'game.js'),'utf8')+`
        window.openMeadow=()=>goToIsland(stages.find(s=>s.locationId==='island.meteor-meadow').index);
        window.loadedMineral=()=>{
          const material=island.getObjectByName('meteor-crystal').material;
          return [material.map,material.bumpMap].every(texture=>texture.image?.width===768);
        };
        window.measureMeteor=firstPerson=>{
          third=!firstPerson;
          frame(last+16);
          const body=island.getObjectByName('meteor-crystal');
          const bounds=new THREE.Box3().setFromObject(body);
          const tip=new THREE.Vector3(body.position.x+.62,bounds.max.y,body.position.z-.42).project(camera);
          return {height:bounds.max.y,foot:bounds.min.y,tip:[tip.x,tip.y,tip.z]};
        };
        window.meteorFrame=seconds=>{
          animateTerrain(seconds,reducedHandMotion.matches);
          renderer.render(scene,camera);
          return {dust:island.getObjectByName('meteor-dust').visible,pixels:renderer.domElement.toDataURL()};
        };
        window.leaveMeadow=()=>{goToIsland(stage.index-1);return typeof animateTerrain};
      `}));
    await page.goto('http://127.0.0.1:8307/game.html');
    await page.locator('#play').click();
    await page.evaluate(()=>openMeadow());
    await page.waitForFunction(()=>loadedMineral(),null,{polling:50});
    for(const firstPerson of [false,true]){
      const result=await page.evaluate(mode=>measureMeteor(mode),firstPerson);
      assert.ok(Math.abs(result.height-6*1.7)<1e-5);
      assert.equal(result.foot,0);
      assert.ok(result.tip[0]>0 && result.tip.every(value=>Math.abs(value)<1));
    }
    const sample=time=>page.evaluate(seconds=>meteorFrame(seconds),time);
    const rest=await sample(0), rising=await sample(3), crest=await sample(5.6);
    assert.equal(rest.dust,false);
    assert.equal(crest.dust,true);
    assert.notEqual(rest.pixels,rising.pixels);
    assert.deepEqual(await sample(8),rest);
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.deepEqual(await sample(2),await sample(5.6));
    assert.equal((await sample(6)).dust,false);
    assert.equal(await page.evaluate(()=>leaveMeadow()),'undefined');
    await page.evaluate(()=>openMeadow());
    await page.waitForFunction(()=>loadedMineral(),null,{polling:50});
    assert.deepEqual(errors,[]);
    console.log('PASS meteor height, arrival cameras, surface textures, pulse, reduced motion and re-entry.');
  } finally { await browser?.close();server.kill(); }
})().catch(error=>{console.error(error);process.exitCode=1});
