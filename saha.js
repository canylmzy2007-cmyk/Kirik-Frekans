"use strict";
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2, dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function seedRandom(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};}
const SOLID=0, DETAIL=1, PYRAMID=2;
const TEAM=["#39badb","#e9774e"];
const MAPS={valley:{name:"Karadere Rölesi",labels:["Kereste","Röle","Atölye"]},harbor:{name:"Tuzla Tersanesi",labels:["Antrepo","Gümrük","Kuru havuz"]}};
function buildMap(id){
 const port=id==="harbor",rng=seedRandom(port?9241:79268),geo=[[],[],[]],walls=[],grid=new Map(),bounds=60;
 const flags=(port?[[-24,16],[0,-5],[26,15]]:[[-27,9],[0,-9],[27,6]]).map(([x,z],i)=>({x,z,letter:"ABC"[i],name:MAPS[id].labels[i],value:0,owner:-1}));
 const ground=port?"#929486":"#a0a679";
 function block(x,y,z,w,h,d,c,k=0,ry=0,rx=0,rz=0){geo[k].push([x,y,z,w,h,d,c,ry,rx,rz]);}
 function solid(x,z,w,h,d,c){block(x,h/2,z,w,h,d,c);walls.push({x,z,w:w/2,d:d/2,h});}
 function rod(a,b,width,c,k=DETAIL){
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz);
   block((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,width,l,c,k,Math.atan2(dx,dz),-Math.asin(dy/l),0);
 }
 function rectangle(x,z,w,d,c,alt=.022){block(x,alt,z,w,.025,d,c);}
 function road(x,z,w,d){rectangle(x,z,w,d,port?"#727a78":"#bcaf86");}
 function cabin(x,z,w,d,h,c,roof){
   solid(x,z,w,h,d,c);block(x,h+.22,z,w+.72,.44,d+.72,roof);
   block(x,.39,z,w+.13,.65,d+.13,"#626c64");
   for(const sig of [-1,1]){
     for(let i=0;i<2;i++){const xx=x+(i-.5)*w*.52;block(xx,h*.58,z+sig*(d*.5+.025),w*.22,h*.29,.075,"#384e50");block(xx,h*.43,z+sig*(d*.5+.09),w*.24,.14,.18,"#c4bfa3",DETAIL);block(xx,h*.58,z+sig*(d*.5+.07),.11,h*.29,.08,"#a6a793",DETAIL);}
     block(x+sig*(w/2+.035),h*.48,z,.08,h*.75,d*.25,"#677c72");
   }
   block(x-w*.23,h+.67,z+d*.13,1.5,.52,1.15,"#7b8278",DETAIL);
 }
 function crate(x,z,size=2.4,color="#98794e"){
   solid(x,z,size,size*.86,size*.86,color);
   for(const s of [-1,1]){
    block(x+s*size*.34,size*.44,z,.16,size*.88,size*.89,"#675f49",DETAIL);
    block(x,size*.76,z+s*size*.44,size*.96,.14,.07,"#beb083",DETAIL);}
 }
 function barrier(x,z,w,d){solid(x,z,w,1.13,d,"#a7a896");block(x,.25,z,w+.20,.35,d+.14,"#8a9082");for(let i=-w*.34;i<w*.45;i+=1.25)block(x+i,.89,z+d*.51,.44,.24,.07,"#c6aa60",DETAIL);}
 function tower(x,z,h){
  for(const a of [-1,1])for(const b of [-1,1]){
    const xx=x+a*2.1,zz=z+b*2.1;
    solid(xx,zz,.9,.75,.9,"#8e9385");
    for(let j=0;j<5;j++){let f=j/5,g=(j+1)/5,c=j%2?"#dedbc0":"#bf6241";
      rod([x+a*(2.1-f*1.52),h*f+.55,z+b*(2.1-f*1.52)],[x+a*(2.1-g*1.52),h*g+.55,z+b*(2.1-g*1.52)],.30,c,SOLID);
      rod([x+a*(2.1-f*1.52),h*f+.55,z+b*(2.1-f*1.52)],[x-a*(2.1-g*1.52),h*g+.55,z+b*(2.1-g*1.52)],.11,c,DETAIL);
      rod([x+a*(2.1-f*1.52),h*f+.55,z+b*(2.1-f*1.52)],[x+a*(2.1-g*1.52),h*g+.55,z-b*(2.1-g*1.52)],.11,c,DETAIL);
    }}
  block(x,h+.5,z,2.2,.35,2.2,"#d6c69e");block(x,h+2.0,z,.13,3,.13,"#a6aba0");
  block(x,h-3.5,z+1,1.6,1.45,.35,"#ede4bf",DETAIL);block(x,h+3.6,z,.3,.27,.3,"#ed9258",DETAIL);
 }
 function pine(x,z,h,inside=false){
   block(x,h*.27,z,.68,h*.56,.68,"#645e48");if(inside)walls.push({x,z,w:.32,d:.32,h:h*.61});
   const colors=["#495f4d","#597253","#65835d"];
   for(let i=0;i<3;i++)block(x,h*(.45+i*.17),z,h*(.60-i*.12),h*(.63-i*.11),h*(.60-i*.12),colors[i],PYRAMID,.1+rng()*.7);
 }
 function container(x,z,w,d,col){
  const h=3.4;solid(x,z,w,h,d,col);for(let i=-w/2+.35;i<w/2;i+=.52){
   block(x+i,1.75,z+d/2+.02,.095,3.03,.08,col,DETAIL);block(x+i,1.75,z-d/2-.02,.095,3.03,.08,col,DETAIL);}
  for(const a of [-1,1]){block(x+a*w*.50,1.7,z,.055,3.15,d*.87,"#68746a",DETAIL);
  block(x+a*w*.505,1.72,z,.07,3.22,.08,"#b5b9a7",DETAIL);}
 }
 function crane(x,z){
  for(const s of [-1,1]){solid(x+s*5,z,1.0,13,1.65,"#ad714b");rod([x+s*5,.6,z],[x-s*5,11,z],.36,"#b78352");}
  block(x,13,z,20,.75,1.5,"#c58f57");block(x+3,12,z,2.6,2.1,2.3,"#7f9a96");block(x-6,9,z,.12,7,.12,"#565f5c");block(x-6,5.5,z,2.7,.4,.65,"#c88d4f");
 }
 // A bowl of mountains and sea frames the playable strip.
 block(0,-1.02,0,133,2,132,ground);
 block(0,-3.98,0,520,.18,490,"#648f95");
 for(let i=0;i<55;i++){
   const ang=i/55*TAU,range=120+rng()*49,h=16+rng()*41,x=Math.sin(ang)*range,z=Math.cos(ang)*range;
   block(x,-7+h*.50,z,34+rng()*40,h,42+rng()*49,["#7f9291","#87968d","#778a81","#8f9b91"][i%4],PYRAMID,ang*.6);
 }
 for(let i=0;i<140;i++){let x=rng()*173-86,z=rng()*173-86;if(Math.max(Math.abs(x),Math.abs(z))<61||Math.hypot(x,z)>97)continue;
   if(port && x>48)continue;pine(x,z,4+rng()*8);}
 road(0,0,118,9);road(0,0,9,104);road(-29,1,7,91);road(29,0,7,92);
 for(const q of flags){rectangle(q.x,q.z,14,14,port?"#aba891":"#aaa681",.043);
   for(const s of [-1,1]){block(q.x+s*6.9,.078,q.z,.18,.06,13.8,"#d5c592");block(q.x,.078,q.z+s*6.9,13.8,.06,.18,"#d5c592");}
   block(q.x+3.4,.12,q.z,1.2,.20,1.2,"#717b73");block(q.x+3.4,3.5,q.z,.14,6.8,.14,"#7f8981");}
 if(port){
  for(const s of [-1,1]){
   cabin(s*40,-18,10,8,4.7,"#bfc3ae","#778b83");container(s*17,-14,7,3.2,"#b88358");
   container(s*12,8,7,3.2,"#678d8c");container(s*42,13,7,3.2,"#96786c");
   container(s*34,30,8,3.4,"#939765");barrier(s*7,-19,3.6,1);
   crate(s*33,-3,2.4);crate(s*7,18,2.6);
   crane(s*31,-35);cabin(s*50,-39,10,7,4.8,"#b8bea9","#8b7063");
  }
  tower(1,-28,17);cabin(-1,29,11,7,3.8,"#b9b695","#79847c");
  for(let j=0;j<6;j++){block(61,.12,-46+j*16,3,.22,8,"#8b8370");block(63,1,-46+j*16,.65,1.95,.65,"#505e60");}
 }else{
  tower(0,-19,23);
  for(const s of [-1,1]){
   cabin(s*16,-16,8.6,6.5,4.1,"#c7c3a2","#986f57");cabin(s*40,16,8,7,3.9,"#bbc4a7","#76847a");
   cabin(s*42,-18,8.6,7.4,4.6,"#adb5a3","#8e765f");barrier(s*9,2,4.8,1.2);
   crate(s*23,-1,2.3);crate(s*33,5,2.5);crate(s*33,8,2.1);
   barrier(s*16,19,5.4,1.05);cabin(s*20,33,8,6.4,3.4,"#b1bca5","#8c7765");
   for(const pt of [[49,6],[45,-31],[30,27],[20,-28],[11,29],[54,38],[54,-43],[36,36],[33,-34]])pine(pt[0]*s,pt[1],4.5+rng()*3,true);
  }
  cabin(0,23,7,6,4.6,"#c6c2ac","#8a7771");
 }
 // Barracks and teams' supply posts at both ends.
 for(const s of [-1,1]){
  cabin(s*49,-9,6.8,5.2,3.7,"#a8ad94","#6b7e72");barrier(s*46,4,1.15,4.1);
  block(s*51,3.15,3,.16,6.3,.16,"#67776b");block(s*51+1.0,5.62,3,2.1,1,.15,TEAM[s<0?0:1]);
  for(let j=0;j<3;j++)crate(s*(50+j*2.1),8,1.85,"#7e8464");
 }
 for(let i=0;i<135;i++){
  const x=rng()*118-59,z=rng()*112-56;if(Math.abs(x)<6||Math.abs(z)<8||flags.some(o=>Math.hypot(o.x-x,o.z-z)<8))continue;
  block(x,.095,z,.33+rng()*.7,.17,.30+rng()*.6,port?"#8c9082":"#909b6b",DETAIL,rng()*3);
 }
 // Spatial buckets keep collision, sight checks and AI pathfinding inexpensive.
 for(let i=0;i<walls.length;i++){const b=walls[i];for(let x=Math.floor((b.x-b.w)/8);x<=Math.floor((b.x+b.w)/8);x++)for(let z=Math.floor((b.z-b.d)/8);z<=Math.floor((b.z+b.d)/8);z++){const key=x+","+z;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(b);}}
 function clear(x,z,r=.48,y=0){
  if(Math.abs(x)>bounds-r||Math.abs(z)>bounds-r)return false;
  for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++)for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++)
   for(const b of grid.get(i+","+j)||[])if(y<b.h-.035&&Math.abs(x-b.x)<b.w+r&&Math.abs(z-b.z)<b.d+r)return false;
  return true;
 }
 const navN=39,spacing=3,offset=57,graph=Array(navN*navN).fill(null),fields=new Map();
 const gridID=(x,z)=>clamp(Math.round((x+offset)/spacing),0,navN-1)+navN*clamp(Math.round((z+offset)/spacing),0,navN-1);
 function coord(n){return {x:n%navN*spacing-offset,z:Math.floor(n/navN)*spacing-offset};}
 for(let n=0;n<graph.length;n++){const p=coord(n);if(clear(p.x,p.z,.56))graph[n]=[];}
 for(let n=0;n<graph.length;n++)if(graph[n]){let p=coord(n);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
  let col=n%navN+a,row=Math.floor(n/navN)+b;if(col<0||row<0||col>=navN||row>=navN)continue;let j=col+row*navN;if(!graph[j])continue;
  if([.25,.5,.75].every(t=>clear(p.x+a*spacing*t,p.z+b*spacing*t,.55)))graph[n].push(j);}}
 function nearest(x,z){let n=gridID(x,z);if(graph[n])return n;let best=-1,d=Infinity;for(let i=0;i<graph.length;i++)if(graph[i]){let p=coord(i),v=Math.hypot(p.x-x,p.z-z);if(v<d){d=v;best=i;}}return best;}
 function path(x,z,gx,gz){
   const end=nearest(gx,gz);let field=fields.get(end);
   if(!field){field=new Int16Array(graph.length).fill(-1);const queue=[end];field[end]=end;
    for(let h=0;h<queue.length;h++){let n=queue[h];for(let j of graph[n])if(field[j]<0){field[j]=n;queue.push(j);}}
    if(fields.size>70)fields.clear();fields.set(end,field);}
   const n=nearest(x,z);return n===end?{x:gx,z:gz}:coord(field[n]<0?n:field[n]);
 }
 return {id,port,geo,walls,flags,clear,path,ground,spawns:[{x:-52,z:0},{x:52,z:0}]};
}
function rayBox(o,d,b,limit){
 let lo=0,hi=limit;
 for(const [k,mid,r] of [["x",b.x,b.w],["y",b.h/2,b.h/2],["z",b.z,b.d]]){
  if(Math.abs(d[k])<1e-7){if(Math.abs(o[k]-mid)>r)return limit;continue;}
  const a=(mid-r-o[k])/d[k],v=(mid+r-o[k])/d[k];lo=Math.max(lo,Math.min(a,v));hi=Math.min(hi,Math.max(a,v));if(lo>hi)return limit;}
 return lo;
}
function wallRay(map,o,d,limit){let t=limit;for(const b of map.walls)t=rayBox(o,d,b,t);if(d.y<-.0001)t=Math.min(t,-o.y/d.y);return t;}
