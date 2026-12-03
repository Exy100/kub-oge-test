import * as T from '../vendor/three.module.js';

const paint=0xd1c7b8, silver=0xebe0c9, flank=0x938a7b, steel=0x656059;
const iron=0x373632, gasket=0x241f1c, brass=0xb48441, gold=0xe0b66b;

// Each strip has its own face normals. The shell and moving jaws keep their
// ridges even in silhouette, without a normal map or extra draw per panel.
function surface(build){
  const positions=[],uv=[],colors=[];
  function triangle(a,b,c,color){
    const ab=new T.Vector3().subVectors(b,a),ac=new T.Vector3().subVectors(c,a);
    const n=ab.cross(ac).normalize(), tint=new T.Color(color);
    const light=.94+.06*n.y;
    for(const v of [a,b,c]){
      positions.push(v.x,v.y,v.z);
      if(Math.abs(n.y)>.7)uv.push(v.x,v.z);
      else if(Math.abs(n.x)>.7)uv.push(v.z,v.y);
      else uv.push(v.x,v.y);
      colors.push(tint.r*light,tint.g*light,tint.b*light);
    }
  }
  function quad(a,b,c,d,color){triangle(a,b,c,color);triangle(a,c,d,color)}
  build(quad,triangle);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();return g;
}
const vec=(x,y,z)=>new T.Vector3(x,y,z);

// Tiny chips follow selected plate edges. All marks lie inside one triangle
// of the facet, including on the curved arms; no transparent decal meshes.
function rub(triangle,a,b,c,seed){
  const edge=b.clone().sub(a),inward=c.clone().sub(a);
  const lift=edge.clone().cross(inward).normalize().multiplyScalar(.0008);
  const point=(u,v)=>a.clone().addScaledVector(edge,u).addScaledVector(inward,v).add(lift);
  const start=.11+((seed*37)%17)/60,end=start+.19+(seed%3)*.047;
  triangle(point(start,.008),point(end,.007),point(start+.09,.029),0xdfceac);
  triangle(point(start+.08,.029),point(end-.02,.015),point(start+.12,.043),0x847561);
  if(seed%3===0){
    triangle(point(.26,.13),point(.57,.24),point(.43,.20),0xffe7ca);
    triangle(point(.26,.132),point(.44,.199),point(.43,.211),0x766955);
  }
}

// Horizontal, chamfered cross-sections. The front lip stands proud of the socket.
function hood(quad,triangle){
  const plan=[[-.62,1],[-.43,1],[-.28,1],[.28,1],[.43,1],[.62,1],[1,.60],[1,-.57],[.65,-1],[-.65,-1],[-1,-.57],[-1,.60]];
  const courses=[
    [.46,.34,.065,.03,gasket],[.49,.36,.09,.03,steel],
    [.54,.395,.107,.035,silver],[.55,.402,.145,.035,flank],
    [.446,.26,.438,-.031,paint],[.388,.238,.472,-.032,silver]
  ];
  let previous;
  for(const [width,depth,y,z,color] of courses){
    const row=plan.map(([px,pz])=>vec(px*width,y+(pz>0?.025*pz:0)+(pz===1 && Math.abs(px)<.3?.062*Math.max(0,1-y/.47):0),pz*depth+z));
    if(previous)for(let i=0;i<row.length;i++){
      const j=(i+1)%row.length;
      quad(previous[i],previous[j],row[j],row[i],color);
      if(color===paint && (i%2===0 || i===3))rub(triangle,previous[i],previous[j],row[j],i+2);
      // Nicks through the paint on the two front flanks; the pale cut lip is
      // offset above the dark cut so it still catches the sun at grazing angles.
      if(color===paint && (i===2 || i===5)){
        const a=previous[i],u=previous[j].clone().sub(a),v=row[j].clone().sub(a);
        const normal=u.clone().cross(v).normalize();
        const at=(along,up,offset)=>a.clone().addScaledVector(u,along).addScaledVector(v,up).addScaledVector(normal,offset);
        triangle(at(.12,.31,.0013),at(.31,.40,.0013),at(.39,.53,.0013),0x6b6256);
        triangle(at(.11,.315,.0017),at(.39,.53,.0017),at(.26,.435,.0017),0xf0e1ce);
      }
    }
    else for(let i=0;i<row.length;i++)triangle(row[(i+1)%row.length],row[i],vec(0,y,0),gasket);
    previous=row;
  }
  for(let i=0;i<previous.length;i++)triangle(previous[i],previous[(i+1)%previous.length],vec(-.07,.495,-.055),paint);
}

