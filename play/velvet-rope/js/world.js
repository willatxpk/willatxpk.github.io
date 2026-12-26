'use strict';
/* The walking world: camera, actors, props, prompts, drops. Game state stays in S; this only shows it and calls back. */
const Wd={key:'',W:0,k:1,cam:0,pan:null,actors:[],me:null,drops:[],props:[],busy:0,queued:null,gen:0,last:0,walkT:0};
const ASC=1.16;
function sceneKey(){return[S.at,S.at=='session'?S.ses.start:S.hub,JSON.stringify(S.av),S.at=='home'?S.furn+'|'+S.pets+'|'+S.baby:'',S.at=='session'&&S.ses.co?S.ses.co:'',S.partner].join('~')}
function mkActor(av,x,y,o){o=o||{};const e=document.createElement('div'),s=(o.s||1)*ASC;e.className='actor r'+(o.r!=null?o.r:Wd.actors.length%4);e.style.setProperty('--d',(-Math.random()*5).toFixed(2)+'s');e.style.zIndex=Math.round(y);
 e.innerHTML=`<div class="flip"><div>${avatar(av,100).replace('class="av"',`class="av" style="left:${-50*s}px;top:${-212*s}px;width:${100*s}px;height:${218*s}px"`)}</div></div>`+(o.tap?`<button class="hit" style="left:${-26*s}px;top:${-210*s}px;width:${52*s}px;height:${210*s}px" data-a="${o.tap}" data-v="${o.v}" aria-label="${o.label||'Person'}"></button>`:'')+(o.tag?`<span class="tag" style="top:6px">${o.tag}</span>`:'');
 $('#wl').appendChild(e);const a={e,x,y,tx:x,dir:o.dir||1,sp:o.sp||70,h:212*s,cb:null,o,pose:''};if(o.pose){a.rest=o.pose;setPose(a,o.pose)}Wd.actors.push(a);place(a);return a}
function place(a){a.e.style.transform=`translate(${a.x.toFixed(1)}px,${a.y}px)`;a.e.firstChild.style.transform=`scaleX(${a.dir})`}
function setPose(a,p){if(a.pose==p)return;if(a.pose)a.e.classList.remove(a.pose);a.pose=p;if(p)a.e.classList.add(p)}
function act(a,p,ms){clearTimeout(a.pt);setPose(a,p);a.pt=setTimeout(()=>{if(a.pose==p)setPose(a,a.rest||'')},ms||1100)}
function say(a,t,ms,idle){if(!t||!a)return;const o=a.e.querySelector('.say');if(o)o.remove();const b=document.createElement('div');b.className='say';b.style.top=-(a.h+18)+'px';b.textContent=t;a.e.appendChild(b);
 /* a reply briefly takes the place of any prompt it would cover; idle chatter gives way instead */
 const clear=()=>{const live=b.isConnected,r=live&&b.getBoundingClientRect();let hit=false;document.querySelectorAll('.prm').forEach(e=>{const q=e.getBoundingClientRect(),o=live&&q.left<r.right+4&&q.right>r.left-4&&q.top<r.bottom+4&&q.bottom>r.top-4;if(o)hit=true;e.classList.toggle('hush',!!o&&!idle)});if(hit&&idle)b.remove();return b.isConnected};
 clear();const iv=setInterval(()=>{if(!clear())clearInterval(iv)},120);setTimeout(()=>b.remove(),ms||2300)}
