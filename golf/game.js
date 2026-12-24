// Critter Golf: menus, turns, drawing and touch.
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const ANIMALS = ['capybara', 'wombat', 'sable', 'flamingo'];
const BALL_COLORS = ['#ffffff', '#ffe14d', '#7fd3ff', '#ff9ccf'];
const GOLFER_S = 0.6;

const ABIL = {
  capybara: { name: 'Calm Aim', desc: 'Capybaras are super calm. Switch it on to see exactly where your ball will roll!' },
  wombat: { name: 'Bum Bash', desc: 'Wombats have super tough bottoms! Smash through crates and logs, and roll straight over sand, mud and hills.' },
  sable: { name: 'Zig-Zag', desc: 'Sables are speedy hunters. Switch it on, hit the ball, then tap anywhere to make it change direction!' },
  flamingo: { name: 'Flap Shot', desc: 'Your ball flies for the start of the shot, right over water, sand and rocks!' },
};

const FACTS = {
  capybara: [
    'Capybaras are the biggest rodents in the world. A big one weighs as much as a grown-up person!',
    'Capybaras have webbed toes, which make them great swimmers.',
    'A capybara can hold its breath underwater for about five minutes.',
    'In Japan, some zoos give their capybaras a warm hot-spring bath with yuzu fruit floating in it.',
    'Capybaras are so calm that birds, monkeys and even ducks like to sit on them.',
    'Capybaras live in South America, near rivers, lakes and swamps.',
  ],
  wombat: [
    'Wombat poo comes out shaped like little cubes! No other animal does that.',
    'A wombat has a super tough bottom. It blocks its burrow with it to keep enemies out.',
    "A mother wombat's pouch faces backwards, so no dirt gets in when she digs.",
    'Wombats can run as fast as 40 km an hour for a short burst.',
    'Wombats live in Australia. Their burrows can be longer than a swimming pool.',
    "A wombat's front teeth never stop growing, so it keeps them short by chewing tough grass.",
  ],
  sable: [
    'Sables live in the snowy taiga forests of Russia, mostly in Siberia.',
    'A sable is a kind of marten, part of the weasel family.',
    'Sables have furry paws that work like snowshoes on deep snow.',
    'Sables are great climbers, but they do most of their hunting on the ground.',
    'Sables eat voles, pine nuts and berries, and can travel a long way in one night.',
    'Sables make their dens in hollow trees and in holes among rocks and roots.',
  ],
  flamingo: [
    'Flamingos are pink because of the colour in the shrimp and algae they eat.',
    'A group of flamingos is called a flamboyance!',
    'Flamingos often rest standing on one leg.',
    "The bend in a flamingo's leg that looks like a backwards knee is really its ankle.",
    'Flamingos eat with their heads upside down, sieving food out of the water with their beaks.',
    'Flamingo chicks are born grey and white. They turn pink as they grow up.',
  ],
};

const GOLF_WORDS = [
  ['Par', 'How many shots a good golfer needs for a hole.'],
  ['Hole in one', 'Getting it in with your very first shot!'],
  ['Birdie', 'One shot fewer than par.'],
  ['Eagle', 'Two shots fewer than par.'],
  ['Albatross', 'Three fewer than par. Super rare!'],
  ['Bogey', 'One shot more than par.'],
  ['Tee', 'Where each hole starts.'],
  ['Putt', 'A gentle shot that rolls along towards the hole.'],
  ['The honour', 'Whoever did best on the last hole goes first on the next one.'],
];
const GOLF_FACTS = [
  'Golf began in Scotland about 600 years ago.',
  'A golf ball has between 300 and 500 little dimples. They help it fly further.',
  'In 1971, astronaut Alan Shepard hit two golf balls on the Moon!',
  'In golf the lowest score wins, the opposite of most games.',
  'A real golf hole is 108 millimetres wide, a bit wider than a mug.',
  'A golf course usually has 18 holes. Critter Golf has 12, three for each animal.',
];

const THEMES = {
  marsh: { bg: '#5b9a43', bg2: '#4f8a3a', fair: '#97d873', fair2: '#8ccd68', wall: '#a06a36', wallD: '#5e3b1a', water: '#68d4cd', waterD: '#3ab0ab', sand: '#ecd393', flag: '#ff7a1a', decor: ['reed', 'reed', 'bush', 'yuzu', 'rock'] },
  outback: { bg: '#cc6a31', bg2: '#bb5d29', fair: '#c9c46e', fair2: '#bfba62', wall: '#8f7462', wallD: '#5a4639', water: '#58a8c8', waterD: '#3d87a8', sand: '#e3874a', flag: '#ffd23f', decor: ['spinifex', 'spinifex', 'gum', 'rock', 'mound'] },
  taiga: { bg: '#eef4f8', bg2: '#dfe9f1', fair: '#c3e4c6', fair2: '#b8dbbb', wall: '#7a5434', wallD: '#4d331e', water: '#2d6c99', waterD: '#1d4d72', sand: '#e8d9b0', flag: '#e83a3a', decor: ['pine', 'pine', 'pine', 'snowrock', 'stump'] },
  lagoon: { bg: '#f2a5ba', bg2: '#ea96ad', fair: '#fbe4d8', fair2: '#f6dacc', wall: '#dccab3', wallD: '#a8927a', water: '#5cc6c8', waterD: '#3ea8ab', sand: '#f3d6a0', flag: '#ff4f8b', decor: ['flamingo', 'flamingo', 'salt', 'shell', 'reed'] },
};

// ---------- sound ----------
const sfx = (() => {
  let ac = null, on = store.get('golf-sound', true);
  function ctx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(f, d, type = 'sine', v = 0.15, slide = 0, delay = 0) {
    if (!on) return; const a = ctx(); if (!a) return;
    const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.05);
  }
  function noise(d, v = 0.2, freq = 1200, delay = 0) {
    if (!on) return; const a = ctx(); if (!a) return;
    const t = a.currentTime + delay, len = Math.ceil(a.sampleRate * d), buf = a.createBuffer(1, len, a.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = v;
    src.connect(f); f.connect(g); g.connect(a.destination); src.start(t);
  }
  let lastBounce = 0;
  return {
    get on() { return on; },
    toggle() { on = !on; store.set('golf-sound', on); return on; },
    unlock() { ctx(); },
    hit(p) { noise(0.05, 0.35, 3000); tone(300 + p * 200, 0.08, 'triangle', 0.15, -150); },
    bounce(v) { const n = performance.now(); if (n - lastBounce < 60) return; lastBounce = n; tone(700, 0.04, 'square', clamp(v / 2500, 0.02, 0.1), -300); },
    cup() { [0, 0.07, 0.13].forEach((d, i) => tone(1200 - i * 250, 0.07, 'triangle', 0.15, -200, d)); tone(180, 0.2, 'sine', 0.25, -60, 0.18); },
    lip() { tone(900, 0.06, 'triangle', 0.1, 300); },
    splash() { noise(0.45, 0.35, 900); tone(500, 0.2, 'sine', 0.1, -350); },
    burrow() { tone(200, 0.25, 'sine', 0.2, 500); tone(700, 0.2, 'sine', 0.15, -400, 0.25); },
    smash() { noise(0.25, 0.45, 1800); tone(120, 0.2, 'square', 0.15, -60); },
    boing() { tone(330, 0.25, 'sine', 0.2, 420); },
    crab() { tone(1100, 0.05, 'square', 0.08); tone(1300, 0.05, 'square', 0.08, 0, 0.07); },
    whoosh() { noise(0.3, 0.15, 2500); },
    zig() { tone(500, 0.12, 'sawtooth', 0.08, 700); },
    click() { tone(660, 0.05, 'triangle', 0.1); },
    cheer(big) {
      const notes = big ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
      notes.forEach((f, i) => tone(f, 0.2, 'triangle', 0.13, 0, i * 0.1));
    },
    aww() { [392, 330, 262].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, 0, i * 0.18)); },
  };
})();

// ---------- saved stuff ----------
let saved = store.get('golf-state', null) || {};
saved.players = saved.players || [{ name: 'Josh', animal: 'capybara' }];
saved.best = saved.best || {};
const save = () => store.set('golf-state', saved);

// ---------- screens ----------
const screens = ['scrTitle', 'scrSetup', 'scrCourses'];
function showScreen(id) {
  screens.forEach(s => { $(s).hidden = s !== id; });
  $('hud').hidden = id !== null;
  if (id) G.phase = 'menu';
}

function panel(html, wide = false) {
  $('panel').className = 'panel' + (wide ? ' wide' : '');
  $('panel').innerHTML = html;
  $('ovl').hidden = false;
  return $('panel');
}
function closePanel() { $('ovl').hidden = true; }

