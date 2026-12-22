const {blank}=require('./pixels.cjs');

// The first row of cobbles is at y=146. Overlap it with a rough, broken
// bank and two ridges of pine trees in the valley below the road.
module.exports=function verge(){
  const w=1024, image=blank(w,64);
  let seed=873;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const pick=a=>a[Math.floor(rand()*a.length)];
  const wave=(x,n)=>Math.sin(2*Math.PI*x*n/w);
  function dot(x,y,c,a=255){
    x=(Math.round(x)+w)%w;y=Math.round(y)-96;
    if(y<0||y>=image.height)return;
    const i=4*(w*y+x);
    image.data.writeUInt32BE((c*256+a)>>>0,i);
  }
  function line(x,y,len,c,a){
    for(let i=0;i<len;i++)dot(x+i,y,c,a);
  }
  for(const [base,ink,light] of [[139,0x552344,0x71304e],[145,0x311831,0x4a1f37]]){
    const hill=x=>Math.round(base+4*wave(x+base,4)+2*wave(x,9)+2*wave(x,15));
    for(let x=0;x<w;x++){
      for(let y=hill(x);y<148;y++)dot(x,y,ink);
    }
    for(let x=0;x<w;x+=2+Math.floor(rand()*5)){
      const h=Math.round((4+rand()**2*14)*(1+.38*wave(x,6)));
      for(let j=0;j<h;j++){
        const y=hill(x)-h+j,r=j*(.08+rand()*.16);
        const left=Math.round(r);
        line(x-left,y,1+left+Math.round(r*rand()),ink);
        if(rand()<.4)dot(x-left,y,light);
      }
    }
  }
  const ridge=x=>Math.round(140+2*wave(x,7)+wave(x,27)+2*wave(x,3));
  for(let x=0;x<w;x++){
    const edge=ridge(x)+Math.floor(rand()*2), base=edge+8+Math.floor(rand()*3);
    for(let y=edge;y<=base;y++){
      const d=y-edge;
      dot(x,y,d<2?pick([0x945036,0x784032,0x613031]):d<5?pick([0x553034,0x452332,0x552a30]):0x311926,y<146?255:Math.max(30,(base-y)*29));
    }
  }
  // Sunlit tufts and uneven stone faces break up the road silhouette.
  for(let i=0;i<240;i++){
    const x=rand()*w,y=ridge(x)+rand()*3;
    for(let j=0;j<12;j++){
      const u=x+rand()*12, h=rand()*rand()*10+1,lean=rand()-.55;
      const col=pick([0x532432,0x3e1d29,0x67322d,0x85402e]);
      for(let k=0;k<h;k++){
        dot(u+lean*k,y-k,k>h-1&&rand()<.29?pick([0xc87940,0xd68040,0xb05731]):col);
      }
    }
  }
  for(let i=0;i<220;i++){
    const x=rand()*w,y=ridge(x)+3+rand()*5,r=rand()**2*7+1;
    const h=Math.ceil(r*(.28+rand()*.65));
    line(x-r,y+1,2*r+2,0x211326,160);
    for(let k=0;k<h;k++){
      const l=x-r+k*.65+rand(),len=Math.max(1,2*r-k*1.3);
      line(l,y-k,len,0x341e2b);
      line(l,y-k,len*.62,k===h-1?pick([0xce7750,0x985442,0x875045]):0x5d363c);
      if(k===h-1)dot(l,y-k,0xf6a55d);
    }
  }
  return image;
}
