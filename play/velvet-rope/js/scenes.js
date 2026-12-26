'use strict';
/* Original scenery and props. World units: 560 tall, floor line at y=430. */
const WH=560,FL=430;
const R=(x,y,w,h,f,e)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${e||''}/>`,
 PT=(d,f,e)=>`<path d="${d}" fill="${f}" ${e||''}/>`,CI=(x,y,r,f,e)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e||''}/>`,EL=(x,y,a,b,f,e)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${e||''}/>`,
 LN=(d,c,w,e)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w||2}" stroke-linecap="round" ${e||''}/>`,
 GL=(x,y,r,c,o)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}" filter="url(#blur)"/>`;
const wrapBg=(w,s)=>`<svg class="bgx" width="${w}" height="${WH}" viewBox="0 0 ${w} ${WH}" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
const SKY={alder:['#5b4b9a','#ff9d78','#ffe0a3'],tin:['#17395a','#63a9a6','#ffe7b0'],crest:['#7a5aa8','#ffb3b5','#fff0c9'],cove:['#3f9fd0','#bfe9ea','#fff6cf']};
const TOWN={
 alder:{far:'#6d4f8c',walls:['#b4604f','#8c4a57','#c98a62','#7b5a7f'],trim:'#f3dfc0',win:'#ffe3a1',pave:'#b9a7b3',road:'#5a4c66'},
 tin:{far:'#2d5c70',walls:['#4b6f7c','#7a5648','#39566b','#8a7a5c'],trim:'#dfe9e0',win:'#ffdf94',pave:'#8fa0a3',road:'#33454f'},
 crest:{far:'#a07bb0',walls:['#f3e4d6','#e9cfc9','#dfe3d2','#f0d9b4'],trim:'#ffffff',win:'#9cc6d8',pave:'#e6d6cf',road:'#8d7a90'},
 cove:{far:'#79bfc9',walls:['#ff9c8a','#7fd3c0','#ffd27a','#a9c8f0'],trim:'#ffffff',win:'#3f7d95',pave:'#f0dbab',road:'#e5c88f'}};
const HUBW=1500,DOORS={alder:[['studio',250,'Studio'],['shop',560,''],['club',880,''],['home',1180,'Your flat']],tin:[['shop',250,''],['studio',620,'Studio'],['club',1050,'']],crest:[['club',270,''],['studio',680,'Studio'],['shop',1090,'']],cove:[['studio',260,'Studio'],['club',660,''],['shop',1080,'']]};
function farLayer(id,W){return farBase(id,W)+`<defs><linearGradient id="hz${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY[id][1]}" stop-opacity="0"/><stop offset="1" stop-color="${SKY[id][2]}" stop-opacity=".7"/></linearGradient></defs>`+R(0,230,W,210,`url(#hz${id})`)}
function farBase(id,W){const r=mulberry(id.length*31+7),s=SKY[id],t=TOWN[id];let o=`<defs><linearGradient id="sky${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s[0]}"/><stop offset="1" stop-color="${s[1]}"/></linearGradient></defs>`+R(0,0,W,WH,`url(#sky${id})`);
 o+=GL(W*.62,150,70,s[2],.7)+CI(W*.62,150,34,s[2]);
 if(id=='cove'){o+=R(0,300,W,140,'#2d8fae');for(let i=0;i<40;i++)o+=LN(`M${r()*W} ${308+r()*110}h${14+r()*34}`,'#fff',2,'opacity=".4"');for(let i=0;i<3;i++){const x=120+i*W/3+r()*80;o+=PT(`M${x} 312l0-46l30 46z`,'#fff')+PT(`M${x-4} 312l0-34l-18 34z`,'#ffd27a')+PT(`M${x-28} 316h66l-10 12h-46z`,'#c65b4e')}return o}
 if(id=='crest'){o+=PT(`M0 330Q${W*.2} 190 ${W*.42} 300T${W*.8} 250T${W} 290V440H0Z`,t.far,'opacity=".75"');for(let i=0;i<16;i++){const x=r()*W,y=290+r()*60;o+=R(x,y,26,18,'#fbeee4','opacity=".8"')+PT(`M${x-3} ${y}l16-11l16 11z`,'#b06a6a')}for(let i=0;i<40;i++)o+=EL(r()*W,330+r()*60,9,18,'#6e6a86','opacity=".6"');return o}
 for(let x=-10;x<W;){const w=40+r()*50,h=90+r()*170;o+=R(x,FL-h,w,h,t.far,'opacity=".8"');for(let y=FL-h+12;y<FL-20;y+=20)for(let q=x+8;q<x+w-10;q+=15)if(r()<.4)o+=R(q,y,6,9,t.win,'opacity=".55"');if(id=='tin'&&r()<.5)o+=R(x+w/2-5,FL-h-50,11,52,t.far)+EL(x+w/2+14,FL-h-66,24,10,'#fff','opacity=".25"');x+=w+r()*6}return o}
function building(r,id,x,w,h,kind){const t=TOWN[id],c=t.walls[Math.floor(r()*4)],y=FL-h;let o=R(x,y,w,h,c)+R(x+w-14,y,14,h,'#000','opacity=".12"');
 if(id=='alder'){for(let i=0;i<w*h/900;i++)o+=R(x+4+r()*(w-24),y+14+r()*(h-20),12,4,'#000','opacity=".09"');o+=R(x-5,y-10,w+10,14,t.trim)}
 if(id=='tin'){for(let q=x+10;q<x+w;q+=11)o+=LN(`M${q} ${y+4}V${FL}`,'#0002',2);let p=`M${x} ${y}`;const n=Math.max(2,Math.round(w/70));for(let i=0;i<n;i++)p+=`L${x+w/n*i} ${y-30}L${x+w/n*(i+1)} ${y}`;o+=PT(p+'Z',c)+PT(p+'Z','#0003')}
 if(id=='crest'){o+=PT(`M${x-10} ${y}L${x+w/2} ${y-42}L${x+w+10} ${y}Z`,'#a4575c')+R(x-8,y-2,w+16,10,t.trim);for(const q of[x+8,x+w-22])o+=R(q,y+8,13,h-8,'#fff','opacity=".75"')}
 if(id=='cove'){for(let q=y+12;q<FL;q+=13)o+=LN(`M${x} ${q}H${x+w}`,'#0000001a',1.5);o+=PT(`M${x-12} ${y+4}L${x+w/2} ${y-38}L${x+w+12} ${y+4}Z`,'#fff')+PT(`M${x+4} ${y}L${x+w/2} ${y-28}L${x+w-4} ${y}Z`,c)}
 const wy1=kind?FL-215:FL-60;for(let q=y+24;q<wy1;q+=58)for(let k=x+22;k<x+w-44;k+=50){const lit=r()<.6;o+=R(k-3,q-3,34,42,t.trim)+R(k,q,28,36,lit?t.win:'#3b3554')+LN(`M${k+14} ${q}v36M${k} ${q+17}h28`,t.trim,2);if(r()<.35)o+=R(k-4,q+37,36,7,'#8a5a3c')+CI(k+4,q+35,5,'#ff7d8b')+CI(k+15,q+34,6,'#5fa866')+CI(k+25,q+35,5,'#ffd27a')}
 if(kind){const cx=x+w/2,ac={studio:'#f2c14e',shop:'#ff6b5e',club:'#6b4bd0',home:'#58c9a6'}[kind],fy=FL-150;
  o+=R(x+12,fy,w-24,150,'#2a1d36')+R(x+20,fy+10,w/2-54,112,'#ffe9bd')+R(cx+34,fy+10,w/2-54,112,'#ffe9bd');
  const winX=[x+20,cx+34],ww=w/2-54;
  for(const q of winX){if(kind=='shop'){for(let k=0;k<2;k++){const m=q+ww*(.3+.4*k);o+=CI(m,fy+40,7,'#c9a88a')+PT(`M${m-11} ${fy+50}h22l5 52h-32z`,['#ff9fb8','#7fe0c3','#8d5bd6','#f2c14e'][Math.floor(r()*4)])+R(m-1,fy+100,3,20,'#76608c')}}
   if(kind=='club')o+=R(q,fy+10,ww,112,'#4a2358')+CI(q+ww*.3,fy+50,9,'#ff9fb8','opacity=".8"')+CI(q+ww*.7,fy+36,7,'#7fe0c3','opacity=".8"')+EL(q+ww/2,fy+112,ww*.4,14,'#1a1026');
   if(kind=='studio')o+=PT(`M${q+ww*.3} ${fy+34}h26v20h-26z`,'#39304d')+LN(`M${q+ww*.3+13} ${fy+54}l-14 64M${q+ww*.3+13} ${fy+54}l14 64`,'#39304d',3)+CI(q+ww*.3+26,fy+44,7,'#7a6b95');
   if(kind=='home')o+=PT(`M${q} ${fy+10}h${ww*.3}q-4 60-${ww*.3} 90z`,'#c0647a')+EL(q+ww*.65,fy+104,14,16,'#5fa866')+R(q+ww*.65-8,fy+108,16,14,'#b4604f');
   o+=LN(`M${q} ${fy+10}h${ww}v112h-${ww}z`,t.trim,4)+LN(`M${q+8} ${fy+90}l${ww*.4} -70`,'#fff8',5)}
  o+=R(cx-27,fy+16,54,134,ac)+R(cx-20,fy+26,40,64,'#ffe9bd','opacity=".85" rx="4"')+CI(cx+18,fy+100,3.4,'#fff');
  if(kind!='home'){const n=8,aw=(w-4)/n;for(let i=0;i<n;i++)o+=PT(`M${x+2+i*aw} ${fy-8}h${aw}v24q-${aw/2} 13-${aw} 0z`,i%2?'#fff8ec':ac)}else o+=PT(`M${cx-40} ${fy+8}h80l-10-14h-60z`,ac);
  if(kind=='club')o+=GL(cx,FL-20,50,'#ff9fb8',.35)}
 return o}
function streetLayer(id,W){const r=mulberry(id.charCodeAt(0)*17+3),t=TOWN[id];let o='';const D=DOORS[id];let x=-20,i=0;
 const fill=(a,b)=>{if(id=='cove'){for(let q=a+30;q<b-20;q+=90)o+=palm(q,FL+4,150+r()*70);return}if(b-a<50)return;if(b-a>150&&id=='crest'){o+=R(a,FL-70,b-a,70,'#7ea06b')+EL((a+b)/2,FL-78,(b-a)/2,22,'#8fb37a');return}o+=building(r,id,a,b-a,170+r()*120,null)};
 for(const[k,cx]of D){const w=k=='home'?210:230;fill(x,cx-w/2-(id=='cove'?0:2));o+=building(r,id,cx-w/2,w,(id=='alder'?330:id=='tin'?290:250)+r()*40,k);x=cx+w/2+2}
 fill(x,W+20);
 o+=R(0,FL,W,WH-FL,t.pave);if(id!='cove'){for(let q=0;q<W;q+=62)o+=LN(`M${q} ${FL}l-26 88`,'#0002',2);o+=LN(`M0 ${FL+42}H${W}`,'#0002',2)+R(0,FL+88,W,42,t.road)+R(0,FL+84,W,7,'#fff','opacity=".45"');for(let q=20;q<W;q+=90)o+=R(q,FL+110,46,5,'#fff','opacity=".5"')}
 else{for(let q=0;q<W;q+=34)o+=LN(`M${q} ${FL}v34`,'#0002',2);o+=R(0,FL+34,W,5,'#0003');for(let q=0;q<160;q++)o+=CI(r()*W,FL+46+r()*80,1.5,'#b9935a','opacity=".5"')}
 o+=R(0,FL-3,W,5,'#0004');
 if(id!='cove')for(let q=130;q<W;q+=310)o+=LN(`M${q} ${FL+20}V${FL-150}q0-16 16-16`,'#39304d',6)+GL(q+20,FL-158,24,'#ffe9bd',.7)+CI(q+18,FL-160,9,'#fff3d0');
 for(const[k,cx]of D){const c={studio:'#ffd977',shop:'#ff9d8c',club:'#b79cf0',home:'#8fe6cb'}[k];o+=PT(`M${cx-34} ${FL}h68l46 74h-160z`,c,'opacity=".34"')+PT(`M${cx-26} ${FL}h52l24 48h-100z`,'#fff6d8','opacity=".3"')}
 if(id!='cove')for(let q=130;q<W;q+=310)o+=EL(q+18,FL+34,70,15,'#ffe9bd','opacity=".34"');
 return o}
const palm=(x,y,h)=>LN(`M${x} ${y}Q${x+12} ${y-h*.5} ${x-4} ${y-h}`,'#8a6238',11)+`<g fill="#3f9c6d">${[-155,-120,-75,-35,-5,-185].map(a=>`<path d="M0 0Q30 -20 66 6Q30 -4 0 0Z" transform="translate(${x-4} ${y-h}) rotate(${a+10})"/>`).join('')}</g>`+CI(x-8,y-h+6,5,'#7a4a26')+CI(x+2,y-h+8,5,'#7a4a26');
/* props: 80 x 90 box, standing on y=90 */
const K='#39304d';const PROP={
 Pigeon:EL(40,74,17,11,'#8f94ad')+PT('M26 72L8 64L14 78Z','#6f7490')+CI(56,61,8,'#7d83a0')+PT('M63 60l9 3l-9 3z','#f2a25c')+CI(58,59,1.8,'#111')+PT('M34 70q14-8 18 4q-10 6-18-4z','#6f7490')+LN('M36 84v6M44 84v6','#e07a5c',2.4),
 Meter:R(37,40,6,50,K)+PT('M26 14q14-14 28 0v26h-28z','#5b7f9c')+R(31,15,18,11,'#dff3e4')+CI(40,33,3,'#f2c14e'),
 Hydrant:R(28,38,24,46,'#e2533f','rx="4"')+R(22,82,36,8,'#b53b2c')+PT('M28 38q12-20 24 0z','#e2533f')+R(37,20,6,8,'#f2c14e')+R(16,52,12,12,'#f2c14e','rx="3"')+R(52,52,12,12,'#f2c14e','rx="3"')+R(32,44,5,34,'#fff4'),
 Bush:EL(40,66,34,24,'#4e9a62')+EL(24,56,17,16,'#5fb072')+EL(52,52,20,18,'#66ba7a')+CI(28,60,3,'#ff9fb8')+CI(50,48,3,'#ff9fb8')+CI(60,66,3,'#ff9fb8'),
 'News box':R(18,30,44,48,'#3f7fd0','rx="4"')+R(24,36,32,22,'#f3efe2')+LN('M28 42h24M28 48h24M28 54h14','#8a8494',2)+R(24,64,32,5,'#234f8a')+R(22,78,6,12,K)+R(52,78,6,12,K),
 'Alley cat':EL(38,74,19,13,'#4a3b52')+CI(58,58,10,'#4a3b52')+PT('M50 52l2-12l8 7zM60 47l8-6l0 13z','#4a3b52')+LN('M20 76q-14-6-8-26','#4a3b52',6)+CI(61,57,2,'#ffd34d')+CI(55,57,2,'#ffd34d')+R(30,82,5,8,'#4a3b52')+R(48,82,5,8,'#4a3b52'),
 Crate:R(12,38,56,52,'#b98550')+LN('M12 56h56M12 73h56M14 40l52 48','#7e5630',4)+LN('M12 38h56v52h-56z','#7e5630',4),
 'Bike rack':LN('M8 90V60q0-10 10-10t10 10v30M52 90V60q0-10 10-10t10 10v30','#8fa0a3',5)+CI(24,72,16,'none','stroke="#222" stroke-width="3.5"')+CI(62,72,16,'none','stroke="#222" stroke-width="3.5"')+LN('M24 72l12-26h20l6 26M36 46l8 26h-20M44 72l12-26M34 42h8M56 46l-2-10h8','#ff6b5e',3.5),
 'Flyer wall':R(6,14,68,76,'#6d5a4a')+R(12,20,24,30,'#ff9fb8','transform="rotate(-4 24 35)"')+R(40,24,26,34,'#7fe0c3')+R(16,54,26,30,'#f2c14e')+R(46,62,20,22,'#fff8ec','transform="rotate(5 56 73)"')+LN('M18 28h12M46 34h14M46 42h10M22 62h14','#0006',3),
 Barrel:PT('M18 34h44q8 28 0 56h-44q-8-28 0-56z','#4a7f91')+LN('M15 50h50M15 74h50','#2c5563',5)+EL(40,34,22,6,'#2c5563'),
 Poodle:EL(38,66,17,11,'#f7efe8')+CI(26,60,10,'#fff')+CI(58,46,11,'#fff')+CI(56,36,8,'#fff')+PT('M64 46l12 3l-12 4z','#f7efe8')+CI(76,49,2,'#222')+CI(62,44,1.8,'#222')+R(26,74,4,14,'#f7efe8')+R(47,74,4,14,'#f7efe8')+CI(28,87,5,'#fff')+CI(49,87,5,'#fff')+CI(16,54,5,'#fff'),
 Fountain:EL(40,82,38,8,'#c9bcb4')+R(4,70,72,12,'#ded2ca','rx="6"')+R(35,40,10,32,'#c9bcb4')+EL(40,42,20,5,'#ded2ca')+LN('M40 38q-14-24-18 2M40 38q14-24 18 2M40 38V18','#9bdcf0',3),
 Hedge:PT('M10 90V44q0-22 30-22t30 22v46z','#5c9a5a')+EL(40,28,20,14,'#6fb06b')+R(8,82,64,8,'#b4604f'),
 Postbox:PT('M22 34q18-22 36 0v46h-36z','#c23a4c')+R(28,40,24,6,'#2a1838')+R(30,52,20,14,'#fff8ec')+R(26,80,28,10,'#7d2231'),
 'Valet stand':R(18,40,44,50,'#6b4bd0','rx="3"')+R(12,34,56,9,'#f2c14e')+R(28,54,24,20,'#fff8ec')+LN('M34 60v8M40 60v8M46 60v8','#6b4bd0',2)+LN('M40 34V10',K,3)+PT('M40 8l22 8l-22 8z','#ff6b5e'),
 Gull:EL(38,68,18,10,'#fff')+PT('M24 64q16-6 22 6q-14 8-28 2z','#a9b6c6')+CI(57,56,8,'#fff')+PT('M64 55l11 4l-11 3z','#ffb03a')+CI(59,54,1.7,'#111')+LN('M34 78v12M43 78v12','#ffb03a',2.4),
 Shell:PT('M40 88L12 66Q14 42 40 40Q66 42 68 66Z','#ffb3a1')+LN('M40 86L22 52M40 86V42M40 86L58 52M40 86L14 64M40 86L66 64','#d97867',2.4),
 Palm:palm(40,90,104),
 'Board rack':LN('M10 90V46M70 90V46M10 70h60','#8a6238',6)+EL(26,48,9,40,'#ff6b5e')+EL(45,46,9,42,'#7fe0c3')+LN('M26 12v72M45 8v76','#fff8',2)+EL(61,52,7,36,'#ffd27a'),
 Umbrella:LN('M40 90V26','#fff',4)+PT('M4 44Q8 8 40 8T76 44Q64 36 52 44Q40 36 28 44Q16 36 4 44Z','#ff6b5e')+PT('M28 44Q28 14 40 8Q52 14 52 44Q40 36 28 44Z','#fff8ec'),
 plant:PT('M24 62h32l-5 28h-22z','#c9705a')+LN('M40 62V20','#5a7a3c',3)+[[28,34],[52,30],[24,50],[56,48],[40,14]].map(a=>EL(a[0],a[1],12,8,'#4e9a62')).join(''),
 candle:[[18,30],[34,44],[50,24],[63,38]].map(a=>R(a[0]-5,90-a[1],11,a[1],'#fff1d6')+GL(a[0],84-a[1],9,'#ffb347',.6)+EL(a[0],84-a[1],3,6,'#ffb347')).join(''),
 poster:R(12,0,56,66,'#f3dfc0')+R(17,5,46,56,'#2a1838')+CI(40,26,13,'#ff6b5e')+PT('M17 61l16-22l12 14l8-8l10 16z','#7fe0c3'),
 sofa:R(-18,44,116,34,'#b8446a','rx="14"')+R(-26,54,24,30,'#cf5a80','rx="10"')+R(82,54,24,30,'#cf5a80','rx="10"')+R(-4,62,44,18,'#dd7093','rx="7"')+R(41,62,44,18,'#dd7093','rx="7"')+R(-14,84,6,6,K)+R(90,84,6,6,K),
 mirror:EL(40,46,25,44,'#e6b84a')+EL(40,46,20,38,'#c4dfee')+LN('M30 58l18-34','#fff',5,'opacity=".7"'),
 piano:PT('M-6 40q26-16 56 2q34-6 38 14v10h-94z','#1f1826')+R(-8,58,98,9,'#fff8ec')+[0,10,24,34,44,58,68].map(x=>R(x,58,5,5,'#111')).join('')+R(-2,66,6,24,'#1f1826')+R(78,66,6,24,'#1f1826')+PT('M20 34L78 6L84 40z','#33283f'),
 tub:PT('M-6 46h92q-2 34-22 36h-48q-20-2-22-36z','#fff')+R(-10,42,100,7,'#e9e1ee','rx="3"')+[[10,40,8],[24,36,10],[42,38,8],[58,40,7]].map(a=>CI(a[0],a[1],a[2],'#d9f1fa')).join('')+R(8,82,8,8,'#e6b84a')+R(62,82,8,8,'#e6b84a'),
 trophy:R(2,58,78,6,'#8a5a3c')+R(2,86,78,5,'#8a5a3c')+[[18,58],[42,58],[64,58],[30,86],[54,86]].map(a=>PT(`M${a[0]-7} ${a[1]-22}h14q0 13-5 14v4h4v4h-12v-4h4v-4q-5-1-5-14z`,'#f2c14e')).join(''),
 wardrobe:R(0,-46,82,136,'#8a5a3c','rx="4"')+R(5,-40,35,124,'#a06a48')+R(43,-40,34,124,'#a06a48')+CI(36,24,3,'#f2c14e')+CI(47,24,3,'#f2c14e'),
 gecko:EL(40,82,20,6,'#5fb072')+EL(62,79,8,6,'#66ba7a')+CI(66,76,2,'#111')+LN('M22 82q-14 2-18-8','#5fb072',5)+LN('M30 84l-5 6M50 84l5 6','#5fb072',4),
 cat:EL(38,74,19,13,'#e39a4f')+CI(58,58,10,'#e39a4f')+PT('M50 52l2-12l8 7zM60 47l8-6l0 13z','#e39a4f')+LN('M20 76q-14-6-8-26','#e39a4f',6)+LN('M30 64v10M38 62v10M46 64v8','#b8702f',3)+CI(61,57,1.8,'#111')+CI(55,57,1.8,'#111')+R(30,82,5,8,'#e39a4f')+R(48,82,5,8,'#e39a4f'),
 dog:EL(38,66,20,12,'#b98550')+CI(62,50,12,'#b98550')+EL(54,52,5,11,'#7e5630')+EL(72,54,8,5,'#d9ab78')+CI(78,52,2.4,'#111')+CI(65,46,2,'#111')+LN('M19 62q-10-8-8-18','#b98550',5)+[24,32,46,53].map(x=>R(x,74,5,16,'#b98550')).join(''),
 parrot:LN('M40 90V54M24 54h32','#8a6238',5)+EL(40,36,11,19,'#e2533f')+CI(43,18,9,'#e2533f')+PT('M50 16q9 2 5 11l-7-4z','#f2c14e')+CI(45,16,2,'#111')+EL(35,40,6,14,'#3f7fd0')+PT('M34 52l4 26l6-24z','#3f7fd0'),
 baby:R(8,58,64,26,'#a9c8f0','rx="8"')+PT('M8 60Q8 30 36 30V60z','#7ba4dc')+CI(48,52,10,'#e9b98f')+LN('M44 50q2-2 4 0M50 50q2-2 4 0','#3a2416',1.4)+CI(18,86,5,K)+CI(62,86,5,K),
 taxi:PT('M-34 74V54q0-6 8-7l22-3l16-22h46l18 22l18 4q8 2 8 12v14z','#f2c14e')+PT('M12 44l10-15h16v15zM43 44V29h13l12 15z','#cfeaf5')+R(28,14,24,8,'#fff8ec')+CI(-10,76,13,'#2a2333')+CI(78,76,13,'#2a2333')+CI(-10,76,5,'#cbbfd6')+CI(78,76,5,'#cbbfd6')};
const propSvg=(n,s)=>`<svg width="${80*(s||1)}" height="${90*(s||1)}" viewBox="0 0 80 90">${PROP[n]}</svg>`;
/* interiors */
const floorB=(W,c,l)=>{let o=R(0,FL,W,WH-FL,c);for(let q=-40;q<W+80;q+=70)o+=LN(`M${q} ${FL}l-50 ${WH-FL}`,l||'#0002',2);return o+R(0,FL-8,W,9,'#0003')};
const softbox=(x,f)=>LN(`M${x} 432V260M${x} 420l-20 26M${x} 420l20 26`,'#2a2333',5)+PT(f?`M${x+10} 220l-50 10v66l50 12z`:`M${x-10} 220l50 10v66l-50 12z`,'#fffbe8')+GL(x+(f?-24:24),264,46,'#fff3c4',.45);
const rack=x=>LN(`M${x-55} 436V280H${x+55}V436`,'#cbbfd6',5)+['#ff6b5e','#7fe0c3','#f2c14e','#8d5bd6','#ff9fb8','#2fb7c9'].map((c,i)=>PT(`M${x-46+i*16} 284l9 8l4 ${70+i%3*16}h-24l4-${70+i%3*16}z`,c)).join('');
const camera=x=>LN(`M${x} 340l-22 98M${x} 340l22 98M${x} 340v90`,'#2a2333',5)+R(x-24,304,48,34,'#39304d','rx="4"')+CI(x-28,321,12,'#1a1026')+CI(x-31,321,6,'#7ba4dc');
const vanity=x=>R(x-46,250,92,100,'#ffeec9','rx="6"')+R(x-36,260,72,82,'#bcd8e8')+LN(`M${x-22} 326l26-52`,'#fff',6,'opacity=".6"')+[0,1,2,3].map(i=>CI(x-41,264+i*24,5,'#fff6d8')+CI(x+41,264+i*24,5,'#fff6d8')).join('')+R(x-56,350,112,12,'#8a5a3c')+R(x-48,362,8,72,'#6b4127')+R(x+40,362,8,72,'#6b4127');
const RW=900;
const ROOM={
 shoot(){return R(0,0,RW,FL,'#d9cfe2')+[0,1,2,3,4,5].map(i=>R(i*160+20,40,110,130,'#bfe0ea')+LN(`M${i*160+75} 40v130M${i*160+20} 105h110`,'#fff',5)).join('')+floorB(RW,'#a98f86')+PT('M262 110h250v320q10 40 40 60h-330q34-20 40-60z','#ff9d8c')+R(252,98,270,16,'#39304d','rx="6"')+softbox(560,1)+softbox(218,0)+rack(110)+camera(690)+R(810,330,70,102,'#6b5a80')+R(818,288,54,40,'#2a1838')+R(822,292,46,32,'#7fe0c3')},
 runway(){const r=mulberry(5);let o=R(0,0,RW,FL,'#33235a')+[250,420,590,760].map(x=>PT(`M${x} 0l-70 430h140z`,'#fff','opacity=".09"')+CI(x,8,9,'#fff3c4')).join('')+R(0,0,300,FL,'#59406e')+vanity(80)+rack(222)+PT('M300 0h34q-14 220 4 430h-38z','#c23a4c');o+=floorB(RW,'#4a3a60')+R(330,FL-6,RW,56,'#f3e9f7')+R(330,FL+50,RW,14,'#a88cc0');for(let i=0;i<15;i++){const x=350+i*38;o+=CI(x,FL+98,13,SKIN[Math.floor(r()*5)])+PT(`M${x-13} ${FL+95}q13-26 26 0z`,HAIRC[Math.floor(r()*7)])+EL(x,FL+130,20,20,['#8d5bd6','#ff6b5e','#2fb7c9','#22202b'][i%4])}return o+R(500,130,280,120,'#1f1440')+`<text x="640" y="208" text-anchor="middle" font-family="Georgia" font-style="italic" font-size="50" fill="#f2c14e">Vosk</text>`},
 screen(){return R(0,0,RW,FL,'#3d3a52')+[0,1,2,3,4,5,6].map(i=>LN(`M${i*140} 30h120`,'#22202f',9)+CI(i*140+60,42,9,'#fff3c4')).join('')+floorB(RW,'#6a6478')+R(350,130,330,300,'#7fb7b0')+R(380,170,90,110,'#ffe0a3')+LN('M425 170v110M380 225h90','#fff',5)+R(560,210,80,220,'#8a5a3c')+CI(570,330,4,'#f2c14e')+LN('M350 430V130M680 430V130','#a07a50',9)+R(60,350,120,10,'#a07a50')+R(70,360,8,74,'#7e5630')+R(162,360,8,74,'#7e5630')+R(84,342,34,8,'#fff')+R(126,340,30,10,'#ffd27a')+softbox(262,0)+LN('M800 440l40-70M840 440l-40-70M800 370h44M802 372V300h40v70','#c23a4c',6)},
 talk(){const r=mulberry(9);let o=R(0,0,RW,FL,'#27406e')+R(200,60,520,250,'#16294d');for(let x=205;x<715;){const w=24+r()*30,h=50+r()*130;o+=R(x,310-h,w,h,'#3c5c96');for(let y=316-h;y<296;y+=16)if(r()<.7)o+=R(x+7,y,6,8,'#ffe3a1');x+=w+3}
  o+=R(200,310,520,16,'#f2c14e')+floorB(RW,'#8a5a3c')+PT('M0 0h70q-14 200 0 430h-70zM900 0h-70q14 200 0 430h70z','#a8324a')+`<g transform="translate(270,345) scale(1.15)">${PROP.sofa}</g>`+R(440,366,130,74,'#f3dfc0','rx="8"')+R(440,366,130,14,'#c9705a','rx="6"')+LN('M470 366v-18','#22202b',4)+EL(470,344,6,9,'#22202b')+R(738,200,90,130,'#16294d')+R(744,206,78,118,'#ff9fb8')+CI(783,252,22,'#fff8ec');return o},
 party(){let o=R(0,0,RW,FL,'#5a2f6e');for(let i=0;i<24;i++)o+=CI((i*83)%RW,30+(i*47)%150,4+i%4,['#ffd977','#7fe0c3','#ff9fb8'][i%3],'opacity=".7"');o+=LN('M0 30Q150 90 300 30T600 30T900 30','#ffd977',3)+floorB(RW,'#7e4a5c')+R(30,190,170,110,'#3b1d49')+[0,1,2,3,4,5,6].map(i=>R(42+i*21,218+(i%2)*6,12,50-(i%2)*6,['#7fe0c3','#ff6b5e','#f2c14e'][i%3])).join('')+R(20,350,196,14,'#f2c14e')+R(28,364,180,74,'#8a3b5c')+R(520,150,190,282,'#fff8ec');for(let i=0;i<15;i++)o+=`<text x="${552+(i%3)*62}" y="${190+Math.floor(i/3)*52}" text-anchor="middle" font-family="Georgia" font-style="italic" font-size="17" fill="${i%2?'#c9a0b4':'#ff6b5e'}">Kestrel</text>`;return o+PT('M500 432h230l30 40h-290z','#c23a4c')},
 date(){let o=R(0,0,RW,FL,'#6d3550')+R(400,0,500,FL,'#2b3f78');for(let i=0;i<40;i++)o+=CI(410+(i*97)%480,10+(i*61)%200,1.6,'#fff');o+=GL(790,110,56,'#fff3c4',.6)+CI(790,110,34,'#fff3c4')+PT('M400 330l60-50l50 40l80-70l70 60l60-30l80 50l100-40v140h-500z','#22305e')+floorB(RW,'#8a5a4a')+R(392,0,16,FL,'#f3dfc0');for(let i=0;i<8;i++)o+=LN(`M${425+i*62} 432v-74`,'#f3dfc0',6);o+=LN('M408 356H900','#f3dfc0',9)+LN('M0 40Q100 90 200 40T400 40Q520 100 650 40T900 40','#ffd977',2);for(let i=0;i<22;i++)o+=GL(i*41+10,56+(i%3)*9,6,'#ffd977',.7)+CI(i*41+10,56+(i%3)*9,3,'#fff6d8');
  o+=R(30,130,90,110,'#4b2038')+CI(75,180,26,'#c9705a')+R(200,150,110,90,'#4b2038')+PT('M210 230l36-46l24 28l16-14l16 32z','#7fe0c3')+R(72,350,96,8,'#f3dfc0')+R(72,392,96,8,'#f3dfc0')+LN('M78 350v80M162 350v80','#f3dfc0',5)+PT('M90 350q14-34 28 0z','#ff9fb8')+PT('M126 350v-16h26v16z','#6b4127')+R(236,376,8,60,'#e0d2c0')+EL(240,374,62,13,'#fff8ec')+PT('M178 374q8 34 20 40h84q12-6 20-40q-62 20-124 0z','#e9d9c6')+R(237,342,5,24,'#fff')+GL(240,334,12,'#ffb347',.7)+EL(240,335,3,7,'#ffb347')+EL(630,470,130,20,'#fff','opacity=".12"');return o},
 club(id){const c={alder:['#4a2f66','#f2a25c'],tin:['#234a5c','#7fe0c3'],crest:['#6e3550','#ffd977'],cove:['#1f6a80','#ff9fb8']}[id];let o=R(0,0,RW,FL,c[0]);for(let i=0;i<9;i++)o+=R(i*104+6,120,90,310,'#000','opacity=".1"');o+=LN('M0 22Q120 80 240 22T480 22T720 22T960 22',c[1],3);for(let i=0;i<22;i++)o+=GL(i*42+6,44+(i%4)*6,7,c[1],.7)+CI(i*42+6,44+(i%4)*6,3.4,'#fff6d8');
  o+=floorB(RW,'#5b3a4a')+R(40,180,200,120,'#2a1838')+[0,1,2,3,4,5,6,7].map(i=>R(54+i*23,206+(i%3)*8,13,62-(i%3)*8,['#7fe0c3','#ff6b5e','#f2c14e','#a9c8f0'][i%4])).join('')+R(24,344,232,14,c[1])+R(32,358,216,78,'#7e4a3a')+[70,140,210].map(x=>R(x-12,404,24,7,'#c23a4c')+R(x-2,411,4,34,'#39304d')).join('');
  o+=EL(520,478,150,30,c[1],'opacity=".28"')+EL(520,478,110,20,'#fff','opacity=".14"')+GL(520,100,30,'#fff',.6)+CI(520,96,24,'#dfe6f5')+LN('M498 90h44M500 104h40M520 72v48M508 74v44M532 74v44','#8d9bbd',1.6)+LN('M520 0v72','#ccc',2)+R(720,340,140,96,'#2a1838')+EL(756,340,24,7,'#111')+EL(822,340,24,7,'#111')+CI(756,340,4,c[1])+CI(822,340,4,c[1]);return o},
 home(){let o=R(0,0,RW,FL,'#8f6fa8');for(let q=0;q<RW;q+=44)o+=R(q,0,20,FL,'#fff','opacity=".06"');o+=R(0,350,RW,80,'#fff8ec','opacity=".5"')+LN(`M0 350H${RW}`,'#fff8ec',5)+R(330,90,200,190,'#ff9d78')+CI(480,150,24,'#ffe0a3');[0,1,2,3,4,5].forEach(i=>{o+=R(332+i*33,210+(i*37)%40,28,80,'#5a3f7c')});return o+R(330,280,200,8,'#fff8ec')+LN('M330 90h200v190h-200zM430 90v190','#fff8ec',9)+PT('M306 76h44q6 120-14 220h-30zM554 76h-44q-6 120 14 220h30z','#c0647a')+R(290,68,280,9,'#e6b84a')+floorB(RW,'#a9764f')+EL(450,494,230,34,'#c0647a')+EL(450,494,200,26,'none','stroke="#ffd977" stroke-width="3"')+R(20,196,88,238,'#fff8ec')+R(28,204,72,230,'#58c9a6')+CI(90,326,5,'#f2c14e')}};
/* where each action happens: x, player pose, [reacting extra index, their pose], what they say */
const SPOTS={
 shoot:{x:[440,560,340,120,745],p:['pose','pose2','pose','spin','laugh'],who:[null,null,0,1,0],np:['','','clap','clap','laugh'],say:['','','Hold it. Hold it. Yes.','New look, go!','You are easy to shoot.'],ex:[[800,2],[180,9]]},
 runway:{x:[80,470,610,225,770],p:['toast','pose','pose2','spin','spin'],who:[0,null,null,0,null],np:['clap','','','clap',''],say:['In. Out. Go.','','','Ninety seconds!',''],ex:[[150,14]]},
 screen:{x:[130,280,430,560,770],p:['talk','pose','talk','laugh','talk'],who:[null,null,1,1,0],np:['','','talk','laugh','clap'],say:['','','And... keep rolling.','That was not in the script.','Now that is the take.'],ex:[[840,21],[630,4]]},
 talk:{x:[110,390,280,600,770],p:['wave','laugh','talk','cross','talk'],who:[null,0,0,0,null],np:['','laugh','laugh','talk',''],say:['','Stop, stop, my mascara.','No. You did not.','So is it true, or...?',''],ex:[[505,33]]},
 party:{x:[120,270,420,620,775],p:['toast','talk','reach','pose','toast'],who:[null,0,1,null,2],np:['','talk','clap','','toast'],say:['','Have we met? We have now.','Could you sign my cast?','','To whoever is paying!'],ex:[[330,41],[480,52],[840,63]]},
 date:{x:[195,320,120,470,630,760],p:['pose','talk','toast','talk','dance','lean'],who:[0,0,0,0,0,0],np:['talk','laugh','toast','laugh','dance','lean'],say:['So then the goat got in.','You noticed? Nobody notices.','Last bite is yours.','I will take it to the grave.','You are leading. Fine.',''],ex:[]}};
