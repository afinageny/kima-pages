import {elevations} from './drawings.mjs';
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function elevationPrintPages(project,roomId,layers,{offset=0,total=4}={}){
  const room=project.rooms.find(room=>room.id===roomId);
  if(!room)throw Error('Выберите помещение для печати развёрток');
  const variant=roomId==='1'?' · вариант '+(project.kitchenVariants?.active??'1'):'';
  return [...'ABCD'].map((wall,index)=>
    `<section class="elevation-print-page" data-print-room="${escape(roomId)}" data-print-wall="${wall}">`+
    `<h1>KIMA · ${escape(room.name+variant)} · стена ${'АБВГ'[index]}</h1>`+
    elevations(project,roomId,layers,null,{wall})+
    `<footer>Лист ${offset+index+1}/${total}</footer></section>`
  ).join('');
}

export function allElevationPrintPages(project,layers){
  const total=project.rooms.length*4;
  return project.rooms.map((room,index)=>elevationPrintPages(project,room.id,layers,{offset:index*4,total})).join('');
}
