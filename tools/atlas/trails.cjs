const {blank}=require('./pixels.cjs');

// Short pixel crescents end on the drawn weapon tip. They are baked behind
// the weapon, so the blade, hand and grip stay legible on a contact frame.
module.exports=function trail(name,tag,pose,frame,pic){
  if(frame!==1 || !['atk1','atk2','atk3','jatk'].includes(tag))return;
  if(name==='maelis'&&tag==='atk3')return;
  const {width:w,height:h}=pic, out=blank(w,h);
  const reach=w-1;
  let ySum=0,n=0;
  for(let y=0;y<h;y++)for(let x=w-3;x<w;x++){
    if(pic.data[(y*w+x)*4+3]){ ySum+=y; n++; }
  }
  const tip=ySum/n;
  const rising=tag==='atk2';
  const thrust=['sirra','hollow'].includes(name);
  const arc=Math.min(rising ? h-1-tip : tip, h*(thrust ? .12 : pose===12 ? .7 : .55));
  const color=({maelis:0x65eaff,sirra:0x93f8f6,hollow:0xffe6af,warlord:0xff5533})[name]||0xffb33e;
  for(let i=0;i<100;i++){
    const t=i/100, alpha=1-t;
    const x=reach-1-Math.round(w*(thrust ? .52*t:.38*t*t));
    const y=Math.round(tip+(rising?1:-1)*t*arc);
    const width=Math.round(Math.sin(Math.PI*t)*w*(thrust ? .03:.079));
    for(let d=0;d<=width;d++){
      if(x-d<0||y<0||y>=h)continue;
      const j=(y*w+x-d)*4, c=d===0 ? 0xfff6d5 : color;
      out.data[j]=c>>16;out.data[j+1]=(c>>8)&255;out.data[j+2]=c&255;
      out.data[j+3]=Math.round(255*alpha**.55*(1-d/(width+1)));
    }
  }
  for(let i=0;i<pic.data.length;i+=4)if(pic.data[i+3])pic.data.copy(out.data,i,i,i+4);
  return out;
};
