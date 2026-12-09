const CONFIG = {
  settleMs: 120,   // pause after input before snapping to a segment
  axisEase: 6,     // selector line follow speed
};
/* Spiral geometry measured from the reference video. The spiral is ONE static
   arm of lines — one per building — plus four outer arcs of the same shape.
   Each line is drawn as a unique gel-blot imprint (see buildGel below) and
   splits into its segments only when the user clicks it.
   1u = 1px of the 1280x1258 reference frame; spiral centre = (649, 779).
   Angles: 0 = +x (right), positive clockwise (y down). */
const TRACK = [
  { r: [38, 66],   a0: 51.5,  span: 177,  bld: 0 },   // théâtre (the hub C-arc)
  { r: [70, 98],   a0: 224,   span: 193,  bld: 1 },   // école
  { r: [104, 127], a0: 54.5,  span: 95.5, bld: 2 },   // église
  { r: [131, 155], a0: 145.5, span: 74,   bld: 3 },   // centre
  { r: [160, 184], a0: 215.5, span: 59,   bld: 4 },   // mairie
  { r: [188, 208], a0: 270,   span: 63.5, bld: 5 }    // žižkov
];
/* the spiral keeps a persistent rotation per building (measured from the video) */
const ROT = [82, 0, 136.5, 174, 111, -7];
const DECOR = [   // outer arcs of the spiral arm — also interactive (3 sections each)
  { r: [214, 234], a0: 329, span: 54.5, bld: 0 },
  { r: [240, 266], a0: 19,  span: 29,   bld: 1 },
  { r: [272, 290], a0: 44,  span: 85,   bld: 2 },
  { r: [291, 306], a0: 125, span: 80,   bld: 3 }
];
const LINES = TRACK.concat(DECOR);   // all 10 spiral lines = 10 synth parts
const OUTER = [[210, 290], [110, 160], 456];   // the two bright thin outer arcs + radius
const STEMRU = ['ударные', 'бас', 'перкуссия', 'клавишные', 'рояль', 'гитары', 'духовые', 'вокал', 'другое'];
const THIN = [   // faint catalogue rings with drifting labels showing the latched variation
  { r: 325, base: 6.6,  stems: [0, 2] },
  { r: 360, base: -4.8, stems: [1, 3] },
  { r: 398, base: 4.2,  stems: [5, 6] },
  { r: 430, base: -3.3, stems: [7, 8] },
  { r: 456, base: 2.6,  stems: [4] }
];
/* ---------- the synth ----------
   Each spiral line is a stem part; its segments are mixable variations:
   «u», «i» or both layered. Any number of lines can be latched at once —
   every latched variation is a live voice (polyphonic by design). */
const STEMKEY = ['drums', 'bass', 'perc', 'keys', 'piano', 'gtr', 'winds', 'vox', 'other'];
const VARS = [   // segment count varies per line
  ['u', 'i', 'u+i'],   // drums — the hub line
  ['u', 'i', 'u+i'],   // bass
  ['u', 'i', 'u+i'],   // percussion
  ['u', 'i', 'u+i'],   // keys
  ['u'],               // piano — exists only in «u»
  ['u', 'i', 'u+i'],   // guitars
  ['u', 'i', 'u+i'],   // winds
  ['u', 'i', 'u+i'],   // vocals
  ['u', 'i', 'u+i'],   // other
  ['echo', 'filter', 'auto']   // the outermost line: master effects + autopilot
];
const cellsOf = i => VARS[i].length;
const STEMMETA = [   // [name, artist, variations, mode, description] shown in the meta block
  ['ударные · drums', 'kendrick lamar', 'u / i', 'голоса',
   'ритмическая основа трека. в «u» грув напряжённый и тревожный, в «i» — свободный и тёплый. зажмите сегмент: u, i или оба слоя сразу.'],
  ['бас · bass', 'kendrick lamar', 'u / i', 'голоса',
   'низ, который держит вес трека. бас «u» гудит тревожно, «i» — тёплый и уверенный. зажмите вариацию, чтобы ввести её в микс.'],
  ['перкуссия · percussion', 'kendrick lamar', 'u / i', 'голоса',
   'шейкеры, хлопки и маленькие акценты — фактура между ударными. добавляет воздух в середину композиции.'],
  ['клавишные · keys', 'kendrick lamar', 'u / i', 'голоса',
   'гармонический фундамент. клавиши «u» приглушены и тревожны, «i» — светятся.'],
  ['рояль · piano', 'kendrick lamar', 'u', 'голоса',
   'одинокая фортепианная фигура — существует только в «u». один сегмент, одно настроение.'],
  ['гитары · guitars', 'kendrick lamar', 'u / i', 'голоса',
   'гитарные лики, окрашивающие кульминацию. «i» — яркая и фанковая, «u» — приглушённая.'],
  ['духовые · winds', 'kendrick lamar', 'u / i', 'голоса',
   'духовые волны и дыхание. в бридже их стоит проредить, чтобы композиция вдохнула перед возвращением.'],
  ['вокал · vocals', 'kendrick lamar', 'u / i', 'голоса',
   'голос кендрика — самообвинение в «u», любовь к себе в «i». зажмите, чтобы услышать их диалог.'],
  ['другое · other', 'kendrick lamar', 'u / i', 'голоса',
   'всё остальное: текстуры, эд-либы, атмосфера. клей между названными партиями.'],
  ['мастер · effects', 'автопилот · fx', 'echo / filter / auto', 'переключатели',
   'крайняя линия. echo открывает дилэй, filter сводит весь микс через низкий фильтр, auto включает автопилот — он сам играет композицию, пока вы не перехватите управление.']
];

const NS = 'http://www.w3.org/2000/svg', $ = s => document.querySelector(s);
const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p && p.appendChild(e); return e; };
const rad = d => d * Math.PI / 180, pt = (r, d) => [r * Math.cos(rad(d)), r * Math.sin(rad(d))];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mod = (v, n) => ((v % n) + n) % n;
const easeIO = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
/* tiny haptic taps on phones (where the system allows web vibration) */
const vib = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
const arcBand = (ro, ri, a0, a1) => {
  const [x0, y0] = pt(ro, a0), [x1, y1] = pt(ro, a1), [x2, y2] = pt(ri, a1), [x3, y3] = pt(ri, a0), L = a1 - a0 > 180 ? 1 : 0;
  return `M${x0} ${y0}A${ro} ${ro} 0 ${L} 1 ${x1} ${y1}L${x2} ${y2}A${ri} ${ri} 0 ${L} 0 ${x3} ${y3}Z`;
};
const arcPath = (r, a0, a1) => `M${pt(r, a0)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${pt(r, a1)}`;
const circ = r => `M${-r} 0a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0`;

/* ---------- build: thin rings with drifting labels + the two bright outer arcs ---------- */
const labelsG = $('#labels'), ringsG = $('#rings'), spiralG = $('#spiral'), thin = [];
THIN.forEach((t, i) => {
  const g = el('g', {}, labelsG);
  el('path', { d: circ(t.r), class: 'ring-faint' }, g);
  el('path', { id: 'lp' + i, d: circ(t.r + 3), fill: 'none' }, g);
  const lbls = [];
  t.stems.forEach((s, j) => {
    const tx = el('text', { class: 'lbl' }, g), tp = el('textPath', { href: '#lp' + i, startOffset: (j * 50 + 12) + '%' }, tx);
    tp.textContent = STEMRU[s];
    lbls.push({ tp, stem: s });
  });
  thin.push({ g, a: i * 47, base: t.base, w: '', lbls });
});
/* ring labels mirror the latched variation of their stem: «бас · u», «вокал · —» … */
function syncLabels() {
  thin.forEach(T => T.lbls.forEach(L => {
    const v = latched[L.stem];
    const txt = STEMRU[L.stem] + ' · ' + (v < 0 ? '—' : VARS[L.stem][v]);
    if (L.tp.textContent !== txt) L.tp.textContent = txt;
  }));
}
const outerG = $('#outer');
el('path', { d: arcPath(OUTER[2], OUTER[0][0], OUTER[0][1]), class: 'ring-arc' }, outerG);
el('path', { d: arcPath(OUTER[2], OUTER[1][0], OUTER[1][1]), class: 'ring-arc' }, outerG);

