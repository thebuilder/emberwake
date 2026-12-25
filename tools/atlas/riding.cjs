const {read, key, crop, scale, blank, tan, PNG} = require('./pixels.cjs');

const extract=require('./extract.cjs');
const {flip}=require('./views.cjs');
const stow=require('./scabbard.cjs');
const claymoreSheet=key(read(__dirname+'/source/vael-riding.png'));
const leftSheet=key(read(__dirname+'/source/riders-left.png'));
const newSheet=key(read(__dirname+'/source/riders-new.png'));
const riders = key(read(__dirname+'/source/riders.png'));
// Each row has a constant scale and three drawings: seated, cantering, braced.
// Coordinates are hip, rein hand and stirrup in the artist's sheet.
const poses = {
  vael: [.163, [
    [236,317,296,262,299,470],
    [729,317,792,269,787,470],
    [1233,317,1334,277,1294,470],
  ]],
  torvin: [.155, [
    [224,808,408,720,290,957],
    [718,808,926,723,780,957],
    [1218,808,1471,746,1275,957],
  ]],
  maelis: [.266, [
    [148,827,246,787,181,924],
    [461,827,568,787,490,924],
    [787,835,913,808,810,924],
  ]],
  sirra: [.265, [
    [149,1152,230,1121,177,1248],
    [456,1152,543,1121,478,1248],
    [779,1154,867,1137,794,1248],
  ]],
  gnasher: [.213, [
    [124,1457,232,1426,166,1555],
    [445,1457,565,1432,485,1555],
    [763,1461,912,1452,805,1555],
  ]],
};

// The opposite profile puts the rein fist in front of the torso and
// carries the weapon in the far hand. Columns have independent crop bounds.
const leftPoses={
  vael:[.163,[
    [1303,824,1220,764,1225,978],
    [794,824,716,768,741,978],
    [283,824,200,776,241,978],
  ]],
  torvin:[.242,[
    [162,509,128,473,118,601],
    [459,509,425,474,437,601],
    [768,509,739,483,770,601],
  ]],
  maelis:[.263,[
    [149,817,115,770,111,921],
    [451,817,408,780,437,921],
    [766,821,733,787,772,921],
  ]],
  sirra:[.264,[
    [146,1141,116,1100,107,1242],
    [449,1141,404,1105,434,1242],
    [770,1141,727,1114,785,1242],
  ]],
  gnasher:[.213,[
    [151,1461,111,1419,121,1556],
    [463,1461,404,1429,441,1556],
    [774,1464,715,1438,773,1556],
  ]],
};

// Four charge drawings follow the boar's crouch, lunge, impact and recovery.
// Measure the hips, rein fist and boot in each scaled, forward-facing drawing.
const mounts={
  vael:extract('vael-mount',4,2),
  knights:extract('knights-mount',4,4),
  wand:extract('wand-mount',4,4),
};
const charge={
  vael:['vael',0,.25,
    [[27,38,38,23,46],[12,32,55,14,28],[37,45,48,27,56],[11,36,46,24,29]],
    [[28,38,39,23,48],[12,32,56,14,29],[36,44,48,27,54],[11,37,46,24,30]]],
  torvin:['knights',0,.29,
    [[16,35,39,24,24],[20,49,44,37,29],[22,32,49,20,31],[19,27,48,21,28]],
    [[18,36,39,24,26],[22,51,44,38,32],[21,32,49,20,30],[19,27,47,21,28]]],
  sirra:['knights',8,.30,
    [[23,36,43,25,36],[34,50,51,39,45],[24,33,36,27,36],[23,28,52,29,34]],
    [[23,36,39,25,35],[33,49,48,38,44],[23,32,35,26,36],[22,28,49,28,33]]],
  maelis:['wand',0,.31,
    [[22,37,41,28,38],[26,43,46,34,41],[21,30,36,27,37],[20,26,52,21,36]],
    [[22,38,41,28,37],[25,47,43,39,38],[22,31,37,28,38],[21,26,52,21,36]]],
  gnasher:['wand',8,.25,
    [[18,31,35,24,31],[20,39,37,31,32],[15,26,26,24,26],[14,21,40,19,25]],
    [[18,31,35,24,31],[19,40,34,32,30],[15,27,26,24,26],[15,22,41,20,26]]],
};
function charging(name,frame,left){
  const [sheet,start,k,rightPose,leftPose]=charge[name];
  const raw=mounts[sheet][start+(left?4:0)+frame];
  const src=scale(raw,Math.round(raw.width*k));
  const [x,y,hx,hy,bx]=(left?leftPose:rightPose)[frame];
  return seated(name,frame+2,left?flip(src):src,x,y,hx,hy,bx,Math.min(y+26,src.height-3));
}

