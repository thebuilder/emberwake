const extract=require('./extract.cjs');
const {scale,PNG,blank,tan}=require('./pixels.cjs');
const {flip}=require('./views.cjs');
const {blade}=require('./claymore.cjs');

// Two rows per facing. The first row strikes forwards then downwards.
// The second row is a kick for players and a weapon guard for the guards.
// [height, right hip, left hip, baseline offset from the original bottom]
// An extended weapon can pass below the feet without lifting the torso.
const fit={
  vael:    [[83,25,25],[61,22,22,1],[68,21,21,-8],[85,21,20,-14],
            [83,25,26],[70,26,26],[69,27,27],[69,26,26]],
  torvin:  [[66,35,34],[54,25,25],[62,21,21,-7],[69,19,19,-15],
            [62,22,23],[59,21,21],[59,21,21],[63,22,22]],
  sirra:   [[72,38,38],[56,25,25,6],[72,22,22,-7],[94,16,16,-19],
            [65,31,31],[62,31,31,2],[54,32,32,6],[64,32,32]],
  maelis:  [[70,28,28],[58,30,30,4],[60,26,26,1],[71,26,27,-4],
            [66,27,27],[59,27,27,3],[57,27,27,4],[63,27,27]],
  gnasher: [[55,19,19],[44,18,18,2],[46,18,18,-2],[54,16,16,-9],
            [57,26,26],[58,25,25],[56,25,25],[57,26,26]],
  hollow:  [[66,24,24],[54,26,26,3],[58,22,22,-7],[74,17,17,-16],
            [76,26,26],[70,28,28],[62,39,39],[49,23,23]],
  warlord: [[98,55,55],[78,57,57,6],[100,39,39,-10],[124,32,32,-21],
            [111,61,61],[102,61,61],[93,59,59],[76,54,54]],
};
const guards=[
  [44,16,-27],[56,16,-4],[60,42,34],[47,54,54],
  [44,17,-28],[46,12,-21],[49,13,-21],[48,12,-20,-21],
  [46,15,-26],[56,17,-6],[56,41,36],[50,53,57],
  [45,16,-27],[44,15,-27],[47,12,-20,-21],[46,12,-21],
];

function airborne(name,views){
  if(!fit[name])return;
  extract(name+'-air',4,4).forEach((src,i)=>{
    const cell=i%8,left=i>=8;
    const [h,rightX,leftX,offset=0]=fit[name][cell];
    const scaled=scale(src,Math.round(h*src.width/src.height),h);
    let pic=left?flip(scaled):scaled;
    if(name==='torvin')tan(pic);
    if(name==='vael')pic=blade(pic,guards[i],true);
    const extra=name==='vael'&&(cell===0||cell>=4)?pic.height-h:0;
    const view=views[left?-1:1];
    const asset={pic,px:left?leftX:rightX};
    if(cell<4||!['hollow','warlord'].includes(name))asset.py=h+offset+extra;
    view[40+cell]=asset;
    // Attack recovery and idle must return to the same two-handed guard.
    if(cell===4&&['hollow','warlord'].includes(name))view[0]=view[24]=asset;
  });
  if(name==='warlord'){
    // Keep his feet on the leap trajectory as the axe passes overhead.
    extract('warlord-slam',4,2).forEach((src,i)=>{
      const cell=i%4, h=[104,141,104,89][cell];
      const pic=scale(src,Math.round(src.width*h/src.height),h);
      views[i<4?1:-1][60+cell]={pic:i<4?pic:flip(pic),px:[68,55,50,54][cell]};
    });
    // Space above the raised blade for the arc. Move the origin with it.
    for(const view of Object.values(views)){
      view[41].px=50;
      for(const id of [41,62]){
        const asset=view[id],src=asset.pic, pad=140-src.height;
        asset.pic=blank(src.width,140);
        PNG.bitblt(src,asset.pic,0,0,src.width,src.height,0,pad);
        asset.py=(asset.py??src.height)+pad;
      }
    }
  }
}
module.exports={airborne};
