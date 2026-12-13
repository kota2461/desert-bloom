// Treats and animation belong to the current visit, separate from planted items.
(() => {
'use strict';
const {round,abs,min,max,hypot}=Math;
const left=14, top=148, columns=134, rows=51, area=columns*rows;
const neighbors=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
const X=i=>left+(i%columns)*4, Y=i=>top+Math.floor(i/columns)*3;
const clamp=(i,n)=>min(n-1,max(0,round(i)));
const index=(x,y)=>clamp((x-left)/4,columns)+clamp((y-top)/3,rows)*columns;
function walkable(depth,stones,x,y) {
  if(depth(x,y)>.08)return false;
  for(const s of stones){
    const dx=s.x-x,dy=s.y-y;
    if(dx*dx+dy*dy*3<(s.size+2)**2)return false;
  }
  return true;
}
// Flood the accessible part of the sand, including both sides of the food.
// An unreachable snack (e.g. in the pond) is moved to the nearest reachable bank.
function route(friend,food,depth,stones){
  // A treat offered at the muzzle needs no navigation or grid snapping.
  if(abs(food.x-friend.x)<=11&&abs(food.y-friend.y)<=4){
    const face=food.x===friend.x?friend.face:food.x<friend.x?1:-1;
    const x=friend.x-face*7,y=friend.y+1;
    if(walkable(depth,stones,x,y))return {path:[],face,x,y};
  }
  const start=index(friend.x,friend.y);
  const queue=new Int16Array(area), parent=new Int16Array(area), floor=new Uint8Array(area);
  parent.fill(-1);
  for(let i=0;i<area;i++)floor[i]=walkable(depth,stones,X(i),Y(i))?1:0;
  let end=start,face=friend.face,best=Infinity,tail=1;
  queue[0]=start;parent[start]=start;
  for(let head=0;head<tail;head++){
    const here=queue[head],x=X(here),y=Y(here);
    for(const side of [1,-1]){
      const tx=x-side*7,ty=y+1;
      const cost=(food.x-tx)**2+2*(food.y-ty)**2;
      if(cost<best&&walkable(depth,stones,tx,ty)){
        best=cost;end=here;face=side;
      }
    }
    if(best<.5)break;
    for(const [dx,dy] of neighbors){
      const i=here+dy*columns+dx;
      if(!floor[i]||parent[i]!==-1||abs(X(i)-x)>4)continue;
      if(dx&&dy&&(!floor[here+dx]||!floor[here+dy*columns]))continue;
      parent[i]=here;queue[tail++]=i;
    }
  }
  const points=[];
  for(let i=end;i!==start;i=parent[i])points.push({x:X(i),y:Y(i)});
  if(!points.length)points.push({x:X(start),y:Y(start)});
  // Skip unnecessary grid turns without cutting across a pond.
  const path=[];
  let a=friend;
  while(points.length){
    let n=0;
    for(;n<points.length-1;n++){
      const p=points[n],dx=p.x-a.x,dy=p.y-a.y,k=Math.ceil(hypot(dx,dy)/1.8);
      let clear=true;
      for(let j=1;j<k;j++)if(!walkable(depth,stones,a.x+dx*j/k,a.y+dy*j/k)){clear=false;break}
      if(clear)break;
    }
    a=points[n];path.push(a);
    points.length=n;
  }
  return {path,face,x:X(end)-face*7,y:Y(end)+1};
}
function makeFeeding(depth,emit) {
  const snacks=[];
  let state='idle',elapsed=0,plan=null,bites=0,check=0;
  const api={
    snacks,
    get state(){return state},
    get progress(){return state==='eat'?min(1,elapsed/1.45):state==='happy'?min(1,elapsed/1.85):0},
    get busy(){return snacks.length>0||state==='happy'},
    add(x,y){snacks.push({x,y})},
    remove(inside){
      for(let i=snacks.length-1;i>=0;i--)if(inside(snacks[i])){
        snacks.splice(i,1);
        if(i===0&&state!=='happy'){state='idle';plan=null}
      }
    },
    step(dt,friend,items){
      elapsed+=dt;
      if(state==='happy'){
        if(elapsed>=1.85)state='idle';
        return;
      }
      const food=snacks[0];
      if(!food)return;
      if(state==='eat'){
        while(bites<3&&elapsed>=[.24,.68,1.12][bites]){
          bites++;emit('nibble',food);
        }
        if(elapsed>=1.45){
          snacks.shift();plan=null;state='happy';elapsed=0;
          emit('happy',friend);
        }
        return;
      }
      // Recheck moving water just ahead of the fox. The route is only
      // rebuilt when an obstacle actually intersects the current path.
      check-=dt;
      if(!plan||check<=0){
        const stones=items.filter(o=>o.kind==='stone');
        const near=plan?.path[0];
        const dx=near?near.x-friend.x:0,dy=near?near.y-friend.y:0;
        const ahead=min(1,12/(hypot(dx,dy)||1));
        if(!plan||!walkable(depth,stones,friend.x+dx*ahead,friend.y+dy*ahead)
          ||!walkable(depth,stones,food.x,food.y)){
          plan=route(friend,food,depth,stones);
          if(hypot(food.x-plan.x,food.y-plan.y)>4){
            food.fromX=food.x;food.fromY=food.y;food.bounce=.35;
          }
          food.x=plan.x;food.y=plan.y;
        }
        check=.15;
      }
      if(food.bounce>0)food.bounce=max(0,food.bounce-dt);
      state='run';
      let budget=dt*86;
      while(plan.path.length&&budget>0){
        const p=plan.path[0],dx=p.x-friend.x,dy=p.y-friend.y;
        if(abs(dx)>.3)friend.face=dx>0?-1:1;
        const distance=hypot(dx,dy*1.18);
        if(distance<=budget){
          friend.x=p.x;friend.y=p.y;budget-=distance;plan.path.shift();
        }else{
          friend.x+=budget*dx/distance;friend.y+=budget*dy/distance;budget=0;
        }
      }
      if(!plan.path.length&&!food.bounce){
        friend.face=plan.face;state='eat';elapsed=0;bites=0;
      }
    }
  };
  return api;
}
window.makeFeeding=makeFeeding;
})();
