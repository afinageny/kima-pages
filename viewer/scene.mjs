import {gasPaths,gasMeter,cookerBurners,meterCutout} from '../scripts/render.mjs';
import {additionalWiring} from './wiring.mjs';
import {wiringPlan} from './drawings.mjs';
import * as T from './vendor/three.module.js';
import {OrbitControls} from './vendor/OrbitControls.js';
import {pointVisible,waterColor} from './plumbing.mjs';
import {toiletPipes} from './toilet.mjs';
import {apartmentDoors,apartmentWindows,hallOrigin,hallOutline,livingOrigin,livingOutline,balconyOrigin,balconyOutline,balconyWindows,roomWindow,roomDoors,doorPlanBounds} from './floor-layout.mjs';
import {config,pointsFor,pointGroups,outletCount,furnitureFor,worldPoint,ceilingLight,roomNumber} from './model.mjs';
export class SceneView{
  constructor(host,onSelect){
    this.host=host;this.onSelect=onSelect;this.renderer=new T.WebGLRenderer({antialias:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.setClearColor('#f6f8f2');host.append(this.renderer.domElement);
    this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(42,1,10,100000);this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;
    this.scene.add(new T.HemisphereLight(0xffffff,0x9aaa87,2.8));const sun=new T.DirectionalLight(0xffffff,2.3);sun.position.set(3000,8000,4000);this.scene.add(sun);
    this.root=new T.Group();this.scene.add(this.root);this.picks=[];this.needsFit=true;
    this.resize=new ResizeObserver(()=>this.size());this.resize.observe(host);
    this.renderer.domElement.addEventListener('pointerdown',e=>this.start=[e.clientX,e.clientY]);
    this.renderer.domElement.addEventListener('pointerup',e=>{if(!this.start||Math.hypot(e.clientX-this.start[0],e.clientY-this.start[1])>5)return;const r=this.renderer.domElement.getBoundingClientRect(),v=new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),ray=new T.Raycaster();ray.setFromCamera(v,this.camera);const hit=ray.intersectObjects(this.picks,false)[0];if(hit)this.onSelect(hit.object.userData.id);});
    this.renderer.setAnimationLoop(()=>{this.controls.update();this.renderer.render(this.scene,this.camera);});
  }
  size(){const w=this.host.clientWidth,h=this.host.clientHeight;if(w&&h){this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}}
  clear(){while(this.root.children.length){const item=this.root.children[0];this.root.remove(item);item.traverse(o=>{o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else {o.material?.map?.dispose();o.material?.dispose();}});}this.picks=[];}
  box(x,y,z,w,d,h,color,opacity=1,id){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,transparent:opacity<1,opacity,roughness:.8,depthWrite:opacity===1}));mesh.position.set(x+w/2,z+h/2,-y-d/2);this.root.add(mesh);if(id){mesh.userData.id=id;this.picks.push(mesh);}const edge=new T.LineSegments(new T.EdgesGeometry(mesh.geometry),new T.LineBasicMaterial({color:'#899580',transparent:true,opacity:.3}));edge.position.copy(mesh.position);this.root.add(edge);return mesh;}
  line(points,color){const g=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(p[0],p[2],-p[1])));this.root.add(new T.Line(g,new T.LineBasicMaterial({color})));}
  floorLabel(room) {
    const [left,bottom,right,top]=room.region;
    const canvas=document.createElement('canvas');
    canvas.width=640;
    canvas.height=126;
    const context=canvas.getContext('2d');
    context.font='bold 70px Arial';
    context.textAlign='center';
    context.textBaseline='middle';
    context.fillStyle='#345142';
    context.fillText(roomNumber(room.id)+' · '+room.name,320,63,610);
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    const width=Math.min(1700,(right-left)*.96);
    const material=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:T.DoubleSide});
    const label=new T.Mesh(new T.PlaneGeometry(width,width*126/640),material);
    label.rotation.x=-Math.PI/2;
    label.position.set((left+right)/2,8,-(bottom+top)/2);
    this.root.add(label);
  }
  doorFrame([x,y,x2,y2], roomHeight){
    const height=Math.min(roomHeight,2100);
    const ends=x2-x>y2-y ? [[x,(y+y2)/2], [x2,(y+y2)/2]] : [[(x+x2)/2,y], [(x+x2)/2,y2]];
    const [a,b]=ends;
    this.line([[...a,0],[...a,height],[...b,height],[...b,0],[...a,0]],'#527184');
  }
  windowPanel({x,y,width,sillHeight,height}) {
    const frame='#76a1b1';
    this.box(x,y,sillHeight,width,16,height,'#a9d9ea',.35);
    for(const left of [x,x+(width-24)/2,x+width-24]){
      this.box(left,y-8,sillHeight,24,28,height,frame);
    }
    for(const z of [sillHeight,sillHeight+height-24]){
      this.box(x,y-8,z,width,28,24,frame);
    }
  }
  windowWall(window,wallWidth,wallHeight) {
    const {x,y,width,sillHeight,height}=window;
    const color='#dbe2d1';
    this.box(0,y,0,x,70,wallHeight,color,.3);
    this.box(x+width,y,0,wallWidth-x-width,70,wallHeight,color,.3);
    this.box(x,y,0,width,70,sillHeight,color,.3);
    this.box(x,y,sillHeight+height,width,70,Math.max(0,wallHeight-sillHeight-height),color,.3);
    this.windowPanel(window);
  }
  livingShell(height,window) {
    const local=([x,y])=>[x-livingOrigin[0],y-livingOrigin[1]];
    const outline=livingOutline.map(local);
    const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));
    const floor=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshStandardMaterial({color:'#e5e8dd',side:T.DoubleSide}));
    floor.rotation.x=-Math.PI/2;
    this.root.add(floor);
    const wall=(a,b,base=0,span=height)=>{
      const [x,y]=a,[x2,y2]=b;
      const length=Math.hypot(x2-x,y2-y);
      const panel=new T.Mesh(new T.PlaneGeometry(length,span),new T.MeshStandardMaterial({
        color:'#dbe2d1',side:T.DoubleSide,transparent:true,opacity:.22,depthWrite:false
      }));
      panel.position.set((x+x2)/2,base+span/2,-(y+y2)/2);
      panel.rotation.y=Math.atan2(y2-y,x2-x);
      this.root.add(panel);
    };
    for(const [index,a] of outline.entries()){
      const b=outline[(index+1)%outline.length];
      if(index===8){
        this.line([[...a,0],[...a,2100],[...b,2100],[...b,0]],'#527184');
      }else if(index===2){
        wall(a,local([4747,1950]));
        wall(local([5647,1950]),b);
        this.doorFrame([4747-livingOrigin[0],-35,5647-livingOrigin[0],35],height);
        const door=apartmentDoors.find(item=>item.id==='living-room').swing;
        const [x,y]=local(door.hinge);
        this.box(x-30,y,0,30,door.width,Math.min(2100,height),'#9eada0',.48);
      }else if(index===10&&window){
        const left=[window.x,window.y],right=[window.x+window.width,window.y];
        wall(a,right);wall(left,b);
        wall(left,right,0,window.sillHeight);
        const lintel=window.sillHeight+window.height;
        if(height>lintel)wall(left,right,lintel,height-lintel);
        this.windowPanel(window);
      }else wall(a,b);
    }
    this.line([...outline,outline[0]].map(([x,y])=>[x,y,0]),'#839579');
  }
  balconyShell(height) {
    const local=([x,y])=>[x-balconyOrigin[0],y-balconyOrigin[1]];
    const outline=balconyOutline.map(local);
    const floor=new T.Mesh(new T.ShapeGeometry(new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)))),
      new T.MeshStandardMaterial({color:'#e5e8dd',side:T.DoubleSide}));
    floor.rotation.x=-Math.PI/2;
    this.root.add(floor);
    this.line([...outline,outline[0]].map(([x,y])=>[x,y,0]),'#839579');
    for(const window of balconyWindows())this.windowPanel(window);
    const door=apartmentDoors.find(item=>item.id==='balcony');
    const [a,b]=[local(door.outline[1]),local(door.outline[2])];
    const top=Math.min(2100,height);
    this.line([[...a,0],[...a,top],[...b,top],[...b,0]],'#527184');
  }
  update(project,id,layers,selected,geometry){
    this.clear();
    if(id==='all'){
      for(const m of geometry.meshes){const v=[];for(let i=0;i<m.positions.length;i+=3)v.push(m.positions[i],m.positions[i+2],-m.positions[i+1]);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(m.indices);g.computeVertexNormals();this.root.add(new T.Mesh(g,new T.MeshStandardMaterial({color:'#cbd3c0',side:T.DoubleSide,roughness:.9})));}
      for(const window of apartmentWindows){
        const [x,y,right]=window.bounds;
        this.windowPanel({x,y,width:right-x,sillHeight:window.sillHeight,height:window.height});
      }
      for(const room of project.rooms)this.floorLabel(room);
      this.bounds={w:geometry.max[0]-geometry.min[0],l:geometry.max[1]-geometry.min[1],h:geometry.max[2]};
    }else{
      const c=config(project,id),{width:w,length:l,height:h}=c.room;this.bounds={w,l,h};
      if(id==='8'){
        const contour=hallOutline.map(([x,y])=>[x-hallOrigin[0],y-hallOrigin[1]]);
        const shape=new T.Shape(contour.map(([x,y])=>new T.Vector2(x,y)));
        const floor=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshStandardMaterial({color:'#e5e8dd',side:T.DoubleSide}));
        floor.rotation.x=-Math.PI/2;
        this.root.add(floor);
        this.line([...contour,contour[0]].map(([x,y])=>[x,y,0]),'#839579');
        for(const door of apartmentDoors.filter(item=>item.id!=='balcony')){
          const [x,y,x2,y2]=door.bounds;
          this.doorFrame([x-hallOrigin[0],y-hallOrigin[1],x2-hallOrigin[0],y2-hallOrigin[1]],h);
        }
      }else if(id==='6'){
        this.livingShell(h,roomWindow(c,id));
      }else if(id==='9'){
        this.balconyShell(h);
      }else{
      this.box(0,0,-50,w,l,50,'#e5e8dd');
      const childDoor=id==='7'?roomDoors(c,id)[0]:null;
      if(childDoor){
        const {start,width}=childDoor,top=Math.min(2100,h);
        this.box(-70,0,0,70,start,h,'#dbe2d1',.24);
        this.box(-70,start+width,0,70,l-start-width,h,'#dbe2d1',.24);
        if(h>top)this.box(-70,start,top,70,width,h-top,'#dbe2d1',.24);
        this.box(0,start,0,width,30,top,'#9eada0',.48);
      }else this.box(-70,0,0,70,l,h,'#dbe2d1',.24);
      if(c.furniture.bathroom){
        const opening=roomDoors(c,id)[0], width=opening.width, start=l-opening.start-width, openingHeight=Math.min(2100,h);
        this.box(w,0,0,70,start,h,'#dbe2d1',.16);
        this.box(w,start+width,0,70,l-start-width,h,'#dbe2d1',.16);
        this.box(w,start,openingHeight,70,width,h-openingHeight,'#dbe2d1',.16);
      }else if(!c.furniture.toilet)this.box(w,0,0,70,l,h,'#dbe2d1',.16);
      const window=roomWindow(c,id);
      if(window)this.windowWall(window,w,h);
      else this.box(0,l,0,w,70,h,'#dbe2d1',.24);
      if(id==='1'){
        const d=c.furniture.door;
        this.box(0,-70,0,w-d.width,70,h,'#dbe2d1',.15);
        this.box(w-d.width,-70,d.height,d.width,70,h-d.height,'#dbe2d1',.15);
      }
      for(const door of roomDoors(c,id))this.doorFrame(doorPlanBounds(door,c),h);
      }
      if(layers.furniture)for(const f of furnitureFor(c)){
        if(f.kind==='gas-cabinet'){
          const t=18,pipeY=c.gas.x,slot=30;
          for(const side of [f.y,f.y+f.d-t])this.box(0,side,f.z,f.w,t,f.h,f.color,1,f.id);
          for(const z of [f.z,f.z+f.h-t]){
            const cut=z===f.z?meterCutout(c):null;
            const holes=[[pipeY-slot,pipeY+slot],...(cut?[[cut.x,cut.x+cut.width]]:[])].sort((a,b)=>a[0]-b[0]);
            let start=f.y;
            for(const [a,b] of holes){
              const end=Math.min(f.y+f.d,a);
              if(end>start)this.box(0,start,z,f.w,end-start,t,f.color,1,f.id);
              start=Math.max(start,Math.min(f.y+f.d,b));
            }
            if(start<f.y+f.d)this.box(0,start,z,f.w,f.y+f.d-start,t,f.color,1,f.id);
          }
          const cut=meterCutout(c);
          if(cut){
            this.box(f.w-12,f.y,f.z+cut.height,12,f.d,f.h-cut.height,f.color,.16,f.id);
            this.box(f.w-12,f.y,f.z,12,cut.x-f.y,cut.height,f.color,.16,f.id);
            this.box(f.w-12,cut.x+cut.width,f.z,12,f.y+f.d-cut.x-cut.width,cut.height,f.color,.16,f.id);
          }else this.box(f.w-12,f.y,f.z,12,f.d,f.h,f.color,.16,f.id);
          continue;
        }
        if(f.kind==='table'){
          this.box(f.x,f.y,f.h-35,f.w,f.d,35,f.color,1,f.id);for(const a of [60,f.w-100])for(const b of [70,f.d-110])this.box(f.x+a,f.y+b,0,40,40,f.h-35,'#a18d70',1,f.id);
        }else {this.box(f.x,f.y,f.z,f.w,f.d,f.h,f.id===selected?'#a4c18e':f.color,f.opacity??(f.kind==='service-doors'?.18:f.kind==='mirror-door'?.64:f.kind==='installation'?.45:f.kind==='gas-cabinet'?.45:1),f.id);}
        if(f.kind==='fridge'&&f.front){
          const split=f.h*.32;
          for(const [bottom,height] of [[0,split-4],[split+4,f.h-split-4]]){
            if(f.front==='B')this.box(f.x+4,f.y+f.d,f.z+bottom, f.w-8,8,height,'#e1e8e8',1,f.id);
            else this.box(f.x-8,f.y+4,f.z+bottom,8,f.d-8,height,'#e1e8e8',1,f.id);
          }
          if(f.front==='B')this.box(f.x+35,f.y+f.d+8,f.z+split+70,20,18,240,'#71818b',1,f.id);
          else this.box(f.x-26,f.y+f.d-55,f.z+split+70,18,20,240,'#71818b',1,f.id);
        }
        if(f.kind==='bed'){
          for(const offset of [.10,.55])this.box(f.x+f.w*.78,f.y+f.d*offset,f.h,f.w*.16,f.d*.32,70,'#f2f0e8');
          this.box(f.x+55,f.y+55,f.h,f.w*.68,f.d-110,30,'#94ada1');
        }
        if(f.kind==='sofa'){
          this.box(f.x+60,f.y+55,440,f.w-145,f.d-110,170,'#a0b5a6');
          this.box(f.x,f.y,600,150,f.d,250,'#8fa598');
        }
        if(f.kind==='sink'){
          const rimX=f.x+f.w*.16, rimY=f.y+f.d*.16;
          const rimWidth=f.w*.68, rimDepth=f.d*.68;
          const top=f.z+f.h;
          this.box(rimX,rimY,top,rimWidth,rimDepth,12,'#97adb1');
          this.box(rimX+rimWidth*.09,rimY+rimDepth*.09,top+12,rimWidth*.82,rimDepth*.82,8,'#d4e4e5');
        }
        if(f.kind==='cooker')for(const burner of cookerBurners(c)){const disc=new T.Mesh(new T.CylinderGeometry(burner.radius,burner.radius,6,24),new T.MeshStandardMaterial({color:'#536367'}));disc.position.set(burner.x,burner.z,-burner.y);this.root.add(disc);}
      }
      if(layers.furniture)for(const pipe of toiletPipes(c)){
        const radius=pipe.diameter/2;
        const geometry=new T.CylinderGeometry(radius,radius,h,24);
        const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:pipe.color}));
        mesh.position.set(pipe.x,h/2,-pipe.y);
        this.root.add(mesh);
      }
      for(const p of pointGroups(pointsFor(project,id).filter(point=>pointVisible(point,layers)))){
        const [x,y,z]=worldPoint(p,c);
        if(p.type==='water'){
          const size=p.id===selected?68:52;
          const material=new T.MeshStandardMaterial({color:waterColor(p),depthTest:false});
          const cube=new T.Mesh(new T.BoxGeometry(size,size,size),material);
          cube.position.set(x,z,-y);
          cube.renderOrder=5;
          cube.userData.id=p.id;
          this.root.add(cube);
          this.picks.push(cube);
          continue;
        }
        const count=outletCount(p);
        const sideWall=p.wall==='A'||p.wall==='C';
        const total=count+(p.network?1:0);
        const spacing=62;
        for(let index=0;index<total;index++){
          const marker=index===count?p.network:p;
          const offset=(index-(count-1)/2)*spacing;
          const material=new T.MeshStandardMaterial({color:marker.type==='ethernet'?'#875636':marker.type==='switch'?'#98659f':marker.type==='wire'?'#527b35':'#3c79b3',emissive:marker.id===selected?'#5079ac':'#000000'});
          const mesh=new T.Mesh(new T.SphereGeometry(total>1?25:33,16,12),material);
          mesh.position.set(x+(sideWall?0:offset),z,-y-(sideWall?offset:0));
          mesh.userData.id=marker.id;
          this.root.add(mesh);
          this.picks.push(mesh);
        }
      }
      if(id==='1'){
        const gas=c.gas;
        for(const path of gasPaths(c))for(let i=1;i<path.length;i++){
          const a=new T.Vector3(gas.wallOffset,path[i-1][1],-path[i-1][0]);
          const b=new T.Vector3(gas.wallOffset,path[i][1],-path[i][0]);
          const pipe=new T.Mesh(new T.CylinderGeometry(10,10,a.distanceTo(b),16),new T.MeshStandardMaterial({color:'#cd9848'}));
          pipe.position.copy(a).add(b).multiplyScalar(.5);
          pipe.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());
          this.root.add(pipe);
        }const meter=gasMeter(c);
        const body=new T.Mesh(new T.CylinderGeometry(meter.diameter/2,meter.diameter/2,meter.depth,40),new T.MeshStandardMaterial({color:'#e6dfcf'}));
        body.rotation.z=-Math.PI/2;
        body.position.set(gas.wallOffset+meter.depth/2,meter.height,-meter.center);
        this.root.add(body);
      }
      if(layers.lighting){
        const primary=ceilingLight(c);
        const lights=[...(primary?[primary]:[]),...(c.lighting.ceilingFixtures??[])];
        for(const light of lights){
          const ceiling=light.fixture==='ceiling';
          const shape=ceiling ? new T.CylinderGeometry(100,100,35,24) : new T.SphereGeometry(110,24,16);
          const lamp=new T.Mesh(shape,new T.MeshStandardMaterial({color:'#e9d89e',emissive:'#6c6336'}));
          const bottom=h-(ceiling?17.5:250);
          lamp.position.set(light.x,bottom,-light.y);
          this.root.add(lamp);
          if(!ceiling)this.line([[light.x,light.y,h],[light.x,light.y,bottom]],'#8c957d');
        }
        if(c.lighting.underCabinet)this.box(320,600,1480,15,1050,15,'#a6b86e');
      }
    }
    if(this.needsFit){this.fit();this.needsFit=false;}this.size();
  }
  showWiring(project,geometry,hidden=new Set()) {
    this.update(project,'all',{furniture:false,electrical:false,lighting:false},null,geometry);
    this.root.traverse(object=>{if(object.isMesh && object.material && !object.material.map){object.material.transparent=true;object.material.opacity=.18;object.material.depthWrite=false;}});
    const doc=new DOMParser().parseFromString(wiringPlan(project,geometry),'image/svg+xml');
    const world=(x,y,z=45)=>new T.Vector3(geometry.min[0]+(x-65)/.075,z,-(geometry.max[1]-(y-55)/.075));
    for(const group of doc.querySelectorAll('[data-circuit]')) {
      if(hidden.has(group.getAttribute('data-circuit')) || ['QF21','QF31'].includes(group.getAttribute('data-circuit')))continue;
      for(const path of group.querySelectorAll('polyline')) {
        const vertices=path.getAttribute('points').trim().split(/\s+/).map(pair=>pair.split(',').map(Number));
        const ceiling=path.getAttribute('stroke-dasharray')==='10 4';
        const height=ceiling?2400:45;
        const color=path.getAttribute('stroke');
        for(let i=1;i<vertices.length;i++) {
          const a=world(...vertices[i-1],height),b=world(...vertices[i],height),length=a.distanceTo(b);if(!length)continue;
          const wire=new T.Mesh(new T.CylinderGeometry(13,13,length,8),new T.MeshBasicMaterial({color,depthTest:false}));
          wire.position.copy(a).add(b).multiplyScalar(.5);wire.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());wire.renderOrder=10;this.root.add(wire);
        }
        if(ceiling && vertices.length) {
          const [x,y]=vertices[0];this.line([[geometry.min[0]+(x-65)/.075,geometry.max[1]-(y-55)/.075,45],[geometry.min[0]+(x-65)/.075,geometry.max[1]-(y-55)/.075,2400]],color);
        }
      }
    }
    const hall=config(project,'8');
    const panel=[hallOrigin[0]+(hall.furniture.hallPanel?.centerX??1637),hallOrigin[1]];
    const segment=(a,b,color)=>{
      const start=new T.Vector3(a[0],a[2],-a[1]),end=new T.Vector3(b[0],b[2],-b[1]);
      const length=start.distanceTo(end);if(length<.01)return;
      const wire=new T.Mesh(new T.CylinderGeometry(10,10,length,8),new T.MeshBasicMaterial({color}));
      wire.position.copy(start).add(end).multiplyScalar(.5);
      wire.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());this.root.add(wire);
    };
    for(const circuit of additionalWiring(project,panel).circuits) {
      if(!circuit.paths3d||hidden.has(circuit.id))continue;
      for(const path of circuit.paths3d) {
        for(let i=1;i<path.points.length;i++)segment(path.points[i-1],path.points[i],path.kind==='light'?'#a25418':'#23679b');
      }
      for(const point of circuit.terminals){
        const z=point.height??2500;
        const junctionHere=circuit.terminals.find(other=>other.junction&&other.position[0]===point.position[0]&&other.position[1]===point.position[1]&&other.height===point.height);
        if(junctionHere&&!point.junction)continue;
        if(point.junction){
          const symbol=document.createElement('canvas');symbol.width=96;symbol.height=96;const pen=symbol.getContext('2d');
          pen.beginPath();pen.moveTo(48,5);pen.lineTo(91,48);pen.lineTo(48,91);pen.lineTo(5,48);pen.closePath();
          pen.fillStyle='#ffffff';pen.fill();pen.strokeStyle='#23679b';pen.lineWidth=7;pen.stroke();
          const diamond=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(symbol),depthTest:false}));
          diamond.position.set(point.position[0],z,-point.position[1]);diamond.scale.set(110,110,1);diamond.renderOrder=15;this.root.add(diamond);
        }
        const marker=new T.Mesh(new T.SphereGeometry(35,12,10),new T.MeshBasicMaterial({color:point.type==='switch'?'#98659f':point.type==='wire'?'#527b35':'#23679b'}));
        marker.position.set(point.position[0],z,-point.position[1]);if(!point.junction)this.root.add(marker);else {marker.geometry.dispose();marker.material.dispose();}
        const canvas=document.createElement('canvas');canvas.width=640;canvas.height=80;const ctx=canvas.getContext('2d');
        ctx.fillStyle='#ffffff';ctx.fillRect(0,0,640,80);ctx.fillStyle='#25352f';ctx.font='26px Arial';ctx.fillText((point.id??point.junction??'Свет')+' · '+z+' мм',12,48);
        const sprite=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),depthTest:false}));
        sprite.position.set(point.position[0],z+100,-point.position[1]);sprite.scale.set(800,100,1);this.root.add(sprite);
      }
    }
    this.size();
  }
  fit(){if(!this.bounds)return;const{w,l,h}=this.bounds;this.controls.target.set(w/2,h*.35,-l/2);const d=Math.max(w,l,h);this.camera.position.set(w/2+d*.95,h+d*.8,-l/2+d*1.25);this.controls.update();}
}
