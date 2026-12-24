'use strict';
// Shark Reef: swim, grow, explore and learn about sharks.
// The sharks, places and quiz questions are in data.js.
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const W = 960, H = 600;
const S = Math.min(2, window.devicePixelRatio || 1);
cv.width = W * S; cv.height = H * S;

// ================= DATA =================
const BY = {}, HAB = {};
SPECIES.forEach((s, i) => { s.i = i; BY[s.id] = s; });
HABITATS.forEach((h, i) => {
  h.i = i; HAB[h.id] = h;
  h.ladder = SPECIES.filter(s => s.hab === h.id);
  h.ladder.forEach((s, r) => { s.rung = r; s.home = h; });
});
const LAST_HAB = HABITATS.length - 1;
const lenOf = sp => 40 + sp.rung * (160 / Math.max(1, sp.home.ladder.length - 1));
// food to grow out of a shark: more for each, in a place with few sharks, so every place lasts a while
const need = sp => Math.floor((5 + sp.rung / 2) * Math.max(1, 7 / sp.home.ladder.length) * DIFFS[diff].need);

// ================= SAVED PROGRESS =================
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
// The first version saved found sharks by their place in its list of 15.
const OLD_ORDER = ['lantern', 'epaulette', 'horn', 'zebra', 'blacktipReef', 'whitetipReef', 'lemon', 'sawshark',
  'thresher', 'bull', 'mako', 'hammer', 'tiger', 'greatWhite', 'whale'];
let seen = new Set((store.get('sharkSeen2', null) ||
  store.get('sharkSeen', []).map(i => OLD_ORDER[i])).filter(id => BY[id]));
let done = new Set(store.get('sharkDone', []));     // places finished
// how many difficulties of each place are finished, 0 to 3 (finishing it at all counts as Pup)
let stars = store.get('sharkStars', {});
done.forEach(id => { stars[id] = Math.max(stars[id] || 0, 1); });
// Before Sandy Shores and the Icy North, places were opened by counting them in this order.
const legacyOpen = new Set(['reef', 'kelp', 'open', 'deep', 'ancient'].slice(0, store.get('sharkUnlocked', 1)));
const isOpen = h => h.i === 0 || done.has(h.id) || done.has(HABITATS[h.i - 1].id) || legacyOpen.has(h.id);
let quizBest = store.get('sharkQuizBest', [0, 0, 0, 0]);
let asked = new Set(store.get('sharkAsked', []));   // quiz facts asked lately
let readAloud = store.get('sharkReadAloud', true);
let muted = store.get('sharkMuted', false);
function spot(sp) {
  if (seen.has(sp.id)) return false;
  seen.add(sp.id); store.set('sharkSeen2', [...seen]); return true;
}

// ================= INPUT =================
const keys = {};
const mouse = { x: -100, y: -100, active: false };
let lastInput = 'keys';
let hits = [];   // buttons drawn this frame: { r, fn }
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) lastInput = 'keys';
  if (e.repeat) return;
  if (k === ' ' || k === 'enter') onAction();
  else if (k === 'escape' || k === 'backspace') goBack();
  else if (k === 'm') toggleMute();
  else if (k === 'c' && ['menu', 'play', 'free'].includes(state)) openBook('look');
  else if (state === 'quiz' && quiz.picked < 0 && k >= '1' && k <= '4') answer(+k - 1);
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
function setPointer(e) {
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * W / r.width;
  mouse.y = (e.clientY - r.top) * H / r.height;
}
cv.addEventListener('pointermove', e => {
  setPointer(e);
  if (e.pointerType === 'mouse' || e.buttons) { mouse.active = true; lastInput = 'mouse'; }
  if (state === 'dent' && e.buttons) scrubAt(mouse.x, mouse.y);
  if (SCREENS[state] && SCREENS[state].drag && e.buttons) SCREENS[state].drag(mouse.x, mouse.y);
});
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') mouse.active = false; });
const pointerEnd = e => {
  if (e.pointerType !== 'mouse') mouse.active = false;
  if (SCREENS[state] && SCREENS[state].release) { setPointer(e); SCREENS[state].release(mouse.x, mouse.y); }
};
cv.addEventListener('pointerup', pointerEnd);
cv.addEventListener('pointercancel', pointerEnd);
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  setPointer(e);
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  for (let i = hits.length - 1; i >= 0; i--) if (inRect(mouse, hits[i].r)) { hits[i].fn(); return; }
  if (state === 'dent') { scrubAt(mouse.x, mouse.y); return; }
  if (SCREENS[state]) { if (SCREENS[state].tap) SCREENS[state].tap(mouse.x, mouse.y); return; }
  if (state === 'play' || state === 'free') {
    mouse.active = true; lastInput = 'mouse';
    if (state === 'free') tapFriend();
    return;
  }
  onAction();
});
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

// ================= SOUND AND SPEECH =================
let actx = null;
function beep(f, d = 0.1, type = 'square', vol = 0.07, slide = 0) {
  if (muted) return;
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain(), now = actx.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, now);
    if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, f + slide), now + d);
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + d);
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(now + d);
  } catch (e) {}
}
const seq = (notes, gap, type = 'triangle', d = 0.14) => notes.forEach((f, i) => setTimeout(() => beep(f, d, type, 0.08), i * gap));
const sfx = {
  chomp: () => { beep(320, .06, 'square', .07, -180); setTimeout(() => beep(240, .05, 'square', .05, -120), 60); },
  evolve: () => seq([392, 523, 659, 784, 1046], 90),
  spot: () => seq([880, 1175, 1568], 80, 'sine', .18),
  hurt: () => beep(260, .35, 'sawtooth', .08, -180),
  over: () => seq([392, 330, 262, 196], 200),
  click: () => beep(660, .05, 'triangle', .06),
  right: () => seq([659, 880, 1175], 90, 'triangle', .16),
  wrong: () => seq([330, 262], 160, 'triangle', .2),
  win: () => seq([523, 659, 784, 1046, 784, 1046, 1318], 110),
};
function toggleMute() { muted = !muted; store.set('sharkMuted', muted); }

// Reading aloud, so a young reader can play the quiz and hear the facts.
// The 🔊 buttons always read; readAloud also reads things as they appear.
let voice;
function pickVoice() {
  if (voice || !window.speechSynthesis) return voice;
  const vs = speechSynthesis.getVoices();
  voice = vs.find(v => /^en[-_]GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang));
  return voice;
}
function speak(text, force) {
  if (!force && !readAloud) return;
  try {
    const s = window.speechSynthesis; if (!s) return;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ''));
    const v = pickVoice(); if (v) u.voice = v;
    u.lang = v ? v.lang : 'en-GB'; u.rate = 0.95;
    s.speak(u);
  } catch (e) {}
}
const hush = () => { try { speechSynthesis.cancel(); } catch (e) {} };

// ================= HELPERS =================
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shade(hex, amt) {
  const c = parseInt(hex.slice(1), 16);
  const f = v => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return `rgb(${f((c >> 16) & 255)},${f((c >> 8) & 255)},${f(c & 255)})`;
}
function lines(text, maxW) {
  const out = []; let line = '';
  for (const w of text.split(' ')) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
  }
  if (line) out.push(line);
  return out;
}
// draws wrapped text and returns the y below it
function wrapText(text, x, y, maxW, lh) {
  const ls = lines(text, maxW);
  ls.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return y + ls.length * lh;
}
// one line, shrunk to fit
function fitText(text, x, y, maxW, size, weight = 'bold') {
  do { ctx.font = `${weight} ${size}px system-ui`; size--; } while (ctx.measureText(text).width > maxW && size > 9);
  ctx.fillText(text, x, y);
}
const aOrAn = n => (/^[AEIOU]/.test(n) ? 'an ' : 'a ') + n;
const cap = s => s[0].toUpperCase() + s.slice(1);
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const fmtM = m => m < 1 ? Math.round(m * 100) + ' cm' : (m === 1 ? '1 metre' : m + ' metres');
const KID_M = 1.2;   // how tall a 7-year-old is, near enough
function sizeWords(m) {
  if (m < 0.35) return 'About as long as a banana';
  if (m < 0.8) return 'About as long as your arm';
  if (m < 1.5) return 'About as long as you are tall';
  return 'As long as ' + Math.round(m / KID_M) + ' kids lying head to toe';
}

// ================= STATE =================
// menu, levels, diffPick, play, evolve, over, complete, free, book, detail, quizMenu, quiz, quizEnd,
// dentMenu, dent, dentEnd, teeth (Shark Dentist, in dentist.js), and the SCREENS below
let state = 'menu', stateT = 0, t = 0;
// The games in their own files (keeper.js, tunnel.js, arena.js) add their screens here:
// SCREENS[name] = { draw, update, back, tap(x, y), drag(x, y), release(x, y) }. Only draw is needed.
const SCREENS = {};
function setState(s) { state = s; stateT = t; }
const settled = () => t - stateT > 30;   // so a tap meant for the last screen doesn't skip this one

// Each place can be played three ways. Finishing one opens the next, for that place.
const DIFFS = [
  { name: 'Pup', need: 1, speed: 1, chase: 230, catchUp: 0.75, rivals: 0, jellies: 0, hooks: 0,
    about: 'Gentle. Just right to start.' },
  { name: 'Hunter', need: 1.3, speed: 1.2, chase: 280, catchUp: 0.82, rivals: 1, jellies: 1, hooks: 1,
    about: 'Faster sharks, more jellyfish, and fishing hooks to dodge.' },
  { name: 'Shark Expert', need: 1.6, speed: 1.35, chase: 330, catchUp: 0.88, rivals: 1, jellies: 2, hooks: 2,
    about: 'The hungriest sharks and the most hooks. Only for experts!' },
];
let diff = 0, pickHab = null;
const starText = n => '\u2605'.repeat(n);

let hab = HABITATS[0], me = SPECIES[0];
let xp = 0, hearts = 3, eaten = 0, invuln = 0, chompT = 0, topDone = false;
let player = { x: W / 2, y: H / 2, vx: 0, vy: 0, ang: 0, wag: 0 };
let food = [], rivals = [], jellies = [], hooks = [], particles = [], parade = [];
let msg = '', msgT = 0, rivalTimer = 0, bubble = null;
const say = s => { msg = s; msgT = 220; };

function resetWater() {
  xp = 0; hearts = 3; invuln = 90; rivals = []; jellies = []; hooks = []; food = []; particles = []; bubble = null;
  player = { x: W / 2, y: H / 2 + 30, vx: 0, vy: 0, ang: 0, wag: 0 };
  for (let i = 0; i < 10; i++) spawnFood();
  rivalTimer = 150;
}
function startLevel(h, d = 0) {
  hab = h; diff = d; me = h.ladder[0]; eaten = 0; topDone = false;
  spot(me); resetWater(); setState('play');
  say(h.name + (d ? ' (' + DIFFS[d].name + ')' : '') + ': eat ' + h.foodWords + ' to grow!');
}
// tapping a place: straight in the first time, then a choice of how hard
function chooseLevel(h) {
  sfx.click();
  if (!stars[h.id]) startLevel(h, 0);
  else { pickHab = h; setState('diffPick'); }
}
function startFree(sp) {
  hab = sp.home; me = sp; resetWater(); setState('free');
  say('Tap a shark to find out about it!');
}
function keepSwimming() { hearts = 3; invuln = 150; rivals = []; jellies = []; hooks = []; setState('play'); say('Back in the water! Keep growing!'); }

function onAction() {
  if (state === 'menu') { sfx.click(); setState('levels'); }
  else if (state === 'evolve' && settled()) { hush(); setState('play'); invuln = Math.max(invuln, 60); }
  else if (state === 'over' && settled()) keepSwimming();
  else if (state === 'quiz' && quiz.picked >= 0 && settled()) nextQ();
}
function goBack() {
  hush();
  if (SCREENS[state]) { if (SCREENS[state].back) SCREENS[state].back(); else setState('menu'); return; }
  if (state === 'detail') setState('book');
  else if (state === 'book') setState(book.from);
  else if (state === 'play' || state === 'over' || state === 'complete' || state === 'diffPick') setState('levels');
  else if (state === 'evolve') onAction();
  else if (state === 'free') openBook('pick', 'menu');
  else if (state === 'quiz' || state === 'quizEnd') setState('quizMenu');
  else if (state === 'dent' || state === 'dentEnd' || state === 'teeth') setState('dentMenu');
  else setState('menu');
}

// ================= SPAWNING =================
function farPoint(minD) {
  let x, y, n = 0;
  do { x = rand(40, W - 40); y = rand(80, H - 30); n++; } while (Math.hypot(x - player.x, y - player.y) < minD && n < 50);
  return { x, y };
}
const FOOD_SIZE = { plankton: [0.3, 0.3], fish: [0.2, 0.42], sardine: [0.18, 0.3], lanternfish: [0.18, 0.34],
  shrimp: [0.16, 0.28], crab: [0.18, 0.3], squid: [0.25, 0.42], ammonite: [0.22, 0.38] };