function lineup() {
  const el = $('lineup'); el.innerHTML = '';
  ANIMALS.forEach(k => {
    const f = document.createElement('figure');
    f.appendChild(Art.portrait(k, 170));
    const cap = document.createElement('figcaption'); cap.textContent = Art.NAMES[k];
    f.appendChild(cap); el.appendChild(f);
  });
}

function setupScreen() {
  const box = $('players'); box.innerHTML = '';
  saved.players.forEach((p, i) => {
    const row = document.createElement('div'); row.className = 'prow';
    row.innerHTML = `<span class="dot" style="background:${BALL_COLORS[i]}"></span>
      <input maxlength="12" value="${esc(p.name)}" aria-label="Player ${i + 1} name">
      <div class="picks"></div>
      ${saved.players.length > 1 ? '<button class="x" aria-label="Remove">✕</button>' : ''}`;
    row.querySelector('input').addEventListener('input', e => { p.name = e.target.value; save(); });
    const picks = row.querySelector('.picks');
    ANIMALS.forEach(k => {
      const b = document.createElement('button'); b.className = 'pick'; b.setAttribute('aria-label', Art.NAMES[k]);
      b.setAttribute('aria-pressed', p.animal === k);
      b.appendChild(Art.portrait(k, 62));
      b.onclick = () => { p.animal = k; save(); sfx.click(); setupScreen(); };
      picks.appendChild(b);
    });
    const x = row.querySelector('.x');
    if (x) x.onclick = () => { saved.players.splice(i, 1); save(); setupScreen(); };
    box.appendChild(row);
  });
  $('addPlayer').hidden = saved.players.length >= 4;
}

function coursesScreen() {
  const box = $('courses'); box.innerHTML = '';
  const add = (id, title, blurb, pars, kinds, bg, cls = '') => {
    const b = document.createElement('button'); b.className = 'course ' + cls; b.style.background = bg || '';
    const best = saved.best[id];
    const pics = document.createElement('div'); pics.className = 'pics';
    kinds.forEach(k => pics.appendChild(Art.portrait(k, kinds.length > 1 ? 80 : 96)));
    b.appendChild(pics);
    const txt = document.createElement('div');
    txt.innerHTML = `<h3>${title}</h3><p>${blurb}</p><p>${pars}</p>${best ? `<span class="best">Best: ${best.score} (${rel(best.score - best.par)}) by ${esc(best.name)}</span>` : ''}`;
    b.appendChild(txt);
    b.onclick = () => { sfx.click(); startRound(id); };
    box.appendChild(b);
  };
  const bgs = { capy: 'linear-gradient(135deg,#5b9a43,#3ab0ab)', wombat: 'linear-gradient(135deg,#cc6a31,#8f7462)', sable: 'linear-gradient(135deg,#4f7da3,#2d4f6b)', flamingo: 'linear-gradient(135deg,#f07a9f,#3ea8ab)' };
  COURSES.forEach(c => add(c.id, c.name, c.blurb, `3 holes · par ${c.holes.reduce((s, h) => s + h.par, 0)}`, [c.animal], bgs[c.id]));
  add('tour', 'The Grand Tour', 'All four courses, one after another.', `12 holes · par ${COURSES.reduce((s, c) => s + c.holes.reduce((t, h) => t + h.par, 0), 0)}`, ANIMALS, null, 'tour');
}

function rel(d) { return d === 0 ? 'level par' : d > 0 ? `+${d}` : `${d}`; }

// ---------- the game ----------
const cv = $('cv'), ctx = cv.getContext('2d');
const G = { phase: 'menu', t: 0, view: { s: 1, ox: 0, oy: 0, w: 0, h: 0, dpr: 1 }, parts: [], flakes: [] };

function startRound(id) {
  const holes = [];
  COURSES.forEach((c, ci) => { if (id === 'tour' || c.id === id) c.holes.forEach((h, hi) => holes.push({ ci, hi })); });
  const players = saved.players.map((p, i) => ({ name: (p.name || '').trim() || `Player ${i + 1}`, animal: p.animal, color: BALL_COLORS[i] }));
  G.round = { id, holes, idx: 0, players, scores: players.map(() => []), order: players.map((p, i) => i), turn: 0 };
  showScreen(null);
  startHole();
}

function curHole() { const r = G.round, h = r.holes[r.idx]; return { course: COURSES[h.ci], def: COURSES[h.ci].holes[h.hi], num: r.idx + 1 }; }
function curPlayer() { const r = G.round; return r.players[r.order[r.turn]]; }

function startHole() {
  const r = G.round, { course, def, num } = curHole();
  // the honour: best score on the last hole goes first
  if (r.idx > 0) r.order.sort((a, b) => r.scores[a][r.idx - 1] - r.scores[b][r.idx - 1] || r.order.indexOf(a) - r.order.indexOf(b));
  r.turn = 0;
  G.L = buildLevel(def);
  G.theme = THEMES[course.theme];
  G.decor = null;
  resize();
  startTurn(false);
  G.phase = 'intro';
  const first = curPlayer();
  const fact = pick(FACTS[course.animal]);
  const p = panel(`
    <div class="kicker">${esc(course.name)} · Hole ${num} of ${r.holes.length}</div>
    <h2>${esc(def.name)}</h2>
    <span class="parpill">Par ${def.par}</span>
    <p class="tip">${esc(def.tip)}</p>
    <div class="fact"><span class="pic"></span><p><b>${Art.NAMES[course.animal]} fact:</b> ${esc(fact)}</p></div>
    ${r.players.length > 1 ? `<div class="turnlist">${r.order.map((pi, n) => `<div data-a="${r.players[pi].animal}"><span class="pic"></span>${n + 1}. ${esc(r.players[pi].name)}</div>`).join('')}</div>
      ${r.idx > 0 ? `<p class="goldfact">${esc(first.name)} has the honour and goes first, for doing best on the last hole.</p>` : ''}` : ''}
    <button class="btn big" id="goBtn">Tee off${r.players.length > 1 ? ', ' + esc(first.name) : ''}!</button>`);
  p.querySelector('.fact .pic').appendChild(Art.portrait(course.animal, 76));
  p.querySelectorAll('.turnlist div').forEach(d => d.querySelector('.pic').appendChild(Art.portrait(d.dataset.a, 56)));
  $('goBtn').onclick = () => { sfx.unlock(); sfx.click(); closePanel(); G.phase = 'aim'; };
}

function startTurn(showPanel) {
  const pl = curPlayer();
  G.sim = newSim(G.L);
  G.P = {
    strokes: 0, last: { x: G.L.tee.x, y: G.L.tee.y }, abilUsed: false, armed: false, zigged: false,
    aim: null, preview: null, banner: null, wait: 0, shotStart: 0,
    golfer: { x: 0, y: 0, facing: 1, club: 0.35, swing: 0, walk: null, cheer: false },
  };
  placeGolfer(true);
  updateHud();
  if (!showPanel) return;
  G.phase = 'turn';
  const p = panel(`
    <div class="pic"></div>
    <h2>${esc(pl.name)}'s turn!</h2>
    <p class="tip"><b>${ABIL[pl.animal].name}:</b> ${ABIL[pl.animal].desc} You can use it once on each hole.</p>
    <button class="btn big" id="goBtn">Go!</button>`);
  p.querySelector('.pic').appendChild(Art.portrait(pl.animal, 130));
  $('goBtn').onclick = () => { sfx.click(); closePanel(); G.phase = 'aim'; };
}

function capFor(par) { return par + 6; }

function updateHud() {
  const r = G.round, pl = curPlayer(), { def, num } = curHole(), P = G.P;
  $('hudHole').textContent = `Hole ${num}/${r.holes.length}: ${def.name}`;
  $('hudPar').textContent = `Par ${def.par}`;
  const hp = $('hudPlayer').querySelector('.pic'); hp.innerHTML = ''; hp.appendChild(Art.portrait(pl.animal, 46));
  $('hudName').textContent = pl.name;
  $('hudStrokes').textContent = P.strokes === 1 ? '1 shot' : `${P.strokes} shots`;
  const ab = $('abilBtn'), ap = ab.querySelector('.pic'); ap.innerHTML = ''; ap.appendChild(Art.portrait(pl.animal, 46, { club: null }));
  $('abilName').textContent = ABIL[pl.animal].name;
  ab.classList.toggle('armed', P.armed);
  ab.classList.toggle('used', P.abilUsed);
  $('abilState').textContent = P.abilUsed ? 'used on this hole' : P.armed ? (pl.animal === 'sable' ? 'on! hit, then tap' : 'on for next shot!') : 'tap to switch on';
}

