"use strict";
const WEAPONS=[
 {name:"Yel-4",role:"Taarruz",mag:30,stock:150,gap:.113,reload:1.6,power:26,spread:.013,zoom:.78,range:90,tone:105},
 {name:"Çevik-9",role:"Hafif",mag:36,stock:180,gap:.078,reload:1.32,power:19,spread:.024,zoom:.85,range:59,tone:152},
 {name:"Ufuk-7",role:"Dürbünlü",mag:8,stock:48,gap:.68,reload:2.15,power:79,spread:.003,zoom:.43,range:125,tone:73},
 {name:"Kıraç-2",role:"Tabanca",mag:14,stock:84,gap:.245,reload:1.05,power:36,spread:.013,zoom:.86,range:62,tone:205}
];
const CALLS=["Doruk","Turna","Kaya","Ilgaz","Poyraz","Sarp","Ekin","Bulut","Efe","Tuna","İdil","Kuzey","Aras","Defne","Ada","Mercan","Deniz","Bora","Çınar","Yaren"];
const RULES={conquest:"Üç bölgeyi ele geçir. Bölgeler takımına her saniye puan kazandırır. Hedef 350 puan.",defense:"A, B ve C hattını sırayla savun. Dört dakika boyunca en az bir bölgeyi koru."};
function soldier(id,team,human=false){
 return {id,team,human,name:human?"Sen":CALLS[(id-1+CALLS.length)%CALLS.length],x:0,z:0,y:0,vy:0,yaw:team?-Math.PI/2:Math.PI/2,pitch:0,hp:100,dead:0,kills:0,deaths:0,caps:0,gun:human?0:(id%4===0?2:id%3===0?1:0),clips:WEAPONS.map(w=>w.mag),stocks:WEAPONS.map(w=>w.stock),reload:0,cool:0,immune:0,phase:id,walk:0,crouch:false,aim:false,fireTime:0,hitTime:0,med:0,goal:-1,think:0,lock:-1,strafe:id%2?1:-1,lootTick:0};
}
function newBattle(arena,mode,difficulty,random=Math.random){
 const map=buildMap(arena),units=[];
 const g={map,mode,difficulty,random,units,scores:[0,0],time:mode==="defense"?240:420,age:0,tick:0,active:0,win:-1,reason:"",feed:[],traces:[],flashes:[],events:[],notice:"",noticeTime:0,mvp:0};
 for(let i=0;i<20;i++)units.push(soldier(i,i>=10?1:0,i===0));
 for(const u of units)respawn(g,u);
 for(const [i,q] of map.flags.entries()){q.owner=mode==="defense"?0:-1;q.value=mode==="defense"?-1:0;q.press=[0,0];q.earned=0;q.pulse=0;if(mode==="defense"&&i>0)q.press=[0,0];}
 return g;
}
function respawn(g,u){
 let p=g.map.spawns[u.team],base=p;
 // Defenders and attackers regroup behind the active sector as the line moves.
 if(g.mode==="defense"){
  const q=g.map.flags[g.active]||g.map.flags[2];
  base={x:clamp(q.x+(u.team===0?-12:15),-50,50),z:u.team===0?24:-28};
 }
 let x=base.x,z=base.z;
 for(let i=0;i<25;i++){x=base.x+(g.random()-.5)*8;z=base.z+(g.random()-.5)*10;if(g.map.clear(x,z,.53))break;x=p.x;z=p.z;}
 Object.assign(u,{x,z,y:0,vy:0,hp:100,dead:0,immune:2.1,reload:0,cool:.3,walk:0,think:g.random()*.35,lock:-1,goal:-1,hitTime:0,med:0,aim:false,crouch:false,lootTick:0});
 let target=g.map.flags[g.mode==="defense"?g.active:1]||g.map.flags[1];
 u.yaw=Math.atan2(target.x-x,target.z-z);u.pitch=0;u.clips=WEAPONS.map(w=>w.mag);u.stocks=WEAPONS.map(w=>w.stock);
}
function swapGun(u,i){if(u.dead||!Number.isInteger(i)||i<0||i>=WEAPONS.length||i===u.gun)return;u.gun=i;u.reload=0;u.cool=Math.max(.12,u.cool);}
function loadGun(g,u){const w=WEAPONS[u.gun];if(u.dead||u.reload||u.clips[u.gun]>=w.mag||u.stocks[u.gun]<=0)return;u.reload=w.reload;if(u.human)g.events.push(["reload",u.id]);}
function medkit(g,u){if(u.dead||u.med>0||u.hp>=100)return;u.hp=Math.min(100,u.hp+42);u.med=22;g.events.push(["heal",u.id]);}
function harm(g,v,a,power){
 if(v.dead||v.immune>0)return false;
 v.hp=Math.max(0,v.hp-power);v.hitTime=.42;
 if(v.hp===0){v.dead=4;v.deaths++;a.kills++;v.reload=0;v.aim=false;g.feed.unshift({a:a.name,b:v.name,team:a.team,t:4.8});g.feed.length=Math.min(g.feed.length,4);g.events.push(["point",a.id]);}return true;
}
function sight(g,a,b){
 const h=a.crouch?1.05:1.57,dx=b.x-a.x,dy=b.y+(b.crouch?.75:1.15)-a.y-h,dz=b.z-a.z,l=Math.hypot(dx,dy,dz)||1;
 return wallRay(g.map,{x:a.x,y:a.y+h,z:a.z},{x:dx/l,y:dy/l,z:dz/l},l)>=l-.05;
}
function fire(g,u,botTarget=null){
 if(u.dead||u.reload||u.cool>0)return;
 const w=WEAPONS[u.gun];if(!u.clips[u.gun]){loadGun(g,u);return;}
 u.clips[u.gun]--;u.cool=w.gap;u.fireTime=.095;u.immune=0;
 const eye={x:u.x,y:u.y+(u.crouch?1.05:1.57),z:u.z},jitter=w.spread*(u.aim?.26:1)*(u.walk>.2?1.45:1);
 const ang=u.yaw+(g.random()-.5)*jitter,tilt=u.pitch+(g.random()-.5)*jitter;
 const d={x:Math.sin(ang)*Math.cos(tilt),y:Math.sin(tilt),z:Math.cos(ang)*Math.cos(tilt)};
 let near=wallRay(g.map,eye,d,w.range),victim=null;
 for(const v of g.units)if(v.team!==u.team&&!v.dead){
   const vx=v.x-eye.x,vz=v.z-eye.z;let h=v.crouch?1.25:1.84;
   // Only the visible part of a game avatar can receive a hit.
   let lo=0,hi=near;for(const [offset,dir,min,max] of [[-vx,d.x,-.42,.42],[eye.y-v.y,d.y,0,h],[-vz,d.z,-.37,.37]]){
     if(Math.abs(dir)<1e-7){if(offset<min||offset>max){hi=-1;break;}}else{const t1=(min-offset)/dir,t2=(max-offset)/dir;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));}}
   if(lo<=hi&&lo<near){victim=v;near=lo;}
 }
 let valid=victim&&harm(g,victim,u,w.power*(botTarget?.65:1));
 if(valid&&u.human)g.events.push(["hit",u.id]);
 g.traces.push({a:[eye.x+d.x*.63,eye.y-.16+d.y*.63,eye.z+d.z*.63],b:[eye.x+d.x*near,eye.y+d.y*near,eye.z+d.z*near],t:.073,team:u.team});
 if(g.traces.length>55)g.traces.shift();
 if(u.human||g.random()<.27)g.events.push(["shot",u.id]);
}
function moveSoldier(g,u,dx,dz,dt){
 let amount=Math.hypot(dx,dz);u.walk=amount;u.phase+=dt*amount*2.3;const m=g.map,r=.43;
 if(m.clear(u.x+dx*dt,u.z,r,u.y))u.x+=dx*dt;
 if(m.clear(u.x,u.z+dz*dt,r,u.y))u.z+=dz*dt;
 if(u.y>0||u.vy>0){u.vy-=16*dt;let next=u.y+u.vy*dt;let floor=0;
  if(u.vy<=0)for(const b of m.walls)if(Math.abs(b.x-u.x)<b.w+r-.05&&Math.abs(b.z-u.z)<b.d+r-.05&&b.h<=u.y+.045)floor=Math.max(floor,b.h);
  if(next<=floor){u.y=floor;u.vy=0;}else u.y=next;
 }
}
function moveHuman(g,u,input,dt){
 if(!input)return;u.aim=Boolean(input.aim)&&!u.reload;u.crouch=Boolean(input.crouch);
 let f=input.f||0,s=input.s||0,l=Math.hypot(f,s)||1,v=u.crouch?2.5:input.run&&f>0&&!u.aim?7.1:u.aim?3.1:4.9;
 if(input.jump&&u.y<.02&&u.vy===0&&!u.crouch)u.vy=6.65;
 moveSoldier(g,u,(Math.sin(u.yaw)*f+Math.cos(u.yaw)*s)/l*v,(Math.cos(u.yaw)*f-Math.sin(u.yaw)*s)/l*v,dt);
 if(input.fire)fire(g,u);
}
function bot(g,u,dt){
 const flags=g.map.flags;u.think-=dt;
 if(u.think<=0){
   u.think=.24+g.random()*.15;
   let best=null,bestD=u.gun===2?50:34;
   for(const v of g.units){if(v.team===u.team||v.dead||v.immune>0)continue;const n=dist(u,v);if(n<bestD&&sight(g,u,v)){bestD=n;best=v;}}
   u.lock=best?best.id:-1;
   if(g.mode==="defense")u.goal=g.active;
   else if(u.goal<0||g.random()<.13){
     let cost=Infinity;
     for(let i=0;i<flags.length;i++){const q=flags[i],priority=(i===(u.id%3)?-15:0)+(q.owner===u.team?13:0)-(q.press[1-u.team]>0?6:0)+g.random()*12;
      let score=dist(u,q)*.57+priority;if(score<cost){cost=score;u.goal=i;}}}
 }
 if(u.goal<0)u.goal=g.mode==="defense"?g.active:u.id%3;
 const q=flags[u.goal]||flags[0];
 const phase=u.id*2.39,tx=q.x+Math.cos(phase)*3.9,tz=q.z+Math.sin(phase)*3.9;
 const v=g.units[u.lock];let vx=0,vz=0;u.crouch=false;
 if(v&&!v.dead&&dist(u,v)<49&&sight(g,u,v)){
   const dx=v.x-u.x,dz=v.z-u.z,range=Math.hypot(dx,dz)||1;
   u.yaw=Math.atan2(dx,dz);const accuracy=(g.difficulty==="rahat"&&v.human?1.75:g.difficulty==="sert"?.54:1);
   const sway=Math.sin(g.age*3.8+u.id*2.2)*(.028+range*.0014)*accuracy;
   u.yaw+=sway;u.pitch=Math.atan2(v.y+1.0-(u.y+1.57),range)+Math.cos(g.age*5+u.id)*.026*accuracy;
   if(range>22){vx=dx/range*1.75;vz=dz/range*1.75;}else{let k=Math.sin(g.age*.9+u.id)*1.35;vx=dz/range*k;vz=-dx/range*k;}
   if(!u.cool&&!u.reload){fire(g,u,v);u.cool+=.23+g.random()*(g.difficulty==="sert"?.42:.75);}
 }else if(Math.hypot(tx-u.x,tz-u.z)>1.9){
   let p=g.map.path(u.x,u.z,tx,tz),dx=p.x-u.x,dz=p.z-u.z,l=Math.hypot(dx,dz)||1;
   const speed=3.45+(u.id%4)*.19;vx=dx/l*speed;vz=dz/l*speed;u.yaw=Math.atan2(dx,dz);u.pitch=0;
 }else{u.yaw+=dt*.15;u.pitch=0;u.crouch=u.id%3===0;}
 moveSoldier(g,u,vx,vz,dt);
 if(u.clips[u.gun]<4&&!u.reload){if(u.stocks[u.gun]<1)u.stocks[u.gun]=50;loadGun(g,u);}
}
function command(g,text){g.notice=text;g.noticeTime=2.8;}
function objective(g,dt){
 const advance=q=>{
   const c=[0,0];for(const u of g.units)if(!u.dead&&Math.hypot(u.x-q.x,u.z-q.z)<7.45)c[u.team]++;
   q.press=c;q.pulse=Math.max(0,q.pulse-dt);
   let delta=c[1]-c[0];if(!delta)return;
   const old=q.owner;
   q.value=clamp(q.value+Math.sign(delta)*Math.min(3,Math.abs(delta))*.092*dt,-1,1);
   if(q.value>=.999)q.owner=1;else if(q.value<=-.999)q.owner=0;else if((q.owner===0&&q.value>=0)||(q.owner===1&&q.value<=0))q.owner=-1;
   if(q.owner!==old&&q.owner>=0){
    q.pulse=3;for(const u of g.units)if(!u.dead&&u.team===q.owner&&dist(u,q)<7.45)u.caps++;
    command(g,q.letter+" • "+q.name+(q.owner===0?" ele geçirildi":" karşı takıma geçti"));g.events.push(["flag",q.owner]);
   }
 };
 if(g.mode==="conquest"){
   for(const q of g.map.flags)advance(q);
   g.tick+=dt;
   if(g.tick>=1){g.tick-=1;for(const q of g.map.flags)if(q.owner>=0)g.scores[q.owner]++;}
   if(Math.max(...g.scores)>=350||g.time<=0){g.win=g.scores[0]===g.scores[1]?2:(g.scores[0]>g.scores[1]?0:1);g.reason="Alan hâkimiyeti tamamlandı.";}
 }else{
   const q=g.map.flags[g.active];advance(q);
   if(q.owner===1){g.active++;g.scores[1]++;if(g.active===3){g.win=1;g.reason="Son hat düştü.";return;}
    command(g,"Yeni savunma hattı: "+g.map.flags[g.active].name);for(const u of g.units)u.goal=g.active;}
   g.scores[0]=3-g.active;if(g.time<=0){g.win=0;g.reason="Savunma hattını süre dolana kadar korudun.";}
 }
}
function advanceGame(g,dt,inputs){
 if(g.win!==-1)return;g.age+=dt;g.time-=dt;g.noticeTime=Math.max(0,g.noticeTime-dt);
 for(const u of g.units){
  if(u.dead){u.dead-=dt;if(u.dead<=0)respawn(g,u);continue;}
  for(const k of ["cool","immune","fireTime","hitTime","med"])u[k]=Math.max(0,u[k]-dt);
  if(u.reload>0){u.reload=Math.max(0,u.reload-dt);if(!u.reload){const j=u.gun,n=Math.min(WEAPONS[j].mag-u.clips[j],u.stocks[j]);u.clips[j]+=n;u.stocks[j]-=n;}}
  if(u.human)moveHuman(g,u,inputs[u.id]||{},dt);else bot(g,u,dt);
  u.lootTick+=dt;if(u.lootTick>=2){u.lootTick=0;
   if(dist(u,g.map.spawns[u.team])<8){u.hp=Math.min(100,u.hp+8);u.stocks[u.gun]=WEAPONS[u.gun].stock;}
   else if(g.map.flags.some(q=>q.owner===u.team&&dist(u,q)<6&&!q.press[1-u.team])){u.hp=Math.min(100,u.hp+2);u.stocks[u.gun]=Math.min(WEAPONS[u.gun].stock,u.stocks[u.gun]+4);}
  }
 }
 objective(g,dt);for(const item of [...g.feed,...g.traces])item.t-=dt;g.feed=g.feed.filter(o=>o.t>0);g.traces=g.traces.filter(o=>o.t>0);
}
