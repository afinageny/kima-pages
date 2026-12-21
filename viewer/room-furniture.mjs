import {livingOrigin,livingOutline,roomWindow} from './floor-layout.mjs';

function piece(id,name,kind,wall,x,y,w,d,h,color,z=0) {
  return {id,name,kind,wall,x,y,w,d,h,color,z};
}

export function seedRoomFurniture(project) {
  for(const room of project.rooms) {
    if(room.id==='6')room.model.furniture.roomLayout??='living';
    if(room.id==='7')room.model.furniture.roomLayout??='bedroom';
  }
}

export function roomFurniture(config) {
  const {width,length}=config.room;
  if(config.furniture.roomLayout==='living')return [
    piece('living-wardrobe','Шкаф вдоль стены','wardrobe','D',100,720,1799,600,2300,'#d6cfbc'),
    {...piece('living-sofa','Диван-кровать','sofa','A',100,2080,930,2200,850,'#b3c4b6'),openWidth:2020},
    piece('living-tv-unit','Тумба ТВ','cabinet','C',2670,2530,390,1300,460,'#c2b096'),
    piece('living-tv','Телевизор','tv','C',3025,2630,35,1100,620,'#56646d',990),
    piece('living-ac','Кондиционер','ac','C',2849,2730,220,900,300,'#edf0ed',2080),
    piece('living-desk-2','Рабочий стол','table','A',100,4370,600,1100,750,'#cfb697'),
    piece('living-chair-2','Стул','chair',null,750,4690,420,440,460,'#b5bdb0')
  ];
  if(config.furniture.roomLayout==='bedroom')return [
    ...[0,300,630,960,1290,1620,1950].map((z,index)=>
      piece('bedroom-shelf-'+index,index===0?'Полки за дверью':'','shelf','D',45,0,850,250,22,'#cfb697',z)),
    piece('bedroom-shelves-side','', 'shelf','D',45,0,18,250,1972,'#cfb697'),
    piece('bedroom-shelves-end','', 'shelf','D',877,0,18,250,1972,'#cfb697'),
    piece('bedroom-wardrobe','Шкаф','wardrobe','D',1010,0,Math.min(1900,width-1010),600,2300,'#d6cfbc'),
    piece('bedroom-bed','Двуспальная кровать','bed','C',width-2000,2300,2000,1600,460,'#b9c6ba'),
    piece('bedroom-nightstand-1','Тумбочка','cabinet','C',width-400,1850,400,420,470,'#cfb697'),
    piece('bedroom-nightstand-2','Тумбочка','cabinet','C',width-400,3930,400,420,470,'#cfb697'),
    piece('bedroom-desk','Рабочий стол','table','B',230,length-600,1200,600,750,'#cfb697'),
    ...[1350,1650,1950].map((z,index)=>
      piece('bedroom-window-shelf-'+index,'Полка','shelf','B',width-730,length-220,650,220,24,'#cfb697',z)),
    piece('bedroom-ac','Кондиционер','ac','B',width-755,length-220,700,220,300,'#edf0ed',2080),
    piece('bedroom-desk-2','Рабочий стол','table','B',1530,length-600,1200,600,750,'#cfb697'),
    piece('bedroom-chair','Стул','chair',null,610,length-1050,440,420,460,'#b5bdb0'),
    piece('bedroom-chair-2','Стул','chair',null,1910,length-1050,440,420,460,'#b5bdb0')
  ];
  return [];
}

