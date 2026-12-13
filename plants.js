// Ground-relative, palette-indexed sprites. The art changes at a lower cadence
// than the simulation, so a garden full of mature plants costs only one blit each.
(() => {
  'use strict';
  const sprites = new Map();
  const wood = ['#522e42','#753a3e','#a7533b','#d87b40','#f4ac54','#ffe080'];
  const green = ['#163f3d','#16564a','#18804f','#46a742','#84ca3c','#bfdf46','#fff07a'];
  const moss = ['#214744','#246641','#49933a','#77b337','#adc92e','#e7df4b','#fff18b'];
  const petals = [
    ['#8f3840','#e83835','#ff7350','#ffcc74'],
    ['#873c69','#ce3568','#ff6593','#ffb786'],
    ['#af5029','#ff9027','#ffe046','#fff6ac'],
    ['#765383','#c47490','#fff5db','#ffffff']
  ];
  const I = Math.round;
  const sat = n => Math.min(1, Math.max(0, n));
  const smooth = n => (n = sat(n), n*n*(3-2*n));

  function paint(kind, g, seed, wind) {
    const side = seed % 2 ? 1 : -1;
    const variant = seed >> 1;
    const rows = new Map();
    let state = (seed + 271) * 719;
    function random() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    }
    function dot(x,y,col) {
      y = I(y);
      if (!rows.has(y)) rows.set(y, new Map());
      rows.get(y).set(I(x), col);
    }
    function bar(x,y,length,col) {
      for (let i=0;i<I(length);i++) dot(I(x)+i, y, col);
    }
    function stroke(x, y, endX, endY, col) {
      const n = Math.max(Math.abs(I(x)-I(endX)),Math.abs(I(y)-I(endY)),1);
      for (let i=0;i<=n;i++) dot(x+(endX-x)*i/n, y+(endY-y)*i/n, col);
    }
    function blade(x, y, dx, dy, w, p=green, light=0) {
      const n = Math.max(1,I(Math.hypot(dx,dy)));
      for(let i=0; i<=n; i++) {
        const t=i/n, u=x+dx*t, v=y-dy*(t+.82*t*(1-t)), b=I(w*Math.sin(t*3.25));
        bar(u-b,v,2*b+1,p[light+1]);
        if (b>0) bar(u-b,v,b,p[light+3]);
        if (t>.75) dot(u,v,p[light+4]);
      }
    }
    function grass(x, y, size, p=moss) {
      const leaves = [[-8,4],[-4,7],[1,9],[5,7],[8,3],[-6,2],[-2,5],[3,5],[6,2]];
      leaves.forEach(([dx,dy],i) => {
        const scale = size * (.76+random()*.36);
        blade(x+dx*size*.38,y+(i>4?1:0),dx*scale+wind*size*.6,dy*scale,
          (i<5?1.42:1.05)*Math.sqrt(size),p, i<5 ? 0 : i%2+1);
      });
      bar(x-2,y+1,3,p[2]);
      dot(x+2,y,p[4]);
    }
    function bloom(x,y,color,large) {
      const p=petals[color%petals.length];
      if(large) {
        bar(x-1,y-2,3,p[1]);
        bar(x-2,y-1,5,p[2]);
        bar(x-2,y,5,p[1]);
        bar(x-1,y+1,3,p[0]);
        dot(x-1,y-2,p[3]); dot(x-2,y,p[3]);
        dot(x,y-1,'#fff696'); dot(x,y,'#ffb334'); dot(x+1,y+1,p[1]);
      } else {
        bar(x-1,y,3,p[1]); dot(x,y+1,p[0]); dot(x,y-1,p[2]); dot(x-1,y,p[3]); dot(x,y,'#ffe263');
      }
    }
    function flower() {
      const size = .35+g*.65;
      const tall = 10+variant%4;
      const tips = [[-6,6],[5,9],[-2,tall],[2,5]];
      const stems = tips.map(([dx,dy],i) => {
        const x = I((dx*side+wind*(i===2?1:.5))*size), y = -I(dy*size);
        stroke(0,0,x*.6,y*.6,green[0]); stroke(x*.6,y*.6,x,y,green[1]);
        stroke(x*.4-1,y*.4,x-1,y,green[3]);
        if(g>.55) blade(x*.55,y*.55,(i%2?3:-3)*side,3,1,moss,1);
        return [x,y];
      });
      grass(0,0,size*.68);
      stems.forEach(([x,y],i) => {
        if(g>.65+(i===2?-.1:i*.06)) bloom(x,y,(seed+(i===0?2:0))%4,i===2||i===1);
        else { dot(x,y,moss[5]); dot(x,y-1,green[3]); }
      });
    }

    // An umbrella canopy is built out of irregular stepped boughs, from
    // the cool underside to the sunlit north-west rim of each leaf cluster.
    function crown(x,y,r,p,depth=0) {
      r = Math.max(2,r);
      const h=I(r*.67);
      for(let j=-h;j<=h;j++) {
        const w=Math.sqrt(1-(j/(h+.4))**2)*r;
        const a=I(-w+random()*1.8), b=I(w-random()*1.8);
        for(let i=a;i<=b;i++) {
          const shade = sat(.49 - .42*j/h - .21*i/r + random()*.23 - depth*.13);
          dot(x+i,y+j,p[Math.min(5,Math.floor(shade*5.3))]);
        }
      }
      for(let i=0;i<r*1.5;i++) {
        const offX=(random()-.5)*1.7*r;
        const offY=(random()-.5)*1.5*h;
        const z=Math.min(6,Math.max(1,I(3.5-offY/h*2-offX/r-depth+random())));
        bar(x+offX,y+offY,1+random()*2,p[z]);
        if(z>=4) dot(x+offX+1,y+offY-1,p[z-1]);
      }
    }
    function bush() {
      const s=.25+.75*g;
      const spread = 5+variant%3;
      const groups = [[-spread,-5,5],[spread,-4,6],[0,-8,7],[-2,-3,6],[4,-2,4]];
      groups.forEach(([dx,dy,r],i) => crown((dx*side+wind*(i===2?1:.3))*s,dy*s,r*s,seed%3?green:moss, i===2?0:1));
      grass(-spread*s,0,s*.48);
      grass(spread*s,0,s*.42,green);
      if (g>.82 && seed%3) {
        bloom(-4*side,-6,variant,false);
        bloom(3*side+wind,-9,variant,false);
        bloom(7*side,-4,variant,false);
      }
    }

    function acacia() {
      const h = I(g*(22+variant%4)), w = Math.max(2,I(4*g));
      const s = .32+.68*g;
      const center = I(side*4*g);
      for(let j=0;j<=h;j++) {
        const t=j/h;
        const x=I(center*(t+.58*Math.sin(t*5.4))), b=Math.max(1,I(w*(1-.67*t)+2*Math.exp(-j*.7)));
        bar(x-b,-j,b*2,wood[0]);
        bar(x-b,-j,b+1,wood[2]);
        if(b>=2) dot(x-b+1,-j,wood[4]);
        if (j%5===1) dot(x,-j,wood[3]);
      }
      [[-16,-4],[-10,1],[13,-4],[17,1],[4,-7]].forEach(([dx,dy],i)=>{
        const x=center+dx*s,y=-h+dy*g;
        const base= -h*(i%2?.72:.5), mid=(base+y)/2;
        for(let j=0;j<3;j++) {
          stroke(center*.6-j,base,x*.65-j,mid,wood[j+1]);
          stroke(x*.65-j,mid,x-j,y,wood[j+1]);
        }
      });
      const groups=[[-17,0,7],[-9,0,9],[12,0,9],[18,0,6],[3,-2,10],
                    [-12,-4,7],[12,-5,8],[-3,-7,9],[5,-6,8],
                    [-5,-2,6],[9,-1,6],[-20,0,5]];
      groups.forEach(([dx,dy,r],i)=>{
        const x = center+(dx*side+wind*(i%3===2?1:.35))*s;
        crown(x,-h+dy*g,r*s,variant%2?moss:green,i<5?2:i<9?0:1);
      });
      grass(3,0,.72*s,moss); grass(-4,0,.52*s);
    }

    function palm() {
      const height = I(g*(42 + (variant*7)%9));
      const lean = side*(6+variant%6)*g;
      const trunkX = t => I(lean*t*t + wind*.5*t*t);
      for (let j=0;j<=height;j++) {
        const t=j/height, x=trunkX(t);
        const b = Math.max(1,I((1.4+g*1.7)*(1-.46*t)+Math.exp(-j*.6)*2));
        const ring = (height-j)%5;
        const left = x-b-(ring===2?1:0), right=x+b+(ring===1?1:0);
        bar(left,-j,right-left+1,wood[0]);
        bar(left+1,-j,right-left-1,wood[ring===4?1:2]);
        bar(left+1,-j,b,wood[ring===4?2:ring===0?5:4]);
        if (b>=2) dot(x,-j,wood[ring===3?1:3]);
        if (ring===1) dot(left,-j,wood[3]);
        if (ring===4) dot(left+1,-j,wood[1]);
        if (ring===0) dot(x+1,-j,wood[2]);
      }
      const cx=trunkX(1),cy=-height, size=.25+.75*g;
      // Each leaf has a separate arc, central rib and combs of blade tips.
      function frond(d,length,drop,arch,width,light,phase) {
        const p=green;
        const l=I(length*size), z=drop*size+wind*d*.65;
        const ridge = t => cy+z*t - 4*arch*size*t*(1-t);
        const arc = i => ridge(i/l);
        const x = i => cx+d*i;
        const band = k => p[Math.max(0,Math.min(6,k+light))];
        for (let j=0;j<=l;j++) {
          const t=j/l, y=arc(j);
          const thick=I(size*width*Math.pow(Math.sin(t*3.14),.72));
          const tooth=(j+phase)%4;
          const depth = thick+I((tooth===0?-2:tooth===1?1:0)*size);
          const vx=x(j),vy=y+depth;
          if (depth<=0) continue;
          stroke(vx,y,vx-d*I(depth*.32),vy,band(0));
          stroke(vx,y,vx-d*I(depth*.25),vy-1,band(tooth===0?1:2));
          if(tooth===1) stroke(vx,y,vx-d*I(depth*.21),vy-2,band(3));
        }
        for (let j=0;j<l;j++) {
          const t=j/l, y=arc(j), next=arc(j+1), tooth=(j+phase)%4;
          stroke(x(j),y,x(j+1),next,band(tooth===0?3:4));
          if(t>.12&&t<.83) {
            stroke(x(j),y-1,x(j+1),next-1,band(tooth===0?4:3));
            if (tooth===2 && size>.7) dot(x(j),y-2,band(5));
          }
        }
      }
      const d=side;
      frond(d,19,11,6,5,-1,1);
      frond(-d,17,13,7,5,-1,0);
      const tilt = variant%3;
      frond(-d,10+tilt,-13,5,6,0,0);
      frond(d,7+tilt,-13,6,6,0,0);
      frond(-d,5,-11,4,5,1,0);
      for (let i=0; i<17; i++) {
        const x=cx+d*I((i*i/45+wind*i/14)*size);
        const y=cy-I(i*size);
        const b=I(Math.sin(i*.17+.36)*size*3.5);
        bar(x-b,y,b*2+1,green[1]);
        bar(x-b,y,b,green[i%3?3:2]);
        if(i>5) dot(x-b-1,y,green[i%3?4:5]);
      }
      frond(d,15+tilt,-8,9,5,1,1);
      frond(-d,20-tilt,-4,10,7,0,2);
      frond(d,25+tilt,2+tilt,9,7,0,1);
      frond(-d,25,5-tilt,10,6,1,3);
      frond(-d,12,15,7,5,0,0);
      frond(d,15+tilt,14,9,6,0,2);
      frond(-d,8,11,8,4,0,1);
      if(g>.69) {
        [[-3,2],[2,2],[0,5]].forEach(([ox,oy])=>{
          const x=cx+ox,y=cy+oy;
          bar(x-1,y-2,3,wood[0]);
          for(let j=-1;j<=1;j++) bar(x-2,y+j,5,wood[0]);
          bar(x-1,y+2,3,wood[0]);
          bar(x-1,y-1,3,wood[3]);bar(x-1,y,3,wood[2]);bar(x-1,y+1,3,wood[1]);
          dot(x-1,y-1,wood[5]);
        });
      }
      grass(-4*size,0,size*.88,green);
      grass(4*size,0,size*.69);
      grass(-1,0,size*.51,moss);
    }

    function sprout(s) {
      const h=I(s*6+1),x=I(wind*s);
      stroke(0,0,x,-h,green[0]); stroke(-1,0,x-1,-h,green[3]);
      const leaf = (d,w,rise)=>{
        const l=Math.max(1,I(w*s));
        for(let j=0;j<l;j++) {
          const t=j/l,u=x+d*j,v=-h-I(rise*s*t*(1.9-.9*t));
          const a=I(2*s*Math.sin(3.14*t));
          for(let k=-a;k<=a;k++) dot(u,v+k,green[k===a?1:k===-a?5:k<0?4:3]);
        }
      };
      leaf(side,7,4);leaf(-side,6,2);
      bar(-2,0,4,wood[2]); dot(-1,-1,wood[4]);
    }
    if (g<.05) {
      bar(-2,0,4,wood[0]);bar(-1,-1,3,wood[2]);dot(0,-2,wood[3]);dot(-1,-1,wood[5]);
    } else if (g<.25||kind==='sprout') sprout(.2+.8*sat((g-.05)/.21));
    else {
      g=.18+.82*smooth((g-.25)/.75);
      if(kind==='palm') palm();
      else if(kind==='acacia') acacia();
      else if(kind==='flower') flower();
      else bush();
    }
    let minX=0,maxX=0,minY=0,maxY=0;
    rows.forEach((row,y)=>{
      minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      row.forEach((col,x)=>{minX=Math.min(minX,x);maxX=Math.max(maxX,x);});
    });
    const canvas=document.createElement('canvas');
    canvas.width=maxX-minX+1;
    canvas.height=maxY-minY+1;
    const c=canvas.getContext('2d');
    rows.forEach((row,y)=>row.forEach((col,x)=>{
      c.fillStyle=col;c.fillRect(x-minX,y-minY,1,1);
    }));
    return {canvas,minX,minY};
  }

  window.drawPlant = function drawPlant(ctx,kind,x,y,growth,seed,seconds) {
    const s=(seed>>>0)%24;
    const g=I(sat(growth)*40);
    const wind=I(Math.sin(seconds*1.8+s*2.3)*.85+Math.sin(seconds*.6+s)*.15);
    const key=kind+':'+g+':'+s+':'+wind;
    let sprite=sprites.get(key);
    if(!sprite) {
      if(sprites.size>=640) sprites.delete(sprites.keys().next().value);
      sprite=paint(kind,g/40,s,wind);
      sprites.set(key,sprite);
    }
    ctx.drawImage(sprite.canvas,I(x)+sprite.minX,I(y)+sprite.minY);
  };
})();
