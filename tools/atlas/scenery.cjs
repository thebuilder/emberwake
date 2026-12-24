const {blank,read,save,key,crop,trim,scale,PNG}=require('./pixels.cjs');
const fs=require('node:fs');
const load=name=>read(__dirname+'/scenery/'+name+'.png');
const dir='src/art/road/';
fs.mkdirSync(dir,{recursive:true});
save(scale(load('vista'),780,219),dir+'vista.png');
save(scale(load('road'),512,162),dir+'road.png');
save(require('./verge.cjs')(),dir+'verge.png');
const atlas=blank(768,440),rects={};
function row(sheet,y0,y1,edges,items,top,x=0){
  items.forEach(([name,w],i)=>{
    const l=Math.round(edges[i]*sheet.width),t=Math.round(y0*sheet.height);
    const art=trim(crop(sheet,l,t,Math.round(edges[i+1]*sheet.width)-l,Math.round(y1*sheet.height)-t));
    const s=scale(art,w);
    PNG.bitblt(s,atlas,0,0,w,s.height,x,top);
    rects[name]=[x,top,w,s.height];x+=w+2;
  });
}
const village=key(load('village')),cargo=key(load('cargo'));
row(village,0,.50,[0,.33,.655,1],[['hut',172],['cart',108],['tree',156]],0);
row(village,.51,1,[0,.32,.676,1],[['ruin',146],['gate',230],['wall',151]],180);
const edges=[0,.34,.66,1];
row(cargo,0,.385,edges,[['crate',33],['jar',25],['barrel',30]],378);
row(cargo,.385,.65,edges,[['crateBits',41],['jarBits',35],['barrelBits',40]],416);
row(cargo,.65,1,edges,[['wheel',57],['grass',35],['flag',52]],370,175);
// The garnish is green, so the roast uses a magenta key.
const roast=load('turkey');
for(let i=0;i<roast.data.length;i+=4){
  const [r,g,b]=roast.data.subarray(i,i+3);
  if(r>100 && b>100 && Math.min(r,b)>g*1.6)roast.data[i+3]=0;
}
const dish=scale(trim(roast),36);
PNG.bitblt(dish,atlas,0,0,dish.width,dish.height,330,378);
rects.turkey=[330,378,dish.width,dish.height];
save(atlas,dir+'props.png');
fs.writeFileSync(dir+'props.json',JSON.stringify(rects,null,2)+'\n');
