'use strict';
/* ============ Pet art ============
   Each species is drawn as a real animal sitting on the floor, seen from the front:
   haunches, front legs and paws, a separate head with a muzzle, species ears and tail,
   soft gradient shading and eyes with irises and highlights.
   viewBox stays -10 -12 120 112 with the ground at y = 92 so the room/shop sizing is unchanged. */

let petArtN = 0;
const GY = 92;
const IRIS = { cat: '#7cb342', dog: '#6b3f1f', bunny: '#3b2416', fox: '#e0901d', bear: '#3b2416', panda: '#2b2b2b', lion: '#c27c0e', dragon: '#f5c518', frog: '#e8b923', blob: '#2b2135' };
// per-species build: e = ears, t = tail, body/head multipliers
const BUILD = {
  blob:   { e: 'none',  t: 'none' },
  cat:    { e: 'point', t: 'curl',   hw: 1,    cw: .95, hr: 1,    slit: true, whisk: true, bib: true },
  dog:    { e: 'flop',  t: 'wag',    hw: 1.05, cw: 1.05, hr: 1.05, muz: 'dog', bib: true },
  bunny:  { e: 'long',  t: 'puff',   hw: .95, cw: .85, hr: .95, whisk: true, teeth: true },
  fox:    { e: 'tall',  t: 'bushy',  hw: .95, cw: .9,  hr: 1,    muz: 'fox', whisk: true, socks: true },
  bear:   { e: 'round', t: 'none',   hw: 1.2,  cw: 1.2, hr: 1.08, muz: 'bear', belly: true },
  panda:  { e: 'round', t: 'none',   hw: 1.2,  cw: 1.2, hr: 1.1,  muz: 'bear', panda: true },
  lion:   { e: 'round', t: 'tuft',   hw: 1.1,  cw: 1.1, hr: 1.05, muz: 'lion', mane: true, bib: true },
  dragon: { e: 'horn',  t: 'spade',  hw: 1.1,  cw: 1,   hr: 1,    muz: 'dragon', slit: true, wings: true, plates: true },
  frog:   { e: 'none',  t: 'none' },
};

