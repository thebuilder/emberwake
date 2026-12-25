// Rules of a fight that players feel: swings connect, ways out work, a crash never freezes the game, touch
// controls sit under the thumb, and two heroes meet more foes. node tools/feel.cjs after a build.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {serveDist}=require('./serve-dist.cjs');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
const errors=[];
const open=async(options,url='http://localhost:4173/')=>{
  const context=await browser.newContext({viewport:{width:1152,height:648},...options});
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await serveDist(page); await page.goto(url); await page.waitForFunction(()=>window.__game);
  await page.evaluate(()=>{
    // An empty road, one hero in the middle, and foes that stand where they are put.
    window.arena=(hero='vael',stage=0)=>{const g=__game;g.start(hero,stage);g.S.paused=true;for(const c of g.cargo)c.state='broken';const p=g.player;p.x=300;p.y=195;g.S.camX=0;g.S.wave=99;return p};
    window.foe=(kind,x,y)=>{const f=__game.spawn(kind,1);Object.assign(f,{x,y,entered:true,ai:null,hp:900,face:-1});return f};
    window.press=(sec,key,at=0)=>{let done=false;__game.sim(sec,(input,keys,t)=>{if(!done&&t>=at){input[key]=true;done=true}})};
    window.addEventListener('unhandledrejection',e=>{throw e.reason});
  });
  return page;
};
const page=await open();

// Every swing of both Mordrakes reaches a hero who stands in front of him.
assert.deepEqual(await page.evaluate(()=>{
  const out=[];
  for(const kind of ['warlord','oathbound'])for(const tag of ['atk1','atk2','atk3'])for(const face of [1,-1]){
    const p=arena(), b=foe(kind,300,195), full=p.hp;
    p.x=300+face*60; Object.assign(b,{face,state:'atk',step:9}); b.newAttack(tag); b.tag=''; b.play(tag);
    let hit=false; __game.sim(1,()=>{hit||=p.hp<full}); if(!hit)out.push([kind,tag,face]);
  }
  return out;
}),[],'Mordrake\'s swings connect');
// Whoever stands still between fights is shown the way again.
assert.equal(await page.evaluate(()=>{__game.start('vael',0);__game.S.paused=true;__game.sim(6);return __game.S.goT>0}),true);

// Every swing of every hero reaches a foe anywhere in the lane, short or tall.
const missed=await page.evaluate(()=>{
  const out=[];
  for(const hero of ['vael','torvin','sirra','maelis'])for(const kind of ['gnasher','hollow','ironjaw'])for(const dy of [-12,-6,0,6,12]){
    const p=arena(hero), tags=[...new Set(p.def.combo)];
    for(const tag of tags){
      if(hero==='maelis'&&tag==='atk3')continue; // a hex bolt, tested on its own
      for(const f of __game.fighters)if(f.team)f.gone=true;
      Object.assign(p,{x:300,y:195,face:1,state:'idle',inv:0}); __game.sim(.02);
      const f=foe(kind,335,195+dy), hp=f.hp;
      p.startAtk(p.def.combo.indexOf(tag)+1); __game.sim(.5);
      if(f.hp===hp)out.push(`${hero} ${tag} ${kind} ${dy}`);
    }
  }
  return out;
});
assert.deepEqual(missed,[],'swings that miss a lined-up foe');

// The sprint never becomes a dash into the foe already in front, and still is one with room to run.
assert.deepEqual(await page.evaluate(()=>['near','far'].map(where=>{
  const p=arena(); foe('gnasher',where==='near'?430:560,195);
  __game.sim(where==='near'?.4:.3,(input,keys)=>{keys.KeyD=true;input.run=true});
  if(where==='near')__game.fighters.find(f=>f.team).x=p.x+42;
  __game.sim(.03,(input,keys)=>{keys.KeyD=true;input.run=input.atk=true}); __game.sim(.01,(i,k)=>{k.KeyD=false;i.run=false});
  return p.state;
})),['atk','dash']);

// Turning between swings: toward a foe in reach, never into thin air.
assert.deepEqual(await page.evaluate(()=>[true,false].map(there=>{
  const p=arena(); if(there)foe('ironjaw',262,195); foe('ironjaw',338,195);
  __game.sim(.75,(input,keys,t)=>{input.atk=true;keys.KeyA=t>.05}); __game.sim(0.01,(i,k)=>{k.KeyA=false});
  return p.face;
})),[-1,1]);

