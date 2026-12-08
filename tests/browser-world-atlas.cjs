const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

(async()=>{
  const root=path.resolve(__dirname,'..'),port=8396;
  const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  let browser;
  try{
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:1280,height:820}});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('response',response=>{if(response.status()>=400)errors.push(response.url())});
    await page.addInitScript(()=>{requestAnimationFrame=()=>0;localStorage.setItem('kub.navigator.v1','27')});
    await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',
      body:readFileSync(path.join(root,'game.js'),'utf8')+`
        window.atlasTest={
          readyGate(){stage.unlocked=true;player.position.set(0,0,-1)},
          go:id=>goToIsland(LOCATIONS.findIndex(loc=>loc.id===id)),
          player:()=>stage.locationId
        };
      `}));
    const dialog=page.locator('#world-atlas'),pins=dialog.locator('.atlas-pin');
    const key=code=>page.keyboard.press(code);
    const open=async()=>{await key('KeyM');assert.ok(await dialog.isVisible())};
    const current=()=>dialog.locator('.atlas-pin[aria-current="location"]').getAttribute('data-place');
    const pin=id=>dialog.locator('[data-place="island.'+id+'"]');
    await page.goto('http://127.0.0.1:'+port+'/game.html');
    await key('KeyM');assert.ok(await dialog.isHidden());
    await page.locator('#play').click();await open();
    assert.equal(await current(),'island.dreamers');
    assert.equal(await pins.count(),1);
    const islands=dialog.locator('.atlas-islands image');
    const discovered=()=>islands.evaluateAll(nodes=>nodes.map(node=>node.dataset.island));
    assert.deepEqual(await discovered(),['island.dreamers']);
    assert.equal(await dialog.locator('.atlas-routes').getAttribute('d'),'');
    await key('KeyE');assert.equal(await page.evaluate(()=>atlasTest.player()),'island.dreamers');
    await key('KeyM');assert.ok(await dialog.isHidden());
    await page.evaluate(()=>atlasTest.readyGate());await key('KeyE');await open();
    assert.equal(await current(),'island.turtle');assert.equal(await pins.count(),2);
    assert.deepEqual(await discovered(),['island.dreamers','island.turtle']);
    assert.equal(await dialog.locator('.atlas-exits button').innerText(),'Остров мечтателей');
    await pin('dreamers').click();assert.equal(await dialog.locator('.atlas-name').innerText(),'Остров мечтателей');
    await dialog.getByRole('button',{name:'Показать мою локацию'}).click();
    assert.equal(await dialog.locator('.atlas-status').innerText(),'Вы здесь');
    await dialog.getByRole('button',{name:'Приблизить карту'}).click();
    const sheet=dialog.locator('.atlas-sheet'),left=()=>sheet.evaluate(el=>el.offsetLeft);
    const before=await left(),area=await dialog.locator('.atlas-viewport').boundingBox();
    await page.mouse.move(area.x+area.width/2,area.y+50);await page.mouse.down();
    await page.mouse.move(area.x+area.width/2-100,area.y+50);await page.mouse.up();
    assert.ok(await left()<before);
    await key('Escape');assert.ok(await dialog.isHidden());
    await key('KeyB');await key('KeyM');assert.ok(await dialog.isHidden());await key('Escape');
    await page.reload();await page.locator('#play').click();await open();
    assert.equal(await current(),'island.dreamers');assert.equal(await pins.count(),2);await key('KeyM');
    // A non-linear visit opens only that region. The Master's portal connects to the meadow.
    await page.evaluate(()=>atlasTest.go('island.master-x'));await open();
    assert.equal(await pins.count(),3);assert.equal(await dialog.locator('.atlas-exits button').count(),0);
    await key('KeyM');
    await page.evaluate(()=>{
      for(const id of ['processor-lab','data-forge','three-arches','discovery-garden','meteor-meadow'])atlasTest.go('island.'+id);
    });
    await open();assert.equal(await pins.count(),8);
    const exits=dialog.locator('.atlas-exits button');
    assert.equal(await exits.count(),2);
    assert.ok(!(await exits.allTextContents()).includes('Остров трёх арок'));
    await pin('three-arches').click();
    assert.ok((await exits.allTextContents()).includes('Метеоритная поляна'));
    await pin('meteor-meadow').click();
    assert.equal((await dialog.locator('.atlas-routes').getAttribute('d')).split('M').length-1,7);
    const terrain=await islands.evaluateAll(async nodes=>Promise.all(nodes.map(async node=>{
      const src=node.getAttribute('href'),image=new Image();
      image.src=src;await image.decode();
      const {x,y,width,height}=node.getBBox();
      return {id:node.dataset.island,src,x,y,width,height};
    })));
    assert.equal(terrain.length,8);
    assert.equal(new Set(terrain.map(island=>island.src)).size,8);
    for(const [i,a] of terrain.entries()){
      for(const b of terrain.slice(i+1)){
        const waterGap=Math.max(b.x-a.x-a.width,a.x-b.x-b.width,b.y-a.y-a.height,a.y-b.y-b.height);
        assert.ok(waterGap>=8,'water between '+a.id+' and '+b.id);
      }
    }
    if(process.env.ATLAS_SCREENSHOT)await dialog.screenshot({path:process.env.ATLAS_SCREENSHOT});
    await page.setViewportSize({width:390,height:844});
    assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1 && d.getBoundingClientRect().height<=innerHeight));
    if(process.env.ATLAS_MOBILE)await dialog.screenshot({path:process.env.ATLAS_MOBILE});
    await dialog.getByRole('button',{name:'Приблизить карту'}).click();
    const mobileBounds=await dialog.locator('.atlas-viewport').boundingBox(),mobileLeft=await left();
    await page.mouse.move(mobileBounds.x+90,mobileBounds.y+80);await page.mouse.down();
    await page.mouse.move(mobileBounds.x+150,mobileBounds.y+80);await page.mouse.up();
    assert.ok(await left()>mobileLeft);
    await dialog.getByRole('button',{name:'Показать мою локацию'}).click();
    assert.equal(await dialog.locator('.atlas-name').innerText(),'Метеоритная поляна');
    await key('KeyM');await page.evaluate(()=>document.exitPointerLock?.());
    await page.locator('#atlas-open').click();assert.ok(await dialog.isVisible());
    await dialog.locator('.atlas-close').click();assert.ok(await dialog.isHidden());
    await page.keyboard.down('KeyQ');await key('KeyA');await page.keyboard.up('KeyQ');
    const cheats=page.locator('#cheat-menu');
    await cheats.locator('[data-reset-scans]').click();await key('Escape');await open();
    assert.equal(await pins.count(),8,'daily scan reset preserves the permanent atlas');
    await key('KeyM');
    await page.keyboard.down('KeyQ');await key('KeyA');await page.keyboard.up('KeyQ');
    await cheats.locator('#cheat-reset').click();
    await cheats.getByRole('button',{name:'Подтвердить сброс'}).press('Enter');
    await page.waitForFunction(()=>atlasTest.player()==='island.dreamers',null,{polling:50});
    await key('Escape');await open();
    assert.equal(await pins.count(),1,'full progress reset rediscovers the starting island');
    assert.deepEqual(errors,[]);
    console.log('PASS world atlas discovery, real portal, persistence, branching routes, modal input, pan, zoom and narrow screen');
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
