const {rider,saddle,poses}=require('./riding.cjs');
const trail=require('./trails.cjs');
const gait=require('./walk.cjs');
// Bake keyframes, timings and gameplay slices into Aseprite JSON Hash sheets.
const fs=require('node:fs');
const {PNG,save,blank,scale}=require('./pixels.cjs');
const extract=require('./extract.cjs');
const cast=require('./cast.cjs');
const sequence=require('./motion.cjs');
const output='src/art/arcade/';
fs.mkdirSync(output,{recursive:true});

function mirror(src){
  const dst=blank(src.width,src.height);
  for(let x=0;x<src.width;x++)PNG.bitblt(src,dst,x,0,1,src.height,src.width-x-1,0);
  return dst;
}
function breathe(src,i,tag){
  const offset=tag==='idle'?[0,1,1,2,2,1,1,0][i]:i;
  const dst=blank(src.width,src.height+offset);
  // Whole-pixel breathing, keeping the planted boots and held weapon rigid.
  const seam=Math.round(src.height*.63);
  PNG.bitblt(src,dst,0,0,src.width,seam,0,0);
  for(let row=0;row<offset;row++)PNG.bitblt(src,dst,0,seam,src.width,1,0,seam+row);
  PNG.bitblt(src,dst,0,seam,src.width,src.height-seam,0,seam+offset);
  return dst;
}
function gem(image,px,py){
  let x=0,y=0,n=0;
  for(let i=0;i<image.data.length;i+=4){
    const d=image.data;
    if(d[i+3]&&d[i+2]>155&&d[i+1]>132&&d[i]<d[i+1]*.70){
      n++;x+=i/4%image.width;y+=Math.floor(i/4/image.width);
    }
  }
  if(!n)throw Error('Missing staff gem');
  return {x:Math.round(x/n)-px,h:py-Math.round(y/n)};
}
function build(name,cfg){
  const source=extract(name), k=cfg.height/source[0].height;
  const drawings=source.map(pic=>scale(pic,Math.round(pic.width*k)));
  const base=require('../../sample-sheets/'+name+'.json'), frames=Object.values(base.frames);
  const tags=base.meta.frameTags.slice();
  const hog=name==='hog';
  if(!hog)tags.push({name:'land',from:0,to:1},{...tags.find(t=>t.name==='walk'),name:'sidestep'});
  const json={frames:{},meta:{image:name+'.png',format:'RGBA8888',scale:'1',frameTags:[],slices:[],gems:{}}};
  const get=(key,i)=>base.meta.slices.find(s=>s.name===key).keys.findLast(v=>v.frame<=i)?.bounds;
  const slices={origin:[],hurt:[],hit:[],seat:[],rein:[]};
  let index=0, x=0,y=0,rowHeight=0;
  const packed=[], cache=new Map();
  if(!hog) json.meta.gait={walk:cfg.stride,run:Math.round(cfg.stride*1.52),sidestep:cfg.stride/2};
  for(const tag of tags){
    const t=tag.name, first=index;
    const stride=json.meta.gait?.[t];
    const mounted=t==='ride' && !!poses[name];
    const ids=mounted ? [0,1,2] : stride ? Array(t==='walk'?stride:16).fill(0) : sequence(name,t,tag.to-tag.from+1);
    ids.forEach((raw,i)=>{
      const pose=Math.abs(raw), reverse=raw<0, from=tag.from+i%(tag.to-tag.from+1);
      const duration= t==='idle' ? hog?185:108 : t==='land'?65:frames[from].duration;
      const custom=!!stride || t==='ride';
      const asset=mounted?rider(name,i):hog?saddle(drawings[pose],pose):null;
      let pic=asset ? asset.pic : custom ? gait(name,cfg,drawings,t,i,ids.length) : drawings[pose];
      if(!asset&&['idle','charge','ride','hurt'].includes(t))pic=breathe(pic,i,t);
      let anchor=({5:.48,6:.49,7:.49,8:.4,9:.46,10:.47,11:.37,12:.39,13:.49,
        14:.42,15:.52,16:.51,17:.5,18:.47,19:.46,20:.41,21:.45,22:.47,23:.47,24:.46})[pose]??cfg.hip;
      if(hog)anchor=.5;
      if(reverse){pic=mirror(pic);anchor=1-anchor;}
      const w=pic.width,h=pic.height,px=asset?asset.px:custom?Math.floor(w/2):Math.round(w*anchor),py=asset?.py ?? h;
      // Several combat frames intentionally hold the same drawing.
      const accent=trail(name,t,pose,i,pic);
      if(accent)pic=accent;
      const key=custom||accent?t+i:raw+':'+h;
      if(!cache.has(key)){
        if(x+w>1536){x=0;y+=rowHeight+2;rowHeight=0;}
        packed.push({pic,x,y});
        cache.set(key,{x,y,w,h});
        x+=w+2; rowHeight=Math.max(rowHeight,h);
      }
      const rect={x:0,y:0,w,h};
      json.frames[name+' '+index+'.aseprite']={frame:cache.get(key),rotated:false,trimmed:false,spriteSourceSize:rect,sourceSize:{w,h},duration};
      const slice=(key,box)=>slices[key].push({frame:index,bounds:box?{...box,x:box.x+px,y:box.y+py}:{x:0,y:0,w:0,h:0}});
      const pivot=get('origin',from);
      const rel=key=>{const b=get(key,from);return b?.w?{...b,x:b.x-pivot.x,y:b.y-pivot.y}:null;};
      slice('origin',{x:0,y:0,w:1,h:1});
      slice('hurt',rel('hurt'));
      slice('hit',rel('hit'));
      if(asset){
        for(const landmark of ['seat','rein']){
          const [x,y]=asset[landmark];
          slice(landmark,{x:x-px,y:y-py,w:1,h:1});
        }
      }else if(t==='ride')slice('seat',{x:2,y:-25,w:1,h:1});
      if(name==='maelis'&&pose===11)json.meta.gems[index]=gem(pic,px,py);
      index++;
    });
    json.meta.frameTags.push({name:t,from:first,to:index-1,direction:'forward'});
  }
  const sheet=blank(1536,y+rowHeight);
  for(const {pic,x,y} of packed)PNG.bitblt(pic,sheet,0,0,pic.width,pic.height,x,y);
  json.meta.size={w:sheet.width,h:sheet.height};
  for(const [name,keys] of Object.entries(slices))if(keys.length)json.meta.slices.push({name,keys});
  save(sheet,output+name+'.png');
  fs.writeFileSync(output+name+'.json',JSON.stringify(json)+'\n');
  console.log(name,index,'frames');
}
for(const [name,cfg] of Object.entries(cast))build(name,cfg);
