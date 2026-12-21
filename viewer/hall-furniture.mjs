import {apartmentDoors,hallOrigin} from './floor-layout.mjs';

function storageWardrobe() {
  const openings = apartmentDoors.filter(door => door.id.startsWith('storage-'));
  const [originX,originY] = hallOrigin;
  const parts = [];
  for (const [index,door] of openings.entries()) {
    const [left,bottom,right,top] = door.bounds;
    const levels = index === 0 ? [0,340,680,1020,1360,1700,2080] : [0,510,1020,1440,1760,2080];
    for (const [shelf,height] of levels.entries()) {
      parts.push({
        id:'niche-shelf-'+index+'-'+shelf,name:shelf===0?'Полки, секция '+(index+1):'',
        kind:'shelf',wall:'B',x:left-originX,y:top-originY,z:height,
        w:right-left,d:600,h:22,color:'#d1b491'
      });
    }
  }
  const left = openings[0].bounds[0];
  const right = openings[1].bounds[2];
  const doorWidth = (right-left)/2;
  for (const index of [0,1]) {
    parts.push({
      id:'niche-mirror-'+index,name:'Зеркальная дверь',kind:'mirror-door',wall:'B',
      x:left-originX+index*doorWidth,y:openings[0].bounds[1]-originY-24+index*4,z:20,
      w:doorWidth-2,d:18,h:2080,color:'#b9d5df'
    });
  }
  return parts;
}

export function hallFurniture(config) {
  const { x, depth, benchWidth, tallWidth, height, robotBay } = config.furniture.hallCabinet;
  const tallX = x + benchWidth;
  const half = tallWidth / 2;
  const parts = [];
  function add(id, name, left, front, z, width, partDepth, partHeight, color) {
    parts.push({ id, name, kind:'cabinet', wall:'D', x:left, y:front, z,
      w:width, d:partDepth, h:partHeight, color });
  }
  add('hall-bench','Скамья и обувница',x,0,0,benchWidth,depth,440,'#eae8df');
  add('hall-seat','Сиденье',x,0,440,benchWidth,depth,35,'#625a50');
  add('hall-back','Панель ниши',x,0,475,benchWidth,25,height-825,'#bd986e');
  for (const [index, fraction] of [0.16,0.39,0.62,0.85].entries()) {
    add('hall-hook-'+index,'Крючок',x+benchWidth*fraction-12,25,1550,24,35,45,'#5b564e');
  }
  add('hall-upper','Антресоль',x,0,height-350,benchWidth,depth,350,'#eae8df');
  add('hall-tall-1','Закрытый шкаф',tallX,0,0,half-2,depth,height-350,'#eae8df');
  const nicheHeight=robotBay?.height??0;
  add('hall-tall-2','',tallX+half+2,0,nicheHeight,half-2,depth,height-350-nicheHeight,'#eae8df');
  if (robotBay) {
    const sideWidth=18;
    const robotSize=Math.min(340,depth-20,half-40);
    add('hall-robot-side','',tallX+tallWidth-sideWidth,0,0,sideWidth,depth,nicheHeight,'#eae8df');
    parts.push({id:'hall-robot',name:'Робот-пылесос',kind:'robot',wall:'D',
      x:tallX+half+(half-robotSize)/2,y:(depth-robotSize)/2,z:0,
      w:robotSize,d:robotSize,h:95,color:'#a7aaa7'});
  }
  const lowVoltage=config.furniture.lowVoltagePanel;
  add('hall-tall-upper','Антресоль',tallX,0,height-350,tallWidth,depth,350,'#eae8df');
  if (lowVoltage) {
    const upper=parts.find(part=>part.id==='hall-upper');
    upper.opacity=.32;
    const left=lowVoltage.centerX-lowVoltage.width/2;
    parts.push({id:'hall-low-voltage',name:'Слаботочный щиток',kind:'low-voltage-panel',wall:'D',
      x:left,y:0,z:lowVoltage.centerHeight-lowVoltage.height/2,w:lowVoltage.width,
      d:lowVoltage.depth,h:lowVoltage.height,color:'#c9d9e5',opacity:.32});
  }
  const panel=config.furniture.hallPanel;
  if(panel){
    const item={id:'hall-panel',name:'Электрощиток',kind:'panel',wall:'D',
      x:panel.centerX-panel.width/2,y:0,z:panel.centerHeight-panel.height/2,
      w:panel.width,d:12,h:panel.height,color:'#cddce3'};
    parts.push(item);
  }
  parts.push(...storageWardrobe());
  return parts;
}