function spawnFood() {
  const L = lenOf(me), p = farPoint(160);
  let kind = hab.food[0][0];
  if (me.gentle && Math.random() < 0.6) kind = 'plankton';
  else { let acc = 0; const r = Math.random(); for (const [k, w] of hab.food) { acc += w; if (r < acc) { kind = k; break; } } }
  const [a, b] = FOOD_SIZE[kind], len = Math.max(13, L * rand(a, b));
  let val = kind === 'squid' || kind === 'ammonite' ? 2 : 1;
  if ((kind === 'fish' || kind === 'lanternfish') && len > L * 0.32) val = 2;
  const slow = kind === 'plankton' || kind === 'crab' || kind === 'ammonite';
  food.push({ kind, len, val, x: p.x, y: p.y, ang: rand(0, Math.PI * 2),
              speed: slow ? 0.3 : rand(0.4, 0.8), hue: rand(0, 360), wig: rand(0, 6) });
}
function spawnRival() {
  const lad = hab.ladder, grow = state === 'play';
  let sp;
  if (grow && me.rung < lad.length - 1 && Math.random() < 0.6) sp = lad[Math.min(lad.length - 1, me.rung + 1 + Math.floor(Math.random() * 3))];
  else sp = pick(lad.filter(s => s !== me));
  if (!sp) return;
  const dir = Math.random() < 0.5 ? 1 : -1, RL = lenOf(sp);
  const base = dir > 0 ? rand(-0.2, 0.2) : Math.PI + rand(-0.2, 0.2);
  const speed = !grow ? rand(0.7, 1.2) : sp.rung < me.rung ? rand(0.6, 0.9) : (sp.fast ? 2.2 : rand(1.1, 1.7)) * DIFFS[diff].speed;
  rivals.push({ sp, dir, x: dir > 0 ? -RL : W + RL, y: rand(110, H - 60), ang: base, baseAng: base,
                speed, wag: 0, age: 0, onScreen: false });
}
function spawnJelly() {
  const p = farPoint(220);
  jellies.push({ x: p.x, y: p.y, r: rand(15, 22), vx: rand(-0.4, 0.4), vy: rand(-0.4, 0.4), p: rand(0, 6) });
}
// a fishing line hanging down from a boat, with a hook on the end
function spawnHook() {
  hooks.push({ x: rand(140, W - 140), len: rand(170, H - 190), vx: (Math.random() < 0.5 ? -1 : 1) * rand(0.2, 0.45), p: rand(0, 6) });
}
const hookY = k => 52 + k.len + Math.sin(k.p) * 22;
function burst(x, y, n, color = 'rgba(255,255,255,.8)') {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), s = rand(0.5, 2.5);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.6, life: 40, max: 40, r: rand(2, 4), c: color });
  }
}
function floatText(x, y, text, c = '#fff') { particles.push({ x, y, vx: 0, vy: -0.8, life: 50, max: 50, text, c }); }

// ================= UPDATE =================
function update() {
  t++;
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.x += p.vx; p.y += p.vy; p.vx *= 0.97; p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }
  if (msgT > 0) msgT--;
  if (chompT > 0) chompT--;
  if (bubble && --bubble.life <= 0) bubble = null;
  if (state === 'menu') { updateParade(); return; }
  if (state === 'dent') { updateDent(); return; }
  if (SCREENS[state]) { if (SCREENS[state].update) SCREENS[state].update(); return; }
  if (state !== 'play' && state !== 'free') return;
  const grow = state === 'play', L = lenOf(me);

  // ---- player ----
  const dx = ((keys['arrowright'] || keys['d']) ? 1 : 0) - ((keys['arrowleft'] || keys['a']) ? 1 : 0);
  const dy = ((keys['arrowdown'] || keys['s']) ? 1 : 0) - ((keys['arrowup'] || keys['w']) ? 1 : 0);
  let tx = 0, ty = 0;
  if (dx || dy) { const m = Math.hypot(dx, dy); tx = dx / m * me.speed; ty = dy / m * me.speed; }
  else if (lastInput === 'mouse' && mouse.active) {
    const mx = mouse.x - player.x, my = mouse.y - player.y, d = Math.hypot(mx, my);
    if (d > L * 0.3) { const s = me.speed * Math.min(1, d / 50); tx = mx / d * s; ty = my / d * s; }
  }
  player.vx += (tx - player.vx) * 0.07; player.vy += (ty - player.vy) * 0.07;
  player.x += player.vx; player.y += player.vy;
  const mg = L * 0.25;
  player.x = Math.max(mg, Math.min(W - mg, player.x));
  player.y = Math.max(62 + mg * 0.5, Math.min(H - mg * 0.6, player.y));
  const spd = Math.hypot(player.vx, player.vy);
  if (spd > 0.25) player.ang += angDiff(player.ang, Math.atan2(player.vy, player.vx)) * 0.15;
  player.wag += 0.08 + spd * 0.07;
  if (invuln > 0) invuln--;

  // ---- food ----
  for (const f of food) {
    f.wig += 0.18;
    const d = Math.hypot(f.x - player.x, f.y - player.y);
    let s = f.speed;
    if (f.kind !== 'plankton' && d < L * 1.2 + 30) {
      f.ang += angDiff(f.ang, Math.atan2(f.y - player.y, f.x - player.x)) * 0.04; s *= 1.1;
    } else f.ang += rand(-0.06, 0.06);
    f.x += Math.cos(f.ang) * s; f.y += Math.sin(f.ang) * s;
    if (f.x < 20) { f.x = 20; f.ang = Math.PI - f.ang; }
    if (f.x > W - 20) { f.x = W - 20; f.ang = Math.PI - f.ang; }
    if (f.y < 75) { f.y = 75; f.ang = -f.ang; }
    if (f.y > H - 20) { f.y = H - 20; f.ang = -f.ang; }
  }
  const mouthX = player.x + Math.cos(player.ang) * L * 0.42, mouthY = player.y + Math.sin(player.ang) * L * 0.42;
  for (let i = food.length - 1; i >= 0; i--) {
    const f = food[i], d = Math.hypot(f.x - mouthX, f.y - mouthY);
    // gentle "magnet": food close to the mouth gets slurped in
    if (d < L * 0.6 + 35) { f.x += (mouthX - f.x) * 0.12; f.y += (mouthY - f.y) * 0.12; }
    if (d < f.len * 0.5 + L * 0.22) { food.splice(i, 1); eat(f, grow); if (state !== 'play' && state !== 'free') return; }
  }
  while (food.length < 10) spawnFood();

  // ---- other sharks ----
  rivalTimer--;
  const Df = DIFFS[diff];
  const maxR = grow ? Math.min(4, 2 + Math.floor(me.rung / 3)) + Df.rivals : 3;
  if (rivalTimer <= 0 && rivals.length < maxR) { spawnRival(); rivalTimer = rand(200, 380) / (grow ? Df.speed : 1); }
  for (const r of rivals) {
    r.age++;
    const RL = lenOf(r.sp);
    r.danger = grow && r.sp.rung > me.rung && !r.sp.gentle;
    if (r.y < 100) r.baseAng = r.dir > 0 ? 0.35 : Math.PI - 0.35;
    if (r.y > H - 50) r.baseAng = r.dir > 0 ? -0.35 : Math.PI + 0.35;
    let target = r.baseAng, chasing = false;
    const d = Math.hypot(player.x - r.x, player.y - r.y);
    if (r.danger && invuln <= 0 && d < Df.chase) { target = Math.atan2(player.y - r.y, player.x - r.x); chasing = true; }
    r.ang += Math.max(-0.025, Math.min(0.025, angDiff(r.ang, target)));
    const s = chasing ? Math.min(r.speed * 1.4, me.speed * Df.catchUp) : r.speed;
    r.x += Math.cos(r.ang) * s; r.y += Math.sin(r.ang) * s;
    r.wag += 0.08 + s * 0.06;
    if (!r.onScreen && r.x > 20 && r.x < W - 20) {
      r.onScreen = true;
      if (spot(r.sp)) { say('New shark spotted: ' + r.sp.name + '!'); sfx.spot(); }
    }
    if (r.danger && invuln <= 0) {
      const hx = r.x + Math.cos(r.ang) * RL * 0.25, hy = r.y + Math.sin(r.ang) * RL * 0.25;
      if (Math.hypot(player.x - hx, player.y - hy) < RL * 0.18 + L * 0.12 ||
          Math.hypot(player.x - r.x, player.y - r.y) < RL * 0.14 + L * 0.12) {
        hurt(cap(aOrAn(r.sp.name)) + ' bumped you!', r.x, r.y);
        if (state !== 'play') return;
      }
    }
  }
  // smaller sharks (blue tags) can be tagged for bonus growth
  if (grow) for (const r of rivals) {
    if (r.sp.rung < me.rung && !r.caught && Math.hypot(mouthX - r.x, mouthY - r.y) < lenOf(r.sp) * 0.35 + L * 0.2) {
      r.caught = true; xp += 3; eaten++;
      floatText(r.x, r.y - 20, '+3', '#7fffd4');
      burst(r.x, r.y, 14, 'rgba(127,255,212,.9)'); sfx.spot();
      say('You tagged ' + aOrAn(r.sp.name) + '! +3');
      r.speed = 3; r.ang = r.baseAng = Math.atan2(r.y - player.y, r.x - player.x);
      r.dir = Math.cos(r.ang) >= 0 ? 1 : -1;
      checkGrow();
      if (state !== 'play') return;
    }
  }
  rivals = rivals.filter(r => r.x > -450 && r.x < W + 450 && r.age < 4000);

  // ---- jellyfish (only when growing: free swim is safe) ----
  if (!grow) { jellies = []; hooks = []; return; }
  const maxJ = Math.min(4, 1 + Math.floor(me.rung / 2)) + Df.jellies;
  while (jellies.length < maxJ) spawnJelly();
  for (const j of jellies) {
    j.p += 0.05;
    j.x += j.vx; j.y += j.vy + Math.sin(j.p) * 0.25;
    if (j.x < 30 || j.x > W - 30) j.vx *= -1;
    if (j.y < 90 || j.y > H - 30) j.vy *= -1;
    j.x = Math.max(30, Math.min(W - 30, j.x)); j.y = Math.max(90, Math.min(H - 30, j.y));
    if (invuln <= 0 && Math.hypot(player.x - j.x, player.y - j.y) < j.r + L * 0.15) {
      hurt(cap(aOrAn(hab.jelly.name)) + ' stung you!', j.x, j.y);
      if (state !== 'play') return;
    }
  }

  // ---- fishing hooks (Hunter and Shark Expert; there were no boats in the ancient seas) ----
  while (hab.id !== 'ancient' && hooks.length < Df.hooks) spawnHook();
  for (const k of hooks) {
    k.p += 0.015; k.x += k.vx;
    if (k.x < 90 || k.x > W - 90) k.vx *= -1;
    if (invuln <= 0 && Math.hypot(player.x - k.x, player.y - hookY(k)) < 16 + L * 0.13) {
      hurt('A fishing hook! Lots of sharks get caught on these.', k.x, hookY(k));
      if (state !== 'play') return;
    }
  }
}

function eat(f, grow) {
  chompT = 12; sfx.chomp(); burst(f.x, f.y, 6);
  if (!grow) return;
  xp += f.val; eaten++;
  floatText(f.x, f.y - 10, '+' + f.val, '#ffe066');
  checkGrow();
}
function checkGrow() {
  if (xp < need(me)) return;
  const lad = hab.ladder;
  if (me.rung < lad.length - 1) {
    me = lad[me.rung + 1]; xp = 0; hearts = 3;
    spot(me); setState('evolve'); sfx.evolve();
    burst(player.x, player.y, 30, 'rgba(255,230,120,.9)');
    speak('You grew into ' + aOrAn(me.name) + '! ' + me.facts[0]);
  } else if (!topDone) {
    topDone = true; finishLevel();
  } else xp = need(me);
}
let newlyUnlocked = null, newDiff = null;
function finishLevel() {
  const next = HABITATS[hab.i + 1], was = stars[hab.id] || 0;
  newlyUnlocked = next && !isOpen(next) ? next : null;
  newDiff = diff < 2 && was < diff + 2 ? DIFFS[diff + 1] : null;
  done.add(hab.id); store.set('sharkDone', [...done]);
  stars[hab.id] = Math.max(was, diff + 1); store.set('sharkStars', stars);
  setState('complete'); sfx.win();
  burst(player.x, player.y, 40, 'rgba(255,230,120,.9)');
  speak('Amazing! You are the top shark of the ' + hab.name + '!' +
        (newlyUnlocked ? ' You unlocked a new place: the ' + newlyUnlocked.name + '!' : '') +
        (newDiff ? ' And you can now play it as a ' + newDiff.name + '!' : ''));
}
function hurt(text, fx, fy) {
  hearts--; invuln = 120; sfx.hurt();
  const a = Math.atan2(player.y - fy, player.x - fx);
  player.vx = Math.cos(a) * 6; player.vy = Math.sin(a) * 6;
  say('Ouch! ' + text);
  if (hearts <= 0) { setState('over'); setTimeout(sfx.over, 300); }
}
// free swim: tap a shark to hear about it
function tapFriend() {
  const all = [{ sp: me, x: player.x, y: player.y }, ...rivals];
  for (const r of all) {
    if (Math.hypot(mouse.x - r.x, mouse.y - r.y) < lenOf(r.sp) * 0.4 + 14) {
      const fact = pick(r.sp.facts);
      bubble = { sp: r.sp, fact, life: 600 };
      spot(r.sp); sfx.click();
      speak(r.sp.name + '. ' + fact);
      return;
    }
  }
}

function updateParade() {
  const pool = SPECIES.filter(s => seen.has(s.id));
  const from = pool.length >= 4 ? pool : HABITATS[0].ladder;
  while (parade.length < 5) {
    const dir = Math.random() < 0.5 ? 1 : -1, sp = pick(from), L = lenOf(sp);
    parade.push({ sp, dir, x: dir > 0 ? -L - rand(0, 400) : W + L + rand(0, 400), y: rand(90, H - 60), s: rand(0.8, 1.6), wag: rand(0, 6) });
  }
  for (const p of parade) { p.x += p.dir * p.s; p.wag += 0.12; }
  parade = parade.filter(p => p.x > -400 && p.x < W + 400);
}