// Turn a stepped bezel, recessed bore or convex glass lens around the given axis.
// Axial position, radius and finish describe each machined shoulder.
function lathe(quad,origin,axis,bands,segments=12){
  const normal=axis.clone().normalize();
  const right=Math.abs(normal.y)>.9?vec(1,0,0):vec(0,1,0).cross(normal).normalize();
  const top=normal.clone().cross(right);
  let previous;
  for(const [depth,radius,color] of bands){
    const row=Array.from({length:segments},(_,i)=>{
      const a=(i+.5)*Math.PI*2/segments;
      return origin.clone().addScaledVector(normal,depth).addScaledVector(right,radius*Math.cos(a)).addScaledVector(top,radius*Math.sin(a));
    });
    if(previous)for(let i=0;i<segments;i++){const j=(i+1)%segments;quad(previous[i],previous[j],row[j],row[i],color)}
    previous=row;
  }
}

// An octagonal section changes width, thickness and rake along the hook.
// Leading edge and side facets meet at the same tip when seen from above.
function jaw(quad,triangle,side,path,finish){
  const arc=[[1,.62],[.73,1],[-.65,1],[-1,.60],[-1,-.58],[-.67,-1],[.7,-1],[1,-.58]];
  let previous;
  path.forEach(([x,y,z,w,d],i)=>{
    const before=path[Math.max(0,i-1)],after=path[Math.min(path.length-1,i+1)];
    const dx=after[0]-before[0],dy=after[1]-before[1],len=Math.hypot(dx,dy);
    const row=arc.map(([a,b])=>vec(side*(x-dy/len*w*a),y+dx/len*w*a,z+b*d));
    if(side<0)row.reverse();
    if(previous)for(let j=0;j<8;j++){
      const k=(j+1)%8;
      quad(previous[j],previous[k],row[k],row[j],finish);
      if(i>1 && (j===1 || j===5))rub(triangle,previous[j],previous[k],row[k],i+j);
    }
    if(i===0)for(let j=0;j<8;j++)triangle(row[(j+1)%8],row[j],vec(side*x,y,z),finish);
    if(i===path.length-1)for(let j=0;j<8;j++)triangle(row[j],row[(j+1)%8],vec(side*x,y,z),finish);
    previous=row;
  });
}