/* ---------- gel-blot lane imprints ----------
   Every spiral line carries photo lanes cut from the user's gel/blot reference
   photos, pre-warped to follow the exact arc of its line (assets/gel/c<i>-<j>.png,
   5 lanes per line, all from different sources). A line is ONE continuous
   imprint; every few seconds the whole line crossfades to its next lane. */
const gelLanes = LINES.map(() => []);
LINES.forEach((_, i) => {
  let j = 0;
  const probe = () => {   // fetch-probe: a missing lane must not spam console errors
    if (j >= 5) return;   // exactly 5 lanes per line were generated — no probing beyond them
    const src = `assets/gel/c${i}-${j}.webp`;
    fetch(src).then(r => {
      if (!r.ok) return;
      gelLanes[i].push(src); j++;
      /* the first lane shows the instant it arrives — lines never wait on a timer */
      if (gelLanes[i].length === 1 && gelSegs[i]) {
        const s = gelSegs[i];
        const show = s.side ? s.a : s.b;
        show.setAttribute('href', src);
        show.classList.add('show');
        s.side ^= 1; s.cur = 0;
        s.next = performance.now() + 6200 + ((i * 733) % 3600);
        if (s.base) s.base.style.opacity = 0;   // texture arrived: the placeholder rests
      }
      probe();
    }).catch(() => {});
  };
  probe();
});
const gelSegs = [];
function buildGel(gg, t, i, base) {
  const D = Math.ceil(2 * t.r[1]) + 2;               // pre-warped texture is DxD, centred on the spiral
  const mk = () => el('image', { class: 'gelimg', x: -D / 2, y: -D / 2, width: D, height: D }, gg);
  const a = mk(), b = mk();
  gelSegs.push({ a, b, side: 0, cur: -1, next: 2600 + ((i * 631) % 5200), base });
}
/* crossfade each line's imprint to its next lane (staggered per line) */
function gelTick(now) {
  for (let i = 0; i < gelSegs.length; i++) {
    const L = gelLanes[i].length;
    if (!L) continue;
    const s = gelSegs[i];
    if (now < s.next) continue;
    const nxt = (s.cur + 1 + (i % Math.max(L - 1, 1))) % L;
    const show = s.side ? s.a : s.b, hide = s.side ? s.b : s.a;
    show.setAttribute('href', gelLanes[i][nxt]);
    show.classList.add('show');
    hide.classList.remove('show');
    s.side ^= 1; s.cur = nxt;
    s.next = now + 6200 + ((i * 733) % 3600);
  }
}

/* ---------- build: the spiral — all 10 lines interactive, segments vary per line ---------- */
const lines = [];
const marks = VARS.map(() => []);      // latch outline marks per line per segment
let infoMode = false;
LINES.forEach((t, i) => {
  const id = 's' + i, sg = el('g', { class: 'seg', 'data-id': id, role: 'button', tabindex: 0 }, spiralG);
  const p = el('path', { class: 'sec', d: arcBand(t.r[1], t.r[0], t.a0, t.a0 + t.span), style: 'opacity:0;pointer-events:all' }, sg);
  /* placeholder band: the line is visible from the first frame, even before
     its imprint texture streams in; the texture fades it out on arrival */
  const base = el('path', { class: 'secbase', d: arcBand(t.r[1], t.r[0], t.a0, t.a0 + t.span) }, sg);
  buildGel(el('g', { class: 'gel' }, sg), t, i, base);
  /* latch outline marks — one per segment of this line, shown when latched */
  for (let k = 0; k < VARS[i].length; k++)
    marks[i].push(el('path', { class: 'latchmark', style: 'opacity:0' }, sg));
  const o = { id, i, sg, p, o: 1 };
  p.addEventListener('pointerdown', e => { e.stopPropagation(); press(o, e); });
  sg.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); press(o, e); } });
  sg.addEventListener('keyup', e => (e.key === 'Enter' || e.key === ' ') && release());
  /* intro: lines appear staggered from the centre outward */
  sg.style.opacity = 0;
  sg.style.transition = 'opacity .35s ease';
  sg.style.transitionDelay = (i * 60) + 'ms';
  lines.push(o);
});

/* ---------- build: the segment reel — the clicked line split into segments ---------- */
const reelG = el('g', {}, spiralG);
reelG.style.opacity = 0;
reelG.style.transition = 'opacity .5s ease';
reelG.style.visibility = 'hidden';
const cells = [];
let li = -1, bi = 0;               // nothing is selected until the user clicks a line
let ct = 0, cp = 0, refillAt = 0, lastIn = 0;
const fanSpan = () => LINES[Math.max(li, 0)].span;
const fanStart = () => LINES[Math.max(li, 0)].a0;
const cellDeg = () => fanSpan() / cellsOf(Math.max(li, 0));
function paintReel() {
  if (li < 0) return;
  const n = cellsOf(li), MAXC = Math.max(...VARS.map(v => v.length));
  for (let k = 0; k < MAXC; k++) {
    if (k >= n) {   // this line has fewer segments: hide the unused cells
      const c = cells[k];
      if (!c) continue;
      c.ov.style.pointerEvents = 'none';
      c.ov.style.opacity = 0;
      c._s = 'off';
      continue;
    }
    if (!cells[k]) {
      const ov = el('path', { class: 'cell' }, reelG);
      const pour = el('path', { class: 'pourc', style: 'opacity:0' }, reelG);   // angular wipe: fills exactly along the line contour
      ov.addEventListener('pointerdown', e => { e.stopPropagation(); pressCell(k, e); });
      cells[k] = { ov, pour, _s: '' };
    }
    const c = cells[k];
    updateCellGeom(k);
    c.ov.style.pointerEvents = 'all';   // transparent blocks must still catch holds
    c._s = '';   // geometry changed: force a repaint pass
  }
  fillCells();
}
/* a segment swells slightly while being held / while latched; KICK is the
   visual haptic (iOS Safari has no web vibration): a quick extra swell right
   as the latch lands, then the segment settles back to its grown state */
const GROWN = [0, 0, 0], GROWT = [0, 0, 0], KICK = [0, 0, 0];
function updateCellGeom(k) {
  const c = cells[k];
  if (!c || li < 0 || k >= cellsOf(li)) return;
  const [r0, r1] = LINES[li].r, a0 = fanStart(), st = cellDeg(), gap = clamp(st * .14, 1.4, 3);
  const g = GROWN[k];
  const A0 = a0 + k * st + gap / 2 - st * .05 * g, A1 = a0 + (k + 1) * st - gap / 2 + st * .05 * g;
  const r0g = r0 + .3 * g, r1g = r1 + 2.6 * g;   // the swell pushes the segment outward, above the others
  c.ov.setAttribute('d', arcBand(r1g, r0g, A0, A1));
}
/* the current segment is NOT filled — selection shows only as a gentle outward
   swell; cells light up just briefly right after the split. a latched segment
   keeps its colour fill; while the pour expands, the solid fill waits underneath
   and snaps in exactly at the end. DOM writes happen only on real state changes. */
const LATCOL = {
  'u': ['#0b0b0b', 'none'], 'i': ['#f5f5f5', 'none'],
  'u+i': ['#8a8a8a', 'none'], 'fx': ['var(--seg)', 'none']
};
function fillCells() {
  if (li < 0) return;
  const n = cellsOf(li);
  const now = performance.now();
  cells.forEach((c, k) => {
    if (k >= n) return;   // hidden cells are managed in paintReel
    const state = now < refillAt + k * 90 + 260 ? 'w' : 'h';
    const latV = latched[li] === k ? VARS[li][k] : (li === 9 && fxOn(k) ? 'fx' : null);
    if (c._s === state && c._lat === latV && pourCell !== k) return;   // nothing changed: skip DOM writes
    c._s = state; c._lat = latV;
    if (latV) {
      c.ov.style.fill = LATCOL[latV][0];
      c.ov.style.stroke = 'none';
      c.ov.style.strokeWidth = 0;
      c.ov.style.opacity = pourCell === k ? 0 : 1;
    } else if (state === 'w') {
      c.ov.style.fill = 'var(--seg)';
      c.ov.style.stroke = 'none';
      c.ov.style.strokeWidth = 0;
      c.ov.style.opacity = 1;
    } else {   // transparent block with a faint outline
      c.ov.style.fill = 'none';
      c.ov.style.stroke = 'var(--dim)';
      c.ov.style.strokeWidth = 1;
      c.ov.style.opacity = .9;
    }
  });
}
/* the clicked line is hidden (its place is taken by the segments);
   in info mode the other lines dim to black; nothing selected => all imprints shown */
