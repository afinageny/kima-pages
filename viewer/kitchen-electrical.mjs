import {upperKitchenCabinets,gasCabinet} from '../scripts/render.mjs';
import {apartmentDoors,hallOrigin,hallOutline} from './floor-layout.mjs';

// One-time migration, also applied to saved browser projects and inactive variants.
export function seedKitchenElectricalModel(model) {
  if(model.electricalLayoutVersion>=5)return;
  if(!(model.electricalLayoutVersion>=4))seedDiningOutlet(model);
  model.defaults.apronSocketOffset??=450;
  for(const point of model.points){
    if(!['Р6','Р7','Р15'].includes(point.id))continue;
    point.heightKey='apronSocketOffset';
    delete point.height;
  }
  model.electricalLayoutVersion=5;
}

function seedDiningOutlet(model){
  if(!(model.electricalLayoutVersion>=2))seedFridgeOutlet(model);
  const dining=model.points.find(p=>p.id==='Р11'&&p.wall==='C');
  if(dining){
    dining.anchor='tableCenter';
    dining.x=model.furniture.table.x+model.furniture.table.width/2;
    dining.label='По центру обеденного стола';
  }
  model.electricalLayoutVersion=4;
}

function seedFridgeOutlet(model){
  if(!model.electricalLayoutVersion)seedOriginalLayout(model);
  const outlet=model.points.find(p=>p.id==='Р15');
  if(outlet&&outlet.wall==='A'&&outlet.x===300){
    const fridgeEdge=model.furniture.door.width+(model.furniture.entryFridge?.width??600);
    const counterEdge=model.room.width-600;
    Object.assign(outlet,{wall:'D',x:(fridgeEdge+counterEdge)/2,label:'Фартук · над столешницей справа от холодильника'});
  }
  model.electricalLayoutVersion=2;
}

function seedOriginalLayout(model){
  const gas=gasCabinet(model);
  const uppers=upperKitchenCabinets(model);
  const last=uppers.at(-1);
  const update=(id,values)=>{
    const point=model.points.find(p=>p.id===id);
    if(point){Object.assign(point,values);delete point.height;delete point.anchor;}
  };
  update('Р6',{x:gas?gas.x+gas.width/2:2250,label:'Фартук · по центру шкафа газового узла · место согласовать с электриком',provisional:true});
  update('Р7',{x:last?last.x+last.width/2:2775,label:'Фартук · по центру крайнего шкафа'});
  update('Р13',{x:model.room.length-800,label:'Нижний блок · 800 мм от входной стены, вне полотна двери 600 мм'});
  if(!model.points.some(p=>p.id==='Р14'))model.points.push({id:'Р14',wall:'D',x:model.room.width-200,heightKey:'plinthSocketHeight',count:1,label:'У плинтуса · 200 мм от угла, вне корпуса холодильника'});
  if(!model.points.some(p=>p.id==='Р15'))model.points.push({id:'Р15',wall:'A',x:300,heightKey:'apronSocketHeight',count:1,label:'Справа от холодильника · по центру угловой секции'});
  model.points=model.points.filter(p=>p.id!=='В1');
  model.lighting.switchRoomId='8';

}

export function seedKitchenElectrical(project) {
  const kitchen=project.rooms.find(r=>r.id==='1')?.model;
  const hall=project.rooms.find(r=>r.id==='8')?.model;
  if(!kitchen||!hall)return;
  project.defaults.apronSocketOffset??=450;
  seedKitchenElectricalModel(kitchen);
  for(const model of Object.values(project.kitchenVariants?.models??{}))seedKitchenElectricalModel(model);
  if(project.kitchenElectricalVersion===2)return;
  // Include the actual corridor branch leading to the kitchen in its elevations.
  hall.room.length=Math.max(hall.room.length,...hallOutline.map(([,y])=>y-hallOrigin[1]));
  const door=apartmentDoors.find(d=>d.id==='kitchen');
  const edge=door.bounds[1]-hallOrigin[1];
  const control=hall.points.find(p=>p.id==='В1')??{id:'В1'};
  Object.assign(control,{
    type:'switch',wall:'C',x:hall.room.length-edge+150,
    doorTrimEdge:hall.room.length-edge,doorTrimSide:1,
    depthOffset:hall.room.width-(door.bounds[2]-hallOrigin[0]),
    heightKey:'switchHeight',keys:2,socketUnderSwitch:false,
    label:'Свет кухни / подсветка · в коридоре справа от входа в кухню'
  });
  if(!hall.points.includes(control))hall.points.push(control);
  project.kitchenElectricalVersion=2;
}
