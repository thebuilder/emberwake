const {blank}=require('./pixels.cjs');

// Project the clean drawing before adding attack streaks. The sunset is
// behind the players, to screen left, even when the actor turns around.
function project(pic,ground,mirror=false){
  const w=pic.width+Math.ceil(ground*.42)+6,h=8+Math.ceil(ground*.31);
  const out=blank(w,h);
  const alpha=new Uint8Array(w*h);
  for(let y=0;y<pic.height;y++){
    const z=Math.max(0,ground-y-1);
    const v=3+Math.round(.31*z), shift=3+Math.round(.42*z);
    for(let x=0;x<pic.width;x++){
      if(pic.data[(y*pic.width+x)*4+3]<128)continue;
      const i=v*w+shift+(mirror?pic.width-1-x:x);
      // A dense contact edge directly under each sole fades quickly
      // into a lighter cast from the legs, torso and weapon.
      alpha[i]=Math.max(alpha[i],Math.round(112-48*z/ground));
      if(z<4){
        for(let d=-2;d<=1;d++){
          const a=184-z*20-Math.abs(d)*33;
          alpha[i+d*w]=Math.max(alpha[i+d*w],a);
        }
      }
    }
  }
  // Soften the outline by a single world pixel. Quantized falloff keeps
  // the road texture visible without introducing a blurred sprite edge.
  for(let i=w;i<alpha.length-w;i++){
    const a=alpha[i]*4+alpha[i-w]+alpha[i+w]+alpha[i-1]+alpha[i+1];
    if(a>=48)out.data.set([21,9,30,Math.round(a/96)*12],i*4);
  }
  return out;
}
module.exports=project;
