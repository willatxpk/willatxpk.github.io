// Dustcrown — phone and tablet controls.
//   left thumb: a floating joystick (push to the rim to sprint)
//   right side: drag to look; buttons for every action, laid out around the right thumb
//   top bar: lineup, map, codex, pause, full screen
// Everything routes through the same `act` functions the keyboard and mouse use.
const CSS = `
#tUI { position:fixed; inset:0; z-index:8; pointer-events:none; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; touch-action:none; font-family:'Rajdhani', sans-serif; }
#tUI.off { display:none; }
#tUI .zone { position:absolute; top:0; bottom:0; pointer-events:auto; touch-action:none; }
#tzMove { left:0; width:40%; } #tzLook { left:40%; right:0; }
#tJoy { position:absolute; width:130px; height:130px; margin:-65px 0 0 -65px; border-radius:50%; border:2px solid rgba(241,226,200,.35); background:rgba(20,10,12,.25); display:none; pointer-events:none; }
#tJoy.run { border-color:rgba(255,140,80,.9); box-shadow:0 0 18px rgba(255,120,60,.4); }
#tKnob { position:absolute; left:50%; top:50%; width:56px; height:56px; margin:-28px 0 0 -28px; border-radius:50%; background:rgba(241,226,200,.45); }
#tHint { position:absolute; left:calc(14px + env(safe-area-inset-left)); bottom:calc(10px + env(safe-area-inset-bottom)); color:rgba(241,226,200,.45); font-size:12px; pointer-events:none; }
.tb { position:absolute; pointer-events:auto; touch-action:none; border-radius:50%; border:2px solid rgba(232,180,90,.45); background:rgba(14,8,10,.6); color:#f1e2c8;
  display:flex; align-items:center; justify-content:center; flex-direction:column; font-size:22px; line-height:1; text-shadow:0 1px 2px #000; overflow:hidden; }
.tb > * { pointer-events:none; }
.tb small { font-size:9px; margin-top:2px; letter-spacing:.06em; font-weight:700; }
.tb .cd { position:absolute; left:0; right:0; bottom:0; top:0; background:rgba(0,0,0,.6); transform-origin:bottom; transform:scaleY(0); }
.tb .n { position:absolute; right:10px; top:6px; font-size:11px; }
.tb.down { background:rgba(140,70,40,.75); border-color:#ffd08a; }
.tb.hot { border-color:#6fe0d6; box-shadow:0 0 14px rgba(111,224,214,.7); }
.tb.on { border-color:#ff6a4a; box-shadow:0 0 10px rgba(255,90,60,.6); }
.tb.big { width:86px; height:86px; font-size:32px; } .tb.mid { width:62px; height:62px; } .tb.sm { width:50px; height:50px; font-size:19px; }
#tTop { position:absolute; top:calc(6px + env(safe-area-inset-top)); right:calc(8px + env(safe-area-inset-right)); display:flex; gap:6px; }
#tTop .tb { position:relative; width:46px; height:40px; border-radius:8px; font-size:17px; }
#tTop .tb small { font-size:8px; }
#tUse { display:none; }
#tRot { position:fixed; inset:0; z-index:60; display:none; align-items:center; justify-content:center; flex-direction:column; gap:12px; background:#120a0c; color:#f1e2c8; font:20px 'Cinzel', serif; text-align:center; padding:24px; pointer-events:auto; }
#tRot div { font-size:56px; }
`;