// ================= QUIZ =================
const QUIZ_LEVELS = [
  { name: 'Pup', stars: 1, about: 'Easy questions to warm up', plan: [['pic', 4], ['size', 2], ['fact', 4]] },
  { name: 'Hunter', stars: 2, about: 'For sharks who know a lot', plan: [['pic', 3], ['size', 1], ['where', 2], ['fact', 4]] },
  { name: 'Shark Expert', stars: 3, about: 'Only for real shark experts!', plan: [['pic', 3], ['size', 1], ['where', 1], ['fact', 5]] },
];
// Shark Streak: questions keep coming, getting harder, until you miss 3
const STREAK = 3;
const streakLevel = i => i < 6 ? 0 : i < 14 ? 1 : 2;
let quiz = { picked: -1 };
const WHEN = { before: 'Before the dinosaurs', with: 'With the dinosaurs', after: 'After the dinosaurs' };

function makePic(lv, used) {
  const sil = lv === 2 && Math.random() < 0.5;
  if (used.size > SPECIES.length - 8) used.clear();
  const pool = SPECIES.filter(s => !used.has(s.id) && (!sil || s.shape));
  const sp = pick(pool); used.add(sp.id);
  const n = lv === 0 ? 3 : 4;
  // Pup: others from other places, so they look different. Expert: from the same place.
  let others = SPECIES.filter(s => s !== sp && (lv === 0 ? s.hab !== sp.hab : lv === 2 ? s.hab === sp.hab : true));
  if (others.length < n - 1) others = SPECIES.filter(s => s !== sp);
  const opts = shuffle([sp, ...shuffle(others).slice(0, n - 1)]);
  return { text: sil ? 'Whose shadow is this?' : 'Which shark is this?', pic: { sp, sil },
           answers: opts.map(s => ({ label: s.name })), correct: opts.indexOf(sp),
           why: pick(sp.facts), about: sp };
}
function makeSize(lv, used) {
  const n = lv === 2 ? 3 : 2, ratio = [1.8, 1.4, 1.25][lv];
  for (let tries = 0; tries < 300; tries++) {
    const opts = shuffle(SPECIES.filter(s => !used.has(s.id))).slice(0, n);
    const big = opts.slice().sort((a, b) => b.m - a.m);
    if (big[0].m / big[1].m < ratio) continue;
    opts.forEach(s => used.add(s.id));
    return { text: n === 2 ? 'Which shark grows bigger?' : 'Which of these sharks grows the biggest?',
             answers: opts.map(s => ({ label: s.name, sp: s })), correct: opts.indexOf(big[0]),
             why: big.map(s => s.name + ': up to ' + fmtM(s.m)).join('. ') + '.' };
  }
  return null;
}
function makeWhere(lv, used) {
  if (lv === 2 && Math.random() < 0.35) {
    const sp = pick(HAB.ancient.ladder.filter(s => !used.has(s.id)));
    if (sp) {
      used.add(sp.id);
      const ks = shuffle(Object.keys(WHEN));
      return { text: 'When did ' + sp.name + ' live?', pic: { sp }, answers: ks.map(k => ({ label: WHEN[k] })),
               correct: ks.indexOf(sp.when), why: sp.where + '.' };
    }
  }
  if (used.size > SPECIES.length - 8) used.clear();
  const sp = pick(SPECIES.filter(s => s.hab !== 'ancient' && !used.has(s.id)));
  used.add(sp.id);
  const live = HABITATS.filter(h => h.id !== 'ancient');
  const wrong = shuffle(live.filter(h => h !== sp.home && !(sp.also || []).includes(h.id))).slice(0, lv === 2 ? 3 : 2);
  const opts = shuffle([sp.home, ...wrong]);
  return { text: 'Where would you find ' + aOrAn(sp.name) + '?', pic: { sp },
           answers: opts.map(h => ({ label: h.emoji + ' ' + h.name })), correct: opts.indexOf(sp.home),
           why: sp.name + ': ' + sp.where + '.' };
}
function makeFacts(lv, n) {
  const fits = f => lv === 0 ? f.d === 1 : lv === 1 ? f.d <= 2 : f.d >= 2;
  const pool = FACTS.map((f, i) => i).filter(i => fits(FACTS[i]));
  // the hardest questions for the level first, and ones not asked lately
  const want = lv === 0 ? 1 : lv === 1 ? 2 : 3;
  let fresh = pool.filter(i => !asked.has(i));
  if (fresh.length < n) { pool.forEach(i => asked.delete(i)); fresh = pool.slice(); }
  const best = shuffle(fresh.filter(i => FACTS[i].d === want)), rest = shuffle(fresh.filter(i => FACTS[i].d !== want));
  const chosen = [...best, ...rest].slice(0, n);
  chosen.forEach(i => asked.add(i)); store.set('sharkAsked', [...asked]);
  return chosen.map(i => {
    const f = FACTS[i], opts = shuffle([f.a, ...f.w]);
    return { text: f.q, answers: opts.map(a => ({ label: a })), correct: opts.indexOf(f.a), why: f.why };
  });
}
// one question for the streak, of a kind picked the way that level's quiz mixes them
function streakQ() {
  const lv = streakLevel(quiz.qs.length), plan = QUIZ_LEVELS[lv].plan;
  let r = Math.random() * plan.reduce((a, p) => a + p[1], 0), kind = plan[0][0];
  for (const [k, n] of plan) { r -= n; if (r < 0) { kind = k; break; } }
  const q = kind === 'fact' ? makeFacts(lv, 1)[0] : kind === 'pic' ? makePic(lv, quiz.used)
          : kind === 'size' ? makeSize(lv, quiz.used) : makeWhere(lv, quiz.used);
  quiz.qs.push(q || makeFacts(lv, 1)[0]);
}
function startStreak() {
  quiz = { lv: 3, streak: true, lives: STREAK, used: new Set(), qs: [], i: 0, score: 0, picked: -1 };
  streakQ();
  sfx.click(); setState('quiz'); askAloud();
}
function startQuiz(lv) {
  if (lv === 3) return startStreak();
  const used = new Set(), qs = [];
  for (const [kind, n] of QUIZ_LEVELS[lv].plan) {
    if (kind === 'fact') { qs.push(...makeFacts(lv, n)); continue; }
    for (let i = 0; i < n; i++) {
      const q = kind === 'pic' ? makePic(lv, used) : kind === 'size' ? makeSize(lv, used) : makeWhere(lv, used);
      if (q) qs.push(q);
    }
  }
  quiz = { lv, qs: shuffle(qs), i: 0, score: 0, picked: -1 };
  sfx.click(); setState('quiz'); askAloud();
}
const curQ = () => quiz.qs[quiz.i];
function askAloud(force) {
  const q = curQ(), ls = q.answers.map(a => a.label);
  speak(q.text + ' ' + ls.slice(0, -1).join(', ') + ', or ' + ls[ls.length - 1] + '?', force);
}
function answer(k) {
  const q = curQ();
  if (quiz.picked >= 0 || k >= q.answers.length) return;
  quiz.picked = k; stateT = t;
  const ok = k === q.correct;
  if (ok) { quiz.score++; sfx.right(); } else { sfx.wrong(); if (quiz.streak) quiz.lives--; }
  q.feedback = ok ? pick(['Yes!', 'Correct!', 'Great job!', 'You got it!', 'Fin-tastic!']) : 'Not quite! The answer is: ' + q.answers[q.correct].label;
  if (q.about) spot(q.about);
  speak(q.feedback + ' ' + q.why);
}
function nextQ() {
  sfx.click();
  quiz.i++; quiz.picked = -1; stateT = t;
  if (quiz.streak && quiz.lives > 0) streakQ();
  if (quiz.i < quiz.qs.length) { askAloud(); return; }
  const best = quizBest[quiz.lv] || 0;
  quiz.newBest = quiz.score > best;
  if (quiz.newBest) { quizBest[quiz.lv] = quiz.score; store.set('sharkQuizBest', quizBest); }
  setState('quizEnd');
  if (quizStars(quiz.score) >= 2) sfx.win();
  speak((quiz.streak ? 'You got ' + quiz.score + ' right! ' : 'You got ' + quiz.score + ' out of ' + quiz.qs.length + '! ') + quizCheer());
}
const quizStars = s => quiz.streak ? (s >= 25 ? 3 : s >= 15 ? 2 : s >= 6 ? 1 : 0) : s >= 10 ? 3 : s >= 7 ? 2 : s >= 4 ? 1 : 0;
function quizCheer() {
  const s = quiz.score;
  if (quiz.streak) return s >= 25 ? 'Incredible! You are a shark genius!' : s >= 15 ? 'Wow, that was a long streak!'
    : s >= 6 ? 'Great streak! The questions get harder the longer you go.' : 'Good try! Can you beat it next time?';
  if (s >= 10) return 'Perfect! You are a true ' + QUIZ_LEVELS[quiz.lv].name + '!';
  if (s >= 7) return 'Brilliant shark knowledge!';
  if (s >= 4) return 'Good swimming! Try again to get more stars.';
  return 'Keep exploring the Sharkopedia and try again!';
}

// ================= SHARKOPEDIA =================
let book = { from: 'menu', mode: 'look', tab: 0, sel: SPECIES[0], hint: '', hintT: 0 };
function openBook(mode, from) {
  hush();
  book.from = from || state; book.mode = mode; book.hint = ''; book.hintT = 0;
  if (state === 'play' || state === 'free') book.tab = hab.i;
  setState('book');
}
const tabOpen = i => i < LAST_HAB || isOpen(HABITATS[LAST_HAB]);

// ================= DRAWING: SHARKS =================
function tailLen(sp) { return sp.tail === 'thresher' ? 0.62 : sp.tail === 'long' ? 0.36 : 0.24; }
const frontOf = sp => sp.snout === 'saw' ? 0.81 : sp.snout === 'goblin' ? 0.7 : sp.whorl ? 0.55 : 0.5;

// the pectoral fin on one side (s = 1 or -1), and where its tip is
function finPath(sp, L, w, s) {
  const f = new Path2D();
  let tip;
  if (sp.wings) {
    f.moveTo(0.36 * L, s * w * 0.6);
    f.quadraticCurveTo(0.24 * L, s * (w + 0.3 * L), -0.04 * L, s * (w + 0.26 * L));
    f.lineTo(-0.06 * L, s * w * 0.8);
    tip = [-0.03 * L, s * (w + 0.25 * L)];
  } else if (sp.fins === 'long') {
    f.moveTo(0.2 * L, s * w * 0.7);
    f.quadraticCurveTo(0.08 * L, s * (w + 0.2 * L), -0.13 * L, s * (w + 0.3 * L));
    f.quadraticCurveTo(0.03 * L, s * (w + 0.05 * L), 0.02 * L, s * w * 0.8);
    tip = [-0.13 * L, s * (w + 0.3 * L)];
  } else if (sp.fins === 'round') {
    f.moveTo(0.22 * L, s * w * 0.7);
    f.quadraticCurveTo(0.2 * L, s * (w + 0.32 * L), -0.06 * L, s * (w + 0.27 * L));
    f.quadraticCurveTo(0.02 * L, s * (w + 0.06 * L), 0.02 * L, s * w * 0.8);
    tip = [-0.03 * L, s * (w + 0.25 * L)];
  } else {
    f.moveTo(0.22 * L, s * w * 0.7);
    f.quadraticCurveTo(0.12 * L, s * (w + 0.12 * L), -0.02 * L, s * (w + 0.19 * L));
    f.quadraticCurveTo(0.06 * L, s * (w + 0.03 * L), 0.04 * L, s * w * 0.8);
    tip = [-0.02 * L, s * (w + 0.19 * L)];
  }
  f.closePath();
  return { f, tip };
}

