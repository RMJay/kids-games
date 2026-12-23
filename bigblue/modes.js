'use strict';
// Big Blue's swimming games, all side on: Deep Dive, Leaps & Tricks,
// Orca Wave Hunt and Penguin Dash. They share one way of swimming: steer
// towards your finger underwater, fly (and fall) above it, and come up to
// breathe. The world has the surface at y = 0 and depth going down.

const GRAV = 0.25;
// animals you can pick, for the games that let you
const DIVERS = [
  { id: 'sperm', L: 200, speed: 5.2, air: 55, sonar: true, see: 150, limit: 3150, eats: ['fish', 'lanternfish', 'squid', 'bigsquid', 'giantsquid'],
    blurb: 'Dives over 2,000 m. Finds squid in the dark with clicks.' },
  { id: 'cuvier', L: 130, speed: 5.4, air: 75, sonar: true, see: 150, limit: 3150, eats: ['lanternfish', 'squid', 'bigsquid', 'fish'],
    blurb: 'The deepest diving mammal of all.' },
  { id: 'elephant', L: 120, speed: 5, air: 60, see: 240, limit: 3150, eats: ['fish', 'lanternfish', 'squid', 'bigsquid'],
    blurb: 'The deepest diving seal, with big eyes for the dark.' },
  { id: 'emperor', L: 60, speed: 5.2, air: 30, see: 230, limit: 600, eats: ['krill', 'fish', 'squid'],
    blurb: 'The deepest diving bird: over 500 m down!' },
];
const PERFORMERS = [
  { id: 'bottlenose', L: 110, speed: 8, trick: 'flip', blurb: 'Tap in the air to do flips!' },
  { id: 'spinner', L: 90, speed: 8.4, trick: 'spin', blurb: 'Tap in the air to spin round and round!' },
  { id: 'humpback', L: 240, speed: 7, trick: 'twist', blurb: 'Leap right out, and land with a HUGE splash!' },
  { id: 'orca', L: 170, speed: 7.6, trick: 'flip', blurb: 'The biggest dolphin can do flips too!' },
];
const MODES = {
  dive: { name: 'Deep Dive', pick: DIVERS, pickTitle: 'Who will dive?' },
  tricks: { name: 'Leaps & Tricks', pick: PERFORMERS, pickTitle: 'Who will do tricks?' },
  orca: { name: 'Orca Wave Hunt' },
  penguin: { name: 'Penguin Dash' },
};
// food: size in px, points, the depths it lives at (m), speed
const PREY = {
  krill: { s: 16, pts: 1, m: [0, 250], speed: 0.4 },
  silverfish: { s: 22, pts: 1, m: [0, 500], speed: 0.9 },
  fish: { s: 28, pts: 2, m: [0, 500], speed: 1.1 },
  lanternfish: { s: 24, pts: 2, m: [200, 1100], speed: 1, glow: true },
  squid: { s: 42, pts: 3, m: [250, 1600], speed: 1.2 },
  bigsquid: { s: 80, pts: 6, m: [700, 2500], speed: 1.1 },
  giantsquid: { s: 190, pts: 25, m: [1000, 3100], speed: 0.8 },
};
const DIVE_MILESTONES = [
  [200, 'The twilight zone! Sunlight is fading away.'],
  [564, 'Emperor penguins have dived about this deep. The deepest of any bird!'],
  [1000, 'The midnight zone! No sunlight reaches here at all.'],
  [1500, 'Narwhals and elephant seals can dive this deep.'],
  [2000, 'Sperm whales dive over 2,000 metres to hunt giant squid!'],
  [2992, "Almost 3,000 metres: the record dive of a Cuvier's beaked whale!"],
];

let game = null, cam = { x: 0, y: 0 };

// ================= PICK AN ANIMAL =================
let pickMode = 'dive';
function openPick(mode) { pickMode = mode; setState('pick'); }
function drawPick() {
  const def = MODES[pickMode];
  backdrop(0.55);
  backButton(() => setState('menu'));
  title(def.pickTitle, 70, 40);
  def.pick.forEach((o, i) => {
    const sp = BY[o.id], r = { x: 40 + i * 225, y: 120, w: 205, h: 330 };
    button(r, '', () => { sfx.click(); startGame(pickMode, o.id); }, { bg: inRect(mouse, r) ? '#ffe9a8' : '#e9f2f8' });
    drawAnimalFit(sp, r.x + r.w / 2, r.y + 90, r.w - 24, 110, t * 0.08, false);
    ctx.fillStyle = '#1b2a38'; ctx.textAlign = 'center'; fitText(sp.name, r.x + r.w / 2, r.y + 185, r.w - 16, 18);
    ctx.font = '15px system-ui'; wrapText(o.blurb, r.x + r.w / 2, r.y + 215, r.w - 26, 19);
    const rec = best[pickMode + '_' + o.id];
    if (rec) { ctx.font = 'bold 15px system-ui'; ctx.fillStyle = '#1f6fa8'; ctx.fillText(pickMode === 'dive' ? 'Deepest: ' + fmtN(rec) + ' m' : 'Best: ' + fmtN(rec), r.x + r.w / 2, r.y + 310); }
  });
}

