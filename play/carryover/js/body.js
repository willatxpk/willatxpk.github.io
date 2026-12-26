// A front and back figure whose muscles can be coloured. Each shape is the right-hand half, mirrored about x = 80.
(function () {
  const OUTLINE = 'M80,40H88C88,47 90,50 98,53C111,55 120,60 122,72C124,82 124,90 127,100C131,112 134,130 137,150C141,158 143,166 140,176C138,183 133,184 131,177C129,170 129,163 129,153C124,140 119,126 116,112C113,104 110,96 108,88C108,104 105,118 102,130C101,142 104,150 107,162C110,184 108,208 104,230C102,240 102,248 103,258C106,274 103,292 98,312C97,322 101,330 107,336C108,341 98,342 89,341C87,332 88,322 88,312C85,292 84,276 86,258C87,246 85,236 84,222C82,206 81,196 80,186Z';
  const FRONT = {
    traps: 'M88,46C90,51 94,53 101,55C96,58 90,58 85,57C86,53 87,50 88,46Z',
    shoulders: 'M103,56C114,56 121,63 121,74C122,81 121,86 119,90C115,86 111,80 109,73C108,67 106,61 103,56Z',
    chest: 'M81,61C88,59 97,58 102,60C105,65 107,72 107,79C104,88 95,93 87,91C83,90 81,88 81,85Z',
    biceps: 'M110,81C113,87 117,91 121,94C124,101 126,109 126,116C122,118 119,117 117,113C113,103 110,93 110,81Z',
    forearms: 'M119,119C122,120 125,119 128,117C131,127 133,138 134,150H130C126,140 122,130 119,119Z',
    abs: 'M81,94C86,95 92,95 97,93C100,96 102,99 104,101C103,112 101,121 99,130C99,139 99,145 98,151C94,161 88,171 81,177Z',
    quads: 'M103,154C107,170 107,192 104,212C102,226 100,236 97,243C93,246 89,244 87,239C85,222 84,206 83,190C91,181 98,168 103,154Z',
  };
  const BACK = {
    traps: 'M81,43H87C88,49 91,52 101,55C97,63 91,76 81,99Z',
    shoulders: 'M104,56C115,56 121,63 121,74C122,81 121,85 119,89C113,84 105,76 98,68C100,64 102,60 104,56Z',
    back: 'M96,71C101,77 105,81 107,84C107,102 104,117 100,128C94,126 87,123 81,121V104C87,94 92,83 96,71Z',
    'lower back': 'M81,124C87,126 94,129 99,131C99,138 100,143 101,148C94,150 87,152 81,155Z',
    triceps: 'M110,83C113,88 117,91 121,93C124,101 126,109 126,115C122,118 119,117 117,113C113,104 110,94 110,83Z',
    forearms: 'M119,119C122,120 125,119 128,117C131,127 133,138 134,150H130C126,140 122,130 119,119Z',
    glutes: 'M81,158C88,154 96,152 102,151C106,160 107,172 105,181C98,190 88,191 81,185Z',
    hamstrings: 'M84,192C91,194 99,192 106,186C107,204 104,222 100,240C96,244 91,244 88,241C86,224 85,208 84,192Z',
    calves: 'M88,254C93,250 98,250 101,254C106,270 104,284 98,298C95,303 91,303 89,298C86,284 85,270 88,254Z',
  };
  const esc = window.Charts.esc;
  // info(muscle) gives { cls, tip }; picked gets an outline.
  function half(shapes, info, picked, side) {
    const mirror = '<use href="#ID" transform="translate(160) scale(-1 1)"/>';
    return `<path id="b-${side}" class="skin" d="${OUTLINE}"/>${mirror.replace('ID', 'b-' + side)}<ellipse class="skin" cx="80" cy="24" rx="13" ry="17"/>` + Object.keys(shapes).map(m => {
      const i = info(m), id = `b-${side}-${m.replace(' ', '')}`;
      return `<g class="muscle ${i.cls}${m === picked ? ' sel' : ''}" role="button" tabindex="0" data-act="muscle" data-v="${m}" aria-label="${esc(i.tip.replace(/\n/g, ', '))}" data-tip="${esc(i.tip)}"><path id="${id}" d="${shapes[m]}"/>${mirror.replace('ID', id)}</g>`;
    }).join('');
  }
  const figure = (shapes, info, picked, side) => `<figure><svg viewBox="12 2 136 344" aria-label="${side} of the body">${half(shapes, info, picked, side)}</svg><figcaption>${side}</figcaption></figure>`;
  window.Body = (info, picked) => `<div class="body"><svg width="0" height="0" aria-hidden="true" style="position:absolute"><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="h0" width="6" height="6"/><rect class="h1" width="2" height="6"/></pattern></svg>${figure(FRONT, info, picked, 'Front')}${figure(BACK, info, picked, 'Back')}</div>`;
})();