function seedConnections(room, specs) {
  if (room.connectionsSeeded) return;
  const furniture=roomFurniture(room);
  const {length}=room.room;
  const item=id=>furniture.find(f=>f.id===id);
  const put=(id,wall,x,height,label,count=1,type='socket')=>{
    if(room.points.some(p=>p.id===id))return;
    room.points.push({id,wall,x,height,label,type,provisional:true,
      ...(type==='socket'?{count}:{})});
  };
  for(const [index,deskId] of specs.desks.entries()){
    const desk=item(deskId);
    const prefix=specs.prefix;
    put(specs.deskSockets[index],'B',desk.x+320,550,'Рабочий стол '+(index+1)+' · питание',4);
    if(prefix==='Г')put('Г-LAN1','B',desk.x+670,550,'Рабочий стол · Ethernet',1,'ethernet');
  }
  const ac=item(specs.ac);
  if(specs.prefix==='Г'){
    const tv=item('living-tv');
    const sofa=item('living-sofa');
    const tvCenter=tv.y+tv.d/2;
    put('Г-Р3','C',length-tvCenter,1100,'Телевизор и приставка · питание',4);
    put('Г-LAN2','C',length-tvCenter-280,1100,'Телевизор · Ethernet',1,'ethernet');
    put('Г-Р4','A',sofa.y-150,300,'У дивана · со стороны входа',2);
    put('Г-Р5','A',sofa.y+sofa.d+150,300,'У дивана · со стороны окна',2);
    put('Г-Р6','C',length-ac.y-ac.d-110,2200,'Кондиционер · верхняя розетка');
  }else{
    for(const [index,standId] of ['bedroom-nightstand-1','bedroom-nightstand-2'].entries()){
      const stand=item(standId);
      put('Д-Р'+(6+index),'C',length-stand.y-stand.d/2,650,'У прикроватной тумбочки '+(index+1),2);
    }
    put('Д-Р8','B',ac.x-45,2200,'Кондиционер · верхняя розетка');
  }
  room.connectionsSeeded=true;
}

function updateBedroomConnections(model) {
  if(!model.bedsideOutletsMovedTowardWindow){
    const stands=roomFurniture(model).filter(item=>item.id.startsWith('bedroom-nightstand-'));
    for(const [index,stand] of stands.entries()){
      const outlet=model.points.find(point=>point.id==='Д-Р'+(6+index));
      if(outlet?.wall==='C')outlet.x=model.room.length-stand.y-stand.d/2;
    }
    model.bedsideOutletsMovedTowardWindow=true;
  }
  if(!model.oppositeBedsideSocketsSeeded){
    const stands=roomFurniture(model).filter(item=>item.id.startsWith('bedroom-nightstand-'));
    for(const [index,stand] of stands.entries()){
      const id='Д-Р'+(9+index);
      const data={wall:'A',x:stand.y+stand.d/2,heightKey:'lowerSocketHeight',
        label:'Запасная двойная розетка напротив тумбочки '+(index+1),
        type:'socket',count:2,provisional:true};
      const outlet=model.points.find(point=>point.id===id);
      if(outlet){delete outlet.height;Object.assign(outlet,data);}
      else model.points.push({id,...data});
    }
    model.oppositeBedsideSocketsSeeded=true;
  }
  if (!model.bedroomExtraLowerSocketsSeeded) {
    const furniture = roomFurniture(model);
    const nearStand = furniture.find(item => item.id === 'bedroom-nightstand-1');
    const farStand = furniture.find(item => item.id === 'bedroom-nightstand-2');
    const wardrobe = furniture.find(item => item.id === 'bedroom-wardrobe');
    const {length} = model.room;
    const gaps = [
      {id:'Д-Р11', start:wardrobe.d, end:nearStand.y, label:'Нижняя розетка сбоку от кровати, ближе ко входу'},
      {id:'Д-Р12', start:farStand.y+farStand.d, end:length, label:'Нижняя розетка сбоку от кровати, ближе к окну'}
    ];
    for (const {id,start,end,label} of gaps) {
      if (end > start && !model.points.some(point => point.id === id)) {
        model.points.push({id, label, wall:'C', x:length-(start+end)/2,
          heightKey:'lowerSocketHeight', type:'socket', count:2, provisional:true});
      }
    }
    model.bedroomExtraLowerSocketsSeeded = true;
  }
  if (!model.bedroomExtraSocketsDoubled) {
    for (const point of model.points) {
      if (point.id === 'Д-Р11' || point.id === 'Д-Р12') point.count = 2;
    }
    model.bedroomExtraSocketsDoubled = true;
  }
  if(model.sharedBedroomLanSeeded)return;
  const {width}=model.room;
  model.points=model.points.filter(point=>point.id!=='Д-LAN2');
  const lan=model.points.find(point=>point.id==='Д-LAN1');
  const shared={wall:'B',x:width/2,height:550,label:'Общий Ethernet между столами',type:'ethernet',provisional:true};
  if(lan)Object.assign(lan,shared);
  else model.points.push({id:'Д-LAN1',...shared});
  model.sharedBedroomLanSeeded=true;
}

