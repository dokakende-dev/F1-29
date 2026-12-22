import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {accelAt,brakeAt,cornerV} from './physics';
import data from './circuits.json';
export interface Track{name:string;width:number;N:number;sp:number;len:number;pts:T.Vector3[];tan:T.Vector3[];off:Float32Array;vt:number[];line:T.Mesh;group:T.Group}
const C=data as {id:string;n:string;l:string;len:number;p:number[][]}[];
export const TRACK_IDS:string[][]=[...C.map(c=>[c.id,c.n+' – '+c.l]),['random','🎲 Random pálya']];
const W:Record<string,number>={'mc-1929':9.5,'sg-2008':11,'az-2016':11,'sa-2021':12,'es-2026':12,'us-2023':14}; // pályaszélesség (m), alap 13
const QS=[{sp:10,tex:0,tree:0,stand:0},{sp:6,tex:512,tree:150,stand:10},{sp:4,tex:1024,tree:1200,stand:40}]; // School / Mid / Ultra
function rng(s:number){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function randomPts(seed:number){const r=rng(seed),R=650+r()*150,H=[2,3,4,5,6,7].map(k=>({k,a:0.35/k*(0.4+0.6*r()),ph:r()*6.283})),p:number[][]=[];
 for(let i=0;i<40;i++){const th=i/40*6.283185,rad=R*(1+H.reduce((s,h)=>s+h.a*Math.cos(h.k*th+h.ph),0));p.push([Math.cos(th)*rad*1.3,Math.sin(th)*rad])}return p}
let SP=6;
function ribbon(P:T.Vector3[],tan:T.Vector3[],o0:number,o1:number,y:number,col?:(i:number)=>T.Color,uvS?:number){
 const N=P.length,pos:number[]=[],c:number[]=[],uv:number[]=[],ix:number[]=[];
 for(let i=0;i<=N;i++){const j=i%N,nx=-tan[j].z,nz=tan[j].x;
  pos.push(P[j].x+nx*o0,y,P[j].z+nz*o0,P[j].x+nx*o1,y,P[j].z+nz*o1);
  if(col){const k=col(j);c.push(k.r,k.g,k.b,k.r,k.g,k.b)}
  if(uvS)uv.push(o0/uvS,i*SP/uvS,o1/uvS,i*SP/uvS);
  if(i<N){const a=2*i,b=a+2;ix.push(a,a+1,b,a+1,b+1,b)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 if(col)g.setAttribute('color',new T.Float32BufferAttribute(c,3));if(uvS)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(ix);g.computeVertexNormals();return g}
function wall(P:T.Vector3[],tan:T.Vector3[],o:number){const N=P.length,pos:number[]=[],uv:number[]=[],ix:number[]=[];
 for(let i=0;i<=N;i++){const j=i%N,nx=-tan[j].z*o,nz=tan[j].x*o;pos.push(P[j].x+nx,0,P[j].z+nz,P[j].x+nx,1.4,P[j].z+nz);uv.push(i*SP/16,0,i*SP/16,1);
  if(i<N){const a=2*i,b=a+2;ix.push(a,a+1,b,a+1,b+1,b)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);return g}
function noiseTex(s:number,c:number[],v:number,rep:number){const cv=document.createElement('canvas');cv.width=cv.height=s;const x=cv.getContext('2d')!,im=x.createImageData(s,s),d=im.data;
 for(let i=0;i<s*s;i++){const n=(Math.random()-0.5)*v;d[i*4]=c[0]+n;d[i*4+1]=c[1]+n;d[i*4+2]=c[2]+n;d[i*4+3]=255}
 x.putImageData(im,0,0);const t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rep,rep);t.colorSpace=T.SRGBColorSpace;return t}
function adTex(){const c=document.createElement('canvas');c.width=512;c.height=64;const x=c.getContext('2d')!;
 [['APEX','#c1121f'],['TURBO','#0077b6'],['GRIP','#f4a300'],['VELO','#2d6a4f']].forEach(([n,col],i)=>{x.fillStyle=col;x.fillRect(i*128,0,128,64);x.fillStyle='#fff';x.font='bold 34px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(n,i*128+64,34)});
 const t=new T.CanvasTexture(c);t.wrapS=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;return t}
function crowdTex(){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d')!;x.fillStyle='#555a66';x.fillRect(0,0,128,128);
 for(let i=0;i<900;i++){x.fillStyle=`hsl(${Math.random()*360},60%,${40+Math.random()*30}%)`;x.fillRect(Math.random()*128,Math.random()*128,3,3)}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
function terrain(P:T.Vector3[],w:number,q:number){ // dombok a pályától távolodva, sík a pálya körül
 let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of P){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)}
 const cx=(x0+x1)/2,cz=(z0+z1)/2,SZ=Math.max(x1-x0,z1-z0)+3600,n=q>=2?160:90;
 const g=new T.PlaneGeometry(SZ,SZ,n,n).rotateX(-Math.PI/2),pos=g.attributes.position,col=new Float32Array(pos.count*3),sub=P.filter((_,i)=>i%3===0);
 const hn=(x:number,z:number)=>Math.sin(x*0.0023+1.3)*Math.cos(z*0.0019)*0.5+Math.sin(x*0.0061+z*0.0047)*0.3+Math.sin(x*0.013-z*0.011+2)*0.2;
 const c1=new T.Color(0x56703f),c2=new T.Color(0x8a8a5a),c3=new T.Color(0x6d6a60),c=new T.Color();
 for(let i=0;i<pos.count;i++){const x=pos.getX(i)+cx,z=pos.getZ(i)+cz;let d=1e9;for(const p of sub){const dx=x-p.x,dz=z-p.z,dd=dx*dx+dz*dz;if(dd<d)d=dd}d=Math.sqrt(d);
  const k=Math.min(1,Math.max(0,(d-w-30)/260)),h=(hn(x,z)+0.6)*60*k*k;pos.setY(i,h);
  const t=Math.min(1,h/45);c.copy(c1).lerp(c2,Math.min(1,t*1.2+Math.abs(hn(x*3,z*3))*0.25)).lerp(c3,Math.max(0,t-0.55)*2);col.set([c.r,c.g,c.b],i*3)}
 g.setAttribute('color',new T.BufferAttribute(col,3));g.translate(cx,0,cz);g.computeVertexNormals();return g}
export function getTrack(id:string,seed:number,q:number,rev:boolean):Track{
 const Q=QS[q];SP=Q.sp;let raw:number[][],name:string,fw=13;
 if(id==='random'){raw=randomPts(seed);name='Random #'+seed}else{const c=C.find(c=>c.id===id)!;raw=c.p;name=c.n;fw=W[id]??13}
 if(rev)raw=[...raw].reverse();
 const w=fw/2,curve=new T.CatmullRomCurve3(raw.map(([x,z])=>new T.Vector3(x,0,z)),true,'centripetal');
 const L=curve.getLength(),N=Math.ceil(L/SP),P=curve.getSpacedPoints(N).slice(0,N);
 const tan=P.map((_,i)=>{const a=P[(i-1+N)%N],b=P[(i+1)%N];return new T.Vector3(b.x-a.x,0,b.z-a.z).normalize()});
 // racing line: görbület-minimalizáló relaxáció a pályaszélességen belül + valós autómodellel számolt sebességprofil
 const lim=w-1.8,off=new Float32Array(N),Qp=P.map(p=>p.clone());
 for(let it=0;it<400;it++)for(let i=0;i<N;i++){const a=Qp[(i-1+N)%N],b=Qp[(i+1)%N];
  const t=((a.x+b.x)/2-P[i].x)*-tan[i].z+((a.z+b.z)/2-P[i].z)*tan[i].x;
  off[i]+=(Math.max(-lim,Math.min(lim,t))-off[i])*0.5;Qp[i].set(P[i].x-tan[i].z*off[i],0,P[i].z+tan[i].x*off[i])}
 const kr=Qp.map((c,i)=>{const a=Qp[(i-1+N)%N],b=Qp[(i+1)%N],ux=c.x-a.x,uz=c.z-a.z,vx=b.x-c.x,vz=b.z-c.z;
  return 2*Math.abs(ux*vz-uz*vx)/(Math.hypot(ux,uz)*Math.hypot(vx,vz)*Math.hypot(b.x-a.x,b.z-a.z)+1e-6)});
 const vt=kr.map((_,i)=>{let s=0;for(let d=-2;d<=2;d++)s+=kr[(i+d+N)%N];return cornerV(s/5)*0.93});
 for(let k=0;k<2*N;k++){const i=k%N,j=(i+1)%N;vt[j]=Math.min(vt[j],Math.sqrt(vt[i]**2+2*accelAt(vt[i])*SP))}
 for(let k=2*N;k>=0;k--){const i=k%N,j=(i+1)%N;vt[i]=Math.min(vt[i],Math.sqrt(vt[j]**2+2*brakeAt(vt[j])*SP))}
 const B=(c:number,ex:T.MeshBasicMaterialParameters={})=>new T.MeshBasicMaterial({color:c,side:T.DoubleSide,...ex}),g=new T.Group();
 const std=(ex:T.MeshStandardMaterialParameters)=>new T.MeshStandardMaterial({side:T.DoubleSide,...ex});
 const gm=q>=2?std({vertexColors:true,map:noiseTex(256,[225,225,225],50,1100),roughness:1}):q?new T.MeshLambertMaterial({vertexColors:true,map:noiseTex(256,[225,225,225],50,700)}):B(0x56703f);
 const ground=new T.Mesh(q?terrain(P,w,q):new T.PlaneGeometry(20000,20000).rotateX(-Math.PI/2),gm);ground.position.y=-0.05;ground.receiveShadow=true;g.add(ground);
 const at=q>=2?std({map:noiseTex(Q.tex,[58,58,62],36,1),roughness:0.95}):q?new T.MeshLambertMaterial({map:noiseTex(Q.tex,[58,58,62],36,1),side:T.DoubleSide}):B(0x3d3d42);
 const asph=new T.Mesh(ribbon(P,tan,-w,w,0.01,undefined,q?6:undefined),at);asph.receiveShadow=true;g.add(asph);
 const wl=()=>new T.Color(0xffffff),vc=B(0xffffff,{vertexColors:true}),vcl=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 if(q===0)g.add(new T.Mesh(mergeGeometries([ribbon(P,tan,w-0.4,w-0.1,0.02,wl),ribbon(P,tan,-w+0.1,-w+0.4,0.02,wl)])!,vc)); // School: csak aszfalt + szélvonal
 else{
  const kc=(i:number)=>new T.Color(i%2?0xd01010:0xffffff),gv=()=>new T.Color(0xb89d6a);
  g.add(new T.Mesh(ribbon(Qp,tan,-1.7,1.7,0.02,()=>new T.Color(0x15151a)),B(0xffffff,{vertexColors:true,transparent:true,opacity:0.32,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))); // gumicsík az ideális íven
  g.add(new T.Mesh(mergeGeometries([ribbon(P,tan,w,w+1.3,0.02,kc),ribbon(P,tan,-w,-w-1.3,0.02,kc),ribbon(P,tan,w+1.3,w+7,0.012,gv),ribbon(P,tan,-w-1.3,-w-7,0.012,gv)])!,vcl));
  g.add(new T.Mesh(mergeGeometries([wall(P,tan,w+7),wall(P,tan,-w-7)])!,B(0xffffff,{map:adTex()})));
  [0,1/3,2/3].forEach((f,k)=>{const i=Math.floor(N*f),m=new T.Mesh(new T.PlaneGeometry(fw,k?0.6:2).rotateX(-Math.PI/2),B(k?0xffd400:0xffffff));m.position.set(P[i].x,0.03,P[i].z);m.rotation.y=Math.atan2(tan[i].x,tan[i].z);g.add(m)});
  const r=rng(id==='random'?seed:id.charCodeAt(0)*31+id.charCodeAt(1)),dm=new T.Object3D(),pos=(i:number,o:number)=>[P[i].x-tan[i].z*o,P[i].z+tan[i].x*o];
  const far=(x:number,z:number,m:number)=>{for(let i=0;i<N;i+=3){const dx=x-P[i].x,dz=z-P[i].z;if(dx*dx+dz*dz<m*m)return false}return true};
  const scatter=(n:number,o0:number,o1:number,clear:number,fn:(k:number,x:number,z:number,i:number)=>void)=>{let k=0;for(let tr=0;tr<n*4&&k<n;tr++){const i=Math.floor(r()*N),[x,z]=pos(i,(o0+r()*(o1-o0))*(r()<0.5?1:-1));if(far(x,z,clear))fn(k++,x,z,i)}return k};
  const M=Math.floor(L/120),post=new T.InstancedMesh(new T.BoxGeometry(1.4,2.4,1.4),B(0xff7a00),M),lamp=new T.InstancedMesh(new T.BoxGeometry(0.6,0.6,0.6),B(0xffe066),M);
  for(let k=0;k<M;k++){const i=Math.floor(k*N/M),[x,z]=pos(i,(w+9)*(k%2?1:-1));dm.scale.setScalar(1);dm.position.set(x,1.2,z);dm.updateMatrix();post.setMatrixAt(k,dm.matrix);dm.position.y=2.9;dm.updateMatrix();lamp.setMatrixAt(k,dm.matrix)}
  g.add(post,lamp);
  const gt=new T.Group(),bm=B(0x2a2a30);gt.position.copy(P[0]);gt.rotation.y=Math.atan2(tan[0].x,tan[0].z);
  for(const s of[1,-1]){const p=new T.Mesh(new T.BoxGeometry(0.7,9,0.7),bm);p.position.set(s*(w+2),4.5,0);gt.add(p)}
  const bm2=new T.Mesh(new T.BoxGeometry(fw+4.5,0.9,1),bm);bm2.position.y=9;gt.add(bm2);
  const ls=new T.InstancedMesh(new T.BoxGeometry(0.8,0.8,0.3),B(0xff2020),5);for(let k=0;k<5;k++){dm.position.set((k-2)*1.4,9,-0.6);dm.updateMatrix();ls.setMatrixAt(k,dm.matrix)}gt.add(ls);g.add(gt);
  const tg=q>=2?mergeGeometries([new T.CylinderGeometry(0.35,0.5,3,5).translate(0,1.5,0),new T.ConeGeometry(2.6,6,6).translate(0,6,0),new T.ConeGeometry(1.9,5,6).translate(0,9,0)])!:new T.ConeGeometry(2.4,9,5).translate(0,4.5,0);
  const tm=new T.InstancedMesh(tg,new T.MeshLambertMaterial({color:0xffffff}),Q.tree),cc=new T.Color();
  tm.count=scatter(Q.tree,w+16,w+140,w+14,(k,x,z)=>{dm.position.set(x,0,z);dm.scale.setScalar(0.7+r()*0.8);dm.rotation.y=r()*6;dm.updateMatrix();tm.setMatrixAt(k,dm.matrix);tm.setColorAt(k,cc.setHSL(0.24+r()*0.08,0.4+r()*0.2,0.15+r()*0.1))});g.add(tm);
  const sm=new T.InstancedMesh(new T.BoxGeometry(8,9,40),q>=2?B(0xffffff,{map:crowdTex()}):B(0x8a8f9a),Q.stand);
  sm.count=scatter(Q.stand,w+18,w+26,w+12,(k,x,z,i)=>{dm.position.set(x,4.5,z);dm.scale.setScalar(1);dm.rotation.y=Math.atan2(tan[i].x,tan[i].z);dm.updateMatrix();sm.setMatrixAt(k,dm.matrix)});g.add(sm);
  if(q>=2){const F=Math.floor(L/90),pl=new T.InstancedMesh(new T.CylinderGeometry(0.25,0.35,16,6),B(0x555a62),F),lm=new T.InstancedMesh(new T.BoxGeometry(3,0.5,1.2),B(0xffffff),F);
   for(let k=0;k<F;k++){const i=Math.floor(k*N/F),[x,z]=pos(i,(w+11)*(k%2?1:-1));dm.rotation.y=0;dm.position.set(x,8,z);dm.updateMatrix();pl.setMatrixAt(k,dm.matrix);dm.position.y=16;dm.updateMatrix();lm.setMatrixAt(k,dm.matrix)}g.add(pl,lm)}}
 // dinamikus racing line: a pozícióból az ideális ív felé simuló szalag, minden frame-ben frissül
 const LM=36,lg=new T.BufferGeometry(),ix:number[]=[];
 lg.setAttribute('position',new T.BufferAttribute(new Float32Array(LM*6),3));lg.setAttribute('color',new T.BufferAttribute(new Float32Array(LM*6),3));
 for(let k=0;k<LM-1;k++){const a=2*k;ix.push(a,a+1,a+2,a+1,a+3,a+2)}lg.setIndex(ix);
 const line=new T.Mesh(lg,B(0xffffff,{vertexColors:true,transparent:true,opacity:0.9,depthWrite:false}));line.frustumCulled=false;line.visible=false;g.add(line);
 return {name,width:fw,N,sp:SP,len:L,pts:P,tan,off,vt,line,group:g}}
export function updateLine(t:Track,idx:number,co:number,f:number){
 const LM=36,pa=t.line.geometry.attributes.position as T.BufferAttribute,ca=t.line.geometry.attributes.color as T.BufferAttribute,N=t.N,st=Math.max(1,Math.ceil(6/t.sp)),c=new T.Color(),o0=t.off[idx];
 for(let k=0;k<LM;k++){const j=(idx+k*st)%N,d=k*st*t.sp,o=t.off[j]+(co-o0)*Math.exp(-d/70),n=t.tan[j];
  for(let s=0;s<2;s++){const oo=o+(s?0.6:-0.6);pa.setXYZ(2*k+s,t.pts[j].x-n.z*oo,0.08,t.pts[j].z+n.x*oo)}
  const v=t.vt[j],v1=t.vt[(j+st)%N],need=d>5&&f>v?(f*f-v*v)/(2*d):0; // piros: fékezz (profil szerint vagy a jelenlegi sebességedhez képest)
  c.setHex(need>15||v1<v-0.2?0xff2a2a:(v1>v+0.2&&f<v+5)?0x22c55e:0xf5c542);
  ca.setXYZ(2*k,c.r,c.g,c.b);ca.setXYZ(2*k+1,c.r,c.g,c.b)}
 pa.needsUpdate=ca.needsUpdate=true}
