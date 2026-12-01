const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '..');
  const server = spawn('python3', ['-m','http.server','8377','--bind','127.0.0.1'], {cwd:root,stdio:'ignore'});
  let browser;
  try {
    browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    const page = await browser.newPage({viewport:{width:1100,height:720}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', res => { if(res.status() >= 400 && res.url().includes('/meteor/')) errors.push(res.url()) });
    await page.addInitScript(() => { requestAnimationFrame=()=>0; localStorage.setItem('kub.navigator.v1','27') });
    await page.route('**/game.js*', route => route.fulfill({contentType:'text/javascript',
      body:readFileSync(path.join(root,'game.js'),'utf8')+`
        window.forgeGate=()=>{
          goToIsland(stages.find(s=>s.locationId==='island.data-forge').index);
          forgeState.unlocked=true;
          player.position.set(forge.exit.x,0,forge.exit.z+1);
        };
        window.advance=steps=>{
          const draw=renderer.render;
          renderer.render=()=>{};
          try { for(let i=0;i<steps;i++) frame(last+40) } finally { renderer.render=draw }
          renderer.render(scene,camera);
        };
        window.journalState=()=>stage.meteorJournal;
        window.observation=()=>({pos:player.position.toArray(),yaw,stage:stage.locationId,modals:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),hidden:document.querySelector('#field-action').hidden});
      `}));
    await page.goto('http://127.0.0.1:8377/game.html');
    await page.locator('#play').click();
    async function enterMeadow() {
      await page.evaluate(()=>forgeGate());
      await page.keyboard.press('KeyE');
      await page.evaluate(()=>advance(1));
    }
    async function walk(key,steps) {
      await page.keyboard.down(key);
      await page.evaluate(n=>advance(n),steps);
      await page.keyboard.up(key);
    }
    const dialog = page.locator('#meteor-journal');
    const prompt = page.locator('#field-action');
    const action = page.locator('#quest-action');
    async function plate(name) {
      await page.waitForFunction(id=>{
        const dialog=document.querySelector('#meteor-journal'), image=dialog.querySelector('img');
        return dialog.open && dialog.dataset.page===id && image.complete && image.naturalWidth>0;
      },name,{polling:50});
    }
    await enterMeadow();
    assert.ok(await prompt.isHidden());
    await walk('KeyD',11);
    await walk('KeyW',77);
    assert.match(await prompt.innerText(),/Осмотреть скол/);
    await page.keyboard.press('KeyE');
    assert.ok(await dialog.isHidden());
    assert.match(await page.locator('#message').innerText(),/следы зубила/);
    assert.match(await action.innerText(),/на ноутбуке/);
    await page.keyboard.press('KeyE');
    assert.ok(await dialog.isHidden());
    await walk('KeyS',13);
    await walk('KeyD',35);
    assert.match(await prompt.innerText(),/Открыть ноутбук/);
    await page.keyboard.press('KeyE');
    await plate('fall');
    assert.ok(await dialog.locator('.mj-prev').isDisabled());
    await page.keyboard.press('ArrowRight');
    await plate('sample');
    const zoom = dialog.locator('input[type=range]');
    await zoom.focus();
    await page.keyboard.press('End');
    assert.equal(await dialog.locator('output').innerText(),'5×');
    await dialog.getByRole('button',{name:/Повернуть/}).click();
    assert.ok((await page.evaluate(()=>journalState())).turned);
    if(process.env.JOURNAL_SCREENSHOT) await dialog.screenshot({path:process.env.JOURNAL_SCREENSHOT});
    await dialog.locator('.mj-next').click();
    await plate('substrate');
    await dialog.getByText('Подать тепло',{exact:true}).click();
    assert.match(await dialog.locator('[role=status]').innerText(),/большей площади/);
    await dialog.getByText('Повторить опыт',{exact:true}).click();
    await dialog.locator('.mj-next').click();
    await plate('case');
    assert.ok(await dialog.locator('.mj-order').isHidden());
    await dialog.getByRole('button',{name:/Осмотреть крышку/}).click();
    assert.ok(await dialog.locator('.mj-order').isVisible());
    assert.match(await action.innerText(),/куда увезли/);
    await page.keyboard.press('Escape');
    assert.ok(await dialog.isHidden());
    await walk('KeyD',42);
    await walk('KeyW',45);
    assert.match(await prompt.innerText(),/Прочитать бирку/);
    await page.keyboard.press('KeyE');
    assert.match(await action.innerText(),/Северный разъезд/);
    await enterMeadow();
    assert.ok((await page.evaluate(()=>journalState())).traced);
    await walk('KeyW',64);
    await walk('KeyD',46);
    assert.match(await prompt.innerText(),/Открыть ноутбук/,JSON.stringify(await page.evaluate(()=>observation())));
    await prompt.click();
    await plate('case');
    for(const viewport of [{width:390,height:844},{width:660,height:375}]){
      await page.setViewportSize(viewport);
      assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
      await dialog.locator('.mj-prev').click();
      await dialog.locator('.mj-next').click();
      await plate('case');
    }
    await dialog.locator('.mj-close').click();
    await page.setViewportSize({width:1100,height:720});
    await page.locator('#reset').click();
    await page.locator('#restart-confirm').click();
    assert.deepEqual(await page.evaluate(()=>journalState()),{inspected:false,read:false,traced:false,page:0,zoom:2,turned:false});
    assert.match(await action.innerText(),/Осмотри свежий скол/);
    await walk('KeyW',64);
    await walk('KeyD',46);
    await prompt.click();
    await plate('fall');
    assert.equal((await page.evaluate(()=>journalState())).inspected,false);
    assert.deepEqual(errors,[]);
    console.log('PASS forge portal, walking to the chip, all journal pages, lens, thermal experiment, trail, re-entry, narrow viewports and island restart.');
  } finally { await browser?.close();server.kill(); }
})().catch(error=>{console.error(error);process.exitCode=1});
