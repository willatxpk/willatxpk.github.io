'use strict';
/* Jointed paper-doll. Every limb is a nested group that rotates about its own pivot, so clothes move with the body.
   Poses are CSS classes on the .actor wrapper (see world.css). Units: 100 wide, 218 tall. */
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
 const hand=G(sk,P('M25.7 104.5L31.8 104.5L31.7 110Q31.6 115.6 29 119.4Q26.6 120.2 25.8 115.4Q24.8 110 25.7 104.5Z')+P('M30.8 107Q34 109.6 33 114.4Q31.8 115.4 31.2 113.4L30.4 110.6Z'))+L('M27.9 113.4L27.8 118.4','#0002',.5);
 const mkArm=s=>J('sho'+s,s?66.5:33.5,55,C('au'+s,arm)+J('elb'+s,s?70:30,84,J('wri'+s,s?71.5:28.5,106.5,(s?`<g transform="translate(100,0) scale(-1,1)">${hand}</g>`:hand)+(s?'':bag))+C('al'+s,arm)));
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
 /* head */
 const HB={long:P('M37 20Q32 50 35 76Q41 81 44 71L44 40L56 40L56 71Q59 81 65 76Q68 50 63 20Z'),bob:P('M37 20Q34 34 37 42Q42 44.5 44 38L56 38Q58 44.5 63 42Q66 34 63 20Z'),
  curls:'<circle cx="50" cy="18" r="17.5"/><circle cx="36.5" cy="30" r="8"/><circle cx="63.5" cy="30" r="8"/><circle cx="36" cy="41" r="6"/><circle cx="64" cy="41" r="6"/>',bun:'<circle cx="50" cy="3.2" r="6"/>'};
 let h='<path d="M46.4 37.5Q50 41.5 53.6 37.5L53.7 41Q50 44 46.3 41Z" fill="#000" opacity=".14"/>'+G(sk,P('M38.5 22Q38.5 8 50 8Q61.5 8 61.6 21Q62.2 24.5 61 28Q59.6 34 56 37.6Q52.6 40 48.6 38Q40 33.4 38.5 22Z')+'<ellipse cx="40" cy="26" rx="1.9" ry="2.8"/>');
 let f='<g fill="#ff5d73" opacity=".2">'+ME('<ellipse cx="43" cy="29.6" rx="2.8" ry="1.9"/>')+'</g>';
 const eye='<ellipse cx="45.2" cy="24.6" rx="2.5" ry="1.7" fill="#fff"/><circle cx="45.3" cy="24.6" r="1.5" fill="#4a2e1d"/><circle cx="45.3" cy="24.6" r=".7" fill="#120b10"/><circle cx="45.9" cy="24" r=".45" fill="#fff"/>';
 f+=J('eyes',50,24.8,[ME(eye+L('M42.6 24.2Q45.2 22.2 47.8 24.2','#1b1420',.9)),
  ME('<path d="M42.2 24.4Q45.2 20.6 48.2 24.4Z" fill="#7a3b5a" opacity=".45"/>'+eye+L('M42.4 24.3Q45.2 21.9 47.9 24.2','#120b10',1.2)+L('M42.5 24.2L40.9 22.8','#120b10',.9)+L('M43.4 23.3L42.4 21.9','#120b10',.7)),
  ME(eye+`<path d="M42.4 24.8Q45.2 20.8 48 24.8Q45.2 23.6 42.4 24.8Z" fill="${sk}"/>`+L('M42.5 24.7Q45.2 23.3 47.9 24.7','#1b1420',1))][av.eyes]);
 f+=J('brow',50,21,ME(L('M42.6 21Q45 19.4 47.9 20.5',av.hc==6||av.hc==3?'#8a6a3a':hc,1.1)))+L('M50.3 25.4L51.6 29Q51.2 30.4 49.4 30.1','#0004',.75);
 f+=J('mouth',50,33.4,'<ellipse class="open" opacity="0" cx="50" cy="34" rx="2.7" ry="2.1" fill="#6d1526"/><g class="shut">'+['<path d="M46.6 32.8Q50 34.2 53.4 32.8Q50 36.4 46.6 32.8Z" fill="#c4566a"/>'+L('M46.4 32.7Q50 34.2 53.6 32.7','#7a2337',.6),
  '<path d="M46.2 32.9Q48.5 31.5 50 32.3Q51.5 31.5 53.8 32.9Q50 37 46.2 32.9Z" fill="#d3243f"/>'+L('M46.4 33Q50 33.9 53.6 33','#7d0f22',.5),
  '<path d="M46.8 33.4Q50 34 53.8 32Q51 35.6 46.8 33.4Z" fill="#c4566a"/>'+L('M46.6 33.4Q50 34 54 31.9','#7a2337',.6)][av.mouth]+'</g>');
 if(ac&&ac.shape=='shades')f+=`<g fill="${ac.color}"><rect x="41.2" y="22" width="7.6" height="5.2" rx="2.2"/><rect x="51.2" y="22" width="7.6" height="5.2" rx="2.2"/><rect x="48.4" y="23.2" width="3.2" height="1.1"/></g><path d="M42.4 23.2l3 0l-2.6 3zM52.4 23.2l3 0l-2.6 3z" fill="#fff" opacity=".3"/>`;
 h+=`<g class="j face" transform="translate(2.2)">${f}</g>`;
 if(av.hair=='fade')h+=G(hc,P('M39.2 19Q39.5 7.5 50 7Q60.5 7.5 60.8 19Q57 11.5 50 11.5Q43 11.5 39.2 19Z'));
 else if(av.hair=='curls')h+=G(hc,'<circle cx="42" cy="10.5" r="5.6"/><circle cx="50" cy="7.8" r="6.2"/><circle cx="58" cy="10.5" r="5.6"/>');
 else h+=G(hc,P(av.hair=='long'||av.hair=='bob'?'M38 27Q35.5 6 50 5.5Q64.5 6 62 27Q60.5 15.5 47 13Q41 17 38 27Z':'M38.3 24Q36 6 50 5.5Q64 6 61.7 24Q59.5 14 50 13Q40.5 14 38.3 24Z'));
 h+='<path d="M42 13.5Q46 7.4 56 8.4Q49.5 9.8 45.6 14.6Q43.4 15.6 42 13.5Z" fill="#fff" opacity=".26"/>';
 if(ac&&ac.shape=='hat')h+=G(ac.color,'<ellipse cx="50" cy="11.5" rx="20" ry="4.2"/>'+P('M40 11.5Q40 -2 50 -2Q60 -2 60 11.5Z'))+'<path d="M40.1 9h19.8v2.6h-19.8z" fill="#0005"/>';
 if(ac&&ac.shape=='ear')h+=`<g fill="${ac.color}">`+'<circle cx="40" cy="29" r=".9"/><path d="M40 29.8l1.5 5.6h-3z"/>'+'</g>';
 if(ac&&ac.shape=='tiara')h+=G(ac.color,P('M41 9.5L43.5 3L47 7.5L50 .5L53 7.5L56.5 3L59 9.5Z'))+'<circle cx="50" cy="5.6" r="1.2" fill="#fff"/>';
 const back=HB[av.hair]?J('hair',50,18,G(hc,HB[av.hair])):'';
 return `<svg class="av" viewBox="0 0 100 218" width="${w}" height="${Math.round(w*2.18)}" xmlns="http://www.w3.org/2000/svg"><g transform="translate(0,4)"><ellipse cx="50" cy="208.5" rx="24" ry="3.6" fill="#000" opacity=".28"/>
 <g class="j all"><g transform="translate(-2,-2.2)">${mkLeg(1)}</g>${mkLeg(0)}${J('torso',50,104,J('head',50,44,back)+`<g transform="translate(-2.4,.4)">${mkArm(1)}</g>`+b+mkArm(0)+J('head',50,44,h))}</g></g></svg>`}
