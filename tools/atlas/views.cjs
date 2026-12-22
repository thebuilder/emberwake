// Each armed fighter has two independent source drawings. Work in forward
// coordinates for stride synthesis and trails, then pack in screen orientation.
const {PNG,blank,scale}=require('./pixels.cjs');
const extract=require('./extract.cjs');

function flip(pic){
  const dst=blank(pic.width,pic.height);
  for(let x=0;x<pic.width;x++)PNG.bitblt(pic,dst,x,0,1,pic.height,pic.width-x-1,0);
  return dst;
}

// Coordinates in the scaled left view, measured from the trailing edge.
// Four walk drawings and one sprint, then idle / thrust / low cut / slam pivots.
const left={
  vael:    [[29,38,30,38,31,37,27,38,37,36], [29,32,29,30]],
  torvin:  [[28,39,26,38,29,38,26,39,32,36], [29,28,30,29]],
  sirra:   [[28,38,27,38,29,38,25,38,36,32], [30,27,29,29]],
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
  const src=extract(name+(facesLeft?'-left':''));
  const k=cfg.height/src[0].height;
  const pics=src.map(pic=>scale(pic,Math.round(pic.width*k)));
  if(!facesLeft)return pics;
  // Alternate grips for poses where the near arm must be free.
  if(name==='vael'){
    const fixes=extract('vael-grips',3,3);
    const ids=[13,15,16,17,20,21,24,11,18];
    const heights=[86,76,58,25,73,82,80,74,57];
    fixes.forEach((pic,i)=>pics[ids[i]]=fit(pic,heights[i]));
    pics[9]=pics[18];
  }
  const row=['torvin','sirra','maelis'].indexOf(name);
  if(row>=0){
    const heights=[[76,70,82],[78,80,85],[74,77,85]][row];
    [20,21,13].forEach((id,i)=>pics[id]=fit(grips[row*3+i],heights[i]));
  }
  if(name==='torvin')pics[16]=pics[15];
  if(name==='gnasher'){pics[10]=pics[24];pics[13]=pics[24];}
  if(name==='hollow'){pics[10]=pics[13];pics[24]=pics[0];}
  return pics.map(flip);
}

module.exports={drawings,left,flip};
