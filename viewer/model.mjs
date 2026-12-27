import {roomFurniture} from './room-furniture.mjs';
import {mergeHall,livingEntryReturn,roomWindow} from './floor-layout.mjs';
import {hallFurniture} from './hall-furniture.mjs';
import {resolvedPoints,validate,measuredKitchenGas,kitchenModules,gasCabinet,upperKitchenCabinets} from '../scripts/render.mjs';
import {bathroomFurniture} from './bathroom.mjs';
import {seedToilet,toiletFurniture} from './toilet.mjs';
export const roomCatalog = [
  {id:'8',name:'Прихожая',width:3700,length:1430,region:[1900,470,5600,1900]},
  {id:'3',name:'Ванная',width:1500,length:1450,region:[377,500,1880,1990]},
  {id:'2',name:'Туалет',width:1500,length:900,region:[377,2040,1880,2930]},
  {id:'1',name:'Кухня',width:2280,length:3050,region:[377,2930,2657,6540]},
  {id:'6',name:'Гостиная',width:2980,length:6000,region:[2750,2750,5730,7885]},
  {id:'9',name:'Балкон',width:3350,length:1140,region:[5432,6545,8782,7685]},
  {id:'7',name:'Спальня',width:2960,length:5550,region:[5810,470,8770,6020]}
];
export function roomNumber(id) {
  return roomCatalog.findIndex(room=>room.id===id)+1;
}
function newRoom(room, defaults, kitchen) {
  return {
    ...room, approximate:room.id!=='1',
    model:room.id==='1'?kitchen:{
      units:'mm',defaults:{...defaults},
      room:{width:room.width,length:room.length,height:2500},
      points:[],furniture:{modules:[]},lighting:{}
    }
  };
}
export function restoreProjectRooms(project) {
  mergeHall(project);
  if (!Array.isArray(project.rooms)) return project;
  const balcony=roomCatalog.find(room=>room.id==='9');
  if (project.rooms.some(room=>room.id==='7') && !project.rooms.some(room=>room.id==='9')) {
    project.rooms.push(newRoom(balcony,project.defaults));
  }
  const bedroom=project.rooms.find(room=>room.id==='7');
  if(bedroom?.name==='Детская')bedroom.name='Спальня';
  const existingBalcony=project.rooms.find(room=>room.id==='9');
  if(existingBalcony?.model.room.width===2980){
    existingBalcony.model.room.width=balcony.width;
    existingBalcony.region=[...balcony.region];
  }
  project.rooms.sort((a,b)=>roomNumber(a.id)-roomNumber(b.id));
  return project;
}
export function createProject(kitchen) {
  return seedToilet({
    version:1,name:'KIMA · Квартира',defaults:{...kitchen.defaults},
    rooms:roomCatalog.map(room=>newRoom(room,kitchen.defaults,kitchen))
  });
}
export function config(project,id){const r=project.rooms.find(r=>r.id===id);return {...r.model,roomId:id,defaults:project.defaults};}
export function validateProject(p){
  if(p.version!==1||!p.defaults||!Array.isArray(p.rooms)||p.rooms.length===0)throw Error('Нужен проект KIMA версии 1');
  const ids=new Set();for(const r of p.rooms){if(ids.has(r.id)||!roomCatalog.some(x=>x.id===r.id))throw Error('Неверный или повторяющийся ID помещения');ids.add(r.id);const c=config(p,r.id);for(const key of ['width','length','height'])if(!Number.isFinite(c.room[key])||c.room[key]<500||c.room[key]>20000)throw Error('Проверьте размеры помещения');validate(c);for(const m of c.furniture.modules)if(!Number.isFinite(m.width)||m.width<100)throw Error('Неверная ширина мебели');for(const pt of c.points)if(pt.count!==undefined&&(!Number.isInteger(pt.count)||pt.count<1||pt.count>6))throw Error('Число розеток должно быть от 1 до 6'); }
  for(const r of p.rooms){
    if(typeof r.name!=='string'||!Array.isArray(r.region)||r.region.length!==4||!r.region.every(Number.isFinite))throw Error('Проверьте название и область помещения');
    if(r.id==='1'){
      const gas=measuredKitchenGas(config(p,r.id));
      const c=config(p,r.id),f=c.furniture;
      for(const v of [f.counterHeight,f.tableHeight,f.table.x,f.table.width,f.window.x,f.window.width,f.window.sillHeight,f.window.height,f.door.width,f.door.height,gas.x,gas.meterHeight,gas.meterDiameter,gas.meterDepth,gas.meterCenterX,gas.cabinetX,gas.cabinetWidth,c.lighting.chandelier.x,c.lighting.chandelier.y])if(!Number.isFinite(v)||v<0)throw Error('Неверные параметры кухни');
      if(f.table.width<400||f.table.x+f.table.width>c.room.length)throw Error('Стол выходит за пределы комнаты');
      if(f.window.x+f.window.width>c.room.width||f.window.sillHeight+f.window.height>c.room.height)throw Error('Окно выходит за пределы стены');
      if(f.door.width>c.room.width||f.door.height>c.room.height)throw Error('Дверь выходит за пределы стены');
    }
  }
}
export function pointsFor(project,id) {
  const points=resolvedPoints(config(project,id));
  const byId=new Map(points.map(point=>[point.id,point]));
  return points.map(point=>{
    const block=byId.get(point.groupWith);
    if(point.type!=='ethernet'||!block)return point;
    const {wall,x,height,depthOffset}=block;
    return {...point,wall,x,height,depthOffset};
  });
}