function styleAll() {
  lines.forEach((d, i) => {
    const isSel = li === d.i;
    d.sg.style.opacity = isSel ? 0 : (infoMode ? d.o * .16 : d.o);
    /* the open line's invisible hit band must not eat clicks meant for the
       segment hole — while open, only the segments are interactive */
    d.p.style.pointerEvents = isSel ? 'none' : 'all';
  });
  reelG.style.visibility = li < 0 ? 'hidden' : 'visible';
  reelG.style.opacity = li < 0 ? 0 : 1;
  /* pointer-events:all in SVG pierces visibility:hidden — kill the hit areas
     of the closed line explicitly or they keep eating clicks */
  if (li < 0) cells.forEach(c => { if (c) c.ov.style.pointerEvents = 'none'; });
  /* the red dot: no outline; while latched it takes the variation's colour */
  const lat = li >= 0 && (li === 9 ? fx.echo || fx.filter : latched[li] >= 0);
  if (!rink || rink.mode !== 'out') cdot.setAttribute('r', lat ? 7 : 4.5);
  cdot.style.stroke = 'none';
  cdot.style.strokeWidth = 0;
  const tone = li >= 0 && li < 9 && latched[li] >= 0 ? VARS[li][latched[li]] : (li < 0 ? fullTone : null);
  cdot.style.fill = tone ? LATCOL[tone][0] : 'var(--red)';
}

/* ---------- stem info / description ----------
   before any line is chosen the block introduces the project itself;
   picking a line swaps in that stem's card */
const PROJECT_META = ['D-U&I-LIS', 'kendrick lamar · u / i', '10 линий · 17 стемов', 'синтезатор',
  'спираль из десяти линий — десять партий двух песен кендрика ламар «u» и «i». нажмите линию, и она разобьётся на вариации; зажмите сегмент — точка введёт его в микс. буквы u и i в углу собирают песни целиком.'];
const mName = $('#mName'), mCity = $('#mCity'), mAddr = $('#mAddr'), mBuilt = $('#mBuilt'), meta = $('#meta'), desc = $('#desc');
function applyMeta() {
  const b = li < 0 ? PROJECT_META : STEMMETA[li];
  mName.textContent = b[0]; mCity.textContent = b[1]; mAddr.textContent = b[2]; mBuilt.textContent = b[3];
  desc.textContent = b[4];
}
applyMeta();

/* ---------- line select / deselect: the spiral turns, the line splits ----------
   timeouts are guarded so rapid switching never queues overlapping swaps
   (that was the flicker: the meta block re-appearing out of turn) */
let rotTarget = 0, rot = 0;
let metaT = 0, transT = 0;
function swapMeta() {
  clearTimeout(metaT);
  meta.style.opacity = 0;
  desc.style.opacity = 0;
  metaT = setTimeout(() => { applyMeta(); meta.style.opacity = ''; desc.style.opacity = ''; }, 220);
}
function setLine(nl, dir) {
  li = mod(nl, LINES.length);
  bi = LINES[li].bld;
  ct = cp = dir < 0 ? cellsOf(li) - 1 : 0;
  GROWN.fill(0); GROWT.fill(0);
  refillAt = performance.now();
  /* the spiral turns persistently to this building's rotation offset (shortest way) */
  rotTarget = ROT[bi] + Math.round((rotTarget - ROT[bi]) / 360) * 360;
  /* the dot and the selector line disappear while the line is splitting */
  clearTimeout(transT);
  document.body.classList.add('trans');
  transT = setTimeout(() => document.body.classList.remove('trans'), 700);
  swapMeta();
  paintReel();
  styleAll();
}
/* step along the spiral line by line: from the centre to the edges and back */
const stepLine = (dir) => setLine(li < 0 ? (dir > 0 ? 0 : LINES.length - 1) : li + dir, dir);

/* ---------- theme ---------- */
const root = document.documentElement;
try { const t = localStorage.getItem('theme'); if (t) root.dataset.theme = t; } catch (e) {}
function flipTheme() {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  segHexCache = '';
  try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
}
$('#moth').addEventListener('click', flipTheme);
$('#moth').addEventListener('keydown', e => (e.key === 'Enter' || e.key === ' ') && flipTheme());

/* ---------- info mode: spiral dims except the selected line ---------- */
function toggleInfo() {
  document.body.classList.toggle('info-mode');
  infoMode = document.body.classList.contains('info-mode');
  styleAll();
}
$('#info').addEventListener('click', toggleInfo);
$('#info').addEventListener('keydown', e => (e.key === 'Enter' || e.key === ' ') && toggleInfo());

/* ---------- layout ----------
   on desktop the spiral opens BIG (cropped by the screen edges, centre at
   screen middle, the letter squares in the right region) and never shrinks
   afterwards */
const stage = $('#stage'), hint = $('#hint');
let vw = 0, vh = 0, vs = .5, vcx = 0, vcy = 0, zoneH = 0;
function fit() {
  const w = innerWidth, h = innerHeight;
  vw = w; vh = h;
  const mobile = w <= 768;                     // the phone layout (spec: width up to 768 px)
  const portrait = w < h;
  vs = Math.min(w, h) / (portrait ? 1258 : 424);   // desktop: fixed big scale like the reference
  const ui = portrait ? vs : Math.min(vs, .9);      // UI scale stays readable
  const fs = clamp(16.5 * ui, 9, 13);
  const bar = $('.bar'), letters = $('#letters');
  const boxU = $('#boxU'), boxI = $('#boxI');
  meta.style.fontSize = fs + 'px';
  meta.querySelectorAll('.r').forEach(r => r.style.marginLeft = 85 * ui + 'px');
  desc.style.fontSize = fs + 'px';
  desc.style.textIndent = 106 * ui + 'px';
  bar.style.left = '12px';
  bar.style.fontSize = mobile ? '9px' : '';
  bar.querySelector('.tag').style.display = mobile ? 'none' : '';   // the long tagline would overflow a phone's bottom bar
  if (mobile) {
    /* fixed UI layer over the circle: text block top-left, then the circle;
       at the very bottom a strip of two adjacent letter squares (u | i),
       the logo bar sits just above the strip; safe areas honoured */
    meta.style.left = '18px';
    meta.style.top = 'calc(18px + env(safe-area-inset-top))';
    meta.style.bottom = 'auto';
    desc.style.left = '18px';
    desc.style.width = meta.offsetWidth + 'px';   // the description wraps exactly at the meta block's edge
    desc.style.bottom = 'auto';
    bar.style.top = 'auto';
    const barH = bar.offsetHeight || 46;
    const barW = bar.offsetWidth || 193;
    const S = Math.min((vw - 12 - barW) / 2, vh * .16, 132);   // letter square side, right of the bar
    /* the bar hangs from the letters' top edge: tops of инфо and the squares align */
    bar.style.bottom = `calc(${Math.max(S - barH, 8)}px + env(safe-area-inset-bottom))`;
    const lu = clamp(S * .62, 46, 96);            // glyph height inside its square
    const zoneTop = 18 + meta.offsetHeight + 14;
    const zoneBot = h - S - 12;
    zoneH = Math.max(180, zoneBot - zoneTop);     // short screens: the circle just starts smaller
    vcx = w / 2;                                  // centred horizontally
    vcy = (zoneTop + zoneBot) / 2;                // and vertically inside the free zone
    desc.style.top = (18 + meta.offsetHeight + 10) + 'px';
    /* two letter squares at the bottom right, right of the инфо bar, sharing
       one side; the container ignores gestures — only glyphs tap */
    letters.style.top = 'auto';
    letters.style.left = 'auto';
    letters.style.right = '0';
    letters.style.bottom = '0';
    letters.style.width = (2 * S) + 'px';
    letters.style.height = `calc(${S}px + env(safe-area-inset-bottom))`;
    letters.style.flexDirection = 'row';
    letters.style.justifyContent = '';
    letters.style.alignItems = 'stretch';
    letters.style.paddingBottom = 'env(safe-area-inset-bottom)';
    letters.style.borderTop = '1px solid var(--dim)';
    letters.style.borderLeft = '1px solid var(--dim)';
    letters.style.borderRight = 'none';
    letters.style.setProperty('--lu', lu + 'px');
    letters.style.setProperty('--li', lu + 'px');
    boxU.style.flex = '1'; boxI.style.flex = '1';
    boxU.style.width = ''; boxU.style.height = '';
    boxI.style.width = ''; boxI.style.height = '';
    boxU.style.borderRight = '1px solid var(--dim)';   // the one shared side
    boxU.style.borderBottom = 'none';
    hint.style.left = (vcx - 519 * ui) + 'px';
    hint.style.top = (vcy - 242 * ui) + 'px';
  } else {
    /* desktop: meta mid-left, bar top; the letters live in the region right of
       the circle — two stacked squares split exactly on the horizontal hairline
       (the screen halves), each letter centred in its half; no top edges drawn */
    zoneH = 0;
    vcx = w / 2 + 9 * vs;
    vcy = h * .5;
    meta.style.left = Math.max(16, w * .09) + 'px';
    meta.style.top = (h * .52) + 'px';
    meta.style.bottom = 'auto';
    desc.style.left = Math.max(16, w * .09) + 'px';
    desc.style.top = (h * .52 + 110 * ui) + 'px';
    desc.style.width = Math.min(312 * ui, w - 40) + 'px';
    desc.style.bottom = 'auto';
    bar.style.top = '12px';
    bar.style.bottom = 'auto';
    const S = Math.min(vcy, vw - vcx - 10);       // square side: screen halves are vcy tall
    const cX = (vcx + vw) / 2;                    // centre of the region right of the circle
    letters.style.top = '0';
    letters.style.bottom = '0';
    letters.style.height = '';
    letters.style.left = (cX - S / 2) + 'px';
    letters.style.right = 'auto';
    letters.style.width = S + 'px';
    letters.style.flexDirection = 'column';
    letters.style.justifyContent = '';
    letters.style.alignItems = 'stretch';
    letters.style.paddingBottom = '';
    letters.style.borderTop = 'none';
    letters.style.borderLeft = '1px solid var(--dim)';
    letters.style.borderRight = '1px solid var(--dim)';
    letters.style.removeProperty('--lu');
    letters.style.removeProperty('--li');
    boxU.style.width = '100%'; boxU.style.height = '';
    boxI.style.width = '100%'; boxI.style.height = '';
    boxU.style.flex = '1'; boxI.style.flex = '1';
    boxU.style.borderRight = 'none';
    boxU.style.borderBottom = '1px solid var(--dim)';   // the shared side on the hairline
    hint.style.left = (w * .105) + 'px';
    hint.style.top = (h * .224) + 'px';
  }
  stage.setAttribute('viewBox', `${-vcx / vs} ${-vcy / vs} ${w / vs} ${h / vs}`);
}
addEventListener('resize', fit);
fit();

