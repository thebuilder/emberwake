const {blank,PNG,crop}=require('./pixels.cjs');

// Crossguard center and painted angle, measured in forward coordinates.
// The optional last angle keeps a low cut just above the ground. On the
// two kneeling poses the point is buried in the earth.
const right={
  0:[42,32,-33],1:[42,34,-30],5:[55,30,-16],7:[38,28,-34],
  8:[21,32,-19],9:[51,37,-42],10:[20,21,-28],11:[70,23,0],
  12:[67,50,35,25],13:[26,16,-17],14:[60,53,21,17],
  15:[50,25,-42],16:[48,19,-30],17:[52,16,0],18:[69,20,90],
  19:[60,32,90],20:[17,32,-54],21:[20,40,121,128],
};
const left={
  0:[51,30,-33],1:[49,28,-33,-31],5:[57,26,-32,-28],7:[42,26,-32],
  8:[20,17,-24],9:[51,33,-39],10:[19,20,-29],11:[84,28,0],
  12:[61,49,42,26],13:[25,16,-18],14:[72,48,30,25],
  15:[51,24,-41],16:[51,18,-30],17:[52,16,0],18:[66,20,90],
  19:[62,32,90],20:[88,16,-45],21:[59,19,-2],
};

const length=51;
function blade(src,[gx,gy,old,angle=old],airborne=false){
  const a=angle*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
  const u=Math.cos(old*Math.PI/180),v=Math.sin(old*Math.PI/180);
  const padX=Math.max(0,Math.ceil(-gx-length*c));
  const padY=Math.max(0,Math.ceil(1-gy-length*s));
  const w=Math.max(src.width,Math.ceil(gx+length*c)+2)+padX;
  const bottom=airborne?Math.max(src.height,Math.ceil(gy+length*s)+2):src.height;
  const h=bottom+padY, out=blank(w,h);
  PNG.bitblt(src,out,0,0,src.width,src.height,padX,padY);
  let edge=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dx=x-padX-gx,dy=y-padY-gy,i=4*(y*w+x);
    // Keep the illustrated hilt, including the fingers around the grip.
    if(dx*u+dy*v>1.5 && Math.abs(dy*u-dx*v)<5.4)out.data.fill(0,i,i+4);
    const t=dx*c+dy*s, b=dy*c-dx*s;
    const r=Math.min(4.4-t*.013,.53+(length-t)*.41);
    if(t>1 && t<=length && Math.abs(b)<=r){
      const light=b*(c<0?-1:1);
      const color=Math.abs(b)>r-.8 ? 0x251d31 :
        light<1-r+.9 ? 0xfff9f2 : light<-.6 ? 0xbec5db :
        light<.55 ? 0xf0f6ff : light<r-1.6 ? 0x626580 : 0x939ab2;
      out.data.set([color>>16,(color>>8)&255,color&255,255],i);
    }
    if(out.data[i+3])edge=Math.max(edge,x);
  }
  return crop(out,0,0,edge+1,h);
}

module.exports=function claymore(pics,facesLeft){
  for(const [id,axis] of Object.entries(facesLeft?left:right))pics[id]=blade(pics[id],axis);
  pics[2]=pics[4]=pics[24]=pics[0];
  pics[3]=pics[1];
  pics[22]=pics[5];
};
module.exports.blade=blade;
