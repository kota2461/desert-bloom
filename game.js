(() => {
'use strict';
const $=s=>document.querySelector(s), $$=s=>document.querySelectorAll(s);
const {min,max,floor,round,abs,cos,sin,sqrt,random,PI,hypot}=Math;
const {pixel,oval}=sprites;
const clamp=(v,a=0,b=1)=>max(a,min(v,b));
const canvas=$('#world'), sky=$('#sky'), view=sky.getContext('2d');
const W=560,H=315,G=field.Y+5, ground=canvas;
ground.width=W;ground.height=H;
const c=ground.getContext('2d');c.imageSmoothingEnabled=false;
// Paint the fox at 1:1. Scaling individual fillRects blends the terrain
// into every row at fractional aspect ratios. Keep the small canvas intact
// to preserve one-pixel facial details even on tall phone screens.
const pet=$('#fennec'),petCtx=pet.getContext('2d');
const overlay=$('#effects'),fx=overlay.getContext('2d');
fx.imageSmoothingEnabled=false;
const petOrigin={x:24,y:56};
const layout={};
const desert=new Image();desert.src='desert.png';
const glyphs={};
const lookup=['water','stone','soil','seed','snack'];
for(let name of lookup){
  let img=document.createElement('canvas');setIcon(img,name);glyphs[name]=img;
}
const KEY='sunanoniwa.v1', particles=[],drops=[],bursts=[];
let tool='water', dragging='', rate=1, stopped=false, space=false, sound=false;
let clock=0,dayTime=0,stamp=0,accumulator=0,lastMap=-1, dirty=true,edited=false,items=[];
let mouse=null, pan=null,pinch=null, nextDrop=0,lastDrop=null, toastTimer;
let width=1,height=1,ratio=1, proportion=1;
let cam={zoom:1,x:W/2,y:H/2,sx:1,sy:1}, pointers=new Map();
let friend, targetFox, feeding;
function resize(){
  width=$('main').clientWidth;height=$('main').clientHeight;
  ratio=min(window.devicePixelRatio||1,2,2500/width);
  sky.width=round(width*ratio);sky.height=round(height*ratio);
  frameCamera();
}
function frameCamera() {
  const originalX=max(width/W,min(1.38*height/W,width/277));
  const originalY=max(height/H,width/704);
  cam.sx=originalX*cam.zoom;cam.sy=originalY*cam.zoom;
  const halfX=width*.5/cam.sx,halfY=height*.5/cam.sy;
  cam.x=clamp(cam.x,halfX,W-halfX);cam.y=clamp(cam.y,halfY,H-halfY);
  $('#zoom').hidden=cam.zoom<1.001&&abs(cam.x-W*.5)<2&&abs(cam.y-H*.5)<2;
  $('#zoom span').textContent=cam.zoom.toFixed(1)+'×';
  proportion=clamp(cam.sx/cam.sy,.62,1.25);
  layout.left=round(width*.5-cam.x*cam.sx);
  layout.top=round(height*.5-cam.y*cam.sy);
  const w=Math.ceil(W*cam.sx),h=Math.ceil(H*cam.sy);
  layout.sx=w/W;layout.sy=h/H;
  for(const layer of [canvas,overlay]){
    layer.style.width=w+'px';layer.style.height=h+'px';
    layer.style.left=layout.left+'px';layer.style.top=layout.top+'px';
  }
  const petW=round(pet.width*layout.sx),petH=round(pet.height*layout.sy*proportion);
  pet.style.width=petW+'px';pet.style.height=petH+'px';
  layout.pivotX=petOrigin.x*petW/pet.width;
  layout.pivotY=petOrigin.y*petH/pet.height;
  landscape();
}
function home(){cam.zoom=1;cam.x=W/2;cam.y=H/2;frameCamera()}
function point(x,y) {return {x:cam.x+(x-width*.5)/cam.sx,y:cam.y+(y-height*.5)/cam.sy}}
function anchor(x,y,zoom,pos=point(x,y)){
  cam.zoom=clamp(zoom,1,3.6);frameCamera();
  cam.x=pos.x-(x-width*.5)/cam.sx;cam.y=pos.y-(y-height*.5)/cam.sy;
  if(cam.zoom<=1&&width/height>1.37&&width/height<2.23){cam.x=W/2;cam.y=H/2}
  frameCamera();
}
window.addEventListener('resize',resize);
resize();
function toast(text) {
  clearTimeout(toastTimer);$('#note').textContent=text;$('#note').classList.add('show');
  toastTimer=setTimeout(()=>$('#note').classList.remove('show'),1800);
}
function choose(name){
  tool=name;$$('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===name)));
  $('#suck').setAttribute('aria-pressed',String(name==='vacuum'));sfx.play('select');
}
$$('[data-tool]').forEach(el=>el.onclick=()=>choose(el.dataset.tool));
$('#suck').onclick=()=>choose(tool==='vacuum'?'water':'vacuum');
$('#zoom').onclick=home;
const modals=()=>!!$('dialog[open]');
function syncPause(){sfx.pause(stopped||modals());stamp=0}
function pause(value=!stopped) {
  stopped=value;
  const b=$('#pause');b.ariaLabel=stopped?'再生':'一時停止';b.title=stopped?'再生（P）':'一時停止（P）';
  setIcon(b.firstChild,stopped?'play':'pause');syncPause();
}
$('#pause').onclick=()=>{pause();if(!stopped)sfx.play('select')};
function speed(value){
  rate=value;$('#speed span').textContent='×'+rate;$('#speed').ariaLabel='時間の速さ '+rate+'倍';
}
$('#speed').onclick=()=>{speed(rate===1?3:rate===3?6:1);pause(false);sfx.play('select')};
$('#sound').onclick=()=>{
  const previous=sound;
  sound=sfx.enable(!sound);
  if(!sound&&!previous)toast('この環境では音声を再生できません');
  setIcon($('#sound canvas'),sound?'music':'mute');
  $('#sound').title=$('#sound').ariaLabel=sound?'音をオフ':'音をオン';
  $('#sound').setAttribute('aria-pressed',String(sound));if(sound)sfx.play('select');
};
function show(id) {endInput();$(id).showModal(); syncPause()}
$('#reset').onclick=()=>show('#restart');$('#help').onclick=()=>show('#info');
$$('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$$('dialog').forEach(d=>{
  d.addEventListener('click',e=>{
    if(e.target===d){
      const a=d.getBoundingClientRect();
      if(e.clientX<a.left||e.clientX>a.right||e.clientY<a.top||e.clientY>a.bottom)d.close();
    }
  });
  d.addEventListener('close',()=>{syncPause();document.activeElement?.blur()});
});
$('#blank').onclick=()=>restart(false);$('#oasis').onclick=()=>restart(true);
function make(kind,x,y,size=1,seed=floor(random()*24),growth=1) {
  return {kind,x:round(x),y:round(y),size,seed,growth,moss:0};
}
function initial(starter=true) {
  field.reset(starter);items=[];drops.length=particles.length=bursts.length=0;
  dayTime=clock=accumulator=0;lastMap=-1;dirty=true;
  friend={x:388,y:232,face:-1,move:0};targetFox=null;
  feeding=makeFeeding(field.depth,(name,at)=>{
    sfx.play(name);
    if(name==='nibble')dust(at.x,at.y-3,['#ffc557','#fff49e','#d87132'],4,.48);
    if(name==='happy')glimmer(at.x,at.y-14*proportion,5);
  });
  if(starter){
    items=[
      make('palm',231,203,1,2),make('palm',251,192,1,5,.82),
      make('stone',214,207,9,6),make('stone',222,209,6,15),
      make('stone',341,207,12,7),make('stone',356,210,8,4),make('stone',332,209,5,6),
      make('stone',322,232,5,1),make('stone',216,226,4,11),
      make('bush',239,204,1,14),make('bush',213,205,1,8,.74),
      make('flower',226,207,1,0,.85),make('flower',247,199,1,2,.72),
      make('flower',201,212,1,3,.67),make('bush',258,193,1,2,.71),
      make('bush',316,194,1,6,.81),make('flower',324,198,1,1,.73),
      make('bush',353,213,1,14,.72),make('flower',344,215,1,2,.86),
      make('bush',315,233,1,3,.76),make('flower',328,234,1,0,.65),
      make('flower',238,231,1,2,.74),make('bush',230,232,1,12,.53),
    ];
    for(let o of items){o.static=true;if(o.kind==='stone')o.moss=.22}
  }
  field.rocks(items);
}
function restart(starter) {
  $('#restart').close();initial(starter);edited=true;save();
  home();choose('water');speed(1);pause(false);sfx.play('reset');
}
function save(){
  if(!edited)return;
  try{
    localStorage.setItem(KEY,JSON.stringify({field:field.snapshot(),items,dayTime}));
  }catch(e){if(!save.warn){save.warn=true;toast('このブラウザでは庭を保存できません')}}
}
function load(){
  try{
    const saved=JSON.parse(localStorage.getItem(KEY)||'null');
    if(!saved||!Array.isArray(saved.items))return initial();
    initial(false); field.restore(saved.field);items=saved.items;dayTime=saved.dayTime;field.rocks(items);edited=true;
  }catch(e){initial()}
}
load();
window.addEventListener('pagehide',save);
setInterval(()=>{if(!document.hidden&&!stopped&&!modals())save()},8000);
document.addEventListener('visibilitychange',()=>{stamp=0;if(document.hidden){endInput();save()}});
function spot(x,y){
  return {x:clamp(x,3,W-3),y:clamp(y,G,H-4)};
}
function release(x,y,name) {
  if(name==='snack'){
    if(feeding.snacks.length+drops.filter(d=>d.kind==='snack').length>=8){
      toast('ひと休み。食べ終わるまで待ってね');return;
    }
    if(abs(x-friend.x)<16&&abs(y-friend.y+9*proportion)<16){
      x=friend.x-7*friend.face;y=friend.y+1;
    }
  }
  const at=spot(x,y);
  let span=.44;
  if(y<G)span+=min(.26,(G-y)*.0023);
  const from=min(y,at.y-55);
  drops.push({...at,from:max(from,0),life:0,span,kind:name,seed:floor(random()*24),size:8+floor(random()*5)});
  dirty=true;
}
function dust(x,y,colors,n=8,h=1) {
  for(let i=0;i<n;i++){
    const a=random()*PI*2,v=11+random()*32;
    particles.push({x,y,life:0,time:.23+random()*.29,color:colors[i%colors.length],s:random()>.64?2:1,
      vx:v*cos(a),vy:v*sin(a)*.3-23*h-random()*18*h,gravity:112*h});
  }
}
function glimmer(x,y,n=6){
  for(let i=0;i<n;i++)particles.push({x:x+(random()-.5)*21,y:y-random()*10,life:0,time:.7+random()*.51,color:i%2?'#fff8ae':'#ffffff',s:1,vx:(random()-.5)*7,vy:-12-random()*7,gravity:3,star:true});
}
function addObject(o){
  if(items.length>=450){
    toast('庭がいっぱいです。掃除機で場所を空けてください');
    return;
  }
  items.push(o);field.rocks(items);
}
function land(d) {
  let {x,y,kind,seed,size}=d;
  sfx.play(kind);
  if(kind==='snack'){
    targetFox=null;friend.move=0;feeding.add(x,y);
    dust(x,y,['#ffe590','#ffd17a'],5,.45);
    return;
  }
  edited=dirty=true;
  if(kind==='water') {
    field.add(x,y,kind);
    dust(x,y,['#1db2de','#f2fffe','#77fcff','#5087d3'],16,1.6);
    bursts.push({x,y,t:0});
    if(!feeding.busy&&abs(x-friend.x)<145&&abs(y-friend.y)<95)targetFox={x:x>friend.x?x-27:x+27,y:y+7};
  }else if(kind==='soil'){
    field.add(x,y,kind);
    dust(x,y,['#c17138','#f9aa59','#a24c37','#773936'],16);
  }else if(kind==='stone'){
    const seen=items.find(m=>m.kind==='stone'&&hypot(m.x-x,(m.y-y)*1.6)<8);
    if(seen){seen.size=min(21,seen.size+3);field.rocks(items)}
    else addObject(make('stone',x,y,size,seed));
    dust(x,y,['#c68646','#ffca7a','#ad5e42','#ffe89d'],11,.7);
  }else{
    const nearby=items.find(o=>o.kind!=='stone'&&hypot(o.x-x,(o.y-y)*1.65)<5);
    if(nearby){nearby.growth=min(1,nearby.growth+.15);glimmer(x,y)}
    else {
      // A seed thrown into a pond drifts onto the nearest bank.
      let baseX=x,baseY=y;
      if(field.depth(x,y)>.29){
        let bank=false;
        for(let radius=3;radius<=96&&!bank;radius+=3){
          for(let i=0;i<18;i++){
            const angle=i*2*PI/18+seed;
            const xx=x+cos(angle)*radius,yy=y+sin(angle)*radius*.5;
            if(yy>G&&yy<H-3&&xx>3&&xx<W-3&&field.depth(xx,yy)<.14){
              baseX=xx;baseY=yy;bank=true;break;
            }
          }
        }
      }
      const o=make('sprout',baseX,baseY,1,seed,0);
      o.originX=x;o.originY=y;
      addObject(o);
      dust(x,y,['#fffca0','#a0d853','#7da232','#f6b043'],7,.8);
    }
  }
}
function remove(x,y,instant=false){
  const r=25;
  let hit=field.vacuum(x,y,r);
  const distance=(o,py=o.y)=>hypot(x-o.x,(y-py)*1.52);
  feeding.remove(o=>distance(o)<r);
  items=items.filter(o=>{
    let near=distance(o)<r*.96;
    if(!near&&o.kind==='stone')near=distance(o,o.y-o.size*.6)<o.size+9;
    if(!near&&(o.kind==='palm'||o.kind==='acacia'))near=distance(o,o.y-(o.kind==='palm'?46:26)*o.growth*proportion)<18*o.growth;
    if(near){
      hit=true;dust(o.x,o.y,o.kind==='stone'?['#a89782','#745055']:['#e0d440','#59a937','#73972d'],10,.75);
    }
    return !near;
  });
  for(let i=drops.length-1;i>=0;i--)if(distance(drops[i])<r)drops.splice(i,1);
  if(hit){field.rocks(items);edited=dirty=true}
  for(let i=0;i<(instant?18:6);i++){
    let a=random()*PI*2;
    particles.push({x,y,life:0,time:.2+random()*.2,s:1+round(random()),color:i%3?'#fffada':'#ffce77',a,r:r*(.59+.51*random()),spin:true});
  }
}
function grow(dt){
  for(const o of items){
    if(o.kind==='stone'){
      if(o.moss<1){
        const wet=field.fertility(o.x,o.y).wet;
        o.moss=clamp(o.moss+(wet>.4?.034:-.012)*dt,0,.96);
      }
      continue;
    }
    if(o.static||o.growth>=1)continue;
    let {wet,dirt}=field.fertility(o.x,o.y),g=o.growth;
    // Wet sand and fertile soil produce different mature trees. A late
    // watering can still turn an emerging wildflower into a young tree.
    const moist=wet>.33;
    if(g>.12&&g<.57){
      if(moist&&dirt>.24)o.kind=o.seed%3===0?'palm':'acacia';
      else if(moist&&o.kind!=='acacia')o.kind='palm';
      else if(o.kind==='sprout')o.kind=o.seed%5===1?'bush':'flower';
    }
    o.growth=clamp(g+dt*(g<.2?.197:.079+.052*wet+.063*min(1,dirt)));
    if(g<.2&&o.growth>=.2){glimmer(o.x,o.y-4,4);sfx.play('bloom')}
    if(g<.93&&o.growth>=.93){
      glimmer(o.x,o.y-(o.kind==='palm'?43:o.kind==='acacia'?31:7),9);sfx.play('bloom');
    }
  }
}
function animate(dt){
  clock+=dt;dayTime+=dt*rate;
  accumulator+=dt*rate;
  if(dragging&&mouse){
    nextDrop-=dt;
    if(nextDrop<=0)doAction(mouse,false);
  }
  for(let i=drops.length-1;i>=0;i--){
    let d=drops[i];d.life+=dt;
    if(d.life>=d.span){land(d);drops.splice(i,1)}
  }
  for(let i=particles.length-1;i>=0;i--){
    let o=particles[i];o.life+=dt;
    if(o.life>o.time){particles.splice(i,1);continue}
    if(!o.spin){o.x+=dt*o.vx;o.y+=dt*o.vy;o.vy+=dt*o.gravity}
  }
  for(let i=bursts.length-1;i>=0;i--)if((bursts[i].t+=dt)>.94)bursts.splice(i,1);
  while(accumulator>=.05){field.step(.05);grow(.05);accumulator-=.05}
  if(feeding.busy){
    feeding.step(dt,friend,items);
  }else if(targetFox){
    let dx=targetFox.x-friend.x,dy=targetFox.y-friend.y,d=hypot(dx,dy);
    if(d>2){
      let xx=clamp(friend.x+dx*dt*27/d,50,506),yy=clamp(friend.y+dy*dt*27/d,163,283);
      if(field.depth(xx,yy)>.1||hypot(xx-friend.x,yy-friend.y)<dt*1)targetFox=null;
      else {friend.x=xx;friend.y=yy;friend.face=dx>0?-1:1;friend.move=1}
    }else targetFox=null;
  }else friend.move=0;
}

function doAction(at,first) {
  if(!at||!['drop','vacuum'].includes(dragging))return;
  if(!first&&dragging==='drop'&&tool==='snack')return;
  let {x,y}=at;
  if(dragging==='vacuum'){
    remove(x,y,first);nextDrop=.044;
  }else{
    release(x,y,tool);nextDrop=first?.33:tool==='water'?.135:tool==='soil'?.155:.24;
  }
  lastDrop={x,y};
}
function begin(e){
  if(modals()||e.button>2)return;
  e.preventDefault();
  document.activeElement?.blur();
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  mouse=point(e.clientX,e.clientY);mouse.touch=e.pointerType==='touch';
  if(pointers.size>=2){
    // A pending touch is cancelled when the gesture becomes a pinch.
    dragging='pinch';sfx.vacuum(false);
    const [a,b]=Array.from(pointers.values());
    const px=(a.x+b.x)*.5,py=(a.y+b.y)*.5;
    pinch={d:max(1,hypot(a.x-b.x,a.y-b.y)),zoom:cam.zoom,pos:point(px,py)};
    if(drops.length&&drops.at(-1).life<.21&&mouse.touch)drops.pop();
    return;
  }
  if(e.button===1||space||e.shiftKey){
    dragging='pan';pan={...mouse};canvas.classList.add('move');return;
  }
  if(stopped)pause(false);
  dragging=e.button===2||tool==='vacuum'?'vacuum':'drop';
  if(dragging==='vacuum')sfx.vacuum(true);
  doAction(mouse,true);
}
function move(e){
  if(pointers.has(e.pointerId))pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(dragging==='pinch'){
    if(pointers.size<2)return;
    const [a,b]=Array.from(pointers.values());
    anchor((a.x+b.x)/2,(a.y+b.y)/2,pinch.zoom*hypot(a.x-b.x,a.y-b.y)/pinch.d,pinch.pos);
    return;
  }
  mouse=point(e.clientX,e.clientY);
  mouse.touch=e.pointerType==='touch';
  canvas.classList.toggle('over',!mouse.touch);
  if(dragging==='pan'){
    anchor(e.clientX,e.clientY,cam.zoom,pan);return;
  }
  if(lastDrop&&dragging&&!(tool==='snack'&&dragging==='drop')){
    const d=hypot(mouse.x-lastDrop.x,(mouse.y-lastDrop.y)*1.47);
    const spacing=dragging==='vacuum'?11:tool==='stone'?16:tool==='seed'?18:11;
    if(d>spacing){
      let start=lastDrop,steps=min(40,floor(d/spacing));
      for(let j=1;j<=steps;j++)doAction({x:start.x+(mouse.x-start.x)*j/steps,y:start.y+(mouse.y-start.y)*j/steps},false);
    }
  }
}
function endInput(){
  dragging='';lastDrop=pan=pinch=null;pointers.clear();sfx.vacuum(false);
  if(mouse?.touch)mouse=null;
  if(!space)canvas.classList.remove('move');
}
function end(e) {
  pointers.delete(e.pointerId);
  if(!pointers.size)endInput();
}
canvas.addEventListener('pointerdown',begin);
canvas.addEventListener('pointermove',move);
canvas.addEventListener('pointerup',end);
canvas.addEventListener('pointercancel',end);
canvas.addEventListener('lostpointercapture',end);
canvas.addEventListener('pointerleave',()=>{if(!dragging)mouse=null});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  const scale=e.deltaMode===1?16:e.deltaMode===2?height:1;
  anchor(e.clientX,e.clientY,cam.zoom*Math.exp(clamp(-e.deltaY*scale*.0014,-.45,.45)));
  mouse=point(e.clientX,e.clientY);
},{passive:false});
window.addEventListener('blur',()=>{space=false;mouse=null;endInput()});
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||modals())return;
  if(e.code==='Space'&&document.activeElement.tagName!=='BUTTON'){e.preventDefault();space=true;canvas.classList.add('move')}
  if(e.repeat)return;
  if(['1','2','3','4','5'].includes(e.key))choose(lookup[Number(e.key)-1]);
  if(e.key==='0'||e.key==='Escape')home();
  if(e.code==='KeyH')show('#info');
  if(e.code==='KeyP')pause();
  if(e.code==='KeyM')$('#sound').click();
});
window.addEventListener('keyup',e=>{if(e.code==='Space'){space=false;if(dragging!=='pan')canvas.classList.remove('move')}});
function fallout(c,d) {
  const q=d.life/d.span,y=d.from+(d.y-d.from)*q*q,x=d.x;
  const radius=round((d.kind==='stone'?8:6)*(.6+q*.6));
  oval(c,x,d.y,radius,round(radius*.45),'#713b3e5d');
  if(d.kind==='water'){
    pixel(c,x,y-13,'#ddffff',1,6);
    pixel(c,x-2,y-10,'#70e2fb',1,4);
  }
  let size=d.kind==='snack'?14:d.kind==='seed'?11:d.kind==='stone'?d.size*2+2:16;
  c.drawImage(glyphs[d.kind],round(x-size/2),round(y-size*.8),size,size);
}
function drawSnacks(){
  for(let i=feeding.snacks.length-1;i>=0;i--){
    const food=feeding.snacks[i];
    const t=(food.bounce||0)/.35;
    const x=round(t?food.x+(food.fromX-food.x)*t:food.x);
    const y=round(t?food.y+(food.fromY-food.y)*t-9*sin(PI*t):food.y);
    const eating=i===0&&feeding.state==='eat';
    const size=eating?max(3,13-3*floor(feeding.progress*3.9)):13;
    c.setTransform(1,0,0,proportion,0,round(y*(1-proportion)));
    oval(c,x,y,round(size*.62),2,'#87363477');
    // Keep the meaty end within reach and the bone visible past the muzzle.
    c.translate(x,y);
    if(eating)c.scale(-friend.face,1);
    c.drawImage(glyphs.snack,(eating?4:0)-round(size*.5),-size+1,size,size);
    if(!eating&&!t){
      const a=sin(5*clock+i);
      if(a>.25){
        pixel(c,x+5,y-14,'#fffbd0',3);
        pixel(c,x+6,y-15,'#fffbd0',1,3);
      }
    }
    c.resetTransform();
  }
}
function effects(c) {
  for(let d of drops)fallout(c,d);
  for(let p of particles){
    let fraction=p.life/p.time;
    if(p.spin){
      const a=p.a+fraction*5.1,r=p.r*(1-fraction);
      pixel(c,p.x+cos(a)*r,p.y+sin(a)*r*.6-9*fraction,p.color,p.s,p.s);
    }else if(p.star){
      const length=round(sin(fraction*PI)*2);
      pixel(c,p.x-length,p.y,p.color,length*2+1);
      pixel(c,p.x,p.y-length,p.color,1,length*2+1);
    }else pixel(c,p.x,p.y,p.color,p.s,p.s);
  }
  for(let b of bursts){
    c.globalAlpha=1-b.t/.94;
    for(let i=0;i<74;i++){
      if(i%13===0)continue;
      let r=4+24*sqrt(b.t),a=i/74*PI*2;
      pixel(c,b.x+r*cos(a),b.y+r*.46*sin(a),'#e9ffff',2);
    }
  }
  c.globalAlpha=1;
}
function grass(t) {
  // Reeds, grasses and wildflowers form gradually on the moist banks.
  for(let y=G+2;y<H-1;y+=4){
    for(let x=1;x<W;x+=6){
      let j=((y*6749)^(x*4331))%103;
      let xx=x+j%5, yy=y+j%4;
      let g=field.green(xx,yy);
      if(g<.36||j>g*91||field.depth(xx,yy)>.085)continue;
      let h=1+floor(g*(j%6)),sway=round(sin(t*1.9+x)*.7);
      pixel(c,xx-2,yy,'#6e802c',5);
      for(let i=0;i<h;i++){
        pixel(c,xx+sway*floor(i*.25),yy-i,i<h-1?'#58892a':'#e8ec51');
        if(i<h-1)pixel(c,xx-1-floor(i*.55),yy-i,'#809d24');
        if(i>0)pixel(c,xx+floor(i*.68),yy-i+1,'#c0dc37');
      }
      if(j%9===0&&g>.67)pixel(c,xx,yy-h,j%2?'#fff5ae':'#ffbd26',2,2);
    }
  }
}
function drawCursor(c){
  if(!mouse||mouse.touch||space||modals()||dragging==='pinch'||dragging==='pan')return;
  let {x,y}=mouse,vac=dragging==='vacuum'||tool==='vacuum';
  if(!vac&&tool==='snack'&&dragging!=='drop'&&feeding.busy&&
    (hypot(x-friend.x,y-friend.y+9*proportion)<28||
     feeding.snacks.some(s=>hypot(x-s.x,y-s.y)<11)))return;
  const sy=vac?y:clamp(y,G,H-4),rx=vac?25:tool==='seed'||tool==='snack'?8:13;
  for(let i=0;i<40;i++){
    if(i%4===0)continue;
    let a=i/40*PI*2+clock*(vac?1.6:.35);
    let xx=x+rx*cos(a),yy=sy+rx*sin(a)*(vac?.55:.45);
    pixel(c,xx,yy+1,'#612d3572',2);
    pixel(c,xx,yy,vac?'#fff396':'#ffffef',2);
  }
  if(!vac&&sy>y+3)for(let i=y+7;i<sy-5;i+=5)pixel(c,x,i,'#ffffe6');
  pixel(c,x-3,y,'#703940',7,2);pixel(c,x,y-3,'#703940',2,7);
  pixel(c,x-3,y-1,'#fff8e6',7);pixel(c,x,y-3,'#fff8e6',1,6);
}
function drawFriend(){
  petCtx.clearRect(0,0,pet.width,pet.height);
  sprites.fox(petCtx,petOrigin.x,petOrigin.y,clock,friend.face,friend.move?'run':feeding.state,feeding.progress);
  const x=round(layout.left+friend.x*layout.sx-layout.pivotX);
  const y=round(layout.top+friend.y*layout.sy-layout.pivotY);
  pet.style.transform='translate('+x+'px,'+y+'px)';
}
let terrain;
function draw(){
  c.clearRect(0,0,W,H);
  if(lastMap<0||clock-lastMap>=.105||dirty){
    terrain=field.render(clock);lastMap=clock;dirty=false;
  }
  c.drawImage(terrain,0,field.Y);
  sprites.birds(c,clock);grass(clock);
  items.sort((a,b)=>a.y-b.y);
  for(let o of items)sprites.shade(c,o);
  let butterflies=0;
  for(let o of items){
    c.setTransform(1,0,0,proportion,0,round(o.y*(1-proportion)));
    if(o.kind==='stone')sprites.stone(c,o,clock);
    else{
      let {x,y}=o;
      if(o.growth<.16&&o.originX!=null){
        let t=clamp(o.growth/.16);x=o.originX+(o.x-o.originX)*t;y=o.originY+(o.y-o.originY)*t;
      }
      drawPlant(c,o.kind,x,y,o.growth,o.seed,clock);
    }
  }
  c.resetTransform();
  for(let o of items)if(o.kind==='flower'&&o.growth>.72&&butterflies<7){
    if(++butterflies%2)sprites.butterfly(c,o.x,o.y-3,clock,o.seed);
  }
  drawSnacks();
  drawFriend();
  fx.clearRect(0,0,W,H);
  // Light sand carried by a breeze.
  for(let i=0;i<31;i++){
    const x=(i*317.21+clock*(9+i%9))%(W+40)-20;
    const y=151+(i*193.1%156)+sin(clock*.98+i)*1.8;
    if(field.depth(x,y)>.04)continue;
    pixel(fx,x,y,'#fff2a68b',i%6===1?4:1);
  }
  effects(fx);drawCursor(fx);
}
// Only the moving sprites need to be drawn each frame. The high resolution
// illustration is refreshed on resize, pan or zoom. Extra vertical space
// goes into the sky and sand to keep the sun round in a tall viewport.
function landscape(){
  if(!desert.naturalWidth)return;
  const x0=round((width*.5-cam.x*cam.sx)*ratio),y0=round((height*.5-cam.y*cam.sy)*ratio);
  const sw=Math.ceil(W*cam.sx*ratio),sh=Math.ceil(H*cam.sy*ratio);
  const {naturalWidth:w,naturalHeight:h}=desert;
  const k=cam.sx/cam.sy, center=.165;
  const a=round(.09*h),b=round(.238*h),m=round(.438*h);
  const da=round(sh*(center+(.09-center)*k)),db=round(sh*(center+(.238-center)*k)),dm=round(sh*.438);
  view.imageSmoothingEnabled=cam.zoom<1.23;
  function strip(a,b,da,db){view.drawImage(desert,0,a,w,b-a,x0,y0+da,sw,db-da)}
  strip(0,a,0,da);strip(a,b,da,db);strip(b,m,db,dm);strip(m,h,dm,sh);
}
let prior=0;
function loop(now){
  requestAnimationFrame(loop);
  if(now-prior<1000/62)return;
  prior=now;
  const dt=stamp===0?0:min(.16,(now-stamp)*.001);stamp=now;
  if(!stopped&&!modals())animate(dt);
  draw();
}
desert.onload=landscape;
requestAnimationFrame(loop);
})();
