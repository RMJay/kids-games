'use strict';
// Big Blue: the screen, input, sound, reading aloud, buttons, the menu, the
// quiz and the Ocean Book. The swimming games are in modes.js.
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const W = 960, H = 600;
const S = Math.min(2, window.devicePixelRatio || 1);
cv.width = W * S; cv.height = H * S;

// ================= DATA =================
const BY = {}, GROUP = {};
SPECIES.forEach((s, i) => { s.i = i; BY[s.id] = s; });
GROUPS.forEach((g, i) => { g.i = i; GROUP[g.id] = g; g.members = SPECIES.filter(s => s.group === g.id); });

// ================= SAVED =================
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
let best = store.get('blueBest', {});        // best scores and records, by name
let quizBest = store.get('blueQuizBest', [0, 0, 0]);
let asked = new Set(store.get('blueAsked', []));
let readAloud = store.get('blueReadAloud', true);
let muted = store.get('blueMuted', false);
function record(key, v) { if (v > (best[key] || 0)) { best[key] = v; store.set('blueBest', best); return true; } return false; }

// ================= INPUT =================
const keys = {};
const mouse = { x: -100, y: -100, active: false, down: false };
let lastInput = 'keys';
let hits = [];   // buttons drawn this frame: { r, fn }
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) lastInput = 'keys';
  if (e.repeat) return;
  if (k === 'enter') onAction();
  else if (k === ' ' && state === 'game' && game.tap) game.tap();
  else if (k === 'escape' || k === 'backspace') goBack();
  else if (k === 'm') toggleMute();
  else if (state === 'quiz' && quiz.picked < 0 && k >= '1' && k <= '4') answer(+k - 1);
  else if (k === 'c' && game && game.sonar) sonar();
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
});
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') mouse.active = false; });
const pointerEnd = e => { mouse.down = false; if (e.pointerType !== 'mouse') mouse.active = false; };
cv.addEventListener('pointerup', pointerEnd);
cv.addEventListener('pointercancel', pointerEnd);
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  setPointer(e);
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  for (let i = hits.length - 1; i >= 0; i--) if (inRect(mouse, hits[i].r)) { hits[i].fn(); return; }
  if (state === 'game') { mouse.active = true; mouse.down = true; lastInput = 'mouse'; if (game.tap) game.tap(); return; }
  onAction();
});
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
// held: a finger down, or space (for tricks)
const held = () => mouse.down || keys[' '];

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
  chomp: () => { beep(300, .06, 'square', .06, -160); setTimeout(() => beep(220, .05, 'square', .04, -100), 60); },
  splash: () => beep(180, .35, 'sawtooth', .05, -120),
  blow: () => beep(120, .5, 'sine', .08, 60),
  click: () => beep(660, .05, 'triangle', .06),
  sonar: () => [0, 70, 140].forEach(d => setTimeout(() => beep(1800, .02, 'square', .05), d)),
  trick: () => seq([660, 880], 70, 'triangle', .1),
  right: () => seq([659, 880, 1175], 90, 'triangle', .16),
  wrong: () => seq([330, 262], 160, 'triangle', .2),
  win: () => seq([523, 659, 784, 1046, 784, 1046, 1318], 110),
  ouch: () => beep(260, .3, 'sawtooth', .07, -160),
};
function toggleMute() { muted = !muted; store.set('blueMuted', muted); }

let voice;
function pickVoice() {
  if (voice || !window.speechSynthesis) return voice;
  const vs = speechSynthesis.getVoices();
  voice = vs.find(v => /^en[-_]GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang));
  return voice;
}
// the 🔊 buttons always read; readAloud also reads things as they appear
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
function wrapText(text, x, y, maxW, lh) {
  const ls = lines(text, maxW);
  ls.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return y + ls.length * lh;
}
function fitText(text, x, y, maxW, size, weight = 'bold') {
  do { ctx.font = `${weight} ${size}px system-ui`; size--; } while (ctx.measureText(text).width > maxW && size > 9);
  ctx.fillText(text, x, y);
}
const aOrAn = n => (/^[AEIOUÉ]/.test(n) ? 'an ' : 'a ') + n;
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const fmtM = m => m < 1 ? Math.round(m * 100) + ' cm' : (m === 1 ? '1 metre' : m + ' metres');
const fmtN = n => Math.round(n).toLocaleString('en-GB');
const KID_M = 1.2;   // how tall a 7-year-old is, near enough
function sizeWords(sp) {
  const m = sp.m;
  if (sp.penguin) return m < 0.5 ? 'About as tall as your knee' : m < 0.85 ? 'About up to your tummy' : m < 1.1 ? 'Up to your shoulders' : 'Nearly as tall as you';
  if (m < 1.5) return 'About as long as you are tall';
  return 'As long as ' + Math.round(m / KID_M) + ' kids lying head to toe';
}