// Magic with no shards is a burst that costs health, needs company, and never kills.
assert.deepEqual(await page.evaluate(()=>{
  const p=arena(); __game.S.shards=0;
  press(.1,'magic'); const alone=[p.state,p.hp];
  const f=foe('gnasher',330,195); p.hp=4; press(.3,'magic');
  return [alone,p.hp,f.state,f.hp<900];
}),[['idle',100],1,'down',true]);

// Jump rolls a floored hero up early.
const lying=await page.evaluate(()=>[false,true].map(roll=>{
  const p=arena(); p.knockdown(-1); let t=0, rolled=false;
  while(p.state!=='idle'&&t<4){__game.sim(1/60,input=>{if(roll&&p.bounce&&!rolled)rolled=input.jump=true});t+=1/60}
  return t;
}));
assert.ok(lying[1]<lying[0]-.4,`rolling up saves time: ${lying}`);

// A press on the way down waits for the ground and becomes a swing there.
assert.equal(await page.evaluate(()=>{
  const p=arena(); press(.3,'jump'); while(!(p.vz<0&&p.z<16))__game.sim(1/120);
  __game.sim(1/120,input=>{input.atk=true}); __game.sim(.13); return p.atkTag;
}),'atk1');

// A foe held overhead falls when the hero is hit, and a swing may start with the same drawing twice in a row.
assert.deepEqual(await page.evaluate(()=>{
  const p=arena(), e=foe('gnasher',320,195); e.hp=26;
  p.startGrab(e); p.startThrow(1); while(!(e.z>10&&p.held))__game.sim(1/120);
  p.takeHit({team:1,face:-1,x:400,y:195},{dmg:1},p.x,p.y-20); __game.sim(2.5);
  const landed=[e.z,e.state!=='held'];
  p.state='idle'; p.play('back'); __game.sim(.6); p.state='atk'; p.tag='back'; p.animDone=true; __game.sim(1/120);
  foe('ironjaw',p.x-30,p.y).id; p.face=1; p.state='idle'; p.tag='back'; p.intent.spin=false; p.intent.heavy=false; p.startAtk(1);
  return [landed,p.atkTag,p.spr.currentFrame];
}),[[0,true],'back',0]);

// Drops stay on the screen and magic leaves a drowning foe alone.
assert.deepEqual(await page.evaluate(()=>{
  arena(); const f=foe('ironjaw',-40,195); f.def={...f.def,drop:{meat:1}}; f.hp=0; f.die();
  const x=__game.items.at(-1).x;
  const p=arena('vael',1); const w=foe('ironjaw',400,195); w.state='sunk'; w.t=-5; w.spr.visible=false; __game.S.shards=2;
  press(1.2,'magic'); return [x>=24,w.state,w.hp];
}),[true,'sunk',900]);

// A foe on the far side of a pool finds a way round instead of waiting at the bank.
assert.ok(await page.evaluate(()=>{
  const g=__game,p=arena('vael',1),w=g.stage.pools[0]; p.x=w.x-w.rx-14; p.y=w.y; g.S.camX=Math.max(0,p.x-280); p.def={...p.def,hp:9999}; p.hp=9999;
  const f=g.spawn('gnasher',1); Object.assign(f,{x:w.x+w.rx+60,y:w.y,entered:true}); let t=0; while(p.hp===9999&&t<20){g.sim(.25);t+=.25} return t<20;
}),'the pool is no safe spot');
// A foe on the ground takes one more blow per fall. Every twentieth hit of a streak is worth a shard.
assert.deepEqual(await page.evaluate(()=>{
  const p=arena(), f=foe('ironjaw',330,195); f.knockdown(1); while(!(f.bounce&&f.z===0))__game.sim(1/120);
  f.x=330; const hp=f.hp; p.startAtk(1); __game.sim(.4); const once=hp-f.hp; p.state='idle'; p.startAtk(1); __game.sim(.25);
  const twice=hp-f.hp; __game.S.shards=0; __game.S.hits=19; __game.S.hitsT=1; f.state='idle'; f.x=335; p.state='idle'; p.startAtk(1); __game.sim(.3);
  return [once>0,twice===once,__game.S.shards];
}),[true,true,1]);