/* ---------- selector line + centre dot ---------- */
const axis = $('#axis'), cdot = $('#cdot'), vign = $('#vign'), axisLine = axis.querySelector('line');
const partsG = el('g', {}, $('#scene'));   // balls flying into the fragments during the full-composition pour
let fullTone = null, fullAnim = null;      // 'u' | 'i' tint for the axis + centre dot, and the pour animation state
let lineA = LINES[0].a0 + cellDeg() / 2, lineGoal = lineA;
function aimLine(a) {
  lineGoal = a + 90;                                     // line is drawn vertical
  lineGoal += Math.round((lineA - lineGoal) / 180) * 180; // bidirectional: shortest mod 180°
}

/* ---------- press a line: click splits it; clicking again closes it back ---------- */
function press(d, ev) {
  markInput();
  Synth.audio();                 // the first gesture unlocks the sound and the autopilot
  clearTone();
  vib(6);                        // a tap as the line opens / closes
  if (d.i === li) {                        // deselect: the imprint returns, segments hide
    li = -1;
    swapMeta();                            // back to the project card
    styleAll();
  } else {
    setLine(d.i, d.i > li ? 1 : -1);
  }
}
/* ---------- latch: HOLD a segment to pin it into the mix ----------
   the red dot glides to the held segment and the fragment fills with the
   variation's colour from the dot outward. a short click on the current
   segment still closes the line. */
const latched = VARS.map(() => -1);   // active variation per stem line (-1 = muted)
const fx = { echo: false, filter: false, auto: true };   // the effects line: independent toggles
syncLabels();
const fxOn = k => (k === 0 && fx.echo) || (k === 1 && fx.filter) || (k === 2 && fx.auto);
let cellDown = null;                   // { k } — the held segment
const LATCH_MS = 950;                  // hold time = dot travel time to the segment centre
let autoEnabled = true;
/* ---------- the dot flow: while a segment is held it swells slightly and the
   red dot glides from the centre toward it; on arrival the segment latches ---------- */