function face(a,x){a.dir=x>=a.x?1:-1;place(a)}
function walk(a,x,cb){a.tx=x;a.cb=cb||null;if(Math.abs(x-a.x)<3){a.x=x;a.cb=null;cb&&cb();return}clearTimeout(a.pt);a.dir=x>a.x?1:-1;setPose(a,'walk')}
/* player does something at x; taps during an animation are queued once */
function doAt(x,fn){Wd.pan=null;if(Wd.busy>Date.now()){Wd.queued=[x,fn];return}const g=Wd.gen;walk(Wd.me,Math.max(40,Math.min(Wd.W-40,x)),()=>{if(g==Wd.gen)fn()})}
const busy=ms=>{Wd.busy=Date.now()+ms};
function buildWorld(){const m=$('#main'),cur=S.at!='hub'&&Wd.base&&Wd.base.replace(/alder|tin|crest|cove/,'')!=S.at,keep=Wd.me&&Wd.base==S.at+S.hub?Wd.me.x:null;Wd.gen++;Wd.actors=[];Wd.drops=[];Wd.props=[];Wd.queued=null;Wd.busy=0;Wd.pan=null;Wd.base=S.at+S.hub;m.className='wm';
 m.innerHTML='<div id="scn"><div class="layer" id="fl"></div><div class="layer" id="wl"></div><div class="top"></div><div class="sb"></div><button class="edge l" data-a="pan" data-v="-1" aria-label="Look left">‹</button><button class="edge r" data-a="pan" data-v="1" aria-label="Look right">›</button></div>';
 const wl=$('#wl');let W=RW,start=450;
 if(S.at=='hub'){W=HUBW;const id=S.hub;start=DOORS[id][0][1]+60;$('#fl').innerHTML=wrapBg(1100,farLayer(id,1100));wl.innerHTML=wrapBg(W,streetLayer(id,W));
  DOORS[id].forEach(d=>{const b=document.createElement('div');b.className='door';b.dataset.k=d[0];b.style.left=d[1]+'px';b.style.top=(FL-196)+'px';const n={shop:HUB[id].shop,club:HUB[id].club[0]}[d[0]]||d[2];b.innerHTML=`<button class="zone" style="top:20px;width:150px;height:176px" data-a="door" data-v="${d[0]}" aria-label="${n}"></button><b>${n}</b>`;wl.appendChild(b)});
  const xs={alder:[400,725,1040,95,1330],tin:[420,810,900,1240,80],crest:[470,880,540,1290,90],cove:[450,860,930,1290,90]}[id];
  HUB[id].nodes.forEach((n,i)=>addProp(n[1],xs[i],i%2?486:470,'node',i,id+i,1));addProp('taxi',1420,508,'open','city',null,1.15);
  for(let i=0;i<5;i++)spawnPed(true)}
 else if(S.at=='home'){start=430;wl.innerHTML=wrapBg(W,ROOM.home());door(64,'leaveHome','Go out',150);const FX={poster:[620,250],mirror:[250,390],sofa:[450,452],plant:[590,452],candle:[290,462],piano:[770,462],tub:[680,470],trophy:[840,300]};addProp('wardrobe',180,452,'open','wardrobe',null,1.2);
  S.furn.forEach(f=>addProp(f,FX[f][0],FX[f][1],null,0,null,f=='sofa'?1.35:1.1));let i=0;const px0=[360,540,240,640];S.pets.forEach(p=>addProp(p,px0[i%4],505+(i++%2)*18,'pet',p,'pet'+p,.85));if(S.baby)addProp('baby',730,515,'pet','baby','baby',1);if(S.married&&S.partner)mkActor(npcAv(NP[S.partner].seed),560,488,{tag:NP[S.partner].name.split(' ')[0],tap:'chat',v:S.partner,dir:-1})}
 else if(S.at=='club'){start=330;wl.innerHTML=wrapBg(W,ROOM.club(S.hub));const f=S.partner&&NP[S.partner].hub!=S.hub?[NP[S.partner]]:[];NPCS.filter(n=>n.hub==S.hub).concat(f).forEach((n,i)=>mkActor(npcAv(n.seed),[300,430,640,800,560][i],[470,500,474,492,520][i],{tap:'chat',v:n.id,tag:n.name.split(' ')[0]+(S.contacts[n.id]?' ✓':''),dir:i%2?-1:1,pose:['','toast','','dance',''][i],label:n.name}));
  const k=rivalHere();if(k)mkActor(RVAV[k],710,512,{tap:'rival',v:k,tag:RV[k].n.split(' ')[0],pose:'cross',dir:-1,label:RV[k].n});zone(140,330,200,110,'bar');zone(520,440,200,90,'dance');door(860,'leaveClub','Leave',90)}
 else{const s=S.ses,ty=s.kind=='gig'?s.o.type:'date',sp=SPOTS[ty];start=ty=='date'?330:s.kind=='gig'?500:450;wl.innerHTML=wrapBg(W,ROOM[ty]()+DRESSING[ty]());Wd.ex=[];if(ty=='talk')wl.appendChild(amb('onair',`left:98px;top:120px`,'On air'));
  if(ty=='date')Wd.ex=[mkActor(npcAv(NP[s.who].seed),start-75,486,{sp:150,tag:NP[s.who].name.split(' ')[0]})];else sp.ex.forEach((e,i)=>Wd.ex.push(crew(e,i)));
  if(ty=='date')crew([860,70,'tray','carry','roam'],9);
  if(s.o&&s.o.rv)mkActor(RVAV[s.o.rv],680,466,{pose:'cross',tag:RV[s.o.rv].n.split(' ')[0],dir:-1});
  (s.co||[]).forEach((id,i)=>{const a=mkActor(npcAv(NP[id].seed),[385,515][i],458,{tap:'co',v:id,tag:NP[id].name.split(' ')[0],label:NP[id].name});a.co=id})}
 Wd.W=W;Wd.me=mkActor(S.av,keep==null?start:keep,S.at=='hub'?506:504,{sp:215,r:1});Wd.me.e.style.zIndex=600;ambient(S.at=='session'?(S.ses.kind=='gig'?S.ses.o.type:'date'):S.at=='hub'?S.hub:S.at,W);Wd.cam=null;fit();syncWorld();if(cur){const c=document.createElement('div');c.className='curtain';c.innerHTML='<i></i><i></i>';$('#scn').appendChild(c);setTimeout(()=>c.remove(),1500)}}
