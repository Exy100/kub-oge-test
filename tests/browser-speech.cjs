const {chromium}=require('playwright');const {spawn}=require('child_process');const fs=require('fs');const path=require('path');const assert=(x,m)=>{if(!x)throw Error(m)};
(async()=>{const server=spawn('python3',['-m','http.server','8066','--bind','127.0.0.1'],{cwd:path.resolve(__dirname,'..'),stdio:'ignore'});let browser;
try{await new Promise(r=>setTimeout(r,400));browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:1280,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.resolve(__dirname,'../game.js'),'utf8')+'\nwindow.speechQuestTest={stage(i){enterIsland(stages[i]);refreshMission()}};'}));
await page.addInitScript(()=>{localStorage.setItem('kub.navigator.v1','27');const synth=new EventTarget();synth.voices=[];synth.calls=[];synth.cancelCount=0;synth.getVoices=()=>synth.voices;synth.cancel=()=>synth.cancelCount++;synth.speak=u=>synth.calls.push(u);Object.defineProperty(window,'speechSynthesis',{value:synth,configurable:true});Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}},configurable:true});window.speechMock=synth;});
async function enter(){await page.locator('#play').click();await page.evaluate(()=>document.exitPointerLock());await page.waitForFunction(()=>!document.pointerLockElement);await page.locator('#navigator-button').click()}
async function voices(){await page.evaluate(()=>{speechMock.voices=[{name:'English',lang:'en-US',voiceURI:'en'},{name:'Microsoft Pavel',lang:'ru-RU',voiceURI:'ru-a',localService:true},{name:'Google русский',lang:'ru-RU',voiceURI:'ru-b',localService:false}];speechMock.dispatchEvent(new Event('voiceschanged'))})}
await page.goto('http://127.0.0.1:8066/game.html');await enter();assert(await page.locator('#speech-repeat').isDisabled(),'no Russian voice');assert((await page.locator('#speech-status').innerText()).includes('Google русский'),'no voice explanation');await voices();assert(await page.locator('#speech-voice option').count()===2,'only automatic and Google Russian');assert(await page.evaluate(()=>speechMock.calls.length)===0,'opt-in default');await page.locator('#speech-enabled').check();assert(await page.evaluate(()=>speechMock.calls.length)===1,'enabling reads current response');
assert(await page.locator('#speech-male').count()===0,'male preset removed');await page.locator('#speech-voice').selectOption('ru-b');await page.locator('#speech-rate').fill('1.2');await page.locator('#speech-preview').click();assert(await page.evaluate(()=>speechMock.calls.at(-1).voice.voiceURI==='ru-b'&&speechMock.calls.at(-1).rate===1.2),'preview settings');await page.locator('#speech-repeat').click();assert(await page.evaluate(()=>speechMock.calls.at(-1).text===document.querySelector('#navigator-task').textContent.replace(/\bE\b/g,'клавишу Е') && document.querySelector('#navigator-progress').textContent.includes('0 / 7')),'only mission instructions spoken while progress remains visible');await page.locator('#speech-stop').click();assert(await page.locator('#speech-stop').isDisabled(),'stop state');await page.screenshot({path:'/tmp/kub-speech.png'});
// Manual answers use only the short objective, including with a collapsed sidebar.
for(let island=0;island<5;island++){
 await page.keyboard.press('Escape');
 await page.evaluate(i=>{speechQuestTest.stage(i);document.querySelector('#quest-panel').hidden=true;
   document.querySelector('#count').textContent='91 / 97';
   document.querySelector('#arch-status').textContent='Статистика: собрано 88, осталось 99';
 },island);
 const start=await page.evaluate(()=>speechMock.calls.length);
 await page.locator('#navigator-button').click();
 const spoken=await page.evaluate(start=>{
   for(let i=start;i<speechMock.calls.length;i++)speechMock.calls[i].onend?.();
   return speechMock.calls.slice(start).map(call=>call.text).join(' ');
 },start);
 const expected=(await page.locator('#navigator-task').innerText()).replace(/\bE\b/g,'клавишу Е');
 assert(expected.trim().length>0,'navigator displays the current objective');
 assert(spoken===expected,`only the brief spoken on island ${island}`);
 assert(!/91|97|88|99|Статистика/.test(spoken),`statistics omitted on island ${island}`);
 assert((await page.locator('#navigator-progress').innerText()).includes('91 / 97'),'progress remains in navigator');
 if(island===0)assert(spoken.includes('семь кубов'),'instruction quantity remains spoken');
}
await page.keyboard.press('Escape');
await page.evaluate(()=>{speechQuestTest.stage(0);document.querySelector('#quest-panel').hidden=false});
await page.locator('#navigator-button').click();
await page.locator('#speech-repeat').click();const cancels=await page.evaluate(()=>speechMock.cancelCount);await page.keyboard.press('Escape');assert(await page.evaluate(()=>speechMock.cancelCount)>cancels,'close cancels');await page.reload();await enter();await voices();assert(await page.locator('#speech-enabled').isChecked(),'opt-in persisted');assert(await page.locator('#speech-voice').inputValue()==='ru-b','voice persisted');assert(await page.locator('#speech-rate').inputValue()==='1.2','rate persisted');await page.locator('#speech-enabled').uncheck();await page.keyboard.press('Escape');const count=await page.evaluate(()=>speechMock.calls.length);await page.locator('#navigator-button').click();assert(await page.evaluate(()=>speechMock.calls.length)===count,'disabled auto stays silent');
await page.locator('#speech-preview').click();await page.evaluate(()=>speechMock.calls.at(-1).onerror({error:'not-allowed'}));assert((await page.locator('#speech-status').innerText()).includes('не разрешил'),'playback failure visible');await page.setViewportSize({width:390,height:844});assert(await page.locator('#navigator-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth),'mobile fit');await page.locator('#speech-repeat').scrollIntoViewIfNeeded();await page.screenshot({path:'/tmp/kub-speech-mobile.png'});
await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('blocked')}});await page.locator('#speech-enabled').check();assert(await page.locator('#speech-storage').isVisible(),'blocked storage feedback');
const unavailable=await browser.newPage();unavailable.on('pageerror',e=>errors.push(e.message));await unavailable.addInitScript(()=>{localStorage.setItem('kub.navigator.v1','27');Object.defineProperty(window,'speechSynthesis',{value:undefined})});await unavailable.goto('http://127.0.0.1:8066/game.html');await unavailable.locator('#play').click();await unavailable.evaluate(()=>document.exitPointerLock());await unavailable.waitForFunction(()=>!document.pointerLockElement);await unavailable.locator('#navigator-button').click();assert(await unavailable.locator('#speech-enabled').isDisabled(),'unsupported toggle disabled');assert((await unavailable.locator('#speech-status').innerText()).includes('не поддерживает'),'unsupported message');assert(!errors.length,errors.join(';'));console.log('PASS: browser speech UI with mocked synthesis: opt-in, asynchronous voices, preview, response, stop, close, persistence, error, blocked storage, mobile, unsupported');
}finally{await browser?.close();server.kill()}})().catch(e=>{console.error(e);process.exitCode=1});
