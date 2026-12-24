'use strict';
// Shark Tunnel: stand in an aquarium's glass tunnel while sharks, rays and
// other animals swim over you. Find everything on your spotting list by its
// shadow, and tap it to take its picture. Uses game.js's helpers.

// The aquarium's sharks, and the other animals that share their tank.
const TUNNEL_SHARKS = ['sandTiger', 'sandbar', 'nurse', 'zebra', 'blacktipReef', 'whitetipReef', 'bonnethead', 'lemon',
  'leopard', 'wobbegong', 'epaulette', 'bamboo', 'hammer', 'tiger', 'spinner', 'bull'];
const FRIENDS = {
  cownose: { name: 'Cownose Ray', m: 1, ray: 'cownose', body: '#a07a52',
    facts: ['The dent in the front of its head looks a bit like a cow’s nose.', 'Cownose rays travel in huge groups, sometimes thousands together.',
            'They often live in aquarium touch pools. They feel smooth and soft.'] },
  eagle: { name: 'Spotted Eagle Ray', m: 3, ray: 'eagle', body: '#2d3542',
    facts: ['It flies through the water by flapping its wings like a bird.', 'It can leap right out of the water!',
            'It digs clams out of the sand with its snout, which is shaped like a duck’s bill.'] },
  manta: { name: 'Giant Manta Ray', m: 7, ray: 'manta', body: '#1e242c',
    facts: ['It can be 7 metres from wingtip to wingtip!', 'It has the biggest brain of any fish.',
            'It eats tiny plankton, just like a whale shark.'] },
  stingray: { name: 'Southern Stingray', m: 1.5, ray: 'sting', body: '#8a8478',
    facts: ['It hides under the sand with only its eyes showing.', 'The spine on its tail is only for protection, if something steps on it.',
            'Its mouth is underneath its body, for slurping up clams and worms.'] },
  sawfish: { name: 'Smalltooth Sawfish', m: 7, saw: true, body: '#9a8a6c',
    facts: ['It looks like a shark, but it is a ray!', 'Its saw can feel the electricity of fish hiding in the mud.',
            'It is very rare now, and protected, so scientists are helping it come back.'] },
  turtle: { name: 'Green Sea Turtle', m: 1.5, turtle: true, body: '#6b7f4a',
    facts: ['It is not a fish. It is a reptile, and swims up to breathe air.', 'Grown-ups eat seagrass and seaweed.',
            'Mums swim back to the beach where they hatched, to lay their own eggs.'] },
  grouper: { name: 'Goliath Grouper', m: 2.5, grouper: true, body: '#7a6a4a',
    facts: ['It can weigh over 300 kg, as much as four grown-ups!', 'It makes a loud BOOM with its swim bladder to scare others away.',
            'It is a giant fish, and often shares a big tank with sharks.'] },
};
// every animal in the tunnel, as { id, name, m, facts, sp (sharks) or f (others) }
const TUNNEL_ALL = [...TUNNEL_SHARKS.map(id => ({ id, name: BY[id].name, m: BY[id].m, facts: BY[id].facts, sp: BY[id] })),
  ...Object.entries(FRIENDS).map(([id, f]) => ({ id, name: f.name, m: f.m, facts: f.facts, f }))];
const SAW_SHAPE = { i: 99, body: FRIENDS.sawfish.body, snout: 'saw', wings: true, hf: 1.25, nose: 'wide', tail: 'long' };
let tunnelVisits = store.get('sharkTunnelVisits', 0);
let tun = null;

