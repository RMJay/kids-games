'use strict';
// Big Blue's drawings: every animal side on, nose to the right, and the sea.

// ================= MAMMALS =================
// body shape by nose: [tail taper, nose taper, share of the body above the middle line]
const NOSE = { rorqual: [0.9, 0.5, 0.55], beak: [0.9, 0.42, 0.55], melon: [0.9, 0.26, 0.55], box: [0.9, 0.1, 0.5],
  arch: [0.8, 0.3, 0.62], blunt: [0.9, 0.36, 0.55], seal: [0.75, 0.55, 0.55], walrus: [0.7, 0.35, 0.55], otter: [0.7, 0.6, 0.55] };

// how thick the body is above (top) and below (bot) the middle line, at x from -0.5 (tail) to the nose
function makeProfile(sp) {
  const [a, b, up] = NOSE[sp.nose], nose = 0.5 - (sp.beak || 0);
  const peak = a / (a + b), norm = Math.pow(peak, a) * Math.pow(1 - peak, b);
  return x => {
    const s = Math.max(0, Math.min(1, (x + 0.5) / (nose + 0.5)));
    const th = Math.max(0.018, sp.T * Math.pow(s, a) * Math.pow(1 - s, b) / norm);
    return [th * up, th * (1 - up)];
  };
}
const PROFILES = {};
const profileOf = sp => PROFILES[sp.id] || (PROFILES[sp.id] = makeProfile(sp));

// the body outline, at unit length: top from tail to nose, then the bottom back
function bodyPath(sp) {
  const prof = profileOf(sp), nose = 0.5 - (sp.beak || 0), pts = [];
  const N = 30;
  for (let i = 0; i <= N; i++) { const x = -0.5 + (nose + 0.5) * i / N; pts.push([x, -prof(x)[0]]); }
  for (let i = N; i >= 0; i--) { const x = -0.5 + (nose + 0.5) * i / N; pts.push([x, prof(x)[1]]); }
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    p.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  }
  p.closePath();
  return p;
}
const BODIES = {};
const bodyOf = sp => BODIES[sp.id] || (BODIES[sp.id] = bodyPath(sp));

