'use strict';
// Aquarium Keeper: a day looking after an aquarium's shark tank.
// 1. Feeding: drag each shark's food to it on the feeding pole. Each one
//    needs the right food, and its own share: keep the food away from the
//    big bossy shark once it's full!  2. Scrub the algae off the glass.
//  3. A check-up for one shark. A new shark arrives every day.
// Uses game.js's helpers.

const FOODS = {
  fish: 'Fish', squid: 'Squid', shrimp: 'Shrimp', crab: 'Crab', clams: 'Clams', seagrass: 'Seagrass',
};
// what each tank shark eats, going by what it eats in the wild (SPECIES' eats)
const DIET = {
  bamboo: ['shrimp', 'crab', 'fish'], epaulette: ['shrimp', 'crab', 'fish'], sandTiger: ['fish', 'squid', 'crab'],
  bonnethead: ['crab', 'shrimp', 'seagrass', 'fish'], zebra: ['clams', 'crab', 'shrimp', 'fish'], nurse: ['fish', 'squid', 'crab', 'shrimp'],
  leopard: ['clams', 'crab', 'shrimp', 'fish'], blacktipReef: ['fish', 'squid', 'shrimp'], horn: ['clams', 'crab', 'fish'],
  sandbar: ['fish', 'crab', 'shrimp', 'squid'], whitetipReef: ['fish', 'squid', 'crab', 'shrimp'], wobbegong: ['fish', 'crab', 'shrimp', 'squid'],
  lemon: ['fish', 'crab'], swell: ['fish', 'crab', 'shrimp'],
};
// the order new sharks arrive in, one a day
const ROSTER = ['bamboo', 'epaulette', 'sandTiger', 'bonnethead', 'zebra', 'nurse', 'leopard', 'blacktipReef', 'horn', 'sandbar',
  'whitetipReef', 'wobbegong', 'lemon', 'swell'];
const KEEP_FACTS = [
  'Keepers feed each shark on a long pole, so they know every shark has had its share.',
  'Aquarium sharks are weighed and measured, to check they are growing well.',
  'Keepers test the water every day: how warm it is, how salty, and how clean.',
  'Some aquarium sharks are trained to swim to a target to get their food.',
  'Vitamins are hidden inside the fish, so the sharks stay healthy.',
  'Sharks that eat too much get chubby, just like people. So keepers count every piece!',
];
let keeperDay = store.get('sharkKeeperDay', 0);   // days finished
let kp = null;
const TANK = { x: 20, y: 60, w: W - 40, h: 446 };
const foodRect = i => ({ x: 160 + i * 110, y: 520, w: 100, h: 72 });

function startDay() {
  sfx.click();
  const d = keeperDay, count = Math.min(3 + d, 6);
  const pool = ROSTER.slice(0, Math.min(ROSTER.length, 3 + d)), newest = pool[pool.length - 1];
  const ids = [newest, ...shuffle(pool.filter(id => id !== newest)).slice(0, count - 1)];
  const big = ids.reduce((a, b) => BY[a].m >= BY[b].m ? a : b);
  kp = { phase: 'feed', mistakes: 0, held: null, msg: '', msgT: 0, newest: keeperDay < ROSTER.length - 2 ? newest : null,
         sharks: ids.map(id => {
           const sp = BY[id];
           return { sp, L: 70 + sp.m / 3.4 * 95, need: sp.m < 1.3 ? 1 : sp.m < 2.6 ? 2 : 3, fed: 0, bossy: id === big,
                    x: rand(120, W - 120), y: rand(120, 440), ang: rand(0, 6), wag: rand(0, 6), tx: 0, ty: 0, wander: 0 };
         }) };
  ids.forEach(id => spot(BY[id]));
  keeperSay('Day ' + (d + 1) + ': feeding time! Drag the right food to each shark. ' +
            'Watch out for the ' + BY[big].name + '. It is the bossy one, and it will steal food even when it is full!');
  setState('keeper');
}
function keeperSay(s) { kp.msg = s; kp.msgT = t; speak(s); }
const likes = (k, food) => DIET[k.sp.id].includes(food);
const mouthOf = k => ({ x: k.x + Math.cos(k.ang) * k.L * 0.42, y: k.y + Math.sin(k.ang) * k.L * 0.42 });

