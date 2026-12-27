import {seedEntryFridge} from '../scripts/render.mjs';

export function initializeKitchenVariants(project){
  if(project.kitchenVariants){
    const variants=project.kitchenVariants;
    if(!variants.tableAgainstFridge){
      const second=variants.models['2'];
      const fridge=second?.furniture.standaloneFridge;
      if(fridge)second.furniture.table.x=fridge.windowGap+fridge.depth+400;
      if(variants.active==='2'){
        const current=project.rooms.find(room=>room.id==='1')?.model;
        if(current&&fridge)current.furniture.table.x=fridge.windowGap+fridge.depth+400;
      }
      variants.tableAgainstFridge=true;
    }
    if(!variants.entryFridgeDefault){
      const room=project.rooms.find(room=>room.id==='1');
      variants.models[variants.active]=structuredClone(room.model);
      seedEntryFridge(variants.models['1']);
      room.model=structuredClone(variants.models['1']);
      variants.active='1';
      variants.entryFridgeDefault=true;
    }
    if(!variants.firstTableCorner){
      variants.models['1'].furniture.table.x=400;
      if(variants.active==='1')project.rooms.find(room=>room.id==='1').model.furniture.table.x=400;
      variants.firstTableCorner=true;
    }
    return;
  }
  const kitchen=project.rooms.find(room=>room.id==='1')?.model;
  if(!kitchen)return;
  seedEntryFridge(kitchen);
  kitchen.furniture.table.x=400;
  const second=structuredClone(kitchen);
  delete second.furniture.entryFridge;
  const fridge=second.furniture.modules.find(module=>['fridge','corner'].includes(module.kind));
  if(fridge)Object.assign(fridge,{kind:'cabinet',label:'Рабочая столешница / хранение'});
  second.furniture.standaloneFridge={width:680,depth:650,height:2000,windowGap:100};
  second.furniture.table.x=1150;
  const dining=second.points.find(p=>p.anchor==='tableCenter');
  if(dining)dining.x=second.furniture.table.x+second.furniture.table.width/2;
  const outlet=second.points.find(point=>point.id==='Р1');
  if(outlet){
    Object.assign(outlet,{wall:'C',x:850,heightKey:'lowerSocketHeight',label:'Холодильник у окна · рядом с корпусом'});
    delete outlet.height;delete outlet.anchor;
  }
  project.kitchenVariants={active:'1',entryFridgeDefault:true,tableAgainstFridge:true,firstTableCorner:true,models:{'1':structuredClone(kitchen),'2':second}};
}

export function switchKitchenVariant(project,id){
  initializeKitchenVariants(project);
  const variants=project.kitchenVariants;
  if(!variants?.models[id])throw Error('Неизвестный вариант кухни');
  const room=project.rooms.find(room=>room.id==='1');
  variants.models[variants.active]=structuredClone(room.model);
  room.model=structuredClone(variants.models[id]);
  variants.active=id;
}
