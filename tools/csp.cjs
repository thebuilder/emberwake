// serve the built page under a strict CSP (no connect-src) and check clips still decode and play
const http=require('http'), fs=require('fs'); const { chromium } = require('playwright');
(async () => {
  const html=fs.readFileSync(process.argv[2] || process.cwd()+'/dist/emberwake.html');
  const srv=http.createServer((q,r)=>{ r.writeHead(200,{'content-type':'text/html','content-security-policy':"default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; worker-src blob:"}); r.end(html); }).listen(0);
  const port=srv.address().port;
  const b = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); const p = await b.newPage({ viewport: { width: 768, height: 432 } });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (m.type()==='error') console.log('CONSOLE', m.text().slice(0,160)); });
  await p.addInitScript(() => { window.__dec=0; const o=(window.AudioContext||window.webkitAudioContext).prototype, d=o.decodeAudioData; o.decodeAudioData=function(...a){return d.apply(this,a).then(r=>{window.__dec++;return r;});}; const st=AudioBufferSourceNode.prototype.start; window.__plays=0; AudioBufferSourceNode.prototype.start=function(...a){ if(this.buffer.duration!==0.5) window.__plays++; return st.apply(this,a); }; });
  await p.goto('http://localhost:'+port+'/'); await p.waitForFunction('window.__game',null,{timeout:15000});
  await p.click('.hero[data-hero="vael"]'); await p.waitForTimeout(5000);
  console.log('decoded', await p.evaluate('window.__dec'), 'file plays', await p.evaluate('window.__plays'), 'mode', await p.evaluate('__game.S.mode'));
  await b.close(); srv.close();
})();
