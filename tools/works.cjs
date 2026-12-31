// Browser checks for the Emberworks: vents, shields and Forgemaster Grell. Build first, then run node tools/works.cjs.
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
  const begin=(hero='vael')=>{g.start(hero,2);g.S.paused=true;g.S.wave=2;g.S.lock=0;for(const c of g.cargo)c.state='broken';for(const v of g.vents)v.t=0};
  const foe=(kind,x,y=200)=>{const e=g.spawn(kind,1);Object.assign(e,{x,y,face:-1,entered:true,ai:null});return e};
  // A burst floors everyone on the grate, once, and nobody beside it.
  begin(); const v=g.vents[0]; v.t=3.3;
  const on=foe('hollow',v.x-10,v.y), off=foe('hollow',v.x+60,v.y), brute=foe('ironjaw',v.x+14,v.y);
  Object.assign(g.player,{x:v.x-22,y:v.y});
  g.sim(.9); test(on.hp===38&&g.player.hp===100,'only a warning so far');
  g.sim(.7); test(on.hp===24&&brute.hp===81&&g.player.hp===86,'burst '+[on.hp,brute.hp,g.player.hp]);
  test(off.hp===38&&g.player.state==='down'&&g.S.score===0,'burst spares the rest and pays nothing');
  begin(); v.t; g.vents[0].t=4.25; Object.assign(g.player,{x:g.vents[0].x,y:g.vents[0].y,z:60,vz:120,state:'jump'}); g.sim(.45); test(g.player.hp===100,'a jump clears it');
  // The shield stops light blows from the front and nothing else.
  const strike=(data,from=-30)=>{begin();const b=foe('bulwark',300);b.takeHit({team:0,face:Math.sign(-from),x:300+from,y:200},data,300,170);return b};
  test(strike({dmg:14,down:1}).hp===52,'front blocked');
  test(strike({dmg:14},30).hp===38,'behind');
  test(strike({dmg:20,down:1,big:1}).hp===32,'big blow');
  let b=strike({dmg:5,pierce:true}); g.sim(.6); test(!b.guarding,'beaten aside'); b.takeHit(g.player,{dmg:7},b.x,170); test(b.hp===40,'open after a big blow');
  begin(); b=foe('bulwark',g.player.x+34,g.player.y);
  g.sim(.5,(i,k,t)=>{i.atk=t===0}); test(b.hp===52,'a sword swing is blocked');
  g.sim(1,(i,k)=>{k.KeyD=!g.player.held}); test(g.player.held===b,'a shield bearer can be grabbed');
  for(const hero of ['vael','torvin','sirra','maelis']){
    begin(hero); b=foe('bulwark',g.player.x+(hero==='maelis'?80:46),g.player.y); g.S.shards=2;
    g.sim(3,(i,k,t)=>{k.KeyD=false;i.magic=t===0}); test(b.hp<52,hero+' magic gets through');
  }
  begin(); b=foe('bulwark',g.player.x+50,g.player.y);
  g.sim(2,(i,k,t)=>{k.KeyJ=t<1.2;i.atk=t===0}); test(b.hp<52,'a full charge gets through');
  begin('maelis'); b=foe('bulwark',300); b.hp=3; g.S.shards=1; g.sim(6,(i,k,t)=>{i.magic=t===0});
  test(!g.fighters.includes(b),'a curse can finish him behind his shield');

  b=strike({dmg:22,down:1,big:1}); while(b.state!=='idle')g.sim(.05); test(!b.guarding,'open when back on his feet'); g.sim(1.8); test(b.guarding,'and guards again');
  begin(); b=foe('bulwark',300); b.state='atk'; b.takeHit({team:0,face:1,x:270,y:200},{dmg:7},300,170); while(b.state!=='idle')g.sim(.05); test(!b.guarding,'open after a hit during his swing');
  // Turning takes him a moment.
  begin(); b=g.spawn('bulwark',1); Object.assign(b,{x:300,y:200,entered:true,face:-1}); b.ai.cd=9; Object.assign(g.player,{x:345,y:200});
  g.sim(.3); test(b.face===-1,'slow to turn'); g.sim(.6); test(b.face===1,'but turns');
  // Grell: a quarter of the damage until a vent or barrel cracks him, and all of it at the end.
  const hit=(e,data)=>{const was=e.hp;e.inv=0;e.takeHit({team:0,face:1,x:e.x-40,y:e.y},data,e.x,e.y-40);return was-e.hp};
  begin(); const m=foe('grell',420);
  test(hit(m,{dmg:20,down:1,big:1})===8&&m.state!=='down','plated');
  test(hit(m,{dmg:28,pierce:true,crack:true})===28&&!m.plated,'a barrel cracks it');
  test(hit(m,{dmg:20})===20,'soft while cracked'); m.stagger=0;
  g.sim(6.5); test(m.plated&&hit(m,{dmg:20})===8,'closes again');
  g.vents[0].t=4.25; Object.assign(m,{x:g.vents[0].x,y:g.vents[0].y}); g.sim(.4); test(!m.plated,'a vent cracks it');
  begin(); const n=g.spawn('grell',1); Object.assign(n,{x:420,y:200,entered:true}); n.ai.cd=9; g.god();
  n.hp=n.def.hp*.5; g.sim(2); test(n.ai.phase===1,'second phase'); test(g.fighters.some(f=>f.kind==='slagling'),'he calls a Slagling'); for(const f of g.fighters)if(f.kind==='slagling')f.gone=true; Object.assign(g.player,{state:'idle',z:0,inv:0});
  Object.assign(g.player,{x:360,y:200}); n.telegraph('slam',.9,g.player); for(const w of g.vents)w.t=0;
  const hp=g.player.hp; let set=false; g.sim(1.9,()=>{set||=g.vents[0].t>3});
  test(g.player.hp<hp&&set,'the slam hits its ring and sets off a vent'); 
  n.hp=n.def.hp*.2; g.sim(8); test(n.enraged&&!n.plated&&hit(n,{dmg:10})===10,'the plate falls for good');
});
// Continue from a checkpoint, and send the vents to a co-op guest.
await p.evaluate(()=>{const g=__game;g.S.paused=false;g.start('vael',2);g.S.paused=true;g.god();g.warp(2721);g.sim(4);g.S.boss.hp=0;g.S.boss.knockdown(1);g.sim(6)});
assert.equal(await p.evaluate(()=>__game.S.mode),'clear');
await p.close();
const host=await open('http://localhost:4173/?mocknet');
await host.click('#start'); await host.click('#hostbtn');
const guest=await open('http://localhost:4173/?mocknet');
await guest.click('#start');
await guest.waitForSelector('#joinlist button'); await guest.click('#joinlist button');
await host.bringToFront();
await host.evaluate(()=>__game.start('vael',2));
await host.waitForFunction(()=>__game.mate);
await host.evaluate(()=>{const e=__game.spawn('bulwark',300);Object.assign(e,{x:300,y:200,entered:true,ai:null})});
await guest.bringToFront();
await guest.waitForFunction(()=>__game.stage.id==='works'&&__game.vents.length===5&&__game.vents.some(v=>v.t>3.2)&&__game.fighters.some(f=>f.kind==='bulwark'&&f.tag==='idle'&&f.guarding));
// A shield that has been beaten down looks lowered to the guest as well.
await host.evaluate(()=>{__game.fighters.find(f=>f.kind==='bulwark').open=9});
await guest.waitForFunction(()=>__game.fighters.some(f=>f.kind==='bulwark'&&f.tag==='open'&&!f.guarding));
assert.deepEqual(errors,[]);
console.log('vents, shields, Grell, stage clear and co-op passed');
} finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
