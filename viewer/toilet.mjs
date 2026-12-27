import {measuredKitchenGas,seedKitchenLayout,seedGasCabinet} from '../scripts/render.mjs';
import {seedRoomFurniture,seedRoomConnections} from './room-furniture.mjs';
import {seedWater} from './plumbing.mjs';
import {seedBathroom} from './bathroom.mjs';
import {seedKitchenElectrical} from './kitchen-electrical.mjs';
import {apartmentDoors,hallOrigin,hallOutline,roomWindow} from './floor-layout.mjs';

function seedHallLight(hall) {
  // Main hall runs between the entrance-side wall and the room thresholds.
  const centerLine = (445 + 1875) / 2 - hallOrigin[1];
  if (hall.lighting.hallLightSeeded) {
    if (!hall.lighting.hallLightsAligned) {
      for (const fixture of hall.lighting.ceilingFixtures ?? []) {
        if (fixture.id === 'П-С1' || fixture.id === 'П-С2') fixture.y = centerLine;
      }
      hall.lighting.hallLightsAligned = true;
    }
    if (!hall.lighting.hallLightsCloser) {
      for (const fixture of hall.lighting.ceilingFixtures ?? []) {
        if (fixture.id === 'П-С1') fixture.x = 1100;
        if (fixture.id === 'П-С2') fixture.x = 2800;
      }
      hall.lighting.hallLightsCloser = true;
    }
    return;
  }
  const entry = apartmentDoors.find(door => door.id === 'entry');
  const switchX = hall.room.width - (entry.bounds[0] - 150 - hallOrigin[0]);
  if (!hall.points.some(point => point.id === 'П-В1')) {
    hall.points.push({
      id:'П-В1',type:'switch',keys:1,wall:'D',x:Math.max(0,switchX),
      heightKey:'switchHeight',socketId:'П-Р1',
      label:'Оба потолочных светильника прихожей',provisional:true
    });
  }
  hall.lighting.ceilingFixtures ??= [
    {id:'П-С1',x:1100,y:centerLine,fixture:'ceiling',label:'У входной двери'},
    {id:'П-С2',x:2800,y:centerLine,fixture:'ceiling',label:'Ближе к дверям комнат'}
  ];
  hall.lighting.hallLightSeeded = true;
  hall.lighting.hallLightsCloser = true;
  hall.lighting.hallLightsAligned = true;
}

function fitHallCabinetToCorner(hall) {
  const cabinet=hall.furniture.hallCabinet;
  if (cabinet.robotBay) return;
  const corner=Math.max(...hallOutline.map(([x])=>x))-hallOrigin[0];
  const delta=corner-hall.room.width;
  hall.room.width=corner;
  for (const point of hall.points) {
    if (point.wall==='D') point.x+=delta;
  }
  cabinet.benchWidth=850;
  cabinet.x=corner-cabinet.tallWidth-cabinet.benchWidth;
  cabinet.robotBay={height:450};

  const panel=hall.furniture.lowVoltagePanel;
  panel.centerX=cabinet.x+cabinet.benchWidth/2;
  const router=hall.points.find(point=>point.id==='П-Р2');
  if (router) router.x=corner-panel.centerX+120;
  if (!hall.points.some(point=>point.id==='П-Р3')) {
    hall.points.push({
      id:'П-Р3',wall:'D',x:Math.round(cabinet.tallWidth/4),
      heightKey:'lowerSocketHeight',count:2,
      label:'Двойная розетка в нише робота-пылесоса',provisional:true
    });
  }
}

