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
      window.riftTest={
        enter(){goToIsland(3);forgeState.bytes=4},
        near(){player.position.set(86,0,-3.55)},
        deposit(i){const pad=forge.cells[i];player.position.set(pad.position.x,0,pad.position.z+1);
          camera.position.copy(pad.position);camera.position.y=3;camera.lookAt(pad.position);
          scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);act(0)},
        state(){const arc=island.getObjectByName('rift-discharge');
          return {lit:island.getObjectsByProperty('name','rift-vein').map(v=>v.material.color.getHex()===0xffd3ff),
            wall:solids.some(m=>m.name==='rift-seal'),flash:arc.visible,open:island.getObjectByName('rift-open-sill').visible}},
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
          return [[303,215],[550,165],[365,348]].map(([x,y])=>{
            const sample=ctx.getImageData(x-4,y-4,9,9).data;
            return [0,1,2].map(channel=>{
              const values=[];
              for(let i=channel;i<sample.length;i+=4)values.push(sample[i]);
              return values.sort((a,b)=>a-b)[40];
            });
          });
        },
        loaded(){return ['rift-basalt','rift-amethyst'].every(name=>{
          const mat=island.getObjectByName(name).material;
          return mat.map.image?.width>1 && mat.bumpMap.image?.width>1;
        })},
        silhouette(){
          const root=island.getObjectByName('forge-rift');
          const solids=root.children.filter(m=>['rift-amethyst','rift-basalt'].includes(m.name));
          root.updateMatrixWorld(true);
          const samples=[[0,1],[0,2.4],[0,3.28],[-.4,2.05],[-.4,2.61],[.45,1.72],[.45,2.52],[1.41,3.13],[-1.81,1.72]];
          return [1,-1].map(side=>samples.map(([x,y])=>{
            const ray=new THREE.Raycaster(new THREE.Vector3(root.position.x+x,y,root.position.z+3*side),new THREE.Vector3(0,0,-side));
            return ray.intersectObjects(solids,false)[0]?.object.name || null;
          }));
        },
        rearHardware(){
          const names=['rift-basalt','rift-amethyst','rift-strap','rift-bolt-shoe','rift-washer','rift-bolt'];
          const parts=names.flatMap(name=>island.getObjectsByProperty('name',name));
          island.updateMatrixWorld(true);
          const result=[];
          for(const side of [-1,1]){
            const x=forge.exit.x+(side<0?-1.63:1.76),y=side<0?1.24:1.73;
            for(const angle of [-.23,0,.23]){
              const dir=new THREE.Vector3(angle,0,1).normalize();
              // Scan the exposed strap on both sides of the shoe, then the shoe and bolt itself.
              for(const offset of [-.38,.09,0,-.14]){
                const origin=new THREE.Vector3(x+side*offset,y,forge.exit.z-.69).addScaledVector(dir,-2);
                result.push(new THREE.Raycaster(origin,dir).intersectObjects(parts,false)[0]?.object.name);
              }
            }
          }
          return result;
        },
        cameraDistance(x,side){
          const eye=new THREE.Vector3(forge.exit.x+x,1.62,forge.exit.z+1.65*side);
          const facing=new THREE.Vector3(0,0,side),state=createFollowState();
          followCamera(camera.clone(),eye,facing,[...solids,...cameraObstacles],state);
          return state.distance;
        },
        walk(x,side){
          const pos=new THREE.Vector3(forge.exit.x+x,0,forge.exit.z+side*1.5);
          const motion=createPhysicsState();
          for(let i=0;i<35;i++)movePlayer(pos,motion,{dt:.025,vz:-side*4,
            limits:{x:[70,100],z:[-14,14]}},solids);
          return (pos.z-forge.exit.z)*side;
        }
      }`}));
    await page.goto('http://127.0.0.1:8368/game.html');await page.click('#play');
    await page.evaluate(()=>riftTest.enter());
    const state=()=>page.evaluate(()=>riftTest.state());
    const travel=async where=>{await page.evaluate(k=>riftTest[k](),where);await page.keyboard.press('KeyE');return page.evaluate(()=>riftTest.id())};
    await page.waitForFunction(()=>riftTest.loaded(),null,{polling:50});
    // Sample broad faces in the game renderer under the actual forge lighting.
    // Basalt rind, the broad amethyst crown and the recessed left seam in concept 10.
    const palette=await page.evaluate(()=>riftTest.palette());
    const reference=[[70,60,68],[117,72,123],[89,53,98]];
    palette.forEach((rgb,i)=>rgb.forEach((channel,j)=>
      assert.ok(Math.abs(channel-reference[i][j])<=18,'rendered palette '+JSON.stringify(palette))));
    assert.deepEqual(await page.evaluate(()=>riftTest.rearHardware()),
      Array.from({length:6},()=>['rift-strap','rift-strap','rift-bolt-shoe','rift-bolt']).flat(),
      'both rear straps and bolt heads remain visible above the basalt from three angles');
    const faces=await page.evaluate(()=>riftTest.silhouette());
    for(const view of faces)assert.deepEqual(view,[null,null,null,null,'rift-amethyst',null,'rift-amethyst','rift-amethyst','rift-basalt']);
    for(const side of [-1,1])assert.ok(await page.evaluate(s=>riftTest.walk(0,s)>0,side),'closed threshold is solid');
    const expected=[false,false,false,false];
    for(const i of [3,1,0,2]){
      await page.evaluate(i=>riftTest.deposit(i),i);
      expected[i]=true;
      assert.deepEqual(await state(),{lit:expected,wall:true,flash:false,open:false});
    }
    assert.deepEqual((await state()).lit,[true,true,true,true]);
    assert.equal(await travel('near'),'island.data-forge');
    await page.evaluate(()=>riftTest.reset());
    await page.evaluate(()=>{riftTest.enter();riftTest.completeDiagnostics()});
    for(const i of [2,0,3,1])await page.evaluate(i=>riftTest.deposit(i),i);
    assert.deepEqual(await state(),{lit:[true,true,true,true],wall:false,flash:true,open:true});
    for(const side of [-1,1]){
      assert.ok(await page.evaluate(s=>riftTest.walk(0,s)<-1,side),'walking through the open rift');
      assert.ok(await page.evaluate(s=>riftTest.cameraDistance(0,s)>2,side),'camera can look through the gap');
      assert.ok(await page.evaluate(s=>riftTest.cameraDistance(-1.55,s)<1.6,side),'camera retracts at the basalt');
      for(const x of [-1.55,1.55])assert.ok(await page.evaluate(([x,s])=>riftTest.walk(x,s)>0,[x,side]),'solid foot of each outcrop');
    }
    await page.evaluate(()=>riftTest.tick(.2,false));assert.equal((await state()).flash,true);
    await page.evaluate(()=>riftTest.tick(.45,false));assert.equal((await state()).flash,false);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.evaluate(()=>{riftTest.reset();riftTest.enter();riftTest.completeDiagnostics();[0,1,2,3].forEach(i=>riftTest.deposit(i))});
    assert.equal((await state()).flash,false,'no flash on the unlock frame in reduced motion');
    await page.evaluate(()=>riftTest.tick(.1,true));assert.equal((await state()).flash,false);
    assert.equal(await travel('near'),'island.meteor-meadow');
    assert.equal(await travel('forward'),'island.three-arches');
    assert.equal(await travel('back'),'island.meteor-meadow');
    assert.equal(await travel('back'),'island.data-forge');
    assert.deepEqual(await state(),{lit:[true,true,true,true],wall:false,flash:false,open:true});
    await page.evaluate(()=>riftTest.reset());
    assert.deepEqual(await state(),{lit:[false,false,false,false],wall:true,flash:false,open:false});
    assert.deepEqual(errors,[]);console.log('PASS four independent veins, two unlock conditions, reduced motion, route in both directions and reset');
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