function drawShark(sp, x, y, L, ang, wag, sil = false, shadow = 0.18) {
  const w = 0.11 * L * (sp.hf || 1);
  const b = sp.nose === 'wide' ? 1.0 : sp.nose === 'blunt' ? 0.8 : 0.45;
  const dark = sil ? '#08182a' : shade(sp.body, -0.16);
  const tailWag = Math.sin(wag) * 0.35;
  const lw = Math.max(1, L * 0.008);

  ctx.save();
  ctx.translate(x, y);
  if (!sil && shadow > 0) { // shadow on the sea floor
    ctx.save(); ctx.translate(L * 0.06, L * 0.12); ctx.rotate(ang);
    ctx.fillStyle = `rgba(0,10,30,${shadow})`;
    ctx.beginPath(); ctx.ellipse(0, 0, L * 0.48, w * 1.5, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.rotate(ang);

  // pectoral and pelvic fins
  for (const s of [-1, 1]) {
    const { f, tip } = finPath(sp, L, w, s);
    ctx.fillStyle = dark; ctx.fill(f);
    if (sp.tips && !sil) { ctx.save(); ctx.clip(f); ctx.fillStyle = sp.tips; ctx.beginPath(); ctx.arc(tip[0], tip[1], 0.07 * L, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = dark; ctx.beginPath();
    const pv = sp.wings ? 0.1 * L : 0.06 * L;
    ctx.moveTo(-0.17 * L, s * w * 0.45); ctx.lineTo(-0.27 * L, s * (w * 0.45 + pv)); ctx.lineTo(-0.25 * L, s * w * 0.25);
    ctx.closePath(); ctx.fill();
  }

  // tail
  const tl = tailLen(sp);
  ctx.save(); ctx.translate(-0.41 * L, 0); ctx.rotate(tailWag);
  const tp = new Path2D();
  tp.moveTo(0.03 * L, -0.016 * L);
  tp.quadraticCurveTo(-tl * 0.4 * L, -0.055 * L, -tl * L, -0.025 * L);
  tp.lineTo(-tl * 0.88 * L, 0.012 * L);
  tp.quadraticCurveTo(-tl * 0.4 * L, 0.04 * L, 0.03 * L, 0.016 * L);
  tp.closePath();
  ctx.fillStyle = dark; ctx.fill(tp);
  if (sp.tips && !sil) { ctx.save(); ctx.clip(tp); ctx.fillStyle = sp.tips; ctx.beginPath(); ctx.arc(-tl * L, -0.02 * L, 0.05 * L, 0, 7); ctx.fill(); ctx.restore(); }
  ctx.restore();

  // snouts
  if (sp.snout === 'saw') {
    ctx.fillStyle = dark; ctx.fillRect(0.44 * L, -0.018 * L, 0.37 * L, 0.036 * L);
    ctx.fillStyle = sil ? dark : '#f2ecd8';
    for (let xx = 0.5 * L; xx < 0.8 * L; xx += 0.035 * L) for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(xx, s * 0.018 * L); ctx.lineTo(xx + 0.01 * L, s * 0.045 * L); ctx.lineTo(xx + 0.02 * L, s * 0.018 * L); ctx.fill();
    }
    if (!sil) { ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1, L * 0.006);
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0.62 * L, s * 0.018 * L); ctx.lineTo(0.6 * L, s * 0.07 * L); ctx.stroke(); } }
  } else if (sp.snout === 'goblin') {
    ctx.fillStyle = sil ? dark : shade(sp.body, 0.04);
    ctx.beginPath(); ctx.moveTo(0.42 * L, -0.05 * L); ctx.quadraticCurveTo(0.62 * L, -0.045 * L, 0.7 * L, 0);
    ctx.quadraticCurveTo(0.62 * L, 0.045 * L, 0.42 * L, 0.05 * L); ctx.fill();
  }

  // body
  const bp = new Path2D();
  bp.moveTo(0.5 * L, 0);
  bp.bezierCurveTo(0.5 * L, -w * b, 0.3 * L, -w, 0.08 * L, -w);
  bp.bezierCurveTo(-0.15 * L, -w, -0.3 * L, -0.035 * L, -0.42 * L, -0.016 * L);
  bp.lineTo(-0.42 * L, 0.016 * L);
  bp.bezierCurveTo(-0.3 * L, 0.035 * L, -0.15 * L, w, 0.08 * L, w);
  bp.bezierCurveTo(0.3 * L, w, 0.5 * L, w * b, 0.5 * L, 0);
  bp.closePath();
  if (sil) ctx.fillStyle = dark;
  else {
    const g = ctx.createLinearGradient(0, -w, 0, w);
    g.addColorStop(0, dark); g.addColorStop(0.45, shade(sp.body, 0.08)); g.addColorStop(1, dark);
    ctx.fillStyle = g;
  }
  if (sp.glow && !sil) { ctx.shadowColor = '#59f0ff'; ctx.shadowBlur = L * 0.5; }
  ctx.fill(bp); ctx.shadowBlur = 0;

  // frilly gills and the wobbegong's beard stick out past the body
  if (sp.frills) {
    ctx.strokeStyle = sil ? dark : shade(sp.body, -0.05); ctx.lineWidth = lw * 1.4;
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      ctx.beginPath(); ctx.arc((0.33 - k * 0.035) * L, s * w * 0.95, 0.02 * L, 0, 7); ctx.stroke();
    }
  }
  if (sp.beard) {
    ctx.strokeStyle = sil ? dark : shade(sp.body, -0.08); ctx.lineWidth = lw;
    for (let a = -1.35; a <= 1.36; a += 0.27) {
      const bx = 0.36 * L + Math.cos(a) * 0.13 * L, by = Math.sin(a) * w * 0.98, ox = Math.cos(a), oy = Math.sin(a);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + ox * 0.05 * L, by + oy * 0.05 * L);
      ctx.moveTo(bx + ox * 0.03 * L, by + oy * 0.03 * L); ctx.lineTo(bx + (ox - oy * 0.6) * 0.05 * L, by + (oy + ox * 0.6) * 0.05 * L);
      ctx.stroke();
    }
  }

  // markings
  if (!sil) {
    ctx.save(); ctx.clip(bp);
    const R = rng(sp.i * 977 + 13);
    if (sp.pattern === 'spots' || sp.pattern === 'epaulette') {
      ctx.fillStyle = sp.spot;
      for (let i = 0; i < 28; i++) { ctx.beginPath(); ctx.arc((R() * 0.85 - 0.38) * L, (R() * 2 - 1) * w, (0.01 + R() * 0.014) * L, 0, 7); ctx.fill(); }
      if (sp.pattern === 'epaulette') for (const s of [-1, 1]) {
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(0.16 * L, s * w * 0.55, 0.04 * L, 0, 7); ctx.fill();
        ctx.strokeStyle = '#f3e7cf'; ctx.lineWidth = Math.max(1, L * 0.01); ctx.stroke();
      }
    } else if (sp.pattern === 'stripes') {
      ctx.fillStyle = sp.spot; ctx.globalAlpha = 0.6;
      for (let xx = -0.34 * L; xx < 0.3 * L; xx += 0.055 * L) {
        ctx.beginPath(); ctx.moveTo(xx, -w); ctx.quadraticCurveTo(xx + 0.02 * L, 0, xx, w); ctx.lineTo(xx + 0.018 * L, w); ctx.quadraticCurveTo(xx + 0.038 * L, 0, xx + 0.018 * L, -w); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (sp.pattern === 'saddles') {
      ctx.fillStyle = sp.spot; ctx.globalAlpha = 0.75;
      for (let xx = -0.32 * L; xx < 0.34 * L; xx += 0.09 * L) { ctx.beginPath(); ctx.ellipse(xx, 0, 0.022 * L, w * 0.85, 0, 0, 7); ctx.fill(); }
      for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc((R() * 0.8 - 0.36) * L, (R() * 2 - 1) * w, 0.009 * L, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    } else if (sp.pattern === 'whale') {
      ctx.fillStyle = sp.spot;
      for (let xx = -0.4 * L; xx < 0.5 * L; xx += 0.04 * L)
        for (let yy = -w; yy < w; yy += 0.035 * L) { ctx.beginPath(); ctx.arc(xx + (R() - 0.5) * 0.015 * L, yy + (R() - 0.5) * 0.015 * L, 0.008 * L, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(232,240,245,.35)'; ctx.lineWidth = Math.max(1, L * 0.005);
      for (const s of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(0.35 * L, s * w); ctx.lineTo(-0.4 * L, s * w * 0.3); ctx.stroke(); }
    }
    if (sp.glow) {
      ctx.fillStyle = '#7ff7ff';
      for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc((R() * 0.8 - 0.35) * L, (R() * 2 - 1) * w * 0.9, 0.012 * L, 0, 7); ctx.fill(); }
    }
    if (sp.collar) { ctx.fillStyle = '#1a120c'; ctx.fillRect(0.27 * L, -w, 0.06 * L, 2 * w); }
    if (sp.gills) { // gill slits, on each side behind the head
      const basking = sp.gills === 'basking', n = basking ? 5 : sp.gills;
      ctx.strokeStyle = basking ? 'rgba(220,230,235,.55)' : shade(sp.body, -0.3); ctx.lineWidth = lw;
      for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
        const gx = (0.33 - k * (basking ? 0.035 : 0.022)) * L;
        ctx.beginPath(); ctx.moveTo(gx, s * w * (basking ? 0.15 : 0.62)); ctx.quadraticCurveTo(gx - 0.01 * L, s * w * 0.85, gx, s * w * 1.05); ctx.stroke();
      }
    }
    if (sp.lips) { ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = lw * 1.6; ctx.beginPath(); ctx.ellipse(0.47 * L, 0, 0.03 * L, w * 0.75, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); }
    ctx.restore();
  }

  // the back fin (seen from above)
  if (sp.anvil) {
    ctx.fillStyle = sil ? dark : shade(sp.body, -0.35);
    ctx.beginPath(); ctx.roundRect(-0.04 * L, -0.045 * L, 0.16 * L, 0.09 * L, 0.015 * L); ctx.fill();
    if (!sil) { ctx.fillStyle = 'rgba(240,235,210,.7)';
      for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc((-0.02 + (i % 6) * 0.025) * L, (i < 6 ? -0.018 : 0.018) * L, 0.006 * L, 0, 7); ctx.fill(); } }
  } else if (!sil) {
    ctx.fillStyle = shade(sp.body, -0.3);
    ctx.beginPath(); ctx.ellipse(0, 0, 0.09 * L, 0.02 * L, 0, 0, 7); ctx.fill();
    if (sp.tips || sp.finPatch) { ctx.fillStyle = sp.tips || '#eef2f4'; ctx.beginPath(); ctx.ellipse(-0.07 * L, 0, 0.025 * L, 0.012 * L, 0, 0, 7); ctx.fill(); }
    if (sp.spines) { ctx.fillStyle = '#e8e2cc'; ctx.beginPath(); ctx.moveTo(0.1 * L, 0); ctx.lineTo(0.06 * L, -0.012 * L); ctx.lineTo(0.06 * L, 0.012 * L); ctx.fill(); }
  }

  // Helicoprion's spiral of teeth, in the middle of its bottom jaw
  if (sp.whorl) drawWhorl(0.43 * L, 0, 0.1 * L, sil ? dark : '#ece3cc', sil ? dark : shade(sp.body, -0.4));

  // the sand tiger's ragged teeth poke out of the sides of its mouth
  if (sp.grin && !sil) {
    ctx.fillStyle = '#f4f0e2';
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      const tx = (0.475 - k * 0.022) * L, ty = s * w * (0.42 + k * 0.13);
      ctx.beginPath(); ctx.moveTo(tx - 0.007 * L, ty); ctx.lineTo(tx + 0.007 * L, ty); ctx.lineTo(tx + 0.004 * L, ty + s * 0.024 * L); ctx.fill();
    }
  }

  // hammerhead, and the bonnethead's little round shovel
  let eyeX = 0.39 * L, eyeY = w * (b > 0.9 ? 0.85 : 0.62);
  if (sp.head === 'hammer') {
    ctx.fillStyle = sil ? dark : sp.body;
    ctx.beginPath(); ctx.roundRect(0.4 * L, -0.21 * L, 0.085 * L, 0.42 * L, 0.035 * L); ctx.fill();
    eyeX = 0.44 * L; eyeY = 0.195 * L;
  } else if (sp.head === 'bonnet') {
    ctx.fillStyle = sil ? dark : sp.body;
    ctx.beginPath(); ctx.ellipse(0.43 * L, 0, 0.075 * L, 0.12 * L, 0, -Math.PI / 2, Math.PI / 2); ctx.lineTo(0.38 * L, 0.1 * L); ctx.lineTo(0.38 * L, -0.1 * L); ctx.fill();
    eyeX = 0.455 * L; eyeY = 0.1 * L;
  }
  if (!sil) {
    if (sp.barbels) {
      ctx.strokeStyle = dark; ctx.lineWidth = lw;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0.49 * L, s * 0.02 * L); ctx.quadraticCurveTo(0.54 * L, s * 0.02 * L, 0.56 * L, s * 0.04 * L); ctx.stroke(); }
    }
    const er = Math.max(1.4, 0.017 * L);
    for (const s of [-1, 1]) {
      ctx.fillStyle = sp.eye || '#0a0a0a'; ctx.beginPath(); ctx.arc(eyeX, s * eyeY, er, 0, 7); ctx.fill();
      if (L > 70) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(eyeX + er * 0.3, s * eyeY - er * 0.3, er * 0.35, 0, 7); ctx.fill(); }
    }
  }
  ctx.restore();
}

// a spiral of teeth (Helicoprion's tooth whorl), r across, new big teeth on the outside
function drawWhorl(x, y, r, tooth, line, lw = Math.max(1, r * 0.05)) {
  const turns = 2.6, end = turns * 2 * Math.PI, at = a => r * 0.12 + r * 0.74 * a / end;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = line; ctx.beginPath(); ctx.arc(0, 0, at(end), 0, 7); ctx.fill();
  ctx.fillStyle = tooth;
  for (let a = 0.6; a < end; a += 0.5 + 0.12 * (end - a) / end) {   // closer together near the middle
    const rr = at(a), h = r * 0.07 + rr * 0.32, c = Math.cos(a), sn = Math.sin(a), tc = -sn, ts = c;
    ctx.beginPath();
    ctx.moveTo(c * rr - tc * h * 0.45, sn * rr - ts * h * 0.45);
    ctx.lineTo(c * (rr + h) + tc * h * 0.25, sn * (rr + h) + ts * h * 0.25);   // pointing out, bent forward
    ctx.lineTo(c * rr + tc * h * 0.45, sn * rr + ts * h * 0.45);
    ctx.fill();
  }
  ctx.strokeStyle = tooth; ctx.lineWidth = lw; ctx.beginPath();
  for (let a = 0; a <= end; a += 0.1) { const rr = at(a); a ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(rr, 0); }
  ctx.stroke();
  ctx.restore();
}

// draw a shark scaled to fit a box (for cards and pictures)
function drawSharkFit(sp, cx, cy, maxW, maxH, wag, sil) {
  const front = frontOf(sp), back = 0.41 + tailLen(sp);
  const L = Math.min(maxW / (front + back), maxH / (sp.wings || sp.fins ? 0.8 : 0.66));
  drawShark(sp, cx + (back - front) / 2 * L, cy, L, 0, wag, sil, 0);
}

