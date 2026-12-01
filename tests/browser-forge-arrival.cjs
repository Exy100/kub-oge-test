const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '..');
  const server = spawn('python3', ['-m', 'http.server', '8339', '--bind', '127.0.0.1'], {cwd:root, stdio:'ignore'});
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium', args:['--no-sandbox']});
    const page = await browser.newPage();
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.route('**/game.js*', route => route.fulfill({contentType:'text/javascript',
      body:fs.readFileSync(path.join(root,'game.js'),'utf8') + `
        window.forgeArrivalTest = {
          exitLab(){
            goToIsland(stages.find(s=>s.locationId==='island.processor-lab').index);
            stage.unlocked=true;update();
            player.position.set(processorLab.exitArch.x,0,processorLab.exitArch.z);
          },
          returnFromMeadow(){
            goToIsland(stages.find(s=>s.locationId==='island.meteor-meadow').index);
            player.position.set(returnGlow.position.x,0,returnGlow.position.z);
          },
          snapshot(){return {island:stage.locationId,position:player.position.toArray(),
            distances:forge.pickups.map(bit=>Math.hypot(player.position.x-bit.position.x,player.position.z-bit.position.z))};}
        };
      `}));
    await page.goto('http://localhost:8339/game.html');
    if(await page.locator('#play').isDisabled()) await page.locator('#welcome [data-navigator="27"]').click();
    await page.locator('#play').click();
    async function checkArrival(){
      const snapshot=await page.evaluate(()=>forgeArrivalTest.snapshot());
      assert.equal(snapshot.island,'island.data-forge');
      assert.equal(snapshot.distances.length,8);
      assert(Math.min(...snapshot.distances)>=2,'arrival needs two cells of clearance from every bit');
      return snapshot.position;
    }
    await page.evaluate(()=>forgeArrivalTest.exitLab());
    await page.keyboard.press('KeyE');
    const first=await checkArrival();
    await page.evaluate(()=>forgeArrivalTest.returnFromMeadow());
    await page.keyboard.press('KeyE');
    assert.deepEqual(await checkArrival(),first);
    await page.evaluate(()=>document.exitPointerLock());
    await page.locator('#reset').click();
    await page.locator('#restart-confirm').click();
    assert.deepEqual(await checkArrival(),first);
    console.log('PASS eight bits clear of the player on entry, return and restart');
  } finally { await browser?.close(); server.kill(); }
})().catch(error=>{console.error(error);process.exitCode=1});