let dotAnim = null, dotXY = [0, 0], lastDotXY = '';
let vignA = 0, vignT = 0, vignIn = 40, vignXY = [0, 0], vignXYT = [0, 0], vignCol = '#000000', lastVign = '', vignWrote = 0;   // edge vignette closing toward the held segment
function vignTone(hex) {   // visibility scales with the tint's lightness: pale veils need more alpha
  const n = parseInt(hex.slice(1), 16);
  const L = (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return 1 + Math.max(0, L - .45) * 1.15;
}
let segHexCache = '';
function segHex() {   // resolved theme colour for fx segments
  if (!segHexCache) segHexCache = getComputedStyle(document.documentElement).getPropertyValue('--seg').trim();
  return segHexCache;
}
function cellTargetPos(k) {            // live centre of cell k in scene coordinates
  if (li < 0) return [0, 0];
  const rs = rot + drift;
  const [r0, r1] = LINES[li].r;
  const a = fanStart() + (k + .5) * cellDeg() + rs;
  return pt((r0 + r1) / 2, a);
}
let rink = null, pourCell = -1;      // pour = the fragment fills from the dot outward; out = dot shrinks after unlatch
function setRink(r) {   // never leave a half-finished pour circle behind
  if (rink && rink.mode === 'pour') { rink.pc.style.opacity = 0; pourCell = -1; if (li >= 0) fillCells(); }
  rink = r;
}
function latch(i, k) {
  latched[i] = k; applyVoice(i); updateMark(i);
  if (li === i && i !== 9 && cells[k]) {   // the segment fills angularly from the dot's position outward
    const [r0, r1] = LINES[i].r, st = cellDeg(), gap = clamp(st * .14, 1.4, 3);
    const aMid = fanStart() + (k + .5) * st;
    const pc = cells[k].pour;
    pc.setAttribute('d', arcBand(r1, r0, aMid, aMid + .01));   // a sliver under the dot
    pc.style.fill = LATCOL[VARS[i][k]][0];
    pc.style.opacity = 1;
    pourCell = k;
    KICK[k] = performance.now();   // visual haptic: the segment thumps as it latches
    setRink({ mode: 'pour', t0: performance.now(), dur: 640, pc, k, r0, r1, aMid, half: (st - gap) / 2, st });
  }
  if (li === i) fillCells();
  styleAll(); syncLabels();
}
function unlatch(i) {
  latched[i] = -1; applyVoice(i); updateMark(i); if (li === i) fillCells();
  if (li === i) setRink({ mode: 'out', t0: performance.now(), dur: 320 });
  styleAll(); syncLabels();
}
function toggleFx(k) {
  const key = ['echo', 'filter', 'auto'][k];
  fx[key] = !fx[key];
  applyFx();
  updateMark(9);
  if (li === 9) fillCells();
  styleAll();
}
/* ---------- adaptive mixing: every layer fades at its own musical pace ----------
   the site reads the live composition — how many layers are playing and what role
   the changing layer has — and shapes each transition: its length and softness.
   rhythm foundation (drums/bass) moves slowest so the groove never breaks;
   sparse instruments (piano) may speak quickly; pads (winds) breathe longest.
   the denser the mix, the gentler every move. */
const ROLE = {
  drums: [2.2, 3.4], bass: [2.6, 3.8], perc: [1.8, 2.8],
  keys: [2.4, 3.2], piano: [1.4, 2.2], gtr: [2.0, 2.8],
  winds: [3.0, 4.2], vox: [2.2, 3.4], other: [2.6, 3.6]
};
function mixDur(key, entering) {
  const role = ROLE[key.slice(2)] || [2, 3];
  let act = 0;
  for (const k in Synth.stems) if (Synth.level(k) > .05) act++;
  const d = (entering ? role[0] : role[1]) * (1 + act / 18 * .6);   // a dense mix asks for gentler moves
  return clamp(d * (fullAnim ? 1.35 : 1), 1.2, 6.5);                // a song switch is the grandest transition of all
}
/* ---------- the smart mix engineer ----------
   continuously reads the live composition and rides a separate slow gain per
   layer: background textures yield as the mix gets dense, the voice always
   sits in front — any combination of layers stays clear and cool */
/* light mode on phones: identical behaviour, looser scheduling for the heavy
   background rides so the audio thread and the renderer never starve.
   (LIGHT is declared globally in synth.js, which loads first) */
let mixTickAt = 0;
function smartBalance(now) {
  if (!Synth.ctx || now - mixTickAt < (LIGHT ? 1400 : 800)) return;
  mixTickAt = now;
  let act = 0, voxOn = false;
  for (const k of ALL_STEMS) {
    const l = Synth.level(k);
    if (l > .08) { act++; if (k.endsWith('vox')) voxOn = true; }
  }
  const over = Math.max(0, act - 5);
  for (const k of ALL_STEMS) {
    const role = k.slice(2);
    let d = 1;
    if (role === 'other' || role === 'winds') d -= Math.min(.16, over * .03);   // the background yields first
    else if (role === 'perc' || role === 'gtr') d -= Math.min(.09, over * .018);
    if (voxOn && (role === 'other' || role === 'winds' || role === 'gtr' || role === 'keys')) d -= .08;   // the voice in front
    Synth.duck(k, clamp(d, .7, 1));   // accents always stay audible
  }
}
/* ---------- the sidechain pump ----------
   the kick drum of each song is analysed live (low-band energy) and breathes
   through the bass and the background layers of the same song — the club-mix
   pump. the voice and the rhythm section stay untouched */
const PUMPROLE = { bass: 1, winds: .7, other: .7, keys: .45, gtr: .45 };
let pumpAt = 0, pumpBuf = null;
function pumpTick(now) {
  if (!Synth.ctx || !Synth.drumAn || now - pumpAt < (LIGHT ? 110 : 45)) return;
  pumpAt = now;
  for (const song of ['u', 'i']) {
    const an = Synth.drumAn[song];
    let v = 1;
    if (an && Synth.level(song + '-drums') > .05) {
      pumpBuf = pumpBuf || new Uint8Array(an.frequencyBinCount);
      an.getByteFrequencyData(pumpBuf);
      let e = 0;
      for (let i = 0; i < 5; i++) e += pumpBuf[i];   // the kick lives in the first bins
      e /= 5 * 255;
      v = 1 - clamp(e * .55, 0, .34);
    }
    for (const role in PUMPROLE) Synth.pumpTo(song + '-' + role, 1 - (1 - v) * PUMPROLE[role]);
  }
}
function applyVoice(i) {
  const v = latched[i] < 0 ? null : VARS[i][latched[i]];
  let uG = 0, iG = 0;
  if (v === 'u') uG = 1; else if (v === 'i') iG = 1; else if (v === 'u+i') { uG = .65; iG = .65; }
  const ku = 'u-' + STEMKEY[i], ki = 'i-' + STEMKEY[i];
  Synth.voice(ku, uG, mixDur(ku, uG > Synth.level(ku)));
  if (STEMKEY[i] !== 'piano') Synth.voice(ki, iG, mixDur(ki, iG > Synth.level(ki)));
}
/* quiet teaser of the held segment: starts barely audible and swells while the dot travels.
   throttled so the gain ramps stay smooth (no zipper noise from per-frame re-scheduling) */
let previewLvl = -1, previewAt = 0;
function previewVoice(i, v, lvl) {
  const now = performance.now();
  if (Math.abs(lvl - previewLvl) < .04 && now - previewAt < 140) return;
  previewLvl = lvl; previewAt = now;
  let uG = 0, iG = 0;
  if (v === 'u') uG = lvl; else if (v === 'i') iG = lvl; else if (v === 'u+i') { uG = .65 * lvl; iG = .65 * lvl; }
  Synth.voice('u-' + STEMKEY[i], uG, .18);
  if (STEMKEY[i] !== 'piano') Synth.voice('i-' + STEMKEY[i], iG, .18);
}
function applyFx() {
  Synth.echo(fx.echo);
  Synth.sweep(fx.filter);
  autoEnabled = fx.auto;
}
/* ---------- full composition: the u / i letters ----------
   clicking a letter pours the whole mix into that song: the axis line and the
   centre dot take its colour, balls fly from the dot into every fragment and
   latch it on arrival; a vignette in the song's colour swells around the dot
   and softly releases at the end. */
const balls = [];
/* DJ-style song switch: the channels swap one by one in a musical order —
   textures and harmony first, voice late, drums and bass last (the bassline
   changes only at the very end, like a proper mix transition) */
const MIXORDER = [8, 6, 3, 4, 2, 5, 7, 0, 1];
function spawnBalls(v) {
  balls.forEach(B => B.el.remove()); balls.length = 0;
  const from = dotXY.slice();
  MIXORDER.forEach((i, pos) => {
    const ki = v === 'u' ? 0 : (STEMKEY[i] === 'piano' ? -1 : VARS[i].indexOf('i'));
    if (ki < 0) return;   // piano exists only in «u»
    for (let b = 0; b < 3; b++) {
      const c = el('circle', { r: 5.5, class: 'ball' }, partsG);
      c.style.fill = LATCOL[v][0];
      c.style.opacity = 0;
      balls.push({ el: c, i, ki, from, delay: pos * 400 + b * 120, dur: 1100, done: false });
    }
  });
}
function fullMode(v) {
  markInput();
  Synth.audio();
  vib(15);                           // the whole-song pour begins
  if (fullTone === v) {   // second press: the balls collect the colour like a sponge and fly home
    fullAnim = { t0: performance.now(), dur: 1, v, mode: 'collect' };
    spawnBalls(v);
    fullAnim.dur = Math.max(...balls.map(B => B.delay + B.dur));
    if (!fx.filter) Synth.transitionFx(Math.max(4, fullAnim.dur / 1000));   // the same sweep on the way back
    fullTone = null;
    axisLine.style.stroke = 'var(--red)';   // the line smoothly returns to red
    styleAll();
    return;
  }
  fullTone = v;
  axisLine.style.stroke = LATCOL[v][0];     // the red line smoothly takes the song's colour
  fx.auto = false; applyFx(); updateMark(9); // the self-playing entity stops: the chosen song plays fully
  Synth.restart(v);                          // the chosen composition plays from the very beginning
  /* instant answer: the chosen song breathes in quietly right away — each
     channel then speaks up in full as its ball lands */
  STEMKEY.forEach(key => {
    if (key === 'piano' && v === 'i') return;
    Synth.voice(v + '-' + key, .32, 1.4);
  });
  fullAnim = { t0: performance.now(), dur: 1, v, mode: 'pour' };
  spawnBalls(v);
  fullAnim.dur = Math.max(...balls.map(B => B.delay + B.dur));
  if (!fx.filter) Synth.transitionFx(Math.max(4, fullAnim.dur / 1000));   // DJ-style filter dip while the channels swap
  if (v === 'i' && latched[4] >= 0) unlatch(4);   // the piano exists only in «u»
  styleAll();
}
const bindLetter = (id, v) => {
  const im = $('#' + id);
  im.addEventListener('click', e => { e.stopPropagation(); fullMode(v); });
  im.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fullMode(v); } });
};
bindLetter('letU', 'u'); bindLetter('letI', 'i');

/* ---------- pause: the «&» between the letters freezes the whole site ----------
   audio suspends sample-accurately (buffer path) and every playing streaming
   element pauses (phone path); all animations, the autopilot, the drifting
   rings and any in-flight pours freeze; the next press resumes exactly where
   everything stopped — in-flight timers are shifted by the paused time */