function startTunnel() {
  sfx.click();
  const n = Math.min(4 + tunnelVisits, 8);
  // always at least two of the non-sharks, and the rest sharks
  const others = shuffle(TUNNEL_ALL.filter(a => a.f)).slice(0, 2);
  const sharks = shuffle(TUNNEL_ALL.filter(a => a.sp)).slice(0, n - 2);
  tun = { list: shuffle([...others, ...sharks]), found: new Set(), swim: [], card: null, flash: 0, timer: 0, names: tunnelVisits < 2, done: false };
  for (let i = 0; i < 4; i++) addSwimmer(rand(100, W - 100));
  setState('tunnel');
  speak('Welcome to the shark tunnel! Find all the animals on your list, and tap them to take their picture.');
}
function addSwimmer(x) {
  const want = tun.list.filter(a => !tun.found.has(a.id) && !tun.swim.some(s => s.a === a));
  const a = want.length && Math.random() < 0.55 ? pick(want) : pick(TUNNEL_ALL);
  const dir = Math.random() < 0.5 ? 1 : -1, L = 90 + Math.min(a.m, 7) / 7 * 230;
  tun.swim.push({ a, L, dir, x: x != null ? x : dir > 0 ? -L : W + L, y: rand(110, 400), ang: dir > 0 ? 0 : Math.PI,
                  speed: rand(0.5, 1.1) * (a.f && a.f.ray ? 1.1 : 1), wag: rand(0, 6), drift: rand(0, 6) });
}
function updateTunnel() {
  if (tun.flash > 0) tun.flash--;
  if (tun.done) return;
  for (const s of tun.swim) {
    s.drift += 0.01; s.wag += 0.07;
    s.ang = (s.dir > 0 ? 0 : Math.PI) + Math.sin(s.drift) * 0.18;
    s.x += Math.cos(s.ang) * s.speed; s.y += Math.sin(s.ang) * s.speed;
    s.y = Math.max(100, Math.min(410, s.y));
  }
  tun.swim = tun.swim.filter(s => s.x > -s.L - 50 && s.x < W + s.L + 50);
  if (--tun.timer <= 0 && tun.swim.length < 6) { addSwimmer(); tun.timer = rand(90, 200); }
}
function tapTunnel(x, y) {
  if (tun.done) return;
  // the top-most animal under the finger
  for (let i = tun.swim.length - 1; i >= 0; i--) {
    const s = tun.swim[i];
    if (Math.hypot(x - s.x, y - s.y) < s.L * 0.38 + 18) {
      const a = s.a, onList = tun.list.includes(a), fresh = onList && !tun.found.has(a.id);
      tun.flash = 12; beep(1400, 0.05, 'square', 0.05);
      if (a.sp) spot(a.sp);
      const fact = pick(a.facts);
      tun.card = { a, fact, fresh, onList, t0: t };
      if (fresh) {
        tun.found.add(a.id); sfx.spot();
        burst(s.x, s.y, 18, 'rgba(255,230,120,.9)');
        if (tun.found.size === tun.list.length) {
          tun.done = true; tunnelVisits++; store.set('sharkTunnelVisits', tunnelVisits);
          setTimeout(sfx.win, 400);
          speak('You spotted them all! ' + a.name + '. ' + fact);
          return;
        }
      }
      speak((fresh ? 'Snap! You found ' : '') + a.name + '. ' + fact);
      return;
    }
  }
}

