const extract=require('./extract.cjs');
const {scale,blank,PNG}=require('./pixels.cjs');
const {flip}=require('./views.cjs');
const {blade}=require('./claymore.cjs');

// Measured from the trailing edge after scaling. Centre on the body,
// independent of the reach of a weapon or the sweep of a cloak.
// Each row covers contact, load, pass and push on alternating feet.
const walk={
  gnasher:[[23,18,16,20,22,16,15,23],[24,22,21,24,25,22,22,25]],
  hollow: [[24,21,21,23,22,24,21,23],[25,22,22,21,23,24,22,21]],
  ironjaw:[[32,31,25,29,34,32,25,34],[34,29,25,34,34,30,26,33]],
  warlord:[[56,50,45,51,56,50,49,53],[51,47,42,50,54,49,46,49]],
  vael:  [[35,30,30,30,35,30,30,29],[34,28,24,28,36,29,24,27]],
  torvin:[[30,29,28,29,30,28,28,29],[30,29,29,31,32,32,32,32]],
  sirra: [[33,32,33,33,33,34,35,35],[32,32,33,38,35,33,35,36]],
  maelis:[[34,31,29,39,34,31,30,33],[36,32,31,40,42,33,33,35]],
};
// Sprint columns are flight, landing, passing and toe-off. Align the
// weight-bearing foot to the road and keep the weapon steady through flight.
const run={
  gnasher:[[23,15,14,21,23,15,13,20],[25,23,22,25,26,24,22,26]],
  hollow: [[43,37,29,25,42,38,22,25],[44,37,29,25,43,38,20,24]],
  ironjaw:[[41,24,19,29,42,25,19,29],[41,23,19,29,42,25,19,29]],
  warlord:[[59,45,34,41,61,46,37,35],[59,39,33,41,61,44,36,34]],
  vael:  [[39,26,21,32,40,26,22,32],[41,29,22,32,41,27,22,33]],
  torvin:[[33,28,25,28,33,25,26,28],[38,31,31,35,38,30,32,35]],
  sirra: [[39,32,34,33,37,32,34,33],[46,33,36,35,45,31,36,37]],
  maelis:[[36,35,34,35,36,33,34,36],[44,34,35,37,40,34,35,37]],
};
const runGuards=[
  [[48,28,-16],[35,28,-15],[29,29,-16],[41,28,-16],
   [49,28,-16],[36,28,-15],[30,29,-15],[40,29,-16]],
  [[56,24,-35,-25],[45,25,-36,-25],[37,26,-36,-25],[47,25,-36,-25],
   [56,24,-35,-25],[43,24,-35,-25],[37,25,-35,-25],[48,25,-35,-25]],
];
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
  const side=tag==='sidestep', sprint=tag==='run';
  // For lane changes use the compact weight-transfer and passing poses
  // from both halves of an enemy's walk. Each one is a complete drawing.
  if(side&&!depth[name]){
    const poses=steps(name,cfg,left,'walk');
    return [1,2,5,6].map(i=>poses[i]);
  }
  const pivots=(side?depth:sprint?run:walk)[name][view];
  const row=Object.keys(depth).indexOf(name);
  const sources=side?lanes[view].slice(row*4,row*4+4)
    :extract(name+(name==='hollow'?'-grip-':'-')+tag,4,4).slice(view*8,view*8+8);
  // The last spear study is airborne. Use the planted toe-off on both
  // walk half-cycles so the skeleton stays in contact with the road.
  if(name==='hollow'&&!sprint)sources[7]=sources[3];
  const rise=sprint?[-12,-8,-6,-5]:side?[0,1,0,1]:name==='maelis'?[0,-1,0,1,0,0,0,1]:[0,-2,0,1];
  return sources.map((src,i)=>{
    const h=cfg.height+rise[i%rise.length];
    const scaled=scale(src,Math.round(h*src.width/src.height),h);
    // Convert the independent left drawing to the atlas builder's
    // forward coordinates. Only the steel needs a fixed-length pass.
    let pic=left?flip(scaled):scaled;
    if(name==='vael')pic=blade(pic,(side?laneGuards:sprint?runGuards:guards)[view][i]);
    if(sprint&&i%4===0){
      // Keep the pivot on the road so flight never raises the hit boxes.
      const airborne=blank(pic.width,pic.height+9);
      PNG.bitblt(pic,airborne,0,0,pic.width,pic.height,0,0);
      pic=airborne;
    }
    return {pic,px:pivots[i]};
  });
}
module.exports=steps;