function seedDeskBlocks(model, roomId) {
  if(model.deskBlocksGrouped===4)return;
  const living=roomId==='6';
  let locations=[['Г-Р2',260]];
  if(!living){
    const window=roomWindow(model,roomId);
    const rightCenter=(window.x+window.width+model.room.width)/2;
    // The fifth marker is Ethernet, one pitch to the right of the power outlets.
    locations=[['Д-Р4',window.x/2],['Д-Р5',rightCenter-31]];
  }
  for(const [id,x] of locations){
    const outlet=model.points.find(point=>point.id===id);
    if(!outlet)continue;
    outlet.wall='B';
    outlet.x=Math.min(x,model.room.width);
    outlet.height=550;
    delete outlet.depthOffset;
    outlet.label=outlet.label.replace(' · под передней кромкой столешницы','');
  }
  const links=living?[['Г-LAN1','Г-Р2'],['Г-LAN2','Г-Р3']]:[['Д-LAN1','Д-Р5']];
  for(const [networkId,blockId] of links){
    const network=model.points.find(point=>point.id===networkId);
    const block=model.points.find(point=>point.id===blockId);
    if(network&&block){
      network.groupWith=blockId;
      Object.assign(network,{wall:block.wall,x:block.x,height:block.height,depthOffset:block.depthOffset});
      if(!living)network.label='Общий Ethernet для обоих столов спальни';
    }
  }
  model.deskBlocksGrouped=4;
}

