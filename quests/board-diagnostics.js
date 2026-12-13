import {drillProgress,DRILL_SECONDS,nodes,threats,bitesDisk,eatsCpu,fragmentAge,dropAge,LOWER_SECONDS,secondsToDestruction} from './board-defense.js?v=29';
import {serviceTasks} from './board-service-tasks.js?v=2';
import {DRIVE_CAPACITY} from '../catalog/board-drive.js?v=4';

export function borerHint(e){
  if(!e?.hp)return '';
  const secondsLeft=seconds=>Math.max(1,Math.ceil(seconds-1e-8))+' с';
  const progress=drillProgress(e);
  if(progress!=null)return 'Прерви бурение одним ударом · '+secondsLeft((1-progress)*DRILL_SECONDS);
  if(e.carrying)return 'Ударь Бурильщика, чтобы вернуть блок · '+secondsLeft(secondsToDestruction(e));
  return '';
}

// Read the paused encounter. A remote HDD attacker is tracked at its own station.
export function inspectBoard(state){
  const active=threats.flatMap(([id,name,station])=>{
    const enemy=state.enemies.find(e=>e.id===id);
    return enemy?.hp>0?[{enemy,name,station}]:[];
  });
  const carriers=active.filter(({enemy})=>enemy.carrying && (bitesDisk(enemy.id)||eatsCpu(enemy.id)))
    .map(entry=>({...entry,seconds:secondsToDestruction(entry.enemy)}));
  const readings={
    disk:state.sectors+'/'+DRIVE_CAPACITY+' секторов',
    cpu:state.cpuChips+'/8 блоков ядер',
    ram:'Банки памяти '+state.ramBanks+'/3',
    gpu:state.broken?'Карта разрушена':Math.floor(state.temperature)+'% нагрева',
  };
  const reports=nodes.map(node=>{
    const enemies=active.filter(e=>e.station===node.id);
    const fixed=state.fixed.includes(node.id);
    const total=serviceTasks[node.id].cards.length,progress=state.traces[node.id]??0;
    const status=fixed?'Исправен':enemies.length?'Под атакой':progress===total?'К проверке':progress?'Диагностика начата':'Готов к диагностике';
    const report={node,enemies,fixed,total,progress,status,reading:readings[node.id]??''};
    const thieves=carriers.filter(({enemy})=>node.id===(eatsCpu(enemy.id)?'cpu':'disk'));
    if(thieves.length)report.note='Детали ещё можно вернуть. Похитители — '+thieves.map(c=>c.name).join(', ')+'.';
    if(node.id==='cpu' && !fixed){
      const hint=borerHint(enemies.find(({enemy})=>enemy.id==='cpu-borer')?.enemy);
      const repair=state.cpuChips+thieves.length<8?'После боя диагностика восстановит даже разбитые блоки.':'';
      const guard=enemies.some(({enemy})=>enemy.id==='cpu-guard')
        ?'Страж Anti-AV защищает зловредов от Антивируса. Выйди из красного сектора до разряда.':'';
      const note=[report.note,guard,hint && hint+'.',repair].filter(Boolean).join(' ');
      if(note)report.note=note;
    }
    return report;
  });
  const hot=reports.find(r=>r.node.id==='gpu' && !state.broken && state.temperature>=100 && r.enemies.length);
  const carrier=carriers.sort((a,b)=>a.seconds-b.seconds)[0];
  let priority,reason;
  if(hot){
    priority=hot;reason='Нагрев достиг '+Math.floor(state.temperature)+'%. Отключи майнера до предела 120%.';
  }else if(carrier){
    priority=reports.find(r=>r.node.id===carrier.station);
    const e=carrier.enemy,detail=eatsCpu(e.id)?'блок CPU':'фрагмент HDD';
    const action=fragmentAge(e)<dropAge(e.id)+LOWER_SECONDS?' уносит ':' разбивает ';
    reason=carrier.name+action+detail+'. На перехват осталось '+Math.ceil(carrier.seconds)+' с.';
  }else{
    priority=reports.find(r=>r.node.id==='disk' && !r.fixed && state.sectors && r.enemies.length)
      ??reports.find(r=>!r.fixed && !r.enemies.length)??reports.find(r=>!r.fixed);
    if(priority?.node.id==='disk' && priority.enemies.length)
      reason='Перехвати похитителя, пока он не разбил сектор диска.';
    else if(priority?.enemies.length)
      reason='Ремонт блокируют: '+priority.enemies.map(e=>e.name).join(', ')+'.';
    else if(priority)
      reason=priority.progress===priority.total?'Цепочка собрана. Подойди к узлу для заключительной проверки.':'Узел свободен. Диагностику можно начать отсюда.';
  }
  return {reports,priority,reason,active:active.length};
}