export function initTouch({ act, joy, lookBy, open, isPlaying }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const ui = document.createElement('div'); ui.id = 'tUI'; ui.classList.add('off');
  const R = (r, b) => `right:calc(${r}px + env(safe-area-inset-right));bottom:calc(${b}px + env(safe-area-inset-bottom))`;
  ui.innerHTML = `
    <div class="zone" id="tzMove"></div><div class="zone" id="tzLook"></div>
    <div id="tJoy"><div id="tKnob"></div></div>
    <div id="tHint">move · push to the rim to sprint</div>
    <div class="tb big" id="tAtk" style="${R(22, 26)}">⚔<small>STRIKE</small></div>
    <div class="tb mid" id="tCtr" style="${R(120, 18)}">⛉<small>COUNTER</small></div>
    <div class="tb mid" id="tDdg" style="${R(28, 124)}">↯<small>DODGE</small></div>
    <div class="tb sm" id="tExe" style="${R(196, 22)}">✠<small>EXEC</small><span class="cd"></span><span class="n"></span></div>
    <div class="tb sm" id="tSling" style="${R(116, 96)}">◎<small>SLING</small><span class="cd"></span><span class="n"></span></div>
    <div class="tb sm" id="tFlare" style="${R(176, 82)}">✹<small>FLARE</small><span class="cd"></span></div>
    <div class="tb sm" id="tPulse" style="${R(102, 158)}">◉<small>PULSE</small><span class="cd"></span></div>
    <div class="tb sm" id="tLock" style="${R(30, 208)}">◇<small>LOCK</small></div>
    <div class="tb mid" id="tUse" style="${R(196, 140)}">✋<small>BIND</small></div>
    <div id="tTop">
      <div class="tb" id="tLine">☰<small>LINEUP</small></div>
      <div class="tb" id="tMap">⌖<small>MAP</small></div>
      <div class="tb" id="tCodex">❖<small>CODEX</small></div>
      <div class="tb" id="tFull">⛶<small>FULL</small></div>
      <div class="tb" id="tPause">❚❚<small>MENU</small></div>
    </div>`;
  document.body.appendChild(ui);
  const rot = document.createElement('div'); rot.id = 'tRot'; rot.innerHTML = '<div>⟲</div>Turn your phone sideways to play.'; document.body.appendChild(rot);
  const $ = id => ui.querySelector('#' + id);

  // joystick
  const joyEl = $('tJoy'), knob = $('tKnob'), RAD = 54;
  let jId = null, jx = 0, jy = 0;
  const zm = $('tzMove');
  zm.addEventListener('pointerdown', e => { if (jId !== null) return; jId = e.pointerId; jx = e.clientX; jy = e.clientY; joyEl.style.left = jx + 'px'; joyEl.style.top = jy + 'px'; joyEl.style.display = 'block'; zm.setPointerCapture(e.pointerId); e.preventDefault(); });
  zm.addEventListener('pointermove', e => {
    if (e.pointerId !== jId) return;
    let dx = e.clientX - jx, dy = e.clientY - jy; const d = Math.hypot(dx, dy);
    if (d > RAD) { dx *= RAD / d; dy *= RAD / d; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    joy.x = dx / RAD; joy.y = -dy / RAD; joy.run = d > RAD * 1.15;
    joyEl.classList.toggle('run', joy.run);
  });
  const jEnd = e => { if (e.pointerId !== jId) return; jId = null; joy.x = joy.y = 0; joy.run = false; joyEl.style.display = 'none'; knob.style.transform = ''; joyEl.classList.remove('run'); };
  zm.addEventListener('pointerup', jEnd); zm.addEventListener('pointercancel', jEnd);

  // look
  const zl = $('tzLook'); const looks = new Map();
  zl.addEventListener('pointerdown', e => { looks.set(e.pointerId, { x: e.clientX, y: e.clientY }); zl.setPointerCapture(e.pointerId); e.preventDefault(); });
  zl.addEventListener('pointermove', e => { const l = looks.get(e.pointerId); if (!l) return; lookBy(e.clientX - l.x, e.clientY - l.y); l.x = e.clientX; l.y = e.clientY; });
  const lEnd = e => looks.delete(e.pointerId); zl.addEventListener('pointerup', lEnd); zl.addEventListener('pointercancel', lEnd);

  // buttons; a drag that starts on a button also turns the camera, so the right thumb never gets stuck
  const btn = (id, down, up) => {
    const el = $(id); let pid = null, lx = 0, ly = 0;
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pid = e.pointerId; lx = e.clientX; ly = e.clientY; el.setPointerCapture(e.pointerId); el.classList.add('down'); if (isPlaying() || id.startsWith('t') && el.parentElement.id === 'tTop') down && down(); });
    el.addEventListener('pointermove', e => { if (e.pointerId !== pid || el.parentElement.id === 'tTop') return; lookBy((e.clientX - lx) * 0.6, (e.clientY - ly) * 0.6); lx = e.clientX; ly = e.clientY; });
    const end = e => { if (e.pointerId !== pid) return; pid = null; el.classList.remove('down'); up && up(); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  };
  btn('tAtk', act.attackDown, act.attackUp);
  btn('tCtr', act.counter); btn('tDdg', act.dodge); btn('tExe', act.execute);
  btn('tSling', act.sling); btn('tFlare', act.flare); btn('tPulse', act.pulse); btn('tLock', act.lock);
  btn('tUse', act.interactDown, act.interactUp);
  btn('tLine', open.lineup); btn('tMap', open.map); btn('tCodex', open.codex); btn('tPause', open.pause);
  btn('tFull', () => { const d = document; if (!d.fullscreenElement) { (d.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen)?.call(d.documentElement)?.catch?.(() => { }); try { screen.orientation?.lock?.('landscape').catch(() => { }); } catch (e) { } } else d.exitFullscreen?.(); });

  // the HUD calls this every frame with cooldowns and context
  const use = $('tUse'), useLabel = use.querySelector('small');
  window.__touchHud = s => {
    $('tSling').querySelector('.n').textContent = s.sling;
    $('tSling').querySelector('.cd').style.transform = `scaleY(${s.sling >= 1 ? 0 : 1})`;
    $('tFlare').querySelector('.cd').style.transform = `scaleY(${s.flare})`;
    $('tPulse').querySelector('.cd').style.transform = `scaleY(${s.pulse})`;
    $('tExe').querySelector('.cd').style.transform = `scaleY(${s.might >= 1 ? 0 : 1 - s.might})`;
    $('tExe').querySelector('.n').textContent = Math.floor(s.might) || '';
    $('tExe').classList.toggle('hot', s.might >= 1);
    $('tLock').classList.toggle('on', s.lock);
    const show = s.bind || !!s.interact;
    use.style.display = show ? 'flex' : 'none';
    use.classList.toggle('hot', s.bind);
    useLabel.textContent = s.bind ? 'BIND' : 'USE';
  };
  window.__touchShow = on => ui.classList.toggle('off', !on);

  const orient = () => { rot.style.display = innerHeight > innerWidth * 1.05 ? 'flex' : 'none'; };
  addEventListener('resize', orient); orient();
}
