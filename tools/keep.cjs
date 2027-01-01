// Browser checks for Cinder Keep: sections, the lift, priests, Mordrake and Queen Cindral. Build first, then run node tools/keep.cjs.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {serveDist}=require('./serve-dist.cjs');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
try {
const context=await browser.newContext({viewport:{width:1152,height:648}});
const errors=[];
const open=async url=>{
  const p=await context.newPage();
  p.on('pageerror',e=>errors.push(e));
  await serveDist(p);
  await p.goto(url);
  await p.waitForFunction(()=>window.__game);
  return p;
};
const p=await open('http://localhost:4173/');
await p.evaluate(()=>{
  const g=__game, test=(ok,s)=>{if(!ok)throw Error(s)};
  let seed=547; Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
  const begin=(hero='vael')=>{g.start(hero,3);g.S.paused=true;g.S.wave=5;for(const c of g.cargo)c.state='broken'};
  const foe=(kind,x,y=200)=>{const e=g.spawn(kind,1);Object.assign(e,{x,y,z:0,state:'idle',face:-1,entered:true,ai:null});return e};
  const hit=(e,data)=>{e.inv=0;e.takeHit({team:0,face:1,x:e.x-40,y:e.y},data,e.x,e.y-30)};
  // A ward soaks up blows, then breaks. A blow ends the chant.
  begin(); const pal=foe('gnasher',300), priest=g.spawn('priest',1);
  Object.assign(priest,{x:400,y:200,entered:true}); priest.ai.pray=0; priest.ai.cd=9; Object.assign(g.player,{x:150,y:200});
  g.sim(.5); test(priest.state==='chant'&&pal.ward===0,'chanting'); hit(priest,{dmg:5}); g.sim(1.5); test(pal.ward===0,'interrupted');
  priest.ai.pray=0; g.sim(1.3); test(pal.ward===24,'warded');
  hit(pal,{dmg:14,down:1}); test(pal.hp===26&&pal.state!=='down'&&pal.ward===10,'ward holds');
  hit(pal,{dmg:14,down:1}); test(pal.hp===26&&pal.ward===0,'ward breaks'); hit(pal,{dmg:7}); test(pal.hp===19,'then he is hurt');
  // Hollows rise once while a priest lives, and never without one.
  pal.hp=0; pal.knockdown(1); const bones=foe('hollow',300); bones.hp=0; bones.knockdown(1); priest.ai.pray=9;
  g.sim(3); test(bones.state==='bones','waits'); priest.ai.pray=0; g.sim(2.4); test(bones.alive&&bones.hp===19&&bones.raised,'rises');
  bones.hp=0; bones.knockdown(1); g.sim(4); test(!g.fighters.includes(bones),'only once');
  const last=foe('hollow',300); last.hp=0; last.knockdown(1); g.sim(2.5); test(last.state==='bones','waits again');
  priest.hp=0; priest.knockdown(1); g.sim(5); test(!g.fighters.includes(last)&&!g.fighters.includes(priest),'falls apart with the priest');
  // The way to the lift opens after the courtyard fights.
  begin(); g.S.wave=1; g.player.x=1500; g.S.camX=984; g.S.lock=0; g.S.queue=[]; g.sim(.1); test(g.S.wave===2&&g.S.section===0,'courtyard won');
  g.sim(1,(i,k)=>{k.KeyD=true}); test(g.S.section===1&&g.player.x>1700&&g.S.camX===1950-288,'on the lift '+[g.S.section,g.player.x,g.S.camX]);
  // Feet stop at the edge. Bodies do not.
  // A quiet onlooker keeps the lift moving.
  const onlooker=()=>{for(const f of g.fighters)if(f.team)f.gone=true;g.S.wave=2;g.S.lock=1662;g.S.queue=[];g.sim(.02);foe('gnasher',1775,160)};
  onlooker(); g.god(); const right=2140;
  for(const run of [false,true]){g.player.x=2100; g.sim(1.5,(i,k)=>{k.KeyA=false;k.KeyD=true;i.run=run}); test(g.player.x<=right&&g.player.state!=='sunk','walks to the edge '+g.player.x)}
  // Whoever dropped in meanwhile must not knock him off: that is a fall, not a step.
  for(const f of g.fighters)if(f.team)Object.assign(f,{ai:null,state:'idle',atkTag:null,x:1775}); g.player.inv=0;
  g.sim(1.2,(i,k,t)=>{k.KeyD=true;i.jump=t===0}); test(g.player.x<=right,'and jumps no further '+[g.player.x,g.player.z,g.player.state,g.player.tag,g.S.section]);
  g.sim(.1,(i,k)=>{k.KeyD=false});
  for(const [kind,hp] of [['gnasher',0],['ironjaw',70]]){const e=foe(kind,right-10);e.hp=Math.min(e.hp,95);e.knockdown(1,1.45);g.sim(kind==='gnasher'?4:2.6);test(hp?e.hp===hp&&e.x<right&&e.alive&&e.z===0:!g.fighters.includes(e),kind+' fell '+[e.hp,e.x,e.state])}
  begin(); g.warp(1950); onlooker();
  g.player.x=right-8; g.player.knockdown(1,1.2); let sunk=false; g.sim(3,()=>{sunk||=g.player.state==='sunk'}); test(sunk&&g.player.hp===85&&g.player.x<right&&g.player.free,'the hero climbs back '+[g.player.hp,g.player.x,g.player.state]);
  // Both lift fights run back to back, dropping in from above, and the lift arrives by itself.
  begin(); g.S.wave=1; g.warp(1950); g.S.wave=2; g.god(); let from=0; 
  g.sim(3,()=>{for(const f of g.fighters)if(f.team)from=Math.max(from,f.z)}); test(from>200,'dropped in');
  g.sim(60,()=>{for(const f of g.fighters)if(f.team&&f.alive&&f.z===0&&f.free){f.hp=0;f.knockdown(1)}});
  test(g.S.section===2&&g.S.wave===4&&g.player.x>2340,'arrived '+[g.S.section,g.S.wave]);
  // A hero who dies as the lift arrives comes back instead of walking on with no health.
  begin(); g.S.wave=1; g.warp(1950); g.S.wave=4; g.S.lock=null; g.sim(2.5); const p=g.player; p.hp=0; p.knockdown(1,1.2);
  g.sim(6); test(g.S.section===2&&p.hp>0&&g.S.lives===1,'no ghost '+[g.S.section,p.hp,g.S.lives]);
  // The last foe on the lift pays out before it leaves.
  begin(); g.S.wave=1; g.warp(1950); g.S.wave=3; g.god(); g.S.lock=1662; g.S.queue=[]; const jaw=foe('ironjaw',1960); jaw.def={...jaw.def,drop:{meat:1}}; jaw.hp=0; jaw.knockdown(1,.7);
  let meat=0; g.sim(8,()=>{if(g.S.section===1&&g.items.some(i=>i.kind==='meat'))meat+=1/120}); test(meat>.9&&g.S.score>=400&&g.S.section===2,'loot '+meat);
  // The queen's lane stays painted until the flames have passed.
  begin(); g.warp(3431); g.S.wave=6; const c=g.spawn('cindral',1); Object.assign(c,{x:3300,y:200,entered:true}); c.ai=null; Object.assign(g.player,{x:3520,y:200});
  c.face=1; c.telegraph('fire',.85,g.player); let bare=0; g.sim(1.6,()=>{if(g.player.hp===100&&!g.S.mark)bare++}); test(g.player.hp<100&&!bare&&!g.S.mark,'lane '+[g.player.hp,bare]);
  // Mordrake, then the queen in all three parts of her fight.
  begin(); g.S.wave=0; g.god(); g.warp(2761); g.sim(3); test(g.S.boss?.kind==='oathbound','Mordrake'); g.S.boss.hp=0; g.S.boss.knockdown(1); g.sim(4); g.items.length=0; test(g.S.wave===5&&g.S.mode==='play','the stage goes on');
  g.warp(3431); g.sim(5); const q=g.S.boss; test(q?.kind==='cindral','Cindral');
  let fire=0,rain=0; const watch=()=>{fire+=q.next==='fire'&&q.state==='btele';rain+=g.S.rings.length};
  g.sim(12,watch); test(fire&&!rain,'fire lanes only'); q.hp=q.def.hp*.5; g.sim(25,watch); test(rain,'ember rain'); test(g.fighters.some(f=>f.kind==='hollow'),'raised help');
  q.hp=q.def.hp*.25; g.sim(4); test(g.S.dawn&&!g.S.rings.length&&!g.fighters.some(f=>f.kind==='hollow'&&f.alive),'dawn');
  q.next=''; let magic=0; g.sim(15,()=>{magic+=q.state==='btele'&&['fire','rain'].includes(q.next)}); test(!magic,'no more fire');
  q.hp=0; q.knockdown(1); g.sim(6); test(g.S.mode==='clear','the end');
  // Every continue starts in the right place, and a new run starts at night.
  g.start('vael',3); test(g.S.section===0&&!g.S.dawn&&g.S.camX===0,'fresh start');
});
await p.close();
const host=await open('http://localhost:4173/?mocknet');
await host.click('#start'); await host.click('#hostbtn');
const guest=await open('http://localhost:4173/?mocknet');
await guest.click('#start');
await guest.waitForSelector('#joinlist button'); await guest.click('#joinlist button');
await host.bringToFront();
await host.evaluate(()=>__game.start('vael',3));
await host.waitForFunction(()=>__game.mate);
await host.evaluate(()=>{const g=__game;g.S.wave=1;g.S.lock=0;g.S.queue=[];g.S.camX=984;g.player.x=1535;g.mate.x=1500});
await host.waitForFunction(()=>__game.S.section===1&&__game.mate.x>1700);
await host.evaluate(()=>{const g=__game;g.god();const e=g.spawn('gnasher',1),p=g.spawn('priest',-1);Object.assign(e,{ai:null,z:0,state:'idle',ward:24});p.state='chant';p.prayer=e;p.t=-9;p.z=0;p.ai=null;g.S.rings.push({x:1950,y:200,t:-3})});
await guest.bringToFront();
await guest.waitForFunction(()=>{const g=__game;return g.S.section===1&&g.S.rings.length&&g.fighters.some(f=>f.ward>0)&&g.fighters.some(f=>f.state==='chant'&&f.prayer)&&Math.abs(g.S.camX-1662)<3});
assert.deepEqual(errors,[]);
console.log('wards, raising, sections, lift, Mordrake, Cindral and co-op passed');
} finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