function seedHallControls(project) {
  const hall = project.rooms.find(room => room.id === '8')?.model;
  if (!hall) return;
  seedHallLight(hall);
  const entrySwitch=hall.points.find(point=>point.id==='П-В1');
  if(entrySwitch)entrySwitch.indicator??='locator';
  hall.furniture.hallCabinet ??= {x:1800, depth:400, benchWidth:700, tallWidth:1000, height:2300};
  if (!hall.lighting.routerSocketSeeded) {
    const cabinet=hall.furniture.hallCabinet;
    const position=cabinet.x+cabinet.benchWidth+cabinet.tallWidth/2;
    if (!hall.points.some(point=>point.id==='П-Р2')) {
      hall.points.push({
        id:'П-Р2',wall:'D',x:Math.max(0,Math.min(hall.room.width,hall.room.width-position)),
        height:Math.min(cabinet.height+100,hall.room.height),count:1,
        label:'Роутер · над шкафом у входа',provisional:true
      });
    }
    hall.lighting.routerSocketSeeded=true;
  }
  if (hall.furniture.lowVoltagePanel?.location!=='above-hooks') {
    const cabinet=hall.furniture.hallCabinet;
    const centerX=cabinet.x+cabinet.benchWidth/2;
    const centerHeight=cabinet.height-175;
    hall.furniture.lowVoltagePanel={...hall.furniture.lowVoltagePanel,centerX,centerHeight,location:'above-hooks',width:400,height:300,depth:120};
    const socket=hall.points.find(point=>point.id==='П-Р2');
    if (socket) {
      socket.wall='D';
      socket.x=Math.max(0,Math.min(hall.room.width,hall.room.width-centerX+120));
      socket.height=centerHeight;
      socket.label='Роутер · розетка внутри слаботочного щитка';
    }
  }
  if (!hall.furniture.hallPanel) {
    const entry = apartmentDoors.find(door => door.id === 'entry');
    hall.furniture.hallPanel = {centerX:entry.bounds[2]+300-hallOrigin[0],centerHeight:1600,width:300,height:500};
    if (hall.furniture.hallCabinet.x===1750) hall.furniture.hallCabinet.x=1800;
  }
  if (!hall.furniture.hallPanel.measuredPosition) {
    const entry = apartmentDoors.find(door => door.id === 'entry');
    // Wall D is viewed from the room: its right edge has the smaller plan X.
    hall.furniture.hallPanel = {
      ...hall.furniture.hallPanel,
      centerX:entry.bounds[2]-hallOrigin[0]+400+300/2,
      centerHeight:1300+470/2,width:300,height:470,depth:103,
      bottomHeight:1300,cornerOffset:400,measuredPosition:true,
      model:'Systeme Electric EZ9E312S2FRUR',modules:36,
      productUrl:'https://spb.lemanapro.ru/product/shchit-raspredelitelnyy-vstraivaemyy-systeme-electric-shchrv-p-36-36-moduley-ip40-plastik-ez9e312s2frur-82465549/'
    };
  }
  hall.furniture.hallPanel.meterModel??='НАРТИС-И100-W112';
  fitHallCabinetToCorner(hall);
  if (entrySwitch?.wall === 'D') {
    const entry = apartmentDoors.find(door => door.id === 'entry');
    const oldX = hall.room.width - (entry.bounds[2] + 150 - hallOrigin[0]);
    if (entrySwitch.x === oldX) {
      entrySwitch.x = hall.room.width - (entry.bounds[0] - 150 - hallOrigin[0]);
    }
  }
  const bath = apartmentDoors.find(door => door.id === 'bathroom');
  const toilet = apartmentDoors.find(door => door.id === 'toilet');
  const midpoint = (bath.bounds[3] + toilet.bounds[1]) / 2 - hallOrigin[1];
  const center = Math.min(midpoint, hall.room.length - 60);
  hall.points = hall.points.filter(point => point.id !== 'СУ-Р');
  for (const point of hall.points) {
    if (point.socketId === 'СУ-Р') delete point.socketId;
  }
  if (hall.lighting.sanitaryControlsSeeded) {
    if (!hall.lighting.sanitaryControlsCentered) {
      const offsets = new Map([['СУ-В1',-60],['СУ-В2',60]]);
      for (const point of hall.points) {
        if (offsets.has(point.id)) {
          point.wall = 'A';
          point.x = center + offsets.get(point.id);
        }
      }
      hall.lighting.sanitaryControlsCentered = true;
    }
    return;
  }
  const points = [
    { id: 'СУ-В1', type: 'switch', keys: 1, wall: 'A', x: center - 60, heightKey: 'switchHeight', label: 'Свет ванной' },
    { id: 'СУ-В2', type: 'switch', keys: 1, wall: 'A', x: center + 60, heightKey: 'switchHeight', label: 'Свет туалета' }
  ];
  for (const point of points) {
    if (!hall.points.some(existing => existing.id === point.id)) {
      hall.points.push({ ...point, provisional: true });
    }
  }
  hall.lighting.sanitaryControlsSeeded = true;
  hall.lighting.sanitaryControlsCentered = true;
}