// draws at unit length: the caller has scaled by L
function drawMammalUnit(sp, phase, sil) {
  const prof = profileOf(sp), [maxTop] = prof(0.12), dark = sil ? '#0a1a2c' : sp.back;
  const flap = Math.sin(phase) * 0.3;
  const fill = c => { ctx.fillStyle = sil ? dark : c; };

  // tail: flukes for whales and dolphins, back flippers for seals
  ctx.save(); ctx.translate(-0.495, 0); ctx.rotate(flap);
  fill(sp.panda ? '#141414' : sp.back);
  ctx.beginPath();
  if (sp.tail === 'seal') { ctx.moveTo(0.01, -0.02); ctx.lineTo(-0.11, -0.06); ctx.quadraticCurveTo(-0.08, 0, -0.11, 0.06); ctx.lineTo(0.01, 0.02); }
  else if (sp.tail === 'otter') { ctx.moveTo(0.01, -0.02); ctx.quadraticCurveTo(-0.15, -0.03, -0.25, 0); ctx.quadraticCurveTo(-0.15, 0.01, 0.01, 0.02); }
  else { ctx.moveTo(0.01, -0.014); ctx.quadraticCurveTo(-0.07, -0.05, -0.16, -0.03); ctx.quadraticCurveTo(-0.1, -0.005, -0.15, 0.012); ctx.quadraticCurveTo(-0.07, 0.016, 0.01, 0.014); }
  ctx.fill(); ctx.restore();

  // back fin
  const dorsal = sp.dorsal, ds = sp.dorsalSize || 1;
  if (dorsal && dorsal !== 'none' && dorsal !== 'ridge') {
    fill(sp.panda ? '#141414' : sp.back);
    ctx.beginPath();
    const fin = (x0, x1, tx, h) => { const y0 = -prof(x0)[0] + 0.004, y1 = -prof(x1)[0] + 0.004; ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + 0.02, y0 - h * 0.7, tx, Math.min(y0, y1) - h); ctx.quadraticCurveTo(x1 - 0.03, y1 - h * 0.3, x1, y1); };
    if (dorsal === 'falcate') fin(0.0, 0.13, -0.04, 0.085 * ds);
    else if (dorsal === 'tall') { const y0 = -prof(0)[0] + 0.004; ctx.moveTo(-0.02, y0); ctx.lineTo(0.03, y0 - 0.2); ctx.lineTo(0.11, -prof(0.11)[0] + 0.004); }
    else if (dorsal === 'small') fin(-0.27, -0.2, -0.29, 0.03);
    else if (dorsal === 'hump') { fin(-0.2, -0.1, -0.2, 0.035); }
    else if (dorsal === 'wide') fin(0.06, 0.24, 0.04, 0.055);
    else if (dorsal === 'round') { const y0 = -prof(0.02)[0] + 0.004; ctx.moveTo(-0.04, y0); ctx.quadraticCurveTo(0.0, y0 - 0.12, 0.08, y0); }
    else if (dorsal === 'tri') { const y0 = -prof(0.03)[0] + 0.004; ctx.moveTo(-0.03, y0); ctx.lineTo(0.02, y0 - 0.07); ctx.lineTo(0.1, y0); }
    else if (dorsal === 'knuckles') { for (let k = 0; k < 6; k++) { const x = -0.12 - k * 0.04, y = -prof(x)[0] + 0.004; ctx.moveTo(x + 0.02, y); ctx.quadraticCurveTo(x, y - 0.025, x - 0.02, y); } }
    ctx.fill();
    if (sp.dorsal === 'hump' && sp.wrinkles) { // the sperm whale's knuckles behind its hump
      ctx.beginPath(); for (let k = 0; k < 4; k++) { const x = -0.26 - k * 0.04, y = -prof(x)[0] + 0.004; ctx.moveTo(x + 0.015, y); ctx.quadraticCurveTo(x, y - 0.018, x - 0.015, y); } ctx.fill();
    }
  }

  // beak (a dolphin's snout)
  if (sp.beak) {
    const nx = 0.5 - sp.beak, y = prof(nx - 0.04)[1] * 0.25;
    fill(sp.back); ctx.beginPath();
    ctx.moveTo(nx - 0.03, y - 0.022); ctx.quadraticCurveTo(0.45, y - 0.02, 0.5, y + 0.004);
    ctx.quadraticCurveTo(0.45, y + 0.022, nx - 0.03, y + 0.03); ctx.fill();
  }

  // body, darker above and paler below
  const body = bodyOf(sp);
  if (sil) ctx.fillStyle = dark;
  else {
    const g = ctx.createLinearGradient(0, -maxTop, 0, maxTop);
    g.addColorStop(0, shade(sp.back, -0.05)); g.addColorStop(0.5, sp.back); g.addColorStop(0.85, sp.belly); g.addColorStop(1, sp.belly);
    ctx.fillStyle = g;
  }
  ctx.fill(body);

  if (!sil) {
    ctx.save(); ctx.clip(body);
    const R = rng(sp.id.length * 977 + sp.m * 13);
    const bot = x => prof(x)[1], top = x => -prof(x)[0];
    if (sp.orca) {
      ctx.fillStyle = '#f4f6f6';
      ctx.beginPath(); ctx.ellipse(0.26, bot(0.26) - 0.01, 0.26, 0.045, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-0.16, bot(-0.16) - 0.035, 0.13, 0.045, -0.35, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0.32, -0.035, 0.06, 0.02, -0.1, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(160,170,180,.55)'; ctx.beginPath(); ctx.ellipse(-0.04, top(-0.04) + 0.01, 0.08, 0.025, 0, 0, 7); ctx.fill();
    }
    if (sp.panda) {
      ctx.fillStyle = '#141414';
      ctx.beginPath(); ctx.moveTo(0.22, -1); ctx.quadraticCurveTo(0.12, 0, 0.3, 1); ctx.lineTo(1, 1); ctx.lineTo(1, -1); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-0.15, -1); ctx.quadraticCurveTo(-0.05, 0, -0.2, 1); ctx.lineTo(-1, 1); ctx.lineTo(-1, -1); ctx.fill();
    }
    if (sp.stripe) { ctx.strokeStyle = sp.stripe; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(0.38, 0.0); ctx.quadraticCurveTo(0, 0.04, -0.4, 0.0); ctx.stroke(); }
    if (sp.mottled) {
      ctx.fillStyle = sp.mottled; ctx.globalAlpha = 0.55;
      for (let i = 0; i < 45; i++) { const x = R() - 0.5, y = (R() * 2 - 1) * 0.1; ctx.beginPath(); ctx.ellipse(x, y, 0.006 + R() * 0.012, 0.004 + R() * 0.006, 0, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (sp.spots) {
      ctx.fillStyle = sp.spots; ctx.globalAlpha = 0.7;
      for (let i = 0; i < 26; i++) { const x = R() * 0.85 - 0.45, y = (R() * 2 - 1) * 0.09; ctx.beginPath(); ctx.arc(x, y, 0.007 + R() * 0.008, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (sp.grooves) {
      ctx.strokeStyle = 'rgba(40,50,60,.35)'; ctx.lineWidth = 0.004;
      for (let k = 1; k <= 5; k++) { ctx.beginPath(); for (let x = 0.47; x > 0.0; x -= 0.03) ctx.lineTo(x, bot(x) - k * 0.008); ctx.stroke(); }
    }
    if (sp.finJaw) { ctx.fillStyle = '#eef2f4'; ctx.beginPath(); ctx.ellipse(0.38, bot(0.38) - 0.008, 0.12, 0.018, 0, 0, 7); ctx.fill(); }
    if (sp.chin) { ctx.fillStyle = sp.chin; ctx.beginPath(); ctx.ellipse(0.38, bot(0.38) - 0.01, 0.1, 0.03, 0, 0, 7); ctx.fill(); }
    if (sp.knobs) { ctx.fillStyle = shade(sp.back, -0.15); for (let x = 0.3; x < 0.49; x += 0.03) { ctx.beginPath(); ctx.arc(x, top(x) + 0.008, 0.006, 0, 7); ctx.fill(); } }
    if (sp.barnacles || sp.knobs) {
      ctx.fillStyle = 'rgba(235,235,225,.85)';
      for (let i = 0; i < 12; i++) { const x = 0.25 + R() * 0.22, y = top(x) + 0.006 + R() * 0.02; ctx.beginPath(); ctx.arc(x, y, 0.004 + R() * 0.004, 0, 7); ctx.fill(); }
    }
    if (sp.callosities) {
      ctx.fillStyle = '#e8e4da';
      for (const [x, dy, r] of [[0.46, 0.012, 0.016], [0.4, 0.01, 0.02], [0.33, 0.012, 0.014]]) { ctx.beginPath(); ctx.arc(x, top(x) + dy, r, 0, 7); ctx.fill(); }
      ctx.beginPath(); ctx.arc(0.43, bot(0.43) - 0.012, 0.014, 0, 7); ctx.fill();
    }
    if (sp.wrinkles) {
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 0.004;
      for (let k = 0; k < 7; k++) { ctx.beginPath(); const y = -0.06 + k * 0.02; for (let x = -0.45; x < (sp.nose === 'walrus' ? 0.4 : 0.1); x += 0.02) ctx.lineTo(x, y + Math.sin(x * 60 + k) * 0.004); ctx.stroke(); }
    }
    if (sp.scars) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 0.004; for (let i = 0; i < 9; i++) { const x = R() * 0.7 - 0.35, y = (R() * 2 - 1) * 0.06; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.06, y + (R() - 0.5) * 0.03); ctx.stroke(); } }
    if (sp.otter) { ctx.fillStyle = '#c9b49a'; ctx.beginPath(); ctx.ellipse(0.42, -0.01, 0.1, 0.07, 0, 0, 7); ctx.fill(); }
    if (sp.nose === 'box') { // sperm whale's narrow lower jaw
      ctx.fillStyle = '#e9e7e2'; ctx.beginPath(); ctx.moveTo(0.42, bot(0.4) - 0.006); ctx.lineTo(0.12, bot(0.12) - 0.004); ctx.lineTo(0.12, bot(0.12) + 0.02); ctx.lineTo(0.42, bot(0.4) + 0.02); ctx.fill();
    }
    ctx.restore();
  }

  // front flipper
  const fl = sp.flipper || 'normal';
  ctx.save();
  const fx = 0.25, fy = prof(fx)[1] * 0.45;
  ctx.translate(fx, fy); ctx.rotate(-0.6 + Math.sin(phase * 0.7) * 0.15);   // back and down
  ctx.fillStyle = sil ? dark : sp.flipperColor || shade(sp.back, -0.08);
  if (sp.panda) ctx.fillStyle = '#141414';
  const len = { long: 0.17, paddle: 0.085, seal: 0.06, sealion: 0.1, otter: 0.045, normal: 0.07 }[fl] || 0.07;
  const wid = { paddle: 0.035, sealion: 0.025, otter: 0.025 }[fl] || 0.018;
  ctx.beginPath(); ctx.ellipse(-len * 0.85, 0, len, wid, 0, 0, 7); ctx.fill();
  if (sp.band && !sil) { ctx.fillStyle = '#ffffff'; ctx.fillRect(-len * 1.1, -wid, len * 0.35, wid * 2); }
  ctx.restore();

  if (sil) return;
  // head: tusks, whiskers, ears, eye, mouth
  const ex = sp.nose === 'box' ? 0.28 : sp.nose === 'arch' ? 0.3 : sp.beak ? 0.5 - sp.beak - 0.06 : sp.nose === 'seal' || sp.nose === 'walrus' || sp.nose === 'otter' ? 0.4 : 0.38;
  const ey = sp.nose === 'arch' ? prof(ex)[1] * 0.4 : -0.01;
  if (sp.tusk) {
    ctx.strokeStyle = '#efe6cf'; ctx.lineWidth = 0.012; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0.48, -0.005); ctx.lineTo(0.92, -0.05); ctx.stroke();
    ctx.strokeStyle = 'rgba(150,130,100,.6)'; ctx.lineWidth = 0.003;
    for (let k = 0; k < 14; k++) { const x = 0.5 + k * 0.03, y = -0.007 - k * 0.003; ctx.beginPath(); ctx.moveTo(x, y - 0.006); ctx.lineTo(x + 0.015, y + 0.004); ctx.stroke(); }
    ctx.lineCap = 'butt';
  }
  if (sp.tusks) {
    ctx.fillStyle = '#f1ead6';
    ctx.beginPath(); ctx.moveTo(0.44, 0.04); ctx.quadraticCurveTo(0.45, 0.13, 0.41, 0.24); ctx.lineTo(0.425, 0.04); ctx.fill();
  }
  if (sp.trunk) { ctx.fillStyle = shade(sp.back, -0.05); ctx.beginPath(); ctx.ellipse(0.47, 0.02, 0.05, 0.035, 0.6, 0, 7); ctx.fill(); }
  if (sp.tail === 'seal' || sp.otter) {
    ctx.strokeStyle = sp.otter ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.7)'; ctx.lineWidth = 0.003;
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(0.47, 0.012 + k * 0.004); ctx.lineTo(0.56, 0.0 + k * 0.016); ctx.stroke(); }
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(0.497, -0.004, 0.006, 0, 7); ctx.fill();
  }
  if (sp.ears || sp.otter) { ctx.fillStyle = shade(sp.back, -0.15); ctx.beginPath(); ctx.ellipse(ex - 0.06, -prof(ex - 0.06)[0] + 0.01, 0.012, 0.007, -0.5, 0, 7); ctx.fill(); }
  if (sp.eyeRing) { ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(ex, ey, 0.018, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(0.47, 0.012, 0.03, 0.008, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#0b0b0b'; ctx.beginPath(); ctx.arc(ex, ey, sp.kind === 'seal' || sp.otter ? 0.014 : 0.009, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(ex + 0.003, ey - 0.003, 0.003, 0, 7); ctx.fill();
  // mouth line
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 0.004;
  ctx.beginPath();
  if (sp.nose === 'arch') { ctx.moveTo(0.48, -prof(0.48)[0] * 0.2); ctx.quadraticCurveTo(0.42, prof(0.4)[1] * 0.9, ex - 0.04, ey + 0.03); }
  else if (sp.nose === 'box') { ctx.moveTo(0.42, prof(0.4)[1] - 0.006); ctx.lineTo(0.15, prof(0.15)[1] - 0.002); }
  else if (sp.beak) { ctx.moveTo(0.5, 0.005 + prof(0.4)[1] * 0.25); ctx.quadraticCurveTo(0.4, 0.02, ex - 0.02, 0.02); }
  else if (sp.nose === 'rorqual') { ctx.moveTo(0.5, 0.0); ctx.quadraticCurveTo(0.42, 0.02, ex - 0.03, 0.018); }
  else { ctx.moveTo(0.49, 0.01); ctx.quadraticCurveTo(0.45, 0.025, 0.42, 0.02); }
  ctx.stroke();
}

// ================= PENGUINS =================
function drawPenguinUnit(sp, phase, sil, chick) {
  const dark = sil ? '#0a1a2c' : sp.back;
  const flap = Math.sin(phase * 1.6) * 0.5;
  // feet
  ctx.fillStyle = sil ? dark : '#f08a7a';
  ctx.beginPath(); ctx.ellipse(-0.47, 0.07, 0.06, 0.025, 0.4, 0, 7); ctx.fill();
  // body: dark back, white front
  const body = new Path2D();
  body.ellipse(0, 0, 0.47, 0.19, 0, 0, 7);
  ctx.fillStyle = dark; ctx.fill(body);
  if (!sil) {
    ctx.save(); ctx.clip(body);
    ctx.fillStyle = '#f7f7f2'; ctx.beginPath(); ctx.ellipse(0.02, 0.15, 0.44, 0.13, 0, 0, 7); ctx.fill();
    if (sp.neck) { ctx.fillStyle = sp.neck; ctx.beginPath(); ctx.ellipse(0.3, 0.06, 0.08, 0.05, 0.3, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  // tail
  ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-0.44, -0.04); ctx.lineTo(-0.56, 0.0); ctx.lineTo(-0.44, 0.04); ctx.fill();
  // head
  const hx = 0.4, hy = -0.04;
  ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(hx, hy, 0.12, 0, 7); ctx.fill();
  if (!sil) {
    if (sp.chinstrap) { // white face with a thin black strap under it
      ctx.fillStyle = '#f7f7f2'; ctx.beginPath(); ctx.ellipse(hx + 0.02, hy + 0.04, 0.1, 0.075, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 0.008; ctx.beginPath(); ctx.ellipse(hx + 0.02, hy + 0.04, 0.09, 0.06, 0, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    if (sp.neck) { ctx.fillStyle = sp.neck; ctx.beginPath(); ctx.ellipse(hx - 0.04, hy + 0.02, 0.035, 0.06, 0.3, 0, 7); ctx.fill(); }
    if (sp.headband) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.arc(hx, hy, 0.09, -2.3, -0.9); ctx.stroke(); }
    if (sp.crest) {
      ctx.strokeStyle = sp.crest; ctx.lineWidth = 0.012; ctx.lineCap = 'round';
      for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(hx + 0.06, hy - 0.04); ctx.quadraticCurveTo(hx - 0.02, hy - 0.1 - k * 0.01, hx - 0.12 - k * 0.02, hy - 0.06 + k * 0.025); ctx.stroke(); }
      ctx.lineCap = 'butt';
    }
  }
  // beak and eye
  ctx.fillStyle = sil ? dark : sp.beakColor;
  ctx.beginPath(); ctx.moveTo(hx + 0.09, hy - 0.025); ctx.quadraticCurveTo(hx + 0.2, hy - 0.01, hx + 0.24, hy + 0.015); ctx.lineTo(hx + 0.09, hy + 0.025); ctx.fill();
  if (!sil) {
    if (sp.eyeRing) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx + 0.04, hy - 0.03, 0.025, 0, 7); ctx.fill(); }
    ctx.fillStyle = sp.redEye ? '#c0392b' : '#0b0b0b'; ctx.beginPath(); ctx.arc(hx + 0.04, hy - 0.03, 0.013, 0, 7); ctx.fill();
  }
  // flipper wing
  ctx.save(); ctx.translate(0.12, -0.05); ctx.rotate(0.25 + flap);
  ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(-0.14, 0, 0.17, 0.035, 0, 0, 7); ctx.fill();
  ctx.restore();
}
// a fluffy grey chick, standing, s tall
function drawChick(x, y, s, wob) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#f08a7a'; ctx.beginPath(); ctx.ellipse(-s * 0.1, 0, s * 0.09, s * 0.035, 0, 0, 7); ctx.ellipse(s * 0.1, 0, s * 0.09, s * 0.035, 0, 0, 7); ctx.fill();
  ctx.rotate(Math.sin(wob) * 0.06);
  ctx.fillStyle = '#8f9499'; ctx.beginPath(); ctx.ellipse(0, -s * 0.38, s * 0.3, s * 0.38, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#b4b8bc'; ctx.beginPath(); ctx.ellipse(s * 0.04, -s * 0.33, s * 0.2, s * 0.27, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b2f33'; ctx.beginPath(); ctx.arc(0, -s * 0.8, s * 0.17, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.07, -s * 0.82, s * 0.05, 0, 7); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(s * 0.08, -s * 0.82, s * 0.025, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.moveTo(s * 0.14, -s * 0.8); ctx.lineTo(s * 0.26, -s * 0.76); ctx.lineTo(s * 0.14, -s * 0.73); ctx.fill();
  ctx.restore();
}

// any animal, L long, its middle at (x, y), turned by ang. o.spin squashes it
// as it rolls (a spinner dolphin), o.flip draws it facing left, o.sil a shadow.
function drawAnimal(sp, x, y, L, ang, phase, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  if (o.flip) ctx.scale(1, -1);
  ctx.scale(L, L * (o.spin != null ? Math.max(0.15, Math.abs(Math.cos(o.spin))) : 1));
  if (sp.penguin) drawPenguinUnit(sp, phase, o.sil); else drawMammalUnit(sp, phase, o.sil);
  ctx.restore();
}
// how far an animal reaches in front of and behind its middle, as a share of L
const frontOf = sp => sp.tusk ? 0.92 : sp.penguin ? 0.64 : 0.56;
const backOf = sp => sp.tail === 'otter' ? 0.75 : sp.penguin ? 0.56 : 0.66;
// fit an animal in a box, facing right
function drawAnimalFit(sp, cx, cy, maxW, maxH, phase, sil) {
  const front = frontOf(sp), back = backOf(sp), tall = sp.penguin ? 0.42 : sp.dorsal === 'tall' ? sp.T + 0.3 : sp.T + 0.18;
  const L = Math.min(maxW / (front + back), maxH / tall);
  drawAnimal(sp, cx + (back - front) / 2 * L, cy + (sp.dorsal === 'tall' ? L * 0.06 : 0), L, 0, phase, { sil });
}
// a penguin standing up, facing right (or left), feet at (x, y), s tall
function drawPenguinStanding(sp, x, y, s, phase, faceLeft) {
  ctx.save(); ctx.translate(x, y); if (faceLeft) ctx.scale(-1, 1);
  ctx.rotate(Math.sin(phase) * 0.06);   // a little waddle
  ctx.fillStyle = '#f08a7a';
  ctx.beginPath(); ctx.ellipse(-s * 0.05, -s * 0.02, s * 0.12, s * 0.035, 0, 0, 7); ctx.ellipse(s * 0.12, -s * 0.02, s * 0.12, s * 0.035, 0, 0, 7); ctx.fill();
  const body = new Path2D(); body.ellipse(0, -s * 0.4, s * 0.24, s * 0.38, 0, 0, 7);
  ctx.fillStyle = sp.back; ctx.fill(body);
  ctx.save(); ctx.clip(body);
  ctx.fillStyle = '#f7f7f2'; ctx.beginPath(); ctx.ellipse(s * 0.1, -s * 0.36, s * 0.18, s * 0.33, 0, 0, 7); ctx.fill();
  if (sp.neck) { ctx.fillStyle = sp.neck; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.ellipse(s * 0.12, -s * 0.66, s * 0.1, s * 0.07, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();
  ctx.save(); ctx.translate(-s * 0.05, -s * 0.55); ctx.rotate(0.25 + Math.sin(phase * 2) * 0.1);
  ctx.fillStyle = sp.back; ctx.beginPath(); ctx.ellipse(0, s * 0.17, s * 0.05, s * 0.2, 0, 0, 7); ctx.fill(); ctx.restore();
  const hx = s * 0.03, hy = -s * 0.82, hr = s * 0.16;
  ctx.fillStyle = sp.back; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 7); ctx.fill();
  if (sp.chinstrap) { ctx.fillStyle = '#f7f7f2'; ctx.beginPath(); ctx.ellipse(hx + hr * 0.25, hy + hr * 0.25, hr * 0.8, hr * 0.65, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = s * 0.015; ctx.beginPath(); ctx.ellipse(hx + hr * 0.25, hy + hr * 0.25, hr * 0.7, hr * 0.55, 0, 0.3, Math.PI - 0.3); ctx.stroke(); }
  if (sp.neck) { ctx.fillStyle = sp.neck; ctx.beginPath(); ctx.ellipse(hx - hr * 0.5, hy + hr * 0.3, hr * 0.3, hr * 0.45, 0, 0, 7); ctx.fill(); }
  if (sp.headband) { ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.03; ctx.beginPath(); ctx.arc(hx, hy, hr * 0.75, -2.6, -0.6); ctx.stroke(); }
  if (sp.crest) { ctx.strokeStyle = sp.crest; ctx.lineWidth = s * 0.02; ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(hx + hr * 0.5, hy - hr * 0.35); ctx.quadraticCurveTo(hx - hr * 0.2, hy - hr * (0.9 + k * 0.1), hx - hr * (0.9 + k * 0.15), hy - hr * (0.2 - k * 0.2)); ctx.stroke(); }
    ctx.lineCap = 'butt'; }
  ctx.fillStyle = sp.beakColor; ctx.beginPath(); ctx.moveTo(hx + hr * 0.8, hy - hr * 0.15); ctx.quadraticCurveTo(hx + hr * 1.6, hy, hx + hr * 1.75, hy + hr * 0.2); ctx.lineTo(hx + hr * 0.8, hy + hr * 0.2); ctx.fill();
  if (sp.eyeRing) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx + hr * 0.35, hy - hr * 0.2, hr * 0.24, 0, 7); ctx.fill(); }
  ctx.fillStyle = sp.redEye ? '#c0392b' : '#0b0b0b'; ctx.beginPath(); ctx.arc(hx + hr * 0.38, hy - hr * 0.2, hr * 0.12, 0, 7); ctx.fill();
  ctx.restore();
}

// ================= FOOD =================
function drawPrey(f, x, y, s, phase) {
  ctx.save(); ctx.translate(x, y);
  if (f.dir < 0) ctx.scale(-1, 1);
  const k = f.kind;
  if (k === 'krill') {
    ctx.fillStyle = '#ff8f80';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(s * (0.25 - i * 0.16), Math.sin(phase + i) * s * 0.03, s * 0.11, s * 0.07, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(s * 0.32, -s * 0.03, Math.max(1, s * 0.035), 0, 7); ctx.fill();
  } else if (k === 'fish' || k === 'lanternfish' || k === 'flyingfish' || k === 'silverfish') {
    const c = k === 'lanternfish' ? '#3a4656' : k === 'silverfish' ? '#dfe6ea' : f.c || '#b8c7d3';
    ctx.fillStyle = c;
    ctx.save(); ctx.translate(-s * 0.32, 0); ctx.rotate(Math.sin(phase * 2) * 0.35);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-s * 0.25, -s * 0.16); ctx.lineTo(-s * 0.25, s * 0.16); ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.38, s * 0.13, 0, 0, 7); ctx.fill();
    if (k === 'flyingfish') { ctx.fillStyle = 'rgba(180,220,255,.85)'; ctx.beginPath(); ctx.moveTo(s * 0.1, 0); ctx.lineTo(-s * 0.25, -s * 0.4); ctx.lineTo(-s * 0.1, 0); ctx.fill(); }
    if (k === 'lanternfish') { ctx.fillStyle = '#8ff6ff'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(s * (0.2 - i * 0.1), s * 0.07, Math.max(1, s * 0.03), 0, 7); ctx.fill(); } }
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(-s * 0.25, -s * 0.02, s * 0.45, s * 0.03);
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(s * 0.24, -s * 0.03, Math.max(1, s * 0.035), 0, 7); ctx.fill();
  } else if (k === 'squid' || k === 'bigsquid' || k === 'giantsquid') {
    const big = k === 'giantsquid', c = big ? '#c2453f' : k === 'bigsquid' ? '#d65f5a' : '#e58c8a';
    ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * (big ? 0.025 : 0.03)); ctx.lineCap = 'round';
    const arms = big ? 8 : 6, armLen = big ? 0.9 : 0.5;
    for (let i = 0; i < arms; i++) {
      ctx.beginPath(); ctx.moveTo(-s * 0.05, (i - arms / 2) * s * 0.015);
      for (let j = 1; j <= 6; j++) ctx.lineTo(-s * 0.05 - j * s * armLen / 6, (i - arms / 2) * s * 0.025 + Math.sin(phase * 1.5 + j * 0.7 + i) * s * 0.03 * j / 3);
      ctx.stroke();
    }
    if (big) for (const sgn of [-1, 1]) { // the two long feeding tentacles
      ctx.beginPath(); ctx.moveTo(-s * 0.05, 0);
      for (let j = 1; j <= 10; j++) ctx.lineTo(-s * 0.05 - j * s * 0.15, sgn * s * 0.04 + Math.sin(phase + j * 0.5) * s * 0.06);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(s * 0.55, 0);
    ctx.quadraticCurveTo(s * 0.3, -s * 0.13, -s * 0.05, -s * 0.09); ctx.lineTo(-s * 0.05, s * 0.09);
    ctx.quadraticCurveTo(s * 0.3, s * 0.13, s * 0.55, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.6, -s * 0.07); ctx.lineTo(s * 0.58, s * 0.05); ctx.fill();
    ctx.fillStyle = big ? '#f3f0d8' : '#fff'; ctx.beginPath(); ctx.arc(0, -s * 0.02, s * (big ? 0.05 : 0.04), 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(s * 0.005, -s * 0.02, s * (big ? 0.03 : 0.022), 0, 7); ctx.fill();
  }
  ctx.restore();
}

// ================= THE SEA =================
// depth colours: [metres, colour]
const WATER = [[0, [36, 140, 200]], [80, [22, 96, 160]], [250, [10, 50, 96]], [600, [4, 22, 44]], [1100, [1, 7, 16]], [99999, [1, 5, 12]]];
function waterAt(m) {
  for (let i = 1; i < WATER.length; i++) if (m <= WATER[i][0]) {
    const [m0, c0] = WATER[i - 1], [m1, c1] = WATER[i], f = (m - m0) / (m1 - m0);
    return `rgb(${c0.map((c, k) => Math.round(c + (c1[k] - c) * f)).join(',')})`;
  }
  return 'rgb(1,5,12)';
}
const surfaceY = wx => Math.sin(wx * 0.012 + t * 0.04) * 4 + Math.sin(wx * 0.031 - t * 0.03) * 2;
// cam: the world point at the top left of the screen. pxm: pixels per metre of depth.
// o.polar: a pale polar sky, o.floor: depth of the sea floor in px.
function drawSea(cam, pxm, o = {}) {
  const sy0 = -cam.y;   // the surface on screen
  if (sy0 > 0) { // sky
    const g = ctx.createLinearGradient(0, Math.min(0, sy0 - 300), 0, sy0);
    g.addColorStop(0, o.polar ? '#9fc7e6' : '#5fb2f0'); g.addColorStop(1, o.polar ? '#e3f1fa' : '#c9ecff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, sy0 + 10);
    ctx.fillStyle = o.polar ? 'rgba(255,255,240,.9)' : '#fff3b0';
    ctx.beginPath(); ctx.arc(W - 140 - cam.x * 0.02 % 40, sy0 - 220, 34, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 330 - cam.x * 0.2) % (W + 300) + W + 300) % (W + 300) - 150, cy = sy0 - 150 - (i % 2) * 70;
      ctx.beginPath(); ctx.ellipse(cx, cy, 60, 18, 0, 0, 7); ctx.ellipse(cx + 35, cy - 12, 40, 18, 0, 0, 7); ctx.fill();
    }
  }
  const top = Math.max(0, sy0 - 8);
  if (top < H) {
    const g = ctx.createLinearGradient(0, top, 0, H);
    for (let i = 0; i <= 6; i++) { const sy = top + (H - top) * i / 6, m = Math.max(0, (sy + cam.y) / pxm); g.addColorStop(i / 6, waterAt(m)); }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let sx = 0; sx <= W; sx += 16) ctx.lineTo(sx, Math.max(top, sy0 + surfaceY(sx + cam.x)));
    ctx.lineTo(W, H); ctx.fill();
    if (sy0 > -400) { // sunbeams under the surface
      ctx.fillStyle = 'rgba(255,255,255,.05)';
      for (let i = 0; i < 5; i++) {
        const x = ((i * 260 - cam.x * 0.5 + t * 0.2) % (W + 400) + W + 400) % (W + 400) - 200;
        ctx.beginPath(); ctx.moveTo(x, sy0); ctx.lineTo(x + 80, sy0); ctx.lineTo(x + 230, sy0 + 450); ctx.lineTo(x + 110, sy0 + 450); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let sx = 0; sx <= W; sx += 16) ctx.lineTo(sx, sy0 + surfaceY(sx + cam.x));
      ctx.stroke();
    }
    // marine snow, drifting down in the deep
    if (cam.y + H > 150 * pxm) {
      ctx.fillStyle = 'rgba(220,235,255,.3)';
      for (let i = 0; i < 60; i++) {
        const px = ((i * 137.5 - cam.x * 0.9) % W + W) % W, py = ((i * 89.3 + t * 0.25 - cam.y) % H + H) % H;
        if (py + cam.y > 150 * pxm) { ctx.beginPath(); ctx.arc(px, py, 1 + (i % 3) * 0.5, 0, 7); ctx.fill(); }
      }
    }
    if (o.floor && o.floor - cam.y < H + 40) {
      const fy = o.floor - cam.y;
      ctx.fillStyle = '#1c1a17';
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let sx = 0; sx <= W; sx += 20) ctx.lineTo(sx, fy + Math.sin((sx + cam.x) * 0.01) * 14 + Math.sin((sx + cam.x) * 0.037) * 6);
      ctx.lineTo(W, H); ctx.fill();
    }
  }
}
// darkness in the deep, except round (x, y) on screen: r is how far you can see
function drawDarkness(x, y, depthM, r) {
  const a = Math.max(0, Math.min(0.94, (depthM - 200) / 700));
  if (a <= 0) return;
  const g = ctx.createRadialGradient(x, y, r * 0.4, x, y, r);
  g.addColorStop(0, 'rgba(0,3,8,0)'); g.addColorStop(1, `rgba(0,3,8,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
// an ice floe or shelf at the surface: x0..x1 on screen
function drawIce(x0, x1, sy, h, tilt = 0) {
  ctx.save(); ctx.translate((x0 + x1) / 2, sy); ctx.rotate(tilt);
  const w = x1 - x0;
  ctx.fillStyle = 'rgba(160,210,235,.55)';
  ctx.beginPath(); ctx.moveTo(-w / 2 + 8, 0); ctx.lineTo(-w / 2 + 25, h * 1.4); ctx.lineTo(w / 2 - 25, h * 1.4); ctx.lineTo(w / 2 - 8, 0); ctx.fill();
  const g = ctx.createLinearGradient(0, -h, 0, h * 0.4);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#cfe8f5');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-w / 2, h * 0.3); ctx.lineTo(-w / 2 + 6, -h); ctx.lineTo(w / 2 - 6, -h); ctx.lineTo(w / 2, h * 0.3); ctx.fill();
  ctx.restore();
}
