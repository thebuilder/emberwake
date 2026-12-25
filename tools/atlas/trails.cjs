const {blank}=require('./pixels.cjs');

// Curves in forward coordinates trace the axe from the preceding drawing.
// Only the first ground frame gets a trail, leaving a clean planted axe.
function chop(pic,pose){
  const curve={
    61:[4,48,18,4,50,5],
    62:[49,4,107,0,142,51],
    41:[59,16,112,25,132,79],
    63:[123,2,155,32,151,77],
  }[pose];
  if(!curve)return;
  const [x0,y0,x1,y1,x2,y2]=curve, w=pic.width,h=pic.height;
  const out=blank(w,h);
  pic.data.copy(out.data);
  for(let i=0;i<=200;i++){
    const t=i/200,u=1-t;
    const x=u*u*x0+2*u*t*x1+t*t*x2,y=u*u*y0+2*u*t*y1+t*t*y2;
    const dx=u*(x1-x0)+t*(x2-x1),dy=u*(y1-y0)+t*(y2-y1);
    const span=Math.hypot(dx,dy), width=1+t*(pose===61?7:17);
    for(let d=0;d<width;d+=.5){
      const a=Math.round(x-d*dy/span),b=Math.round(y+d*dx/span);
      if(a<0||b<0||a>=w||b>=h)continue;
      const k=(b*w+a)*4;
      if(pic.data[k+3])continue;
      const color=d<1?0xffefb8:d<3?0xffab37:0xf04019;
      out.data.writeUInt32BE(color*256+Math.round(255*Math.sqrt(t)*(1-d/width)),k);
    }
  }
  return out;
}

// Short pixel crescents end on the drawn weapon tip. They are baked behind
// the weapon, so the blade, hand and grip stay legible on a contact frame.
module.exports=function trail(name,tag,pose,frame,pic,i,repeated){
  if(name==='warlord'&&(tag==='jatk'||(tag==='slam'&&i===0)))return chop(pic,pose);
  if(repeated||frame!==1||!['atk1','atk2','atk3','jatk'].includes(tag))return;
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
  const color=({maelis:0x65eaff,sirra:0x93f8f6,hollow:0xffe6af,warlord:0xff5533,oathbound:0x7fc8ff,bulwark:0xffe6af})[name]||0xffb33e;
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