export function seedToilet(project) {
  project.defaults.switchDoorOffset??=150;
  seedHallControls(project);
  seedBathroom(project);
  seedWater(project);
  seedRoomFurniture(project);
  seedRoomConnections(project);
  const kitchen=project.rooms.find(room=>room.id==='1')?.model;
  if(kitchen){kitchen.gas=measuredKitchenGas(kitchen);seedKitchenLayout(kitchen);seedGasCabinet(kitchen);}
  for(const variant of Object.values(project.kitchenVariants?.models??{}))seedKitchenLayout(variant);
  seedKitchenElectrical(project);
  const window=kitchen?.furniture.window;
  if(window?.x===450&&window.width===1350){
    window.x=120;
    window.width=1211;
    if(window.sillHeight===850)window.sillHeight=780;
  }
  for (const room of project.rooms.filter(room=>room.id==='6'||room.id==='7')) {
    if (!Object.hasOwn(room.model.lighting,'chandelier')) {
      room.model.lighting.chandelier={anchor:'center',fixture:'chandelier'};
    }
  }
  const living=project.rooms.find(room=>room.id==='6')?.model;
  if(living&&!living.lighting.entrySwitchSeeded){
     if(!living.points.some(point=>point.id==='Г-В1')){
      living.points.push({
        id:'Г-В1',wall:'A',segment:'living-entry-return',x:150,
        type:'switch',keys:2,heightKey:'switchHeight',socketId:'Г-Р1',
        label:'Люстра гостиной · двухклавишный выключатель',provisional:true
      });
    }
    if(living.lighting.chandelier){
      living.lighting.chandelier.groups=2;
      living.lighting.chandelier.switchId='Г-В1';
    }
    living.lighting.entrySwitchSeeded=true;
  }
  if(living&&living.lighting.entrySwitchReturnOffset!==150){
    for(const point of living.points){
      if(point.id==='Г-В1'||point.id==='Г-Р1'){
        Object.assign(point,{wall:'A',segment:'living-entry-return',x:150});
      }
    }
    living.lighting.entrySwitchReturnOffset=150;
  }
  const child=project.rooms.find(room=>room.id==='7')?.model;
  if(child&&!child.lighting.revealSocketsSeeded){
    const window=roomWindow(child,'7');
    for(const [id,x,label] of [['Д-Р2',window.x,'Розетка в левом откосе спальни'],['Д-Р3',window.x+window.width,'Розетка в правом откосе спальни']]){
      if(!child.points.some(point=>point.id===id)){
        child.points.push({id,wall:'B',x:Math.min(x,child.room.width),heightKey:'revealSocketHeight',count:1,label,provisional:true});
      }
    }
    child.lighting.revealSocketsSeeded=true;
  }
  for(const point of child?.points??[]){
    if(point.id==='Д-В1'&&point.label==='Люстра детской · два ряда')point.label='Люстра спальни · два ряда';
  }
  if(child&&!child.lighting.entrySwitchSeeded){
    if(!child.points.some(point=>point.id==='Д-В1')){
      child.points.push({id:'Д-В1',wall:'A',x:Math.min(1480,child.room.length),type:'switch',keys:2,
        heightKey:'switchHeight',socketId:'Д-Р1',label:'Люстра спальни · два ряда',provisional:true});
    }
    if(child.lighting.chandelier){
      child.lighting.chandelier.groups=2;
      child.lighting.chandelier.switchId='Д-В1';
    }
    child.lighting.entrySwitchSeeded=true;
  }
  const model = project.rooms.find(room => room.id === '2')?.model;
  if (!model) return project;
  if (!Object.hasOwn(model.lighting, 'chandelier')) {
    model.lighting.chandelier = { anchor: 'center', fixture: 'ceiling' };
  }
  const alreadyFurnished = Boolean(model.furniture.toilet);
  model.furniture.toilet ??= { depth: 200, height: 1100, boilerWidth: 300, boilerBottom: 1550, boilerHeight: 650 };
  const toilet = model.furniture.toilet;
  if (!toilet.services) {
    toilet.boilerWidth = 300;
    toilet.services = { drainDiameter: 110, drainAxisOffset: 150, waterDiameter: 32, waterWallClearance: 10 };
  }
  const oldLabel = 'Защита от протечек · накладная розетка за дверцами';
  const oldPositions = [0.25, 0.75].map(fraction => Math.round(model.room.length * fraction));
  const oldPoints = oldPositions.map((x, index) => model.points.find(point =>
    point.id === 'Т-Р' + (index + 1) && point.label === oldLabel &&
    point.wall === 'A' && point.x === x && point.height === 1300 &&
    point.count === 1 && point.mount === 'surface' && point.provisional
  ));
  const hasBlock = model.points.some(point => point.id === 'Т-Р1' && point.count === 3);
  if (hasBlock || (alreadyFurnished && !oldPoints.every(Boolean))) return project;
  if (oldPoints.every(Boolean)) {
    model.points = model.points.filter(point => !oldPoints.includes(point));
  }
  model.points.push({
    id: 'Т-Р1', wall: 'A', x: oldPositions[0], height: 1300,
    count: 3, mount: 'surface', provisional: true,
    label: 'Накладной блок · бойлер и две розетки защиты от протечек'
  });
  return project;
}