// ================= SWIMMING =================
function swimmer(x, y, L, speed) { return { x, y, vx: 0, vy: 0, ang: 0, ph: 0, L, speed, air: false, faceLeft: false, spin: 0 }; }
// steer towards the finger (or the keys) underwater; above it, fall
function steer(p, accel = 0.08) {
  if (p.y < 0) { p.vy += GRAV; p.vx *= 0.997; return; }
  const kx = ((keys['arrowright'] || keys['d']) ? 1 : 0) - ((keys['arrowleft'] || keys['a']) ? 1 : 0);
  const ky = ((keys['arrowdown'] || keys['s']) ? 1 : 0) - ((keys['arrowup'] || keys['w']) ? 1 : 0);
  let tx = 0, ty = 0;
  if (kx || ky) { const m = Math.hypot(kx, ky); tx = kx / m * p.speed; ty = ky / m * p.speed; }
  else if (lastInput === 'mouse' && mouse.active) {
    const dx = mouse.x - (p.x - cam.x), dy = mouse.y - (p.y - cam.y), d = Math.hypot(dx, dy);
    if (d > 10) { const s = p.speed * Math.min(1, d / 140); tx = dx / d * s; ty = dy / d * s; }
  }
  if (game.forceUp) { ty = -p.speed * 0.7; tx = p.vx * 0.9; }
  p.vx += (tx - p.vx) * accel; p.vy += (ty - p.vy) * accel;
  if (p.y < 14 && p.vy > -1.5 && ty > -2) p.vy += 0.05;   // float just under the surface when not leaping
}
// move, and point the way it's going; returns 'out' or 'in' when crossing the surface
function move(p, turnWhileAir = true) {
  const was = p.y;
  p.x += p.vx; p.y += p.vy;
  const spd = Math.hypot(p.vx, p.vy);
  p.ph += 0.05 + spd * 0.04;
  if (spd > 0.4 && (p.y > 0 || turnWhileAir)) {
    const want = Math.atan2(p.vy, p.vx);
    p.ang += angDiff(p.ang, want) * (p.y > 0 ? 0.12 : 0.2);
  }
  if (p.y > 0 && Math.abs(p.vx) > 0.3) p.faceLeft = p.vx < 0;
  if (was >= 0 && p.y < 0) { p.air = true; splash(p.x, 0, 8 + p.L * 0.05); return 'out'; }
  if (was < 0 && p.y >= 0) { p.air = false; p.vy *= 0.5; splash(p.x, 0, 10 + p.L * 0.12); sfx.splash(); return 'in'; }
  return null;
}
function mouthOf(p) { return { x: p.x + Math.cos(p.ang) * p.L * 0.45, y: p.y + Math.sin(p.ang) * p.L * 0.45 }; }
function splash(x, y, n) {
  for (let i = 0; i < n; i++) game.parts.push({ x: x + rand(-n, n), y, vx: rand(-2, 2), vy: rand(-5, -1.5), life: 50, max: 50, r: rand(2, 5), c: 'rgba(235,248,255,.9)', grav: true });
}
function spout(x) { for (let i = 0; i < 26; i++) game.parts.push({ x: x + rand(-6, 6), y: -4, vx: rand(-0.7, 0.7), vy: rand(-7, -4), life: 55, max: 55, r: rand(3, 6), c: 'rgba(240,250,255,.8)', grav: true }); sfx.blow(); }
function pop(x, y, text, c = '#ffe066') { game.parts.push({ x, y, vx: 0, vy: -0.7, life: 70, max: 70, text, c }); }
function bubbles(x, y, n = 6, c = 'rgba(255,255,255,.8)') { for (let i = 0; i < n; i++) { const a = rand(0, 7), s = rand(0.5, 2.2); game.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.5, life: 35, max: 35, r: rand(2, 4), c }); } }

