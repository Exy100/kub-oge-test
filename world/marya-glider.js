import * as T from '../vendor/three.module.js';

const ivory=0xf3e4c9, pearl=0xfff3da, teal=0x37797a, navy=0x273d51, gold=0xd5a452;
const smooth=T.MathUtils.smoothstep, mix=T.MathUtils.lerp;

// Loft bevelled cross-sections along a wing or along the spine of the cabin.
function shell(append,sections,axis,finish){
  const profile=[[-1,.15],[-.78,.78],[0,1],[.78,.78],[1,.15],[.78,-.65],[0,-1],[-.78,-.65]];
  const rows=sections.map(([along,center,height,width,depth])=>profile.map(([u,v])=>
    axis==='x'?new T.Vector3(along,height+v*depth,center+u*width):new T.Vector3(center+u*width,height+v*depth,along)));
  const pos=[],uv=[],rgb=[];
  function tri(a,b,c,center,color){
    const normal=new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(c,a));
    if(normal.dot(new T.Vector3().subVectors(a,center))<0)[b,c]=[c,b];
    const tint=new T.Color(color);
    for(const p of [a,b,c]){
      pos.push(p.x,p.y,p.z);uv.push(p.x+p.y*.4,p.z+p.y*.7);rgb.push(tint.r,tint.g,tint.b);
    }
  }
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],center=new T.Vector3().add(a[0]).add(a[4]).add(b[0]).add(b[4]).multiplyScalar(.25);
    for(let j=0;j<8;j++){
      const k=(j+1)%8,color=finish(i,j);
      tri(a[j],b[j],b[k],center,color);tri(a[j],b[k],a[k],center,color);
    }
    for(const row of [i===1?a:null,i===rows.length-1?b:null])if(row){
      for(let j=1;j<7;j++)tri(row[0],row[j],row[j+1],center,teal);
    }
  }
  const g=new T.BufferGeometry();
  for(const [key,values,n] of [['position',pos,3],['uv',uv,2],['color',rgb,3]])g.setAttribute(key,new T.Float32BufferAttribute(values,n));
  g.computeVertexNormals();append(g,0xffffff);
}

function ring(radius,width,height,arc=Math.PI*2,start=0){
  const p=[[-width/2,-height*.32],[-width*.34,-height/2],[width*.34,-height/2],[width/2,-height*.32],
    [width/2,height*.32],[width*.34,height/2],[-width*.34,height/2],[-width/2,height*.32],[-width/2,-height*.32]];
  return new T.LatheGeometry(p.map(([r,y])=>new T.Vector2(radius+r,y)),Math.ceil(48*arc/(Math.PI*2)),start,arc).toNonIndexed();
}

