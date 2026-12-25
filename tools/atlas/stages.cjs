// Cuts the painted stage backdrops and props down to game size.
// node tools/atlas/stages.cjs reads tools/atlas/source/stages and writes src/art/stages.
const fs=require('node:fs'), path=require('node:path'), sharp=require('sharp');
const from=path.join(__dirname,'source/stages'), to=path.join(__dirname,'../../src/art/stages');
const save=(image,name,colours=128)=>image.png({palette:true,colours,dither:.35,effort:10}).toFile(path.join(to,name+'.png'));
// Backdrops share the first stage's size. `top` puts the painted floor line where the road starts.
const SKIES={forge:100,keep:80,hall:80};
// Left to right, top to bottom on the sheet, with the height each should have in the game.
const PROPS={furnace:142,anvil:56,crane:128,arms:58,statue:128,brazier:84,column:112,candles:96};
// The chandelier sheet comes with a clear background and a glow, which is dropped: [left, top, width, height, width in the game].
const RIG={lamp:[80,0,480,345,104],wreck:[660,180,580,170,108],winch:[160,430,400,250,56],winchcut:[780,430,400,250,56]};
// The same for the forge hammer, its bed and the crevice, which are also given a height: the camera looks down at the ground more steeply than the paintings do.
const FLOOR={hammer:['hammer',0,0,600,545,92],bed:['hammer',600,470,680,250,112,46],crevice:['crevice',340,0,600,720,132,110]};
// The near edge of the road, in front of the fighters: the source sheet, its rows there and the shrink to game size.
// Each strip repeats sideways, so its last pixels blend into its first.
const FRONTS={bank:['banks',130,356,3],marsh:['banks',568,424,3],works:['walls',12,200,1.5],balustrade:['walls',308,210,1.5]};
async function front(name){
  const [sheet,top,height,shrink]=FRONTS[name], w=Math.round(1536/shrink), h=Math.round(height/shrink), seam=24;
  const {data}=await sharp(path.join(from,sheet+'.webp')).extract({left:0,top,width:1536,height}).resize(w,h,{fit:'fill',kernel:'lanczos3'}).raw().toBuffer({resolveWithObject:true});
  const out=Buffer.alloc((w-seam)*h*4), wide=w-seam;
  for(let y=0;y<h;y++)for(let x=0;x<wide;x++){
    const from=(y*w+x)*4, to=(y*wide+x)*4, other=(y*w+wide+x)*4;
    const own=x<seam ? (x+.5)/seam : 1, a=own*data[from+3], b=x<seam ? (1-own)*data[other+3] : 0;
    for(let j=0;j<3;j++)out[to+j]=a+b ? (data[from+j]*a+(b ? data[other+j]*b : 0))/(a+b) : 0;
    out[to+3]=a+b>127 ? 255 : 0;
  }
  await save(sharp(out,{raw:{width:wide,height:h,channels:4}}),name,96);
}
(async()=>{
  fs.mkdirSync(to,{recursive:true});
  for(const name in SKIES)await save(sharp(path.join(from,name+'.webp')).extract({left:0,top:SKIES[name],width:1344,height:377}).resize(780,219),name);
  for(const name in FRONTS)await front(name);
  await save(sharp(path.join(from,'tower.webp')).resize(512,512),'tower');
  // Key out the magenta, then trim each cell to what is drawn in it.
  const {data,info}=await sharp(path.join(from,'props.webp')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width,height}=info;
  for(let i=0;i<data.length;i+=4){
    const pink=Math.min(data[i],data[i+2])-data[i+1];
    if(pink>110&&Math.abs(data[i]-data[i+2])<70)data[i+3]=0;
    else if(pink>40&&Math.abs(data[i]-data[i+2])<60){data[i]-=pink*.6;data[i+2]-=pink*.6}
  }
  const cells=[], w=width/4, h=height/2;
  let n=0;
  for(const name in PROPS){
    const cx=n%4*w, cy=Math.floor(n++/4)*h;
    let x0=1e9,x1=0,y0=1e9,y1=0;
    const drawn=(x,y)=>data[(y*width+x)*4+3], solid=(x,y)=>drawn(x,y)&&drawn(x-1,y)&&drawn(x+1,y)&&drawn(x,y-1); // skips stray specks
    for(let y=cy+1;y<cy+h-1;y++)for(let x=cx+1;x<cx+w-1;x++)if(solid(x,y)){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
    const input=await sharp(data,{raw:{width,height,channels:4}}).extract({left:x0,top:y0,width:x1-x0+1,height:y1-y0+1}).png().toBuffer();
    const cut=await sharp(input).resize({height:PROPS[name],kernel:'lanczos3'}).raw().toBuffer({resolveWithObject:true});
    for(let i=3;i<cut.data.length;i+=4)cut.data[i]=cut.data[i]>127?255:0;
    cells.push({name,w:cut.info.width,h:cut.info.height,data:cut.data});
  }
  for(const name in RIG){
    const [left,top,width,height,wide]=RIG[name];
    const {data,info}=await sharp(path.join(from,'chandelier.webp')).extract({left,top,width,height}).raw().toBuffer({resolveWithObject:true});
    let x0=1e9,x1=0,y0=1e9,y1=0;
    for(let i=0;i<width*height;i++){
      if(data[i*4+3]<=200){data[i*4+3]=0;continue}
      const x=i%width, y=Math.floor(i/width);
      if(name==='winch'&&y<60&&x>140&&x<175){data[i*4+3]=0;continue} // the game draws its own rope
      if(name==='winchcut'&&y<50&&x>140&&x<190){data[i*4+3]=0;continue}
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    const input=await sharp(data,{raw:info}).extract({left:x0,top:y0,width:x1-x0+1,height:y1-y0+1}).png().toBuffer();
    const cut=await sharp(input).resize({width:wide,kernel:'lanczos3'}).modulate({brightness:1.18,saturation:1.15}).raw().toBuffer({resolveWithObject:true});
    for(let i=3;i<cut.data.length;i+=4)cut.data[i]=cut.data[i]>127?255:0;
    cells.push({name,w:cut.info.width,h:cut.info.height,data:cut.data});
  }
  for(const name in FLOOR){
    const [file,left,top,width,height,wide,tall]=FLOOR[name];
    const part=await sharp(path.join(from,file+'.webp')).extract({left,top,width,height}).png().toBuffer();
    const cut=await sharp(await sharp(part).trim({threshold:40}).png().toBuffer()).resize({width:wide,height:tall,fit:tall ? 'fill' : 'cover',kernel:'lanczos3'})
      .modulate({brightness:name==='hammer' ? 1.15 : 1,saturation:name==='crevice' ? .82 : 1}).raw().toBuffer({resolveWithObject:true});
    for(let i=3;i<cut.data.length;i+=4)cut.data[i]=cut.data[i]>127?255:0;
    cells.push({name,w:cut.info.width,h:cut.info.height,data:cut.data});
  }
  const rects={}, sheet=[]; let x=0;
  for(const c of cells){
    rects[c.name]=[x,0,c.w,c.h];
    sheet.push({input:c.data,raw:{width:c.w,height:c.h,channels:4},left:x,top:0});
    x+=c.w+2;
  }
  const tall=Math.max(...cells.map(c=>c.h));
  await save(sharp({create:{width:x,height:tall,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(sheet),'props',192);
  fs.writeFileSync(path.join(to,'props.json'),JSON.stringify(rects,null,2)+'\n');
})();
