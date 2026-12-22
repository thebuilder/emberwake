const assert = require('node:assert/strict');
const {read,crop}=require('./pixels.cjs');
const cast=require('./cast.cjs');
const {left,flip}=require('./views.cjs');
let count=0;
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
    const source=old.meta.frameTags.find(a=>a.name===t);
    for(let i=tag.from;i<=tag.to;i++){
      const {x,y,w,h}=list[i].frame, pivot=slice('origin',i);
      assert.ok(x>=0&&y>=0&&x+w<=png.width&&y+h<=png.height,t);
      assert.ok(pivot.x>=0&&pivot.x<w&&(rides&&t==='ride'?pivot.y===h-3:pivot.y===h),name+' feet');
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
        if(w===r.w&&h===r.h)assert.ok(!crop(png,x,y,w,h).data.equals(flip(crop(right,r.x,r.y,w,h)).data),sheet+' mirrored '+t);
      }
      if(t==='ride'||name==='hog') assert.ok(slice('seat',i).w);
      if((rides && t==='ride') || name==='hog'){
        const seat=slice('seat',i), rein=slice('rein',i);
        assert.ok(rein && (rein.x-seat.x)*face>0 && rein.x>=0 && rein.x<w && rein.y>=0 && rein.y<h, name+' rein anchor');
        if(name==='hog') assert.equal(pivot.x-seat.x,12,'saddle shifts relative to mount');
        else {
          assert.equal(tag.to-tag.from+1,3,name+' riding poses');
          assert.equal((pivot.x-seat.x)*face,2,name+' hip drifts');
          assert.equal(pivot.y-seat.y,25,name+' rider height changes');
        }
      }
      // The claymore has a long continuous strip of silver in both views.
      // Detect a clipped blade, a return to the dagger, or exposed steel
      // when the rider should have the weapon sheathed.
      if(name==='vael'&&['idle','walk','run','sidestep','dash','ride'].includes(t)){
        const {data}=crop(png,x,y,w,h);
        let steel=0;
        const columns=new Set(),rows=new Set();
        for(let j=0;j<data.length;j+=4){
          const r=data[j],g=data[j+1],b=data[j+2];
          if(data[j+3]&&r>100&&Math.abs(g-r)<32&&Math.abs(b-r)<32){
            steel++; columns.add(j/4%w); rows.add(Math.floor(j/4/w));
          }
        }
        // Use both axes: the running angle differs between the two profiles.
        const span=(occupied,extent)=>{
          let best=0,streak=0;
          for(let pos=0;pos<extent;pos++){
            streak=occupied.has(pos)?streak+1:0;
            best=Math.max(best,streak);
          }
          return best;
        };
        const length=Math.hypot(span(columns,w),span(rows,h));
        if(t==='ride')assert.ok(steel<25,sheet+' exposed blade while riding');
        else assert.ok(steel>=180&&length>=38,sheet+' '+t+' blade clipped on '+i);
      }
      if(name==='maelis'&&['heavy','atk3'].includes(t)&&i===tag.from+1) {
        const {x:dx,h:rise}=meta.gems[i];
        assert.ok(dx>10&&rise>20&&rise<h);
      }
      if(source&&!['idle','run','walk'].includes(t)){
        // The charge drawing uses the same mounted combat slice as seated idle.
        const frame=t==='ride' && i-tag.from===2 ? source.from : source.from+(i-tag.from);
        assert.equal(list[i].duration,Object.values(old.frames)[frame].duration);
        const hit=old.meta.slices.find(s=>s.name==='hit').keys.find(k=>k.frame===frame);
        assert.equal(slice('hit',i).w,hit.bounds.w,name+' '+t);
      }
      if(t==='walk'){
        // A ground pixel travels backwards one pixel per world pixel.
        const step=i-tag.from, stride=cast[name].stride;
        const ankle=Math.round(stride/4-step%(stride/2));
        const floor=h-1-(step>=stride/2?1:0);
        const idx=((y+floor)*png.width+x+pivot.x+face*ankle+(face<0?-1:0))*4;
        assert.ok(png.data[idx+3],name+' missing support on '+step);
      }
      count++;
    }
  }
}
console.log('Verified',count,'frames including distinct facings, attack reach, foot contacts, pivots, gem positions, seats and attack timing.');