function golferSpot(facing) {
  const b = G.sim.ball, g = Art.clubGeom(curPlayer().animal, 0.35);
  return { x: b.x - g.hx * GOLFER_S * facing, y: b.y - g.hy * GOLFER_S + 1 };
}
function placeGolfer(instant) {
  const P = G.P, b = G.sim.ball, gf = P.golfer;
  gf.facing = G.L.cup.x >= b.x ? 1 : -1;
  const to = golferSpot(gf.facing);
  if (instant) { gf.x = to.x; gf.y = to.y; gf.walk = null; }
  else gf.walk = { fx: gf.x, fy: gf.y, tx: to.x, ty: to.y, t: 0 };
  gf.club = 0.35; gf.swing = 0; gf.cheer = false;
}

// ---------- shooting ----------
const MAX_DRAG = 200;
function aimInfo(a) {
  const dx = a.sx - a.cx, dy = a.sy - a.cy, d = Math.hypot(dx, dy);
  return { angle: Math.atan2(dy, dx), power: clamp(d / MAX_DRAG, 0, 1), d };
}

function shootNow(angle, power) {
  const P = G.P, pl = curPlayer(), s = G.sim;
  P.strokes++;
  P.last = { x: s.ball.x, y: s.ball.y };
  s.bash = P.armed && pl.animal === 'wombat';
  s.fly = P.armed && pl.animal === 'flamingo';
  if (P.armed && pl.animal !== 'sable') { P.armed = false; P.abilUsed = true; }
  shoot(s, angle, power);
  P.shotStart = G.t; P.zigged = false;
  P.golfer.swing = 0.0001; P.golfer.facing = Math.cos(angle) >= 0 ? 1 : -1;
  const spot = golferSpot(P.golfer.facing); P.golfer.x = spot.x; P.golfer.y = spot.y;
  sfx.hit(power);
  if (s.fly) sfx.whoosh();
  if (s.bash) floatText(s.ball.x, s.ball.y - 30, 'BUM BASH!', '#5d4c3d');
  G.phase = 'roll';
  P.aim = null; P.preview = null;
  updateHud();
}

function toWorld(e) {
  const r = cv.getBoundingClientRect(), v = G.view;
  return { x: (e.clientX - r.left - v.ox) / v.s, y: (e.clientY - r.top - v.oy) / v.s, sx: e.clientX - r.left, sy: e.clientY - r.top };
}

cv.addEventListener('pointerdown', e => {
  sfx.unlock();
  const P = G.P; if (!P) return;
  const w = toWorld(e);
  if (G.phase === 'aim' && !P.aim) {
    cv.setPointerCapture(e.pointerId);
    P.aim = { id: e.pointerId, sx: w.sx, sy: w.sy, cx: w.sx, cy: w.sy };
    P.hinted = true;
  } else if (G.phase === 'roll' && P.armed && curPlayer().animal === 'sable' && !P.zigged && G.sim.ball.moving) {
    const b = G.sim.ball, a = Math.atan2(w.y - b.y, w.x - b.x), sp = Math.max(380, Math.hypot(b.vx, b.vy));
    b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.slow = 0;
    P.zigged = true; P.armed = false; P.abilUsed = true;
    sfx.zig(); burst(b.x, b.y, '#e3a95c', 12); floatText(b.x, b.y - 26, 'ZIG!', '#4b321f');
    updateHud();
  }
});
cv.addEventListener('pointermove', e => {
  const P = G.P; if (!P || !P.aim || P.aim.id !== e.pointerId) return;
  const w = toWorld(e); P.aim.cx = w.sx; P.aim.cy = w.sy;
  if (P.armed && curPlayer().animal === 'capybara') {
    const a = aimInfo(P.aim);
    P.preview = a.power > 0.04 ? predict(G.sim, a.angle, a.power) : null;
  }
});
function endAim(e, cancel) {
  const P = G.P; if (!P || !P.aim || P.aim.id !== e.pointerId) return;
  const a = aimInfo(P.aim);
  P.aim = null; P.preview = null;
  if (cancel || a.power < 0.05 || G.phase !== 'aim') return;
  shootNow(a.angle, a.power);
}
cv.addEventListener('pointerup', e => endAim(e, false));
cv.addEventListener('pointercancel', e => endAim(e, true));

$('abilBtn').onclick = () => {
  const P = G.P; if (!P || P.abilUsed || G.phase !== 'aim') return;
  P.armed = !P.armed; sfx.click();
  if (P.armed) floatText(G.sim.ball.x, G.sim.ball.y - 34, ABIL[curPlayer().animal].name + '!', '#b38600');
  updateHud();
};

// ---------- what happens after a shot ----------
function scoreWord(n, par) {
  if (n === 1) return ['HOLE IN ONE!', 'In with the very first shot!'];
  const d = n - par;
  if (d <= -3) return ['ALBATROSS!', 'Three under par. Super rare!'];
  if (d === -2) return ['EAGLE!', 'Two under par!'];
  if (d === -1) return ['BIRDIE!', 'One under par!'];
  if (d === 0) return ['PAR!', 'Just like a good golfer.'];
  if (d === 1) return ['Bogey', 'One over par.'];
  if (d === 2) return ['Double bogey', 'Two over par.'];
  return [`${n} shots`, 'In the hole!'];
}

function handleEvents() {
  const s = G.sim, P = G.P;
  for (const ev of s.events) {
    switch (ev.type) {
      case 'bounce': sfx.bounce(ev.v); if (ev.v > 250) burst(s.ball.x, s.ball.y, 'rgba(255,255,255,.8)', 4); break;
      case 'bumper': sfx.boing(); ev.post.flash = G.t; break;
      case 'crab': sfx.crab(); floatText(s.ball.x, s.ball.y - 20, 'snip!', '#d4442e'); break;
      case 'lip': sfx.lip(); floatText(G.L.cup.x, G.L.cup.y - 26, 'Lipped out!', '#333'); break;
      case 'burrow': sfx.burrow(); burst(ev.from[0], ev.from[1], '#8a5a30', 10); burst(ev.to[0], ev.to[1], '#8a5a30', 14); break;
      case 'break': sfx.smash(); splinters(ev.block); break;
      case 'water':
        sfx.splash(); splash(ev.x, ev.y);
        P.strokes = Math.min(capFor(curHole().def.par), P.strokes + 1); floatText(ev.x, ev.y - 24, 'Splash! +1', '#1d4d72');
        P.wait = 1.0; updateHud();
        break;
      case 'sink': sinkBall(); break;
      case 'stop': ballStopped(); break;
    }
  }
  s.events.length = 0;
}

function ballStopped() {
  const P = G.P, { def } = curHole();
  G.sim.bash = false; G.sim.fly = false;
  if (P.strokes >= capFor(def.par)) return pickedUp();
  G.phase = 'aim';
  placeGolfer(false);
}

function pickedUp() {
  const P = G.P;
  sfx.aww();
  P.banner = { text: 'Picked up', sub: `That hole counts as ${P.strokes}. Next time!`, t: G.t };
  G.phase = 'done'; P.wait = 2.4;
  recordScore(P.strokes);
}

function sinkBall() {
  const P = G.P, { def } = curHole(), [text, sub] = scoreWord(P.strokes, def.par);
  const good = P.strokes <= def.par;
  sfx.cup(); setTimeout(() => good ? sfx.cheer(P.strokes < def.par) : null, 350);
  P.banner = { text, sub, t: G.t, gold: P.strokes < def.par };
  P.golfer.cheer = good;
  if (good) confetti(P.strokes < def.par ? 90 : 40);
  G.phase = 'done'; P.wait = 2.6;
  recordScore(P.strokes);
}

function recordScore(n) {
  const r = G.round; r.scores[r.order[r.turn]][r.idx] = n;
}

function afterTurn() {
  const r = G.round;
  if (r.turn + 1 < r.players.length) { r.turn++; startTurn(true); return; }
  scorecard();
}

function scorecard() {
  const r = G.round, last = r.idx === r.holes.length - 1;
  G.phase = 'card';
  const pars = r.holes.map(h => COURSES[h.ci].holes[h.hi].par);
  const parTot = (n) => pars.slice(0, n).reduce((a, b) => a + b, 0);
  const totals = r.scores.map(sc => sc.reduce((a, b) => a + (b || 0), 0));
  const bestTot = Math.min(...totals);
  const cls = (n, p) => n == null ? '' : n - p <= -2 ? 'under2' : n - p === -1 ? 'under' : n - p === 1 ? 'over' : n - p >= 2 ? 'over2' : '';
  const shown = r.holes.map((h, i) => i);
  const p = panel(`
    <div class="kicker">${last ? 'Final scores' : `After hole ${r.idx + 1}`}</div>
    <h2>Scorecard</h2>
    <table class="card">
      <tr><th></th>${shown.map(i => `<th>${i + 1}</th>`).join('')}<th>Total</th></tr>
      <tr><td class="name vs">Par</td>${shown.map(i => `<td class="vs">${pars[i]}</td>`).join('')}<td class="vs">${parTot(r.holes.length)}</td></tr>
      ${r.players.map((pl, pi) => `<tr class="${r.players.length > 1 && totals[pi] === bestTot ? 'lead' : ''}">
        <td class="name"><span data-a="${pl.animal}"><span class="pic"></span>${esc(pl.name)}</span></td>
        ${shown.map(i => { const n = r.scores[pi][i]; return `<td><span class="s ${cls(n, pars[i])}">${n ?? ''}</span></td>`; }).join('')}
        <td class="tot">${totals[pi]} <span class="vs">${rel(totals[pi] - parTot(r.idx + 1))}</span></td></tr>`).join('')}
    </table>
    <p class="goldfact">⛳ ${esc(pick(GOLF_FACTS))}</p>
    <button class="btn big" id="nextBtn">${last ? (r.players.length > 1 ? 'Who won?' : 'Finish') : 'Next hole'}</button>`, true);
  p.querySelectorAll('[data-a]').forEach(d => d.querySelector('.pic').appendChild(Art.portrait(d.dataset.a, 40)));
  $('nextBtn').onclick = () => {
    sfx.click();
    if (last) return finish(totals, parTot(r.holes.length));
    r.idx++; startHole();
  };
}

