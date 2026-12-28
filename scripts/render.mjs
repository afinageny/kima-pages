export function gasCabinet(c) {
  const cabinet=c.gas?.cabinet;
  return cabinet?.enabled?cabinet:null;
}
export function seedGasCabinet(c) {
  c.gas.cabinet??={enabled:true,x:c.gas.x-340,bottom:1450,width:500,height:900,depth:330,bottomPositionVersion:2};
  if((c.gas.cabinet.bottomPositionVersion??0)<2){
    c.gas.cabinet.bottom=1450;
    c.gas.cabinet.bottomPositionVersion=2;
  }
  if(!c.furniture.upperLayoutVersion){
    c.furniture.counterHeight=900;
    c.furniture.upperCabinets=true;
    c.furniture.upperLayoutVersion=1;
    c.gas.cabinet.meterCutout={width:160,height:100};
  }
  if(!c.furniture.entryFridgeVersion&&!c.furniture.standaloneFridge)seedEntryFridge(c);
}
export function seedEntryFridge(c){
  const first=c.furniture.modules[0];
  if(first&&['fridge','cabinet','corner'].includes(first.kind))
    Object.assign(first,{kind:'corner',label:'Угловая столешница / хранение'});
  delete c.furniture.standaloneFridge;
  c.furniture.entryFridge={width:600,depth:680,height:2000};
  c.furniture.entryFridgeVersion=1;
  const outlet=c.points.find(point=>point.id==='Р1');
  if(outlet){
    Object.assign(outlet,{wall:'A',x:450,heightKey:'plinthSocketHeight',label:'Холодильник у входа · под соседней угловой секцией'});
    delete outlet.height;delete outlet.anchor;
  }
}
export function upperKitchenCabinets(c){
  if(c.furniture.upperCabinets===false)return [];
  const gas=gasCabinet(c),out=[];
  for(const m of kitchenModules(c)){
    if(['fridge','cooker','pullout'].includes(m.kind))continue;
    const next=c.furniture.modules[m.index+1];
    const extension=m.kind==='drawers'&&!next&&c.furniture.layoutVersion>=8
      ? Math.max(0,c.room.length-m.start-m.width)
      : m.kind==='dishwasher'&&next?.kind==='pullout'?next.width:0;
    let ranges=[[m.start,m.start+m.width+extension]];
    if(gas)ranges=ranges.flatMap(([a,b])=>[[a,Math.min(b,gas.x)],[Math.max(a,gas.x+gas.width),b]]).filter(([a,b])=>b-a>=100);
    for(const [a,b] of ranges){
      if(b===gas?.x&&b-a<=150)continue;
      out.push({x:a,width:b-a,bottom:1450,height:900,depth:330});
    }
  }
  return out;
}
export function meterCutout(c){
  const cabinet=gasCabinet(c),cut=cabinet?.meterCutout;
  if(!cut)return null;
  return {x:measuredKitchenGas(c).meterCenterX-cut.width/2,width:cut.width,height:cut.height};
}
export function kitchenModules(c) {
  let start=0;
  return c.furniture.modules.map((module,index)=>{
    const result={...module,index,start};start+=module.width;return result;
  });
}
export function cookerBurners(c) {
  const cooker=kitchenModules(c).find(module=>module.kind==='cooker');
  if(!cooker)return [];
  if(cooker.burners===3){
    return [[160,.28,65],[420,.28,80],[290,.74,55]].map(([x,fraction,radius])=>({
      x,y:cooker.start+cooker.width*fraction,z:c.furniture.counterHeight+5,radius
    }));
  }
  return [.25,.7].flatMap(x=>[.25,.7].map(y=>({x:600*x,y:cooker.start+cooker.width*y,z:c.furniture.counterHeight+5,radius:70})));
}
export function cookerMeterClearance(c) {
  const meter=gasMeter(c),g=measuredKitchenGas(c);
  // Conservative bound: distance from burner rim to the nearest point of the meter body.
  return Math.min(...cookerBurners(c).map(b=>{
    const dx=Math.max(g.wallOffset-b.x,0,b.x-g.wallOffset-meter.depth);
    const radial=Math.max(0,Math.hypot(b.y-meter.center,b.z-meter.height)-meter.diameter/2);
    return Math.hypot(dx,radial)-b.radius;
  }));
}
export function seedKitchenLayout(c) {
  if(c.furniture.layoutVersion>=8)return;
  if(c.furniture.layoutVersion!==7)seedWindowDishwasher(c);
  const modules=c.furniture.modules;
  const i=modules.findIndex(m=>m.kind==='dishwasher');
  const drawers=modules[i-1],pullout=modules[i+1];
  if(drawers?.kind==='drawers'&&pullout?.kind==='pullout'){
    modules.splice(i-1,3,modules[i],drawers);
    drawers.width=Math.min(drawers.width,500);
    const outlet=c.points.find(p=>p.id==='Р2'&&p.wall==='A'&&p.x===1925);
    if(outlet)outlet.x=1300;
  }
  c.furniture.layoutVersion=8;
}
function seedWindowDishwasher(c){
  if(c.furniture.layoutVersion!==6)seedNarrowCooker(c);
  const modules=c.furniture.modules;
  const i=modules.findIndex(m=>m.kind==='dishwasher');
  if(modules[i-1]?.kind==='pullout'&&modules[i+1]?.kind==='drawers'){
    [modules[i-1],modules[i+1]]=[modules[i+1],modules[i-1]];
    const drawers=kitchenModules(c)[i-1];
    const outlet=c.points.find(p=>p.id==='Р2'&&p.wall==='A');
    if(outlet&&outlet.x===drawers.start+modules[i+1].width+modules[i].width+300)outlet.x=drawers.start+75;
  }
  c.furniture.layoutVersion=7;
}
function seedNarrowCooker(c){
  const dishwasher=c.furniture.modules.find(m=>m.kind==='dishwasher');
  if(dishwasher?.width===450&&dishwasher.label==='ПММ')dishwasher.label='ПММ 45 см';
  if(c.furniture.layoutVersion===5){
    const pullout=c.furniture.modules.find(m=>m.kind==='pullout');
    if(pullout?.label==='15')pullout.label='Выдвижная секция';
    c.furniture.layoutVersion=6;
    return;
  }
  if(c.furniture.layoutVersion!==4)seedPreviousKitchenLayout(c);
  const cooker=kitchenModules(c).find(m=>m.kind==='cooker');
  if(!cooker)return;
  const module=c.furniture.modules[cooker.index];
  const spare=cooker.width-450;
  Object.assign(module,{width:450,burners:3,label:'Плита 45 см'});
  if(spare>=100)c.furniture.modules.splice(cooker.index+1,0,{kind:'pullout',label:'Выдвижная секция',width:spare});
  const hood=c.points.find(p=>p.id==='Р5');
  if(hood?.wall==='A'&&hood.x===cooker.start+cooker.width/2)hood.x=cooker.start+module.width/2;
  c.furniture.layoutVersion=6;
}
function seedPreviousKitchenLayout(c) {
  if(!c.furniture.modules.some(module=>module.kind==='prep')){
    const spare=c.room.length-c.furniture.modules.reduce((sum,module)=>sum+module.width,0);
    if(spare>=100)c.furniture.modules.push({kind:'prep',label:'Выдвижной модуль',width:Math.min(200,spare)});
  }
  const order=['corner','fridge','sink','prep','cooker','pullout','dishwasher','drawers'];
  c.furniture.modules.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind));
  c.furniture.upperCabinets=false;
  c.furniture.layoutVersion=4;
  c.lighting.underCabinet=false;
  const modules=kitchenModules(c),cooker=modules.find(m=>m.kind==='cooker');
  const drawers=modules.find(m=>m.kind==='drawers'),sink=modules.find(m=>m.kind==='sink');
  for(const point of c.points){
    if(point.wall!=='A')continue;
    if(point.id==='Р5')point.x=cooker.start+cooker.width/2;
    if(point.id==='Р3')point.x=sink.start+100;
    if(['Р1','Р2'].includes(point.id))point.x=drawers.start+150+(point.id==='Р2'?150:0);
    if(point.id==='Р4'){point.provisional=true;point.label='СВЧ · место после снятия верхних шкафов уточняется';}
  }
}
// Measured pipe axes; the final short turn and meter body remain approximate.
export function measuredKitchenGas(c) {
  const gas=c.gas??{};
  if(gas.measurementVersion===3)return gas;
  if(gas.measurementVersion===2)return {...gas,meterModel:'СГМБ-1,6',
    meterDiameter:gas.meterBodyProvisional?97:gas.meterDiameter,
    meterDepth:gas.meterBodyProvisional?81:gas.meterDepth,
    meterEnvelope:{length:110,width:81,height:97},measurementVersion:3};
  const measured=gas.measurementVersion===1?gas:{...gas,x:c.room.length-710,windowCornerOffset:710,wallOffset:65,
    branchHeight:1600,branchLeft:260,branchDrop:170,meterTurnRight:20,
    meterLeftOffset:240,meterHeight:1330,meterBodyProvisional:true,
    measurementVersion:1};
  return {...measured,meterShape:'round',meterDiameter:97,meterDepth:81,meterEnvelope:{length:110,width:81,height:97},
    meterCenterX:measured.x-measured.branchLeft/2,
    meterHeight:measured.branchHeight-measured.branchDrop,
    meterBodyProvisional:true,measurementVersion:3};
}
export function gasMeter(c) {
  const g=measuredKitchenGas(c);
  return {center:g.meterCenterX,height:g.meterHeight,diameter:g.meterDiameter,depth:g.meterDepth};
}
export function gasPaths(c) {
  const g=measuredKitchenGas(c), end=g.x-g.branchLeft;
  return [[[g.x,0],[g.x,c.room.height]],
    [[g.x,g.branchHeight],[end,g.branchHeight],[end,g.branchHeight-g.branchDrop],
      [end+g.meterTurnRight,g.branchHeight-g.branchDrop]]];
}
export const fields = {
  switchHeight: 'Выключатели', switchDoorOffset: 'От наличника до центра выключателя', lowerSocketHeight: 'Нижние розетки',
  plinthSocketHeight: 'Розетки в цоколе', apronSocketOffset: 'Фартук · от столешницы до центра',
  revealSocketHeight: 'Розетки в откосах', tvSocketHeight: 'Розетка ТВ'
};
const esc = x => String(x).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function resolvedPoints(c) {
  const out = c.points.map(p => ({...p,
    x: p.type==='switch'&&Number.isFinite(p.doorTrimEdge)
      ? p.doorTrimEdge+(p.doorTrimSide===-1?-1:1)*(c.defaults.switchDoorOffset??150)
      : p.anchor === 'tableCenter' ? c.furniture.table.x+c.furniture.table.width/2
      : p.anchor === 'windowLeft' ? c.furniture.window.x : p.anchor === 'windowRight' ? c.furniture.window.x + c.furniture.window.width : p.x,
    height: p.height ?? (p.heightKey==='apronSocketOffset' ? c.furniture.counterHeight+c.defaults.apronSocketOffset : c.defaults[p.heightKey])
  }));
  if (c.defaults.socketUnderSwitch) for (const p of out.filter(p => p.type === 'switch' && p.socketUnderSwitch!==false)) {
    if (!out.some(q => q.id === p.socketId)) out.push({id:p.socketId ?? `${p.id}-Р`, wall:p.wall,x:p.x,...(p.segment?{segment:p.segment}:{}),height:c.defaults.lowerSocketHeight,count:1,label:`Под выключателем ${p.id}`});
  }
  return out;
}
export function validate(c) {
  if (c.units !== 'mm') throw Error('Единицы модели должны быть mm');
  for (const [k,v] of Object.entries(c.defaults)) if (k !== 'socketUnderSwitch' && (!Number.isFinite(v) || v < 0 || v > c.room.height)) throw Error(`Неверная высота: ${k}`);
  const ids=new Set();
  for (const p of resolvedPoints(c)) {
    const w = ['A','C'].includes(p.wall) ? c.room.length : c.room.width;
    if (!['A','B','C','D'].includes(p.wall) || !Number.isFinite(p.x) || p.x<0 || p.x>w || !Number.isFinite(p.height) || p.height<0 || p.height>c.room.height) throw Error(`Точка вне стены: ${p.id}`);
    if(ids.has(p.id)) throw Error(`Повтор ID: ${p.id}`); ids.add(p.id);
  }
  if(c.furniture.modules.reduce((n,m)=>n+m.width,0)>c.room.length) throw Error('Нижний ряд длиннее стены');
}
export function nearestCorner(x,width){
  const left=x<=width/2;
  return {side:left?'левого':'правого',distance:Math.round(left?x:width-x)};
}
export function elevationDimensions(points,{x,y,width,height,scale}){
  const line=(x1,y1,x2,y2)=>`<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="#89949b" stroke-width=".8" stroke-dasharray="4 4"/>`;
  const label=(tx,ty,value,extra='')=>`<text x="${tx}" y="${ty}" font-size="10" fill="#526575" paint-order="stroke" stroke="white" stroke-width="3" stroke-linejoin="round" ${extra}>${esc(value)}</text>`;
  let svg='<g data-elevation-dimensions="true">';
  const columns=new Map(),levels=new Map();
  for(const p of points){
    if(!Number.isFinite(p.x)||!Number.isFinite(p.height))continue;
    const px=x+p.x*scale,py=y+(height-p.height)*scale;
    if(!columns.has(p.x))columns.set(p.x,[]);
    columns.get(p.x).push(p);
    if(!levels.has(p.height))levels.set(p.height,[]);
    levels.get(p.height).push(px);
    svg+=line(x-7,py,px,py);
  }
  let previous=-Infinity,lane=0;
  for(const [offset,group] of [...columns].sort((a,b)=>a[0]-b[0])){
    const px=x+offset*scale;
    lane=px-previous<65?(lane+1)%3:0;previous=px;
    const top=y-15-lane*17,corner=nearestCorner(offset,width),left=corner.side==='левого';
    svg+=line(px,top+4,px,Math.max(...group.map(p=>y+(height-p.height)*scale)));
    svg+=`<g data-corner-distance="${esc(group[0].id)}"><title>${corner.distance} мм от ${corner.side} угла до центра</title>`+
      label(px,top,left?'← '+corner.distance:corner.distance+' →','text-anchor="middle"')+'</g>';
  }
  let lastLevel=-Infinity,levelLane=0;
  for(const [level] of [...levels].sort((a,b)=>b[0]-a[0])){
    const py=y+(height-level)*scale;
    levelLane=py-lastLevel<14?1-levelLane:0;lastLevel=py;
    svg+=label(x-10-levelLane*35,py+3,'+'+Math.round(level),'text-anchor="end" data-height-dimension="true"');
  }
  return svg+'</g>';
}
export function render(c) {
  validate(c);
  const pts=resolvedPoints(c), out=[];
  const text=(x,y,t,size=15,color='#273440',extra='')=>out.push(`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${extra}>${esc(t)}</text>`);
  const rect=(x,y,w,h,fill='#e1e6db',extra='')=>out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="#8d969c" ${extra}/>`);
  const line=(x,y,x2,y2,color='#65727e',extra='')=>out.push(`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${color}" ${extra}/>`);
  const dot=(x,y,p,width)=>{
    const color=p.type==='switch'?'#8736b0':'#235dc7';
    out.push(`<g><title>${esc(p.label)}; ${p.height} мм</title><circle cx="${x}" cy="${y}" r="9" fill="white" stroke="${color}" stroke-width="2.5"/>`);
    if(p.type==='switch'){line(x-4,y+4,x+4,y-4,color);line(x,y+5,x+6,y-1,color);}else {out.push(`<circle cx="${x-3}" cy="${y}" r="1.6" fill="${color}"/><circle cx="${x+3}" cy="${y}" r="1.6" fill="${color}"/>`);}
    text(x+14,y-11,`${p.id}${p.count>1?' ×'+p.count:''}${p.provisional?' ?':''}`,13,color);
    out.push('</g>');
  };
  out.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1800" role="img" aria-label="Параметрические развёртки кухни"><rect width="1600" height="1800" fill="white"/><g font-family="Arial, sans-serif">');
  text(40,40,'Кухня — параметрические развёртки электрики',27);
  text(40,72,'Все размеры и высоты — мм от чистого пола. Схема предварительная; геометрия проёмов условная.',15);
  const s=Math.min(0.16,460/c.room.height,520/Math.max(c.room.length,c.room.width));
  const panels=[['A',55,150,'А. Кухонный ряд: вход слева, окно справа'],['B',850,150,'Б. Окно: телевизор справа'],['C',55,810,'В. Правая стена: окно слева, вход справа'],['D',850,810,'Г. Входная стена: вид из кухни']];
  for(const [id,x,y,name] of panels){
    const w=['A','C'].includes(id)?c.room.length:c.room.width;
    const z=h=>y+(c.room.height-h)*s;
    const box=(a,h,b,t,fill,label='')=>{rect(x+a*s,z(h+t),b*s,t*s,fill);if(label)text(x+(a+b/2)*s,z(h+t/2)+4,label,12,'#34434e','text-anchor="middle"');};
    text(x,y-70,name,18);rect(x,y,w*s,c.room.height*s,'#f8f6f1');
    if(id==='A'){
      let a=0;
      for(const m of c.furniture.modules){box(a,0,m.width,m.kind==='fridge'?2000:c.furniture.counterHeight,m.kind==='fridge'?'#dce3e7':'#e1e6db',m.width<300?String(m.width):m.label);a+=m.width;}
      for(const upper of upperKitchenCabinets(c))box(upper.x,upper.bottom,upper.width,upper.height,'#e1e6db','Шкаф');
      const cabinet=gasCabinet(c);
      if(cabinet){
        rect(x+cabinet.x*s,z(cabinet.bottom+cabinet.height),cabinet.width*s,cabinet.height*s,'#e7dbb7','fill-opacity=".2" stroke-dasharray="5 3"');
        const cut=meterCutout(c);
        if(cut)rect(x+cut.x*s,z(cabinet.bottom+cut.height),cut.width*s,cut.height*s,'white');
        text(x+(cabinet.x+cabinet.width/2)*s,z(cabinet.bottom+cabinet.height)-10,'Газовый шкаф · 500 × 900',11,'#8e7747','text-anchor="middle"');
      }
      const cooker=kitchenModules(c).find(module=>module.kind==='cooker');
      if(cooker)box(cooker.start,1700,cooker.width,100,'#cbd4d9','Вытяжка');
      for(const path of gasPaths(c))for(let i=1;i<path.length;i++)line(x+path[i-1][0]*s,z(path[i-1][1]),x+path[i][0]*s,z(path[i][1]),'#e59514','stroke-width="5"');
      const meter=gasMeter(c);
      out.push('<circle cx="'+(x+meter.center*s)+'" cy="'+z(meter.height)+'" r="'+(meter.diameter*s/2)+'" fill="white" stroke="#a76908"><title>Газовый счётчик · размер условный</title></circle>');
      text(x+meter.center*s,z(meter.height+meter.diameter/2+40),'Счётчик*',12,'#a76908');
      const clearance=cookerMeterClearance(c);
      if(clearance<800)text(x+10,z(2050),'До счётчика ≈ '+Math.floor(clearance/10)*10+' мм · меньше 800 мм',12,'#b64236');

      if(c.lighting.underCabinet) line(x+600*s,z(1480),x+1650*s,z(1480),'#268b64','stroke-width="5"');
    }
    if(id==='B'){const f=c.furniture.window;box(f.x,f.sillHeight,f.width,f.height,'#e6f0f8','Окно: высота 1350');line(x+(f.x+f.width/2)*s,z(f.sillHeight),x+(f.x+f.width/2)*s,z(f.sillHeight+f.height));}
    if(id==='C'){const t=c.furniture.table;box(t.x,c.furniture.tableHeight-30,t.width,30,'#c1aa8b','');for(const a of [t.x+100,t.x+t.width-100])line(x+a*s,z(c.furniture.tableHeight-30),x+a*s,z(0));text(x+(t.x+t.width/2)*s,z(c.furniture.tableHeight+100),'Стол','13','#53616a','text-anchor="middle"');}
    if(id==='D'&&c.furniture.entryFridge){
      const fridge=c.furniture.entryFridge,door=c.furniture.door.width;
      box(door,0,fridge.width,fridge.height,'#ced8dd','Холодильник');
      const returnWidth=c.room.width-door-fridge.width-600;
      if(returnWidth>0)box(door+fridge.width,0,returnWidth,c.furniture.counterHeight,'#e1e6db','Столешница');
    }
    if(id==='D'){box(0,0,c.furniture.door.width,c.furniture.door.height,'#eceae5','Вход');}
    const wallPoints=pts.filter(p=>p.wall===id);
    out.push(elevationDimensions(wallPoints,{x,y,width:w,height:c.room.height,scale:s}));
    for(const p of wallPoints) dot(x+p.x*s,z(p.height),p,w);
    text(x,z(0)+30,`Пол 0 · ширина стены ${w} · высота ${c.room.height}`,13,'#697580');
    const descriptions={A:['Р1 — под соседним шкафом, не под холодильником.','Р1–Р3 — зона цоколя; Р4 — СВЧ; Р5 — вытяжка.','Р6 — место у газа согласовать; Р7 — центр шкафа.'],B:['Р8/Р9 — откосы; Р10 — справа от окна под ТВ.','Реальные ширина окна, простенки и отметка подоконника','не измерены; их можно изменить в model/kitchen.json.'],C:['Р11 над столом — необязательное предложение.','Р13 — 800 мм от входа, за полотном двери 600 мм.'],D:['В1 перенесён в коридор справа от входа в кухню.','Р14 — у плинтуса, 200 мм от угла; вне холодильника.','Р15 — над столешницей справа от холодильника.']};
    descriptions[id].forEach((t,i)=>text(x,z(0)+65+i*23,t,14));
  }
  text(55,1390,'Потолок и управление светом',20);
  const px=70,py=1430,ps=.065;
  rect(px,py,c.room.width*ps,c.room.length*ps,'#f8f6f1');
  const l=c.lighting.chandelier,cx=px+l.x*ps,cy=py+l.y*ps;
  out.push(`<circle cx="${cx}" cy="${cy}" r="11" fill="white" stroke="#268b64" stroke-width="2"/>`);line(cx-7,cy-7,cx+7,cy+7,'#268b64');line(cx-7,cy+7,cx+7,cy-7,'#268b64');
  text(260,1460,'Клавиша 1 → одна люстра С1 (позиция предварительная)',15,'#268b64');
  text(260,1490,'Клавиша 2 → подсветка С2 под верхними шкафами',15,'#268b64');
  text(260,1520,'Показано управление. Трассы кабелей ещё не разработаны.',14);
  text(260,1550,'Высота отдельной точки может переопределять общее значение.',14);
  text(260,1580,'Синий — розетка; фиолетовый — две клавиши; ? — требует решения.',14);
  c.notes.forEach((t,i)=>text(55,1660+i*28,t,14,'#697580'));
  out.push('</g></svg>');return out.join('\n');
}
