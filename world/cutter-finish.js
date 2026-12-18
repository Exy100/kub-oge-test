import * as T from '../vendor/three.module.js';

function sheet(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'));
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// Upper half: brushed orange lacquer. Lower half: stencil and shoulder tape.
function paintMap(){
  return sheet(512,512,c=>{
    let seed=513;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const image=c.createImageData(512,512);
    for(let y=0;y<512;y++){
      const grain=222+rand()*9+5*Math.cos(.18*y);
      for(let x=0;x<512;x++){
        const v=grain+rand()*23;
        image.data.set([v,v,v,255],(y*512+x)*4);
      }
    }
    c.putImageData(image,0,0);
    c.fillStyle='#e96919';c.fillRect(0,256,256,256);
    c.fillStyle='#fff1cf';c.font='900 154px sans-serif';c.textAlign='center';
    c.strokeStyle=c.fillStyle;c.lineWidth=4;
    c.strokeText('DoS',128,444,222);c.fillText('DoS',128,444,222);
    c.save();c.beginPath();c.rect(256,256,256,256);c.clip();
    c.fillStyle='#ffe9ba';c.fillRect(256,256,256,256);
    c.fillStyle='#24262a';
    for(let i=0;i<4;i++){
      const x=178+i*107;
      c.beginPath();c.moveTo(x,256);c.lineTo(x+56,256);
      c.lineTo(x+150,512);c.lineTo(x+94,512);c.fill();
    }
    c.restore();
    for(let i=0;i<1200;i++){
      const x=rand()*512,y=rand()*512;
      c.strokeStyle=i%3?'#40241442':'#fff9e78c';
      c.lineWidth=.35+rand()*1.6;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*14,y+rand()*4-2);c.stroke();
    }
  });
}
function glassMap(){
  return sheet(512,192,c=>{
    const g=c.createLinearGradient(0,0,0,192);
    g.addColorStop(0,'#363337');g.addColorStop(.35,'#101618');g.addColorStop(1,'#080c0d');
    c.fillStyle=g;c.fillRect(0,0,512,192);
    for(const side of [-1,1]){
      c.save();c.translate(256,0);c.scale(side,1);
      c.beginPath();c.moveTo(47,125);c.lineTo(52,99);
      for(let i=0;i<7;i++){c.lineTo(67+15*i,99-9*i);c.lineTo(67+15*i,90-9*i)}
      c.lineTo(158,89);c.lineTo(107,130);c.closePath();
      c.fillStyle='#baff95';c.shadowBlur=32;c.shadowColor='#4bff38';c.fill();c.fill();
      c.restore();
    }
    c.fillStyle='#081e2140';for(let i=0;i<192;i+=5)c.fillRect(0,i,512,1);
    c.fillStyle='#e1fff412';c.beginPath();c.moveTo(0,0);c.lineTo(435,0);c.lineTo(0,82);c.fill();
  });
}
function steelMap(){
  return sheet(256,256,c=>{
    const im=c.createImageData(256,256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const a=Math.atan2(y-128,x-128),r=Math.hypot(x-128,y-128);
      const v=184+38*Math.sin(3*a)+14*Math.sin(7*a)+13*Math.sin(r*2.8)+7*Math.cos(1.4*r);
      im.data.set([v,v+2,v+7,255],(256*y+x)*4);
    }
    c.putImageData(im,0,0);
  });
}
export function cutterFinish(envMap){
  const map=paintMap(),brushed=steelMap();
  const enamel=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.006,vertexColors:true,
    metalness:.31,roughness:.41,envMap,envMapIntensity:.78});
  const alloy=new T.MeshStandardMaterial({map:brushed,vertexColors:true,metalness:.56,
    roughness:.27,envMap,envMapIntensity:1.12});
  const glass=new T.MeshBasicMaterial({map:glassMap(),toneMapped:false});
  const rim=new T.MeshBasicMaterial({color:0xffba4f,toneMapped:false});
  return {enamel,alloy,glass,rim};
}
