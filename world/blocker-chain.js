import * as THREE from '../vendor/three.module.js';

// All links in a strand share one indexed mesh. In link space the distance
// between centres is one, so the rounded ends overlap the neighbouring links.
export function chainGeometry(count){
  const positions=[],normals=[],ids=[],indices=[];
  const halfStraight=.32,radius=.28,wire=.092,arcSteps=5,sides=8;
  const rings=2*(arcSteps+1);
  for(let link=0;link<count;link++){
    const base=positions.length/3;
    for(let ring=0;ring<rings;ring++){
      const left=ring>arcSteps;
      const angle=(left?.5:-.5)*Math.PI+Math.PI*(ring%(arcSteps+1))/arcSteps;
      const nx=Math.cos(angle),ny=Math.sin(angle);
      for(let side=0;side<sides;side++){
        const bevel=side*Math.PI*2/sides,radial=Math.cos(bevel),depth=Math.sin(bevel);
        positions.push((left?-halfStraight:halfStraight)+nx*(radius+wire*radial),
          ny*(radius+wire*radial),wire*depth);
        normals.push(nx*radial,ny*radial,depth);ids.push(link);
        const nextRing=(ring+1)%rings,nextSide=(side+1)%sides;
        const a=base+ring*sides+side,b=base+nextRing*sides+side;
        const c=base+nextRing*sides+nextSide,d=base+ring*sides+nextSide;
        indices.push(a,b,d,b,c,d);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('link',new THREE.Float32BufferAttribute(ids,1));geometry.setIndex(indices);
  return geometry;
}

// Shared jade enamel and polished green steel, lit in view space so the
// rounded stock catches a different reflection when the player changes camera.
export const chainVaryings=`
  varying vec3 enamel,eyeNormal;
  varying float reveal,pulse,patina;
`;

export const chainFinish=`
  ${chainVaryings}
  void main(){
    vec3 n=normalize(eyeNormal);
    float sky=clamp(.47+.51*dot(n,vec3(-.41,.79,.45)),0.,1.);
    float glint=pow(max(0.,dot(n,vec3(-.30,.58,.76))),12.);
    // A long skylight stripe makes the links read as polished metal even in
    // the forge's flat ambient light; adjacent links catch it at different angles.
    float band=dot(n,vec3(.42,.80,.43));
    float reflection=exp(-36.*(band-.38)*(band-.38));
    vec3 base=mix(vec3(.025,.135,.10),vec3(.10,.54,.25),sky);
    base=mix(base,vec3(.31,.56,.20),.32*patina);
    float brush=dot(enamel,vec3(72.,22.,17.));
    float grain=sin(brush)*(1.-smoothstep(.45,2.5,fwidth(brush)));
    float weld=enamel.x+.09;
    float aa=max(.003,fwidth(weld));
    float collar=(1.-smoothstep(.042,.042+aa,abs(weld)))*smoothstep(.10,.20,enamel.y);
    float groove=(1.-smoothstep(.007,.013+aa,abs(abs(weld)-.063)))*smoothstep(.10,.20,enamel.y);
    vec3 alloy=mix(base,vec3(.44,.53,.22),collar*.82);
    alloy*=1.+.12*grain-.50*groove;
    vec3 lit=mix(alloy,vec3(.63,.96,.73),reflection*(.24+.36*sky));
    lit=mix(lit,vec3(.92,1.,.79),glint*.82);
    lit+=vec3(.05,.16,.06)*pow(1.-abs(n.z),3.);
    lit=mix(lit,vec3(.76,1.,.54),pulse*(.20+.62*sky));
    gl_FragColor=vec4(lit,reveal);
  }
`;