// ================= DRAWING =================
// rays, seen from below as they glide over the tunnel
function drawRay(f, L, flap, sil) {
  const c = sil ? '#08182a' : f.body, w = L * (f.ray === 'manta' ? 0.75 : 0.6), fl = Math.sin(flap) * 0.12;
  ctx.fillStyle = c;
  // the tail
  ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.5, L * 0.015);
  ctx.beginPath(); ctx.moveTo(-L * 0.2, 0); ctx.lineTo(-L * (f.ray === 'eagle' || f.ray === 'sting' ? 0.95 : 0.5), 0); ctx.stroke();
  // the wings, flapping
  ctx.beginPath();
  ctx.moveTo(L * 0.3, 0);
  ctx.quadraticCurveTo(L * 0.15, -w * 0.5, -L * 0.05, -w * (1 + fl));
  ctx.quadraticCurveTo(-L * 0.1, -w * 0.4, -L * 0.25, 0);
  ctx.quadraticCurveTo(-L * 0.1, w * 0.4, -L * 0.05, w * (1 + fl));
  ctx.quadraticCurveTo(L * 0.15, w * 0.5, L * 0.3, 0);
  ctx.fill();
  if (f.ray === 'manta') { // the two fins by its mouth
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(L * 0.33, s * L * 0.06, L * 0.06, L * 0.022, s * 0.3, 0, 7); ctx.fill(); }
  }
  if (f.ray === 'eagle') { ctx.beginPath(); ctx.ellipse(L * 0.33, 0, L * 0.08, L * 0.04, 0, 0, 7); ctx.fill(); }
  if (sil) return;
  if (f.ray === 'eagle') { ctx.fillStyle = '#f2f2f2'; const R = rng(7); for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.arc((R() * 0.4 - 0.2) * L, (R() * 2 - 1) * w * 0.6, L * 0.012, 0, 7); ctx.fill(); } }
  if (f.ray === 'manta') { ctx.fillStyle = 'rgba(240,240,240,.85)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(L * 0.05, s * w * 0.35, L * 0.1, w * 0.2, s * 0.6, 0, 7); ctx.fill(); } }
  if (f.ray === 'cownose') { ctx.fillStyle = shade(f.body, -0.2); ctx.beginPath(); ctx.arc(L * 0.3, 0, L * 0.05, Math.PI / 2, -Math.PI / 2); ctx.fill(); }
  ctx.fillStyle = '#111'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(L * 0.2, s * L * 0.06, Math.max(1.5, L * 0.012), 0, 7); ctx.fill(); }
}
function drawTurtle(f, L, flap, sil) {
  const c = sil ? '#08182a' : f.body, fl = Math.sin(flap) * 0.4;
  ctx.fillStyle = sil ? c : shade(f.body, -0.15);
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(L * 0.12, s * L * 0.18); ctx.rotate(s * (0.5 + fl)); ctx.beginPath(); ctx.ellipse(-L * 0.12, 0, L * 0.22, L * 0.05, 0, 0, 7); ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.ellipse(-L * 0.22, s * L * 0.12, L * 0.08, L * 0.03, s * 0.6, 0, 7); ctx.fill();
  }
  ctx.fillStyle = sil ? c : '#9aa874'; ctx.beginPath(); ctx.ellipse(L * 0.33, 0, L * 0.09, L * 0.07, 0, 0, 7); ctx.fill();
  ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, L * 0.3, L * 0.22, 0, 0, 7); ctx.fill();
  if (sil) return;
  ctx.strokeStyle = shade(f.body, -0.3); ctx.lineWidth = Math.max(1, L * 0.008);
  for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(i * L * 0.12, 0, L * 0.06, L * 0.09, 0, 0, 7); ctx.stroke(); }
  ctx.fillStyle = '#111'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(L * 0.37, s * L * 0.035, Math.max(1.5, L * 0.012), 0, 7); ctx.fill(); }
}
function drawGrouper(f, L, flap, sil) {
  const c = sil ? '#08182a' : f.body;
  ctx.fillStyle = c;
  ctx.save(); ctx.translate(-L * 0.35, 0); ctx.rotate(Math.sin(flap) * 0.25);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-L * 0.18, -L * 0.1); ctx.quadraticCurveTo(-L * 0.14, 0, -L * 0.18, L * 0.1); ctx.fill(); ctx.restore();
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(L * 0.1, s * L * 0.16, L * 0.1, L * 0.04, s * 0.5, 0, 7); ctx.fill(); }
  ctx.beginPath(); ctx.ellipse(0, 0, L * 0.42, L * 0.15, 0, 0, 7); ctx.fill();
  if (sil) return;
  ctx.fillStyle = shade(f.body, -0.25); const R = rng(11);
  for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.arc((R() * 0.7 - 0.35) * L, (R() * 2 - 1) * L * 0.1, L * 0.025, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#111'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(L * 0.3, s * L * 0.07, Math.max(1.5, L * 0.014), 0, 7); ctx.fill(); }
}
function drawTunnelAnimal(a, x, y, L, ang, wag, sil) {
  if (a.sp) { drawShark(a.sp, x, y, L, ang, wag, sil, 0); return; }
  if (a.f.saw) { drawShark(SAW_SHAPE, x, y, L, ang, wag, sil, 0); return; }
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  if (a.f.ray) drawRay(a.f, L, wag, sil);
  else if (a.f.turtle) drawTurtle(a.f, L, wag, sil);
  else drawGrouper(a.f, L, wag, sil);
  ctx.restore();
}
// fitted in a box, facing right
function drawTunnelFit(a, cx, cy, w, h, sil) {
  if (a.sp || a.f.saw) { drawSharkFit(a.sp || SAW_SHAPE, cx, cy, w, h, t * 0.1, sil); return; }
  const L = a.f.ray ? Math.min(w / 1.3, h / (a.f.ray === 'manta' ? 1.5 : 1.2)) : Math.min(w / 0.9, h / 0.5);
  drawTunnelAnimal(a, cx, cy, L, 0, t * 0.1, sil);
}

