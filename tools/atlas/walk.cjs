const {blank}=require('./pixels.cjs');

// Horizontal hip and belt row for the four facing changes and sprint pose.
// Each character has its own cloth, greave and trim ramps, darkest first.
const kit={
  vael: [[30,39,29,39,32,37,25,39,45,36],'3b1821 793020 b6562c ee8d48 ffd481','271323 58251e 8b4329 bf6c39 e69d57','gold'],
  torvin:[[32,41,30,41,32,40,33,41,39,36],'241629 412236 663039 944436 b56340','20111b 452524 713928 a95e35 e9a359','gold'],
  sirra:[[27,41,25,40,30,40,24,40,34,38],'1d1020 472030 72313b ab5650 e6996c','371c17 77351a b66022 eba944 ffe998','gold'],
  maelis:[[34,34,33,34,35,33,32,33,41,31],'291028 522143 803555 b96373 f2ae94','191125 30203d 4d325b 75557d b18a9a','gold'],
  gnasher:[[20,34,15,34,21,34,14,34,26,30],'351621 752b1c b45a19 e39920 f6db64','27121d 52201e 8c4529 bc6d34 e3aa53','gold'],
  hollow:[[27,42,24,41,27,42,22,41,33,36],'392136 815047 a97d5f e5ba90 fff7ca','251620 673225 a45b38 d58f4d f4ce82','gold'],
  ironjaw:[[37,50,29,51,43,51,28,51,43,46],'430e1a 85251f cd4917 fd8724 ffc763','160e22 2c1c32 4e3044 775061 b58386','steel'],
  warlord:[[51,57,47,56,51,56,44,56,52,52],'201126 392033 563445 885969 c49a94','180e23 332138 514055 80667a c5a3a1','gold'],
};
const palette=s=>s.split(' ').map(hex=>parseInt(hex,16));
for(const [name,[hips,cloth,boot,trim]] of Object.entries(kit)) kit[name]=[hips,palette(cloth),palette(boot),
  palette(trim==='gold'?'391322 85451f bc6e24 f6bc49 fff4ae':'1a0d1e 462e41 76647a b9a5a6 fde4cd')];

const fur=palette('442325 88614b b78b63 f0c388 ffe2a5');
const skin=palette('712323 aa492b e67c40 ffad62 ffe49b');

