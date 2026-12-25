// Cuts the stage maps and the parts of the touch control panel to size.
// node tools/atlas/interface.cjs reads tools/atlas/source/interface and writes src/art/interface.
const path=require('node:path'), fs=require('node:fs'), sharp=require('sharp');
const from=path.join(__dirname,'source/interface'), to=path.join(__dirname,'../../src/art/interface');
// Where each part lies on controls.webp, which was painted with four picture pixels to a game pixel.
const PARTS={trim:[24,160,1488,64],wood:[24,226,1488,292],base:[30,594,296,292],ball:[388,652,180,184],atk:[648,620,244,244],jump:[940,620,244,244],magic:[1234,620,244,244]};
(async()=>{
  fs.mkdirSync(to,{recursive:true});
  for(const name of ['map-portrait','map-landscape'])
    await sharp(path.join(from,name+'.webp')).resize({width:name==='map-portrait' ? 900 : 1280}).webp({quality:80,effort:6}).toFile(path.join(to,name+'.webp'));
  for(const name in PARTS){
    const [left,top,width,height]=PARTS[name];
    const {data,info}=await sharp(path.join(from,'controls.webp')).extract({left,top,width,height}).ensureAlpha()
      .resize(width/4,height/4,{kernel:'nearest'}).raw().toBuffer({resolveWithObject:true});
    for(let i=0;i<data.length;i+=4){
      const pink=Math.min(data[i],data[i+2])-data[i+1];
      if(pink>90)data[i+3]=0; else if(pink>30&&name!=='wood'){data[i]-=pink;data[i+2]-=pink}
    }
    await sharp(data,{raw:info}).webp({lossless:true,effort:6}).toFile(path.join(to,name+'.webp'));
    // Places on the map are the yellow button, in plain iron until they are chosen.
    if(name==='magic'){
      for(let i=0;i<data.length;i+=4){const grey=data[i]*.3+data[i+1]*.55+data[i+2]*.15;for(let j=0;j<3;j++)data[i+j]=grey*[.52,.42,.44][j]}
      await sharp(data,{raw:info}).webp({lossless:true,effort:6}).toFile(path.join(to,'stud.webp'));
    }
  }
})();
