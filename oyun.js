"use strict";
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const defaults={quality:1,fov:74,sens:1,volume:.65,music:.36,difficulty:"normal"};
let opts={...defaults};
try{const p=JSON.parse(localStorage.getItem("kirik-frekans-v1")||"{}");for(const [k,[min,max]] of Object.entries({quality:[0,2],fov:[58,100],sens:[.25,2.5],volume:[0,1],music:[0,1]}))if(Number.isFinite(p[k]))opts[k]=clamp(p[k],min,max);opts.quality=Math.round(opts.quality);if(["rahat","normal","sert"].includes(p.difficulty))opts.difficulty=p.difficulty;}catch{}
let g=null,painter=null,view="home",returnTo="home",keys=new Set(),mouse={fire:false,aim:false},drag=null,elapsed=0,last=0,uiTick=0,mapBig=false,hitLight=0,stepTime=0,ctx=null,track=null,trackName="",localId=0,lookYaw=0,lookPitch=0;
let lan=null,peer=null,peerInput={},clientActions=[],netBusy=false,netNext=0,clientEpoch=0,epoch=0,netMissing=0;
const filename=location.protocol==="file:";
function store(){try{localStorage.setItem("kirik-frekans-v1",JSON.stringify(opts));}catch{}}
function input(){return {f:+keys.has("KeyW")-+keys.has("KeyS"),s:+keys.has("KeyD")-+keys.has("KeyA"),fire:mouse.fire,aim:mouse.aim,run:keys.has("ShiftLeft")||keys.has("ShiftRight"),jump:keys.has("Space"),crouch:keys.has("KeyC")||keys.has("ControlLeft")};}
function resetInput(){keys.clear();mouse.fire=mouse.aim=false;drag=null;}
function startSound(){try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==="suspended")ctx.resume().catch(()=>{});}catch{}}
function music(name){
 if(trackName!==name){if(track)track.pause();track=new Audio("ses/"+name+".ogg");track.loop=true;trackName=name;}
 track.volume=opts.music*.55;track.play().catch(()=>{});
}
function fx(kind,id){if(!ctx||opts.volume<=0)return;const you=g?.units[localId],unit=g?.units[id],other=you&&unit&&id!==localId;let volume=opts.volume*(other?Math.max(0,.47-dist(you,unit)/74):1);if(volume<=.01)return;
 let dur=kind==="shot"?.124:kind==="reload"?.13:kind==="step"?.063:.15;
 const now=ctx.currentTime,gain=ctx.createGain();gain.gain.setValueAtTime(volume*(kind==="shot"?.24:kind==="step"?.075:.12),now);gain.gain.exponentialRampToValueAtTime(.001,now+dur);let dest=ctx.destination;
 if(other&&ctx.createStereoPanner){const pan=ctx.createStereoPanner();pan.pan.value=clamp(((unit.x-you.x)*Math.cos(you.yaw)-(unit.z-you.z)*Math.sin(you.yaw))/20,-1,1);pan.connect(dest);dest=pan;}
 gain.connect(dest);
 if(kind==="shot"||kind==="step"||kind==="reload"){
  const count=Math.max(40,Math.floor(ctx.sampleRate*dur)),buf=ctx.createBuffer(1,count,ctx.sampleRate),d=buf.getChannelData(0);for(let i=0;i<count;i++)d[i]=Math.random()*2-1;
  const src=ctx.createBufferSource(),f=ctx.createBiquadFilter();src.buffer=buf;f.type="lowpass";f.frequency.value=kind==="shot"?(1700+(unit?.gun||0)*440):kind==="step"?380:2800;src.connect(f);f.connect(gain);src.start(now);src.stop(now+dur);
 }
 if(kind!=="step"){const o=ctx.createOscillator();o.type=kind==="shot"?"triangle":"sine";let freq=kind==="shot"?(unit?WEAPONS[unit.gun].tone:100):kind==="hit"?670:kind==="flag"?440:kind==="heal"?540:230;o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(kind==="shot"?38:freq*1.38,now+dur);o.connect(gain);o.start(now);o.stop(now+dur);}
}
function updateHome(){const a=$("arena").value;$("brief").textContent=RULES[$("mode").value];$("stampName").textContent=MAPS[a].name;$("stampInfo").textContent=a==="valley"?"VADİ  /  RÖLE ÜSSÜ":"KIYI  /  TERSANE";}
$("mode").onchange=$("arena").onchange=updateHome;updateHome();
function fullscreen(){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else document.documentElement.requestFullscreen?.().catch(()=>{});}
$("headerFull").onclick=fullscreen;
function modal(name,html){view=name;$("overlay").hidden=false;$("home").hidden=true;$("modal").hidden=false;$("modalContent").innerHTML=html;$("overlay").classList.toggle("ingame",!!g);$("hud").hidden=true;}
const act=(id,label,primary=false)=>'<button id="'+id+'" '+(primary?'class="primary"':'')+'>'+label+'</button>';
function home(){
 resetInput();g=null;localId=0;if(document.pointerLockElement)document.exitPointerLock();view="home";$("overlay").hidden=false;$("overlay").classList.remove("ingame");$("home").hidden=false;$("modal").hidden=true;$("hud").hidden=true;mapBig=false;$("mapWrap").classList.remove("big");updateHome();if(ctx)music("istasyon");
}
function settings(){returnTo=g?"pause":"home";if(!ctx){startSound();music("istasyon");}
 const slider=(id,label,min,max,step,val)=>'<label class="row">'+label+'<span><input id="'+id+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'"> <output id="'+id+'Val"></output></span></label>';
 modal("settings",'<div class="eyebrow">SAHA KOMUTASI</div><h2>Ayarlar</h2><label class="row">Grafik kalitesi<select id="quality"><option>Düşük</option><option>Dengeli</option><option>Yüksek</option></select></label>'+slider("fov","Görüş açısı",58,100,1,opts.fov)+slider("sens","Fare hassasiyeti",.25,2.5,.05,opts.sens)+slider("volume","Efekt sesi",0,1,.05,opts.volume)+slider("music","Müzik ve ortam",0,1,.05,opts.music)+'<label class="row">Bot zorluğu<select id="difficulty"><option value="rahat">Rahat</option><option value="normal">Normal</option><option value="sert">Zorlu</option></select></label><div class="actions">'+act("back","Geri",true)+act("fs","Tam ekranı değiştir")+'</div>');
 $("quality").selectedIndex=opts.quality;$("quality").onchange=()=>{opts.quality=$("quality").selectedIndex;store();};$("difficulty").value=opts.difficulty;$("difficulty").onchange=()=>{opts.difficulty=$("difficulty").value;if(g&&lan?.role!=="guest")g.difficulty=opts.difficulty;store();};
 for(let k of ["fov","sens","volume","music"]){const update=()=>{opts[k]=+$(k).value;$(k+"Val").textContent=k==="fov"?opts[k]+"°":k==="sens"?opts[k].toFixed(2):Math.round(opts[k]*100)+"%";if(track)track.volume=opts.music*.55;store();};$(k).oninput=update;update();}
 $("back").onclick=()=>g?pause():home();$("fs").onclick=fullscreen;
}
function help(){const rows=[["W A S D","Hareket"],["Fare veya ok tuşları","Bakış / nişan yönü"],["Sol / sağ tık","Ateş / nişan"],["1 – 4 veya tekerlek","Silah değiştir"],["R / Q","Şarjör / ilk yardım"],["Shift / C / Boşluk","Koş / çömel / zıpla"],["M / Tab","Harita / skor tablosu"],["F / Esc / P","Tam ekran / duraklat"]];modal("help",'<div class="eyebrow">KARADERE BİRLİĞİ</div><h2>Kontroller</h2>'+rows.map(r=>'<div class="row"><b class="keys">'+r[0]+'</b><span>'+r[1]+'</span></div>').join("")+'<p class="tight">Bayrağın çevresinde sayıca üstün olan takım bölgeyi alır. Dost bölgede cephane yenilenir.</p><div class="actions">'+act("back","Geri",true)+'</div>');$("back").onclick=()=>g?pause():home();}
$("settingsOpen").onclick=settings;$("helpOpen").onclick=help;
function lockMouse(){try{let p=$("world").requestPointerLock?.();if(p&&p.catch)p.catch(()=>{});}catch{}}
function play(lock=true){if(!g||g.win!==-1)return;resetInput();view="play";$("overlay").hidden=true;$("hud").hidden=false;if(lock)lockMouse();startSound();music(g.map.port?"tersane":"karadere");last=performance.now();}
function initArena(arena,mode,guest=false){
 try{painter=painter||new Painter($("world"));g=newBattle(arena,mode,opts.difficulty);localId=guest?1:0;if(guest)g.units[1].human=true;painter.setMap(g.map);
  $("objMarks").replaceChildren(...g.map.flags.map(q=>{let d=document.createElement("div");d.className="marker";d.innerHTML='<span class="pip"></span><small></small>';$("objMarks").appendChild(d);return d;}));
  $("mapName").textContent=MAPS[arena].name;lookYaw=g.units[localId].yaw;lookPitch=0;mapBig=false;$("mapWrap").classList.remove("big");g.notice="Birliğe katıldın";g.noticeTime=2;uiTick=0;hitLight=0;elapsed=0;
  return true;
 }catch(e){g=null;modal("error","<h2>Oyun açılamadı</h2><p>"+esc(e.message)+"</p>"+act("back","Ana menü",true));$("back").onclick=home;return false;}
}
function deploy(){if(lan?.role==="guest"){startSound();if(g)play();else waitRoom();return;}
 if(initArena($("arena").value,$("mode").value)){epoch++;lastAction=0;peerInput={};if(peer)attachPeer();play();}}
