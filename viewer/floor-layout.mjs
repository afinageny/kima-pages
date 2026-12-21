import {bathroomDoor} from './bathroom.mjs';

export const hallOrigin = [1900, 470];
export const hallOutline = [
  [1887,445],[2338,445],[2338,0],[3237,0],[3237,445],[5727,445],
  [5727,1950],[4557,1950],[4557,2595],[2758,2595],[2758,1875],
  [2658,1875],[2658,2945],[1887,2945]
];
// Interior wall faces from the DAE section. Door gaps are closed only for the floor polygon.
export const livingOrigin = [2658,1950];
export const livingEntryReturn = {x:4557-livingOrigin[0], length:720};
export const livingOutline = [
  [2758,2670],[4557,2670],[4557,1950],[5727,1950],[5727,5995],
  [5487,5995],[5487,6545],[5727,6545],[5611,6852],[5401,7404],
  [5332,7585],[2658,7585],[2658,6545],[2777,6545],[2777,6005],[2758,6005]
];
export const balconyOrigin = [5432,6545];
export const balconyOutline = [
  [5827,6545],[8782,6545],[8782,7585],[8757,7685],[5681,7685],
  [5681,7585],[5432,7585],[5488,7437],[5698,6886]
];
export const apartmentWindows = [
  {id:'kitchen-window',name:'Окно кухни',room:'1',bounds:[497,5995,1708,6545],sillHeight:780,height:1220},
  {id:'living-window',name:'Окно гостиной',room:'6',bounds:[2761,7585,5332,7885],sillHeight:780,height:1350},
  {id:'children-window',name:'Окно спальни на балкон',room:'7',bounds:[6402,5995,7902,6545],sillHeight:780,height:1350},
  {id:'balcony-glazing',name:'Наружное остекление балкона',room:'9',bounds:[5681,7585,8757,7685],sillHeight:900,height:1350}
];

export function roomWindow(config,id) {
  if(id==='1')return {...config.furniture.window,y:config.room.length};
  if(id==='9')return null;
  const source=apartmentWindows.find(window=>window.room===id);
  if(!source)return null;
  const [left,bottom,right]=source.bounds;
  const origin=id==='6'?livingOrigin:[5803,445];
  return {x:left-origin[0],y:id==='6'?bottom-origin[1]:config.room.length,
    width:right-left,sillHeight:source.sillHeight,height:source.height};
}

export const apartmentDoors = [
  {id:'entry', name:'Вход в квартиру', bounds:[2338,0,3237,445]},
  {id:'bathroom', name:'Ванная · дверь открывается в прихожую', bounds:[1813,895,1887,1595]},
  {id:'toilet', name:'Туалет · дверь открывается в прихожую', bounds:[1813,2045,1887,2745]},
  {id:'kitchen', name:'Кухня · ориентировочно', bounds:[1887,2870,2658,2945]},
  {id:'storage-1', name:'Проём ниши 1', bounds:[2863,1875,3625,1950]},
  {id:'storage-2', name:'Проём ниши 2', bounds:[3705,1875,4483,1950]},
  {id:'living-room', name:'Гостиная · дверь открывается внутрь направо', bounds:[4747,1875,5647,1950], swing:{hinge:[5647,1950],width:900,direction:'north'}},
  {id:'children-room', name:'Спальня · дверь открывается внутрь направо', bounds:[5727,875,5803,1775], swing:{hinge:[5803,875],width:900}},
  {id:'balcony', name:'Выход на балкон · ориентировочно', bounds:[5401,6852,5698,7437], outline:[[5611,6852],[5698,6886],[5488,7437],[5401,7404]]}
];

export function mergeHall(project) {
  const hall = project.rooms?.find(room => room.id === '8');
  const storage = project.rooms?.filter(room => room.id === '4' || room.id === '5');
  if (!hall || !storage?.length) return project;
  const archived = hall.mergedStorage ?? [];
  hall.mergedStorage = [...archived, ...storage.filter(room => !archived.some(saved => saved.id === room.id))];
  project.rooms = project.rooms.filter(room => room.id !== '4' && room.id !== '5');
  return project;
}

export function balconyWindows() {
  return apartmentWindows.filter(window=>window.room==='7'||window.room==='9').map(window=>{
    const [left,bottom,right,top]=window.bounds;
    const outside=window.room==='9';
    return {...window,wall:outside?'B':'D',x:left-balconyOrigin[0],
      y:(outside?bottom:top)-balconyOrigin[1],width:right-left};
  });
}

export function roomDoors(config, id) {
  const {width, length} = config.room;
  if (id === '1') return [{wall:'D',start:0,width:config.furniture.door.width}];
  if (id === '2') return [{wall:'C',start:Math.max(0,(length-700)/2),width:Math.min(700,length),name:'Дверь открывается наружу, в прихожую'}];
  if (id === '3' && config.furniture.bathroom) {
    const door = bathroomDoor(config);
    return [{wall:'C',start:length-door.start-door.width,width:door.width,name:'Дверь открывается наружу, в прихожую'}];
  }
  if (id === '6') return [
    {wall:'D',start:Math.min(80,width-400),width:Math.min(900,width-80)},
    {wall:'C',start:80,width:Math.min(720,length-80), name:'Балкон · ориентировочно'}
  ];
  if (id === '7') return [{wall:'A',start:Math.min(430,length-400),width:Math.min(900,length-430),name:'Дверь открывается внутрь направо',swing:'in-right'}];
  return [];
}

export function doorPlanBounds(door, config) {
  const {width, length} = config.room;
  const {wall, start, width: span} = door;
  const thickness = 70;
  if (wall === 'A') return [-thickness/2,start,thickness/2,start+span];
  if (wall === 'B') return [start,length-thickness/2,start+span,length+thickness/2];
  if (wall === 'C') return [width-thickness/2,length-start-span,width+thickness/2,length-start];
  return [width-start-span,-thickness/2,width-start,thickness/2];
}
