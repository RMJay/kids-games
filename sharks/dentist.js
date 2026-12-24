'use strict';
// Shark Dentist: sharks come to the clinic. Scrub their teeth clean, then
// find the right new tooth for the one that falls out. Some visits, a tooth
// is found on the beach, and you say whose it is. Uses game.js's helpers.

const DENT_SHARKS = Object.keys(TEETH).map(id => BY[id]);
const PATIENT_SHARKS = DENT_SHARKS.filter(s => !TEETH[s.id].dugUp);   // the rest are only dug up
let teethGot = new Set(store.get('sharkTeeth', []).filter(id => TEETH[id]));
const PATIENTS = 5, MYSTERY_AT = 2;   // which patient of a visit is a mystery tooth instead
let dent = null;
let teethSel = null;   // the tooth picked in the collection

// ================= TEETH =================
// A tooth's crown, one unit tall, standing on y = 0 and pointing up (-y).
const TOOTH_W = { tri: 1, smoothTri: 1, mega: 1.16, cockscomb: 1.1, dagger: 0.44, nail: 0.24, fang: 0.44,
  trident: 0.9, comb: 1.5, whorl: 1.1, cladodont: 1, molar: 1, crusher: 1, cookie: 1.8, hook: 0.6, greenland: 1 };
// a straight edge with saw-teeth along it (n of them, amp high)
function sawEdge(p, x1, y1, x2, y2, n, amp) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), nx = dy / len, ny = -dx / len;
  for (let i = 1; i <= n; i++) {
    const f = (i - 0.5) / n;
    if (amp) p.lineTo(x1 + dx * f - nx * amp, y1 + dy * f - ny * amp);
    p.lineTo(x1 + dx * i / n, y1 + dy * i / n);
  }
}
function crownPath(shape) {
  const p = new Path2D();
  switch (shape) {
    case 'tri': case 'smoothTri': case 'mega': {
      const w = shape === 'mega' ? 0.58 : 0.5, h = shape === 'mega' ? 1.1 : 1.05;
      const n = shape === 'smoothTri' ? 1 : 12, amp = shape === 'smoothTri' ? 0 : shape === 'mega' ? 0.014 : 0.03;
      p.moveTo(-w, 0); sawEdge(p, -w, 0, 0, -h, n, amp); sawEdge(p, 0, -h, w, 0, n, amp); break;
    }
    case 'cockscomb':
      p.moveTo(-0.55, 0); sawEdge(p, -0.55, 0, 0.15, -0.9, 10, 0.03);
      sawEdge(p, 0.15, -0.9, 0.08, -0.45, 3, 0.02); sawEdge(p, 0.08, -0.45, 0.55, -0.26, 5, 0.03);
      p.lineTo(0.55, 0); break;
    case 'dagger':
      p.moveTo(-0.22, 0); p.quadraticCurveTo(-0.2, -0.85, 0.06, -1.35); p.quadraticCurveTo(0.03, -0.75, 0.22, 0); break;
    case 'nail':
      p.moveTo(-0.12, 0); p.lineTo(-0.05, -1.2); p.lineTo(0, -1.3); p.lineTo(0.05, -1.2); p.lineTo(0.12, 0); break;
    case 'fang':
      p.moveTo(-0.22, 0); p.quadraticCurveTo(-0.26, -0.8, 0.2, -1.15); p.quadraticCurveTo(0.02, -0.7, 0.22, 0); break;
    case 'trident':
      p.moveTo(-0.45, 0); p.lineTo(-0.45, -0.12);
      for (const cx of [-0.3, 0, 0.3]) { p.lineTo(cx - 0.07, -0.12); p.lineTo(cx, cx ? -0.8 : -0.95); p.lineTo(cx + 0.07, -0.12); }
      p.lineTo(0.45, -0.12); p.lineTo(0.45, 0); break;
    case 'comb':
      p.moveTo(-0.75, 0); p.lineTo(-0.75, -0.2);
      for (let k = 0; k < 6; k++) { const x0 = -0.75 + k * 0.25; p.lineTo(x0 + 0.18, -0.2 - (0.75 - k * 0.1)); p.lineTo(x0 + 0.25, -0.2); }
      p.lineTo(0.75, 0); break;
    case 'cladodont':
      p.moveTo(-0.5, 0); p.lineTo(-0.5, -0.1); p.lineTo(-0.45, -0.6); p.lineTo(-0.35, -0.1);
      p.lineTo(-0.25, -0.32); p.lineTo(-0.13, -0.1); p.lineTo(0, -1.1); p.lineTo(0.13, -0.1);
      p.lineTo(0.25, -0.32); p.lineTo(0.35, -0.1); p.lineTo(0.45, -0.6); p.lineTo(0.5, -0.1); p.lineTo(0.5, 0); break;
    case 'molar':
      p.roundRect(-0.5, -0.42, 1, 0.42, 0.16); break;
    case 'crusher':
      p.moveTo(-0.5, 0);
      for (const [x, y] of [[-0.5, -0.15], [-0.4, -0.35], [-0.3, -0.2], [-0.2, -0.42], [-0.1, -0.25], [0, -0.7],
                            [0.1, -0.25], [0.2, -0.42], [0.3, -0.2], [0.4, -0.35], [0.5, -0.15]]) p.lineTo(x, y);
      p.lineTo(0.5, 0); break;
    case 'cookie': // the whole joined band of bottom teeth
      p.moveTo(-0.9, 0);
      for (let k = 0; k < 3; k++) { const x0 = -0.9 + k * 0.6; p.lineTo(x0 + 0.3, -0.85); p.lineTo(x0 + 0.6, 0); }
      break;
    case 'hook':
      p.moveTo(-0.3, 0); p.quadraticCurveTo(-0.35, -0.6, 0.25, -0.75); p.quadraticCurveTo(0, -0.45, 0.3, 0); break;
    case 'greenland':
      p.moveTo(-0.5, 0); p.lineTo(-0.5, -0.4); p.lineTo(-0.05, -0.42); p.lineTo(0.5, -0.85);
      p.lineTo(0.3, -0.4); p.lineTo(0.5, -0.38); p.lineTo(0.5, 0); break;
  }
  p.closePath();
  return p;
}
const CROWNS = {};
const crown = shape => CROWNS[shape] || (CROWNS[shape] = crownPath(shape));

