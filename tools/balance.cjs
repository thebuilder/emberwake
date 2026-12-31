// Plays the whole stage with scripted heroes and reports what each fight costs.
// node tools/balance.cjs [dir=dist] [runs=10] [width=1152] [stage=1], where stage 5 is the Ember Pit
// "shards" and "meals" are what a fight and the road after it offer, taken or not: drops, containers and streaks.
// "new" mashes and rarely dodges; "steady" reads most attacks and spends magic on groups.
const {chromium}=require('playwright');
const {serveDist}=require('./serve-dist.cjs');
const [dir='dist',runs='10',width='1152',stage='1']=process.argv.slice(2);
const HEROES=['vael','torvin','sirra','maelis'];
const SKILLS={
  new:{react:.3,notice:.32,tap:.3,dodge:.15,read:.35,panic:.3},
  steady:{react:.12,notice:.22,tap:.22,dodge:.5,read:.75,panic:.45,plan:true},
};

function playthrough({hero,skill,seed,stage}){
  const g=__game;
  let n=seed*7919+13; Math.random=()=>(n=n*16807%2147483647)/2147483647;
  let m=seed*104729+7; const roll=()=>(m=m*16807%2147483647)/2147483647;
  g.start(hero,stage-1); g.S.paused=true; // only sim() advances the clock
  // The endless pit is played for real: it ends with the third life.
  const pit=g.stage.id==='pit';
  if(!pit)g.S.lives=99;
  const p=g.player, fights=[]; let f=null;
  const hit=p.takeHit;
  p.takeHit=function(att,...rest){
    const was=this.hp; hit.call(this,att,...rest);
    if(!f)return;
    const by=(att.kind??(att.team===-1?'hazard':att.state?(att.state==='charge'?'charge':'boar'):'arrow'))+(att.def?.boss?':'+(att.atkTag??att.state):''), lost=was-this.hp;
    const lead=att.kind?att.state==='atk'&&att.step<2?att.t:9:goreAt.has(att)?att.t-goreAt.get(att):9;
    if(lead<.25&&lost)f.blind+=lost;
    f.damage+=lost; f.by[by]=(f.by[by]||0)+lost; f.hits++;
    f.streak=g.S.time-f.lastHit<1.6?f.streak+lost:lost; f.lastHit=g.S.time;
    f.burst=Math.max(f.burst,f.streak);
  };
  // Supplies on offer. A container passed unopened still counts.
  const known=new Set(); let shards=0,meals=0,held=g.S.shards;
  let paid=0,closed=false;
  let whirls=0,whirling=false,marks=0,lastMark=null;
  const goreAt=new Map();
  let move=[0,0],run=false,nextThink=0,nextTap=0,seen=new Map(),lives=g.S.lives;
  const judge=(key,odds)=>{if(!seen.has(key))seen.set(key,roll()<odds);return seen.get(key)};
  g.sim(420,(input,keys,t)=>{
    const S=g.S;
    for(const it of g.items)if(!known.has(it.id)){known.add(it.id);it.kind==='shard'?shards++:meals++;}
    for(const c of g.cargo)if(c.loot&&c.state==='solid'&&c.x<S.camX&&!known.has('c'+c.id)){known.add('c'+c.id);c.loot==='shard'?shards++:meals++;}
    if(S.hits%20!==0)paid=0;
    if(S.shards>held&&S.hits&&S.hits%20===0&&!paid){shards++;paid=1}
    held=S.shards;
    const offer=()=>{const last=fights.at(-1);if(last)Object.assign(last,{shards,meals});shards=meals=0};
    if(S.mode==='clear'&&!closed){closed=true;offer()}
    if(S.lock!==null&&!f){
      offer();
      f={wave:S.wave,start:t,hpIn:p.hp,damage:0,blind:0,by:{},hits:0,deaths:0,peak:0,crowd:0,quiet:0,burst:0,streak:0,lastHit:-9,shards:0,meals:0};
      fights.push(f);
    }
    if(S.lives<lives){lives=S.lives;if(f)f.deaths++}
    for(const h of g.hogs)if(h.state!=='gore')goreAt.delete(h);else if(!goreAt.has(h))goreAt.set(h,h.t);
    const spin=S.boss?.state==='btele'&&S.boss.next==='spin';
    if(spin&&!whirling)whirls++;
    whirling=spin;
    const foes=g.fighters.filter(e=>e.team===1&&e.alive);
    if(f){
      f.peak=Math.max(f.peak,foes.length); f.crowd+=foes.length/120;
      if(!foes.some(e=>e.entered))f.quiet+=1/120;
      if(S.lock===null){f.time=t-f.start;f.hpOut=p.hp;f=null}
    }
    keys.KeyA=keys.KeyD=keys.KeyW=keys.KeyS=false;
    if(S.mode!=='play'||!p.alive)return;
    const tap=()=>{if(t>=nextTap){input.atk=true;nextTap=t+skill.tap*(.85+roll()*.3)}};
    if(t>=nextThink){
      nextThink=t+skill.react*(.7+roll()*.6);
      move=[0,0]; run=false;
      const go=(x,y,near=6)=>{move=[Math.abs(x-p.x)>near?Math.sign(x-p.x):0,Math.abs(y-p.y)>4?Math.sign(y-p.y):0]};
      const away=y=>(y-156<24?1:232-y<24?-1:p.y>=y?1:-1);
      const hurt=p.hp/p.def.hp;
      const boss=S.boss, mark=S.mark;
      if(mark&&mark!==lastMark){lastMark=mark;marks++}
      // A grate about to burst under his feet, and a shield that has to be grabbed or beaten aside.
      const grate=g.vents.find(v=>v.t>3.2+skill.notice&&Math.abs(v.x-p.x)<v.rx+10&&Math.abs(v.y-p.y)<v.ry+5)
        ||g.hammers.find(h=>h.t>2.6+skill.notice&&h.t<3.6&&Math.abs(h.x-p.x)<56&&Math.abs(h.y-p.y)<21);
      // Boars about to cross his half of the road.
      const herd=g.herd&&g.herd.t>skill.notice&&(g.herd.pass%2?p.y<196:p.y>192);
      const ring=g.S.rings.find(r=>r.t>skill.notice&&Math.abs(r.x-p.x)<40&&Math.abs(r.y-p.y)<14);
      // A Slagling about to burst.
      const lit=g.fighters.find(e=>e.lit>0&&e.lit<.85-skill.notice&&Math.abs(e.x-p.x)<58&&Math.abs(e.y-p.y)<15);
      const danger=foes.find(e=>e.state==='atk'&&e.atkTag&&(e.t>skill.notice||e.def.boss&&e.atkTag==='heavy')&&Math.abs(e.x-p.x)<e.def.ai.range+26&&Math.abs(e.y-p.y)<20);
      const aim=foes.find(e=>['draw','couch'].includes(e.state)&&e.t>skill.notice&&Math.abs(e.y-p.y)<13&&(p.x-e.x)*e.face>0);
      const charge=foes.find(e=>e.mount&&e.mount.state==='gore'&&e.mount.t-(goreAt.get(e.mount)??0)>skill.notice&&Math.abs(e.y-p.y)<17);
      const food=g.items.find(i=>i.x>S.camX+8&&i.kind==='meat'&&hurt<.75&&Math.abs(i.x-p.x)<260)
        ||g.items.find(i=>i.x>S.camX+8&&i.kind==='shard'&&Math.abs(i.x-p.x)<(foes.length?60:200));
      const crate=!foes.length&&g.cargo.find(c=>c.state==='solid'&&c.loot&&c.x>p.x-20&&c.x>S.camX+60&&c.x-p.x<140&&(c.loot==='shard'?skill.plan&&S.shards<4:hurt<.8)&&(S.lock===null||c.x<S.camX+500));
      const target=foes.filter(e=>e.entered).sort((a,b)=>Math.abs(a.x-p.x)+2*Math.abs(a.y-p.y)-Math.abs(b.x-p.x)-2*Math.abs(b.y-p.y))[0];
      if(mark&&boss&&(boss.state!=='btele'||boss.t>skill.notice)&&(!boss.mount||mark.t>skill.notice||boss.mount.tell<.45)&&judge(boss.next==='spin'?'a'+boss.id+'whirl'+whirls:boss.mount?'r'+marks:'m'+boss.id+boss.next+Math.round((t-boss.t)*2),skill.read)){
        const my=mark.kind==='lane'?away(mark.y):Math.abs(p.y-mark.y)<22?away(mark.y):0;
        const cx=mark.follow?mark.follow.x:mark.x;
        const mx=mark.kind==='lane'||mark.follow?0:Math.abs(p.x-cx)<74?(p.x-cx||1)>0?(p.x<S.camX+530?1:-1):(p.x>S.camX+40?-1:1):0;
        move=mark.kind==='lane'&&Math.abs(p.y-mark.y)>22?[0,0]:[mx,my];
      } else if(grate&&judge('v'+Math.round(grate.x)+Math.floor(t/4.75),skill.read+.15)){
        move=[p.x<S.camX+50?1:p.x>S.camX+526?-1:(p.x>=grate.x?1:-1),0];
      } else if(herd&&judge('b'+g.herd.pass,skill.read+.15)){
        move=[0,g.herd.pass%2?1:-1];
      } else if(ring&&judge('e'+Math.round(ring.x),skill.read+.1)){
        move=[p.x<S.camX+50?1:p.x>S.camX+526?-1:(p.x>=ring.x?1:-1),away(ring.y)];
      } else if(lit&&judge('f'+lit.id,skill.read+.1)){
        move=[p.x<S.camX+50?1:p.x>S.camX+526?-1:(p.x>=lit.x?1:-1),away(lit.y)];
      } else if((danger&&judge('a'+danger.id+(danger.def.boss&&danger.atkTag==='heavy'?'whirl'+whirls:danger.atkId),danger.atkTag==='heavy'?skill.read:skill.dodge))||(charge&&judge('h'+charge.id+Math.round(t),skill.dodge))){
        move=[danger?Math.sign(p.x-danger.x)||1:0,away((danger||charge).y)];
      } else if(aim&&judge('d'+aim.id+Math.round((t-aim.t)*4),skill.read)){
        move=[0,away(aim.y)];
      } else if(food)go(food.x,food.y);
      else if(target){
        const e=target, body=e.mount||e, dir=Math.sign(body.x-p.x)||1;
        // Put a grate between himself and the plated giant.
        const lure=skill.plan&&e.plated&&g.vents.filter(v=>v.x>S.camX+60&&v.x<S.camX+516).sort((a,b)=>Math.abs(a.x-e.x)-Math.abs(b.x-e.x))[0];
        const reach=e.guarding?20:hero==='sirra'?58:hero==='maelis'&&skill.plan?96:44;
        if(lure&&judge('l'+Math.floor(t/6),.7))go(lure.x-dir*66,lure.y);
        else go(body.x-dir*(reach-10),body.y,8);
        // Turn to a foe already inside reach.
        if(Math.abs(body.x-p.x)<reach&&p.face!==dir&&p.free)move=[dir,move[1]];
      } else if(crate)go(crate.x-34,crate.y);
      else if(S.lock===null){move=[1,0];run=true}
      if(S.lock===null&&!foes.length&&!food&&!crate&&p.x-(p._x??-99)<2)move=[1,p.y>194?-1:1];
      p._x=p.x;
      if(S.shards&&foes.length&&p.state!=='down'&&(hurt<skill.panic||(skill.plan&&S.shards>1&&foes.filter(e=>e.entered).length>1)||(skill.plan&&S.shards>1&&boss?.open>.4)))input.magic=true;
    }
    [keys.KeyA,keys.KeyD,keys.KeyW,keys.KeyS]=[move[0]<0,move[0]>0,move[1]<0,move[1]>0];
    input.run=run;
    if(p.state==='grab'){tap();return}
    const reach=hero==='sirra'?70:hero==='maelis'&&skill.plan?112:54;
    const near=foes.some(e=>!(e.guarding&&(e.x-p.x)*e.face<0&&judge('s'+e.id+Math.floor(t/3),skill.plan?.9:.6))&&!['down','getup'].includes(e.state)&&Math.abs((e.mount||e).x-p.x)<reach&&Math.abs(e.y-p.y)<13);
    const box=g.cargo.some(c=>c.state==='solid'&&Math.abs(c.x-p.x)<42&&Math.abs(c.y-p.y)<11);
    // Pressed against a crate with a foe beyond it: break it.
    const pressed=move[0]&&p.x===p._was, blocked=box&&pressed; p._was=p.x;
    // Nothing to break: it is a crevice or a ledge, so jump.
    const edge=[...(g.stage.rifts||[]).map(r=>r.x),...(g.stage.terraces||[]).map(t=>t.to)].some(x=>Math.abs(x-p.x)<70);
    if(pressed&&!box&&p.free&&edge)input.jump=true;
    if(near||p.mount&&foes.some(e=>Math.abs(e.y-p.y)<14&&Math.abs(e.x-p.x)<130)||box&&!foes.length||blocked)tap();
  });
  return {pit,hero,fights,clear:g.S.mode==='clear',rank:g.S.mode==='clear'?document.getElementById('rank').textContent:'-',wave:g.S.wave,x:Math.round(p.x),y:Math.round(p.y)};
}