// A brushed finish sampled by all five chassis. Bright lips and dark gouges
// share the same scratch paths, so the paint reads as chipped in close-up.
function armourFinish(){
  const size=512,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'),grain=ctx.createImageData(size,size);
  let seed=4517;
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  for(let y=0;y<size;y++){
    const brush=random()*3;
    for(let x=0;x<size;x++){
      const value=241+brush+random()*10;
      grain.data.set([value,value-1,value-3,255],4*(y*size+x));
    }
  }
  ctx.putImageData(grain,0,0);
  for(let i=0;i<150;i++){
    const x=random()*size,y=random()*size,length=2+22*random()**2;
    const angle=(random()-.45)*2.6,dx=Math.cos(angle)*length,dy=Math.sin(angle)*length;
    for(const offset of [.8,0]){
      ctx.strokeStyle=offset?'rgba(255,252,232,.85)':'rgba(66,52,42,.49)';
      ctx.lineWidth=offset?1.25:.8;
      ctx.beginPath();ctx.moveTo(x,y+offset);ctx.lineTo(x+dx*.52,y+dy*.5+offset+.5);ctx.lineTo(x+dx,y+dy+offset);ctx.stroke();
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
  const swatch=document.createElement('canvas');swatch.width=swatch.height=128;
  const light=swatch.getContext('2d'),pixels=light.createImageData(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const nx=(x+.5)/64-1,ny=1-(y+.5)/64,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));
    const sky=.48+.43*Math.max(0,.66*ny-.42*nx+.58*nz);
    const strip=.44*Math.exp(-19*(nx+.44)**2-54*(ny-.46)**2);
    const kick=.25*Math.exp(-95*(nx-.77)**2-12*(ny+.05)**2);
    const v=sky+strip+kick+.18*(1-nz)**3;
    pixels.data.set([v*255+8*strip,v*251,v*249+12*kick,255],(y*128+x)*4);
  }
  light.putImageData(pixels,0,0);
  const matcap=new T.CanvasTexture(swatch);matcap.colorSpace=T.SRGBColorSpace;
  return new T.MeshMatcapMaterial({vertexColors:true,map,matcap});
}