// ================= DRAWING: OTHER ANIMALS =================
function drawFood(f) {
  ctx.save(); ctx.translate(f.x, f.y);
  const l = f.len;
  if (f.kind === 'plankton') {
    ctx.shadowColor = '#b6ff8a'; ctx.shadowBlur = 8; ctx.fillStyle = '#c9ff9e';
    for (let k = 0; k < 8; k++) {
      const a = k * 0.8 + f.wig * 0.1, rr = l * (0.15 + (k % 3) * 0.1);
      ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, Math.max(1.5, l * 0.05), 0, 7); ctx.fill();
    }
    ctx.shadowBlur = 0; ctx.restore(); return;
  }
  ctx.rotate(f.ang);
  if (f.kind === 'fish' || f.kind === 'sardine' || f.kind === 'lanternfish') {
    const c = f.kind === 'sardine' ? '#cfd8dc' : f.kind === 'lanternfish' ? '#3a4656' : `hsl(${f.hue},85%,60%)`;
    const c2 = f.kind === 'sardine' ? '#546e7a' : f.kind === 'lanternfish' ? '#222c38' : `hsl(${f.hue},85%,38%)`;
    ctx.fillStyle = c;
    ctx.save(); ctx.translate(-l * 0.32, 0); ctx.rotate(Math.sin(f.wig) * 0.4);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-l * 0.28, -l * 0.18); ctx.lineTo(-l * 0.28, l * 0.18); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, 0, l * 0.38, f.kind === 'sardine' ? l * 0.12 : l * 0.16, 0, 0, 7); ctx.fill();
    ctx.fillStyle = c2; ctx.fillRect(-l * 0.25, -l * 0.025, l * 0.4, l * 0.05);
    if (f.kind === 'lanternfish') {
      ctx.fillStyle = '#8ff6ff'; ctx.shadowColor = '#59f0ff'; ctx.shadowBlur = 6;
      for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(l * (0.2 - k * 0.1), s * l * 0.09, Math.max(1, l * 0.03), 0, 7); ctx.fill(); }
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#111';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(l * 0.24, s * l * 0.08, Math.max(1, l * 0.035), 0, 7); ctx.fill(); }
  } else if (f.kind === 'shrimp') {
    ctx.fillStyle = hab.dark ? '#e53935' : '#ff8a65';
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(l * (0.25 - k * 0.15), Math.sin(f.wig + k) * l * 0.03, l * 0.1, l * 0.08 - k * l * 0.01, 0, 0, 7); ctx.fill(); }
    ctx.strokeStyle = hab.dark ? '#ff8a80' : '#ffb199'; ctx.lineWidth = 1;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(l * 0.32, 0); ctx.quadraticCurveTo(l * 0.5, s * l * 0.05, l * 0.62, s * l * 0.18); ctx.stroke(); }
  } else if (f.kind === 'crab') {
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = Math.max(1.5, l * 0.05);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const lx = l * (-0.12 + k * 0.1), sw = Math.sin(f.wig + k) * l * 0.04;
      ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx - l * 0.05 + sw, s * l * 0.32); ctx.stroke();
    }
    ctx.fillStyle = '#e74c3c';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(l * 0.28, s * l * 0.2, l * 0.09, 0, 7); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(0, 0, l * 0.22, l * 0.28, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#111';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(l * 0.2, s * l * 0.07, Math.max(1, l * 0.035), 0, 7); ctx.fill(); }
  } else if (f.kind === 'ammonite') {
    ctx.strokeStyle = '#a0522d'; ctx.lineWidth = Math.max(1, l * 0.03);
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath(); ctx.moveTo(l * 0.2, k * l * 0.04);
      ctx.quadraticCurveTo(l * 0.38, k * l * 0.06 + Math.sin(f.wig + k) * l * 0.04, l * 0.48, k * l * 0.08); ctx.stroke();
    }
    ctx.fillStyle = '#e0c9a6'; ctx.beginPath(); ctx.arc(0, 0, l * 0.26, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = Math.max(1, l * 0.03); ctx.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.2) { const rr = l * 0.25 * a / (Math.PI * 5); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.stroke();
  } else { // squid
    ctx.strokeStyle = '#b066f0'; ctx.lineWidth = Math.max(1, l * 0.025);
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath(); ctx.moveTo(-l * 0.02, k * l * 0.03);
      for (let s = 1; s <= 4; s++) ctx.lineTo(-l * 0.02 - s * l * 0.1, k * l * 0.04 + Math.sin(f.wig + s + k) * l * 0.03);
      ctx.stroke();
    }
    ctx.fillStyle = '#c77dff';
    ctx.beginPath(); ctx.moveTo(l * 0.45, 0);
    ctx.quadraticCurveTo(l * 0.2, -l * 0.13, -l * 0.04, -l * 0.1); ctx.lineTo(-l * 0.04, l * 0.1);
    ctx.quadraticCurveTo(l * 0.2, l * 0.13, l * 0.45, 0); ctx.fill();
    ctx.fillStyle = '#111';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(0, s * l * 0.07, Math.max(1, l * 0.03), 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

function drawJelly(j) {
  const [cr, cg, cb] = hab.jelly.rgb, rgba = a => `rgba(${cr},${cg},${cb},${a})`;
  const r = j.r * (1 + Math.sin(j.p * 3) * 0.08);
  ctx.save(); ctx.translate(j.x, j.y);
  if (hab.jelly.kind === 'manowar') {
    ctx.strokeStyle = rgba(0.6); ctx.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      ctx.beginPath(); ctx.moveTo((k - 2.5) * r * 0.25, r * 0.2);
      for (let s = 1; s <= 5; s++) ctx.lineTo((k - 2.5) * r * 0.25 + Math.sin(j.p + s + k) * 4, r * 0.2 + s * r * 0.45);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(0.75); ctx.beginPath(); ctx.ellipse(0, 0, r * 1.1, r * 0.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(220,150,255,.8)'; ctx.beginPath(); ctx.ellipse(0, -r * 0.2, r * 0.8, r * 0.18, 0, 0, 7); ctx.fill();
    ctx.restore(); return;
  }
  ctx.strokeStyle = rgba(0.55); ctx.lineWidth = 2;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 + Math.sin(j.p + k) * 0.2;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
    ctx.quadraticCurveTo(Math.cos(a + 0.3) * r * 1.5, Math.sin(a + 0.3) * r * 1.5, Math.cos(a) * r * 2, Math.sin(a) * r * 2);
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
  g.addColorStop(0, 'rgba(255,235,245,.9)'); g.addColorStop(1, rgba(0.45));
  if (hab.dark) { ctx.shadowColor = rgba(1); ctx.shadowBlur = 16; }
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = rgba(0.7); ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, 7); ctx.stroke();
  ctx.restore();
}

function drawHook(k) {
  const y = hookY(k);
  ctx.strokeStyle = 'rgba(235,240,245,.7)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(k.x, 0); ctx.lineTo(k.x, y - 10); ctx.stroke();
  ctx.strokeStyle = '#c9d2da'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(k.x, y - 12); ctx.lineTo(k.x, y + 4); ctx.arc(k.x - 8, y + 4, 8, 0, Math.PI * 0.95); ctx.stroke();
  ctx.fillStyle = '#c9d2da'; ctx.beginPath(); ctx.moveTo(k.x - 16, y + 5); ctx.lineTo(k.x - 13, y - 4); ctx.lineTo(k.x - 11, y + 4); ctx.fill();
  ctx.fillStyle = 'rgba(220,40,40,.9)'; ctx.beginPath(); ctx.arc(k.x, y - 16, 4, 0, 7); ctx.fill();   // a red bead, so it's easy to see
}

function nameTag(text, x, y, color) {
  ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 14;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 16, w, 21, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(text, x, y - 1);
}
const TAG = { danger: 'rgba(200,30,30,.85)', small: 'rgba(20,90,170,.85)', friend: 'rgba(20,130,80,.85)' };

// ================= DRAWING: PLACES =================
// Each place's sea floor is made once, the same every time.
const DECOR = {};
function decorFor(h) {
  if (DECOR[h.id]) return DECOR[h.id];
  const R = rng(h.i * 101 + 5), r = (a, b) => a + R() * (b - a);
  const d = { sand: [], rocks: [], corals: [], kelp: [], urchins: [], snow: [], shells: [], lilies: [], grass: [], starfish: [], ice: [] };
  const n = (k, f) => Array.from({ length: k }, f);
  if (!['open', 'deep', 'cold'].includes(h.id)) d.sand = n(h.id === 'sandy' ? 16 : 9, () => ({ x: r(0, W), y: r(60, H), rx: r(60, 170), ry: r(30, 80) }));
  if (h.id !== 'open') d.rocks = n(h.id === 'kelp' ? 12 : h.id === 'sandy' ? 4 : 9, () => ({ x: r(0, W), y: r(80, H), r: r(8, h.id === 'kelp' || h.id === 'cold' ? 26 : 20) }));
  if (h.id === 'sandy') {
    d.grass = n(18, (_, i) => ({ x: i < 9 ? r(0, 170) : r(W - 170, W), y: r(90, H), p: r(0, 6), h: r(14, 26) }));
    d.starfish = n(6, () => ({ x: r(40, W - 40), y: r(100, H - 20), r: r(7, 11), a: r(0, 6), hue: r(10, 40) }));
  }
  if (h.id === 'cold') {
    d.ice = n(7, (_, i) => { const left = i % 2 === 0, R2 = rng(i * 17 + 3);
      return { x: left ? r(-30, 50) : r(W - 50, W + 30), y: r(70, H), r: r(40, 75), pts: Array.from({ length: 9 }, () => 0.7 + R2() * 0.35) }; });
    d.snow = n(45, () => ({ x: r(0, W), y: r(0, H), s: r(0.15, 0.45), p: r(0, 6), r: r(1, 2.4) }));
  }
  if (h.id === 'reef') d.corals = n(16, (_, i) => ({ x: i < 8 ? r(0, 150) : r(W - 150, W), y: r(H - 170, H + 10), r: r(12, 28),
                                                     hue: [350, 18, 285, 320, 45, 170][i % 6], seed: i }));
  if (h.id === 'kelp') {
    d.kelp = n(8, (_, i) => { const left = i % 2 === 0; return { x: left ? r(-20, 60) : r(W - 60, W + 20), y: r(80, H),
      a: (left ? 0 : Math.PI) + r(-0.5, 0.5), len: r(220, 420), p: r(0, 6) }; });
    d.urchins = n(10, () => ({ x: r(0, W), y: r(90, H), r: r(5, 9) }));
  }
  if (h.id === 'deep' || h.id === 'open') d.snow = n(h.id === 'deep' ? 70 : 30, () => ({ x: r(0, W), y: r(0, H), s: r(0.1, 0.4), p: r(0, 6), r: r(0.8, 2) }));
  if (h.id === 'deep') d.rocks = n(6, () => ({ x: r(0, W), y: r(80, H), r: r(10, 26) }));
  if (h.id === 'ancient') {
    d.shells = n(9, () => ({ x: r(0, W), y: r(90, H), r: r(7, 15), a: r(0, 6) }));
    d.lilies = n(10, (_, i) => ({ x: i < 5 ? r(0, 140) : r(W - 140, W), y: r(100, H), r: r(14, 24), a: r(0, 6) }));
  }
  return (DECOR[h.id] = d);
}

function drawOcean(h) {
  const d = decorFor(h);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, h.top); g.addColorStop(1, h.bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = h.id === 'ancient' ? 'rgba(230,210,160,.16)' : h.id === 'sandy' ? 'rgba(255,240,190,.2)' : 'rgba(240,220,170,.14)';
  for (const s of d.sand) { ctx.beginPath(); ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = h.id === 'deep' ? 'rgba(40,50,60,.6)' : h.id === 'cold' ? 'rgba(70,90,108,.7)' : 'rgba(25,60,85,.7)';
  for (const r of d.rocks) { ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.75, 0, 0, 7); ctx.fill(); }
  for (const g of d.grass) { // seagrass, swaying
    ctx.strokeStyle = 'rgba(60,150,80,.6)'; ctx.lineWidth = 3;
    for (let k = -2; k <= 2; k++) {
      const sway = Math.sin(t * 0.03 + g.p + k) * 4;
      ctx.beginPath(); ctx.moveTo(g.x + k * 3, g.y); ctx.quadraticCurveTo(g.x + k * 5 + sway, g.y - g.h * 0.6, g.x + k * 7 + sway * 1.6, g.y - g.h); ctx.stroke();
    }
  }
  for (const f of d.starfish) {
    ctx.fillStyle = `hsla(${f.hue},85%,58%,.85)`; ctx.beginPath();
    for (let k = 0; k < 10; k++) { const a = f.a + k * Math.PI / 5, rr = k % 2 ? f.r * 0.4 : f.r; ctx.lineTo(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr); }
    ctx.fill();
  }
  for (const c of d.ice) { // icebergs round the edges
    ctx.beginPath();
    c.pts.forEach((k, i) => { const a = i / c.pts.length * Math.PI * 2; ctx.lineTo(c.x + Math.cos(a) * c.r * k, c.y + Math.sin(a) * c.r * k * 0.8); });
    ctx.fillStyle = 'rgba(225,242,252,.9)'; ctx.fill();
    ctx.fillStyle = 'rgba(160,205,230,.6)'; ctx.beginPath(); ctx.ellipse(c.x + c.r * 0.15, c.y + c.r * 0.12, c.r * 0.45, c.r * 0.3, 0.4, 0, 7); ctx.fill();
  }
  for (const c of d.corals) {
    const R = rng(c.seed * 31 + 7);
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = `hsla(${c.hue},70%,${55 + R() * 15}%,.85)`;
      ctx.beginPath(); ctx.arc(c.x + (R() - 0.5) * c.r * 2, c.y + (R() - 0.5) * c.r * 2, c.r * (0.35 + R() * 0.4), 0, 7); ctx.fill();
    }
  }
  for (const u of d.urchins) {
    ctx.strokeStyle = '#6a1b9a'; ctx.lineWidth = 1.5;
    for (let a = 0; a < 6.28; a += 0.5) { ctx.beginPath(); ctx.moveTo(u.x, u.y); ctx.lineTo(u.x + Math.cos(a) * u.r * 1.7, u.y + Math.sin(a) * u.r * 1.7); ctx.stroke(); }
    ctx.fillStyle = '#4a148c'; ctx.beginPath(); ctx.arc(u.x, u.y, u.r, 0, 7); ctx.fill();
  }
  for (const s of d.shells) {
    ctx.strokeStyle = 'rgba(120,90,60,.7)'; ctx.lineWidth = 2; ctx.fillStyle = 'rgba(225,205,170,.7)';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.25) { const rr = s.r * a / (Math.PI * 5); ctx.lineTo(s.x + Math.cos(a + s.a) * rr, s.y + Math.sin(a + s.a) * rr); }
    ctx.stroke();
  }
  for (const l of d.lilies) { // crinoids: sea lilies, seen from above
    ctx.strokeStyle = 'rgba(230,140,120,.75)'; ctx.lineWidth = 3;
    for (let k = 0; k < 5; k++) {
      const a = l.a + k * 1.256 + Math.sin(t * 0.02 + k) * 0.08;
      ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.quadraticCurveTo(l.x + Math.cos(a + 0.3) * l.r * 0.7, l.y + Math.sin(a + 0.3) * l.r * 0.7, l.x + Math.cos(a) * l.r, l.y + Math.sin(a) * l.r); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(200,100,90,.9)'; ctx.beginPath(); ctx.arc(l.x, l.y, 4, 0, 7); ctx.fill();
  }
  for (const k of d.kelp) { // kelp lying out along the surface, swaying
    let x = k.x, y = k.y;
    const ca = Math.cos(k.a), sa = Math.sin(k.a), seg = 18;
    ctx.strokeStyle = 'rgba(120,100,30,.55)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y);
    const pts = [];
    for (let i = 1; i * seg < k.len; i++) {
      const wv = Math.sin(i * 0.45 + t * 0.025 + k.p) * 10;
      const px = k.x + ca * i * seg - sa * wv, py = k.y + sa * i * seg + ca * wv;
      ctx.lineTo(px, py); pts.push([px, py, i]);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(160,135,45,.5)';
    for (const [px, py, i] of pts) if (i % 2 === 0) {
      const s = i % 4 === 0 ? 1 : -1;
      ctx.beginPath(); ctx.ellipse(px - sa * s * 12, py + ca * s * 12, 13, 5, k.a + s * 0.6, 0, 7); ctx.fill();
    }
  }
  if (h.id === 'open' || h.id === 'sandy') { // sunbeams
    ctx.fillStyle = 'rgba(255,255,255,.045)';
    for (let i = 0; i < 6; i++) {
      const x = ((i * 230 + t * 0.15) % (W + 400)) - 200;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 90, 0); ctx.lineTo(x + 260, H); ctx.lineTo(x + 140, H); ctx.fill();
    }
  }
  for (const s of d.snow) { // marine snow drifting down
    ctx.fillStyle = h.id === 'deep' ? 'rgba(220,235,255,.35)' : h.id === 'cold' ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.25)';
    const y = (s.y + t * s.s) % H, x = s.x + Math.sin(t * 0.01 + s.p) * 8;
    ctx.beginPath(); ctx.arc(x, y, s.r, 0, 7); ctx.fill();
  }
  if (h.id !== 'deep') {
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 40) ctx.lineTo(x, i * 55 + Math.sin(x * 0.015 + t * 0.02 + i) * 12);
      ctx.stroke();
    }
  }
}