const avg=a=>a.reduce((x,y)=>x+y,0)/(a.length||1);
(async()=>{
  const jobs=[];
  for(const name in SKILLS)for(const hero of HEROES)for(let seed=1;seed<=+runs;seed++)jobs.push({name,hero,seed,stage:+stage,skill:SKILLS[name]});
  const done=[], browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
  try {
    await Promise.all(Array.from({length:4},async()=>{
      // Separate contexts and hosts give each worker its own renderer process.
      const host='http://w'+Math.random().toString(36).slice(2)+'.test/';
      const page=await (await browser.newContext({viewport:{width:+width,height:648}})).newPage();
      page.on('pageerror',e=>console.error(e.message));
      await serveDist(page,{dir,origin:host});
      await page.goto(host);
      await page.waitForFunction(()=>window.__game);
      for(let job;job=jobs.shift();)done.push({...await page.evaluate(playthrough,job),skill:job.name});
    }));
  } finally { await browser.close(); }
  for(const skill in SKILLS){
    const all=done.filter(d=>d.skill===skill);
    if(all[0].pit){
      console.log('\n'+skill+': waves held',HEROES.map(hero=>hero+' '+all.filter(d=>d.hero===hero).map(d=>d.wave).sort((a,b)=>a-b).join(' ')).join(', '),'average',avg(all.map(d=>d.wave)).toFixed(1));
      continue;
    }
    console.log(`\n${skill}: finished ${all.filter(d=>d.clear).length}/${all.length}; within three lives ${all.filter(d=>d.clear&&d.fights.reduce((s,f)=>s+f.deaths,0)<3).length}`);
    const stuck=all.filter(d=>!d.clear); if(stuck.length)console.log('  unfinished',stuck.map(d=>`${d.hero}@${d.wave}:${d.x},${d.y}`).join(' '));
    console.log('ranks',['S','A','B','C','D'].map(r=>r+' '+all.filter(d=>d.rank===r).length).join(', '));
    console.log('fight  secs  dmg blind  deaths  hits  burst  peak  crowd  quiet  hpIn shards meals  by');
    const waves=Math.max(...all.flatMap(d=>d.fights.map(f=>f.wave)))+1;
    for(let w=0;w<waves;w++){
      const fs=all.flatMap(d=>d.fights.filter(f=>f.wave===w&&f.time));
      const by={}; for(const f of fs)for(const k in f.by)by[k]=(by[k]||0)+f.by[k]/fs.length;
      const c=(k,d=1,wide=5)=>avg(fs.map(f=>f[k])).toFixed(d).padStart(wide);
      console.log(String(w+1).padStart(5),c('time'),c('damage',0,4),c('blind',0),c('deaths',2,7),c('hits',1),c('burst',0),c('peak'),avg(fs.map(f=>f.crowd/f.time)).toFixed(2).padStart(6),c('quiet',1,6),c('hpIn',0),c('shards',1,6),c('meals',1),' ',Object.entries(by).map(([k,v])=>k+' '+v.toFixed(0)).join(', '));
    }
    for(const hero of HEROES){
      const hs=all.filter(d=>d.hero===hero);
      console.log('  '+hero.padEnd(7),'dmg',Array.from({length:waves},(_,w)=>avg(hs.flatMap(d=>d.fights.filter(f=>f.wave===w).map(f=>f.damage))).toFixed(0).padStart(4)).join(''),
        ' secs',Array.from({length:waves},(_,w)=>avg(hs.flatMap(d=>d.fights.filter(f=>f.wave===w&&f.time).map(f=>f.time))).toFixed(0).padStart(4)).join(''),
        ' deaths',avg(hs.map(d=>d.fights.reduce((s,f)=>s+f.deaths,0))).toFixed(2));
    }
  }
})();
