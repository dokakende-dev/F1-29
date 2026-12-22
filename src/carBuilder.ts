import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Team} from './teams';
export interface Car{group:T.Group;fronts:T.Group[];wheels:T.Object3D[];brake:T.MeshBasicMaterial}
const bx=(w:number,h:number,l:number)=>new T.BoxGeometry(w,h,l);
const cone=(r0:number,r1:number,len:number,dir:number,sy:number)=>new T.CylinderGeometry(r0,r1,len,10).rotateX(dir*Math.PI/2).scale(1,sy,1);
/** q: 0 School (kevés részlet), 1 Mid, 2 Ultra (PBR + clearcoat, több részlet). 2026-os arányok: 5.4 m hosszú, 1.9 m széles, 3.4 m tengelytáv. */
export function buildCar(t:Team,q:number):Car{
 const mk=(c:number)=>q>=2?new T.MeshPhysicalMaterial({color:c,metalness:0.25,roughness:0.35,clearcoat:1,clearcoatRoughness:0.08}):new T.MeshLambertMaterial({color:c});
 const P=mk(t.primary),S=mk(t.secondary),K=q>=2?new T.MeshStandardMaterial({color:0x111114,roughness:0.55,metalness:0.3}):new T.MeshLambertMaterial({color:0x141416});
 const rimM=q>=2?new T.MeshStandardMaterial({color:0xb8bcc4,metalness:0.9,roughness:0.25}):new T.MeshLambertMaterial({color:0x9a9aa2});
 const parts=new Map<T.Material,T.BufferGeometry[]>([[P,[]],[S,[]],[K,[]]]);
 const add=(m:T.Material,g:T.BufferGeometry,x=0,y=0,z=0,minQ=0)=>{if(q>=minQ)parts.get(m)!.push(g.translate(x,y,z))};
 add(P,cone(0.1,0.34,3.2,-1,0.9),0,0.48,-0.3);add(P,cone(0.06,0.22,2.2,1,0.7),0,0.34,2.2);
 add(K,bx(1.7,0.04,3.6),0,0.08,-0.1);add(S,bx(1.7,0.05,0.5),0,0.12,3.25);add(S,bx(1.55,0.05,0.5),0,1.0,-2.35);
 add(P,bx(0.28,0.38,0.5),0,0.93,-0.2,1);add(S,bx(0.03,0.45,1.6),0,0.85,-1.3,1);
 add(P,bx(1.5,0.03,0.25),0,0.2,3.1,1);add(P,bx(1.45,0.03,0.3),0,1.13,-2.4,1);add(K,bx(0.08,0.55,0.12),0,0.65,-2.2,1);
 add(K,bx(1.0,0.03,0.3),0,0.38,-2.45,1);add(K,bx(0.9,0.18,0.5),0,0.2,-2.0,1);
 add(K,new T.TorusGeometry(0.27,0.03,6,12,Math.PI),0,0.8,0.5,1);add(K,bx(0.05,0.05,0.7),0,0.96,0.9,1);add(S,new T.SphereGeometry(0.16,10,8),0,0.76,0.3,1);
 for(const s of[1,-1]){
  add(P,cone(0.18,0.36,1.8,-1,0.8),s*0.55,0.36,0.1);
  add(S,bx(0.04,0.05,3.4),s*0.86,0.1,-0.1,1);add(S,bx(0.04,0.26,0.5),s*0.95,0.2,3.2);add(S,bx(0.04,0.5,0.75),s*0.78,0.95,-2.35);
  add(S,bx(0.18,0.06,0.1),s*0.4,0.7,0.9,1);add(K,bx(0.9,0.03,0.05),s*0.5,0.3,1.7,1);add(K,bx(0.9,0.03,0.05),s*0.5,0.3,-1.65,1);
  add(K,bx(0.02,0.2,0.5),s*0.35,0.2,1.4,2);add(K,bx(0.02,0.2,0.4),s*0.5,0.2,1.0,2);add(K,bx(0.45,0.2,0.05),s*0.5,0.55,0.0,2); // bargeboardok, hűtőrács
  add(S,bx(0.04,0.2,0.3),s*0.5,0.13,3.0,2);}
 const g=new T.Group();
 parts.forEach((l,m)=>{const me=new T.Mesh(mergeGeometries(l)!,m);me.castShadow=true;g.add(me)});
 if(q>=1){const cv=document.createElement('canvas');cv.width=cv.height=64;const x=cv.getContext('2d')!;
  x.fillStyle='#'+t.numColor.toString(16).padStart(6,'0');x.font='bold 44px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(String(t.num),32,34);
  const num=new T.Mesh(new T.PlaneGeometry(0.6,0.6),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true}));num.rotation.set(-Math.PI/2,0,Math.PI);num.position.set(0,0.66,-0.95);g.add(num)}
 const brake=new T.MeshBasicMaterial({color:0x440000});g.add(new T.Mesh(bx(0.3,0.1,0.05),brake).translateY(0.6).translateZ(-2.1));
 const seg=q>=2?20:q?12:8,fronts:T.Group[]=[],wheels:T.Object3D[]=[],tw=[0.3,0.4];
 for(const [sx,z,fr] of [[1,1.7,0],[-1,1.7,0],[1,-1.65,1],[-1,-1.65,1]] as const){
  const piv=new T.Group(),spin=new T.Group(),tire=new T.Mesh(new T.CylinderGeometry(0.36,0.36,tw[fr],seg).rotateZ(Math.PI/2),K);tire.castShadow=true;
  spin.add(tire);if(q>=1)spin.add(new T.Mesh(new T.CylinderGeometry(0.23,0.23,tw[fr]+0.02,q>=2?12:5).rotateZ(Math.PI/2),rimM));
  piv.position.set(sx*0.88,0.36,z);piv.add(spin);g.add(piv);wheels.push(spin);if(!fr)fronts.push(piv);}
 return {group:g,fronts,wheels,brake};}
