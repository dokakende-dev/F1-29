// Kéttengelyes (single-track) dinamikus modell: telítődő gumikarakterisztika, lefelé szorítóerő, tengelyterhelés-átvitel,
// súrlódási kör (gáz/fék vs. oldaltapadás), hátsókerék-hajtás kipörgéssel, 58/42 fékeloszlás. Minden csapatnak azonos.
export interface CarState{x:number;z:number;h:number;vx:number;vz:number;steer:number;r:number;ax:number}
export interface Input{t:number;b:number;s:number} // s: +1 bal, -1 jobb
export interface Opts{tc:number;abs:number;ba:number;sens:number;sa:number;cap:number;surf:number;drag:number}
export const G=9.81,M=768,PW=665e3,CDA=1.3,RHO=1.2,CLA=4.0,L=3.4,AF=1.853,BR=1.547,IZ=1100,HC=0.28,MUF=1.8,MUR=1.9;
const dragF=(v:number)=>0.5*RHO*CDA*v*Math.abs(v);
const dragA=(v:number)=>dragF(v)/M;
const net=(v:number)=>Math.min(PW/(M*Math.max(v,6)),12+0.0039*v*v)-dragA(v);
export const VTOP=(()=>{let a=40,b=150;for(let i=0;i<40;i++){const m=(a+b)/2;if(net(m)>0)a=m;else b=m}return a})(); // ~340 km/h
export const GEARV=[.27,.38,.48,.58,.68,.78,.88,1].map(x=>x*VTOP);
export const accelAt=(v:number)=>Math.max(0.3,net(v));
export const brakeAt=(v:number)=>1.5*(G+0.003125*v*v)+dragA(v);
export const latAt=(v:number)=>1.85*(G+0.003125*v*v);
export const cornerV=(k:number)=>{const e=k-1.85*0.003125;return e<=1e-5?VTOP:Math.min(VTOP,Math.sqrt(1.85*G/e))};
const slip=(a:number)=>Math.sin(1.3*Math.atan(17*a));
function sub(c:CarState,i:Input,dt:number,o:Opts){
 let sh=Math.sin(c.h),ch=Math.cos(c.h),u=c.vx*sh+c.vz*ch,vy=c.vx*ch-c.vz*sh;
 const au=Math.max(u,0),DF=0.5*RHO*CLA*au*au;
 let tgt=i.s*0.34/(1+(au/80)**2)*o.sens;                                  // sebességfüggő kormányzási szög
 tgt+=Math.max(-0.12,Math.min(0.12,o.sa*0.9*Math.atan2(vy,Math.max(au,4)))); // kormány-asszisztens: ellenkormányzás csúszásnál
 c.steer+=(tgt-c.steer)*Math.min(1,dt*14);const d=c.steer;
 const Fzf=Math.max(500,M*G*BR/L+0.44*DF-M*c.ax*HC/L),Fzr=Math.max(500,M*G*AF/L+0.56*DF+M*c.ax*HC/L);
 const Cf=MUF*o.surf*Fzf,Cr=MUR*o.surf*Fzr;
 let Fd=u<o.cap?i.t*Math.min(PW/Math.max(au,5),35e3):0,spin=false;
 const lim=[1,0.97,0.85][o.tc]*Cr;if(Fd>lim){if(o.tc===0){spin=true;Fd=0.8*Cr}else Fd=lim}   // TC: Off=kipörög, Medium/Full=visszavág
 let Fbf=0,Fbr=0,lockF=false,lockR=false;
 if(i.b>0&&u>0.5){const D=1.6*(M*G+DF)*i.b*[1,1.08,1.15][o.ba],df=D*0.58,dr=D*0.42,lf=1.5*Fzf*o.surf,lr=1.5*Fzr*o.surf;
  if(o.abs){Fbf=Math.min(df,lf*0.97);Fbr=Math.min(dr,lr*0.97)}else{lockF=df>lf;lockR=dr>lr;Fbf=lockF?lf*0.8:df;Fbr=lockR?lr*0.8:dr}}
 else if(i.b>0)Fd-=3000*i.b;
 const Fxr=Fd-Fbr,Fxf=-Fbf;
 const sf=lockF?0.25:Math.sqrt(Math.max(0.04,1-(Fxf/Cf)**2)),sr=spin||lockR?0.3:Math.sqrt(Math.max(0.04,1-(Fxr/Cr)**2));
 const ua=Math.max(au,0.5),af=Math.atan2(vy+AF*c.r,ua)-d,ar=Math.atan2(vy-BR*c.r,ua);
 const Fyf=-Cf*sf*slip(af),Fyr=-Cr*sr*slip(ar);
 const res=dragF(u)+0.012*M*G*Math.sign(u)+(u>0.5&&!i.t?1500:0)+o.drag*M*Math.sign(u);
 const Fx=Fxr+Fxf*Math.cos(d)-Fyf*Math.sin(d)-res,Fyb=Fxf*Math.sin(d)+Fyf*Math.cos(d);
 c.ax=Fx/M;
 u+=(Fx/M+vy*c.r)*dt;vy+=((Fyb+Fyr)/M-u*c.r)*dt;c.r+=(AF*Fyb-BR*Fyr)/IZ*dt;u=Math.max(u,-6);
 if(u<4){const w=Math.max(0,(u-1.5)/2.5);c.r=c.r*w+(1-w)*(u*Math.tan(d)/L);vy*=w}  // lassú tartományban kinematikus
 c.h+=c.r*dt;sh=Math.sin(c.h);ch=Math.cos(c.h);
 c.vx=u*sh+vy*ch;c.vz=u*ch-vy*sh;c.x+=c.vx*dt;c.z+=c.vz*dt;}
export function step(c:CarState,i:Input,dt:number,o:Opts){const n=Math.max(1,Math.ceil(dt*240));for(let k=0;k<n;k++)sub(c,i,dt/n,o)}
