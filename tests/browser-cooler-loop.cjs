const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');

(async()=>{
  const server=spawn('python3',['-m','http.server','8751','--bind','127.0.0.1'],{cwd:__dirname+'/..',stdio:'ignore'});
  let browser;
  try{
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:8751/assets/audio/');
    await page.mouse.click(1,1);
    await page.evaluate(async()=>{
      const {createCoolers}=await import('/audio/cooler-sound.js');
      const real=window.AudioContext;
      window.sources=[];
      window.AudioContext=class extends real{
        constructor(){super();window.ctx=this}
        createBufferSource(){
          const node=super.createBufferSource();
          sources.push(node);
          node.onended=()=>node.finished=true;
          return node;
        }
      };
      window.fans=createCoolers();
      fans.gpu.update(9,2);
      fans.gpu.pause(); // Pausing during download must prevent late playback.
      window.decoded=false;
      const decode=ctx.decodeAudioData.bind(ctx);
      ctx.decodeAudioData=async data=>{
        const clip=await decode(data);window.decoded=true;return clip;
      };
    });
    await page.waitForFunction(()=>decoded);
    assert.equal(await page.evaluate(()=>sources.length),0);
    await page.evaluate(async()=>{
      fans.gpu.update(9,2);
      const code=`registerProcessor('gap-counter',class extends AudioWorkletProcessor{
        total=0;zeros=0;longest=0;
        process(inputs){
          for(const v of inputs[0][0]||[]){
            if(!this.total && !v)continue;
            this.zeros=v===0?this.zeros+1:0;
            this.longest=Math.max(this.longest,this.zeros);
            if(++this.total===sampleRate*16)this.port.postMessage(this.longest);
          }
          return true;
        }
      })`;
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      await ctx.audioWorklet.addModule(url);URL.revokeObjectURL(url);
      const meter=new AudioWorkletNode(ctx,'gap-counter');
      meter.port.onmessage=e=>window.gap=e.data;
      sources[0].connect(meter).connect(ctx.destination);
      window.loadTimer=setInterval(()=>fans.gpu.update(7+3*Math.sin(ctx.currentTime*4),4),33);
    });
    // Even the lowest speed here traverses two complete eight-second loops.
    await page.waitForFunction(()=>window.gap!==undefined,null,{timeout:30000});
    const stats=await page.evaluate(()=>{
      clearInterval(loadTimer);
      const gpu=sources[0];
      const single=sources.length===1 && gpu.loop && Math.abs(gpu.buffer.duration-8)<.00005;
      fans.gpu.update(0,2);fans.cpu.update(5.4,2);
      return {single,gap,shared:sources[1].buffer===gpu.buffer};
    });
    assert.ok(stats.single && stats.shared,JSON.stringify(stats));
    assert.ok(stats.gap<6,JSON.stringify(stats));
    await page.waitForFunction(()=>sources[0].finished && !sources[1].finished);
    await page.evaluate(()=>fans.dispose());
    await page.waitForFunction(()=>ctx.state==='closed');
    console.log('PASS two fan wraps, variable load, pause, shared buffer, shutdown',stats);
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
