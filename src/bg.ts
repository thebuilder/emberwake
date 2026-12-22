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
const props = new Map<string,Texture>();
export function prop(name:keyof typeof rects) {
  if(!props.has(name)) props.set(name,new Texture({
    source:atlas.source,frame:new Rectangle(...rects[name])
  }));
  return props.get(name)!;
}
export const sky=()=>vista;
export const road=()=>ground;
export const roadside=()=>bank;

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
