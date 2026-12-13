// Small inhabitants and stones. All coordinates are integer screen pixels
// in the 560 × 315 garden coordinate system.
(() => {
'use strict';
const {floor,round,sin,cos,min,abs,max}=Math;
function pixel(ctx,x,y,color,w=1,h=1){ctx.fillStyle=color;ctx.fillRect(round(x),round(y),w,h)}
function oval(ctx,x,y,rx,ry,color){
  ctx.fillStyle=color;ry=max(1,round(ry));
  for(let i=-ry+1;i<ry;i++){
    let a=round(rx*Math.sqrt(1-(i/ry)**2));ctx.fillRect(round(x)-a,round(y)+i,max(1,a*2),1);
  }
}
function place(ctx,x,y,s,body) {
  ctx.save();ctx.translate(round(x),round(y));ctx.scale(s,s);body();ctx.restore();
}
const stoneArt=document.createElement('canvas');setIcon(stoneArt,'stone');
function stone(ctx,item,t) {
  let {x,y,size,seed,moss}=item;
  ctx.save();ctx.translate(round(x),round(y));
  let r=round(size),h=round(size*(1.1+.15*(seed%4)));
  if(seed%2)ctx.scale(-1,1);
  ctx.drawImage(stoneArt,0,1,24,22,-r-1,-h+1,2*r+2,h+1);
  if(moss>.12) {
    for(let i=0;i<18*moss;i++){
      let x=round(cos(i*7.23+seed)*r*.67),y=round(-h*.64+(x/4)+sin(i*12.9+seed)*h*.12);
      pixel(ctx,x,y,['#93bf33','#477935','#74a42d','#ccd336'][i%4],2,2);
    }
    if(moss>.74)drawPlant(ctx,'bush',r*.45,1,.47,seed,t);
  }
  ctx.restore();
}
function shade(ctx,item) {
  let {x,y,kind,growth:g,size,seed}=item;
  let c='#8932394f',o='#65253949';
  if(kind==='stone'){
    oval(ctx,x+size*.38,y,size*1.23,size*.38,c);oval(ctx,x+2,y-1,size*.86,size*.28,o);
  }else{
    const z=kind==='palm'?1:kind==='acacia'?.82:.22;
    let r=max(2,10*z*g);
    if(g>.34 && z>.3){
      let end=round(g*z*30), side=seed%2?1:-1;
      for(let i=0;i<end;i++)pixel(ctx,x+i,y+floor(i*.29),c,1,round(1+g*2));
      for(let j=-7;j<=6;j++){
        let w=(1-j*j/52)*g*17*z*(.66+.4*abs(sin(j*12.4)));
        if(w<.1) continue;
        pixel(ctx,x+end+side*3-w+j*.53,y+floor(end*.29)+j,c,round(2*w),1);
      }
    }
    oval(ctx,x+1,y+1,r+3,max(2,r*.37),c);oval(ctx,x,y,r+1,max(1,r*.27),o);
  }
}
const fennec=[
'    dd          dd       ',
'    dadd       daad      ',
'    dpbad     dabpd      ',
'    dppbad   dabppd      ',
'    dbpppaddddapppd      ',
'     dapbbwwwaabbd       ',
'     dbaawwwwwaaad       ',
'    dbaaawwwwwaaaad      ',
'    dbaadawwwadaaad      ',
'    dwwwdwwwwwdwwwd      ',
'    dwwwwwwdwwwwwwd      ',
'     dwwwwwwwwwwwd    dd ',
'      ddbwwwwwadd   ddwd ',
'       dwwwwwwbad  dwwwd ',
'       dwwwwwwaaaddwwabd ',
'       dbwwwwwaaaadabad  ',
'      dabwwwwwbaaaaabd   ',
'      dabaawaabaabddd    ',
'     dwwdwwbawwwwd       ',
'     dddddddddddd        '];
const foxColors={d:'#6e3335',b:'#e27c35',p:'#f58168',a:'#ffba57',w:'#fff3c8'};
const heart=[
'  ddd   ddd  ',
' dpppdddpppd ',
'dpwwppppppprd',
'dpwpppppppprd',
'dpppppppppprd',
' dpppppppprd ',
'  dpppppprd  ',
'   dpppprd   ',
'    dpprd    ',
'     drd     ',
'      d      '];
const heartColors={d:'#892043',p:'#ff4279',r:'#e71955',w:'#fff3e4'};
function stamp(ctx,art,x,y,colors=foxColors) {
  art.forEach((row,j)=>{
    for(let i=0;i<row.length;i++)if(row[i]!==' ')pixel(ctx,x+i,y+j,colors[row[i]]);
  });
}
function love(ctx,p){
  const y=-37-round(10*p+sin(p*3*Math.PI)*1.5);
  const x=round(sin(p*2*Math.PI)*1.5);
  ctx.save();
  ctx.globalAlpha*=min(1,(1-p)*7);
  stamp(ctx,heart,x-6,y,heartColors);
  for(const side of [-1,1]){
    const px=x+side*10,py=y+5+side*3;
    const n=round(1+side*sin(p*Math.PI*6));
    pixel(ctx,px-n,py,'#fff8aa',2*n+1);
    pixel(ctx,px,py-n,'#fff8aa',1,2*n+1);
  }
  ctx.restore();
}
const foxProfile=[
'  dd        dd ',
'  dad      dad ',
'  dpad    dapd ',
'  dppaddddappd ',
'  dbpbaaabbppd ',
'  dbaawwwaaabd ',
' dbaawwwwaaaad ',
' dbdwwwwdwaaaad',
' dwdwwwwdwwwwd ',
'dwwwwdwwwwwwd  ',
' dwwwwwwwwdd   ',
'  dddddddd     '];
const foxBody=[
'   ddddddd    ',
' ddwwwaaabdd  ',
'dwwwwwaaaaabd ',
'dwwwwwaaaaaabd',
'dbwwwwwaaaaabd',
' dbwwwwwbbabd ',
'  ddbwwwwbdd  ',
'    dddddd    '];
const foxTail=[
'        dd',
'       dwd',
'     ddwwd',
'    dwwwbd',
'   daaabd ',
'  daaaad  ',
' dabaad   ',
'dabbd     ',
'ddd       '];
// The feet and tail share a fixed rump. The head dips for each bite.
function profile(ctx,t,eating,p) {
  const gait=sin(t*19),lift=eating?0:round(abs(gait)*2);
  const dip=eating?min(1,p*7,(1-p)*7):0;
  const bite=sin(p*Math.PI*9), bob=round(dip*bite);
  const bodyY=-10-lift+round(dip);
  stamp(ctx,foxTail,6,bodyY-2+round(sin(t*10)*1.1));
  for(const side of [-1,1]){
    const step=eating?0:round(side*gait*2);
    const px=1+side*5+step,py=-lift-(eating?0:round(max(0,cos(t*19)*side)*2));
    pixel(ctx,px-1,py-5,'#6e3335',5,6);
    pixel(ctx,px,py-5,'#ffba57',3,4);
    pixel(ctx,px-1,py-1,'#fff3c8',4);
    pixel(ctx,px-2,py-1,'#6e3335');
    pixel(ctx,px-2,py,'#6e3335',2);
  }
  stamp(ctx,foxBody,-5,bodyY);
  const x=-11-round(dip), y=-19-lift+round(dip*8)+bob;
  stamp(ctx,foxProfile,x,y);
  if(dip>.55){
    for(const i of [3,8]){
      pixel(ctx,x+i,y+7,i===3?'#ffba57':'#fff3c8');
      pixel(ctx,x+i-1,y+8,'#633138',3);
    }
    pixel(ctx,x+9,y+9,'#ff9d76',2);
    pixel(ctx,x+5,y+10,'#6e3335',2);
    if(bite>0)pixel(ctx,x+5,y+11,'#ff7083',2);
  }
}
function fox(ctx,x,y,t,face=1,state='idle',progress=0) {
  const twitch=t%5<.22,blink=t%3.52<.14,breath=floor(sin(t*3.2)*.8+.5);
  const happy=state==='happy',p=max(0,min(1,progress));
  const hop=happy?round(6*sin(Math.PI*min(1,p*3.5))):0;
  x=round(x);y=round(y);
  oval(ctx,x+4,y,14-hop*.5,3,'#8a3d3752');oval(ctx,x,y,8-hop*.4,2,'#6c323352');
  ctx.save();ctx.translate(x,y-hop);ctx.scale(face,1);
  if(state==='run'||state==='eat'){
    profile(ctx,t,state==='eat',p);
    ctx.restore();return;
  }
  if(happy)stamp(ctx,foxTail,5,-11+round(sin(t*15)*2));
  fennec.forEach((row,j)=>{
    for(let i=0;i<row.length;i++){
      let key=row[i];if(key===' ')continue;
      if(happy&&i>=19&&j>=11)continue;
      let xx=i-11,yy=j-19;
      if(j<3&&twitch)xx+=(i<11?-1:1);
      if(j<14&&i<19)yy-=breath;
      if(i>=19&&j>=11)yy+=round(sin(t*3)*.85);
      if(blink&&j===8&&(i===8||i===14))key='a';
      let color=foxColors[key];if(((i===8||i===14)&&(j===8||j===9))||(i===11&&j===10))color=key==='d'?'#37253a':color;
      // Stretch the neck by one pixel as the head rises to breathe.
      pixel(ctx,xx,yy,color,1,j===13&&i<19?1+breath:1);
    }
  });
  pixel(ctx,-5,-9-breath,'#ffad81',2);pixel(ctx,4,-9-breath,'#ffad81',2);
  if(happy){
    for(const side of [-1,1]){
      const eye=side*3;
      pixel(ctx,eye,-10-breath,'#fff3c8');
      pixel(ctx,eye,-11-breath,'#482234');
      pixel(ctx,eye-1,-10-breath,'#482234');
      pixel(ctx,eye+1,-10-breath,'#482234');
      pixel(ctx,eye-1+side,-9-breath,'#ff9478',3);
    }
    pixel(ctx,-1,-8-breath,'#713338',3);
    pixel(ctx,0,-7-breath,'#ff7180');
  }
  ctx.restore();
  if(happy){
    ctx.save();ctx.translate(x,y);love(ctx,p);ctx.restore();
  }
}
function birds(ctx,t) {
  const a=381-(t*2.05%740),origin=a<-48?a+740:a;
  for(let [dx,dy,s] of [[0,0,1.05],[-18,6,.8],[18,3,.9],[31,9,.62],[-4,13,.57]]){
    let x=origin+dx+sin(t*.36+dx)*3,y=57+dy+sin(t*.45+dx)*2.6;
    let flap=sin(t*4.5+dy)*.48-.8;
    pixel(ctx,x,y,'#754157',2);
    for(let n=1;n<=round(5*s);n++){
      let h=flap*min(2,n)*s+(n>3?.45:0);
      pixel(ctx,x+n+1,y+h,'#804056');pixel(ctx,x-n,y+h,'#804056');
    }
  }
}
function butterfly(ctx,x,y,t,i) {
  let xx=x+sin(t*1.18+i)*10,yy=y-10+cos(t*2.5+i)*4+sin(t+i)*3;
  let w=max(1,round(1.5+sin(t*14+i)));
  if(w>0){
    pixel(ctx,xx-w,yy-1,'#8b4238',w,2);pixel(ctx,xx+1,yy-1,'#8b4238',w,2);
    pixel(ctx,xx-w,yy-2,i%2?'#ff9a25':'#ffffd0',w,2);
    pixel(ctx,xx+1,yy-2,i%2?'#ffef61':'#ffe481',w,2);
  }
  pixel(ctx,xx,yy-1,'#70303b',1,2);
}
window.sprites={pixel,oval,shade,stone,fox,birds,butterfly};
})();
