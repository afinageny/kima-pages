import {normalizeRoute,readRoute,writeRoute} from './route.mjs';
import {seedToilet} from './toilet.mjs';
import {fields} from '../scripts/render.mjs';
import {initializeKitchenVariants,switchKitchenVariant} from './kitchen-variants.mjs';
import {elevationPrintPages,allElevationPrintPages} from './print.mjs';
import {createProject,restoreProjectRooms,roomNumber,validateProject,config,pointsFor,addPoint} from './model.mjs';
import {apartmentPlan,roomPlan,elevations,wiringPlan} from './drawings.mjs';
const $=s=>document.querySelector(s),KEY='kima-apartment-v1';
const [kitchen,geometry]=await Promise.all(['../model/kitchen.json','../model/apartment-geometry.json'].map(async url=>{const r=await fetch(url);if(!r.ok)throw Error('Не удалось загрузить '+url);return r.json();}));
let project=createProject(kitchen),roomId='1',view='plan',selected=null,scene=null,sceneModule=null,renderJob=0;
let layers={furniture:true,electrical:true,lighting:true,plumbing:true};
try{const saved=localStorage.getItem(KEY);if(saved){const p=restoreProjectRooms(JSON.parse(saved));validateProject(p);project=seedToilet(p);$('#save-status').textContent='Восстановлено из браузера';}}catch(e){$('#message').textContent='Сохранение браузера не загружено: '+e.message;}
function message(s){$('#message').textContent=s;}
function saveLocal(){try{localStorage.setItem(KEY,JSON.stringify(project));$('#save-status').textContent='Сохранено в этом браузере';}catch{$('#save-status').textContent='Скачайте JSON для сохранения';}}
function mutate(fn){const before=structuredClone(project);try{fn();validateProject(project);saveLocal();message('');render();}catch(e){project=before;message(e.message);render();}}
function field(parent,title,value,handler,{step=10,min=0}={}){const label=document.createElement('label');label.className='field';const span=document.createElement('span');span.textContent=title;const input=document.createElement('input');input.type='number';input.value=value;input.min=min;input.step=step;input.onchange=()=>{if(input.value===''){message('Введите число');return;}handler(Number(input.value));};label.append(span,input);parent.append(label);}
function navigate(nextRoom, nextView, method = 'pushState') {
  const route = normalizeRoute(nextRoom, nextView, project.rooms);
  if (route.roomId !== roomId) {
    selected = null;
    if (scene) scene.needsFit = true;
  }
  ({roomId, view} = route);
  const url = writeRoute(new URL(location.href), route);
  if (url.href !== location.href) history[method](null, '', url);
  return render();
}
function chooseRoom(id) {
  return navigate(id, isEngineeringView() ? 'plan' : view);
}
function restoreRoute() {
  const route = readRoute(new URL(location.href), project.rooms);
  return navigate(route.roomId, route.view, 'replaceState');
}
window.addEventListener('popstate', restoreRoute);
function props(){
  const defaults=$('#defaults');defaults.replaceChildren();for(const[key,title]of Object.entries(fields))field(defaults,title,project.defaults[key],v=>mutate(()=>project.defaults[key]=v));$('#auto-socket').checked=project.defaults.socketUnderSwitch;
  const dimensions=$('#dimensions');dimensions.replaceChildren();const selection=$('#selection');selection.replaceChildren();
  if(roomId==='all'){selection.textContent='Контур и 3D квартиры импортированы из DAE. Выберите помещение в списке или на плане.';return;}
  const c=config(project,roomId),r=project.rooms.find(r=>r.id===roomId);
  if(roomId==='1'){
    initializeKitchenVariants(project);
    const label=document.createElement('label');label.className='field';label.textContent='Вариант кухни';
    const select=document.createElement('select');
    select.add(new Option('1 · Холодильник на повороте у входа','1'));
    select.add(new Option('2 · Холодильник у окна, у стола','2'));
    select.value=project.kitchenVariants.active;
    select.onchange=()=>mutate(()=>{switchKitchenVariant(project,select.value);selected=null;if(scene)scene.needsFit=true;});
    label.append(select);selection.append(label);
  }
  for(const[key,title]of Object.entries({width:'Ширина',length:'Длина',height:'Высота'}))field(dimensions,title,c.room[key],v=>mutate(()=>r.model.room[key]=v),{min:500});
  const heading=document.createElement('h3'),info=document.createElement('p');selection.append(heading,info);
  const p=pointsFor(project,roomId).find(p=>p.id===selected),source=r.model.points.find(p=>p.id===selected);
  if(p){heading.textContent=p.id+' · '+p.label;info.textContent=p.type==='switch'?(p.keys===1?'Одна клавиша. ':'Две клавиши. ')+(p.indicator==='locator'?'Подсветка при выключенном свете. ':'')+'Высота наследуется или задаётся отдельно.':p.type==='wire'?'Вывод кабеля. Высота от чистого пола.':p.type==='water'?'Водорозетка. Положение и высота предварительные.':p.type==='ethernet'?'Точка Ethernet. Кабель от слаботочного щитка.':'Высота от чистого пола. Синим показана точка, ×2 означает двойной блок.';
    if(!source){info.textContent='Автоматическая розетка под выключателем. Высота берётся из «Нижние розетки».';return;}
    const wallLabel=document.createElement('label');wallLabel.className='field';wallLabel.textContent='Стена';const sel=document.createElement('select');for(const w of ['A','B','C','D'])sel.add(new Option(w,w));if(source.segment)sel.add(new Option('Простенок','return'));sel.value=source.segment?'return':source.wall;sel.onchange=()=>mutate(()=>{if(sel.value==='return')return;delete source.segment;source.wall=sel.value;source.x=Math.min(source.x,['A','C'].includes(source.wall)?c.room.length:c.room.width);delete source.anchor;});wallLabel.append(sel);selection.append(wallLabel);
    field(selection,'От левого края стены',p.x,v=>mutate(()=>{source.x=v;delete source.anchor;}));field(selection,'Своя высота',p.height,v=>mutate(()=>source.height=v));
    if(p.type==='switch'){
      const label=document.createElement('label');label.className='field';label.textContent='Край наличника от левого угла, мм';
      const edge=document.createElement('input');edge.type='number';edge.min=0;edge.step=10;
      edge.value=source.doorTrimEdge??'';edge.placeholder='Указать после выбора двери';
      edge.onchange=()=>mutate(()=>{
        if(edge.value===''){source.x=p.x;delete source.doorTrimEdge;delete source.doorTrimSide;}
        else {source.doorTrimEdge=Number(edge.value);source.doorTrimSide??=1;}
      });label.append(edge);selection.append(label);
      if(Number.isFinite(source.doorTrimEdge)){
        const direction=document.createElement('select');
        direction.add(new Option('Справа от наличника на развёртке','1'));
        direction.add(new Option('Слева от наличника на развёртке','-1'));
        direction.value=String(source.doorTrimSide??1);
        direction.onchange=()=>mutate(()=>source.doorTrimSide=Number(direction.value));selection.append(direction);
      }
    }
    if(source.height!==undefined){const btn=document.createElement('button');btn.textContent='Вернуть общую высоту';btn.onclick=()=>mutate(()=>{delete source.height;if(!source.heightKey)source.heightKey=source.type==='switch'?'switchHeight':'lowerSocketHeight';});selection.append(btn);}
    if(p.type!=='switch'&&p.type!=='wire'&&p.type!=='water'&&p.type!=='ethernet')field(selection,'Число розеток',p.count??1,v=>mutate(()=>{if(!Number.isInteger(v)||v<1||v>6)throw Error('От 1 до 6 розеток');source.count=v;}),{min:1,step:1});
    const remove=document.createElement('button');remove.textContent='Удалить точку';remove.onclick=()=>mutate(()=>{r.model.points=r.model.points.filter(q=>q.id!==source.id);selected=null;});selection.append(remove);
  }else if(selected?.startsWith('module-')){
    const m=c.furniture.modules[Number(selected.split('-')[1])];heading.textContent=m.label;info.textContent='Ширина меняет план, 3D и развёртку. Порядок нижнего ряда сохраняется.';field(selection,'Ширина модуля',m.width,v=>mutate(()=>{if(v<100)throw Error('Модуль слишком узкий');m.width=v;}),{min:100});
  }else if(selected==='table'&&roomId==='1'){
    heading.textContent='Обеденный стол';info.textContent='Стол у правой стены. Размеры предварительные.';field(selection,'Длина стола',c.furniture.table.width,v=>mutate(()=>c.furniture.table.width=v),{min:400});field(selection,'От оконной стены',c.furniture.table.x,v=>mutate(()=>c.furniture.table.x=v));
  }else{
    heading.textContent=roomId==='2'?'Туалет · техническая ниша':r.approximate?'Помещение ещё не спроектировано':'Кухня · текущая компоновка';info.textContent=roomId==='2'?'Бойлер и блок из трёх розеток за дверцами. Положение предварительное.':r.approximate?'Размеры отдельного вида приблизительные. Геометрия всей квартиры доступна в «Вся квартира». Можно начать с добавления электроточек.':'Выберите розетку, выключатель или нижний шкаф на плане, в 3D или на развёртке.';
    for(const[type,label]of [['socket','+ Розетка'],['switch','+ Выключатель']]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>mutate(()=>selected=addPoint(project,roomId,type));selection.append(b);}
  }
}
const engineeringLinks = document.querySelectorAll('[data-engineering]');
function isEngineeringView() {
  return [...engineeringLinks].some(link => link.dataset.engineering === view);
}
for (const link of engineeringLinks) {
  link.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(roomId, link.dataset.engineering);
  });
}
function renderEngineering() {
  const active = isEngineeringView();
  $('#room-content').hidden = active;
  $('#engineering-content').hidden = !active;
  $('.properties').hidden = active;
  $('.workspace').classList.toggle('engineering-open', active);
  for (const link of engineeringLinks) {
    const target = link.dataset.engineering;
    const selected = view === target;
    link.href = writeRoute(new URL(location.href), {roomId, view: target}).href;
    link.classList.toggle('active', selected);
    if (selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    document.getElementById(target).hidden = !selected;
  }
  return active;
}
const wiringCanvas = $('#wiring-plan');
const wiringLines = $('#wiring-lines');
const wiringAll = $('#wiring-all');
const wiringStorageKey = 'kima-wiring-hidden-circuits';
const hiddenCircuits = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(wiringStorageKey));
  if (Array.isArray(saved)) {
    for (const id of saved) {
      if (typeof id === 'string') hiddenCircuits.add(id);
    }
  }
} catch {
  // Keep all circuits visible when browser storage cannot be read.
}