function drawTunnel() {
  // water seen through the glass, with sunlight rippling down
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2c9fd0'); g.addColorStop(1, '#0b4a78');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 14; i++) {
    const x = (i * 97 + Math.sin(t * 0.01 + i) * 40) % W, y = (i * 53) % 430 + 60;
    ctx.beginPath(); ctx.ellipse(x, y, 70 + Math.sin(t * 0.02 + i) * 20, 18, 0.3, 0, 7); ctx.fill();
  }
  for (const s of tun.swim) drawTunnelAnimal(s.a, s.x, s.y, s.L, s.ang, s.wag, false);
  // the tunnel: glass ribs arching overhead, and the dark walls at the sides
  for (let x = -40 + (0 % 240); x < W + 40; x += 240) {
    const rg = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
    rg.addColorStop(0, 'rgba(10,30,50,.55)'); rg.addColorStop(0.5, 'rgba(120,170,200,.35)'); rg.addColorStop(1, 'rgba(10,30,50,.55)');
    ctx.fillStyle = rg; ctx.fillRect(x - 14, 0, 28, 450);
  }
  ctx.fillStyle = 'rgba(255,255,255,.05)';
  ctx.beginPath(); ctx.moveTo(120, 0); ctx.lineTo(260, 0); ctx.lineTo(160, 450); ctx.lineTo(60, 450); ctx.fill();
  const vg = ctx.createLinearGradient(0, 0, 0, 60); vg.addColorStop(0, 'rgba(2,15,30,.7)'); vg.addColorStop(1, 'rgba(2,15,30,0)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, 60);
  drawParticles();
  if (tun.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${tun.flash / 14})`; ctx.fillRect(0, 0, W, H); }
  backButton();
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; fitText('\u{1F3DB}️ SHARK TUNNEL  ·  Visit ' + (tunnelVisits + (tun.done ? 0 : 1)), W / 2, 36, 500, 20);
  muteButton(W - 90, 16);
  // the photo card of the last animal tapped
  if (tun.card && t - tun.card.t0 < 600 && !tun.done) {
    const c = tun.card;
    panel(W - 380, 60, 366, 120, 0.88);
    drawTunnelFit(c.a, W - 320, 112, 100, 60, false);
    ctx.textAlign = 'left'; ctx.fillStyle = c.fresh ? '#8ee6b0' : '#ffd166';
    fitText((c.fresh ? '✔ ' : '') + c.a.name, W - 258, 84, 230, 17);
    ctx.fillStyle = '#fff'; ctx.font = '14px system-ui'; wrapText(c.fact, W - 258, 104, 236, 17);
    if (!c.onList) { ctx.font = 'italic 12px system-ui'; ctx.fillStyle = '#bfe4ff'; ctx.fillText('Not on your list, but a good spot!', W - 258, 172); }
  }
  // the spotting list
  panel(0, 452, W, 148, 0.9);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166'; ctx.font = 'bold 16px system-ui';
  ctx.fillText('Spot them all: ' + tun.found.size + ' / ' + tun.list.length + (tun.names ? '' : '  (shadows only. Can you tell who they are?)'), 18, 474);
  const n = tun.list.length, cw = Math.min(150, (W - 30) / n);
  tun.list.forEach((a, i) => {
    const x = 15 + i * cw + cw / 2, got = tun.found.has(a.id);
    ctx.fillStyle = got ? 'rgba(142,230,176,.25)' : 'rgba(255,255,255,.08)';
    ctx.beginPath(); ctx.roundRect(x - cw / 2 + 4, 484, cw - 8, 108, 10); ctx.fill();
    drawTunnelFit(a, x, 522, cw - 24, 44, !got);
    ctx.textAlign = 'center'; ctx.fillStyle = got ? '#8ee6b0' : '#e8f7ff';
    fitText(got ? '✔ ' + a.name : tun.names ? a.name : '???', x, 580, cw - 12, 13);
  });
  if (tun.done) {
    dim(0.6);
    ctx.textAlign = 'center'; ctx.font = 'bold 48px system-ui'; ctx.fillStyle = '#ffd166';
    ctx.fillText('You spotted them all!', W / 2, 150);
    ctx.font = '22px system-ui'; ctx.fillStyle = '#fff';
    ctx.fillText('Next visit, there will be ' + (Math.min(4 + tunnelVisits, 8) > tun.list.length ? 'more animals to find' : 'new animals to find') +
                 (tunnelVisits === 2 ? ', and only their shadows!' : '!'), W / 2, 196);
    button({ x: W / 2 - 310, y: 250, w: 300, h: 70 }, 'Visit again', () => { if (settled()) startTunnel(); }, { size: 24 });
    button({ x: W / 2 + 10, y: 250, w: 300, h: 70 }, 'Home', () => setState('menu'), { size: 24, bg: '#7fd8ff' });
  }
}

SCREENS.tunnel = { draw: drawTunnel, update: updateTunnel, tap: tapTunnel, back: () => setState('menu') };
