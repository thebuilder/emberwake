const {blank,PNG}=require('./pixels.cjs');

// Sirra's left profile. Ankle centres measured from screen left in the
// scaled drawings. Recovery and landing share the guard drawing.
const ankle={0:85,10:65,11:126,12:90,13:64,14:101,15:63,19:67,24:85};
const gold=[0x24101c,0x54211b,0x8e451b,0xc3781c,0xe5a42b,0xffd75a,0xfff5ac];
const shaded=[0x20121c,0x401e20,0x653421,0x8e532b,0xb57730,0xd39844,0xe7b462];
// Heel at left, toes turned out under the extended rear leg.
const brace=[
  '013544310',
  '012333210',
  '01356543100',
  '02445666543100',
  '023344455554310',
  '012222333332210',
  '00000000000000',
];
// A foreshortened foot when transferring weight across lanes.
const shift=[
  '013544310',
  '012333210',
  '0135654310',
  '024456665310',
  '0233444554310',
  '0122223322210',
  '000000000000',
];
// In a forward stride the trailing heel rises over the ball of the foot.
const push=[
  '     024553210',
  '     034443210',
  '    0456543210',
  '   0356543210',
  ' 0245543210',
  '013333210',
  '00000000',
];

module.exports=function sabaton(pic,tag,pose,i,x=ankle[pose]){
  let rows=brace;
  if(tag==='sidestep'){
    rows=shift;
    x=[49,61,56][i];
  }else if(tag==='walk'){
    if(i!==3&&i!==7)return pic;
    rows=push;
    x=56;
  }
  if(tag==='run'||tag==='ride'||x===undefined)return pic;

  const start=x-(rows===push?9:4);
  const w=Math.max(pic.width,start+Math.max(...rows.map(r=>r.length)));
  // A wider toe needs extra room behind the heel. Preserve the front
  // boot when both ankles are together in the narrow lane-change pose.
  const clearFrom=rows===shift&&i===0?43:x-10;
  const out=blank(w,pic.height);
  PNG.bitblt(pic,out,0,0,pic.width,pic.height,w-pic.width,0);
  rows.forEach((row,j)=>{
    // The builder stores left-facing art in forward coordinates.
    const end=(pic.height-rows.length+j+1)*w;
    out.data.fill(0,4*(end-w),4*(end-clearFrom));
    for(let k=0;k<row.length;k++){
      if(row[k]===' ')continue;
      const c=(rows===push&&i===7?shaded:gold)[row[k]];
      out.data.writeUInt32BE(c*256+255,4*(end-1-start-k));
    }
  });
  return out;
};
