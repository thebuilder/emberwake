// Browser checks for the set pieces: the crevice, the terrace, forge hammers and chandeliers. Build first, then run node tools/floors.cjs.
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
  const begin=(stage,wave,x,y=196,hero='vael')=>{
    g.start(hero,stage); g.warp(x); g.S.wave=wave; g.S.paused=true; g.S.lock=0;
    Object.assign(g.player,{x,y}); for(const c of g.cargo)c.state='broken'; walk(0); g.sim(.05);
  };
  const walk=dir=>g.sim(.01,(i,k)=>{k.KeyD=dir>0;k.KeyA=dir<0});
  const jump=sec=>g.sim(sec,(i,k,t)=>{if(t<.01)i.jump=true});
  const foe=(kind,x,y,more={})=>Object.assign(g.spawn(kind,1),{x,y,entered:true},more);
  const tough=()=>{g.player.def={...g.player.def,hp:9999};g.player.hp=9999};

  // Running on from the far edge of a fight, the hero must not outpace the view and carry the next fight along the road.
  g.start('sirra',0); g.warp(190); g.S.paused=true; g.S.wave=1; g.player.x=g.S.camX+520; let met=0;
  g.sim(5,(i,k)=>{i.run=true;k.KeyD=true;if(g.S.lock!==null&&!met)met=g.player.x}); test(met>0&&met<720,'the second fight begins at '+met);

  // The crevice: walking stops at the bank, and every hero clears it with a walking jump.
  begin(0,3,1530); walk(1); g.sim(1.5); test(g.player.x<1575&&g.player.hp===100,'walked into the crevice');
  for(const hero of ['vael','torvin','sirra','maelis']){
    begin(0,3,1540,196,hero); walk(1); g.sim(.3); const hp=g.player.hp; jump(1.2);
    test(g.player.x>1620&&g.player.hp===hp,hero+' could not jump it');
  }
  // Foes leap it on their own, and do not fall in.
  for(const kind of ['gnasher','hollow','ironjaw','bulwark']){
    begin(0,3,1490); tough(); const e=foe(kind,1660,190); let over=false;
    for(let i=0;i<40&&!over;i++){g.sim(.25);over=e.x<1570&&e.z===0}
    test(over&&e.hp===e.def.hp,kind+' did not cross');
  }
  // Knocked in: a small foe is gone, a heavy one and a hero climb out hurt.
  const into=f=>{Object.assign(f,{x:1590,y:194});f.knockdown(1,.3);f.vx=0;g.sim(2.6)};
  begin(0,3,1490); let e=foe('gnasher',1590,194,{ai:null}); into(e); test(!g.fighters.includes(e),'a goblin survives the fall');
  begin(0,3,1490); e=foe('ironjaw',1590,194,{ai:null}); into(e); test(e.hp===e.def.hp-25&&Math.abs(e.x-1590)>20&&e.spr.visible&&e.spr.alpha===1,'ironjaw climbs out');
  begin(0,3,1490); into(g.player); test(g.player.hp===85&&g.player.z===0&&Math.abs(g.player.x-1590)>20,'the hero climbs out');

  // The terrace: walk off the end, stand against the wall, jump back up.
  begin(3,1,1100,194); walk(1); g.sim(1.4); test(g.player.low&&g.player.z===0&&g.player.hp===100,'walked off the edge unhurt');
  walk(-1); g.sim(1.5); test(g.player.low&&g.player.x>1179,'the wall stops him');
  jump(1); test(!g.player.low&&g.player.x<1180&&g.player.z===0,'jumped back up');
  begin(3,1,1040); tough(); for(const kind of ['gnasher','hollow','ironjaw','bulwark']){const f=foe(kind,1290,190); let up=false;for(let i=0;i<48&&!up;i++){g.sim(.25);up=!f.low}test(up,kind+' did not climb');f.gone=true;g.sim(.02)}
  begin(3,1,1000); e=foe('ironjaw',1150,194,{ai:null}); g.sim(.02); e.knockdown(1,1); g.sim(2); test(e.low&&e.hp===e.def.hp-8,'thrown off the edge');

  // A forge hammer: time to step off, then it floors whoever is left, breaks plate, and stands in the way while it is down.
  begin(2,2,1480,196); const h=g.hammers[0]; h.t=2.5; let e3=foe('ironjaw',1470,200,{ai:null}), e4=foe('bulwark',1540,196,{ai:null});
  g.sim(.7); test(g.player.hp===100,'it warns first'); g.sim(.6); test(g.player.hp===80&&e3.hp===e3.def.hp-40&&e4.hp===e4.def.hp,'it strikes what is under it '+g.player.hp);
  begin(2,2,1400,196); g.hammers[0].t=3.6; walk(1); g.sim(.4); test(g.player.x<=1480-45,'nobody walks through the head '+g.player.x);

  const fight=()=>{g.S.wave=2;g.S.lock=g.S.camX};
  // Loose boars: painted first, over one half of the road, and they trample foes as well.
  begin(1,2,1300,220); tough(); let e2=foe('ironjaw',1420,214,{ai:null}); foe('ironjaw',1450,164,{ai:null}); fight();
  g.sim(2.4); test(!g.herd||g.herd.t<0,'no boars at once'); g.sim(.5); test(g.herd.t>0&&!g.hogs.length,'a warning first'); g.sim(3);
  test(g.player.hp===9999-12&&e2.hp===e2.def.hp-22,'trampled '+g.player.hp+' '+e2.hp); test(g.fighters.find(f=>f.y===164).hp===e2.def.hp,'the far half is safe'); g.sim(2.5); test(!g.hogs.length,'they are gone');
  begin(1,2,1300,164); tough(); foe('ironjaw',1450,164,{ai:null}); fight(); g.sim(9); test(g.player.hp===9999,'safe on the far half');
  begin(1,2,1300,214); tough(); foe('ironjaw',1450,164,{ai:null}); fight(); g.sim(30,(i,k,t)=>{if(g.player.z===0&&g.hogs.some(h=>Math.abs(h.x-g.player.x)<95))i.jump=true});
  test(g.player.hp>9999-24,'a jump clears them '+g.player.hp);

  // A chandelier falls on friend and foe, once, after a warning.
  begin(3,4,2340+440,164); const l=g.lamps[0]; g.sim(1); test(l.t===-1,'it hangs');
  g.player.x=l.winch-34; g.player.y=162; g.player.face=1; e=foe('hollow',l.x,l.y,{ai:null}); const b=foe('ironjaw',l.x+90,l.y,{ai:null});
  g.sim(.35,(i,k,t)=>{if(t<.01)i.atk=true}); test(l.t>=0&&e.hp===38,'a blow to the winch, and time to move');
  g.sim(.8); test(e.hp===8&&b.hp===b.def.hp,'it lands on what is under it '+e.hp);
  begin(4,0,300,194); test(g.lamps.length===2&&!g.vents.length,'the pit has chandeliers'); g.lamps[0].t=0; g.sim(1); test(g.player.hp===82,'heroes are not spared '+g.player.hp);
});
await p.close();
// The guest sees the same chandelier come down, and the foe on the terrace at its height.
const host=await open('http://localhost:4173/?mocknet');
await host.click('#title'); await host.click('#start'); await host.click('#hostbtn');
const guest=await open('http://localhost:4173/?mocknet');
await guest.click('#title'); await guest.click('#start');
await guest.waitForSelector('#joinlist button'); await guest.click('#joinlist button');
await host.bringToFront();
await host.evaluate(()=>__game.start('vael',4));
await host.waitForFunction(()=>__game.mate);
await host.evaluate(()=>{__game.lamps[1].t=0});
await guest.bringToFront();
await guest.waitForFunction(()=>__game.stage.id==='pit'&&__game.lamps[1].t>.7&&__game.lamps[0].t===-1);
assert.deepEqual(errors,[]);
console.log('crevice, terrace, hammers, chandeliers and co-op passed');
} finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