export function toiletPipes(config) {
  const service = config.furniture.toilet?.services;
  if (!service) return [];
  const { length } = config.room;
  const radius = service.waterDiameter / 2;
  const offset = radius + service.waterWallClearance;
  return [
    { name: 'Фановая труба Ø110', x: service.drainAxisOffset, y: length / 2, diameter: service.drainDiameter, color: '#68747b' },
    { name: 'Холодная вода Ø32', x: offset, y: length - offset, diameter: service.waterDiameter, color: '#3476b5' },
    { name: 'Горячая вода Ø32', x: offset, y: length - offset - service.waterDiameter - 14, diameter: service.waterDiameter, color: '#b84f46' }
  ];
}

export function toiletFurniture(config) {
  const { depth, height, boilerWidth, boilerBottom, boilerHeight } = config.furniture.toilet;
  const { length, height: roomHeight } = config.room;
  const center = length / 2;
  return [
    { id: 'toilet-installation', name: 'Инсталляция', kind: 'installation', x: 0, y: 0, z: 0, w: depth, d: length, h: height, color: '#dce2d6' },
    { id: 'toilet-bowl', name: 'Унитаз', kind: 'bowl', x: depth, y: center - 175, z: 0, w: 520, d: 350, h: 420, color: '#f0f2ed' },
    { id: 'toilet-washbasin', name: 'Малый умывальник', kind: 'sink', wall: 'B', x: Math.max(0,config.room.width-555), y: length-225, z: 760, w: 340, d: 225, h: 90, color: '#e7eef0' },
    { id: 'toilet-bidet-shower', name: 'Гигиенический душ', kind: 'bidet-shower', wall: 'D', x: depth+140, y: 0, z: 650, w: 70, d: 65, h: 170, color: '#a6bec4' },
    { id: 'toilet-boiler', name: 'Бойлер', kind: 'boiler', x: 0, y: Math.max(0, center - 75 - boilerWidth), z: boilerBottom, w: 180, d: boilerWidth, h: boilerHeight, color: '#cbdde3' },
    { id: 'toilet-manifold', name: 'Коллекторная группа*', kind: 'manifold', x: 0, y: center + 80, z: 1450, w: 120, d: Math.max(0, center - 180), h: 470, color: '#ded8ed' },
    { id: 'toilet-doors', name: 'Дверцы техниши', kind: 'service-doors', x: depth, y: 0, z: height, w: 18, d: length, h: Math.max(0, roomHeight - height), color: '#dce2d6' }
  ];
}