function finish(totals, par) {
  const r = G.round;
  const ranked = r.players.map((pl, i) => ({ ...pl, score: totals[i] })).sort((a, b) => a.score - b.score);
  const prev = saved.best[r.id];
  const champ = ranked[0];
  let record = false;
  if (!prev || champ.score < prev.score) { saved.best[r.id] = { score: champ.score, par, name: champ.name, animal: champ.animal }; save(); record = true; }
  G.phase = 'final';
  sfx.cheer(true); confetti(120);
  const podiumOrder = ranked.length >= 3 ? [ranked[1], ranked[0], ranked[2]] : ranked.length === 2 ? [ranked[1], ranked[0]] : [ranked[0]];
  const heights = p => p === ranked[0] ? 120 : p === ranked[1] ? 80 : 50;
  const tie = ranked.length > 1 && ranked[1].score === champ.score;
  const p = panel(`
    <div class="kicker">${esc(r.id === 'tour' ? 'The Grand Tour' : COURSES.find(c => c.id === r.id).name)}</div>
    <h2>${ranked.length === 1 ? `Well played, ${esc(champ.name)}!` : tie ? "It's a tie!" : `${esc(champ.name)} wins!`}</h2>
    <div class="podium">${podiumOrder.map(pl => `<div data-a="${pl.animal}" data-first="${pl === ranked[0]}"><span class="pic"></span>${esc(pl.name)}<span class="vs">${pl.score} (${rel(pl.score - par)})</span>
      <div class="step" style="height:${heights(pl)}px">${ranked.indexOf(pl) + 1}</div></div>`).join('')}</div>
    ${ranked.length > 3 ? `<p>4th: ${esc(ranked[3].name)} with ${ranked[3].score}</p>` : ''}
    ${record ? `<p class="tip">🏆 A new best score for this course!</p>` : prev ? `<p class="goldfact">Best on this course: ${prev.score} by ${esc(prev.name)}</p>` : ''}
    <div class="row">
      <button class="btn big" id="againBtn">Play again</button>
      <button class="btn alt" id="otherBtn">Another course</button>
      <button class="btn alt" id="homeBtn">Main menu</button>
    </div>`);
  p.querySelectorAll('[data-a]').forEach(d => d.querySelector('.pic').appendChild(Art.portrait(d.dataset.a, d.dataset.first === 'true' ? 120 : 90, { club: Math.PI })));
  $('againBtn').onclick = () => { closePanel(); startRound(r.id); };
  $('otherBtn').onclick = () => { closePanel(); coursesScreen(); showScreen('scrCourses'); };
  $('homeBtn').onclick = () => { closePanel(); showScreen('scrTitle'); };
}

// ---------- particles ----------
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(40, 160); G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.6), max: 0.6, color, size: rand(2, 4.5) }); }
}
function splash(x, y) {
  for (let i = 0; i < 22; i++) { const a = rand(0, 6.28), v = rand(60, 220); G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 300, life: rand(0.4, 0.8), max: 0.8, color: '#e8fbff', size: rand(2, 5) }); }
  G.parts.push({ x, y, ring: true, life: 0.8, max: 0.8, color: '#ffffff', size: 8 });
}
function splinters(k) {
  const color = k.kind === 'log' ? '#8a5a30' : '#c48a4a';
  for (let i = 0; i < 26; i++) { const x = k.x + rand(0, k.w), y = k.y + rand(0, k.h), a = rand(0, 6.28), v = rand(80, 260); G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.4, 0.9), max: 0.9, color, size: rand(3, 7), sq: true, rot: rand(0, 6) }); }
}
function confetti(n) {
  const cols = ['#ff4f8b', '#ffd23f', '#3fc1ff', '#7be36b', '#ff8a3d', '#b07cff'];
  for (let i = 0; i < n; i++) G.parts.push({ screen: true, x: rand(0, G.view.w), y: rand(-80, -10), vx: rand(-40, 40), vy: rand(120, 260), life: rand(2, 3.2), max: 3.2, color: pick(cols), size: rand(5, 9), sq: true, rot: rand(0, 6), spin: rand(-6, 6) });
}
function floatText(x, y, text, color) { G.parts.push({ x, y, vx: 0, vy: -30, life: 1.3, max: 1.3, text, color }); }

// ---------- layout ----------
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const s = Math.min(w / 1030, h / 625);
  G.view = { s, ox: (w - 1000 * s) / 2, oy: (h - 600 * s) / 2, w, h, dpr };
  G.decor = null;
}
window.addEventListener('resize', resize);

// ---------- drawing the course ----------
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
function inPoly(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function distPoly(poly, x, y) {
  let m = 1e9;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ey = b[1] - a[1];
    const k = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey), 0, 1);
    m = Math.min(m, Math.hypot(x - a[0] - ex * k, y - a[1] - ey * k));
  }
  return m;
}

function makeDecor() {
  const v = G.view, { def } = curHole(), r = rng(def.name.length * 977 + def.par * 31 + 7);
  const x0 = -v.ox / v.s - 40, x1 = (v.w - v.ox) / v.s + 40, y0 = -v.oy / v.s - 40, y1 = (v.h - v.oy) / v.s + 60;
  const out = [], n = Math.round(((x1 - x0) * (y1 - y0)) / 11000);
  for (let i = 0; i < n * 3 && out.length < n; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0);
    if (inPoly(def.outline, x, y) || distPoly(def.outline, x, y) < 34) continue;
    if (out.some(o => Math.hypot(o.x - x, o.y - y) < 34)) continue;
    out.push({ x, y, kind: G.theme.decor[Math.floor(r() * G.theme.decor.length)], s: 0.75 + r() * 0.5, seed: r() });
  }
  const blobs = [];
  for (let i = 0; i < 26; i++) blobs.push({ x: x0 + r() * (x1 - x0), y: y0 + r() * (y1 - y0), r: 40 + r() * 90 });
  G.decor = { items: out.sort((a, b) => a.y - b.y), blobs };
}

function shapePath(c, z) {
  c.beginPath();
  if (z.rect) c.rect(z.rect[0], z.rect[1], z.rect[2], z.rect[3]);
  else if (z.circle) c.arc(z.circle[0], z.circle[1], z.circle[2], 0, Math.PI * 2);
}
function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); }
function polyPath(c, pts) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); }