function gait(name,cfg,drawings,tag,index,count,hips) {
  const [baseHip,fabric,leather,metal]=kit[name], hip=hips||baseHip, side=tag==='sidestep', run=tag==='run';
  const ride=tag==='ride', phase=index/count, beat=Math.floor(phase*8);
  const seat={
    vael:[29,42],torvin:[29,38],sirra:[28,39],maelis:[23,39],
    gnasher:[23,31],hollow:[31,40],ironjaw:[40,50],warlord:[48,53]
  }[name];
  // Keep the grip braced through a stride. Shift the shoulders opposite
  // the leading leg and settle the belt as the front foot takes the load.
  const walk=tag==='walk' ? cfg.walk : 0;
  const sway=walk?Math.round(-1.4*Math.cos(phase*2*Math.PI)):0;
  const id=walk?0:run?4:[0,0,1,1,2,2,3,3][beat], src=drawings[ride?23:id+1];
  const cx=ride?seat[0]:hip[id*2],belt=ride?seat[1]:hip[id*2+1];
  const up=[0,-1,1,2,0,-1,1,2][beat];
  const rise=walk?Math.round(-2*Math.cos((phase-.08)*4*Math.PI)):0;
  const h=ride ? belt+33 : walk ? cfg.height+rise : cfg.height-(run?6:1)+up;
  const w=2*Math.max(cx+2,src.width-cx+2,Math.ceil(cfg.height*.675)),px=Math.floor(w*.5),sy=ride||walk?0:up+1;
  const out=blank(w,h);
  const W=name==='vael'?1.17:cfg.width,ink=0x150d1c;
  let dark=1;
  function paint(x,y,c){
    x=Math.round(x);y=Math.round(y);
    if(x<0||x>=w||y<0||y>=h)return;
    const off=4*(x+y*w),d=out.data;
    d[off]=(c>>16)*dark;d[off+1]=((c>>8)&255)*dark;d[off+2]=(c&255)*dark;d[off+3]=255;
  }
  // Rasterize a tapered section, with a bright edge toward the sunset.
  function part([x,y],[u,v],r,s,pal){
    r*=W;s*=W;
    const dx=u-x,dy=v-y,len=Math.hypot(dx,dy)||1;
    const pad=Math.max(r,s)+1;
    for(let b=Math.floor(Math.min(y,v)-pad);b<=Math.max(y,v)+pad;b++){
      for(let a=Math.floor(Math.min(x,u)-pad);a<=Math.max(x,u)+pad;a++){
        const t=Math.max(0,Math.min(1,((a-x)*dx+(b-y)*dy)/(len*len)));
        const rx=a-x-t*dx,ry=b-y-t*dy,R=r+(s-r)*t;
        const dist=Math.hypot(rx,ry);
        if(dist>R+.75)continue;
        // Model the rounded quad and kneecap in local coordinates so
        // their highlights survive when a leg lines up with the sunlight.
        const thigh=walk&&(pal===skin||pal===fabric);
        const cross=(rx*dy-ry*dx)/(len*R);
        const light=thigh ? -.03-.86*(cross+.26)**2-.48*(dist/R)**2
          +.22*Math.cos(8*t-4)-.28*Math.cos(5*t)+.18*Math.sin(cross*6+t*3)-.42*ry/R
          : (-rx*.55-ry*.68)/R;
        const level=light+(walk ? .1 : 0)+.17*Math.sin(t*5)-.14*dist/R+.06*Math.sin(b*.85+a*.35);
        const edge=dist>R-.7 && light>.22;
        paint(a,b,dist>R?ink:edge?pal[4]:pal[level<-.48?0:level<-.15?1:level<.17?2:level<.46?3:4]);
      }
    }
  }
  const between=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function leg(front){
    dark=front?1:.66;
    const t=(phase+(front?0:.5))%1;
    if(walk){
      // A planted heel retreats by exactly one pixel per world pixel.
      // Roll off the toe, trail the heel, pass low, then extend and land.
      const q=Math.max(0,2*t-1);
      const arc=Math.sin(q*Math.PI);
      const toeOff=Math.max(0,1-Math.abs(t-.5)*17)*2;
      const contact=Math.max(0,1-Math.min(t,1-t)*18)*1.5;
      const lift=arc*(7-4*q)*(name==='torvin' ? .8 : 1)+toeOff;
      const dx=t<=.5 ? (.25-t)*walk :
        walk*(-.25+.5*q-arc*.145*Math.cos(q*Math.PI)-arc*.077);
      const floor=h-1-(front?0:2);
      const heel=floor-lift;
      const pitch=arc*(7-11*q)+toeOff-contact;
      const hip=[px+(front?-2:2)*W,belt+4];
      const ankle=[px+dx,heel-4*W];
      const knee=between(hip,ankle,.5);
      const bend=Math.max(0,1-Math.abs(dx)/(walk*.27));
      knee[0]+=2+3*bend+arc*5.5;
      knee[1]-=arc*1.6;
      const vael=name==='vael', thigh=vael?6.2:5.6, pants=vael?skin:fabric;
      part(knee,ankle,4.5,2.5,leather);
      part(hip,knee,thigh,thigh*.68,pants);
      if(vael){
        const cuff=between(knee,ankle,.39);
        part(between(knee,ankle,.24),cuff,4.7,4.5,fur);
        for(let j=-4;j<=4;j++)paint(cuff[0]+j,cuff[1]+1+j%2,fur[2-Math.floor(j/3)]);
      }else{
        const trim=between(knee,ankle,name==='torvin' ? .3 : .24);
        part(between(knee,ankle,.16),trim,4.1,3.9,metal);
      }
      // A broad heel and curved toe, with a lit vamp above the dark sole.
      const toe=[ankle[0]+6*W,heel-2*W+pitch];
      part(ankle,[ankle[0]+1,heel-2.6*W],2.65,2.65,leather);
      part([ankle[0]+1,heel-3*W],toe,2.6,1.8,leather);
      for(let j=-2;j<=7*W;j++){
        const sole=heel+pitch*Math.max(0,j)/Math.floor(7*W);
        paint(ankle[0]+j,sole-1,leather[1]);
        paint(ankle[0]+j,sole,ink);
      }
      return;
    }
    const swing=Math.max(0,Math.sin((t-.5)*Math.PI*2));
    const dx=t<.5?(.25-t)*cfg.stride:-Math.cos((t-.5)*Math.PI*2)*cfg.stride*.25;
    const hip=[px+(front?-2:2)*W,sy+belt+1];
    const travel=side? (front?-9:9)*W+dx*.17 : dx*(run?1.52:1);
    const lift=swing*(run?17:side?6:9)*W;
    const floor=h-1-(front?0:1)-lift;
    const ankle=[px+travel,floor-3*W];
    const bend=Math.max(0,1-Math.abs(dx)/(cfg.stride*.3));
    const knee=between(hip,ankle,.5);
    knee[0]+=W*(2+3*bend+swing*(run?12:6));
    knee[1]-=swing*3*W;
    const thigh=name==='hollow'?2.8:name==='vael'?6.1:5.25;
    part(hip,knee,thigh,thigh*.68,fabric);
    part(knee,ankle,3.8,2.1,leather);
    const toe=[ankle[0]+5.5*W,floor-1.6*W+Math.min(lift*.5,2.2)];
    part([ankle[0]-.7*W,floor-1.9*W],toe,2.1,1.35,leather);
    if(name==='vael'){
      // Shaggy fur boot cuffs echo the idle drawing.
      const cuff=between(knee,ankle,.29);
      part(between(knee,ankle,.18),cuff,4.7,4.6,leather);
      for(let j=-4;j<=4;j++){
        const [x,y]=cuff;
        paint(x+j,y,leather[4-Math.floor((j+4)/3)]);
        paint(x+j,y+1+j%2,leather[2]);
      }
    } else part(between(knee,ankle,.12),between(knee,ankle,.21),3.75,3.6,metal);
    if(name!=='hollow')part(between(hip,knee,.87),knee,3.55,3.1,fabric);
    if(!swing)for(let u=-2*W;u<=7*W;u++)paint(ankle[0]+u,floor,ink);
  }
  if(!ride){leg(false);leg(true);}
  // Cut around the weapon and hem above the planted legs. Each facing
  // has its own grip, so a blade and a knee can occupy opposite sides.
  function hem(dx,d,i) {
    if(ride)return 3;
    if(walk){
      // Preserve the sash and weapon but discard the illustrated thighs.
      if(name==='vael'){
        if(dx<-5)return belt===39?8:12;
        if(dx>4)return 4;
        return belt===39?17:9;
      }
      if(name==='torvin')return dx<-16&&belt===40?12:Math.round(14-Math.abs(dx)*.37);
      if(name==='sirra'){
        if(dx<-5 && d[i+1]>d[i]*.95)return belt===39?19:22;
        return dx<-9?11:6;
      }
      if(name==='maelis')return dx<-13?(hips?20:26):dx<-7?15:dx>9?9:5;
    }
    if(name==='vael'){
      if(run && dx<-7)return Math.max(4,12+Math.floor((dx+15)*.4));
      if(!run&&dx<=-6&&dx>-17)return 13;
      if(Math.abs(dx)<4)return run?9:15;
      if(dx<-7)return run?6:9;
      return dx>10?(run?-1:3):5;
    }
    if(name==='torvin'){
      if(dx<-14)return run?7:13;
      if(dx>9)return run?-1:3;
      return run?6:10;
    }
    if(name==='maelis'){
      if(run)return dx<-15?9:dx<0?12:0;
      if(!hips&&dx<-13)return dx<-17?26:21;
      if(hips&&dx<-16)return 21;
      if(dx>8)return hips?12:0;
      return dx<0?12:4;
    }
    if(name==='warlord'){
      if(hips){
        if(dx<-25)return run?7:29;
        if(dx>24)return 14;
        return run?0:6;
      }
      if(run)return dx>0?-4:dx<-2?3:1;
      return dx<0&&d[i]>d[i+2]*1.6?10:7;
    }
    if(name==='hollow')return hips? (run?2:6) : run?(dx>0?-4:1):7;
    if(name==='sirra'){
      if(run)return dx<-8?14:2;
      if(dx<-7)return 16;
      return Math.abs(dx)<5?15:4;
    }
    if(name==='gnasher')return run?(dx>0?-1:1):hips?5:4;
    return run?(dx>0?Math.max(-8,2-dx*.63):1):Math.abs(dx)<6?14:6;
  }
  // Keep the illustrated weapon, hands, belts, cloak and trailing sash.
  for(let y=0;y<src.height;y++)for(let x=0;x<src.width;x++){
    const i=4*(y*src.width+x),d=src.data;
    if(!d[i+3])continue;
    const dx=x-cx,dy=y-belt;
    if(dy>hem(dx,d,i))continue;
    // A small drag on the loose ends of the hair and cloth follows the step.
    const drag=walk&&dx<-9&&name!=='torvin'&&(dy<-16 || (dy>8 && name==='sirra'))
      ? Math.round(Math.sin(phase*Math.PI*4)*Math.min(1,(-dx-9)/15)) : 0;
    const u=px+dx+sway, v=y+sy+drag;
    if(v>=0&&u>=0&&u<w) d.copy(out.data,(v*w+u)*4,i,i+4);
  }
  if(ride) {
    // In profile the far thigh passes behind the mount. The near boot
    // hooks back toward the stirrup rather than covering the boar's head.
    const thigh=[px-2,belt+5], knee=[px+16,belt+9], ankle=[px+1,belt+26];
    part(thigh,knee,5.9,4.2,fabric);
    part(between(thigh,knee,.73),between(thigh,knee,.76),4.4,4.2,leather);
    part(knee,ankle,4,2.7,leather);
    part(knee,between(knee,ankle,.18),4.4,4.1,metal);
    part(between(knee,ankle,.16),between(knee,ankle,.29),4,3.8,leather);
    part(ankle,[px+11,belt+28],3.2,1.9,leather);
    part([px+4,belt+25],[px+4,belt+29],.9,.9,metal);
  }
  // Remove isolated edge pixels left beyond a moving hem.
  // Discard detached bits of the original legs.
  const seen=new Set(),stack=[];
  for(let i=0;i<w*h;i++){
    if(!out.data[4*i+3]||seen.has(i)) continue;
    const pixels=[];
    stack.push(i);
    while(stack.length){
      const p=stack.pop();
      if(seen.has(p)||!out.data[4*p+3])continue;
      pixels.push(p);seen.add(p);
      stack.push(p+1,p-1,p+w,p-w,p+w-1,p+w+1,p-w-1,p-w+1);
    }
    if(pixels.length<30)for(const p of pixels)out.data.fill(0,p*4,p*4+4);
  }
  return out;
}
module.exports=gait;
