import { memoryReference } from './memory-reference.js';
import { diagnostics } from './forge-tasks.js?v=3';
import { FORGE_GOLD } from '../catalog/blocker.js';
import { forgeBrief } from '../forge-state.js?v=10';
import { renderWorkOrder } from './work-order.js?v=2';

const questions=[
  {text:'В гнезде лежит бит. Если поменять 0 на 1, сколько гнёзд будет занято этим битом?',answers:['Одно гнездо','Два гнезда'],correct:0,
    retry:'Изменилось значение. Бит по-прежнему занимает одно гнездо.'},
  {text:'Первый байт готов. Сколько битов поместится в двух байтах?',answers:['Восемь битов','Шестнадцать битов'],correct:1,
    retry:'На один байт приходится восемь ячеек. Сложи две восьмёрки.'},
];

export function talkToRobokuznets(dialog,state,pause,changed){
  pause();
  state.metSmith=true;
  changed();
  let review=false;
  let reviewStep=0;
  function show(){
    const step=review?reviewStep:state.smithAnswers;
    const delivered=state.cells.filter(Boolean).length;
    const finished=state.unlocked || delivered===4;
    const lessonReady=review || (!finished && (step===0 || state.crafted>0));
    const question=lessonReady ? questions[step] : null;
    const fixed=state.bugs.flatMap((bug,i)=>bug.solved===diagnostics[i].tasks.length?[diagnostics[i].name]:[]);
    const letter=[];
    if(state.unlocked)letter.push('Спасибо, мастер! Счётчик проверил объём команды, Архивариус сохранил прошивку. Путь на Метеоритную поляну открыт.');
    else if(finished)letter.push('Все четыре байта на месте. Блокиратор твой! Открой снаряжение и выбери «Бой» → «Оружие». '+forgeBrief(state));
    else {
      letter.push('Врата потеряли четыре байта команды открытия. Счётчик проверяет её объём, Архивариус хранит прошивку. Сбойных жуков можно остановить и открыть сервисную панель клавишей E.');
      if(fixed.length)letter.push('Уже исправны: '+fixed.join(' и ')+'.');
      if(state.crafted)letter.push('Уже выковано байтов: '+state.crafted+'. '+forgeBrief(state));
      else if(state.bits || state.slots.some(Boolean))letter.push('В сумке битов: '+state.bits+'. На станке занято гнёзд: '+state.slots.filter(Boolean).length+' из 8.');
      else letter.push('Начнём с одного байта. Подбери восемь кубиков и заполни ими гнёзда станка.');
    }
    renderWorkOrder(dialog,{heading:'Заказ кузнеца',sender:'Робокузнец',title:'Четыре байта для врат',letter,
      task:question?.text??forgeBrief(state),memo:'И 0, и 1 занимают один бит. Восемь битов образуют байт.',
      rewardTitle:finished?'Получено':'За четыре установленных байта',reward:'Блокиратор и '+FORGE_GOLD+' золотых монет.',
      action:state.unlocked?'К открытым вратам':finished?'К контроллерам':'В кузницу'});
    const handbook=document.createElement('details');
    handbook.className='smith-handbook';
    handbook.innerHTML='<summary>Справочник устройства памяти</summary>'+memoryReference(true);
    dialog.querySelector('.work-order-memo').append(handbook);
    const task=dialog.querySelector('.work-order-task');
    if(!question){
      if(finished){
        const repeat=document.createElement('button');repeat.textContent='Повторить про биты';repeat.className='field-primary';
        repeat.onclick=()=>{review=true;reviewStep=0;show()};task.append(repeat);
      }
      return;
    }
    const hint=document.createElement('p');hint.setAttribute('role','status');
    question.answers.forEach((answer,i)=>{
      const button=document.createElement('button');button.type='button';button.className='field-primary';button.textContent=answer;
      button.onclick=()=>{
        if(i!==question.correct){hint.textContent=question.retry;return}
        if(review){reviewStep++;if(reviewStep===questions.length)review=false}
        else {state.smithAnswers=step+1;changed()}
        show();
      };
      task.append(button);
    });
    task.append(hint);
  }
  show();dialog.showModal();
}
