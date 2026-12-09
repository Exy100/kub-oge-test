const assert = require('node:assert/strict');
const {readFileSync,writeFileSync} = require('node:fs');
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
        window.oakDetails=()=>{
          const parts=island.children.filter(m=>m.userData.objectId==='tree.field-oak');
          const bounds=new THREE.Box3();
          parts.forEach(m=>bounds.expandByObject(m));
          const trunk=parts.find(m=>m.name==='tree-trunk'),gate=new THREE.Vector3(stage.center-7,1,-8);
          return {sections:parts.length,trunkSolid:solids.includes(trunk),width:bounds.max.x-bounds.min.x,
            height:bounds.max.y,key:trunk.userData.treeKey,gateGap:bounds.distanceToPoint(gate),
            triangles:parts.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0)};
        };
        window.oakPhoto=close=>{
          const shot=camera.clone();
          if(close){shot.position.set(231,3.6,.8);shot.lookAt(226,3.3,-10)}
          else{shot.position.set(236,4.3,12.2);shot.lookAt(234.6,3.0,-7.5)}
          renderer.render(scene,shot);
          return renderer.domElement.toDataURL('image/png').split(',')[1];
        };
        window.campDetails=()=>{
          const camp=island.getObjectByName('expedition-camp');
          const fly=camp.getObjectByName('camp-flysheet'),awning=camp.getObjectByName('camp-side-awning');
          const book=camp.getObjectByName('field-journal');
          const maps=[fly.material.map,fly.material.bumpMap,book.material.map,
            camp.children.find(m=>m.material.map?.image?.src?.endsWith('/ash.webp'))?.material.map];
          return {ready:maps.every(map=>map?.image?.width===768),left:camp.position.x<stage.center,
            covered:new THREE.Box3().setFromObject(awning).containsPoint(
              new THREE.Box3().setFromObject(book).getCenter(new THREE.Vector3()).setY(1.83))};
        };
        window.loadedMineral=()=>{
          const materials=island.getObjectByName('meteor-crystal').material;
          return materials.every(m=>[m.map,m.bumpMap].every(t=>t.image?.width===768));
        };
        window.checkChiselCuts=()=>{
          const face=island.getObjectByName('chisel-marks'),core=island.getObjectByName('meteor-crystal');
          const ray=new THREE.Raycaster(),dir=new THREE.Vector3(0,0,-1);
          face.updateWorldMatrix(true,false);
          const origin=face.parent.position;
          function sample(x,y){
            ray.set(new THREE.Vector3(origin.x+x,origin.y+y,origin.z+4),dir);
            if(ray.intersectObject(core,true).some(hit=>hit.point.z>origin.z))
              throw Error('Original crystal skin still spans the recess');
            const hit=ray.intersectObject(face,false)[0];
            if(!hit)throw Error('Open hole in the cleavage plane');
            return hit.point.z;
          }
          // Both shoulders lie on the same cleavage plane. Their midpoint is
          // the expected surface height at the bottom of each individual cut.
          return [[-.17,.01],[.01,.055],[.19,-.004]].map(([x,y])=>
            (sample(x-.07,y)+sample(x+.07,y))/2-sample(x,y));
        };
        window.surfaceDetails=()=>{
          const core=island.getObjectByName('meteor-crystal');
          const horns=island.children.filter(mesh=>mesh.name==='meteor-horn');
          const area=[0,0];
          for(const mesh of [core,...horns]){
            const vertices=mesh.geometry.attributes.position;
            for(const group of mesh.geometry.groups){
              const tri=new THREE.Triangle();
              for(let i=group.start;i<group.start+group.count;i+=3){
                tri.a.fromBufferAttribute(vertices,i);
                tri.b.fromBufferAttribute(vertices,i+1);
                tri.c.fromBufferAttribute(vertices,i+2);
                area[group.materialIndex]+=tri.getArea();
              }
            }
          }
          const rim=new THREE.Box3().setFromObject(island.getObjectByName('meteor-impact-ring'));
          const width=mesh=>new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()).x;
          return {count:horns.length,stone:area[0]/(area[0]+area[1]),crown:horns.slice(0,2).map(width),
            rim:rim.max.x-rim.min.x,lower:horns.slice(2).map(mesh=>new THREE.Box3().setFromObject(mesh).max.y)};
        };
        window.measureMeteor=firstPerson=>{
          third=!firstPerson;
          frame(last+16);
          const body=island.getObjectByName('meteor-crystal');
          const bounds=new THREE.Box3().setFromObject(body);
          const vertices=body.geometry.attributes.position;
          let highest=0;
          for(let i=1;i<vertices.count;i++) if(vertices.getY(i)>vertices.getY(highest)) highest=i;
          const tip=new THREE.Vector3().fromBufferAttribute(vertices,highest).applyMatrix4(body.matrixWorld).project(camera);
          return {height:bounds.max.y,foot:bounds.min.y,tip:[tip.x,tip.y,tip.z]};
        };
        window.fireVisible=visible=>{
          for(const name of ['meteor-flames','meteor-embers']) island.getObjectByName(name).visible=visible;
        };
        window.flameHeights=seconds=>{
          animateTerrain(seconds,reducedHandMotion.matches);
          const flames=island.getObjectByName('meteor-flames'),matrix=new THREE.Matrix4();
          return Array.from({length:flames.count},(_,i)=>{
            flames.getMatrixAt(i,matrix);
            return new THREE.Vector3().setFromMatrixScale(matrix).y;
          });
        };
        window.meteorFrame=seconds=>{
          animateTerrain(seconds,reducedHandMotion.matches);
          renderer.render(scene,camera);
          return {dust:island.getObjectByName('meteor-dust').visible,pixels:renderer.domElement.toDataURL()};
        };
        window.checkSurfaceFlow=()=>{
          const material=island.getObjectByName('meteor-crystal').material[1];
          animateTerrain(3,false);
          const canvas=document.createElement('canvas');
          canvas.width=renderer.domElement.width;
          canvas.height=renderer.domElement.height;
          const ctx=canvas.getContext('2d',{willReadFrequently:true});
          function shot(t){
            material.userData.arcClock.value=t;
            renderer.render(scene,camera);
            ctx.drawImage(renderer.domElement,0,0);
            return ctx.getImageData(0,0,canvas.width,canvas.height).data;
          }
          const first=shot(1.3),next=shot(2.4);
          material.visible=false;
          const bare=shot(2.4);
          material.visible=true;
          let moving=0;
          for(let i=0;i<next.length;i+=4){
            if(first[i]===next[i] && first[i+1]===next[i+1] && first[i+2]===next[i+2]) continue;
            if(bare[i]===next[i] && bare[i+1]===next[i+1] && bare[i+2]===next[i+2]) return false;
            moving++;
          }
          return moving>10;
        };
        window.atFormerExit=()=>{
          player.position.set(stage.center-2,0,-9);
          return !exitGlow && !nearbyRoute();
        };
        window.walkToForgeGate=()=>{
          player.position.set(returnGlow.position.x,0,returnGlow.position.z+3.2);
          yaw=0;keys.KeyW=true;
          for(let i=0;i<18;i++)frame(last+40);
          keys.KeyW=false;
          return nearbyRoute()?.to;
        };
        window.activeIsland=()=>stage.locationId;
        window.leaveMeadow=()=>{goToIsland(stage.index-1);return typeof animateTerrain};
      `}));
    await page.goto('http://127.0.0.1:8307/game.html');
    await page.locator('#play').click();
    await page.evaluate(()=>openMeadow());
    await page.waitForFunction(()=>campDetails().ready,null,{polling:50});
    assert.deepEqual(await page.evaluate(()=>campDetails()),{ready:true,left:true,covered:true});
    await page.waitForFunction(()=>loadedMineral(),null,{polling:50});
    const oak=await page.evaluate(()=>oakDetails());
    assert.equal(oak.sections,4);
    assert.equal(oak.trunkSolid,true);
    assert.equal(oak.key,'tree:226,-10');
    assert.ok(oak.width>1.3*oak.height && oak.height>6 && oak.gateGap>1.7,JSON.stringify(oak));
    assert.ok(oak.triangles<12000,JSON.stringify(oak));
    if(process.env.OAK_SHOT)for(const [name,close] of [['meadow',false],['close',true]]){
      const png=await page.evaluate(value=>oakPhoto(value),close);
      writeFileSync(process.env.OAK_SHOT+'-'+name+'.png',Buffer.from(png,'base64'));
    }
    const depths=await page.evaluate(()=>checkChiselCuts());
    assert.ok(depths.every(depth=>depth>.02 && depth<.12),'three recessed chisel tracks: '+depths);
    const details=await page.evaluate(()=>surfaceDetails());
    console.log(details);
    assert.equal(details.count,5);
    assert.ok(Math.abs(details.stone-1/3)<.035);
    assert.ok(details.crown.every(width=>width>4.4));
    assert.ok(details.lower.every(y=>y<6.6));
    assert.ok(details.rim>10);
    for(const firstPerson of [false,true]){
      const result=await page.evaluate(mode=>measureMeteor(mode),firstPerson);
      assert.ok(Math.abs(result.height-6*1.7)<1e-5);
      assert.equal(result.foot,0);
      assert.ok(result.tip[0]>0 && result.tip.every(value=>Math.abs(value)<1));
    }
    assert.ok(await page.evaluate(()=>checkSurfaceFlow()));
    const sample=time=>page.evaluate(seconds=>meteorFrame(seconds),time);
    const heights=t=>page.evaluate(seconds=>flameHeights(seconds),t);
    const frames=await page.evaluate(()=>Array.from({length:120},(_,i)=>flameHeights(i*.5)));
    assert.equal(frames[0].length,8);
    const ranges=frames[0].map((_,index)=>frames.map(row=>row[index]));
    for(const values of ranges)assert.ok(Math.max(...values)-Math.min(...values)>.10);
    assert.ok(frames.some(row=>Math.max(...row)-Math.min(...row)>.32));
    await page.evaluate(()=>fireVisible(false));
    const rest=await sample(0), rising=await sample(3), crest=await sample(5.6);
    assert.equal(rest.dust,false);
    assert.equal(crest.dust,true);
    assert.notEqual(rest.pixels,rising.pixels);
    assert.deepEqual(await sample(8),rest);
    await page.evaluate(()=>fireVisible(true));
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.deepEqual(await heights(1),await heights(7));
    assert.deepEqual(await sample(2),await sample(5.6));
    assert.equal((await sample(6)).dust,false);
    assert.equal(await page.evaluate(()=>leaveMeadow()),'undefined');
    await page.evaluate(()=>openMeadow());
    await page.waitForFunction(()=>campDetails().ready,null,{polling:50});
    assert.deepEqual(await page.evaluate(()=>campDetails()),{ready:true,left:true,covered:true});
    await page.waitForFunction(()=>loadedMineral(),null,{polling:50});
    assert.ok(await page.evaluate(()=>atFormerExit()));
    await page.keyboard.press('KeyE');
    assert.equal(await page.evaluate(()=>activeIsland()),'island.meteor-meadow');
    assert.ok(Number.isInteger(await page.evaluate(()=>walkToForgeGate())));
    await page.keyboard.press('KeyE');
    assert.equal(await page.evaluate(()=>activeIsland()),'island.data-forge');
    assert.deepEqual(errors,[]);
    console.log('PASS meteor height, arrival cameras, surface textures, pulse, reduced motion and re-entry.');
  } finally { await browser?.close();server.kill(); }
})().catch(error=>{console.error(error);process.exitCode=1});
