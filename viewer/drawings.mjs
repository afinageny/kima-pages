import {gasPaths,gasMeter,cookerBurners,cookerMeterClearance,meterCutout,elevationDimensions} from '../scripts/render.mjs';
import {additionalWiring} from './wiring.mjs';
import {pointVisible,waterColor} from './plumbing.mjs';
import {toiletPipes} from './toilet.mjs';
import {apartmentDoors,apartmentWindows,hallOrigin,hallOutline,livingOrigin,livingOutline,livingEntryReturn,balconyOrigin,balconyOutline,balconyWindows,roomWindow,roomDoors,doorPlanBounds} from './floor-layout.mjs';
import {config,pointsFor,pointGroups,outletCount,furnitureFor,worldPoint,ceilingLight,roomNumber} from './model.mjs';
const e=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const text=(x,y,t,size=15,color='#667760',extra='')=>`<text x="${x}" y="${y}" fill="${color}" font-size="${size}" ${extra}>${e(t)}</text>`;
const rect=(x,y,w,h,col,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${col}" stroke="#9baa95" stroke-width="1" ${extra}/>`;
const head=(w,h)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><g font-family="Arial,sans-serif">`;
const tail='</g></svg>';
function singlePoint(x,y,p,selected){const col=p.type==='switch'?'#98659f':p.type==='wire'?'#527b35':'#3c79b3';return `<g data-point="${e(p.id)}"><title>${e(p.label)} · +${p.height} мм</title><circle cx="${x}" cy="${y}" r="${selected?11:8}" fill="${selected?'#e6eef6':'white'}" stroke="${col}" stroke-width="2"/>${(p.type==='switch'||p.type==='wire')?`<path d="M${x-4} ${y+4}l8 -8m-3 9l6 -6" stroke="${col}"/>`:`<circle cx="${x-3}" cy="${y}" r="1.4" fill="${col}"/><circle cx="${x+3}" cy="${y}" r="1.4" fill="${col}"/>`}${text(x+13,y-9,p.id+(p.count>1?' ×'+p.count:'')+(p.provisional?' ?':''),11,col)}${text(x+13,y+7,'+'+p.height,9,col)}</g>`;}
function elevationPoint(x,y,p,selected){
  return point(x,y,p,selected).replace(/<text\b[^>]*>\+\d+(?:\.\d+)?<\/text>/g,'');
}
function point(x,y,p,selected) {
  if(p.type==='switch'&&p.indicator==='locator'){
    return singlePoint(x,y,{...p,label:p.label+' · подсветка при выключенном свете'},selected)
      .replace('</g>','<circle cx="'+(x+5)+'" cy="'+(y-5)+'" r="2.6" fill="#e8ab45"/></g>');
  }
  if(p.type==='ethernet'){
    const color='#875636';
    return '<g data-point="'+e(p.id)+'" data-ethernet="true"><title>'+e(p.label)+' · +'+p.height+' мм</title>'+
      '<circle cx="'+x+'" cy="'+y+'" r="'+(selected?10:7)+'" fill="'+color+'" stroke="#fff" stroke-width="1.5"/>'+
      text(x+12,y-5,'LAN',10,color)+'</g>';
  }
  if (p.type==='water') {
    const color=waterColor(p);
    const outline=selected?'#20322a':'#fff';
    return '<g data-point="'+e(p.id)+'" data-water="'+p.supply+'" transform="translate('+x+' '+y+')">'+
      '<title>'+e(p.label)+' · +'+p.height+' мм</title>'+
      '<path d="M0 -8 8 -4 8 5 0 9 -8 5 -8 -4Z" fill="'+color+'" stroke="'+outline+'" stroke-width="1.3"/>'+
      '<path d="M-8 -4 0 0 8 -4 0 -8Z" fill="#fff" opacity=".28"/>'+
      '<path d="M0 0 8 -4 8 5 0 9Z" fill="#000" opacity=".18"/>'+
      '</g>';
  }
  if(p.type==='switch'||p.type==='wire')return singlePoint(x,y,p,selected);
  const count=outletCount(p);
  const spacing=13;
  const left=x-(count-1)*spacing/2;
  const icons=Array.from({length:count},(_,index)=>
    '<circle data-socket-ball="true" cx="'+(left+index*spacing)+'" cy="'+y+'" r="5.5" fill="'+
    (selected?'#78a7dc':'#3c79b3')+'" stroke="#fff" stroke-width="1"/>'
  ).join('');
  const networkX=left+count*spacing;
  const labelX=p.network?networkX+9:left+count*spacing;
  const label=icons+text(labelX,y-8,p.id+(p.provisional?' ?':''),10,'#3c79b3')+
    text(labelX,y+7,'+'+p.height,9,'#3c79b3');
  const network=p.network?
    '<g data-point="'+e(p.network.id)+'" data-ethernet="true"><title>'+e(p.network.label)+'</title>'+
    '<circle cx="'+networkX+'" cy="'+y+'" r="5.5" fill="#875636" stroke="#fff" stroke-width="1"/></g>':'';
  return '<g data-point="'+e(p.id)+'"><title>'+e(p.label)+' · +'+p.height+' мм</title>'+label+network+'</g>';
}
function opening(bounds, xy, name, id='room'){
  const [left,bottom,right,top]=bounds;
  const [x,y]=xy(left,top), [x2,y2]=xy(right,bottom);
  return '<g data-door="'+e(id)+'"><title>'+e(name)+'</title>'+
    rect(x,y,x2-x,y2-y,'#e5eef3','style="stroke:#527184;stroke-width:1.4"')+'</g>';
}
function polygon(vertices, xy, attrs) {
  return '<polygon points="'+vertices.map(vertex=>xy(...vertex).join(',')).join(' ')+'" '+attrs+'/>';
}
function windowMark(bounds,xy,name) {
  const [left,bottom,right,top]=bounds;
  const [x,y]=xy(left,top),[x2,y2]=xy(right,bottom);
  const middle=(y+y2)/2;
  return '<g data-window="true"><title>'+e(name)+'</title>'+
    rect(x,y,x2-x,y2-y,'#d6edf4','style="stroke:#5590a8;stroke-width:1.4"')+
    '<path d="M'+x+' '+middle+'H'+x2+' M'+((x+x2)/2)+' '+y+'V'+y2+'" stroke="#5590a8" fill="none"/></g>';
}
function doorSwing(hinge,width,xy,direction='east') {
  const [hx,hy]=hinge;
  const [x,y]=xy(hx,hy);
  const north=direction==='north';
  const [closedX,closedY]=north?xy(hx-width,hy):xy(hx,hy+width);
  const [openX,openY]=north?xy(hx,hy+width):xy(hx+width,hy);
  const radius=Math.hypot(openX-x,openY-y);
  return '<path d="M'+closedX+' '+closedY+' A'+radius+' '+radius+' 0 0 1 '+openX+' '+openY+
    ' M'+x+' '+y+' L'+openX+' '+openY+'" fill="none" stroke="#527184" stroke-width="1.3"/>';
}
function apartmentOpening(door,xy) {
  if (!door.outline) {
    return opening(door.bounds,xy,door.name,door.id)+
      (door.swing?doorSwing(door.swing.hinge,door.swing.width,xy,door.swing.direction):'');
  }
  return '<g data-door="'+e(door.id)+'"><title>'+e(door.name)+'</title>'+
    polygon(door.outline,xy,'fill="#e5eef3" stroke="#527184" stroke-width="1.4"')+'</g>';
}
export function wiringPlan(project, geometry) {
  if (!project.rooms.some(room => room.id === '8')) {
    return '<p>Для схемы нужна прихожая с электрощитом.</p>';
  }
  const bedroom = project.rooms.some(room => room.id === '7') ? config(project, '7') : null;
  const hall = config(project, '8');
  const panel = [hallOrigin[0] + (hall.furniture.hallPanel?.centerX ?? 1637), hallOrigin[1]];
  const doorway = apartmentDoors.find(door => door.id === 'children-room').bounds;
  const doorY = (doorway[1] + doorway[3]) / 2;
  const entry = [doorway[2] + 120, doorY];
  // Run separate lanes along the entry wall and fan out toward the thresholds.
  const bedroomFeed = offset => [
    panel, [panel[0] + 190, panel[1] + 180 + offset],
    [doorway[0] - 360, panel[1] + 180 + offset],
    [doorway[0] - 90, doorY + offset], [entry[0] + offset, doorY + offset]
  ];
  const approach = bedroomFeed(0);
  const origin = [doorway[2], hallOrigin[1] - 25];
  const floorPoint = point => {
    const [x, y] = worldPoint(point, bedroom);
    return [origin[0] + x, origin[1] + y];
  };
  const points = new Map((bedroom ? pointsFor(project, '7') : []).map(point => [point.id, point]));
  const socketOrder = ['Д-Р1', 'Д-Р9', 'Д-Р10', 'Д-Р13', 'Д-Р4', 'Д-Р2', 'Д-Р3', 'Д-Р5', 'Д-Р14', 'Д-Р12', 'Д-Р7', 'Д-Р6', 'Д-Р11'];
  const socketIds = socketOrder.filter(id => points.has(id));
  const sockets = socketIds.map(id => floorPoint(points.get(id)));
  const switchPoint = points.get('Д-В1');
  const light = bedroom && ceilingLight(bedroom);
  const lightPoint = light && [origin[0] + light.x, origin[1] + light.y];

  return apartmentPlan(project, geometry, 'all', xy => {
    const line = (vertices, color, dash = '') => '<polyline points="' +
      vertices.map(vertex => xy(...vertex).join(',')).join(' ') +
      '" fill="none" stroke="' + color + '" stroke-width="3" stroke-linejoin="round" stroke-dasharray="' + dash + '"/>';
    const marker = (position, color, label, radius = 4) => {
      const [x, y] = xy(...position);
      return '<circle cx="' + x + '" cy="' + y + '" r="' + radius + '" fill="white" stroke="' + color + '" stroke-width="2"><title>' + e(label) + '</title></circle>';
    };
    const junction = (position, color, id, label) => {
      const [x, y] = xy(...position);
      return '<rect x="' + (x - 4) + '" y="' + (y - 4) + '" width="8" height="8" fill="white" stroke="' +
        color + '" stroke-width="2" transform="rotate(45 ' + x + ' ' + y + ')"><title>' +
        e(id + ' · ' + label) + '</title></rect>' +
        text(x + 8, y + 17, id, 11, color, 'class="wiring-tag"');
    };
    const blue = '#23679b';
    const amber = '#a25418';
    const circuit = (id, name, position, color, content) => {
      const [x, y] = xy(...position);
      return '<g class="wiring-circuit" data-circuit="' + e(id) + '" tabindex="0" role="group" aria-label="' +
        e(id + ' · ' + name) + '">' + content +
        text(x, y, id, 12, color, 'class="wiring-tag"') + '</g>';
    };
    let out = '';
    let bedroomTrace='';
    if (sockets.length) {
      const route = [...approach, [entry[0], sockets[0][1]], ...sockets];
      const markers = sockets.map((position, index) => {
        if (socketIds[index] !== 'Д-Р1') return marker(position, blue, 'QF72 · розеточный блок ' + (index + 1));
        return junction(position, blue, 'РК72', 'соединения в подрозетнике под выключателем');
      }).join('');
      bedroomTrace=line(route, blue) + markers;
    }
    const acSocket = points.get('Д-Р8');
    if (acSocket) {
      const socket = floorPoint(acSocket);
      const color = '#7561a4';
      const route = [...bedroomFeed(-85), [entry[0] + 270, doorY - 85],
        [entry[0] + 270, socket[1] - 260], [socket[0], socket[1] - 260], socket];
      const trace = line(route, color) + marker(socket, color, 'QF73 · розетка кондиционера спальни');
      out += circuit('QF73', 'Кондиционер спальни',
        [panel[0] + 350, doorY - 350], color, trace);
    }
    if (switchPoint && lightPoint) {
      // Separate the switch and the socket beneath it in the top view.
      const [switchX, switchY] = floorPoint(switchPoint);
      const control = [switchX, switchY + 120];
      const parallel = [...(sockets.length ? [sockets[0]] : approach), control];
      const wallDrop = [lightPoint[0], origin[1]];
      const trace = line(parallel, amber, '5 4') +
        line([control, [entry[0] + 110, control[1]], [entry[0] + 110, wallDrop[1] + 120],
          [wallDrop[0], wallDrop[1] + 120], wallDrop], amber, '5 4') +
        line([wallDrop, lightPoint], amber, '10 4') +
        marker(wallDrop, amber, 'QF72 · спуск от полости плиты к полу', 5) +
        marker(control, amber, 'QF72 · выключатель', 6) +
        marker(lightPoint, amber, 'QF72 · люстра, две группы', 6);
      bedroomTrace+=trace;
    }
    if(bedroomTrace)out+=circuit('QF72','Спальня · свет и розетки',[panel[0]+350,doorY-160],blue,bedroomTrace);
    if (project.rooms.some(room => room.id === '6')) {
      const living = config(project, '6');
      const livingPoints = new Map(pointsFor(project, '6').map(point => [point.id, point]));
      const locate = id => {
        const point = livingPoints.get(id);
        if (!point) return null;
        const [x, y] = worldPoint(point, living);
        // The room elevation width differs slightly from the measured floor.
        return [Math.min(livingOrigin[0] + x, doorway[0]), livingOrigin[1] + y];
      };
      const [left, , right, threshold] = apartmentDoors.find(door => door.id === 'living-room').bounds;
      const passage = (left + right) / 2;
      const feed = (offset) => [
        panel, [panel[0] + 120, panel[1] + 470 + offset],
        [passage + offset, threshold - 360], [passage + offset, threshold + 140]
      ];
      let livingTrace='';
      const first = locate('Г-Р1');
      const rest = ['Г-Р4', 'Г-Р2', 'Г-Р5', 'Г-Р9', 'Г-Р8', 'Г-Р3', 'Г-Р7'].map(locate).filter(Boolean);
      if (first) {
        const route = [...feed(-110), first, [first[0] + 100, first[1] + 680],
          [livingOrigin[0] + 250, first[1] + 680], ...rest];
        const box = junction(first, blue, 'РК52', 'соединения в подрозетнике под выключателем');
        livingTrace=line(route, blue) + box +
          rest.map(position => marker(position, blue, 'QF52 · розеточный блок')).join('');
      }
      const ac = locate('Г-Р6');
      if (ac) {
        const color = '#7561a4';
        const laneX = doorway[0] - 160;
        out += circuit('QF53', 'Гостиная · Кондиционер', [laneX + 85, threshold + 560], color,
          line([...feed(110), [laneX, threshold + 350], [laneX, ac[1]], ac], color) +
          marker(ac, color, 'QF53 · подъём к розетке кондиционера'));
      }
      const controlPoint = locate('Г-В1');
      const chandelier = ceilingLight(living);
      if (controlPoint && chandelier) {
        const control = [controlPoint[0], controlPoint[1] + 125];
        const lamp = [livingOrigin[0] + chandelier.x, livingOrigin[1] + chandelier.y];
        const drop = [lamp[0], 2670];
        livingTrace+=line([...(first ? [first] : feed(-110)), control, [control[0] + 200, drop[1] + 120], [drop[0], drop[1] + 120], drop], amber, '5 4') +
          line([drop, lamp], amber, '10 4') +
          marker(control, amber, 'QF52 · выключатель', 6) +
          marker(drop, amber, 'QF52 · предполагаемый спуск к полу', 5) +
          marker(lamp, amber, 'QF52 · люстра, две группы', 6);
      }
      if(livingTrace)out+=circuit('QF52','Гостиная · свет и розетки',[passage-680,threshold+100],blue,livingTrace);
    }
    const {circuits, network} = additionalWiring(project, panel);
    const styles = {
      sockets: [blue, ''], light: [amber, '3 4'],
      network: ['#805539', '2 4'], balcony: ['#4d8757', '5 4']
    };
    for (const {id, kind, name, paths, terminals, paths3d, lightStart} of circuits) {
      const [color, dash] = styles[kind];
      const last = terminals.at(-1).position;
      out += circuit(id, name, [last[0] + 90, last[1] + 100], color,
        paths.map((path,i) => paths3d?.[i]?.kind==='light'||i>=lightStart ? line(path, amber, '3 4') : line(path, color, dash)).join('') +
        terminals.map(point => point.junction ? junction(point.position, color, point.junction, point.label) : marker(point.position, color,
          [point.id, point.label, point.height === undefined ? null : '+' + point.height + ' мм',
            point.provisional ? 'предварительно' : null].filter(Boolean).join(' · '))).join(''));
    }
    if (network) {
      const [nx, ny] = xy(...network);
      out += marker(network, '#805539', 'Слаботочный щиток', 5) +
        text(nx + 8, ny + 15, 'Слаботочный щиток', 11, '#805539');
    }
    const [x, y] = xy(...panel);
    return out + marker(panel, '#25352f', 'Электрощиток', 6) +
      text(x + 9, y - 7, 'Щиток', 12, '#25352f');
  });
}

export function apartmentPlan(project,geometry,selected,drawOverlay,layers){
  const {min,max,segments}=geometry,s=.075,ox=65,oy=55,w=(max[0]-min[0])*s+130,h=(max[1]-min[1])*s+110;
  let out=head(w,h);out+=text(ox,25,'Квартира · контур стен из исходной DAE-модели',16);
  const xy=(x,y)=>[ox+(x-min[0])*s,oy+(max[1]-y)*s];
  for(const r of project.rooms){const[a,b,c,d]=r.region,[x,y]=xy(a,d);if(r.id==='8'){
    out+=polygon(hallOutline,xy,'fill="#dfe9d5" stroke="#8a9b80" data-room="8"');
  }else if(r.id==='6'){
    out+=polygon(livingOutline,xy,'fill="#f2f5ec" stroke="#9baa95" data-room="6"');
  }else if(r.id==='9'){
    out+=polygon(balconyOutline,xy,'fill="#f2f5ec" stroke="#9baa95" data-room="9"');
  }else out+=rect(x,y,(c-a)*s,(d-b)*s,r.id===selected?'#dfe9d5':'#f2f5ec',`data-room="${r.id}" opacity=".8" rx="5"`);const[tx,ty]=xy((a+c)/2,(b+d)/2);out+=`<g data-room="${r.id}" style="cursor:pointer">${text(tx,ty,roomNumber(r.id)+' · '+r.name,17,'#54704d','text-anchor="middle"')}</g>`;}
  for(const a of segments){const p=xy(...a[0]),q=xy(...a[1]);out+=`<path d="M${p.join(' ')}L${q.join(' ')}" stroke="#526050" stroke-width="1.6" stroke-opacity=".8" fill="none" pointer-events="none"/>`;}
  for(const window of apartmentWindows)out+=windowMark(window.bounds,xy,window.name);
  for(const door of apartmentDoors)out+=apartmentOpening(door,xy);
  if (layers) for (const room of project.rooms) {
    const c=config(project,room.id), [left,bottom,right,top]=room.region;
    const origin={'6':livingOrigin,'7':[5803,445],'8':hallOrigin,'9':balconyOrigin}[room.id];
    const locate=([x,y])=>origin?[origin[0]+x,origin[1]+y]:[left+x*(right-left)/c.room.width,bottom+y*((room.id==='1'?5995:top)-bottom)/c.room.length];
    if(layers.furniture) for(const item of furnitureFor(c)) {
      const [x,y]=xy(...locate([item.x,item.y+item.d]));
      const [x2,y2]=xy(...locate([item.x+item.w,item.y]));
      out+=rect(x,y,x2-x,y2-y,item.color??'#b9c7ad','data-room="'+room.id+'" opacity=".65"');
    }
    for(const point of pointsFor(project,room.id).filter(p=>pointVisible(p,layers))) {
      const [x,y]=xy(...locate(worldPoint(point,c)));
      out+='<circle data-room="'+room.id+'" data-apartment-point="'+e(point.id)+'" cx="'+x+'" cy="'+y+'" r="3.5" fill="'+(point.type==='water'?waterColor(point):point.type==='switch'?'#98659f':'#23679b')+'"><title>'+e(point.label??point.id)+'</title></circle>';
    }
    if(layers.lighting) for(const light of [...(c.lighting.ceilingFixtures??[]),...(ceilingLight(c)?[ceilingLight(c)]:[])]) {
      const [x,y]=xy(...locate([light.x,light.y]));out+='<circle cx="'+x+'" cy="'+y+'" r="6" fill="#efd58c" stroke="#a25418" data-room="'+room.id+'"/>';
    }
  }
  if (drawOverlay) out += drawOverlay(xy);
  out+=text(ox,h-15,'Голубые прямоугольники — дверные проёмы. Зелёная зона — прихожая с нишами.',11);return out+tail;
}
export function roomPlan(project,id,layers,selected){
  const c=config(project,id);
  if(id==='8')return hallPlan(project,c,layers,selected);
  const w=c.room.width,l=c.room.length,s=Math.min(650/w,620/l),ox=110,oy=60,W=w*s+250,H=l*s+150;
  const xy=(x,y)=>[ox+x*s,oy+(l-y)*s];let out=head(W,H);
  if(id==='6'){
    const livingXY=(x,y)=>xy(x-livingOrigin[0],y-livingOrigin[1]);
    out+=polygon(livingOutline,livingXY,'fill="#f9faf6" stroke="#839579" stroke-width="2"');
    for(const door of apartmentDoors.filter(door=>door.id==='living-room'||door.id==='balcony')){
      out+=apartmentOpening(door,livingXY);
    }
  }else if(id==='9'){
    const balconyXY=(x,y)=>xy(x-balconyOrigin[0],y-balconyOrigin[1]);
    out+=polygon(balconyOutline,balconyXY,'fill="#f9faf6" stroke="#839579" stroke-width="2"');
    out+=apartmentOpening(apartmentDoors.find(door=>door.id==='balcony'),balconyXY);
    for(const window of balconyWindows()){
      out+=windowMark([window.x,window.y-35,window.x+window.width,window.y+35],xy,window.name);
      const [wx,wy]=xy(window.x+window.width/2,window.y);
      out+=text(wx,wy+(window.wall==='B'?-13:20),window.name,12,'#527184','text-anchor="middle"');
    }
  }else out+=rect(ox,oy,w*s,l*s,'#f9faf6','stroke-width="4"');
  const window=roomWindow(c,id);
  if(window){
    out+=windowMark([window.x,window.y-45,window.x+window.width,window.y+45],xy,'Окно');
    const [wx,wy]=xy(window.x+window.width/2,window.y);
    out+=text(wx,wy-14,'ОКНО',11,'#527184','text-anchor="middle"');
  }
  if(id==='1'){
    const dw=c.furniture.door.width;out+=`<path d="M${ox+(w-dw)*s} ${oy+l*s}h${dw*s}" stroke="white" stroke-width="7"/>`;
    out+=text(ox+(w-dw/2)*s,oy+l*s+25,'ВХОД ↑',11);
  }
  if(c.furniture.bathroom){
    const door=roomDoors(c,id)[0], width=door.width, start=l-door.start-width, edge=ox+w*s;
    out+='<path d="M'+edge+' '+(oy+(l-start-width)*s)+'v'+width*s+'" stroke="white" stroke-width="7"/>';
    out+=text(edge+16,oy+(l-start-width/2)*s,'← Вход',12);
    out+=text(edge+16,oy+(l-start-width/2)*s+17,'Дверь наружу',11);
  }
  if(c.furniture.toilet){
    const door=roomDoors(c,id)[0].width, edge=ox+w*s;
    out+='<path d="M'+edge+' '+(oy+(l-door)*s/2)+'v'+door*s+'" stroke="white" stroke-width="7"/>';
    out+=text(edge+16,oy+l*s/2,'← Вход',12);
    out+=text(edge+16,oy+l*s/2+17,'Дверь наружу',11);
  }
  if(layers.furniture)for(const f of furnitureFor(c)){
    if(f.z>0&&f.kind!=='bidet-shower'&&f.id!=='toilet-washbasin')continue;const[x,y]=xy(f.x,f.y+f.d),sel=selected===f.id;
    out+=`<g data-module="${f.id}">${rect(x,y,f.w*s,f.d*s,sel?'#b8d1ad':f.color)}${text(x+f.w*s/2,y+f.d*s/2,f.kind==='cooker'?'':f.kind==='pullout'?f.d+' мм':f.name,11,'#52604c','text-anchor="middle"')}`;
    if(f.openWidth){
      out+=rect(x+f.w*s,y,(f.openWidth-f.w)*s,f.d*s,'none','stroke-dasharray="5 4"');
      out+=text(x+(f.w+f.openWidth)*s/2,y+16,'Диван разложен',10,'#728677','text-anchor="middle"');
    }
    if(f.kind==='fridge'&&f.front){
      if(f.front==='B'){
        out+=`<path data-fridge-front="B" d="M${x+4} ${y+3}h${f.w*s-8}" stroke="#536367" stroke-width="4"/>`;
        out+=text(x+f.w*s/2,y-7,'Дверца ↑',10,'#536367','text-anchor="middle"');
      }else if(f.front==='A'){
        out+=`<path data-fridge-front="A" d="M${x+3} ${y+4}v${f.d*s-8}" stroke="#536367" stroke-width="4"/>`;
      }
    }
    if(f.kind==='bed')for(const offset of [.1,.55]){
      out+=rect(x+f.w*s*.78,y+f.d*s*offset,f.w*s*.16,f.d*s*.32,'#f2f0e8','rx="4"');
    }
    if(f.kind==='sink')out+=`<ellipse cx="${x+f.w*s/2}" cy="${y+f.d*s/2+16}" rx="${f.w*s*.3}" ry="${f.d*s*.2}" fill="#f6faf9" stroke="#7b9ca5"/>`;
    if(f.kind==='cooker')for(const burner of cookerBurners(c)){const [bx,by]=xy(burner.x,burner.y);out+=`<circle cx="${bx}" cy="${by}" r="${s*burner.radius}" fill="none" stroke="#6c7b7f"/>`;}
    out+='</g>';
  }
  if(layers.furniture)for(const pipe of toiletPipes(c)){
    const [x,y]=xy(pipe.x,pipe.y);
    out+='<circle cx="'+x+'" cy="'+y+'" r="'+pipe.diameter*s/2+'" fill="'+pipe.color+'" stroke="white"><title>'+e(pipe.name)+'</title></circle>';
  }
  if(layers.furniture)for(const radiator of furnitureFor(c).filter(item=>item.kind==='radiator')){
    const [x,y]=xy(radiator.x,radiator.y+radiator.d);
    out+='<g data-radiator="true"><title>'+e(radiator.name)+'</title>'+
      rect(x,y,radiator.w*s,radiator.d*s,'#b9c4c8','fill-opacity=".8"')+'</g>';
  }
  const light=ceilingLight(c);
  if(layers.lighting&&light){
    const [x,y]=xy(light.x,light.y);out+=`<circle cx="${x}" cy="${y}" r="13" fill="white" stroke="#739253" stroke-width="2"/><path d="M${x-8} ${y-8}l16 16m0 -16l-16 16" stroke="#739253"/>`+text(x+20,y,'С1',13);
    if(c.lighting.underCabinet){const[a,b]=xy(600,600),[d,f]=xy(600,1650);out+=`<path d="M${a} ${b}L${d} ${f}" stroke="#71964d" stroke-width="5"/>`;}
  }
  for(const p of pointGroups(pointsFor(project,id).filter(point=>pointVisible(point,layers)))){const q=worldPoint(p,c);if(p.wall==='A')q[0]+=120;if(p.wall==='B'&&!p.depthOffset)q[1]-=120;if(p.wall==='C')q[0]-=120;if(p.wall==='D')q[1]=120;out+=point(...xy(q[0],q[1]),p,selected===p.id);}
  if(id!=='6')for(const door of roomDoors(c,id)){
    out+=opening(doorPlanBounds(door,c),xy,door.name??'Дверной проём',door.wall);
    if(door.swing==='in-right')out+=doorSwing([0,door.start],door.width,xy);
  }
  if(id==='6')return out+tail;
  out+=text(ox+w*s/2,oy+l*s+55,w+' мм',14,'#7a8c70','text-anchor="middle"');out+=text(15,oy+l*s/2,l+' мм',14);return out+tail;
}
function hallPlan(project,c,layers,selected){
  const s=.16, xy=(x,y)=>[65+(x-1887)*s,60+(2945-y)*s];
  let out=head(760,600);
  out+=polygon(hallOutline,xy,'fill="#f1f5ea" stroke="#839579" stroke-width="2"');
  if(layers.furniture)for(const item of furnitureFor(c)){
    if(item.kind==='panel'||item.kind==='low-voltage-panel'){
      const [x,y]=xy(item.x+hallOrigin[0],hallOrigin[1]+24);
      out+=rect(x,y,item.w*s,6,item.color,'data-panel="'+item.id+'"');
      out+=text(x+item.w*s/2,y-5,item.kind==='panel'?'Щиток':'Слаботочный щиток',11,'#527184','text-anchor="middle"');
      continue;
    }
    if(item.z!==0&&item.kind!=='mirror-door')continue;
    const [x,y]=xy(item.x+hallOrigin[0],item.y+item.d+hallOrigin[1]);
    if(item.kind==='robot'){
      out+='<circle cx="'+(x+item.w*s/2)+'" cy="'+(y+item.d*s/2)+'" r="'+item.w*s/2+'" fill="'+item.color+'" stroke="#67766e"/>';
    }else out+=rect(x,y,item.w*s,item.d*s,item.color);
    if(item.name&&item.kind!=='mirror-door')out+=text(x+item.w*s/2,y+item.d*s/2,item.name,11,'#52604c','text-anchor="middle"');
  }
  const doors=apartmentDoors.filter(door=>door.id!=='balcony');
  for(const door of doors)out+=opening(door.bounds,xy,door.name,door.id);
  for(const [x,y,label] of [[2200,2650,'Коридор'],[3180,2260,'Ниша 1'],[4070,2260,'Ниша 2'],[3830,1030,'Прихожая']]){
    out+=text(...xy(x,y),label,13,'#667760','text-anchor="middle"');
  }
  if(layers.lighting)for(const fixture of c.lighting.ceilingFixtures??[]){
    const [x,y]=xy(fixture.x+hallOrigin[0],fixture.y+hallOrigin[1]);
    out+='<circle cx="'+x+'" cy="'+y+'" r="11" fill="white" stroke="#739253" stroke-width="2"><title>'+e(fixture.label)+'</title></circle>';
    out+='<path d="M'+(x-6)+' '+(y-6)+'l12 12m0 -12l-12 12" stroke="#739253"/>';
    out+=text(x+16,y,fixture.id,12,'#527b35');
  }
  if(layers.electrical)for(const p of pointsFor(project,'8')){
    const [x,y]=worldPoint(p,c);
    out+=point(...xy(x+hallOrigin[0]+(p.wall==='A'?100:0),y+hallOrigin[1]),p,selected===p.id);
  }
  out+=text(65,573,'Проёмы показаны прямоугольниками. Контур и привязки предварительные.',12);
  return out+tail;
}
export function elevations(project,id,layers,selected,{wall:singleWall}={}){
  const c=config(project,id),{width:w,length:l,height:h}=c.room,s=Math.min(480/Math.max(w,l),365/h);
  const singleWidth=['A','C'].includes(singleWall)?l:w;
  const insetWidth=id==='6'&&singleWall==='A'?livingEntryReturn.length*s+50:0;
  const canvasWidth=singleWall?Math.max(650,180+singleWidth*s+insetWidth):1320;
  const canvasHeight=singleWall?230+h*s:1240;
  let out=head(canvasWidth,canvasHeight);
  const names=c.furniture.toilet
    ? ['А · За дверцами','Б · Боковая стена','В · Вход','Г · Боковая стена']
    : c.furniture.bathroom
      ? ['А · Ванна напротив входа','Б · Умывальник и зеркало','В · Стена с дверью','Г · Навесной шкафчик']
    : id==='9'
      ? ['А · Вход с гостиной','Б · Остекление со стороны улицы','В · Боковая стена','Г · Окно спальни']
    : id==='8'
      ? ['А · Выключатели санузлов','Б · Шкаф-купе в нишах','В · Выключатель кухни справа от входа','Г · Шкаф у входа']
    : id==='7'
      ? ['А · Вход в спальню','Б · Окно и рабочие столы','В · Кровать и тумбочки','Г · Шкаф и полки']
    : id==='6'
      ? ['А · Диван и рабочий стол','Б · Окно','В · Телевизор и кондиционер','Г · Вход и шкаф']
    : id==='1'
      ? ['А · Кухонный ряд','Б · Окно','В · Стол','Г · Вход и холодильник']
      : ['А · Стена','Б · Стена','В · Стена','Г · Стена'];
  const positions=singleWall?[[singleWall,85,120]]:[['A',85,140],['B',740,140],['C',85,730],['D',740,730]];
  for(const [index,[wall,x,y]] of positions.entries()){
    const name=names['ABCD'.indexOf(wall)];
    const ww=['A','C'].includes(wall)?l:w,z=a=>y+(h-a)*s;out+=text(x,y-80,name,17);out+=rect(x,y,ww*s,h*s,'#f9faf6');
    if(layers.furniture){
      for(const f of furnitureFor(c)){
        if(f.kind==='service-doors'){
          if(wall==='A'){
            out+=rect(x,z(h),ww*s,(h-f.z)*s,'none','style="stroke-dasharray:5 3"');
            const middle=x+ww*s/2;
            out+='<path d="M'+middle+' '+z(h)+'V'+z(f.z)+'" stroke="#9baa95" stroke-dasharray="5 3"/>';
          }
          continue;
        }
        let u,fw;
        if(f.wall){
          if(f.wall!==wall)continue;
          fw=['A','C'].includes(wall)?f.d:f.w;
          u=wall==='A'?f.y:wall==='B'?f.x:wall==='C'?l-f.y-f.d:w-f.x-f.w;
        }else if(wall==='A'&&f.x===0){u=f.y;fw=f.d;}else if(wall==='C'&&f.id==='table'){u=l-f.y-f.d;fw=f.d;}else continue;
        if(f.kind==='table'&&id!=='1'){
          const top=z(f.h);
          out+=rect(x+u*s,top,fw*s,32*s,f.color);
          for(const leg of [u+55,u+fw-90])out+=rect(x+leg*s,top+32*s,35*s,(f.h-32)*s,f.color);
          continue;
        }
        out+=`<g data-module="${f.id}">${rect(x+u*s,z(f.z+f.h),fw*s,f.h*s,selected===f.id?'#b8d1ad':f.color,f.kind==='gas-cabinet'?'fill-opacity=".2" stroke-dasharray="5 3"':f.kind==='low-voltage-panel'?'fill-opacity=".32"':f.kind==='mirror-door'?'fill-opacity=".64"':'')}${text(x+(u+fw/2)*s,z(f.z+f.h/2),f.kind==='gas-cabinet'?'Газовый шкаф · 500 × 900*':f.kind==='pullout'||f.kind==='prep'?String(fw):f.name,10,'#53664b','text-anchor="middle"')}</g>`;
        if(f.kind==='gas-cabinet'){
          const cut=meterCutout(c);
          if(cut)out+=rect(x+cut.x*s,z(f.z+cut.height),cut.width*s,cut.height*s,'#f9faf6','data-cutout="meter"');
        }
      }
    }
    const singleWindow=roomWindow(c,id);
    const windows=id==='9'?balconyWindows().filter(window=>window.wall===wall):
      singleWindow&&wall==='B'?[singleWindow]:[];
    for(const window of windows){
      const {width,sillHeight,height}=window;
      const offset=window.wall==='D'?w-window.x-width:window.x;
      out+=rect(x+offset*s,z(sillHeight+height),width*s,height*s,'#d6edf4','data-window="true"');
      const middle=x+(offset+width/2)*s;
      out+='<path d="M'+middle+' '+z(sillHeight+height)+'V'+z(sillHeight)+'" stroke="#5590a8"/>';
      out+=text(middle,z(sillHeight)+18,'Окно · '+width+' × '+height+' мм',12,'#527184','text-anchor="middle"');
    }
    if(layers.furniture&&wall==='A'){
      for(const pipe of toiletPipes(c)){
        out+='<g><title>'+e(pipe.name)+'</title>'+rect(x+(pipe.y-pipe.diameter/2)*s,y,pipe.diameter*s,h*s,pipe.color)+'</g>';
      }
      if(c.furniture.toilet){
        out+=text(x,z(0)+48,'Серый Ø110 · синий ХВС Ø32 · красный ГВС Ø32',12);
        out+=text(x,z(0)+67,'* Краны, фильтры и защита от протечек: зарезервировано место.',12);
      }
    }
    if(id==='9'&&wall==='A'){
      const doorway=apartmentDoors.find(door=>door.id==='balcony');
      const start=doorway.bounds[1]-balconyOrigin[1];
      out+=rect(x+start*s,z(Math.min(2100,h)),(doorway.bounds[3]-doorway.bounds[1])*s,Math.min(2100,h)*s,'#e5eef3','data-door="balcony"');
    }
    for(const door of roomDoors(c,id).filter(opening=>opening.wall===wall)){
      const doorHeight=Math.min(2100,h);
      out+=rect(x+door.start*s,z(doorHeight),door.width*s,doorHeight*s,'#e5eef3','data-door="'+wall+'"');
    }
    if(id==='1'&&wall==='D'){const d=c.furniture.door;out+=text(x+d.width*s/2,z(d.height/2),'Вход',13,'#7d8575','text-anchor="middle"');}
    if(id==='1'&&wall==='A'){
      if(layers.furniture){
        const radiator=furnitureFor(c).find(item=>item.kind==='radiator');
        const end=c.furniture.modules.reduce((sum,m)=>sum+m.width,0);
        const gap=radiator.y-end;
        out+=text(x,z(0)+50,'От нижнего ряда до батареи '+gap+' мм · минимум 100 мм',12,gap<100?'#b64236':'#52604c');
      }
      for(const path of gasPaths(c))out+='<polyline points="'+path.map(([u,h])=>(x+u*s)+','+z(h)).join(' ')+'" fill="none" stroke="#c59440" stroke-width="5"/>';
      const meter=gasMeter(c);
      out+='<circle data-gas-meter="round" cx="'+(x+meter.center*s)+'" cy="'+z(meter.height)+'" r="'+(meter.diameter*s/2)+'" fill="#e6dfcf" stroke="#a76908"><title>Газовый счётчик · размер условный</title></circle>';
      out+=text(x+c.gas.x*s,z(1600)-10,'Газ · ось 710 мм от окна',11,'#a76908');
      const clearance=cookerMeterClearance(c);
      out+=text(x+10,z(2050),'Горелка → счётчик ≈ '+Math.floor(clearance/10)*10+' мм'+(clearance<800?' · меньше 800 мм':' · по эскизу'),11,clearance<800?'#b64236':'#62716a');
      if(layers.lighting&&c.lighting.underCabinet)out+=`<path d="M${x+600*s} ${z(1480)}H${x+1650*s}" stroke="#71964d" stroke-width="4"/>`;
    }
    const visiblePoints=pointGroups(pointsFor(project,id).filter(p=>pointVisible(p,layers)));
    const wallPoints=visiblePoints.filter(p=>p.wall===wall&&!p.segment);
    out+=elevationDimensions(wallPoints,{x,y,width:ww,height:h,scale:s});
    for(const p of wallPoints){
      out+=elevationPoint(x+p.x*s,z(p.height),p,p.id===selected);
    }
    if(id==='6'&&wall==='A'){
      const inset=x+ww*s+24;
      out+=text(inset,y-80,'Простенок у входа',12);
      out+=rect(inset,y,livingEntryReturn.length*s,h*s,'#f9faf6');
      const insetPoints=visiblePoints.filter(p=>p.segment==='living-entry-return');
      out+=elevationDimensions(insetPoints,{x:inset,y,width:livingEntryReturn.length,height:h,scale:s});
      for(const p of insetPoints){
        out+=elevationPoint(inset+p.x*s,z(p.height),p,p.id===selected);
      }
    }
    out+=text(x,z(0)+28,`${ww} мм · пол 0`,12);if(id==='1'&&wall==='D')out+=text(x,z(0)+53,'Выключатель — в коридоре справа от входа в кухню.',11);
  }
  return out+tail;
}
