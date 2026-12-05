export const SCRIPT_WEAPON_TYPE = Object.freeze({
  name: 'Скрипт',
  description: 'Оружие дальнего боя. Снаряд летит по параболе и действует по площади в точке попадания.',
});

export const SCRIPT='weapon.marya-script', RESONANT='weapon.resonant-script', SHARD='meteor-shard';
export const scriptHold=id=>id===RESONANT?7:5;
export const isScript=id=>id===SCRIPT || id===RESONANT;

export const scriptItems=[
  {id:SCRIPT,type:'weapon',kind:'weapon',category:'Скрипт',glyph:'⬡',name:'Скрипт Марьи',
    description:'Магнитный захват. Брось ядро в режиме боя: поле 3 × 2 удержит противников на пять секунд. Повторный бросок через десять секунд.'},
  {id:SHARD,type:'resource',kind:'resource',category:'Кристалл',glyph:'◈',name:'Осколок метеорита',
    description:'Образец с фиолетовой жилкой из футляра Марьи. Отзывается на импульс Скрипта.'},
  {id:RESONANT,type:'weapon',kind:'weapon',category:'Скрипт',glyph:'✥',name:'Скрипт «Резонанс»',
    description:'Осколок поддерживает поле 3 × 2 семь секунд. Повторный бросок через десять секунд. Бросок по прицелу в режиме боя.'},
];
