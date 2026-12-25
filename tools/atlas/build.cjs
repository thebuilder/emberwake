const {rider,saddle,poses}=require('./riding.cjs');
const trail=require('./trails.cjs');
const project=require('./shadow.cjs');
const {reactions,reactionTags,reaction}=require('./reactions.cjs');
const {airborne}=require('./airborne.cjs');
const {strikes,attack}=require('./strikes.cjs');
const {swings}=require('./swings.cjs');
const {recruits,drawn,recruitTags,perform,cycle:paces}=require('./recruits.cjs');
const steps=require('./steps.cjs');
const sabaton=require('./sabaton.cjs');
// Bake keyframes, timings and gameplay slices into Aseprite JSON Hash sheets.
const fs=require('node:fs');
const {PNG,save,blank,tan}=require('./pixels.cjs');
const {drawings,left,flip,registration}=require('./views.cjs');
const cast=require('./cast.cjs');
const sequence=require('./motion.cjs');
const output='src/art/arcade/';
fs.mkdirSync(output,{recursive:true});

function breathe(src,i,tag){
  const offset=tag==='idle'||tag==='open'?[0,1,1,2,2,1,1,0][i]:i;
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
function build(name,cfg,views,combat,facing){
  const rigs={1:registration(name,false),[-1]:registration(name,true)};
  const sheetName=facing<0?name+'-left':name;
  const base=require('../../sample-sheets/'+(cfg.base||name)+'.json'), frames=Object.values(base.frames);
  let tags=base.meta.frameTags.slice();
  const hog=name==='hog';
  if(!hog)tags.push({name:'land',from:0,to:1},{...tags.find(t=>t.name==='walk'),name:'sidestep'});
  if(!hog)reactionTags(name,tags);
  if(cfg.base)tags=recruitTags(name,tags);
  const json={frames:{},meta:{image:sheetName+'.png',facing,format:'RGBA8888',scale:'1',frameTags:[],slices:[],gems:{}}};
  const get=(key,i)=>base.meta.slices.find(s=>s.name===key).keys.findLast(v=>v.frame<=i)?.bounds;
  const slices={origin:[],hurt:[],hit:[],seat:[],rein:[]};
  let index=0;
  const packed=[], cache=new Map();
  // Pack shadow masks last to keep the actor rows compact. Identical
  // poses share the same mask, including frames with a painted trail.
  const masks=new Map();
  json.meta.shadows=[];
  if(!hog)json.meta.beats={};
  if(!hog) json.meta.gait={walk:cfg.walk,run:cfg.run,sidestep:cfg.stride/2,...cfg.scale?.open&&{openwalk:cfg.walk}};
  for(const tag of tags){
    const t=tag.name, first=index;
    const stride=json.meta.gait?.[t];
    const mounted=t==='ride' && !!poses[name];
    const recruit=!!cfg.base;
    const cycle=stride ? recruit ? paces(combat,t) : steps(name,cfg,facing<0,t) : null;
    const source=frames.slice(tag.from,tag.to+1);
    const move=!hog && !cycle && (recruit ? perform(name,t,source) : reaction(t,source) || attack(name,t,source));
    if(move)json.meta.beats[t]=move.map(f=>f.beat);
    const ids=move ? move.map(f=>f.pose) : mounted ? [0,1,2,3,4,5] : cycle ? Array(cycle.length).fill(0) : sequence(name,t);
    ids.forEach((raw,i)=>{
      // Each charge pose retains the hurt box of the old synced rider.
      const beat=mounted?[0,1,1,0,0,0][i]:move?move[i].beat:i;
      const pose=Math.abs(raw), reverse=raw<0, from=tag.from+beat%(tag.to-tag.from+1);
      const duration= t==='idle'||t==='open' ? hog?185:108 : t==='land'?65:
        move ? move[i].duration : frames[from].duration;
      const custom=!!stride || t==='ride'&&!recruit;
      const view=reverse?-facing:facing;
      const drawings=views[view]||views[1];
      const pivots=view<0&&views[-1] ? left[name] : [];
      const asset=cycle?cycle[i]:mounted?rider(name,i,facing):hog?saddle(drawings[pose],pose):combat[view][pose];
      if(pose>=30&&!asset)throw Error(name+' '+t+' invalid pose '+pose);
      let pic=asset?.pic ?? drawings[pose];
      if(!hog&&(t==='idle'||t==='open'||t==='charge'&&!recruit||(!asset&&t==='ride')))pic=breathe(pic,i,t);
      let anchor=({5:.48,6:.49,7:.49,8:.4,9:.46,10:.47,11:.37,12:.39,13:.49,
        14:.42,15:.52,16:.51,17:.5,18:.47,19:.46,20:.41,21:.45,22:.47,23:.47,24:.46})[pose]??cfg.hip;
      if(hog)anchor=.5;

      if(name==='torvin')tan(pic,t==='ride'||pose>=40&&pose<60?0:Math.round(pic.height*(t==='run'?.5:.55)),pose>=50&&pose<60);

      const originalWidth=pic.width;
      if(name==='sirra'&&view<0)pic=sabaton(pic,t,pose,i,asset?.ankle);
      const w=pic.width,h=pic.height,py=asset?.py ?? h;
      const pivotIndex=[0,11,12,14].indexOf(pose);
      const hip=rigs[view]?.anchors[pose]??pivots?.[pivotIndex] ?? Math.round(originalWidth*anchor);
      const origin=(asset?asset.px:custom?Math.floor(originalWidth/2):hip)+(w-originalWidth);
      const px=view<0?w-origin:origin;
      // Several combat frames intentionally hold the same drawing.
      const maskKey=custom?t+i:raw+':'+h;
      if(!masks.has(maskKey)){
        const clean=view<0?flip(pic):pic;
        const bake=mirror=>({pic:project(clean,py,mirror),rect:{}});
        masks.set(maskKey,views[-1]?[bake(false)]:[bake(false),bake(true)]);
      }
      json.meta.shadows.push(masks.get(maskKey).map(m=>m.rect));
      const accent=trail(name,t,pose,beat,pic,i,move&&move[i-1]?.beat===beat);
      if(accent)pic=accent;
      if(name==='maelis'&&(pose===11||pose===71&&['atk3','heavy'].includes(t)))json.meta.gems[index]=gem(pic,origin,py);
      if(view<0)pic=flip(pic);
      const key=custom||accent?t+i:raw+':'+h;
      if(!cache.has(key)){
        const rect={};
        packed.push({pic,rect});
        cache.set(key,rect);
      }
      const rect={x:0,y:0,w,h};
      json.frames[sheetName+' '+index+'.aseprite']={frame:cache.get(key),rotated:false,trimmed:false,spriteSourceSize:rect,sourceSize:{w,h},duration};
      const slice=(key,box)=>{
        // Reflect the full extent of rectangles, but only the coordinate of landmarks.
        const extent=key==='hit'||key==='hurt'?box?.w:0;
        const bounds=box ? {...box,x:px+facing*box.x-(facing<0?extent:0),y:py+box.y}
          : {x:0,y:0,w:0,h:0};
        slices[key].push({frame:index,bounds});
      };
      const grow=cfg.grow??1;
      const rel=(key,frame=from)=>{
        const b=get(key,frame), pivot=get('origin',frame);
        if(!b?.w)return null;
        return {x:Math.round((b.x-pivot.x)*grow),y:Math.round((b.y-pivot.y)*grow),w:Math.round(b.w*grow),h:Math.round(b.h*grow)};
      };
      slice('origin',{x:0,y:0,w:1,h:1});
      // Recruits stride with a steady body box, whatever the legs are doing.
      slice('hurt',rel('hurt',recruit&&stride?tags.find(a=>a.name==='idle').from:from));
      // The sample blows drop to the ground. A recruit's blade stays level.
      const blow=rel('hit',recruit&&['atk1','atk3'].includes(t)&&beat===2?from-1:from), swing=cfg.blows?.[t];
      if(blow&&swing)Object.assign(blow,{x:swing[0],y:swing[1],w:w-origin-swing[0],h:swing[2]});
      slice('hit',swing&&pose===cfg.raised?null:blow);
      if(asset?.seat){
        for(const landmark of ['seat','rein']){
          const [x,y]=asset[landmark];
          slice(landmark,{x:x-origin,y:y-py,w:1,h:1});
        }
      }else if(t==='ride')slice('seat',{x:2,y:-25,w:1,h:1});
      index++;
    });
    json.meta.frameTags.push({name:t,from:first,to:index-1,direction:'forward'});
  }
  let x=0,y=0,rowHeight=0;
  for(const list of masks.values())packed.push(...list);
  for(const {pic,rect} of packed){
    const {width:w,height:h}=pic;
    if(x+w>1536){x=0;y+=rowHeight+2;rowHeight=0;}
    Object.assign(rect,{x,y,w,h});
    x+=w+2; rowHeight=Math.max(rowHeight,h);
  }
  const sheet=blank(1536,y+rowHeight);
  for(const {pic,rect} of packed)PNG.bitblt(pic,sheet,0,0,pic.width,pic.height,rect.x,rect.y);
  json.meta.size={w:sheet.width,h:sheet.height};
  for(const [name,keys] of Object.entries(slices))if(keys.length)json.meta.slices.push({name,keys});
  save(sheet,output+sheetName+'.png');
  fs.writeFileSync(output+sheetName+'.json',JSON.stringify(json)+'\n');
  console.log(sheetName,index,'frames');
}
// Pass names to rebuild only those fighters.
const only=process.argv.slice(2);
for(const [name,cfg] of Object.entries(cast)){
  if(only.length&&!only.includes(name))continue;
  const views={1:drawings(name,cfg,false)};
  const combat=left[name] && strikes(name);
  if(combat){swings(name,combat);airborne(name,combat);reactions(name,combat);}
  // Ironjaw shares the base sheet. His combat poses have separate profiles.
  if(left[name])views[-1]=name==='ironjaw'?views[1]:drawings(name,cfg,true);
  build(name,cfg,views,combat,1);
  if(left[name])build(name,cfg,views,combat,-1);
}
for(const [name,cfg] of Object.entries(recruits)){
  if(only.length&&!only.includes(name))continue;
  build(name,cfg,{1:[]},drawn(name),1);
}
