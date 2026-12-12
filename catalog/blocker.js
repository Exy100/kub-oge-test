export const BLOCKER_ID='weapon.blocker';
export const BLOCKER_DAMAGE=2;
export const BLOCKER_REACH=3; // Ground cells in the forward melee arc.
export const BLOCKER_COOLDOWN=3; // Seconds between swings, including misses.
export const FORGE_GOLD=50;
export const blocker={
  id:BLOCKER_ID,type:'weapon',kind:'weapon',category:'Оружие',glyph:'▣',
  name:'Блокиратор',description:`Цепи бьют на ${BLOCKER_REACH} клетки вперёд и снимают ${BLOCKER_DAMAGE} очка здоровья. Восстановление — ${BLOCKER_COOLDOWN} с. В бою нажми 1 или левую кнопку мыши.`,
};
