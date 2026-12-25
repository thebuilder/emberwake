const extract=require('./extract.cjs');
const {scale,blank,PNG}=require('./pixels.cjs');
const {stance}=require('./swings.cjs');

// Fighters drawn as three complete 4x4 studies at one scale: strikes, steps
// and falls. They face right and the game mirrors them. Timing and boxes come
// from the fighter named in `base`, and `grow` fits those boxes to the body.
// Tags left out of the list below are moves the fighter never makes.
//
// Poses: 100-115 strikes, 200-207 walk, 208-215 run, 300-315 falls. Falls
// start with hit, fold, launch, tumble, crash, elbow, flat and kneel.
const recruits={
  reedshot:{
    base:'hollow',height:76,walk:80,run:112,stride:56,
    reach:308,slump:309,
    gait:[0,3,6,1,4,5,6,1],
    tags:{
      atk1:[[108,113],114,114,[115,108]],
      jump:[310],fall:[311],land:[312,108],held:[313],magic:[108,315],
      jatk:[310,114],dash:[314,314],
      // Reach for an arrow, nock it, then hold the full draw until it flies.
      charge:[[109,210],[110,190],[111,4000]],
      loose:[[112,420],[108,205]],
    },
    timed:['charge','loose'],
  },
  brack:{
    base:'torvin',height:90,grow:1.3,walk:84,run:132,stride:64,
    reach:313,slump:314,
    gait:[0,7,1,2,4,7,5,2],
    tags:{
      atk1:[[108,109],110,111,[114,108]],
      atk3:[[109,112],113,113,114,108],
      jump:[315],fall:[315],land:[114,108],held:[300],magic:[115,115],
      charge:[109,109],
      jatk:[315,110],dash:[[208,209,210,211],111],
      // Seated, cantering, then the boar's crouch, lunge, impact and recovery.
      ride:[308,309,310,311,311,312],
    },
    // Hip and rein fist of the riding studies, before scaling.
    seats:{308:[78,100,158,67],309:[80,96,162,58],310:[50,125,138,100],311:[48,90,125,70],312:[63,98,132,71]},
  },
};
const GUARD=108;

const solid=(pic,x,y)=>pic.data[(y*pic.width+x)*4+3]>0;
// Mean column of the drawing between two heights, given as fractions.
function centre(pic,from,to){
  let sum=0,n=0;
  for(let y=Math.floor(pic.height*from);y<pic.height*to;y++)for(let x=0;x<pic.width;x++)
    if(solid(pic,x,y)){sum+=x;n++;}
  return sum/n;
}
function drawn(name){
  const {height,seats={}}=recruits[name], views={};
  const [strikes,strides,falls]=['strike','run','hit'].map(id=>extract(name+'-'+id,4,4));
  const k=height/strides[0].height;
  const fit=pic=>scale(pic,Math.round(pic.width*k),Math.round(pic.height*k));
  strikes.forEach((src,i)=>{const pic=fit(src);views[100+i]={pic,px:stance(pic)};});
  // Hold the head steady over the ground and let the legs swing beneath it.
  for(const row of [0,8]){
    const pics=strides.slice(row,row+8).map(fit);
    const lead=pics.reduce((sum,pic)=>sum+centre(pic,0,.25)-stance(pic),0)/8;
    pics.forEach((pic,i)=>{
      const px=Math.round(centre(pic,0,.25)-lead);
      if(row&&i%4===0){
        // Keep the pivot on the road through the flight of a sprint.
        const up=blank(pic.width,pic.height+7);
        PNG.bitblt(pic,up,0,0,pic.width,pic.height,0,0);
        pic=up;
      }
      views[200+row+i]={pic,px};
    });
  }
  falls.forEach((src,i)=>{
    const pic=fit(src), id=300+i, seat=seats[id]?.map(v=>Math.round(v*k));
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
// `gait` orders the walk studies as contact, lift, close and pass on each foot.
function cycle(name,views,tag){
  const {gait}=recruits[name];
  const ids={walk:gait,sidestep:[2,3,6,7].map(i=>gait[i]),run:[8,9,10,11,12,13,14,15]}[tag];
  return ids.map(i=>views[1][200+i]);
}
module.exports={recruits,drawn,recruitTags,perform,cycle};
