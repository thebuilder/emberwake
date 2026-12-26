// Carves the wordmark for the title screen from New Rocker (SIL Open Font License) into the game's pixels.
// node tools/atlas/wordmark.cjs writes src/art/title/word-{portrait,landscape}.webp, the cold metal, and a map beside
// each for src/title.ts: red is how much light the bevel catches, green the letter (counted from 1), blue the part.
const fs=require('node:fs'), path=require('node:path'), sharp=require('sharp'), {chromium}=require('playwright');
const out=path.join(__dirname,'../../src/art/title');
const font=fs.readFileSync(path.join(__dirname,'source/fonts/new-rocker.woff2')).toString('base64');
// Lines as [text, width in pixels]. Room is left around them for flames and sparks.
const LAYOUTS={portrait:{lines:[['EMBER',288],['WAKE',274]],width:324,gap:9},landscape:{lines:[['EMBERWAKE',440]],width:476,gap:0}};
const TOP=46, BOTTOM=22, FACE=1, SIDE=2, RIM=3;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH}), page=await browser.newPage(), sizes={};
  for(const name in LAYOUTS){
    const cut=await page.evaluate(async({font,lines,width,gap,TOP,BOTTOM})=>{
      const face=new FontFace('Rocker',`url(data:font/woff2;base64,${font})`);document.fonts.add(await face.load());
      const FINE=4, probe=new OffscreenCanvas(1,1).getContext('2d'), rows=[];
      let y=TOP, letter=1;
      for(const [text,wide] of lines){
        probe.font='100px Rocker';const m=probe.measureText(text), size=100*wide/(m.actualBoundingBoxLeft+m.actualBoundingBoxRight);
        probe.font=size+'px Rocker';const n=probe.measureText(text);
        rows.push({text,size,x:(width-wide)/2+n.actualBoundingBoxLeft,base:y+n.actualBoundingBoxAscent});
        y+=n.actualBoundingBoxAscent+n.actualBoundingBoxDescent+gap;
      }
      const height=Math.ceil(y-gap+BOTTOM), W=width*FINE, H=height*FINE, id=new Uint8Array(W*H);
      for(const r of rows)for(let i=0;i<r.text.length;i++,letter++){
        const c=new OffscreenCanvas(W,H).getContext('2d');c.scale(FINE,FINE);c.font=r.size+'px Rocker';
        c.fillText(r.text[i],r.x+(probe.font=r.size+'px Rocker',probe.measureText(r.text.slice(0,i+1)).width-probe.measureText(r.text[i]).width),r.base);
        const d=c.getImageData(0,0,W,H).data;for(let p=0;p<id.length;p++)if(d[p*4+3]>127)id[p]=letter;
      }
      // Distance from the edge of the letter is its height, so every stroke is ground to a ridge like a blade.
      const far=new Float32Array(W*H);
      const pass=(from,to,step,near)=>{for(let y=from;y!==to;y+=step)for(let x=step>0?0:W-1;x>=0&&x<W;x+=step){const p=y*W+x;if(!id[p])continue;let v=far[p]||1e9;for(const [dx,dy,c] of near){const X=x+dx,Y=y+dy;v=Math.min(v,(X<0||Y<0||X>=W||Y>=H?0:far[Y*W+X])+c)}far[p]=v}};
      pass(0,H,1,[[-1,0,1],[0,-1,1],[-1,-1,1.414],[1,-1,1.414]]);pass(H-1,-1,-1,[[1,0,1],[0,1,1],[1,1,1.414],[-1,1,1.414]]);
      const top=5.5*FINE, at=(x,y)=>x<0||y<0||x>=W||y>=H?0:Math.min(top,far[y*W+x]), light=[-.5,-.86];
      const letters=[], shade=[];
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const count={};let sum=0,n=0;
        for(let b=0;b<FINE;b++)for(let a=0;a<FINE;a++){
          const X=x*FINE+a,Y=y*FINE+b,k=id[Y*W+X];count[k]=(count[k]||0)+1;if(!k)continue;
          let gx=(at(X+3,Y)-at(X-3,Y))/6, gy=(at(X,Y+3)-at(X,Y-3))/6;const l=Math.hypot(gx,gy);
          sum+=l<.25?.35:(gx*-light[0]+gy*-light[1])/l*-1;n++;
        }
        const best=+Object.keys(count).sort((a,b)=>count[b]-count[a])[0];letters.push(best);shade.push(n?-sum/n:0);
      }
      return {height,letters,shade};
    },{font,...LAYOUTS[name],TOP,BOTTOM});
    const {width}=LAYOUTS[name], {height,letters,shade}=cut, cold=Buffer.alloc(width*height*4), map=Buffer.alloc(width*height*3);
    const at=(x,y)=>x<0||y<0||x>=width||y>=height?0:letters[y*width+x];
    const coal=[[30,18,28],[43,26,36],[62,38,48],[88,56,62],[122,82,82]];
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const p=y*width+x, paint=(c)=>{cold.set([...c,255],p*4)};
      let n=at(x,y);
      if(n){const light=Math.max(0,Math.min(1,(shade[p]+1)/2));map.set([Math.round(light*255),n,FACE],p*3);paint(coal[Math.min(4,Math.floor(light*5))]);continue}
      let deep=0;for(let d=1;d<=4&&!n;d++){n=at(x,y-d);deep=d}
      if(n){map.set([deep*60,n,SIDE],p*3);paint(deep<3?[44,24,32]:[26,13,24]);continue}
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[1,1],[-1,1],[2,0],[-2,0],[0,2],[1,-1],[-1,-1],[1,-2],[-1,-2],[1,-3],[-1,-3],[1,-4],[-1,-4],[0,-5],[1,-5],[-1,-5],[0,-6],[2,-5]])if(!n)n=at(x+dx,y+dy);
      if(n){map.set([0,n,RIM],p*3);paint([22,9,26])}
    }
    await sharp(cold,{raw:{width,height,channels:4}}).webp({lossless:true,effort:6}).toFile(path.join(out,`word-${name}.webp`));
    await sharp(map,{raw:{width,height,channels:3}}).webp({lossless:true,effort:6}).toFile(path.join(out,`word-${name}-map.webp`));
    sizes[name]={width,height};
  }
  console.log(sizes);
  await browser.close();
})();
