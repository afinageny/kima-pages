import {apartmentDoors, balconyOrigin, hallOrigin, livingOrigin} from './floor-layout.mjs';
import {ceilingLight, config, pointsFor, worldPoint} from './model.mjs';

const origins = {'6': livingOrigin, '7': [5803, 445], '8': hallOrigin, '9': balconyOrigin};
const doorCenter = id => {
  const [left, bottom, right, top] = apartmentDoors.find(door => door.id === id).bounds;
  return [(left + right) / 2, (bottom + top) / 2];
};

export function additionalWiring(project, panel) {
  const rooms = new Map(project.rooms.map(room => [room.id, room]));
  const data = new Map(project.rooms.map(room => {
    const c = config(project, room.id);
    const [left, bottom, right, top] = room.region;
    const [x, y] = origins[room.id] ?? [left, bottom];
    const scaled = !origins[room.id];
    const sx = scaled ? (right - left) / c.room.width : 1;
    const sy = scaled ? ((room.id === '1' ? 5995 : top) - bottom) / c.room.length : 1;
    const locate = ([px, py]) => [x + px * sx, y + py * sy];
    const points = pointsFor(project, room.id).map(point => ({
      ...point, position: locate(worldPoint(point, c))
    }));
    const chandelier = ceilingLight(c);
    const fixtures = [...(c.lighting.ceilingFixtures ?? []), ...(chandelier ? [chandelier] : [])];
    const lights = fixtures.map(fixture => ({
      ...fixture, position: locate([fixture.x, fixture.y]), height: c.room.height, label: fixture.label ?? 'Потолочный светильник'
    }));
    return [room.id, {c, locate, points, lights}];
  }));
  const hall = data.get('8');
  const panelHeight = hall?.c.furniture.hallPanel?.centerHeight ?? 1500;
  const find = (room, id) => data.get(room)?.points.find(point => point.id === id);
  const sockets = room => data.get(room)?.points.filter(
    point => !point.type || point.type === 'socket'
  ) ?? [];
  const circuits = [];
  const add = (id, kind, name, paths, terminals) => {
    if (paths.length) circuits.push({id, kind, name, paths, terminals});
  };
  const lane = (source, x, y) => [source, [source[0], y], [x, y]];
  const connect = (from, to) => [from, [from[0], to[1]], to];
  const chain = (feed, points) => {
    const path = [...feed];
    for (const point of points) path.push(...connect(path.at(-1), point.position).slice(1));
    return path;
  };
  const sanitaryFeed = (door, x, y) => {
    const [doorX, doorY] = doorCenter(door);
    return [...lane(panel, x, y), [x, doorY], [doorX, doorY], [doorX - 150, doorY]];
  };
  const kitchenFeed = (x, y) => {
    const [doorX, doorY] = doorCenter('kitchen');
    return [...lane(panel, x, y), [x, doorY], [doorX, doorY], [doorX, 3100]];
  };

  const hallSockets = sockets('8');
  const hallBox = find('8', 'П-Р1') ?? hallSockets[0];
  const hallRailY = 680;
  const hallSocketXs = hallSockets.map(point => point.position[0]);
  add('QF12', 'sockets', 'Прихожая · розетки', hallBox ? [
    chain(lane(panel, hallBox.position[0], 610), [hallBox]),
    [[hallBox.position[0], Math.min(hallBox.position[1], hallRailY)],
      [hallBox.position[0], Math.max(hallBox.position[1], hallRailY)]],
    [[Math.min(...hallSocketXs), hallRailY], [Math.max(...hallSocketXs), hallRailY]],
    ...hallSockets.filter(point => point !== hallBox)
      .map(point => [[point.position[0], hallRailY], point.position])
  ] : [], hallBox ? [{...hallBox, junction: 'РК12'}, ...hallSockets.filter(point => point !== hallBox)] : []);

  const hallControl = find('8', 'П-В1');
  const hallLights = hall?.lights ?? [];
  const bathroomControl = find('8', 'СУ-В1');
  const toiletControl = find('8', 'СУ-В2');
  const lighting = (feed, control, fixtures, onward = []) => {
    if (!control || !fixtures.length) return [];
    return [chain(feed, [control]), chain([control.position, ...onward], fixtures)];
  };
  const bathroomLights = [...(data.get('3')?.lights ?? []), ...(
    data.get('3')?.points.filter(point => point.type === 'wire') ?? []
  )];
  const toiletLights = data.get('2')?.lights ?? [];
  const hallPaths = hallControl
    ? lighting(lane(panel, hallControl.position[0], 990), hallControl, hallLights)
    : [];
  add('QF11', 'light', 'Прихожая · свет', hallPaths,
    hallPaths.length ? [hallControl, ...hallLights] : []);

  for (const [roomId, door, id, control, lights, title] of [
    ['3','bathroom','QF21',bathroomControl,bathroomLights,'Ванная'],
    ['2','toilet','QF31',toiletControl,toiletLights,'Туалет']
  ]) {
    const room = data.get(roomId); if (!room) continue;
    const points = sockets(roomId);
    const floorZ = 30;
    const [left,bottom,right,top]=rooms.get(roomId).region;
    // The accessible switch box is the room's distribution point.
    const boxPosition=control?.position??points[0]?.position??room.locate([0,500]);
    const boxHeight=control?.height??points[0]?.height??900;
    const box={position:boxPosition,height:boxHeight,junction:'РК'+id.slice(2),label:title+' · соединения в подрозетнике выключателя'};
    const at=(p,z)=>[...p,z];
    const corridorX=roomId==='3'?2070:2110;
    const feedY=roomId==='3'?650:690;
    const paths3d=[{from:'Щит',to:box.junction,kind:'sockets',points:[
      at(panel,panelHeight),at([panel[0],panel[1]+(roomId==='3'?0:40)],panelHeight),
      at([panel[0],panel[1]+(roomId==='3'?0:40)],floorZ),
      [panel[0],feedY,floorZ],[corridorX,feedY,floorZ],
      [corridorX,boxPosition[1],floorZ],at(boxPosition,floorZ),at(boxPosition,boxHeight)]}];
    let previous={...box,id:box.junction};
    const door=doorCenter(roomId==='3'?'bathroom':'toilet');
    for(const [index,point] of points.entries()) {
      const railX=right-60-index*32;
      const start=previous.position;
      const route=index===0
        ? [at(start,previous.height),[start[0]+32,start[1],previous.height],
          [start[0]+32,start[1],floorZ],[start[0]+32,door[1],floorZ],
          [railX,door[1],floorZ],[railX,point.position[1],floorZ],at(point.position,floorZ),at(point.position,point.height)]
        : [at(start,previous.height),[railX,start[1],previous.height],[railX,start[1],floorZ],
          [railX,point.position[1],floorZ],[railX,point.position[1],point.height],at(point.position,point.height)];
      paths3d.push({from:previous.id,to:point.id,kind:'sockets',points:route});previous=point;
    }
    if(control)for(const [index,light] of lights.entries()) {
      const ceiling=room.c.room.height,height=light.height??ceiling;
      const insideX=right-24-index*32;
      const wallOutput=light.type==='wire';
      const route=wallOutput
        ? [at(control.position,control.height),[insideX,control.position[1],control.height],
          [insideX,light.position[1],control.height],[light.position[0],light.position[1],control.height],at(light.position,height)]
        : [at(control.position,control.height),at(control.position,ceiling),
          [insideX,control.position[1],ceiling],[insideX,light.position[1],ceiling],at(light.position,ceiling),at(light.position,height)];
      paths3d.push({from:control.id,to:light.id??light.label,kind:'light',points:parallelCable(route,0)});
    }
    for(const path of paths3d)path.points=parallelCable(path.points,0);
    const paths=paths3d.map(path=>path.points.map(([x,y])=>[x,y]));
    add(id,'sockets',title,paths,[box,...points,...(control&&lights.length?[control,...lights]:[])]);
    circuits.at(-1).paths3d=paths3d;

  }

  const sanitary=circuits.find(c=>c.id==='QF21');
  const toiletIndex=circuits.findIndex(c=>c.id==='QF31');
  if(sanitary && toiletIndex>=0){
    const toilet=circuits.splice(toiletIndex,1)[0];
    const source=sanitary.terminals.find(p=>p.junction);
    const target=toilet.terminals.find(p=>p.junction);
    // The adjacent switch boxes are linked in the wall, without a second panel feeder.
    const link={from:source.junction,to:target.junction,kind:'sockets',points:[
      [...source.position,source.height],
      [source.position[0],target.position[1],source.height],
      [...target.position,target.height]
    ]};
    toilet.paths3d[0]=link;
    sanitary.paths3d.push(...toilet.paths3d);
    sanitary.paths=sanitary.paths3d.map(path=>path.points.map(([x,y])=>[x,y]));
    sanitary.terminals.push(...toilet.terminals);
    sanitary.name='Санузел';
  }

  const kitchen = data.get('1');
  if (kitchen) {
    const control = find('1', kitchen.c.lighting.switchId) ?? kitchen.points.find(point => point.type === 'switch');
    const lights = [...kitchen.lights];
    const underCabinet = kitchen.c.lighting.underCabinet;
    const strip = {position: kitchen.locate([600, 600]), label: 'Подсветка столешницы'};
    const paths = lighting(kitchenFeed(2470, 910), control, lights);
    if (control && underCabinet) {
      paths.push(connect(control.position, strip.position), [strip.position, kitchen.locate([600, 1650])]);
    }
    add('QF41', 'light', 'Кухня · свет', paths,
      paths.length ? [control, ...lights, ...(underCabinet ? [strip] : [])] : []);

    const appliances = sockets('1').filter(point => ['Р1', 'Р2'].includes(point.id));
    const points = sockets('1').filter(point => !appliances.includes(point));
    add('QF43', 'sockets', 'Кухня · холодильник и посудомойка', appliances.length ? [
      chain([...kitchenFeed(2630, 1030), [557, 3100]], appliances.toSorted((a, b) =>
        a.position[1] - b.position[1]))
    ] : [], appliances.map(point => point === appliances[0] ? {...point, junction: 'РК43'} : point));
    const kitchenBox = points.find(point => point.id === 'Р14') ?? points[0];
    const entry = kitchenBox ? chain(kitchenFeed(2550, 970), [kitchenBox]) : [];
    const [left, bottom, right] = rooms.get('1').region;
    const middle = (left + right) / 2;
    const leftSide = points.filter(point => point !== kitchenBox && point.position[0] < middle);
    const rightSide = points.filter(point => point !== kitchenBox && point.position[0] >= middle);
    const kitchenBranch = (x, terminals) => {
      if (!terminals.length) return [];
      const railY = bottom + 320;
      const terminalY = terminals.map(point => point.position[1]);
      const rail = [[x, Math.min(railY, ...terminalY)], [x, Math.max(railY, ...terminalY)]];
      return [connect(entry.at(-1), [x, railY]), rail,
        ...terminals.map(p => [[x, p.position[1]], p.position])];
    };
    add('QF42', 'sockets', 'Кухня · розетки', points.length ? [
      entry, ...kitchenBranch(left + 260, leftSide), ...kitchenBranch(right - 210, rightSide)
    ] : [], points.map(point => point === kitchenBox ? {...point, junction: 'РК42'} : point));
  }

  for (const [targetId, branchIds] of [['QF12',['QF11']],['QF42',['QF41']]]) {
    const target=circuits.find(c=>c.id===targetId); if(!target) continue;
    const box=target.terminals.find(p=>p.junction)??target.terminals[0];
    for(const id of branchIds) {
      const index=circuits.findIndex(c=>c.id===id); if(index<0) continue;
      const branch=circuits.splice(index,1)[0];
      branch.paths[0]=id==='QF43'?chain([box.position],branch.terminals):connect(box.position,branch.terminals[0].position);
      target.paths.push(...branch.paths); target.terminals.push(...branch.terminals);
    }
    target.name=targetId==='QF12'?'Прихожая':'Кухня';
  }

  const livingDoor = doorCenter('living-room');
  const livingFeed = (source, x, y) => [...lane(source, x, y), [x, livingDoor[1]], [x, 2210]];
  if(data.has('9')){
    const door=doorCenter('balcony');
    const socket={id:'QF62',position:[5910,door[1]],height:project.defaults.lowerSocketHeight,
      label:'розетка на балконе · место предварительное',provisional:true};
    const balconyPoints=sockets('9');
    const feed=[...livingFeed(panel,5200,1160),[5200,door[1]],[door[0],door[1]],socket.position];
    add('QF62','balcony','Балкон · отдельная линия',[
      feed,...balconyPoints.map(point=>connect(socket.position,point.position))
    ],[socket,...balconyPoints]);
  }
  const networkPanel = hall?.c.furniture.lowVoltagePanel;
  const network = networkPanel && [hallOrigin[0] + networkPanel.centerX, hallOrigin[1]];
  if (network) {
    for (const room of ['6', '7']) {
      const points = data.get(room)?.points.filter(point => point.type === 'ethernet') ?? [];
      for (const [index, point] of points.entries()) {
        const offset = index * 100;
        const [x, y] = point.position;
        const [doorX, doorY] = doorCenter('children-room');
        const feed = room === '6'
          ? [...livingFeed(network, 4800 + offset, 1400 + offset), [4800 + offset, 2950]]
          : [...lane(network, 5580, 1520), [5580, doorY], [doorX, doorY], [6020, doorY]];
        add(point.id, 'network', 'Ethernet · ' + point.label,
          [[...feed, [feed.at(-1)[0], y], [x, y]]], [point]);
      }
    }
  }
  return {circuits, network};
}