// a tooth with its base at (x, y), s tall, turned by rot; root: show the root (out of the gums)
function drawTooth(shape, x, y, s, rot = 0, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  const w = TOOTH_W[shape] / 2, lw = 1.5 / s;
  if (o.root) {
    ctx.fillStyle = o.fossil ? '#6b5845' : '#dcc9a5';
    ctx.beginPath(); ctx.moveTo(-w, 0);
    ctx.quadraticCurveTo(-w, 0.36, -w * 0.45, 0.32); ctx.quadraticCurveTo(0, 0.18, w * 0.45, 0.32);
    ctx.quadraticCurveTo(w, 0.36, w, 0); ctx.fill();
  }
  if (shape === 'whorl') {   // a whole spiral of teeth, not one tooth: no root
    if (o.ghost) { ctx.setLineDash([0.08, 0.06]); ctx.strokeStyle = 'rgba(255,240,150,.9)'; ctx.lineWidth = 3 / s;
                   ctx.beginPath(); ctx.arc(0, -0.5, 0.55, 0, 7); ctx.stroke(); }
    else drawWhorl(0, -0.5, 0.55, o.fossil ? '#8a7c6c' : '#fffdf6', o.fossil ? '#2e2925' : '#a89c80', 0.03);
    ctx.restore(); return;
  }
  const c = crown(shape);
  if (o.ghost) {
    ctx.setLineDash([0.08, 0.06]); ctx.strokeStyle = 'rgba(255,240,150,.9)'; ctx.lineWidth = 3 / s; ctx.stroke(c);
  } else {
    const g = ctx.createLinearGradient(-w, 0, w, 0);
    if (o.fossil) { g.addColorStop(0, '#3a332d'); g.addColorStop(0.5, '#6e6358'); g.addColorStop(1, '#2e2925'); }
    else { g.addColorStop(0, '#e9e3d2'); g.addColorStop(0.5, '#fffdf6'); g.addColorStop(1, '#ddd5c0'); }
    ctx.fillStyle = g; ctx.fill(c);
    if (shape === 'mega') { // the dark band (bourlette) where a megalodon tooth meets its root
      ctx.save(); ctx.clip(c); ctx.fillStyle = 'rgba(30,25,20,.55)';
      ctx.beginPath(); ctx.moveTo(-0.6, 0); ctx.lineTo(0, -0.16); ctx.lineTo(0.6, 0); ctx.lineTo(0.6, -0.09); ctx.lineTo(0, -0.26); ctx.lineTo(-0.6, -0.09); ctx.fill();
      ctx.restore();
    }
    if (shape === 'molar') { ctx.strokeStyle = 'rgba(150,135,110,.7)'; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(-0.35, -0.2); ctx.lineTo(0.35, -0.2); ctx.stroke(); }
    ctx.strokeStyle = o.fossil ? '#1f1a16' : '#a89c80'; ctx.lineWidth = lw; ctx.stroke(c);
  }
  ctx.restore();
}
// fit a tooth, with its root, in a box
function drawToothFit(id, cx, cy, box, o = {}) {
  const T = TEETH[id], w = TOOTH_W[T.shape];
  const s = Math.min(box / 1.45, box / (w * 1.1)) * (T.tiny ? 0.55 : 1);
  drawTooth(T.shape, cx, cy + s * 0.5, s, 0, { root: T.shape !== 'whorl', fossil: T.fossil, ...o });
}