// air: used up underwater, filled at the surface; when it runs out, swim up
function breathe(p, seconds) {
  const g = game;
  if (p.y < 12) {
    if (g.airLeft < 0.85 && !g.blown && !p.noSpout) { spout(p.x + Math.cos(p.ang) * p.L * 0.3); g.blown = true; }
    g.airLeft = Math.min(1, g.airLeft + 0.02);
    if (g.forceUp) { g.forceUp = false; say('Phew! A big breath of air.'); }
  } else {
    g.blown = false;
    g.airLeft -= 1 / (60 * seconds);
    if (g.airLeft <= 0 && !g.forceUp) { g.forceUp = true; g.airLeft = 0; say('Out of air! Swimming up to breathe.'); speak('Out of air! Swim up to breathe!'); }
  }
}
function follow(p, lead = 18, ymin = -400, ymax = 1e9, xmin = -1e9) {
  cam.x += (p.x - W / 2 + p.vx * lead - cam.x) * 0.08;
  cam.y += (p.y - H / 2 - cam.y) * 0.08;
  cam.y = Math.max(ymin, Math.min(ymax, cam.y));
  cam.x = Math.max(xmin, cam.x);
}
function drawSwimmer(p, sp, extra = {}) {
  const flip = extra.flip != null ? extra.flip : Math.cos(p.ang) < 0;
  drawAnimal(sp, p.x - cam.x, p.y - cam.y, p.L, p.ang, p.ph, { flip, spin: extra.spin, alpha: extra.alpha });
}
function updateParts() {
  const ps = game.parts;
  for (let i = ps.length - 1; i >= 0; i--) {
    const q = ps[i]; q.x += q.vx; q.y += q.vy;
    if (q.grav) { if (q.y < 0) q.vy += 0.2; else { q.vy *= 0.8; q.vx *= 0.9; } }
    if (--q.life <= 0) ps.splice(i, 1);
  }
}
function drawParts() {
  for (const q of game.parts) {
    ctx.globalAlpha = Math.max(0, q.life / q.max);
    if (q.text) { ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = q.c; ctx.fillText(q.text, q.x - cam.x, q.y - cam.y); }
    else { ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x - cam.x, q.y - cam.y, q.r, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
function airBar(x, y, w) {
  const a = game.airLeft;
  ctx.fillStyle = '#bfe4ff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'left'; ctx.fillText('AIR', x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.roundRect(x, y, w, 12, 6); ctx.fill();
  ctx.fillStyle = a > 0.3 ? '#7fe0ff' : a > 0.12 ? '#ffd166' : '#ff6b6b';
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(4, w * a), 12, 6); ctx.fill();
}
function hud(name, stats) {
  panel(10, 8, W - 20, 44);
  button({ x: 16, y: 14, w: 44, h: 32 }, '◀', () => { sfx.click(); goBack(); }, { ...smallBtn, size: 16 });
  ctx.textAlign = 'left'; ctx.fillStyle = '#e8f7ff'; fitText(name, 70, 37, 190, 18);
  stats();
  muteButton(W - 92, 15);
}

// food that swims about
function addPrey(kind, x, y) {
  const P = PREY[kind];
  game.prey.push({ kind, x, y, s: P.s, pts: P.pts, dir: Math.random() < 0.5 ? 1 : -1, vy: 0, ph: rand(0, 6), lit: 0, speed: P.speed });
}
function updatePrey(p, onEat, maxY = 1e9, canEat = true) {
  const m = mouthOf(p);
  for (let i = game.prey.length - 1; i >= 0; i--) {
    const f = game.prey[i];
    f.ph += 0.1; if (f.lit > 0) f.lit--;
    const d = Math.hypot(f.x - m.x, f.y - m.y);
    if (d < p.L * 0.8 + 60 && f.kind !== 'giantsquid') { f.dir = f.x > p.x ? 1 : -1; f.vy += (f.y > p.y ? 0.02 : -0.02); }
    else if (Math.random() < 0.01) f.dir *= -1;
    f.vy = Math.max(-0.6, Math.min(0.6, f.vy + rand(-0.03, 0.03)));
    f.x += f.dir * f.speed; f.y = Math.max(16, Math.min(maxY, f.y + f.vy));
    // gentle magnet: food close to the mouth is slurped in
    if (!canEat) continue;
    if (d < p.L * 0.35 + 30) { f.x += (m.x - f.x) * 0.12; f.y += (m.y - f.y) * 0.12; }
    if (d < f.s * 0.35 + p.L * 0.1 + 8 && p.y > 0) { game.prey.splice(i, 1); onEat(f); }
  }
}

// ================= START AND END =================
function startGame(mode, id) {
  const def = MODES[mode];
  game = { mode, def, parts: [], prey: [], airLeft: 1, forceUp: false, score: 0, t: 0 };
  cam = { x: 0, y: 0 };
  hush();
  ({ dive: startDive, tricks: startTricks, orca: startOrca, penguin: startPenguin })[mode](id);
  cam.x = game.p.x - W / 2; cam.y = Math.max(-400, game.p.y - H / 2);
  setState('game');
}
function endGame() { hush(); }
function finish(result) { game.result = result; setState('over'); sfx.win(); if (result.say) speak(result.say); }
function updateGame() { game.t++; updateParts(); game.update(); }
function drawGame() { game.draw(); drawMessage(); }
function drawOver() {
  const r = game.result;
  dim(0.75);
  ctx.textAlign = 'center';
  ctx.font = 'bold 46px system-ui'; ctx.fillStyle = '#ffd166'; ctx.fillText(r.title, W / 2, 110);
  if (r.sp) drawAnimalFit(r.sp, W / 2, 210, 360, 120, t * 0.08, false);
  ctx.font = '22px system-ui'; ctx.fillStyle = '#fff';
  r.lines.forEach((l, i) => ctx.fillText(l, W / 2, 310 + i * 32));
  const y = 310 + r.lines.length * 32 + 30;
  button({ x: W / 2 - 310, y, w: 300, h: 60 }, 'Play again', () => { if (settled()) startGame(game.mode, game.sp.id); }, { size: 22 });
  button({ x: W / 2 + 10, y, w: 300, h: 60 }, game.def.pick ? 'Pick another animal' : 'Home',
         () => { if (settled()) setState(game.def.pick ? 'pick' : 'menu'); }, { size: 20, bg: '#7fd8ff' });
}

// ================= DEEP DIVE =================
const DIVE_PXM = 2;   // px per metre of depth
const DARK_M = 200;   // below this, the sea's too dark to see without light or echoes
function startDive(id) {
  const o = DIVERS.find(d => d.id === id), g = game;
  g.o = o; g.sp = BY[id]; g.p = swimmer(0, 30, o.L, o.speed); g.p.noSpout = g.sp.penguin || g.sp.group === 'seals';
  g.sonar = !!o.sonar; g.sonarT = -999; g.diveMax = 0; g.passed = new Set(); g.caught = 0;
  g.update = updateDive; g.draw = drawDive;
  say('Swim down to find food. Come back up before your air runs out!', true);
  speak('Dive down deep to find food! Come back up to breathe before your air runs out.' + (o.sonar ? ' Tap Click to find squid in the dark.' : ''));
}
function sonar() {
  if (game.mode !== 'dive' || !game.sonar || game.t - game.sonarT < 40) return;
  game.sonarT = game.t; sfx.sonar();
  const m = mouthOf(game.p);
  for (const f of game.prey) if (Math.hypot(f.x - m.x, f.y - m.y) < 750) f.lit = 160;
}
function updateDive() {
  const g = game, p = g.p, o = g.o;
  steer(p, 0.07); move(p);
  follow(p, 18, -300, 3200 * DIVE_PXM - H + 40);
  const floor = 3200 * DIVE_PXM, lim = o.limit * DIVE_PXM;
  if (p.y > lim) { p.y = lim; p.vy = Math.min(p.vy, 0);
    if (!g.limitSaid) { g.limitSaid = true; say(g.sp.name + 's dive about ' + o.limit + ' m deep. That is their limit!', true); } }
  p.y = Math.min(p.y, floor - 40);
  breathe(p, o.air);
  const depth = Math.max(0, p.y / DIVE_PXM);
  g.diveMax = Math.max(g.diveMax, depth);
  for (const [m, text] of DIVE_MILESTONES) if (depth >= m && !g.passed.has(m) && m <= o.limit + 50) {
    g.passed.add(m); say(Math.round(m) + ' m: ' + text, true); speak(text);
  }
  if (o.sonar && depth > 260 && !g.darkSaid) {
    g.darkSaid = true; say('Too dark to see! Tap Click! to find squid with echoes.', true);
    speak('It is too dark to see down here. Tap Click to find squid with echoes, like a real ' + g.sp.name + '!');
  }
  if (p.y < 12 && g.diveMax > 100) {   // back at the surface: how deep was that?
    const d = Math.round(g.diveMax), newRec = record('dive_' + o.id, d);
    say((newRec ? 'New record! ' : 'Great dive! ') + fmtN(d) + ' m deep.', true);
    if (newRec) sfx.win();
    g.diveMax = 0;
  }
  // keep food around, at the depths it lives
  g.prey = g.prey.filter(f => Math.abs(f.x - p.x) < 1700 && Math.abs(f.y - p.y) < 1300);
  let tries = 0;
  while (g.prey.length < 16 && tries++ < 20) {
    const a = rand(0, Math.PI * 2), d = rand(550, 1000), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d * 0.8;
    const m = y / DIVE_PXM;
    if (y < 20 || y > floor - 60) continue;
    const kinds = o.eats.filter(k => m >= PREY[k].m[0] && m <= PREY[k].m[1] && (k !== 'giantsquid' || (!g.prey.some(f => f.kind === 'giantsquid') && Math.random() < 0.08)));
    if (kinds.length) addPrey(pick(kinds), x, y);
  }
  updatePrey(p, f => {
    g.score += f.pts; g.caught++; sfx.chomp(); bubbles(f.x, f.y);
    pop(f.x, f.y - 20, '+' + f.pts);
    if (f.kind === 'giantsquid') {
      say('WOW! A giant squid! +25', true); sfx.win();
      speak('Wow! You caught a giant squid! Real sperm whales fight giant squid deep down, and some have sucker scars to show for it.');
    }
  }, floor - 60);
}
function drawDive() {
  const g = game, p = g.p, o = g.o, depth = Math.max(0, p.y / DIVE_PXM);
  drawSea(cam, DIVE_PXM, { floor: 3200 * DIVE_PXM });
  // whales that hunt by echolocation see nothing in the dark: only their clicks find food
  for (const f of g.prey) if (!(g.sonar && f.y / DIVE_PXM > DARK_M)) drawPrey(f, f.x - cam.x, f.y - cam.y, f.s, f.ph);
  drawSwimmer(p, g.sp);
  drawDarkness(p.x - cam.x, p.y - cam.y, depth, o.see);
  // in the dark: glowing fish, and food found by the clicks
  for (const f of g.prey) {
    const x = f.x - cam.x, y = f.y - cam.y;
    if (f.lit > 0) {
      ctx.globalAlpha = Math.min(1, f.lit / 40);
      ctx.strokeStyle = '#7fe0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, f.s * 0.5 + 8, 0, 7); ctx.stroke();
      drawPrey(f, x, y, f.s, f.ph);
      ctx.globalAlpha = 1;
    } else if (PREY[f.kind].glow && depth > DARK_M && !g.sonar) {
      ctx.fillStyle = 'rgba(127,240,255,.75)';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + (i - 1.5) * f.s * 0.12 * f.dir, y + 3, 2, 0, 7); ctx.fill(); }
    }
  }
  if (g.t - g.sonarT < 60) { // the click's echo ring
    const m = mouthOf(p), r = (g.t - g.sonarT) * 13;
    ctx.strokeStyle = `rgba(127,224,255,${1 - (g.t - g.sonarT) / 60})`; ctx.lineWidth = 3;
    for (const k of [0, 30]) { ctx.beginPath(); ctx.arc(m.x - cam.x, m.y - cam.y, Math.max(1, r - k), 0, 7); ctx.stroke(); }
  }
  drawParts();
  hud(g.sp.name, () => {
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(fmtN(depth) + ' m', 270, 38);
    airBar(390, 26, 170);
    ctx.fillStyle = '#e8f7ff'; ctx.font = 'bold 15px system-ui';
    ctx.fillText('Food: ' + g.score, 585, 36);
    ctx.fillText('Record: ' + fmtN(best['dive_' + o.id] || 0) + ' m', 680, 36);
  });
  // depth gauge down the side
  const gh = 420, gy = 80, frac = Math.min(1, depth / 3200);
  ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.roundRect(W - 30, gy, 10, gh, 5); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(W - 25, gy + gh * frac, 8, 0, 7); ctx.fill();
  if (best['dive_' + o.id]) { const rf = Math.min(1, best['dive_' + o.id] / 3200); ctx.fillStyle = '#8ee6b0'; ctx.fillRect(W - 36, gy + gh * rf - 1, 22, 3); }
  if (g.sonar) {   // flashes when it's dark and nothing has been clicked for a while
    const nudge = depth > DARK_M && g.t - g.sonarT > 180 && Math.floor(g.t / 20) % 2;
    button({ x: W - 150, y: H - 92, w: 110, h: 70 }, '\u{1F50A} Click!', sonar,
           { size: 20, bg: g.t - g.sonarT < 40 ? 'rgba(127,224,255,.4)' : nudge ? '#ffd166' : '#7fd8ff' });
  }
}