let paused = false, pauseStart = 0;
function togglePause() {
  paused = !paused;
  markInput();
  vib(10);
  document.body.classList.toggle('paused', paused);
  if (paused) {
    pauseStart = performance.now();
    if (Synth.ctx) Synth.ctx.suspend();
    for (const k in Synth.stems) {
      const s = Synth.stems[k];
      if (s.el && !s.el.paused) { s._wasPlaying = true; s.el.pause(); }
    }
  } else {
    const d = performance.now() - pauseStart;
    if (Synth.ctx) Synth.ctx.resume();
    for (const k in Synth.stems) {
      const s = Synth.stems[k];
      if (s.el && s._wasPlaying) { s._wasPlaying = false; if (s.gain.gain.value > .01) s.el.play().catch(() => {}); }
    }
    /* shift every absolute-time animation so nothing jumps after the freeze */
    if (autoStart >= 0) autoStart += d;
    if (fullAnim) fullAnim.t0 += d;
    if (dotAnim) dotAnim.t0 += d;
    if (rink) rink.t0 += d;
    refillAt += d; lastIn += d; lastInput += d; randAt += d;
    for (let k = 0; k < 3; k++) if (KICK[k]) KICK[k] += d;
    gelSegs.forEach(s => { s.next += d; });
  }
}
{
  const amp = $('#amp');
  amp.addEventListener('click', e => { e.stopPropagation(); togglePause(); });
  amp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePause(); } });
}
/* manual interaction resets the composition tint back to the red default */
function clearTone() {
  if (!fullTone) return;
  fullTone = null;
  axisLine.style.stroke = 'var(--red)';
  styleAll();
}
function updateMark(i) {
  const [r0, r1] = LINES[i].r, a0 = LINES[i].a0, st = LINES[i].span / cellsOf(i), gap = clamp(st * .14, 1.4, 3);
  marks[i].forEach((m, k) => {
    const v = i === 9 ? (fxOn(k) ? 'fx' : null) : (latched[i] === k ? VARS[i][k] : null);
    const on = v !== null;
    /* exact same band geometry as the open segments: same radii, same gaps, no offsets */
    if (on && !m.getAttribute('d'))
      m.setAttribute('d', arcBand(r1, r0, a0 + k * st + gap / 2, a0 + (k + 1) * st - gap / 2));
    if (on) {
      const [f, s] = LATCOL[v];
      m.style.fill = f;
      m.style.stroke = s;
      m.style.strokeWidth = 0;
    }
    m.style.opacity = on ? .9 : 0;
  });
}
function pressCell(k, ev) {
  if (li < 0) return;   // stale invisible cells must never arm anything
  markInput();
  Synth.audio();
  clearTone();
  cellDown = { k };
  vib(4);                        // the hold begins
  /* hold arms the latch: the segment swells, the dot starts gliding toward it */
  dotAnim = { mode: latched[li] === k || (li === 9 && fxOn(k)) ? 'back' : 'to', k, t0: performance.now(), from: dotXY.slice() };
  GROWT[k] = 1;
  if (k !== mod(Math.round(cp), cellsOf(li))) { ct = k; lastIn = performance.now(); }
}
function finishArm(k) {                // the dot arrived: latch / toggle
  vib(12);
  if (li === 9) {
    toggleFx(k);
    /* switching an effect ON pours the segment in the theme colour, exactly
       like any other line; switching it off just releases it */
    if (fxOn(k)) {
      const [r0, r1] = LINES[9].r, st = cellDeg(), gap = clamp(st * .14, 1.4, 3);
      const aMid = fanStart() + (k + .5) * st;
      const pc = cells[k].pour;
      pc.setAttribute('d', arcBand(r1, r0, aMid, aMid + .01));
      pc.style.fill = 'var(--seg)';
      pc.style.opacity = 1;
      pourCell = k;
      KICK[k] = performance.now();
      setRink({ mode: 'pour', t0: performance.now(), dur: 640, pc, k, r0, r1, aMid, half: (st - gap) / 2, st });
    }
    dotAnim = { mode: 'cancel', k, t0: performance.now(), from: dotXY.slice() };
    return;
  }
  latch(li, k);
}
function disarm(k) {                   // the dot returned: unlatch
  vib(8);
  GROWT[k] = 0;
  if (li === 9) { toggleFx(k); return; }
  unlatch(li);
}
function release() {
  const cd = cellDown;
  cellDown = null;
  if (cd && dotAnim && dotAnim.mode !== 'cancel') {
    /* released before arrival: cancel the arm, the dot glides back to the centre */
    if (cd.k === mod(Math.round(cp), cellsOf(li)) && latched[li] < 0 && !(li === 9 && fxOn(cd.k))) {
      dotAnim = null;
      li = -1;                         // short click on the white cell = close the line
      GROWT[cd.k] = 0;
      styleAll();
    } else {
      dotAnim = { mode: 'cancel', k: cd.k, t0: performance.now(), from: dotXY.slice() };
      GROWT[cd.k] = 0;
      if (li >= 0 && li < 9 && Synth.ctx) applyVoice(li);   // preview fades back to the latched voice
    }
  }
}
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
addEventListener('blur', release);

/* ---------- the self-playing entity ----------
   it performs a composition shaped like the user's musical statement:
   intro → middle → climax (with controlled random) → bridge back → ending →
   loop. any user input makes it yield; it eases back in after the pause. */
const SCORE = [
  { t: 0,   sec: 'intro',  stems: { 'u-piano': .7, 'u-keys': .5 } },
  { t: 22,  sec: 'middle', stems: { 'u-bass': .8, 'u-drums': .85, 'i-perc': .4, 'u-keys': .35 } },
  { t: 58,  sec: 'climax', stems: { 'u-drums': 1, 'u-bass': .9, 'i-gtr': .7, 'i-vox': .5, 'u-perc': .45, 'i-winds': .55 }, rand: true },
  { t: 96,  sec: 'bridge', stems: { 'i-keys': .55, 'u-winds': .4 } },
  { t: 118, sec: 'ending', stems: { 'u-piano': .5 } },
  { t: 140, sec: 'loop' }
];
const RAND_POOL = ['u-winds', 'i-winds', 'u-gtr', 'i-gtr', 'u-vox', 'i-other'];
const ALL_STEMS = Object.keys(STEM_FILES);
let autoStart = -1, autoSec = -1, randAt = 0;
function autoplay(now) {
  if (!autoEnabled || !Synth.ctx) return;
  if (now - lastInput < 12000) return;   // the user is playing — the entity yields
  if (autoStart < 0) autoStart = now;
  const t = (now - autoStart) / 1000;
  let si = 0;
  while (si < SCORE.length - 1 && SCORE[si + 1].t <= t) si++;
  if (SCORE[si].sec === 'loop') { autoStart = now; autoSec = -1; return; }   // loop back to the intro
  if (si !== autoSec) {
    autoSec = si;
    const s = SCORE[si];
    ALL_STEMS.forEach(k => Synth.voice(k, s.stems[k] || 0, mixDur(k, (s.stems[k] || 0) > Synth.level(k))));   // each layer morphs at its own adaptive pace
    setTimeout(() => { if (performance.now() - lastInput >= 12000) syncLatches(); }, 4700);   // latch outlines follow the score, but never stomp a user's latch
  }
  if (SCORE[si].rand && now > randAt) {   // climax: gentle random extra voices, eased in
    randAt = now + 8000;
    RAND_POOL.forEach(k => { const l = Math.random() < .5 ? 0 : .2 + Math.random() * .5; Synth.voice(k, l, mixDur(k, l > Synth.level(k))); });
    setTimeout(() => { if (performance.now() - lastInput >= 12000) syncLatches(); }, 3200);
  }
}
function syncLatches() {
  let ch = false;
  STEMKEY.forEach((key, i) => {
    const uG = Synth.level('u-' + key), iG = key === 'piano' ? 0 : Synth.level('i-' + key);
    let v = -1;
    if (uG > .07 && iG > .07) v = VARS[i].indexOf('u+i');
    else if (uG > .07) v = 0;
    else if (iG > .07) v = VARS[i].indexOf('i');
    if (latched[i] !== v) { latched[i] = v; updateMark(i); if (li === i) fillCells(); ch = true; }
  });
  if (ch) syncLabels();
}

