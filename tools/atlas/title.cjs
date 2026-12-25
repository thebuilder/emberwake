// Builds the title pictures from the game's own art: the first stage's sky, its road bank and the four heroes.
// node tools/atlas/title.cjs writes src/art/title. The pictures are drawn small and enlarged by the browser.
const path=require('node:path'), sharp=require('sharp');
const source=path.join(__dirname,'source'), out=path.join(__dirname,'../../src/art/title');
const read=async(image)=>{const {data,info}=await image.ensureAlpha().raw().toBuffer({resolveWithObject:true});return {data,w:info.width,h:info.height}};
// [sheet, left, top, width, height] of each pose.
const POSES={
  vael:['vael-claymore',22,26,254,238], torvin:['torvin-axe',36,32,240,236],
  sirra:['sirra-pike',28,22,254,238], drawn:['sirra-pike',16,296,234,230], maelis:['maelis',0,506,226,240],
};
async function hero(name,scale) {
  const [sheet,left,top,width,height]=POSES[name];
  const cell=await read(sharp(path.join(source,sheet+'.png')).extract({left,top,width,height}));
  for(let i=0;i<cell.data.length;i+=4){
    const [r,g,b]=cell.data.subarray(i,i+3), green=g-Math.max(r,b);
    if(green>90)cell.data.fill(0,i,i+4);
  }
  const cut=await sharp(cell.data,{raw:{width,height,channels:4}}).trim({background:{r:0,g:0,b:0,alpha:0},threshold:1}).png().toBuffer();
  const {width:w}=await sharp(cut).metadata();
  const small=await read(sharp(cut).resize({width:Math.round(w*scale),kernel:'lanczos3'}));
  // Nothing they wear is pure green, so what is left of it is the sheet showing through the outline.
  for(let i=0;i<small.data.length;i+=4){small.data[i+1]=Math.min(small.data[i+1],Math.max(small.data[i],small.data[i+2]));small.data[i+3]=small.data[i+3]>127 ? 255 : 0}
  return small;
}
const mix=(a,b,k)=>a+(b-a)*k;
async function picture(name,{width,height,sky,sun,road,ground,bank,cast}) {
  const image=Buffer.alloc(width*height*4,255);
  const put=(x,y,r,g,b)=>{if(x<0||y<0||x>=width||y>=height)return;const i=(y*width+x)*4;image[i]=r;image[i+1]=g;image[i+2]=b};
  // sky: [left edge in the painting, scale, top row here]
  const [from,scale,top]=sky, tall=Math.round(724*scale);
  const back=await read(sharp(path.join(__dirname,'scenery/vista.png')).extract({left:from,top:0,width:Math.round(width/scale),height:724}).resize(width,tall,{fit:'fill',kernel:'lanczos3'}));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(Math.max(0,Math.min(tall-1,y-top))*width+x)*4;
    put(x,y,back.data[i],back.data[i+1],back.data[i+2]);
  }
  // They stand on the first road, between its far rim and its near edge.
  const lane=await read(sharp(path.join(__dirname,'../../src/art/road/road.png')));
  for(let y=road;y<ground+6;y++)for(let x=0;x<width;x++){
    const i=((y-road)*lane.w+(x+90)%lane.w)*4, k=y<road+2 ? 1.25 : .8;
    put(x,y,lane.data[i]*k,lane.data[i+1]*k*.88,lane.data[i+2]*k);
  }
  const edge=await read(sharp(path.join(source,'stages/banks.webp')).extract({left:0,top:130,width:1536,height:356}).resize({width:bank.width,kernel:'lanczos3'}));
  const rim=Math.round(46*bank.width/1536);
  const crest=()=>{for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const v=y-ground+rim, k=v>=edge.h ? 1 : Math.max(0,(v-rim)/(edge.h-rim))**.8, i=(Math.min(edge.h-1,Math.max(0,v))*edge.w+(x+bank.x)%edge.w)*4;
    if(v<0||(v<edge.h&&edge.data[i+3]<128))continue;
    put(x,y,mix(edge.data[i]*.85,12,k),mix(edge.data[i+1]*.72,7,k),mix(edge.data[i+2]*.95,16,k));
  }};
  crest();
  for(const [who,cx,feet,size,dim] of cast){
    const h=await hero(who,size), left=Math.round(cx-h.w/2), up=feet-h.h;
    const solid=(x,y)=>x>=0&&y>=0&&x<h.w&&y<h.h&&h.data[(y*h.w+x)*4+3]>0;
    for(let x=-3;x<h.w+3;x++){ // a short contact shadow
      for(let d=0;d<3;d++)if(solid(x,h.h-3)||solid(x-2,h.h-3)||solid(x+2,h.h-3)){const X=left+x,Y=feet-1+d;if(X>=0&&X<width){const i=(Y*width+X)*4;for(let j=0;j<3;j++)image[i+j]*=.45}}
    }
    for(let y=0;y<h.h;y++)for(let x=0;x<h.w;x++)if(solid(x,y)){
      const i=(y*h.w+x)*4, X=left+x, Y=up+y;
      // The sun is behind them: the art is a little darker and cooler, and edges that face the sun catch it.
      const dx=Math.sign(Math.round((sun[0]-X)/60)), lit=!solid(x+dx,y-1)&&(sun[1]-Y)<40||(!solid(x+dx,y)&&dx!==0);
      let [r,g,b]=h.data.subarray(i,i+3);
      r*=.92*dim;g*=.78*dim;b*=.86*dim;
      if(lit){r=mix(r,255,.8);g=mix(g,150,.8);b=mix(b,62,.8)}
      put(X,Y,r,g,b);
    }
  }
  const file=sharp(image,{raw:{width,height,channels:4}}).removeAlpha();
  const flat=await file.png({palette:true,colours:128,dither:0}).toBuffer();
  await sharp(flat).webp({lossless:true,effort:6}).toFile(path.join(out,name+'.webp'));
}
(async()=>{
  await picture('portrait',{width:360,height:760,sky:[530,.8,2],sun:[180,371],road:472,ground:530,bank:{width:768,x:250},
    cast:[['maelis',92,488,.56,.9],['drawn',184,486,.57,.95],['torvin',98,526,.53,1],['vael',246,528,.62,1]]});
  await picture('landscape',{width:760,height:400,sky:[500,.52,0],sun:[132,240],road:282,ground:320,bank:{width:768,x:0},
    cast:[['maelis',150,298,.5,.94],['sirra',480,299,.5,.96],['torvin',240,314,.5,1],['vael',360,315,.56,1]]});
})();
