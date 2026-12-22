const {blank}=require('./pixels.cjs');

// One complete right/left cycle. Each column is a sixteenth of a stride.
// The trailing heel rises while the toe still supports the body. The knee
// leads the boot through the pass, then straightens before heel contact.
const heelX=[22,16.5,11,5.5,0,-5.5,-11,-16.5,-22,-23,-19,-12,-3,8,18,23];
const heelUp=[0,0,0,0,0,0,0,1,3,6,8,8,6,4,3,2];
const toeUp= [2,0,0,0,0,0,0,0,0,1,2,3,4,5,5,4];
const kneeX= [15,16,14,11,7,3,0,-3,-5,-4,0,6,13,17,18,17];
const kneeUp=[0,0,0,0,0,0,0,0,0,1,3,5,6,5,3,1];
const rise=  [-1,-2,-1,0,1,2,1,0];
const lead=  [-2,-2,-1,0,0,1,2,2, 2,2,1,0,0,-1,-2,-2];
const follow=[-1,0,1,2,2,1,0,-1];
// The head trails the shoulders during push-off. The shoulders come
// forward on the opposite beat from the nearer thigh.
const nod=[0,0,1,1,1,0,-1,-1];
function key(track,beat){
  const k=Math.floor(beat),n=track.length;
  return track[k%n]+(track[(k+1)%n]-track[k%n])*(beat-k);
}
const ramp=s=>s.split(' ').map(c=>parseInt(c,16));
const brass=ramp('35151e 74321c b86b1d eeae35 ffe586 fff4c2');
const fur=ramp('311a26 66413a 996545 c79261 f2c489 ffe5aa');
const skin=ramp('491722 913420 cd5d2f f99145 ffbc6e ffe9a3');
const hide=ramp('1e121e 401f20 693623 95552f ca8853 f1c079');
const kit={
  vael:{thigh:skin,boot:hide,trim:fur,hip:[10,5],wide:1.13},
  torvin:{thigh:ramp('21101e 35182a 49222b 67323a 994e3a c37a49'),boot:hide,trim:brass,hip:[6,5],wide:1.25},
  sirra:{thigh:ramp('211221 351c2b 54293a 804341 a26256 d99b76'),boot:brass,trim:brass,hip:[5,5],wide:.96},
  maelis:{thigh:ramp('21102b 3f1839 5a2547 864060 a75a72 d99390'),boot:ramp('160f23 2a162b 42263f 62405e 936181 c697ad'),trim:brass,hip:[9,7],wide:.94},
};
const ink=0x180f1e;
const clamp=(a,b,x)=>Math.max(a,Math.min(b,x));

// Offset from the registered waist to the lower edge of the painted coat.
// Preserve the grip and the cloth, leaving room for either knee to lead.
function edge(name,left,x,pose){
  switch(name){
    case 'vael':return left ? (x<-7?7:x<1?18:4) : (x<-6?14:x<3?12:9);
    case 'torvin':return !left&&x<-16?12:Math.round(14-Math.abs(x)*.39);
    case 'sirra':return x<-6?(left?Math.min(21,13-x*.55):Math.min(18,9-x*.5)):x<4?7:4;
    case 'maelis':
      if(x<-13)return left?[20,22,17][pose]:[26,31,23][pose];
      if(x<-7)return 14;
      return x>9?(left?9:1):5;
  }
}