/* ---------- input: flip segments (wheel / swipe), zoom (pinch, ctrl+wheel, double tap, +/-) ---------- */
/* smallest zoom: on the phone the circle fills the width of the free zone and
   its rim slightly crosses the screen edges (the initial frame = the minimum);
   on the desktop the rim touches / slightly crosses the screen edge (as always) */
const zMin = () => vw <= 768
  ? Math.min(vw * .56, zoneH * .52) / (OUTER[2] * vs)   // phone: circle ~112% of the width, sides slightly cropped
  : (Math.min(vw, vh) / 2 * 1.1831) / (OUTER[2] * vs);
const clampZ = v => clamp(v, zMin(), 3.6);
let ty = null, userZ = zMin(), z = userZ, pd = 0, lastTap = 0, moved = false;   // every screen opens with the circle touching its edge
function scrub(d) { if (li < 0) return; ct += d * 3.5; lastIn = performance.now(); markInput(); }
addEventListener('pointerdown', () => Synth.audio());   // any gesture unlocks the sound and the autopilot
addEventListener('wheel', e => {
  if (e.ctrlKey || e.metaKey) { e.preventDefault(); userZ = clampZ(userZ * Math.exp(-clamp(e.deltaY, -50, 50) * .01)); markInput(); return; }
  scrub(clamp(e.deltaY, -300, 300) * .0028);
}, { passive: false });
addEventListener('touchstart', e => {
  markInput();
  moved = false;
  if (e.touches.length === 2) { ty = null; pd = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }
  else ty = e.target.closest('.sec,.cell,#moth,#letters') ? null : e.touches[0].clientY;
}, { passive: true });
addEventListener('touchmove', e => {
  moved = true;
  if (e.touches.length === 2) {
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    if (pd) userZ = clampZ(userZ * d / pd); pd = d; return;
  }
  const t = e.touches[0], y = t.clientY;
  if (ty !== null) { scrub(clamp(ty - y, -40, 40) * .0045); ty = y; }
}, { passive: true });
addEventListener('touchend', e => {
  if (!moved && !e.target.closest('.sec,.cell,#moth,#info,#letters')) {
    const n = performance.now();
    if (n - lastTap < 300) userZ = userZ > zMin() * 1.15 ? zMin() : 1.8;
    lastTap = n;
  }
  pd = 0; ty = null;
}, { passive: true });
stage.addEventListener('dblclick', e => { if (!e.target.closest('.sec,.cell,#moth')) userZ = userZ > zMin() * 1.15 ? zMin() : 1.8; });
/* mouse drag: vertical drag flips segments */
let mdrag = null;
stage.addEventListener('mousedown', e => {
  if (e.target.closest('.sec,.cell,#moth')) return;
  mdrag = { y: e.clientY };
});
addEventListener('mousemove', e => {
  if (!mdrag) return;
  scrub(clamp(mdrag.y - e.clientY, -40, 40) * .0045);
  mdrag.y = e.clientY;
});
addEventListener('mouseup', () => { mdrag = null; });
addEventListener('keydown', e => {
  markInput();
  if (e.key === 'ArrowRight' && li >= 0) { ct += 1; lastIn = performance.now(); }
  if (e.key === 'ArrowLeft' && li >= 0) { ct -= 1; lastIn = performance.now(); }
  if (e.key === 'ArrowDown') stepLine(1);
  if (e.key === 'ArrowUp') stepLine(-1);
  if (e.key === '+' || e.key === '=') userZ = clampZ(userZ * 1.2);
  if (e.key === '-') userZ = clampZ(userZ / 1.2);
});
/* a resize may change the fit-zoom floor (portrait <-> landscape, window snapping):
   never leave the current zoom below the new minimum */
addEventListener('resize', () => { userZ = clampZ(userZ); });

/* ---------- intro timeline (measured from the reference: ~2.4 s);
   runs immediately — lanes fade in as their images finish loading ---------- */
let boot = 0;
function startIntro() {
  boot = performance.now();
  gelSegs.forEach((s, i) => { s.next = boot + 1500 + ((i * 631) % 5200); });
  setTimeout(() => document.body.classList.add('loaded'), 650);                  // axis first, UI after (CSS delays)
  setTimeout(() => { lines.forEach(s => { s.sg.style.opacity = s.o; }); }, 1100); // lines staggered via transitionDelay
  setTimeout(() => { cdot.style.opacity = 1; }, 1650);                            // the dot appears; segments wait for a click
  setTimeout(() => { lines.forEach(s => { s.sg.style.transitionDelay = '0s'; }); styleAll(); }, 2000);
}
startIntro();

