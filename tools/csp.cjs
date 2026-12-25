// Runs the built game under a strict content security policy and checks that its sound files load and play.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {serveDist}=require('./serve-dist.cjs')
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:768,height:432}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{
    window.decoded=0; window.played=0
    const decode=AudioContext.prototype.decodeAudioData, start=AudioBufferSourceNode.prototype.start
    AudioContext.prototype.decodeAudioData=function(...a){return decode.apply(this,a).then(r=>{window.decoded++;return r})}
    AudioBufferSourceNode.prototype.start=function(...a){if(this.buffer.duration!==.5)window.played++;return start.apply(this,a)}
  })
  const url=await serveDist(p,{headers:{'content-security-policy':"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src blob:"}})
  await p.goto(url)
  await p.waitForFunction(()=>window.__game,null,{timeout:15000})
  await p.click('#title')
  await p.click('#start')
  await p.click('.hero[data-hero="vael"]')
  await p.click('#choose')
  await p.click('#fight')
  await p.waitForFunction(()=>window.decoded>40&&window.played>0,null,{timeout:15000})
  assert.equal(await p.evaluate(()=>__game.S.mode),'play')
  // Chrome asks for a favicon that this page does not have.
  assert.deepEqual(errors.filter(e=>!/404|favicon/i.test(e)),[])
  console.log('sound and art load under a strict policy:',await p.evaluate(()=>window.decoded),'clips')
}finally{await browser.close()}
})()
