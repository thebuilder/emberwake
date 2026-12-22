const extract=require('./extract.cjs');
const {scale}=require('./pixels.cjs');
const {flip}=require('./views.cjs');
const {blade}=require('./claymore.cjs');

// Measured from the trailing edge after scaling. Centre on the body,
// independent of the reach of a weapon or the sweep of a cloak.
// Each row covers contact, load, pass and push on alternating feet.
const walk={
  vael:  [[35,30,30,30,35,30,30,29],[34,28,24,28,36,29,24,27]],
  torvin:[[30,29,28,29,30,28,28,29],[30,29,29,31,32,32,32,32]],
  sirra: [[33,32,33,33,33,34,35,35],[32,32,33,38,35,33,35,36]],
  maelis:[[34,31,29,39,34,31,30,33],[36,32,31,40,42,33,33,35]],
};
// Separate lane-change studies share one sheet per direction.
const depth={
  vael:  [[32,35,32,35],[35,39,36,39]],
  torvin:[[31,34,31,34],[28,35,33,37]],
  sirra: [[35,35,36,35],[35,39,36,40]],
  maelis:[[36,33,36,34],[32,36,42,35]],
};
const lanes=['depth','depth-left'].map(id=>extract(id,4,4));
const laneGuards=[
  [[40,34,-30],[42,33,-33,-31],[40,34,-30],[44,32,-33,-31]],
  [[49,29,-34,-32],[55,30,-34,-32],[52,29,-34,-32],[55,30,-33,-32]],
];
const guards=[
  [[43,33,-32],[38,33,-32],[39,34,-32],[39,34,-32],
   [43,34,-32],[38,33,-32],[39,34,-32],[38,34,-31]],
  [[48,34,-20,-27],[42,33,-21,-27],[38,34,-20,-27],[41,35,-20,-27],
   [50,34,-21,-27],[43,33,-21,-27],[38,34,-21,-27],[41,34,-20,-27]],
];

function steps(name,cfg,left,tag){
  const view=Number(left);
  const side=tag==='sidestep';
  const pivots=(side?depth:walk)[name][view];
  const row=Object.keys(depth).indexOf(name);
  const sources=side?lanes[view].slice(row*4,row*4+4)
    :extract(name+'-walk',4,4).slice(view*8,view*8+8);
  const rise=side?[0,1,0,1]:name==='maelis'?[0,-1,0,1,0,0,0,1]:[0,-2,0,1];
  return sources.map((src,i)=>{
    const h=cfg.height+rise[i%rise.length];
    const scaled=scale(src,Math.round(h*src.width/src.height),h);
    // Convert the independent left drawing to the atlas builder's
    // forward coordinates. Only the steel needs a fixed-length pass.
    let pic=left?flip(scaled):scaled;
    if(name==='vael')pic=blade(pic,(side?laneGuards:guards)[view][i]);
    return {pic,px:pivots[i]};
  });
}
module.exports=steps;
