import {Mesh, PlaneGeometry, ShaderMaterial} from '../vendor/three.module.js';
import {RESONANCE} from '../catalog/script-weapon.js?v=3';

// One camera-facing quad. Its bottom edge starts above the anchor in view
// space, so even a steep camera pitch cannot slide the X across the HP bar.
function makeLock(anchor,height){
  const material=new ShaderMaterial({
    transparent:true, depthWrite:false, toneMapped:false,
    uniforms:{closure:{value:1},strength:{value:1},split:{value:0},glint:{value:0}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        vec4 view=modelViewMatrix*vec4(0.,0.,0.,1.);
        view.xy+=vec2(position.x*.98,.14+(position.y+.5)*.74);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float closure,strength,split,glint;
      // The rounded section of each link reflects a broad sky and a thin strip
      // of light. Alternate links tilt in depth and pass through one another.
      vec4 chain(vec2 point,float hand){
        vec2 axis=vec2(.8,hand*.6),side=vec2(-axis.y,axis.x);
        float along=dot(point,axis),mirror=along<0.?-1.:1.;
        vec2 q=vec2(abs(along)-(1.-closure)*.19,dot(point,side));
        float pixel=max(.002,fwidth(q.y)),nearest=-1.,coverage=0.,haze=0.;
        float distant=smoothstep(.018,.08,pixel);
        vec3 metal=vec3(0.);
        for(int i=0;i<4;i++){
          float link=float(i),faceOn=mod(link,2.);
          vec2 v=q-vec2(.105+link*.201,0.);
          float bend=mix(.048,.078,faceOn);
          vec2 edge=vec2(v.x-clamp(v.x,-.064,.064),v.y);
          float len=length(edge),d=len-bend;
          float section=clamp(d/.037,-1.,1.);
          float front=sqrt(max(0.,1.-section*section));
          float mask=1.-smoothstep(.037-pixel*.55,.037+pixel*.55,abs(d));
          haze=max(haze,.17*exp(-54.*max(0.,abs(d)-.034)));
          float depth=front*.037+v.y*mix(1.25,-.18,faceOn);
          coverage=max(coverage,mask);
          if(mask<=0. || depth<=nearest)continue;
          nearest=depth;
          vec2 outward=edge/max(.001,len);
          vec2 normalXY=(axis*mirror*outward.x+side*outward.y)*section;
          vec3 normal=vec3(normalXY,front);
          vec3 reflectDir=2.*normal*front-vec3(0.,0.,1.);
          float sky=dot(reflectDir,vec3(-.33,.86,.38));
          float band=smoothstep(.06-.28*distant,.30,sky)*(1.-smoothstep(.57,.89+.2*distant,sky));
          float polish=smoothstep(.76,.96,sky);
          float grain=sin(320.*d+13.*v.x+link*2.)*(1.-smoothstep(.004,.015,pixel));
          metal=mix(vec3(.14,.09,.22),vec3(.46,.34,.59),front);
          metal+=vec3(.35,.39,.44)*band+vec3(.56,.53,.45)*polish;
          metal+=vec3(.18,.12,.38)*smoothstep(.35,.85,-sky)+.029*grain;
          // Broad reflected colour survives once the tube is only a pixel wide.
          metal=mix(metal,vec3(.56,.45,.69)+vec3(.20,.19,.22)*normal.y,.60*distant);
          float pulse=exp(-13.*abs(q.x-glint));
          metal+=vec3(.20,.13,.22)*pulse*(.12+band);
        }
        float alpha=coverage+(1.-coverage)*haze;
        return vec4(metal*coverage+vec3(.60,.40,.96)*haze*(1.-coverage),alpha);
      }

      vec3 cutAmethyst(vec2 gem,float cut,float aa){
        // An off-centre table and eight crown facets. The violet growth band
        // crosses the table and bends when viewed through the lower crown.
        vec2 table=(gem-vec2(-.085,.13))/vec2(.46,.54);
        float inner=abs(table.x)+.80*abs(table.y);
        float crown=smoothstep(1.-aa,1.+aa,inner);
        float diagonal=abs(gem.x)-.68*abs(gem.y);
        float side=smoothstep(-aa,aa,diagonal);
        float top=smoothstep(-aa,aa,gem.y);
        float left=1.-smoothstep(-aa,aa,gem.x);
        vec3 crownColor=mix(vec3(.26,.105,.52),vec3(.84,.70,.98),top*.67+left*.24);
        crownColor+=side*mix(vec3(.09,.10,.19),vec3(.16,.13,.19),left);
        vec3 core=mix(vec3(.24,.11,.53),vec3(.68,.45,.95),clamp(.55+.46*gem.y-.29*gem.x,0.,1.));
        float vein=gem.y+.32*gem.x-.13*abs(gem.x+.23)+crown*.14;
        float growth=sin(vein*22.+1.7*abs(gem.x))*sin(vein*11.-gem.x);
        core+=vec3(.044,.062,.075)*growth*(1.-smoothstep(.06,.20,aa));
        float inclusion=1.-smoothstep(.012,.055+aa,abs(vein+.13));
        vec3 color=mix(core,crownColor,crown)+vec3(.13,.19,.24)*inclusion;
        float lip=1.-smoothstep(.012,.044+aa,abs(inner-1.));
        float girdle=smoothstep(.85,.93,cut)*(1.-smoothstep(.95,1.,cut));
        return color+vec3(.26,.24,.20)*(lip+girdle)*(.45+.55*top);
      }
      void main(){
        vec2 point=p*vec2(1.,.755);
        vec4 a=chain(point,1.),b=chain(point,-1.);
        float alpha=b.a+a.a*(1.-b.a);
        vec3 rgb=(b.rgb+a.rgb*(1.-b.a))/max(alpha,.001);
        vec2 halfGem=vec2(abs(point.x)-split,point.y);
        vec2 gem=vec2(sign(point.x)*halfGem.x,halfGem.y)/mix(.055,.19,closure);
        float cut=abs(gem.x)+abs(gem.y)*.80;
        float edge=max(.01,fwidth(cut));
        float facet=(1.-smoothstep(1.-edge,1.+edge,cut))*smoothstep(-.009,.002,halfGem.x);
        vec3 crystal=cutAmethyst(gem,cut,min(edge,.22));
        rgb=mix(rgb,crystal,facet);
        alpha=max(alpha,facet);
        gl_FragColor=vec4(rgb,alpha*strength);
      }`,
  });
  const mark=new Mesh(new PlaneGeometry(),material);
  mark.name='resonance-cross-lock';mark.position.y=height;
  mark.frustumCulled=false;mark.raycast=()=>{};
  anchor.add(mark);
  return mark;
}

export function createResonanceLock(anchor,height=0){
  let mark=anchor.getObjectByName('resonance-cross-lock');
  if(mark)mark.visible=false;
  return function pose(remaining,reduced){
    if(remaining<=0){
      if(mark)mark.visible=false;
      return;
    }
    mark??=makeLock(anchor,height);
    mark.visible=true;
    const age=Math.max(0,RESONANCE.hold-remaining);
    const phase=reduced?1:Math.min(1,age/.22,remaining/.32);
    const u=mark.material.uniforms;
    u.closure.value=phase*phase*(3-2*phase);
    u.split.value=remaining<.32?.12*(1.-u.closure.value):0;
    u.strength.value=reduced?1:Math.min(1,.28+age*5,remaining*5);
    u.glint.value=reduced?-.4:(age%1.9)-.4;
  };
}
