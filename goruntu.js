"use strict";
const inkCache=new Map();
function ink(s){if(!inkCache.has(s)){let n=parseInt(s.slice(1),16);inkCache.set(s,[(n>>16)/255,((n>>8)&255)/255,(n&255)/255]);}return inkCache.get(s);}
const VERT=`#version 300 es
precision highp float;precision highp int;
layout(location=0) in vec3 pt;layout(location=1) in vec3 normal;
layout(location=2) in vec3 center;layout(location=3) in vec3 size;layout(location=4) in vec3 tint;layout(location=5) in vec3 rot;
uniform vec3 eye,side,up,front;uniform vec2 projection;uniform int pass;
out vec3 W,N,C,P;out vec3 sunlight;
vec3 turn(vec3 a){
 vec3 c=cos(rot),s=sin(rot);
 a=vec3(c.z*a.x-s.z*a.y,s.z*a.x+c.z*a.y,a.z);
 a=vec3(a.x,c.y*a.y-s.y*a.z,s.y*a.y+c.y*a.z);
 return vec3(c.x*a.x+s.x*a.z,a.y,-s.x*a.x+c.x*a.z);
}
void main(){W=center+turn(pt*size);N=normalize(turn(normal/size));C=tint;P=pt;
 vec3 S=vec3(dot(W,vec3(.83205,0.,-.55470))/91.,dot(W,vec3(-.4191,.6553,-.6286))/91.,dot(W,vec3(.3635,.7555,.5453))/-112.);
 sunlight=S*.5+.5;
 if(pass==1){gl_Position=vec4(S,1.);}
 else{vec3 d=W-eye;float z=dot(d,front);gl_Position=vec4(dot(d,side)*projection.x,dot(d,up)*projection.y,z*1.00026-.0800,z);}
}`;
const FRAG=`#version 300 es
precision highp float;precision highp int;in vec3 W,N,C,P,sunlight;
uniform int pass,quality;uniform vec3 eye;uniform sampler2D shadowTex;out vec4 color;
void main(){
 if(pass==1){color=vec4(1.);return;}
 vec3 n=normalize(N),l=normalize(vec3(.36,.76,.55));float light=max(0.,dot(n,l)),shade=1.;
 if(quality>0 && pass==0 && all(greaterThan(sunlight,vec3(.001)))&&all(lessThan(sunlight,vec3(.999)))){
 float b=.00085+.0011*(1.-light);vec2 e=1./vec2(textureSize(shadowTex,0));
 float lit=0.;for(int i=0;i<4;i++){vec2 of=vec2(float(i%2)-.5,float(i/2)-.5)*e;lit+=step(sunlight.z-b,texture(shadowTex,sunlight.xy+of).r);}
 shade=mix(.36,1.,lit*.25);}
 vec3 ambient=mix(vec3(.53,.60,.62),vec3(.74,.78,.77),clamp(n.y*.5+.5,0.,1.));
 vec3 rgb=C*(ambient+vec3(.43,.34,.20)*light*shade)*(.89+.11*clamp(1.+P.y,0.,1.));
 if(pass==0){float fog=clamp((length(W-eye)-35.)/170.,0.,.86);rgb=mix(rgb,vec3(.72,.78,.73),fog);}
 color=vec4(rgb,1.);
}`;
const SKYV=`#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p*2.-1.;gl_Position=vec4(uv,.999,1.);}`;
const SKYF=`#version 300 es
precision highp float;precision highp int;in vec2 uv;uniform vec3 side,up,front;uniform vec2 projection;out vec4 color;
void main(){vec3 d=normalize(front+side*uv.x/projection.x+up*uv.y/projection.y);float h=max(d.y,0.);vec3 sky=mix(vec3(.81,.84,.75),vec3(.40,.64,.74),smoothstep(0.,.8,h));float s=max(dot(d,normalize(vec3(.36,.76,.55))),0.);sky+=vec3(.29,.18,.055)*pow(s,10.)+vec3(.58,.45,.26)*smoothstep(.9992,.9998,s);color=vec4(sky,1.);}`;
function meshData(pyramid){
 const arr=[];
 function face(a,b,c,n){if(!n){let ab=b.map((v,i)=>v-a[i]),ac=c.map((v,i)=>v-a[i]);n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];if(n[1]<0)n=n.map(x=>-x);const l=Math.hypot(...n)||1;n=n.map(x=>x/l);}
 for(const p of [a,b,c])arr.push(...p,...n);}
 if(pyramid){const pts=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]];
 for(let i=0;i<4;i++)face(pts[i],pts[(i+1)%4],[0,.5,0]);face(pts[0],pts[1],pts[2],[0,-1,0]);face(pts[0],pts[2],pts[3],[0,-1,0]);}
 else for(let ax=0;ax<3;ax++)for(let sg of [-1,1]){let n=[0,0,0];n[ax]=sg;const ps=[];for(let [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){let p=[0,0,0];p[ax]=sg*.5;p[(ax+1)%3]=a*.5;p[(ax+2)%3]=b*.5;ps.push(p);}face(ps[0],ps[1],ps[2],n);face(ps[0],ps[2],ps[3],n);}
 return new Float32Array(arr);
}
function actorBoxes(out,u,age){
 const sy=Math.sin(u.yaw),cy=Math.cos(u.yaw),c=u.crouch?.32:0,pad=u.team===0?"#397891":"#9a5d46",jacket=u.team===0?"#627866":"#917e60",vest=u.team===0?"#526257":"#6d6753";
 const skin=["#c99370","#ac795c","#d4ab85","#a77e65","#c99673"][u.id%5],showFlash=u.fireTime>.03;
 function add(x,y,z,w,h,d,col,ax=0){out.push([u.x+cy*x+sy*z,u.y+y,u.z-sy*x+cy*z,w,h,d,col,u.yaw,ax,0]);}
 const swing=Math.sin(u.phase)*Math.min(1,u.walk/3);
 for(const s of [-1,1]){
  add(s*.15,.42-c*.38,.05+swing*s*.13,.23,.47-c*.35,.27,"#525b4d",swing*s*.36);
  add(s*.15,.14,swing*s*.18+.065,.245,.21,.39,"#3e4540");}
 add(0,.82-c*.52,0,.56,.25,.34,vest);
 add(0,1.16-c,0,.60,.57,.38,jacket);add(0,1.16-c,.18,.51,.45,.115,vest);add(0,1.14-c,-.225,.46,.48,.20,"#666957");
 for(let i=-1;i<2;i++)add(i*.135,1.07-c,.27,.105,.23,.095,"#777b62");
 add(0,1.61-c,0,.355,.35,.32,skin);add(0,1.80-c,-.015,.44,.19,.42,vest);
 add(0,1.72-c,.01,.46,.068,.455,"#536356");
 add(0,1.63-c,.167,.31,.075,.03,"#3e5050");add(0,1.55-c,.178,.068,.068,.066,skin);
 for(const s of [-1,1]){add(s*.36,1.32-c,.04,.191,.29,.22,jacket,-.48);add(s*.36,1.32-c,.048,.201,.10,.235,pad,-.48);}
 add(.30,1.21-c,.235,.17,.18,.32,skin,-.72);add(-.23,1.23-c,.275,.16,.15,.32,skin,-.72);
 add(.10,1.29-c,.39,.125,.15,.63,"#434a46");add(.10,1.27-c,.73,.065,.07,.28,"#343e3c");add(.10,1.16-c,.42,.09,.19,.10,"#555a4c");
 if(showFlash)add(.10,1.28-c,.96,.14,.14,.24,"#ffe7a1");
}
function heldGun(arr,u,t){
 const w=u.gun,aim=u.aim?1:0,walk=Math.min(1,u.walk/4),rel=u.reload?Math.sin(Math.PI*u.reload/WEAPONS[w].reload):0;
 const x=lerp(.29,0,aim)+Math.sin(u.phase)*.016*walk, y=lerp(-.235,-.145,aim)-Math.abs(Math.cos(u.phase))*.013*walk-.20*rel;
 const z=.51-u.fireTime*.49+aim*.09;
 const green=["#737a62","#708184","#987e59","#626e69"][w],dark="#333e3b",edge="#778078",hand="#b78c6e";
 function box(a,b,c,d,e,f,col,p=0){arr.push([x+a,y+b,z+c,d,e,f,col,-rel*.22,p+rel*.55,0]);}
 const length=[.45,.33,.59,.20][w];
 box(0,0,0,.136,.127,length,green);box(0,.051,-.005,.136,.032,length*.97,dark);
 box(0,-.084,-.065,.082,.17,.11,dark,-.20);box(0,-.121,.044,.088,.186,.095,edge,-.18);
 if(w!==3){box(0,-.014,-length*.60,.114,.093,.22,dark);box(0,-.034,-length*.84,.129,.145,.07,green);}
 box(0,.016,length*.64,.048,.056,w===2?.30:.16,dark);
 box(0,.018,length*.83+(w===2?.04:0),.069,.062,.066,edge);
 if(w===2){box(0,.109,-.017,.092,.085,.19,dark);box(0,.11,-.114,.077,.072,.016,"#517a7e");}
 else{box(-.029,.096,-.085,.015,.047,.026,dark);box(.029,.096,-.085,.015,.047,.026,dark);box(0,.084,length*.41,.014,.038,.016,"#c7d6a0");}
 for(let i=0;i<4&&w!==3;i++)box(0,.072,.035+i*.031,.117,.013,.012,edge);
 box(.04,-.095,-.106,.128,.095,.15,hand,-.2);box(.09,-.17,-.20,.18,.15,.26,"#718168",-.35);
 if(w!==3){box(-.071,-.082,.12,.10,.09,.14,hand);box(-.11,-.14,.09,.12,.12,.19,"#60745f",.34);}
 if(u.fireTime>.047)box(0,.018,length*.9+.09,.106,.10,.15,"#ffcf70",t);
}
function arrays(items){
 const data=new Float32Array(items.length*12);let i=0;for(const a of items){for(let j=0;j<6;j++)data[i++]=a[j];for(const c of ink(a[6]))data[i++]=c;data[i++]=a[7]||0;data[i++]=a[8]||0;data[i++]=a[9]||0;}return data;
}
class Painter{
 constructor(canvas){
 const gl=this.gl=canvas.getContext("webgl2",{antialias:true,alpha:false,powerPreference:"high-performance"});if(!gl)throw Error("WebGL 2 açılamadı. Tarayıcının grafik hızlandırmasını açıp oyunu yeniden başlat.");
 this.canvas=canvas;
 const program=(vs,fs)=>{let p=gl.createProgram();for(let [type,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){let v=gl.createShader(type);gl.shaderSource(v,s);gl.compileShader(v);if(!gl.getShaderParameter(v,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(v));gl.attachShader(p,v);}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));let uniform={};
 for(const key of ["eye","side","up","front","projection","pass","quality","shadowTex"])uniform[key]=gl.getUniformLocation(p,key);return {p,uniform};};
 this.scene=program(VERT,FRAG);this.sky=program(SKYV,SKYF);this.empty=gl.createVertexArray();
 this.meshes=[false,true].map(p=>{let a=meshData(p),b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);return {b,count:a.length/6};});
 this.batches=[0,0,1,0,0].map(k=>{let m=this.meshes[k],vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,m.b);
 for(const [i,offset] of [[0,0],[1,12]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,offset);}
 let buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let i=0;i<4;i++){gl.enableVertexAttribArray(i+2);gl.vertexAttribPointer(i+2,3,gl.FLOAT,false,48,i*12);gl.vertexAttribDivisor(i+2,1);}
 return {vao,buf,verts:m.count,n:0};});
 this.tex=gl.createTexture();this.fb=gl.createFramebuffer();this.sz=1024;gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,this.sz,this.sz,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
 for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);
 gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.tex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Gölge çizimi başlatılamadı.");gl.bindFramebuffer(gl.FRAMEBUFFER,null);this.lastShadow=-10;
 }
 upload(i,a,fixed=false){const gl=this.gl,b=this.batches[i];gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);gl.bufferData(gl.ARRAY_BUFFER,arrays(a),fixed?gl.STATIC_DRAW:gl.DYNAMIC_DRAW);b.n=a.length;}
 setMap(m){this.map=m;for(let i=0;i<3;i++)this.upload(i,m.geo[i],true);this.lastShadow=-10;}
 draw(i){let b=this.batches[i],gl=this.gl;if(!b.n)return;gl.bindVertexArray(b.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,b.verts,b.n);}
 render(g,id,opt){
 const gl=this.gl,u=g.units[id],quality=opt.quality,scale=[.67,.86,1][quality];
 let dpr=Math.min(devicePixelRatio||1,quality===2?1.4:1.05),width=Math.max(180,Math.round(innerWidth*dpr*scale)),height=Math.max(120,Math.round(innerHeight*dpr*scale));if(this.canvas.width!==width||this.canvas.height!==height){this.canvas.width=width;this.canvas.height=height;}
 const sy=Math.sin(u.yaw),cy=Math.cos(u.yaw),sp=Math.sin(u.pitch),cp=Math.cos(u.pitch);
 const front=[sy*cp,sp,cy*cp],side=[cy,0,-sy],up=[-sy*sp,cp,-cy*sp];
 const eye=[u.x,u.y+(u.dead?.73:u.crouch?1.05:1.57)+Math.sin(u.phase*2)*.027*Math.min(1,u.walk/5),u.z];
 const fov=opt.fov*(u.aim?WEAPONS[u.gun].zoom:1),fy=1/Math.tan(fov*Math.PI/360),aspect=width/height;
 this.camera={eye,front,side,up,fx:fy/aspect,fy};
 const dyn=[];
 for(const v of g.units)if(v.id!==id&&!v.dead)actorBoxes(dyn,v,g.age);
 for(const q of this.map.flags){const col=q.owner<0?"#d8bf87":TEAM[q.owner];dyn.push([q.x+4.47,6.05,q.z+.1,2.05,1,.13,col,Math.sin(g.age*2)*.07,0,0]);}
 for(const t of g.traces){const [x,y,z]=t.a,[tx,ty,tz]=t.b,dx=tx-x,dy=ty-y,dz=tz-z,l=Math.hypot(dx,dy,dz)||1;
 const k=t.team===0?"#f5d7a1":"#f6b58c";dyn.push([(x+tx)/2,(y+ty)/2,(z+tz)/2,.026,.026,l,k,Math.atan2(dx,dz),-Math.asin(dy/l),0]);}
 this.upload(3,dyn);const gun=[];if(!u.dead)heldGun(gun,u,g.age);this.upload(4,gun);
 const camera=(prog,overlay=false)=>{const x=prog.uniform;gl.uniform3fv(x.eye,overlay?[0,0,0]:eye);gl.uniform3fv(x.side,overlay?[1,0,0]:side);gl.uniform3fv(x.up,overlay?[0,1,0]:up);gl.uniform3fv(x.front,overlay?[0,0,1]:front);gl.uniform2f(x.projection,(overlay?1.50:fy)/aspect,overlay?1.50:fy);};
 const world=()=>{this.draw(0);if(quality>0)this.draw(1);this.draw(2);this.draw(3);};
 gl.activeTexture(gl.TEXTURE0);
 if(quality>0&&(g.age-this.lastShadow>.1||g.age<this.lastShadow)){gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);gl.viewport(0,0,this.sz,this.sz);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(this.scene.p);gl.uniform1i(this.scene.uniform.pass,1);world();this.lastShadow=g.age;}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);gl.useProgram(this.sky.p);camera(this.sky);gl.bindVertexArray(this.empty);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.DEPTH_TEST);gl.useProgram(this.scene.p);camera(this.scene);gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.uniform1i(this.scene.uniform.shadowTex,0);gl.uniform1i(this.scene.uniform.pass,0);gl.uniform1i(this.scene.uniform.quality,quality);world();gl.clear(gl.DEPTH_BUFFER_BIT);camera(this.scene,true);gl.uniform1i(this.scene.uniform.pass,2);this.draw(4);
 }
 project(x,y,z){const c=this.camera;if(!c)return null;let d=[x-c.eye[0],y-c.eye[1],z-c.eye[2]],dot=v=>v.reduce((a,b,i)=>a+b*d[i],0),f=dot(c.front);if(f<1)return null;const px=dot(c.side)*c.fx/f,py=dot(c.up)*c.fy/f;if(Math.abs(px)>.95||Math.abs(py)>.9)return null;return [(px+1)*50,(1-py)*50];}
}
