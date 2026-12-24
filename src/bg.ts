import { Texture, Rectangle } from 'pixi.js';
import sunset from './art/road/vista.png';
import verge from './art/road/verge.png';
import cobbles from './art/road/road.png';
import objects from './art/road/props.png';
import rects from './art/road/props.json';

export const VW=576, VH=324, MAXW=780;
export const HORIZON=146, OFFSET=56;
async function load(url:string) {
  const img = new Image();
  img.src=url;
  await img.decode();
  const t=Texture.from(img);
  t.source.scaleMode='nearest';
  return t;
}
const [vista,ground,atlas,bank]=await Promise.all([sunset,cobbles,objects,verge].map(load));
// Stand-in scenery for unfinished stages: the sunset art mapped onto a night palette by brightness.
const NIGHT=[[6,10,24],[22,44,62],[58,98,104],[206,226,204]];
function moonlit(t:Texture) {
  const c=document.createElement('canvas'), {width,height}=t.source;
  c.width=width;c.height=height;
  const g=c.getContext('2d')!;
  g.drawImage(t.source.resource,0,0);
  const image=g.getImageData(0,0,width,height), d=image.data;
  for(let i=0;i<d.length;i+=4){
    const light=Math.min(.999,(d[i]*.3+d[i+1]*.55+d[i+2]*.15)/235)*3, k=Math.floor(light);
    for(let j=0;j<3;j++)d[i+j]=(NIGHT[k][j]+(NIGHT[k+1][j]-NIGHT[k][j])*(light-k))*.86+d[i+j]*.14;
  }
  g.putImageData(image,0,0);
  const out=Texture.from(c);
  out.source.scaleMode='nearest';
  return out;
}
interface Scenery {sky:Texture;road:Texture;roadside:Texture;atlas:Texture}
const looks:{sunset:Scenery;moonlit?:Scenery}={sunset:{sky:vista,road:ground,roadside:bank,atlas}};
let current=looks.sunset;
export function setLook(name:'sunset'|'moonlit') {
  if(name==='moonlit')looks.moonlit??={sky:moonlit(vista),road:moonlit(ground),roadside:moonlit(bank),atlas:moonlit(atlas)};
  current=looks[name]!;
}
const props = new Map<string,Texture>();
// Things to hit or pick up keep their own colours in every stage.
export function prop(name:keyof typeof rects, scenery=false) {
  const from=scenery ? current.atlas : atlas, key=name+from.uid;
  if(!props.has(key)) props.set(key,new Texture({
    source:from.source,frame:new Rectangle(...rects[name])
  }));
  return props.get(key)!;
}
export const sky=()=>current.sky;
export const road=()=>current.road;
export const roadside=()=>current.roadside;

// Black water with a broken bank and a few lines of moonlight.
export function poolTex(rx:number,ry:number) {
  const c=document.createElement('canvas'), w=rx*2+10, h=ry*2+8;
  c.width=w;c.height=h;
  const g=c.getContext('2d')!;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dx=(x+.5-w/2), dy=(y+.5-h/2);
    const wobble=Math.sin(x*.31+rx)*1.1+Math.sin(x*.13+y*.5)*1.2;
    const r=Math.hypot(dx/(rx+3+wobble),dy/(ry+2+wobble*.4));
    if(r>=1)continue;
    const inner=Math.hypot(dx/(rx-2+wobble),dy/(ry-1.5+wobble*.4));
    const glint=inner<.86 && y%5===2 && Math.sin(x*.19+y*1.7+rx)>.62;
    g.fillStyle=inner>=1 ? dy<0 ? '#0b1420' : (x*7+y*3)%5 ? '#4c6a62' : '#7c9a80'
      : glint ? '#6fb3b4' : dy<-ry*.45 ? '#03070f' : '#071824';
    g.fillRect(x,y,1,1);
  }
  const t=Texture.from(c);
  t.source.scaleMode='nearest';
  return t;
}

export function shadowTex() {
  const c=document.createElement('canvas');
  c.width=32;c.height=10;
  const g=c.getContext('2d')!;
  g.fillStyle='rgba(16,6,18,.48)';
  for(let y=0;y<10;y++)for(let x=0;x<32;x++){
    if(((x-15.5)/16)**2+((y-4.5)/5)**2<=1)g.fillRect(x,y,1,1);
  }
  return Texture.from(c);
}
