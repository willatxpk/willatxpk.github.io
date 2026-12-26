'use strict';
/* Jointed paper-doll. Every limb is a nested group that rotates about its own pivot, so clothes move with the body.
   Poses are CSS classes on the .actor wrapper (see world.css). Units: 100 wide, 218 tall. */
/* builds: torso width, leg length, overall height */
const BUILD=[[1,1,1,'Classic'],[.9,1.05,1.06,'Tall'],[1.17,1,1.04,'Broad'],[.96,.95,.92,'Petite'],[1.24,.97,.98,'Full']],MARKS=['None','Freckles','Beauty mark','Beard'];
/* things people hold, drawn around the palm at 0,0 and kept upright by the driver */
const HELD={camera:'<rect x="-11" y="-9" width="21" height="15" rx="2.5" fill="#3a3150"/><rect x="-7" y="-13" width="9" height="5" rx="1.5" fill="#4d4268"/><rect x="10" y="-6.5" width="7" height="10" rx="1.5" fill="#251d36"/><ellipse cx="17" cy="-1.5" rx="1.6" ry="5" fill="#8fc4e0"/><circle cx="-6" cy="-5.5" r="1.4" fill="#ff6b5e"/><path d="M-9 -1h16" stroke="#6b5f88" stroke-width="1"/>',
 clip:'<g transform="rotate(-12)"><rect x="-8" y="-17" width="17" height="23" rx="1.5" fill="#a06a48"/><rect x="-6.4" y="-14.6" width="13.8" height="19" fill="#fff8ec"/><rect x="-2.6" y="-18.6" width="6" height="3.6" rx="1" fill="#cbbfd6"/><path d="M-4 -10h9M-4 -6.4h9M-4 -2.8h6" stroke="#8a7a9c" stroke-width="1"/></g>',
 mega:'<path d="M-6 -4L13 -11.5V9.5L-6 3Z" fill="#58c9a6"/><path d="M13 -12.5q4 11.5 0 23z" fill="#dff7ee"/><rect x="-10" y="-3.6" width="5" height="6.2" rx="1.5" fill="#2a1838"/><path d="M-1 2v6" stroke="#2a1838" stroke-width="2.4" stroke-linecap="round"/>',
 brush:'<path d="M-1 5L1 -7" stroke="#6b4127" stroke-width="2.2" stroke-linecap="round"/><path d="M-1.6 -7Q-4.4 -14 1.8 -17Q6.6 -13 3.6 -6.6Z" fill="#ffb3c4"/>',
 mic:'<path d="M0 6V-7" stroke="#2a1838" stroke-width="3" stroke-linecap="round"/><circle cy="-10.5" r="4.4" fill="#8a7a9c"/><path d="M-4 -10.5h8M0 -14.6v8" stroke="#5c5070" stroke-width=".7"/>',
 glass:'<path d="M0 6V-3M-3.4 6.4h6.8" stroke="#ffffffcc" stroke-width="1.1"/><path d="M-3 -16h6l-.8 11q-2.2 3-4.4 0z" fill="#fff" opacity=".45"/><path d="M-2.8 -12.6h5.6l-.6 7.6q-2.2 3-4.4 0z" fill="#ffd977"/>',
 tray:'<ellipse cx="4" cy="-3" rx="18" ry="3.2" fill="#dfe3ee"/><ellipse cx="4" cy="-3.8" rx="15" ry="2.2" fill="#b7bccd"/><path d="M-6 -4v-6M4 -4v-7M14 -4v-6" stroke="#fffc" stroke-width="1"/><path d="M-8.4 -18h4.8l-.8 8h-3.2zM1.6 -19h4.8l-.8 8h-3.2zM11.6 -18h4.8l-.8 8h-3.2z" fill="#ffd977"/>',
 boom:'<path d="M-46 14L62 -34" stroke="#3a3150" stroke-width="2.4" stroke-linecap="round"/><path d="M62 -34v5" stroke="#3a3150" stroke-width="1.6"/><rect x="50" y="-29" width="24" height="9" rx="4.5" fill="#7d6f98"/><path d="M54 -29v9M59 -29v9M64 -29v9M69 -29v9" stroke="#5c5070" stroke-width="1"/>'};
