const assert = require('node:assert/strict');
const {read,crop}=require('./pixels.cjs');
const cast=require('./cast.cjs');
const {left,flip}=require('./views.cjs');
const steel=new Set([0xf0f6ff,0xbec5db,0x939ab2,0xfff9f2,0x626580]);
let count=0;
// Top of the shortest foe's hurt box above his feet.
const foe=require('../../src/art/arcade/gnasher.json').meta;
const part=key=>foe.slices.find(s=>s.name===key).keys;
const goblin=Math.min(...foe.frameTags.filter(t=>['idle','walk','hurt'].includes(t.name))
  .map(t=>part('origin')[t.from].bounds.y-part('hurt')[t.from].bounds.y));
for(const name of Object.keys(cast))for(const face of left[name]?[1,-1]:[1]){
  const sheet=name+(face<0?'-left':'');
  const {frames,meta}=require('../../src/art/arcade/'+sheet+'.json');
  const png=read('src/art/arcade/'+sheet+'.png');
  assert.equal(meta.facing,face);
  const primary=require('../../src/art/arcade/'+name+'.json');
  const normal=Object.values(primary.frames);
  const right=face<0?read('src/art/arcade/'+name+'.png'):png;
  assert.deepEqual(meta.frameTags,primary.meta.frameTags);
  const list=Object.values(frames);
  const rides=['vael','torvin','maelis','sirra','gnasher'].includes(name);
  const slice=(s,i)=>meta.slices.find(a=>a.name===s).keys.find(a=>a.frame===i)?.bounds;
  const old=require('../../sample-sheets/'+name+'.json');
  for(const tag of meta.frameTags){
    const t=tag.name;
    const illustrated=cast[name].walk && ['walk','run','sidestep'].includes(t);
    const jewels=[];
    if(illustrated)assert.equal(tag.to-tag.from+1,t==='sidestep'?4:8,sheet+' '+t+' poses');
    const alias={death:'down',brace:'getup',slam:'getup'}[t];
    const source=old.meta.frameTags.find(a=>a.name===(alias||t));
    const beats=meta.beats?.[t];
    const air=t==='jatk'||t==='jkick'||t==='plunge';
    const ground=['atk1','atk2','atk3','back','heavy'].includes(t);
    if(rides&&t==='ride'){
      const charge=list.slice(tag.from+2,tag.to+1).map(({frame:{x,y,w,h}})=>
        crop(png,x,y,w,h).data.toString('base64'));
      assert.equal(new Set(charge).size,4,sheet+' distinct charge poses');
    }
    if(air&&(rides||(['hollow','warlord'].includes(name)&&t!=='jkick'))){
      assert.ok(beats,sheet+' '+t+' missing aerial attack beats');
    }
    const reaction=name!=='hog'&&{hurt:3,down:6,death:3,getup:4,slam:4}[t];
    if(ground||beats||reaction){
      assert.deepEqual(beats,primary.meta.beats[t]);
      assert.equal(beats.length,tag.to-tag.from+1);
      const poses=new Set(list.slice(tag.from,tag.to+1).map(f=>f.frame.x+','+f.frame.y));
      assert.ok(poses.size>=(reaction||(air?(t==='jkick'?4:3):t==='dash'?5:6)),sheet+' '+t+' needs distinct poses');
    }
    if(beats&&!['down','death','slam'].includes(t)){
      let offset=0;
      for(let j=source.from;j<=source.to;j++){
        let time=0;
        while(beats[offset]===j-source.from)time+=list[tag.from+offset++].duration;
        assert.equal(time,Object.values(old.frames)[j].duration,sheet+' '+t+' beat '+j);
      }
      assert.equal(offset,beats.length);
    }
    for(let i=tag.from;i<=tag.to;i++){
      const {x,y,w,h}=list[i].frame, pivot=slice('origin',i);
      assert.ok(x>=0&&y>=0&&x+w<=png.width&&y+h<=png.height,t);
      const flying=air||t==='jump'||t==='fall';
      assert.ok(pivot.x>=0&&pivot.x<w&&(flying?pivot.y>0&&Math.abs(pivot.y-h)<=34:rides&&t==='ride'?pivot.y===h-3:pivot.y===h),sheet+' '+t+' feet');
      const sprint=illustrated&&t==='run';
      const step=(i-tag.from)%4;
      if(sprint){
        // Measure the front of the supporting boot in the direction of travel.
        const soles=[];
        for(let u=0;u<w;u++)for(let v=h-3;v<h;v++){
          if(png.data[((y+v)*png.width+x+u)*4+3])soles.push((u+.5-pivot.x)*face);
        }
        const label=sheet+' sprint '+(i-tag.from);
        if(step===0)assert.equal(soles.length,0,label+' flight');
        if(step===1)assert.ok(Math.max(...soles)>5,label+' landing');
        if(step===2)assert.ok(soles.some(x=>Math.abs(x)<=7),label+' passing');
        if(step===3)assert.ok(soles.length&&Math.max(...soles)<0,label+' toe-off');
      }
      if(['atk1','atk2','atk3'].includes(t)&&[1,2].includes(beats[i-tag.from])){
        // A blow must meet the foe, so its leading edge stays above the knees.
        let sum=0,n=0;
        for(let q=0;q<4;q++)for(let v=0;v<h;v++){
          const u=face>0?w-1-q:q;
          if(png.data[((y+v)*png.width+x+u)*4+3]>200){sum+=h-v;n++;}
        }
        assert.ok(sum/n>=cast[name].height*.42,sheet+' '+t+' strikes the ground at '+(i-tag.from));
      }
      if(['vael','torvin','sirra','maelis'].includes(name)&&['atk1','atk2','atk3','back'].includes(t)&&[1,2].includes(beats[i-tag.from])){
        // Every blow must be able to land on the shortest foe.
        const box=slice('hit',i);
        assert.ok(box.y<pivot.y&&box.y+box.h>pivot.y-goblin,sheet+' '+t+' passes over a goblin');
      }
      const masks=meta.shadows[i];
      assert.equal(masks.length,left[name]?1:2);
      for(const mask of masks){
        assert.ok(mask.x+mask.w<=png.width&&mask.y+mask.h<=png.height);
        if(!ground&&t!=='idle'&&!illustrated)continue;
        // The darkest part of the cast must touch the actual sole pixels.
        let contact=0,cast=0;
        for(let u=0;u<w;u++){
          const sole=((y+h-1)*png.width+x+u)*4+3;
          const sx=mask.x+3+(mask===masks[0]?u:w-1-u);
          const base=((mask.y+3)*png.width+sx)*4+3;
          if((png.data[sole]||png.data[sole-png.width*4]||png.data[sole-png.width*8])&&png.data[base]>=90)contact++;
          if(png.data[base+png.width*4*10])cast++;
        }
        if(sprint&&step===0)assert.ok(!contact&&cast,sheet+' airborne shadow '+i);
        else assert.ok(contact&&cast,sheet+' '+t+' detached shadow '+i);
      }
      assert.equal(list[i].duration,normal[i].duration,sheet+' '+t+' timing');
      if(face<0){
        const origin=primary.meta.slices.find(s=>s.name==='origin').keys[i].bounds;
        for(const key of ['hit','hurt']){
          const a=primary.meta.slices.find(s=>s.name===key).keys[i].bounds,b=slice(key,i);
          assert.equal(b.w,a.w);
          assert.equal(b.h,a.h);
          if(a.w){
            assert.equal(pivot.x-b.x-b.w,a.x-origin.x,sheet+' '+t+' horizontal reach');
            assert.equal(b.y-pivot.y,a.y-origin.y,sheet+' '+t+' vertical reach');
          }
        }
        // Regressions such as accidentally sourcing both views from one file.
        const r=normal[i].frame;
        if((name!=='ironjaw'||illustrated||reaction)&&w===r.w&&h===r.h)assert.ok(!crop(png,x,y,w,h).data.equals(flip(crop(right,r.x,r.y,w,h)).data),sheet+' mirrored '+t);
      }
      if(t==='ride'||name==='hog') assert.ok(slice('seat',i).w);
      if((rides && t==='ride') || name==='hog'){
        const seat=slice('seat',i), rein=slice('rein',i);
        assert.ok(rein && (rein.x-seat.x)*face>0 && rein.x>=0 && rein.x<w && rein.y>=0 && rein.y<h, name+' rein anchor');
        if(name==='hog') assert.equal(pivot.x-seat.x,12,'saddle shifts relative to mount');
        else {
          assert.equal(tag.to-tag.from+1,6,name+' riding poses');
          assert.equal((pivot.x-seat.x)*face,2,name+' hip drifts');
          assert.equal(pivot.y-seat.y,25,name+' rider height changes');
        }
      }
      if(name==='vael'){
        // Measure the steel between the dark outlines in the packed art. The blade
        // changes angle, so horizontal extent alone is not its length.
        const {data}=crop(png,x,y,w,h),blade=[];
        let silver=0;
        for(let j=0;j<data.length;j+=4){
          if(data[j+3]&&data[j]>100&&Math.abs(data[j+1]-data[j])<32&&Math.abs(data[j+2]-data[j])<32)silver++;
          if(data[j+3]&&steel.has(data.readUInt32BE(j)>>>8))
            blade.push([j/4%w,Math.floor(j/4/w)]);
        }
        let squared=0;
        for(const [a,b] of blade)for(const [u,v] of blade)
          squared=Math.max(squared,(u-a)**2+(v-b)**2);
        const length=Math.sqrt(squared);
        const planted=(t==='brace'&&i===tag.from)||(t==='magic'&&i===tag.to)||(t==='throw'&&i===tag.from+1);
        if(t==='ride')assert.ok(silver<25&&length<5,sheet+' exposed blade while riding');
        else if(planted)assert.ok(length>=30&&length<=35,sheet+' planted blade');
        else assert.ok(length>=47&&length<=49,sheet+' '+t+' blade length '+length+' at '+i);
      }
      if(name==='maelis'&&['heavy','atk3'].includes(t)&&i===tag.from+beats.indexOf(1)) {
        const {x:dx,h:rise}=meta.gems[i];
        assert.ok(dx>10&&rise>20&&rise<h);
      }
      if(source&&!['idle','run','walk'].includes(t)){
        // Before the charge got its own art it used run, brace, idle, idle.
        const frame=source.from+(rides&&t==='ride'?[0,1,1,0,0,0][i-tag.from]:beats?.[i-tag.from]??(i-tag.from));
        if(!beats)assert.equal(list[i].duration,Object.values(old.frames)[frame].duration);
        const original=key=>old.meta.slices.find(s=>s.name===key).keys.findLast(k=>k.frame<=frame).bounds;
        for(const key of ['hit','hurt']){
          const box=slice(key,i), ref=original(key), origin=original('origin');
          assert.equal(box.w,ref.w);
          if(ref.w)assert.deepEqual([face===1?box.x-pivot.x:pivot.x-box.x-box.w,box.y-pivot.y,box.h],
            [ref.x-origin.x,ref.y-origin.y,ref.h],sheet+' '+t+' '+key+' at '+i);
        }
      }
      if(sheet==='sirra-left'&&['idle','charge','atk1','atk2','atk3','sidestep'].includes(t)){
        // In the last sidestep the rear boot has already left the road.
        if(t!=='sidestep'||i!==tag.to){
          const rearEdge=rise=>{
            for(let u=w-1;u>=0;u--)if(png.data[((y+h-rise)*png.width+x+u)*4+3])return u;
          };
          const toe=rearEdge(3),ankle=rearEdge(9);
          assert.ok(toe-ankle>=5,sheet+' '+t+' rear foot turned in at '+i);
        }
      }
      if(illustrated && name==='maelis'){
        // Track the cyan jewel relative to the body, even through the loop seam.
        let dx=0,dy=0,n=0;
        const {data}=crop(png,x,y,w,h);
        for(let k=0;k<data.length;k+=4){
          if(data[k+3]&&data[k+2]>155&&data[k+1]>132&&data[k]<data[k+1]*.70){
            dx+=k/4%w-pivot.x;dy+=Math.floor(k/4/w)-pivot.y;n++;
          }
        }
        assert.ok(n,sheet+' lost staff');
        // During the run the hood rises with the staff on both flight frames.
        jewels.push([dx/n,dy/n+(sprint?h:0)]);
      }
      if(t==='walk'){
        const step=i-tag.from, stride=meta.gait.walk;
        // At each key the supporting boot should cover the planted ankle
        // position. The heel can land ahead of it, or be two rows farther up.
        const ankle=stride*(.25-step%4/8);
        let supported=false;
        let heel=Infinity;
        for(let u=0;u<w;u++){
          const offset=(u+.5-pivot.x)*face-ankle;
          for(let v=h-3;v<h;v++){
            if(!png.data[((y+v)*png.width+x+u)*4+3])continue;
            if(offset>=-2&&offset<=4)supported=true;
            const forward=(u+.5-pivot.x)*face;
            if(forward>0)heel=Math.min(heel,forward);
          }
        }
        // Check both contacts. Vael should step beneath his weight.
        if(name==='vael'&&step%4===0){
          assert.ok(heel<=18,sheet+' overextended heel at '+step);
        }
        assert.ok(supported,sheet+' missing support on '+step);
      }
      count++;
    }
    jewels.forEach(([x,y],i)=>{
      const [u,v]=jewels[(i+1)%jewels.length];
      assert.ok(Math.hypot(u-x,v-y)<=3.5,sheet+' '+t+' staff jumps after '+i);
    });
  }
}
// Recruits have one profile and borrow their boxes, so check the art against them.
const {recruits}=require('./recruits.cjs');
for(const [name,cfg] of Object.entries(recruits)){
  const {frames,meta}=require('../../src/art/arcade/'+name+'.json');
  const png=read('src/art/arcade/'+name+'.png'), list=Object.values(frames);
  const slice=(key,i)=>meta.slices.find(s=>s.name===key).keys[i].bounds;
  const tag=t=>meta.frameTags.find(a=>a.name===t);
  // The shortest hero. A blow has to come down far enough to meet him.
  const hero=64;
  const distinct={idle:1,walk:8,run:8-Object.keys(cfg.reuse??{}).length,sidestep:4,atk1:4,hurt:3,down:6,death:3,getup:4,held:1,charge:1,land:2,jump:1,fall:1,magic:1,...cfg.tags.open&&{open:1,openwalk:8},...cfg.tags.slam&&{slam:3,heavy:5,dash:5}};
  for(const [t,least] of Object.entries(distinct)){
    assert.ok(tag(t),name+' is missing '+t);
    const poses=new Set(list.slice(tag(t).from,tag(t).to+1).map(f=>f.frame.x+','+f.frame.y));
    assert.ok(poses.size>=least,name+' '+t+' needs distinct poses');
  }
  for(const {name:t,from,to} of meta.frameTags)for(let i=from;i<=to;i++){
    const {x,y,w,h}=list[i].frame, pivot=slice('origin',i), hurt=slice('hurt',i), hit=slice('hit',i);
    assert.ok(x>=0&&y>=0&&x+w<=png.width&&y+h<=png.height&&pivot.x>0&&pivot.x<w&&pivot.y===h,name+' '+t+' feet');
    assert.ok(hurt.h<=cfg.height*1.1&&hurt.x>=-10&&hurt.x+hurt.w<=w+10,name+' '+t+' hurt box off the body');
    if(['atk1','atk3'].includes(t)&&hit.w){
      assert.ok(Math.abs(w-hit.x-hit.w)<=24,name+' '+t+' box ends away from the weapon');
      if(cfg.blows)assert.ok(hit.y+hit.h>=pivot.y-hero+18,name+' '+t+' passes over a dwarf');
      // The third blow of Grell and the Drowned is a slam, and lands on the ground on purpose.
      if(['grell','drowned'].includes(name)&&t==='atk3'){assert.ok(hit.y+hit.h>=pivot.y,name+' slam stops short');continue;}
      let sum=0,n=0;
      for(let u=w-4;u<w;u++)for(let v=0;v<h;v++)if(png.data[((y+v)*png.width+x+u)*4+3]>200){sum+=h-v;n++;}
      assert.ok(sum/n>=cfg.height*.42,name+' '+t+' strikes the ground');
    }
    count++;
  }
}
console.log('Verified',count,'frames including distinct facings, attack reach, foot contacts, projected shadows, blade lengths, pivots, gem positions, seats and attack timing.');
