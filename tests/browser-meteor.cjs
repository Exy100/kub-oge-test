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
          const materials=island.getObjectByName('meteor-crystal').material;
          return materials.every(m=>[m.map,m.bumpMap].every(t=>t.image?.width===768)) &&
            island.getObjectByName('amethyst-interior').material.emissiveMap.image?.width===512;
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
          const tip=new THREE.Vector3(body.position.x+.62,bounds.max.y,body.position.z-.42).project(camera);
          return {height:bounds.max.y,foot:bounds.min.y,tip:[tip.x,tip.y,tip.z]};
        };
        window.meteorFrame=seconds=>{
          animateTerrain(seconds,reducedHandMotion.matches);
          renderer.render(scene,camera);
          return {dust:island.getObjectByName('meteor-dust').visible,pixels:renderer.domElement.toDataURL()};
        };
        window.glowDetails=()=>{
          const meshes=island.children.filter(m=>m.name==='meteor-crystal' || m.name==='meteor-horn');
          const cores=meshes.map(m=>m.getObjectByName('amethyst-interior'));
          const peaks=[];
          let step=0,previous=0;
          for(let i=0;i<36*60;i++){
            animateTerrain(i/60,reducedHandMotion.matches);
            const level=cores[0].material.emissiveIntensity;
            if(i) step=Math.max(step,Math.abs(level-previous));
            previous=level;
            const slot=Math.floor(i/540);
            peaks[slot]=Math.max(peaks[slot]||0,level);
          }
          return {peaks,step,shells:meshes.every(m=>m.material[1].transparent &&
            m.material[1].opacity>0 && m.material[1].opacity<1 && !m.material[1].depthWrite),
            cores:cores.every(m=>m.material.depthWrite && !m.material.transparent)};
        };
        window.leaveMeadow=()=>{goToIsland(stage.index-1);return typeof animateTerrain};
      `}));
    await page.goto('http://127.0.0.1:8307/game.html');
    await page.locator('#play').click();
    await page.evaluate(()=>openMeadow());
    await page.waitForFunction(()=>loadedMineral(),null,{polling:50});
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
    const glow=await page.evaluate(()=>glowDetails());
    assert.ok(glow.shells && glow.cores);
    assert.ok(glow.step<.04 && glow.step>0);
    assert.ok(Math.max(...glow.peaks)-Math.min(...glow.peaks)>.001);
    const sample=time=>page.evaluate(seconds=>meteorFrame(seconds),time);
    const rest=await sample(0), rising=await sample(3), crest=await sample(5.6);
    assert.equal(rest.dust,false);
    assert.equal(crest.dust,true);
    assert.notEqual(rest.pixels,rising.pixels);
    assert.deepEqual(await sample(0),rest);
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal((await page.evaluate(()=>glowDetails())).step,0);
    assert.deepEqual(await sample(2),await sample(5.6));
    assert.equal((await sample(6)).dust,false);
    assert.equal(await page.evaluate(()=>leaveMeadow()),'undefined');
    await page.evaluate(()=>openMeadow());
    await page.waitForFunction(()=>loadedMineral(),null,{polling:50});
    assert.deepEqual(errors,[]);
    console.log('PASS meteor height, arrival cameras, surface textures, pulse, reduced motion and re-entry.');
  } finally { await browser?.close();server.kill(); }
})().catch(error=>{console.error(error);process.exitCode=1});
