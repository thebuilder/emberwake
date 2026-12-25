const extract=require('./extract.cjs');
const {scale,blank,PNG}=require('./pixels.cjs');
const {flip}=require('./views.cjs');
const {blade}=require('./claymore.cjs');

// Level swings and running dashes. Cells 0..7 of each profile become poses
// 70..77: wind-up, swing, follow-through, rising finish, then four strides
// of a dash with the weapon held out in front. Gnasher and Ironjaw use the
// second row for another strike.
const strides=['vael','torvin','sirra','maelis','hollow','warlord'];
// Height of the follow-through (cell 2). It sets the scale of the sheet.
const fit={vael:65,torvin:59,sirra:67,maelis:68,gnasher:50,hollow:63,ironjaw:82,warlord:86};
// These two sheets draw the left profile in reverse order.
const reversed=['gnasher','ironjaw'];
// Sword guard centre and angle in the scaled drawing, in forward coordinates.
const guards=[
  [31,12,189],[69,21,2],[81,17,-6],[80,20,-33],[89,17,-2],[83,19,-2],[88,19,-2],[66,20,-2],
  [31,13,190],[70,21,2],[80,18,-8],[79,19,-33],[83,18,-2],[78,18,-2],[82,19,-2],[62,19,-2],
];

const solid=(pic,x,y)=>pic.data[(y*pic.width+x)*4+3]>0;
// Midway between the boots, the same place the strike sheets register.
function stance(pic){
  let a=pic.width,b=0;
  for(let y=pic.height-5;y<pic.height;y++)for(let x=0;x<pic.width;x++)
    if(solid(pic,x,y)){a=Math.min(a,x);b=Math.max(b,x);}
  return Math.round((a+b+1)/2);
}
// Height of the weapon's leading edge above the bottom of the drawing.
function reachHeight(pic){
  let sum=0,n=0;
  for(let x=pic.width-3;x<pic.width;x++)for(let y=0;y<pic.height;y++)
    if(solid(pic,x,y)){sum+=y;n++;}
  return pic.height-Math.round(sum/n);
}

// Centre of the rear ankle from screen left. sabaton.cjs turns that boot out.
function ankle(pic){
  const y=pic.height-9;
  let a=0;
  while(!solid(pic,a,y))a++;
  let b=a;
  while(solid(pic,b,y))b++;
  return pic.width-Math.round((a+b)/2);
}

function swings(name,views){
  if(!fit[name])return;
  const src=extract(name+'-swing',4,4);
  for(const facing of [1,-1]){
    const row=src.slice(facing<0?8:0,facing<0?16:8);
    if(facing<0&&reversed.includes(name))row.splice(0,8,...row.slice(0,4).reverse(),...row.slice(4).reverse());
    const k=fit[name]/row[2].height;
    const pics=row.map((raw,i)=>{
      const small=scale(raw,Math.round(raw.width*k),Math.round(raw.height*k));
      const pic=facing<0?flip(small):small;
      return name==='vael'?blade(pic,guards[i+(facing<0?8:0)]):pic;
    });
    // Maelis glides through two frames and lands on the last.
    const land=pics[name==='maelis'?7:6],reach=land.width-stance(land);
    pics.forEach((pic,i)=>{
      let px=stance(pic);
      if(i>3&&strides.includes(name)){
        // The upper body is rigid through a dash, so measure back from the
        // weapon tip and let the legs move under it.
        px=pic.width-reach;
        const lift=Math.min(12,reachHeight(land)-reachHeight(pic));
        if((i===5||(i===6&&name==='maelis'))&&lift>0){
          const up=blank(pic.width,pic.height+lift);
          PNG.bitblt(pic,up,0,0,pic.width,pic.height,0,0);
          pic=up;
        }
      }
      views[facing][70+i]={pic,px,ankle:name==='sirra'&&i<4?ankle(pic):undefined};
    });
  }
}
module.exports={swings,strides,ankle,stance};