$("deploy").onclick=deploy;
function pause(){
 if(!g)return home();if(g.win!==-1)return finish();resetInput();view="pause";if(document.pointerLockElement)document.exitPointerLock();
 modal("pause",'<div class="eyebrow">'+esc(MAPS[g.map.id].name.toLocaleUpperCase("tr"))+'</div><h2>'+((peer||lan?.role==="guest")?"Saha menüsü":"Duraklatıldı")+'</h2><p>'+((peer||lan?.role==="guest")?"Ortak maç sürüyor.":RULES[g.mode])+'</p><div class="actions">'+act("resume","Devam et",true)+act("set","Ayarlar")+act("ctl","Kontroller")+act("exit","Ana menü")+'</div>');
 $("resume").onclick=()=>play();$("set").onclick=settings;$("ctl").onclick=help;$("exit").onclick=()=>{if(lan?.role==="guest"){waitRoom();return;}epoch++;home();};
}
function score(){if(!g)return;view="score";resetInput();if(document.pointerLockElement)document.exitPointerLock();
 let rows=g.units.slice().sort((a,b)=>b.kills-a.kills||b.caps-a.caps).slice(0,10);const me=g.units[localId];if(!rows.includes(me))rows[9]=me;
 modal("score",'<div class="eyebrow">MAÇ İSTATİSTİĞİ</div><h2>Skor tablosu</h2><table class="scoretable"><tr><th>ASKER</th><th>PUAN*</th><th>BÖLGE</th><th>DÖNÜŞ</th></tr>'+rows.map(u=>'<tr><td class="'+(u.team?"red":"blue")+'">'+esc(u.name)+'</td><td>'+u.kills+'</td><td>'+u.caps+'</td><td>'+u.deaths+'</td></tr>').join("")+'</table><p class="tight">* Rakibi saf dışı bırakma sayısı.</p>'+act("back","Sahaya dön",true));$("back").onclick=()=>play();}