// ================= THE CLINIC =================
function openClinic() {
  // patients not in the collection come first
  const fresh = shuffle(PATIENT_SHARKS.filter(s => !teethGot.has(s.id))), old = shuffle(PATIENT_SHARKS.filter(s => teethGot.has(s.id)));
  dent = { queue: [...fresh, ...old].slice(0, PATIENTS), n: 0, got: [], helped: 0 };
  // a tooth that's only ever dug up can be the mystery one, always until it's collected
  const dug = shuffle(DENT_SHARKS.filter(s => TEETH[s.id].dugUp));
  const find = dug.find(s => !teethGot.has(s.id)) || (Math.random() < 0.3 && dug[0]);
  if (find) dent.queue[MYSTERY_AT] = find;
  sfx.click(); setState('dent'); nextPatient();
}
function nextPatient() {
  const sp = dent.queue[dent.n];
  dent.sp = sp; dent.T = TEETH[sp.id]; dent.tries = 0; dent.picked = new Set(); dent.stageT = t;
  dent.fact = pick(TOOTH_FACTS);
  if (dent.n === MYSTERY_AT) {
    dent.stage = 'mystery';
    const others = shuffle(DENT_SHARKS.filter(s => TEETH[s.id].group !== dent.T.group)).slice(0, 2);
    dent.options = shuffle([sp, ...others]);
    speak((dent.T.fossil ? 'You dug up a fossil tooth!' : 'You found a tooth on the beach!') + ' Which shark did it come from?');
    return;
  }
  dent.stage = 'scrub';
  dent.jaw = layoutJaw(dent.T);
  const spots = shuffle(dent.jaw.filter(k => !k.gap));
  dent.gunk = spots.slice(0, 6).map(k => ({ x: k.x + rand(-8, 8), y: k.y + (k.upper ? 1 : -1) * k.s * 0.4, r: rand(16, 24),
                                           dirt: 1, hue: pick([95, 40, 25]), seed: Math.random() * 1000 }));
  const n = dent.T.shape === 'cookie' || TEETH[sp.id].tiny ? 3 : dent.n < 2 ? 3 : 4;
  const others = shuffle(PATIENT_SHARKS.filter(s => TEETH[s.id].group !== dent.T.group)).slice(0, n - 1);
  dent.options = shuffle([sp, ...others]);
  spot(sp);
  speak('Next patient: ' + aOrAn(sp.name) + '! Rub its teeth with your finger to scrub them clean.');
}

// where each tooth sits round the open mouth: an ellipse, top jaw pointing down
const MOUTH = { x: 350, y: 355, rx: 235, ry: 135 };
function layoutJaw(T) {
  const out = [];
  for (const upper of [true, false]) {
    const shape = upper ? (T.upper || T.shape) : T.shape;
    const s = T.tiny ? 20 : shape === 'cookie' ? 42 : shape === 'nail' && T.upper ? 30 : 46;
    const a0 = upper ? Math.PI + 0.32 : 0.32, a1 = upper ? 2 * Math.PI - 0.32 : Math.PI - 0.32;
    const arc = (a1 - a0) * (MOUTH.rx + MOUTH.ry) / 2;
    const n = Math.max(3, Math.min(16, Math.round(arc / (TOOTH_W[shape] * s * (shape === 'cookie' ? 1 : 1.25)))));
    for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * (i + 0.5) / n;
      const x = MOUTH.x + Math.cos(a) * MOUTH.rx, y = MOUTH.y + Math.sin(a) * MOUTH.ry;
      // point at the middle of the mouth
      const nx = -Math.cos(a) / MOUTH.rx, ny = -Math.sin(a) / MOUTH.ry;
      out.push({ x, y, s, shape, upper, rot: Math.atan2(ny, nx) + Math.PI / 2, gap: !upper && i === Math.floor(n / 2) });
    }
  }
  return out;
}

