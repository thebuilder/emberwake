// Each armed fighter has two independent source drawings. Work in forward
// coordinates for stride synthesis and trails, then pack in screen orientation.
const {PNG,blank,scale}=require('./pixels.cjs');
const {registration,twoHand}=require('./two-hand.cjs');
const claymore=require('./claymore.cjs');
const extract=require('./extract.cjs');

function flip(pic){
  const dst=blank(pic.width,pic.height);
  for(let x=0;x<pic.width;x++)PNG.bitblt(pic,dst,x,0,1,pic.height,pic.width-x-1,0);
  return dst;
}

// Coordinates in the scaled left view, measured from the trailing edge.
// Four walk drawings and one sprint, then idle / thrust / low cut / slam pivots.
const left={
  vael:[], torvin:[], sirra:[],
  maelis:  [[31,36,30,36,31,35,27,36,37,33], [27,32,31,32]],
  gnasher: [[19,31,20,30,20,30,19,30,24,26], [21,21,21,21]],
  hollow:  [[29,36,26,36,30,36,26,36,35,31], [26,26,27,27]],
  warlord: [[57,49,56,48,54,48,49,48,56,46], [54,51,48,51]],
};

const grips=extract('left-grips',3,3);
function fit(pic,h){
  return scale(pic,Math.round(pic.width*h/pic.height),h);
}
function drawings(name,cfg,facesLeft){
  // Vael has a complete replacement set including hit reactions.
  const src=name==='vael'?[]:extract(name+(facesLeft?'-left':''));
  const k=cfg.height/(src[0]?.height||cfg.height);
  const pics=src.map(pic=>scale(pic,Math.round(pic.width*k)));
  twoHand(name,cfg,facesLeft,pics);
  if(name==='vael'){
    const view=facesLeft?pics.map(flip):pics;
    claymore(view,facesLeft);
    return view;
  }
  if(!facesLeft)return pics;
  const row=['torvin','sirra','maelis'].indexOf(name);
  if(row>=0){
    const heights=[[76,70,82],[78,80,85],[74,77,85]][row];
    (name==='maelis'?[20,21,13]:[20,21]).forEach((id,i)=>pics[id]=fit(grips[row*3+i],heights[i]));
  }
  if(name==='torvin')pics[16]=pics[15];
  if(name==='gnasher'){pics[10]=pics[24];pics[13]=pics[24];}
  if(name==='hollow'){pics[10]=pics[13];pics[24]=pics[0];}
  return pics.map(flip);
}

module.exports={drawings,left,flip,registration};
