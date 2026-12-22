import * as T from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {TEAMS} from './teams';
import {getTrack,updateLine,TRACK_IDS,Track} from './tracks';
import {buildCar,Car} from './carBuilder';
import {step,CarState,VTOP,GEARV} from './physics';
import {NullNet,NetSync} from './netSync';
const $=(i:string)=>document.getElementById(i) as any;
const net:NetSync=new NullNet();
const S:any={tc:1,abs:1,gear:'auto',ba:0,sens:1,sa:0.5,lin:1,cam:0,line:false,q:0};
const DPR=[0.75,1,1.25],FOV=[65,80,85,55],CAMN=['Chase','T-cam','Nosecam','Heli'],HOR=0xf2a25c;
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.shadowMap.type=T.PCFSoftShadowMap;document.body.prepend(renderer.domElement);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(65,1,0.3,2800);
const sd=new T.Vector3(-0.75,0.1,0.65).normalize();
const sky=(()=>{const g=new T.SphereGeometry(2000,64,32),p=g.attributes.position,col:number[]=[],top=new T.Color(0x1b2757),mid=new T.Color(0xd9645a),hor=new T.Color(HOR),c=new T.Color(),v=new T.Vector3();
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).normalize();const y=v.y;
  if(y<0.3)c.copy(hor).lerp(mid,Math.max(y,0)/0.3);else c.copy(mid).lerp(top,Math.min((y-0.3)/0.5,1));
  const d=Math.max(v.dot(sd),0),gl=Math.pow(d,12)*0.7+Math.pow(d,700)*2;col.push(c.r+gl,c.g+gl*0.5,c.b+gl*0.15)}
 g.setAttribute('color',new T.Float32BufferAttribute(col,3));
 const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,depthWrite:false}));m.renderOrder=-1;scene.add(m);return m})();
scene.add(new T.HemisphereLight(0xffd9b0,0x445533,0.9));
const sun=new T.DirectionalLight(0xffb070,2.2);scene.add(sun,sun.target);
{const c=sun.shadow.camera;c.left=c.bottom=-45;c.right=c.top=45;c.near=1;c.far=400;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0005}
const shadow=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d')!,gr=x.createRadialGradient(32,32,2,32,32,32);
 gr.addColorStop(0,'rgba(0,0,0,.6)');gr.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gr;x.fillRect(0,0,64,64);
 return new T.Mesh(new T.PlaneGeometry(2.6,5.6).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}))})();
let envTex:T.Texture|null=null,comp:EffectComposer|null=null;
function applyQ(){const q=S.q;
 renderer.toneMapping=q>=1?T.ACESFilmicToneMapping:T.NoToneMapping;renderer.toneMappingExposure=0.95;
 renderer.shadowMap.enabled=q>=2;sun.castShadow=q>=2;shadow.visible=q<2;
 if(q>=2&&!envTex){const es=new T.Scene();es.add(sky.clone());envTex=new T.PMREMGenerator(renderer).fromScene(es,0.04).texture}
 scene.environment=q>=2?envTex:null;scene.fog=new T.Fog(HOR,[300,400,500][q],[1500,2000,2400][q]);resize()}
function resize(){const dpr=Math.min(devicePixelRatio,DPR[S.q]);renderer.setPixelRatio(dpr);renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
 if(S.q>=2){if(!comp){comp=new EffectComposer(renderer);comp.addPass(new RenderPass(scene,cam));comp.addPass(new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),0.35,0.6,0.88));comp.addPass(new OutputPass())}comp.setPixelRatio(dpr);comp.setSize(innerWidth,innerHeight)}}
addEventListener('resize',resize);
TEAMS.forEach(t=>$('team').add(new Option(t.name,t.id)));TRACK_IDS.forEach(([id,n])=>$('track').add(new Option(n,id)));
const h=new URLSearchParams(location.hash.slice(1));if(h.get('track'))$('track').value=h.get('track');if(h.get('seed'))$('seed').value=h.get('seed');
const els=document.querySelectorAll<HTMLInputElement>('[data-k]');
const sync=()=>{els.forEach(e=>{const v=S[e.dataset.k!];if(e.type==='checkbox')e.checked=v;else e.value=String(v)});$('q2').value=String(S.q)};
let snap=true;const setCam=()=>{cam.fov=FOV[S.cam];cam.updateProjectionMatrix();snap=true};
els.forEach(e=>e.oninput=()=>{S[e.dataset.k!]=e.type==='checkbox'?e.checked:(isNaN(+e.value)?e.value:+e.value);if(e.dataset.k==='cam')setCam()});
sync();applyQ();
let track:Track|null=null,car:Car|null=null,st:CarState,running=false,paused=false,started=false,idx=0,total=0,laps=0,lapStart=0,best=0,lastLap=0,dist=0,gear=1,si=0,ys=0,tp=0,bp=0;
const keys:Record<string,boolean>={};
function pause(on:boolean){if(!running)return;paused=on;$('pause').style.display=on?'flex':'none';if(on)sync()}
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Space')e.preventDefault();if(!running||e.repeat)return;
 if(e.code==='KeyP'||e.code==='Escape')pause(!paused);if(paused)return;
 if(e.code==='KeyC'){S.cam=(S.cam+1)%4;setCam();sync()}if(e.code==='KeyL'){S.line=!S.line;sync()}
 if(S.gear==='manual'){if(e.code==='KeyE')gear=Math.min(8,gear+1);if(e.code==='KeyQ')gear=Math.max(1,gear-1)}});
