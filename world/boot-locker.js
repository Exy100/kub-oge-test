import {pistonDrive} from './melee-reach.js';
import * as T from '../vendor/three.module.js';
import {paintedPart} from './painted-part.js?v=2';

// A circular insert and its power glyph share the barrier's painted mesh.
function dial(face,radius,depth,color,inner=0,start=0,span=Math.PI*2){
  const point=(r,a)=>[r*Math.cos(a),.77+r*Math.sin(a),depth];
  for(let i=0;i<32;i++){
    const a=start+span*i/32,b=start+span*(i+1)/32;
    const strip=[point(inner,a),point(radius,a),point(radius,b)];
    if(inner)strip.push(point(inner,b));
    face(strip,color);
  }
}

export function buildBootLocker(body,reflections){
  const finish=new T.MeshStandardMaterial({vertexColors:true,metalness:.49,roughness:.36,
    envMap:reflections,envMapIntensity:.78});
  const cobalt=0x306caf,blue=0x478bc3,navy=0x1d4670,graphite=0x263442,steel=0x839ba7;
  const red=0xdb4138,ivory=0xf3e9cd;
  const torso=new T.Group(),arms=new T.Group();
  body.add(torso);torso.add(arms);
  paintedPart(torso,'locker-armor',finish,({block})=>{
    block(0,.72,-.035,.89,.71,.62,graphite,.10);
    block(0,.90,-.02,.98,.49,.69,cobalt,.10);
    block(0,1.40,-.04,.99,.59,.72,blue,.11);
    block(0,1.43,.27,.91,.44,.15,navy,.06);
    block(0,1.43,.344,.80,.32,.088,0x101e2a,.035);
    block(0,1.645,.20,.88,.082,.34,cobalt,.025);
    block(0,1.21,.32,.61,.075,.10,graphite,.022);
    for(let i=-2;i<=2;i++)block(i*.094,1.21,.374,.060,.022,.012,steel,.004);
    for(const s of [-1,1]){
      block(s*.48,1.46,-.03,.10,.30,.43,navy,.04);
      for(let i=0;i<3;i++)block(s*.529,1.47,-.13+i*.095,.012,.14,.036,steel,.003);
      block(s*.28,1.63,-.12,.23,.13,.43,cobalt,.035);
    }
    block(0,1.015,-.33,.77,.50,.22,navy,.055);
    for(let i=0;i<4;i++)block(0,.88+i*.08,-.448,.56,.030,.024,graphite,.008);
  });
  paintedPart(body,'locker-boots',finish,({block})=>{
    for(const s of [-1,1]){
      block(s*.34,.39,0,.33,.40,.37,graphite,.065);
      block(s*.38,.32,.065,.35,.29,.43,navy,.060);
      block(s*.39,.15,.12,.45,.23,.60,cobalt,.055);
      block(s*.39,.050,.12,.46,.075,.61,graphite,.025);
      block(s*.39,.165,.399,.32,.07,.055,steel,.012);
    }
  });
  paintedPart(arms,'locker-arms',finish,({block})=>{
    for(const s of [-1,1]){
      block(s*.51,1.01,0,.32,.39,.43,graphite,.065);
      block(s*.60,1.14,-.015,.44,.33,.60,blue,.07,-s*.13);
      block(s*.67,.91,.13,.30,.40,.43,navy,.060);
      block(s*.66,.78,.28,.36,.35,.41,cobalt,.07);
      block(s*.65,.77,.49,.27,.22,.20,graphite,.04);
    }
  });
  paintedPart(arms,'locker-barrier',finish,({block,face})=>{
    block(0,.77,.53,1.59,.37,.18,graphite,.045);
    block(0,.77,.614,1.51,.29,.056,ivory,.022);
    for(const x of [-.60,-.36,.34,.58]){
      face([[x-.09,.641,.644],[x+.04,.641,.644],[x+.15,.899,.644],[x+.02,.899,.644]],red);
    }
    dial(face,.212,.648,graphite);
    dial(face,.193,.650,steel);
    dial(face,.171,.652,0x193047);
    dial(face,.128,.654,ivory,.099,Math.PI*.72,Math.PI*1.56);
    block(0,.872,.654,.027,.093,.010,ivory,.003);
    block(0,.77,.662,.035,.37,.012,red,.004,-.80);
  });
  const emission=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  paintedPart(torso,'locker-eyes',emission,({face})=>{
    for(const side of [-1,1]){
      const eye=[[.068,1.425],[.296,1.485],[.270,1.398],[.090,1.373]]
        .map(([x,y])=>[side*x,y,.391]);
      face(side===1?eye.reverse():eye,0xff4841);
    }
  });
  const thrust=pistonDrive(arms,[0,.77,.66],blue,[[-.52,1.01,0],[.52,1.01,0]]);
  return function pose(stroke,clock,hasPulsed,reduced,reach){
    arms.position.x=0;
    const phase=clock%5;
    const brace=T.MathUtils.smoothstep(phase,4.25,4.95);
    const recoil=hasPulsed?1-T.MathUtils.smoothstep(phase,0,.32):0;
    const motion=reduced?.22:1;
    torso.position.y=(-.065*brace-.11*Math.max(0,-stroke))*motion;
    torso.rotation.y=-stroke*.54*motion;
    arms.position.z=(stroke*1.35-.11*brace+.18*recoil)*motion;
    arms.position.y=(-stroke*.22+.07*brace)*motion;
    arms.rotation.z=(stroke*.39+.045*brace)*motion;
    thrust(reach);
  };
}
