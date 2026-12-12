import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js';

// Planar UVs follow each facet, including the narrow bevels around a shell plate.
function projectFinish(mesh){
  const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,uv=[];
  for(let i=0;i<p.count;i++){
    const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i));
    uv.push(x>y && x>z?p.getZ(i):p.getX(i),y>x && y>z?p.getZ(i):p.getY(i));
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return mesh;
}

function enamelGrain(){
  const size=256,data=new Uint8Array(size*size*4);
  let seed=71;
  function grain(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  for(let y=0;y<size;y++){
    const brush=grain()*4+2*Math.sin(y*2*Math.PI/size);
    for(let x=0;x<size;x++){
      const i=(y*size+x)*4,v=238+brush+grain()*10;
      data.set([v,v,v,255],i);
    }
  }
  // Short directional scuffs break up broad faces without stippling the silhouette.
  for(let mark=0;mark<75;mark++){
    const x=Math.floor(grain()*size),y=Math.floor(grain()*size),length=3+Math.floor(grain()*17);
    for(let dx=0;dx<length;dx++){
      const at=(y*size+(x+dx)%size)*4;
      const value=Math.round(245-22*Math.sin(Math.PI*dx/length));
      data[at]=data[at+1]=data[at+2]=value;
    }
  }
  const map=new T.DataTexture(data,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.needsUpdate=true;return map;
}

// Three pairs of tiles share one finish across the head, the links and the copy.
// Only large flat panels get printed artwork. The bevels keep their base paint.
function panelAtlas(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');
  c.fillStyle='#fff';c.fillRect(0,0,1024,512);
  function trace(points,color,width){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function pad(x,y){
    for(const [r,color] of [[9,'#183b45'],[6,'#efba66'],[3,'#794b2a']]){
      c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
    }
  }
  for(let tile=1;tile<=6;tile++){
    c.save();c.translate(tile%4*256,Math.floor(tile/4)*256);
    const pale=tile>=5,side=tile%2===1;
    const paint=c.createLinearGradient(0,0,58,256);
    paint.addColorStop(0,pale?'#fffae2':'#47c3bc');
    paint.addColorStop(.55,pale?'#dfdfcc':'#258f95');
    paint.addColorStop(1,pale?'#b2b8b2':'#19616d');
    c.fillStyle=paint;c.fillRect(0,0,256,256);
    const seam=[[12,42],[42,12],[213,12],[244,43],[244,216],[216,244],[42,244],[12,214],[12,42]];
    trace(seam,'#ffffff8a',7);trace(seam,'#113446bd',4);
    if(tile===1){
      // Leave the badge and the moulded vents clear.
      trace([[20,142],[114,142],[148,108],[231,108]],'#124858',5);
      for(let i=0;i<3;i++){
        trace([[150+i*14,27],[150+i*14,56],[175+i*14,81]],'#a1efe2',4);
        pad(175+i*14,81);
      }
    }else{
      for(const sign of [-1,1]){
        c.save();c.translate(128,0);c.scale(sign,1);
        const line=pale?'#537778':'#a5f2df';
        for(let j=0;j<2;j++){
          const x=29+j*20;
          trace([[x,16],[x,48+j*9],[79+j*13,97-j*7],[79+j*13,149],[x,191],[x,237]],line,4);
        }
        pad(85,53);pad(85,202);
        c.restore();
      }
      if(!side){
        trace([[128,14],[128,240]],'#153c49',28);
        trace([[128,20],[128,236]],'#6fdcd6',9);
        for(const y of [85,121,157])trace([[96,y],[128,y+20],[160,y]],'#163d48',10);
      }
    }
    c.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

function printPanels(mesh,width,height,depth,bevel,tile){
  const g=mesh.geometry,{position,normal,color,uv}=g.attributes;
  g.setAttribute('uv1',uv);
  const print=new T.BufferAttribute(new Float32Array(position.count*2),2);
  for(let i=0;i<position.count;i++){
    const side=Math.abs(normal.getX(i))>.999 && Math.abs(Math.abs(position.getX(i))-width/2)<.0001;
    const top=normal.getY(i)>.999 && Math.abs(position.getY(i)-height/2)<.0001;
    const front=tile>1 && normal.getZ(i)>.999 && Math.abs(position.getZ(i)-depth/2)<.0001;
    if(!side && !top && !front){print.setXY(i,.125,.75);continue}
    const index=side?tile:tile+1;
    const u=side?position.getZ(i)/(depth-2*bevel):position.getX(i)/(width-2*bevel);
    const v=top?position.getZ(i)/(depth-2*bevel):position.getY(i)/(height-2*bevel);
    print.setXY(i,(index%4+.5+.97*u)/4,1-(Math.floor(index/4)+.5-.97*v)/2);
    color.setXYZ(i,1,1,1);
  }
  g.setAttribute('uv',print);
}

function visor(){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const c=canvas.getContext('2d'),glass=c.createLinearGradient(0,0,80,128);
  c.scale(2,2);
  glass.addColorStop(0,'#193747');glass.addColorStop(.52,'#081b27');glass.addColorStop(1,'#122a38');
  c.fillStyle=glass;c.fillRect(0,0,256,128);
  c.fillStyle='#8acfdd10';for(let y=3;y<128;y+=5)c.fillRect(0,y,256,1);
  for(const side of [-1,1]){
    c.save();c.translate(128,0);c.scale(side,1);
    c.shadowColor='#18efff';c.shadowBlur=21;
    const light=c.createLinearGradient(0,39,0,91);
    light.addColorStop(0,'#ffffff');light.addColorStop(.6,'#8dffff');light.addColorStop(1,'#1bc4e3');
    c.fillStyle=light;
    c.beginPath();c.moveTo(15,73);c.lineTo(99,28);c.quadraticCurveTo(93,114,36,86);
    c.quadraticCurveTo(22,81,15,73);c.fill();c.clip();
    c.fillStyle='#06587740';
    for(let y=24;y<96;y+=4)c.fillRect(10,y,95,1);
    c.restore();
  }
  c.fillStyle='#bcf6ff18';
  c.beginPath();c.moveTo(5,5);c.lineTo(221,5);c.lineTo(7,48);c.fill();
  c.strokeStyle='#538590';c.lineWidth=2;c.strokeRect(3,3,250,122);
  c.strokeStyle='#66d9df';c.lineWidth=3;c.beginPath();c.moveTo(103,100);
  c.quadraticCurveTo(128,112,153,99);c.stroke();
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map;
}

// Pad-printed service panel in the recess behind the plug's side vents.
function sideLegend(){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=112;
  const c=canvas.getContext('2d');
  c.fillStyle='#20595d';c.fillRect(0,0,256,112);
  c.strokeStyle='#71a7a5';c.lineWidth=3;c.strokeRect(5,5,246,102);
  c.font='bold 29px monospace';c.fillStyle='#d8e5d6';c.fillText('LAN / 07',18,43);
  c.fillStyle='#97c8bc';
  for(let i=0;i<19;i++)c.fillRect(19+i*8,62,i%3+2,21);
  c.beginPath();c.moveTo(188,78);c.lineTo(198,78);c.lineTo(210,60);c.lineTo(230,60);c.stroke();
  for(const x of [17,238]){c.fillStyle='#b4c9bb';c.fillRect(x,11,4,4);c.fillRect(x,96,4,4)}
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map;
}

export function createWormBuilder(reflections){
  const grain=enamelGrain();
  const relief=grain.clone();relief.channel=1;relief.needsUpdate=true;
  const shell=new T.MeshStandardMaterial({vertexColors:true,map:panelAtlas(),bumpMap:relief,bumpScale:.012,
    roughness:.37,metalness:.26,envMap:reflections,envMapIntensity:.68});
  const metal=new T.MeshStandardMaterial({vertexColors:true,map:grain,metalness:.68,roughness:.27,envMap:reflections,envMapIntensity:1.12});
  const teal=0x238e92,ivory=0xd8d4bf,black=0x223238;
  const head=new T.Group();
  const part=(parent,name,material,draw)=>projectFinish(paintedPart(parent,name,material,draw));
  const housing=part(head,'plug-housing',shell,({block})=>{
    block(0,0,0,1.00,.70,.88,teal,.093);
    block(0,-.048,.439,.88,.48,.075,0x153c43,.04);
    for(const s of [-1,1]){
      for(let i=0;i<3;i++)block(s*.501,.15-i*.062,-.15,.014,.027,.24,black,.004);
      for(let i=0;i<2;i++)block(s*.501,-.11-i*.083,.12,.014,.047,.25,0xffb948,.009);
    }
  });
  printPanels(housing,1,.70,.88,.093,1);
  const legend=new T.MeshStandardMaterial({map:sideLegend(),roughness:.49});
  for(const side of [-1,1]){
    const badge=new T.Mesh(new T.PlaneGeometry(.32,.143),legend);
    badge.position.set(side*.501,-.105,-.158);badge.rotation.y=side*Math.PI/2;head.add(badge);
  }
  const face=new T.Mesh(new T.PlaneGeometry(.779,.37),new T.MeshBasicMaterial({map:visor()}));
  face.name='worm-visor';face.position.set(0,-.049,.479);head.add(face);
  part(head,'eight-contact-comb',metal,({block})=>{
    block(0,.245,.355,.89,.15,.24,0x384953,.023);
    for(let i=0;i<8;i++){
      const x=(i-3.5)*.098;
      block(x,.332,.306,.062,.05,.32,0xffce64,.012);
      block(x,.26,.455,.064,.15,.06,0xe5a744,.013);
    }
    for(const s of [-1,1])block(s*.459,.24,.32,.072,.20,.34,0xb3c9cf,.016);
  });
  const glass=new T.MeshStandardMaterial({color:0xbce9f4,transparent:true,opacity:.53,depthWrite:false,roughness:.17});
  const foot=new T.Mesh(new T.BoxGeometry(.43,.105,.13),glass);
  foot.position.set(0,.369,.262);head.add(foot);
  const tongue=new T.Mesh(new T.BoxGeometry(.43,.068,.66),glass);
  tongue.position.set(0,.443,-.024);tongue.rotation.x=.27;head.add(tongue);
  const lip=new T.Mesh(new T.BoxGeometry(.45,.08,.13),glass);
  lip.position.set(0,.54,-.36);head.add(lip);

  const armour=new T.Group();
  const centers=[[1.12,-.12,.79],[.83,-.27,.78],[.57,-.50,.73],[.38,-.79,.68],[.28,-1.10,.60],[.23,-1.39,.51],[.18,-1.64,.39],[.13,-1.84,.26]];
  for(const [i,[,,width]] of centers.entries()){
    const plate=part(armour,'worm-plate-'+i,shell,({block})=>{
      block(0,0,0,width,width*.81,width*.64,i%2?teal:ivory,width*.13);
      block(0,0,-width*.34,width*.79,width*.65,width*.18,black,.04);
      for(const s of [-1,1]){
        // Recess, luminous insert and two stamped ribs in the armour beside it.
        for(const offset of [-.19,.19])
          block(s*width*.497,width*.14,offset*width,.012,.018,width*.10,0x709491,.004);
        block(s*width*.49,0,.012,.018,width*.16,width*.32,0x215b60,.01);
        block(s*width*.505,.006,.012,.014,width*.082,width*.23,0x80f6eb,.005);
      }
    });
    printPanels(plate,width,width*.81,width*.64,width*.13,i%2?3:5);
  }
  return function build(body){
    const plug=head.clone(),links=armour.children.map(p=>p.clone());body.add(plug,...links);
    const screen=plug.getObjectByName('worm-visor');
    const segments=[plug.getObjectByName('plug-housing'),...links];
    function pose(time,reduced,charge=0){
      const phase=reduced?0:time*3.7,amplitude=reduced?.045:.105;
      const nod=reduced?0:Math.sin(time*3.7)*.028;
      plug.position.set(0,1.46+nod,.14);
      screen.scale.y=1-.08*charge;
      plug.rotation.set(-.035+charge*.09,nod,.5*nod);
      for(let i=0;i<links.length;i++){
        const [y,z]=centers[i],next=centers[Math.min(i+1,links.length-1)];
        const wave=phase-i*.57;
        links[i].position.set(-.42*(i/7)**1.6+amplitude*Math.sin(wave)*(i+1)*.30,y+nod*Math.max(0,1-i*.22),z);
        const squeeze=reduced?0:.034*Math.sin(wave);
        links[i].scale.set(1+squeeze,1+squeeze,1-squeeze);
        links[i].rotation.set(-Math.atan2(y-next[0],z-next[1]),i*.05+amplitude*1.5*Math.cos(wave),.048*Math.sin(wave));
      }
    }
    return {pose,segments};
  };
}