export function seedRoomConnections(project) {
  for(const room of project.rooms){
    if(room.id==='6')seedConnections(room.model,{
      prefix:'Г',desks:['living-desk-2'],deskSockets:['Г-Р2'],ac:'living-ac'
    });
    if(room.id==='6' && !room.model.tvSocketHeightStandardized){
      for(const id of ['Г-Р3','Г-LAN2']){
        const point=room.model.points.find(point=>point.id===id);
        if(point){delete point.height;point.heightKey='tvSocketHeight';}
      }
      room.model.tvSocketHeightStandardized=true;
    }
    if (room.id === '6' && !room.model.livingLowerSocketsSeeded) {
      const model = room.model;
      const [columnX, columnStart] = livingOutline[5];
      const columnEnd = livingOutline[6][1];
      const points = [
        {id:'Г-Р7', x:model.room.length-1600, label:'Между телевизором и входом в гостиную'},
        {id:'Г-Р8', x:model.room.length-((columnStart+columnEnd)/2-livingOrigin[1]),
          depthOffset:model.room.width-(columnX-livingOrigin[0]), label:'На колонне у балконной двери'}
      ];
      for (const point of points) {
        if (!model.points.some(existing => existing.id === point.id)) {
          model.points.push({...point, wall:'C', type:'socket', count:2, heightKey:'lowerSocketHeight', provisional:true});
        }
      }
      model.livingLowerSocketsSeeded = true;
    }
    if (room.id === '6' && !room.model.livingEntryOutletMoved) {
      const outlet = room.model.points.find(point => point.id === 'Г-Р7');
      if (outlet) Object.assign(outlet, {wall:'C', x:room.model.room.length-1600,
        label:'Между телевизором и входом в гостиную'});
      room.model.livingEntryOutletMoved = true;
    }
    if(room.id==='7'){
      seedConnections(room.model,{
        prefix:'Д',desks:['bedroom-desk','bedroom-desk-2'],deskSockets:['Д-Р4','Д-Р5'],ac:'bedroom-ac'
      });
      updateBedroomConnections(room.model);
    }
    if(room.id==='6'||room.id==='7')seedDeskBlocks(room.model,room.id);
    if (room.id === '6' && !room.model.livingDeskOutletsSplit) {
      const model = room.model;
      const upper = model.points.find(point => point.id === 'Г-Р2');
      if (upper) {
        const desk = roomFurniture(model).find(item => item.id === 'living-desk-2');
        const x = desk.y + desk.d / 2;
        Object.assign(upper, {wall:'A', x, count:2, height:desk.h+150});
        let lower = model.points.find(point => point.id === 'Г-Р9');
        if (!lower) {
          lower = {id:'Г-Р9', wall:'A', x, type:'socket', count:2,
            heightKey:'lowerSocketHeight', provisional:true, label:'Рабочий стол · нижние розетки'};
          model.points.push(lower);
        }
        const network = model.points.find(point => point.id === 'Г-LAN1');
        if (network) {
          delete network.height;
          Object.assign(network, {groupWith:lower.id, wall:lower.wall, x:lower.x, heightKey:lower.heightKey});
        }
      }
      model.livingDeskOutletsSplit = true;
    }
    if (room.id === '6' && !room.model.livingDeskUpperOutletOnColumn) {
      const model = room.model;
      const upper = model.points.find(point => point.id === 'Г-Р2');
      if (upper) {
        const [columnX, startY] = livingOutline[13];
        const [, endY] = livingOutline[14];
        Object.assign(upper, {wall:'A', x:(startY+endY)/2-livingOrigin[1],
          depthOffset:columnX-livingOrigin[0]});
      }
      model.livingDeskUpperOutletOnColumn = true;
    }
    if (room.id === '7' && !room.model.bedroomDeskOutletsSplit) {
      const model = room.model;
      for (const [index, upperId] of ['Д-Р4','Д-Р5'].entries()) {
        const upper = model.points.find(point => point.id === upperId);
        if (!upper) continue;
        Object.assign(upper, {count:2, height:900});
        const id = 'Д-Р' + (13 + index);
        if (!model.points.some(point => point.id === id)) {
          model.points.push({id, wall:upper.wall, x:upper.x, type:'socket',
            count:2, heightKey:'lowerSocketHeight', provisional:true,
            label:'Рабочий стол ' + (index + 1) + ' · нижние розетки'});
        }
      }
      model.bedroomDeskOutletsSplit = true;
    }
    if (room.id === '7' && !room.model.bedroomDeskLanLowered) {
      const model = room.model;
      const network = model.points.find(point => point.id === 'Д-LAN1');
      const lower = model.points.find(point => point.id === 'Д-Р14');
      if (network && lower) {
        delete network.height;
        Object.assign(network, {groupWith:lower.id, wall:lower.wall, x:lower.x, heightKey:lower.heightKey});
      }
      model.bedroomDeskLanLowered = true;
    }
  }
  if(!project.agreedElectricalHeightsApplied){
    Object.assign(project.defaults,{switchHeight:1000,lowerSocketHeight:200,tvSocketHeight:1350});
    for(const room of project.rooms){
      for(const point of room.model.points){
        if(point.type==='switch'){
          delete point.height;
          point.heightKey='switchHeight';
        }else if(point.heightKey==='lowerSocketHeight'||point.height===300){
          delete point.height;
          point.heightKey='lowerSocketHeight';
        }
        if((room.id==='6'&&point.id==='Г-Р2')||
          (room.id==='7'&&['Д-Р4','Д-Р5'].includes(point.id))||
          (room.id==='1'&&point.id==='Р11')){
          point.height=850;
          delete point.heightKey;
        }
        if(room.id==='6'&&['Г-Р3','Г-LAN2'].includes(point.id)){
          delete point.height;
          point.heightKey='tvSocketHeight';
        }
      }
    }
    project.agreedElectricalHeightsApplied=true;
  }
}
