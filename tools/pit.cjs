// The endless pit: waves follow each other, champions come and go, falling ends the run, and the best is kept.
// node tools/pit.cjs after a build. Set SHOTS to a folder for pictures.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {serveDist}=require('./serve-dist.cjs');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
const page=await (await browser.newContext({viewport:{width:1152,height:648}})).newPage(), errors=[];
page.on('pageerror',e=>errors.push(e.message));
await serveDist(page); await page.goto('http://localhost:4173/'); await page.waitForFunction(()=>window.__game);
const pit=await page.evaluate(()=>{const g=__game;let n=-1;for(let i=0;i<9;i++){g.start('vael',i);if(g.stage.id==='pit'){n=i;break}}return n});
assert.ok(pit>0);
// Clear eleven waves by felling whoever comes in.
const seen=await page.evaluate(n=>{
  const g=__game, bosses=new Set(); g.start('vael',n); g.S.paused=true; g.god(); let t=0;
  while(g.S.wave<11&&t<400){g.sim(.5);t+=.5;for(const f of g.fighters)if(f.team&&f.entered&&f.alive){if(f.def.boss)bosses.add(f.kind);f.hp=0;f.knockdown(1)}}
  return {wave:g.S.wave,mode:g.S.mode,bosses:[...bosses],lives:g.S.lives,lock:typeof g.S.camX,text:document.querySelector('#msg').textContent};
},pit);
assert.equal(seen.wave,11); assert.equal(seen.mode,'play'); assert.deepEqual(seen.bosses,['warlord','brack']); assert.equal(seen.lives,4,'a life for each champion');
// The last life ends the run. TRY AGAIN starts from the first wave.
await page.evaluate(()=>{const g=__game,p=g.player;g.S.lives=0;p.def={...p.def,hp:100};p.hp=0;p.knockdown(-1);g.sim(6)});
assert.equal(await page.evaluate(()=>__game.S.mode),'over');
assert.equal(await page.textContent('#overtext'),'You held 11 waves. Your best is 11.');
assert.equal(await page.textContent('#cont'),'TRY AGAIN');
if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/pit-over.png'});
await page.evaluate(()=>document.querySelector('#cont').click());
assert.deepEqual(await page.evaluate(()=>[__game.S.mode,__game.S.wave,__game.S.score,__game.S.lives]),['play',0,0,2]);
const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake-save-1')));
assert.equal(save.stages.pit.reached,11); assert.equal(save.stages.pit.checkpoint,0); assert.ok(save.stages.pit.best>0); assert.equal(save.renown,3);
if(process.env.SHOTS){await page.evaluate(()=>{__game.S.paused=false});await page.waitForTimeout(5000);await page.screenshot({path:process.env.SHOTS+'/pit.png'})}
// Back on the title, a stage of the story still offers the usual words.
await page.evaluate(()=>{__game.start('vael',0)});
assert.equal(await page.textContent('#cont'),'CONTINUE');
assert.deepEqual(errors,[]);
await browser.close();
console.log('pit waves, champions, end of run and best passed');
})().catch(e=>{console.error(e);process.exit(1)});