// ---- feeding ----
function feed(k, food) {
  kp.held = null;
  if (!likes(k, food)) {
    kp.mistakes++; sfx.wrong();
    keeperSay(cap(aOrAn(k.sp.name)) + " doesn't eat " + FOODS[food].toLowerCase() + '! It eats ' + DIET[k.sp.id].map(f => FOODS[f].toLowerCase()).join(', ') + '.');
    return;
  }
  if (k.fed >= k.need) {
    kp.mistakes++; sfx.wrong();
    keeperSay('Oops! The ' + k.sp.name + ' was already full' + (k.bossy ? '. Keep the food away from the bossy shark!' : '.'));
    burst(k.x, k.y, 8, 'rgba(255,140,140,.9)');
    return;
  }
  k.fed++; sfx.chomp();
  burst(k.x, k.y, 12, 'rgba(255,230,120,.9)');
  floatText(k.x, k.y - 30, k.fed >= k.need ? 'Full! ✔' : 'Yum!', '#ffe066');
  if (kp.sharks.every(s => s.fed >= s.need)) {
    sfx.win();
    keeperSay('Everyone is fed! Next job: the tank glass is getting green. Scrub it clean!');
    kp.phase = 'cleanIntro'; kp.phaseT = t;
  } else if (k.fed >= k.need) keeperSay('The ' + k.sp.name + ' is full. ' + pick(KEEP_FACTS));
}
function updateKeeper() {
  if (kp.phase === 'cleanIntro' && t - kp.phaseT > 150) startClean();
  if (!['feed', 'cleanIntro', 'clean'].includes(kp.phase)) return;
  const f = kp.held, bossSpeed = Math.min(2.4, 1.6 + keeperDay * 0.1);
  for (const k of kp.sharks) {
    k.wag += 0.1;
    // hungry sharks come for food they like; the bossy one comes even when full
    const chase = f && likes(k, f.food) && (k.fed < k.need || k.bossy);
    let speed = 0.7;
    if (chase) { k.tx = f.x; k.ty = f.y; speed = k.bossy ? bossSpeed : 1.2; }
    else if (--k.wander <= 0 || Math.hypot(k.tx - k.x, k.ty - k.y) < 30) {
      k.tx = rand(TANK.x + 80, TANK.x + TANK.w - 80); k.ty = rand(TANK.y + 60, TANK.y + TANK.h - 50); k.wander = rand(200, 400);
    }
    k.ang += Math.max(-0.05, Math.min(0.05, angDiff(k.ang, Math.atan2(k.ty - k.y, k.tx - k.x))));
    k.x += Math.cos(k.ang) * speed; k.y += Math.sin(k.ang) * speed;
    k.x = Math.max(TANK.x + 30, Math.min(TANK.x + TANK.w - 30, k.x)); k.y = Math.max(TANK.y + 30, Math.min(TANK.y + TANK.h - 20, k.y));
    if (chase && kp.held) {
      const m = mouthOf(k);
      if (Math.hypot(m.x - f.x, m.y - f.y) < 26) feed(k, f.food);
    }
  }
}
function keeperTap(x, y) {
  if (kp.phase === 'feed') {
    Object.keys(FOODS).forEach((food, i) => { if (inRect({ x, y }, foodRect(i))) { kp.held = { food, x, y }; sfx.click(); } });
  } else if (kp.phase === 'clean') scrubGlass(x, y);
  else if (kp.phase === 'check') checkTap(x, y);
}
function keeperDrag(x, y) {
  if (kp.phase === 'feed' && kp.held) { kp.held.x = x; kp.held.y = Math.min(y, TANK.y + TANK.h + 40); }
  else if (kp.phase === 'clean') scrubGlass(x, y);
}
function keeperRelease(x, y) {
  if (kp.phase !== 'feed' || !kp.held) return;
  // dropped on a shark: feed it. Anywhere else: the food goes back.
  const under = kp.sharks.filter(k => Math.hypot(x - k.x, y - k.y) < k.L * 0.4 + 10);
  const k = under.find(k => k.fed < k.need && likes(k, kp.held.food)) || under[under.length - 1];   // a hungry one first
  if (k) feed(k, kp.held.food); else kp.held = null;
}

// ---- cleaning the glass ----
function startClean() {
  kp.phase = 'clean';
  const R = rng(keeperDay * 7 + 3);
  kp.algae = Array.from({ length: 46 }, () => ({ x: TANK.x + 40 + R() * (TANK.w - 80), y: TANK.y + 30 + R() * (TANK.h - 60), r: 30 + R() * 28, a: 1 }));
}
function scrubGlass(x, y) {
  let any = false;
  for (const g of kp.algae) if (g.a > 0 && Math.hypot(x - g.x, y - g.y) < g.r + 26) { g.a = Math.max(0, g.a - 0.12); any = true; }
  if (any && t % 6 === 0) beep(900 + Math.random() * 300, 0.03, 'sine', 0.02);
  const left = kp.algae.reduce((s, g) => s + g.a, 0) / kp.algae.length;
  if (left < 0.08) {
    kp.algae.forEach(g => { g.a = 0; });
    sfx.right(); startCheck();
  }
}

