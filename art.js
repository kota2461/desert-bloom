(() => {
'use strict';
const ink='#382236', ivory='#fff5ce', gold='#ffcd52';
function painter(canvas,w,h) {
  canvas.width=w;canvas.height=h;
  let c=canvas.getContext('2d');
  const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const p=(color,...points)=>{
    let xy=[];
    for(let j=0;j<points.length;j+=2) xy.push([points[j],points[j+1]]);
    for(let i=0;i<h;i++){
      let a=[], y=i+.5;
      for(let j=0;j<xy.length;j++){
        const [x1,y1]=xy[j], [x2,y2]=xy[(j+1)%xy.length];
        if((y1>y)!=(y2>y)) a.push(Math.round(x1+(y-y1)*(x2-x1)/(y2-y1)));
      }
      a.sort((a,b)=>a-b);
      for(let j=0;j<a.length-1;j+=2) r(a[j],i,a[j+1]-a[j],1,color);
    }
  };
  function border(color,rad=1,offset=0) {
    const temp=document.createElement('canvas'); temp.width=w;temp.height=h;
    const tc=temp.getContext('2d');tc.drawImage(canvas,0,0);
    tc.globalCompositeOperation='source-in';tc.fillStyle=color;tc.fillRect(0,0,w,h);
    c.globalCompositeOperation='destination-over';
    for(let x=-rad;x<=rad;x++)for(let y=-rad;y<=rad;y++)c.drawImage(temp,x,y+offset);
    c.globalCompositeOperation='source-over';
  }
  return {r,p,border,c};
}
function leaf(p,r,x,y) {
  const P=(col,...a)=>p(col,...a.map((v,i)=>v+(i%2?y:x)));
  P('#21593a',0,13,0,9,-6,8,-9,4,-9,2,-4,2,0,4,1,7,3,3,7,0,11,0,10,5,7,8,2,9,2,13);
  P('#68bb2e',-9,2,-4,2,-1,4,1,8,-5,7,-7,5);
  P('#b0e735',-9,2,-4,2,0,5,0,7,-5,4,-7,4);
  P('#70bb22',2,8,3,4,7,1,11,0,9,4,6,7);
  P('#b6e62b',2,7,3,3,7,0,11,0,9,2,6,3);
  r(x+6,y+1,3,1,'#f4ff96');r(x-7,y+3,3,1,'#f7fb92');
  r(x,y+8,1,5,'#b8d339');
}
const rock=(p,r)=>{
  p('#64516b',2,13,6,7,13,4,18,5,22,11,22,17,16,20,5,20,2,17);
  p('#a5a2ae',2,13,6,7,13,4,18,5,16,11,11,14,10,18,3,17);
  p('#d3d0c9',2,13,6,7,13,4,18,5,13,9,8,10,5,13);
  p('#8a8195',11,14,16,11,18,5,20,9,20,14,16,15,14,18,10,18);
  p('#52435d',14,19,17,15,19,16,22,12,22,17,16,20,7,20,5,18);
  r(7,7,4,1,'#fff1d5');r(5,9,3,1,'#fff1d5');r(12,6,2,1,'#fff1d5');
  r(4,13,2,2,'#c2b9b9'); r(9,15,2,1,'#888398');r(13,13,1,2,'#b0a9b3');
};
function mound(p,r,y=0) {
  const P=(col,...a)=>p(col,...a.map((v,i)=>v+(i%2?y:0)));
  P('#854237',1,17,4,14,5,10,10,9,11,7,16,7,19,11,20,15,23,16,23,19,20,20,3,20,1,19);
  P('#ba5a2a',1,17,4,14,5,10,10,9,11,7,15,7,17,10,15,13,18,15,16,18,3,19);
  P('#e4883e',3,16,5,10,10,9,11,7,15,7,15,9,11,10,10,13,6,14);
  for(let [x,b,w,h,col] of [[12,7,3,1,0],[5,11,3,1,0],[4,16,3,1,0],[11,14,2,2,1],[10,14,2,1,2],[9,10,2,2,1],[6,13,2,1,1],[15,11,3,1,1],[18,15,2,2,1],[18,15,2,1,2],[13,17,2,1,1],[7,17,2,2,1],[20,17,2,1,1]])r(x,b+y,w,h,['#ffca6b','#6e3530','#e68232'][col]);
}
function icon(canvas,name) {
  let mouse=['left','right','wheel'].includes(name);
  const {p,r,border}=painter(canvas,mouse?13:24,mouse?17:24), a=ivory;
  if(name==='water'){
    p('#1450bc',12,1,15,6,20,12,20,18,16,22,8,22,4,18,4,12,9,6);
    p('#168ee7',12,1,15,6,20,12,19,16,15,20,9,20,5,17,4,12,9,6);
    p('#44d9fa',12,1,15,6,17,9,15,14,12,17,8,17,5,15,5,11,9,6);
    p('#aeffff',12,1,13,4,10,10,6,14,5,12,8,8);
    r(8,10,2,3,'white');r(9,9,2,2,'white');r(7,12,2,2,'white');r(7,15,2,1,'white');
    r(13,18,3,1,'#55e2ff');r(16,16,1,2,'#55e2ff');border(ink);
  }else if(name==='stone'){rock(p,r);border(ink)}
  else if(name==='soil'){mound(p,r);border(ink)}
  else if(name==='seed'){
    p('#9b482d',4,19,6,15,10,13,14,13,18,15,19,19,16,22,8,22);
    p('#de8432',4,19,6,15,10,13,14,13,16,16,12,20,7,21);
    p('#ffc459',5,19,6,15,10,13,14,13,13,15,9,16,7,19);
    r(7,15,3,1,'#fff193');r(6,16,2,1,'#ffed98');leaf(p,r,11,2);border(ink);
  }else if(name==='snack'){
    // Glazed drumstick with a cream bone tip.
    p('#d29b77',12,14,15,11,21,17,19,20);
    p('#fff6cd',12,13,14,11,21,18,19,19);
    r(17,18,4,4,'#efc295');r(19,16,4,4,'#efc295');
    r(17,18,3,3,'#fff8d7');r(19,16,3,3,'#fff8d7');
    p('#842f30',2,8,6,3,11,2,16,5,17,11,16,16,10,18,5,17,2,14);
    p('#d34a26',2,8,6,3,11,2,16,5,17,10,14,14,8,16,3,14);
    p('#f5852b',2,8,6,3,11,2,16,5,14,10,9,13,4,13,2,11);
    p('#ffbf45',3,7,7,3,11,2,14,4,10,5,6,9,4,11);
    r(5,6,3,2,'#fff19a');r(8,4,3,2,'#fff19a');
    r(11,8,2,2,'#d64624');r(8,10,2,1,'#d64624');r(13,11,1,1,'#ffd160');
    border(ink);
  }else if(name==='pause'){r(5,4,5,16,a);r(14,4,5,16,a)}
  else if(name==='play')p(a,6,3,21,12,6,21);
  else if(name==='speed'){p(a,2,5,12,12,2,19);p(a,12,5,22,12,12,19)}
  else if(name==='mute'||name==='music'){
    p(a,2,9,6,9,12,4,12,20,6,15,2,15);
    if(name==='mute') {for(let i=0;i<6;i++){r(15+i,9+i,2,2,a);r(20-i,9+i,2,2,a)}}
    else {r(15,9,2,6,a);r(18,6,2,3,a);r(20,9,2,6,a);r(18,15,2,3,a)}
  }else if(name==='help'){r(7,3,10,3,a);r(5,5,3,4,a);r(15,5,4,6,a);r(12,10,5,3,a);r(10,12,4,4,a);r(10,18,4,3,a)}
  else if(name==='reset'){
    p(a,2,3,6,7,10,3,16,3,21,8,21,16,16,21,9,21,4,16,7,14,11,18,15,18,18,15,18,9,15,6,11,6,8,9,11,12,2,12)
  }else if(name==='vacuum'){p(a,3,19,5,16,8,16,15,4,21,6,12,17,15,19,15,21,3,21);r(16,15,5,5,a);r(18,12,2,2,a)}
  else if(name==='zoom'){r(4,4,6,3,a);r(4,4,3,6,a);r(14,4,6,3,a);r(17,4,3,6,a);r(4,17,6,3,a);r(4,14,3,6,a);r(14,17,6,3,a);r(17,14,3,6,a)}
  else if(mouse){
    r(1,3,11,11,a);r(3,1,7,15,a);r(2,2,9,13,a);
    r(2,3,9,11,'#623e38');r(3,2,7,13,'#623e38');r(1,8,11,1,a);r(6,1,1,7,a);
    if(name==='wheel'){r(5,2,3,5,gold)}else{r(name==='left'?2:7,3,4,5,gold);r(name==='left'?3:7,2,3,1,gold)}
  }
}
window.setIcon=icon;
document.querySelectorAll('canvas[data-icon]').forEach(el=>icon(el,el.dataset.icon));
function title() {
  const {p,r,border,c}=painter(document.getElementById('title'),116,36);
  // Hand-lettered title
  const cream='#fff5cf';
  function bar(x,y,w,h) {r(x,y,w,h,cream)}
  function stroke(x,y,u,v,w=3) {let n=Math.max(Math.abs(x-u),Math.abs(y-v));for(let k=0;k<=n;k++)bar(Math.round(x+(u-x)*k/n),Math.round(y+(v-y)*k/n),w,w)}
  // 砂
  bar(36,3,10,3);stroke(39,6,35,14);bar(37,11,3,12);bar(39,11,7,3);bar(43,12,3,10);bar(38,19,8,3);
  bar(51,2,3,13);bar(49,13,4,2);stroke(48,6,46,10);stroke(55,6,57,10);
  stroke(55,13,51,18);stroke(51,18,46,21);
  // の
  bar(68,6,10,3);stroke(67,7,63,11);bar(62,12,4,6);stroke(63,17,65,19);bar(66,19,4,3);stroke(68,19,71,14);stroke(71,14,72,8);stroke(78,7,81,10);bar(81,11,3,7);stroke(80,17,77,20);bar(74,20,5,3);
  // 庭
  bar(98,2,5,3);bar(88,4,23,3);bar(88,5,3,12);stroke(88,16,86,21);
  bar(92,8,6,2);stroke(95,9,92,13,2);bar(92,13,6,2);stroke(96,15,92,21);stroke(92,16,97,20,2);bar(98,21,13,3);
  bar(100,9,5,2);bar(104,8,5,2);bar(103,10,3,9);bar(99,13,11,2);bar(99,17,11,3);
  c.globalCompositeOperation='source-atop';r(30,17,84,8,'#ffdb88');c.globalCompositeOperation='source-over';
  border('#532a30');border('#54252b',1,1);
  const font={D:'110101101101110',E:'111100110100111',S:'111100111001111',R:'110101110101101',T:'111010010010010',B:'110101110101110',L:'100100100100111',O:'111101101101111',M:'1000111011101011000110001'};
  let x=39;
  for(let l of 'DESERT BLOOM'){
    if(l===' '){x+=4;continue}
    let bits=font[l],w=bits.length/5;
    for(let i=0;i<bits.length;i++)if(bits[i]==='1')r(x+i%w,29+Math.floor(i/w),1,1,'#fffbd5');
    x+=w+3;
  }
  c.save();c.beginPath();c.rect(35,28,81,8);c.clip();border('#54252b',1,0);c.restore();
  // A sprouting sand tile
  p('#894331',3,17,15,12,29,16,29,26,17,33,14,33,3,27);
  p('#db7531',3,17,16,22,16,33,3,27);
  p('#ffad3c',3,17,16,22,16,27,3,22);
  p('#c16c28',16,22,29,16,29,21,16,27);
  p('#ffce4d',3,16,15,11,29,16,16,22);
  p('#fff2a1',3,16,15,11,20,13,7,18);
  r(5,23,3,2,'#ffcf55');r(10,27,2,2,'#ae4a27');r(19,28,2,2,'#653034');r(24,22,3,2,'#ffac36');
  r(12,16,8,2,'#b66c25');leaf(p,r,15,4);
  c.save();c.beginPath();c.rect(0,0,33,36);c.clip();border('#532630');border('#482331',1,0);c.restore();
  for(const [u,v] of [[4,6],[29,10]]){r(u,v-2,1,5,'#ffffbd');r(u-2,v,5,1,'#fffba7')}
}
title();
const ico=document.createElement('canvas');icon(ico,'seed');let link=document.createElement('link');link.rel='icon';link.href=ico.toDataURL();document.head.appendChild(link);
})();