function drawDecor(c, d) {
  const T = G.theme, s = d.s, x = d.x, y = d.y, t = G.t;
  switch (d.kind) {
    case 'reed': {
      c.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const dx = (i - 2) * 5 * s, sw = Math.sin(t * 1.5 + d.seed * 9 + i) * 2;
        c.strokeStyle = G.theme === THEMES.lagoon ? '#c9a86b' : '#3d7a26'; c.lineWidth = 2.5 * s;
        c.beginPath(); c.moveTo(x + dx, y); c.quadraticCurveTo(x + dx, y - 20 * s, x + dx * 1.5 + sw, y - 34 * s); c.stroke();
        if (i % 2 === 0) ell(c, x + dx * 1.5 + sw, y - 34 * s, 2.6 * s, 7 * s, '#6e4a2a');
      }
      break;
    }
    case 'bush': ell(c, x, y + 4, 26 * s, 9 * s, 'rgba(0,0,0,.15)'); ell(c, x - 12 * s, y - 8 * s, 15 * s, 13 * s, '#3f7a2e'); ell(c, x + 12 * s, y - 8 * s, 15 * s, 13 * s, '#3f7a2e'); ell(c, x, y - 18 * s, 17 * s, 15 * s, '#4c8c37'); break;
    case 'yuzu':
      ell(c, x, y + 4, 26 * s, 9 * s, 'rgba(0,0,0,.15)'); ell(c, x, y - 14 * s, 24 * s, 20 * s, '#3f7a2e');
      for (let i = 0; i < 5; i++) ell(c, x + Math.cos(i * 1.3 + d.seed * 6) * 13 * s, y - 14 * s + Math.sin(i * 1.3 + d.seed * 6) * 10 * s, 4.5 * s, 4.2 * s, '#ffb21e');
      break;
    case 'rock': case 'snowrock':
      ell(c, x, y + 3, 20 * s, 7 * s, 'rgba(0,0,0,.15)'); ell(c, x, y - 6 * s, 18 * s, 12 * s, d.kind === 'rock' ? (G.theme === THEMES.outback ? '#9a6a4e' : '#8b8f92') : '#c7d3db');
      ell(c, x - 4 * s, y - 10 * s, 9 * s, 5 * s, d.kind === 'rock' ? 'rgba(255,255,255,.18)' : '#ffffff');
      break;
    case 'spinifex':
      c.strokeStyle = '#b6b04e'; c.lineWidth = 2 * s; c.lineCap = 'round';
      for (let i = 0; i < 11; i++) { const a = Math.PI * (1.05 + (i / 10) * 0.9); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 20 * s, y + Math.sin(a) * 16 * s); c.stroke(); }
      break;
    case 'gum':
      ell(c, x, y + 4, 30 * s, 10 * s, 'rgba(0,0,0,.15)');
      c.strokeStyle = '#e8dccb'; c.lineWidth = 6 * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2 * s, y - 30 * s); c.stroke();
      ell(c, x - 12 * s, y - 38 * s, 16 * s, 12 * s, '#7f9a74'); ell(c, x + 12 * s, y - 40 * s, 16 * s, 12 * s, '#7f9a74'); ell(c, x, y - 50 * s, 18 * s, 13 * s, '#91ad85');
      break;
    case 'mound':
      ell(c, x, y + 2, 18 * s, 6 * s, 'rgba(0,0,0,.15)');
      c.fillStyle = '#b5652f'; c.beginPath(); c.moveTo(x - 16 * s, y); c.quadraticCurveTo(x - 8 * s, y - 50 * s, x, y - 52 * s); c.quadraticCurveTo(x + 8 * s, y - 50 * s, x + 16 * s, y); c.fill();
      break;
    case 'pine': {
      ell(c, x, y + 3, 22 * s, 7 * s, 'rgba(40,60,80,.18)');
      c.fillStyle = '#6b4a2f'; c.fillRect(x - 3 * s, y - 10 * s, 6 * s, 12 * s);
      for (let i = 0; i < 3; i++) {
        const w = (24 - i * 6) * s, yb = y - 8 * s - i * 16 * s;
        c.fillStyle = i % 2 ? '#2f6b4a' : '#27603f';
        c.beginPath(); c.moveTo(x - w, yb); c.lineTo(x, yb - 26 * s); c.lineTo(x + w, yb); c.closePath(); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - w * 0.45, yb - 14 * s); c.lineTo(x, yb - 26 * s); c.lineTo(x + w * 0.45, yb - 14 * s); c.quadraticCurveTo(x, yb - 18 * s, x - w * 0.45, yb - 14 * s); c.fill();
      }
      break;
    }
    case 'stump': ell(c, x, y, 13 * s, 6 * s, '#6b4a2f'); c.fillStyle = '#6b4a2f'; c.fillRect(x - 13 * s, y - 12 * s, 26 * s, 12 * s); ell(c, x, y - 12 * s, 13 * s, 6 * s, '#fff'); break;
    case 'flamingo': Art.draw(c, 'flamingo', x, y, 0.32 * s, { facing: d.seed > 0.5 ? 1 : -1, club: null, t: t + d.seed * 10, shadow: false, hat: false }); ell(c, x, y, 10 * s, 3 * s, 'rgba(255,255,255,.45)'); break;
    case 'salt': ell(c, x, y + 2, 16 * s, 5 * s, 'rgba(0,0,0,.08)'); c.fillStyle = '#fff8f4'; c.beginPath(); c.moveTo(x - 14 * s, y); c.lineTo(x - 2 * s, y - 18 * s); c.lineTo(x + 4 * s, y - 12 * s); c.lineTo(x + 14 * s, y); c.fill(); break;
    case 'shell':
      ell(c, x, y, 9 * s, 7 * s, '#fff1e0');
      c.strokeStyle = '#e8a98a'; c.lineWidth = 1.5; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x, y + 6 * s); c.lineTo(x + i * 3.5 * s, y - 6 * s); c.stroke(); }
      break;
  }
}

function drawZone(c, z) {
  const T = G.theme, t = G.t;
  shapePath(c, z);
  switch (z.type) {
    case 'water': {
      c.fillStyle = T.water; c.fill();
      c.save(); c.clip();
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2;
      const b = zoneBox(z);
      for (let yy = b.y + 14; yy < b.y + b.h; yy += 22) for (let xx = b.x + ((yy / 22) % 2) * 20; xx < b.x + b.w; xx += 46) {
        const o = Math.sin(t * 2 + xx * 0.05 + yy * 0.1) * 4;
        c.beginPath(); c.moveTo(xx + o, yy); c.quadraticCurveTo(xx + 7 + o, yy - 4, xx + 14 + o, yy); c.stroke();
      }
      c.lineWidth = 10; c.strokeStyle = T.waterD; shapePath(c, z); c.stroke();
      c.restore();
      break;
    }
    case 'sand': {
      c.fillStyle = T.sand; c.fill();
      c.save(); c.clip(); const b = zoneBox(z), r = rng(Math.round(b.x * 7 + b.y));
      c.fillStyle = 'rgba(120,60,20,.18)';
      for (let i = 0; i < (b.w * b.h) / 120; i++) { c.fillRect(b.x + r() * b.w, b.y + r() * b.h, 2, 2); }
      c.restore();
      break;
    }
    case 'mud': {
      c.fillStyle = '#7a5130'; c.fill();
      c.save(); c.clip(); const b = zoneBox(z), r = rng(Math.round(b.x * 3 + b.y * 5));
      for (let i = 0; i < 9; i++) {
        const bx = b.x + r() * b.w, by = b.y + r() * b.h, ph = (t * 0.6 + r()) % 1;
        c.strokeStyle = `rgba(200,150,100,${0.6 * (1 - ph)})`; c.lineWidth = 2; c.beginPath(); c.arc(bx, by, 2 + ph * 7, 0, 6.28); c.stroke();
      }
      c.restore();
      break;
    }
    case 'ice': {
      c.fillStyle = '#cdeeff'; c.fill();
      c.save(); c.clip(); const b = zoneBox(z);
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3;
      for (let xx = b.x - b.h; xx < b.x + b.w; xx += 70) { c.beginPath(); c.moveTo(xx, b.y + b.h); c.lineTo(xx + b.h * 0.5, b.y); c.stroke(); }
      c.strokeStyle = 'rgba(120,180,220,.5)'; c.lineWidth = 4; shapePath(c, z); c.stroke();
      c.restore();
      break;
    }
    case 'snow': c.fillStyle = '#ffffff'; c.fill(); c.save(); c.clip(); c.strokeStyle = 'rgba(160,190,215,.5)'; c.lineWidth = 6; shapePath(c, z); c.stroke(); c.restore(); break;
    case 'salt': {
      c.fillStyle = T.fair; c.fill();
      c.save(); c.clip(); const b = zoneBox(z), r = rng(Math.round(b.x * 11 + b.y));
      c.fillStyle = 'rgba(255,255,255,.9)';
      for (let i = 0; i < (b.w * b.h) / 500; i++) { const xx = b.x + r() * b.w, yy = b.y + r() * b.h; c.fillRect(xx, yy, 3, 3); }
      c.strokeStyle = 'rgba(200,120,140,.35)'; c.lineWidth = 6; shapePath(c, z); c.stroke();
      c.restore();
      break;
    }
    case 'bridge': {
      const b = zoneBox(z), horiz = b.w >= b.h;
      c.fillStyle = '#c08a52'; c.fill();
      c.strokeStyle = '#8a5a30'; c.lineWidth = 2;
      if (horiz) { for (let xx = b.x + 12; xx < b.x + b.w; xx += 14) { c.beginPath(); c.moveTo(xx, b.y); c.lineTo(xx, b.y + b.h); c.stroke(); } }
      else { for (let yy = b.y + 12; yy < b.y + b.h; yy += 14) { c.beginPath(); c.moveTo(b.x, yy); c.lineTo(b.x + b.w, yy); c.stroke(); } }
      c.strokeStyle = '#6b4220'; c.lineWidth = 4;
      c.beginPath();
      if (horiz) { c.moveTo(b.x, b.y + 2); c.lineTo(b.x + b.w, b.y + 2); c.moveTo(b.x, b.y + b.h - 2); c.lineTo(b.x + b.w, b.y + b.h - 2); }
      else { c.moveTo(b.x + 2, b.y); c.lineTo(b.x + 2, b.y + b.h); c.moveTo(b.x + b.w - 2, b.y); c.lineTo(b.x + b.w - 2, b.y + b.h); }
      c.stroke();
      break;
    }
  }
}
function zoneBox(z) {
  if (z.rect) return { x: z.rect[0], y: z.rect[1], w: z.rect[2], h: z.rect[3] };
  const [x, y, r] = z.circle; return { x: x - r, y: y - r, w: r * 2, h: r * 2 };
}