// ---- the check-up ----
function startCheck() {
  const k = pick(kp.sharks), sp = k.sp;
  kp.phase = 'check'; kp.patient = sp;
  kp.grown = Math.round(sp.m * rand(0.55, 0.85) * 10) / 10;
  kp.checks = [
    { id: 'eyes', label: '\u{1F441}️ Eyes', said: 'Bright, clear eyes. Healthy!' },
    { id: 'gills', label: '\u{1FAC1} Gills', said: 'The gills are opening and closing nicely. It is breathing well.' },
    { id: 'fins', label: '\u{1F988} Fins', said: 'No cuts or scratches on the fins.' },
    { id: 'teeth', label: '\u{1F9B7} Teeth', said: 'Sharp teeth, and new ones are moving up behind them, like a conveyor belt.' },
    { id: 'measure', label: '\u{1F4CF} Measure', said: 'It is ' + fmtM(kp.grown) + ' long. ' + sp.name + 's grow up to ' + fmtM(sp.m) + ', so it is still growing!' },
  ].map(c => ({ ...c, done: false }));
  keeperSay('Check-up time for the ' + sp.name + '! Tap each part to check it.');
}
// where each check is on the big shark (drawn by drawSharkFit at 480, 240, 720 x 300)
const PATIENT = { x: 480, y: 240, w: 720, h: 300 };
function checkSpots() {
  const sp = kp.patient, front = frontOf(sp), back = 0.41 + tailLen(sp), Y = PATIENT.y;
  const L = Math.min(PATIENT.w / (front + back), PATIENT.h / (sp.wings || sp.fins ? 0.8 : 0.66)), x0 = PATIENT.x + (back - front) / 2 * L, w = 0.11 * L * (sp.hf || 1);
  const head = sp.head === 'hammer' ? 0.44 : sp.head === 'bonnet' ? 0.455 : 0.39;
  const eyeY = sp.head === 'hammer' ? 0.195 * L : sp.head === 'bonnet' ? 0.1 * L : w * 0.7;
  return { eyes: { x: x0 + head * L, y: Y - eyeY }, gills: { x: x0 + 0.29 * L, y: Y + w * 0.75 },
           fins: { x: x0 + 0.06 * L, y: Y + w * 2.1 }, teeth: { x: x0 + frontOf(sp) * L + 16, y: Y }, measure: { x: x0 - 0.5 * L, y: Y } };
}
function checkTap(x, y) {
  if (kp.checks.every(c => c.done)) return;
  const at = checkSpots();
  for (const c of kp.checks) {
    const p = at[c.id];
    if (!c.done && Math.hypot(x - p.x, y - p.y) < 42) {
      c.done = true; sfx.spot(); burst(p.x, p.y, 10, 'rgba(142,230,176,.9)');
      keeperSay(c.said);
      if (kp.checks.every(c => c.done)) setTimeout(() => { if (state === 'keeper' && kp.phase === 'check') finishDay(); }, 3500);
      return;
    }
  }
}
function finishDay() {
  kp.phase = 'done';
  kp.stars = kp.mistakes === 0 ? 3 : kp.mistakes <= 3 ? 2 : 1;
  keeperDay++; store.set('sharkKeeperDay', keeperDay);
  const next = ROSTER[Math.min(ROSTER.length - 1, 2 + keeperDay)];
  kp.tomorrow = keeperDay + 2 < ROSTER.length ? BY[next] : null;
  sfx.win();
  keeperSay('What a day! The ' + kp.patient.name + ' is healthy, and every shark is fed.' + (kp.tomorrow ? ' Tomorrow a new shark arrives: ' + aOrAn(kp.tomorrow.name) + '!' : ''));
}