// Draw the boot iron on the rider so it can move with the heel.
function rider(name,i,facing) {
  const left=facing<0, vael=name==='vael', large=vael||(!left&&name==='torvin');
  // Swing while the boar's head is low. Pull the weapon clear of the
  // rising tusks using the original braced drawing, then return to guard.
  if(i>=2){
    if(vael)return charging(name,i-2,left);
    // Keep the lance horizontal against the chest as the snout rises.
    const recoil=name==='sirra'?5:4;
    if(i!==recoil)return charging(name,i>=4?0:i-1,left);
    i=2;
  }
  const [k,frames]=(left?leftPoses:poses)[name];
  const [x,y,handX,handY,bootX,bootY]=frames[i];
  const sheet=vael?claymoreSheet:left?leftSheet:large?newSheet:riders;
  const cols=vael?[0,512,1024,1536]:left?(name==='maelis'?[0,258,575,970]:[0,274,571,970]):large?[0,480,984,1536]:[0,323,646,969];
  const rows=vael?[0,512,1024]:left?[0,315,627,948,1266,1620]:large?[0,505,1024]:[0,323,646,969,1292,1615];
  const row=rows.findIndex(v=>v>y)-1;
  const col=vael&&left?2-i:i;
  const x0=cols[col], y0=rows[row], width=cols[col+1]-x0;
  let src=scale(crop(sheet,x0,y0,width,rows[row+1]-y0),Math.round(width*k));
  if(left)src=flip(src);
  const mapX=v=>Math.round((left?cols[col+1]-v:v-x0)*src.width/width);
  const mapY=v=>Math.round((v-y0)*src.width/width);
  return seated(name,i,src,mapX(x),mapY(y),mapX(handX),mapY(handY),mapX(bootX),mapY(bootY));
}

function seated(name,i,src,sx,sy,hx,hy,bx,by){
  if(name==='torvin')tan(src);
  const w=src.width,h=sy+30;
  const pic=blank(w,h);
  PNG.bitblt(src,pic,0,0,w,Math.min(src.height,h),0,0);
  // A one-pixel contact shadow separates the leg and trailing weapon from
  // the similarly coloured hide. Leave the bright upper silhouette alone.
  for(let y=sy-7;y<h;y++)for(let x=1;x<w-1;x++){
    const p=(y*w+x)*4;
    if(!pic.data[p+3] && [p-4,p+4,p-w*4].some(q=>src.data[q+3])){
      pic.data.set([22,11,26,255],p);
    }
  }

  const iron=['  #$#  ','  #+#  ',' #$#   ',' #+#  +',' #$++++','  #####'];
  const colors={'#':0x271323,'+':0xc27a28,'$':0xffdb70};
  for(let row=0;row<iron.length;row++)for(let col=0;col<iron[row].length;col++){
    const c=colors[iron[row][col]];
    if(!c)continue;
    const pos=((by+row-4)*w+bx+col-2)*4;
    pic.data.set([c>>16,(c>>8)&255,c&255,255],pos);
  }
  const asset={pic,px:sx+2,py:sy+27,seat:[sx,sy+2],rein:[hx,hy]};
  return name==='vael'?stow(asset,i):asset;
}

// These are actual pixel landmarks on each boar drawing at gameplay scale.
// Saddle, bridle, stirrup center and bottom, then clearance under the hooves.
const tack=[
  [34,18,77,32,37,47,0], [35,19,77,30,37,48,0], [35,19,78,27,37,49,0],
  [35,16,76,30,37,45,0], [45,15,84,29,48,41,6], [38,15,74,30,39,40,0],
  [38,17,75,30,39,40,3], [41,16,79,31,44,40,1], [33,16,70,37,33,40,0],
  [42,15,86,33,42,39,5], [33,25,71,22,42,54,0], [34,19,70,34,35,45,0],
];
function saddle(src,id){
  const [sx,sy,mx,my,bx,by,air]=tack[id];
  const pic=blank(src.width,src.height+air);
  PNG.bitblt(src,pic,0,0,src.width,src.height,0,0);
  // Replace the loose hanging iron with a leather girth. Its matching
  // stirrup is now part of the rider art, including during a charge.
  const girth=[0x160d17,0x3c1b19,0x613123,0x402022,0x31171a,0x210f19,0x321720,0x542522,0x1d0d18];
  for(let y=by-10;y<=by+2;y++)for(let x=bx-5;x<=bx+5;x++){
    const pos=(y*src.width+x)*4;
    if(!pic.data[pos+3])continue;
    const c=girth[Math.min(8,Math.max(0,x-bx+4))];
    pic.data.set([c>>16,(c>>8)&255,c&255,255],pos);
  }
  return {pic,px:sx+12,seat:[sx,sy],rein:[mx,my]};
}

module.exports={rider,saddle,poses};
