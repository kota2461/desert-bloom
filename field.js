// Height, surface water and topsoil are simulated on a 4 x 2 pixel grid.
// On screen the ground plane is foreshortened 2:1.
(() => {
'use strict';
const N=141, H=89, Y=141, L=N*H, {sin,cos,sqrt,max,min,abs,round,floor}=Math;
const clamp=(v,a=0,b=1)=>min(b,max(a,v));
const vec=()=>new Float32Array(L);
const base=vec(), water=vec(), soil=vec(), rock=vec(), moisture=vec(), grass=vec(), flux=vec(), height=vec(), saturation=vec();
const meadow=new Uint8Array(L);
const node=(x,y)=>clamp(round((y-Y)/2),0,H-1)*N+clamp(round(x/4),0,N-1);
function rand(x,y,s=0){
  let m=Math.imul(x,375221571)^Math.imul(y,385143371)^Math.imul(s,2056656299);
  m=Math.imul(m^(m>>>15),2246822519); return ((m^(m>>>13))>>>0)/4294967296;
}
function ripple(x,y){return .085*sin(x*.105+y*.078)+.073*sin(x*.17-y*.238)+.07*cos(y*.335+x*.054)+.04*sin(x*.253+y*.13)}
function ellipse(x,y,x0,y0,w,h) {return ((x-x0)/w)**2+((y-y0)/h)**2}
for(let i=0;i<L;i++){
  const x=i%N*4, y=Y+floor(i/N)*2;
  const X=x+sin(.24*y)*3+cos(x*.17+y*.04)*1.9, Z=y+cos(.1*x+2.2)*1.8+sin(x*.22-y*.06);
  let bowl=min(ellipse(X,Z,276,212,61,23),ellipse(X,Z,239,219,34,12),
               ellipse(X,Z,320,218,32,14),ellipse(X,Z,305,205,31,14));
  let variation=ripple(x,y)+.085*(rand(x,y)-.5);
  base[i]=Math.min(.54,(bowl-1)*1.85)+variation+min(1,max(0,.12*(Y+7-y)));
  meadow[i]=bowl<1.16?2:bowl<1.53?1:0;
}
function reset(start) {
  for(const f of [water,soil,rock,grass,moisture,saturation]) f.fill(0);
  if(start)for(let i=0;i<L;i++){
    water[i]=max(0,-base[i]);
    moisture[i]=clamp(meadow[i]===2?1.05-base[i]*1.36:meadow[i]===1?.39+(rand(i,3)-.5)*.31:0);
    grass[i]=clamp((moisture[i]-.25)*1.5);
  }
}
function brush(x,y,r,fn) {
  const col=clamp(round(x*.25),0,N-1),row=clamp(round((y-Y)*.5),0,H-1);
  const n=Math.ceil(r/4);
  for(let b=max(0,row-n);b<=min(H-1,row+n);b++)for(let a=max(0,col-n);a<=min(N-1,col+n);a++){
    const d=sqrt((x-a*4)**2+((y-Y-b*2)*2)**2)/r;
    if(d<=1)fn(b*N+a,d);
  }
}
function add(x,y,kind,amount=1) {
  if(kind==='water'){
    brush(x,y,17,(i,d)=>{
      let extra=(1-d*d);
      water[i]=min(6,water[i]+amount*extra*extra*2.5);
      moisture[i]=clamp(moisture[i]+extra);
    });
  }else if(kind==='soil'){
    brush(x,y,23,(i,d)=>{
      let strength=(1-d**1.5)*(.8+rand(i,6)*.36);
      soil[i]=min(1.6,soil[i]+strength*amount);
    });
  }
}
function rocks(items) {
  rock.fill(0);
  for(const item of items)if(item.kind==='stone'){
    brush(item.x,item.y,item.size*1.27,(i,d)=>{rock[i]=max(rock[i],3.8*clamp((1-d)*2.2)*(1-.45*d))});
  }
}
function vacuum(x,y,r) {
  let hit=false;
  brush(x,y,r,(i,d)=>{
    if(water[i]+soil[i]+moisture[i]+grass[i]>.04)hit=true;
    const fade=clamp((d-.78)*4.55);
    for(const a of [water,soil,grass,moisture])a[i]*=fade;
  });
  return hit;
}
// Conservative flux. Limit each directional outflow to a quarter of the
// available water, including at steep newly built embankments.
function pair(i,j) {
  let d=height[i]-height[j];
  if(d>0){
    if(water[i]<.001)return;
    let q=min(.242*water[i],d*(.04+.17*min(1,water[i]*2.1)));
    flux[i]-=q;flux[j]+=q;
  }else if(water[j]>.001){
    let q=min(.242*water[j],-d*(.04+.17*min(1,water[j]*2.1)));
    flux[j]-=q;flux[i]+=q;
  }
}
function step(dt) {
  flux.fill(0);
  for(let i=0;i<L;i++) height[i]=base[i]+water[i]+soil[i]*1.38+rock[i];
  for(let i=0;i<L;i++){
    if(i%N!==N-1)pair(i,i+1);
    if(i<L-N)pair(i,i+N);
  }
  for(let i=0;i<L;i++){
    let w=max(0,water[i]+flux[i]), wet=moisture[i], dirt=soil[i];
    let absorb=(1-wet)*(.095+dirt*.13);
    // Deep depressions shelter the water. Unfed shallow puddles recede.
    let loss=meadow[i]===2 && height[i]<.06?0:(.00185+max(0,.115-w)*.1);
    water[i]=w=max(0,w-dt*(absorb+loss));
    let near=0, n=0;
    if(i%N>0){near+=moisture[i-1];n++}
    if(i%N<N-1){near+=moisture[i+1];n++}
    if(i>N-1){near+=moisture[i-N];n++}
    if(i<L-N){near+=moisture[i+N];n++}
    const wick=(near/n-wet)*3.7;
    saturation[i]=clamp(wet+dt*(wick+min(3,w*11)-.025/(1+dirt*4)));
    const target=clamp((wet-.27)*1.75+min(1,dirt)*wet*.52);
    grass[i]=clamp(grass[i]+dt*(target-grass[i])*(target>grass[i]?.26:.067));
  }
  moisture.set(saturation);
}
function fertility(x,y) {
  const k=node(x,y);
  let wet=moisture[k],dirt=soil[k];
  brush(x,y,24,(i,d)=>{
    wet=max(wet,min(1,moisture[i]*.93+water[i]*4)*(1-d*.65));
    dirt=max(dirt,soil[i]*(1-d));
  });
  return {wet,dirt,depth:water[k]};
}
const W=560, rows=315-Y;
let map,ctx,pixels,img,terrain;
const shore=new Uint8Array(W*rows);
const wave=new Float32Array(W*rows),fleck=new Float32Array(W*rows),grain=new Float32Array(W*rows);
const packed=(c)=>{
  const k=parseInt(c,16);
  return (255<<24)|((k&255)<<16)|(k&0xff00)|(k>>16);
};
const palette=['673133','7f4232','95502d','aa6034','bd733c','da8a45','f6ad5d','ffcf79',
 '487438','629336','7eaf32','92c332','afd63b','c6db41','e5df65','e6ed90',
 '996335','e3964c','ffe393','fff5bd','a1f9dd','4de6cd','2cd8ca','1cc4c3',
 '12aebe','0897b7','0687ac','077ba1','3fdbd6','7df5ed','cefff7','fffbd8'].map(packed);
for(let y=0;y<rows;y++)for(let x=0;x<W;x++){
  const j=y*W+x;
  fleck[j]=rand(x,y);
  wave[j]=sin(x*.23+sin(x*.08)*2+y*.74)+sin(x*.09-y*.39);
  grain[j]=(rand(x>>1,y,2)-.5)*.55+(rand(x>>2,y>>1,7)-.5)*.33+(fleck[j]-.5)*.3 + wave[j]*.07;
}
function sample(a,i,u,v){
  return (a[i]*(1-u)+a[i+1]*u)*(1-v)+(a[i+N]*(1-u)+a[i+N+1]*u)*v;
}
// Draw the banks in passes. Depth bands, sun flecks, damp sand and grass
// share the same low-resolution water surface that is used by the simulation.
function render(t) {
  if(!map) {
    map=document.createElement('canvas');map.width=W;map.height=rows;
    ctx=map.getContext('2d');img=ctx.createImageData(W,rows);pixels=new Uint32Array(img.data.buffer);
  }
  const T=floor(t*7);
  pixels.fill(0);shore.fill(0);
  for(let y=0,j=0;y<rows;y++){
    const row=(y>>1)*N, v=(y%2)*.5, phase=sin((T+y*2)*.42);
    for(let x=0;x<W;x++,j++) {
      const i=row+(x>>2),u=(x%4)*.25;
      let w=sample(water,i,u,v), dirt=sample(soil,i,u,v), g=sample(grass,i,u,v), wet=sample(moisture,i,u,v);
      if(w<.012&&dirt<.032&&g<.022&&wet<.032)continue;
      const noise=grain[j],f=fleck[j],m=wave[j], raw=w;
      w+=.04*noise+.011*m+.006*phase;
      let k=0;
      if(w>.083&&raw>.05) {
        shore[j]=1;
        let q=w+.105*m+.045*phase;
        k=w<.114?20:q<.19?21:q<.36?22:q<.64?23:q<.94?24:q<1.4?25:q<1.95?26:27;
        if(j>=W&&!shore[j-W])k=raw>.17?24:21;
        if(j>=W*2&&shore[j-W]&&!shore[j-2*W])k=raw>.35?25:23;
        if(m>1.42&&phase>.24&&raw>.22)k=max(21,k-2);
      }else if((g+noise*.44>.35||dirt*wet+noise*.38>.34)&&g>.05) {
        const green=g*.72+noise+.18*wet+.11;
        k=green>.99?9:green>.84?10:green>.58?11:green>.36?12:green>.16?13:14;
        if(f>.94)k+=2;
        if(f<.08)k=max(8,k-2);
      }else if(dirt+noise*.28>.15){
        k=clamp(round(5.35-dirt*2.6-wet*2+noise*2.4),1,6);
        if(f<.045)k--;if(f>.953)k++;
      }else if(wet+noise*.21>.097){
        k=wet>.65?16:wet>.34?17:6;
        pixels[j]=(palette[k]&0xffffff)|(floor(clamp(wet*1.22+noise*.24)*221)<<24);
        continue;
      }else continue;
      pixels[j]=palette[k];
    }
  }
  for(let j=W*2;j<pixels.length-W*2;j++)if(shore[j]){
    if(!shore[j+W]){
      pixels[j]=palette[19];
      pixels[j+W]=palette[fleck[j]<.35?17:18];
    }else if(!shore[j-W]){
      pixels[j-W]=palette[fleck[j]<.25?16:8];
    }else if(!shore[j+2*W]||!shore[j+1]||!shore[j-1])pixels[j]=palette[20];
  }
  ctx.putImageData(img,0,0);
  // Tiny horizontal reflection streaks and star glints
  for(let y=3;y<rows-1;y++){
    let phase=floor(T*.57+y*1.75);
    for(let x=2+(phase%7);x<W-6;x+=7){
      const i=y*W+x;
      if(!shore[i]||!shore[i+4]||!shore[i-W])continue;
      let q=rand(floor(x/7),y,floor((T+y*7)/8));
      if(q<.91)continue;
      let s=sin((T+y*7)%8*.4);
      ctx.fillStyle=q>.975?'#faffea':q>.95?'#8dfff0':'#49e3e0';
      ctx.fillRect(x,y,1+floor(s*(q>.98?5:3)),1);
      if(q>.987&&s>.7)ctx.fillRect(x+2,y-1,1,3);
    }
  }
  return map;
}
function snapshot(){return [water,soil,moisture,grass].map(a=>Array.from(a,v=>round(v*1000)))}
function restore(arr){
  if(!Array.isArray(arr)||arr.length!==4||arr.some(a=>a.length!==L))throw Error('Invalid terrain');
  [water,soil,moisture,grass].forEach((a,i)=>a.set(arr[i].map(v=>clamp(v/1000,0,8))));
}
window.field={step,reset,rocks,add,vacuum,fertility,render,snapshot,restore,Y,depth:(x,y)=>water[node(x,y)],green:(x,y)=>grass[node(x,y)]};
})();