function petSVG(opts = {}) {
  const look = petLook();
  const stage = opts.stage ?? stageIndex();
  const mood = opts.mood ?? petMood();
  const sp = BUILD[opts.species ?? look.species] ? (opts.species ?? look.species) : 'blob';
  const col = opts.color ?? look.color, ac = opts.accent ?? look.accent;
  const wear = opts.acc ?? look.acc;
  if (stage === 0) return eggSVG(col, ac);
  const id = 'pa' + (++petArtN);
  const t = clamp((stage - 1) / 4, 0, 1); // 0 = baby, 1 = adult
  const B = BUILD[sp];
  const ol = shade(col, -0.55), lite = shade(col, 0.3), dark = shade(col, -0.25);
  const pale = sp === 'fox' ? '#fff8f0' : sp === 'panda' ? col : sp === 'dragon' ? shade('#fde68a', 0) : shade(col, 0.6);
  const stroke = `stroke="${ol}" stroke-opacity=".45" stroke-width="1.1"`;
  const defs = `<defs>
    <radialGradient id="${id}b" cx=".36" cy=".28" r=".9"><stop offset="0" stop-color="${lite}"/><stop offset=".55" stop-color="${col}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
    <radialGradient id="${id}a" cx=".36" cy=".28" r=".9"><stop offset="0" stop-color="${shade(ac, .3)}"/><stop offset=".6" stop-color="${ac}"/><stop offset="1" stop-color="${shade(ac, -.3)}"/></radialGradient>
    <radialGradient id="${id}p" cx=".45" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="${pale}"/><stop offset="1" stop-color="${shade(pale, -.12)}"/></radialGradient>
    <radialGradient id="${id}s" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(0,0,0,.28)"/><stop offset="1" stop-color="rgba(0,0,0,0)"/></radialGradient>
  </defs>`;
  const fB = `url(#${id}b)`, fA = `url(#${id}a)`, fP = `url(#${id}p)`;
  if (sp === 'frog') return frogSVG({ id, defs, t, mood, col, ac, ol, fB, fA, fP, stroke, wear, stage });
  if (sp === 'blob') return blobSVG({ id, defs, t, mood, col, ac, ol, fB, fA, fP, stroke, wear, stage });

  // ---- proportions (babies: big head, small body) ----
  const hr = (15.5 - 2.2 * t) * (B.hr || 1);
  const bodyH = 26 + 18 * t;
  const hw = (15.5 + 6 * t) * (B.hw || 1), cw = (9.5 + 3 * t) * (B.cw || 1);
  const top = GY - bodyH;
  const hcy = top - hr * 0.22;               // head centre
  const legG = cw * 0.44, legW = (5.2 + 1.6 * t) * (B.cw || 1);
  const back = [], front = [], head = [], over = [];

  // ---- body ----
  const body = `<path d="M50 ${top} C${50 + cw * 1.15} ${top} ${50 + cw * 1.05} ${top + bodyH * .38} ${50 + hw} ${GY - bodyH * .3}
    C${50 + hw * 1.1} ${GY - bodyH * .04} ${50 + hw * .8} ${GY} ${50 + hw * .45} ${GY} L${50 - hw * .45} ${GY}
    C${50 - hw * .8} ${GY} ${50 - hw * 1.1} ${GY - bodyH * .04} ${50 - hw} ${GY - bodyH * .3}
    C${50 - cw * 1.05} ${top + bodyH * .38} ${50 - cw * 1.15} ${top} 50 ${top}Z" fill="${fB}" ${stroke}/>`;
  const haunchFill = B.panda ? fA : fB;
  const haunches = [-1, 1].map(s => `${B.panda ? `<ellipse cx="${50 + s * hw * .56}" cy="${GY - bodyH * .26}" rx="${hw * .5}" ry="${bodyH * .27}" fill="${fA}"/>` : ''}
    <path d="M${50 + s * hw * .84} ${GY - bodyH * .36} Q${50 + s * hw * .42} ${GY - bodyH * .58} ${50 + s * hw * .3} ${GY - 2}" fill="none" stroke="${ol}" stroke-opacity=".28" stroke-width="1.1" stroke-linecap="round"/>
    <ellipse cx="${50 + s * hw * .8}" cy="${GY - 1.6}" rx="${(sp === 'bunny' ? 8.5 : 5.2) + t}" ry="2.7" fill="${B.panda ? fA : B.socks ? fA : fB}" ${stroke}/>`).join('');
  // chest bib / belly / plates
  let chest = '';
  if (B.bib) chest = `<path d="M${50 - cw * .55} ${top + 2} Q50 ${top + bodyH * .75} ${50 + cw * .55} ${top + 2} Q50 ${top + bodyH * .25} ${50 - cw * .55} ${top + 2}Z" fill="${fP}" opacity=".95"/>`;
  if (B.belly) chest = `<ellipse cx="50" cy="${top + bodyH * .3}" rx="${cw * .55}" ry="${bodyH * .17}" fill="${fP}" opacity=".85"/>`;
  if (B.plates) chest = Array.from({ length: 5 }, (_, i) => `<rect x="${50 - cw * (.5 - i * .02)}" y="${top + 3 + i * bodyH * .13}" width="${cw * (1 - i * .04)}" height="${bodyH * .11}" rx="2" fill="${fP}" ${stroke}/>`).join('');
  if (B.panda) chest = `<path d="M${50 - cw * 1.12} ${top + bodyH * .5} Q${50 - cw * 1.2} ${top + bodyH * .05} 50 ${top + bodyH * .04} Q${50 + cw * 1.2} ${top + bodyH * .05} ${50 + cw * 1.12} ${top + bodyH * .5} Q50 ${top + bodyH * .3} ${50 - cw * 1.12} ${top + bodyH * .5}Z" fill="${fA}"/>`;
  // front legs + paws
  const legTop = top + bodyH * .42;
  const legFill = B.panda ? fA : fB;
  const legs = [-1, 1].map(s => {
    const x = 50 + s * legG;
    const sock = B.socks ? `<path d="M${x - legW / 2} ${GY - bodyH * .28} L${x + legW / 2} ${GY - bodyH * .28} L${x + legW / 2} ${GY - 1.5} L${x - legW / 2} ${GY - 1.5}Z" fill="${fA}"/>` : '';
    return `<path d="M${x - legW / 2} ${legTop} Q${x - legW * .62} ${GY - bodyH * .3} ${x - legW * .55} ${GY - 1.5} L${x + legW * .55} ${GY - 1.5} Q${x + legW * .62} ${GY - bodyH * .3} ${x + legW / 2} ${legTop}Z" fill="${legFill}" stroke="${ol}" stroke-opacity=".22" stroke-width="1"/>${sock}
      <ellipse cx="${x}" cy="${GY - 1.6}" rx="${legW * .78}" ry="2.6" fill="${B.panda || B.socks ? fA : fB}" ${stroke}/>
      <path d="M${x - legW * .22} ${GY - 2.6} v1.6 M${x + legW * .22} ${GY - 2.6} v1.6" stroke="${ol}" stroke-opacity=".4" stroke-width=".7"/>`;
  }).join('');

  // ---- tails ----
  const tb = { x: 50 + hw * .85, y: GY - 5 };
  const tube = (d, w, fill = col) => `<path d="${d}" fill="none" stroke="${ol}" stroke-opacity=".55" stroke-width="${w + 1.6}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`;
  switch (B.t) {
    case 'curl': front.push(tube(`M${tb.x} ${tb.y} C${50 + hw * 1.35} ${GY + 1} ${50 + hw * .7} ${GY + 2.5} ${50} ${GY + .5} S${50 - hw * .5} ${GY - 2} ${50 - hw * .62} ${GY - 7}`, 4.2 + t * 1.2)); break;
    case 'wag': back.push(`<g class="p-wag" style="transform-origin:${50 + hw * .7}px ${GY - bodyH * .3}px">${tube(`M${50 + hw * .7} ${GY - bodyH * .3} Q${50 + hw * 1.35} ${GY - bodyH * .55} ${50 + hw * 1.2} ${GY - bodyH * .95}`, 4.5 + t)}</g>`); break;
    case 'puff': back.push(`<circle cx="${50 + hw * 1.02}" cy="${GY - bodyH * .2}" r="${5 + t * 1.5}" fill="${fP}" ${stroke}/>`); break;
    case 'bushy': front.push(`<path d="M${tb.x - 2} ${tb.y - 4} C${50 + hw * 1.7} ${GY - bodyH * .4} ${50 + hw * 1.4} ${GY + 3} ${50 + hw * .2} ${GY + 1.5} C${50 - hw * .4} ${GY + 1} ${50 - hw * .75} ${GY - 3} ${50 - hw * .8} ${GY - 9} C${50 - hw * .3} ${GY - 3} ${50 + hw * .7} ${GY - 3} ${tb.x - 2} ${tb.y - 4}Z" fill="${fB}" ${stroke}/>
      <path d="M${50 - hw * .8} ${GY - 9} C${50 - hw * .75} ${GY - 3} ${50 - hw * .45} ${GY + 1} ${50 - hw * .1} ${GY + 1.3} C${50 - hw * .3} ${GY - 3} ${50 - hw * .55} ${GY - 5} ${50 - hw * .8} ${GY - 9}Z" fill="#fff8f0"/>`); break;
    case 'tuft': front.push(tube(`M${tb.x} ${tb.y} C${50 + hw * 1.3} ${GY + 1} ${50 + hw * .5} ${GY + 2.5} ${50 - hw * .1} ${GY + .5}`, 2.6), `<ellipse cx="${50 - hw * .2}" cy="${GY + .2}" rx="4" ry="3" fill="${fA}" ${stroke}/>`); break;
    case 'spade': front.push(tube(`M${tb.x} ${tb.y - 2} C${50 + hw * 1.45} ${GY} ${50 + hw * .6} ${GY + 3} ${50 - hw * .2} ${GY + .5}`, 6 + t * 2), `<path d="M${50 - hw * .2} ${GY - 4} l-8 4.5 l8 4.5 l-2.5 -4.5z" fill="${fA}" ${stroke}/>`); break;
  }

  // ---- dragon wings ----
  if (B.wings) {
    const wy = top + bodyH * .18, span = 20 + t * 16;
    back.push([-1, 1].map(s => `<g class="p-flap" style="transform-origin:${50 + s * cw * .6}px ${wy}px${s > 0 ? ';animation-direction:alternate-reverse' : ''}">
      <path d="M${50 + s * cw * .6} ${wy} L${50 + s * (cw + span)} ${wy - 18 - t * 10} Q${50 + s * (cw + span * .85)} ${wy - 4} ${50 + s * (cw + span * .75)} ${wy + 8}
        Q${50 + s * (cw + span * .5)} ${wy + 2} ${50 + s * (cw + span * .42)} ${wy + 11} Q${50 + s * (cw + span * .22)} ${wy + 4} ${50 + s * cw * .9} ${wy + 12}Z" fill="${fA}" ${stroke} opacity=".95"/>
      <path d="M${50 + s * cw * .6} ${wy} L${50 + s * (cw + span * .75)} ${wy + 8} M${50 + s * cw * .6} ${wy} L${50 + s * (cw + span * .42)} ${wy + 11}" stroke="${shade(ac, -.4)}" stroke-width="1" opacity=".7"/></g>`).join(''));
  }

  // ---- head ----
  const hx = hr * 1.08, hy = hr * .95;
  if (B.mane) {
    const R = hr * (1.25 + .45 * t), n = 18;
    const pts = Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * Math.PI * 2, r = i % 2 ? R * .82 : R; return `${(50 + Math.cos(a) * r * 1.05).toFixed(1)},${(hcy + hr * .12 + Math.sin(a) * r).toFixed(1)}`; });
    head.push(`<polygon points="${pts.join(' ')}" fill="${fA}" stroke="${shade(ac, -.45)}" stroke-opacity=".5" stroke-width="1.1" stroke-linejoin="round"/>`);
  }
  // ears behind head
  const earBack = [], earFront = [];
  const pink = sp === 'bunny' ? (ac || '#f7a8c0') : '#f4a7b9';
  switch (B.e) {
    case 'point': case 'tall': {
      const h = B.e === 'tall' ? 1.75 : 1.5, w = B.e === 'tall' ? .98 : .95;
      for (const s of [-1, 1]) {
        earBack.push(`<path d="M${50 + s * hr * w} ${hcy - hr * .15} Q${50 + s * hr * .95} ${hcy - hr * h * .8} ${50 + s * hr * .72} ${hcy - hr * h} Q${50 + s * hr * .45} ${hcy - hr * 1.05} ${50 + s * hr * .18} ${hcy - hr * .86}Z" fill="${fB}" ${stroke}/>
          <path d="M${50 + s * hr * .82} ${hcy - hr * .45} Q${50 + s * hr * .82} ${hcy - hr * h * .78} ${50 + s * hr * .7} ${hcy - hr * (h - .18)} Q${50 + s * hr * .5} ${hcy - hr * 1.0} ${50 + s * hr * .36} ${hcy - hr * .82}Z" fill="${B.e === 'tall' ? '#fff8f0' : pink}" opacity=".9"/>`);
        if (B.e === 'tall') earBack.push(`<path d="M${50 + s * hr * .86} ${hcy - hr * (h - .42)} Q${50 + s * hr * .84} ${hcy - hr * (h - .1)} ${50 + s * hr * .72} ${hcy - hr * h} Q${50 + s * hr * .62} ${hcy - hr * (h - .2)} ${50 + s * hr * .56} ${hcy - hr * (h - .4)}Z" fill="${fA}"/>`);
      }
      break;
    }
    case 'flop':
      for (const s of [-1, 1]) earFront.push(`<path d="M${50 + s * hr * .45} ${hcy - hr * .88} Q${50 + s * hr * 1.35} ${hcy - hr * .8} ${50 + s * hr * 1.22} ${hcy + hr * .55} Q${50 + s * hr * 1.05} ${hcy + hr * .78} ${50 + s * hr * .86} ${hcy + hr * .4} Q${50 + s * hr * .82} ${hcy - hr * .3} ${50 + s * hr * .3} ${hcy - hr * .7}Z" fill="${fA}" ${stroke}/>`);
      break;
    case 'round':
      for (const s of [-1, 1]) earBack.push(`<circle cx="${50 + s * hr * .74}" cy="${hcy - hr * .74}" r="${hr * .34}" fill="${B.panda ? fA : fB}" ${stroke}/><circle cx="${50 + s * hr * .74}" cy="${hcy - hr * .72}" r="${hr * .18}" fill="${B.panda ? shade(ac, .25) : fP}" opacity=".85"/>`);
      break;
    case 'long':
      for (const s of [-1, 1]) earBack.push(`<g transform="rotate(${s * 9} ${50 + s * hr * .36} ${hcy - hr * .7})"><ellipse cx="${50 + s * hr * .36}" cy="${hcy - hr * 1.55}" rx="${hr * .27}" ry="${hr * (.9 + .2 * t)}" fill="${fB}" ${stroke}/><ellipse cx="${50 + s * hr * .36}" cy="${hcy - hr * 1.5}" rx="${hr * .13}" ry="${hr * (.7 + .15 * t)}" fill="${pink}" opacity=".9"/></g>`);
      break;
    case 'horn':
      for (const s of [-1, 1]) earBack.push(`<path d="M${50 + s * hr * .38} ${hcy - hr * .78} Q${50 + s * hr * .62} ${hcy - hr * 1.6} ${50 + s * hr * 1.0} ${hcy - hr * (1.55 + .3 * t)} Q${50 + s * hr * .66} ${hcy - hr * 1.3} ${50 + s * hr * .66} ${hcy - hr * .7}Z" fill="#f3e6c4" stroke="#8a7a52" stroke-opacity=".6" stroke-width="1"/>
        <path d="M${50 + s * hr * .9} ${hcy - hr * .35} l${s * hr * .45} ${-hr * .2} l${-s * hr * .2} ${hr * .38}z" fill="${fA}" ${stroke}/>`);
      earBack.push(`<path d="M${50 - 2} ${hcy - hr * .9} l2 -4 l2 4z M${50 - 6} ${hcy - hr * .86} l1.6 -3 l1.6 3z M${50 + 2.8} ${hcy - hr * .86} l1.6 -3 l1.6 3z" fill="${fA}"/>`);
      break;
  }
  head.push(...earBack);
  head.push(`<ellipse cx="50" cy="${hcy}" rx="${hx}" ry="${hy}" fill="${fB}" ${stroke}/>`);
  if (['cat', 'fox', 'lion'].includes(sp)) // cheek fluff
    head.push([-1, 1].map(s => `<path d="M${50 + s * hx * .86} ${hcy + hr * .05} l${s * hr * .32} ${hr * .3} l${-s * hr * .26} ${hr * .06} l${s * hr * .14} ${hr * .22} l${-s * hr * .42} ${hr * .02}Z" fill="${sp === 'fox' ? '#fff8f0' : col}"/>`).join(''));
  if (sp === 'cat') head.push(`<path d="M50 ${hcy - hr * .88} v${hr * .3} M${50 - hr * .22} ${hcy - hr * .84} l${hr * .06} ${hr * .26} M${50 + hr * .22} ${hcy - hr * .84} l${-hr * .06} ${hr * .26}" stroke="${ac}" stroke-width="1.4" stroke-linecap="round" opacity=".75"/>`);
  if (sp === 'fox') head.push(`<path d="M${50 - hx * .95} ${hcy + hr * .05} Q${50 - hr * .3} ${hcy - hr * .05} 50 ${hcy + hr * .2} Q${50 + hr * .3} ${hcy - hr * .05} ${50 + hx * .95} ${hcy + hr * .05} Q${50 + hr * .6} ${hcy + hr * .95} 50 ${hcy + hr * .95} Q${50 - hr * .6} ${hcy + hr * .95} ${50 - hx * .95} ${hcy + hr * .05}Z" fill="#fff8f0"/>`);
  if (B.panda) head.push([-1, 1].map(s => `<ellipse cx="${50 + s * hr * .4}" cy="${hcy - hr * .04}" rx="${hr * .27}" ry="${hr * .36}" transform="rotate(${s * -28} ${50 + s * hr * .4} ${hcy})" fill="${fA}"/>`).join(''));
  if (sp === 'dog') head.push(`<ellipse cx="${50 - hr * .42}" cy="${hcy - hr * .14}" rx="${hr * .3}" ry="${hr * .32}" fill="${fA}" opacity=".85"/>`);
  if (sp === 'dragon') head.push(`<path d="M${50 - hr * .5} ${hcy - hr * .55} q${hr * .5} ${-hr * .15} ${hr} 0" stroke="${shade(col, -.35)}" stroke-width="1" fill="none" opacity=".5"/>`);

  // muzzle + nose
  const ey = hcy - hr * .14, ex = hr * .41;
  let ny = hcy + hr * .3;
  switch (B.muz) {
    case 'dog': head.push(`<ellipse cx="50" cy="${hcy + hr * .46}" rx="${hr * .46}" ry="${hr * .34}" fill="${fP}" ${stroke}/>`); ny = hcy + hr * .3; break;
    case 'bear': head.push(`<ellipse cx="50" cy="${hcy + hr * .44}" rx="${hr * .42}" ry="${hr * .32}" fill="${fP}" ${stroke}/>`); ny = hcy + hr * .3; break;
    case 'lion': head.push(`<ellipse cx="${50 - hr * .2}" cy="${hcy + hr * .45}" rx="${hr * .26}" ry="${hr * .22}" fill="${fP}"/><ellipse cx="${50 + hr * .2}" cy="${hcy + hr * .45}" rx="${hr * .26}" ry="${hr * .22}" fill="${fP}"/>`); ny = hcy + hr * .3; break;
    case 'fox': ny = hcy + hr * .4; break;
    case 'dragon': head.push(`<ellipse cx="50" cy="${hcy + hr * .45}" rx="${hr * .5}" ry="${hr * .33}" fill="${shade(col, .2)}" ${stroke}/>`); ny = hcy + hr * .36; break;
    default: head.push([-1, 1].map(s => `<ellipse cx="${50 + s * hr * .17}" cy="${hcy + hr * .44}" rx="${hr * .2}" ry="${hr * .16}" fill="${fP}"/>`).join(''));
  }
  const noseCol = ['cat', 'bunny'].includes(sp) ? '#f08ca8' : sp === 'lion' ? '#8a4b2a' : sp === 'dragon' ? 'none' : '#2b2128';
  if (sp === 'dragon') head.push(`<ellipse cx="${50 - hr * .16}" cy="${ny}" rx="1" ry=".7" fill="${ol}"/><ellipse cx="${50 + hr * .16}" cy="${ny}" rx="1" ry=".7" fill="${ol}"/>`);
  else {
    const nw = hr * (B.muz === 'dog' || B.muz === 'bear' ? .2 : .13);
    head.push(`<path d="M${50 - nw} ${ny - nw * .5} Q50 ${ny - nw * .8} ${50 + nw} ${ny - nw * .5} Q${50 + nw * .5} ${ny + nw * .7} 50 ${ny + nw * .75} Q${50 - nw * .5} ${ny + nw * .7} ${50 - nw} ${ny - nw * .5}Z" fill="${noseCol}"/><ellipse cx="${50 - nw * .3}" cy="${ny - nw * .3}" rx="${nw * .3}" ry="${nw * .15}" fill="#fff" opacity=".5"/>`);
  }
  // eyes + mouth by mood
  head.push(eyesSVG({ mood, ex, ey, er: hr * (.2 + .06 * (1 - t)), iris: IRIS[sp], slit: B.slit, lid: col, panda: B.panda, ol }));
  head.push(mouthSVG({ mood, ny: ny + hr * .12, w: hr * .22, ol, tongue: sp === 'dog', teeth: B.teeth, fang: sp === 'dragon' }));
  if (B.whisk) head.push([-1, 1].map(s => `<path d="M${50 + s * hr * .38} ${ny + hr * .1} l${s * hr * .7} ${-hr * .12} M${50 + s * hr * .38} ${ny + hr * .2} l${s * hr * .72} ${hr * .04} M${50 + s * hr * .36} ${ny + hr * .3} l${s * hr * .62} ${hr * .2}" stroke="${sp === 'cat' ? '#fff' : ol}" stroke-opacity=".7" stroke-width=".55" stroke-linecap="round"/>`).join(''));
  if (mood === 'happy' || mood === 'ok') head.push([-1, 1].map(s => `<ellipse cx="${50 + s * hr * .66}" cy="${hcy + hr * .28}" rx="${hr * .16}" ry="${hr * .09}" fill="#ff8fa3" opacity="${mood === 'happy' ? .45 : .25}"/>`).join(''));
  head.push(...earFront);

  // ---- accessories (drawn in the old ball's coordinate frame, mapped onto this head) ----
  const acc = accessoriesFor(wear, stage, { hcy, hr, sp, top, cw, bodyH });

  // ---- working laptop / sleep z's ----
  if (mood === 'working') over.push(`<g><path d="M${50 - 13} ${GY - 15} h26 l2 12 h-30z" fill="#64748b" stroke="#334155" stroke-width="1"/><rect x="${50 - 11}" y="${GY - 13.5}" width="22" height="9" rx="1" fill="#a5f3fc"/><rect x="${50 - 16}" y="${GY - 3.5}" width="32" height="3.5" rx="1.5" fill="#334155"/></g>`);
  if (mood === 'sleepy') over.push(`<text x="${50 + hr * 1.2}" y="${hcy - hr}" font-size="9" fill="#64748b" class="zz">z</text><text x="${50 + hr * 1.6}" y="${hcy - hr * 1.6}" font-size="7" fill="#64748b" class="zz z2">z</text>`);

  return `<svg viewBox="-10 -12 120 112" class="pet-svg pet3 mood-${mood} sp-${sp}">${defs}
    <ellipse cx="50" cy="${GY + 1}" rx="${hw * 1.35}" ry="4.2" fill="url(#${id}s)"/>
    <g class="p-breath">${back.join('')}${body}${haunches}${chest}${legs}${front.join('')}
      <g class="p-head" style="transform-origin:50px ${hcy + hr}px">${head.join('')}${acc}</g></g>${over.join('')}
  </svg>`;
}