const EYEC=[['#8a5a34','#4a2a18'],['#4f9a6a','#1f5238'],['#4a90c8','#1f4a7a'],['#c08a2e','#6d4210'],['#8d6fc8','#4a3580'],['#7f8a99','#424b58']];
const FABRIC={'t_tank':'rib','t_hood':'band','t_crop':'dot','t_silk':'sheen','t_gold':'sequin','t_enc3':'sequin','t_blaz':'pin','b_jeans':'denim','b_short':'linen','b_skirt':'pin','b_wide':'linen','b_leath':'sheen','b_seq':'sequin','d_slip':'flower','d_mini':'check','d_jump':'star','d_gown':'sheen','d_sea':'wave','d_suit':'pin2','d_enc1':'sequin'};
const avCache=new Map();
function avatar(av,w){w=w||90;const key=JSON.stringify(av)+w;if(avCache.has(key))return avCache.get(key);if(avCache.size>150)avCache.clear();const r=drawAvatar(av,w);avCache.set(key,r);return r}
function drawAvatar(av,w){
 const sk=SKIN[av.skin],hc=HAIRC[av.hc],it=id=>id?IT[id]:null,
 M=s=>s+`<g transform="translate(100,0) scale(-1,1)">${s}</g>`,P=d=>`<path d="${d}"/>`,
 G=(c,p)=>`<g fill="${c}">${p}</g><g fill="url(#vsh)">${p}</g>`,
 L=(d,c,sw)=>`<path d="${d}" fill="none" stroke="${c||'#0003'}" stroke-width="${sw||.7}" stroke-linecap="round"/>`,
 J=(cls,x,y,s)=>`<g transform="translate(${x},${y})"><g class="j ${cls}"><g transform="translate(${-x},${-y})">${s}</g></g></g>`,
 C=(id,s)=>`<g clip-path="url(#${id})">${s}</g>`;
 /* three-quarter turn: centre detail slides toward +x, outer contour stays, fading out at the hips */
 const TW=(d,k)=>/[a-zHVCSAT]/.test(d)?d:d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(m,x,y)=>{const u=Math.max(-1,Math.min(1,(x-50)/15)),f=Math.max(0,Math.min(1,(100-y)/12));return(+x+(k||3.4)*(1-u*u)*f).toFixed(2)+' '+y}),
  ME=s=>s+`<g transform="translate(92.5,0) scale(-.85,1)">${s}</g>`;
 const pat=(i,p)=>i&&FABRIC[i.id]?`<g fill="url(#f_${FABRIC[i.id]})">${p}</g>`:'',GF=(i,p)=>`<g fill="${i.color}">${p}</g>${pat(i,p)}<g fill="url(#vsh)">${p}</g>`;
 const d=it(av.dress),tp=d?null:it(av.top),bt=d?null:it(av.bottom),sh=it(av.shoes),ac=it(av.acc);
 const BOT={jeans:'M39 86L61 86Q64.5 97 66 108Q65 135 61.8 165Q60.6 185 60.4 201L52.8 201Q52.6 185 51.6 165L50 124L48.4 165Q47.4 185 47.2 201L39.6 201Q39.4 185 38.2 165Q35 135 34 108Q35.5 97 39 86Z',
  shorts:'M39 86L61 86Q64.5 97 66.3 108L65.6 125L51.5 125L50 118L48.5 125L34.4 125L33.7 108Q35.5 97 39 86Z',skirt:'M39 86L61 86Q66 100 70 138Q50 143 30 138Q34 100 39 86Z',
  wide:'M39 86L61 86Q65 97 66.5 108L70 201L52.5 201L50 124L47.5 201L30 201L33.5 108Q35 97 39 86Z'};
 const TEE='M33.5 51Q42 46.5 45 47Q50 52 55 47Q58 46.5 66.5 51Q64.5 62 62 72Q60 82 61 90L39 90Q40 82 38 72Q35.5 62 33.5 51Z',
  SLV=M(P('M34 50.5Q29 52.5 28.6 62L28.2 68.5L35.4 69.5L36.4 62Z')),LSLV=M(P('M34 50.5Q28.5 52.5 28 62L26.6 84Q26 96 25.3 106L31.6 107Q32.6 98 33.6 86L36.6 64Z'));
 const TOP={tee:TEE,tank:'M41 48L44.5 47Q50 55 55.5 47L59 48Q60 60 62 72Q60 82 61 90L39 90Q40 82 38 72Q40 60 41 48Z',crop:'M33.5 51Q42 46.5 45 47Q50 52 55 47Q58 46.5 66.5 51Q64.5 62 62 72L61.3 77L38.7 77L38 72Q35.5 62 33.5 51Z',
  hood:'M33 51Q42 46 45 47Q50 53 55 47Q58 46 67 51Q65.5 64 64 76Q63 88 64 97L36 97Q37 88 36 76Q34.5 64 33 51Z',blazer:'M33 51Q42 46 45.5 47L50 71L54.5 47Q58 46 67 51Q65 64 62.5 76Q62 88 64.5 100L35.5 100Q38 88 37.5 76Q35 64 33 51Z'};
 const DR={slip:'M42 47L44 47Q45 56 50 57Q55 56 56 47L58 47Q59.5 60 62 72Q60 82 61 88Q66 100 69 142Q50 147 31 142Q34 100 39 88Q40 82 38 72Q40.5 60 42 47Z',
  mini:'M33.5 51Q42 46.5 45 47Q50 52 55 47Q58 46.5 66.5 51Q64.5 62 62 72Q60 82 61 88Q66 100 68 128Q50 132 32 128Q34 100 39 88Q40 82 38 72Q35.5 62 33.5 51Z',
  gown:'M39.5 60Q45 56 50 60Q55 56 60.5 60Q61 66 62 72Q60 82 61 88Q66 100 68 130Q72 170 80 206Q50 211 20 206Q28 170 32 130Q34 100 39 88Q40 82 38 72Q39 66 39.5 60Z',jump:TEE};
 const sleeve=tp?({tee:SLV,crop:SLV,hood:LSLV,blazer:LSLV}[tp.shape]||''):d&&(d.shape=='mini'||d.shape=='jump')?SLV:'',sleeveC=(tp||d||{}).color;
 const pants=bt&&bt.shape!='skirt'?bt:d&&d.shape=='jump'?{shape:'wide',color:d.color,id:d.id}:null;
 /* legs: the same drawing clipped to each half, thigh and shin */
 let leg=G(sk,M(P('M34.5 106L50 106L49.5 122Q49 150 47.5 165Q46.5 185 46.5 204L41 204Q39.5 185 38.5 165Q35 135 34.5 106Z')));
 const SH={sneak:'M39.4 199h8.2v5q0 5-4 5h-8.8q-1.6-5 4.6-7z',loaf:'M40.2 201h7v4q0 4-3.6 4h-8.2q-1-4 4.8-6z',boot:'M38.7 168h9.6l-.7 34q.4 7-3.5 7h-9.2q-1.4-5 4.3-8z',heel:'M40.6 200h6.4l.9 9h-1.8l-1.6-5q-3 1-5.5 5h-3.4q.6-5 5-9z'};
 const shoe1=sh?G(sh.color,P(SH[sh.shape]))+(sh.shape=='sneak'?'<path d="M34.6 206.4h13v1.6q-.6 1-1.6 1h-10.8q-.6-1-.6-2.6z" fill="#fff" opacity=".85"/>'+L('M37.6 203.4l3 1.4M39.6 201.8l3 1.4','#fff',.8):sh.shape=='boot'?L('M39 172h9','#fff5',.8):''):'';
 const shoes=s=>s?`<g transform="translate(100,0) scale(-1,1)">${shoe1}</g>`:`<g transform="translate(87,0) scale(-1,1)">${shoe1}</g>`;
 const pp=pants?GF(pants,P(BOT[pants.shape]))+(pants.shape=='shorts'?'':L('M38 118Q41 121 45 120','#0002')+L('M39 152Q43 155 47 153','#0002')+L('M53 153Q57 155 61 152','#0002')+L('M41 190Q44 192 46.5 190','#0002')+L('M54 190Q57 192 59.5 190','#0002')):'';const bare=leg;leg+=pp;
 const mkLeg=s=>J('hip'+s,s?56:44,105,`<ellipse cx="${pants&&pants.shape=='wide'?(s?59.6:40.4):s?56.6:43.4}" cy="159" rx="${pants&&pants.shape=='wide'?7.5:4.6}" ry="5" fill="${pants&&pants.shape!='shorts'?pants.color:sk}"/>`+C('lu'+s,leg)+J('kn'+s,s?56.5:43.5,160,J('ank'+s,s?56.5:43.5,200,C('ft',shoes(s)))+C('ll'+s,bare+shoes(s)+pp)));
 /* arms */
 const bag=ac&&ac.shape=='bag'?L('M22 114Q26 106 30 114',ac.color,1.2)+G(ac.color,'<rect x="19" y="113.5" width="14" height="10" rx="2"/>')+'<rect x="24.6" y="115" width="2.8" height="2.4" rx=".6" fill="#f2c14e"/>':'';
 const arm=G(sk,M(P('M34 51Q29.5 53 29 62L27.5 84Q27 96 26 108Q25 113 27 116Q29.5 117 30.5 113Q32 100 33 86L36 64Z')))+(sleeve?GF(tp||d,sleeve)+(sleeve==LSLV?L('M27.2 80Q30 83 33.4 81','#0003')+L('M66.6 81Q70 83 72.8 80','#0003'):''):'');
 const hand='<g transform="translate(28.6,106) scale(1.2) translate(-28.6,-106)">'+G(sk,P('M25.7 104.5L31.8 104.5L31.7 110Q31.6 115.6 29 119.4Q26.6 120.2 25.8 115.4Q24.8 110 25.7 104.5Z')+P('M30.8 107Q34 109.6 33 114.4Q31.8 115.4 31.2 113.4L30.4 110.6Z'))+L('M27.9 113.4L27.8 118.4','#0002',.5)+'</g>';
 const mkArm=s=>J('sho'+s,s?66.5:33.5,55,C('au'+s,arm)+J('elb'+s,s?70:30,84,J('wri'+s,s?71.5:28.5,106.5,(s?`<g transform="translate(100,0) scale(-1,1)">${hand}</g>`:hand)+(s?(av.hold?`<g transform="translate(71.5,113)"><g class="held">${HELD[av.hold]}</g></g>`:''):bag))+C('al'+s,arm)));
 /* torso */
 let b=G(sk,P(TW('M34 51Q42 47 46 47L54 47Q58 47 66 51Q64 62 61.5 72Q59 82 60 88Q64 98 65.5 108L34.5 108Q36 98 40 88Q41 82 38.5 72Q36 62 34 51Z'))+P('M47 33L46.6 48Q51.5 51 55.4 48L54 33Z'))
  +'<g fill="#f4eee6"><path d="M39.5 60Q50 57 60.5 60L61.6 70Q50 73 38.4 70Z"/>'+(pants?'':'<path d="M36.5 98L63.5 98Q65 103 65.5 108L52 112L50 116L48 112L34.5 108Q35 103 36.5 98Z"/>')+'</g>';
 if(pants)b+=C('pel',pp)+L('M50 90V112')+L('M41 90Q44 95 47.5 93')+L('M59 90Q56 95 52.5 93')+L('M39.2 87Q50 89 60.8 87','#0004',1);
 if(bt&&bt.shape=='skirt')b+=J('hem',50,90,GF(bt,P(BOT.skirt))+L('M44 92Q42 115 39 139')+L('M56 92Q58 115 61 139')+L('M50 92V141'));
 if(tp){if(tp.shape=='blazer')b+=`<path d="${TW('M43.5 48L56.5 48L52.5 73L47.5 73Z')}" fill="#fbf7f0"/>`;b+=GF(tp,P(TW(TOP[tp.shape])))+L('M39.6 74Q43 77 46 75.5','#0002')+L('M60.4 80Q57 83 54 82','#0002');
  if(tp.shape=='blazer')b+=L(TW('M45.5 47L50 71L54.5 47'),'#0006',1.1)+L(TW('M45.5 47Q41 56 46.5 62L50 71'))+L(TW('M54.5 47Q59 56 53.5 62L50 71'))+'<circle cx="53.2" cy="78" r="1.1" fill="#0007"/><circle cx="53" cy="86" r="1.1" fill="#0007"/>';
  else if(tp.shape=='hood')b+=L('M51 52V63','#fff9',.9)+L('M55.4 52V62','#fff9',.9)+L('M44.5 84h15v9h-15z')+L('M36.5 93h27','#0003',1.2);
  else b+=L(tp.shape=='crop'?'M38.9 75.5h22.2':'M39.3 88.5h21.4')}
 if(d){const g=GF(d,P(TW(DR[d.shape])));if(d.shape=='jump')b+=g+'<rect x="47.5" y="85" width="5" height="3.4" rx=".8" fill="#f2c14e"/>';
  else{const y=d.shape=='gown'?205:d.shape=='slip'?143:129;b+=J('hem',50,90,C('dlo',g+L(`M45 95Q42 120 ${d.shape=='gown'?32:40} ${y}`)+L(`M55 95Q58 120 ${d.shape=='gown'?68:60} ${y}`)+(d.shape=='gown'?L('M50 95Q51 150 50 208','#fff3',1.2):'')))+C('dup',g)+L('M39.4 87Q50 89 60.6 87','#0004',1)}}
 if(ac&&ac.shape=='neck')b+=L('M46.4 45.5Q52.5 55 55.6 45.5',ac.color,1)+`<circle cx="52" cy="50.4" r="1.5" fill="${ac.color}"/>`;
 /* head: drawn at body scale, then enlarged about the chin */
 const BR=av.hc==6||av.hc==3?'#8a6238':av.hc==0?'#1d1a22':'#4a2a1c',IR=EYEC[av.ec||0],HL=(d,o)=>`<path d="${d}" fill="#fff" opacity="${o||.24}"/>`,ST=(d,w)=>L(d,'#1a082630',w||.7);
 const HB={long:P('M36 17Q26 48 30 81Q37 90 44 77L44 40L56 40L56 77Q63 90 70 81Q74 48 64 17Z'),bob:P('M36 17Q29 33 32.6 43.5Q39.5 48.5 44 40L56 40Q60.5 48.5 67.4 43.5Q71 33 64 17Z'),
  curls:'<circle cx="50" cy="16" r="19"/><circle cx="33.5" cy="27" r="9.5"/><circle cx="66.5" cy="27" r="9.5"/><circle cx="32.5" cy="40" r="7.6"/><circle cx="67.5" cy="40" r="7.6"/>',bun:'<circle cx="48" cy="-1.5" r="8"/>',
  waves:P('M36 16Q26 24 31 34Q23 42 30 51Q23 60 30 68Q35 77 43 68L44 40L56 40L57 68Q65 77 70 68Q77 60 70 51Q77 42 69 34Q74 24 64 16Z'),
  pony:P('M44 5Q25 -1 22 22Q20 44 27 60Q29 64 32 58Q31 42 35 30Q38 18 47 13Z')};
 const BS={long:ST('M34 40Q31 62 34 82')+ST('M39 44Q37 64 39 82')+ST('M66 40Q69 62 66 82')+ST('M61 44Q63 64 61 82'),waves:ST('M36 36Q30 44 35 52Q29 61 35 69')+ST('M64 36Q70 44 65 52Q71 61 65 69'),pony:ST('M39 7Q28 10 27 28Q26 44 29 55')+HL('M31 9Q24 18 25 32Q22 18 31 9Z'),bob:ST('M36 28Q34 38 37 45')+ST('M64 28Q66 38 63 45'),bun:ST('M42 -3Q48 -7 54 -3')+HL('M43 -5Q47 -9 52 -7Q47 -6 43 -5Z')};
 let h=G(sk,P('M37.6 21Q37.4 6.5 50 6.5Q62.6 6.5 62.7 20.4Q63.2 25 61.5 28.8Q59.6 33.4 55.6 36.9Q52.5 39.3 49.2 37.6Q40.4 32.8 37.6 21Z')+'<ellipse cx="38.6" cy="26.2" rx="2.2" ry="3.1"/>')+L('M38 25Q39.4 26 38.6 28','#0002',.6);
 /* soft cheek light and blush */
 let f='<g fill="url(#blush)">'+ME('<ellipse cx="43.2" cy="30" rx="4.6" ry="3.2"/>')+'</g><ellipse cx="50" cy="12.5" rx="7" ry="3.4" fill="#fff" opacity=".12"/>';
 if(av.fx==1)f+=`<g fill="#8a4326" opacity=".5">${[[42,29.4],[43.8,30.6],[45.4,29.2],[53.4,29.4],[55,30.6],[56.6,29.3],[44.4,28.6],[47.6,30.4]].map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r=".42"/>`).join('')}</g>`;
 if(av.fx==2)f+='<circle cx="46" cy="31.4" r=".62" fill="#2c1420"/>';
 if(av.fx==3)f+=`<path d="M37 27Q38.6 33.4 43.4 36.6Q47.4 40.4 50.8 39.6Q55.4 38.6 58.6 33.6Q60 31 60.4 27.6Q57.6 32.4 54.6 31.2Q50.6 29.9 46.8 31.4Q42 32.8 37 27Z" fill="${hc}"/><path d="M37 27Q38.6 33.4 43.4 36.6Q47.4 40.4 50.8 39.6Q55.4 38.6 58.6 33.6Q60 31 60.4 27.6Q57.6 32.4 54.6 31.2Q50.6 29.9 46.8 31.4Q42 32.8 37 27Z" fill="#1a0826" opacity=".16"/>`+L('M44 35.4Q47 38 50.6 37.9','#fff2',.6);
 const lid=av.eyes==1?['#b0567e','.5']:['#7a3a4a','.22'],ry=av.eyes==1?3.3:av.eyes==2?3.3:3.55;
 const eye=`<ellipse cx="44.6" cy="22.6" rx="4.3" ry="3.5" fill="${lid[0]}" opacity="${lid[1]}"/><ellipse cx="44.6" cy="24.4" rx="3.85" ry="${ry}" fill="#fffdf8"/>`
  +`<circle cx="45.1" cy="24.2" r="3.05" fill="${IR[1]}"/><circle cx="45.1" cy="24.4" r="2.6" fill="${IR[0]}"/><path d="M43.2 25.6Q45.1 28 47 25.6Q45.1 26.7 43.2 25.6Z" fill="#fff" opacity=".45"/><circle cx="45.1" cy="24.1" r="1.45" fill="#140a14"/><circle cx="46.3" cy="23.1" r="1" fill="#fff"/><circle cx="43.9" cy="25.8" r=".45" fill="#fff" opacity=".9"/>`
  +`<path d="M40.8 23Q44.6 ${20.6-(ry-3.5)*1.4} 48.4 23Q44.6 22.6 40.8 23Z" fill="#2c1030" opacity=".22"/>`;
 const lash=y=>`<path d="M40.1 24.4Q41.4 ${y} 44.9 ${y-.25}Q47.6 ${y} 48.6 23.6Q46.6 ${y+1.35} 44.5 ${y+1.2}Q42 ${y+1.3} 40.1 24.4Z" fill="#1b1018"/>`;
 f+=J('eyes',50,24.8,ME(eye+[lash(20.7)+L('M41 22.8L39.6 22','#1b1018',.7),
  lash(20.7)+'<path d="M40.3 24.5Q38.6 23.8 37.6 21.9Q39.6 22.8 41.6 22.4Z" fill="#1b1018"/><path d="M41.5 22.6Q40.2 21.6 39.8 20.1Q41.3 21.3 43 21.3Z" fill="#1b1018"/>'+L('M41.6 26.9Q44.6 28.9 47.6 26.7','#1b1018',.35),
  `<path d="M40.5 24.1Q41.4 20.2 44.7 20.1Q47.9 20.2 48.6 23.9Q44.6 22.5 40.5 24.1Z" fill="${sk}"/><path d="M40.5 24.1Q41.4 20.2 44.7 20.1Q47.9 20.2 48.6 23.9Q44.6 22.5 40.5 24.1Z" fill="#6d2c48" opacity=".22"/><path d="M40 24.7Q44.6 21.6 48.8 24.2Q44.6 23.1 40 24.7Z" fill="#1b1018"/>`+L('M41 23.7L39.5 23.2','#1b1018',.7)][av.eyes]));
 f+=J('brow',50,18,ME(`<path d="M40 18.8Q43 14.9 48.6 16.6Q48.9 17.8 48 18.1Q43.8 16.9 40 18.8Z" fill="${BR}"/>`));
 f+='<path d="M51.9 29Q52.2 30.2 50.9 30.4Q50.2 30.5 49.7 30.1" fill="none" stroke="#5a1830" stroke-opacity=".38" stroke-width=".65" stroke-linecap="round"/><ellipse cx="51" cy="27.8" rx=".7" ry=".9" fill="#ffe9d0" opacity=".28"/>';
 const lip=av.mouth==1?['#d91f45','#a50f30']:av.skin>2?['#b2475c','#7d2840']:['#e0647a','#b03a55'];
 f+=J('mouth',50.4,33.6,`<g class="open" opacity="0"><ellipse cx="50.4" cy="34.2" rx="3.5" ry="2.7" fill="${lip[0]}"/><ellipse cx="50.4" cy="34.2" rx="2.7" ry="2" fill="#5a1024"/><path d="M48.3 33Q50.4 32.1 52.5 33Q50.4 33.8 48.3 33Z" fill="#fff"/></g><g class="shut">`+[
  `<path d="M46 32.5Q48.8 31.6 50.4 32.3Q52 31.6 54.4 32.3Q53.3 36.4 50.3 36.5Q47.3 36.4 46 32.5Z" fill="${lip[0]}"/><path d="M47.2 33Q50.4 33.6 53.3 32.9Q52.4 35.2 50.3 35.2Q48.2 35.2 47.2 33Z" fill="#fff"/>`+L('M45.6 32.2Q45.9 32.7 46.4 32.8',lip[1],.5),
  `<path d="M46.3 33.4Q48.4 31 50.4 32.1Q52.3 31 54.2 33.2Q52.8 36.9 50.3 36.9Q47.8 36.9 46.3 33.4Z" fill="${lip[0]}"/>`+L('M46.6 33.5Q50.4 34.5 54 33.3',lip[1],.55)+'<ellipse cx="51" cy="35.4" rx="1.6" ry=".55" fill="#fff" opacity=".5"/>',
  `<path d="M46.6 34Q48.6 32.4 50.4 32.7Q52.4 31.9 54.6 31.6Q54 35.8 50.6 36.1Q48 36.1 46.6 34Z" fill="${lip[0]}"/>`+L('M46.5 34Q50.8 34.6 54.9 31.5',lip[1],.55)+'<ellipse cx="51.2" cy="35" rx="1.3" ry=".45" fill="#fff" opacity=".4"/>'][av.mouth]+'</g>');
 if(ac&&ac.shape=='shades')f+=`<g fill="${ac.color}"><path d="M39.4 20.6H49.4Q50 28.6 44.8 28.8Q39.4 28.8 39.4 20.6Z"/><path d="M51 20.6H59.8Q59.8 28.6 55.2 28.8Q50.8 28.6 51 20.6Z"/><rect x="38" y="20.4" width="22.6" height="1.7" rx=".8"/></g><path d="M41 22.4h3.6l-2.6 4zM52.4 22.4h3.2l-2.4 4z" fill="#fff" opacity=".32"/>`;
 h+=`<g class="j face" transform="translate(2.2)">${f}</g>`;
 const swoop='M36.6 30Q31.6 3 50 2.6Q68 3 63.8 28.5Q61.6 15 47.6 11.4Q41.4 18.6 36.6 30Z',cap='M37 23.5Q33.8 3 50 2.6Q66.4 3 63.1 23.5Q60.6 12.4 50 11.2Q39.6 12.4 37 23.5Z';
 if(av.hair=='fade')h+=G(hc,P('M37.8 20Q37 4.2 50 3.6Q63.4 4.2 62.7 20Q59.6 10.6 50 10.4Q41 10.6 37.8 20Z'));
 else if(av.hair=='curls')h+=G(hc,'<circle cx="40.4" cy="9.6" r="6.6"/><circle cx="50" cy="5.6" r="7.4"/><circle cx="59.6" cy="9.6" r="6.6"/>')+ST('M37 9Q40 5 43 8.6')+ST('M46.6 4.6Q50 1 53.4 4.6')+ST('M57 8.6Q60 5 63 9');
 else{const sw=av.hair=='long'||av.hair=='bob'||av.hair=='waves';h+=G(hc,P(sw?swoop:cap))+(sw?ST('M47 11Q40 14 38 24')+ST('M50 10.6Q58 12 62 20')+ST('M48 8Q42 9 38.6 15'):ST('M50 10.8Q44 8.4 39.4 14')+ST('M50 10.8Q56 8.4 60.8 14')+ST('M50 10.6V5'))}
 h+=HL('M40 12.6Q44 5 55.4 5.4Q48.4 7.6 44.4 13Q41.4 15.4 40 12.6Z',.3);
 if(ac&&ac.shape=='hat')h+=G(ac.color,'<ellipse cx="50" cy="9.5" rx="23" ry="4.8"/>'+P('M38.5 9.5Q38.5 -5.5 50 -5.5Q61.5 -5.5 61.5 9.5Z'))+'<path d="M38.6 6.6h22.8v3h-22.8z" fill="#0005"/>';
 if(ac&&ac.shape=='ear')h+=`<g fill="${ac.color}"><circle cx="38.6" cy="29.6" r="1.1"/><path d="M38.6 30.4l1.9 6.6h-3.8z"/></g>`;
 if(ac&&ac.shape=='tiara')h+=G(ac.color,P('M40 7.5L42.4 -.6L46.6 4.6L50 -3.6L53.4 4.6L57.6 -.6L60 7.5Z'))+'<circle cx="50" cy="2.8" r="1.4" fill="#fff"/>';
 const big=x=>`<g transform="translate(50,40) scale(1.25) translate(-50,-40)">${x}</g>`;h=big(h);
 const B=BUILD[av.b||0];
 const back=HB[av.hair]?big(J('hair',50,14,(/long|bob|waves/.test(av.hair)?`<path d="M42 32H58L59 47Q50 52 41 47Z" fill="${hc}"/><path d="M42 32H58L59 47Q50 52 41 47Z" fill="#1a0826" opacity=".4"/>`:'')+G(hc,HB[av.hair])+(BS[av.hair]||''))):'';
 return `<svg class="av" viewBox="0 0 100 218" width="${w}" height="${Math.round(w*2.18)}" xmlns="http://www.w3.org/2000/svg"><g transform="translate(0,4)"><ellipse cx="50" cy="208.5" rx="24" ry="3.6" fill="#000" opacity=".28"/>
 <g transform="translate(50,208) scale(${B[2]}) translate(-50,-208)"><g class="j all"><g transform="translate(50,208) scale(${B[0]},${B[1]}) translate(-50,-208)"><g transform="translate(-2,-2.2)">${mkLeg(1)}</g>${mkLeg(0)}</g><g transform="translate(0,${(104*(1-B[1])).toFixed(2)})">${J('torso',50,104,J('head',50,44,back)+`<g transform="translate(50,0) scale(${B[0]},1) translate(-50,0)"><g transform="translate(-2.4,.4)">${mkArm(1)}</g>`+b+mkArm(0)+'</g>'+J('head',50,44,h))}</g></g></g></g></svg>`}
