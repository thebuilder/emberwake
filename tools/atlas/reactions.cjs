const extract=require('./extract.cjs');
const {scale}=require('./pixels.cjs');
const {flip}=require('./views.cjs');
const {blade}=require('./claymore.cjs');

// Hit, fold, launch, tumble, ground impact, elbow, flat, kneel, reach, slump.
// Size the upright studies by height and the foreshortened falls by width
// (negative). Register to the hip so the head and boots can swing freely.
const fit={
  vael:    [80,68,-94,-102,-89,-87,-103,52,-92,-101],
  torvin:  [69,61,-76,-80,-75,-80,-85,50,-81,-85],
  sirra:   [80,68,-92,-96,-85,-87,-99,52,-90,-98],
  maelis:  [77,63,-87,-93,-80,-83,-96,48,-86,-94],
  gnasher: [60,49,-69,-73,-62,-65,-74,43,-69,-73],
  hollow:  [77,63,-81,-86,-74,-78,-90,51,-82,-89],
  ironjaw: [92,76,-96,-99,-85,-100,-105,68,-102,-105],
  warlord: [103,86,-117,-118,-113,-118,-129,66,-120,-128],
};
const pivots={
  vael:    [44,32,46,54,48,41,52,31,44,51],
  torvin:  [42,24,40,44,39,39,43,29,39,43],
  sirra:   [42,26,47,51,46,40,51,27,45,50],
  maelis:  [41,29,45,50,44,40,48,34,41,48],
  gnasher: [40,30,36,39,34,32,38,27,35,38],
  hollow:  [34,20,40,44,38,36,45,22,38,44],
  ironjaw: [47,28,47,50,46,48,51,35,47,51],
  warlord: [64,48,61,64,59,58,66,47,58,65],
};
// Sword guard center in the scaled drawing, followed by blade angle.
const guards=[
  [[55,32,-27],[44,38,-22],[49,31,-19],[54,25,-36],[41,41,-38],[36,36,0],[51,15,0],[43,47,0],[39,51,0],[51,26,0]],
  [[55,32,-25],[43,39,-20,-19],[48,32,-19],[54,24,-33],[41,41,-38],[36,37,0],[51,16,0],[43,47,0],[41,49,0],[51,21,0]],
];
const collapse=['heroes','foes'].map(group=>extract(group+'-collapse',4,4));

// Two studies close the fist but omit the weapon. Finish the grip outward
// from the knuckles in sprite pixels, before baking the shadow.
const gold=[0x1d0e17,0xffde74,0xc17b25,0x793919,0x309bbe,0x6ffaff,0x1471aa,0xffffff];
const wood=[0x1d0e17,0xce7e40,0x884022,0x51241d,0x665260,0xc5ac94,0x392631,0xffe6b5];
function grip(pic,x,y,palette,rows){
  rows.forEach((row,v)=>[...row].forEach((value,u)=>{
    if(value!==' ')pic.data.writeUInt32BE(palette[Number(value)]*256+255,4*((y+v)*pic.width+x+u));
  }));
}
const wand=[
  '00000',
  '1111100000',
  '322221111100000',
  '033332222211111000000',
  ' 000003333222220111110',
  '      00003333012444420',
  '           0000147555420',
  '               145554420',
  '               024444620',
  '                0266630',
  '                 03330',
  '                  000',
];
const club=[
  '           0',
  '000       0500000  0',
  '111000000054111110050',
  '221111111211222221540',
  '3322222212222222222210',
  '0003333222542222452220',
  '   0000333633333643320',
  '       00333333333330',
  '         00460006400',
  '           00   0',
];

function reactions(name,views){
  const cells=extract(name+'-hit',4,4);
  const row=Object.keys(fit).indexOf(name);
  for(const side of [0,1]){
    const view=views[side?-1:1];
    const start=row%4*4+side*2;
    const poses=cells.slice(side*8,side*8+8).concat(collapse[row>>2].slice(start,start+2));
    poses.forEach((src,i)=>{
      const size=fit[name][i];
      let pic=size<0?scale(src,-size):scale(src,Math.round(size*src.width/src.height),size);
      if(side)pic=flip(pic);
      if(name==='vael')pic=blade(pic,guards[side][i]);
      if(name==='maelis'&&i===1)grip(pic,side?38:39,26,gold,wand);
      if(name==='gnasher'&&i===3)grip(pic,side?45:44,19,wood,club);
      view[50+i]={pic,px:pivots[name][i]};
    });
  }
}

// Additional non-attacking tags inherit slices from a matching source tag.
// Knockdown frames are selected by vertical motion, independently of time.
function reactionTags(name,tags){
  const alias=(name,base)=>tags.push({...tags.find(t=>t.name===base),name});
  alias('brace','getup');
  alias('death','down');
  if(name==='warlord')alias('slam','getup');
}
function reaction(tag,frames){
  const held=(pose,beat,duration)=>({pose,beat,duration});
  switch(tag){
    case 'hurt':
      return [held(50,0,frames[0].duration),...split(1,51,37)];
    case 'getup':
      return [...split(0,55,57),...split(1,51,37)];
    case 'down':
      return [50,52,53,54,59,56].map((pose,i)=>held(pose,i===5?1:0,frames[i===5?1:0].duration));
    case 'death':
      return [held(59,1,100),held(58,1,205),held(59,1,105),held(56,1,160)];
    case 'slam':
      return [held(63,0,75),held(63,0,390),held(47,0,270),held(45,1,240),held(44,1,120)];
  }
  function split(beat,a,b){
    const time=frames[beat].duration, first=Math.round(time*.55);
    return [held(a,beat,first),held(b,beat,time-first)];
  }
}
module.exports={reactions,reactionTags,reaction};
