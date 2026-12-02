import * as T from '../vendor/three.module.js';

// The open end of the horseshoe and the loading bay both face local +Z.
// Each wing is swept through octagonal sections, with enamel skins over a shared keel.
const stations = [
  [1.06,.23], [1.16,.54], [1.84,.64], [2.16,.38],
  [2.22,-.12], [1.99,-.41], [1.33,-.39], [1.09,-.20],
];
const enamel = [0xe9a631,0xffcf67,0xf4b536,0xd39028,0xbd8c46,0xae9065,0xb3a189,0xe0ad59];
const start = .20, end = Math.PI*.86, sections = 6;
function wingPanel(side, from, to, skin) {
  const positions=[], colors=[], uv=[];
  function section(angle) {
    return stations.map(([radius,height])=>{
      const r=skin ? radius : 1.65+(radius-1.65)*.94;
      return [side*r*Math.sin(angle),skin?height:height*.93,-r*Math.cos(angle)*1.13];
    });
  }
  const a=section(from), b=section(to);
  function triangle(p,q,r,tint){
    positions.push(...p,...q,...r);
    // Project the wear texture in model units onto the dominant plane of each facet.
    const [ax,ay,az]=q.map((v,i)=>v-p[i]), [bx,by,bz]=r.map((v,i)=>v-p[i]);
    const nx=Math.abs(ay*bz-az*by), ny=Math.abs(az*bx-ax*bz), nz=Math.abs(ax*by-ay*bx);
    for(const [x,y,z] of [p,q,r]){
      if(ny>=nx && ny>=nz)uv.push(x,z);
      else if(nx>=nz)uv.push(z,y);
      else uv.push(x,y);
    }
    const {r:red,g,b:blue}=new T.Color(tint);
    for(let i=0;i<3;i++)colors.push(red,g,blue);
  }
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length, tint=skin?enamel[i]:0x4c4338;
    const [p,q,r,s]=side>0?[a[i],b[i],b[j],a[j]]:[a[j],b[j],b[i],a[i]];
    triangle(p,q,r,tint);triangle(p,r,s,tint);
    if(i>0 && j!==0){
      const cap=skin?0xe4a844:0x514838;
      if(side>0){triangle(a[0],a[i],a[j],cap);triangle(b[0],b[j],b[i],cap)}
      else {triangle(a[0],a[j],a[i],cap);triangle(b[0],b[i],b[j],cap)}
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();return geometry;
}

// In this frame X is radial and Z runs along the wing. Used for inset trim and lamps.
function wingDetail(side,angle,radius,y,width,height,length,offset=0){
  const yaw=side*(Math.PI/2-angle);
  const g=new T.BoxGeometry(width,height,length).toNonIndexed();
  g.rotateY(yaw);
  return g.translate(side*radius*Math.sin(angle)+Math.sin(yaw)*offset,y,
    -radius*Math.cos(angle)*1.13+Math.cos(yaw)*offset);
}

export function buildHorseshoe(baked){
  const carrier=new T.Group();carrier.name='horseshoe-carrier';
  carrier.scale.setScalar(1.25);
  const hull=baked((piece,plate,append)=>{
    for(const side of [-1,1]){
      // Separate dark backing per panel follows the same chords as the armour.
      for(let j=0;j<sections;j++){
        const a=start+(end-start)*j/sections,b=start+(end-start)*(j+1)/sections;
        append(wingPanel(side,j===0?a+.012:a,j===sections-1?b-.012:b,false),0xffffff);
        append(wingPanel(side,a+.009,b-.009,true),0xffffff);
      }
      append(wingDetail(side,end,1.64,.075,.72,.42,.095,.045),0xb3a288);
      append(wingDetail(side,end,1.64,.075,.57,.29,.115,.071),0x424b4c);
      for(const level of [-.02,.08,.18])
        append(wingDetail(side,end,1.64,level,.48,.025,.13,.084),0xb79b6c);
      for(let j=0;j<sections;j++){
        const a=start+(j+.5)*(end-start)/sections;
        append(wingDetail(side,a,1.49,-.412,.24,.054,.37),0x4d504b);
      }
      piece(side*.99,.00,-.91,.29,.80,1.34,0xae7b31);
      piece(side*.95,-.38,-.80,.20,.13,1.49,0x4a4842);
      piece(side*.89,-.31,-.63,.06,.07,.87,0xffcf69);
      for(let j=0;j<4;j++)piece(side*.95,.70,-1.23+j*.14,.37,.045,.075,0x514b40);
    }
    // An open-front, open-bottom loading bay under the elevated cockpit.
    piece(0,.45,-1.03,2.22,.37,1.68,0xe4b55e);
    piece(0,.23,-1.00,1.78,.08,1.38,0x4b4540);
    piece(0,-.02,-1.66,1.80,.68,.15,0x3d4140);
    piece(0,.07,-1.56,.90,.085,.06,0xffc65d);
    plate([[-.78,.57],[-.54,1.25],[.45,1.28],[.76,1.03],[.79,.57]],-1.70,-.26,0xeace8c,.065,-.22);
    plate([[-.63,.73],[-.47,1.17],[.39,1.20],[.64,1.01],[.66,.73]],-.31,-.18,0x365e70,.032,-.22);
    piece(-.20,.96,-.38,.034,.41,.055,0xa19e8c,0,-.21);
    piece(0,.61,-.36,1.43,.085,.25,0x986e32);
  });
  carrier.add(hull);
  const clamps=[-1,1].map(side=>{
    const jaw=baked(piece=>{
      piece(0,.17,0,.15,.19,.43,0x505556);
      piece(-side*.07,.046,.13,.18,.10,.18,0xf1c575);
      piece(0,.19,.02,.17,.072,.23,0xa6a093);
    });
    carrier.add(jaw);return jaw;
  });
  // One draw call for both running lights. Each pair shares one phase along the rim.
  const lights=baked((piece,plate,append)=>{
    for(let j=0;j<sections;j++)for(const side of [-1,1]){
      const angle=start+(j+.5)*(end-start)/sections;
      append(wingDetail(side,angle,1.025,.025,.068,.092,.32),0xffffff);
      append(wingDetail(side,angle,1.49,-.445,.115,.032,.28),0xffffff);
    }
  },new T.MeshBasicMaterial({vertexColors:true}));
  carrier.add(lights);
  const color=lights.geometry.attributes.color; color.setUsage(T.DynamicDrawUsage);
  const perPair=color.count/sections;
  const dim=new T.Color(0xe68d25),hot=new T.Color(0xffedac);
  function signal(phase,reduced){
    for(let j=0;j<sections;j++){
      const strength=reduced?.38:Math.max(0,1-Math.abs(phase*(sections+2)-j-1)*.68);
      for(let i=j*perPair;i<(j+1)*perPair;i++)color.setXYZ(i,
        T.MathUtils.lerp(dim.r,hot.r,strength),T.MathUtils.lerp(dim.g,hot.g,strength),T.MathUtils.lerp(dim.b,hot.b,strength));
    }
    color.needsUpdate=true;
  }
  return {carrier,signal,clamps};
}
