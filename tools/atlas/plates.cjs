// Draws the metal plates behind the menu buttons: brass for the likeliest choice, iron for the rest, each at rest
// and pressed. node tools/atlas/plates.cjs writes src/art/interface/plate-*.webp. index.html stretches them as
// nine slices of 8 pixels, so everything that must keep its shape stays within 8 pixels of an edge.
const path=require('node:path'), sharp=require('sharp');
const to=path.join(__dirname,'../../src/art/interface'), SIZE=24;
const METALS={
  gold:{line:'#2a0f12',light:'#fff2ae',face:'#ffcf52',low:'#f0a836',dark:'#c96f24',lip:'#9a3f1e',foot:'#6a2418',rivet:'#8a3a1c',glint:'#fff8d8'},
  iron:{line:'#120a12',light:'#8d7a80',face:'#4a3b46',low:'#3f313c',dark:'#33262f',lip:'#241921',foot:'#1a1118',rivet:'#1d131b',glint:'#a8959a'},
};
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
(async()=>{
  for(const [name,m] of Object.entries(METALS))for(const down of [false,true]){
    const data=Buffer.alloc(SIZE*SIZE*4), end=SIZE-1;
    const put=(x,y,hex)=>{data.set([...rgb(hex),255],(y*SIZE+x)*4)};
    // Pressed, the face sinks two pixels and hides most of the lip.
    const top=down?2:0, lip=down?2:4;
    // Corners are cut in two steps.
    const inset=y=>{const e=Math.min(y-top,end-y);return e<0?SIZE:e===0?2:e===1?1:0};
    for(let y=top;y<SIZE;y++)for(let x=0;x<SIZE;x++){
      const cut=inset(y), e=Math.min(x,end-x);
      if(e<cut)continue;
      const above=y-top, below=end-lip-y;  // rows of the face above and under this one
      const edge=e===cut||above===0||y===end||(e===cut+1&&above===1)&&cut>0;
      if(edge){put(x,y,m.line);continue}
      if(below<0){put(x,y,below>=-lip+2?m.lip:m.foot);continue}
      let c=m.face;
      if(below<3)c=m.low;
      if(above===1||x===1&&below>1)c=m.light;
      else if(end-x===1)c=m.low;
      if(below===0||e===1&&below<=1)c=m.dark;
      put(x,y,c);
    }
    for(const x of [4,end-5])for(const y of [top+4,end-lip-5]){
      for(const [dx,dy] of [[0,0],[1,0],[0,1],[1,1]])put(x+dx,y+dy,m.rivet);
      put(x,y,m.glint);
    }
    await sharp(data,{raw:{width:SIZE,height:SIZE,channels:4}}).webp({lossless:true,effort:6}).toFile(path.join(to,`plate-${name}${down?'-down':''}.webp`));
  }
})();