// ================= STATE =================
// menu, pick (choose an animal), game, over (a game's end), quizMenu, quiz, quizEnd, book, detail
let state = 'menu', stateT = 0, t = 0;
function setState(s) { state = s; stateT = t; }
const settled = () => t - stateT > 30;
let msg = '', msgT = 0;
const say = (s, long) => { msg = s; msgT = long ? 360 : 220; };

function onAction() {
  if (state === 'quiz' && quiz.picked >= 0 && settled()) nextQ();
}
function goBack() {
  hush();
  if (state === 'detail') setState('book');
  else if (state === 'game' || state === 'over') { endGame(); setState(game && game.def.pick ? 'pick' : 'menu'); }
  else if (state === 'quiz' || state === 'quizEnd') setState('quizMenu');
  else setState('menu');
}

// ================= BUTTONS AND PANELS =================
function button(r, label, fn, o = {}) {
  const hov = inRect(mouse, r) && !o.off;
  ctx.fillStyle = o.off ? 'rgba(255,255,255,.08)' : o.bg ? o.bg : hov ? '#ffd166' : '#f4b942';
  ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, o.radius || 12); ctx.fill();
  if (o.ring) { ctx.strokeStyle = o.ring; ctx.lineWidth = 4; ctx.stroke(); }
  ctx.fillStyle = o.fg || (o.off ? 'rgba(255,255,255,.4)' : '#2a1d00'); ctx.textAlign = 'center';
  const size = o.size || 18;
  if (o.sub) {
    fitText(label, r.x + r.w / 2, r.y + r.h / 2 - 2, r.w - 16, size);
    ctx.font = '14px system-ui'; ctx.globalAlpha = 0.85;
    ctx.fillText(o.sub, r.x + r.w / 2, r.y + r.h / 2 + 20); ctx.globalAlpha = 1;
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
const smallBtn = { bg: 'rgba(255,255,255,.18)', fg: '#e8f7ff', size: 14, radius: 8 };
function backButton(fn = goBack) { button({ x: 14, y: 14, w: 90, h: 34 }, '◀ Back', () => { sfx.click(); fn(); }, smallBtn); }
function speakButton(x, y, fn) { button({ x, y, w: 50, h: 34 }, '\u{1F50A}', fn, { ...smallBtn, size: 18 }); }
function muteButton(x, y) { button({ x, y, w: 70, h: 30 }, muted ? '\u{1F507} Off' : '\u{1F50A} On', toggleMute, { ...smallBtn, size: 13 }); }
function star(x, y, r, full) {
  ctx.fillStyle = full ? '#ffd166' : 'rgba(255,255,255,.18)';
  ctx.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.fill();
}
function panel(x, y, w, h, a = 0.6) { ctx.fillStyle = `rgba(0,25,50,${a})`; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); }
function dim(a = 0.75) { ctx.fillStyle = `rgba(2,20,40,${a})`; ctx.fillRect(0, 0, W, H); }
function title(text, y, size = 34, color = '#ffd166') { ctx.textAlign = 'center'; ctx.fillStyle = color; fitText(text, W / 2, y, W - 260, size); }
function backdrop(a = 0.5, polar) { drawSea({ x: t * 0.6, y: -260 }, 2, { polar }); dim(a); }
function drawMessage() {
  if (msgT <= 0 || !msg) return;
  ctx.globalAlpha = Math.min(1, msgT / 30);
  ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center';
  const w = Math.min(W - 40, ctx.measureText(msg).width + 40);
  panel(W / 2 - w / 2, H - 60, w, 42, 0.8);
  ctx.fillStyle = '#fff'; fitText(msg, W / 2, H - 32, w - 30, 20);
  ctx.globalAlpha = 1;
}

