const assert = require('node:assert/strict');
const {read}=require('./pixels.cjs');
const cast=require('./cast.cjs');
let count=0;
for(const name of Object.keys(cast)){
  const {frames,meta}=require('../../src/art/arcade/'+name+'.json');
  const png=read('src/art/arcade/'+name+'.png');
  const list=Object.values(frames);
  const slice=(s,i)=>meta.slices.find(a=>a.name===s).keys.find(a=>a.frame===i)?.bounds;
  const old=require('../../sample-sheets/'+name+'.json');
  for(const tag of meta.frameTags){
    const t=tag.name;
    const source=old.meta.frameTags.find(a=>a.name===t);
    for(let i=tag.from;i<=tag.to;i++){
      const {x,y,w,h}=list[i].frame, pivot=slice('origin',i);
      assert.ok(x>=0&&y>=0&&x+w<=png.width&&y+h<=png.height,t);
      assert.ok(pivot.x>=0&&pivot.x<w&&pivot.y===h,name+' feet');
      if(t==='ride'||name==='hog') assert.ok(slice('seat',i).w);
      if(name==='maelis'&&['heavy','atk3'].includes(t)&&i===tag.from+1) {
        const {x:dx,h:rise}=meta.gems[i];
        assert.ok(dx>10&&rise>20&&rise<h);
      }
      if(source&&!['idle','run','walk'].includes(t)){
        const frame=source.from+(i-tag.from);
        assert.equal(list[i].duration,Object.values(old.frames)[frame].duration);
        const hit=old.meta.slices.find(s=>s.name==='hit').keys.find(k=>k.frame===frame);
        assert.equal(slice('hit',i).w,hit.bounds.w,name+' '+t);
      }
      if(t==='walk'){
        // A ground pixel travels backwards one pixel per world pixel.
        const step=i-tag.from, stride=cast[name].stride;
        const ankle=Math.round(stride/4-step%(stride/2));
        const floor=h-1-(step>=stride/2?1:0);
        const idx=((y+floor)*png.width+x+pivot.x+ankle)*4;
        assert.ok(png.data[idx+3],name+' missing support on '+step);
      }
      count++;
    }
  }
}
console.log('Verified',count,'frames including foot contacts, pivots, gem positions, seats and attack timing.');
