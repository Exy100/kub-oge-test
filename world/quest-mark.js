import {CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace} from '../vendor/three.module.js';

export function createQuestMark() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.font='bold 92px sans-serif';
  ctx.textAlign='center';
  ctx.lineJoin='round';
  ctx.lineWidth=6;
  ctx.strokeStyle='#5b3815';
  ctx.shadowColor='#ffd45b';
  ctx.shadowBlur=10;
  ctx.strokeText('!',64,96);
  ctx.fillStyle='#fff397';
  ctx.fillText('!',64,96);
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  const mark=new Sprite(new SpriteMaterial({map,depthWrite:false}));
  return mark;
}
