const extract=require('./extract.cjs');
const {scale,blank,PNG}=require('./pixels.cjs');
const {stance}=require('./swings.cjs');

// Fighters drawn as complete studies at one scale: strikes, a walk, a run and
// falls, and a charge for those who dash. They face right and the game mirrors them. Timing and boxes come
// from the fighter named in `base`, and `grow` fits those boxes to the body.
// Tags left out of the list below are moves the fighter never makes.
//
// Poses: 100- strikes, 200- walk, 210- run, 220- charge and 300- falls. Falls
// start with hit, fold, launch, tumble, crash, elbow, flat and kneel. Steps
// are contact, lift, pass and swing on each foot.
const recruits={
  reedshot:{
    base:'hollow',height:76,walk:80,run:112,stride:56,
    reach:308,slump:309,
    // World pixels per source pixel in each study. The heads must match in size.
    scale:{strike:.362,walk:.475,run:.455,hit:.475},
    tags:{
      atk1:[[100,105],106,106,[107,100]],
      jump:[310],fall:[311],land:[312,100],held:[313],magic:[100,315],
      jatk:[310,106],dash:[106,106],
      // Reach for an arrow, nock it, then hold the full draw until it flies.
      charge:[[101,210],[102,190],[103,4000]],
      loose:[[104,420],[100,205]],
    },
    timed:['charge','loose'],
  },
  brack:{
    base:'torvin',height:90,grow:1.3,walk:84,run:132,stride:64,
    reach:313,slump:314,
    scale:{strike:.549,walk:.542,run:.549,dash:.5,hit:.549},
    tags:{
      atk1:[[100,101],102,103,[106,100]],
      atk3:[[101,104],105,105,106,100],
      jump:[315],fall:[315],land:[106,100],held:[300],magic:[107,107],
      charge:[101,101],
      jatk:[315,102],dash:[[220,221,222,223],103],
      // Seated, cantering, then the boar's crouch, lunge, impact and recovery.
      ride:[308,309,310,311,311,312],
    },
    // Hip and rein fist of the riding studies, before scaling.
    seats:{308:[78,100,158,67],309:[80,96,162,58],310:[50,125,138,100],311:[48,90,125,70],312:[63,98,132,71]},
  },
};
const GUARD=100;

const solid=(pic,x,y)=>pic.data[(y*pic.width+x)*4+3]>0;
// Mean column of the drawing between two heights, given as fractions.
function centre(pic,from,to){
  let sum=0,n=0;
  for(let y=Math.floor(pic.height*from);y<pic.height*to;y++)for(let x=0;x<pic.width;x++)
    if(solid(pic,x,y)){sum+=x;n++;}
  return sum/n;
}
function drawn(name){
  const {scale:sizes,seats={}}=recruits[name], views={};
  const study=(id,rows=2)=>extract(name+'-'+id,4,rows).map(src=>
    scale(src,Math.round(src.width*sizes[id]),Math.round(src.height*sizes[id])));
  study('strike').forEach((pic,i)=>{views[100+i]={pic,px:stance(pic)};});
  // Hold the head steady over the ground and let the legs swing beneath it.
  const pace=(id,start,flight)=>{
    const pics=study(id);
    const lead=pics.reduce((sum,pic)=>sum+centre(pic,0,.25)-stance(pic),0)/pics.length;
    pics.forEach((pic,i)=>{
      const px=Math.round(centre(pic,0,.25)-lead);
      if(flight&&i%4===0){
        // Keep the pivot on the road through the flight of a sprint.
        const up=blank(pic.width,pic.height+7);
        PNG.bitblt(pic,up,0,0,pic.width,pic.height,0,0);
        pic=up;
      }
      views[start+i]={pic,px};
    });
  };
  pace('walk',200);
  pace('run',210,true);
  if(sizes.dash)pace('dash',220,true);
  study('hit',4).forEach((pic,i)=>{
    const id=300+i, seat=seats[id]?.map(v=>Math.round(v*sizes.hit));
    const feet=[0,1].includes(i)||(name==='reedshot'&&[12,14,15].includes(i));
    views[id]={pic,px:feet?stance(pic):Math.round(centre(pic,0,1))};
    if(seat)Object.assign(views[id],{px:seat[0]+2,seat:seat.slice(0,2),rein:seat.slice(2)});
  });
  return {1:views};
}

function recruitTags(name,tags){
  const wanted=['idle','walk','run','sidestep','hurt','down','getup','death','brace',...Object.keys(recruits[name].tags)];
  if(recruits[name].tags.loose)tags.push({...tags.find(t=>t.name==='charge'),name:'loose'});
  return tags.filter(t=>wanted.includes(t.name));
}
// One entry per drawing, in the same form as strikes.cjs and reactions.cjs.
function perform(name,tag,frames){
  const {tags,timed=[],reach,slump}=recruits[name];
  const held=(pose,beat,duration)=>({pose,beat,duration});
  const time=i=>frames[Math.min(i,frames.length-1)].duration;
  if(tag==='idle')return Array(8).fill(held(GUARD,0,108));
  if(tag==='down')return [300,302,303,304,slump,306].map((pose,i)=>held(pose,Number(i===5),time(Number(i===5))));
  if(tag==='death')return [held(slump,1,100),held(reach,1,205),held(slump,1,105),held(306,1,160)];
  if(timed.includes(tag))return tags[tag].map(([pose,duration])=>held(pose,0,duration));
  if(tag==='ride')return tags.ride.map((pose,i)=>held(pose,[0,1,1,0,0,0][i],time(0)));
  const poses={hurt:[300,[301,GUARD]],getup:[[305,307],[301,GUARD]],brace:[[305,307],[301,GUARD]]}[tag]??tags[tag];
  return poses.flatMap((entry,beat)=>{
    const group=[].concat(entry), end=i=>Math.round(time(beat)*i/group.length);
    return group.map((pose,i)=>held(pose,beat,end(i+1)-end(i)));
  });
}
function cycle(views,tag){
  const ids={walk:[200,201,202,203,204,205,206,207],sidestep:[201,202,205,206],run:[210,211,212,213,214,215,216,217]}[tag];
  return ids.map(i=>views[1][i]);
}
module.exports={recruits,drawn,recruitTags,perform,cycle};