// Offset the horizontal route perpendicular to each segment, joining corners once.
export function parallelCable(points, offset) {
  const clean=[];
  for(const point of points) {
    if(clean.length && point.every((v,i)=>Math.abs(v-clean.at(-1)[i])<.01))continue;
    clean.push(point);
    while(clean.length>=3){
      const [a,b,c]=clean.slice(-3),u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-b[i]);
      const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      if(Math.hypot(...cross)>.01)break;
      clean.splice(clean.length-2,1);
      if(clean.length>=2 && clean.at(-1).every((n,i)=>Math.abs(n-clean.at(-2)[i])<.01))clean.pop();
    }
  }
  if(clean.length<2)return clean;
  const plan=[];const indices=[];
  for(const [x,y] of clean){
    if(!plan.length||Math.hypot(x-plan.at(-1)[0],y-plan.at(-1)[1])>.01)plan.push([x,y]);
    indices.push(plan.length-1);
  }
  const normals=plan.slice(1).map((p,i)=>{const dx=p[0]-plan[i][0],dy=p[1]-plan[i][1],l=Math.hypot(dx,dy);return [-dy/l,dx/l];});
  const shifted=plan.map((p,i)=>{
    const a=normals[Math.max(0,i-1)]??[1,0],b=normals[Math.min(i,normals.length-1)]??a;
    const denominator=1+a[0]*b[0]+a[1]*b[1];
    const delta=denominator>.01?[(a[0]+b[0])/denominator,(a[1]+b[1])/denominator]:a;
    return [p[0]+offset*delta[0],p[1]+offset*delta[1]];
  });
  const routed=clean.map((p,i)=>[...shifted[indices[i]],p[2]]);
  return [clean[0],...routed,clean.at(-1)];
}