function eyesSVG({ mood, ex, ey, er, iris, slit, lid, panda, ol }) {
  const P = '#1d1720';
  const lineCol = panda ? '#fff' : P;
  if (mood === 'happy') return `<path d="M${50 - ex - er} ${ey + er * .3} Q${50 - ex} ${ey - er * 1.1} ${50 - ex + er} ${ey + er * .3} M${50 + ex - er} ${ey + er * .3} Q${50 + ex} ${ey - er * 1.1} ${50 + ex + er} ${ey + er * .3}" stroke="${lineCol}" stroke-width="${er * .45}" fill="none" stroke-linecap="round"/>`;
  if (mood === 'sleepy') return `<path d="M${50 - ex - er} ${ey} Q${50 - ex} ${ey + er * .8} ${50 - ex + er} ${ey} M${50 + ex - er} ${ey} Q${50 + ex} ${ey + er * .8} ${50 + ex + er} ${ey}" stroke="${lineCol}" stroke-width="${er * .4}" fill="none" stroke-linecap="round"/>`;
  const big = mood === 'hungry' ? 1.18 : 1;
  const r = er * big;
  const one = x => {
    const pupil = slit ? `<ellipse cx="${x}" cy="${ey}" rx="${r * .26}" ry="${r * .8}" fill="${P}"/>` : `<circle cx="${x}" cy="${ey + r * .05}" r="${r * .56}" fill="${P}"/>`;
    let lidPath = '';
    if (mood === 'working') lidPath = `<path d="M${x - r * 1.15} ${ey - r * 1.2} H${x + r * 1.15} V${ey - r * .25} Q${x} ${ey - r * .05} ${x - r * 1.15} ${ey - r * .25}Z" fill="${lid}"/><path d="M${x - r} ${ey - r * .25} Q${x} ${ey - r * .05} ${x + r} ${ey - r * .25}" stroke="${P}" stroke-width="${r * .22}" fill="none"/>`;
    if (mood === 'sad') lidPath = `<path d="M${x - r * 1.15} ${ey - r * 1.2} H${x + r * 1.15} V${ey - r * .35} L${x - r * 1.15} ${ey - r * .9}Z" fill="${lid}" transform="${x < 50 ? '' : `scale(-1 1) translate(${-2 * x} 0)`}"/>`;
    return `<circle cx="${x}" cy="${ey}" r="${r}" fill="${iris}" stroke="${P}" stroke-width="${r * .18}"/>${pupil}
      <circle cx="${x - r * .32}" cy="${ey - r * .34}" r="${r * (mood === 'hungry' ? .42 : .3)}" fill="#fff"/><circle cx="${x + r * .3}" cy="${ey + r * .32}" r="${r * .13}" fill="#fff" opacity=".8"/>${lidPath}`;
  };
  const tear = mood === 'sad' ? `<path d="M${50 + ex + er * .6} ${ey + er * 1.1} q${er * .5} ${er * 1.1} 0 ${er * 1.5} q${-er * .5} ${-er * .4} 0 ${-er * 1.5}" fill="#7cc4ff"/>` : '';
  return `<g class="p-eyes">${one(50 - ex)}${one(50 + ex)}</g>${tear}`;
}