addEventListener('keyup',e=>keys[e.code]=false);
$('go').onclick=()=>{S.q=+$('q').value;applyQ();start()};
$('rnd').onclick=()=>{S.q=+$('q').value;applyQ();$('track').value='random';$('seed').value=String(1+Math.floor(Math.random()*999999));start()};
$('resume').onclick=()=>pause(false);
$('applyq').onclick=()=>{S.q=+$('q2').value;$('q').value=String(S.q);applyQ();pause(false);start()};
$('tomenu').onclick=()=>{pause(false);running=false;$('menu').style.display='flex';$('hud').style.display='none'};
const fmt=(ms:number)=>{const m=Math.floor(ms/60000),s=(ms%60000)/1000;return m+':'+(s<10?'0':'')+s.toFixed(2)};
function dispose(o:T.Object3D){o.traverse(c=>{const m=c as T.Mesh;if(m.geometry)m.geometry.dispose()});scene.remove(o)}
function start(){
 if(track)dispose(track.group);if(car)dispose(car.group);
 if($('track').value==='random'&&!$('seed').value)$('seed').value=String(1+Math.floor(Math.random()*999999));
 const seed=+$('seed').value||1;
 track=getTrack($('track').value,seed,S.q,$('rev').checked);scene.add(track.group);
 car=buildCar(TEAMS[$('team').selectedIndex],S.q);car.group.traverse(o=>{(o as T.Mesh).castShadow=S.q>=2});scene.add(car.group,shadow);
 const t0=track.tan[0];st={x:track.pts[0].x,z:track.pts[0].z,h:Math.atan2(t0.x,t0.z),vx:0,vz:0,steer:0,r:0,ax:0};
 idx=0;total=0;laps=0;best=0;lastLap=0;started=false;gear=1;si=0;tp=0;bp=0;ys=st.h;setCam();resize();
 location.hash=`track=${$('track').value}&seed=${seed}`;net.join(String(seed),TEAMS[$('team').selectedIndex].id);
 $('menu').style.display='none';$('hud').style.display='block';running=true;paused=false;$('pause').style.display='none';}
function locate(){const P=track!.pts,N=track!.N,W=Math.ceil(60/track!.sp);let b=1e12,bi=idx;
 for(let o=-W;o<=W;o++){const j=(idx+o+N)%N,dx=st.x-P[j].x,dz=st.z-P[j].z,d=dx*dx+dz*dz;if(d<b){b=d;bi=j}}
 let dl=bi-idx;if(dl>N/2)dl-=N;if(dl<-N/2)dl+=N;total+=dl;idx=bi;dist=Math.sqrt(b);}