// Draw anatomically tapered sections in their own coordinates. The calf
// swells at the back, the thigh narrows above the knee, and the light on
// the armour follows the ridge, independent of the direction of travel.
function advance(name,cfg,src,cx,belt,phase,left,pose){
  const {thigh,boot,trim,hip,wide}=kit[name];
  const stride=cfg.walk, beat=phase*16;
  const lift=Math.round(key(rise,beat));
  const half=Math.max(54,cx+6,src.width-cx+6);
  const w=2*half, h=cfg.height+lift+4;
  const out=blank(w,h);
  const balance=key(lead,beat);
  const sway=Math.round(balance*(name==='torvin'||name==='maelis' ? .6 : 1));
  const drag=Math.round(key(follow,beat));
  const chin=Math.round(key(nod,beat));
  const waist=belt+4;
  let shade=1;
  function paint(x,y,c){
    x=Math.round(x);y=Math.round(y);
    if(x<0||x>=w||y<0||y>=h)return;
    const i=4*(y*w+x);
    out.data[i]=(c>>16)*shade;
    out.data[i+1]=((c>>8)&255)*shade;
    out.data[i+2]=(c&255)*shade;
    out.data[i+3]=255;
  }
  function section(x,y,u,v,upper){
    const dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
    const pad=10;
    for(let b=Math.floor(y-pad);b<=v+pad;b++)for(let a=Math.floor(Math.min(x,u)-pad);a<=Math.max(x,u)+pad;a++){
      const along=((a-x)*dx+(b-y)*dy)/len;
      const t=clamp(0,1,along/len);
      const side=((a-x)*dy-(b-y)*dx)/len;
      const width=upper?5.7-1.4*t+.72*Math.sin(t*3.8):
        3.8-.52*t+.65*Math.sin(t*5.4);
      const cap=along-t*len;
      const r=width*wide;
      const d=Math.hypot(side,cap);
      if(d>r+.65)continue;
      let mat=upper?thigh:boot;
      const k=side/r;
      let light=3.9-4.1*(k+.19)**2-.75*Math.abs(k)-Math.max(0,cap*.74);
      light+=.34*Math.sin(1.7*a+.8*b)+.16*Math.sin(2.8*b);
      if(upper){
        // Quadriceps, the tendon above the knee, and the kneecap.
        light+=.9*Math.sin(7*t-1.6)+.6*Math.cos(4*k-3*t);
        if(t>.85)light+=1.3*(1-Math.abs(k-.3));
      }else if(name==='sirra'){
        light+=Math.abs(side-.5)<1?1.8:Math.abs(side+1)<.9?-1.5:0;
        if(t<.35-Math.abs(k)*.16)light+=.9;
      }else{
        const band=along+.37*side;
        if(t>.38)light+=.85*Math.cos(band*1.6)-.9;
        if(name==='maelis'&&t>.37)light-=.4;
      }
      if(!upper&&t<.39 && along>1){
        mat=trim;
        const seam=along+.25*side;
        if(name==='vael')light+=.83*Math.sin(side*2.7+along*.36)-.3;
        else light+=Math.cos(seam*1.3);
        if(t>.32)light-=1.5;
      }
      const col=d>r-.24?ink:mat[clamp(0,5,Math.round(light))];
      paint(a,b,col);
    }
  }

  function leg(near){
    shade=near?1:.70;
    const f=(beat+(near?0:8))%16;
    const base=h-1-(near?0:2);
    // Only the foot in the air follows the keyed arc. The other
    // stays fixed on a ground pixel throughout support.
    const foot=half+Math.round(f<=8?stride*(.25-f/16):key(heelX,f)*stride/88);
    const heel=base-Math.round(key(heelUp,f)*(name==='torvin' ? .8 : 1));
    const toe=base-Math.round(key(toeUp,f));
    const ankle=heel-3;
    const pelvis=waist+hip[+left];
    const hipX=half+(near?-2:2)+(near?-balance:balance);
    const knee=half+Math.round(key(kneeX,f)*stride/88)+(near?-1:1);
    const bend=Math.round((pelvis+base-5)/2-key(kneeUp,f)*(name==='torvin' ? .67 : 1));
    // The leg under load extends while the free foot trails the knee.
    section(knee,bend,foot,ankle,false);
    section(hipX,pelvis,knee,bend,true);
    // Keep an unbroken metal or fur cuff above the boot shaft.
    const theta=Math.atan2(foot-knee,ankle-bend);
    const c=Math.cos(theta),s=Math.sin(theta);
    for(let j=-Math.round(4.35*wide);j<=Math.round(4.35*wide);j++){
      const offset=(name==='torvin'?2:4)+Math.round(j*j/32);
      for(let d=-1;d<=(name==='vael'?3+(j&1):2);d++){
        const a=knee+j*c+(offset+d)*s,b=bend-j*s+(offset+d)*c;
        const level=4.5-.32*Math.abs(j+1)-d*.48+.63*Math.cos(2.4*j+d*.5);
        paint(a,b,d===-1?ink:trim[clamp(0,5,Math.round(level))]);
      }
    }
    // Pixel boot profile. Use the heel as pivot on contact and the toe
    // on push-off. Only the free foot rotates clear of the ground.
    const width=Math.round(7*wide);
    for(let j=-3;j<=width;j++){
      const p=clamp(0,1,j/width);
      const sole=Math.round(heel+(toe-heel)*p);
      const top=Math.round(5.9-2.25*p+.45*Math.cos(5*p));
      for(let row=0;row<=top;row++){
        if((row===top||row===0)&&(j===width||j===-3))continue;
        const rim=row===0||j===-3||j===width||row===top&&j>2;
        const lit=row===1?1:row===top-1?4:j<0?2:row===3&&p<.6?3:2;
        paint(foot+j,sole-row,rim?ink:boot[lit]);
      }
    }
  }
  leg(false);
  if(name==='vael'&&!left){
    // A strip of the red sash is visible behind the near thigh during
    // the reach. It curls back as the foot rises off the ground.
    const red=[ink,0x651327,0xaa201a,0xe33616,0xff6826];
    for(let i=0;i<14;i++){
      const u=half-3-i*(.52+.08*drag);
      const width=4-Math.floor(i/5);
      for(let j=-width;j<=width;j++){
        const tone=Math.abs(j)===width?0:j===-1?4:j<0?2:j===1?1:3;
        paint(u+j,waist+8+i-Math.abs(j)*.6,red[tone]);
      }
    }
  }
  leg(true);
  // Register the guard as one rigid unit, with the head over the support
  // leg. Hair and loose cloth follow the shift of the shoulders a beat later.
  for(let y=0;y<src.height;y++)for(let x=0;x<src.width;x++){
    const i=4*(y*src.width+x),dx=x-cx,dy=y-belt;
    const d=src.data;
    if(!d[i+3]||dy>edge(name,left,dx,pose))continue;
    if(name==='sirra'&&dx<-6&&dy>10&&d[i]>d[i+1]*1.3)continue;
    const head=dy<-19&&dx<12&&name!=='maelis';
    const hair=head&&dx<-6&&name!=='torvin';
    const hem=dy>6&&dx<0&&(name==='sirra'||name==='vael');
    const trailing=hair?Math.round(drag*clamp(0,1,(-dx-6)/18)):0;
    const turn=head?Math.round(sway*.4+chin*clamp(0,1,(-19-dy)/6)):sway;
    const u=half+dx+turn+(hem?Math.round(drag*(dy-6)/10):0);
    const v=y+4+trailing;
    d.copy(out.data,(v*w+u)*4,i,i+4);
  }
  return out;
}
module.exports=advance;
