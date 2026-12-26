const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {serveDist}=require('./serve-dist.cjs');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
try {
const p=await browser.newPage({viewport:{width:1152,height:648}})
const errors=[]
p.on('pageerror',err=>{errors.push(err);console.error(err.message)})
await p.route('https://**',route=>route.abort())
await serveDist(p)
await p.goto('http://localhost:4173/')
await p.waitForFunction(()=>window.__game,null,{timeout:10000})
await p.evaluate(()=>document.fonts.ready)
for(const [width,height] of [[390,844],[1152,648]]){
  await p.setViewportSize({width,height})
  await p.waitForFunction(portrait=>document.body.classList.contains('portrait')===portrait,height>width)
  if(await p.evaluate(()=>document.querySelector('#title').dataset.step==='home'))await p.click('#start')
  let origin
  for(const hero of ['torvin','sirra','maelis','vael']){
    await p.keyboard.press('ArrowRight')
    const {selected,layout}=await p.evaluate(()=>({
      selected:[...document.querySelectorAll('#specialty span')].filter(el=>getComputedStyle(el).visibility==='visible').map(el=>el.dataset.hero),
      layout:[...document.querySelectorAll('#pick h2,.hero,#specialty,#choose')].map(el=>{
        const {x,y,width,height}=el.getBoundingClientRect()
        return [x,y,width,height]
      }),
    }))
    assert.deepEqual(selected,[hero])
    origin??=layout
    assert.deepEqual(layout,origin,'Title moved for '+hero+' at '+width)
  }
}
// The title keeps its final layout while the game script is still loading, and a press does nothing yet.
{
  const loading=await browser.newPage(), ready=await browser.newPage()
  await serveDist(ready)
  await serveDist(loading)
  await loading.route('**/assets/*.js',r=>new Promise(()=>{})) // never arrives
  const layout=page=>page.evaluate(async()=>{
    await document.fonts.ready
    return [...document.querySelectorAll('#screen,#title,#title h1')].map(el=>{
      const {x,y,width,height}=el.getBoundingClientRect()
      return [x,y,width,height]
    })
  })
  for(const [width,height] of [[390,844],[844,390],[1152,648]]){
    await loading.setViewportSize({width,height})
    await loading.goto('http://localhost:4173/',{waitUntil:'commit'})
    await loading.waitForFunction(()=>document.querySelector('#screen')?.style.transform)
    await loading.click('#title')
    assert.equal(await loading.isVisible('#loadbar'),true)
    assert.equal(await loading.isVisible('#title button'),false,'no button before the game is ready')
    await ready.setViewportSize({width,height})
    await ready.goto('http://localhost:4173/')
    await ready.waitForFunction(()=>window.__game)
    assert.equal(await ready.isVisible('#loadbar'),false)
    assert.equal(await ready.isVisible('#start'),true,'START follows the loading bar by itself')
    assert.deepEqual(await layout(loading),await layout(ready),'Title moved after loading at '+width)
  }
  await loading.close(); await ready.close()
}
// Art that never arrives says so and offers another try.
{
  const broken=await browser.newPage()
  await serveDist(broken)
  await broken.route('**/assets/hog*.webp',r=>r.abort())
  await broken.goto('http://localhost:4173/')
  await broken.waitForSelector('#retry',{state:'visible',timeout:15000})
  await broken.unroute('**/assets/hog*.webp')
  await broken.click('#retry')
  await broken.waitForFunction(()=>window.__game)
  assert.equal(await broken.isVisible('#retry'),false)
  await broken.close()
}
// A blocked script or a stray error from the host page must not stop the game from starting.
{
  const other=await browser.newPage()
  await serveDist(other)
  await other.route('https://**',route=>route.abort())
  await other.addInitScript(()=>{
    Promise.reject(Error('from an extension'))
    addEventListener('DOMContentLoaded',()=>{const s=document.createElement('script');s.src='https://toolbar.test/a.js';document.head.append(s)})
  })
  await other.goto('http://localhost:4173/')
  await other.waitForFunction(()=>window.__game)
  for(const press of ['#start','#choose','#fight'])await other.click(press)
  await other.waitForTimeout(300)
  assert.equal(await other.evaluate(()=>window.__game?.S.mode),'play','Start works beside a blocked script')
  await other.close()
}
const result=await p.evaluate(()=>{
 const g=__game,out=[]
 let seed=547; Math.random=()=> (seed=seed*16807%2147483647)/2147483647
 const test=(cond,s)=>{if(!cond)throw Error(s)}
 // A jar, a barrel and a crate near the start, whatever the stage itself holds.
 const start=g.start;
 g.start=(...args)=>{
   start(...args);
   [['jar',144,167,12,28],['barrel',264,194,16,36],['crate',392,226,16,36]].forEach(([kind,x,y,radius,height],i)=>
     Object.assign(g.cargo[i],{kind,x,y,radius,height,homeX:x,homeY:y,startX:x,startY:y,loot:undefined}));
 }
 // Turns mid-step, during a strike and on a mount keep the current frame.
 for(const kind of ['vael','torvin','sirra','maelis','gnasher','hollow','ironjaw','warlord']){
   const hero=['vael','torvin','sirra','maelis'].includes(kind);
   g.start(hero?kind:'vael');
   const f=hero?g.player:g.spawn(kind,1);
   for(const tag of ['walk','sidestep','run','atk1','atk2','atk3','back','heavy','jatk','jkick','plunge','ride','hurt','down','getup','death','brace','slam']){
     if(!f.sheet.anims[tag])continue;
     const pose=Math.min(1,f.sheet.anims[tag].length-1);
     f.show(tag,pose);
     for(const face of [1,-1,1]){
       f.face=face; f.sync();
       const view=face===1?f.sheet:f.sheet.left;
       test(f.spr.scale.x===1&&f.spr.currentFrame===pose&&f.spr.texture===view.anims[tag][pose].texture,kind+' '+tag+' turn');
       test(f.frame===view.boxes[tag][pose],kind+' '+tag+' landmarks');
       test(f.shadow.visible&&f.shadow.texture===f.frame.shadows[0],kind+' '+tag+' shadow');
       test(Math.abs(f.shadow.anchor.y*f.shadow.texture.height-3)<.001,kind+' shadow baseline');
     }
   }
   // Follow each reaction through the actual physics, including hit-stop.
   for(const face of [-1,1]){
     const enemy=hero?g.spawn('gnasher',1):g.player;
     Object.assign(enemy,{x:270+face*48,y:210,ai:null})
     Object.assign(f,{ai:null,x:270,y:210,face,poise:0,open:2,stun:0,inv:0})
     const tap=()=>f.takeHit(enemy,{dmg:1},f.x,f.y-32)
     tap()
     for(let k=0;k<34;k++)f.update(1/120)
     test(f.state==='hurt'&&f.spr.currentFrame>0,kind+' no recoil')
     tap()
     test(f.tag==='hurt'&&f.spr.currentFrame===0,kind+' repeat hit did not restart')
     for(let k=0;k<60;k++)f.update(1/120)
     test(f.state==='idle',kind+' hit stun')
     for(const lethal of [false,true]){
       f.hp=lethal?0:f.def.hp
       f.knockdown(-face,lethal?1.25:.6)
       const seen=new Set()
       for(let k=0;k<360;k++){
         f.sync()
         seen.add(f.tag+f.spr.currentFrame)
         if(f.state==='dead'||f.state==='idle')break
         if(f.tag==='death'||f.tag==='getup')test(f.z===0,kind+' early landing')
         if(f.tag==='down'&&f.spr.currentFrame===3)test(f.bounce,kind+' early impact')
         f.update(1/120)
       }
       const finish=lethal?'death':'getup'
       test(f.state===(lethal?'dead':'idle')&&f.z===0,kind+' '+finish+' state')
       test(f.shadow.visible&&f.spr.visible,kind+' detached body')
       for(let k=0;k<5;k++)test(seen.has('down'+k),kind+' missing fall '+k)
       for(let k=0;k<4;k++)test(seen.has(finish+k),kind+' missing '+finish+k)
       test(!seen.has(lethal?'getup0':'death0'),kind+' wrong recovery')
     }
     Object.assign(f,{hp:f.def.hp,state:'idle',vx:0,vy:0,stagger:0})
   }
 }
 // Exercise real jump inputs, including the early plunge that can finish
 // its animation before reaching the road. It must not restart in flight.
 for(const hero of ['vael','torvin','sirra','maelis'])for(const face of [-1,1]){
   for(const kind of ['jatk','jkick','plunge']){
     g.start(hero);g.S.wave=1;
     const f=g.player
     Object.assign(f,{face,x:270,y:200})
     for(const c of g.cargo)c.state='broken'
     f.intent.mx=kind==='jkick'?face:0
     f.startJump()
     let last=-1,active=false
     for(let step=0;step<150&&f.state==='jump';step++){
       f.intent.atk=step===33
       f.intent.my=kind==='plunge'&&f.intent.atk?1:0
       f.update(1/120)
       if(!f.atkTag)continue
       const frame=f.spr.currentFrame
       test(f.tag===kind&&frame>=last&&f.face===face,hero+' '+kind+' restarted')
       last=frame
       active||=!!f.hitBox()
     }
     test(active&&last===f.sheet.anims[kind].length-1&&f.z===0,hero+' '+kind+' incomplete')
   }
 }
 // An input on an extra windup drawing must not chain early. A hit
 // input should chain on the first recovery drawing, in either facing.
 for(const hero of ['vael','torvin','sirra','maelis']){
   for(const face of [-1,1]){
     g.start(hero)
     const f=g.player
     Object.assign(f,{face,x:210,y:220})
     f.startAtk(1)
     const beats=f.sheet.json.meta.beats.atk1
     const held=beats.indexOf(1)
     test(held>1,hero+' windup')
     f.intent.atk=true
     f.spr.gotoAndStop(held-1);f.update(0)
     test(!f.buffer,hero+' early buffer')
     f.spr.gotoAndStop(held);f.update(0)
     test(f.buffer,hero+' contact buffer')
     f.intent.atk=false
     const recovery=beats.indexOf(beats.at(-1))
     f.spr.gotoAndStop(recovery-1);f.update(0)
     test(f.step===1,hero+' early chain')
     f.spr.gotoAndStop(recovery);f.update(0)
     test(f.step===2&&f.tag===f.def.combo[1],hero+' missed chain')
   }
 }
 // A body thrown from shoulder height must stay airborne until its own bounce.
 for(const dir of [-1,1]){
   g.start('vael')
   const h=g.player,foe=g.spawn('hollow',1)
   Object.assign(h,{x:270,y:200,face:1})
   Object.assign(foe,{x:290,y:200,ai:null})
   h.startGrab(foe)
   h.startThrow(dir)
   let thrown=false
   for(let i=0;i<240&&!foe.bounce;i++){
     h.update(1/120)
     foe.update(1/120)
     if(foe.thrown){
       thrown=true
       test(foe.tag==='down'&&foe.spr.currentFrame<3&&foe.face===-dir,'early thrown impact')
     }
   }
   test(thrown&&foe.bounce&&foe.spr.currentFrame===3,'throw landing')
 }
 g.start('vael')
 const boss=g.spawn('warlord',1)
 Object.assign(boss,{ai:null,state:'bleap',z:0.1,vz:254,x:400,y:220})
 Object.assign(g.player,{x:363,y:220,inv:0})
 const before=g.player.hp
 const chop=new Set()
 while(boss.state==='bleap'&&boss.t<1){
   boss.update(1/120)
   if(boss.tag==='jatk')chop.add(boss.spr.currentFrame)
   test(!boss.hitBox()&&(!boss.z||g.player.hp===before),'boss hit before landing')
 }
 test(chop.size===4,'incomplete boss jump')
 test(boss.state==='bskid'&&boss.tag==='slam'&&boss.spr.currentFrame===0,'boss landing')
 test(g.player.hp===before-18&&g.player.state==='down','missing jump impact')
 for(let i=0;i<160;i++)boss.update(1/120)
 test(boss.tag==='slam'&&boss.spr.currentFrame===4&&boss.open>0,'boss swing recovery')
 for(const hero of ['vael','torvin','sirra','maelis']){
   for(let dir of [1,-1]){
     g.start(hero)
     const walker=g.player;
     walker.x=240;walker.y=192;g.S.wave=1;
     for(const c of g.cargo)c.state='broken';
     const stride=walker.sheet.json.meta.gait.walk;
     const count=walker.sheet.anims.walk.length;
     const frameAt=distance=>Math.round(distance*count/stride)%count;
     g.sim(1,(input,keys,t)=>{
       keys.KeyD=dir===1;keys.KeyA=dir===-1;
       if(!t)return;
       const distance=(Math.round(walker.x)-240)*dir;
       test(walker.tag==='walk'&&walker.spr.currentFrame===frameAt(distance),hero+' foot slip at '+distance);
     })
     g.sim(.1,(_,keys)=>{keys.KeyD=keys.KeyA=false})
     const rest=Math.round(walker.x)
     g.sim(.12,(_,keys)=>{keys.KeyD=dir===1;keys.KeyA=dir===-1})
     test(walker.spr.currentFrame===frameAt((Math.round(walker.x)-rest)*dir),hero+' stride restart')
     g.start(hero)
     const runner=g.player, start=dir===1?240:340;
     runner.x=start;runner.y=192;g.S.wave=1;
     for(const c of g.cargo)c.state='broken';
     const runStride=runner.sheet.json.meta.gait.run;
     const seen=new Set();
     g.sim(.68,(input,keys,t)=>{
       input.run=true;keys.KeyD=dir===1;keys.KeyA=dir===-1;
       if(!t)return;
       const distance=(Math.round(runner.x)-start)*dir;
       const frame=(1+Math.round(distance*8/runStride))%8;
       test(runner.tag==='run'&&runner.spr.currentFrame===frame,hero+' sprint at '+distance);
       seen.add(frame);
     })
     test(seen.size===8,hero+' incomplete sprint')
     g.sim(.03,(input,keys)=>{input.run=false;keys.KeyD=keys.KeyA=false;})
     g.start(hero)
     let h=g.player;h.x=264-61*dir;h.face=dir;h.y=194;g.S.wave=1;
     const e=g.spawn('ironjaw',dir);e.ai=null;e.x=264+155*dir;e.y=194;e.entered=true;e.poise=0;
     const q=g.spawn('ironjaw',dir);q.ai=null;q.x=e.x;q.y=220;q.entered=true
     let states=new Set(),barrel=g.cargo[1];
     g.sim(.5,(i,k)=>{k.KeyD=dir===1;k.KeyA=dir===-1})
     test(Math.abs(barrel.x-h.x)===25,'barrel block '+hero)
     g.sim(1.2,(i,k,t)=>{k.KeyD=k.KeyA=false;i.atk=t===0;states.add(barrel.state)})
     test(states.has('flight')&&states.has('broken')&&states.has('lift'),'throw '+[hero,dir,...states])
     test(e.hp===67&&q.hp===95,'hit and depth '+[hero,dir,e.hp,q.hp])
     test(h.free,'toss recovery')
   }
   for(let [id,x,y,loot] of [[0,144,167,'shard'],[2,392,226,'meat']]){
     g.start(hero);g.S.wave=1;g.player.x=x-32;g.player.y=y;g.cargo[id].loot=loot
     g.sim(.35,(i,k,t)=>{i.atk=t===0})
     test(g.cargo[id].state==='broken'&&g.items.length===1&&g.items[0].kind===loot,'smash '+hero+id)
   }
   out.push(hero)
 }
 g.start('vael');g.player.x=210;g.S.wave=1
 g.sim(.96,(i,k,t)=>{i.jump=t===0;k.KeyD=true})
 test(g.cargo[1].state==='solid'&&g.player.x>290,'jump')
 g.start();g.sim(.01,(i,k)=>{k.KeyD=false})
 test(g.cargo.every(c=>c.state==='solid'),'reset')
 for(let kind of ['hollow','gnasher','ironjaw'])for(let axis of ['x','y']){
   g.start()
   g.S.wave=1
   const e=g.spawn(kind,1)
   Object.assign(e.ai,{side:1,reside:10,cd:0,back:0})
   e.entered=true;e.x=axis==='x'?332:264;e.y=axis==='x'?194:225
   g.player.x=axis==='x'?146:264-e.def.ai.range;g.player.y=axis==='x'?194:155
   g.sim(2.4)
   test(g.cargo[1].state==='broken'||e.x<239||e.y<184,'blocked '+kind+axis)
 }
 for(const face of [-1,1]){
   g.start('maelis');g.S.wave=1;
   const f=g.player;f.face=face;f.x=185;f.y=225;
   let launch;
   g.sim(1.7,(i,k,t)=>{
     i.atk=t===0;k.KeyJ=t<1.1;
     if(!launch&&g.bolts.length){
       const b=g.bolts[0];
       test(f.frame.gem && Math.abs(b.x-f.x-face*f.frame.gem.x)<4 && b.h===f.frame.gem.h && Math.sign(b.vx)===face,'staff gem '+face);
       launch=true;
     }
   });
   test(launch,'no bolt '+face);
 }
 g.start('maelis');g.S.wave=1;
 let active=new Set(),casts=new Set()
 g.sim(1.5,(i,k,t)=>{i.atk=g.player.state==='idle'&&t===0||g.player.state==='atk'&&g.player.sheet.json.meta.beats[g.player.tag][g.player.spr.currentFrame]===1&&g.player.step<3;active.add(g.player.tag);if(g.bolts.length)casts.add(g.player.tag)})
 test(casts.has('atk3')&&!casts.has('atk1')&&!casts.has('atk2'),'melee '+[...active,...casts])
 g.start('maelis');g.S.wave=1
 let big=false
 g.sim(1.65,(i,k,t)=>{i.atk=t===0;k.KeyJ=t<1.1;big||=g.bolts.some(b=>b.big)})
 test(big,'charged')
 g.start(); g.S.wave=1;
 const rider=g.spawn('rider',1), hog=g.hogs[0];
 rider.dismount(); Object.assign(hog,{state:'idle',x:182,y:194});
 g.player.mountOn(hog);
 g.sim(.8,(i,k)=>{k.KeyD=true});
 test(g.cargo[1].state==='broken'&&g.player.x>265,'mounted obstacles');
 // Check both facings, every saddle frame and the transition out of a charge.
 for (const kind of [...out,'gnasher']) {
   g.start(kind==='gnasher'?'vael':kind); g.S.wave=1;
   const goblin=g.spawn('rider',1), mount=g.hogs[0];
   goblin.ai=null;
   if(kind!=='gnasher') { goblin.dismount(); g.player.mountOn(mount); }
   const f=mount.rider;
   Object.assign(mount,{x:180,y:188,state:'idle'});
   for(const face of [-1,1]) for(const tag of ['idle','run','gore']) {
     mount.face=face;
     mount.play(tag);
     for(let frame=0;frame<mount.spr.totalFrames;frame++){
       mount.spr.gotoAndStop(frame);
       mount.syncRider(); f.sync(); mount.sync();
       const a=f.frame.seat, b=mount.frame.seat;
       test(f.x+face*a.x===mount.x+face*b.x && f.y-f.z+a.y===mount.y+b.y,'seat drift '+kind+tag);
       test(mount.reins.visible && f.face===face,'reins '+kind+tag);
       test(f.spr.currentFrame===(tag==='run'?1:tag==='gore'?2+frame:0),'pose '+kind+tag);
     }
   }
   mount.dismountJump(); mount.sync();
   test(!mount.reins.visible && !f.mount && f.state==='jump','dismount '+kind);
 }
 // Stay near the first barrel and tap attack without moving the camera.
 // A lock of zero used to requeue the entire encounter every tick.
 for(const hero of out){
   g.start(hero)
   const enemies=new Set()
   let nextTap=0
   g.sim(23,(input,keys,t)=>{
     keys.KeyD=g.S.wave===0&&g.player.x<235
     if(g.S.wave!==0)return
     if(!keys.KeyD&&t>=nextTap){input.atk=true;nextTap=t+.22}
     const live=g.fighters.filter(f=>f.team===1&&f.alive)
     test(live.length<=1,'opening swarm for '+hero)
     for(const f of live){
       if(!enemies.has(f))test(g.S.lock===0&&f.kind==='gnasher'&&f.x>g.player.x,'unexpected opening spawn')
       enemies.add(f)
     }
   })
   test(enemies.size===2&&g.S.wave===1&&g.S.lock===null&&g.S.lives===2,'opening clear for '+hero)
 }
 // Second encounter overlaps two familiar opponents, then sends a third, without a rear ambush.
 for(const hero of out){
   g.start(hero);g.warp(650)
   let nextTap=0
   const arrivals=new Map()
   g.sim(22,(input,keys,t)=>{
     keys.KeyD=g.S.wave===1&&g.player.x<695
     if(g.S.wave!==1)return
     if(!keys.KeyD&&t>=nextTap){input.atk=true;nextTap=t+.26}
     for(const f of g.fighters.filter(f=>f.team===1&&f.alive)){
       if(arrivals.has(f))continue
       test(f.kind==='gnasher'&&!f.mount&&f.x>g.player.x,'unexpected early flanker or rider')
       arrivals.set(f,t)
     }
   })
   const [first,second]=arrivals.values()
   test(arrivals.size===3&&second-first>.5&&g.S.wave===2&&g.S.lives===2,hero+' second wave')
 }
 // Delay clearing the infantry to ensure the rider actually waits.
 const live=()=>g.fighters.filter(f=>f.team===1&&f.alive)
 const defeat=f=>f.takeHit(g.player,{dmg:999,down:true},f.x,f.y-25)
 g.start();g.warp(1070);g.sim(5)
 test(live().map(f=>f.kind).join()==='hollow,gnasher'&&!g.hogs.length,'infantry first')
 defeat(live()[0]);g.sim(.25)
 test(!g.hogs.length&&live().length===1,'early rider')
 defeat(live()[0]);g.sim(.25)
 test(live().length===1&&live()[0].mount===g.hogs[0]&&g.hogs.length===1,'solo rider')
 defeat(live()[0]);g.sim(.1)
 test(g.S.wave===3&&g.S.lock===null,'rider clear')
 // Fill the later fights to the cap, then clear each group and reach the gate.
 for(const [x,cap,total] of [[1500,3,4],[1910,4,6]]){
   g.start();g.warp(x);g.god();g.sim(9)
   test(live().length===cap,'enemy cap at '+x)
   live().forEach(defeat);g.sim(.1)
   test(live().length===total-cap,'reinforcements at '+x)
   live().forEach(defeat);g.sim(.1)
   test(g.S.lock===null,'camera unlock at '+x)
 }
 g.warp(2370);g.sim(.6)
 test(g.S.boss?.kind==='warlord','boss at gate')
 // Every opening swing is held long enough to see, and heavy ones glow.
 for(const [kind,heavy,least] of [['gnasher',false,.25],['hollow',false,.32],['ironjaw',false,.4],['ironjaw',true,.6],['warlord',false,.4]]){
   g.start();g.S.wave=3;g.player.x=80
   const e=g.spawn(kind,1)
   Object.assign(e,{ai:{},x:300,y:200});e.intent.heavy=heavy
   e.startAtk(1)
   test(e.warn===(heavy||e.def.boss?1:0),kind+' glow')
   let sec=0
   while(!e.hitBox()&&sec<2){e.update(1/120);sec+=1/120}
   test(sec>=least&&sec<1&&!e.warn,kind+' swing after '+sec.toFixed(2))
   e.startAtk(1);e.poise=0
   if(!e.def.boss){e.takeHit(g.player,{dmg:1},e.x,e.y);test(e.state==='hurt'&&!e.warn,kind+' interrupted')}
 }
 // A rider must come into view before charging, even at a hero on that edge.
 g.start();g.S.wave=3;g.S.lock=0;g.player.x=550
 const ambusher=g.spawn('rider',1)
 g.sim(4,()=>{if(ambusher.mount?.state==='gore')test(ambusher.entered,'charge from off screen')})
 test(ambusher.entered,'rider waits off screen')
 // Mordrake hits the ground he paints, above and below him, and a jump clears it.
 for(const hero of out)for(const [move,depth] of [['dash',13],['spin',18]])for(const side of [-1,1])for(const [gap,air,struck] of [[1,0,true],[depth-1,0,true],[depth+2,0,false],[1,60,false]]){
   g.start(hero);g.S.wave=5;g.S.lock=0
   for(const c of g.cargo)c.state='broken'
   const b=g.spawn('warlord',1),h=g.player;Object.assign(b,{entered:true,x:move==='dash'?440:250,y:194,ai:null})
   Object.assign(h,{x:200,y:194+side*gap})
   b.telegraph(move,.7,h)
   g.sim(1.8,()=>{if(air)Object.assign(h,{state:'idle',z:air})})
   test((h.hp<h.def.hp)===struck,hero+' '+move+' at '+side*gap+' height '+air)
 }
 // A dash runs on its feet and kicks up dust, then ends on the strike.
 for(const hero of out)for(const face of [-1,1]){
   g.start(hero)
   for(const c of g.cargo)c.state='broken'
   const h=g.player,strides=new Set();Object.assign(h,{x:250,y:194,face})
   let dust=0,last
   h.startDash()
   g.sim(.75,()=>{
     if(h.tag==='dash')strides.add(last=h.spr.currentFrame)
     dust=Math.max(dust,g.fxs.length)
   })
   test(strides.size===5,hero+' dash strides '+[...strides])
   test(last===4,hero+' dash ends on '+last)
   test(dust>=2,hero+' dash dust '+dust)
   test(h.state==='idle'&&h.tag==='idle',hero+' dash recovery '+h.tag)
 }
 // Maelis is drawn crossing the gap instead of floating where she lands.
 g.start('maelis')
 {
   const h=g.player,seen=[];Object.assign(h,{x:200,y:194,face:1})
   h.startDash()
   g.sim(.2,()=>seen.push(h.drawX))
   test(seen[0]<220&&seen.at(-1)===h.x&&seen.every((x,i)=>!i||x>=seen[i-1]),'maelis blink path')
 }
 // The second blow of a combo connects with a goblin, not the air above him.
 for(const hero of out)for(const face of [-1,1]){
   g.start(hero);g.S.wave=5;g.S.lock=0
   for(const c of g.cargo)c.state='broken'
   const h=g.player,foe=g.spawn('gnasher',1);Object.assign(h,{x:250,y:194,face})
   Object.assign(foe,{entered:true,x:250+face*42,y:194,ai:null,hp:999})
   h.state='atk';h.t=0;h.newAttack('atk2');h.play('atk2',true)
   g.sim(.3)
   test(foe.hp<999,hero+' second hit misses a goblin')
 }
 // Exercise AI-driven approaches instead of forcing the animation tag.
 for(const kind of ['gnasher','hollow','ironjaw','warlord']){
   g.start();g.S.wave=3;g.S.lock=0
   for(const c of g.cargo)c.state='broken'
   const enemy=g.spawn(kind,1)
   Object.assign(enemy,{entered:true,x:525,y:186})
   Object.assign(enemy.ai,{cd:4,side:1,reside:5})
   const runFrames=new Set()
   let walking=false
   g.sim(2.4,()=>{
     if(enemy.tag==='run')runFrames.add(enemy.spr.currentFrame)
     if(enemy.tag==='walk'&&runFrames.size)walking=true
   })
   test(runFrames.size===8&&walking,kind+' run into walk '+runFrames.size)
 }
 // The roast settles on its platter, heals once and takes its shadow with it.
 g.start();g.S.wave=1;g.player.x=360;g.player.y=226;g.player.hp=40;g.cargo[2].loot='meat'
 g.sim(.8,(i,k,t)=>{i.atk=t===0})
 const dish=g.items[0]
 test(dish.kind==='meat'&&dish.spr.width===36&&dish.z===0&&dish.shadow.visible,'turkey plate')
 g.player.x=dish.x;g.sim(.1)
 test(!g.items.length&&dish.shadow.destroyed&&g.player.hp===85,'turkey collected')
 return out
})
console.log(result,'title layout, progression, turkey, throws, smash, jump, AI, bolts, mounts, hit reactions, deaths and boss slam passed')
if(errors.length) throw Error('runtime exceptions')
}finally{await browser.close()}
})()