function finish(){
 if(view==="result")return;resetInput();view="result";if(document.pointerLockElement)document.exitPointerLock();
 const u=g.units[localId],title=g.win===2?"Berabere":g.win===0?"Mavi birlik kazandı":"Kızıl birlik kazandı";
 modal("result",'<div class="eyebrow">HAREKÂT SONUCU</div><h2>'+title+'</h2><p>'+esc(g.reason)+'</p><div class="row"><span>Mavi / Kızıl</span><b>'+g.scores.join(" / ")+'</b></div><div class="row"><span>Saf dışı bıraktığın rakip</span><b>'+u.kills+'</b></div><div class="row"><span>Ele geçirdiğin bölge</span><b>'+u.caps+'</b></div><div class="actions">'+(lan?.role==="guest"?"":act("again","Yeniden oyna",true))+act("home","Ana menü")+'</div>');if($("again"))$("again").onclick=deploy;$("home").onclick=()=>{if(lan?.role==="guest")waitRoom();else{epoch++;home();}};
}
function userAction(op,arg){if(!g||view!=="play")return;const u=g.units[localId];
 if(lan?.role==="guest"){if(clientActions.length<12)clientActions.push([++actionSeq,op,arg]);}
 else perform(u,op,arg);
}
function perform(u,op,arg){if(op==="gun")swapGun(u,arg);else if(op==="reload")loadGun(g,u);else if(op==="med")medkit(g,u);}
function turn(dx,dy){if(view!=="play"||!g)return;const u=g.units[localId];let s=.00215*opts.sens*(u.aim?.61:1);
 if(lan?.role==="guest"){lookYaw+=dx*s;lookPitch=clamp(lookPitch-dy*s,-1.36,1.36);u.yaw=lookYaw;u.pitch=lookPitch;}
 else{u.yaw+=dx*s;u.pitch=clamp(u.pitch-dy*s,-1.36,1.36);}}
