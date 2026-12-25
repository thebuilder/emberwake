import { Texture, Rectangle } from 'pixi.js';
import { expect, loadImage } from './image.ts';
import sunset from './art/road/vista.png';
import verge from './art/road/verge.png';
import cobbles from './art/road/road.png';
import objects from './art/road/props.png';
import rects from './art/road/props.json';
import forge from './art/stages/forge.png';
import keep from './art/stages/keep.png';
import hall from './art/stages/hall.png';
import tower from './art/stages/tower.png';
import stageObjects from './art/stages/props.png';
import stageRects from './art/stages/props.json';
import bankFront from './art/stages/bank.png';
import marshFront from './art/stages/marsh.png';
import worksFront from './art/stages/works.png';
import balustrade from './art/stages/balustrade.png';
import tallVista from './art/tall/vista.png';
import tallForge from './art/tall/forge.png';
import tallKeep from './art/tall/keep.png';
import tallHall from './art/tall/hall.png';

export const VW=576, VH=324, MAXW=780;
export const HORIZON=146, OFFSET=56;
async function load(url:string) {
  const t=Texture.from(await loadImage(url));
  t.source.scaleMode='nearest';
  return t;
}
expect(13);
const [vista,ground,atlas,bank]=await Promise.all([sunset,cobbles,objects,verge].map(load));
// Roads, and all of the Fen's scenery, are the first stage's art mapped onto another palette by brightness.
type Palette=number[][];
const NIGHT:Palette=[[6,10,24],[22,44,62],[58,98,104],[206,226,204]];
const SOOT:Palette=[[10,5,12],[48,26,40],[112,62,56],[246,176,104]];
const SLATE:Palette=[[8,8,22],[34,36,66],[84,88,122],[206,204,226]];
const MARBLE:Palette=[[16,8,20],[62,32,56],[126,78,98],[240,206,196]];
const DAWN:Palette=[[26,12,30],[96,44,66],[206,118,96],[255,232,180]];
type Recolour=(data:Uint8ClampedArray,i:number,y:number)=>void;
function repaint(t:Texture,paint:Recolour) {
  const c=document.createElement('canvas'), {width,height}=t.source;
  c.width=width;c.height=height;
  const g=c.getContext('2d')!;
  g.drawImage(t.source.resource,0,0);
  const image=g.getImageData(0,0,width,height), d=image.data;
  for(let i=0;i<d.length;i+=4)paint(d,i,Math.floor(i/4/width)/height);
  g.putImageData(image,0,0);
  const out=Texture.from(c);
  out.source.scaleMode='nearest';
  return out;
}
const remap=(t:Texture,palette:Palette,keep=.14)=>repaint(t,(d,i)=>{
  const light=Math.min(.999,(d[i]*.3+d[i+1]*.55+d[i+2]*.15)/235)*3, k=Math.floor(light);
  for(let j=0;j<3;j++)d[i+j]=(palette[k][j]+(palette[k+1][j]-palette[k][j])*(light-k))*(1-keep)+d[i+j]*keep;
});
// The night outside the hall's windows is its only blue. It turns to morning, and the stone warms with it.
const sunrise=(t:Texture)=>repaint(t,(d,i,y)=>{
  const [r,g,b]=[d[i],d[i+1],d[i+2]];
  if(b>r*1.25&&b>g*1.05){
    const light=Math.min(1,.42+b/150), low=Math.min(1,y*1.6);
    d[i]=light*(214+41*low);d[i+1]=light*(112+104*low);d[i+2]=light*(104+34*low);
  } else {
    d[i]=r*1.32+16;d[i+1]=g*1.24+9;d[i+2]=b*1.08+6;
  }
});
export type Look='sunset'|'moonlit'|'forge'|'keep'|'hall'|'dawn';
interface Scenery {sky:Texture;road:Texture;roadside:Texture;atlas:Texture}
const outdoor:Scenery={sky:vista,road:ground,roadside:bank,atlas};
const looks:Partial<Record<Look,Scenery>>={sunset:outdoor};
// The later stages' paintings arrive after the title, with the rest of the cast.
let art:undefined|Record<'forge'|'keep'|'hall'|'tower'|'props'|'bank'|'marsh'|'works'|'balustrade',Texture>;
// An upright phone sees more sky, so it gets taller cuts of the same paintings. They load when first needed.
let tall:Record<'vista'|'forge'|'keep'|'hall',Texture>|null=null, tallWanted:Promise<void>|null=null;
const highs:Partial<Record<Look,Texture>>={};
export const loadTall=()=>tallWanted??=(async()=>{
  const [a,b,c,d]=await Promise.all([tallVista,tallForge,tallKeep,tallHall].map(load));
  tall={vista:a,forge:b,keep:c,hall:d};
})().catch((error)=>{tallWanted=null;throw error});
const makeTall=(from:NonNullable<typeof tall>):Record<Look,()=>Texture>=>({
  sunset:()=>from.vista, moonlit:()=>remap(from.vista,NIGHT), forge:()=>from.forge, keep:()=>from.keep, hall:()=>from.hall, dawn:()=>sunrise(from.hall),
});
export const tallSky=()=>tall && (highs[look]??=makeTall(tall)[look]());
export async function loadBackdrops() {
  const [a,b,c,d,e,f,g,h,i]=await Promise.all([forge,keep,hall,tower,stageObjects,bankFront,marshFront,worksFront,balustrade].map(load));
  art={forge:a,keep:b,hall:c,tower:d,props:e,bank:f,marsh:g,works:h,balustrade:i};
}
const make:Record<Look,()=>Scenery>={
  sunset:()=>outdoor,
  moonlit:()=>({sky:remap(vista,NIGHT),road:remap(ground,NIGHT),roadside:remap(bank,NIGHT),atlas:remap(atlas,NIGHT)}),
  forge:()=>({...outdoor,sky:art!.forge,road:remap(ground,SOOT)}),
  keep:()=>({...outdoor,sky:art!.keep,road:remap(ground,SLATE),atlas:remap(atlas,SLATE,.3)}),
  hall:()=>({...outdoor,sky:art!.hall,road:remap(ground,MARBLE)}),
  dawn:()=>({...outdoor,sky:sunrise(art!.hall),road:remap(ground,DAWN,.3)}),
};
let current=outdoor, look:Look='sunset';
export function setLook(name:Look) {
  look=name;
  current=looks[name]??=make[name]();
  if(name==='hall')looks.dawn??=make.dawn(); // the sun rises in the middle of a fight
}
// Stone floors have no grass along the road.
export const indoors=()=>look!=='sunset'&&look!=='moonlit';
// The near edge of the road. It stands in front of the fighters and hides the ground they cannot walk on.
export const FRONT=242;
export const front=()=>art?.[look==='sunset' ? 'bank' : look==='moonlit' ? 'marsh' : look==='forge' ? 'works' : 'balustrade'] ?? Texture.EMPTY;
// How far the strip's own rim lies below its highest grass or stone.
export const frontRim=()=>look==='sunset' ? 14 : look==='moonlit' ? 18 : look==='forge' ? 24 : 38;
export const wallTex=()=>art!.tower;
const props = new Map<string,Texture>();
type Prop=keyof typeof rects|keyof typeof stageRects;
// Things to hit or pick up keep their own colours in every stage.
export function prop(name:Prop, scenery=false) {
  const later=name in stageRects;
  const from=later ? art!.props : scenery ? current.atlas : atlas, key=name+from.uid;
  if(!props.has(key)) props.set(key,new Texture({
    source:from.source,frame:new Rectangle(...(later ? stageRects[name as keyof typeof stageRects] : rects[name as keyof typeof rects]))
  }));
  return props.get(key)!;
}
export const sky=()=>current.sky;
export const road=()=>current.road;
export const roadside=()=>current.roadside;