function drawPost(c, p) {
  const T = G.theme;
  if (p.kind === 'tree') {
    ell(c, p.x + 5, p.y + 6, p.r * 1.05, p.r * 0.9, 'rgba(0,0,0,.2)');
    if (T === THEMES.taiga) {
      for (let i = 0; i < 3; i++) {
        const r = p.r * (1.15 - i * 0.3);
        c.beginPath();
        for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2 + i * 0.2, rr = k % 2 ? r * 0.72 : r; c.lineTo(p.x + Math.cos(a) * rr, p.y - i * 3 + Math.sin(a) * rr); }
        c.closePath(); c.fillStyle = ['#215a3a', '#2f6b4a', '#3f7d58'][i]; c.fill();
      }
      ell(c, p.x - p.r * 0.2, p.y - 8, p.r * 0.3, p.r * 0.22, '#ffffff');
    } else {
      ell(c, p.x, p.y, p.r, p.r, '#3f7a2e'); ell(c, p.x - p.r * 0.25, p.y - p.r * 0.25, p.r * 0.6, p.r * 0.6, '#58a040');
    }
  } else if (p.kind === 'rock') {
    ell(c, p.x + 3, p.y + 4, p.r, p.r * 0.85, 'rgba(0,0,0,.22)');
    ell(c, p.x, p.y, p.r, p.r, T === THEMES.outback ? '#9a6a4e' : '#8b8f92');
    ell(c, p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.5, p.r * 0.35, 'rgba(255,255,255,.25)');
  } else if (p.kind === 'bumper') {
    const fl = p.flash && G.t - p.flash < 0.2 ? 1 + (0.2 - (G.t - p.flash)) * 1.5 : 1;
    ell(c, p.x + 2, p.y + 4, p.r, p.r * 0.9, 'rgba(0,0,0,.2)');
    ell(c, p.x, p.y, p.r * fl, p.r * fl, '#ff6fa0'); ell(c, p.x, p.y, p.r * 0.65 * fl, p.r * 0.65 * fl, '#fff1e6'); ell(c, p.x, p.y, p.r * 0.3 * fl, p.r * 0.3 * fl, '#ff6fa0');
  }
}

function drawBlock(c, k) {
  if (G.sim.broken.has(k.id)) return;
  c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(k.x + 4, k.y + 5, k.w, k.h);
  if (k.kind === 'crate') {
    c.fillStyle = '#c48a4a'; c.fillRect(k.x, k.y, k.w, k.h);
    c.strokeStyle = '#7d5124'; c.lineWidth = 3; c.strokeRect(k.x + 1.5, k.y + 1.5, k.w - 3, k.h - 3);
    c.beginPath(); c.moveTo(k.x + 3, k.y + 3); c.lineTo(k.x + k.w - 3, k.y + k.h - 3); c.moveTo(k.x + k.w - 3, k.y + 3); c.lineTo(k.x + 3, k.y + k.h - 3); c.stroke();
  } else {
    c.beginPath(); c.roundRect(k.x, k.y, k.w, k.h, Math.min(k.w, k.h) / 2); c.fillStyle = '#8a5a30'; c.fill();
    c.strokeStyle = '#5e3b1a'; c.lineWidth = 2;
    const vert = k.h > k.w;
    for (let i = 1; i < 4; i++) { c.beginPath(); if (vert) { c.moveTo(k.x + 4, k.y + (k.h * i) / 4); c.lineTo(k.x + k.w - 4, k.y + (k.h * i) / 4 + 6); } else { c.moveTo(k.x + (k.w * i) / 4, k.y + 4); c.lineTo(k.x + (k.w * i) / 4 + 6, k.y + k.h - 4); } c.stroke(); }
    ell(c, vert ? k.x + k.w / 2 : k.x + k.w - k.h / 2, vert ? k.y + k.w / 2 : k.y + k.h / 2, Math.min(k.w, k.h) / 2 - 2, Math.min(k.w, k.h) / 2 - 2, '#d9a36a');
  }
  if (k.breakable && curPlayer().animal === 'wombat') {
    c.font = '800 13px "Baloo 2", sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.9)';
    c.fillText('BASH', k.x + k.w / 2, k.y - 6);
  }
}

const BURROW_COLORS = ['#ffd23f', '#5ec8ff', '#c78cff'];
function drawBurrows(c) {
  G.L.burrows.forEach((b, i) => {
    const col = BURROW_COLORS[i % 3];
    // the way in: a dark hole
    ell(c, b.in[0], b.in[1] + 3, 24, 16, '#9a5a2e');
    ell(c, b.in[0], b.in[1], 17, 13, '#2a160a');
    c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.ellipse(b.in[0], b.in[1], 21, 16, 0, 0, 6.28); c.stroke();
    // the way out: a dirt mound
    ell(c, b.out[0], b.out[1] + 3, 22, 13, 'rgba(0,0,0,.18)');
    ell(c, b.out[0], b.out[1], 20, 13, '#b8743e'); ell(c, b.out[0], b.out[1] - 2, 11, 7, '#5a3418');
    c.strokeStyle = col; c.setLineDash([4, 4]); c.beginPath(); c.ellipse(b.out[0], b.out[1], 24, 17, 0, 0, 6.28); c.stroke(); c.setLineDash([]);
  });
}

function drawSlopes(c) {
  for (const sl of G.L.slopes) {
    const [x, y, w, h] = sl.rect, a = Math.atan2(sl.fy, sl.fx);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.fillStyle = 'rgba(0,40,0,.07)'; c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round';
    const off = (G.t * 30) % 60;
    for (let yy = y - 60; yy < y + h + 60; yy += 60) for (let xx = x + 30; xx < x + w; xx += 60) {
      const cx = xx + Math.cos(a) * off, cy = yy + Math.sin(a) * off;
      c.save(); c.translate(cx, cy); c.rotate(a);
      c.beginPath(); c.moveTo(-6, -10); c.lineTo(4, 0); c.lineTo(-6, 10); c.stroke(); c.restore();
    }
    c.restore();
  }
}

function drawCrab(c, m) {
  const p = moverPos(m, G.sim.t), r = m.r, t = G.sim.t * 14;
  ell(c, p.x + 2, p.y + 5, r, r * 0.7, 'rgba(0,0,0,.2)');
  c.strokeStyle = '#c23a1e'; c.lineWidth = 3; c.lineCap = 'round';
  for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) {
    const wig = Math.sin(t + i * 2) * 3;
    c.beginPath(); c.moveTo(p.x + sd * r * 0.6, p.y - 4 + i * 5); c.lineTo(p.x + sd * (r + 6), p.y - 6 + i * 6 + wig); c.stroke();
  }
  ell(c, p.x, p.y, r, r * 0.75, '#e8532f');
  for (const sd of [-1, 1]) {
    ell(c, p.x + sd * (r + 4), p.y - r * 0.6, 7, 6, '#e8532f');
    ell(c, p.x + sd * 6, p.y - r * 0.75, 3.5, 3.5, '#fff'); ell(c, p.x + sd * 6, p.y - r * 0.8, 1.8, 1.8, '#111');
  }
  c.beginPath(); c.arc(p.x, p.y - 1, 5, 0.2 * Math.PI, 0.8 * Math.PI); c.strokeStyle = '#7a1c0c'; c.lineWidth = 1.6; c.stroke();
}

function drawCup(c) {
  const { x, y } = G.L.cup, t = G.t, { num } = curHole();
  ell(c, x, y, 16, 14, 'rgba(255,255,255,.55)');
  ell(c, x, y, 13, 11.5, '#1a1a1a');
  ell(c, x, y + 3, 10, 7, '#000');
  const ball = G.sim.ball, near = Math.hypot(ball.x - x, ball.y - y) < 70 && !ball.sunk;
  c.globalAlpha = near ? 0.45 : 1;
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26, y - 10); c.stroke();
  c.strokeStyle = '#f5f5f5'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 62); c.stroke();
  c.beginPath(); c.moveTo(x + 1, y - 62);
  for (let i = 0; i <= 6; i++) c.lineTo(x + 1 + i * 5, y - 62 + i * 1.2 + Math.sin(t * 5 + i * 0.8) * 2.2);
  for (let i = 6; i >= 0; i--) c.lineTo(x + 1 + i * 5, y - 40 - i * 1.2 + Math.sin(t * 5 + i * 0.8) * 2.2);
  c.closePath(); c.fillStyle = G.theme.flag; c.fill();
  c.fillStyle = '#fff'; c.font = '800 14px "Baloo 2", sans-serif'; c.textAlign = 'center'; c.fillText(num, x + 14, y - 46);
  c.globalAlpha = 1;
}

