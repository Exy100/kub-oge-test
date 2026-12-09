import {nodes,threats,bitesDisk} from './board-defense.js?v=13';
import {serviceTasks} from './board-service-tasks.js?v=2';
import {DRIVE_CAPACITY} from '../catalog/board-drive.js?v=4';

// Read the paused encounter. A remote HDD attacker is tracked at its own station.
export function inspectBoard(state){
  const active=threats.flatMap(([id,name,station])=>{
    const enemy=state.enemies.find(e=>e.id===id);
    return enemy?.hp>0?[{enemy,name,station}]:[];
  });
  const carriers=active.filter(({enemy})=>bitesDisk(enemy.id) && enemy.carrying);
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
    if(node.id==='disk' && carriers.length)report.note='Фрагмент можно вернуть. Перехвати: '+carriers.map(c=>c.name).join(', ')+'.';
    return report;
  });
  const hot=reports.find(r=>r.node.id==='gpu' && !state.broken && state.temperature>=100 && r.enemies.length);
  const carrier=carriers.sort((a,b)=>(a.enemy.chewUntil-a.enemy.clock)-(b.enemy.chewUntil-b.enemy.clock))[0];
  let priority,reason;
  if(hot){
    priority=hot;reason='Нагрев достиг '+Math.floor(state.temperature)+'%. Отключи майнера до предела 120%.';
  }else if(carrier){
    priority=reports.find(r=>r.node.id===carrier.station);
    reason=carrier.name+' пережёвывает фрагмент HDD. До проглатывания — '+Math.ceil(carrier.enemy.chewUntil-carrier.enemy.clock)+' с активного времени.';
  }else{
    priority=reports.find(r=>r.node.id==='disk' && !r.fixed && state.sectors && r.enemies.length)
      ??reports.find(r=>!r.fixed && !r.enemies.length)??reports.find(r=>!r.fixed);
    if(priority?.node.id==='disk' && priority.enemies.length)
      reason='У диска зловреды. Перехватывай тех, кто уносит сектор: до проглатывания его можно вернуть.';
    else if(priority?.enemies.length)
      reason='Ремонт блокируют: '+priority.enemies.map(e=>e.name).join(', ')+'.';
    else if(priority)
      reason=priority.progress===priority.total?'Цепочка собрана. Подойди к узлу для заключительной проверки.':'Узел свободен. Диагностику можно начать отсюда.';
  }
  return {reports,priority,reason,active:active.length};
}
