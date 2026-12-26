// Drives the pause menu, saves, upgrades and controller support in the built game.
// Run after npm run build: node tools/menus.cjs [folder for screenshots]
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {serveDist}=require('./serve-dist.cjs');
const shots=process.argv[2];
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
try {
const errors=[];
const open=async(options={},query='',context)=>{
  context??=await browser.newContext({viewport:{width:1152,height:648},...options});
  // A controller the test can press.
  await context.addInitScript(()=>{window.pad={connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))};navigator.getGamepads=()=>window.usePad?[pad]:[]});
  const page=await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(e.message));
  await serveDist(page);
  await page.goto('http://localhost:4173/'+query);
  await page.waitForFunction(()=>window.__game);
  return page;
};
const shown=(page,id)=>page.evaluate(id=>!!document.getElementById(id).getClientRects().length,id);
const waitShown=(page,id,on=true)=>page.waitForFunction(([id,on])=>!!document.getElementById(id).getClientRects().length===on,[id,on],{timeout:5000});
const mode=page=>page.evaluate(()=>[__game.S.mode,__game.S.paused]);
const shot=async(page,name)=>{if(shots)await page.screenshot({path:`${shots}/${name}.png`})};
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake-save-1')));
// Win fights at once and slide past cargo, until this many are cleared.
const fight=(page,until=99)=>page.evaluate(until=>{
  const g=__game,p=g.player;
  for(let i=0;i<200&&g.S.mode==='play'&&g.S.wave<until;i++)g.sim(.5,()=>{
    p.hp=p.def.hp;
    if(g.S.lock===null&&p.free){p.x+=2;p.y=225}
    if(g.S.lock===null&&p.mount)p.mount.x+=2; // he may have walked into a loose boar
    for(const f of g.fighters)if(f.team===1&&f.alive&&f.entered&&(f.z===0||f.mount)){f.hp=1;f.takeHit(p,{dmg:50,kb:0,down:1})}
  });
  return g.S.mode;
},until);

