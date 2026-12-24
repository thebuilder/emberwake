// Serves the built game to a Playwright page without opening a port.
const fs=require('node:fs'), path=require('node:path')
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.mp3':'audio/mpeg','.txt':'text/plain'}
const origin='http://localhost:4173/'
async function serveDist(target,{dir='dist',headers={}}={}){
  await target.route(origin+'**',route=>{
    const name=decodeURIComponent(new URL(route.request().url()).pathname).slice(1)||'index.html'
    const file=path.join(dir,name)
    if(!fs.existsSync(file))return route.fulfill({status:404,body:''})
    return route.fulfill({contentType:TYPES[path.extname(file)]||'application/octet-stream',headers,body:fs.readFileSync(file)})
  })
  return origin
}
module.exports={serveDist}
