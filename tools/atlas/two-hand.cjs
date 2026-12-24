// The melee sheets have two rows per facing. The waist and stance are
// registered independently of the weapon so a longer blade cannot drag
// the fighter across the floor. All x coordinates start at the rear edge.
const extract=require('./extract.cjs');
const {scale}=require('./pixels.cjs');

const weapons={
  vael:{
    source:'vael-claymore', row:0,
    right:{dash:49,pivots:[33,48,38,34],windup:37,high:37},
    left: {dash:41,pivots:[31,52,36,39],windup:37,high:35},
    // Anchor to the body when the blade extends beyond the source frame.
    reactions:[
      {7:40,8:31,9:43,15:41,16:52,17:52,20:39,21:51},
      {7:42,8:31,9:43,15:42,16:53,17:51,20:42,21:27},
    ],
    heights:[80,80,74,70,71],
  },
  torvin:{
    source:'torvin-axe',row:1,
    right:{dash:40,pivots:[32,33,32,31],windup:38,high:34},
    left: {dash:39,pivots:[32,39,33,34],windup:37,high:33},
    heights:[69,69,65,61,62],
  },
  sirra:{
    source:'sirra-pike',row:2,
    right:{dash:53,pivots:[34,31,34,36],windup:42,high:41},
    left: {dash:46,pivots:[34,47,38,37],windup:41,high:41},
    heights:[80,80,71,69,69],
  }
};

const guards=extract('left-guard',4,3);
const thrusts=extract('forward-grip',4,3);
const airborne=extract('left-air',3,2);
const reactions=extract('vael-special',4,4);
const fit=(pic,h)=>scale(pic,Math.round(pic.width*h/pic.height),h);

function twoHand(name,cfg,left,pics){
  const spec=weapons[name];
  if(!spec)return;
  const src=extract(spec.source,5,4).slice(left?10:0);
  const k=cfg.height/src[0].height;
  const [idle,step,run,jump,land,windup,strike,cut,high,slam]=
    src.slice(0,10).map(p=>scale(p,Math.round(p.width*k)));
  Object.assign(pics,{0:idle,1:step,5:run,7:jump,9:land,10:windup,11:strike,12:cut,13:high,14:slam});
  if(left){
    const row=spec.row*4;
    [0,1,5,11,14].forEach((id,i)=>{
      const pic=i===3?thrusts[row+3]:guards[row+Math.min(i,3)];
      pics[id]=fit(pic,spec.heights[i]);
    });
  }
  pics[22]=pics[5]; pics[24]=pics[0];
  if(name==='vael'){
    const heights=[64,74,82,66,71,53,23,56];
    [8,20,21,19,15,16,17,18].forEach((id,i)=>{
      pics[id]=fit(reactions[(left?8:0)+i],heights[i]);
    });
  }
  if(left){
    pics[8]=fit(airborne[spec.row],[83,73,62][spec.row]);
    if(name==='vael'){
      pics[20]=fit(airborne[3],74);
      pics[21]=fit(airborne[4],82);
    }
  }
}
function registration(name,facesLeft) {
  const view=weapons[name]?.[facesLeft?'left':'right'];
  if(!view)return;
  const {dash,pivots:[idle,strike,cut,slam],windup,high}=view;
  return {anchors:{
    ...weapons[name].reactions?.[Number(facesLeft)],
    0:idle,10:windup,11:strike,12:cut,13:high,14:slam,22:dash,24:idle,
  }};
}
module.exports={registration,twoHand};
