const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 768, height: 432 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:5173/'); await p.waitForFunction('window.__game');
  const hero = process.argv[2] || 'vael';
  await p.evaluate((h) => { const G = __game; G.start(h); G.god(); G.sim(0.1); window.dummy = () => { const e = G.spawn('gnasher', 1); e.x = G.player.x + 34; e.y = G.player.y; e.entered = true; e.ai = null; return e; }; }, hero);
  const shots = {
    charge: `G.sim(0.5,(i,k,t)=>{ if(t<0.01) i.atk=true; i.atkHeld=true; }); G.sim(0.35,(i)=>{i.atkHeld=true});`,
    heavy: `G.sim(0.5,(i,k,t)=>{ if(t<0.01) i.atk=true; i.atkHeld=true; }); G.sim(0.4,(i)=>{i.atkHeld=true}); G.sim(0.1,(i)=>{i.atkHeld=false});`,
    back: `const e=dummy(); e.x=G.player.x-30; G.sim(0.12,(i,k,t)=>{ if(t<0.01) i.atk=true; });`,
    jkick: `G.sim(0.25,(i,k,t)=>{ k.ArrowRight=true; if(t<0.01) i.jump=true; if(t>0.2) i.atk=true;}); G.sim(0.05,()=>{});`,
    plunge: `G.sim(0.3,(i,k,t)=>{ if(t<0.01) i.jump=true; }); G.sim(0.06,(i,k,t)=>{ k.ArrowDown=true; i.atk=true; });`,
    grab: `const e=dummy(); G.sim(0.4,(i,k,t)=>{ k.ArrowRight=true; }); `,
    knee: `const e=dummy(); G.sim(0.4,(i,k,t)=>{ k.ArrowRight=true; }); G.sim(0.12,(i,k,t)=>{ k.ArrowRight=false; if(t<0.01) i.atk=true; });`,
    throw: `const e=dummy(); G.sim(0.4,(i,k,t)=>{ k.ArrowRight=true; }); G.sim(0.17,(i,k,t)=>{ k.ArrowRight=false; k.ArrowLeft=true; if(t<0.005) i.atk=true; });`,
    run: `G.sim(0.5,(i,k,t)=>{ k.ArrowRight=true; i.stick=[1,0]; k.ArrowRight=false; });`,
  };
  for (const [name, code] of Object.entries(shots)) {
    await p.evaluate(`(()=>{ const G=__game; G.fighters.filter(f=>f.team===1).forEach(f=>{f.hp=0; f.gone=true;}); G.sim(0.02); const P=G.player; P.state='idle'; P.z=0; P.vz=0; P.x=G.S.camX+150; P.y=190; P.face=1; P.inv=0; G.boxes(true); ${code} })()`);
    await p.screenshot({ path: `/tmp/m-${hero}-${name}.png`, clip: { x: 0, y: 120, width: 768, height: 312 } });
    console.log(name, await p.evaluate(() => { const P = __game.player; return P.state + ':' + P.tag + ' foes:' + __game.fighters.filter(f=>f.team===1).map(f=>f.state+f.hp).join(','); }));
  }
  await b.close();
})();