function canvas(w:number,h:number,paint:(x:number,y:number)=>string|null) {
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const g=c.getContext('2d')!;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const colour=paint(x,y);if(colour){g.fillStyle=colour;g.fillRect(x,y,1,1)}}
  const t=Texture.from(c);
  t.source.scaleMode='nearest';
  return t;
}
// An iron grate set into the floor, dark until it heats.
export const grateTex=(rx:number,ry:number)=>canvas(rx*2+6,ry*2+6,(x,y)=>{
  const dx=x+.5-rx-3, dy=y+.5-ry-3, r=Math.hypot(dx/rx,dy/ry);
  if(Math.hypot(dx/(rx+3),dy/(ry+3))>=1)return null;
  if(r>=1)return dy<0 ? '#6a5560' : '#2a1a26';
  if(r>=.88)return dy<0 ? '#3a2834' : '#8a6a68';
  return (x+Math.floor(y/2))%7<3 ? '#5a4650' : y%6===0 ? '#4a3642' : '#1c0a10';
});
// The Bulwark's tower shield, seen nearly edge on.
export const shieldTex=()=>canvas(18,50,(x,y)=>{
  const cut=Math.max(0,5-y,y-44)*.9, edge=2+cut;
  if(x<edge||x>17-cut)return null;
  if(x<edge+2||x>15-cut||y<2||y>47)return y%9===4 ? '#ffe2a0' : '#b98a4a';
  if(Math.abs(y-24)<6-Math.abs(x-9.5))return '#ffd25a';
  return x<8 ? '#6f93b8' : x<12 ? '#4a6a90' : '#2f4668';
});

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
