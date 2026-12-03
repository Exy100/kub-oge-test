import { diagnostics } from './quests/forge-tasks.js?v=3';
import { orangeBug } from './catalog/bugs.js';

function newBug() {
  return { hp: orangeBug.maxHp, hits: 0, solved: 0, stoppedAt: null };
}
export function repairedBugs(state) {
  return state.bugs.filter((bug, i) => bug.solved === diagnostics[i].tasks.length).length;
}
function checkGate(state) {
  state.unlocked = state.cells.every(Boolean) && repairedBugs(state) === diagnostics.length;
}
export function answerBug(state, index, step, choice) {
  const bug = state.bugs[index];
  const task = diagnostics[index]?.tasks[step];
  if (!bug || bug.hp !== 0 || bug.solved !== step || !task) return false;
  if(task.kind==='calculation'){
    if(!Array.isArray(choice) || choice.length!==task.fields.length ||
      !task.fields.every((field,i)=>choice[i]===field[2]))return false;
  }else if(choice!==task.answer)return false;
  bug.solved++;
  checkGate(state);
  return true;
}
export function forgeBrief(state) {
  if (state.unlocked) return 'Пройди через открытый портал на Метеоритную поляну.';
  if (state.cells.every(Boolean)) {
    const pending=diagnostics.filter((bank,i)=>state.bugs[i].solved<bank.tasks.length);
    return 'Верни в строй контроллеры: '+pending.map(bank=>bank.name).join(' и ')+'.';
  }
  if (state.pendingBytes) return 'Забери готовый байт с подставки справа от станка.';
  if (state.bytes) return 'Установи байт на свободную ячейку у арки.';
  if (!state.metSmith && !state.smithAnswers && !state.crafted && !repairedBugs(state)) return 'Поговори с Робокузнецом у верстака.';
  if (state.slots.every(Boolean)) return 'Запусти катушки зелёной кнопкой на станке.';
  if (repairedBugs(state)===diagnostics.length && !state.crafted) return 'Контроллеры исправны. Собери четыре байта и выложи их на площадку у арки.';
  return state.bits ? 'Вставь собранные биты в свободные гнёзда станка.' : 'Собери биты для следующего байта. В каждом байте восемь битов.';
}

export function createForgeState() {
  return { bugs: diagnostics.map(newBug), metSmith:false, sawZero:false, smithAnswers: 0, rewardEarned: false, bits: 0, bitDigits:[], slotDigits:Array(8).fill(0), slots: Array(8).fill(false), bytes: 0, pendingBytes: 0, crafted: 0, cells: Array(4).fill(false), unlocked: false };
}
export function toggleBit(state, index) {
  if (!Number.isInteger(index) || index < 0 || index >= 8 || state.crafted >= 4) return false;
  state.slotDigits ??= Array.from({length:8},(_,i)=>i%2);
  state.bitDigits ??= [];
  if (state.slots[index]) {
    state.bitDigits.push(state.slotDigits[index]);
    state.slots[index] = false; state.bits++; return true;
  }
  if (state.bits <= 0) return false;
  state.slotDigits[index]=state.bitDigits.pop() ?? index%2;
  state.bits--; state.slots[index] = true; return true;
}
export function craftByte(state) {
  if (state.crafted >= 4 || !state.slots.every(Boolean)) return false;
  state.slots.fill(false); state.pendingBytes++; state.crafted++; return true;
}
export function collectByte(state) {
  if(state.pendingBytes<=0)return false;
  state.pendingBytes--;state.bytes++;return true;
}
export function insertByte(state, index) {
  if (!Number.isInteger(index) || index < 0 || index >= 4 || state.cells[index] || state.bytes <= 0) return false;
  state.bytes--; state.cells[index] = true;
  if (state.cells.every(Boolean)) state.rewardEarned = true;
  checkGate(state);
  return true;
}
export function bitValue(second, seed = 0) { return (Math.floor(second) + seed) % 2; }