function update(dt:number,now:number){
 const k=(a:string,b:string)=>keys[a]||keys[b]?1:0;
 si+=(k('KeyA','ArrowLeft')-k('KeyD','ArrowRight')-si)*Math.min(1,dt*6);
 const sOut=Math.sign(si)*Math.pow(Math.abs(si),S.lin);
 const kt=k('KeyW','ArrowUp'),kb=k('KeyS','ArrowDown')||(keys.Space?1:0); // analóg jellegű pedálrámpa
 tp+=(kt-tp)*Math.min(1,dt*(kt?5:9));bp+=(kb-bp)*Math.min(1,dt*7);
 let t=tp,b=bp;
 if(!started&&t){started=true;lapStart=now}
 locate();const T_=track!,C=car!,w=T_.width/2;
 let f=st.vx*Math.sin(st.h)+st.vz*Math.cos(st.h);
 if(S.ba&&started&&f>T_.vt[idx]+(S.ba===1?20:8)){t=0;b=Math.max(b,S.ba===1?0.5:0.8)}
 let cap=VTOP;if(S.gear==='manual')cap=GEARV[gear-1];else{gear=1;while(gear<8&&f>GEARV[gear-1]*0.97)gear++}
 const surf=dist<=w?{surf:1,drag:0}:dist<=w+1.3?{surf:0.92,drag:0}:{surf:0.5,drag:7},off=dist>w+1.3;
 step(st,{t,b,s:sOut},dt,{tc:S.tc,abs:S.abs,ba:S.ba,sens:S.sens,sa:S.sa,cap,...surf});
 const lim=w+7;if(dist>lim){const c=T_.pts[idx],kk=lim/dist;st.x=c.x+(st.x-c.x)*kk;st.z=c.z+(st.z-c.z)*kk;st.vx*=0.6;st.vz*=0.6}
 if(started&&total>=(laps+1)*T_.N){laps++;lastLap=now-lapStart;lapStart=now;if(!best||lastLap<best)best=lastLap}
 const sh=Math.sin(st.h),ch=Math.cos(st.h);f=st.vx*sh+st.vz*ch;
 T_.line.visible=S.line;if(S.line){const n=T_.tan[idx],c=T_.pts[idx];updateLine(T_,idx,(st.x-c.x)*-n.z+(st.z-c.z)*n.x,f)}
 C.group.position.set(st.x,0,st.z);C.group.rotation.y=st.h;shadow.position.set(st.x,0.04,st.z);shadow.rotation.y=st.h;
 if(S.q>=2){sun.target.position.set(st.x,0,st.z);sun.position.set(st.x+sd.x*150,sd.y*150+40,st.z+sd.z*150)}else sun.position.copy(sd).multiplyScalar(100);
 C.wheels.forEach(m=>m.rotation.x-=f*dt/0.36);C.fronts.forEach(p=>p.rotation.y=st.steer);
 C.brake.color.setHex(b>0?0xff0000:0x440000);
 let dy=st.h-ys;dy=Math.atan2(Math.sin(dy),Math.cos(dy));ys+=dy*(1-Math.exp(-[5,14,14,2.5][S.cam]*dt));
 const fx=Math.sin(ys),fz=Math.cos(ys),a=1-Math.exp(-(S.cam===3?3:9)*dt);
 let px,py,pz,lx,ly,lz;
 if(S.cam===0){px=st.x-fx*8;py=2.9;pz=st.z-fz*9;lx=st.x+fx*6;ly=1;lz=st.z+fz*6}
 else if(S.cam===1){px=st.x-sh*0.5;py=1.3;pz=st.z-ch*0.5;lx=px+fx*20;ly=py;lz=pz+fz*20}
 else if(S.cam===2){px=st.x+sh*3;py=0.62;pz=st.z+ch*3;lx=px+fx*20;ly=py;lz=pz+fz*20}
 else{px=st.x-fx*26;py=40;pz=st.z-fz*26;lx=st.x;ly=0;lz=st.z}
 if(snap||S.cam===1||S.cam===2){cam.position.set(px,py,pz);snap=false}
 else{cam.position.x+=(px-cam.position.x)*a;cam.position.y+=(py-cam.position.y)*a;cam.position.z+=(pz-cam.position.z)*a}
 cam.fov=FOV[S.cam]+Math.min(1,Math.abs(f)/VTOP)*(S.cam===3?3:12);cam.updateProjectionMatrix();cam.lookAt(lx,ly,lz);sky.position.copy(cam.position);
 net.sendState({x:st.x,z:st.z,h:st.h,v:f});
 const sec=Math.floor((((total%T_.N)+T_.N)%T_.N)/(T_.N/3))+1;
 $('spd').textContent=Math.round(Math.abs(f)*3.6)+' km/h';$('gear').textContent=(f<-1?'R':'G'+gear)+(S.gear==='manual'?' (M)':'');
 {const gv=GEARV[gear-1],g0=gear>1?GEARV[gear-2]*0.85:0,rv=Math.min(1,Math.max(0,(f-g0)/(gv-g0)));
  $('tb').style.height=Math.round(tp*60)+'px';$('bb').style.height=Math.round(bp*60)+'px';
  document.querySelectorAll('#rev i').forEach((e,n)=>(e as HTMLElement).style.opacity=rv>(n+1)/10?'1':'0.15')}
 $('lap').textContent=`Kör ${laps+1}: ${started?fmt(now-lapStart):'-'}  (előző: ${lastLap?fmt(lastLap):'-'})`;
 $('best').textContent='Legjobb: '+(best?fmt(best):'-');
 $('sec').textContent=`${T_.name} (${(T_.len/1000).toFixed(2)} km) · Szektor ${sec} · ${CAMN[S.cam]}`+(off?' · pályán kívül!':'');}
let last=performance.now(),fT=0,fN=0;
function loop(now:number){requestAnimationFrame(loop);const dt=Math.min((now-last)/1000,0.05);last=now;
 fN++;fT+=dt;if(fT>0.5){$('fps').textContent=Math.round(fN/fT)+' FPS';fN=0;fT=0}
 if(running&&!paused&&track)update(dt,now);
 if(S.q>=2&&comp)comp.render();else renderer.render(scene,cam)}
requestAnimationFrame(loop);