document.addEventListener("mousemove",e=>{if(document.pointerLockElement=== $("world"))turn(e.movementX,e.movementY);else if(drag&&view==="play"){turn(e.clientX-drag.x,e.clientY-drag.y);drag={x:e.clientX,y:e.clientY};}});
$("world").addEventListener("mousedown",e=>{if(view!=="play")return;if(!document.pointerLockElement){drag={x:e.clientX,y:e.clientY};lockMouse();}if(e.button===0)mouse.fire=true;if(e.button===2)mouse.aim=true;});
document.addEventListener("mouseup",e=>{if(e.button===0)mouse.fire=false;if(e.button===2)mouse.aim=false;drag=null;});
document.addEventListener("contextmenu",e=>{if(view==="play")e.preventDefault();});
document.addEventListener("pointerlockchange",()=>{if(!document.pointerLockElement&&view==="play")pause();});
window.addEventListener("blur",()=>{resetInput();if(view==="play")pause();});
document.addEventListener("wheel",e=>{if(view==="play"&&g){e.preventDefault();userAction("gun",(g.units[localId].gun+(e.deltaY>0?1:3))%4);}},{passive:false});
document.addEventListener("keydown",e=>{
 if(["INPUT","SELECT"].includes(e.target.tagName)&&e.code!=="Escape")return;
 if(["Tab","Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","ControlLeft"].includes(e.code)&&g)e.preventDefault();
 if(e.code==="KeyF"&&!e.repeat){fullscreen();return;}
 if(e.code==="Escape"||e.code==="KeyP"){if(!e.repeat){if(view==="play")pause();else if(view==="pause"||view==="score")play();else if(view==="settings"||view==="help")g?pause():home();}return;}
 if(e.code==="Tab"&&g&&!e.repeat){if(view==="play")score();else if(view==="score")play();return;}
 if(view!=="play")return;keys.add(e.code);if(e.repeat)return;
 if(/^Digit[1-4]$/.test(e.code))userAction("gun",Number(e.code.at(-1))-1);
 if(e.code==="KeyR")userAction("reload");if(e.code==="KeyQ")userAction("med");if(e.code==="KeyM"){mapBig=!mapBig;$("mapWrap").classList.toggle("big",mapBig);}
});
document.addEventListener("keyup",e=>keys.delete(e.code));
function miniMap(){
 const c=$("radar"),ctx=c.getContext("2d"),n=mapBig?448:224;if(c.width!==n)c.width=c.height=n;ctx.setTransform(n/126,0,0,n/126,n*.5,n*.5);ctx.fillStyle=g.map.port?"#4a5753":"#4a594c";ctx.fillRect(-63,-63,126,126);
 ctx.lineWidth=.35;ctx.strokeStyle="#83947c";for(let i=-60;i<=60;i+=15){ctx.beginPath();ctx.moveTo(i,-63);ctx.lineTo(i,63);ctx.moveTo(-63,i);ctx.lineTo(63,i);ctx.stroke();}
 ctx.fillStyle="#87917d";for(const b of g.map.walls)ctx.fillRect(b.x-b.w,-b.z-b.d,b.w*2,b.d*2);
 g.map.flags.forEach((q,i)=>{ctx.fillStyle=q.owner===0?"#6cd2ea":q.owner===1?"#ec9776":"#e3c388";ctx.fillRect(q.x-3.5,-q.z-3.5,7,7);ctx.fillStyle="#172725";ctx.font="bold 5px sans-serif";ctx.textAlign="center";ctx.fillText(q.letter,q.x,-q.z+1.7);});
 const u=g.units[localId];for(const v of g.units){if(v.dead||v===u||v.team!==u.team)continue;ctx.fillStyle="#88d2db";ctx.fillRect(v.x-1,-v.z-1,2,2);}
 ctx.save();ctx.translate(u.x,-u.z);ctx.rotate(u.yaw);ctx.fillStyle="#fff5cd";ctx.beginPath();ctx.moveTo(0,-3);ctx.lineTo(2,2);ctx.lineTo(0,1.4);ctx.lineTo(-2,2);ctx.fill();ctx.restore();
}
function hud(){
 let u=g.units[localId],q=g.mode==="defense"?g.map.flags[Math.min(2,g.active)]:g.map.flags.reduce((a,b)=>dist(a,u)<dist(b,u)?a:b),w=WEAPONS[u.gun];
 $("clock").textContent=Math.floor(Math.max(0,g.time)/60)+":"+String(Math.floor(Math.max(0,g.time))%60).padStart(2,"0");
 $("score0").textContent=g.scores[0];$("score1").textContent=g.scores[1];$("hp").textContent=Math.ceil(u.hp);
 $("gunName").textContent=(u.gun+1)+" / "+w.name.toLocaleUpperCase("tr")+" · "+w.role.toLocaleUpperCase("tr");
 $("ammo").textContent=u.reload?"··":u.clips[u.gun];$("reserve").textContent=u.reload?"DOLDURULUYOR":"/ "+u.stocks[u.gun];
 $("sectors").innerHTML=g.map.flags.map(f=>'<i class="'+(f.owner===0?"ally":f.owner===1?"foe":"")+'">'+f.letter+'</i>').join("");
 $("modeHud").textContent=g.mode==="defense"?"HAT SAVUNMASI":"ALAN HÂKİMİYETİ";
 $("ordersTitle").textContent=q.letter+" / "+q.name;$("ordersHint").textContent=q.press[0]&&q.press[1]?"Bölge çekişmeli":g.mode==="defense"?"Bayrağı koru":q.owner===0?"Bölge sizin":"Bölgeyi ele geçir";$("bar").firstChild.style.width=(Math.abs(q.value)*100)+"%";$("bar").firstChild.style.background=q.value<0?TEAM[0]:TEAM[1];
 $("feed").innerHTML=g.feed.map(m=>'<div><span class="'+(m.team?"red":"blue")+'">'+esc(m.a)+'</span> › '+esc(m.b)+'</div>').join("");
 $("note").textContent=g.noticeTime>0?g.notice:"";$("damage").style.opacity=Math.min(.72,u.hitTime*1.45);
 $("hit").style.opacity=hitLight>0?1:0;$("cross").style.opacity=u.aim?.29:1;
 const angle=(Math.round(u.yaw*180/Math.PI)%360+360)%360;$("dir").textContent=["K","KD","D","GD","G","GB","B","KB"][Math.round(angle/45)%8]+"  ·  "+String(angle).padStart(3,"0")+"°";
 $("down").hidden=!u.dead;if(u.dead)$("down").innerHTML="TİM NOKTASINA DÖNÜYORSUN<small>"+Math.ceil(u.dead)+" sn</small>";
 const marks=$("objMarks").children;g.map.flags.forEach((f,i)=>{const p=painter.project(f.x+3.4,7.2,f.z),el=marks[i];el.hidden=!p;if(!p)return;el.style.left=p[0]+"%";el.style.top=p[1]+"%";el.firstChild.className="pip "+(f.owner===0?"ally":f.owner===1?"foe":"");el.firstChild.textContent=f.letter;el.lastChild.textContent=Math.round(dist(u,f))+" m";});miniMap();
}
function frame(time){
 let dt=Math.min(.12,Math.max(0,(time-last)/1000));last=time;
 if(lan){netNext-=dt;if(netNext<=0&&!netBusy){netNext=.09;exchange();}}
 if(g&&(view==="play"||(lan?.role==="host"&&peer))&&g.win===-1){
  const u=g.units[localId];
  if(view==="play"){const keyboardYaw=(+keys.has("ArrowRight")-+keys.has("ArrowLeft"))*dt*690,keyboardPitch=(+keys.has("ArrowDown")-+keys.has("ArrowUp"))*dt*550;if(keyboardYaw||keyboardPitch)turn(keyboardYaw,keyboardPitch);}
  if(lan?.role!=="guest"){elapsed=Math.min(.15,elapsed+dt);let inputs={0:view==="play"?input():{}};if(peer)inputs[1]=peerInput;
   while(elapsed>=1/60){advanceGame(g,1/60,inputs);elapsed-=1/60;}for(const [kind,id] of g.events){if(kind==="hit"&&id===localId)hitLight=.17;if(!["hit","heal","point","reload"].includes(kind)||id===localId)fx(kind,id);}g.events.length=0;
  }else{u.yaw=lookYaw;u.pitch=lookPitch;}
  if(view==="play"){stepTime-=dt;if(u.walk>1.3&&!u.dead&&u.y<.1&&stepTime<0){fx("step",localId);stepTime=u.crouch?.53:.39;}hitLight=Math.max(0,hitLight-dt);painter.render(g,localId,opts);uiTick-=dt;if(uiTick<=0){hud();uiTick=.048;}}
  if(g.win!==-1)finish();
 }
 requestAnimationFrame(frame);
}
last=performance.now();requestAnimationFrame(frame);
// LAN shares one simulation. Guests send controls; the host resolves the complete match.
const netKeys=["x","z","y","yaw","pitch","hp","dead","kills","deaths","caps","gun","clips","stocks","reload","cool","immune","phase","walk","crouch","aim","fireTime","hitTime","med","human","name"];
let lastAction=0,actionSeq=0;
function statePacket(){
 if(!g)return {epoch,waiting:true};
 return {epoch,arena:g.map.id,mode:g.mode,age:g.age,time:g.time,active:g.active,scores:g.scores,win:g.win,reason:g.reason,notice:g.notice,noticeTime:g.noticeTime,
  flags:g.map.flags.map(f=>[f.value,f.owner,f.press]),units:g.units.map(u=>netKeys.map(k=>u[k])),feed:g.feed,traces:g.traces,ack:lastAction};
}
function attachPeer(){if(!g)return;const u=g.units[1];u.human=true;u.name="Eşlikçi";respawn(g,u);command(g,"Eşlikçi mavi birliğe katıldı");}
function waitRoom(){
 resetInput();if(document.pointerLockElement)document.exitPointerLock();modal("waiting",'<div class="eyebrow">YEREL AĞ • İKİ KİŞİ</div><h2>Tim odası</h2><p id="waitText">Ev sahibinin maçı başlatması bekleniyor.</p><div class="actions">'+act("enterNet","Birliğe katıl",true)+'</div>');$("enterNet").hidden=!g||g.win!==-1;$("enterNet").onclick=()=>play();
}
async function api(route,data){
 const r=await fetch("/oda/"+route,{method:"POST",headers:{"Content-Type":"application/json","X-Oda":new URLSearchParams(location.search).get("oda")||"","X-Oyuncu":lan?.key||""},body:JSON.stringify(data),cache:"no-store",signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error("Oda yanıtı "+r.status);return r.json();
}
async function networkStart(){
 if(!new URLSearchParams(location.search).has("birlik")||filename)return;
 try{const a=await api("katil",{});lan={role:a.role,key:a.key};$("network").textContent=a.role==="host"?"YEREL AĞ • EV SAHİBİ":"YEREL AĞ • EŞLİKÇİ";if(a.role==="guest")waitRoom();}
 catch{$("network").textContent="ODA AÇILAMADI • TEK OYUNCU HAZIR";}
}
function receiveState(s){
 if(!s||s.waiting){if(g){g=null;waitRoom();}return;}
 let fresh=!g||s.epoch!==clientEpoch;
 if(fresh){if(!initArena(s.arena,s.mode,true))return;clientEpoch=s.epoch;clientActions=[];actionSeq=lastAction=0;waitRoom();}
 const old=g.units[1],oldDead=old.dead,oldClip=old.clips[old.gun],oldKills=old.kills;
 for(const k of ["age","time","active","scores","win","reason","notice","noticeTime","feed","traces"])g[k]=s[k];
 s.units.forEach((row,i)=>{for(let j=0;j<netKeys.length;j++)g.units[i][netKeys[j]]=row[j];});
 s.flags.forEach((row,i)=>Object.assign(g.map.flags[i],{value:row[0],owner:row[1],press:row[2]}));
 const u=g.units[1];
 if(fresh||oldDead&&!u.dead){lookYaw=u.yaw;lookPitch=u.pitch;}
 u.yaw=lookYaw;u.pitch=lookPitch;
 clientActions=clientActions.filter(o=>o[0]>(s.ack||0));
 if(!fresh&&u.clips[u.gun]<oldClip&&view==="play")fx("shot",1);
 if(oldKills<u.kills&&view==="play"){hitLight=.2;fx("point",1);}
 if(g.win!==-1){finish();return;}
 if(view==="waiting"){$("enterNet").hidden=false;$("waitText").textContent=MAPS[s.arena].name+" • Maç hazır.";}
}
async function exchange(){
 if(!lan||netBusy)return;netBusy=true;
 try{
  if(lan.role==="host"){
   const a=await api("durum",statePacket());
   if(a.guest!==peer){peer=a.guest;peerInput={};lastAction=0;if(peer)attachPeer();else if(g){g.units[1].human=false;g.units[1].name=CALLS[0];}}
   if(peer&&a.input&&g){const r=a.input;if(r.epoch===epoch){
    const u=g.units[1];peerInput=r.controls||{};if(Number.isFinite(r.yaw)&&Number.isFinite(r.pitch)){u.yaw=r.yaw;u.pitch=clamp(r.pitch,-1.36,1.36);}
    for(const act of r.actions||[]){if(!Array.isArray(act)||act[0]<=lastAction)continue;lastAction=act[0];perform(u,act[1],act[2]);}
   }}
  }else{
   const s=await api("girdi",{epoch:clientEpoch,controls:view==="play"?input():{},yaw:lookYaw,pitch:lookPitch,actions:clientActions});receiveState(s);
  }
  netMissing=0;
 }catch{netMissing++;if(netMissing>=12){$("network").textContent="ODA BAĞLANTISI KESİLDİ";if(lan.role==="guest"&&view!=="disconnect"){g=null;modal("disconnect","<h2>Ev sahibiyle bağlantı kesildi</h2><p>Oda yeniden açıldığında davet adresini tarayıcıda tekrar aç.</p>"+act("offline","Tek oyuncuya geç",true));$("offline").onclick=()=>{lan=null;home();};} }}
 finally{netBusy=false;}
}
networkStart();
