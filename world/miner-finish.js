import * as T from '../vendor/three.module.js';

// One tile stores brushed grain, enamel flecks and shallow tool marks in RGB.
// It repeats in object space, so the finish follows the moving head and eyes.
function surfaceTile(){
  const size=128,data=new Uint8Array(size*size*4);
  let seed=5709;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const grain=Float32Array.from({length:size*size},()=>random());
  const sample=(x,y)=>grain[(y&127)*size+(x&127)];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const k=(y*size+x)*4;
    const line=sample(x>>4,y)*.55+sample((x>>4)+1,y)*.45;
    data[k]=255*(.47*sample(0,y)+.38*line+.15*sample(x,y));
    data[k+1]=255*(.55*sample(x,y)+.30*sample(x>>1,y>>1)+.15*sample(x>>3,y>>3));
    data[k+2]=148;
    // Wavy pearl beneath the lacquer is broad enough to read beyond arm's reach.
    const u=x/size*Math.PI*2,v=y/size*Math.PI*2;
    data[k+3]=128+48*Math.sin(2*u+Math.sin(v))+28*Math.cos(v*3+Math.sin(u));
  }
  for(let i=0;i<58;i++){
    const x=Math.floor(random()*size),y=Math.floor(random()*size);
    const length=5+random()*19,slope=(random()-.5)*.36;
    for(let j=0;j<length;j++){
      const row=y+Math.round(j*slope);
      const k=((row&127)*size+((x+j)&127))*4;
      data[k+2]=148-96*Math.sin(Math.PI*j/length);
    }
  }
  const map=new T.DataTexture(data,size,size);
  map.name='miner-enamel-and-brushed-copper';
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

export function minerFinish(){
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:surfaceTile()});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 surfacePos;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      surfacePos=position;
      vec3 n=abs(normal);
      vMapUv=(n.x>=n.z && n.x>=n.y?position.zy:n.z>=n.y?position.xy:position.xz)*1.23;
    `);
    shader.fragmentShader='varying vec3 surfacePos;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 tile=texture2D(map,vMapUv);
      float copper=step(.32,vColor.r)*step(vColor.b*1.8,vColor.g);
      float glass=step(vColor.r*2.,vColor.b)*step(vColor.g*1.4,vColor.b);
      float lens=step(.65,vColor.g)*step(.55,vColor.b)*(1.-step(.55,vColor.r));
      float phosphor=step(.85,vColor.r)*(1.-step(.18,vColor.g))*step(.24,vColor.b);
      float enamel=1.-max(max(glass,copper),max(lens,phosphor));
      float toolMark=max(0.,.58-tile.b);
      diffuseColor.rgb*=1.+copper*((tile.r-.5)*.62-toolMark*.86)
                          +enamel*((tile.g-.5)*.30+(tile.a-.5)*.32-toolMark*.42);
    `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=mix(.41+.19*(tile.g-.5),.29+.30*(tile.r-.5),copper);
      roughnessFactor=mix(roughnessFactor,.15,max(glass,lens));
    `).replace('#include <metalnessmap_fragment>',`
      float metalnessFactor=.14*enamel+.54*copper;
    `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      float sky=dot(refl,normalize(vec3(-.45,.85,.32)));
      float coat=smoothstep(.12,.88,sky);
      // Broad curved reflection across the lacquer; fine grain catches light on the trim.
      float line=surfacePos.y+.30*surfacePos.z+.13*surfacePos.x+sky*.24;
      float sweep=exp(-9.*abs(line-1.41))+.50*exp(-14.*abs(line-.52));
      totalEmissiveRadiance+=vColor*(.10+.18*rim+lens*.78+phosphor*.65);
      totalEmissiveRadiance+=enamel*(coat*vec3(.058,.032,.072)+sweep*vec3(.085,.043,.092));
      totalEmissiveRadiance+=enamel*tile.a*tile.a*(.14+coat)*vec3(.075,.025,.105);
      totalEmissiveRadiance+=copper*(.22+coat+.36*tile.r+sweep*.65)*vec3(.30,.15,.058);
      float reflection=surfacePos.x*.68+surfacePos.y+sky*.16;
      totalEmissiveRadiance+=glass*(.2+coat+exp(-16.*abs(reflection-.29)))*vec3(.029,.078,.103);
    `);
  };
  return mat;
}
