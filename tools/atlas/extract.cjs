const {read,key,blank}=require('./pixels.cjs');

// Studies whose figures shed small loose parts that must be kept.
const SCATTER=['stoker-strike','shade-strike'];

// Flood-fill so an outstretched sword can cross the nominal cell boundary.
// Assign each full silhouette by its center, independently of weapon reach.
module.exports=function extract(name,cols=name==='hog'?4:5,rows=name==='hog'?3:5){
  // The turquoise armour on the grip studies has a stronger green channel.
  const ratio=['left-guard','forward-grip','sirra-pike','sirra-walk','sirra-run','sirra-strike','sirra-air','sirra-hit','heroes-collapse','knights-mount','depth','depth-left','left-air','sirra-swing'].includes(name)?2.6:1.25;
  const file=read(__dirname+'/source/'+name+'.png');
  // Green cloth cannot sit on a green screen, so some studies come cut out.
  const image=file.data[3]?key(file,ratio):file;
  const {width:w,height:h,data}=image;
  const seen=new Uint8Array(w*h), todo=new Int32Array(w*h), groups=[], bits=[];
  for(let n=0;n<seen.length;n++){
    if(seen[n]||!data[n*4+3])continue;
    let size=1,x0=w,x1=0,y0=h,y1=0;
    todo[0]=n;seen[n]=1;
    for(let i=0;i<size;i++){
      const p=todo[i],x=p%w,y=Math.floor(p/w);
      x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
      for(const q of [p-w,p-1,p+1,p+w]){
        if(!seen[q]&&data[q*4+3]&&Math.abs(q%w-x)<=1){seen[q]=1;todo[size++]=q;}
      }
    }
    const loose=size<800;
    if(loose&&(size<12||!SCATTER.includes(name)))continue;
    const sprite=blank(x1-x0+1,y1-y0+1);
    for(let i=0;i<size;i++){
      const p=todo[i],index=(p%w-x0+(Math.floor(p/w)-y0)*sprite.width)*4;
      data.copy(sprite.data,index,p*4,p*4+4);
    }
    (loose?bits:groups).push({size,x:(x0+x1)/2,y:(y0+y1)/2,x0,y0,sprite});
  }
  groups.sort((a,b)=>b.size-a.size);
  const major=groups.slice(0,cols*rows).sort((a,b)=>a.y-b.y);
  const ordered=[];
  for(let i=0;i<rows;i++)ordered.push(...major.slice(i*cols,(i+1)*cols).sort((a,b)=>a.x-b.x));
  if(major.length!==cols*rows)throw Error(name+' has '+major.length+' figures');
  // Flying coals and ash belong to the nearest figure.
  const gap=(g,b)=>Math.hypot(Math.max(g.x0-b.x,0,b.x-g.x0-g.sprite.width),Math.max(g.y0-b.y,0,b.y-g.y0-g.sprite.height));
  for(const b of bits){
    const near=ordered.reduce((a,g)=>gap(g,b)<gap(a,b)?g:a);
    if(gap(near,b)<90)(near.bits??=[]).push(b);
  }
  return ordered.map(g=>{
    if(!g.bits)return g.sprite;
    const all=[g,...g.bits], x=Math.min(...all.map(p=>p.x0)), y=Math.min(...all.map(p=>p.y0));
    const out=blank(Math.max(...all.map(p=>p.x0+p.sprite.width))-x,Math.max(...all.map(p=>p.y0+p.sprite.height))-y);
    for(const p of all)p.sprite.data.forEach((v,i)=>{
      if(i%4||!p.sprite.data[i+3])return;
      const n=i/4, to=((Math.floor(n/p.sprite.width)+p.y0-y)*out.width+n%p.sprite.width+p.x0-x)*4;
      p.sprite.data.copy(out.data,to,i,i+4);
    });
    return out;
  });
}