// ================= MENU =================
let parade = [];
function updateParade() {
  while (parade.length < 4) {
    const dir = Math.random() < 0.5 ? 1 : -1, sp = pick(SPECIES.filter(s => !s.penguin || Math.random() < 0.3));
    const L = Math.max(60, Math.min(260, sp.m * 22));
    parade.push({ sp, dir, L, x: dir > 0 ? -L - rand(0, 500) : W + L + rand(0, 500), y: rand(300, 560), s: rand(0.6, 1.3), ph: rand(0, 6) });
  }
  for (const p of parade) { p.x += p.dir * p.s; p.ph += 0.08; }
  parade = parade.filter(p => p.x > -700 && p.x < W + 700);
}
function drawMenu() {
  drawSea({ x: t * 0.3, y: -250 }, 2);
  for (const p of parade) drawAnimal(p.sp, p.x, p.y, p.L, p.dir > 0 ? 0 : Math.PI, p.ph, { flip: p.dir < 0 });
  dim(0.35);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px system-ui'; ctx.fillStyle = '#ffffff';
  ctx.fillText('BIG BLUE', W / 2, 92);
  ctx.font = '20px system-ui'; ctx.fillStyle = '#e8f7ff';
  ctx.fillText('Whales, dolphins, seals and penguins!', W / 2, 128);
  const bw = 300, bh = 104, gx = 18, x0 = W / 2 - bw * 1.5 - gx, y0 = 175;
  const opts = [
    ['\u{1F991} Deep Dive', 'Dive into the dark for squid', () => openPick('dive'), '#7fd8ff'],
    ['\u{1F42C} Leaps & Tricks', 'Jump, flip and spin!', () => openPick('tricks'), '#8ee6b0'],
    ['\u{1F433} Orca Wave Hunt', 'Wash seals off the ice', () => startGame('orca'), '#f4b942'],
    ['\u{1F427} Penguin Dash', 'Feed your chick, dodge the seal', () => startGame('penguin'), '#ffb38a'],
    ['❓ Ocean Quiz', 'How much do you know?', () => setState('quizMenu'), '#e6b3ff'],
    ['\u{1F4D6} Ocean Book', 'All ' + SPECIES.length + ' animals', () => { book.tab = 0; setState('book'); }, '#ffe08a'],
  ];
  opts.forEach(([label, sub, fn, bg], i) => {
    button({ x: x0 + (i % 3) * (bw + gx), y: y0 + Math.floor(i / 3) * (bh + gx), w: bw, h: bh }, label,
           () => { sfx.click(); fn(); }, { size: 26, sub, bg });
  });
  muteButton(W / 2 - 170, 430);
  button({ x: W / 2 - 90, y: 430, w: 260, h: 30 }, 'Read to me: ' + (readAloud ? 'On' : 'Off'),
         () => { readAloud = !readAloud; store.set('blueReadAloud', readAloud); if (readAloud) speak('I will read to you!'); else hush(); },
         { ...smallBtn, size: 13 });
}

