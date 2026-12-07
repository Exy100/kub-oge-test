export default {
  id:'island.master-x',name:'Мастерская Икс',center:300,arrival:{x:0,z:5,yaw:0,pitch:-.15},
  quest:{title:'Мастерская Икс',action:'Найди мастера у испытательного стенда',goal:'Получи Скрипт у мастера',
    brief:'Поднимись по боковой лестнице в дом на опорах. Подойди к Мастеру Икс у верстака и нажми E.',
    tip:'Мастер Икс собирает защитные системы. Арка справа возвращает на Метеоритную поляну.'},
  // Keep the original trunks and their scan keys. Frame the clearing from the flanks.
  trees:[
    {objectId:'tree.classic',x:292,z:-6,scale:.85},
    {objectId:'tree.classic',x:308,z:-7,scale:1.05},
    {objectId:'tree.field-oak',x:291.8,z:5.2,scale:.78},
    {objectId:'tree.field-oak',x:309.2,z:-2.8,scale:.70},
    {objectId:'tree.island',x:290.6,z:-1.9,scale:.91,mirror:true},
    {objectId:'tree.island',x:295.3,z:8.2,scale:1.05},
    {objectId:'tree.classic',x:301.2,z:8.8,scale:.73},
    {objectId:'tree.island',x:309.4,z:2.2,scale:.86},
  ],
  // Low undergrowth at the grove edges, in world coordinates like the trees.
  shrubs:[
    {x:292.1,z:-3.7,scale:.92,yaw:.4},
    {x:291.2,z:2.8,scale:.72,yaw:1.8},
    {x:294.0,z:7.1,scale:1.08,yaw:2.4},
    {x:308.6,z:-5.5,scale:.84,yaw:1.1},
    {x:309.0,z:3.8,scale:.76,yaw:2.8},
  ],
};
