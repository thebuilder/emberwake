const { chromium, devices } = require('playwright');
(async () => {
  const [url, out, mode] = process.argv.slice(2);
  const b = await chromium.launch();
  const ctx = mode === 'phone' ? await b.newContext({ ...devices['iPhone 13'] }) : mode === 'land' ? await b.newContext({ ...devices['iPhone 13 landscape'] }) : await b.newContext({ viewport: { width: 768, height: 432 } });
  const p = await ctx.newPage();
  p.on('console', m => { if (m.type() !== 'debug') console.log('console:', m.text()); }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(url); await p.waitForFunction('window.__game', null, { timeout: 30000 });
  await p.waitForTimeout(500);
  await p.screenshot({ path: out + '-title.png' });
  const steps = process.env.STEPS || '';
  await p.evaluate(`(${process.env.SCRIPT || '()=>{}'})()`);
  await p.waitForTimeout(400);
  await p.screenshot({ path: out + '.png' });
  console.log(await p.evaluate(() => (window.LOG||[]).join('\n')));
  console.log(await p.evaluate(() => JSON.stringify({ mode: __game.S.mode, wave: __game.S.wave, score: __game.S.score, cam: __game.S.camX, php: __game.player && __game.player.hp, px: __game.player && Math.round(__game.player.x), foes: __game.fighters.filter(f=>f.team===1).map(f=>f.kind+':'+f.state+':'+f.hp) })));
  await b.close();
})();
