const {PNG} = require('pngjs');
const fs = require('node:fs');
const read = file => PNG.sync.read(fs.readFileSync(file));
const save = (image,file) => fs.writeFileSync(file,PNG.sync.write(image));
const blank = (width,height) => new PNG({width,height,fill:true});

// Remove the key colour before downsampling so it never bleeds into outlines.
// Green-clad fighters are drawn on magenta instead, told by the corner pixel.
function key(image, ratio=1.25) {
  const d=image.data;
  if(d[0]>200&&d[2]>200&&d[1]<60){
    for(let i=0;i<d.length;i+=4) {
      const m=Math.min(d[i],d[i+2]);
      if(m>d[i+1]*1.9+40&&Math.abs(d[i]-d[i+2])<70) d[i+3]=0;
      else if(m>d[i+1]*1.35+12) d[i]=d[i+2]=Math.round(d[i+1]*1.1);
    }
    return image;
  }
  for(let i=0;i<d.length;i+=4) {
    const m=Math.max(d[i],d[i+2]);
    if(d[i+1]>m*ratio+15) d[i+3]=0;
    else if(d[i+1]>m) d[i+1]=m;
  }
  return image;
}
function crop(image,x,y,w,h) {
  const out=blank(w,h);
  PNG.bitblt(image,out,x,y,w,h,0,0);
  return out;
}
function trim(image) {
  let x0=image.width,y0=image.height,x1=0,y1=0;
  for(let y=0;y<image.height;y++) for(let x=0;x<image.width;x++) {
    if(!image.data[(y*image.width+x)*4+3])continue;
    x0=Math.min(x,x0);x1=Math.max(x,x1);
    y0=Math.min(y,y0);y1=Math.max(y,y1);
  }
  if(x0>x1)throw Error('Empty sprite');
  return crop(image,x0,y0,x1-x0+1,y1-y0+1);
}
function scale(image,width,height=Math.round(width*image.height/image.width)) {
  const out=blank(width,height),d=image.data;
  const kx=image.width/width,ky=image.height/height;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    let r=0,g=0,b=0,a=0,n=0;
    for(let v=Math.round(y*ky);v<Math.round((y+1)*ky);v++)
      for(let u=Math.round(x*kx);u<Math.round((x+1)*kx);u++){
        const i=(v*image.width+u)*4;
        n++;
        if(d[i+3]){a++; r+=d[i];g+=d[i+1];b+=d[i+2];}
      }
    if(!a||a<n*.38)continue;
    const i=(y*width+x)*4;
    out.data[i]=r/a;out.data[i+1]=g/a;out.data[i+2]=b/a;out.data[i+3]=255;
  }
  return out;
}
// Torvin's trousers came out purple in some studies and olive in others. Turn
// both brown. `from` skips the armour above that row, which has a violet cast.
function tan(image,from=0,olive=false){
  const d=image.data;
  for(let i=from*image.width*4;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2];
    // Below the belt, dull maroon belongs to the trousers and bright red to the tunic.
    const purple=b>=g*1.12&&r>=g*1.12&&b>=r*.6||from&&b>=g*.95&&r>=g*1.12&&r<g*2.3&&r<150;
    if(!d[i+3]||!purple&&!(olive&&r<235&&g>r*.72&&b<g*.62))continue;
    const v=Math.max(r,b);
    d[i]=Math.min(255,v*1.1);d[i+1]=v*.68;d[i+2]=v*.42;
  }
  return image;
}
module.exports={tan,PNG,blank,save,read,scale,crop,key,trim};
