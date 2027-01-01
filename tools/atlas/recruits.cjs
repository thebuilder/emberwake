const extract=require('./extract.cjs');
const {scale,blank,PNG}=require('./pixels.cjs');
const {stance}=require('./swings.cjs');

// Fighters drawn as complete studies at one scale: strikes, a walk, a run and
// falls, and a charge for those who dash. They face right and the game mirrors them. Timing and boxes come
// from the fighter named in `base`, and `grow` fits those boxes to the body.
// Tags left out of the list below are moves the fighter never makes.
// `blows` replaces a borrowed hit box with one that runs out to the end of the
// drawn weapon, given as [near edge, top, height], except in the `raised` pose,
// whose weapon is overhead. `pivots` marks the column
// between the feet, in source pixels, where a weapon also touches the ground.
//
// Poses: 100- strikes, 200- walk, 210- run, 220- charge and 300- falls. Falls
// start with hit, fold, launch, tumble, crash, elbow, flat and kneel. Steps
// are contact, lift, pass and swing on each foot. A negative pose is mirrored.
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
  bulwark:{
    base:'ironjaw',height:78,grow:.86,walk:92,run:124,stride:56,
    // He sinks onto his elbow: the reaching study has the mace in his shield hand.
    reach:305,slump:309,
    scale:{strike:.368,walk:.343,run:.365,open:.352,hit:.56},
    pivots:{106:74,107:77,301:65,312:66},
    blows:{atk1:[14,-64,38],dash:[14,-76,56],jatk:[14,-64,38]},
    tags:{
      atk1:[[100,101],102,103,[106,100]],
      dash:[105,105],charge:[107,107],magic:[101,107],
      jump:[310],fall:[311],land:[312,100],held:[313],jatk:[310,102],
      // The shield hangs at his side for a while once it is beaten down, so he
      // leaves a stagger with it low.
      hurt:[300,[301,230]],open:[230],openwalk:[],
    },
  },
  grell:{
    base:'ironjaw',height:116,grow:1.3,walk:138,run:188,stride:92,
    reach:308,slump:309,
    scale:{strike:.5,walk:.5,run:.49,hit:.7},
    pivots:{105:110,106:112,107:159,300:72,301:68,312:70,315:113},
    blows:{atk1:[24,-92,60],atk3:[24,-60,60],dash:[24,-92,70],jatk:[24,-92,60]},
    tags:{
      atk1:[[100,101],102,103,100],
      // Four frames overhead, then the hammer lands on the fifth.
      atk3:[[104,104,104,104],105,105,[105,106],100],
      charge:[104,104],magic:[100,107],dash:[314,102],
      jump:[310],fall:[311],land:[312,100],held:[313],jatk:[310,102],
    },
  },
  priest:{
    base:'maelis',height:77,walk:84,run:116,stride:56,
    reach:308,slump:309,
    scale:{strike:.31,walk:.31,run:.32,hit:.5},
    pivots:{312:61},
    blows:{atk1:[12,-60,36],dash:[12,-60,36],jatk:[12,-60,36]},
    tags:{
      atk1:[[100,101],102,103,[106,100]],
      // The chant sways between two drawings until it is done or broken.
      charge:[[104,420],[105,420]],magic:[105,107],dash:[314,102],
      jump:[310],fall:[311],land:[312,100],held:[313],jatk:[310,102],
    },
    timed:['charge'],
  },
  oathbound:{
    base:'warlord',height:104,walk:132,run:172,stride:92,
    reach:308,slump:309,
    scale:{strike:.435,walk:.435,run:.435,dash:.445,hit:.64},
    pivots:{107:100,301:67},
    blows:{atk1:[28,-84,54],atk2:[20,-90,60],atk3:[28,-84,60],dash:[28,-84,40]},raised:104,
    // The second flight was drawn with both soles on the road.
    reuse:{214:210},
    tags:{
      atk1:[[106,101],102,103,[106,100]],
      atk2:[[106,101],102,[103,104],[106,100]],
      atk3:[[101,105],102,103,[103,106],100],
      heavy:[103,102,-103,-102,103,[102,106,100]],
      dash:[[220,221,222,223],103],
      charge:[105,105],brace:[312,312],
      // The leap: axe overhead, swept down, then buried in the ground.
      jump:[310],fall:[311],jatk:[314,[314,315,315]],
      slam:[[107,465],[106,390],[100,240]],
      land:[312,100],held:[313],magic:[106,105],
    },
    timed:['slam'],
  },
  cindral:{
    base:'maelis',height:88,grow:1.12,walk:84,run:128,stride:60,
    reach:308,slump:309,
    scale:{strike:.34,walk:.325,run:.345,hit:.53},
    blows:{atk1:[14,-68,40],atk2:[14,-78,50],atk3:[14,-68,44],dash:[14,-68,40],jatk:[14,-68,40]},raised:104,
    tags:{
      atk1:[[100,101],102,103,[106,100]],
      atk2:[106,102,104,[104,100]],
      atk3:[[105,101],102,103,[103,106],100],
      charge:[105,105],magic:[105,107],dash:[314,102],
      jump:[310],fall:[311],land:[312,100],held:[313],jatk:[310,102],
    },
  },
  mirejack:{
    base:'gnasher',height:54,walk:92,run:128,stride:60,
    reach:308,slump:309,
    scale:{strike:.25,walk:.25,run:.25,hit:.338},
    pivots:{107:130},
    blows:{atk1:[8,-52,38],dash:[8,-52,38],jatk:[6,-58,50]},
    tags:{
      atk1:[[100,101],102,103,[106,100]],
      // The crouch before his leap, the leap itself, and down on all fours.
      charge:[104,104],jatk:[105,105],land:[107,100],
      dash:[314,102],jump:[310],fall:[311],held:[313],magic:[104,107],
    },
  },
  drowned:{
    base:'ironjaw',height:86,grow:.92,walk:70,run:104,stride:52,
    reach:308,slump:309,
    scale:{strike:.28,walk:.28,run:.28,hit:.378},
    pivots:{105:97,107:75,312:80,315:94},
    blows:{atk1:[14,-66,44],atk3:[14,-60,60],dash:[14,-66,44],jatk:[14,-66,44]},raised:104,
    tags:{
      atk1:[[100,101],102,103,[106,100]],
      atk3:[[104,104,104,104],105,105,[105,106],100],
      charge:[104,104],magic:[107,107],dash:[314,102],
      jump:[310],fall:[311],land:[312,100],held:[313],jatk:[310,102],
    },
  },
  slagling:{
    base:'gnasher',height:52,walk:64,run:92,stride:46,
    reach:308,slump:309,
    scale:{strike:.21,walk:.21,run:.21,hit:.294},
    blows:{atk1:[6,-42,34],dash:[6,-42,34],jatk:[6,-42,34]},
    tags:{
      atk1:[[100,101],102,103,[106,100]],
      // Clutching his belly, then swollen with it, faster and faster.
      charge:[[104,300],[105,130],[104,130],[105,90],[104,90],[105,2000]],
      dash:[314,102],jump:[310],fall:[311],land:[312,100],held:[313],jatk:[310,102],magic:[107,107],
    },
    timed:['charge'],
  },
  stoker:{
    base:'ironjaw',height:82,grow:.9,walk:116,run:140,stride:68,
    reach:308,slump:309,
    scale:{strike:.345,walk:.304,run:.314,hit:.448},
    pivots:{104:209,107:60,312:73},
    blows:{atk1:[14,-62,42],dash:[14,-62,42],jatk:[14,-62,42]},
    tags:{
      atk1:[[100,101],102,103,[106,100]],
      charge:[104,104],loose:[[105,380],[106,130],[100,120]],magic:[107,107],
      dash:[314,102],jump:[310],fall:[311],land:[312,100],held:[313],jatk:[310,102],
    },
    timed:['loose'],
  },
  cinderguard:{
    base:'ironjaw',height:88,grow:.9,walk:86,run:124,stride:60,
    reach:308,slump:309,
    scale:{strike:.285,walk:.285,run:.285,hit:.4},
    pivots:{312:85,315:103},
    blows:{atk1:[14,-68,44],dash:[14,-64,46],jatk:[14,-68,44]},
    tags:{
      atk1:[[100,101],102,103,[106,100]],
      // Halberd low and body coiled, then one long lunge.
      charge:[104,104],dash:[105,105],magic:[107,107],
      jump:[310],fall:[311],land:[312,100],held:[313],jatk:[310,102],
    },
  },
  shade:{
    base:'gnasher',height:74,grow:1.25,walk:86,run:128,stride:60,
    reach:308,slump:309,
    scale:{strike:.245,walk:.245,run:.245,hit:.392},
    pivots:{104:87,105:137,312:73},
    blows:{atk1:[10,-58,42],atk2:[10,-58,42],dash:[10,-58,42],jatk:[10,-58,42]},raised:107,
    tags:{
      atk1:[[100,101],102,103,[106,100]],
      atk2:[107,102,103,[106,100]],
      // Down into the ash, and up out of it.
      magic:[104,104],land:[105,[105,107]],charge:[104,104],
      dash:[314,102],jump:[310],fall:[311],held:[313],jatk:[310,102],
    },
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
  const {scale:sizes,seats={},pivots={}}=recruits[name], views={};
  const feet=(id,pic,size)=>pivots[id]?Math.round(pivots[id]*size):stance(pic);
  const study=(id,rows=2)=>extract(name+'-'+id,4,rows).map(src=>
    scale(src,Math.round(src.width*sizes[id]),Math.round(src.height*sizes[id])));
  study('strike').forEach((pic,i)=>{views[100+i]={pic,px:feet(100+i,pic,sizes.strike)};});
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
  if(sizes.open)pace('open',230);
  study('hit',4).forEach((pic,i)=>{
    const id=300+i, seat=seats[id]?.map(v=>Math.round(v*sizes.hit));
    // Brack rides in the last figures and Mordrake leaps in his last two.
    const standing={brack:[0,1],oathbound:[0,1,12]}[name]??[0,1,12,14,15];
    views[id]={pic,px:standing.includes(i)?feet(id,pic,sizes.hit):Math.round(centre(pic,0,1))};
    if(seat)Object.assign(views[id],{px:seat[0]+2,seat:seat.slice(0,2),rein:seat.slice(2)});
  });
  for(const [id,other] of Object.entries(recruits[name].reuse??{}))views[id]=views[other];
  return {1:views,[-1]:views};
}