// the deep sea is dark, except round you (bigger if you glow)
function drawDark() {
  const R = 200 + (me.glow ? 70 : 0);
  const g = ctx.createRadialGradient(player.x, player.y, R * 0.45, player.x, player.y, R);
  g.addColorStop(0, 'rgba(1,4,10,0)'); g.addColorStop(1, 'rgba(1,4,10,.93)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // glowing animals show through the dark
  for (const f of food) if (f.kind === 'lanternfish' || f.kind === 'plankton') {
    ctx.fillStyle = f.kind === 'plankton' ? 'rgba(180,255,140,.45)' : 'rgba(120,240,255,.5)';
    ctx.beginPath(); ctx.arc(f.x, f.y, 3, 0, 7); ctx.fill();
  }
  for (const j of jellies) { ctx.fillStyle = 'rgba(255,90,100,.35)'; ctx.beginPath(); ctx.arc(j.x, j.y, j.r * 0.8, 0, 7); ctx.fill(); }
  for (const k of hooks) { ctx.fillStyle = `rgba(230,240,250,${0.45 + 0.3 * Math.sin(t * 0.15)})`; ctx.beginPath(); ctx.arc(k.x - 4, hookY(k), 6, 0, 7); ctx.fill(); }
  for (const r of rivals) {
    const L = lenOf(r.sp), ex = r.x + Math.cos(r.ang) * L * 0.39, ey = r.y + Math.sin(r.ang) * L * 0.39;
    ctx.fillStyle = r.sp.eye ? 'rgba(125,255,138,.8)' : r.sp.glow ? 'rgba(127,247,255,.7)' : 'rgba(255,255,255,.35)';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(ex - Math.sin(r.ang) * s * L * 0.06, ey + Math.cos(r.ang) * s * L * 0.06, 2.2, 0, 7); ctx.fill(); }
  }
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    if (p.text) { ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = p.c; ctx.fillText(p.text, p.x, p.y); }
    else { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

// ================= DRAWING: BUTTONS AND PANELS =================
function button(r, label, fn, o = {}) {
  const hov = inRect(mouse, r) && !o.off;
  ctx.fillStyle = o.off ? 'rgba(255,255,255,.08)' : o.bg ? o.bg : hov ? '#ffd166' : '#f4b942';
  ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, o.radius || 12); ctx.fill();
  if (o.ring) { ctx.strokeStyle = o.ring; ctx.lineWidth = 4; ctx.stroke(); }
  ctx.fillStyle = o.fg || (o.off ? 'rgba(255,255,255,.4)' : '#3a2500'); ctx.textAlign = 'center';
  const size = o.size || 18;
  if (o.sub) {
    fitText(label, r.x + r.w / 2, r.y + r.h / 2 - 2, r.w - 16, size);
    ctx.globalAlpha = 0.85; fitText(o.sub, r.x + r.w / 2, r.y + r.h / 2 + 20, r.w - 14, 14, 'normal'); ctx.globalAlpha = 1;
  } else {
    ctx.font = `bold ${size}px system-ui`;
    const ls = lines(label, r.w - 20);
    if (ls.length > 1) {
      const s2 = Math.round(size * 0.88); ctx.font = `bold ${s2}px system-ui`;
      const l2 = lines(label, r.w - 20).slice(0, 2);
      l2.forEach((l, i) => ctx.fillText(l, r.x + r.w / 2, r.y + r.h / 2 + s2 * 0.35 + (i - 0.5) * (s2 + 3)));
    } else ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + size * 0.35);
  }
  if (fn && !o.off) hits.push({ r, fn });
}
const smallBtn = { bg: 'rgba(255,255,255,.15)', fg: '#e8f7ff', size: 14, radius: 8 };
function backButton(fn = goBack) { button({ x: 14, y: 14, w: 90, h: 34 }, '◀ Back', () => { sfx.click(); fn(); }, smallBtn); }
function speakButton(x, y, fn) { button({ x, y, w: 50, h: 34 }, '\u{1F50A}', fn, { ...smallBtn, size: 18 }); }
function muteButton(x, y) { button({ x, y, w: 70, h: 30 }, muted ? '\u{1F507} Off' : '\u{1F50A} On', toggleMute, { ...smallBtn, size: 13 }); }
function bookButton(x, y) { button({ x, y, w: 140, h: 32 }, 'Sharkopedia', () => { sfx.click(); openBook('look'); }, { size: 15, radius: 8 }); }

