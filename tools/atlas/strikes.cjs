const extract=require('./extract.cjs');
const {scale}=require('./pixels.cjs');
const {flip}=require('./views.cjs');
const {blade}=require('./claymore.cjs');
const {strides}=require('./swings.cjs');

// Sheet cells 0..7 become poses 30..37. Each row gives the fitted height
// and the right/left origins measured from the trailing side of the art.
// Register to the planted boot, letting the front foot advance on contact.
// Omit the reversed/double spearheads, missing club and crossed axe grip.
const fit={
  vael:    [[91,35,36],[74,36,39],[65,43,47],[66,37,37],null,null,[61,37,37],[69,37,39]],
  torvin:  [[70,35,32],[66,34,35],[59,36,37],[59,31,31],[93,45,43],[81,33,34],[56,32,31],[64,33,33]],
  sirra:   [[78,34,35],[78,32,34],[67,33,35],[65,33,34],null,null,[60,35,35],[74,34,35]],
  maelis:  [[76,34,33],[74,30,31],[68,32,33],[63,32,33],[94,36,39],[78,35,35],[59,30,29],[68,35,36]],
  gnasher: [[55,29,25],null,[50,24,24],[47,24,22],[73,26,25],[71,24,24],[43,24,24],[51,24,24]],
  hollow:  [[75,29,26],[72,27,27],[63,28,28],[60,26,26],null,null,[54,27,27],[71,26,26]],
  ironjaw: [[90,39,40],[89,40,41],[82,41,42],[80,41,41],[106,47,43],[114,42,41],[84,42,43],[80,41,41]],
  warlord: [null,[100,54,51],[84,47,46],[80,46,43],[119,65,62],[104,55,56],[82,42,42],[91,53,55]],
};
const guards=[
  [24,18,-23],[58,23,19],[85,22,0],[54,45,21,19],
  null,null,[61,47,13],[59,31,-28],
  [23,17,-23],[68,26,14],[91,22,0],[58,46,21,19],
  null,null,[59,47,13],[62,31,-32],
];
const ankles=[81,95,115,96,null,null,103,89];

function strikes(name){
  const views={1:{},'-1':{}};
  extract(name+'-strike',4,4).forEach((src,i)=>{
    const cell=i%8,left=i>=8, spec=fit[name][cell];
    if(!spec)return;
    const [h,rightX,leftX]=spec;
    let pic=scale(src,Math.round(h*src.width/src.height),h);
    if(left)pic=flip(pic);
    const px=left?leftX:rightX;
    if(name==='vael')pic=blade(pic,guards[i]);
    views[left?-1:1][30+cell]={pic,px,ankle:name==='sirra'?ankles[cell]:undefined};
  });
  return views;
}

// One entry per original combat beat. Within a beat, drawings share the
// same gameplay slices. Negative poses use the opposite profile.
// Poses 70..77 come from swings.cjs. Contact beats use level or rising
// drawings, so a hit lands on the foe instead of in the ground. Only the two
// charged slams that shake the ground still end low.
const moves={
  vael:{
    atk1:[[37,70],71,[32,72],[37,24]],
    atk2:[[37,31],71,[72,73],[37,24]],
    atk3:[[10,30,73],71,32,[72,31,37],[37,24]],
    heavy:[32,71,-32,-71,32,[72,37,24]],
  },
  torvin:{
    atk1:[[31,70],71,72,[37,24]],
    atk2:[70,71,[72,73],[37,24]],
    atk3:[[30,34,73],71,72,[32,37],24],
    heavy:[[30,34,35],36,33,[37,24]],
  },
  maelis:{
    atk1:[[30,70],71,72,[37,0]],
    atk2:[70,71,[72,73],[37,0]],
    atk3:[[10,34,35],71,32,[31,37],0],
    heavy:[[10,34,35],71,[32,31],[37,0]],
  },
  gnasher:{
    atk1:[[30,70],71,72,[37,0]],
    atk2:[[74,75],76,[76,72],[77,0]],
    atk3:[[30,34,35],71,72,[77,37],24],
    heavy:[[30,34,35],72,[77,37],24],
  },
  ironjaw:{
    atk1:[[30,70],71,72,[37,30,0]],
    atk2:[[37,74],75,76,[77,30,0]],
    atk3:[[30,34,74],75,76,[77,37],[30,0]],
    heavy:[[30,34,35],36,36,[37,30,0]],
  },
  warlord:{
    atk1:[[37,34,70],71,72,[31,37,24]],
    atk2:[[37,70],71,[72,73],[31,37,24]],
    atk3:[[70,34,73],71,72,[32,35,37],24],
    heavy:[32,71,-32,-71,32,[72,37,24]],
  },
};
for(const name of ['sirra','hollow']){
  moves[name]={
    atk1:[[37,30,70],32,72,[37,30,24]],
    atk2:[[37,70],71,73,[72,30,24]],
    atk3:[[30,70,name==='sirra'?73:31],71,32,[72,31,37],[30,24]],
    heavy:[32,72,-32,-72,32,[71,37,24]],
  };
}

function attack(name,tag,frames){
  let poses=moves[name][tag];
  if(name!=='ironjaw'){
    if(tag==='jatk')poses=name==='warlord'?[60,[61,62,41]]:[40,[41,name==='gnasher'?76:75]];
    // The downward drawings belong to the plunge alone.
    if(tag==='plunge')poses=[[41,42,43]];
    if(tag==='jkick'&&!['warlord','hollow'].includes(name))poses=[44,[45,46,45,47]];
  }
  if(tag==='back')poses=[37,-71,[-72,-32],[-37,37,24]];
  // Four strides, then the strike. The game picks a stride by distance.
  if(tag==='dash'&&strides.includes(name))poses=[[74,75,76,77],name==='maelis'?71:72];
  if(!poses)return;
  if(poses.length!==frames.length)throw Error(name+' '+tag+' beat count');
  return poses.flatMap((entry,beat)=>{
    const group=[].concat(entry);
    const end=i=>Math.round(frames[beat].duration*i/group.length);
    return group.map((pose,i)=>({pose,beat,duration:end(i+1)-end(i)}));
  });
}
module.exports={strikes,attack};
