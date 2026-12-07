import {STAFF_ATTACK} from './pulse-staff.js';

export const SCRIPT_WEAPON_TYPE = Object.freeze({
  name: 'Скрипт',
  description: 'Оружие дальнего боя. Снаряд летит по параболе и действует по площади в точке попадания.',
});

export const SCRIPT='weapon.marya-script', RESONANT='weapon.resonant-script', SHARD='meteor-shard';
export const RESONANCE=Object.freeze({rows:3,range:10,damage:STAFF_ATTACK.damage/2,hold:7});
const sample=Object.freeze({rows:2,damage:2,hold:5});
export const scriptStats=id=>id===RESONANT?RESONANCE:sample;
export const isScript=id=>id===SCRIPT || id===RESONANT;

export const scriptItems=[
  {id:SCRIPT,type:'weapon',kind:'weapon',category:'Скрипт',glyph:'⬡',name:'Скрипт Марьи',
    description:'Магнитный захват. Брось ядро в режиме боя: поле 3 × 2 удержит противников на пять секунд. Повторный бросок через десять секунд.'},
  {id:SHARD,type:'resource',kind:'resource',category:'Кристалл',glyph:'◈',name:'Осколок метеорита',
    description:'Марья отколола этот образец от метеорита. Фиолетовая жилка светится рядом с ядром Скрипта.'},
  {id:RESONANT,type:'weapon',kind:'weapon',category:'Скрипт',glyph:'✥',name:'Скрипт «Резонанс»',
    description:`Бросок по прицелу до ${RESONANCE.range} клеток. Поле 3 × 3 удерживает цели семь секунд. Урон по каждой цели — ${RESONANCE.damage} (половина урона боевого посоха). Повторный бросок через десять секунд.`},
];