function mouthSVG({ mood, ny, w, ol, tongue, teeth, fang }) {
  const P = '#3a2028';
  const base = `<path d="M50 ${ny - w * .55} V${ny}" stroke="${P}" stroke-width=".9" stroke-opacity=".7"/>`;
  const wShape = `<path d="M${50 - w * 1.1} ${ny + w * .1} Q${50 - w * .55} ${ny + w * .7} 50 ${ny} Q${50 + w * .55} ${ny + w * .7} ${50 + w * 1.1} ${ny + w * .1}" stroke="${P}" stroke-width=".95" fill="none" stroke-linecap="round"/>`;
  let out = base;
  if (mood === 'happy') {
    out += `<path d="M${50 - w * 1.15} ${ny} Q50 ${ny + w * 2.4} ${50 + w * 1.15} ${ny}Z" fill="#7a2a3a" stroke="${P}" stroke-width=".9"/><ellipse cx="50" cy="${ny + w * 1.15}" rx="${w * .6}" ry="${w * .42}" fill="#ff7b93"/>`;
    if (tongue) out += `<path d="M${50 - w * .55} ${ny + w * 1.1} Q50 ${ny + w * 3.2} ${50 + w * .55} ${ny + w * 1.1}Z" fill="#ff7b93" stroke="${P}" stroke-width=".6"/>`;
    if (fang) out += `<path d="M${50 - w * .8} ${ny + .3} l${w * .25} ${w * .6} l${w * .25} ${-w * .6}z M${50 + w * .3} ${ny + .3} l${w * .25} ${w * .6} l${w * .25} ${-w * .6}z" fill="#fff"/>`;
  } else if (mood === 'sad') out += `<path d="M${50 - w} ${ny + w * 1.1} Q50 ${ny + w * .2} ${50 + w} ${ny + w * 1.1}" stroke="${P}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
  else if (mood === 'hungry') out += `<ellipse cx="50" cy="${ny + w * .8}" rx="${w * .55}" ry="${w * .7}" fill="#7a2a3a"/>`;
  else if (mood === 'sleepy') out += `<ellipse cx="50" cy="${ny + w * .6}" rx="${w * .3}" ry="${w * .25}" fill="${P}"/>`;
  else out += wShape;
  if (teeth) out += `<rect x="${50 - w * .45}" y="${ny + w * .15}" width="${w * .9}" height="${w * .75}" rx=".4" fill="#fff" stroke="${P}" stroke-width=".4"/>`;
  return out;
}

// accessories were designed for the old round body (rx 26, ry 23); map that frame onto the new head
function accessoriesFor(wear, stage, g) {
  const cyV = 50, ryV = 23, rxV = 26;
  const frame = { top: cyV - ryV, eyeY: cyV - ryV * .15, ex: rxV * .38, mY: cyV - ryV * .15 + 12, cy: cyV, rx: rxV, ry: ryV, sp: g.sp };
  const k = g.hr * 1.08 / rxV;
  const at = (dy, s = k) => `translate(50 ${g.hcy + dy}) scale(${s}) translate(-50 ${-cyV})`;
  let out = '';
  for (const slot of ['neck', 'face', 'hat']) {
    const key = wear[slot]; if (!key) continue;
    if (key === 'labcoat') { out += labcoatSVG(g); continue; }
    const dy = slot === 'neck' ? g.hr * .42 : slot === 'hat' && g.sp === 'bunny' ? -g.hr * .1 : 0;
    out += `<g transform="${at(dy)}">${accessorySVG(key, frame)}</g>`;
  }
  if (stage >= 5 && !wear.hat) out += `<g transform="${at(0)}">${accessorySVG('crown', frame)}</g>`;
  return out;
}
function labcoatSVG({ hcy, hr, top, cw, bodyH }) {
  const y0 = top + 1, y1 = top + bodyH * .78;
  return `<path d="M${50 - cw * 1.12} ${y0 + 3} Q${50 - cw * 1.25} ${y1} ${50 - cw * .2} ${y1 + 3} L${50 - 2} ${y0 + bodyH * .35} L${50 - cw * .3} ${y0} Z M${50 + cw * 1.12} ${y0 + 3} Q${50 + cw * 1.25} ${y1} ${50 + cw * .2} ${y1 + 3} L${50 + 2} ${y0 + bodyH * .35} L${50 + cw * .3} ${y0} Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="1"/>
    <rect x="${50 - cw * .95}" y="${y0 + bodyH * .4}" width="${cw * .5}" height="${bodyH * .14}" rx="1" fill="#e2e8f0" stroke="#94a3b8" stroke-width=".7"/><path d="M${50 - cw * .8} ${y0 + bodyH * .36} v${bodyH * .1}" stroke="#2563eb" stroke-width="1.2"/>`;
}

function eggSVG(col, ac) {
  const xp = state.wallet.xp, crack = xp >= 25, crack2 = xp >= 40;
  const id = 'pe' + (++petArtN);
  return `<svg viewBox="0 0 100 100" class="pet-svg egg"><defs><radialGradient id="${id}" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fffdf7"/><stop offset=".6" stop-color="#f7ecd8"/><stop offset="1" stop-color="#dcc6a2"/></radialGradient></defs>
    <ellipse cx="50" cy="92" rx="22" ry="4" fill="rgba(0,0,0,.18)"/>
    <path d="M50 18 C 72 18 78 55 76 68 C 74 84 62 92 50 92 C 38 92 26 84 24 68 C 22 55 28 18 50 18Z" fill="url(#${id})" stroke="${shade(col, -.45)}" stroke-opacity=".5" stroke-width="1.5"/>
    <ellipse cx="40" cy="45" rx="6" ry="5" fill="${col}" opacity=".85"/><ellipse cx="61" cy="62" rx="8" ry="6.5" fill="${col}" opacity=".85"/><circle cx="45" cy="76" r="4" fill="${ac}" opacity=".85"/>
    <ellipse cx="40" cy="32" rx="6" ry="9" fill="#fff" opacity=".55" transform="rotate(-20 40 32)"/>
    ${crack ? `<path d="M30 55 l8 -5 l6 6 l7 -7 l6 5" fill="none" stroke="#7a5c3a" stroke-width="1.8"/>` : ''}
    ${crack2 ? `<path d="M56 54 l6 4 l5 -6 l6 4" fill="none" stroke="#7a5c3a" stroke-width="1.8"/>` : ''}
  </svg>`;
}

// the frog sits low and wide: eyes on top, folded back legs at the sides
function frogSVG({ id, defs, t, mood, col, ac, ol, fB, fA, fP, stroke, wear, stage }) {
  const s = .8 + .25 * t;
  const bw = 24 * s, bh = 21 * s, cy = GY - bh * .55, ey = cy - bh * .62, ex = bw * .48, er = 7.5 * s;
  const legs = [-1, 1].map(k => `<ellipse cx="${50 + k * bw * .95}" cy="${GY - bh * .28}" rx="${bw * .42}" ry="${bh * .34}" fill="${fB}" ${stroke}/>
    <path d="M${50 + k * bw * .7} ${GY - 1} l${k * 13 * s} 0 l${k * 3} -2.5 m${-k * 3} 2.5 l${k * 3.2} 1 m${-k * 3.2} -1 l${k * 1} 2.5" fill="none" stroke="${shade(col, -.2)}" stroke-width="${2.4 * s}" stroke-linecap="round"/>`).join('');
  const arms = [-1, 1].map(k => `<path d="M${50 + k * bw * .38} ${cy} L${50 + k * bw * .46} ${GY - 1.5}" stroke="${shade(col, -.1)}" stroke-width="${3.6 * s}" stroke-linecap="round"/>
    <path d="M${50 + k * bw * .46} ${GY - 1.5} l${-3 * s} 1.5 M${50 + k * bw * .46} ${GY - 1.5} l0 1.8 M${50 + k * bw * .46} ${GY - 1.5} l${3 * s} 1.5" stroke="${shade(col, -.1)}" stroke-width="${1.6 * s}" stroke-linecap="round"/>`).join('');
  const spots = [[-.5, -.15, .14], [.55, .05, .11], [.1, .3, .09], [-.2, -.45, .08]].map(([x, y, r]) => `<circle cx="${50 + x * bw}" cy="${cy + y * bh}" r="${r * bw}" fill="${fA}" opacity=".55"/>`).join('');
  const bumps = [-1, 1].map(k => `<circle cx="${50 + k * ex}" cy="${ey}" r="${er * 1.25}" fill="${fB}" ${stroke}/>`).join('');
  const eyes = eyesSVG({ mood, ex, ey, er, iris: IRIS.frog, slit: false, lid: col, ol });
  const w = bw * .55;
  const mouth = mood === 'happy' ? `<path d="M${50 - w} ${cy - 1} Q50 ${cy + 9 * s} ${50 + w} ${cy - 1}Z" fill="#7a2a3a" stroke="#3a2028" stroke-width=".9"/><ellipse cx="50" cy="${cy + 3 * s}" rx="${w * .45}" ry="${2.2 * s}" fill="#ff7b93"/>`
    : mood === 'sad' ? `<path d="M${50 - w} ${cy + 3} Q50 ${cy - 2} ${50 + w} ${cy + 3}" stroke="#3a2028" stroke-width="1.1" fill="none" stroke-linecap="round"/>`
    : `<path d="M${50 - w} ${cy - 1.5} Q50 ${cy + 3 * s} ${50 + w} ${cy - 1.5}" stroke="#3a2028" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
  const g = { hcy: ey + er * .9, hr: bw * .62, sp: 'frog', top: cy - bh * .3, cw: bw * .6, bodyH: bh };
  const acc = accessoriesFor(wear, stage, g);
  const zz = mood === 'sleepy' ? `<text x="${50 + bw}" y="${ey - 6}" font-size="9" fill="#64748b" class="zz">z</text>` : '';
  return `<svg viewBox="-10 -12 120 112" class="pet-svg pet3 mood-${mood} sp-frog">${defs}
    <ellipse cx="50" cy="${GY + 1}" rx="${bw * 1.6}" ry="4.2" fill="url(#${id}s)"/>
    <g class="p-breath">${legs}${bumps}<ellipse cx="50" cy="${cy}" rx="${bw}" ry="${bh * .62}" fill="${fB}" ${stroke}/>
      <ellipse cx="50" cy="${cy + bh * .3}" rx="${bw * .62}" ry="${bh * .3}" fill="${fP}" opacity=".85"/>${spots}${arms}${eyes}${mouth}${acc}</g>${zz}
  </svg>`;
}