function drawBall(c) {
  const b = G.sim.ball, P = G.P, pl = curPlayer();
  if (b.sunk || (b.splash && P.wait > 0)) return;
  let lift = 0;
  if (b.moving && b.air > 0) { const k = 1 - b.air / 0.6; lift = Math.sin(k * Math.PI) * 26; }
  ell(c, b.x + 2 + lift * 0.4, b.y + 3 + lift * 0.3, 8, 6, 'rgba(0,0,0,.25)');
  const r = 8 * (1 + lift / 60), y = b.y - lift;
  ell(c, b.x, y, r, r, pl.color);
  ell(c, b.x + 2, y + 2, r * 0.75, r * 0.75, 'rgba(0,0,0,.08)');
  ell(c, b.x - 2.5, y - 2.5, r * 0.35, r * 0.3, 'rgba(255,255,255,.9)');
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.beginPath(); c.arc(b.x, y, r, 0, 6.28); c.stroke();
  if (G.sim.bash && b.moving) { c.strokeStyle = 'rgba(93,76,61,.5)'; c.lineWidth = 3; c.beginPath(); c.arc(b.x, y, r + 5, 0, 6.28); c.stroke(); }
}

function drawGolfer(c) {
  const P = G.P, gf = P.golfer, pl = curPlayer();
  let club = gf.club;
  if (P.aim && G.phase === 'aim') {
    const a = aimInfo(P.aim);
    if (a.power > 0.03) { gf.facing = Math.cos(a.angle) >= 0 ? 1 : -1; const sp = golferSpot(gf.facing); gf.x = sp.x; gf.y = sp.y; }
    club = 0.35 - a.power * 2.7;
  }
  if (gf.cheer) club = Math.PI;
  const bob = gf.walk ? Math.abs(Math.sin(G.t * 14)) * -4 : 0;
  Art.draw(c, pl.animal, gf.x, gf.y + bob, GOLFER_S, { facing: gf.facing, club, t: G.t, happy: gf.cheer });
}

function drawAim(c) {
  const P = G.P, b = G.sim.ball;
  if (P.preview) {
    const pts = P.preview.pts;
    c.fillStyle = P.preview.sunk ? '#ffe14d' : P.preview.splash ? '#7fd3ff' : '#ffffff';
    for (let i = 0; i < pts.length; i += 2) { const k = 1 - i / pts.length; c.globalAlpha = 0.35 + k * 0.6; c.beginPath(); c.arc(pts[i][0], pts[i][1], 3, 0, 6.28); c.fill(); }
    c.globalAlpha = 1;
    const e = pts[pts.length - 1];
    c.strokeStyle = c.fillStyle; c.lineWidth = 3; c.beginPath(); c.arc(e[0], e[1], 10, 0, 6.28); c.stroke();
  }
  if (!P.aim) return;
  const a = aimInfo(P.aim);
  if (a.power < 0.03) return;
  const len = 26 + a.power * 120, ex = b.x + Math.cos(a.angle) * len, ey = b.y + Math.sin(a.angle) * len;
  const col = `hsl(${120 - a.power * 120}, 85%, 50%)`;
  if (!P.preview) {
    c.fillStyle = 'rgba(255,255,255,.7)';
    for (let d = len + 14; d < len + 14 + a.power * 90; d += 14) { c.beginPath(); c.arc(b.x + Math.cos(a.angle) * d, b.y + Math.sin(a.angle) * d, 2.5, 0, 6.28); c.fill(); }
  }
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 12; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(ex, ey); c.stroke();
  c.strokeStyle = col; c.lineWidth = 8; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(ex, ey); c.stroke();
  c.save(); c.translate(ex, ey); c.rotate(a.angle);
  c.fillStyle = col; c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(16, 0); c.lineTo(-4, -12); c.lineTo(-4, 12); c.closePath(); c.fill(); c.stroke();
  c.restore();
}

function drawWalls(c) {
  const T = G.theme;
  c.lineCap = 'round'; c.lineJoin = 'round';
  const segs = G.L.segs.filter(g => !g.block);
  const outline = G.L.def.outline;
  c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 14;
  c.save(); c.translate(3, 4);
  polyPath(c, outline); c.stroke();
  segs.filter(g => g.inner).forEach(g => { c.beginPath(); c.moveTo(g.ax, g.ay); c.lineTo(g.bx, g.by); c.stroke(); });
  c.restore();
  c.strokeStyle = T.wallD; c.lineWidth = 14; polyPath(c, outline); c.stroke();
  segs.filter(g => g.inner).forEach(g => { c.beginPath(); c.moveTo(g.ax, g.ay); c.lineTo(g.bx, g.by); c.stroke(); });
  c.strokeStyle = T.wall; c.lineWidth = 9; polyPath(c, outline); c.stroke();
  segs.filter(g => g.inner).forEach(g => { c.beginPath(); c.moveTo(g.ax, g.ay); c.lineTo(g.bx, g.by); c.stroke(); });
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 2; c.save(); c.translate(-1.5, -1.5); polyPath(c, outline); c.stroke();
  segs.filter(g => g.inner).forEach(g => { c.beginPath(); c.moveTo(g.ax, g.ay); c.lineTo(g.bx, g.by); c.stroke(); });
  c.restore();
}

function drawTee(c) {
  const { x, y } = G.L.tee;
  ell(c, x, y, 22, 22, 'rgba(255,255,255,.16)');
  for (const d of [-1, 1]) { ell(c, x + d * 26, y + 2, 5, 4, 'rgba(0,0,0,.2)'); ell(c, x + d * 26, y, 5, 5, G.theme.flag); ell(c, x + d * 26 - 1.5, y - 1.5, 1.8, 1.8, 'rgba(255,255,255,.7)'); }
}

function render() {
  const v = G.view, c = ctx;
  c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  if (!G.L || !G.sim) { c.fillStyle = '#3e7d33'; c.fillRect(0, 0, v.w, v.h); return; }
  const T = G.theme;
  if (!G.decor) makeDecor();
  c.fillStyle = T.bg; c.fillRect(0, 0, v.w, v.h);
  c.setTransform(v.dpr * v.s, 0, 0, v.dpr * v.s, v.dpr * v.ox, v.dpr * v.oy);
  G.decor.blobs.forEach(b => ell(c, b.x, b.y, b.r, b.r * 0.6, T.bg2));
  if (T === THEMES.lagoon) {
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2;
    for (let i = 0; i < 40; i++) { const x = ((i * 137) % 1300) - 150, y = ((i * 91) % 800) - 100, o = Math.sin(G.t * 1.5 + i) * 5; c.beginPath(); c.moveTo(x + o, y); c.quadraticCurveTo(x + 10 + o, y - 4, x + 20 + o, y); c.stroke(); }
  }
  G.decor.items.forEach(d => drawDecor(c, d));

  // the fairway, with mown stripes
  const def = G.L.def;
  c.save(); polyPath(c, def.outline); c.clip();
  if (G.L.base === 'water') drawZone(c, { type: 'water', rect: [0, 0, 1000, 600] });
  else {
    c.fillStyle = T.fair; c.fillRect(0, 0, 1000, 600);
    c.fillStyle = T.fair2;
    for (let x = -600; x < 1000; x += 80) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 40, 0); c.lineTo(x + 640, 600); c.lineTo(x + 600, 600); c.closePath(); c.fill(); }
  }
  G.L.zones.forEach(z => drawZone(c, z));
  drawSlopes(c);
  c.restore();

  drawTee(c);
  drawBurrows(c);
  drawWalls(c);
  G.L.blocks.forEach(k => drawBlock(c, k));
  G.L.posts.filter(p => p.kind !== 'tree').forEach(p => drawPost(c, p));
  drawCup(c);
  G.L.movers.forEach(m => drawCrab(c, m));
  drawAim(c);
  const gf = G.P.golfer, b = G.sim.ball;
  if (gf.y < b.y) { drawGolfer(c); drawBall(c); } else { drawBall(c); drawGolfer(c); }
  G.L.posts.filter(p => p.kind === 'tree').forEach(p => drawPost(c, p));

  // steam over the hot springs
  if (T === THEMES.marsh) {
    for (const z of G.L.zones) if (z.type === 'water' && z.circle) {
      for (let i = 0; i < 4; i++) {
        const ph = (G.t * 0.35 + i / 4) % 1, x = z.circle[0] + Math.sin(i * 2.3 + G.t) * z.circle[2] * 0.5, y = z.circle[1] - ph * 50;
        ell(c, x, y, 8 + ph * 14, 6 + ph * 10, `rgba(255,255,255,${0.35 * (1 - ph)})`);
      }
    }
  }

  // particles in the world
  for (const p of G.parts) {
    if (p.screen) continue;
    const k = p.life / p.max;
    c.globalAlpha = clamp(k * 1.5, 0, 1);
    if (p.text) { c.font = '800 22px "Baloo 2", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.9)'; c.strokeText(p.text, p.x, p.y); c.fillStyle = p.color; c.fillText(p.text, p.x, p.y); }
    else if (p.ring) { c.strokeStyle = p.color; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, p.size + (1 - k) * 30, 0, 6.28); c.stroke(); }
    else if (p.sq) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); c.restore(); }
    else { c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size, 0, 6.28); c.fill(); }
  }
  c.globalAlpha = 1;

  // things drawn on the screen itself
  c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  if (T === THEMES.taiga) {
    c.fillStyle = 'rgba(255,255,255,.85)';
    for (const f of G.flakes) { c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.28); c.fill(); }
  }
  for (const p of G.parts) {
    if (!p.screen) continue;
    c.globalAlpha = clamp(p.life, 0, 1);
    c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); c.restore();
  }
  c.globalAlpha = 1;
  const P = G.P;
  if (P.banner) drawBanner(c, P.banner);
  if (G.phase === 'aim' && !P.aim) {
    let msg = null;
    if (G.round.idx === 0 && P.strokes === 0 && !P.hinted) msg = 'Drag anywhere, pull back, and let go!';
    else if (P.armed && curPlayer().animal === 'capybara') msg = 'Calm Aim is on: drag to see where the ball will go';
    if (msg) hintBar(c, msg);
  }
  if (G.phase === 'aim' && P.aim) {
    const a = aimInfo(P.aim);
    if (a.power > 0.03) hintBar(c, a.power >= 1 ? 'Full power!' : `Power ${Math.round(a.power * 100)}%`);
    else hintBar(c, 'Pull further back to hit harder');
  }
  if (G.phase === 'roll' && P.armed && curPlayer().animal === 'sable' && !P.zigged && G.sim.ball.moving) hintBar(c, 'Tap anywhere to Zig-Zag the ball that way!');
}

