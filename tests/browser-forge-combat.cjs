const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname,'..');
  const server = spawn('python3',['-m','http.server','8342','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
    const page = await browser.newPage({viewport:{width:390,height:760}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
    await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',body:
      fs.readFileSync(path.join(root,'game.js'),'utf8')+`
      window.combatTest={
        enter(){goToIsland(stages.find(s=>s.locationId==='island.data-forge').index)},
        leave(){goToIsland(0)},
        closeIn(){const g=island.getObjectByName('forge-bug-0');player.position.set(g.position.x,0,g.position.z+.6);yaw=player.rotation.y=0},
        bareHands(){bag.equip('battle','weapon',null);refreshStrike()},
        snapshot(){return forgeState.bugs.map(b=>[b.hp,b.solved])}
      };`}));
    await page.goto('http://127.0.0.1:8342/game.html');
    if(await page.locator('#play').isDisabled())await page.locator('#welcome [data-navigator="27"]').click();
    await page.locator('#play').click();
    await page.evaluate(()=>{combatTest.enter();combatTest.closeIn();combatTest.bareHands()});
    await page.keyboard.press('KeyL');
    await page.keyboard.press('KeyE');
    const dialog=page.locator('#workshop-dialog');
    assert.equal(await dialog.isVisible(),false);
    for(let i=0;i<20;i++){
      await page.keyboard.press('Digit1');
      assert.deepEqual(await page.evaluate(()=>combatTest.snapshot()),[[19-i,0],[20,0]]);
      if(i<19)await page.waitForTimeout(260);
    }
    await page.keyboard.press('KeyE');
    const socket=dialog.locator('.diagnostic-socket');
    assert(await socket.isVisible());
    const bounds=await socket.boundingBox();
    assert(bounds.x>=0 && bounds.x+bounds.width<=390,'socket fits narrow viewport');
    await dialog.getByRole('button',{name:'16 бит',exact:true}).focus();
    await page.keyboard.press('Enter');
    await socket.focus();await page.keyboard.press('Enter');
    assert.deepEqual(await page.evaluate(()=>combatTest.snapshot()),[[0,1],[20,0]]);
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{combatTest.leave();combatTest.enter();combatTest.closeIn()});
    await page.keyboard.press('KeyE');
    assert((await dialog.innerText()).includes('Задача 2 из 3'));
    assert.deepEqual(errors,[]);
    console.log('PASS 20 unarmed strikes via the hotbar, independent enemies, keyboard diagnostics on narrow screen and re-entry');
  } finally {await browser?.close();server.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