// ================= QUIZ =================
const QUIZ_LEVELS = [
  { name: 'Pup', stars: 1, about: 'Easy questions to warm up', plan: [['pic', 3], ['kind', 2], ['size', 1], ['fact', 4]] },
  { name: 'Explorer', stars: 2, about: 'For animals fans who know a lot', plan: [['pic', 3], ['kind', 2], ['size', 1], ['fact', 4]] },
  { name: 'Ocean Expert', stars: 3, about: 'Only for real experts!', plan: [['pic', 3], ['kind', 1], ['size', 1], ['fact', 5]] },
];
let quiz = { picked: -1 };
const KIND_LABELS = ['Whale', 'Dolphin', 'Porpoise', 'Seal', 'Sea lion', 'Walrus', 'Penguin', 'Otter'];
const KIND_WHY = {
  dolphin: sp => sp.id === 'orca' || sp.id === 'pilot' ? "It's called a whale, but it's really a big dolphin!" : 'Dolphins have beaks or round heads, and curved back fins.',
  porpoise: () => 'Porpoises are smaller than dolphins, with round faces and triangle-shaped back fins.',
  baleen: () => 'It is a baleen whale: it sieves its food through baleen instead of teeth.',
  toothed: () => 'It is a toothed whale: it has teeth to catch squid and fish.',
  seal: () => 'Seals have no ear flaps, and wriggle along on land on their tummies.',
  sealion: () => 'Sea lions have ear flaps, and walk on all four flippers.',
  walrus: () => 'A walrus is a big cousin of seals, with tusks.',
  otter: () => 'Sea otters are related to weasels and badgers, not seals!',
  penguin: () => "Penguins are birds that can't fly, but swim really well.",
};
function makePic(lv, used) {
  const sp = pick(SPECIES.filter(s => !used.has(s.id))); used.add(sp.id);
  const n = lv === 0 ? 3 : 4;
  let others = SPECIES.filter(s => s !== sp && (lv === 0 ? s.group !== sp.group : lv === 2 ? s.group === sp.group : true));
  if (others.length < n - 1) others = SPECIES.filter(s => s !== sp);
  const opts = shuffle([sp, ...shuffle(others).slice(0, n - 1)]);
  return { text: 'Which animal is this?', pic: { sp }, answers: opts.map(s => ({ label: s.name })), correct: opts.indexOf(sp), why: pick(sp.facts) };
}
function makeKind(lv, used) {
  // the trick ones (an orca is a dolphin) are for harder levels
  const pool = SPECIES.filter(s => !used.has(s.id) && (lv === 0 ? !['orca', 'pilot', 'vaquita', 'otter'].includes(s.id) : true));
  const sp = lv === 2 && Math.random() < 0.5 ? pick(['orca', 'pilot', 'vaquita', 'otter', 'walrus'].map(id => BY[id]).filter(s => !used.has(s.id))) || pick(pool) : pick(pool);
  used.add(sp.id);
  const right = KINDS[sp.kind];
  let wrong = KIND_LABELS.filter(k => k !== right);
  if (lv === 0) wrong = wrong.filter(k => !['Porpoise', 'Sea lion', 'Walrus', 'Otter'].includes(k));
  if (sp.id === 'orca' || sp.id === 'pilot') wrong = ['Whale', ...shuffle(wrong.filter(k => k !== 'Whale'))];
  else shuffle(wrong);
  const opts = shuffle([right, ...wrong.slice(0, lv === 0 ? 2 : 3)]);
  return { text: 'What kind of animal is the ' + sp.name + '?', pic: { sp }, answers: opts.map(a => ({ label: a })),
           correct: opts.indexOf(right), why: KIND_WHY[sp.kind](sp) };
}
function makeSize(lv, used) {
  const n = lv === 2 ? 3 : 2, ratio = [1.8, 1.4, 1.25][lv];
  for (let tries = 0; tries < 300; tries++) {
    const opts = shuffle(SPECIES.filter(s => !used.has(s.id) && !s.penguin)).slice(0, n);
    const big = opts.slice().sort((a, b) => b.m - a.m);
    if (big[0].m / big[1].m < ratio) continue;
    opts.forEach(s => used.add(s.id));
    return { text: n === 2 ? 'Which one grows bigger?' : 'Which of these grows the biggest?',
             answers: opts.map(s => ({ label: s.name, sp: s })), correct: opts.indexOf(big[0]),
             why: big.map(s => s.name + ': up to ' + fmtM(s.m)).join('. ') + '.' };
  }
  return null;
}
function makeFacts(lv, n) {
  const fits = f => lv === 0 ? f.d === 1 : lv === 1 ? f.d <= 2 : f.d >= 2;
  const pool = FACTS.map((f, i) => i).filter(i => fits(FACTS[i]));
  const want = lv + 1;
  let fresh = pool.filter(i => !asked.has(i));
  if (fresh.length < n) { pool.forEach(i => asked.delete(i)); fresh = pool.slice(); }
  const chosen = [...shuffle(fresh.filter(i => FACTS[i].d === want)), ...shuffle(fresh.filter(i => FACTS[i].d !== want))].slice(0, n);
  chosen.forEach(i => asked.add(i)); store.set('blueAsked', [...asked]);
  return chosen.map(i => {
    const f = FACTS[i], opts = shuffle([f.a, ...f.w]);
    return { text: f.q, answers: opts.map(a => ({ label: a })), correct: opts.indexOf(f.a), why: f.why };
  });
}
function startQuiz(lv) {
  const used = new Set(), qs = [];
  for (const [kind, n] of QUIZ_LEVELS[lv].plan) {
    if (kind === 'fact') { qs.push(...makeFacts(lv, n)); continue; }
    for (let i = 0; i < n; i++) {
      const q = kind === 'pic' ? makePic(lv, used) : kind === 'kind' ? makeKind(lv, used) : makeSize(lv, used);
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
  if (ok) { quiz.score++; sfx.right(); } else sfx.wrong();
  q.feedback = ok ? pick(['Yes!', 'Correct!', 'Great job!', 'You got it!', 'Whale done!']) : 'Not quite! The answer is: ' + q.answers[q.correct].label;
  speak(q.feedback + ' ' + q.why);
}
function nextQ() {
  sfx.click();
  quiz.i++; quiz.picked = -1; stateT = t;
  if (quiz.i < quiz.qs.length) { askAloud(); return; }
  quiz.newBest = quiz.score > (quizBest[quiz.lv] || 0);
  if (quiz.newBest) { quizBest[quiz.lv] = quiz.score; store.set('blueQuizBest', quizBest); }
  setState('quizEnd');
  if (quiz.score >= 7) sfx.win();
  speak('You got ' + quiz.score + ' out of ' + quiz.qs.length + '! ' + quizCheer());
}
const quizStars = s => s >= 10 ? 3 : s >= 7 ? 2 : s >= 4 ? 1 : 0;
function quizCheer() {
  const s = quiz.score;
  if (s >= 10) return 'Perfect! You are a true ' + QUIZ_LEVELS[quiz.lv].name + '!';
  if (s >= 7) return 'Brilliant ocean knowledge!';
  if (s >= 4) return 'Good swimming! Try again to get more stars.';
  return 'Read the Ocean Book and try again!';
}
function drawQuizMenu() {
  backdrop(0.55);
  backButton();
  title('OCEAN QUIZ', 80, 52, '#7fe0ff');
  ctx.font = '20px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center';
  ctx.fillText('10 questions about whales, dolphins, seals and penguins.', W / 2, 120);
  QUIZ_LEVELS.forEach((q, i) => {
    const r = { x: 60 + i * 290, y: 170, w: 260, h: 250 };
    button(r, '', () => startQuiz(i), { bg: ['#8ee6b0', '#7fd8ff', '#ffb38a'][i] });
    for (let s = 0; s < 3; s++) star(r.x + r.w / 2 - 40 + s * 40, r.y + 50, 16, s < q.stars);
    ctx.fillStyle = '#2a1d00'; ctx.textAlign = 'center';
    fitText(q.name, r.x + r.w / 2, r.y + 115, r.w - 20, 28);
    ctx.font = '16px system-ui'; wrapText(q.about, r.x + r.w / 2, r.y + 148, r.w - 30, 20);
    ctx.font = 'bold 16px system-ui'; ctx.fillText('Best: ' + (quizBest[i] || 0) + ' / 10', r.x + r.w / 2, r.y + 215);
  });
  button({ x: W / 2 - 130, y: 470, w: 260, h: 34 }, 'Read questions to me: ' + (readAloud ? 'On' : 'Off'),
         () => { readAloud = !readAloud; store.set('blueReadAloud', readAloud); if (!readAloud) hush(); }, { ...smallBtn, size: 14 });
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
  backdrop(0.55);
  backButton();
  speakButton(W - 66, 14, () => askAloud(true));
  ctx.textAlign = 'center'; ctx.font = 'bold 16px system-ui'; ctx.fillStyle = '#bfe4ff';
  ctx.fillText(QUIZ_LEVELS[quiz.lv].name + ' quiz · Question ' + (quiz.i + 1) + ' of ' + quiz.qs.length + ' · Right: ' + quiz.score, W / 2, 36);
  ctx.font = 'bold 28px system-ui'; ctx.fillStyle = '#fff';
  wrapText(q.text, W / 2, q.pic ? 90 : 100, 820, 34);
  if (q.pic) {
    ctx.fillStyle = 'rgba(190,225,255,.18)'; ctx.beginPath(); ctx.roundRect(W / 2 - 300, 116, 600, 186, 16); ctx.fill();
    drawAnimalFit(q.pic.sp, W / 2, 212, 520, 150, t * 0.08, false);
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
      button(r, '', () => answer(i), { bg: bg || (inRect(mouse, r) ? '#ffd166' : '#e9f2f8'), ring });
      drawAnimalFit(a.sp, r.x + r.w / 2, r.y + 95, r.w - 30, 120, t * 0.08, false);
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
    button({ x: W - 230, y: 496, w: 170, h: 70 }, quiz.i + 1 < quiz.qs.length ? 'Next ▶' : 'Finish ▶',
           () => { if (settled()) nextQ(); }, { size: 22 });
  }
}
function drawQuizEnd() {
  backdrop(0.65);
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px system-ui'; ctx.fillStyle = '#ffd166';
  ctx.fillText(QUIZ_LEVELS[quiz.lv].name + ' quiz done!', W / 2, 100);
  ctx.font = 'bold 64px system-ui'; ctx.fillStyle = '#fff';
  ctx.fillText(quiz.score + ' / ' + quiz.qs.length, W / 2, 190);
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

// ================= OCEAN BOOK =================
let book = { tab: 0, sel: SPECIES[0] };
function cardRect(i) { return { x: 26 + (i % 4) * 230, y: 120 + Math.floor(i / 4) * 140, w: 218, h: 130 }; }
function drawBook() {
  ctx.fillStyle = '#04182b'; ctx.fillRect(0, 0, W, H);
  backButton();
  title('OCEAN BOOK', 42, 30);
  GROUPS.forEach((g, i) => {
    const sel = i === book.tab;
    button({ x: 26 + i * 184, y: 66, w: 172, h: 40 }, g.emoji + ' ' + g.name, () => { sfx.click(); book.tab = i; },
           { size: 14, radius: 10, bg: sel ? '#1f6fa8' : 'rgba(255,255,255,.1)', fg: '#fff', ring: sel ? '#ffd166' : null });
  });
  const g = GROUPS[book.tab];
  g.members.forEach((sp, i) => {
    const r = cardRect(i);
    ctx.fillStyle = inRect(mouse, r) ? 'rgba(127,224,255,.22)' : 'rgba(255,255,255,.07)';
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 12); ctx.fill();
    drawAnimalFit(sp, r.x + r.w / 2, r.y + 52, r.w - 26, 70, t * 0.08, false);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; fitText(sp.name, r.x + r.w / 2, r.y + 105, r.w - 12, 15);
    ctx.font = '12px system-ui'; ctx.fillStyle = 'rgba(191,228,255,.8)';
    ctx.fillText((sp.penguin ? 'up to ' + fmtM(sp.m) + ' tall' : 'up to ' + fmtM(sp.m)), r.x + r.w / 2, r.y + 122);
    hits.push({ r, fn: () => { sfx.click(); book.sel = sp; setState('detail'); } });
  });
  ctx.fillStyle = 'rgba(255,255,255,.08)';
  ctx.beginPath(); ctx.roundRect(26, 540, W - 52, 46, 12); ctx.fill();
  ctx.font = '17px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center';
  ctx.fillText(g.blurb + ' Tap one to read about it.', W / 2, 569);
}
function detailText(sp) {
  return sp.name + '. ' + sizeWords(sp) + ': up to ' + fmtM(sp.m) + (sp.penguin ? ' tall' : '') + '. Where it lives: ' + sp.where +
         '. What it eats: ' + sp.eats + '. ' + sp.facts.join(' ');
}
function drawDetail() {
  const sp = book.sel, g = GROUP[sp.group];
  backdrop(0.5, sp.group === 'penguins' || sp.group === 'seals');
  backButton();
  speakButton(W - 66, 14, () => speak(detailText(sp), true));
  title(sp.name, 46, 34);
  ctx.font = '15px system-ui'; ctx.fillStyle = '#bfe4ff'; ctx.textAlign = 'center';
  ctx.fillText(g.emoji + ' ' + g.name + '  ·  ' + KINDS[sp.kind], W / 2, 72);
  drawAnimalFit(sp, W / 2, 150, 560, 120, t * 0.08, false);
  const mates = g.members, k = mates.indexOf(sp);
  const step = d => () => { sfx.click(); book.sel = mates[(k + d + mates.length) % mates.length]; hush(); };
  button({ x: 30, y: 122, w: 56, h: 56 }, '◀', step(-1), { ...smallBtn, size: 22, radius: 28 });
  button({ x: W - 86, y: 122, w: 56, h: 56 }, '▶', step(1), { ...smallBtn, size: 22, radius: 28 });
  // how big, beside kids
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166'; ctx.font = 'bold 17px system-ui';
  ctx.fillText('Size: up to ' + fmtM(sp.m) + (sp.penguin ? ' tall' : '') + '. ' + sizeWords(sp) + '.', 60, 238);
  const pxm = Math.min(95, 700 / Math.max(sp.m, KID_M)), x0 = 150, barW = sp.m * pxm;
  drawAnimalFit(sp, 100, 266, 70, 30, t * 0.08, false);
  ctx.fillStyle = sp.back; ctx.beginPath(); ctx.roundRect(x0, 259, Math.max(6, barW), 14, 7); ctx.fill();
  ctx.font = 'bold 14px system-ui'; ctx.fillStyle = '#e8f7ff';
  ctx.fillText(fmtM(sp.m), x0 + barW + 8, 271);
  ctx.fillText('You', 80, 305);
  const kids = sp.m / KID_M, kl = KID_M * pxm;
  for (let i = 0; i < Math.max(1, Math.ceil(kids)); i++) {
    const kx = x0 + i * kl, part = kids < 1 ? 1 : Math.min(1, kids - i);
    ctx.save(); ctx.beginPath(); ctx.rect(kx, 285, kl * part, 30); ctx.clip();
    drawKid(kx, 300, kl);
    ctx.restore();
  }
  ctx.fillStyle = '#e8f7ff';
  let y = 350;
  ctx.font = 'bold 16px system-ui'; ctx.fillText('Lives:', 60, y); ctx.font = '16px system-ui';
  y = wrapText(sp.where + '.', 120, y, 780, 20);
  ctx.font = 'bold 16px system-ui'; ctx.fillText('Eats:', 60, y); ctx.font = '16px system-ui';
  y = wrapText(sp.eats + '.', 120, y, 780, 20) + 8;
  for (const f of sp.facts) {
    ctx.fillStyle = '#7fe0ff'; ctx.fillText('\u{1F30A}', 60, y);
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

// ================= LOOP =================
function update() {
  t++;
  if (msgT > 0) msgT--;
  if (state === 'menu') updateParade();
  if (state === 'game') updateGame();
}
function draw() {
  ctx.setTransform(S, 0, 0, S, 0, 0);
  hits = [];
  switch (state) {
    case 'menu': drawMenu(); break;
    case 'pick': drawPick(); break;
    case 'game': drawGame(); break;
    case 'over': drawGame(); hits = []; drawOver(); break;
    case 'quizMenu': drawQuizMenu(); break;
    case 'quiz': drawQuiz(); break;
    case 'quizEnd': drawQuizEnd(); break;
    case 'book': drawBook(); break;
    case 'detail': drawDetail(); break;
  }
}
let last = performance.now(), acc = 0;
function loop(now) {
  acc += Math.min(100, now - last); last = now;
  while (acc >= 1000 / 60) { update(); acc -= 1000 / 60; }
  draw();
  requestAnimationFrame(loop);
}
addEventListener('load', () => requestAnimationFrame(loop));
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => { voice = undefined; pickVoice(); };
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