function hintBar(c, msg) {
  const v = G.view;
  c.font = '800 22px "Nunito", sans-serif'; c.textAlign = 'center';
  const w = c.measureText(msg).width + 40, x = v.w / 2, y = v.h - 26;
  c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.roundRect(x - w / 2, y - 22, w, 40, 20); c.fill();
  c.fillStyle = '#fff'; c.fillText(msg, x, y + 6);
}

function drawBanner(c, bn) {
  const v = G.view, age = G.t - bn.t, sc = age < 0.25 ? 0.4 + (age / 0.25) * 0.75 : age < 0.4 ? 1.15 - ((age - 0.25) / 0.15) * 0.15 : 1;
  c.save(); c.translate(v.w / 2, v.h * 0.4); c.scale(sc, sc);
  c.textAlign = 'center';
  c.font = '800 84px "Baloo 2", sans-serif';
  c.lineWidth = 12; c.strokeStyle = bn.gold ? '#9a6a00' : '#1f6a28'; c.lineJoin = 'round';
  c.strokeText(bn.text, 0, 0); c.fillStyle = bn.gold ? '#ffd23f' : '#fff'; c.fillText(bn.text, 0, 0);
  c.font = '800 28px "Nunito", sans-serif'; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.5)';
  c.strokeText(bn.sub, 0, 46); c.fillStyle = '#fff'; c.fillText(bn.sub, 0, 46);
  c.restore();
}

// ---------- the main loop ----------
let lastT = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  G.t += dt;
  if (G.L && G.sim && G.phase !== 'menu') update(dt);
  render();
  requestAnimationFrame(frame);
}

function update(dt) {
  const P = G.P, s = G.sim;
  if (G.phase === 'paused') return;
  if (G.phase === 'roll' || G.phase === 'aim' || G.phase === 'done') {
    acc += dt;
    while (acc >= 1 / 120) { step(s, 1 / 120); acc -= 1 / 120; }
    // a crab can push a resting ball: then it rolls like a shot
    if (G.phase === 'aim' && s.ball.moving) { G.phase = 'roll'; P.aim = null; }
    handleEvents();
  } else acc = 0;

  if (P.wait > 0) {
    P.wait -= dt;
    if (P.wait <= 0) {
      if (G.phase === 'done') { P.banner = null; afterTurn(); }
      else if (s.ball.splash) {
        s.ball.splash = false; s.ball.x = P.last.x; s.ball.y = P.last.y; s.ball.lock = -1;
        s.bash = false; s.fly = false;
        if (P.strokes >= capFor(curHole().def.par)) pickedUp();
        else { G.phase = 'aim'; placeGolfer(false); }
      }
    }
  }

  const gf = P.golfer;
  if (gf.swing > 0) { gf.swing += dt; gf.club = gf.swing < 0.12 ? -2.3 + (gf.swing / 0.12) * 4.9 : gf.swing < 0.7 ? 2.6 : Math.max(0.35, 2.6 - (gf.swing - 0.7) * 6); if (gf.club <= 0.35 && gf.swing > 0.7) gf.swing = 0; }
  if (gf.walk) {
    gf.walk.t += dt / 0.55;
    const k = Math.min(1, gf.walk.t), e = k * k * (3 - 2 * k);
    gf.x = gf.walk.fx + (gf.walk.tx - gf.walk.fx) * e; gf.y = gf.walk.fy + (gf.walk.ty - gf.walk.fy) * e;
    if (k >= 1) gf.walk = null;
  }

  for (const p of G.parts) {
    p.life -= dt; p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt;
    if (p.g) p.vy += p.g * dt;
    if (p.spin) p.rot += p.spin * dt;
    if (!p.screen && !p.text && !p.ring) { p.vx *= 0.92; p.vy *= 0.92; }
  }
  G.parts = G.parts.filter(p => p.life > 0);

  if (G.theme === THEMES.taiga) {
    while (G.flakes.length < 70) G.flakes.push({ x: rand(0, G.view.w), y: rand(-G.view.h, 0), r: rand(1.5, 3.5), v: rand(25, 60), w: rand(0, 6) });
    for (const f of G.flakes) { f.y += f.v * dt; f.x += Math.sin(G.t + f.w) * 12 * dt; if (f.y > G.view.h + 5) { f.y = -5; f.x = rand(0, G.view.w); } }
  } else G.flakes.length = 0;
}

// ---------- buttons ----------
$('playBtn').onclick = () => { sfx.unlock(); sfx.click(); setupScreen(); showScreen('scrSetup'); };
$('setupBack').onclick = () => showScreen('scrTitle');
$('addPlayer').onclick = () => {
  if (saved.players.length >= 4) return;
  const used = saved.players.map(p => p.animal);
  saved.players.push({ name: '', animal: ANIMALS.find(a => !used.includes(a)) || 'capybara' });
  save(); setupScreen();
  const ins = $('players').querySelectorAll('input'); ins[ins.length - 1].focus();
};
$('setupNext').onclick = () => { sfx.click(); coursesScreen(); showScreen('scrCourses'); };
$('coursesBack').onclick = () => { setupScreen(); showScreen('scrSetup'); };
$('soundBtn').onclick = () => { $('soundBtn').textContent = 'Sound: ' + (sfx.toggle() ? 'on' : 'off'); sfx.click(); };
$('soundBtn').textContent = 'Sound: ' + (sfx.on ? 'on' : 'off');
$('wordsBtn').onclick = () => {
  panel(`<h2>Golf words</h2>
    <div class="words">${GOLF_WORDS.map(([w, d]) => `<b>${w}</b><span>${d}</span>`).join('')}</div>
    <p class="goldfact">⛳ ${esc(pick(GOLF_FACTS))}</p>
    <button class="btn" id="closeBtn">Got it!</button>`);
  $('closeBtn').onclick = closePanel;
};
$('pauseBtn').onclick = () => {
  if (!['aim', 'roll', 'done'].includes(G.phase)) return;
  const was = G.phase; G.phase = 'paused';
  panel(`<h2>Paused</h2>
    <div class="row">
      <button class="btn big" id="resBtn">Keep playing</button>
      <button class="btn alt" id="restartBtn">Start this round again</button>
      <button class="btn alt" id="quitBtn">Main menu</button>
    </div>`);
  $('resBtn').onclick = () => { closePanel(); G.phase = was; };
  $('restartBtn').onclick = () => { closePanel(); startRound(G.round.id); };
  $('quitBtn').onclick = () => { closePanel(); G.L = null; showScreen('scrTitle'); };
};

lineup();
resize();
showScreen('scrTitle');
requestAnimationFrame(frame);
if (document.fonts) document.fonts.ready.then(() => { G.decor = null; });