function syncWiringCheckbox(parent, children) {
  const checked = [...children].filter(child => child.checked).length;
  parent.disabled = children.length === 0;
  parent.checked = checked > 0 && checked === children.length;
  parent.indeterminate = checked > 0 && checked < children.length;
}

const wiringViewStorageKey='kima-wiring-view';
let wiringScene=null,wiring3d=false,wiring3dJob=0;
try{wiring3d=localStorage.getItem(wiringViewStorageKey)==='3d';}catch{}
function syncWiringView(){
  $('#wiring-plan').hidden=wiring3d;
  $('#wiring-three').hidden=!wiring3d;
  $('#wiring-3d-note').hidden=!wiring3d;
  $('#wiring-3d-toggle').textContent=wiring3d?'Показать план':'Показать в 3D';
}
syncWiringView();
async function renderWiring3d(){
  if(!wiring3d)return;const job=++wiring3dJob;
  try{const {SceneView}=await import('./scene.mjs');if(job!==wiring3dJob||!wiring3d)return;
    wiringScene??=new SceneView($('#wiring-three'),()=>{});wiringScene.showWiring(project,geometry,hiddenCircuits);
  }catch(error){message('3D недоступен: '+error.message);}
}
$('#wiring-3d-toggle').onclick=()=>{
  wiring3d=!wiring3d;
  try{localStorage.setItem(wiringViewStorageKey,wiring3d?'3d':'plan');}catch{}
  syncWiringView();renderWiring3d();
};
function filterWiring() {
  renderWiring3d();
  for (const circuit of wiringCanvas.querySelectorAll('.wiring-circuit')) {
    circuit.style.display = hiddenCircuits.has(circuit.dataset.circuit) ? 'none' : '';
  }
  for (const room of wiringLines.querySelectorAll('fieldset')) {
    syncWiringCheckbox(room.querySelector('[data-wiring-room]'), room.querySelectorAll('[data-wiring-line]'));
  }
  syncWiringCheckbox(wiringAll, wiringLines.querySelectorAll('[data-wiring-line]'));
}

