const layouts = {
  '1': [
    ['A',850,550,'hot','Кухонная мойка'],
    ['A',1000,550,'cold','Кухонная мойка'],
    ['A',1120,550,'cold','Посудомойка · под мойкой']
  ],
  '2': [
    ['A',310,1000,'cold','Бачок инсталляции'],
    ['A',190,1450,'hot','Выход ГВС бойлера'],
    ['A',320,1450,'cold','Вход ХВС бойлера'],
    ['B',1050,500,'hot','Малый умывальник'],
    ['B',1200,500,'cold','Малый умывальник'],
    ['D',1010,700,'hot','Гигиенический душ'],
    ['D',1160,700,'cold','Гигиенический душ']
  ],
  '3': [
    ['A',1000,800,'hot','Смеситель ванны'],
    ['A',1150,800,'cold','Смеситель ванны'],
    ['B',1025,550,'hot','Умывальник'],
    ['B',1175,550,'cold','Умывальник'],
    ['D',450,650,'cold','Стиральная машина']
  ]
};

export function seedWater(project) {
  for (const room of project.rooms) {
    const layout = layouts[room.id];
    if (!layout || room.model.waterPointsSeeded) continue;
    const { width, length, height } = room.model.room;
    for (const [index,[wall,offset,z,supply,fixture]] of layout.entries()) {
      const id = 'Вода-'+(index+1);
      if (room.model.points.some(point=>point.id===id)) continue;
      const span = wall==='A'||wall==='C'?length:width;
      const utility = supply==='hot'?'ГВС':'ХВС';
      room.model.points.push({
        id,wall,type:'water',supply,x:Math.min(offset,span),height:Math.min(z,height),
        label:fixture+' · '+utility,provisional:true
      });
    }
    room.model.waterPointsSeeded=true;
  }
}
export function pointVisible(point,layers) {
  return point.type==='water'?layers.plumbing:layers.electrical;
}
export function waterColor(point) {
  return point.supply==='hot'?'#c6463c':'#2876c5';
}