function heart(x, y, full) {
  ctx.fillStyle = full ? '#ff4d6d' : 'rgba(255,255,255,.2)';
  ctx.beginPath(); ctx.moveTo(x, y + 7);
  ctx.bezierCurveTo(x - 13, y - 3, x - 7, y - 13, x, y - 5);
  ctx.bezierCurveTo(x + 7, y - 13, x + 13, y - 3, x, y + 7); ctx.fill();
}
function star(x, y, r, full, empty = 'rgba(255,255,255,.18)') {
  ctx.fillStyle = full ? '#ffd166' : empty;
  ctx.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.fill();
}
function panel(x, y, w, h, a = 0.6) { ctx.fillStyle = `rgba(0,25,50,${a})`; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); }
function dim(a = 0.75) { ctx.fillStyle = `rgba(2,20,40,${a})`; ctx.fillRect(0, 0, W, H); }
function prompt(text, y) {
  ctx.font = 'bold 24px system-ui'; ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(255,214,102,${0.6 + 0.4 * Math.sin(t / 8)})`;
  ctx.fillText(text, W / 2, y);
}
function title(text, y, size = 34, color = '#ffd166') {
  ctx.textAlign = 'center'; ctx.fillStyle = color; fitText(text, W / 2, y, W - 260, size);
}

// ================= SCREENS =================
function drawHUD() {
  const grow = state !== 'free';
  panel(10, 8, W - 20, 44);
  button({ x: 16, y: 14, w: 44, h: 32 }, '◀', () => { sfx.click(); goBack(); }, { ...smallBtn, size: 16 });
  ctx.textAlign = 'left'; ctx.fillStyle = '#e8f7ff';
  fitText(me.name, 70, 37, 210, 18);
  if (grow) {
    const bx = 290, bw = 190;
    ctx.fillStyle = '#bfe4ff';
    fitText(DIFFS[diff].name + ' ' + starText(diff + 1) + '  ' + (me.rung < hab.ladder.length - 1 ? 'Next: ' + hab.ladder[me.rung + 1].name : 'Top shark of the ' + hab.name + '!'), bx, 24, bw, 11, 'normal');
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.roundRect(bx, 30, bw, 12, 6); ctx.fill();
    ctx.fillStyle = '#5eead4'; ctx.beginPath(); ctx.roundRect(bx, 30, Math.max(6, bw * Math.min(1, xp / need(me))), 12, 6); ctx.fill();
    for (let i = 0; i < 3; i++) heart(508 + i * 28, 30, i < hearts);
  } else {
    ctx.fillStyle = '#bfe4ff'; fitText('Free swim: ' + hab.emoji + ' ' + hab.name, 290, 36, 290, 15, 'normal');
  }
  ctx.textAlign = 'left'; ctx.fillStyle = '#e8f7ff'; ctx.font = 'bold 15px system-ui';
  ctx.fillText('Found: ' + seen.size + '/' + SPECIES.length, 598, 36);
  muteButton(718, 15);
  bookButton(800, 14);
}

function drawMessage() {
  if (bubble) {
    panel(40, H - 112, W - 80, 98, 0.85);
    drawSharkFit(bubble.sp, 120, H - 63, 130, 70, t * 0.1, false);
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166'; fitText(bubble.sp.name, 200, H - 84, 560, 19);
    ctx.fillStyle = '#fff'; ctx.font = '17px system-ui';
    wrapText(bubble.fact, 200, H - 60, 610, 21);
    speakButton(W - 106, H - 100, () => speak(bubble.sp.name + '. ' + bubble.fact, true));
    return;
  }
  if (msgT <= 0 || !msg) return;
  ctx.globalAlpha = Math.min(1, msgT / 30);
  ctx.font = 'bold 21px system-ui'; ctx.textAlign = 'center';
  const w = Math.min(W - 40, ctx.measureText(msg).width + 40);
  panel(W / 2 - w / 2, H - 60, w, 42, 0.78);
  ctx.fillStyle = '#fff'; fitText(msg, W / 2, H - 32, w - 30, 21);
  ctx.globalAlpha = 1;
}

function drawWater() {
  drawOcean(hab);
  for (const f of food) drawFood(f);
  for (const j of jellies) drawJelly(j);
  for (const k of hooks) drawHook(k);
  for (const r of rivals) drawShark(r.sp, r.x, r.y, lenOf(r.sp), r.ang, r.wag, false, hab.shadow);
  if (!(state === 'play' && invuln > 0 && Math.floor(invuln / 6) % 2)) {
    drawShark(me, player.x, player.y, lenOf(me) * (1 + chompT * 0.012), player.ang, player.wag, false, hab.shadow);
  }
  if (hab.dark) drawDark();
  for (const r of rivals) nameTag(r.sp.name, r.x, r.y - lenOf(r.sp) * 0.22 - 8,
                                  state === 'free' ? TAG.friend : r.danger ? TAG.danger : TAG.small);
  drawParticles();
  drawHUD();
  drawMessage();
}

function drawMenu() {
  drawOcean(HABITATS[0]);
  for (const p of parade) drawShark(p.sp, p.x, p.y, lenOf(p.sp), p.dir > 0 ? 0 : Math.PI, p.wag);
  dim(0.55);
  ctx.textAlign = 'center';
  ctx.font = 'bold 62px system-ui'; ctx.fillStyle = '#7fe0ff';
  ctx.fillText('SHARK REEF', W / 2, 100);
  ctx.font = '21px system-ui'; ctx.fillStyle = '#e8f7ff';
  ctx.fillText('Swim, grow, explore, and become a shark expert!', W / 2, 140);
  const bw = 330, bh = 70, gx = 12, x0 = W / 2 - bw - gx / 2, y0 = 172, x1 = x0 + bw + gx, row = bh + gx;
  const go = s => () => { sfx.click(); setState(s); };
  const items = [
    ['\u{1F988} Swim & Grow', go('levels'), 'Eat, grow, and visit ' + HABITATS.length + ' places', null],
    ['\u2753 Shark Quiz', go('quizMenu'), 'How much do you know?', '#7fd8ff'],
    ['\u2694\uFE0F Shark Arena', go('arenaMenu'), 'Battles and Shark Trumps', '#ff9ec4'],
    ['\u{1F3DB}\uFE0F Shark Tunnel', () => startTunnel(), 'Spot sharks swimming over you', '#9fb8ff'],
    ['\u{1FAA3} Aquarium Keeper', go('keeperMenu'), 'Feed and look after the sharks', '#ffe08a'],
    ['\u{1F9B7} Shark Dentist', go('dentMenu'), 'Clean teeth and find the right tooth', '#e6b3ff'],
    ['\u{1F30A} Free Swim', () => { sfx.click(); openBook('pick'); }, 'Be any shark you have found', '#8ee6b0'],
    ['\u{1F4D6} Sharkopedia', () => { sfx.click(); openBook('look'); }, 'Read all about your sharks', '#ffb38a'],
  ];
  items.forEach(([label, fn, sub, bg], i) =>
    button({ x: i % 2 ? x1 : x0, y: y0 + Math.floor(i / 2) * row, w: bw, h: bh }, label, fn, { size: 23, sub, bg }));
  ctx.font = '17px system-ui'; ctx.fillStyle = 'rgba(232,247,255,.85)'; ctx.textAlign = 'center';
  ctx.fillText('Sharks found: ' + seen.size + ' of ' + SPECIES.length, W / 2, 517);
  muteButton(W / 2 - 170, 534);
  button({ x: W / 2 - 90, y: 534, w: 260, h: 30 }, 'Read to me: ' + (readAloud ? 'On' : 'Off'),
         () => { readAloud = !readAloud; store.set('sharkReadAloud', readAloud); if (readAloud) speak('I will read to you!'); else hush(); },
         { ...smallBtn, size: 13 });
}

// two rows: 4 places on top, the rest below
function levelRect(i) {
  const w = 206, h = 192, gap = 14, row = i < 4 ? 0 : 1, inRow = row ? HABITATS.length - 4 : 4, col = row ? i - 4 : i;
  return { x: W / 2 - (inRow * w + (inRow - 1) * gap) / 2 + col * (w + gap), y: 96 + row * (h + gap), w, h };
}
function drawLevels() {
  drawOcean(HABITATS[0]); dim(0.7);
  backButton();
  title('Where do you want to swim?', 62);
  HABITATS.forEach((h, i) => {
    const r = levelRect(i), open = isOpen(h), found = h.ladder.filter(s => seen.has(s.id)).length, st = stars[h.id] || 0;
    const fn = open ? () => chooseLevel(h) : () => sfx.wrong();
    ctx.save();
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.clip();
    const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, h.top); g.addColorStop(1, h.bottom);
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    if (open) {
      const top = h.ladder[h.ladder.length - 1];
      drawSharkFit(top, r.x + r.w / 2, r.y + 78, r.w - 40, 66, t * 0.1, !seen.has(top.id));
    } else { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(r.x, r.y, r.w, r.h); }
    ctx.restore();
    if (inRect(mouse, r) && open) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.stroke(); }
    ctx.textAlign = 'center';
    if (open) { ctx.font = '26px system-ui'; ctx.textAlign = 'left'; ctx.fillText(h.emoji, r.x + 10, r.y + 34); ctx.textAlign = 'center'; }
    else { ctx.font = '40px system-ui'; ctx.fillText('\u{1F512}', r.x + r.w / 2, r.y + 70); }
    ctx.fillStyle = '#fff'; fitText(open || i < LAST_HAB ? h.name : 'Secret!', r.x + r.w / 2, r.y + 138, r.w - 16, 20);
    if (open) {
      for (let k = 0; k < 3; k++) star(r.x + r.w / 2 - 26 + k * 26, r.y + 158, 10, k < st);
      ctx.font = 'bold 13px system-ui'; ctx.fillStyle = '#ffd166';
      ctx.fillText('Sharks found: ' + found + '/' + h.ladder.length, r.x + r.w / 2, r.y + 184);
    } else {
      ctx.font = '14px system-ui'; ctx.fillStyle = '#d6efff';
      wrapText('Finish the ' + HABITATS[i - 1].name + ' to open this place.', r.x + r.w / 2, r.y + 162, r.w - 24, 17);
    }
    hits.push({ r, fn });
  });
  ctx.font = '16px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center';
  ctx.fillText('Grow into the biggest shark to open the next place. Play again, harder, for more stars!', W / 2, 532);
  ctx.fillText('RED tag = bigger shark, swim away!  BLUE tag = smaller shark, tag it for +3!', W / 2, 558);
}

// how hard? Pup, Hunter or Shark Expert, for one place
function drawDiffPick() {
  const h = pickHab, st = stars[h.id] || 0;
  drawOcean(h); dim(0.6);
  backButton(() => setState('levels'));
  title(h.emoji + ' ' + h.name + ': how hard?', 92, 36);
  DIFFS.forEach((d, i) => {
    const r = { x: 60 + i * 290, y: 140, w: 260, h: 300 }, open = i <= st;
    button(r, '', () => { if (settled()) { sfx.click(); startLevel(h, i); } },
           { bg: ['#8ee6b0', '#7fd8ff', '#ffb38a'][i], off: !open });
    for (let k = 0; k < 3; k++) star(r.x + r.w / 2 - 40 + k * 40, r.y + 52, 17, k <= i && open, 'rgba(0,0,0,.15)');
    ctx.fillStyle = open ? '#3a2500' : 'rgba(255,255,255,.55)'; ctx.textAlign = 'center';
    fitText(open ? d.name : '\u{1F512} ' + d.name, r.x + r.w / 2, r.y + 118, r.w - 20, 28);
    ctx.font = '16px system-ui';
    wrapText(open ? d.about : 'Finish the ' + h.name + ' as ' + aOrAn(DIFFS[i - 1].name) + ' first.', r.x + r.w / 2, r.y + 156, r.w - 34, 21);
    if (st > i) { ctx.font = 'bold 18px system-ui'; ctx.fillStyle = '#1d6b3c'; ctx.fillText('\u2714 Done!', r.x + r.w / 2, r.y + 268); }
  });
  ctx.font = '17px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center';
  ctx.fillText('Win all three to get 3 stars for the ' + h.name + '.', W / 2, 490);
}

function drawEvolve() {
  dim(0.8);
  ctx.textAlign = 'center';
  ctx.font = '24px system-ui'; ctx.fillStyle = '#bfe4ff';
  const top = me.rung === hab.ladder.length - 1;
  ctx.fillText(top ? 'WOW! You grew into the top shark of the ' + hab.name + '...' : 'You grew into a...', W / 2, 80);
  ctx.fillStyle = '#ffd166'; fitText(me.name.toUpperCase() + '!', W / 2, 140, W - 60, 52);
  drawSharkFit(me, W / 2, 270, 520, 190, t * 0.12, false);
  ctx.font = '22px system-ui'; ctx.fillStyle = '#fff';
  wrapText(me.facts[0], W / 2, 420, 700, 30);
  if (top) { ctx.font = '19px system-ui'; ctx.fillStyle = '#bfe4ff'; ctx.fillText('Eat a little more to finish the ' + hab.name + '!', W / 2, 500); }
  prompt('Tap to keep swimming', 545);
  speakButton(W - 70, 64, () => speak('You grew into ' + aOrAn(me.name) + '! ' + me.facts[0], true));
}

function drawOver() {
  dim(0.8);
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px system-ui'; ctx.fillStyle = '#ff8fa3';
  ctx.fillText('Oh no!', W / 2, 110);
  ctx.font = '24px system-ui'; ctx.fillStyle = '#fff';
  ctx.fillText('Your ' + me.name + ' needs a little rest.', W / 2, 155);
  drawSharkFit(me, W / 2, 270, 380, 150, t * 0.05, false);
  ctx.font = '19px system-ui'; ctx.fillStyle = '#bfe4ff';
  ctx.fillText('You ate ' + eaten + ' things, and you have found ' + seen.size + ' of ' + SPECIES.length + ' sharks.', W / 2, 385);
  button({ x: W / 2 - 220, y: 420, w: 440, h: 60 }, 'Keep swimming as ' + aOrAn(me.name), () => { if (settled()) keepSwimming(); }, { size: 20 });
  button({ x: W / 2 - 170, y: 500, w: 340, h: 44 }, 'Start the ' + hab.name + ' again', () => { if (settled()) startLevel(hab, diff); }, { ...smallBtn, size: 16, radius: 12 });
}

function drawComplete() {
  dim(0.82);
  ctx.textAlign = 'center';
  ctx.font = 'bold 50px system-ui'; ctx.fillStyle = '#ffd166';
  ctx.fillText('AMAZING!', W / 2, 84);
  ctx.font = '24px system-ui'; ctx.fillStyle = '#fff';
  ctx.fillText('You are the top shark of the ' + hab.name + '!', W / 2, 124);
  drawSharkFit(me, W / 2, 228, 440, 150, t * 0.12, false);
  for (let i = 0; i < 3; i++) star(W / 2 - 60 + i * 60, 336, 24, i <= diff);
  ctx.font = 'bold 18px system-ui'; ctx.fillStyle = '#ffd166';
  ctx.fillText(DIFFS[diff].name + ' done!', W / 2, 384);
  const news = [];
  if (newlyUnlocked) news.push('New place: ' + newlyUnlocked.emoji + ' ' + newlyUnlocked.name + '!');
  if (newDiff) news.push(newDiff.name + ' is open here now!');
  ctx.font = 'bold 20px system-ui'; ctx.fillStyle = '#8ee6b0';
  ctx.fillText(news.join('   '), W / 2, 416);
  const next = HABITATS[hab.i + 1], btns = [];
  if (next && isOpen(next)) btns.push(['Swim to the ' + next.name, () => startLevel(next), { size: 18 }]);
  if (diff < 2) btns.push(['Try ' + DIFFS[diff + 1].name + ' ' + starText(diff + 2), () => startLevel(hab, diff + 1), { size: 18, bg: '#7fd8ff' }]);
  btns.push(['Keep swimming here', () => { setState('play'); xp = need(me); invuln = 60; }, { ...smallBtn, size: 17, radius: 12 }]);
  const bw = 280, gap = 16, x0 = W / 2 - (btns.length * bw + (btns.length - 1) * gap) / 2;
  btns.forEach(([label, fn, o], i) => button({ x: x0 + i * (bw + gap), y: 440, w: bw, h: 62 }, label, () => { if (settled()) fn(); }, o));
  button({ x: W / 2 - 100, y: 522, w: 200, h: 40 }, 'All places', () => { if (settled()) setState('levels'); }, { ...smallBtn, size: 15, radius: 12 });
}

// ---------- Sharkopedia ----------
function tabRect(i) { const step = (W - 46) / HABITATS.length; return { x: 26 + i * step, y: 62, w: step - 6, h: 46 }; }
function cardRect(i) { return { x: 26 + (i % 5) * 184, y: 120 + Math.floor(i / 5) * 200, w: 172, h: 188 }; }
function drawBook() {
  ctx.fillStyle = '#021626'; ctx.fillRect(0, 0, W, H);
  backButton();
  title(book.mode === 'pick' ? 'Pick a shark to swim as' : 'SHARKOPEDIA: ' + seen.size + ' of ' + SPECIES.length + ' found', 42, 28);
  HABITATS.forEach((h, i) => {
    const sel = i === book.tab, open = tabOpen(i);
    const n = h.ladder.filter(s => seen.has(s.id)).length;
    button(tabRect(i), open ? h.emoji + ' ' + h.name + ' ' + n + '/' + h.ladder.length : '\u{1F512} Secret',
           () => { sfx.click(); book.tab = i; },
           { size: 13, radius: 10, bg: sel ? h.top : 'rgba(255,255,255,.1)', fg: '#fff', ring: sel ? '#ffd166' : null });
  });
  const h = HABITATS[book.tab];
  h.ladder.forEach((sp, i) => {
    const r = cardRect(i), known = seen.has(sp.id), playing = (book.from === 'play' || book.from === 'free') && sp === me;
    ctx.fillStyle = inRect(mouse, r) ? 'rgba(127,224,255,.22)' : 'rgba(255,255,255,.07)';
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 12); ctx.fill();
    if (playing) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke(); }
    drawSharkFit(sp, r.x + r.w / 2, r.y + 70, r.w - 22, 96, t * 0.1, !known);
    ctx.textAlign = 'center'; ctx.fillStyle = known ? '#fff' : 'rgba(255,255,255,.4)';
    fitText(known ? sp.name : '???', r.x + r.w / 2, r.y + 150, r.w - 12, 15);
    ctx.font = '12px system-ui'; ctx.fillStyle = 'rgba(191,228,255,.8)';
    if (known) ctx.fillText('up to ' + fmtM(sp.m), r.x + r.w / 2, r.y + 172);
    if (playing) { ctx.font = 'bold 11px system-ui'; ctx.fillStyle = '#ffd166'; ctx.fillText('YOU', r.x + 22, r.y + 18); }
    hits.push({ r, fn: () => {
      if (!known) { sfx.wrong(); book.hint = 'Not found yet! Look for it in the ' + h.name + '.'; book.hintT = t; return; }
      sfx.click();
      if (book.mode === 'pick') startFree(sp);
      else { book.sel = sp; setState('detail'); }
    } });
  });
  ctx.fillStyle = 'rgba(255,255,255,.08)';
  ctx.beginPath(); ctx.roundRect(26, 532, W - 52, 50, 12); ctx.fill();
  ctx.font = '17px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center';
  const hint = book.hint && t - book.hintT < 240 ? book.hint
    : book.mode === 'pick' ? 'Tap a shark you have found, and swim as it. Nothing can hurt you in free swim!'
    : 'Tap a shark to read all about it.';
  ctx.fillText(hint, W / 2, 563);
}

function detailText(sp) {
  return sp.name + '. ' + sizeWords(sp.m) + ': up to ' + fmtM(sp.m) + '. Where it lives: ' + sp.where +
         '. What it eats: ' + sp.eats + '. ' + sp.facts.join(' ');
}
function drawDetail() {
  const sp = book.sel, h = sp.home, lad = h.ladder;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, h.top); g.addColorStop(1, h.bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); dim(0.45);
  backButton();
  speakButton(W - 66, 14, () => speak(detailText(sp), true));
  // swimming as another shark would end a grow game, so it's not offered then
  if (book.from !== 'play')
    button({ x: W - 266, y: 14, w: 190, h: 34 }, '\u{1F30A} Swim as this shark', () => { sfx.click(); startFree(sp); }, { size: 14, radius: 8, bg: '#8ee6b0' });
  title(sp.name, 46, 34);
  ctx.font = '15px system-ui'; ctx.fillStyle = '#bfe4ff'; ctx.textAlign = 'center';
  ctx.fillText(h.emoji + ' ' + h.name + (sp.gentle ? '  ·  Gentle giant' : ''), W / 2, 72);
  drawSharkFit(sp, W / 2, 150, 560, 120, t * 0.1, false);
  // step through this place's sharks you have found
  const known = lad.filter(s => seen.has(s.id)), k = known.indexOf(sp);
  if (known.length > 1) {
    const step = d => () => { sfx.click(); book.sel = known[(k + d + known.length) % known.length]; hush(); };
    button({ x: 30, y: 122, w: 56, h: 56 }, '◀', step(-1), { ...smallBtn, size: 22, radius: 28 });
    button({ x: W - 86, y: 122, w: 56, h: 56 }, '▶', step(1), { ...smallBtn, size: 22, radius: 28 });
  }
  // how long: a bar as long as the shark, above kids lying head to toe
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166'; ctx.font = 'bold 17px system-ui';
  ctx.fillText('Size: up to ' + fmtM(sp.m) + '. ' + sizeWords(sp.m) + '.', 60, 238);
  const pxm = Math.min(95, 700 / Math.max(sp.m, KID_M)), x0 = 150, barW = sp.m * pxm;
  drawSharkFit(sp, 100, 266, 70, 30, t * 0.1, false);
  ctx.fillStyle = sp.body; ctx.beginPath(); ctx.roundRect(x0, 259, Math.max(6, barW), 14, 7); ctx.fill();
  ctx.font = 'bold 14px system-ui'; ctx.fillStyle = '#e8f7ff';
  ctx.fillText(fmtM(sp.m), x0 + barW + 8, 271);
  ctx.fillText('You', 80, 305);
  const kids = sp.m / KID_M, kl = KID_M * pxm;
  for (let i = 0; i < Math.max(1, Math.ceil(kids)); i++) {   // always one whole kid, beside a tiny shark
    const kx = x0 + i * kl, part = kids < 1 ? 1 : Math.min(1, kids - i);
    ctx.save(); ctx.beginPath(); ctx.rect(kx, 285, kl * part, 30); ctx.clip();
    drawKid(kx, 300, kl);
    ctx.restore();
  }
  // where, what and facts
  ctx.font = '16px system-ui'; ctx.fillStyle = '#e8f7ff';
  let y = 350;
  ctx.font = 'bold 16px system-ui'; ctx.fillText('Lives:', 60, y); ctx.font = '16px system-ui';
  y = wrapText(sp.where + '.', 120, y, 780, 20);
  ctx.font = 'bold 16px system-ui'; ctx.fillText('Eats:', 60, y); ctx.font = '16px system-ui';
  y = wrapText(sp.eats + '.', 120, y, 780, 20) + 8;
  ctx.font = '16px system-ui';
  for (const f of sp.facts) {
    ctx.fillStyle = '#7fe0ff'; ctx.fillText('\u{1F988}', 60, y);
    ctx.fillStyle = '#fff'; y = wrapText(f, 90, y, 810, 20) + 5;
  }
}
// a child lying down, head on the left, len long
function drawKid(x, y, len) {
  const hr = len * 0.09;
  ctx.fillStyle = '#ffcf9e';
  ctx.beginPath(); ctx.arc(x + hr + 1, y, Math.min(hr, 12), 0, 7); ctx.fill();
  ctx.fillStyle = '#ff7a59';
  ctx.beginPath(); ctx.roundRect(x + hr * 2, y - len * 0.07, len * 0.38, len * 0.14, 4); ctx.fill();
  ctx.fillStyle = '#3b6fd8';
  ctx.beginPath(); ctx.roundRect(x + hr * 2 + len * 0.36, y - len * 0.06, len * 0.42, len * 0.05, 3); ctx.fill();
  ctx.beginPath(); ctx.roundRect(x + hr * 2 + len * 0.36, y + len * 0.01, len * 0.42, len * 0.05, 3); ctx.fill();
}

// ---------- Quiz ----------
function drawQuizMenu() {
  drawOcean(HAB.open); dim(0.6);
  backButton();
  title('SHARK QUIZ', 80, 52, '#7fe0ff');
  ctx.font = '20px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center';
  ctx.fillText(FACTS.length + ' questions and counting. How many can you get right?', W / 2, 120);
  const card = i => ({ x: 44 + i * 222, y: 160, w: 206, h: 270 });
  QUIZ_LEVELS.forEach((q, i) => {
    const r = card(i);
    button(r, '', () => startQuiz(i), { bg: ['#8ee6b0', '#7fd8ff', '#ffb38a'][i] });
    for (let s = 0; s < 3; s++) star(r.x + r.w / 2 - 36 + s * 36, r.y + 50, 15, s < q.stars);
    ctx.fillStyle = '#3a2500'; ctx.textAlign = 'center';
    fitText(q.name, r.x + r.w / 2, r.y + 115, r.w - 20, 26);
    ctx.font = '16px system-ui'; wrapText(q.about, r.x + r.w / 2, r.y + 148, r.w - 30, 20);
    ctx.font = 'bold 16px system-ui';
    ctx.fillText('Best: ' + (quizBest[i] || 0) + ' / 10', r.x + r.w / 2, r.y + 240);
  });
  const r = card(3);
  button(r, '', () => startQuiz(3), { bg: '#ff9ec4' });
  ctx.font = '38px system-ui'; ctx.textAlign = 'center'; ctx.fillText('\u{1F525}', r.x + r.w / 2, r.y + 64);
  ctx.fillStyle = '#3a2500'; fitText('Shark Streak', r.x + r.w / 2, r.y + 115, r.w - 20, 26);
  ctx.font = '16px system-ui'; wrapText('Keep going until you miss 3. It gets harder as you go!', r.x + r.w / 2, r.y + 148, r.w - 30, 20);
  ctx.font = 'bold 16px system-ui';
  ctx.fillText('Best: ' + (quizBest[3] || 0) + ' right', r.x + r.w / 2, r.y + 240);
  ctx.font = '17px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center';
  ctx.fillText('Tap \u{1F50A} on any question to hear it read out.', W / 2, 470);
  button({ x: W / 2 - 130, y: 495, w: 260, h: 34 }, 'Read questions to me: ' + (readAloud ? 'On' : 'Off'),
         () => { readAloud = !readAloud; store.set('sharkReadAloud', readAloud); if (!readAloud) hush(); },
         { ...smallBtn, size: 14 });
}

function answerRects(q) {
  const n = q.answers.length, pics = !!q.answers[0].sp;
  if (pics) {
    const w = n === 2 ? 340 : 270, gap = 24, x0 = W / 2 - (n * w + (n - 1) * gap) / 2;
    return q.answers.map((_, i) => ({ x: x0 + i * (w + gap), y: 170, w, h: 240 }));
  }
  const top = q.pic ? 318 : 200, w = 420, h = 64, gap = 16;
  return q.answers.map((_, i) => {
    const row = Math.floor(i / 2), inRow = Math.min(2, n - row * 2), col = i % 2;
    const x0 = W / 2 - (inRow * w + (inRow - 1) * gap) / 2;
    return { x: x0 + col * (w + gap), y: top + row * (h + gap), w, h };
  });
}
function drawQuiz() {
  const q = curQ();
  drawOcean(HAB.open); dim(0.6);
  backButton();
  speakButton(W - 66, 14, () => askAloud(true));
  ctx.textAlign = 'center'; ctx.font = 'bold 16px system-ui'; ctx.fillStyle = '#bfe4ff';
  if (quiz.streak) {
    ctx.fillText('Shark Streak (' + QUIZ_LEVELS[streakLevel(quiz.i)].name + ') · Question ' + (quiz.i + 1) + ' · Right: ' + quiz.score, W / 2 - 50, 36);
    for (let k = 0; k < STREAK; k++) heart(W / 2 + 170 + k * 28, 30, k < quiz.lives);
  } else ctx.fillText(QUIZ_LEVELS[quiz.lv].name + ' quiz · Question ' + (quiz.i + 1) + ' of ' + quiz.qs.length + ' · Right: ' + quiz.score, W / 2, 36);
  ctx.font = 'bold 28px system-ui'; ctx.fillStyle = '#fff';
  const qy = q.answers[0].sp || !q.pic ? 100 : 90;
  wrapText(q.text, W / 2, qy, 800, 34);
  if (q.pic && !q.answers[0].sp) {
    if (q.pic.sil) { ctx.fillStyle = 'rgba(190,225,255,.25)'; ctx.beginPath(); ctx.roundRect(W / 2 - 300, 120, 600, 180, 16); ctx.fill(); }
    drawSharkFit(q.pic.sp, W / 2, 210, 520, 160, t * 0.1, q.pic.sil && quiz.picked < 0);
  }
  const rs = answerRects(q), answered = quiz.picked >= 0;
  q.answers.forEach((a, i) => {
    const r = rs[i];
    let bg = null, ring = null;
    if (answered) {
      if (i === q.correct) { bg = '#5ed39a'; ring = '#ffffff'; }
      else if (i === quiz.picked) bg = '#ff8f8f';
      else bg = 'rgba(255,255,255,.25)';
    }
    if (a.sp) {
      button(r, '', () => answer(i), { bg: bg || (inRect(mouse, r) ? '#ffd166' : 'rgba(255,255,255,.88)'), ring });
      drawSharkFit(a.sp, r.x + r.w / 2, r.y + 95, r.w - 30, 130, t * 0.1, false);
      ctx.fillStyle = '#1b2a38'; ctx.textAlign = 'center'; fitText(a.label, r.x + r.w / 2, r.y + 205, r.w - 20, 20);
    } else button(r, a.label, () => answer(i), { size: 20, bg, ring });
  });
  if (answered) {
    const ok = quiz.picked === q.correct;
    panel(40, 472, W - 80, 118, 0.9);
    ctx.textAlign = 'left'; ctx.font = 'bold 24px system-ui'; ctx.fillStyle = ok ? '#8ee6b0' : '#ffb3b3';
    fitText((ok ? '✔ ' : '✘ ') + q.feedback, 64, 502, 650, 24);
    ctx.font = '17px system-ui'; ctx.fillStyle = '#fff';
    wrapText(q.why, 64, 528, 650, 21);
    button({ x: W - 230, y: 496, w: 170, h: 70 }, quiz.i + 1 < quiz.qs.length || (quiz.streak && quiz.lives > 0) ? 'Next ▶' : 'Finish ▶',
           () => { if (settled()) nextQ(); }, { size: 22 });
  }
}

function drawQuizEnd() {
  drawOcean(HAB.open); dim(0.7);
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px system-ui'; ctx.fillStyle = '#ffd166';
  ctx.fillText(quiz.streak ? 'Shark Streak over!' : QUIZ_LEVELS[quiz.lv].name + ' quiz done!', W / 2, 100);
  ctx.font = 'bold 64px system-ui'; ctx.fillStyle = '#fff';
  ctx.fillText(quiz.streak ? quiz.score + ' right!' : quiz.score + ' / ' + quiz.qs.length, W / 2, 190);
  const st = quizStars(quiz.score);
  for (let i = 0; i < 3; i++) star(W / 2 - 80 + i * 80, 260, 32, i < st);
  ctx.font = '24px system-ui'; ctx.fillStyle = '#e8f7ff';
  ctx.fillText(quizCheer(), W / 2, 340);
  if (quiz.newBest) { ctx.font = 'bold 20px system-ui'; ctx.fillStyle = '#8ee6b0'; ctx.fillText('New best score!', W / 2, 374); }
  const harder = quiz.lv < 2 && quiz.score >= 7;
  button({ x: W / 2 - 310, y: 410, w: 300, h: 64 }, 'Play again', () => { if (settled()) startQuiz(quiz.lv); }, { size: 22 });
  button({ x: W / 2 + 10, y: 410, w: 300, h: 64 }, harder ? 'Try ' + QUIZ_LEVELS[quiz.lv + 1].name + ' ▶' : 'Pick a quiz',
         () => { if (!settled()) return; if (harder) startQuiz(quiz.lv + 1); else setState('quizMenu'); }, { size: 22, bg: '#7fd8ff' });
  button({ x: W / 2 - 100, y: 500, w: 200, h: 44 }, 'Home', () => { if (settled()) setState('menu'); }, { ...smallBtn, size: 17, radius: 12 });
}

function draw() {
  ctx.setTransform(S, 0, 0, S, 0, 0);
  hits = [];
  switch (state) {
    case 'menu': drawMenu(); break;
    case 'levels': drawLevels(); break;
    case 'diffPick': drawDiffPick(); break;
    case 'play': case 'free': drawWater(); break;
    case 'evolve': drawWater(); hits = []; drawEvolve(); break;
    case 'over': drawWater(); hits = []; drawOver(); break;
    case 'complete': drawWater(); hits = []; drawComplete(); break;
    case 'book': drawBook(); break;
    case 'detail': drawDetail(); break;
    case 'quizMenu': drawQuizMenu(); break;
    case 'quiz': drawQuiz(); break;
    case 'quizEnd': drawQuizEnd(); break;
    case 'dentMenu': drawDentMenu(); break;
    case 'dent': drawDent(); break;
    case 'dentEnd': drawDentEnd(); break;
    case 'teeth': drawTeethBook(); break;
    default: if (SCREENS[state]) SCREENS[state].draw();
  }
}

// ================= LOOP =================
let last = performance.now(), acc = 0;
function loop(now) {
  acc += Math.min(100, now - last); last = now;
  while (acc >= 1000 / 60) { update(); acc -= 1000 / 60; }
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => { voice = undefined; pickVoice(); };
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
