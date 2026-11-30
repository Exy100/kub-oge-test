import { FORGE_GOLD } from '../catalog/blocker.js';
import { renderWorkOrder } from './work-order.js?v=2';

const questions=[
  {text:'Посмотри на один кубик: был 0, а теперь 1. Сколько битов в этом кубике?',answers:['Один бит','Два бита'],correct:0,
    retry:'У кубика изменилось значение. Сам кубик по-прежнему один.'},
  {text:'Один байт уже готов. Сколько битов понадобится для следующего?',answers:['Четыре бита','Восемь битов'],correct:1,
    retry:'Вспомни верстак. Каждому из восьми гнёзд нужен один бит.'},
];

export function talkToRobokuznets(dialog,state,pause){
  pause();
  const reward='Блокиратор ближнего боя и '+FORGE_GOLD+' золотых монет. Врата откроются, когда байты будут на месте и оба оранжевых бага пройдут диагностику.';
  function show(){
    const step=state.smithAnswers??0;
    const question=(step===0 || state.crafted>0)?questions[step]:null;
    const letter=step===0?'Я Робокузнец, хозяин кузницы. Бит может принимать одно из двух значений — 0 или 1. Вижу, ты заметил восемь гнёзд на верстаке. Вместе восемь битов составляют байт.':
      state.unlocked?'Слышишь гул у арки? Все четыре байта на месте. Блокиратор твой, а золото уже в кошельке.':
      state.cells.every(Boolean)?'Все четыре байта приняты. Осталось отладить оранжевых багов.':
      step===1 && !state.crafted?'Верно, это один бит! Теперь собери восемь битов, заполни гнёзда и запусти катушки. Возвращайся с первым байтом.':
      step===1?'Первый байт готов. Проверим, чему научила тебя кузница.':'Верно! Выложи четыре готовых байта на площадку у выходной арки.';
    renderWorkOrder(dialog,{heading:'Заказ кузнеца',sender:'Робокузнец',title:'Четыре байта для врат',letter:[letter],
      task:question?.text??('Установлено байтов у арки: '+state.cells.filter(Boolean).length+' из 4.'),
      memo:'Один байт — это восемь битов.',rewardTitle:'Награда за четыре байта',reward,action:'К верстаку'});
    if(!question)return;
    const task=dialog.querySelector('.work-order-task');
    const hint=document.createElement('p');hint.setAttribute('role','status');
    question.answers.forEach((answer,i)=>{
      const button=document.createElement('button');button.type='button';button.className='field-primary';button.textContent=answer;
      button.onclick=()=>{
        if(i!==question.correct){hint.textContent=question.retry;return}
        state.smithAnswers=step+1;show();
      };
      task.append(button);
    });
    task.append(hint);
  }
  show();dialog.showModal();
}