// the original species: a soft mochi dome that grows little ears, a tuft and a tail
function blobSVG({ id, defs, t, mood, col, ac, ol, fB, fA, fP, stroke, wear, stage }) {
  const rx = 24 + 6 * t, ry = 21 + 6 * t, cy = GY - ry * .92;
  const top = cy - ry * .95;
  const extra = [];
  if (stage >= 2) extra.push([-1, 1].map(k => `<path d="M${50 + k * rx * .55} ${top + 6} Q${50 + k * rx * .75} ${top - 9} ${50 + k * rx * .7} ${top - 10} Q${50 + k * rx * .45} ${top - 2} ${50 + k * rx * .2} ${top + 2}Z" fill="${fB}" ${stroke}/>`).join(''));
  if (stage >= 4) extra.push(`<path d="M${50 + rx - 3} ${cy + 8} q16 -2 14 -16 q6 10 -2 20 q-6 4 -12 2Z" fill="${fB}" ${stroke}/>`);
  const tuft = stage >= 3 ? `<path d="M48 ${top + 1} q-4 -10 4 -12 q-2 6 4 8" fill="${fA}"/>` : '';
  const ex = rx * .36, ey = cy - ry * .12;
  const hcy = cy - ry * .2, hr = rx * .95;
  return `<svg viewBox="-10 -12 120 112" class="pet-svg pet3 mood-${mood} sp-blob">${defs}
    <ellipse cx="50" cy="${GY + 1}" rx="${rx * 1.15}" ry="4.2" fill="url(#${id}s)"/>
    <g class="p-breath">${extra.join('')}
      <path d="M${50 - rx} ${GY - 2} C${50 - rx * 1.1} ${cy - ry * .3} ${50 - rx * .7} ${top} 50 ${top} C${50 + rx * .7} ${top} ${50 + rx * 1.1} ${cy - ry * .3} ${50 + rx} ${GY - 2} Q50 ${GY + 1} ${50 - rx} ${GY - 2}Z" fill="${fB}" ${stroke}/>
      <ellipse cx="50" cy="${cy + ry * .45}" rx="${rx * .55}" ry="${ry * .32}" fill="${fP}" opacity=".8"/>${tuft}
      <ellipse cx="${50 - rx * .4}" cy="${top + ry * .35}" rx="${rx * .22}" ry="${ry * .13}" fill="#fff" opacity=".35" transform="rotate(-25 ${50 - rx * .4} ${top + ry * .35})"/>
      ${eyesSVG({ mood, ex, ey, er: rx * .14, iris: '#3b2f4a', slit: false, lid: col, ol })}
      ${mouthSVG({ mood, ny: ey + rx * .3, w: rx * .14, ol })}
      ${[-1, 1].map(k => `<ellipse cx="${50 + k * (ex + rx * .22)}" cy="${ey + rx * .22}" rx="${rx * .13}" ry="${rx * .07}" fill="#ff8fa3" opacity=".5"/>`).join('')}
      ${accessoriesFor(wear, stage, { hcy, hr: hr * .92, sp: 'blob', top, cw: rx * .7, bodyH: ry * 1.8 })}</g>
  </svg>`;
}