function scrubAt(x, y) {
  if (!dent || dent.stage !== 'scrub') return;
  let left = 0;
  for (const g of dent.gunk) {
    if (g.dirt > 0 && Math.hypot(x - g.x, y - g.y) < g.r + 26) {
      g.dirt -= 0.09;
      if (Math.random() < 0.15) beep(rand(900, 1300), 0.03, 'sine', 0.03);
      if (g.dirt <= 0) { burst(g.x, g.y, 10, 'rgba(255,255,255,.9)'); sfx.click(); }
    }
    if (g.dirt > 0) left++;
  }
  if (!left) { dent.stage = 'wobble'; dent.stageT = t; sfx.spot(); speak('Sparkly clean! Oh, but one tooth is wobbly...'); }
}

function pickTooth(sp) {
  if (dent.stage !== 'fix' || dent.picked.has(sp.id)) return;
  dent.picked.add(sp.id); dent.tries++;
  if (sp === dent.sp) {
    dent.stage = 'fixed'; dent.stageT = t; dent.from = dent.options.indexOf(sp);
    sfx.right(); reward();
    speak('Perfect fit! ' + dent.T.fact);
  } else {
    sfx.wrong(); speak("That's " + aOrAn(sp.name) + ' tooth. Try another one!');
  }
}
function pickShark(sp) {
  if (dent.stage !== 'mystery' || dent.picked.has(sp.id)) return;
  dent.picked.add(sp.id); dent.tries++;
  if (sp === dent.sp) {
    dent.stage = 'solved'; dent.stageT = t; sfx.right(); reward(); spot(sp);
    speak('Yes! It was ' + aOrAn(sp.name) + ' tooth. ' + dent.T.fact);
  } else { sfx.wrong(); speak('Not that one. Look at the tooth again!'); }
}
// right first time: the tooth goes in the collection
function reward() {
  dent.helped++;
  if (dent.tries === 1 && !teethGot.has(dent.sp.id)) {
    teethGot.add(dent.sp.id); store.set('sharkTeeth', [...teethGot]);
    dent.got.push(dent.sp.id); dent.newTooth = true;
  } else dent.newTooth = false;
}
function nextAfterPatient() {
  hush(); sfx.click();
  dent.n++;
  if (dent.n < dent.queue.length) { nextPatient(); return; }
  setState('dentEnd'); sfx.win();
  speak('The clinic is closed! You helped ' + dent.helped + ' sharks.' +
        (dent.got.length ? ' You collected ' + dent.got.length + ' new ' + (dent.got.length === 1 ? 'tooth' : 'teeth') + '!' : ''));
}

// the loose tooth wobbles, then falls out
function updateDent() {
  if (!dent) return;
  if (dent.stage === 'wobble' && t - dent.stageT > 110) {
    dent.stage = 'fix'; dent.stageT = t;
    speak('It fell out! Which new tooth fits ' + aOrAn(dent.sp.name) + '?');
  }
}