function door(x,a,t,dy){const b=document.createElement('div');b.className='door';b.style.left=x+'px';b.style.top=(FL-dy-70)+'px';b.innerHTML=`<button class="zone" style="top:20px;width:90px;height:${dy+50}px" data-a="${a}" aria-label="${t}"></button><b>${t}</b>`;$('#wl').appendChild(b)}
function zone(x,y,w,h,v){const b=document.createElement('button');b.style.cssText=`position:absolute;left:${x-w/2}px;top:${y}px;width:${w}px;height:${h}px`;b.dataset.a='club1';b.dataset.v=v;b.setAttribute('aria-label',v=='bar'?'Bar':'Dance floor');$('#wl').appendChild(b)}
function addProp(n,x,y,a,v,cd,s){const e=document.createElement('div');e.className='prop';e.style.cssText=`left:${x-40*s}px;top:${y-90*s}px;width:${80*s}px;height:${90*s}px;z-index:${Math.round(y)-1}`;e.innerHTML=propSvg(n,s)+(cd?'<span class="glint"></span>':'')+(a?`<button data-a="${a=='open'?'openAt':a}" data-v="${v}" aria-label="${n}"></button>`:'');$('#wl').appendChild(e);Wd.props.push({e,x,y,cd,n,v})}
let pedN=0;
/* crew members have a job, and keep doing it whether or not you are ready */
function crew(e,i){const back=e[2]=='boom',a=mkActor({...npcAv(900+e[1]),hold:e[2]||null},e[0],back?452:i>2?462:470,{dir:e[0]<250?1:-1,pose:e[3]=='note0'?'':e[3],sp:95,amp:.75,r:i%4,label:'Crew'});if(e[3]=='carry'||e[2]=='clip')a.e.classList.add('carrying');a.home=e[0];a.job=e[4];if(a.job)beat(a);return a}
function beat(a){const g=Wd.gen;setTimeout(()=>{if(g!=Wd.gen)return;const free=a.pose==(a.rest||'')&&a.tx==a.x&&!ov;if(free){const j=a.job,hush=Math.random()<.35;
  if(j=='photo'){act(a,'shoot',1900);setTimeout(()=>{if(g==Wd.gen&&a.pose=='shoot')pop(a)},900)}
  if(j=='style')act(a,'fix',2000);if(j=='light')act(a,'reach',1500);if(j=='direct')act(a,'call',1700);if(j=='cue')act(a,'talk',1300);if(j=='host')act(a,Math.random()<.5?'laugh':'talk',1500);
  if(j=='roam')walk(a,Math.max(30,Math.min(Wd.W-30,a.x<Wd.W/2?a.x+rnd(180,420):a.x-rnd(180,420))));
  if(hush&&!document.querySelector('.say'))say(a,pick(CREWSAY[j]),1900,true)}beat(a)},rnd(2600,6200))}
