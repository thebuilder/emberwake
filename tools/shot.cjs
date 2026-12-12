const { chromium } = require('playwright');
(async () => {
  const [url, out, w, h] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w||1100, height: +h||900 } });
  p.on('console', m => console.log('console:', m.text())); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(url); await p.waitForFunction('window.done', null, {timeout: 20000}).catch(()=>{});
  await p.screenshot({ path: out, fullPage: true }); await b.close();
})();
