// Browser checks for the foes that belong to one stage: Mirejack, Drowned, Slagling, Stoker, Cinder Guard and Shade.
// Build first, then run node tools/foes.cjs. Set SHOTS to a folder for pictures.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {serveDist}=require('./serve-dist.cjs');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
try {
const context=await browser.newContext({viewport:{width:1152,height:648}}), errors=[];
const open=async url=>{const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await serveDist(p);await p.goto(url);await p.waitForFunction(()=>window.__game);return p};
const p=await open('http://localhost:4173/');
await p.evaluate(()=>{
  const g=__game, test=(ok,s)=>{if(!ok)throw Error(s)};
  let seed=547; Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
  const begin=(stage,x=300,hero='vael')=>{g.start(hero,stage);g.S.paused=true;g.S.wave=1;g.S.lock=0;g.S.queue=[{k:'gnasher',side:1,t:999}];g.S.camX=0;for(const c of g.cargo)c.state='broken';for(const v of g.vents)v.t=-99;Object.assign(g.player,{x,y:200,face:1});return g.player};
  const foe=(kind,x,y=200)=>{const f=g.spawn(kind,1);Object.assign(f,{x,y,entered:true,face:-1,state:'idle',t:0});f.spr.visible=true;f.ai.cd=0;f.ai.side=1;return f};
  const until=(f,state,most=4)=>{for(let i=0;i<most*60&&f.state!==state;i++)g.sim(1/60);test(f.state===state,f.kind+' never reached '+state+', stays '+f.state)};

  // Out of the pool, back into it without harm, and a leap that lands where the hero stood.
  begin(1,150); let f=g.spawn('mirejack',1);
  test(f.state==='sunk'&&!f.spr.visible,'starts under water'); g.sim(1.6);
  test(f.entered&&f.spr.visible&&f.hp===f.def.hp,'climbs out unhurt');
  const pool=g.stage.pools[0]; Object.assign(f,{x:pool.x,y:pool.y,ai:null}); f.knockdown(1,.5); f.vx=0; until(f,'sunk'); g.sim(2);
  test(f.alive&&f.hp===f.def.hp,'swims');
  f=g.spawn('drowned',1); test(f.state==='sunk','the Drowned rises too'); g.sim(1.6);
  Object.assign(f,{x:pool.x,y:pool.y,ai:null}); f.knockdown(1,.5); f.vx=0; g.sim(3); test(!g.fighters.includes(f),'his anchor takes him down');
  for(const moved of [0,30]){
    const h=begin(1,150); f=foe('mirejack',270); until(f,'crouch'); g.sim(.05); h.y=200-moved; g.sim(1.1); f.ai=null;
    test((h.hp<100)===!moved,'leap when the hero moves '+moved+' leaves '+h.hp);
  }

  // A Slagling runs up, lights, and takes friend and foe with him. Leaving the ring, or jumping, is enough.
  for(const [gap,struck] of [[0,true],[80,false]]){
    const h=begin(2); f=foe('slagling',380); const pal=foe('stoker',450); pal.ai=null;
    until(f,'fuse'); pal.x=f.x+20; pal.y=f.y; h.x=f.x-24-gap; g.sim(1.1);
    test(!f.alive&&(h.hp<100)===struck&&pal.hp===pal.def.hp-26,'burst at '+gap+' '+h.hp+' '+pal.hp);
  }
  begin(2,100); f=foe('slagling',300); f.ai=null; f.hp=0; f.knockdown(1); test(f.lit>0,'felled, he is lit'); const next=foe('slagling',f.x+60); next.ai=null;
  g.sim(1.3); test(!f.alive&&!next.alive,'one sets off the next');
  begin(2,100); const smith=foe('grell',300); smith.ai=null; f=foe('slagling',320); f.ai=null; f.light(.1); g.sim(.3); test(smith.crack>0,'a burst cracks the plate');
  begin(2,100); const wall=foe('bulwark',300); wall.ai=null; f=foe('slagling',280); f.ai=null; f.light(.1); g.sim(.3); test(wall.hp<wall.def.hp,'a shield does not stop it');
  // Held when it goes off: he is let go of cleanly.
  const holder=begin(2,300); f=foe('slagling',322); f.ai=null; holder.startGrab(f); f.light(.3); g.sim(2.5); test(holder.held===null&&holder.free,'hands are free again '+holder.state);

  // The Stoker's coals land in their rings, and only there.
  for(const moved of [0,40]){
    const h=begin(2,150); f=foe('stoker',300,190); until(f,'lob'); until(f,'loose'); test(g.S.rings.length===2,'two coals'); h.y=moved?160:200; f.ai=null; g.sim(1.3);
    test((h.hp<100)===!moved,'coals when the hero moves '+moved+' leave '+h.hp);
  }
  begin(2,150); f=foe('stoker',300,190); until(f,'lob'); f.takeHit(g.player,{dmg:1},f.x,f.y); f.ai=null; g.sim(1); test(!g.S.rings.length,'a hit stops the throw');

  // The Cinder Guard keeps to his painted lane, and stands open after it.
  for(const [gap,z,struck] of [[0,0,true],[12,0,true],[18,0,false],[0,70,false]]){
    const h=begin(3,150); f=foe('cinderguard',300); until(f,'couch'); f.ai=null; let open=false;
    g.sim(1.5,()=>{h.y=f.y+gap;if(z)Object.assign(h,{z,vz:0,state:'jump'});open||=f.state==='spent'});
    test((h.hp<100)===struck&&open,'lunge at '+gap+' height '+z+' '+h.hp);
  }
  // The Shade cannot be hit while gone, comes up behind the hero, and is stopped by a blow while sinking.
  const h=begin(3,250); f=foe('shade',380); f.ai.veil=0; until(f,'fade'); f.takeHit(h,{dmg:1},f.x,f.y); test(f.state==='hurt','a blow brings him back');
  f.ai.veil=0; f.ai.cd=0; until(f,'gone'); test(!f.hittable&&f.x<h.x&&f.face===1,'behind the hero'); until(f,'rise'); test(f.hittable,'can be struck as he rises');
  // At the edge of the view there is no room behind, so he comes up in front.
  const e=begin(3,24); f=foe('shade',200); f.ai.veil=0; until(f,'gone'); test(f.x>e.x+20,'no room behind');

  // Everyone has the drawings his moves ask for.
  for(const [kind,tags] of Object.entries({mirejack:['charge','jatk'],drowned:['atk3'],slagling:['charge'],stoker:['charge','loose'],cinderguard:['charge','dash'],shade:['magic','land','atk2']})){
    begin(0); f=foe(kind,300); for(const t of tags)test(f.sheet.anims[t]?.length,kind+' lacks '+t);
  }
});
// A co-op guest sees who is lit, whose lane is painted, who is gone, and where a coal came from.
if(!process.env.QUICK){
  const host=await open('http://localhost:4173/?mocknet'), guest=await open('http://localhost:4173/?mocknet');
  await host.bringToFront(); await host.click('#start'); await host.waitForSelector('#hostbtn'); await host.click('#hostbtn');
  await guest.bringToFront(); await guest.click('#start'); await guest.waitForSelector('#joinlist button'); await guest.click('#joinlist button');
  await host.bringToFront(); await host.evaluate(()=>__game.start('vael',2)); await host.waitForFunction(()=>__game.mate);
  await host.evaluate(()=>{const g=__game;g.god();const put=(k,x)=>Object.assign(g.spawn(k,1),{x,y:200,z:0,entered:true,ai:null,state:'idle'});
    put('slagling',420).lit=99; const c=put('cinderguard',470); c.state='couch'; c.t=-99; const v=put('shade',520); v.state='gone'; v.t=-99; g.S.rings.push({x:380,y:200,t:-3,from:{x:500,y:150}})});
  await guest.bringToFront();
  await guest.waitForFunction(()=>{const g=__game,f=k=>g.fighters.find(f=>f.kind===k);return f('slagling')?.lit>0&&f('cinderguard')?.state==='couch'&&f('shade')?.state==='gone'&&g.S.rings[0]?.from?.x===500},null,{timeout:8000});
}
const shots=process.env.SHOTS;
if(shots)for(const [stage,kinds] of [[1,['mirejack','drowned']],[2,['slagling','stoker']],[3,['cinderguard','shade']]]){
  await p.evaluate(([stage,kinds])=>{const g=__game;g.start('vael',stage);g.S.paused=true;g.S.wave=1;g.S.lock=0;g.S.camX=0;g.S.queue=[{k:'gnasher',side:1,t:999}];Object.assign(g.player,{x:180,y:205,face:1});
    kinds.forEach((k,i)=>{const f=g.spawn(k,1);Object.assign(f,{x:290+i*90,y:200,entered:true,face:-1,ai:null,state:'idle',t:0});f.spr.visible=true});g.sim(.3);g.S.paused=false},[stage,kinds]);
  await p.waitForTimeout(200); await p.screenshot({path:shots+'/foes-'+stage+'.png'});
}
assert.deepEqual(errors,[]);
console.log('Stage foes verified.');
} finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
