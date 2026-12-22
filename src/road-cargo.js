// Fixed road coordinates double as stable co-op IDs.
const layout = [
  ['jar',144,167,'shard'], ['barrel',264,194], ['crate',392,226,'meat'],
  ['crate',547,174], ['jar',583,169,'shard'], ['barrel',735,218],
  ['jar',894,158], ['crate',1006,193,'meat'], ['barrel',1174,174],
  ['crate',1330,224], ['jar',1364,222,'shard'], ['barrel',1512,194],
  ['jar',1650,166], ['crate',1780,225,'meat'], ['crate',1916,165],
  ['barrel',2025,206], ['jar',2174,184,'shard'], ['barrel',2318,174],
  ['crate',2470,225,'meat'], ['jar',2620,162,'shard'],
];

export function containers() {
  return layout.map(([kind,x,y,loot],id)=>({
    id,kind,x,y,loot,z:0,turn:0,state:'solid',
    radius:kind==='jar'?12:16, height:kind==='jar'?28:36,
  }));
}

// Separate axes allow sliding. A fighter pushed inside a footprint can leave.
export function blockStep(objects, f, oldX, oldY) {
  let blocked=null;
  for(const p of objects){
    if(p.state!=='solid')continue;
    const w=p.radius+9, d=10;
    const dx=Math.abs(f.x-p.x), dy=Math.abs(f.y-p.y);
    const ox=Math.abs(oldX-p.x), oy=Math.abs(oldY-p.y);
    if(dx>=w || dy>=d) continue;
    if(ox>=w) f.x=p.x+Math.sign(oldX-p.x)*w;
    else if(oy>=d) f.y=p.y+Math.sign(oldY-p.y)*d;
    else {
      if(dx>=ox && dy>=oy) continue;
      if(dx<ox) f.x=oldX;
      if(dy<oy) f.y=oldY;
    }
    blocked=p;
  }
  return blocked;
}

export function barrelInReach(objects,f,dir) {
  return objects.find(p=>p.kind==='barrel'&&p.state==='solid'&&
    Math.abs(f.y-p.y)<=12&&(p.x-f.x)*dir>=0&&(p.x-f.x)*dir<=40);
}

export function startLift(p,f,dir){
  p.state='lift'; p.by=f; p.dir=dir;
  p.startX=p.x; p.startY=p.y;
}

export function lift(p) {
  const f=p.by;
  if(f.state!=='toss') {
    p.x=p.startX; p.y=p.startY; p.z=0; p.turn=0;
    p.state='solid'; p.by=null;
    return false;
  }
  const t=Math.min(1,f.t/.21);
  const reach=f.kind==='torvin'?38:42;
  p.x=p.startX+(f.x+p.dir*reach-p.startX)*t*t;
  p.y=p.startY+(f.y-p.startY)*t;
  p.z=Math.round(32*t);
  p.turn=-p.dir*Math.round(2*t);
  if(t<1)return false;
  p.state='flight'; p.vz=88; p.vx=p.dir*346;
  return true;
}

export function fly(p,dt,objects,fighters) {
  p.x+=p.vx*dt;
  p.vz-=560*dt;
  p.z=Math.max(0,p.z+p.vz*dt);
  p.turn+=p.dir*dt*25;
  if(!p.z)return true;
  if(objects.some(q=>q.state==='solid'&&Math.abs(q.x-p.x)<q.radius+14&&
    Math.abs(q.y-p.y)<=11&&p.z<q.height))return true;
  return fighters.some(f=>f.team!==p.by.team&&f.hittable&&
    Math.abs(f.x-p.x)<(f.mount?40:27)&&Math.abs(f.y-p.y)<=13&&
    f.z<p.z+36 && (f.mount||f.z+(f.def.boss?95:58)>p.z));
}

// Debris persists until a fresh start. Only barrels can change coordinates.
export function packCargo(objects){
  let broken=0;
  const moving=[];
  for(const p of objects){
    if(p.state==='broken')broken|=1<<p.id;
    if(p.state==='lift'||p.state==='flight'||p.x!==layout[p.id][1]||p.y!==layout[p.id][2]){
      moving.push([p.id,Math.round(p.x),Math.round(p.y),Math.round(p.z),Math.round(p.turn)]);
    }
  }
  return [broken,moving];
}

export function readCargo(objects,[broken,moving]){
  for(const p of objects){
    p.state=broken&(1<<p.id)?'broken':'solid';
    p.x=layout[p.id][1];p.y=layout[p.id][2];p.z=0;p.turn=0;
  }
  for(const [id,x,y,z,turn] of moving){
    const p=objects[id];
    if(!p)continue;
    if(p.state!=='broken')p.state='flight';
    Object.assign(p,{x,y,z,turn});
  }
}