export function buildMaryaGlider(baked){
  const plane=new T.Group();plane.name='expedition-plane';
  const wingTrim=[];
  plane.add(baked((piece,plate,append)=>{
    for(const side of [-1,1]){
      const wing=[[.62,-.12,.36,1.50,.60],[1.12,-.18,.53,1.45,.53],[1.67,-.37,.69,1.22,.34],
        [2.36,-.75,.64,.85,.21],[3.14,-1.26,.45,.49,.13],[3.71,-1.76,.27,.08,.055]];
      shell(append,wing.map(([x,...rest])=>[side*x,...rest]),'x',(i,j)=>{
        if(i===5)return j<4?gold:teal;
        return [ivory,pearl,ivory,teal,gold,navy,teal,ivory][j];
      });
      shell(append,[[-1.66,side*.86,.40,.20,.28],[-1.12,side*.92,.48,.39,.62],
        [.58,side*.88,.58,.38,.88],[1.26,side*.77,.48,.25,.60],[1.56,side*.74,.39,.13,.27]],'z',
        (i,j)=>[teal,ivory,pearl,ivory,gold,navy,navy,teal][j]);
      // Recessed lift pivots and a swept inner stripe visible from the meadow.
      piece(side*.94,-.10,.03,.23,.39,.36,teal,side*.13);
      piece(side*.94,-.20,.15,.24,.17,.13,gold);
      for(let j=1;j<wing.length-1;j++){
        const [x,z,y,w,d]=wing[j], [nx,nz,ny,nw,nd]=wing[j+1];
        const start=new T.Vector3(side*x,y-d*.55,z+w*.85);
        const finish=new T.Vector3(side*nx,ny-nd*.55,nz+nw*.85);
        const span=finish.clone().sub(start);
        const trim=new T.BoxGeometry(.05,.065,span.length()).toNonIndexed();
        trim.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),span.normalize()));
        trim.translate(...start.lerp(finish,.5).toArray());wingTrim.push(trim);
      }
      for(let j=0;j<4;j++)piece(side*.89,.19+j*.09,-1.61,.33,.06,.06,0x9cb7ba,0,.14);
    }
    // A raised canopy bridges the hollow lift well between the two side nacelles.
    shell(append,[[-1.52,0,1.40,.37,.28],[-.66,0,1.61,.83,.53],[.35,0,1.60,.88,.51],
      [1.15,0,1.45,.68,.42],[1.57,0,1.30,.36,.12]],'z',
      (i,j)=>[gold,i===1?ivory:0x397899,i===1?pearl:0x528ea2,gold,ivory,navy,navy,ivory][j]);
    shell(append,[[-1.71,0,1.37,.05,.64],[-1.39,0,1.48,.09,1.0],[-.66,0,1.30,.12,.32]],'z',
      (i,j)=>j<3?ivory:teal);
    // Sloped forward windscreen with a raised centre mullion and overhanging sill.
    plate([[-.59,1.22],[-.40,1.75],[0,1.91],[.40,1.75],[.59,1.22]],1.08,2.32,gold,.035,-.47);
    for(const side of [-1,1]){
      plate([[side*.045,1.29],[side*.51,1.29],[side*.34,1.71],[side*.045,1.83]],2.29,2.37,0x568dac,.018,-.47);
      piece(side*.56,.75,1.05,.13,.92,.18,pearl,side*.18,-.24);
    }
    // The fairing sits forward of the lift ring, leaving its full travel clear underneath.
    const nose=[[-.57,1.18],[.57,1.18],[.71,.85],[.64,.20],[.39,-.15],
      [0,-.23],[-.39,-.15],[-.64,.20],[-.71,.85]];
    plate(nose,.92,1.29,ivory,.045,.29);
    plate([[-.61,.51],[.61,.51],[.56,.21],[.36,-.08],[0,-.16],[-.36,-.08],[-.56,.21]],
      1.32,1.36,teal,.015,.29);
    plate([[-.25,.34],[.25,.34],[.19,.26],[-.19,.26]],1.36,1.40,gold,.008,.29);
    piece(0,1.18,1.69,1.18,.12,.26,ivory);
    piece(0,.60,-.65,1.40,1.42,.18,navy);
    for(let i=0;i<3;i++)piece(0,.12+i*.26,-.53,1.10,.055,.07,teal);
    append(ring(1.05,.19,.16).translate(0,-.25,0),navy);
  }));
  plane.add(baked((piece,plate,append)=>{
    for(const trim of wingTrim)append(trim,0x9beaff);
    for(const side of [-1,1])piece(side*.59,.64,.99,.055,.44,.18,0x89e7ff,side*.18,-.24);
  },new T.MeshBasicMaterial({vertexColors:true})));
  function rotor(radius,markerColor,markerAngle){
    const rotor=baked((piece,plate,append)=>{
      append(ring(radius,.18,.13),gold);
      for(let i=0;i<8;i++)append(ring(radius,.225,.094,.36,i*Math.PI/4),i%2?teal:ivory);
    });
    const lamps=baked((piece,plate,append)=>{
      append(ring(radius,.229,.038),0x3894ef);
      for(let i=1;i<6;i++)append(ring(radius,.236,.047,.37,markerAngle+i*Math.PI/3),0x74d4ff);
      // A tall leading shoe and short trailing dash remain distinct when viewed edge-on.
      append(ring(radius,.28,.16,.68,markerAngle),markerColor);
      append(ring(radius,.26,.12,.11,markerAngle+.76),0xebfbff);
    },new T.MeshBasicMaterial({vertexColors:true}));
    rotor.add(lamps);return rotor;
  }
  const upper=rotor(1.06,0xffda79,.20),platform=new T.Group(),lower=rotor(.93,0xa9fff3,2.6);
  upper.name='marya-upper-ring';lower.name='marya-platform-ring';
  upper.position.y=-.38;platform.name='marya-lift';plane.add(upper,platform);platform.add(lower);
  const deck=new T.Mesh(new T.CylinderGeometry(.85,.79,.10,32),
    new T.MeshStandardMaterial({color:0x537b83,metalness:.35,roughness:.42}));
  platform.add(deck);
  // A single open surface carries travelling bands. The clear centre keeps Marya readable.
  const field=new T.ShaderMaterial({
    uniforms:{strength:{value:0},time:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 coords;void main(){coords=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coords;uniform float strength,time;
      void main(){
        float rail=pow(.5+.5*cos(6.28318*(coords.x*7.+coords.y*.12)),65.);
        float band=pow(.5+.5*cos(6.28318*(coords.y*1.6+time)),18.);
        float fade=smoothstep(0.,.10,coords.y)*smoothstep(0.,.10,1.-coords.y);
        gl_FragColor=vec4(mix(vec3(.13,.53,.91),vec3(.63,.94,1.),rail),strength*fade*(.08+.45*rail+.11*band));
        #include <colorspace_fragment>
      }`
  });
  const column=new T.Mesh(new T.CylinderGeometry(.96,.86,1,32,1,true).translate(0,.5,0),field);
  plane.add(column);
  const wave=new T.Mesh(ring(.90,.065,.018),new T.MeshBasicMaterial({color:0x96ebff,transparent:true,depthWrite:false}));
  platform.add(wave);wave.position.y=.082;
  // Cell offsets from the meteor. Step off to the west, then round the
  // outside of the expedition desk and hold the near edge of the eastern sector.
  const stepX=9.54,stepZ=-1.30,bendX=8.22,bendZ=-1.05,guardX=7.98405,guardZ=6.32070;
  const guardHeading=Math.atan2(7.53-guardX,4.72-guardZ);
  function setLift(age,height,glow,reduced){
    platform.position.y=height;
    upper.rotation.y=reduced?0:age*1.2;lower.rotation.y=reduced?0:-age*1.65;
    column.visible=glow>.001;column.position.y=height;
    column.scale.y=upper.position.y-height;
    field.uniforms.strength.value=glow;field.uniforms.time.value=reduced?0:age*.90;
  }
  function update(age,x,z,reduced,pilot){
    const approach=1-smooth(age,0,1),depart=smooth(age,5.18,7.7);
    const down=smooth(age,.95,3.36),up=smooth(age,4.55,5.55);
    plane.visible=age<7.7;
    if(age>=8.55){
      pilot.position.set(x+guardX,0,z+guardZ);
      return {stride:0,heading:guardHeading};
    }
    const stepPulse=smooth(age,3.8,4.48);
    wave.visible=stepPulse>0 && stepPulse<1 && !reduced;
    wave.scale.setScalar(.95+.54*stepPulse);
    wave.material.opacity=.72*Math.sin(Math.PI*stepPulse);
    plane.position.set(x+11.4+13*approach+35*depart,4.85+2.4*approach+12*depart,z-1.65-7*approach-16*depart);
    plane.rotation.y=-.80-.48*approach+.80*depart;
    const glow=smooth(age,.80,1.25)*(1-smooth(age,4.24,4.62));
    setLift(age,mix(-.76,.09-4.85,down*(1-up)),glow,reduced);
    const clear=smooth(age,3.36,4.48),walk=smooth(age,4.48,8.28);
    const deckX=mix(11.4,stepX,clear)+13*approach,deckZ=mix(-1.65,stepZ,clear)-7*approach;
    const ax=mix(deckX,bendX,walk),az=mix(deckZ,bendZ,walk);
    const bx=mix(bendX,guardX,walk),bz=mix(bendZ,guardZ,walk);
    pilot.position.set(x+mix(ax,bx,walk),
      age<=3.36?plane.position.y+platform.position.y+.13:.22*(1-smooth(clear,.84,1)),
      z+mix(az,bz,walk));
    const walkingHeading=Math.atan2(bx-ax,bz-az);
    const heading=age<4.48?mix(-.68,Math.atan2(bendX-stepX,bendZ-stepZ),clear)
      :mix(walkingHeading,guardHeading,smooth(age,7.98,8.55));
    return {stride:(reduced?.35:1)*Math.sin((age-3.36)*10)*smooth(age,3.36,3.65)*(1-walk*walk*walk),heading};
  }
  return {plane,update,transportLift(age,height,active,reduced){wave.visible=false;setLift(age,height,active ? .75 : 0,reduced)}};
}
