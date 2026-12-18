const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');

(async()=>{
  const root=path.resolve(__dirname,'..');
  const server=spawn('python3',['-m','http.server','8592','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  let browser;
  try{
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:1100,height:760}});
    page.setDefaultTimeout(12000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/Shader Error|VALIDATE_STATUS/.test(m.text()))errors.push(m.text())});
    await page.addInitScript(()=>{
      requestAnimationFrame=()=>0;localStorage.setItem('kub.navigator.v1','27');
      window.meleeClips={};
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){
        const cueName=this.src.match(/[/]((?:cpu-virus|virus|borer)-(?:swing|impact))[.]wav$/);
        if(cueName){
          window.meleeClips[cueName[1]]=this;
          window.meleeSounds?.push(cueName[1]);
        }
        const guardCue=this.src.match(/guard-([a-z]+)[.]wav$/);
        if(guardCue){
          window.guardSounds.push(guardCue[1]);
          window.guardAudio[guardCue[1]]=this;
        }
        if(this.dataset.track==='cutter-cut.wav')window.cutClip=this;
        if(this.src.endsWith('/cutter-swing.wav'))window.cutterSounds.push('swing');
        if(this.src.endsWith('/cutter-impact.wav'))window.cutterSounds.push('impact');
        const keyCue=this.src.match(/logger-([a-z]+)[.]wav$/);
        if(keyCue)window.keyCues.push(keyCue[1]);
        if(this.dataset.track==='borer-drill.wav'){window.borerClip=this;window.drillPlays=(window.drillPlays??0)+1}
        const cue=this.src.match(/worm-(charge|swing|impact)[.]wav$/);
        if(cue){
          window.wormSounds.push(cue[1]);
          window.wormClips[cue[1]]=this;
        }
        if(this.src.endsWith('/ghost-charge.wav')){window.ghostSounds.push('charge');window.ghostCharge=this}
        if(this.src.endsWith('/ghost-impact.wav')){window.ghostSounds.push('impact');window.ghostImpact=this}
        if(this.src.endsWith('/locker-whoosh.wav')){window.lockerSounds.push(this.playbackRate);window.lockerClip=this}
        if(this.src.endsWith('/rootkit-swing.wav')){window.rootkitSounds.push('swing');window.rootkitSwing=this}
        if(this.src.endsWith('/rootkit-impact.wav')){window.rootkitSounds.push('hit');window.rootkitHit=this}
        if(this.src.endsWith('/wiper-ram.wav'))window.scraperAudio.push('swing');
        if(this.src.endsWith('/wiper-scraper-hit.wav'))window.scraperAudio.push('hit');
        if(this.dataset.track==='worm-transfer.wav'){window.transfers++;window.transferSound=this}
        if(this.src.endsWith('/cipher-claw.wav')){window.clawSounds++;window.clawClip=this}
        if(this.src.endsWith('/virus-laser-chirp.wav')){window.scanShots++;window.scanClip=this}
        if(this.src.endsWith('/hdd-shear.wav')){window.cracks++;window.crackClip=this}
        if(this.src.endsWith('/gpu-coolers.wav')){
          if(!window.fanClip)window.fanClip=this;
          else if(this!==window.fanClip)window.cpuClip=this;
          if(!window.fanAttempts++)return Promise.reject(new DOMException('Gesture required','NotAllowedError'));
        }
        return play.call(this);
      };
      window.cutterSounds=[];window.guardSounds=[];window.guardAudio={};
      window.ghostSounds=[];window.transfers=0;window.keyCues=[];window.rootkitSounds=[];window.scraperAudio=[];window.lockerSounds=[];window.clawSounds=0;window.scanShots=0;window.fanAttempts=0;window.cracks=0;
      window.wormSounds=[];window.wormClips={};
    });
    await page.route('**/game.js*',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,'game.js'),'utf8')+`
      window.boardTest={
        full(id){const add=this.add??=bag.add;bag.add=id?item=>item.id!==id && add(item):add},
        go:()=>goToIsland(dangerIndex), id:()=>stage.locationId,
        at(x,z){player.position.set(stage.center+x,0,z);island.updateMatrixWorld(true);computer?.tick(.04,true,true)},
        state:()=>stage.board,bag:()=>bag.items(), unlocked:()=>stage.unlocked,
        guardianFinishReady(){
          const shell=island.getObjectByName('guardian-vault'),m=shell.material;
          return m.map===m.bumpMap && m.map.image?.width===768 && m.map.image?.height===768 &&
            m.envMap.image?.width>0 && shell.geometry.attributes.surfaceFinish.count===shell.geometry.attributes.position.count;
        },
        sampleGuardian(disk){
          const root=island.getObjectByName('board-antivirus'),state=stage.board;
          const palms=root.getObjectsByProperty('name','guardian-palm');
          const snapshot=()=>palms.map(p=>p.getWorldPosition(new THREE.Vector3()));
          const start=snapshot();const x=stage.center+disk.x+1,z=disk.z+4.6;
          state.crabReach={at:state.clock-.72,x:x-stage.center,z,side:1,outcome:'caught'};
          computer.tick(0,true,false);const extended=snapshot();
          const badge=root.getObjectByName('guardian-check').material;const bright=badge.emissiveIntensity;
          const grip=palms[1].localToWorld(new THREE.Vector3(-.36,0,0));
          state.crabReach=null;computer.tick(0,true,true);
          return {legs:root.getObjectsByProperty('name','guardian-leg').length,
            moving:extended.filter((p,i)=>p.distanceTo(start[i])>.1).length,
            onTarget:grip.distanceTo(new THREE.Vector3(x,.73,z))<.001,
            returned:snapshot().every((p,i)=>p.distanceTo(start[i])<.001),
            signal:bright>badge.emissiveIntensity};
        },
        worn(){
          frame(last+40);
          return !!player.getObjectByName('antivirus-amulet')?.visible;
        },
        portrait(){
          const view=camera.clone(),position=player.position;
          const priorVisible=player.visible,priorYaw=player.rotation.y;
          const layers=new Map();
          function show(obj){layers.set(obj,obj.layers.mask);obj.layers.enable(1)}
          player.traverse(show);scene.traverse(obj=>{if(obj.isLight)show(obj)});
          player.visible=true;player.rotation.y=0;view.layers.set(1);
          view.position.set(position.x+.13,position.y+1.31,position.z-1.38);
          view.lookAt(position.x,position.y+1.15,position.z);view.fov=43;view.updateProjectionMatrix();
          renderer.render(scene,view);
          const data=renderer.domElement.toDataURL();
          for(const [obj,mask] of layers)obj.layers.mask=mask;
          player.visible=priorVisible;player.rotation.y=priorYaw;return data;
        },
        reachable(targets){
          const queue=[[0,38]],seen=new Set(['0,38']);
          const limits={x:[stage.center-stage.walkHalfWidth,stage.center+stage.walkHalfWidth],z:[-stage.walkHalfDepth,stage.walkHalfDepth]};
          for(let head=0;head<queue.length;head++){
            const [x,z]=queue[head];
            for(const [vx,vz] of [[1,0],[-1,0],[0,1],[0,-1]]){
              const next=[x+vx,z+vz],key=next.join(',');
              if(seen.has(key))continue;
              const p={x:stage.center+x,y:0,z};
              movePlayer(p,createPhysicsState(),{dt:.1,vx:vx*10,vz:vz*10,limits,jump:false},solids);
              if(Math.abs(p.x-stage.center-next[0])>.001 || Math.abs(p.z-next[1])>.001)continue;
              seen.add(key);queue.push(next);
            }
          }
          return targets.every(t=>seen.has(t.join(',')));
        },
        parts(seconds=0){
          for(let i=0;i<Math.round(seconds*10);i++)computer.tick(.1,true,false);
          computer.tick(0,true,true);
          const count=name=>island.getObjectsByProperty('name',name).filter(o=>o.visible).length;
          const wedges=island.getObjectsByProperty('name','hdd-platter-sector').filter(w=>w.visible);
          const base=island.getObjectByName('hdd-baseplate').scale;
          return {width:base.x,depth:base.z,baseHeight:base.y,shapes:wedges.length,
            disk:wedges.reduce((sum,w)=>sum+w.scale.y*6,0),cpu:count('cpu-die-tile'),
            crabY:island.getObjectByName('board-antivirus').position.y};
        },
        collisionRoutes(){
          this.at(44,38);
          // Keep every patrol alive for several complete theft and escape cycles.
          stage.board.crabTime=-1000;
          if(stage.board.enemies.some(enemy=>enemy.hp<=0))throw Error('Collision patrols require live enemies');
          const roots=stage.board.enemies.map(e=>island.getObjectByName('board-'+e.id));
          const point=new THREE.Vector3();
          for(let frame=0;frame<1600;frame++){
            computer.tick(.05,true,frame>=800);
            for(const root of roots){
              if(!root.visible)continue;
              root.children[0].getWorldPosition(point);
              const obstacle=solids.find(({position:p,scale:s})=>
                Math.abs(point.x-p.x)<s.x/2+.27 && Math.abs(point.z-p.z)<s.z/2+.27 &&
                point.y<p.y+s.y/2-.10 && point.y+1.2>p.y-s.y/2);
              if(obstacle)return {frame,actor:root.name,solid:obstacle.name,position:point.toArray()};
            }
          }
          return null;
        },
        memoryLights(){
          // Read the actual top faces. A partially lit disabled strip flickers when viewed at an angle.
          const station=island.getObjectByName('ram-station'),state=stage.board;
          const before=state.ramBanks,view=new THREE.OrthographicCamera(-5,5,3,-3,.1,12);
          view.position.copy(station.position);view.position.y=7;
          view.up.set(0,0,-1);view.lookAt(station.position);
          const target=new THREE.WebGLRenderTarget(200,120),pixels=new Uint8Array(120*4);
          const previous=renderer.getRenderTarget();
          const sample=(count,reduced=false)=>{
            state.ramBanks=count;computer.tick(0,true,reduced);
            renderer.setRenderTarget(target);renderer.render(station,view);
            return [100,60,20].map(y=>{
              renderer.readRenderTargetPixels(target,40,y,120,1,pixels);
              const greens=pixels.filter((_,i)=>i%4===1);
              return Math.min(...greens)>120?'on':Math.max(...greens)<40?'off':'mixed';
            });
          };
          try{
            const rows=[3,2,1,0].map(n=>sample(n));
            rows.push(sample(3,true));
            return rows;
          }finally{
            renderer.setRenderTarget(previous);target.dispose();
            state.ramBanks=before;computer.tick(0,true,true);
          }
        },
        playerContacts(){
          const p=player.position,state=stage.board,physics=createPhysicsState();
          const limits={x:[stage.center-54,stage.center+54],z:[-44,44]};
          const walk=(steps,vx=0,vz=0)=>{
            for(let i=0;i<steps;i++)movePlayer(p,physics,{dt:.025,vx,vz,limits},computer.settlePlayer());
          };
          for(const e of state.enemies)e.hp=0;
          computer.tick(0,true,true);
          const ram=island.getObjectByName('ram-station').position;
          const aisles=[-1,1].map(dz=>{
            p.set(ram.x-5.3,.64,ram.z+dz);walk(106,4);
            const clear=Math.abs(p.x-ram.x-5.3)<.001 && Math.abs(p.y-.64)<.001;
            walk(20,0,4);
            return clear && Math.abs(p.z-ram.z-dz-.29)<.001;
          });
          p.set(stage.center-50,0,30);walk(40,4);
          const capacitor=p.x-stage.center;
          state.lostChips=[];computer.tick(0,true,true);
          const tile=island.getObjectByName('cpu-die-tile');
          p.copy(tile.position);p.y+=3;walk(50);
          const intact=p.y;
          state.lostChips=[0];computer.tick(0,true,true);walk(30);
          const empty=p.y;
          state.lostChips=[];computer.tick(0,true,true);computer.settlePlayer();
          const restored=p.y;
          const enemy=state.enemies.find(e=>e.id==='wiper');
          enemy.hp=10;enemy.clock=8;computer.tick(0,true,true);
          const body=island.getObjectByName('board-wiper').children[0];
          body.getWorldPosition(p);const origin=p.clone();computer.settlePlayer();
          const pushed=p.distanceTo(origin);
          enemy.hp=0;computer.tick(0,true,true);p.copy(origin);computer.settlePlayer();
          return {aisles,capacitor,intact,empty,restored,pushed,afterDefeat:p.distanceTo(origin)};
        },
        walkCpu(){
          this.at(0,35);
          const actors=stage.board.enemies.filter(e=>e.id.startsWith('cpu-') && e.id!=='cpu-guard').map(e=>{
            const root=island.getObjectByName('board-'+e.id);
            const legs=root.getObjectsByProperty('name','cpu-leg');
            return {e,root,legs,previous:root.position.clone(),walks:false,bites:false};
          });
          let slides=0;
          // Follow a full patrol interval, including the slower Borer.
          for(let frame=0;frame<240*30;frame++){
            computer.tick(1/30,true,false);
            for(const a of actors){
              const p=a.root.position,phase=a.e.clock%18;
              const stopped=a.previous.distanceToSquared(p)<1e-10;
              if(a.legs.length!==2)throw Error(a.e.id+' missing feet');
              const swing=Math.abs(a.legs[0].rotation.x-a.legs[1].rotation.x);
              if(!stopped && swing>.35)a.walks=true;
              if(stopped && phase>5.8 && phase<6.3)a.bites=true;
              if(stopped && swing>.001)slides++;
              const obstacle=solids.find(box=>Math.abs(p.x-box.position.x)<box.scale.x/2+.32 &&
                Math.abs(p.z-box.position.z)<box.scale.z/2+.32 &&
                p.y<box.position.y+box.scale.y/2-.01 && p.y+1.4>box.position.y-box.scale.y/2);
              if(obstacle)throw Error(a.e.id+' clips at '+[p.x-stage.center,p.y,p.z]+' solid '+[obstacle.position.x-stage.center,obstacle.position.y,obstacle.position.z]);
              a.previous.copy(p);
            }
          }
          return {slides,walking:actors.filter(a=>a.walks).length,biting:actors.filter(a=>a.bites).length};
        },
        closeDefense(){
          const state=stage.board;
          const hp=()=>Number(document.querySelector('#player-stability').getAttribute('aria-valuenow'));
          const result={};
          // Check actual weapon vertices against the player box on the damage
          // frame. A bounding box around both the shoulder and hand is too loose.
          const weapons={virus:'reader-lacquer',wiper:'wiper-scraper',cipher:'cipher-pincer-tip',
            locker:'locker-barrier','cpu-cutter':'cutter-disc','cpu-virus':'cpu-virus-card','cpu-borer':'borer-auger'};
          const v=new THREE.Vector3();
          function touches(root,name){
            root.updateWorldMatrix(true,true);
            return root.getObjectsByProperty('name',name).some(part=>{
              const pos=part.geometry.attributes.position;
              for(let i=0;i<pos.count;i++){
                v.fromBufferAttribute(pos,i).applyMatrix4(part.matrixWorld).sub(player.position);
                if(Math.abs(v.x)<=.3 && Math.abs(v.z)<=.3 && v.y>=0 && v.y<=1.7)return true;
              }
              return false;
            });
          }
          state.crabTime=-1000;
          for(const enemy of state.enemies){
            for(const e of state.enemies){e.hp=0;e.hold=0}
            player.position.set(stage.center,0,38);computer.tick(.04,true,false);playerReturn.reset();
            enemy.carrying=false;enemy.hp=10;enemy.clock=enemy.id==='cipher'?3610:enemy.id.startsWith('cpu-')?14:1;
            // The quick strike has its own window between two shield charges.
            if(enemy.id==='cpu-guard'){enemy.clock=12;window.guardSounds=[]}
            if(enemy.id==='logger')Object.assign(enemy,{keys:0,nextKey:3.5,lastKey:null});
            computer.tick(0,true,true);
            const root=island.getObjectByName('board-'+enemy.id);
            // Start facing away. The guard stands still, so it also exercises the exact boundary.
            if(enemy.id!=='miner')root.rotation.y=Math.PI;
            if(enemy.id==='wiper')window.scraperAudio=[];
            if(enemy.id==='cpu-cutter')window.cutterSounds=[];
            const weapon=weapons[enemy.id.replace(/-north$/,'')];
            let contact=false;
            window.meleeSounds=[];
            const snail=enemy.id==='miner';
            const head=snail && root.getObjectByName('miner-optics').parent;
            for(let f=0;f<(snail?180:19);f++){
              player.position.copy(root.position);player.position.z+=enemy.id.endsWith('-north')?-3.85:enemy.id==='cpu-guard'?4:3.85;
              if(snail){
                player.position.z=root.position.z;
                player.position.x+=f<90?1.25:-1.25;
              }
              const before=hp();
              computer.tick(.035,true,false);
              if(hp()<before && weapon)contact=touches(root,weapon);
              if(snail && (head.position.x!==0 || head.position.z<.729 || head.position.z>.826))throw Error('Miner lunged at player');
            }
            result[enemy.id]={hp:hp(),sounds:window.meleeSounds,contact:weapon?contact:null,facing:Math.cos(root.rotation.y)*(enemy.id.endsWith('-north')?-1:1)};
          }
          return result;
        },
        ambush(scenario,reduced){
          const state=stage.board,e=state.enemies.find(e=>e.id==='rootkit');
          const root=island.getObjectByName('board-rootkit');
          const hinge=root.getObjectByName('rootkit-hinge'),eyes=root.getObjectByName('rootkit-amber');
          const hand=root.getObjectByName('rootkit-knuckles'),point=new THREE.Vector3();
          for(const enemy of state.enemies)enemy.hp=0;
          state.clock+=3;computer.tick(.01,true,false);playerReturn.reset();
          Object.assign(e,{hp:10,clock:0,carrying:false,hold:0});
          state.crabReach=null;state.crabTime=-100;
          player.position.set(stage.center+4,.64,-29);
          root.rotation.y=Math.PI/2;
          const wall=new THREE.Object3D();
          wall.position.set(stage.center+3.3,1.75,-29);wall.scale.set(.18,2,2);
          window.rootkitSounds=[];
          let opened=false,lit=false,touched=false;
          for(let frame=0;frame<36;frame++){
            if(frame===7){
              if(scenario==='dodge')player.position.set(stage.center+3.75,.64,-28);
              if(scenario==='interrupt')computer.scriptHit(()=>true,1.1,1,false);
              if(scenario==='cover')solids.push(wall);
            }
            computer.tick(.03,true,reduced);computer.settlePlayer();
            opened ||= Math.abs(hinge.rotation.z)>.37;
            lit ||= eyes.material.color.r>2;
            hand.getWorldPosition(point);
            const p=player.position;
            touched ||= Math.abs(point.x-p.x)<=.3 && Math.abs(point.z-p.z)<=.3 && point.y>=p.y && point.y<=p.y+1.7;
          }
          if(scenario==='cover')solids.pop();
          const hp=Number(document.querySelector('#player-stability').getAttribute('aria-valuenow'));
          return {hp,sounds:window.rootkitSounds,opened,lit,touched,closed:hinge.rotation.z===0};
        },
        meleeSafety(){
          const state=stage.board;
          for(const e of state.enemies)e.hp=0;
          const e=state.enemies.find(e=>e.id==='wiper'),ghost=state.enemies.find(e=>e.id==='ghost');
          e.hp=10;e.clock=0;e.hold=0;state.crabTime=-100;
          playerReturn.reset();computer.tick(0,true,true);
          const root=island.getObjectByName('board-wiper');
          const advance=n=>{for(let i=0;i<n;i++)computer.tick(.025,true,true)};
          const hp=()=>Number(document.querySelector('#player-stability').getAttribute('aria-valuenow'));
          const approach=(distance,y=0)=>{player.position.copy(root.position);player.position.z+=distance;player.position.y+=y};
          window.scraperAudio=[];
          approach(4.05);advance(25);
          approach(3.9);advance(10);approach(4.1);advance(13);
          approach(1.9,2.5);advance(25);
          const wall=new THREE.Object3D();wall.position.copy(root.position);wall.position.y+=1;wall.position.z+=.9;
          wall.scale.set(2,2,.20);solids.push(wall);approach(1.9);advance(23);solids.pop();
          const outside=hp(),blockedSounds=window.scraperAudio.slice();
          e.hold=3;advance(90);
          e.hp=0;ghost.hp=10;ghost.clock=11;computer.tick(0,true,true);
          const hidden=island.getObjectByName('board-ghost');
          // A hidden actor no longer updates its rendered transform; use the ghost patrol itself.
          ghost.clock=9.99;computer.tick(0,true,true);player.position.copy(hidden.position);
          ghost.clock=10;advance(24);
          return {outside,blockedSounds,concealed:!hidden.visible,protected:hp()};
        },
        ghostLoot(){
          const state=stage.board,ghost=state.enemies.find(e=>e.id==='ghost');
          for(const enemy of state.enemies)enemy.hp=enemy===ghost?10:0;
          const hit=()=>computer.scriptHit(()=>true,0,10,false);
          ghost.clock=11;computer.tick(0,true,false);hit();
          const hidden=state.clearPlasticDrops.length;
          ghost.clock=16;computer.tick(0,true,false);hit();hit();
          const drops=island.getObjectsByProperty('name','ghost-clear-plastic');
          const heading=drops[0].rotation.y;
          computer.tick(.8,true,false);
          return {hidden,count:drops.length,spinning:drops[0].rotation.y!==heading,
            clear:drops.every(m=>m.material.transparent && m.userData.objectId==='clear-plastic')};
        },
        takePlastic(tool){
          if(panel.isBattle())panel.toggleMode();
          const block=island.getObjectsByProperty('name','ghost-clear-plastic').find(m=>m.visible);
          player.position.copy(block.position);player.position.z+=2;player.position.y=0;
          camera.position.copy(player.position);camera.position.y=1.5;
          camera.lookAt(block.position.x,block.position.y+.25,block.position.z);
          camera.updateMatrixWorld();island.updateMatrixWorld(true);
          bag.loadouts.build.tool=tool;
          act(0);
          return bag.items().find(item=>item.id==='clear-plastic')?.quantity??0;
        },
        revisitBoard(){
          goToIsland(meadowIndex);goToIsland(dangerIndex);
          return island.getObjectsByProperty('name','ghost-clear-plastic').length;
        },
        ghostStrike(scenario,reduced=false){
          const state=stage.board,ghost=state.enemies.find(e=>e.id==='ghost');
          const root=island.getObjectByName('board-ghost'),pulse=root.getObjectByName('ghost-pulse');
          const beams=pulse.getObjectsByProperty('name','ghost-ribbon');
          const flash=pulse.getObjectByName('ghost-contact');
          player.position.set(stage.center,0,38);
          state.clock+=3;computer.tick(.025,true,false);playerReturn.reset();
          delete ghost.repel;Object.assign(ghost,{hp:10,hold:0,clock:scenario==='hide'?9.65:2});
          computer.tick(0,true,reduced);
          player.position.copy(root.position);player.position.z+=3.3;
          const wall=new THREE.Object3D();
          wall.position.copy(root.position);wall.position.y=1;wall.position.z+=1.6;wall.scale.set(3,2,.2);
          window.ghostSounds=[];
          let charged=false,linked=false,flashed=false;
          for(let frame=0;frame<34;frame++){
            if(frame===12){
              if(scenario==='dodge')player.position.z+=4;
              if(scenario==='claw')computer.clawHit(()=>({age:0,x:0,z:1}),()=>null);
              if(scenario==='hold')computer.scriptHit(()=>true,1.1,1,true);
              if(scenario==='cover')solids.push(wall);
              if(scenario==='pause'){computer.tick(.025,false,reduced);break}
            }
            computer.tick(.025,true,reduced);
            if(!pulse.visible)continue;
            charged ||= frame<12 && !flash.visible;
            linked ||= beams.length===2 && beams.every(b=>b.visible);
            flashed ||= flash.visible;
          }
          if(scenario==='cover')solids.pop();
          const hp=Number(document.querySelector('#player-stability').getAttribute('aria-valuenow'));
          return {charged,linked,flashed,hp,sounds:window.ghostSounds,ended:!pulse.visible};
        },
        ghostRig(){
          const ghost=stage.board.enemies.find(e=>e.id==='ghost');
          const root=island.getObjectByName('board-ghost');
          const trail=root.getObjectByName('ghost-ion-trail');
          const hands=root.getObjectsByProperty('name','ghost-wrist');
          const sample=(clock,reduced=false)=>{
            ghost.clock=clock;computer.tick(0,true,reduced);
            return {visible:root.visible,height:trail.position.y,light:trail.material.opacity};
          };
          player.position.set(stage.center+42,0,38);
          const lit=sample(9),fade=sample(9.7),hidden=sample(10),last=sample(14.99),back=sample(15.8);
          const still=sample(16,true).height===sample(17,true).height;
          let clearance=Infinity,open=Infinity,closed=0,palmsDown=true;
          const point=new THREE.Vector3();
          // Project vertices on a separating axis in each wrist's frame. A positive
          // gap keeps the inward thumb clear of both rows of moving finger joints.
          function extent(mesh,axis,sign){
            const vertices=mesh.geometry.attributes.position;
            let max=-Infinity;
            for(let i=0;i<vertices.count;i++){
              point.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld);
              max=Math.max(max,point.dot(axis)*sign);
            }
            return max;
          }
          for(let i=0;i<32;i++){
            player.position.copy(root.position);player.position.z+=2;
            computer.tick(.025,true,false);root.updateMatrixWorld(true);
            for(const hand of hands){
              const side=Math.sign(hand.parent.parent.position.x);
              const thumb=hand.getObjectByName('ghost-thumb'),fingers=hand.getObjectByName('ghost-fingers');
              const tips=fingers.getObjectByName('ghost-fingertips');
              const axis=new THREE.Vector3(-side,1,-.75).transformDirection(hand.matrixWorld);
              clearance=Math.min(clearance,-extent(thumb,axis,-1)-Math.max(extent(fingers,axis,1),extent(tips,axis,1)));
              closed=Math.max(closed,tips.rotation.x);
              open=Math.min(open,tips.rotation.x);
              if(tips.rotation.x<.15)palmsDown &&= point.set(0,0,-1).transformDirection(hand.matrixWorld).y<-.75;
            }
          }
          return {hands:hands.length,clear:clearance>.005,palmsDown,curl:closed-open>.32,still,
            cycle:lit.visible && fade.visible && lit.light>fade.light && !hidden.visible && !last.visible && back.visible,
            textured:root.getObjectByName('ghost-helmet').material.map.image?.width>0};
        },
        guardAttack(mode,reduced,round){
          const state=stage.board,e=state.enemies.find(a=>a.id==='cpu-guard');
          state.crabTime=-100;state.crabReach=null;
          for(const other of state.enemies)other.hp=0;
          state.clock+=3;computer.tick(.02,true,false);playerReturn.reset();
          Object.assign(e,{hp:10,clock:103.74+round*10,hold:0,repel:null});
          const root=island.getObjectByName('board-cpu-guard');
          const part=name=>root.getObjectByName('anti-av-'+name);
          const wing=part('wing'),shield=part('shield'),zone=part('zone'),warning=part('warning');
          const tick=dt=>computer.tick(dt,true,reduced);
          computer.shoveVelocity(1);
          root.rotation.y=0;tick(0);
          const rest=shield.position.z,closed=Math.abs(wing.position.x);
          player.position.copy(root.position);player.position.z+=2.8;
          const wall=new THREE.Object3D();
          wall.position.copy(root.position);wall.position.y+=1;wall.position.z+=1.2;wall.scale.set(3,2,.2);
          window.guardSounds=[];
          tick(.13);
          const amber=warning.visible && warning.material.color.getHex()===0xffb426;
          tick(.73);tick(0);
          const locked=zone.visible && warning.material.color.getHex()===0xff4019 &&
            Math.abs(wing.position.x)>closed+.06 && part('visor').scale.y<.85;
          if(mode==='cover')solids.push(wall);
          if(mode==='dodge'){player.position.x+=2.5;player.position.z=root.position.z}
          if(mode==='claw')computer.clawHit(()=>({age:0,x:0,z:1}),()=>null);
          if(mode==='defeat')computer.scriptHit(()=>true,0,10,false);
          tick(.32);tick(.11);
          const wave=part('wave').visible,kick=shield.position.z>rest+.14;
          const push=computer.shoveVelocity(.35);
          if(mode==='cover')solids.pop();
          tick(.43);
          const hp=Number(document.querySelector('#player-stability').getAttribute('aria-valuenow'));
          return {amber,locked,wave,kick,hp,sounds:window.guardSounds,push:!!push,
            settled:!zone.visible && !part('wave').visible && !computer.shoveVelocity(.01)};
        },
        guardShove(distance){
          const e=stage.board.enemies.find(e=>e.id==='cpu-guard');
          const root=island.getObjectByName('board-cpu-guard');
          player.position.copy(root.position);player.position.z+=distance;
          e.clock=4.98;computer.tick(.04,true,false);
          return computer.shoveVelocity(.35);
        },
        lockerPulse(id,height){
          const state=stage.board;
          for(const e of state.enemies)e.hp=0;
          state.clock+=3;computer.tick(.01,true,false);playerReturn.reset();
          const e=state.enemies.find(enemy=>enemy.id===id);
          Object.assign(e,{hp:10,clock:4.68,hold:0});
          computer.tick(0,true,false);computer.shoveVelocity(1);
          const root=island.getObjectByName('board-'+id);
          player.position.copy(root.position);
          player.position.z+=id==='locker'?2.8:-2.8;player.position.y+=height;
          window.lockerSounds=[];
          for(let i=0;i<28;i++)computer.tick(.02,true,false);
          const hp=Number(document.querySelector('#player-stability').getAttribute('aria-valuenow'));
          return {hp,pushed:!!computer.shoveVelocity(.05),sounds:window.lockerSounds};
        },
        lockerAttack(id,reduced){
          const state=stage.board,enemy=state.enemies.find(e=>e.id===id);
          for(const e of state.enemies){e.hp=e===enemy?10:0;e.hold=0}
          state.crabTime=-100;enemy.clock=1;
          const root=island.getObjectByName('board-'+id);
          const arms=root.getObjectByName('locker-arms').parent,foot=root.getObjectByName('locker-boots');
          const feet=()=>foot.getWorldPosition(new THREE.Vector3());
          const tick=dt=>computer.tick(dt,true,reduced);
          player.position.set(stage.center,0,38);tick(2);enemy.clock=1;playerReturn.reset();
          player.position.copy(root.position);player.position.z+=id==='locker'?2.8:-2.8;
          tick(.01);window.lockerSounds=[];
          const start=feet();tick(.29);const back=arms.position.z;
          tick(.03);const soundsAtRelease=window.lockerSounds.slice();
          tick(.14);const forward=arms.position.z,planted=start.distanceTo(feet())<.001;
          tick(.30);const settled=Math.abs(arms.position.z)<.001;
          enemy.clock=4.97;tick(.06);
          return {back,forward,planted,settled,soundsAtRelease,sounds:window.lockerSounds.slice(),pushed:!!computer.shoveVelocity(.05)};
        },
        cipherAttack(){
          const state=stage.board,e=state.enemies.find(enemy=>enemy.id==='cipher');
          for(const enemy of state.enemies){enemy.hp=enemy===e?10:0;enemy.hold=0}
          state.crabReach=null;state.crabTime=-20;e.carrying=false;e.clock=1806;
          const root=island.getObjectByName('board-cipher'),arms=root.getObjectsByProperty('name','raider-grip');
          const tick=t=>computer.tick(t,true,false);
          const hp=()=>Number(document.querySelector('#player-stability').getAttribute('aria-valuenow'));
          playerReturn.reset();player.position.set(stage.center-35,0,34);
          tick(4);computer.tick(0,true,false);
          player.position.copy(root.position);player.position.z+=1.3;
          window.clawSounds=0;tick(.01);tick(.36);
          const raised=arms.some(arm=>arm.rotation.x<-.65) && hp()===10 && window.clawSounds===0;
          const focus=root.getObjectByName('cipher-display-emitters').material.uniforms.expression.value.x;
          tick(.21);tick(.22);
          return {raised,focused:focus>.95,hp:hp(),sounds:window.clawSounds};
        },
        virusScan(suffix=''){
          const root=island.getObjectByName('board-virus'+suffix),ribbon=island.getObjectByName('virus-scan-ribbon'+suffix);
          const slit=root.getObjectByName('virus-reader-slit'),muzzle=root.getObjectByName('virus-beam-origin');
          const e=stage.board.enemies.find(e=>e.id==='virus'+suffix);
          stage.board.crabReach=null;stage.board.crabTime=-100;
          for(const other of stage.board.enemies)other.hp=other===e?10:0;
          playerReturn.reset();e.hold=0;
          player.position.set(stage.center,0,38);
          for(let n=0;n<60;n++)computer.tick(.1,true,false);
          Object.assign(e,{clock:10.05,carrying:false,takenAt:null,stompTime:0,sector:null});computer.tick(0,true,false);
          player.position.copy(root.position);player.position.z+=5;
          const stability=()=>Number(document.querySelector('#player-stability').getAttribute('aria-valuenow'));
          const shotsBefore=window.scanShots;
          for(let n=0;n<16;n++)computer.tick(.05,true,false);
          const quiet=window.scanShots===shotsBefore;
          const warned=quiet && ribbon.visible && ribbon.scale.x<.1 && slit.material.emissiveIntensity>1 && stability()===10;
          for(let n=0;n<4;n++)computer.tick(.05,true,false);
          const start=ribbon.localToWorld(new THREE.Vector3(0,0,-.5));
          const attached=start.distanceTo(muzzle.getWorldPosition(new THREE.Vector3()))<.001;
          const camera=new THREE.PerspectiveCamera(37,1.85,.05,120);
          camera.position.copy(root.position).add(new THREE.Vector3(-5.4,3.1,5.6));
          camera.lookAt(root.position.x,.91,root.position.z+2.3);
          player.visible=true;player.rotation.y=Math.PI;renderer.setSize(925,500);
          renderer.render(scene,camera);
          return {warned,attached,shots:window.scanShots-shotsBefore,hp:stability(),flat:ribbon.scale.x>8*ribbon.scale.y,photo:renderer.domElement.toDataURL()};
        },
        raiderMotion(){
          const ids=['virus','wiper','cipher','rootkit','logger'];
          const enemies=ids.map(id=>stage.board.enemies.find(e=>e.id===id));
          const roots=ids.map(id=>island.getObjectByName('board-'+id));
          const legs=roots.map(root=>root.getObjectsByProperty('name','raider-leg'));
          const pose=()=>roots.map((root,i)=>[
            ...legs[i].map(foot=>foot.rotation.x),root.getObjectByName('raider-head').rotation.x,
            root.getObjectByName('raider-grip').rotation.x
          ]);
          enemies.forEach((e,i)=>{e.hp=10;e.hold=0;e.clock=i===3?5.45:5;e.carrying=e.id!=='logger';e.takenAt=e.clock-1;e.stompTime=0});
          computer.tick(.03,true,false);
          const ready=roots.every((root,i)=>{
            const armor=root.getObjectByName('raider-armor'),mask=root.getObjectByName('logger-eyes')??root.getObjectByName('raider-head').children[1];
            const finish=root.name==='board-cipher'?armor.material[0]:armor.material;
            if(root.name==='board-rootkit'){
              const eyes=root.getObjectByName('rootkit-amber');
              const lids=root.getObjectsByProperty('name','rootkit-hinge');
              return finish.map.image?.width===256 && eyes.material.isMeshBasicMaterial &&
                lids.length===2 && lids[0].rotation.z>.3 && lids[1].rotation.z<-.3;
            }
            if(root.name==='board-wiper'){
              const scraper=root.getObjectByName('wiper-scraper');
              return [finish,scraper.material].every(m=>m.map.image?.width===512 && m.bumpMap.image?.height===512 &&
                m.bumpMap===m.roughnessMap && m.metalnessMap===m.roughnessMap) &&
                finish.map!==scraper.material.map && mask.name==='wiper-visor';
            }
            if(root.name==='board-cipher' && !(finish?.anisotropy>0 && finish.envMap.image?.width>0 &&
              finish.roughnessMap.image?.width===256 && armor.material[1]?.isMeshStandardMaterial))return false;
            const mapped=i!==0 || (finish.roughnessMap===finish.metalnessMap && finish.bumpMap===finish.roughnessMap &&
              finish.roughnessMap?.image?.height===512 &&
              Array.from(armor.geometry.attributes.uv.array).every(n=>n>0 && n<1));
            return mapped && finish.map.image?.width===(i===0?1024:256) && armor.geometry.attributes.uv.count===armor.geometry.attributes.position.count &&
              (root.name==='board-cipher'
                ? mask.name==='cipher-display-matrix' && mask.material.map.image?.width===640 &&
                  root.getObjectByName('cipher-display-emitters').material.uniforms.emission.value.image?.width===640 &&
                  root.getObjectByName('cipher-display-glass').material.clearcoat>0
                : mask.material.map.image?.width===1024);
          });
          const lights=roots[ids.indexOf('cipher')].getObjectsByProperty('name','cipher-shell-light');
          const optics=lights.map(l=>l.material.uniforms);
          const lampClock=optics[0].time.value;
          const started=pose();computer.tick(.13,true,false);const walked=pose();
          const lit=optics.length===2 && optics[0].side.value===-optics[1].side.value &&
            optics.every(u=>u.optics.value.image?.width===384 && u.time.value>lampClock);
          enemies.forEach(e=>e.hold=1);computer.tick(.25,true,false);const held=pose();
          computer.tick(.1,true,true);const reduced=pose();
          return {ready,lamps:lit && optics.every(u=>u.time.value===0),legs:legs.map(group=>group.length),held:JSON.stringify(held)===JSON.stringify(walked),
            walk:started.every((row,i)=>row[0]!==walked[i][0]),
            reduced:legs.every(group=>group.every(foot=>foot.rotation.x===0)) };
        },
        hddRoute(id,damage,approach){
          const state=stage.board,e=state.enemies.find(e=>e.id===id);
          const root=island.getObjectByName('board-'+id),rig=root.getObjectByName('raider-chassis').parent;
          state.crabReach=null;state.crabTime=-100;state.fixed=[];
          state.lostSectors=Array.from({length:damage},(_,i)=>i);state.sectors=72-damage;
          for(const other of state.enemies){other.hp=other===e?10:0;other.hold=0}
          Object.assign(e,{clock:0,carrying:false,sector:null,takenAt:null,stompTime:0});
          player.position.set(stage.center,0,38);
          const hardware=solids.filter(s=>s.position.x>stage.center-48 && s.position.x<stage.center-15 &&
            s.position.z>-7 && s.position.z<37);
          const bounds=new THREE.Box3(),part=new THREE.Box3(),overlap=new THREE.Box3(),size=new THREE.Vector3();
          const knuckles=root.getObjectByName('rootkit-knuckles');
          const edge=knuckles??root.getObjectByName('wiper-cutting-edge');
          const rim=hardware.find(s=>s.name==='hdd-case-half' && s.position.x>stage.center-34);
          for(let frame=0;frame<520;frame++){
            if(approach){player.position.copy(root.position);player.position.z+=1.3}
            computer.tick(.05,true,false);root.updateWorldMatrix(true,true);
            if(knuckles && frame<90){
              const chipTop=root.position.y;
              for(const name of ['raider-boot','rootkit-cape','rootkit-cloak-back']){
                for(const mesh of root.getObjectsByProperty('name',name)){
                  const low=part.setFromObject(mesh,true).min.y;
                  if(low<chipTop-.001 || (name==='raider-boot' && !approach && low>chipTop+.001)){
                    return {part:name,ground:chipTop,low,time:e.clock};
                  }
                }
              }
            }
            if(knuckles && !approach && (frame===10 || frame===403)){
              const lid=root.getObjectByName('rootkit-hinge');
              if(Math.abs(lid.rotation.z)>.001 || Math.abs(root.position.y-1.795)>.001)return 'not folded on BIOS';
            }
            if(edge && frame===(knuckles?119:59)){
              edge.getWorldPosition(size);
              const gap=bounds.setFromCenterAndSize(rim.position,rim.scale).distanceToPoint(size);
              if(gap>.025)return {part:edge.name,gap,time:e.clock};
            }
            let collision;
            rig.traverseVisible(mesh=>{
              if(!mesh.isMesh || mesh.parent.name==='disk-bite-fragment')return;
              if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
              part.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
              for(const solid of hardware){
                bounds.setFromCenterAndSize(solid.position,solid.scale);
                overlap.copy(part).intersect(bounds).getSize(size);
                if(Math.min(size.x,size.y,size.z)>.01)collision={part:mesh.name,solid:solid.name,time:e.clock};
              }
            });
            if(collision)return collision;
          }
          return null;
        },
        wiperArmClearance(){
          const e=stage.board.enemies.find(e=>e.id==='wiper'),root=island.getObjectByName('board-wiper');
          const torso=root.getObjectByName('raider-chassis'),chest=root.getObjectByName('raider-armor');
          const arms=root.getObjectsByProperty('name','raider-grip'),bounds=new THREE.Box3(),matrix=new THREE.Matrix4();
          chest.geometry.computeBoundingBox();
          const halfWidth=chest.geometry.boundingBox.max.x;
          const shells=arms.flatMap((arm,i)=>['wiper-shoulder','wiper-shoulder-cap','wiper-forearm'].map(name=>{
            const mesh=arm.getObjectByName(name);mesh.geometry.computeBoundingBox();return {mesh,side:i?1:-1};
          }));
          Object.assign(e,{clock:1.5,hp:10,hold:0,carrying:false,sector:null,takenAt:null,stompTime:0});
          stage.board.crabReach=null;stage.board.crabTime=-100;
          stage.board.sectors=72;stage.board.lostSectors=[];stage.board.fixed=[];
          player.position.set(stage.center,0,38);
          let gap=Infinity;
          for(let i=0;i<90;i++){
            computer.tick(1/30,true,false);root.updateWorldMatrix(true,true);
            for(const {mesh,side} of shells){
              matrix.copy(torso.matrixWorld).invert().multiply(mesh.matrixWorld);
              bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
              gap=Math.min(gap,(side>0?bounds.min.x:-bounds.max.x)-halfWidth);
            }
          }
          return gap;
        },
        keyShot(mode,reduced,round){
          const state=stage.board,e=state.enemies.find(enemy=>enemy.id==='logger');
          const root=island.getObjectByName('board-logger'),head=root.getObjectByName('raider-head');
          const indicator=root.getObjectByName('logger-rec'),cap=island.getObjectByName('logger-projectile');
          const tick=dt=>computer.tick(dt,true,reduced);
          for(const other of state.enemies)other.hp=0;
          state.crabTime=-100;state.crabReach=null;player.position.set(stage.center,0,38);
          tick(.01);playerReturn.reset();window.keyCues=[];
          const clock=12.65+round*2*Math.PI/.38;
          Object.assign(e,{hp:10,clock,keys:2,nextKey:clock+2,lastKey:null,hold:0,carrying:false,repel:null});
          tick(0);
          player.position.copy(root.position);player.position.z+=3.56;
          const high=head.position.y;
          let pressed=false,air=false;
          for(let i=0;i<75;i++){
            if(i===17 && mode==='interrupt')computer.clawHit(()=>({x:1,z:0,age:0}));
            if(i===26 && mode==='dodge')player.position.x+=2;
            tick(.02);
            if(i===16)pressed=head.position.y<high && indicator.material.emissiveIntensity>2 &&
              head.getObjectByName('logger-eyes').scale.y<.6 && !root.getObjectByName('logger-spring') &&
              !root.getObjectByName('logger-case').material.transparent;
            if(i===25)air=cap.visible;
          }
          const hp=Number(document.querySelector('#player-stability').getAttribute('aria-valuenow'));
          return {pressed,air,hp,keys:e.keys,cues:window.keyCues,finished:!cap.visible};
        },
        loggerPacket(reduced){
          const state=stage.board,e=state.enemies.find(enemy=>enemy.id==='logger');
          state.crabTime=-100;state.crabReach=null;state.fixed=[];state.sectors=72;state.lostSectors=[];
          for(const other of state.enemies)other.hp=0;
          Object.assign(e,{hp:10,clock:12,keys:0,nextKey:12.2,lastKey:null,hold:0,cycles:0,packetAt:null,carrying:false,repel:null});
          player.position.set(stage.center+2,0,31);
          window.keyCues=[];
          const root=island.getObjectByName('board-logger');
          const point=node=>node.getWorldPosition(new THREE.Vector3());
          const tick=dt=>computer.tick(dt,true,reduced);
          const caps=root.getObjectsByProperty('name','logger-key');
          const pointer=root.getObjectByName('logger-pointer'),led=root.getObjectByName('logger-rec');
          const keys=[.25,2.5,2.5,2.5].map(dt=>{
            tick(dt);
            return caps.filter(k=>k.visible).length;
          });
          const top=caps[3],raised=point(pointer).y;
          tick(.19);
          const finger=point(pointer),cap=point(top);
          const pressed=top.scale.y<.8 && finger.y<raised-.08 &&
            Math.abs(finger.y-cap.y-.198*top.scale.y)<.012 && Math.hypot(finger.x-cap.x,finger.z-cap.z)<.08 &&
            led.material.emissiveIntensity>(reduced?.65:2);
          tick(.31);keys.push(caps.filter(k=>k.visible).length);
          const packet=root.getObjectByName('logger-packet'),target=point(island.getObjectByName('ethernet-port'));
          target.y+=1.77;target.z+=1.22;
          const start=point(packet),sent=packet.visible;
          tick(1.75);
          const mid=point(packet),flight=packet.visible && mid.distanceTo(start)>10 && mid.distanceTo(target)>10;
          e.hold=1;tick(1);
          const paused=point(packet).distanceTo(mid)<.0001;
          tick(.51);
          const restarted=packet.visible && e.keys===1 && caps[0].visible;
          tick(1.39);
          const arriving=packet.visible && point(packet).distanceTo(target)<.2;
          tick(.11);
          return {keys,pressed,sent,flight,paused,restarted,arriving,done:!packet.visible,
            sectors:state.sectors,missing:state.lostSectors.length,carrying:e.carrying,
            fragment:!!root.getObjectByName('disk-bite-fragment'),cues:window.keyCues};
        },
        async borerRig(){
          const state=stage.board,e=state.enemies.find(enemy=>enemy.id==='cpu-borer');
          const root=island.getObjectByName('board-cpu-borer');
          const bit=root.getObjectByName('borer-auger'),helmet=root.getObjectByName('borer-helmet');
          const visor=root.getObjectByName('borer-visor'),drive=root.getObjectByName('borer-drive');
          const tile=root.getObjectByName('cpu-stolen-tile'),grip=root.getObjectByName('fragment-grip');
          player.position.set(stage.center,0,38);
          state.crabTime=-100;state.crabReach=null;state.lostChips=[];state.cpuChips=8;
          for(const other of state.enemies)other.hp=0;
          Object.assign(e,{hp:10,hold:0,repel:null,chipTarget:3,clock:5.28,carrying:false,stompTime:0});
          const tip=()=>root.worldToLocal(bit.localToWorld(new THREE.Vector3(0,0,.80)));
          computer.tick(0,true,false);
          const idle=tip(),angle=bit.rotation.z;
          const fx=root.getObjectByName('borer-contact'),cracks=root.getObjectByName('borer-fissures');
          const cuttings=root.getObjectByName('borer-cuttings');
          const plays=window.drillPlays??0;
          for(let i=0;i<16;i++)computer.tick(.04,true,false);
          const lowered=tip(),spin=bit.rotation.z,working=drive.rotation.x;
          const startCount=cracks.count;
          const visible=fx.visible && cuttings.visible && startCount>0 && !tile.visible &&
            (window.drillPlays??0)===plays && computer.hud().includes('Прерви бурение');
          player.position.copy(root.position);player.position.z+=20;
          computer.tick(.01,true,false);
          const distant=window.borerClip?.volume;
          player.position.copy(root.position);player.position.z+=1.3;
          computer.tick(.01,true,false);
          const currentSpin=bit.rotation.z;
          const clip=window.borerClip;
          const sound=window.drillPlays===plays+1 && distant>0 && distant<clip.volume && !clip.paused;
          e.hold=.4;computer.tick(.2,true,false);
          const stopped=!cuttings.visible && window.borerClip?.paused && currentSpin===bit.rotation.z && working===drive.rotation.x;
          e.hold=0;
          computer.tick(.04,true,false);
          const resumed=!clip.paused && Math.abs(clip.currentTime-.13)<.025;
          for(let i=1;i<100;i++)computer.tick(.04,true,false);
          const active=cracks.count>startCount && bit.rotation.z-currentSpin>100 && !e.carrying &&
            window.drillPlays===plays+2 && state.cpuChips===8;
          computer.tick(.04,true,true);
          const calm=!cuttings.visible && fx.visible && bit.rotation.z===0;
          for(let i=0;i<38;i++)computer.tick(.04,true,false);
          const lifted=!fx.visible && window.borerClip?.paused && computer.hud().includes('вернуть блок') && drive.rotation.x<.22 && tile.visible &&
            tile.getWorldPosition(new THREE.Vector3()).distanceTo(grip.getWorldPosition(new THREE.Vector3()))<.001;
          computer.tick(.04,true,true);
          const fixed=bit.rotation.z;computer.tick(.04,true,true);
          const reduced=fixed===bit.rotation.z;
          computer.scriptHit(()=>true,0,1,false);computer.tick(.01,true,false);
          const recovered=!e.carrying && state.cpuChips===8 && e.hp===9 && !tile.visible;
          e.clock=5.87;computer.tick(.01,true,false);
          player.position.copy(root.position);player.position.z+=1;
          // Confirm the browser actually decodes and plays the five-second cue.
          const mark=clip.currentTime;
          for(let i=0;i<100 && clip.currentTime<mark+.06;i++)await new Promise(resolve=>setTimeout(resolve,30));
          const audible=clip.currentTime>=mark+.06 && !clip.paused;
          computer.attack();
          const silenced=clip.paused;
          computer.tick(.01,true,false);
          const interrupted=silenced && !fx.visible && state.cpuChips===8 && e.hp===8 && !tile.visible && e.clock>6;
          return {visible,sound,resumed,audible,active,calm,recovered,interrupted,textured:helmet.material.map===helmet.material.bumpMap && helmet.material.map.image.width===512 &&
              visor.material.map.image.width===512 && bit.material.map===helmet.material.map,
            drilling:spin-angle>5 && idle.y>.6 && idle.z>1.25 && lowered.y>=0 && lowered.y<.045 &&
              Math.abs(lowered.x)<.58 && Math.abs(lowered.z)<.67,
            stopped,lifted,reduced};
        },
        cutterRig(){
          const state=stage.board,e=state.enemies.find(o=>o.id==='cpu-cutter');
          const root=island.getObjectByName('board-cpu-cutter'),body=root.children[0];
          const find=name=>root.getObjectByName(name);
          const blade=find('cutter-disc'),palm=find('cutter-hand'),tile=find('cpu-stolen-tile');
          const grip=find('fragment-grip'),finger=find('cutter-finger'),sparks=find('cutter-sparks');
          const model=root.getObjectsByProperty('name','cutter-disc').length===1 &&
            grip.parent===palm && root.getObjectsByProperty('name','cutter-finger').length===3 &&
            !!find('cutter-thumb') && !!find('cutter-armor').material.bumpMap && !!blade.material.map;
          for(const other of state.enemies)other.hp=0;
          Object.assign(state,{crabTime:-100,crabReach:null,lostChips:[],cpuChips:8});
          Object.assign(e,{clock:5.14,hp:10,hold:0,carrying:false,chipTarget:0,repel:null,stompTime:0});
          player.position.set(stage.center-4,0,6);
          const tick=(dt=.01,reduced=false)=>computer.tick(dt,true,reduced);
          tick();
          const spin=blade.rotation.z;
          for(let i=0;i<60;i++)tick();
          const cut=!!window.cutClip && !window.cutClip.paused && sparks.visible && !tile.visible &&
            blade.rotation.z-spin>10 && Math.abs(blade.parent.position.y-.4)<.06 && find('cutter-visor').scale.y<.8;
          const angle=blade.rotation.z;
          e.hold=.25;tick(.2);
          const paused=angle===blade.rotation.z && !sparks.visible && window.cutClip?.paused;
          e.hold=0;tick();
          const resumed=angle<blade.rotation.z && !window.cutClip?.paused;
          const boots=root.getObjectsByProperty('name','cutter-boot');
          const bounds=mesh=>{
            if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
            return mesh.geometry.boundingBox.clone().applyMatrix4(body.matrixWorld.clone().invert().multiply(mesh.matrixWorld));
          };
          let open;
          for(let i=0;i<100;i++){
            tick();
            if(!tile.visible)continue;
            if(e.clock>6.23 && e.clock<6.26)open=finger.rotation.x;
            root.updateWorldMatrix(true,true);
            if(boots.some(boot=>bounds(boot).intersect(bounds(tile)).getSize(new THREE.Vector3()).y>.01))
              throw Error('Cutter tile intersects boot at '+e.clock);
          }
          const carrying=tile.visible && e.carrying && state.cpuChips===7 && !sparks.visible && window.cutClip?.paused &&
            finger.rotation.x<open-.3 && grip.getWorldPosition(new THREE.Vector3()).distanceTo(tile.getWorldPosition(new THREE.Vector3()))<.001;
          tick(.01,true);const still=blade.rotation.z;tick(.02,true);
          const reduced=still===blade.rotation.z && !sparks.visible && tile.visible;
          window.cutterSounds=[];
          const resting=blade.parent.position.z;
          for(let i=0;i<11;i++){
            player.position.copy(root.position);player.position.z+=3;
            tick(.04);
          }
          const extending=blade.parent.position.z>resting+.4;
          player.position.set(stage.center,0,38);tick(.08);
          const dodge=extending && tile.visible && window.cutterSounds.join()==='swing' &&
            grip.getWorldPosition(new THREE.Vector3()).distanceTo(tile.getWorldPosition(new THREE.Vector3()))<.001;
          computer.scriptHit(()=>true,0,10,false);tick();
          return {model,cut,paused,resumed,carrying,reduced,dodge,recovered:state.cpuChips===8 && !root.visible};
        },
        cpuVirusRig(){
          const state=stage.board,e=state.enemies.find(o=>o.id==='cpu-virus');
          const root=island.getObjectByName('board-cpu-virus'),body=root.children[0];
          const aerials=root.getObjectsByProperty('name','cpu-virus-antenna');
          const boots=root.getObjectsByProperty('name','cpu-virus-boot');
          const chip=root.getObjectByName('cpu-stolen-tile'),signal=root.getObjectByName('cpu-virus-signal');
          const head=root.getObjectByName('cpu-virus-head'),shell=root.getObjectByName('cpu-virus-shell');
          const coating=shell.material,eyes=root.getObjectByName('cpu-virus-eyes');
          const textured=coating.map===island.getObjectByName('reader-lacquer').material.map &&
            !!coating.bumpMap && !!root.getObjectByName('cpu-virus-glass').material.map;
          player.position.set(stage.center,0,38);
          state.crabTime=-100;state.crabReach=null;state.lostChips=[];state.cpuChips=8;
          for(const other of state.enemies)other.hp=0;
          Object.assign(e,{hp:10,hold:0,repel:null,chipTarget:7,clock:5.25,carrying:false,stompTime:0});
          computer.tick(.02,true,false);
          const idle=head.rotation.x,ready=signal.material.color.getHex();
          const angles=aerials.map(a=>a.rotation.x);
          for(let i=0;i<34;i++)computer.tick(.02,true,false);
          const reach=head.rotation.x>idle+.13 && !chip.visible && aerials.length===2 &&
            aerials.every((a,i)=>Math.abs(a.rotation.x-angles[i])>.20);
          const bounds=mesh=>{
            const relative=body.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
            if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
            return mesh.geometry.boundingBox.clone().applyMatrix4(relative);
          };
          for(let i=0;i<90;i++){
            computer.tick(.01,true,false);
            if(!chip.visible)continue;
            root.updateWorldMatrix(true,true);
            const tile=bounds(chip);
            if(boots.some(boot=>bounds(boot).intersect(tile).getSize(new THREE.Vector3()).y>.008))
              throw Error('CPU tile intersects a boot at '+e.clock);
          }
          const carrying=chip.visible && ready!==signal.material.color.getHex() && state.cpuChips===7;
          const pose=()=>[head.rotation.x,eyes.position.x,...aerials.map(a=>a.rotation.x)].join();
          const start=pose();e.hold=.4;computer.tick(.2,true,false);
          const frozen=start===pose();
          e.hold=0;computer.tick(.05,true,true);
          const calm=pose();computer.tick(.05,true,true);
          const reduced=calm===pose();
          computer.scriptHit(()=>true,0,10,false);computer.tick(.01,true,false);
          return {textured,reach,carrying,frozen,reduced,recovered:state.cpuChips===8 && !root.visible};
        },
        stompCheck(id,plasticFragment){
          const state=stage.board,e=state.enemies.find(enemy=>enemy.id===id);
          const root=island.getObjectByName('board-'+id),cpu=id.startsWith('cpu');
          const piece=root.getObjectByName(cpu?'cpu-stolen-tile':'disk-bite-fragment');
          const foot=root.getObjectByName('stamping-leg'),sparks=root.getObjectByName('fragment-sparks');
          const takenAt=cpu || id==='rootkit'?6:3;
          const travel=cpu?4.5:id==='rootkit'?1.5:7;
          for(const enemy of state.enemies)enemy.hp=0;
          state.crabTime=-100;state.crabReach=null;
          player.position.set(stage.center,0,38);
          Object.assign(e,{clock:takenAt+.73,repel:null,carrying:true,plasticFragment,hp:10,hold:0,sector:7,chipTarget:0,takenAt,stompTime:0});
          const grip=root.getObjectByName('fragment-grip');
          const model=cpu?piece:piece.getObjectByName(plasticFragment?'hdd-plastic-panel':'hdd-circuit-shard');
          if(plasticFragment && model.material!==island.getObjectByName('hdd-case-half').material){
            return 'fragment does not match the HDD case material';
          }
          const correct=()=>piece.visible && (cpu || (model.visible && piece.children.filter(m=>m.visible).length===1));
          for(let i=0;i<8;i++){
            computer.tick(.05,true,false);
            const pos=grip.getWorldPosition(new THREE.Vector3()),q=grip.getWorldQuaternion(new THREE.Quaternion());
            if(!correct() || pos.distanceTo(piece.getWorldPosition(new THREE.Vector3()))>.0001 ||
                q.angleTo(piece.getWorldQuaternion(new THREE.Quaternion()))>.0001)return 'slipping grip';
          }
          e.clock=takenAt+travel;e.stompTime=.4+3.77-.13;
          const sample=dt=>{
            computer.tick(dt,true,false);root.updateWorldMatrix(true,true);
            if(!correct())throw Error(id+" changed fragment while stomping");
            return new THREE.Box3().setFromObject(model,true);
          };
          window.keyCues=[];
          const before=sample(.02),raised=new THREE.Box3().setFromObject(foot,true).min.y;
          e.hold=.5;
          const paused=sample(.4).equals(before) && raised===new THREE.Box3().setFromObject(foot,true).min.y;
          e.hold=0;
          const after=sample(.17),sole=new THREE.Box3().setFromObject(foot,true);
          const cracked=root.getObjectsByProperty('name','fragment-crack').filter(c=>c.visible).length;
          const spark=sparks.visible;
          const planted=Math.abs(after.min.y-root.position.y)<.001;
          return {paused,raised:raised>sole.min.y+.06,cracked,sparks:spark,
            fixed:planted &&
              before.getCenter(new THREE.Vector3()).setY(0).distanceTo(after.getCenter(new THREE.Vector3()).setY(0))<.015,
            contact:Math.abs(sole.min.y-after.max.y)<.01 && sole.max.x>after.min.x && sole.min.x<after.max.x &&
              sole.max.z>after.min.z && sole.min.z<after.max.z};
        },
        returnedModel(plasticFragment){
          const state=stage.board,e=state.enemies.find(enemy=>enemy.id==='virus');
          for(const enemy of state.enemies)enemy.hp=0;
          e.plasticFragment=plasticFragment;
          state.lostSectors=[];state.sectors=72;
          state.crabReach={at:state.clock-.72,x:-35,z:20.6,point:{x:-35,z:20.6},side:-1,
            enemy:e.id,fragment:8,outcome:'caught'};
          computer.tick(0,true,false);
          const returned=island.getObjectByName('guardian-returned-sector');
          return returned.visible && returned.children.filter(m=>m.visible).map(m=>m.name);
        },
        theftFrames(){
          this.at(-34,22);window.cracks=0;
          const bites={virus:3,'virus-north':3,wiper:3,cipher:3,rootkit:6};
          const enemies=stage.board.enemies.filter(e=>Object.hasOwn(bites,e.id));
          stage.board.crabTime=-20;
          for(const e of enemies){
            e.clock=bites[e.id]-.125;
          }
          const frame=dt=>{
            computer.tick(dt,true,false);
            return enemies.map(e=>{
              const body=island.getObjectByName('board-'+e.id);
              const piece=body.getObjectByName('disk-bite-fragment');
              const grip=body.getObjectByName('cipher-chip-grip')??body.getObjectByName('wiper-cutting-edge')??body.getObjectByName('rootkit-knuckles');
              const gripGap=grip && grip.getWorldPosition(new THREE.Vector3()).distanceTo(piece.getWorldPosition(new THREE.Vector3()));
              const smile=body.getObjectByName('cipher-display-emitters')?.material.uniforms.expression.value.y;
              const piston=e.id==='wiper'?body.getObjectByName('wiper-crosshead').position.y:null;
              return {id:e.id,piston,smile,fragment:piece.visible,height:piece.scale.y,sector:e.sector,cracks:window.cracks,gripGap};
            });
          };
          return [frame(.125),frame(.30),frame(7.2),frame(4.3),frame(5.7)];
        },
        pauseTime(){const before=stage.board.clock;computer.tick(10,false,true);return stage.board.clock-before},
        bolt(id){
          const body=island.getObjectByName('board-'+id);
          body.updateWorldMatrix(true,true);
          const point=new THREE.Box3().setFromObject(body.children[0]).getCenter(new THREE.Vector3());
          const from=point.clone();from.z+=2;
          return computer.pulseHit(new THREE.Raycaster(from,new THREE.Vector3(0,0,-1),0,8),true);
        },
        thermalPose(){
          const card=island.getObjectByName('gpu-shroud'),snail=island.getObjectByName('board-miner');
          return {roof:card.position.y+card.scale.y/2,feet:snail.position.y,plugged:island.getObjectByName('miner-lead').visible};
        },
        loadAt(time,reduced=false){
          const e=stage.board.enemies.find(e=>e.id==='miner');e.clock=time;
          computer.tick(0,true,reduced);
          return {sparks:island.getObjectByName('gpu-socket-sparks').visible,
            heat:island.getObjectByName('gpu-thermal-arcs').material.color.r,
            shell:island.getObjectByName('miner-shell-hinge').rotation.x,
            fans:island.getObjectsByProperty('name','gpu-impeller').map(v=>v.parent.rotation.z)};
        },
        rotorStep(hold){
          const e=stage.board.enemies.find(e=>e.id==='miner');
          const rotors=island.getObjectsByProperty('name','gpu-impeller').map(obj=>obj.parent);
          e.clock=3.6*.71;e.hold=hold;
          const before=rotors.map(rotor=>rotor.rotation.z);
          for(let i=0;i<8;i++)computer.tick(.04,true,false);
          return rotors.map((rotor,i)=>rotor.rotation.z-before[i]);
        },
        atlasReady(){
          let ready=false;
          island.traverse(obj=>{
            const image=Array.isArray(obj.material) && obj.material[0].map?.image;
            if(image?.naturalWidth===1024 && image.src?.includes('/gpu/shroud.webp'))ready=true;
          });
          const board=island.getObjectByName('hdd-motor-board'),disk=board.material.map;
          return ready && disk?.image?.naturalWidth===1536 && disk.image.naturalHeight===768
            && island.getObjectByName('hdd-platter-sector').material.map===disk;
        },
        overheat(){
          stage.board.enemies.find(e=>e.id==='miner').hold=0;
          stage.board.temperature=119.999;
          computer.tick(.1,true,true);
          return this.thermalPose();
        },
        climbAndStrike(){
          const card=island.getObjectByName('gpu-shroud'),origin=card.position;
          player.position.set(origin.x-4.8,0,origin.z+4.5);
          const physics=createPhysicsState(),limits={x:[stage.center-54,stage.center+54],z:[-44,44]};
          function jumpTo(x,z){
            for(let f=0;f<60;f++){
              const vx=THREE.MathUtils.clamp((origin.x+x-player.position.x)*60,-4,4);
              const vz=THREE.MathUtils.clamp((origin.z+z-player.position.z)*60,-4,4);
              movePlayer(player.position,physics,{dt:1/60,vx,vz,limits,jump:f===0},solids);
            }
          }
          jumpTo(-4.8,2.1);jumpTo(-4.8,.25);jumpTo(-4.05,0);jumpTo(-3.35,.1);
          const roof=origin.y+card.scale.y/2,reachable=physics.grounded && Math.abs(player.position.y-roof)<.001;
          player.rotation.y=-Math.PI/2;
          return reachable && !computer.attack(true) && computer.attack(true,BLOCKER_DAMAGE,undefined,BLOCKER_REACH);
        },
        field(id){const obj=island.getObjectByName('board-'+id);computer.scriptHit(p=>p.distanceTo(obj.position)<.5,7,1,true);computer.tick(.04,true,false)},
        exit:()=>{player.position.set(stage.center+boardExit.x,0,boardExit.z)},
        socketContacts(){
          const lod=island.getObjectByName('cpu-socket-contacts');
          const pins=lod.getObjectByName('cpu-copper-pins'),holes=lod.getObjectByName('cpu-pin-recesses');
          const a=new THREE.Matrix4(),b=new THREE.Matrix4();
          let aligned=pins.count===holes.count;
          for(let i=0;i<pins.count;i++){
            pins.getMatrixAt(i,a);holes.getMatrixAt(i,b);
            aligned &&=a.elements[12]===b.elements[12] && a.elements[14]===b.elements[14]
              && a.elements[13]-pins.geometry.parameters.height/2<b.elements[13];
          }
          const view=camera.clone();
          function detail(distance){
            lod.getWorldPosition(view.position);view.position.x+=distance;view.updateMatrixWorld();
            lod.update(view);return pins.parent.visible;
          }
          return {count:pins.count,aligned,near:detail(4),far:detail(40),nearAgain:detail(4)};
        },
        cpuCooling(dt,active,reduced){
          computer.tick(dt,active,reduced);
          const cooler=island.getObjectByName('cpu-top-flow-cooler');
          const rotor=cooler.getObjectByName('cpu-downdraft-rotor');
          const housing=new THREE.Box3().setFromObject(cooler);
          const tiles=island.getObjectsByProperty('name','cpu-die-tile');
          return {angle:rotor.rotation.y,clear:tiles.length===8 && tiles.every(t=>
            new THREE.Box3().setFromObject(t).min.z>housing.max.z)};
        },
        wormStrike(scenario,reduced=false){
          const state=stage.board,worm=state.enemies.find(e=>e.id==='worm');
          const root=island.getObjectByName('board-worm'),head=root.getObjectByName('plug-housing').parent;
          const tail=root.getObjectByName('worm-plate-7'),arc=root.getObjectByName('worm-arc');
          const flash=root.getObjectByName('worm-contact'),copy=island.getObjectByName('board-worm-copy');
          for(const enemy of state.enemies)enemy.hp=0;
          state.clock+=3;state.crabTime=-1000;state.crabReach=null;
          player.position.set(stage.center,0,38);computer.tick(.02,true,reduced);playerReturn.reset();
          delete worm.repel;
          Object.assign(worm,{hp:10,clock:scenario==='copy'?6.65:1,hold:0,cycles:0});
          computer.tick(0,true,reduced);root.rotation.y=0;
          player.position.copy(root.position);player.position.z+=3.6;
          const start=player.position.clone();
          const wall=new THREE.Object3D();wall.position.copy(root.position);wall.position.y=1;
          wall.position.z+=1.6;wall.scale.set(3,2,.2);
          window.wormSounds=[];
          let charged=false,spark=false,reach=0,extended=false,early=false,duplicate=false;
          const hp=()=>Number(document.querySelector('#player-stability').getAttribute('aria-valuenow'));
          for(let i=0;i<40;i++){
            if(i===8 && scenario==='interrupt')computer.scriptHit(()=>true,1.1,1,true);
            if(i===17){
              if(scenario==='cover')solids.push(wall);
              if(scenario==='hold')computer.scriptHit(()=>true,1.1,1,true);
              if(scenario==='pause'){computer.tick(.02,false,reduced);break}
              if(scenario==='defeat')computer.scriptHit(()=>true,0,10,false);
            }
            // Sidestep at the actual walking speed while staying in melee range.
            if(scenario==='dodge' && i>=12 && i<23)player.position.x+=4*.02;
            computer.tick(.02,true,reduced);computer.settlePlayer();
            charged ||= i<16 && arc.visible && arc.count===8 && head.position.z<.06;
            early ||= i<23 && (hp()<10 || flash.visible || window.wormSounds.includes('impact'));
            early ||= i<15 && window.wormSounds.includes('swing');
            if(flash.visible && arc.visible && arc.count===16)spark=true;
            reach=Math.max(reach,head.position.z);
            extended ||= head.position.z-tail.position.z>2.65;
            duplicate ||= copy.visible;
          }
          if(scenario==='cover')solids.pop();
          return {charged,early,spark,hp:hp(),reach,extended,duplicate,sounds:window.wormSounds,
            settled:!arc.visible && !flash.visible,still:start.distanceTo(player.position)<.001};
        },
        wormContacts(){
          const worm=stage.board.enemies.find(e=>e.id==='worm');
          Object.assign(worm,{clock:6.2,hp:10,hold:0,cycles:0});
          const root=island.getObjectByName('board-worm');
          const tail=root.getObjectByName('worm-plate-7');
          computer.tick(0,true,false);
          // Isolate the curved silhouette on an open patch, facing +Z.
          root.position.set(stage.center,0,28);root.rotation.y=0;
          const tip=tail.getWorldPosition(new THREE.Vector3());
          const p=player.position;
          p.copy(tip);p.y=0;
          const boxes=computer.settlePlayer().filter(box=>box.enemy===worm);
          const moved=p.distanceTo(tip)>.25;
          const ray=(x,y,z)=>computer.pulseHit(new THREE.Raycaster(
            new THREE.Vector3(x-2,y,z),new THREE.Vector3(1,0,0),0,4),true);
          const miss=ray(tip.x,1.45,tip.z);
          const head=ray(root.position.x,1.46,root.position.z+.15);
          const end=ray(tip.x,tip.y,tip.z);
          p.copy(tip);p.z-=.8;p.y=0;
          const melee=computer.attack();
          const hp=worm.hp;
          computer.scriptHit(()=>true,0,1,false);
          const once=hp-worm.hp;
          worm.hp=0;p.copy(tip);p.y=0;
          const removed=computer.settlePlayer().every(box=>box.enemy!==worm);
          return {moved,tailBox:boxes.some(box=>box.node===tail),miss,head:head<4,end:end<4,melee,once,removed};
        },
        startTransfer(){
          const worm=stage.board.enemies.find(e=>e.id==='worm');
          Object.assign(worm,{clock:6.27,hp:10,cycles:0,hold:0});
          player.position.set(stage.center-34,0,1);
          window.transfers=0;
          computer.tick(.03,true,false);computer.tick(.05,true,false);
        },
        transferStatus(){
          const copy=island.getObjectByName('board-worm-copy');
          const bits=island.getObjectByName('worm-data-stream');
          const lamp=island.getObjectByName('lan-activity');
          const advance=dt=>computer.tick(dt,true,false);
          computer.tick(.1,false,false);
          const paused=window.transferSound.paused;
          advance(7.15-stage.board.enemies.find(e=>e.id==='worm').clock);
          const split=copy.visible && bits.visible && copy.getObjectByName('worm-plate-7').scale.x<.1;
          const resumeOffset=window.transferSound.currentTime;
          advance(.6);
          const full=copy.getObjectByName('worm-plate-7').scale.x>.9;
          advance(.42);
          const arrival=lamp.material.color.r>.9 && copy.visible;
          advance(.5);
          const settled=!copy.visible && !bits.visible && lamp.material.color.r<.2 && window.transferSound.paused;
          player.position.set(stage.center+30,0,0);
          advance(4.7);
          computer.tick(.92,true,true);
          const quiet=copy.visible && !bits.visible && window.transferSound.paused;
          return {paused,split,resumeOffset,full,arrival,settled,quiet,plays:window.transfers};
        },
        boardRewards(){
          const bags=island.getObjectsByProperty('name','player-reward-gold').filter(m=>m.visible);
          return {coins:playerAccount.coins,bags:bags.length};
        },
        takeReward(key){
          const drop=stage.board[key];
          const bags=island.getObjectsByProperty('name','player-reward-gold').filter(m=>m.visible);
          const bagMesh=bags.find(m=>Math.abs(m.position.x-drop.x)<.01 && Math.abs(m.position.z-drop.z-1.1)<.01);
          const p=bagMesh.position;
          island.updateMatrixWorld(true);
          function aim(distance){
            player.position.set(p.x,0,p.z+distance);
            camera.position.copy(player.position);camera.position.y+=1.5;
            camera.lookAt(p);camera.updateMatrixWorld();
            ray.setFromCamera(new THREE.Vector2(),camera);
          }
          aim(6);
          const far=computer.collect(ray,'wand');
          aim(2);
          const wrongTool=computer.collect(ray,'wood-axe');
          const before=this.boardRewards();
          act(0);act(0);
          return {far,wrongTool,before,after:this.boardRewards()};
        },
        wormFrame(dt=0,reduced=false){
          computer.tick(dt,true,reduced);
          const source=island.getObjectByName('board-worm'),copy=island.getObjectByName('board-worm-copy');
          const state=stage.board.enemies.find(e=>e.id==='worm');
          return {time:state.clock,source:source.visible,copy:copy.visible,scale:copy.scale.x,
            joint:source.getObjectByName('worm-plate-5').position.x,
            face:!!source.getObjectByName('worm-visor'),copyFace:!!copy.getObjectByName('worm-visor')};
        },
        overview(){
          const view=new THREE.OrthographicCamera(-70,70,53,-53,.1,500);
          view.position.set(stage.center+52,98,116);view.lookAt(stage.center,0,0);
          const out=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
          out.setSize(800,606);const photo=new THREE.Scene();
          photo.add(new THREE.HemisphereLight(0xfff6de,0x7e9195,2.0));const light=new THREE.DirectionalLight(0xffeaca,2.5);light.position.set(-12,32,10);photo.add(light);
          // Reparent briefly so the atlas tile contains only the island with alpha.
          photo.add(island);out.render(photo,view);scene.add(island);const png=out.domElement.toDataURL();out.dispose();return png;
        }
      };
    `}));
    await page.goto('http://127.0.0.1:8592/game.html');await page.locator('#play').click();
    await page.evaluate(()=>{boardTest.go();boardTest.at(0,36)});
    // The game clock is frozen above; texture decoding finishes independently of frames.
    await page.waitForFunction(()=>boardTest.atlasReady() && boardTest.guardianFinishReady(),null,{polling:50});
    assert.equal(await page.evaluate(()=>boardTest.pauseTime()),0);
    const {serviceTasks}=await import('../quests/board-service-tasks.js');
    const {nodes,threats}=await import('../quests/board-defense.js');
    assert.deepEqual(await page.evaluate(disk=>boardTest.sampleGuardian(disk),nodes.find(n=>n.id==='disk')),{legs:6,moving:1,onTarget:true,returned:true,signal:true});
    const drive=await page.evaluate(()=>boardTest.parts());
    assert.equal(drive.width,10);assert.equal(drive.depth,6.7);assert.equal(drive.baseHeight,.11*4);
    assert.equal(drive.shapes,12);assert.equal(drive.disk,72);
    assert.ok(Math.abs(drive.crabY-(.64+4*(.76+.16+.135)))<.001);
    if(process.env.BOARD_OVERVIEW){
      const png=await page.evaluate(()=>boardTest.overview());
      fs.writeFileSync(process.env.BOARD_OVERVIEW,Buffer.from(png.split(',')[1],'base64'));
    }
    await page.keyboard.press('KeyE');
    const dialog=page.locator('#workshop-dialog');
    await dialog.locator('.board-schematic').evaluate(img=>img.decode());
    assert.equal(await dialog.locator('.board-node-list button').count(),8);
    assert.match(await dialog.innerText(),/Исправно 0 из 8/);
    await dialog.getByRole('button',{name:'Блок питания',exact:true}).click();
    await dialog.getByRole('button',{name:'Начать диагностику'}).click();
    await dialog.getByRole('button',{name:serviceTasks.psu.cards[0],exact:true}).click();
    await dialog.getByRole('button',{name:'К сводке'}).click();
    await dialog.getByRole('button',{name:'Продолжить диагностику'}).click();
    for(const label of serviceTasks.psu.cards.slice(1))await dialog.getByRole('button',{name:label,exact:true}).click();
    assert.match(await dialog.locator('.board-report').innerText(),/контрольный вопрос/);
    assert.ok(!(await page.evaluate(()=>boardTest.state())).fixed.includes('psu'));
    await dialog.getByRole('button',{name:'Видеокарта',exact:true}).click();
    assert.match(await dialog.locator('.board-report').innerText(),/Майнер/);
    assert.equal(await dialog.getByRole('button',{name:'Начать диагностику'}).count(),0);
    if(process.env.BOARD_CONSOLE)await dialog.screenshot({path:process.env.BOARD_CONSOLE});
    await dialog.getByRole('button',{name:'Поставить маяк'}).click();
    assert.match(await page.locator('#quest-action').innerText(),/Видеокарта/);
    // Exercise the media-element fallback and its gesture retry. The native
    // Web Audio path is measured in browser-cooler-loop.cjs.
    await page.evaluate(()=>{window.AudioContext=undefined});
    assert.equal(await page.evaluate(()=>window.fanAttempts),0);
    await page.evaluate(()=>boardTest.at(38,-22));
    await page.evaluate(()=>boardTest.at(38,-22));
    assert.equal(await page.evaluate(()=>window.fanAttempts),1,'wait for a gesture after denied autoplay');
    await page.keyboard.press('Shift');
    await page.waitForFunction(()=>fanClip.currentTime>0 && !fanClip.paused,null,{polling:50});
    assert.ok(await page.evaluate(()=>fanClip.loop && fanClip.duration===8));
    await page.evaluate(()=>{fanClip.currentTime=7.95});
    await page.waitForFunction(()=>!fanClip.paused && fanClip.currentTime<.6,null,{polling:40});
    const nearVolume=await page.evaluate(()=>fanClip.volume);
    await page.evaluate(()=>boardTest.at(33,-27));
    const gpuAtSource=await page.evaluate(()=>fanClip.volume);
    await page.evaluate(()=>boardTest.at(0,-6));
    await page.waitForFunction(()=>window.cpuClip?.currentTime>0 && !cpuClip.paused,null,{polling:50});
    const cpuAtSource=await page.evaluate(()=>cpuClip.volume);
    assert.ok(cpuAtSource>0 && cpuAtSource<gpuAtSource);
    assert.ok(await page.evaluate(()=>cpuClip.loop && fanClip.paused));
    await page.evaluate(()=>boardTest.at(0,3));
    assert.ok(await page.evaluate(()=>cpuClip.volume)<cpuAtSource);
    await page.evaluate(()=>boardTest.pauseTime());
    assert.ok(await page.evaluate(()=>cpuClip.paused));
    await page.evaluate(()=>boardTest.at(0,-6));
    await page.waitForFunction(()=>!cpuClip.paused,null,{polling:50});
    await page.evaluate(()=>boardTest.at(46,-27));
    assert.ok(await page.evaluate(()=>fanClip.volume)<nearVolume);
    assert.ok(await page.evaluate(()=>cpuClip.paused));
    await page.evaluate(()=>boardTest.at(0,36));
    assert.ok(await page.evaluate(()=>fanClip.paused));
    await page.evaluate(()=>boardTest.at(38,-22));
    await page.evaluate(()=>boardTest.pauseTime());
    assert.ok(await page.evaluate(()=>fanClip.paused));
    await page.evaluate(()=>boardTest.at(38,-22));
    await page.keyboard.press('KeyE');assert.match(await dialog.innerText(),/Сначала отключи угрозы/);
    await page.keyboard.press('Escape');
    const windup=await page.evaluate(()=>boardTest.loadAt(3.6*.28));
    const push=await page.evaluate(()=>boardTest.loadAt(3.6*.44));
    const peak=await page.evaluate(()=>boardTest.loadAt(3.6*.71));
    assert.ok(windup.shell<0 && push.shell>0 && !push.sparks && peak.sparks);
    assert.ok(peak.heat>windup.heat+.55);
    const quiet=await page.evaluate(()=>boardTest.loadAt(3.6*.71,true));
    assert.ok(!quiet.sparks && quiet.shell===0 && quiet.heat<peak.heat);
    const fast=await page.evaluate(()=>boardTest.rotorStep(0));
    const fastPitch=await page.evaluate(()=>fanClip.playbackRate);
    const slowing=await page.evaluate(()=>boardTest.rotorStep(2));
    const idle=await page.evaluate(()=>boardTest.rotorStep(2));
    assert.equal(fast.length,2);assert.ok(fast[0]*fast[1]<0,'the two motors counter-rotate');
    fast.forEach((v,i)=>assert.ok(Math.abs(v)>Math.abs(slowing[i]) && Math.abs(slowing[i])>Math.abs(idle[i]) && idle[i]!==0));
    assert.ok(await page.evaluate(()=>fanClip.playbackRate)<fastPitch);
    const intact=await page.evaluate(()=>boardTest.thermalPose());
    assert.ok(intact.plugged && Math.abs(intact.roof-intact.feet)<.001);
    await page.evaluate(()=>boardTest.field('miner'));
    const held=await page.evaluate(()=>boardTest.loadAt(3.6*.71));
    assert.ok(!held.sparks && held.heat<peak.heat);
    assert.ok(await page.evaluate(()=>boardTest.climbAndStrike()),'jump from the board onto the GPU and land a melee hit');
    const miner=(await page.evaluate(()=>boardTest.state())).enemies[4];
    assert.equal(miner.hp,7);assert.ok(miner.hold>6);
    assert.ok(await page.evaluate(points=>boardTest.reachable(points),[
      [-4,38],[40,-37],...nodes.map(n=>[n.x+5,n.z+6])
    ]),'every console and both portals are walkable from the entrance');
    const collapsed=await page.evaluate(()=>boardTest.overheat());
    assert.ok(await page.evaluate(()=>fanClip.paused),'a broken card makes no fan noise');
    assert.ok(collapsed.roof<intact.roof && Math.abs(collapsed.roof-collapsed.feet)<.001 && !collapsed.plugged);
    const bitten=await page.evaluate(()=>boardTest.parts(8));
    assert.ok(bitten.disk>0 && bitten.disk<72);assert.equal(bitten.disk,(await page.evaluate(()=>boardTest.state())).sectors);
    const damaged=await page.evaluate(()=>boardTest.parts(502));
    assert.equal(damaged.disk,0);assert.equal(damaged.cpu,1);
    // Advance four full Ghost cycles so it is visible for the combat check below.
    assert.equal(await page.evaluate(()=>boardTest.parts(60).cpu),0);
    const {coins}=await page.evaluate(()=>boardTest.boardRewards());
    for(const [id] of threats){
      for(let n=0;n<5;n++)await page.evaluate(id=>boardTest.bolt(id),id);
    }
    assert.deepEqual((await page.evaluate(()=>boardTest.state())).enemies.filter(e=>e.hp>0).map(e=>[e.id,e.hp]),[]);
    assert.deepEqual(await page.evaluate(()=>boardTest.boardRewards()),{coins,bags:2});
    for(const n of nodes){
      await page.evaluate(n=>boardTest.at(n.x+5,n.z+5),n);await page.keyboard.press('KeyE');
      const cards=serviceTasks[n.id].cards;
      if(n.id!=='psu'){
        await dialog.getByRole('button',{name:cards[1],exact:true}).click();
        assert.match(await dialog.innerText(),/пока не проходит/);
        for(const label of cards)await dialog.getByRole('button',{name:label,exact:true}).click();
      }
      await dialog.getByRole('button',{name:n.answers[(n.correct+1)%3],exact:true}).click();
      assert.match(await dialog.innerText(),/Проверка не прошла/);
      await dialog.getByRole('button',{name:n.answers[n.correct],exact:true}).click();
      assert.ok(!await dialog.isVisible());
      if(n.id==='gpu'){
        await page.evaluate(()=>boardTest.at(38,-22));
        await page.waitForFunction(()=>!fanClip.paused && fanClip.currentTime>0,null,{polling:50});
        await page.keyboard.press('KeyE');
        assert.match(await dialog.innerText(),/Узел работает/);
        assert.doesNotMatch(await dialog.innerText(),/подключился|развалилась/);
        await page.keyboard.press('Escape');
      }
    }
    const restored=await page.evaluate(()=>boardTest.parts());
    assert.equal(restored.shapes,12);assert.equal(restored.disk,72);assert.equal(restored.crabY,drive.crabY);assert.equal(restored.cpu,8);
    assert.ok(restored.crabY>damaged.crabY+.45);
    assert.equal((await page.evaluate(()=>boardTest.thermalPose())).roof,intact.roof);
    const keys=()=>page.evaluate(()=>boardTest.bag().filter(i=>i.kind==='key').map(i=>i.quantity));
    assert.deepEqual(await keys(),[]);
    assert.equal((await page.evaluate(()=>boardTest.state())).goal,'disk');
    assert.match(await page.locator('#quest-action').textContent(),/ключ у Антивируса/);
    await page.evaluate(()=>boardTest.at(0,36));await page.keyboard.press('KeyE');
    assert.equal(await dialog.getByRole('button',{name:'Забрать ключ'}).count(),0);
    await page.keyboard.press('Escape');
    assert.ok(!await page.evaluate(()=>boardTest.unlocked()));
    await page.evaluate(()=>boardTest.at(-27,19));
    assert.match(await page.locator('#field-action').textContent(),/Антивирус/);
    await page.keyboard.press('KeyE');
    assert.equal(await dialog.locator('h2').textContent(),'Антивирус');
    const gift=await dialog.locator('.guardian-gift').evaluate(async i=>{await i.decode();return i.src});
    if(process.env.KEY_GIFT)await dialog.screenshot({path:process.env.KEY_GIFT});
    const takeKey=dialog.getByRole('button',{name:'Забрать ключ'});
    await page.evaluate(()=>boardTest.full('key.computer-in-danger'));
    await takeKey.click();
    assert.match(await dialog.innerText(),/Освободи одну ячейку/);
    assert.deepEqual(await keys(),[]);
    assert.ok(!await page.evaluate(()=>boardTest.unlocked()));
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{boardTest.full('talisman.antivirus');boardTest.at(-34,21)});
    await page.keyboard.press('KeyE');await takeKey.click();
    assert.ok(await page.evaluate(()=>boardTest.unlocked()));
    assert.deepEqual(await keys(),[1]);
    const takeAmulet=dialog.getByRole('button',{name:'Забрать амулет'});
    await takeAmulet.click();
    assert.match(await dialog.innerText(),/сохраню амулет/);
    await page.keyboard.press('Escape');
    await page.evaluate(()=>boardTest.full(null));
    await page.keyboard.press('KeyE');
    assert.equal(await takeKey.count(),0);
    await takeAmulet.click();
    await page.keyboard.press('KeyE');
    assert.equal(await takeAmulet.count(),0);
    assert.deepEqual(await keys(),[1]);
    await page.keyboard.press('Escape');await page.keyboard.press('KeyB');
    await page.locator('[data-item="talisman.antivirus"] img').evaluate(i=>i.decode());
    const keyCell=page.locator('[data-item="key.computer-in-danger"]');
    assert.equal(await keyCell.locator('img').evaluate(async i=>{await i.decode();return i.src}),gift);
    if(process.env.KEY_BAG){
      await keyCell.click();
      await page.locator('#inventory-dialog').screenshot({path:process.env.KEY_BAG});
    }
    if(process.env.AMULET_BAG){
      await page.locator('[data-item="talisman.antivirus"]').click();
      await page.locator('#inventory-dialog').screenshot({path:process.env.AMULET_BAG});
    }
    await page.keyboard.press('Escape');await page.keyboard.press('KeyC');
    const talisman=page.locator('[data-slot="talisman"]');
    await talisman.click();await page.getByRole('button',{name:'Надеть · Амулет Антивируса'}).click();
    await talisman.locator('img').evaluate(i=>i.decode());
    await page.keyboard.press('Escape');assert.ok(await page.evaluate(()=>boardTest.worn()));
    if(process.env.AMULET_PORTRAIT){
      const data=await page.evaluate(()=>boardTest.portrait());
      fs.writeFileSync(process.env.AMULET_PORTRAIT,Buffer.from(data.split(',')[1],'base64'));
    }
    await page.keyboard.press('KeyL');assert.ok(!await page.evaluate(()=>boardTest.worn()));
    await page.keyboard.press('KeyL');assert.ok(await page.evaluate(()=>boardTest.worn()));
    await page.evaluate(()=>boardTest.exit());await page.keyboard.press('KeyE');
    assert.equal(await page.evaluate(()=>boardTest.id()),'island.three-arches');
    assert.ok(await page.evaluate(()=>[fanClip,cpuClip].every(clip=>clip.paused && !clip.hasAttribute('src'))));
    await page.evaluate(()=>boardTest.at(6,6));await page.keyboard.press('KeyE');
    assert.equal(await page.evaluate(()=>boardTest.id()),'island.computer-in-danger');
    assert.equal((await page.evaluate(()=>boardTest.state())).fixed.length,8);
    assert.deepEqual(await page.evaluate(()=>boardTest.takeReward('guardLoot')),{
      far:false,wrongTool:true,before:{coins,bags:2},after:{coins:coins+15,bags:1}
    });
    await page.evaluate(()=>boardTest.revisitBoard());
    assert.deepEqual(await page.evaluate(()=>boardTest.takeReward('wormLoot')),{
      far:false,wrongTool:true,before:{coins:coins+15,bags:1},after:{coins:coins+35,bags:0}
    });
    await page.evaluate(()=>boardTest.exit());await page.keyboard.press('KeyE');
    assert.equal(await page.evaluate(()=>boardTest.id()),'island.three-arches');
    await page.evaluate(()=>boardTest.at(6,6));await page.keyboard.press('KeyE');
    assert.equal(await page.evaluate(()=>boardTest.id()),'island.computer-in-danger');
    assert.deepEqual(await page.evaluate(()=>boardTest.boardRewards()),{coins:coins+35,bags:0});
    await page.keyboard.press('KeyB');
    await page.locator('[data-item="key.computer-in-danger"] img').evaluate(i=>i.decode());
    await page.keyboard.press('Escape');
    await page.keyboard.press('KeyM');
    const atlas=page.locator('#world-atlas');
    assert.equal(await atlas.locator('.atlas-name').textContent(),'Компьютер в опасности');
    assert.match(await atlas.locator('.atlas-exits').textContent(),/Остров трёх арок/);
    await page.keyboard.press('Escape');
    await page.locator('#reset').click();await page.locator('#restart-confirm').click();
    assert.deepEqual((await page.evaluate(()=>boardTest.state())).fixed,[]);
    assert.ok(!await page.evaluate(()=>boardTest.unlocked()));
    await page.evaluate(()=>boardTest.at(-4,38));await page.keyboard.press('KeyE');
    assert.equal(await page.evaluate(()=>boardTest.id()),'island.meteor-meadow');
    await page.evaluate(()=>boardTest.go());
    assert.equal(await page.evaluate(()=>boardTest.guardShove(5)),null);
    const shove=await page.evaluate(()=>boardTest.guardShove(2));
    assert.ok(shove && shove.vz>0 && Math.abs(shove.vx)<.001);
    const [start,bite,landed,last,destroyed]=await page.evaluate(()=>boardTest.theftFrames());
    assert.deepEqual([start,bite,landed,last,destroyed].map(frame=>frame[0].cracks),[1,1,1,1,1]);
    await page.waitForFunction(()=>window.crackClip?.duration===1 && window.crackClip.currentTime>0,null,{polling:50});
    assert.equal(start.length,5);
    assert.ok(last.find(e=>e.id==='cipher').smile>.1);
    assert.equal(destroyed.find(e=>e.id==='cipher').smile,0);
    assert.ok(start.find(e=>e.id==='cipher').gripGap>1,'the fragment breaks off the platter first');
    assert.ok(bite.find(e=>e.id==='cipher').gripGap<.001,'the fragment reaches the claws at the rim');
    assert.ok(last.find(e=>e.id==='cipher').gripGap>.1,'the loose sector leaves the claws');
    assert.ok(bite.find(e=>e.id==='rootkit').gripGap<.001,'Rootkit catches the fragment with the striking hand');
    const pressFrames=[start,bite,last].map(f=>f.find(e=>e.id==='wiper'));
    assert.ok(pressFrames[0].piston<pressFrames[1].piston && pressFrames[2].piston-pressFrames[0].piston>.25,JSON.stringify(pressFrames));
    assert.ok(pressFrames[1].gripGap<.001,'the Wiper catches its sector at the scraper teeth');
    start.forEach((a,i)=>{
      assert.ok(a.fragment && last[i].fragment,a.id);
      assert.ok(last[i].height<landed[i].height,a.id);
      assert.ok(!destroyed[i].fragment,a.id);
    });
    const frame=(dt,reduced=false)=>page.evaluate(([dt,reduced])=>boardTest.wormFrame(dt,reduced),[dt,reduced]);
    const current=await frame(0);
    const beforeCopy=await frame(7-current.time%7-.01);
    assert.ok(beforeCopy.face && beforeCopy.source && !beforeCopy.copy);
    const launch=await frame(.12),arrival=await frame(1.08);
    assert.ok(launch.copy && launch.copyFace && arrival.source && arrival.copy);
    assert.notEqual(launch.joint,arrival.joint);
    assert.ok(arrival.scale<launch.scale);
    assert.equal((await frame(.15)).copy,false);
    const still=await frame(0,true);
    assert.equal((await frame(.15,true)).joint,still.joint);
    assert.deepEqual(await page.evaluate(()=>boardTest.walkCpu()),{slides:0,walking:3,biting:3});
    assert.deepEqual(await page.evaluate(()=>boardTest.socketContacts()),
      {count:348,aligned:true,near:true,far:false,nearAgain:true});
    const cooling=(active,reduced)=>page.evaluate(([a,r])=>boardTest.cpuCooling(.1,a,r),[active,reduced]);
    const running=await cooling(true,false);
    assert.ok(running.clear,'all eight service tiles are accessible in front of the cooler');
    assert.equal((await cooling(true,true)).angle,running.angle);
    assert.equal((await cooling(false,false)).angle,running.angle);
    assert.notEqual((await cooling(true,false)).angle,running.angle);
    assert.deepEqual(await page.evaluate(()=>boardTest.raiderMotion()),
      {ready:true,lamps:true,legs:[2,2,6,2,2],held:true,walk:true,reduced:true});
    const {photo,...scan}=await page.evaluate(()=>boardTest.virusScan());
    assert.deepEqual(scan,{warned:true,attached:true,shots:1,hp:9,flat:true});
    await page.waitForFunction(()=>window.scanClip?.currentTime>0 && Math.abs(scanClip.duration-.18)<.001,null,{polling:40});
    if(process.env.VIRUS_SCAN_PHOTO)fs.writeFileSync(process.env.VIRUS_SCAN_PHOTO,Buffer.from(photo.split(',')[1],'base64'));
    const {photo:northPhoto,...northScan}=await page.evaluate(()=>boardTest.virusScan('-north'));
    assert.deepEqual(northScan,{warned:true,attached:true,shots:1,hp:9,flat:true});
    assert.deepEqual(await page.evaluate(()=>boardTest.cipherAttack()),{raised:true,focused:true,hp:9,sounds:1});
    await page.waitForFunction(()=>window.clawClip?.duration>.30 && clawClip.currentTime>0,null,{polling:50});
    for(const id of ['locker','locker-north']){
      for(const reduced of [false,true]){
        const pose=await page.evaluate(([id,r])=>boardTest.lockerAttack(id,r),[id,reduced]);
        assert.ok(pose.back<0 && pose.forward>(reduced?.04:.22) && pose.planted && pose.settled && pose.pushed,JSON.stringify(pose));
        assert.deepEqual(pose.soundsAtRelease,[1]);assert.deepEqual(pose.sounds,[1,.74]);
      }
    }
    await page.waitForFunction(()=>Math.abs(window.lockerClip?.duration-.33)<.001,null,{polling:50});
    const close=await page.evaluate(()=>boardTest.closeDefense());
    for(const [id] of threats){
      if(id==='logger'){
        assert.equal(close[id].hp,10,'no free melee attack with an empty hand');
        continue;
      }
      if(id==='miner'){
        assert.equal(close[id].hp,10,'the miner only heats the GPU');
        continue;
      }
      if(close[id].contact!==null)assert.ok(close[id].contact,id+' reaches the player at contact');
      const prefix=({'cpu-borer':'borer','cpu-virus':'cpu-virus',virus:'virus','virus-north':'virus'})[id];
      if(prefix)assert.deepEqual(close[id].sounds,[prefix+'-swing',prefix+'-impact'],id);
      assert.equal(close[id].hp,9,id+' damages player stability in the four-cell radius');
      assert.ok(close[id].facing>.95,id+' turns to face the player');
    }
    assert.deepEqual(await page.evaluate(()=>window.scraperAudio),['swing','hit']);
    assert.deepEqual(await page.evaluate(()=>window.cutterSounds),['swing','impact']);
    assert.deepEqual(await page.evaluate(()=>window.guardSounds),['bash','contact']);
    await page.waitForFunction(()=>Object.keys(window.meleeClips).length===6 &&
      Object.values(window.meleeClips).every(clip=>clip.duration>0),null,{polling:50});
    for(const id of ['locker','locker-north']){
      for(const height of [0,3]){
        const result=await page.evaluate(([id,h])=>boardTest.lockerPulse(id,h),[id,height]);
        assert.deepEqual(result,{hp:height?10:9,pushed:!height,sounds:[.74]},id+' pulse at height '+height);
      }
    }
    for(const [round,mode] of ['hit','reduced','cover','dodge','claw','defeat'].entries()){
      const fired=!['claw','defeat'].includes(mode),hit=mode==='hit' || mode==='reduced';
      const response=await page.evaluate(args=>boardTest.guardAttack(...args),[mode,mode==='reduced',round]);
      assert.deepEqual(response,{amber:true,locked:true,wave:fired && mode!=='reduced',kick:fired && mode!=='reduced',
        hp:hit?9:10,sounds:['charge',...(fired?['burst']:[]),...(hit?['contact']:[])],push:hit,settled:true},mode);
    }
    await page.waitForFunction(()=>['charge','burst','bash','contact'].every(k=>window.guardAudio[k]?.duration>0),null,{polling:50});
    assert.deepEqual(await page.evaluate(()=>boardTest.meleeSafety()),{outside:10,blockedSounds:['swing'],concealed:true,protected:10});
    assert.deepEqual(await page.evaluate(()=>boardTest.ghostRig()),
      {hands:2,clear:true,palmsDown:true,curl:true,still:true,cycle:true,textured:true});
    for(const scenario of ['dodge','hold','cover','pause','hide','claw']){
      assert.deepEqual(await page.evaluate(s=>boardTest.ghostStrike(s),scenario),
        {charged:true,linked:false,flashed:false,hp:10,sounds:['charge'],ended:true},scenario);
    }
    for(const reduced of [false,true]){
      assert.deepEqual(await page.evaluate(r=>boardTest.ghostStrike('hit',r),reduced),
        {charged:true,linked:!reduced,flashed:true,hp:9,sounds:['charge','impact'],ended:true});
    }
    await page.waitForFunction(()=>ghostCharge.currentTime>0 && ghostImpact.currentTime>0,null,{polling:50});
    for(const reduced of [false,true]){
      assert.deepEqual(await page.evaluate(r=>boardTest.ambush('hit',r),reduced),
        {hp:9,sounds:['swing','hit'],opened:true,lit:!reduced,touched:true,closed:true});
    }
    await page.waitForFunction(()=>window.rootkitSwing?.currentTime>0 && window.rootkitHit?.currentTime>0,null,{polling:50});
    assert.deepEqual(await page.evaluate(()=>boardTest.ambush('dodge',false)),
      {hp:10,sounds:['swing'],opened:true,lit:true,touched:false,closed:true});
    assert.deepEqual(await page.evaluate(()=>boardTest.ambush('interrupt',false)),
      {hp:10,sounds:[],opened:false,lit:true,touched:false,closed:false});
    const blocked=await page.evaluate(()=>boardTest.ambush('cover',false));
    assert.equal(blocked.hp,10);assert.deepEqual(blocked.sounds,['swing']);
    const clearance=await page.evaluate(()=>boardTest.wiperArmClearance());
    assert.ok(clearance>.025,'visible clearance between chest and arm panels: '+clearance);
    for(const scenario of [
      ['cipher',0,false],['cipher',50,true],['virus-north',0,false],['virus-north',50,true],
      ['wiper',0,false],['wiper',50,true],['rootkit',0,false],['rootkit',50,true],['rootkit',71,false]
    ]){
      assert.equal(await page.evaluate(args=>boardTest.hddRoute(...args),scenario),null);
    }
    for(const [i,mode] of ['hit','dodge','interrupt','hit'].entries()){
      const interrupt=mode==='interrupt';
      assert.deepEqual(await page.evaluate(args=>boardTest.keyShot(...args),[mode,i===3,i]),
        {pressed:true,air:!interrupt,hp:mode==='hit'?9:10,keys:interrupt?2:1,finished:true,
          cues:interrupt?['charge']:['charge','release',mode==='hit'?'hit':'miss']},mode);
    }
    for(const reduced of [false,true]){
      assert.deepEqual(await page.evaluate(value=>boardTest.loggerPacket(value),reduced),
        {keys:[1,2,3,4,0],pressed:true,sent:true,flight:true,paused:true,restarted:true,arriving:true,done:true,
          sectors:72,missing:0,carrying:false,fragment:false,cues:['key','key','key','enter','key']});
    }
    assert.deepEqual(await page.evaluate(()=>boardTest.borerRig()),
      {visible:true,sound:true,resumed:true,audible:true,active:true,calm:true,recovered:true,interrupted:true,textured:true,drilling:true,stopped:true,lifted:true,reduced:true});
    await page.waitForFunction(()=>window.borerClip?.duration===5,null,{polling:50});
    assert.deepEqual(await page.evaluate(()=>boardTest.cutterRig()),
      {model:true,cut:true,paused:true,resumed:true,carrying:true,reduced:true,dodge:true,recovered:true});
    assert.deepEqual(await page.evaluate(()=>boardTest.cpuVirusRig()),
      {textured:true,reach:true,carrying:true,frozen:true,reduced:true,recovered:true});
    for(const id of ['virus','virus-north','wiper','cipher','rootkit','cpu-virus','cpu-cutter','cpu-borer']){
      for(const plastic of id.startsWith('cpu')?[false]:[true,false]){
        assert.deepEqual(await page.evaluate(args=>boardTest.stompCheck(...args),[id,plastic]),
          {paused:true,raised:true,cracked:2,sparks:true,fixed:true,contact:true},id);
      }
    }
    for(const plastic of [true,false]){
      assert.deepEqual(await page.evaluate(value=>boardTest.returnedModel(value),plastic),
        [plastic?'hdd-plastic-panel':'hdd-circuit-shard']);
    }
    for(const [scenario,reduced] of [['hit',false],['hit',true],['copy',false]]){
      const pose=await page.evaluate(args=>boardTest.wormStrike(...args),[scenario,reduced]);
      assert.ok(pose.charged && !pose.early && pose.spark && pose.settled && pose.still,JSON.stringify(pose));
      assert.equal(pose.hp,9);
      assert.deepEqual(pose.sounds,['charge','swing','impact']);
      assert.equal(pose.duplicate,scenario==='copy');
      assert.equal(pose.extended,!reduced);
      assert.ok(reduced?pose.reach<.85:pose.reach>2,JSON.stringify(pose));
    }
    await page.waitForFunction(()=>Object.values(wormClips).every(clip=>clip.currentTime>0 && clip.duration>0),null,{polling:40});
    const interrupted=await page.evaluate(()=>boardTest.wormStrike('interrupt'));
    assert.deepEqual(interrupted.sounds,['charge']);
    assert.equal(interrupted.hp,10);
    assert.ok(await page.evaluate(()=>wormClips.charge.paused));
    for(const scenario of ['dodge','cover','hold','pause','defeat']){
      const pose=await page.evaluate(s=>boardTest.wormStrike(s),scenario);
      assert.deepEqual(pose.sounds,['charge','swing'],scenario);
      assert.ok(pose.charged && !pose.early && !pose.spark && pose.settled,scenario+' '+JSON.stringify(pose));
      assert.equal(pose.hp,10,scenario);
    }
    await page.reload();await page.locator('#play').click();await page.evaluate(()=>boardTest.go());
    assert.equal(await page.evaluate(()=>boardTest.collisionRoutes()),null);
    assert.deepEqual(await page.evaluate(()=>boardTest.memoryLights()),[
      ['on','on','on'],['on','on','off'],['on','off','off'],['off','off','off'],['on','on','on']
    ]);
    const contacts=await page.evaluate(()=>boardTest.playerContacts());
    assert.deepEqual(contacts.aisles,[true,true]);
    assert.ok(Math.abs(contacts.capacitor+48.755)<.001,JSON.stringify(contacts));
    assert.ok(Math.abs(contacts.intact-2.025)<.001 && Math.abs(contacts.empty-1.685)<.001,JSON.stringify(contacts));
    assert.equal(contacts.restored,contacts.intact);
    assert.ok(contacts.pushed>.30 && contacts.afterDefeat===0,JSON.stringify(contacts));
    assert.deepEqual(await page.evaluate(()=>boardTest.wormContacts()),
      {moved:true,tailBox:true,miss:4,head:true,end:true,melee:true,once:1,removed:true});
    await page.evaluate(()=>boardTest.startTransfer());
    // After a reload the audio blob may still be decoding during the simulated patrol.
    await page.waitForFunction(()=>{boardTest.wormFrame(.001);return window.transfers>0},null,{polling:50});
    assert.equal(await page.evaluate(()=>window.transfers),1);
    await page.waitForFunction(()=>window.transferSound?.currentTime>0 && Math.abs(transferSound.duration-2.27)<.01,null,{polling:40});
    const {resumeOffset,...transfer}=await page.evaluate(()=>boardTest.transferStatus());
    assert.ok(Math.abs(resumeOffset-.87)<.05,'transfer resumed at '+resumeOffset);
    assert.deepEqual(transfer,{paused:true,split:true,full:true,arrival:true,settled:true,quiet:true,plays:2});
    await page.reload();await page.locator('#play').click();await page.evaluate(()=>boardTest.go());
    assert.deepEqual(await page.evaluate(()=>boardTest.ghostLoot()),{hidden:0,count:2,spinning:true,clear:true});
    assert.equal(await page.evaluate(()=>boardTest.takePlastic('wood-axe')),0);
    assert.equal(await page.evaluate(()=>boardTest.takePlastic('wand')),1);
    assert.equal(await page.evaluate(()=>boardTest.revisitBoard()),1);
    assert.equal(await page.evaluate(()=>boardTest.takePlastic('wand')),2);
    assert.equal(await page.evaluate(()=>boardTest.revisitBoard()),0);
    await page.keyboard.press('KeyB');
    const stack=page.locator('#inventory-dialog [data-item="clear-plastic"]');
    assert.match(await stack.innerText(),/×2$/);
    await stack.locator('img').evaluate(image=>image.decode());
    assert.deepEqual(errors,[]);
    console.log('PASS board combat, component diagnostics, recovery, key, exit and return');
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