// ================= LEAPS & TRICKS =================
const ROUND = 90 * 60;
function startTricks(id) {
  const o = PERFORMERS.find(d => d.id === id), g = game;
  g.o = o; g.sp = BY[id]; g.p = swimmer(0, 120, o.L, o.speed);
  g.left = ROUND; g.bestTrick = ''; g.bestTrickPts = 0; g.flyers = [];
  g.rot = g.rotT = g.spinA = g.spinT = 0;
  g.update = updateTricks; g.draw = drawTricks;
  // each tap in the air adds a flip, a spin or half a twist
  g.tap = () => { if (!g.p.air) return; if (o.trick === 'flip') g.rotT += Math.PI * 2; else g.spinT += o.trick === 'spin' ? Math.PI * 2 : Math.PI; };
  say('Swim up fast to leap! ' + o.blurb, true);
  speak('Swim up to the surface fast to leap out of the water. Then tap, tap, tap while you are in the air! ' + o.blurb);
}
function updateTricks() {
  const g = game, p = g.p, o = g.o, TAU = Math.PI * 2;
  if (--g.left <= 0) {
    const rec = record('tricks_' + o.id, g.score);
    finish({ title: "Show's over!", sp: g.sp, lines: ['Score: ' + fmtN(g.score) + (rec ? '  (new best!)' : ''),
      g.bestTrick ? 'Best trick: ' + g.bestTrick : 'Try leaping out of the water next time!'],
      say: 'What a show! You scored ' + g.score + ' points.' });
    return;
  }
  steer(p, 0.09);
  if (p.y > 520) p.vy = Math.min(p.vy, -0.5);
  follow(p, 22, -430, 260);
  const dir = Math.cos(p.ang) >= 0 ? 1 : -1;
  g.rotating = p.air && g.rot < g.rotT;
  if (p.air) {
    g.maxH = Math.max(g.maxH, -p.y);
    if (g.rotating) { g.rot = Math.min(g.rotT, g.rot + 0.2); p.ang = g.baseAng + g.rot * g.dir; }
    if (g.spinA < g.spinT) g.spinA = Math.min(g.spinT, g.spinA + (o.trick === 'spin' ? 0.5 : 0.2));
  }
  const cross = move(p, !g.rotating);
  if (cross === 'out') { g.rot = g.rotT = g.spinA = g.spinT = 0; g.maxH = 0; g.baseAng = p.ang; g.dir = dir; }
  if (cross === 'in') landTrick();
  // fish to chase, and flying fish to catch in the air
  if (g.prey.length < 6) addPrey('fish', p.x + rand(500, 900) * (Math.random() < 0.7 ? 1 : -1), rand(60, 400));
  g.prey = g.prey.filter(f => Math.abs(f.x - p.x) < 1400);
  updatePrey(p, f => { g.score += 10; sfx.chomp(); bubbles(f.x, f.y); pop(f.x, f.y - 20, '+10'); }, 500);
  if (Math.random() < 0.006 && g.flyers.length < 3) g.flyers.push({ x: p.x + rand(300, 700), y: 0, vx: rand(4, 6) * (Math.random() < 0.5 ? 1 : -1), vy: rand(-8, -6), ph: 0 });
  for (const f of g.flyers) { f.x += f.vx; f.y += f.vy; f.vy += 0.17; f.ph += 0.3; }
  for (const f of g.flyers) {
    if (f.caught) continue;
    if (Math.hypot(f.x - mouthOf(p).x, f.y - mouthOf(p).y) < p.L * 0.3 + 20) {
      f.caught = true; g.score += 50; sfx.trick(); pop(f.x, f.y - 20, 'Flying fish! +50', '#7fe0ff');
    }
  }
  g.flyers = g.flyers.filter(f => f.y < 40 && !f.caught);
}
function landTrick() {
  const g = game, p = g.p, o = g.o, TAU = Math.PI * 2;
  const h = Math.round(g.maxH), heightPts = Math.round(h / 4);
  if (h < 25) return;
  let name = '', pts = heightPts;
  const clean = Math.abs(angDiff(p.ang, Math.atan2(p.vy, p.vx))) < 0.9;
  if (o.trick === 'flip') {
    const n = Math.floor(g.rot / TAU + 1e-6);
    const part = g.rot < g.rotT;   // still going round when it hit the water
    if (n > 0) { name = ['', 'Flip!', 'Double flip!', 'Triple flip!', 'Quadruple flip!'][Math.min(4, n)] || n + ' flips!'; pts += n * 100; }
    if (part || !clean) { name = (name ? name + ' ' : '') + 'Splash!'; pts = Math.round(pts * 0.5); }
    else if (n > 0) { name += ' Clean dive!'; pts = Math.round(pts * 1.5); }
  } else if (o.trick === 'spin') {
    const n = Math.floor(g.spinA / TAU + 1e-6);
    if (n > 0) { name = n === 1 ? 'Spin!' : n + ' spins!'; pts += n * 60; }
    if (g.spinA < g.spinT) { name = (name ? name + ' ' : '') + 'Wobbly splash!'; pts = Math.round(pts * 0.5); }
  } else {
    const n = Math.floor(g.spinA / TAU + 1e-6);
    name = h > 120 ? 'HUGE breach!' : 'Breach!'; pts += Math.round(h / 2);
    if (n > 0) { name += ' + twist'; pts += n * 50; }
    splash(p.x, 0, 50);
  }
  if (!name) name = 'Leap!';
  g.score += pts; sfx.trick();
  pop(p.x, -60, name + ' +' + pts, '#ffd166');
  if (pts > g.bestTrickPts) { g.bestTrickPts = pts; g.bestTrick = name + ' (' + pts + ')'; }
}
function drawTricks() {
  const g = game, p = g.p, o = g.o;
  drawSea(cam, 4);
  for (const f of g.prey) drawPrey(f, f.x - cam.x, f.y - cam.y, f.s, f.ph);
  for (const f of g.flyers) drawPrey({ kind: 'flyingfish', dir: Math.sign(f.vx) }, f.x - cam.x, f.y - cam.y, 30, f.ph);
  // mid-flip it keeps facing the way it leapt, or it would turn over as it goes round
  drawSwimmer(p, g.sp, { flip: g.rotating ? g.dir < 0 : undefined,
                         spin: o.trick !== 'flip' && p.air ? g.spinA : undefined });
  drawParts();
  hud(g.sp.name, () => {
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(fmtN(g.score), 270, 38);
    ctx.fillStyle = '#e8f7ff'; ctx.font = 'bold 16px system-ui';
    ctx.fillText('Time: ' + Math.ceil(g.left / 60), 400, 36);
    ctx.fillText('Best: ' + fmtN(best['tricks_' + o.id] || 0), 520, 36);
    if (p.air) { ctx.fillStyle = '#8ee6b0'; ctx.fillText(o.trick === 'flip' ? 'Tap to flip!' : o.trick === 'spin' ? 'Tap to spin!' : 'Tap to twist!', 680, 36); }
  });
}

