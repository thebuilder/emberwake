// Browser checks for the stage system and the Drowned Fen. Build first, then run node tools/fen.cjs.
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
// Each stage keeps its own checkpoint, and the arrow keys walk the map.
await p.evaluate(()=>localStorage.setItem('emberwake-save-1',JSON.stringify({heroes:{maelis:{vigor:1}},stages:{fen:{best:500,hero:'vael',rank:'B',checkpoint:3,reached:3}}})));
await p.reload(); await p.waitForFunction(()=>window.__game);
// The menu follows the loading bar, and CONTINUE names the saved fight. The map has the same choice for each stage.
assert.match(await p.textContent('#resumerun'),/DROWNED FEN, FIGHT 4/);
await p.click('#start'); await p.click('#choose');
assert.equal(await p.textContent('#placename'),'THE DROWNED FEN');
assert.equal(await p.textContent('#placebest'),'BEST 500 WITH VAEL, RANK B');
assert.equal(await p.isVisible('#fightsaved'),true);
for(const stage of ['THE EMBERWORKS','CINDER KEEP','THE EMBER PIT','THE ASHEN ROAD']){
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.textContent('#placename'),stage);
  assert.equal(await p.isVisible('#fightsaved'),false);
}
await p.click('.spot[data-stage=fen]');
assert.equal(await p.textContent('.spot.sel span'),'DROWNED FEN'); assert.equal(await p.textContent('.spot.sel em'),'B');
await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
await p.click('#resumerun');
await p.waitForFunction(()=>__game.S.mode==='play');
assert.deepEqual(await p.evaluate(()=>[__game.stage.id,__game.S.wave]),['fen',3]);
await p.evaluate(()=>{
  const g=__game, test=(ok,s)=>{if(!ok)throw Error(s)};
  let seed=547; Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
  const begin=(hero='vael')=>{g.start(hero,1);g.S.paused=true;g.S.wave=1;g.S.lock=0;for(const c of g.cargo)c.state='broken'};
  const drop=(f,p)=>{Object.assign(f,{x:p.x,y:p.y,entered:true,ai:null});f.knockdown(1,.5);f.vx=0};
  // Water: small foes are gone, heavy ones and heroes climb out on dry ground.
  begin();
  const pool=g.stage.pools[0];
  for(const [kind,lost] of [['gnasher',26],['hollow',38],['reedshot',28],['ironjaw',25]]){
    const e=g.spawn(kind,1), full=e.hp; drop(e,pool); let sunk=false;
    g.sim(2.2,()=>{sunk||=e.state==='sunk'});
    test(sunk&&e.hp===full-lost,kind+' in the water '+e.hp);
    test(g.fighters.includes(e)===(kind==='ironjaw'),kind+' afterwards');
    if(kind==='ironjaw')test(e.y>pool.y+10&&e.spr.visible,'ironjaw climbs out');
  }
  // The surface moves on its own, and answers feet at the edge and a body going in.
  begin();
  const water=g.waters[0], picture=()=>water.px.slice().join();
  test(g.waters.length===g.stage.pools.length,'one surface per pool');
  Object.assign(g.player,{x:pool.x-90,y:pool.y+25}); g.S.camX=pool.x-200; g.sim(.1);
  const still=picture(); g.sim(.5); test(picture()!==still,'water drifts');
  water.rings.length=0; Object.assign(g.player,{x:pool.x-10,y:pool.y+pool.ry+2}); g.sim(.02);
  test(water.rings.length===1,'feet at the edge make a ring');
  g.sim(2); water.bubbles.length=0;
  const swimmer=g.spawn('gnasher',1); drop(swimmer,pool);
  for(let i=0;i<200&&swimmer.state!=='sunk';i++)g.sim(1/60);
  test(water.rings.length>=3&&water.bubbles.length>=9,'a body leaves rings and bubbles');
  begin('sirra');
  const h=g.player; drop(h,pool); h.inv=0; g.sim(2);
  test(h.hp===h.def.hp-15&&h.spr.visible&&h.y>pool.y+10,'hero climbs out');
  h.hp=10; drop(h,pool); g.sim(3);
  test(g.S.lives===1&&h.hp===h.def.hp,'hero drowns once');
  // The arrow keeps the lane it was drawn on, and a hit spoils the shot.
  for(const gap of [0,8,11]){
    begin(); const a=g.spawn('reedshot',1);
    Object.assign(a,{entered:true,x:460,y:200}); Object.assign(g.player,{x:250,y:200}); a.ai.cd=0;
    let shot=false;
    g.sim(2.2,()=>{g.player.y=a.state==='draw'||shot?a.y+gap:a.y; shot||=g.arrows.length>0; if(shot)a.ai.cd=9});
    test(shot&&(g.player.hp<100)===(gap<9),'arrow at '+gap);
  }
  begin(); const a=g.spawn('reedshot',1);
  Object.assign(a,{entered:true,x:460,y:g.player.y=200}); g.player.x=250; a.ai.cd=0;
  g.sim(.4); test(a.state==='draw','draws');
  a.takeHit(g.player,{dmg:1},a.x,a.y); g.sim(.3); test(!g.arrows.length&&a.state!=='draw','interrupted');
  // Brack: his lane is what he hits, a heavy blow unseats him, and his boar bolts for good after the first phase.
  for(const [gap,z,struck] of [[0,0,true],[12,0,true],[16,0,false],[0,60,false]]){
    begin(); const b=g.spawn('brack',1), m=b.mount; test(m&&g.S.boss===b,'arrives mounted');
    Object.assign(m,{x:480,y:200,face:-1}); b.entered=true; b.ai=null; Object.assign(g.player,{x:250,y:200+gap});
    m.charge(.3,120);
    g.sim(1.4,()=>{g.player.y=200+gap; if(z)Object.assign(g.player,{z,state:'idle'})});
    test((g.player.hp<100)===struck,'charge at '+gap+' height '+z);
    test(!g.S.mark&&m.state==='idle','charge ends');
  }
  begin(); const b=g.spawn('brack',1), m=b.mount;
  g.sim(3); b.takeHit(g.player,{dmg:22,down:1},b.x,b.y); test(b.mount,'one heavy blow is not enough');
  b.takeHit(g.player,{dmg:22,down:1},b.x,b.y); test(!b.mount&&!m.rider,'unseated');
  g.god(); b.hp=b.def.hp*.5; g.sim(5); test(b.ai.phase===1&&!b.mount,'on foot in the second phase');
  let riders=0; b.hp=b.def.hp*.25; g.sim(6,()=>{riders=Math.max(riders,g.fighters.filter(f=>f.kind==='gnasher').length)});
  test(b.ai.phase===2&&riders===1&&b.enraged,'horn calls one rider');
  // The boar bolts off the screen whether he is in the saddle or already on foot. With none left, nothing is announced.
  const said=()=>!document.querySelector('#msg').hidden&&document.querySelector('#msg').textContent==='HIS BOAR BOLTS!';
  for(const how of ['mounted','on foot','no boar']){
    begin(); const b=g.spawn('brack',1), m=b.mount; g.sim(3); g.god(); document.querySelector('#msg').hidden=true;
    if(how!=='mounted'){ b.knockdown(1); m.x=g.S.camX+400; /* clear of the hero, who would mount it */ g.sim(2.5); test(!b.mount&&m.state==='idle'&&g.hogs.includes(m),'boar waits '+how); }
    if(how==='no boar') m.x=g.S.camX-500;
    b.hp=b.def.hp*.5; let banner=false; g.sim(6,()=>{banner||=said()});
    test(b.ai.phase===1&&!b.mount&&!g.hogs.includes(m),'boar gone '+how);
    test(banner===(how!=='no boar'),'banner '+how);
  }
  // A riderless boar waits to be taken, then runs off. Riding it starts the wait again.
  begin(); const rider=g.spawn('rider',1), wild=rider.mount; g.sim(2); rider.dismount(); rider.gone=true; rider.hp=0; rider.state='dead';
  Object.assign(wild,{x:g.S.camX+300,y:170}); Object.assign(g.player,{x:g.S.camX+100,y:225});
  g.sim(9); test(g.hogs.includes(wild)&&!wild.leaving,'still waiting');
  g.player.mountOn(wild); g.sim(1); g.player.dismount(); g.player.y=225; wild.y=170;
  g.sim(9); test(!wild.leaving,'waits again');
  g.sim(8); test(!g.hogs.includes(wild),'ran off');
});
// Clearing the first stage leads into the Fen with score, shards and an extra life.
await p.evaluate(()=>{const g=__game;g.S.paused=false;g.start('maelis');g.S.paused=true;g.warp(2371);g.sim(1);g.S.score=1234;g.S.shards=3;g.S.boss.hp=0;g.S.boss.knockdown(1);g.sim(5)});
assert.equal(await p.evaluate(()=>__game.S.mode),'clear');
assert.equal(await p.textContent('#again'),'NEXT STAGE');
await p.evaluate(()=>{__game.S.paused=false});
await p.click('#again');
const next=await p.evaluate(()=>{const {S,stage,player,cargo}=__game;return {mode:S.mode,id:stage.id,score:S.score,shards:S.shards,lives:S.lives,hero:player.kind,hp:player.hp,wave:S.wave,cargo:cargo.length}});
assert.deepEqual(next,{mode:'play',id:'fen',score:next.score,shards:3,lives:3,hero:'maelis',hp:92,wave:0,cargo:8});
assert.ok(next.score>=1234);
await p.evaluate(()=>{const g=__game;g.S.paused=true;g.warp(2671);g.sim(1);g.S.boss.hp=0;g.S.boss.knockdown(1);g.sim(5)});
// Points brought from the first stage do not count toward the second stage's best.
const kept=await p.evaluate(()=>({score:__game.S.score,stages:JSON.parse(localStorage.getItem('emberwake-save-1')).stages}));
assert.ok(kept.stages.ashen.best>=1234&&kept.stages.ashen.rank&&kept.stages.fen.rank);
assert.equal(kept.stages.fen.best,Math.max(500,kept.score-next.score));
assert.equal(kept.stages.fen.checkpoint,0);
assert.equal(await p.evaluate(()=>__game.S.mode),'clear');
await p.close();
// A guest follows the host from one stage to the next and sees the arrows.
const host=await open('http://localhost:4173/?mocknet');
await host.click('#start');
await host.click('#hostbtn');
const guest=await open('http://localhost:4173/?mocknet');
await guest.evaluate(()=>localStorage.setItem('emberwake-save-1','{"heroes":{"vael":{"vigor":2}}}'));
await guest.reload(); await guest.waitForFunction(()=>window.__game);
await guest.click('#start');
assert.equal(await guest.isVisible('#choose'),true);
await guest.waitForSelector('#joinlist button');
await guest.click('#joinlist button');
await guest.waitForSelector('#leavebtn:not([hidden])');
assert.equal(await guest.isVisible('#choose'),false,'the host chooses the stage');
await host.bringToFront();
await host.evaluate(()=>__game.start('vael',0));
await host.waitForFunction(()=>__game.mate);
await guest.bringToFront();
await guest.waitForFunction(()=>__game.player&&__game.stage.id==='ashen');
await host.bringToFront();
await host.evaluate(()=>{const g=__game;g.warp(2371);g.sim(1);g.S.boss.hp=0;g.S.boss.knockdown(1);g.sim(5)});
await host.click('#again');
await host.waitForFunction(()=>__game.stage.id==='fen'&&__game.mate&&__game.heroes.length===2);
assert.equal(await host.evaluate(()=>__game.mate.def.hp),116,'the guest keeps upgrades');
await host.waitForTimeout(400);
await guest.bringToFront();
await guest.waitForFunction(()=>__game.stage.id==='fen'&&__game.player&&__game.mate&&__game.cargo.length===8);
assert.deepEqual(errors,[]);
console.log('stage pick, water, arrows, Brack, stage change and co-op passed');
} finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