// ---- the moving title: every letter burns once the game is in, the scene moves and rests with the title, and nothing moves for those who ask for that
for(const viewport of [{width:390,height:844},{width:844,height:390}]){
  const page=await open({viewport,hasTouch:true,isMobile:true});
  await page.waitForSelector('#scene');
  // Cold, no letter has a gold pixel. Lit, there is gold across the whole word.
  const gold=()=>page.waitForFunction(()=>{const c=document.getElementById('burn'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,seen=new Set();for(let i=0;i<d.length;i+=4)if(d[i]>240&&d[i+1]>200)seen.add(Math.floor(i/4%c.width/c.width*8));return seen.size===8});
  await gold();
  const look=()=>page.evaluate(()=>{const c=document.getElementById('scene');return c.toDataURL()});
  const a=await look(); await page.waitForTimeout(400);
  assert.notEqual(await look(),a,'the scene moves');
  const fit=await page.evaluate(()=>{const [h,b]=[document.querySelector('#logo h1'),document.getElementById('burn')].map(e=>e.getBoundingClientRect());return [b.left-h.left,b.top-h.top,b.right-h.right,b.bottom-h.bottom].map(Math.abs)});
  assert.ok(Math.max(...fit)<2,'the burning word covers the cold one '+fit);
  // Browsers allow sound from the first tap, even one that misses every button.
  await page.evaluate(()=>{const Real=AudioContext;window.AudioContext=class extends Real{constructor(){super();window.heard=this}}});
  await page.tap('#logo'); await page.waitForFunction(()=>window.heard?.state==='running');
  await page.evaluate(()=>__game.start('vael')); await page.waitForTimeout(100);
  const b=await look(); await page.waitForTimeout(300);
  assert.equal(await look(),b,'the title rests during a fight');
  await page.context().close();
}
{
  const page=await open({reducedMotion:'reduce'});
  await page.waitForSelector('#burn');
  const look=()=>page.evaluate(()=>document.getElementById('burn').toDataURL());
  await page.waitForTimeout(300); const a=await look(); await page.waitForTimeout(400);
  assert.equal(await look(),a,'the wordmark burns without moving');
  assert.equal(await page.evaluate(()=>!!document.getElementById('scene')),false);
  await page.context().close();
}

// ---- fights: back attack beside a barrel, and hits that wear off
{
  const page=await open();
  const r=await page.evaluate(()=>{
    const g=__game,out={};
    const setup=()=>{g.start('vael');g.S.paused=true;const h=g.player,c=g.cargo.find(c=>c.kind==='barrel');h.x=c.x-25;h.y=c.y;h.face=1;return {h,c}};
    const tap=()=>g.sim(.15,(i,k,t)=>{k.KeyA=k.KeyD=false;i.atk=t===0});
    {const {h}=setup();const f=g.spawn('gnasher',h.x-30,h.y);f.ai=null;f.x=h.x-30;f.y=h.y;tap();out.behind=h.atkTag}
    {const {h,c}=setup();tap();out.alone=c.state}
    {g.start('vael');g.S.paused=true;const h=g.player;const hit=()=>{h.inv=0;h.takeHit({x:h.x+20,y:h.y,z:0,face:-1,kind:'gnasher'},{dmg:1,kb:0})};
      for(let i=0;i<4;i++){hit();g.sim(3)} out.slow=h.stun; out.slowDown=h.state;
      g.sim(3);let floored=false;for(let i=0;i<6&&!floored;i++){hit();g.sim(.3);floored=['down','knock','fall'].includes(h.state)||h.z>0}out.fast=floored}
    return out;
  });
  assert.equal(r.behind,'back');assert.notEqual(r.alone,'solid');
  assert.equal(r.slow,0);assert.equal(r.slowDown,'idle');assert.equal(r.fast,true,'quick hits still floor the hero');
  await page.context().close();
}
// ---- keyboard: pause, volume, restart, quit
{
  const page=await open();
  assert.equal(await shown(page,'resumerun'),false);
  await page.keyboard.press('KeyG');await waitShown(page,'start');assert.equal(await shown(page,'resumerun'),false);
  await page.keyboard.press('Enter');await waitShown(page,'pick');await page.keyboard.press('Escape');await waitShown(page,'pick',false);
  for(let i=0;i<3;i++)await page.keyboard.press('Enter');assert.deepEqual(await mode(page),['play',false]);
  await page.keyboard.down('KeyD');await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await waitShown(page,'pause');assert.deepEqual(await mode(page),['play',true]);await page.keyboard.up('KeyD');
  await page.keyboard.press('Enter');await waitShown(page,'pause',false);
  const x=await page.evaluate(()=>__game.player.x);await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>__game.player.x),x,'a key held while leaving is let go');
  await page.click('#pausebtn');await waitShown(page,'pause');
  await page.keyboard.press('Space');assert.deepEqual(await mode(page),['play',true]);
  await page.click('[data-volume=music] [data-step="-1"]');await page.click('[data-volume=music] [data-step="-1"]');
  assert.equal((await saved(page)).music,3);
  await page.click('#restart');assert.equal(await page.textContent('#restart'),'SURE?');
  await page.evaluate(()=>{__game.S.score=77});
  await page.click('#restart');assert.equal(await page.evaluate(()=>__game.S.score),0);assert.deepEqual(await mode(page),['play',false]);
  await page.keyboard.press('KeyP');await waitShown(page,'pause');
  await page.click('#quit');await page.click('#quit');await waitShown(page,'title');assert.deepEqual(await mode(page),['title',false]);
  await page.context().close();
}
// ---- saves: checkpoint, clear, upgrades, reload
{
  const page=await open();
  await page.evaluate(()=>__game.start('sirra'));await fight(page,2);
  const first=(await saved(page)).stages.ashen;assert.ok(first.checkpoint>=2);assert.equal(first.reached,first.checkpoint);
  await page.reload();await page.waitForFunction(()=>window.__game);await waitShown(page,'resumerun');
  await shot(page,'title-saved');
  await page.click('#resumerun');
  assert.equal(await page.evaluate(()=>__game.S.wave),first.checkpoint);
  await page.evaluate(()=>{__game.player.y=230;__game.sim(3,(input,keys)=>{keys.KeyD=__game.S.lock===null});__game.sim(.1,(input,keys)=>{keys.KeyD=false})});
  assert.notEqual(await page.evaluate(()=>__game.S.lock),null,'the saved fight starts');
  assert.equal(await fight(page),'clear');
  await waitShown(page,'clear');await shot(page,'clear');
  const rank=await page.textContent('#rank');assert.match(rank,/^[BCD]$/,'a run from a checkpoint earns a B at most');
  const after=await saved(page);assert.equal(after.stages.ashen.checkpoint,0);assert.ok(after.stages.ashen.best>0);
  assert.equal(after.stages.ashen.best,Number(await page.textContent('#finalscore')),'the saved best is the score on screen');
  await page.click('#upgrade2');await waitShown(page,'forge');await shot(page,'forge');
  await page.click('#buy-might');await page.click('#forge [data-hero=vael]');await page.click('#buy-vigor');
  const bought=await saved(page);assert.equal(bought.renown,after.renown-4);
  await page.click('#forgeback');await page.click('#again');await waitShown(page,'clear',false);
  assert.deepEqual(await page.evaluate(()=>[__game.S.mode,__game.stage.id,__game.player.power]),['play','fen',1.06],'the next stage uses the new upgrade');
  await page.reload();await page.waitForFunction(()=>window.__game);
  assert.equal(await page.evaluate(()=>{__game.start('vael');return __game.player.def.hp}),108);
  assert.equal(await page.evaluate(()=>{__game.start('sirra');return __game.player.power}),1.06);
  await page.context().close();
}
// ---- blocked storage and blocked controllers
{
  const context=await browser.newContext({viewport:{width:844,height:390}});
  await context.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}}));
  const page=await open({},'',context);
  await page.evaluate(()=>{navigator.getGamepads=()=>{throw new DOMException('denied','SecurityError')}});
  for(const id of ['title','start','choose','fight'])await page.click('#'+id);await page.waitForTimeout(200);assert.equal((await mode(page))[0],'play');
  await context.close();
}
// ---- controller
{
  const page=await open();
  const press=async(...ids)=>{for(const on of [true,false]){await page.evaluate(([ids,on])=>{for(const i of ids)pad.buttons[i].pressed=on},[ids,on]);await page.waitForTimeout(80)}};
  const stick=(x,y)=>page.evaluate(([x,y])=>{pad.axes=[x,y]},[x,y]);
  await page.evaluate(()=>{usePad=true});
  await page.waitForTimeout(700);
  await press(3);await waitShown(page,'start');await page.waitForTimeout(100);
  await press(0);await waitShown(page,'pick');
  await press(15);assert.equal(await page.evaluate(()=>__game.S.hero),'torvin');
  await shot(page,'title-pad');
  await press(0);await waitShown(page,'land');await press(15);assert.equal(await page.evaluate(()=>__game.S.stage),1);await press(1);await waitShown(page,'pick');await press(0);await press(14);
  await press(0);await page.waitForTimeout(100);assert.deepEqual([...await mode(page),await page.evaluate(()=>__game.stage.id)],['play',false,'ashen']);
  const x=await page.evaluate(()=>__game.player.x);
  await stick(1,0);await page.waitForTimeout(500);assert.equal(await page.evaluate(()=>__game.player.state==='run'||__game.player.tag==='run'),true,'full stick runs');
  await stick(0,0);assert.ok(await page.evaluate(()=>__game.player.x)>x+20);
  await page.waitForTimeout(300);
  await page.evaluate(()=>{pad.buttons[2].pressed=true});await page.waitForFunction(()=>__game.player.state==='charge',null,{timeout:3000});await page.evaluate(()=>{pad.buttons[2].pressed=false});
  await press(9);await waitShown(page,'pause');
  await page.waitForTimeout(600);
  await press(13);await press(13);await shot(page,'pause-pad');
  assert.equal(await page.evaluate(()=>document.querySelector('.cur')?.id),'restart');
  await press(1);await waitShown(page,'pause',false);
  await page.context().close();
}
// ---- upgrades by controller: sideways changes hero, and the first press shows the cursor without buying
{
  const page=await open();
  await page.evaluate(()=>{localStorage.setItem('emberwake-save-1','{"renown":20}')});await page.reload();await page.waitForFunction(()=>window.__game);
  await page.evaluate(()=>{usePad=true});
  const press=async id=>{for(const on of [true,false]){await page.evaluate(([id,on])=>{pad.buttons[id].pressed=on},[id,on]);await page.waitForTimeout(80)}};
  const state=()=>page.evaluate(()=>[document.querySelector('.cur')?.id,document.querySelector('#tabs .sel').dataset.hero,document.getElementById('renown').textContent]);
  await page.click('#upgrade');await waitShown(page,'forge');await page.waitForTimeout(700);
  await press(0);assert.deepEqual(await state(),['buy-vigor','vael','20']);
  await press(15);await press(0);assert.deepEqual(await state(),['buy-vigor','torvin','18']);
  for(let i=0;i<4;i++)await press(0);assert.deepEqual(await state(),['buy-vigor','torvin','11'],'a finished upgrade takes no more renown');
  await press(13);await press(0);assert.deepEqual(await state(),['buy-might','torvin','9']);
  await press(1);await waitShown(page,'forge',false);
  await page.context().close();
}
// ---- co-op: guest upgrades, guest menu, host restart
{
  const context=await browser.newContext({viewport:{width:900,height:506}});
  const host=await open({},'?mocknet',context),guest=await open({},'?mocknet',context);
  await guest.evaluate(()=>{localStorage.setItem('emberwake-save-1','{"heroes":{"vael":{"vigor":2}}}')});
  await guest.reload();await guest.waitForFunction(()=>window.__game);
  await host.bringToFront();await host.click('#start');await host.click('#hostbtn');
  await guest.bringToFront();await guest.click('#start');await guest.waitForSelector('#joinlist button');await guest.click('#joinlist button');await guest.waitForSelector('#leavebtn:not([hidden])');
  await host.bringToFront();await host.click('#choose');await host.click('#fight');
  await host.waitForFunction(()=>__game.mate);
  assert.equal(await host.evaluate(()=>__game.mate.def.hp),116);
  await guest.bringToFront();await guest.waitForFunction(()=>__game.S.mode==='play'&&__game.player);
  if(await guest.evaluate(()=>__game.S.paused)){await host.bringToFront();if(await host.evaluate(()=>__game.S.paused))await host.click('#resume');await guest.bringToFront()}
  await guest.keyboard.press('KeyP');await waitShown(guest,'pause');
  assert.equal(await shown(guest,'restart'),false);await shot(guest,'pause-guest');
  assert.equal(await host.evaluate(()=>__game.S.mode),'play');
  await guest.evaluate(()=>{const b=document.getElementById('resume');if(!b.hidden)b.click()});
  await host.bringToFront();await host.evaluate(()=>{__game.spawn('hollow',300,190);__game.spawn('ironjaw',330,190)});await host.waitForTimeout(500);
  await host.evaluate(()=>{for(const id of ['restart','restart'])document.getElementById(id).click()});
  await host.waitForFunction(()=>__game.mate&&__game.heroes.length===2);await host.waitForTimeout(500);
  await guest.bringToFront();await guest.waitForTimeout(500);
  const kinds=p=>p.evaluate(()=>__game.fighters.filter(f=>f.team===0).map(f=>f.id+f.kind).sort());
  assert.deepEqual(await kinds(guest),await kinds(host));
  await guest.keyboard.press('KeyP');await waitShown(guest,'pause');await guest.click('#quit');await guest.click('#quit');await waitShown(guest,'title');
  await context.close();
}
// ---- phone layouts: everything on screen and big enough to tap
// Four at a time: more starve each other of the processor.
for(const sizes of [[['portrait',390,844],['landscape',844,390],['small',667,375],['narrow',320,568]],[['tablet',820,1180],['tablet-wide',1180,820],['square',900,860],['desktop',1920,1080]]])await Promise.all(sizes.map(async([name,width,height])=>{
  const page=await open({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:width<850&&height<850?2:1});
  const fits=async id=>{
    // The wordmark's file has 46 empty rows over its letters for flames, which may leave the window.
    const bad=await page.evaluate(id=>[...document.querySelectorAll(`#${id} button,#${id} h1,#${id} h2,#${id} p,#title .back`)].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect(),flames=e.tagName==='H1'?46*r.width/(r.width>r.height*2?476:324):0;return [e.id||e.textContent.slice(0,20),Math.round(r.left),Math.round(r.top+flames),Math.round(r.right),Math.round(r.bottom),e.tagName]}).filter(([,l,t,r,b,tag])=>l<-1||t<-1||r>innerWidth+1||b>innerHeight+1||(tag==='BUTTON'&&b-t<29)),id);
    await shot(page,`${name}-${id}`);
    // Labels stay on their plates, and nothing to press lies on anything else.
    const clash=await page.evaluate(id=>{
      const out=[],seen=[...document.querySelectorAll(`#${id} :is(button,h1,h2,p,.purse,#stats),#title .back`)].filter(e=>e.getClientRects().length&&e.textContent.trim()+e.className);
      const box=e=>{const range=document.createRange();range.selectNodeContents(e);return e.matches('button')?e.getBoundingClientRect():range.getBoundingClientRect()};
      for(const e of seen)if(e.matches('.btn')){const b=e.getBoundingClientRect();for(const n of [...e.childNodes]){const r=document.createRange();r.selectNodeContents(n);const t=r.getBoundingClientRect();if(t.width&&(t.left<b.left+3||t.right>b.right-3||t.top<b.top||t.bottom>b.bottom))out.push('label off '+(e.id||e.textContent))}}
      for(const [i,a] of seen.entries())for(const b of seen.slice(i+1)){if(a.contains(b)||b.contains(a)||a.matches('h1')||b.matches('h1'))continue;const p=box(a),q=box(b);if(Math.min(p.right,q.right)-Math.max(p.left,q.left)>1&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>1)out.push([a,b].map(e=>e.id||e.textContent.trim().slice(0,16)||e.className).join(' on '))}
      return out},id);
    if(clash.length)errors.push(`${name} ${id}: ${clash}`);
    if(bad.length)errors.push(`${name} ${id}: ${JSON.stringify(bad)}`);
  };
  await page.evaluate(()=>{localStorage.setItem('emberwake-save-1',JSON.stringify({renown:12,heroes:{vael:{vigor:3,might:1}},stages:{ashen:{best:23450,hero:'maelis',rank:'A',checkpoint:5,reached:5},fen:{best:1234567,hero:'maelis',rank:'S',checkpoint:3,reached:3},works:{best:1234567,hero:'torvin',rank:'B',checkpoint:3,reached:3},keep:{best:1234567,hero:'maelis',rank:'B',checkpoint:3,reached:3}}}))});
  await page.reload();await page.waitForFunction(()=>window.__game);await fits('title');
  await fits('home');
  await page.tap('#start');await fits('pick');await page.tap('#choose');await fits('land');for(const spot of await page.locator('.spot').all()){await spot.tap();await fits('place');}await page.tap('.spot[data-stage=ashen]');await page.tap('#title .back');await page.tap('#title .back');
  await page.tap('#upgrade');await fits('forge');await page.tap('#forgeback');
  // The fight itself is played on phones only. Elsewhere its menus are just laid out.
  if(Math.max(width,height)>850){
    await page.evaluate(()=>{document.getElementById('title').hidden=true;document.getElementById('stats').innerHTML='<span>DAMAGE TAKEN</span><b>120%</b><span>TIME</span><b>5:12</b><em>NEW BEST SCORE</em>';document.getElementById('rank').textContent='S'});
    for(const id of ['pause','over','clear']){await page.evaluate(id=>{for(const other of ['pause','over','clear'])document.getElementById(other).hidden=other!==id},id);await fits(id)}
    return page.context().close();
  }
  for(const id of ['start','choose','fight','pausebtn'])await page.tap('#'+id);
  const [top,panel]=await page.evaluate(()=>[document.querySelector('#cv').getBoundingClientRect(),document.querySelector('#panel').getBoundingClientRect()].map(r=>[r.width,r.height,r.bottom,r.top]));
  if(height>width&&(top[1]<top[0]||Math.abs(top[2]-panel[3])>2))errors.push(`${name}: the picture is ${top.map(Math.round)}, the panel starts at ${panel[3]}`);
  await waitShown(page,'pause');await fits('pause');
  await page.tap('#resume');await fight(page);await page.evaluate(()=>__game.sim(3));await waitShown(page,'clear');await fits('clear');
  await page.evaluate(()=>{__game.start();__game.S.lives=0;__game.player.hp=1;__game.player.takeHit({x:0,y:0,z:0,face:1,kind:'gnasher'},{dmg:500,kb:0,down:1});__game.sim(6)});
  await waitShown(page,'over');await fits('over');
  await page.context().close();
}));
// ---- two quick taps must not reach the browser, which would zoom, and every tap on a button still counts once
{
  const page=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await page.evaluate(()=>{window.ends=[];window.clicks=0;addEventListener('touchend',e=>ends.push(e.defaultPrevented));addEventListener('click',()=>clicks++)});
  const twice=async selector=>{
    const {x,y,width,height}=await page.locator(selector).boundingBox();
    await page.evaluate(()=>{ends.length=clicks=0});
    for(let i=0;i<2;i++)await page.touchscreen.tap(x+width/2,y+height/2);
    const seen=await page.evaluate(()=>[ends,clicks]);
    await page.waitForTimeout(550); // the next pair starts fresh
    return seen;
  };
  assert.deepEqual(await twice('#logo'),[[true,true],0]);
  await page.tap('#start');await page.waitForTimeout(550);
  assert.deepEqual(await twice('.hero[data-hero=torvin]'),[[false,true],2]);
  await page.evaluate(()=>__game.start('vael'));
  for(const spot of ['#cv','#stickzone','#bAtk'])assert.deepEqual((await twice(spot))[0].at(-1),true,spot);
  await page.tap('#pausebtn');await waitShown(page,'pause');await page.waitForTimeout(800);
  const bars=()=>page.locator('[data-volume=music] .on').count(),before=await bars();
  assert.deepEqual(await twice('[data-volume=music] [data-step="-1"]'),[[false,true],2]);
  assert.equal(await bars(),before-2);
  await page.context().close();
}
assert.deepEqual(errors,[]);
console.log('barrels, hit wear-off, pause menu, saves, upgrades, controller, co-op menus, phone layouts and quick taps passed');
} finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
