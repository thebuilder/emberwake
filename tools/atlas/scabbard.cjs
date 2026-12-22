const {blank,PNG}=require('./pixels.cjs');

// Vael rides with both hands on the reins. Draw the sheath, guard and
// pommel on one rigid axis behind his shoulder, above the boar's rump.
module.exports=function stow(rider,pose){
  const [hipX,hipY]=rider.seat;
  const dx=56-hipX,dy=66-hipY;
  const pic=blank(rider.pic.width+dx,rider.pic.height+dy);
  PNG.bitblt(rider.pic,pic,0,0,rider.pic.width,rider.pic.height,dx,dy);
  const angle=[.48,.65,.40,1.02,.29,.69][pose],ux=Math.sin(angle),uy=-Math.cos(angle);
  const gx=56+[-6,-2,-14,-1,-19,-4][pose],gy=66+[-37,-34,-32,-28,-32,-29][pose];
  const gold=[0x1e0e1a,0x793416,0xc57826,0xf6b537,0xffed91];
  const hide=[0x150e20,0x391820,0x692c22,0x924226,0xc06c38];
  for(let y=0;y<pic.height;y++)for(let x=0;x<pic.width;x++){
    const a=(x-gx)*ux+(y-gy)*uy,b=(y-gy)*ux-(x-gx)*uy;
    const edge=Math.abs(b),p=(y*pic.width+x)*4;
    let ramp=hide,r=0,light=b;
    if(a>=-51&&a<0){
      r=Math.min(4.5,1+(a+51)*.65);
      if(a<-44||Math.abs(a+40)<1||a>-5)ramp=gold;
    }
    if(a>=0&&a<17){r=2.45;light=b+Math.sin(a*1.9);}
    if(Math.abs(a+.24*edge)<2.3&&edge<9){r=9;ramp=gold;light=(a+.24*edge)*-1.6;}
    if(Math.hypot(a-17,b)<3.8){r=3.8;ramp=gold;light=b-(a-17);}
    if(edge>=r)continue;
    // The guard sits over the hair, the leather case passes behind the body.
    if(pic.data[p+3]&&a<-4)continue;
    const color=ramp[edge>r-1?0:light<-1?4:light<0?3:light<2?2:1];
    pic.data.set([color>>16,(color>>8)&255,color&255,255],p);
  }
  const shift=([x,y])=>[x+dx,y+dy];
  return {pic,px:rider.px+dx,py:rider.py+dy,seat:shift(rider.seat),rein:shift(rider.rein)};
};
