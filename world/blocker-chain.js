import * as THREE from '../vendor/three.module.js';

// A pressed octagonal link with a broad face and a narrow bevel. The shoulders
// flare around the hole. Every link in a strand uses the same indexed draw.
export function chainGeometry(count){
  const positions=[],normals=[],ids=[],indices=[];
  const rim=[[.64,-.12],[.64,.12],[.45,.28],[-.45,.28],[-.64,.12],[-.64,-.12],[-.45,-.28],[.45,-.28]];
  const profile=[[1,-.48],[1,.48],[.62,1],[-.65,1],[-1,.48],[-1,-.48],[-.65,-1],[.62,-1]];
  for(let link=0;link<count;link++){
    const base=positions.length/3;
    for(let ring=0;ring<rim.length;ring++){
      const [x,y]=rim[ring],prev=rim[(ring+7)%8],next=rim[(ring+1)%8];
      const incoming=Math.atan2(y-prev[1],x-prev[0]),outgoing=Math.atan2(next[1]-y,next[0]-x);
      const nx=Math.sin(incoming)+Math.sin(outgoing),ny=-Math.cos(incoming)-Math.cos(outgoing);
      const width=Math.abs(x)>.5?.077:.112,mag=Math.hypot(nx,ny);
      for(let side=0;side<profile.length;side++){
        const [r,z]=profile[side];
        positions.push(x+nx/mag*r*width,y+ny/mag*r*width,z*.060);
        // Blended corner normals keep the reflection travelling across bevels.
        normals.push(nx/mag*r,ny/mag*r,z);
        ids.push(link);
        const a=base+ring*8+side,b=base+((ring+1)%8)*8+side;
        const c=base+((ring+1)%8)*8+(side+1)%8,d=base+ring*8+(side+1)%8;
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

export const chainVaryings=`
  varying vec3 enamel,eyeNormal;
  varying float reveal,pulse,patina;
`;

export const chainFinish=`
  ${chainVaryings}
  void main(){
    vec3 n=normalize(eyeNormal);
    float sky=clamp(.5+.5*dot(n,vec3(-.42,.78,.46)),0.,1.);
    // Smoked steel on the inside, malachite through the body and celadon at
    // grazing angles. The thin silver stripe is a reflected light panel.
    float slope=dot(n,vec3(-.36,.81,.46));
    float panel=smoothstep(.19,.28,slope)*(1.-smoothstep(.40,.57,slope));
    float silver=1.-smoothstep(.016,.085,abs(slope-.49));
    float gradient=clamp(.47*sky+.25*(.5+enamel.y)+.28*patina,0.,1.);
    vec3 alloy=mix(vec3(.026,.080,.086),vec3(.055,.47,.36),smoothstep(.17,.65,gradient));
    alloy=mix(alloy,vec3(.48,.72,.34),smoothstep(.52,.91,gradient));
    float sheen=clamp(pulse,0.,1.);
    alloy=mix(alloy,vec3(.40,.78,.54),sheen*(.32+.35*sky));
    alloy=mix(alloy,vec3(.43,.71,.60),panel*.73);
    alloy=mix(alloy,vec3(.79,.94,.82),silver*.86);
    // A recessed luminous channel follows the long forged faces. The dark
    // lip separates it from the metal, even on sunlit ground.
    float seam=abs(abs(enamel.y)-.282),aa=max(.003,fwidth(seam));
    float face=smoothstep(.026,.050,abs(enamel.z))*(1.-smoothstep(.40,.49,abs(enamel.x)));
    float recess=face*(1.-smoothstep(.034,.034+aa,seam));
    float inlay=face*(1.-smoothstep(.015,.015+aa,seam));
    alloy=mix(alloy,vec3(.018,.073,.06),recess*.74);
    vec3 jade=mix(mix(vec3(.08,.65,.47),vec3(.55,.83,.39),patina),vec3(.82,1.,.81),sheen);
    alloy=mix(alloy,jade,inlay);
    float fresnel=1.-abs(n.z);
    alloy+=pulse*(.08+.57*fresnel*fresnel)*vec3(.54,.86,.52);
    float silhouette=smoothstep(0.,.74,reveal);
    gl_FragColor=vec4(alloy,mix(silhouette*silhouette,reveal,inlay));
  }
`;