// ================= DRAWING =================
function drawPatient(sp) {
  const body = sp.body, cx = MOUTH.x;
  // head and lighter belly
  const g = ctx.createLinearGradient(0, 60, 0, 590);
  g.addColorStop(0, shade(body, -0.12)); g.addColorStop(0.55, shade(body, 0.05)); g.addColorStop(1, shade(body, 0.25));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, 330, 330, 262, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.ellipse(cx, 450, 280, 130, 0, 0, 7); ctx.fill();
  if (sp.pattern === 'whale' || sp.pattern === 'spots' || sp.pattern === 'stripes' || sp.pattern === 'saddles') {
    const R = rng(sp.i * 31 + 3); ctx.fillStyle = sp.spot; ctx.globalAlpha = 0.6;
    for (let i = 0; i < 30; i++) {
      const a = R() * Math.PI * 2, d = 0.65 + R() * 0.3;
      const x = cx + Math.cos(a) * 320 * d, y = 330 + Math.sin(a) * 250 * d;
      if (y < 200 || Math.abs(x - cx) > 260) { ctx.beginPath(); ctx.arc(x, y, sp.pattern === 'whale' ? 5 : 9, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }
  if (sp.glow) { ctx.fillStyle = 'rgba(127,247,255,.6)'; for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.arc(cx - 250 + i * 29, 520 + Math.sin(i) * 12, 4, 0, 7); ctx.fill(); } }
  // eyes, looking at you
  for (const s of [-1, 1]) {
    const ex = cx + s * 215, ey = 165;
    ctx.fillStyle = sp.eye || '#0b0b0b'; ctx.beginPath(); ctx.arc(ex, ey, 22, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 7, ey - 7, 7, 0, 7); ctx.fill();
  }
  // nostrils
  ctx.fillStyle = shade(body, -0.3);
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + s * 60, 140, 14, 6, s * 0.3, 0, 7); ctx.fill(); }
  // the open mouth
  ctx.fillStyle = '#4a0f1a'; ctx.beginPath(); ctx.ellipse(MOUTH.x, MOUTH.y, MOUTH.rx + 18, MOUTH.ry + 18, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a060c'; ctx.beginPath(); ctx.ellipse(MOUTH.x, MOUTH.y + 10, MOUTH.rx * 0.6, MOUTH.ry * 0.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c4566a'; ctx.beginPath(); ctx.ellipse(MOUTH.x, MOUTH.y + 85, 120, 38, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e88b9b'; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.ellipse(MOUTH.x, MOUTH.y, MOUTH.rx + 6, MOUTH.ry + 6, 0, 0, 7); ctx.stroke();
}
function drawJaw() {
  const fall = dent.stage === 'fix' || dent.stage === 'fixed';
  for (const k of dent.jaw) {
    let x = k.x, y = k.y, alpha = 1, rot = k.rot;
    if (k.gap) {
      if (dent.stage === 'wobble') rot += Math.sin((t - dent.stageT) * 0.5) * 0.18 * Math.min(1, (t - dent.stageT) / 30);
      if (fall) {
        const f = (t - dent.stageT) / 40;
        if (dent.stage === 'fix' && f < 1) { y += f * f * 140; alpha = 1 - f; rot += f * 2; }
        else if (dent.stage === 'fix') {   // the empty space shows its shape, glowing
          ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t / 8);
          drawTooth(k.shape, x, y, k.s, rot, { ghost: true }); ctx.globalAlpha = 1; continue;
        } else {   // the new tooth flies in from the tray
          const p = Math.min(1, (t - dent.stageT) / 30), r = trayRect(dent.from), ease = 1 - (1 - p) * (1 - p);
          x = r.x + r.w / 2 + (k.x - r.x - r.w / 2) * ease; y = r.y + r.h / 2 + (k.y - r.y - r.h / 2) * ease;
          rot = k.rot * ease;
          if (p >= 1 && !dent.sparkled) { dent.sparkled = true; burst(k.x, k.y, 24, 'rgba(255,240,150,.95)'); }
        }
      }
    }
    drawTooth(k.shape, x, y, k.s, rot, { alpha, fossil: dent.T.fossil });
  }
}
function drawGunk() {
  for (const g of dent.gunk) if (g.dirt > 0) {
    const R = rng(g.seed);
    ctx.globalAlpha = Math.min(1, g.dirt * 1.3);
    ctx.fillStyle = `hsl(${g.hue},55%,${g.hue === 95 ? 35 : 40}%)`;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(g.x + (R() - 0.5) * g.r, g.y + (R() - 0.5) * g.r, g.r * (0.35 + R() * 0.35) * (0.5 + g.dirt * 0.5), 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
function drawBrush(x, y) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.roundRect(8, -6, 90, 12, 6); ctx.fill();
  ctx.fillStyle = '#e3f2fd'; ctx.fillRect(-22, -7, 32, 14);
  ctx.fillStyle = '#fff'; for (let i = 0; i < 6; i++) ctx.fillRect(-21 + i * 5.2, -20, 3.5, 13);
  ctx.restore();
}
function trayRect(i) {
  const n = dent.options.length, h = n === 4 ? 112 : 140, gap = 10, y0 = 92;
  return { x: 700, y: y0 + i * (h + gap), w: 240, h };
}

function drawDent() {
  drawOcean(HAB.reef); dim(0.35);
  const sp = dent.sp;
  backButton();
  ctx.textAlign = 'left'; ctx.fillStyle = '#bfe4ff'; ctx.font = 'bold 15px system-ui';
  ctx.fillText('Patient ' + (dent.n + 1) + ' of ' + dent.queue.length, 120, 28);
  if (dent.stage === 'mystery' || dent.stage === 'solved') { drawMystery(); return; }
  ctx.fillStyle = '#fff'; fitText(sp.name, 120, 50, 420, 20);
  drawPatient(sp);
  drawJaw();
  if (dent.stage === 'scrub') {
    drawGunk();
    if (mouse.x > 0 && mouse.x < 680) drawBrush(mouse.x, mouse.y);
  }
  drawParticles();
  speakButton(W - 66, 14, () => speak(dentSay(), true));
  // right-hand side: what to do, and the tray of teeth
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd166';
  if (dent.stage === 'scrub') {
    fitText('Scrub the teeth clean!', 820, 80, 240, 22);
    ctx.font = '16px system-ui'; ctx.fillStyle = '#e8f7ff';
    wrapText('Rub your finger over the green and brown bits.', 820, 112, 220, 21);
    const left = dent.gunk.filter(g => g.dirt > 0).length;
    ctx.font = 'bold 18px system-ui'; ctx.fillText(left + ' bits left', 820, 190);
  } else if (dent.stage === 'wobble') {
    fitText('Sparkly clean!', 820, 80, 240, 24);
    ctx.font = '17px system-ui'; ctx.fillStyle = '#e8f7ff'; wrapText('Oh! One tooth is wobbly...', 820, 114, 220, 22);
  } else {
    fitText(dent.stage === 'fix' ? 'Which tooth fits?' : 'Perfect fit!', 820, 76, 240, 22);
    dent.options.forEach((o, i) => {
      const r = trayRect(i), tried = dent.picked.has(o.id), right = o === sp;
      const flown = right && dent.stage === 'fixed';
      button(r, '', () => pickTooth(o), { bg: tried && !right ? '#e7b1b1' : right && dent.stage === 'fixed' ? '#a6e3c3' : inRect(mouse, r) && dent.stage === 'fix' ? '#ffe9a8' : '#eef3f6' });
      if (!flown) drawToothFit(o.id, r.x + r.w / 2, r.y + r.h / 2 - (tried || dent.stage === 'fixed' ? 10 : 0), r.h - 36);
      if (tried || dent.stage === 'fixed') {
        ctx.textAlign = 'center'; ctx.fillStyle = right ? '#0f5132' : tried ? '#7a1d1d' : '#1b2a38';
        fitText((right ? '✔ ' : tried ? '✘ ' : '') + o.name, r.x + r.w / 2, r.y + r.h - 10, r.w - 16, 15);
      }
    });
  }
  if (dent.stage === 'fixed' && t - dent.stageT > 30) {
    panel(20, 470, 660, 120, 0.9);
    ctx.textAlign = 'left'; ctx.font = 'bold 20px system-ui'; ctx.fillStyle = '#8ee6b0';
    ctx.fillText(dent.newTooth ? '\u{1F9B7} New tooth for your collection!' : 'Perfect fit! All better.', 40, 500);
    ctx.font = '16px system-ui'; ctx.fillStyle = '#fff'; wrapText(dent.T.fact, 40, 526, 450, 20);
    button({ x: 500, y: 492, w: 166, h: 84 }, dent.n + 1 < dent.queue.length ? 'Next patient ▶' : 'Close the clinic ▶',
           nextAfterPatient, { size: 19 });
  } else if (dent.stage !== 'fixed') {
    panel(20, 540, 660, 50, 0.7);
    ctx.textAlign = 'left'; ctx.font = '15px system-ui'; ctx.fillStyle = '#e8f7ff';
    fitText('\u{1F988} ' + dent.fact, 36, 571, 630, 15, 'normal');
  }
}
function dentSay() {
  const sp = dent.sp;
  if (dent.stage === 'scrub') return aOrAn(sp.name) + ' needs its teeth cleaned. Rub your finger over the dirty bits!';
  if (dent.stage === 'fix') return 'Which new tooth fits ' + aOrAn(sp.name) + '? Look at its other teeth.';
  if (dent.stage === 'fixed' || dent.stage === 'solved') return dent.T.fact;
  if (dent.stage === 'mystery') return 'Which shark did this tooth come from? ' + dent.options.map(o => o.name).join(', or ') + '?';
  return dent.fact;
}

function drawMystery() {
  const T = dent.T, solved = dent.stage === 'solved';
  ctx.fillStyle = '#fff'; fitText(T.fossil ? 'You dug up a fossil tooth!' : 'You found a tooth on the beach!', 120, 52, 520, 20);
  // sand, with the tooth lying on it
  const g = ctx.createLinearGradient(0, 80, 0, 460);
  g.addColorStop(0, '#f1d9a6'); g.addColorStop(1, '#d9b77a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(30, 80, 640, 380, 20); ctx.fill();
  const R = rng(dent.sp.i); ctx.fillStyle = 'rgba(150,110,60,.25)';
  for (let i = 0; i < 70; i++) { ctx.beginPath(); ctx.arc(40 + R() * 620, 90 + R() * 360, 1 + R() * 3, 0, 7); ctx.fill(); }
  drawToothFit(dent.sp.id, 350, 270, 260);
  if (T.tiny) { ctx.textAlign = 'center'; ctx.font = 'bold 16px system-ui'; ctx.fillStyle = '#6b4b1f'; ctx.fillText('(Seen through a magnifying glass: it is really tiny!)', 350, 440); }
  speakButton(W - 66, 14, () => speak(dentSay(), true));
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd166'; fitText(solved ? 'You got it!' : 'Whose tooth is it?', 820, 76, 240, 22);
  dent.options.forEach((o, i) => {
    const r = { x: 700, y: 92 + i * 128, w: 240, h: 118 }, tried = dent.picked.has(o.id), right = o === dent.sp;
    button(r, '', () => pickShark(o), { bg: tried && !right ? '#e7b1b1' : solved && right ? '#a6e3c3' : inRect(mouse, r) && !solved ? '#ffe9a8' : '#eef3f6' });
    drawSharkFit(o, r.x + r.w / 2, r.y + 48, r.w - 30, 72, t * 0.1, false);
    ctx.fillStyle = '#1b2a38'; ctx.textAlign = 'center'; fitText((tried ? (right ? '✔ ' : '✘ ') : '') + o.name, r.x + r.w / 2, r.y + 106, r.w - 16, 16);
  });
  if (solved) {
    panel(20, 470, 660, 120, 0.9);
    ctx.textAlign = 'left'; ctx.font = 'bold 20px system-ui'; ctx.fillStyle = '#8ee6b0';
    ctx.fillText(dent.newTooth ? '\u{1F9B7} New tooth for your collection!' : "Yes! It's " + aOrAn(dent.sp.name) + ' tooth.', 40, 500);
    ctx.font = '16px system-ui'; ctx.fillStyle = '#fff'; wrapText(T.fact, 40, 526, 620, 20);
    button({ x: 700, y: 486, w: 240, h: 64 }, 'Next patient ▶', nextAfterPatient, { size: 20 });
  }
  drawParticles();
}

function drawDentMenu() {
  drawOcean(HAB.reef); dim(0.6);
  backButton();
  title('\u{1F9B7} SHARK DENTIST', 82, 50, '#7fe0ff');
  ctx.font = '20px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center';
  wrapText('Sharks are coming to your clinic! Scrub their teeth clean, and find the right new tooth for each one.', W / 2, 128, 700, 26);
  // a row of teeth to show what's in store
  const show = ['greatWhite', 'tiger', 'mako', 'frilled', 'horn', 'megalodon', 'cookiecutter'];
  show.forEach((id, i) => drawToothFit(id, W / 2 + (i - 3) * 100, 230, 80, { alpha: teethGot.has(id) ? 1 : 0.85 }));
  button({ x: W / 2 - 320, y: 300, w: 310, h: 90 }, 'Open the clinic', openClinic, { size: 26, sub: PATIENTS + ' patients are waiting' });
  button({ x: W / 2 + 10, y: 300, w: 310, h: 90 }, 'Tooth Collection', () => { sfx.click(); teethSel = null; setState('teeth'); },
         { size: 26, sub: teethGot.size + ' of ' + DENT_SHARKS.length + ' teeth collected', bg: '#7fd8ff' });
  panel(W / 2 - 330, 420, 660, 90, 0.6);
  ctx.textAlign = 'center'; ctx.font = 'bold 15px system-ui'; ctx.fillStyle = '#ffd166';
  ctx.fillText('Did you know?', W / 2, 446);
  ctx.font = '17px system-ui'; ctx.fillStyle = '#fff';
  wrapText(TOOTH_FACTS[Math.floor(t / 600) % TOOTH_FACTS.length], W / 2, 472, 620, 22);
}

function drawDentEnd() {
  drawOcean(HAB.reef); dim(0.7);
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px system-ui'; ctx.fillStyle = '#ffd166';
  ctx.fillText('The clinic is closed!', W / 2, 100);
  ctx.font = '24px system-ui'; ctx.fillStyle = '#fff';
  ctx.fillText('You helped ' + dent.helped + ' sharks. Their teeth are sparkling!', W / 2, 150);
  if (dent.got.length) {
    ctx.font = 'bold 20px system-ui'; ctx.fillStyle = '#8ee6b0';
    ctx.fillText('New teeth for your collection:', W / 2, 205);
    dent.got.forEach((id, i) => {
      const x = W / 2 + (i - (dent.got.length - 1) / 2) * 150;
      drawToothFit(id, x, 280, 100);
      ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center'; fitText(BY[id].name, x, 360, 140, 14);
    });
  } else {
    ctx.font = '19px system-ui'; ctx.fillStyle = '#bfe4ff';
    wrapText(teethGot.size === DENT_SHARKS.length ? 'You have every tooth in the collection. What a dentist!'
             : 'Get a patient right first time to win its tooth for your collection.', W / 2, 260, 640, 26);
  }
  button({ x: W / 2 - 310, y: 410, w: 300, h: 64 }, 'Open again', () => { if (settled()) openClinic(); }, { size: 22 });
  button({ x: W / 2 + 10, y: 410, w: 300, h: 64 }, 'Tooth Collection', () => { if (settled()) { teethSel = null; setState('teeth'); } }, { size: 22, bg: '#7fd8ff' });
  button({ x: W / 2 - 100, y: 500, w: 200, h: 44 }, 'Home', () => { if (settled()) setState('menu'); }, { ...smallBtn, size: 17, radius: 12 });
}

function drawTeethBook() {
  ctx.fillStyle = '#021626'; ctx.fillRect(0, 0, W, H);
  backButton(() => setState('dentMenu'));
  title('TOOTH COLLECTION: ' + teethGot.size + ' of ' + DENT_SHARKS.length, 42, 28);
  const rowH = Math.min(116, 464 / Math.ceil(DENT_SHARKS.length / 4)), box = Math.min(80, rowH - 16);
  DENT_SHARKS.forEach((sp, i) => {
    const r = { x: 26 + (i % 4) * 230, y: 66 + Math.floor(i / 4) * rowH, w: 218, h: rowH - 10 }, got = teethGot.has(sp.id);
    ctx.fillStyle = teethSel === sp ? 'rgba(127,224,255,.25)' : 'rgba(255,255,255,.07)';
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 12); ctx.fill();
    if (teethSel === sp) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke(); }
    if (got) drawToothFit(sp.id, r.x + 52, r.y + r.h / 2, box);
    else { ctx.globalAlpha = 0.25; drawToothFit(sp.id, r.x + 52, r.y + r.h / 2, box, { ghost: true }); ctx.globalAlpha = 1; }
    ctx.textAlign = 'left'; ctx.fillStyle = got ? '#fff' : 'rgba(255,255,255,.4)';
    ctx.font = 'bold 15px system-ui';
    const ls = lines(got ? sp.name : '???', r.w - 110);
    ls.slice(0, 2).forEach((l, k) => ctx.fillText(l, r.x + 100, r.y + r.h / 2 + 5 + (k - (Math.min(2, ls.length) - 1) / 2) * 19));
    hits.push({ r, fn: () => {
      if (!got) { sfx.wrong(); teethSel = null; return; }
      sfx.click(); teethSel = sp; speak(sp.name + '. ' + TEETH[sp.id].fact);
    } });
  });
  ctx.fillStyle = 'rgba(255,255,255,.08)';
  ctx.beginPath(); ctx.roundRect(26, 534, W - 52, 58, 12); ctx.fill();
  ctx.font = '16px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center';
  wrapText(teethSel ? teethSel.name + ': ' + TEETH[teethSel.id].fact
           : 'Tap a tooth to hear about it. Win more teeth by getting patients right first time.', W / 2, 558, W - 90, 20);
}