// ================= DRAWING =================
function drawFoodIcon(food, x, y, s) {
  if (FOOD_SIZE[food]) { drawFood({ kind: food, len: s, ang: 0, hue: 200, wig: t * 0.1, x, y }); return; }
  if (food === 'clams') {
    for (const [dx, c] of [[-s * 0.25, '#c9b48a'], [s * 0.25, '#b39b70']]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + dx, y, s * 0.3, Math.PI, 0); ctx.lineTo(x + dx + s * 0.3, y + s * 0.08); ctx.lineTo(x + dx - s * 0.3, y + s * 0.08); ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,30,.6)'; ctx.lineWidth = 1.5;
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(x + dx, y + s * 0.05); ctx.lineTo(x + dx + k * s * 0.2, y - s * 0.22); ctx.stroke(); }
    }
  } else { // seagrass
    ctx.strokeStyle = '#4caf50'; ctx.lineWidth = 4;
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x + k * 3, y + s * 0.35); ctx.quadraticCurveTo(x + k * 6, y, x + k * 9 + Math.sin(t * 0.05 + k) * 3, y - s * 0.4); ctx.stroke(); }
  }
}
function drawTank() {
  drawOcean(HAB.sandy);
  ctx.strokeStyle = '#5b7f99'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.roundRect(TANK.x, TANK.y, TANK.w, TANK.h, 24); ctx.stroke();
  ctx.fillStyle = '#2b4457'; ctx.fillRect(0, TANK.y + TANK.h + 7, W, H);
}
function drawKeeper() {
  if (kp.phase === 'check' || kp.phase === 'done') { drawCheck(); return; }
  drawTank();
  for (const k of kp.sharks) {
    drawShark(k.sp, k.x, k.y, k.L, k.ang, k.wag, false, 0.2);
    // name tag, with a pip for each portion
    const pips = '●'.repeat(k.fed) + '○'.repeat(k.need - k.fed);
    nameTag(k.sp.name + ' ' + pips + (k.bossy ? ' \u{1F451}' : ''), k.x, k.y - k.L * 0.22 - 8, k.fed >= k.need ? TAG.friend : k.bossy ? 'rgba(170,80,20,.85)' : TAG.small);
  }
  if (kp.phase === 'clean') {
    for (const g of kp.algae) if (g.a > 0) {
      ctx.fillStyle = `rgba(70,140,50,${g.a * 0.85})`; ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(110,180,70,${g.a * 0.6})`; ctx.beginPath(); ctx.arc(g.x - g.r * 0.3, g.y - g.r * 0.2, g.r * 0.5, 0, 7); ctx.fill();
    }
    if (mouse.y < TANK.y + TANK.h) { // the scrubber
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.roundRect(mouse.x - 30, mouse.y - 18, 60, 36, 10); ctx.fill();
      ctx.fillStyle = '#4fc3f7'; ctx.fillRect(mouse.x - 30, mouse.y + 6, 60, 12);
    }
  }
  drawParticles();
  backButton();
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  fitText('\u{1FAA3} Day ' + (keeperDay + 1) + ': ' + (kp.phase === 'clean' ? 'clean the glass' : 'feeding time'), W / 2, 38, 460, 20);
  muteButton(W - 90, 16);
  // the food tray, and the food on the end of the pole
  if (kp.phase === 'feed' || kp.phase === 'cleanIntro') {
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166'; ctx.font = 'bold 15px system-ui';
    ctx.fillText('Food', 24, 548); ctx.font = '12px system-ui'; ctx.fillStyle = '#bfe4ff'; ctx.fillText('drag it to', 24, 566); ctx.fillText('a shark', 24, 582);
    Object.keys(FOODS).forEach((food, i) => {
      const r = foodRect(i);
      ctx.fillStyle = kp.held && kp.held.food === food ? 'rgba(255,209,102,.5)' : 'rgba(255,255,255,.12)';
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill();
      drawFoodIcon(food, r.x + r.w / 2, r.y + 28, 40);
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.fillText(FOODS[food], r.x + r.w / 2, r.y + 64);
    });
    if (kp.held) {
      const f = kp.held;
      ctx.strokeStyle = '#d9d2bf'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(W / 2 + 200, H + 20); ctx.lineTo(f.x, f.y + 6); ctx.stroke();
      drawFoodIcon(f.food, f.x, f.y, 44);
    }
  }
  // what the keeper says
  if (kp.msg && t - kp.msgT < 480) {
    ctx.font = 'bold 17px system-ui'; const ls = lines(kp.msg, 760), h = 18 + ls.length * 22;
    panel(W / 2 - 400, TANK.y + 12, 800, h, 0.82);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ls.forEach((l, i) => ctx.fillText(l, W / 2, TANK.y + 36 + i * 22));
  }
}
function drawCheck() {
  // the medical pool
  ctx.fillStyle = '#9fd8ea'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2;
  for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.fillStyle = 'rgba(20,90,140,.25)'; ctx.fillRect(0, 0, W, H);
  const sp = kp.patient;
  drawSharkFit(sp, PATIENT.x, PATIENT.y, PATIENT.w, PATIENT.h, t * 0.05, false);
  backButton();
  ctx.textAlign = 'center'; ctx.fillStyle = '#073b5c'; fitText('\u{1FA7A} Check-up: ' + sp.name, W / 2, 40, 600, 24);
  if (kp.phase === 'check') {
    const at = checkSpots();
    for (const c of kp.checks) {
      const p = at[c.id];
      ctx.strokeStyle = c.done ? '#2e9e5b' : `rgba(255,209,102,${0.6 + 0.4 * Math.sin(t / 8)})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, c.done ? 22 : 26 + Math.sin(t / 8) * 3, 0, 7); ctx.stroke();
      if (c.done) { ctx.fillStyle = '#2e9e5b'; ctx.font = 'bold 22px system-ui'; ctx.fillText('✔', p.x, p.y + 8); }
      const below = c.id === 'gills' || c.id === 'fins';
      nameTag(c.label, p.x, below ? p.y + 50 : p.y - 32, c.done ? TAG.friend : 'rgba(20,60,100,.85)');
    }
    ctx.fillStyle = '#073b5c'; ctx.font = 'bold 17px system-ui';
    ctx.fillText('Checked: ' + kp.checks.filter(c => c.done).length + ' of ' + kp.checks.length, W / 2, 74);
  }
  panel(40, 420, W - 80, 84, 0.85);
  ctx.textAlign = 'center'; ctx.font = 'bold 18px system-ui'; ctx.fillStyle = '#fff';
  wrapText(kp.msg, W / 2, 452, W - 140, 23);
  if (kp.phase === 'done') {
    for (let i = 0; i < 3; i++) star(W / 2 - 60 + i * 60, 90, 22, i < kp.stars);
    ctx.font = 'bold 16px system-ui'; ctx.fillStyle = '#073b5c';
    ctx.fillText(kp.mistakes === 0 ? 'A perfect day: no mistakes!' : kp.mistakes + (kp.mistakes === 1 ? ' mistake' : ' mistakes') + ' today. Try for none!', W / 2, 132);
    button({ x: W / 2 - 310, y: 520, w: 300, h: 64 }, 'Next day ▶', () => { if (settled()) startDay(); }, { size: 22 });
    button({ x: W / 2 + 10, y: 520, w: 300, h: 64 }, 'Home', () => setState('menu'), { size: 22, bg: '#7fd8ff' });
  }
}