function setWiringLines(lines, show) {
  for (const checkbox of lines) {
    checkbox.checked = show;
    if (show) hiddenCircuits.delete(checkbox.value);
    else hiddenCircuits.add(checkbox.value);
  }
  try {
    localStorage.setItem(wiringStorageKey, JSON.stringify([...hiddenCircuits]));
  } catch {
    // The filter stays usable when browser storage is unavailable.
  }
  filterWiring();
}

wiringLines.onchange = ({target}) => {
  const lines = target.hasAttribute('data-wiring-room')
    ? target.closest('fieldset').querySelectorAll('[data-wiring-line]')
    : [target];
  setWiringLines(lines, target.checked);
};
wiringAll.onchange = () => setWiringLines(wiringLines.querySelectorAll('[data-wiring-line]'), wiringAll.checked);

function renderWiring() {
  wiringCanvas.innerHTML = wiringPlan(project, geometry);
  const circuits = [...wiringCanvas.querySelectorAll('.wiring-circuit')];
  circuits.sort((a, b) => a.dataset.circuit.localeCompare(b.dataset.circuit));
  const rooms = [...project.rooms].sort((a, b) => roomNumber(a.id) - roomNumber(b.id));
  const groups = new Map(rooms.map(room => [roomNumber(room.id), {title: room.id==='3'?'Санузел':room.name, labels: []}]));
  for (const circuit of circuits) {
    const id = circuit.dataset.circuit;
    // QF uses the room number from the panel. Ethernet uses the room prefix.
    const number = id.startsWith('QF') ? Number(id[2]) : {'Г': 5, 'Д': 7}[id.split('-')[0]];
    const group = groups.get(number) ?? groups.get(0) ?? {title: 'Другие линии', labels: []};
    if (!groups.has(number)) groups.set(0, group);
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.setAttribute('data-wiring-line', '');
    checkbox.value = id;
    checkbox.checked = !hiddenCircuits.has(id);
    label.append(checkbox, circuit.getAttribute('aria-label'));
    group.labels.push(label);
  }
  wiringLines.replaceChildren(...[...groups.values()].filter(group => group.labels.length).map(group => {
    const fieldset = document.createElement('fieldset');
    const legend = document.createElement('legend');
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.setAttribute('data-wiring-room', '');
    label.append(checkbox, group.title);
    legend.append(label);
    const lines = document.createElement('div');
    lines.className = 'wiring-room-lines';
    lines.append(...group.labels);
    fieldset.append(legend, lines);
    return fieldset;
  }));
  filterWiring();
}
async function render(){
  $('#print-elevations').hidden=view!=='elevations'||roomId==='all';
  const initializeVariants=!project.kitchenVariants?.entryFridgeDefault||!project.kitchenVariants?.firstTableCorner;
  initializeKitchenVariants(project);
  if(initializeVariants)saveLocal();
  const job=++renderJob,r=project.rooms.find(r=>r.id===roomId);
  const engineering = renderEngineering();
  $('#room-title').textContent=roomId==='all'?'Вся квартира':r.name;$('#room-caption').textContent=roomId==='all'?'ГЕОМЕТРИЯ ИЗ МОДЕЛИ':`ПОМЕЩЕНИЕ ${String(roomNumber(roomId)).padStart(2,'0')}${r.approximate?' · ОСНОВА':''}`;
  $('#apartment').classList.toggle('active',!engineering&&roomId==='all');const list=$('#room-list');list.replaceChildren();for(const room of project.rooms){const b=document.createElement('button');b.className='room'+(!engineering&&room.id===roomId?' active':'');b.innerHTML=`<span>${String(roomNumber(room.id)).padStart(2,'0')}</span><b></b>${room.id==='1'?'<span class="dot"></span>':''}`;b.querySelector('b').textContent=room.name;b.onclick=()=>chooseRoom(room.id);list.append(b);}
  if (engineering) {
    if (view === 'wiring') renderWiring();
    return;
  }
  document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-selected',String(b.dataset.view===view));b.disabled=roomId==='all'&&b.dataset.view==='elevations';});
  $('#svg-view').hidden=!['plan','elevations'].includes(view);$('#three-view').hidden=view!=='3d';$('#source-view').hidden=view!=='source';
  if(view==='plan')$('#svg-view').innerHTML=roomId==='all'?apartmentPlan(project,geometry,roomId,null,layers):roomPlan(project,roomId,layers,selected);
  if(view==='elevations')$('#svg-view').innerHTML=elevations(project,roomId,layers,selected);
  if(view==='source')$('#source').value=JSON.stringify(project,null,2);
  $('#export').disabled=!['plan','elevations'].includes(view);$('#view-note').textContent=roomId==='all'?'Исходная модель · размеры в мм':roomId==='2'?'Туалет · предварительная компоновка':roomId==='3'?'Ванная · предварительная компоновка':r.approximate?'Приблизительная геометрия · расстановка ещё не задана':'Все размеры в мм · высоты от чистого пола';props();
  if(view==='3d')try{
    sceneModule??=import('./scene.mjs');const{SceneView}=await sceneModule;if(job!==renderJob)return;scene??=new SceneView($('#three-view'),id=>{selected=id;render();});scene.update(project,roomId,layers,selected,geometry);
  }catch(e){message('3D недоступен: '+e.message+'. План и развёртки работают независимо.');}
}
$('#apartment').onclick=()=>chooseRoom('all');
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>navigate(roomId,b.dataset.view));
document.querySelectorAll('[data-layer]').forEach(el=>el.onchange=()=>{layers[el.dataset.layer]=el.checked;render();});
$('#auto-socket').onchange=e=>mutate(()=>project.defaults.socketUnderSwitch=e.target.checked);
$('#svg-view').onclick=e=>{const r=e.target.closest('[data-room]');if(r){chooseRoom(r.dataset.room);return;}const p=e.target.closest('[data-point],[data-module]');selected=p?.dataset.point??p?.dataset.module??null;render();};
function download(name,body,type){const url=URL.createObjectURL(new Blob([body],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('#save').onclick=()=>download('kima-project.json',JSON.stringify(project,null,2)+'\n','application/json');
$('#export').onclick=()=>download(`kima-${roomId}-${view}.svg`,$('#svg-view svg').outerHTML,'image/svg+xml');
let printAllElevations=false,printDocumentTitle=null;
function prepareElevationPrint(){
  document.body.classList.remove('printing-elevations');
  if(!printAllElevations&&(view!=='elevations'||roomId==='all'))return;
  let pages=document.querySelector('#print-pages');
  if(!pages){pages=document.createElement('div');pages.id='print-pages';document.body.append(pages);}
  pages.innerHTML=printAllElevations?allElevationPrintPages(project,layers):elevationPrintPages(project,roomId,layers);
  document.body.classList.add('printing-elevations');
}
$('#print-elevations').onclick=()=>{printAllElevations=false;prepareElevationPrint();window.print();};
$('#export-all-pdf').onclick=()=>{
  printAllElevations=true;
  printDocumentTitle=document.title;
  document.title='KIMA - Все развёртки';
  prepareElevationPrint();window.print();
};
window.addEventListener('beforeprint',prepareElevationPrint);
window.addEventListener('afterprint',()=>{
  document.body.classList.remove('printing-elevations');printAllElevations=false;
  if(printDocumentTitle!==null){document.title=printDocumentTitle;printDocumentTitle=null;}
});
$('#import').onclick=()=>$('#file').click();$('#file').onchange=async e=>{try{const next=restoreProjectRooms(JSON.parse(await e.target.files[0].text()));validateProject(next);project=seedToilet(next);selected=null;if(roomId!=='all'&&!project.rooms.some(r=>r.id===roomId))roomId=project.rooms[0].id;saveLocal();navigate(roomId,view,'replaceState');message('Проект загружен');}catch(e){message(e.message);}};
$('#apply-source').onclick=()=>{try{const p=restoreProjectRooms(JSON.parse($('#source').value));validateProject(p);project=seedToilet(p);selected=null;if(roomId!=='all'&&!p.rooms.some(r=>r.id===roomId))roomId=p.rooms[0].id;saveLocal();navigate(roomId,view,'replaceState');message('Данные применены');}catch(e){message('Данные не применены: '+e.message);}};
$('#fit').onclick=()=>scene?.fit();
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();$('#save').click();}});
await restoreRoute();

if(['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
const liveReload = new EventSource('/__reload');
liveReload.addEventListener('reload', () => {
  if (view === 'source' && $('#source').value !== JSON.stringify(project, null, 2)) {
    message('Файлы изменились. Примени черновик JSON перед обновлением страницы.');
    return;
  }
  location.reload();
});
}
