// Cuts the taller backdrops an upright phone shows, from the same paintings as the wide ones.
// node tools/atlas/tall.cjs writes src/art/tall. `bottom` is where the wide version was cut off.
const path=require('node:path'), fs=require('node:fs'), sharp=require('sharp');
const to=path.join(__dirname,'../../src/art/tall'), WIDTH=1014;
const SOURCES={vista:['scenery/vista.png',724],forge:['source/stages/forge.webp',477],keep:['source/stages/keep.webp',457],hall:['source/stages/hall.webp',457]};
(async()=>{
  fs.mkdirSync(to,{recursive:true});
  for(const name in SOURCES){
    const [file,bottom]=SOURCES[name], image=sharp(path.join(__dirname,file)), {width}=await image.metadata();
    await image.extract({left:0,top:0,width,height:bottom}).resize(WIDTH).png({palette:true,colours:128,dither:.35,effort:10}).toFile(path.join(to,name+'.png'));
  }
})();
