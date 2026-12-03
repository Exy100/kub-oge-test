const solveCalculations=require('./counter-calculations.cjs');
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
        closeIn(i=0){const g=island.getObjectByName('forge-bug-'+i);player.position.set(g.position.x,0,g.position.z+.6);yaw=player.rotation.y=0},
        bench(){renderer.setPixelRatio(.35);player.position.set(80,0,-.45);forgeState.crafted=2;forgeState.bits=8;forgeState.bitDigits=[0,1,0,1,0,1,0,0]},
        resetBench(){forge.reset()},
        aimFirstSlot(){
          const target=island.children.find(m=>m.userData.forgeSlot===0);
          camera.position.set(80,1.5,-.35);camera.lookAt(target.position);
          scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
        },
        digit(){return forgeState.slotDigits[0]},
        tick(n){for(let i=0;i<n;i++)frame(last+30)},
        load(){return [forgeState.bits,forgeState.slots.filter(Boolean).length]},
        smith(){player.position.set(77.55,0,.75)},
        bareHands(){bag.equip('battle','weapon',null);refreshStrike()},
        deliver(i){
          const pad=forge.cells[i];
          player.position.set(pad.position.x,0,pad.position.z+1.5);
          camera.position.set(pad.position.x,3,pad.position.z);camera.lookAt(pad.position);
          scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);act(0);
          return {count:forgeState.cells.filter(Boolean).length,open:forgeState.unlocked};
        },
        carryBytes(){forgeState.bytes=4},
        snapshot(){return forgeState.bugs.map(b=>[b.hp,b.solved])}
      };`}));
    await page.goto('http://127.0.0.1:8342/game.html');
    if(await page.locator('#play').isDisabled())await page.locator('#welcome [data-navigator="27"]').click();
    await page.locator('#play').click();
    await page.evaluate(()=>{combatTest.enter();combatTest.closeIn();combatTest.bareHands()});
    await page.evaluate(()=>combatTest.bench());
    await page.keyboard.down('KeyF');await page.evaluate(()=>combatTest.tick(18));await page.keyboard.up('KeyF');
    const partial=await page.evaluate(()=>combatTest.load());assert(partial[1]>0 && partial[1]<8 && partial[0]+partial[1]===8);
    await page.evaluate(()=>combatTest.tick(10));assert.deepEqual(await page.evaluate(()=>combatTest.load()),partial);
    await page.keyboard.down('KeyF');await page.evaluate(()=>combatTest.tick(64));await page.keyboard.up('KeyF');
    assert.deepEqual(await page.evaluate(()=>combatTest.load()),[0,8]);
    await page.evaluate(()=>combatTest.aimFirstSlot());
    const zero=await page.evaluate(()=>combatTest.digit());assert.equal(zero,0);
    await page.keyboard.press('KeyE');assert.equal(await page.evaluate(()=>combatTest.digit()),1);
    assert.deepEqual(await page.evaluate(()=>combatTest.load()),[0,8]);
    await page.evaluate(()=>{combatTest.resetBench();combatTest.closeIn();combatTest.bareHands()});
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
    assert.match(await dialog.innerText(),/Лист 1 \/ 7/);
    assert.equal(await dialog.getByRole('columnheader').count(),2);
    await dialog.getByRole('button',{name:'К заданиям',exact:true}).click();
    const socket=dialog.getByRole('button',{name:'Ответ',exact:true});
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
    assert((await dialog.innerText()).includes('Задача 2 из 6'));
    for(const answer of ['5 байтов']){
      await dialog.getByRole('button',{name:answer,exact:true}).dragTo(socket);
    }
    await dialog.getByRole('button',{name:'Дальше'}).click();
    const write=dialog.getByRole('button',{name:'Записать показания'});
    await write.click();assert.match(await dialog.getByRole('status').innerText(),/не поместилась/);
    const add=dialog.getByRole('button',{name:'Добавить байт'});
    await add.click();await add.click();await write.click();
    assert.match(await dialog.getByRole('status').innerText(),/освободить/);
    await dialog.getByRole('button',{name:'Убрать байт'}).click();await write.click();
    await dialog.getByRole('button',{name:'Дальше'}).click();
    const input=dialog.getByRole('textbox');await input.fill('192');
    await dialog.getByRole('button',{name:'Проверить расчёт'}).click();
    assert.equal(await input.getAttribute('aria-invalid'),'true');
    await dialog.getByRole('button',{name:/Памятка\./}).click();
    assert.match(await dialog.innerText(),/1 024/);
    await dialog.getByRole('button',{name:/Задача 4\./}).click();
    assert.equal(await input.inputValue(),'192');
    await dialog.getByRole('button',{name:'Назад'}).click();
    await solveCalculations(dialog);
    assert.deepEqual(await page.evaluate(()=>combatTest.snapshot()),[[0,6],[20,0]]);
    await dialog.getByText('Вернуться в кузницу').click();
    await page.evaluate(()=>combatTest.closeIn(1));
    for(let i=0;i<20;i++){
      await page.keyboard.press('Digit1');
      if(i<19)await page.waitForTimeout(260);
    }
    await page.keyboard.press('KeyE');
    for(const answer of ['24 бита','13 бит']){
      await dialog.getByRole('button',{name:answer,exact:true}).dragTo(socket);
    }
    const restart=dialog.getByRole('button',{name:'Перезапустить питание'});
    await restart.click();assert.match(await dialog.getByRole('status').innerText(),/обеих/);
    const fields=dialog.getByRole('group');
    await fields.nth(0).getByLabel('ПЗУ').check();await fields.nth(1).getByLabel('ОЗУ').check();
    await restart.click();assert.match(await dialog.getByRole('status').innerText(),/Прошивка врат · ОЗУ очищено/);
    await fields.nth(0).getByLabel('ОЗУ').check();await fields.nth(1).getByLabel('ПЗУ').check();
    await restart.click();
    assert((await dialog.innerText()).includes('выложи их на площадку'));
    await dialog.getByText('Вернуться в кузницу').click();
    await page.keyboard.press('KeyL');
    await page.evaluate(()=>combatTest.carryBytes());
    for(let i=0;i<4;i++){
      assert.deepEqual(await page.evaluate(i=>combatTest.deliver(i),i),{count:i+1,open:i===3});
    }
    await page.evaluate(()=>combatTest.smith());await page.keyboard.press('KeyE');
    assert.match(await dialog.innerText(),/Путь на Метеоритную поляну открыт/);
    assert.equal(await dialog.getByRole('button',{name:'Одно гнездо'}).count(),0);
    await dialog.getByText('Справочник устройства памяти',{exact:true}).click();
    assert.equal(await dialog.getByRole('table').count(),2);
    await dialog.getByRole('button',{name:'Повторить про биты'}).click();
    await dialog.getByRole('button',{name:'Одно гнездо'}).click();
    await dialog.getByRole('button',{name:'Шестнадцать битов'}).click();
    await dialog.getByRole('button',{name:'К открытым вратам'}).click();
    assert.deepEqual(errors,[]);
    console.log('PASS 20 unarmed strikes via the hotbar, independent enemies, keyboard diagnostics on narrow screen, re-entry and opening the gate with the final byte');
  } finally {await browser?.close();server.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