// ================= ORCA WAVE HUNT =================
const ORCA_GOAL = 5;
function startOrca() {
  const g = game;
  g.sp = BY.orca; g.p = swimmer(0, 120, 150, 6.6); g.trail = []; g.caught = 0;
  g.seals = []; g.floe = null; g.nextFloe = 0;
  g.update = updateOrca; g.draw = drawOrca;
  newFloe(650);
  say('Swim fast along the surface towards the ice, to make a wave!', true);
  speak('You are an orca! Swim fast along the surface towards the ice floe, with your family behind you, to make a big wave and wash the seal off.');
}
function newFloe(ahead) {
  const g = game, x = g.p.x + ahead * (g.p.vx < 0 ? -1 : 1);
  g.floe = { x, w: rand(200, 260), energy: 0, tilt: 0 };
  const n = Math.random() < 0.3 ? 2 : 1;
  for (let i = 0; i < n; i++) g.seals.push({ sp: BY[pick(['weddell', 'crabeater'])], onIce: true, off: (i - (n - 1) / 2) * 70, x, y: -20, vx: 0, vy: 0, ph: rand(0, 6), ang: 0 });
}
function updateOrca() {
  const g = game, p = g.p, fl = g.floe;
  steer(p, 0.08); move(p);
  if (p.y > 700) p.vy = Math.min(p.vy, 0);
  follow(p, 22, -330, 380);
  breathe(p, 40);
  g.trail.unshift({ x: p.x, y: p.y, ang: p.ang, ph: p.ph }); g.trail.length = Math.min(g.trail.length, 60);
  // the pod swimming fast at the ice makes a wave
  if (fl) {
    const toward = Math.sign(fl.x - p.x) === Math.sign(p.vx);
    const near = Math.abs(fl.x - p.x) < 300;
    if (p.y > -10 && p.y < 90 && Math.abs(p.vx) > 4 && near && toward) {
      fl.energy += 0.022;
      if (g.t % 4 === 0) splash(p.x + p.vx * 8, 0, 4);
    }
    fl.energy = Math.max(0, fl.energy - 0.003);
    fl.tilt = Math.sin(g.t * 0.15) * Math.min(1, fl.energy) * 0.22;
    for (const s of g.seals) if (s.onIce && fl.energy > 1) {
      s.onIce = false; s.x = fl.x + s.off; s.y = 12; s.vx = Math.sign(s.x - p.x || 1) * 3; s.vy = 2; s.fresh = 45;
      fl.energy = 0.5; sfx.splash(); splash(s.x, 0, 20);
      say('SPLASH! The wave washed the seal off the ice!'); speak('Splash! The wave washed the seal off! Catch it!');
    }
  }
  // seals in the water swim away, and climb back out if they can
  for (const s of g.seals) {
    s.ph += 0.15;
    if (s.onIce) { s.x = fl.x + s.off * Math.cos(fl.tilt); s.y = -18 + s.off * Math.sin(fl.tilt); continue; }
    const away = Math.atan2(s.y - p.y, s.x - p.x), d = Math.hypot(s.x - p.x, s.y - p.y);
    const toIce = fl && Math.abs(s.x - fl.x) < fl.w * 0.6;
    let ax = Math.cos(away), ay = Math.sin(away);
    if (d > 380 && fl) { ax = Math.sign(fl.x - s.x); ay = -0.5; }
    s.vx += (ax * 3.4 - s.vx) * 0.05; s.vy += (ay * 3.4 - s.vy) * 0.05;
    s.x += s.vx; s.y = Math.max(15, Math.min(400, s.y + s.vy));
    s.ang = Math.atan2(s.vy, s.vx);
    if (toIce && s.y < 30 && fl.energy < 0.4 && d > 120) {
      s.onIce = true; s.off = Math.max(-fl.w * 0.35, Math.min(fl.w * 0.35, s.x - fl.x));
      say('The seal climbed back onto the ice! Make another wave!');
    }
    const m = mouthOf(p);
    if (s.fresh > 0) s.fresh--;
    else if (Math.hypot(s.x - m.x, s.y - m.y) < 40) {
      s.caught = true; g.caught++; sfx.right(); bubbles(s.x, s.y, 14);
      pop(s.x, s.y - 30, 'Caught! ' + g.caught + '/' + ORCA_GOAL, '#ffd166');
      if (g.caught === 1) speak('Got it! Orcas share their food with their whole family.');
    }
  }
  g.seals = g.seals.filter(s => !s.caught);
  if (g.caught >= ORCA_GOAL) {
    finish({ title: 'A feast for the pod!', sp: g.sp, lines: ['You caught ' + ORCA_GOAL + ' seals in ' + Math.round(g.t / 60) + ' seconds.',
      'Real orcas in Antarctica hunt seals this way!'], say: 'Amazing hunting! Real orcas in Antarctica make waves to wash seals off the ice, just like you did.' });
    return;
  }
  if (!g.seals.length && fl) { g.floe = null; g.nextFloe = g.t + 90; }
  if (!g.floe && g.t > g.nextFloe) newFloe(700);
}
function drawOrca() {
  const g = game, p = g.p, fl = g.floe;
  drawSea(cam, 3, { polar: true });
  // far icebergs
  ctx.fillStyle = 'rgba(235,245,252,.9)';
  for (let i = 0; i < 4; i++) {
    const x = ((i * 420 - cam.x * 0.3) % (W + 500) + W + 500) % (W + 500) - 250, y = -cam.y;
    if (y > 0) { ctx.beginPath(); ctx.moveTo(x - 90, y); ctx.lineTo(x - 50, y - 60 - i * 10); ctx.lineTo(x + 10, y - 75); ctx.lineTo(x + 70, y - 30); ctx.lineTo(x + 100, y); ctx.fill(); }
  }
  if (fl) {
    drawIce(fl.x - fl.w / 2 - cam.x, fl.x + fl.w / 2 - cam.x, -cam.y, 16, fl.tilt);
    if (fl.energy > 0.05) { // the wave
      ctx.fillStyle = 'rgba(240,250,255,.8)';
      const wx = fl.x - cam.x - Math.sign(fl.x - p.x) * fl.w * 0.5, h = Math.min(40, fl.energy * 36);
      ctx.beginPath(); ctx.moveTo(wx - 80, -cam.y); ctx.quadraticCurveTo(wx, -cam.y - h * 2, wx + 80, -cam.y); ctx.fill();
    }
  }
  for (const s of g.seals) {
    if (s.onIce) drawAnimal(s.sp, s.x - cam.x, s.y - cam.y, 80, fl.tilt, s.ph * 0.2, {});
    else drawAnimal(s.sp, s.x - cam.x, s.y - cam.y, 80, s.ang, s.ph, { flip: Math.cos(s.ang) < 0 });
  }
  // the family, following behind
  for (const k of [22, 44]) {
    const q = g.trail[Math.min(k, g.trail.length - 1)];
    if (q) drawAnimal(g.sp, q.x - cam.x, q.y - cam.y + (k === 22 ? -18 : 20), k === 22 ? 125 : 95, q.ang, q.ph, { flip: Math.cos(q.ang) < 0 });
  }
  drawSwimmer(p, g.sp);
  drawParts();
  hud('Orca family', () => {
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'left';
    ctx.fillText('Seals: ' + g.caught + ' / ' + ORCA_GOAL, 270, 37);
    airBar(430, 26, 160);
    if (fl) {
      ctx.fillStyle = '#bfe4ff'; ctx.font = 'bold 12px system-ui'; ctx.fillText('WAVE', 620, 22);
      ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.roundRect(620, 26, 150, 12, 6); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(620, 26, Math.max(4, 150 * Math.min(1, fl.energy)), 12, 6); ctx.fill();
    }
  });
  if (fl && g.seals.some(s => s.onIce)) { // which way to the ice
    const sx = fl.x - cam.x;
    if (sx < 0 || sx > W) { ctx.fillStyle = '#ffd166'; ctx.font = 'bold 28px system-ui'; ctx.textAlign = 'center'; ctx.fillText(sx < 0 ? '◀ ice' : 'ice ▶', sx < 0 ? 60 : W - 60, 100); }
  }
}