export function buildGrabber(baked){
  const alloy=armourFinish();
  const forward=vec(0,0,1),down=vec(0,-.92,.395);
  const lensCenter=vec(0,-.053,.27);
  const jets=[-1,1].map(s=>vec(s*.282,-.315,.19));
  const hull=baked((piece,plate,append)=>{
    append(surface(hood),0xffffff);
    plate([[-.365,.18],[.365,.18],[.40,-.11],[.28,-.28],[.15,-.39],[-.15,-.39],[-.28,-.28],[-.40,-.11]],-.30,.224,iron,.033);
    for(const s of [-1,1]){
      const mirror=points=>points.map(([x,y])=>[s*x,y]);
      plate(mirror([[.08,-.23],[.235,-.115],[.365,-.139],[.397,-.23],[.28,-.28],[.13,-.27]]),.04,.306,steel,.014,-.18);
      piece(s*.224,.491,-.067,.164,.049,.247,steel,0,-.055);
      piece(s*.224,.518,-.069,.155,.024,.224,silver,0,-.055);
      for(let i=0;i<4;i++)piece(s*.224,.11-i*.07,-.332,.22,.024,.022,steel);
      piece(s*.44,.022,0,.16,.24,.31,gasket);
    }
    append(surface(quad=>{
      lathe(quad,lensCenter,forward,[[0,.211,iron],[.078,.21,iron],[.116,.181,steel],[.116,.146,flank],[.077,.126,gasket],[.065,.114,brass]],8);
      const hot=new T.Color(0xffb537).multiplyScalar(2.8);
      for(const jet of jets)lathe(quad,jet,down,[[0,.109,iron],[.068,.103,steel],[.073,.095,brass],[.09,.095,hot],[.096,.098,brass],[.106,.083,gold],[.106,.065,iron],[.09,.06,0xffb935],[.09,0,hot]]);
    }),0xffffff);
    // Raised aft heat sinks and a guard on each flank remain visible in profile.
    for(const s of [-1,1]){
      piece(s*.371,-.038,-.16,.062,.185,.215,gasket);
      for(let i=0;i<3;i++)piece(s*.408,-.109+.058*i,-.16,.034,.022,.175,steel);
    }
  },alloy);
  const claws=[-1,1].map(s=>{
    const shoulderAxis=vec(s*.526,.018,.06),knuckle=vec(s*.895,-.14,.115);
    const upper=baked((piece,plate,append)=>{
      const g=surface((quad,triangle)=>{
        const link=(coords,color)=>jaw(quad,triangle,s,coords,color);
        link([[.48,.016,-.02,.115,.099],[.61,.122,-.044,.12,.12],[.727,.157,-.04,.135,.13],[.825,.08,.01,.126,.12],[.873,-.07,.045,.11,.108]],iron);
        link([[.55,.106,-.032,.074,.13],[.686,.192,-.03,.105,.157],[.782,.151,-.016,.113,.155],[.868,.043,.023,.102,.144],[.892,-.041,.056,.087,.125]],paint);
        link([[.865,-.025,.05,.077,.092],[.908,-.095,.07,.083,.098],[.893,-.16,.105,.071,.087]],gasket);
        lathe(quad,vec(s*.526,.018,.16),forward,[[0,.113,gasket],[.052,.118,iron],[.070,.106,brass],[.078,.088,gold],[.074,.077,0x6d522e],[.082,.068,brass],[.087,.052,gold],[.087,0,0xd2a25c]],14);
      });
      // Retaining slot in the hub, in the same batch as the upper link.
      piece(s*.526,.018,.25,.060,.011,.007,0x685132,s*.57);
      append(g,0xffffff);
    },alloy);
    const hook=baked((piece,plate,append)=>{
      append(surface((quad,triangle)=>{
        const link=(coords,color)=>jaw(quad,triangle,s,coords,color);
        link([[.905,-.086,.078,.091,.112],[.932,-.17,.094,.094,.116],[.883,-.284,.126,.098,.115],[.787,-.409,.166,.081,.096]],flank);
        link([[.803,-.381,.158,.063,.087],[.764,-.437,.183,.076,.103],[.663,-.517,.212,.066,.095],[.526,-.558,.252,.033,.052],[.416,-.574,.29,.003,.005]],silver);
        // Exposed drive rod behind the toe, with a dark sleeve and bright piston.
        link([[.864,-.138,.034,.034,.032],[.824,-.248,.061,.037,.033]],iron);
        link([[.829,-.235,.061,.020,.022],[.772,-.392,.117,.022,.021]],silver);
        lathe(quad,vec(s*.895,-.14,.14),forward,[[0,.070,steel],[.066,.064,gasket],[.074,.047,brass],[.079,.034,gold],[.08,.017,steel],[.081,0,iron]],10);
      }),0xffffff);
    },alloy);
    upper.geometry.translate(-shoulderAxis.x,-shoulderAxis.y,-shoulderAxis.z);
    hook.geometry.translate(-knuckle.x,-knuckle.y,-knuckle.z);
    upper.position.copy(shoulderAxis);hook.position.subVectors(knuckle,shoulderAxis);
    upper.name='grabber-arm';hook.name='grabber-hook';upper.add(hook);
    return upper;
  });
  const optic=baked((piece,plate,append)=>{
    append(surface((quad,triangle)=>{
      // A convex amber lens behind overlapping diaphragm blades.
      const glass=(a,b,c,d,color)=>{
        const angle=Math.atan2(a.y-lensCenter.y,a.x);
        const tint=new T.Color(color).multiplyScalar(.85+.14*Math.cos(angle-2.25));
        quad(a,b,c,d,tint);
      };
      lathe(glass,lensCenter,forward,[[.057,.127,0x9b450d],[.069,.117,0xde6909],[.082,.103,0xff9412],[.092,.078,0xffbc26],[.097,.045,0xffdb64],[.098,0,0xfff2bc]],12);
      const blade=(r,a,z)=>vec(Math.cos(a)*r,lensCenter.y+Math.sin(a)*r,z);
      for(let i=0;i<8;i++){
        const a=(i+.5)*Math.PI/4;
        quad(blade(.139,a,.365),blade(.139,a+Math.PI/4,.365),blade(.109,a+1.11,.364),blade(.099,a+.79,.365),i%2?0x75512d:0x603f24);
      }
      triangle(vec(-.047,-.017,.369),vec(-.011,-.005,.369),vec(-.035,.002,.369),0xffefba);
    }),0xffffff);
  },new T.MeshBasicMaterial({vertexColors:true}));
  optic.position.set(0,lensCenter.y,.35);
  optic.geometry.translate(0,-lensCenter.y,-.35);
  return {hull,claws,optic};
}