/* ---------- loop (writes happen only when values actually change) ---------- */
let last = performance.now(), panX = 0, panY = 0;
let lastRot = '', lastScene = '', lastAxis = '';
/* idle: after a pause the spiral slowly drifts; any input eases it back to place */
let lastInput = performance.now(), drift = 0;
function markInput() { lastInput = performance.now(); }
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (paused) return;   // frozen by the «&» pause — resume continues exactly from here
  /* segments: snap to a cell; running past the ends steps to the next /
     previous spiral line (centre → edges → back), keeping the motion continuous */
  if (li >= 0) {
    const n = cellsOf(li);
    if (now - lastIn > CONFIG.settleMs) ct = clamp(Math.round(ct), -1, n);
    if (ct > n - .5) stepLine(1);
    else if (ct < -.5) stepLine(-1);
    cp += (ct - cp) * Math.min(1, dt * 10);
    const selCell = mod(Math.round(cp), n);
    if (now < refillAt + n * 90 + 300) fillCells();                              // refill animation running
    else if (selCell !== fillCells._k) { fillCells._k = selCell; fillCells(); }
  }
  thin.forEach(T => {
    T.a += T.base * dt;
    const w = 'rotate(' + T.a.toFixed(2) + ')';
    /* faint drifting labels repaint expensively (text on a path): on phones
       they update at ~11 fps — the drift is slow, the eye can't tell */
    if (w !== T.w && (!LIGHT || now - (T.wrote || 0) > 90)) { T.w = w; T.wrote = now; T.g.setAttribute('transform', w); }
  });
  gelTick(now);   // imprint lanes crossfade to the next pattern (staggered)
  autoplay(now);  // the self-playing entity performs the composition
  smartBalance(now);   // the mix engineer rides the background layers live
  pumpTick(now);       // the kick pumps the bass and the background
  /* intro: the spiral grows from the centre, then settles; the per-building rotation persists */
  rot += (rotTarget - rot) * Math.min(1, dt * 4.2);
  /* idle drift: rotate slowly after 8 s of inactivity; ease back on input */
  if (now - lastInput > 8000) drift = mod(drift + dt * 4, 360);
  else if (drift) {
    const d = mod(-drift + 180, 360) - 180;
    drift += d * Math.min(1, dt * 2.5);
    if (Math.abs(d) < .05) drift = 0;
  }
  const rs = rot + drift;
  /* full scale from the first frame — the spiral never shrinks */
  const tr = `rotate(${rs.toFixed(2)})`;
  if (tr !== lastRot) { lastRot = tr; spiralG.setAttribute('transform', tr); }
  /* latch arm: the dot glides to the held segment; arrival latches it.
     latched segments stay swollen; the dot tracks the live spiral rotation */
  vignT = 0;
  if (dotAnim) {
    const p = clamp((now - dotAnim.t0) / LATCH_MS, 0, 1);
    const e = easeIO(p);
    const fr = dotAnim.from || [0, 0];
    let tgt;
    if (dotAnim.mode === 'to') tgt = cellTargetPos(dotAnim.k);
    else if (dotAnim.mode === 'back') tgt = [0, 0];
    else tgt = (li >= 0 && latched[li] >= 0) ? cellTargetPos(latched[li]) : [0, 0];
    dotXY = [fr[0] + (tgt[0] - fr[0]) * e, fr[1] + (tgt[1] - fr[1]) * e];
    /* the held segment's music sneaks in quietly and swells while the dot travels */
    if (dotAnim.mode !== 'cancel' && Synth.ctx && li >= 0 && li < 9)
      previewVoice(li, VARS[li][dotAnim.k], dotAnim.mode === 'to' ? .08 + .5 * e : 1 - e);
    /* the vignette closes in from the edges in the colour of the held part —
       a wide monolithic veil, no spotlight point */
    if (dotAnim.mode === 'to' && li >= 0) {
      vignXYT = [vcx + tgt[0] * vs * z, vcy + tgt[1] * vs * z];
      vignIn = 76 - 26 * e;
      const vc = li < 9 ? LATCOL[VARS[li][dotAnim.k]][0] : 'var(--seg)';
      vignCol = vc.startsWith('var') ? segHex() : vc;
      vignT = Math.min(.92, (.24 + .52 * e) * vignTone(vignCol));
    }
    if (p >= 1) {
      const k = dotAnim.k, m = dotAnim.mode;
      dotAnim = null;
      if (m === 'to') finishArm(k);
      else if (m === 'back') { dotXY = [0, 0]; disarm(k); }
    }
  } else if (li >= 0 && latched[li] >= 0) {
    dotXY = cellTargetPos(latched[li]);
    vignXYT = [vcx + dotXY[0] * vs * z, vcy + dotXY[1] * vs * z];   // the fading veil follows its segment
  }
  else dotXY = [0, 0];
  /* pour = the fragment fills angularly from the dot outward, exactly along
     the line contour (grow of the swollen segment included, so the snap is seamless) */
  if (rink) {
    const p = clamp((now - rink.t0) / rink.dur, 0, 1);
    if (rink.mode === 'pour') {
      const e = easeIO(p), g = GROWN[rink.k];
      const he = rink.half * e + rink.st * .05 * g;
      rink.pc.setAttribute('d', arcBand(rink.r1 + 2.6 * g, rink.r0 + .3 * g, rink.aMid - he, rink.aMid + he));
      if (p >= 1) {
        /* the reveal matches the segment geometry exactly: snap the solid fill in instantly */
        const c = cells[rink.k];
        pourCell = -1;
        c.ov.style.transition = 'none';
        c._s = ''; fillCells();
        c.ov.getBoundingClientRect();
        c.ov.style.transition = '';
        rink.pc.style.opacity = 0;
        rink = null;
      }
    } else {
      cdot.setAttribute('r', (7 - 2.5 * easeIO(p)).toFixed(2));
      if (p >= 1) { rink = null; styleAll(); }
    }
  }
  /* full-composition pour: balls fly from the centre dot into every fragment
     and latch it on arrival; the vignette swells in the song's colour */
  if (fullAnim) {
    const e = easeIO(clamp((now - fullAnim.t0) / fullAnim.dur, 0, 1));
    vignXYT = [vcx + dotXY[0] * vs * z, vcy + dotXY[1] * vs * z];
    const collect = fullAnim.mode === 'collect';
    /* pour: the vignette swells in; collect: it softly releases as the balls leave */
    vignIn = collect ? 48 + 30 * e : 78 - 30 * e;
    const col = LATCOL[fullAnim.v][0];
    vignCol = col.startsWith('var') ? segHex() : col;
    vignT = Math.min(.95, (collect ? .85 * (1 - e) : .85 * e) * vignTone(vignCol));
    let alive = false;
    for (const B of balls) {
      const p = clamp((now - fullAnim.t0 - B.delay) / B.dur, 0, 1);
      if (p <= 0) { alive = true; continue; }
      const e2 = easeIO(p);
      const rs = rot + drift;
      const [r0, r1] = LINES[B.i].r;
      const a = LINES[B.i].a0 + (B.ki + .5) * (LINES[B.i].span / cellsOf(B.i)) + rs;
      const [tx, ty] = pt((r0 + r1) / 2, a);
      if (collect) {
        /* the sponge lifts the colour out of the fragment and flies on outward,
           past the screen edge — the reverse of the pour direction */
        if (!B.done) { B.done = true; unlatch(B.i); }
        const len = Math.hypot(tx, ty) || 1;
        const R = Math.hypot(vw, vh) / (vs * z) + 80;   // beyond the farthest screen corner
        const ex = tx / len * R, ey = ty / len * R;
        B.el.setAttribute('cx', (tx + (ex - tx) * e2).toFixed(1));
        B.el.setAttribute('cy', (ty + (ey - ty) * e2).toFixed(1));
      } else {
        /* pour: dot → fragment; the fragment latches on arrival, the phone
           gives a tiny haptic tap as each ball is absorbed */
        B.el.setAttribute('cx', (B.from[0] + (tx - B.from[0]) * e2).toFixed(1));
        B.el.setAttribute('cy', (B.from[1] + (ty - B.from[1]) * e2).toFixed(1));
        if (p >= 1 && !B.done) {
          B.done = true; latch(B.i, B.ki);
          vib(9);
        }
      }
      B.el.style.opacity = p < .85 ? 1 : ((1 - p) / .15).toFixed(2);
      if (p < 1) alive = true;
    }
    if (!alive) {   // all balls home: the vignette softly releases
      balls.forEach(B => B.el.remove()); balls.length = 0;
      if (collect) {   // the composition is back to its usual state: the entity resumes
        fx.auto = true; applyFx(); updateMark(9);
      }
      fullAnim = null;
    }
  }
  vignA += (vignT - vignA) * Math.min(1, dt * 4.5);
  /* the veil centre glides smoothly between targets — no jumps when segments change;
     while invisible it snaps silently so the next veil starts exactly on target */
  if (vignA < .004) { vignXY[0] = vignXYT[0]; vignXY[1] = vignXYT[1]; }
  vignXY[0] += (vignXYT[0] - vignXY[0]) * Math.min(1, dt * 10);
  vignXY[1] += (vignXYT[1] - vignXY[1]) * Math.min(1, dt * 10);
  const aH = Math.round(vignA * 255).toString(16).padStart(2, '0');
  const aM = Math.round(vignA * .45 * 255).toString(16).padStart(2, '0');   // mid stop: smoother falloff, no banding
  const vgS = vignA < .004 ? '' : `radial-gradient(circle at ${Math.round(vignXY[0])}px ${Math.round(vignXY[1])}px, ${vignCol}00 ${Math.round(vignIn)}%, ${vignCol}${aM} ${Math.round(vignIn + (100 - vignIn) * .55)}%, ${vignCol}${aH} 100%)`;
  /* a full-screen gradient repaint is the priciest draw on phones: cap it at
     ~20 fps (the swell is slow, so it reads identically); the final "off"
     state always lands immediately so the veil never sticks */
  if (vgS !== lastVign && (!LIGHT || !vgS || now - vignWrote > 50)) {
    lastVign = vgS; vignWrote = now;
    vign.style.background = vgS || 'none'; vign.style.opacity = vgS ? 1 : 0;
  }
  const dxy = dotXY[0].toFixed(1) + ',' + dotXY[1].toFixed(1);
  if (dxy !== lastDotXY) {
    lastDotXY = dxy;
    cdot.setAttribute('cx', dotXY[0].toFixed(1));
    cdot.setAttribute('cy', dotXY[1].toFixed(1));
  }
  /* segment swell animation: the held segment swells fully, the current
     segment rides slightly outward, latched ones stay swollen */
  const selK = li >= 0 ? mod(Math.round(cp), cellsOf(li)) : -1;
  for (let k = 0; k < 3; k++) {
    let want = Math.max(GROWT[k], k === selK ? .5 : 0);
    if (KICK[k]) {
      const kp = (now - KICK[k]) / 260;
      if (kp >= 1) KICK[k] = 0;
      else want += .7 * (1 - kp) * (1 - kp);   // the impact decays fast and clean
    }
    if (GROWN[k] !== want) {
      GROWN[k] += (want - GROWN[k]) * Math.min(1, dt * 6.5);
      if (Math.abs(want - GROWN[k]) < .01) GROWN[k] = want;
      updateCellGeom(k);
    }
  }
  z += (userZ - z) * Math.min(1, dt * 10);
  const sc = `translate(${panX} ${panY}) scale(${z.toFixed(4)})`;
  if (sc !== lastScene) { lastScene = sc; $('#scene').setAttribute('transform', sc); }
  /* selector line follows the current segment (spiral rotation included) */
  aimLine(rs + fanStart() + (mod(Math.round(cp), cellsOf(Math.max(li, 0))) + .5) * cellDeg());
  lineA += (lineGoal - lineA) * Math.min(1, dt * CONFIG.axisEase);
  const ax = 'rotate(' + lineA.toFixed(2) + ')';
  if (ax !== lastAxis) { lastAxis = ax; axis.setAttribute('transform', ax); }
}
function loop(now) { frame(now); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