// ================= PENGUIN DASH =================
const ICE_TOP = -36, ICE_WALL = 110, PEN_FLOOR = 1100, BELLY = 8, CHICK_GROWN = 24;
function startPenguin() {
  const g = game;
  g.sp = BY.adelie; g.p = swimmer(-200, ICE_TOP, 64, 5.6); g.p.onIce = true; g.p.noSpout = true;
  g.belly = 0; g.fed = 0; g.invuln = 0; g.seals = [leopardSeal(700)];
  g.update = updatePenguin; g.draw = drawPenguin;
  say('Dive in and catch krill, then jump back onto the ice to feed your chick!', true);
  speak('You are an Adélie penguin! Dive in, catch krill and fish, then leap back onto the ice to feed your chick. Watch out for the leopard seal!');
}
function leopardSeal(x) { return { x, y: 150, vx: 0, vy: 0, ang: 0, ph: 0, home: x, L: 140 }; }
function updatePenguin() {
  const g = game, p = g.p;
  if (g.invuln > 0) g.invuln--;
  follow(p, 20, -300, PEN_FLOOR - H + 60, -460);
  if (p.onIce) {
    // waddle: towards the chick to feed it, or towards the finger, and hop in at the edge
    let tx = p.x;
    if (g.belly > 0) tx = -260;
    else if (lastInput === 'mouse' && mouse.active) tx = mouse.x + cam.x;
    else if (keys['arrowright'] || keys['d']) tx = p.x + 50;
    else if (keys['arrowleft'] || keys['a']) tx = p.x - 50;
    p.x += Math.max(-2.4, Math.min(2.4, tx - p.x)); p.ph += 0.15;
    p.x = Math.max(-380, p.x); p.y = ICE_TOP; p.faceLeft = tx < p.x;
    if (g.belly > 0 && Math.abs(p.x + 260) < 6) feedChick();
    if (p.x > 4) { p.onIce = false; p.vx = 3; p.vy = -3; p.y = ICE_TOP - 2; p.ang = -0.5; }
    g.airLeft = Math.min(1, g.airLeft + 0.02);
    return;
  }
  const was = { x: p.x, y: p.y };
  steer(p, 0.1);
  if (move(p) === 'out' && p.x < 220 && p.vx < 1) {   // coming up near the ice: leap onto it
    p.vy = -7.2; p.vx = -(p.x + 60) / 50; say('Jump!');
  }
  if (p.y > PEN_FLOOR - 30) p.vy = Math.min(p.vy, 0);
  p.x = Math.min(p.x, 2600);
  // the ice: land on top of it, bounce off its sides
  if (p.x < 0) {
    if (p.y >= 0) { p.x = 0; p.vx = Math.abs(p.vx) * 0.3; }
    else if (p.y >= ICE_TOP) {
      if (was.x >= 0 && was.y > ICE_TOP) { p.x = 0; p.vx = Math.abs(p.vx) * 0.3 + 0.5; }
      else if (p.vy > 0) { p.onIce = true; p.y = ICE_TOP; p.vx = 0; p.vy = 0; p.ang = 0; sfx.click();
        if (g.belly) say('Home! Waddle over to your chick.'); }
    }
  }
  breathe(p, 30);
  // food: swarms of krill, and little silverfish
  while (g.prey.length < 34) {
    const x = rand(150, 2500), y = rand(60, PEN_FLOOR - 80);
    if (Math.random() < 0.6) for (let i = 0; i < 8; i++) addPrey('krill', x + rand(-50, 50), y + rand(-35, 35));
    else addPrey('silverfish', x, y);
  }
  updatePrey(p, f => {
    g.belly++; sfx.chomp(); bubbles(f.x, f.y, 4);
    if (g.belly === BELLY) { say('Your tummy is full! Take the food home to your chick.'); speak('Your tummy is full! Jump back onto the ice to feed your chick.'); }
  }, PEN_FLOOR - 60, g.belly < BELLY);
  // the leopard seal patrols near the ice, and chases penguins in the water
  for (const s of g.seals) {
    s.ph += 0.1;
    const d = Math.hypot(p.x - s.x, p.y - s.y), chase = p.y > 0 && d < 320 && g.invuln <= 0;
    let tx, ty, sp;
    if (chase) { tx = p.x; ty = p.y; sp = 4.4; }
    else { tx = s.home + Math.sin(g.t * 0.004 + s.home) * 350; ty = 140 + Math.sin(g.t * 0.01) * 80; sp = 2.2; }
    const a = Math.atan2(ty - s.y, tx - s.x);
    s.vx += (Math.cos(a) * sp - s.vx) * 0.04; s.vy += (Math.sin(a) * sp - s.vy) * 0.04;
    s.x = Math.max(40, s.x + s.vx); s.y = Math.max(25, Math.min(PEN_FLOOR - 60, s.y + s.vy));
    s.ang = Math.atan2(s.vy, s.vx);
    const head = { x: s.x + Math.cos(s.ang) * s.L * 0.4, y: s.y + Math.sin(s.ang) * s.L * 0.4 };
    if (g.invuln <= 0 && p.y > 0 && Math.hypot(p.x - head.x, p.y - head.y) < 38) {
      g.invuln = 150; sfx.ouch();
      const lost = Math.ceil(g.belly / 2); g.belly -= lost;
      p.vx = Math.cos(s.ang) * 8; p.vy = Math.sin(s.ang) * 8 - 2;
      say(lost ? 'The leopard seal nearly got you! You dropped ' + lost + ' krill.' : 'Phew! You escaped the leopard seal!');
    }
  }
}
function feedChick() {
  const g = game, before = chickStage();
  g.fed += g.belly; sfx.right();
  pop(-300, ICE_TOP - 70, 'Yum! +' + g.belly, '#ffd166');
  g.belly = 0;
  if (g.fed >= CHICK_GROWN) {
    finish({ title: 'Your chick is grown up!', sp: g.sp, lines: ['It is ready to swim in the sea by itself.', 'Adélie chicks go to sea when they are about 2 months old.'],
             say: 'Hooray! Your chick is all grown up and ready to swim in the sea by itself!' });
    return;
  }
  if (chickStage() > before) {
    say('Your chick is growing!'); speak('Your chick is growing bigger!');
    if (chickStage() === 2) { g.seals.push(leopardSeal(1500)); say('Your chick is growing! But here comes another leopard seal...', true); }
  } else speak('Yum! Your chick ate it all up.');
}
const chickStage = () => Math.min(3, Math.floor(game.fed / 8));
function drawPenguin() {
  const g = game, p = g.p;
  drawSea(cam, 3, { polar: true, floor: PEN_FLOOR });
  // the ice shelf, with the chick on it
  const ex = -cam.x, top = ICE_TOP - cam.y, sea = -cam.y;
  if (ex > -20) {
    ctx.fillStyle = 'rgba(170,215,240,.6)'; ctx.fillRect(-10, sea, ex + 10, ICE_WALL);
    const gi = ctx.createLinearGradient(0, top - 20, 0, sea + 10);
    gi.addColorStop(0, '#ffffff'); gi.addColorStop(1, '#cfe8f5');
    ctx.fillStyle = gi; ctx.beginPath(); ctx.moveTo(-10, top); ctx.lineTo(ex - 6, top); ctx.lineTo(ex, sea + 4); ctx.lineTo(-10, sea + 4); ctx.fill();
    drawChick(-300 - cam.x, top, 34 + chickStage() * 9, t * 0.1);
    drawPenguinStanding(g.sp, -350 - cam.x, top, 56, t * 0.05);   // the other parent, minding the chick
  }
  for (const f of g.prey) drawPrey(f, f.x - cam.x, f.y - cam.y, f.s, f.ph);
  for (const s of g.seals) drawAnimal(BY.leopard, s.x - cam.x, s.y - cam.y, s.L, s.ang, s.ph, { flip: Math.cos(s.ang) < 0 });
  if (!(g.invuln > 0 && Math.floor(g.invuln / 6) % 2)) {
    if (p.onIce) drawPenguinStanding(g.sp, p.x - cam.x, p.y - cam.y, 56, p.ph, p.faceLeft);
    else drawSwimmer(p, g.sp);
  }
  drawParts();
  hud('Adélie Penguin', () => {
    ctx.textAlign = 'left'; ctx.fillStyle = '#bfe4ff'; ctx.font = 'bold 12px system-ui'; ctx.fillText('TUMMY', 270, 22);
    for (let i = 0; i < BELLY; i++) { ctx.fillStyle = i < g.belly ? '#ff8f80' : 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(276 + i * 17, 34, 6, 0, 7); ctx.fill(); }
    airBar(430, 26, 140);
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 15px system-ui';
    ctx.fillText('Chick: ' + Math.min(g.fed, CHICK_GROWN) + ' / ' + CHICK_GROWN, 600, 36);
  });
  if (g.belly && !p.onIce && p.x > W * 0.6) { ctx.fillStyle = '#ffd166'; ctx.font = 'bold 24px system-ui'; ctx.textAlign = 'left'; ctx.fillText('◀ home', 20, 100); }
}
