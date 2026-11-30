import { diagnostics } from './quests/forge-tasks.js';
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
  if (!bug || bug.hp !== 0 || bug.solved !== step || !task || choice !== task.answer) return false;
  bug.solved++;
  checkGate(state);
  return true;
}
export function forgeBrief(state) {
  const bytes = !state.cells.every(Boolean);
  const bugs = repairedBugs(state) < diagnostics.length;
  if (bytes && bugs) return 'Выложи четыре байта у арки и отладь двух оранжевых багов.';
  if (bytes) return 'Собери четыре байта и выложи их на площадку у арки.';
  if (bugs) return 'Победи оставшихся оранжевых багов и реши задачи на их панелях.';
  return 'Пройди через открытый портал на следующий остров.';
}

export function createForgeState() {
  return { bugs: diagnostics.map(newBug), smithAnswers: 0, rewardEarned: false, bits: 0, slots: Array(8).fill(false), bytes: 0, pendingBytes: 0, crafted: 0, cells: Array(4).fill(false), unlocked: false };
}
export function toggleBit(state, index) {
  if (!Number.isInteger(index) || index < 0 || index >= 8 || state.crafted >= 4) return false;
  if (state.slots[index]) { state.slots[index] = false; state.bits++; return true; }
  if (state.bits <= 0) return false;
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
