const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');

(async()=>{
  const root=path.resolve(__dirname,'..');
  const server=spawn('python3',['-m','http.server','8368','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:940,height:640}});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{requestAnimationFrame=()=>0;localStorage.setItem('kub.navigator.v1','27')});
    await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,'game.js'),'utf8')+`
      window.imprintTest={
        enter(){goToIsland(3);forgeState.bytes=4},
        near(){player.position.set(86,0,-3.55)},
        deposit(i){const pad=forge.cells[i];player.position.set(pad.position.x,0,pad.position.z+1);
          camera.position.copy(pad.position);camera.position.y=3;camera.lookAt(pad.position);
          scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);act(0)},
        state(){const arc=island.getObjectByName('imprint-discharge');
          return {lit:island.getObjectsByProperty('name','imprint-vein').map(v=>v.material.color.getHex()===0xb47bba),
            wall:solids.some(m=>m.name==='imprint-seal'),flash:arc.visible,open:island.getObjectByName('imprint-open-sill').visible}},
        tick(dt,reduced){forge.update(player.position,1,true,true,reduced,dt)},
        completeDiagnostics(){forgeState.bugs.forEach(b=>{b.hp=0;b.solved=3});},
        id(){return stage.locationId},
        back(){player.position.copy(returnGlow.position);player.position.y=0},
        forward(){player.position.copy(exitGlow.position);player.position.y=0},
        reset(){forge.reset()},
        palette(){
          const visible=player.visible;
          player.visible=false;camera.position.set(88.1,2.35,2.95);camera.lookAt(87.35,1.64,-4);
          renderer.render(scene,camera);player.visible=visible;
          const frame=document.createElement('canvas');frame.width=940;frame.height=640;
          const ctx=frame.getContext('2d');ctx.drawImage(renderer.domElement,0,0,940,640);
          return [[300,195],[410,195]].map(([x,y])=>{
            const sample=ctx.getImageData(x-4,y-4,9,9).data;
            return [0,1,2].map(channel=>{
              const values=[];
              for(let i=channel;i<sample.length;i+=4)values.push(sample[i]);
              return values.sort((a,b)=>a-b)[40];
            });
          });
        },
        loaded(){return island.getObjectByName('imprint-amethyst').material.map.image?.width>1}
      }`}));
    await page.goto('http://127.0.0.1:8368/game.html');await page.click('#play');
    await page.evaluate(()=>imprintTest.enter());
    const state=()=>page.evaluate(()=>imprintTest.state());
    const travel=async where=>{await page.evaluate(k=>imprintTest[k](),where);await page.keyboard.press('KeyE');return page.evaluate(()=>imprintTest.id())};
    await page.waitForFunction(()=>imprintTest.loaded(),null,{polling:50});
    // Sample broad faces in the game renderer under the actual forge lighting.
    // The approved concept has dusty rose-grey stone and a deep plum cut.
    const palette=await page.evaluate(()=>imprintTest.palette());
    const reference=[[169,148,138],[66,39,72]];
    palette.forEach((rgb,i)=>rgb.forEach((channel,j)=>
      assert.ok(Math.abs(channel-reference[i][j])<=18,'rendered palette '+JSON.stringify(palette))));
    const expected=[false,false,false,false];
    for(const i of [3,1,0,2]){
      await page.evaluate(i=>imprintTest.deposit(i),i);
      expected[i]=true;
      assert.deepEqual(await state(),{lit:expected,wall:true,flash:false,open:false});
    }
    assert.deepEqual((await state()).lit,[true,true,true,true]);
    assert.equal(await travel('near'),'island.data-forge');
    await page.evaluate(()=>imprintTest.reset());
    await page.evaluate(()=>{imprintTest.enter();imprintTest.completeDiagnostics()});
    for(const i of [2,0,3,1])await page.evaluate(i=>imprintTest.deposit(i),i);
    assert.deepEqual(await state(),{lit:[true,true,true,true],wall:false,flash:true,open:true});
    await page.evaluate(()=>imprintTest.tick(.2,false));assert.equal((await state()).flash,true);
    await page.evaluate(()=>imprintTest.tick(.45,false));assert.equal((await state()).flash,false);
    await page.evaluate(()=>{imprintTest.reset();imprintTest.enter();imprintTest.completeDiagnostics();[0,1,2,3].forEach(i=>imprintTest.deposit(i))});
    await page.evaluate(()=>imprintTest.tick(.1,true));assert.equal((await state()).flash,false);
    assert.equal(await travel('near'),'island.meteor-meadow');
    assert.equal(await travel('forward'),'island.three-arches');
    assert.equal(await travel('back'),'island.meteor-meadow');
    assert.equal(await travel('back'),'island.data-forge');
    assert.deepEqual(await state(),{lit:[true,true,true,true],wall:false,flash:false,open:true});
    await page.evaluate(()=>imprintTest.reset());
    assert.deepEqual(await state(),{lit:[false,false,false,false],wall:true,flash:false,open:false});
    assert.deepEqual(errors,[]);console.log('PASS four independent veins, two unlock conditions, reduced motion, route in both directions and reset');
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