function recruitTags(name,tags){
  const wanted=['idle','walk','run','sidestep','hurt','down','getup','death','brace',...Object.keys(recruits[name].tags)];
  const like={loose:'charge',slam:'getup',open:'idle',openwalk:'walk'};
  for(const [name,source] of Object.entries(like))
    if(wanted.includes(name))tags.push({...tags.find(t=>t.name===source),name});
  return tags.filter(t=>wanted.includes(t.name));
}
// One entry per drawing, in the same form as strikes.cjs and reactions.cjs.
function perform(name,tag,frames){
  const {tags,timed=[],reach,slump}=recruits[name];
  const held=(pose,beat,duration)=>({pose,beat,duration});
  const time=i=>frames[Math.min(i,frames.length-1)].duration;
  if(tag==='idle'||tag==='open')return Array(8).fill(held(tag==='open'?tags.open[0]:GUARD,0,108));
  if(tag==='down')return [300,302,303,304,slump,306].map((pose,i)=>held(pose,Number(i===5),time(Number(i===5))));
  if(tag==='death')return [held(slump,1,100),held(reach,1,205),held(slump,1,105),held(306,1,160)];
  if(timed.includes(tag))return tags[tag].map(([pose,duration])=>held(pose,0,duration));
  if(tag==='ride')return tags.ride.map((pose,i)=>held(pose,[0,1,1,0,0,0][i],time(0)));
  const poses=tags[tag]??{hurt:[300,[301,GUARD]],getup:[[305,307],[301,GUARD]],brace:[[305,307],[301,GUARD]]}[tag];
  return poses.flatMap((entry,beat)=>{
    const group=[].concat(entry), end=i=>Math.round(time(beat)*i/group.length);
    return group.map((pose,i)=>held(pose,beat,end(i+1)-end(i)));
  });
}
function cycle(views,tag){
  const ids={walk:[200,201,202,203,204,205,206,207],sidestep:[201,202,205,206],run:[210,211,212,213,214,215,216,217],openwalk:[230,231,232,233,234,235,236,237]}[tag];
  return ids.map(i=>views[1][i]);
}
module.exports={recruits,drawn,recruitTags,perform,cycle};
