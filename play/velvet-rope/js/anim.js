'use strict';
/* Procedural rig driver. Each pose gives target joint angles; every joint is a damped spring chasing its target, so
   poses blend into each other, hands arrive after elbows, and hair and hems trail behind the body. Degrees, rig units. */
const CALM=matchMedia('(prefers-reduced-motion:reduce)').matches,TAU=Math.PI*2;
/* stiffness, damping: legs tight, arms relaxed, hands loose, cloth bouncy */
const SPR={hip:[620,46],kn:[620,46],ank:[420,36],sho:[130,17],elb:[150,17],wri:[85,10.5],torso:[120,17],head:[80,13],hair:[70,6.5],hem:[90,7.5],ty:[260,26],tx:[160,22],face:[90,16]};
const JN=['hip0','hip1','kn0','kn1','ank0','ank1','sho0','sho1','elb0','elb1','wri0','wri1','torso','head','hair','hem','ty','tx','face'];
const REST=[{},{sho0:42,elb0:-88,wri0:38},{sho0:14,elb0:-112,wri0:16},{hip0:8,hip1:-3,kn1:4,sho1:-14,elb1:-26}];
const sn=(t,p,o)=>Math.sin((t/p+(o||0))*TAU);
/* looped keyframes with smooth interpolation: [[phase,value],...] */
function kf(k,p){p-=Math.floor(p);for(let i=1;i<k.length;i++)if(p<=k[i][0]){const a=k[i-1],b=k[i],u=(p-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*u*u*(3-2*u)}return k[k.length-1][1]}
const HIP=[[0,-23],[.12,-18],[.5,20],[.62,13],[.82,-20],[1,-23]],KNE=[[0,3],[.12,12],[.3,3],[.48,9],[.68,50],[.88,10],[1,3]],ANK=[[0,-15],[.1,2],[.35,-4],[.52,24],[.7,12],[.9,-8],[1,-15]];
const POSE={
 walk(t,a){const p=a.ph,m=a.amp,q=p+.5;return{hip0:kf(HIP,p)*m,hip1:kf(HIP,q)*m,kn0:kf(KNE,p)*m,kn1:kf(KNE,q)*m,ank0:kf(ANK,p)*m,ank1:kf(ANK,q)*m,sho0:21*m*Math.cos(p*TAU)*-1+2,sho1:21*m*Math.cos(p*TAU)-2,elb0:-20-9*m*Math.cos(p*TAU),elb1:-20+9*m*Math.cos(p*TAU),wri0:-6,wri1:-6,torso:2.2+1.2*Math.sin(p*TAU),head:-.5-1*Math.sin(p*TAU),ty:-1.4*m*Math.cos(p*2*TAU)+.5,tx:0,face:3.2}},
 talk:t=>({sho1:-16+3*sn(t,2.3),elb1:-120+20*sn(t,1.25)+8*sn(t,.7),wri1:14*sn(t,.9),head:3+3.5*sn(t,1.7),torso:-1+1.6*sn(t,2.6)}),
 wave:t=>({sho1:-140,elb1:-12+25*sn(t,.55),wri1:16*sn(t,.55,-.18),head:-4,torso:-3.5}),
 pose:t=>({sho0:44,elb0:-92,wri0:40,sho1:-13,elb1:-8,hip1:-13,kn1:9,torso:-5,head:8+sn(t,3),tx:-1.5}),
 pose2:t=>({sho1:-152,elb1:-62,wri1:-30,sho0:40,elb0:-88,wri0:40,hip0:9,hip1:-5,torso:5,head:-8+sn(t,3),tx:2}),
 laugh:t=>({sho0:12,elb0:-108,wri0:12,torso:-5+2.2*sn(t,.3),head:-9+3*sn(t,.3,.1),ty:-1.3*Math.abs(sn(t,.6))}),
 toast:t=>({sho1:-60,elb1:-88+10*sn(t,1.1),wri1:8*sn(t,1.1,-.2),head:-3,torso:-2}),
 reach:t=>({sho1:-80,elb1:6+10*sn(t,.45),wri1:-18+14*sn(t,.45,-.2),torso:9,head:7,hip1:-14,kn1:12}),
 dance(t){const b=sn(t,1),h=Math.abs(sn(t,1));return{sho0:80+45*b,sho1:-80+45*b,elb0:46-22*b,elb1:-46-22*b,wri0:18*sn(t,1,-.15),wri1:18*sn(t,1,-.15),torso:7*b,head:-6*b,tx:3.5*b,ty:4*h-4,hip0:-7*b-3,hip1:-7*b+3,kn0:14*h,kn1:14*h,ank0:-6*h,ank1:-6*h}},
 clap:t=>({sho0:18,sho1:-18,elb0:-116+13*sn(t,.34),elb1:116-13*sn(t,.34),torso:1,head:3+2*sn(t,.68),ty:-.8*Math.abs(sn(t,.34))}),
 phone:t=>({sho1:-34,elb1:-164,wri1:-10,head:7+2*sn(t,3.1),torso:-2}),
 cross:t=>({sho0:16,elb0:-104,sho1:-16,elb1:104,head:-3+1.5*sn(t,4),torso:-3.5,hip1:-12,kn1:8,ank1:-7+5*Math.max(0,sn(t,.8))}),
 /* the crew at work */
 shoot:t=>({sho1:-52,elb1:-150+2*sn(t,1.7),wri1:0,sho0:-50,elb0:-96,wri0:-20,head:5+2*sn(t,2.6),torso:5+1.5*sn(t,2.6),hip0:7,hip1:-15,kn1:12,held:-4+3*sn(t,2.6)}),
 fix:t=>({sho1:-58+6*sn(t,.8),elb1:-44+16*sn(t,.55),wri1:16*sn(t,.4),sho0:-44,elb0:-52+10*sn(t,.7,.3),head:8,torso:7,held:20+18*sn(t,.4)}),
 call:t=>({sho1:-50,elb1:-140+3*sn(t,.5),sho0:44,elb0:-88,wri0:38,torso:4+2*sn(t,.5),head:-3+3*sn(t,.5),held:-8}),
 note:t=>({sho1:-14,elb1:-86,wri1:0,sho0:-22,elb0:-84+7*sn(t,.35),wri0:12*sn(t,.35),head:13,torso:2}),
 boom:t=>({sho1:-128+2*sn(t,3),elb1:-24,wri1:0,sho0:138,elb0:36,wri0:0,head:-5,torso:-3+sn(t,3.4),hip0:8,hip1:-10}),
 carry:t=>({sho1:-26,elb1:-104,wri1:0,held:1.5*sn(t,.7)}),
 sad:t=>({head:12,torso:4,sho0:3,sho1:-2,elb0:-6,elb1:-6}),
 lean:t=>({torso:10,head:8,sho1:-56,elb1:-22,wri1:-12,hip1:3,ank1:14})};
const RIG=new WeakMap();
function rigOf(e){let r=RIG.get(e);if(r)return r;const q=c=>[...e.querySelectorAll('.j.'+c)];if(!e.querySelector('.j'))return null;
 r={n:{},v:{},w:{},ph:Math.random(),t:Math.random()*20,bl:1+Math.random()*3,open:-1,ls:0,lt:0,lv:0};JN.forEach(k=>{if(k!='tx'&&k!='ty')r.n[k]=q(k);r.v[k]=0;r.w[k]=0});r.all=q('all')[0];r.eyes=q('eyes')[0];r.brow=q('brow')[0];r.mouth=q('mouth')[0];r.held=e.querySelector('.held');r.o=e.querySelector('.open');r.s=e.querySelector('.shut');r.fresh=1;RIG.set(e,r);return r}
/* vx: signed speed along the facing direction, world units per second */
function animate(e,dt,vx,o){const r=rigOf(e);if(!r)return;r.t+=dt;const t=r.t,cl=e.classList;let name='';for(const k in POSE)if(cl.contains(k)){name=k;break}
 o=o||{};r.amp=(o.amp||1)*(r.n.hem.length?.74:1);if(name=='walk'){r.ph+=dt*Math.max(35,Math.abs(vx))/(168*r.amp);r.amp*=Math.min(1,.35+Math.abs(vx)/(o.sp||200)*.65)}
 const m=CALM?0:1,ri=cl.contains('r1')?1:cl.contains('r2')?2:cl.contains('r3')?3:0;
 /* idle: weight on the near leg, slow breath, occasional glance and weight shift */
 const shift=m*Math.max(0,sn(t,11))**3,g={hip0:3-2*shift,hip1:-8+3*shift,kn0:0,kn1:5+5*shift,ank0:-3,ank1:3,sho0:9+m*sn(t,3.6),sho1:-4-m*sn(t,3.6),elb0:-15,elb1:-10,wri0:-6,wri1:8,torso:-2+m*.8*sn(t,3.6)+2*shift,head:3.5+m*(2.4*sn(t,6.3)+1.4*sn(t,2.9)),ty:m*-.55*sn(t,3.6),tx:-1+2.4*shift,face:2.2+m*1.3*sn(t,7.7)};
 Object.assign(g,REST[ri]);if(name)Object.assign(g,POSE[name](t,r));if(name=='walk'&&cl.contains('carrying'))Object.assign(g,POSE.carry(t));
 g.hair=m*1.1*sn(t,3.8)-vx*.045-(r.v.head||0)*.35;g.hem=m*.9*sn(t,4.4)-vx*.012+(name=='walk'?3*Math.sin(r.ph*2*TAU):0)-(r.v.torso||0)*.3;
 const n=Math.max(1,Math.ceil(dt/.017)),h=dt/n;
 for(const k of JN){if(r.fresh){r.v[k]=g[k];continue}const c=SPR[k]||SPR[k.replace(/\d/,'')];for(let i=0;i<n;i++){r.w[k]+=(c[0]*(g[k]-r.v[k])-c[1]*r.w[k])*h;r.v[k]+=r.w[k]*h}
  if((k=='hair'||k=='hem')&&Math.abs(r.v[k])>16){r.v[k]=16*Math.sign(r.v[k]);r.w[k]=0}}
 r.fresh=0;
 for(const k in r.n){const x=r.v[k].toFixed(2),s=k=='hem'?`skewX(${x}) scale(${(1+Math.min(.26,Math.abs(r.v.hip0-r.v.hip1)*.0085)).toFixed(3)},1)`:k=='hair'?`skewX(${x})`:k=='face'?`translate(${x})`:`rotate(${x})`;for(const el of r.n[k])el.setAttribute('transform',s)}
 r.all.setAttribute('transform',`translate(${r.v.tx.toFixed(2)},${r.v.ty.toFixed(2)})`);
 if(r.held)r.held.setAttribute('transform',`rotate(${(-(r.v.sho1+r.v.elb1+r.v.wri1+r.v.torso)+(g.held||0)).toFixed(1)})`);
 /* face: blinks at irregular intervals, speech, brows */
 r.bl-=dt;if(r.bl<-.15)r.bl=Math.random()<.18?.12:1.6+Math.random()*3.8;let ey=r.bl<0?Math.abs(r.bl+.075)/.075*.92+.08:1;if(name=='laugh')ey=Math.min(ey,.3);if(name=='lean')ey=.12;r.eyes.setAttribute('transform',`scale(1,${ey.toFixed(2)})`);
 const sp=name=='talk'||name=='laugh'||name=='call';if(sp!=r.open){r.open=sp;r.o.setAttribute('opacity',sp?1:0);r.s.setAttribute('opacity',sp?0:1)}
 const mo=name=='talk'||name=='call'?.35+.8*Math.abs(sn(t,.41)*sn(t,.17)):name=='laugh'?1.25+.2*sn(t,.3):1;r.mouth.setAttribute('transform',`scale(${name=='laugh'?1.25:1},${mo.toFixed(2)})`);
 r.brow.setAttribute('transform',`translate(0,${(name=='cross'?1.1:name=='laugh'||name=='wave'?-1.1:name=='talk'?-.7*Math.max(0,sn(t,1.9)):0).toFixed(2)})`)}

/* ---- moving scenery, kept out of the big background drawings so those stay cached ---- */
const amb=(cls,css,html)=>{const e=document.createElement('div');e.className='amb '+cls;e.style.cssText=css;e.innerHTML=html||'';return e};
const CARS=['#ff6b5e','#58c9a6','#6b4bd0','#e9e4dc'];
const carSvg=c=>`<svg width="190" height="78" viewBox="0 0 190 78"><ellipse cx="95" cy="72" rx="86" ry="5" fill="#0005"/><path d="M8 60V44q0-9 11-11l32-5L76 8h44l30 21 26 5q9 2 9 12v14z" fill="${c}"/><path d="M8 60V44q0-9 11-11l32-5L76 8h44l30 21 26 5q9 2 9 12v14z" fill="url(#vsh)"/><path d="M60 29L80 14h16v15zM102 14h16l22 15h-38z" fill="#d9f0f7"/><path d="M14 46h168" stroke="#0002" stroke-width="2"/><rect x="176" y="38" width="9" height="7" rx="3" fill="#fff3c4"/><g class="wh" style="transform-origin:45px 60px"><circle cx="45" cy="60" r="13" fill="#241c2e"/><circle cx="45" cy="60" r="6" fill="#cbbfd6"/><path d="M45 54v12M39 60h12" stroke="#76608c" stroke-width="2"/></g><g class="wh" style="transform-origin:148px 60px"><circle cx="148" cy="60" r="13" fill="#241c2e"/><circle cx="148" cy="60" r="6" fill="#cbbfd6"/><path d="M148 54v12M142 60h12" stroke="#76608c" stroke-width="2"/></g></svg>`;
function ambient(kind,W){const wl=$('#wl'),fl=$('#fl'),R1=(a,b)=>a+Math.random()*(b-a),add=e=>wl.appendChild(e);
 if(HUB[kind]){for(let i=0;i<6;i++){const s=R1(.6,1.3);fl.appendChild(amb('cloud',`left:${R1(-100,1000)}px;top:${R1(40,190)}px;opacity:${R1(.35,.65)};animation-duration:${R1(50,95)}s;animation-delay:${-R1(0,40)}s`,`<svg width="${170*s}" height="${60*s}" viewBox="0 0 170 60"><path d="M20 50Q2 48 10 36Q18 26 34 30Q40 8 66 12Q88 0 104 18Q126 12 134 30Q160 28 158 42Q156 50 142 50Z" fill="#fff"/><path d="M20 50Q2 48 10 40Q60 46 158 42Q156 50 142 50Z" fill="#8d6fa8" opacity=".25"/></svg>`))}
  for(let i=0;i<3;i++)fl.appendChild(amb('bird',`top:${R1(70,200)}px;animation-duration:${R1(22,38)}s;animation-delay:${-R1(0,30)}s`,'<svg width="26" height="12" viewBox="0 0 26 12"><path class="wing" d="M1 8Q7 0 13 8Q19 0 25 8" fill="none" stroke="#3b2553" stroke-width="2.4" stroke-linecap="round"/></svg>'));
  if(kind!='cove')for(let i=0;i<2;i++)add(amb('car'+(i?' back':''),`top:${i?470:486}px;z-index:${i?608:612};--w:${W}px;animation-duration:${R1(9,13)}s;animation-delay:${2+i*8+R1(0,5)}s`,carSvg(CARS[Math.floor(Math.random()*4)])));
  if(kind=='tin')for(let i=0;i<7;i++)add(amb('steam',`left:${[330,330,770,770,1200,1200,770][i]}px;top:${FL-40}px;animation-delay:${-i*.9}s`));
  if(kind=='cove')for(let i=0;i<16;i++)fl.appendChild(amb('glint',`left:${R1(0,1080)}px;top:${R1(312,410)}px;width:${R1(14,40)}px;animation-delay:${-R1(0,4)}s`));
  const c={alder:['#e08a3c','#c9603f'],tin:['#b9c4a0'],crest:['#ff9fb8','#ffd3dc'],cove:['#fff']}[kind];if(kind!='cove')for(let i=0;i<12;i++)add(amb('leaf',`left:${R1(0,W)}px;background:${c[i%c.length]};animation-duration:${R1(7,13)}s;animation-delay:${-R1(0,13)}s;z-index:${Math.random()<.5?440:640}`))}
 else if(kind=='club'||kind=='party'||kind=='runway'||kind=='talk'){const n=kind=='talk'?2:4;for(let i=0;i<n;i++)add(amb('beam',`left:${(i+.5)*W/n-70}px;--c:${['#ff9fb8','#7fe0c3','#ffd977','#b79cf0'][i%4]};animation-delay:${-i*1.3}s;animation-duration:${R1(5,8)}s`));
  if(kind!='talk')for(let i=0;i<14;i++)add(amb('spark',`left:${R1(20,W-20)}px;top:${R1(60,400)}px;animation-delay:${-R1(0,3)}s`))}
 else for(let i=0;i<14;i++)add(amb(kind=='date'?'fire':'mote',`left:${kind=='date'?R1(420,W):R1(0,W)}px;top:${R1(140,440)}px;animation-duration:${R1(6,12)}s;animation-delay:${-R1(0,10)}s`));
 add(amb('lightwash '+(HUB[kind]?'out':'in'),`width:${W}px`))}
function puff(x,y){const e=amb('puff',`left:${x}px;top:${y}px;z-index:${Math.round(y)-1}`,'<i></i><i></i><i></i>');$('#wl').appendChild(e);setTimeout(()=>e.remove(),600)}