function drawKeeperMenu() {
  drawTank(); dim(0.55);
  backButton();
  title('\u{1FAA3} AQUARIUM KEEPER', 80, 46, '#ffe08a');
  ctx.font = '20px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center';
  wrapText('You look after the shark tank! Feed every shark the right food, keep the glass clean, and give a shark its check-up.', W / 2, 126, 720, 26);
  const show = ROSTER.slice(0, Math.min(ROSTER.length, 3 + keeperDay));
  show.slice(0, 7).forEach((id, i) => drawSharkFit(BY[id], W / 2 + (i - (Math.min(7, show.length) - 1) / 2) * 120, 232, 110, 50, t * 0.1, false));
  button({ x: W / 2 - 200, y: 290, w: 400, h: 90 }, 'Start day ' + (keeperDay + 1), startDay, { size: 28, sub: Math.min(3 + keeperDay, 6) + ' sharks in the tank today' });
  panel(W / 2 - 330, 410, 660, 90, 0.6);
  ctx.textAlign = 'center'; ctx.font = 'bold 15px system-ui'; ctx.fillStyle = '#ffd166';
  ctx.fillText('Did you know?', W / 2, 436);
  ctx.font = '17px system-ui'; ctx.fillStyle = '#fff';
  wrapText(KEEP_FACTS[Math.floor(t / 600) % KEEP_FACTS.length], W / 2, 462, 620, 22);
  ctx.font = '15px system-ui'; ctx.fillStyle = '#bfe4ff';
  ctx.fillText('Days worked: ' + keeperDay + '   ·   Sharks in your aquarium: ' + show.length + ' of ' + ROSTER.length, W / 2, 540);
}

SCREENS.keeperMenu = { draw: drawKeeperMenu };
SCREENS.keeper = { draw: drawKeeper, update: updateKeeper, tap: keeperTap, drag: keeperDrag, release: keeperRelease, back: () => setState('keeperMenu') };