/* flashgun burst at the camera, not a full-screen flash */
function pop(a){const e=amb('popf',`left:${a.x+a.dir*34}px;top:${a.y-a.h*.9}px`);$('#wl').appendChild(e);setTimeout(()=>e.remove(),420)}
function spawnPed(init){const l=Math.random()<.5,x=init?100+Math.random()*(HUBW-200):l?-60:HUBW+60,y=pick([448,456,494,514]),i=pedN++,fan=Math.random()<.4,a=mkActor(npcAv(2000+rnd(0,400)),x,y,{sp:rnd(74,108),amp:.68,tap:'ped',v:i,label:'Passer-by'});a.ped=i;a.fan=fan;roam(a,!init)}
function roam(a){const g=Wd.gen,far=Math.random()<.35,x=far?(Math.random()<.5?-70:HUBW+70):80+Math.random()*(HUBW-160);walk(a,x,()=>{if(g!=Wd.gen)return;if(a.x<0||a.x>HUBW){a.e.remove();Wd.actors.splice(Wd.actors.indexOf(a),1);spawnPed();return}const r=Math.random();if(r<.35){a.rest='phone';setPose(a,'phone')}else if(r<.5)act(a,'laugh',1200);if(Math.random()<.4)say(a,pick(STREET));setTimeout(()=>{a.rest='';if(g==Wd.gen&&!a.hold)roam(a)},rnd(1800,4200))})}
function fit(){const s=$('#scn');if(!s)return;Wd.vw=s.clientWidth;Wd.k=s.clientHeight/WH;Wd.k=Math.max(Wd.k,Wd.vw/Wd.W)}
addEventListener('resize',fit);
function frame(t){requestAnimationFrame(frame);const dt=Math.min(.05,(t-Wd.last)/1000||0);Wd.last=t;if(ov)document.querySelectorAll('#ov .actor').forEach(e=>animate(e,dt,0));if(!Wd.me||!$('#wl'))return;
 const vis0=Wd.vw/Wd.k;for(const a of Wd.actors.slice()){let vx=0;if(a.tx!=a.x){const df=a.tx-a.x,ad=Math.abs(df);
   /* ease in over a stride, ease out into the stop */
   a.v=Math.min(a.sp,(a.v||0)+a.sp*4*dt,Math.max(26,Math.sqrt(2*a.sp*3.2*ad)));const st=a.v*dt;
   if(ad<=Math.max(st,.6)){const fast=a.v;a.x=a.tx;a.v=0;setPose(a,a.rest||'');place(a);if(a==Wd.me&&fast>20)puff(a.x,a.y);const c=a.cb;a.cb=null;c&&c()}else{a.x+=Math.sign(df)*st;vx=a.v;place(a)}}else a.v=0;
  if(a.x>Wd.cam-90&&a.x<Wd.cam+vis0+90)animate(a.e,dt,vx,a.o.amp?{amp:a.o.amp,sp:a.sp}:{sp:a.sp})}
 if(!$('#wl'))return;
 if(Wd.queued&&Wd.busy<Date.now()){const q=Wd.queued;Wd.queued=null;doAt(q[0],q[1])}
 const vis=Wd.vw/Wd.k,max=Math.max(0,Wd.W-vis),want=Math.max(0,Math.min(max,Wd.pan!=null?Wd.pan:Wd.me.x-vis/2));if(Wd.pan!=null)Wd.pan=want;Wd.cam=Wd.cam==null?want:Wd.cam+(want-Wd.cam)*Math.min(1,dt*(Wd.drag?30:5));
 $('#wl').style.transform=`translate3d(${-Wd.cam*Wd.k}px,0,0) scale(${Wd.k})`;const fl=$('#fl');if(fl.firstChild)fl.style.transform=`translate3d(${-Wd.cam*Wd.k*Math.min(.4,Math.max(0,1100-vis)/Math.max(1,max))}px,0,0) scale(${Math.max(Wd.k,Wd.vw/1100)})`;
 const E=document.querySelectorAll('.edge');E[0].hidden=Wd.cam<12;E[1].hidden=Wd.cam>max-12;
 for(const d of Wd.drops.slice()){d.age+=dt;if(d.y<d.g||d.vy<0){d.vy+=900*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;if(d.y>=d.g){d.y=d.g;if(d.vy>140)d.vy*=-.42;else d.vy=0;d.vx*=.6}d.e.style.transform=`translate(${d.x}px,${d.y}px)`}if(d.age>2)collect(d)}}