// Tips explain moves on the road, and never appear in a boss fight. A tip shows twice at most, so use a fresh player and the road last.
const fresh=await (await browser.newContext()).newPage();
await serveDist(fresh); await fresh.goto('http://localhost:4173/'); await fresh.waitForFunction(()=>window.__game);
assert.deepEqual(await fresh.evaluate(()=>{
  const g=__game, shown=()=>{let seen=false;g.sim(8,()=>{seen||=!document.querySelector('#tip').hidden});return seen}, out=[];
  for(const [stage,kind] of [[0,'warlord'],[1,'brack'],[2,'grell'],[3,'oathbound'],[3,'cindral'],[0,null]]){
    g.start('torvin',stage); g.S.paused=true; g.god(); g.S.lock=0; g.S.shards=2;
    if(kind)g.spawn(kind,1); else g.spawn('gnasher',1);
    out.push(shown());
  }
  return out;
}),[false,false,false,false,false,true]);

// A frame that throws is reported and the game goes on.
const live=await open();
await live.evaluate(()=>{__game.start('vael');window.count=0;const sync=__game.player.sync;__game.player.sync=function(){count++;if(count===3)throw Error('one bad frame');sync.call(this)}});
await live.waitForFunction(()=>count>12);
assert.deepEqual(errors.splice(0).map(e=>e.includes('one bad frame')),[true]);
await live.context().close();

// ---- thumbs. On the panel the ball slides and the base stays, sideways the whole stick appears under the finger. a near miss presses the button, a second finger changes nothing.
for(const [viewport,upright] of [[{width:390,height:844},true],[{width:844,height:390},false]]){
  const phone=await open({viewport,hasTouch:true,isMobile:true}), cdp=await phone.context().newCDPSession(phone);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:touchPoints.map(([id,x,y])=>({id,x,y}))});
  const box=id=>phone.evaluate(id=>{const r=document.getElementById(id).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,r:r.width/2,top:r.top,left:r.left,right:r.right}},id);
  await phone.evaluate(()=>{__game.start('vael');__game.S.wave=99;for(const c of __game.cargo)c.state='broken'});
  await phone.waitForFunction(()=>document.body.classList.contains('playing'));
  const y=viewport.height-90;
  const rest=await box('stickbase'), ball=await box('knob');
  assert.ok(Math.hypot(ball.x-rest.x,ball.y-rest.y)<1,'the ball rests over the middle of its base');
  await touch('touchStart',[1,100,y]); let base=await box('stickbase');
  if(!upright)assert.ok(Math.hypot(base.x-100,base.y-y)<2,'stick under the thumb '+JSON.stringify(base));
  await touch('touchMove',[1,190,y]); base=await box('stickbase');
  if(upright){
    assert.deepEqual([base.x,base.y],[rest.x,rest.y],'the base is bolted to the panel');
    assert.ok((await box('knob')).x-rest.x>30,'the ball follows the thumb');
    assert.ok((await box('panel')).top<=rest.top,'the stick stands on the panel');
  } else assert.ok(Math.abs(base.x-144)<2,'the stick trails a long push');
  // Slightly crooked still means straight on, at a run.
  await touch('touchMove',[1,188,y+18]); await phone.waitForTimeout(150);
  assert.deepEqual(await phone.evaluate(()=>{const {mx,my,run}=__game.player.mv;return {mx,my,run}}),{mx:1,my:0,run:true});
  await touch('touchStart',[1,188,y+18],[2,40,y-60]); await phone.waitForTimeout(60);
  assert.equal(await phone.evaluate(()=>__game.player.mv.mx),1,'a second finger does not take the stick');
  await touch('touchEnd',[1,188,y+18]); await touch('touchEnd');
  const atk=await box('bAtk'), jump=await box('bJump');
  await touch('touchStart',[3,atk.x,atk.y-atk.r-10]);
  assert.equal(await phone.evaluate(()=>document.querySelector('#bAtk').className),'down','near miss');
  await touch('touchMove',[3,jump.x,jump.y]);
  assert.deepEqual(await phone.evaluate(()=>[document.querySelector('#bAtk').className,document.querySelector('#bJump').className]),['','down'],'rolling to jump');
  await touch('touchEnd');
  // Pause answers while the other thumb still holds the stick.
  const button=await box('pausebtn');
  await touch('touchStart',[4,100,y]); await touch('touchStart',[4,100,y],[5,button.x,button.y]); await touch('touchEnd',[4,100,y]);
  await phone.waitForFunction(()=>__game.S.paused); await touch('touchEnd');
  await phone.evaluate(()=>document.querySelector('#resume').click());
  const pause=await box('pausebtn'), screen=await box('screen');
  assert.ok(pause.r>=20,'pause is large enough to hit');
  if(upright)assert.ok((await box('plate')).top<screen.top,'readouts sit at the top of the taller picture');
  else{
    // The fight stays left of the buttons.
    const edge=await phone.evaluate(()=>{const g=__game;g.S.paused=true;g.player.x=g.stage.length-700;g.S.camX=g.player.x-300;g.sim(9,(i,k)=>{k.KeyD=true});g.sim(.01,(i,k)=>{k.KeyD=false});
      const c=document.querySelector('#cv').getBoundingClientRect();return c.left+(g.player.x-g.S.camX)*c.height/324});
    assert.ok(edge<atk.x-atk.r,'hero stays clear of the attack button');
  }
  await phone.context().close();
}

