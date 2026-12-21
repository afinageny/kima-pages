export function seedBathroom(project) {
  const model = project.rooms.find(room => room.id === '3')?.model;
  if (!model) return project;
  if (model.furniture.bathroom) {
    if (!model.furniture.bathroom.doorWallLayout) {
      model.points = model.points.filter(point => point.id !== 'ВН-Р2' || point.wall !== 'B');
      model.furniture.bathroom.doorWallLayout = true;
    }
    return project;
  }
  model.furniture.bathroom = { tubDepth: 650, washerDepth: 400, doorWallLayout: true };
  model.lighting.chandelier ??= { anchor: 'center', fixture: 'ceiling' };
  const {width, length} = model.room;
  const points = [
    {id:'ВН-Р1',wall:'C',x:length-220,height:1100,count:2,label:'Над машиной: стиральная машина и свободная розетка'},
    {id:'ВН-Р3',wall:'C',x:115,height:1100,count:2,label:'Две розетки справа от умывальника на стене с дверью'},
    {id:'ВН-Э1',type:'wire',wall:'B',x:width-210,height:1750,label:'Кабель для зеркала'}
  ];
  for (const point of points) {
    if (!model.points.some(existing => existing.id === point.id)) {
      model.points.push({...point,provisional:true});
    }
  }
  return project;
}

export function bathroomDoor(config) {
  const { length } = config.room;
  const start = Math.min(config.furniture.bathroom.washerDepth + 30, length * 0.30);
  return { start, width: Math.min(750, length - start) };
}

export function bathroomFurniture(config) {
  const { width, length } = config.room;
  const { tubDepth, washerDepth } = config.furniture.bathroom;
  const door = bathroomDoor(config);
  const doorEnd = door.start + door.width;
  const railWidth = Math.min(330, Math.max(0, length - doorEnd - 20));
  return [
    {id:'bath',name:'Ванна',kind:'bath',wall:'A',x:0,y:0,z:0,w:tubDepth,d:length,h:570,color:'#e0eef0'},
    {id:'washer',name:'Стиральная машина',kind:'washer',wall:'C',x:width-600,y:0,z:0,w:600,d:washerDepth,h:850,color:'#e8eae7'},
    ...(railWidth > 0 ? [{id:'towel-rail',name:'Полотенцесушитель',kind:'towel-rail',wall:'C',x:width-65,y:doorEnd+10,z:1250,w:65,d:railWidth,h:620,color:'#c7d6d8'}] : []),
    {id:'bath-cabinet',name:'Навесной шкафчик',kind:'cabinet',wall:'D',x:width-540,y:0,z:1250,w:540,d:200,h:620,color:'#dce2d6'},
    {id:'washbasin',name:'Умывальник',kind:'sink',wall:'B',x:width-650,y:length-400,z:0,w:500,d:400,h:850,color:'#e8eae7'},
    {id:'bath-mirror',name:'Зеркало',kind:'mirror',wall:'B',x:width-650,y:length-25,z:1100,w:500,d:25,h:850,color:'#cbdfe9'}
  ];
}