/* rewards are already banked; the tokens show them landing */
function burst(x,y,list){list.forEach((l,i)=>{const e=document.createElement('button');e.className='dropx '+l[0];e.textContent={c:'$',e:'⚡',x:'XP',s:'★',h:'♥',f:'+1'}[l[0]];const d={e,x,y,g:rnd(500,535),vx:rnd(-110,110),vy:-rnd(260,400),age:-i*.12,txt:l[1],k:l[0]};e.onclick=ev=>{ev.stopPropagation();collect(d)};$('#wl').appendChild(e);Wd.drops.push(d)})}
const DC={c:'#7fe0c3',e:'#ffd34d',x:'#d8c8ff',s:'#f2c14e',h:'#ff9fb8',f:'#9fd0ff'};
function collect(d){const i=Wd.drops.indexOf(d);if(i<0)return;Wd.drops.splice(i,1);const r=d.e.getBoundingClientRect();px=r.left+13;py=r.top+8;d.e.remove();const a=$('#app').getBoundingClientRect();if(px>a.left&&px<a.right&&!ov)fl(d.txt,DC[d.k])}
function flash(){const f=document.createElement('div');f.className='flash';$('#scn').appendChild(f);setTimeout(()=>f.remove(),500)}
function syncWorld(){if(!$('#scn'))return;const h=HUB[S.hub],top=(a,b,p)=>`<h2><small>${a}</small>${b}</h2>${p||''}`;let t='',sb='';
 if(S.at=='hub')t=top(h.sub,h.name,'<button class="pill" data-a="open" data-v="city">Map</button>');
 if(S.at=='home')t=top('Alder Row, fourth floor','Your flat','<button class="pill" data-a="open" data-v="homeshop">Furnish</button>');
 if(S.at=='club')t=top(h.name,h.club[0],'<button class="pill" data-a="leaveClub">Leave</button>');
 if(S.at=='session'&&S.ses){const s=S.ses,g=s.kind=='gig';t=top(g?'Booking':'Date at '+HUB[s.hub].club[0],g?esc(s.o.title):NP[s.who].name,'<button class="pill" data-a="stepOut">Step out</button>');
  sb=`<div class="stars ${g?'':'hearts'}">${starRow(s.prog,s.need)}</div><b>${dur((s.end-T())/SPEED)}</b> left · ${Math.min(s.need,Math.floor(s.prog))}/${s.need}${S.en<1?'<br>Out of energy. Step out and tap things on the street, or wait.':''}`;
  const ty=g?s.o.type:'date',acts=g?GIGS[s.o.type].a:DATEA,done=s.prog>=s.need;
  s.bub.forEach((b,i)=>{const k=acts.findIndex(a=>a[0]==b.l);let e=document.querySelector(`.prm[data-v="${i}"]`);if(e&&(e.dataset.k!=k||done)){e.remove();e=null}if(done)return;
   if(!e){e=document.createElement('button');e.className='prm'+(g?'':' date');e.dataset.a='bub';e.dataset.v=i;e.dataset.k=k;const W=SPOTS[ty].who,own=g&&W[k]!=null&&W.indexOf(W[k])==k&&Math.abs(SPOTS[ty].ex[W[k]][0]-SPOTS[ty].x[k])<115;e.style.left=(own?SPOTS[ty].ex[W[k]][0]:SPOTS[ty].x[k])+'px';e.style.top=(own?146:k%2?148:166)+'px';e.innerHTML=`${b.l}<i>⚡${b.c}</i>`;$('#wl').appendChild(e)}e.disabled=S.en<b.c});
  let pv=null;[...document.querySelectorAll('.prm')].map(e=>({e,x:parseFloat(e.style.left)})).sort((a,b)=>a.x-b.x).forEach(q=>{q.y=pv&&q.x-pv.x<126&&pv.y>130?112:160;q.e.style.top=q.y+'px';pv=q});
  Wd.actors.forEach(a=>{if(a.co){const l=(s.coT[a.co]||0)-T(),g=a.e.querySelector('.tag');g.textContent=l>0?dur(l/SPEED):NP[a.co].name.split(' ')[0]+' ★';g.style.background=l>0?'':'#c8871a'}})}
 const T0=$('.top');if(T0.dataset.h!=t){T0.innerHTML=t;T0.dataset.h=t}$('.sb').innerHTML=sb;
 Wd.props.forEach(p=>{if(p.cd){const c=(S.cd[p.cd]||0)>T();p.e.classList.toggle('cd',c);if(!c)p.e.classList.remove('fly')
  ;if((p.n=='Pigeon'||p.n=='Gull')&&!p.e.classList.contains('fly'))p.e.classList.toggle('gone',c)}});
 if(S.at=='hub'){const n=S.offers.filter(o=>o.hub==S.hub).length,d=document.querySelector('.door[data-k=studio]');if(d){d.classList.toggle('hot',n>0);d.querySelector('b').textContent=n?`Studio: ${n} booking${n>1?'s':''}`:'Studio'}}}
/* tap vs drag */
let dg=null,dragged=false;
document.addEventListener('pointerdown',e=>{dragged=false;if(e.target.closest('#scn'))dg={x:e.clientX,c:Wd.cam}});
document.addEventListener('pointermove',e=>{if(!dg)return;const d=e.clientX-dg.x;if(Math.abs(d)>9||dragged){dragged=true;Wd.drag=1;Wd.pan=dg.c-d/Wd.k}});
['pointerup','pointercancel'].forEach(n=>document.addEventListener(n,()=>{dg=null;Wd.drag=0}));
document.addEventListener('click',e=>{if(dragged){dragged=false;e.stopPropagation();e.preventDefault();return}
 if(e.target.closest('#scn')&&!e.target.closest('button')&&Wd.me){const r=$('#scn').getBoundingClientRect();Wd.queued=null;if(Wd.busy>Date.now())return;Wd.pan=null;walk(Wd.me,Math.max(40,Math.min(Wd.W-40,Wd.cam+(e.clientX-r.left)/Wd.k)))}},true);
requestAnimationFrame(frame);