export function pointGroups(points) {
  const partners=new Map();
  const ids=new Set(points.map(point=>point.id));
  for(const point of points){
    if(point.type==='ethernet'&&ids.has(point.groupWith))partners.set(point.groupWith,point);
  }
  const grouped=new Set([...partners.values()].map(point=>point.id));
  return points.filter(point=>!grouped.has(point.id)).map(point=>({...point,network:partners.get(point.id)}));
}

export function outletCount(point) {
  return !point.type||point.type==='socket' ? point.count??1 : 1;
}
export function worldPoint(p,c){if(p.segment==='living-entry-return')return [livingEntryReturn.x,p.x,p.height];const {width:w,length:l}=c.room;return p.wall==='A'?[p.depthOffset??0,p.x,p.height]:p.wall==='B'?[p.x,(c.roomId==='6'?roomWindow(c,'6').y:l)-(p.depthOffset??0),p.height]:p.wall==='C'?[w-(p.depthOffset??0),l-p.x,p.height]:[w-p.x,0,p.height];}
export function ceilingLight(config) {
  const light = config.lighting.chandelier;
  if (light?.anchor === 'center') {
    return { ...light, x: config.room.width / 2, y: config.room.length / 2 };
  }
  return light;
}
// Box primitives are shared by top view, wall elevations and 3D.
function roomFurnishings(c){
  if(c.furniture.roomLayout)return roomFurniture(c);
  if(c.furniture.hallCabinet)return hallFurniture(c);
  if(c.furniture.toilet)return toiletFurniture(c);
  if(c.furniture.bathroom)return bathroomFurniture(c);
  if(!c.furniture.modules.length)return [];
  const o=[],add=(id,name,x,y,z,w,d,h,color,kind='cabinet')=>o.push({id,name,x,y,z,w,d,h,color,kind});
  let y=0;for(const [i,m]of c.furniture.modules.entries()){
    const fridge=m.kind==='fridge';
    const setback=m.kind==='drawers'&&y<=c.gas.x&&c.gas.x<y+m.width?100:0;
    add('module-'+i,m.label,setback,y,0,fridge?680:600-setback,m.width,fridge?2000:c.furniture.counterHeight,fridge?'#ced8dd':m.kind==='cooker'?'#bfc9ce':'#ced8c2',m.kind);
    if(setback)o.at(-1).wall='A';
    y+=m.width;
  }
  const fridge=c.furniture.standaloneFridge;
  if(fridge)o.push({id:'standalone-fridge',name:'Холодильник · вариант 2',kind:'fridge',wall:'C',
    x:c.room.width-fridge.width,y:c.room.length-fridge.windowGap-fridge.depth,z:0,w:fridge.width,d:fridge.depth,h:fridge.height,color:'#ced8dd',front:'A'});
  const entryFridge=c.furniture.entryFridge;
  if(entryFridge){
    const fridgeX=c.room.width-c.furniture.door.width-entryFridge.width;
    o.push({id:'entry-fridge',name:'Холодильник у входа',kind:'fridge',wall:'D',
      x:fridgeX,y:0,z:0,w:entryFridge.width,d:entryFridge.depth,h:entryFridge.height,color:'#ced8dd',front:'B'});
    if(fridgeX>600)o.push({id:'entry-counter-return',name:'Столешница рядом с мойкой',kind:'cabinet',wall:'D',
      x:600,y:0,z:0,w:fridgeX-600,d:600,h:c.furniture.counterHeight,color:'#ced8c2'});
  }
  for(const [i,upper] of upperKitchenCabinets(c).entries())
    add('upper-'+i,'Верхний шкаф',0,upper.x,upper.bottom,upper.depth,upper.width,upper.height,'#dce3d2');
  const cabinet=gasCabinet(c);
  if(cabinet)add('gas-cabinet','Шкаф газового узла · эскиз',0,cabinet.x,cabinet.bottom,cabinet.depth,cabinet.width,cabinet.height,'#e7dbb7','gas-cabinet');
  const cooker=kitchenModules(c).find(module=>module.kind==='cooker');
  if(cooker)add('hood','Вытяжка',0,cooker.start,1700,500,cooker.width,100,'#a9b9be','appliance');
  const t=c.furniture.table,w=c.room.width,l=c.room.length;
  add('table','Обеденный стол',w-700,l-t.x-t.width,0,700,t.width,c.furniture.tableHeight,'#c6ab82','table');
  for(const [i,q]of [[w-1100,l-t.x-t.width+100],[w-1100,l-t.x-500],[w-550,l-t.x-t.width-400],[w-550,l-t.x]].entries())add('chair-'+i,'Стул',q[0],q[1],0,400,400,450,'#d8d8cd','chair');
  return o;
}
export function furnitureFor(c) {
  const furniture=roomFurnishings(c);
  if(!['1','6','7'].includes(c.roomId))return furniture;
  const window=roomWindow(c,c.roomId);
  const width=Math.round(window.width*.72);
  const radiator={id:'radiator',name:'Батарея · размер условный',kind:'radiator',wall:'B',
    x:window.x+(window.width-width)/2,y:window.y-145,z:100,w:width,d:125,h:500,color:'#b9c4c8'};
  return [radiator,...furniture];
}

export function addPoint(project,id,type='socket'){
  const c=config(project,id),room=project.rooms.find(r=>r.id===id),used=new Set(project.rooms.flatMap(r=>pointsFor(project,r.id).map(p=>p.id)));
  let n=1;while(used.has((type==='switch'?'В':'Р')+n))n++;
  const p={id:(type==='switch'?'В':'Р')+n,type,wall:'A',x:Math.min(500,c.room.length),heightKey:type==='switch'?'switchHeight':'lowerSocketHeight',label:type==='switch'?'Выключатель':'Розетка',count:1};
  if(type==='switch'){p.keys=2;p.socketId=`${p.id}-Р`;}
  room.model.points.push(p);return p.id;
}