// ---- co-op with a second tab
{
  const url='http://localhost:4173/?mocknet';
  const host=await open({},url), context=host.context(), guest=await context.newPage();
  guest.on('pageerror',e=>errors.push(e.message)); await serveDist(guest); await guest.goto(url); await guest.waitForFunction(()=>window.__game);
  await host.bringToFront(); await host.evaluate(()=>document.querySelector('#hostbtn').click());
  await guest.waitForFunction(()=>document.querySelector('#joinlist button'));
  await guest.evaluate(()=>document.querySelector('#joinlist button').click());
  await guest.waitForFunction(()=>__game.net.role==='guest');
  await host.evaluate(()=>{__game.start('vael');__game.S.paused=true});
  await host.waitForFunction(()=>{__game.sim(.05);return __game.mate});
  // A third player no longer finds the game.
  const third=await context.newPage(); await serveDist(third); await third.goto(url); await third.waitForFunction(()=>window.__game);
  await third.waitForTimeout(400); assert.equal(await third.evaluate(()=>__game.net.hosts.length),0,'a full game is not offered'); await third.close();
  const counts=await host.evaluate(()=>{
    const g=__game, w=g.stage.waves, all=[];
    g.god(); g.mate.def={...g.mate.def,hp:99999}; g.mate.hp=99999;
    g.warp(w[1].at+1); g.mate.x=g.player.x-20; g.sim(.05); all.push(g.S.queue.length);
    for(const f of g.fighters)if(f.team)f.gone=true; g.S.queue=[]; g.S.lock=null;
    g.S.wave=w.length-1; g.S.camX=g.stage.length; g.player.x=g.mate.x=g.stage.length-200; g.sim(1);
    all.push(g.S.boss.def.hp, w[1].spawn.length); return all;
  });
  assert.deepEqual(counts,[5,608,3],'fights grow for two heroes');
  // The guest leaves from the saddle, after the host has fallen: the run ends instead of hanging.
  const [state,bossHp]=await host.evaluate(async()=>{
    const g=__game; g.spawn('rider',1); const h=g.hogs.at(-1), old=h.rider; old.dismount(); old.gone=true; h.cd=0; g.mate.state='idle'; g.mate.mountOn(h);
    Object.assign(g.player,{hp:0,out:true,state:'dead'}); g.S.lives=0; return ['ready',g.S.boss.def.hp];
  });
  assert.equal(state,'ready'); assert.equal(bossHp,608);
  await guest.evaluate(()=>{for(let i=0;i<2;i++)document.querySelector('#quit').click()});
  await host.waitForFunction(()=>{__game.sim(.02);return !__game.mate});
  assert.deepEqual(await host.evaluate(()=>{__game.sim(.5);return [__game.S.mode,__game.S.boss.def.hp]}),['over',380]);
  await context.close();
}
assert.deepEqual(errors,[]);
await browser.close();
console.log('swings, ways out, crash guard, touch controls and co-op scaling passed');
})().catch(e=>{console.error(e);process.exit(1)});
