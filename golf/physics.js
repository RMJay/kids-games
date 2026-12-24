// Ball physics. No drawing here, so it can also run in Node to test the holes.
const BALL_R = 8, CUP_R = 13, WALL_T = 6, BURROW_R = 17, MAX_SPEED = 1000, FLY_TIME = 0.6;

// decel: a steady slowing (px/s²). damp: extra slowing that grows with speed.
const TERRAIN = {
  grass: { decel: 160, damp: 0.9 },
  salt: { decel: 160, damp: 0.9 },
  bridge: { decel: 160, damp: 0.9 },
  sand: { decel: 650, damp: 2.4 },
  mud: { decel: 560, damp: 2.8 },
  snow: { decel: 480, damp: 2.0 },
  ice: { decel: 40, damp: 0.3 },
  air: { decel: 40, damp: 0.25 },
};
const SOFT = { sand: 1, mud: 1, snow: 1 };
const LOW_POSTS = { rock: 1, bumper: 1 };

function buildLevel(def) {
  const segs = [];
  const o = def.outline;
  for (let i = 0; i < o.length; i++) {
    const a = o[i], b = o[(i + 1) % o.length];
    segs.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], t: WALL_T });
  }
  (def.walls || []).forEach(w => segs.push({ ax: w[0], ay: w[1], bx: w[2], by: w[3], t: WALL_T, inner: true }));
  const blocks = (def.blocks || []).map((k, i) => ({ ...k, id: i }));
  blocks.forEach(k => {
    const p = [[k.x, k.y], [k.x + k.w, k.y], [k.x + k.w, k.y + k.h], [k.x, k.y + k.h]];
    for (let i = 0; i < 4; i++) {
      const a = p[i], b = p[(i + 1) % 4];
      segs.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], t: 0, block: k });
    }
  });
  return {
    def, segs, blocks,
    posts: def.posts || [],
    zones: def.zones || [],
    slopes: def.slopes || [],
    burrows: def.burrows || [],
    movers: def.movers || [],
    base: def.base || 'grass',
    tee: { x: def.tee[0], y: def.tee[1] },
    cup: { x: def.cup[0], y: def.cup[1] },
    par: def.par,
  };
}

function inShape(z, x, y) {
  if (z.rect) { const r = z.rect; return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }
  if (z.circle) { const c = z.circle; return (x - c[0]) ** 2 + (y - c[1]) ** 2 <= c[2] * c[2]; }
  return false;
}

function terrainAt(L, x, y) {
  for (let i = L.zones.length - 1; i >= 0; i--) if (inShape(L.zones[i], x, y)) return L.zones[i].type;
  return L.base;
}

function moverPos(m, t) {
  const w = (Math.PI * 2) / m.period, k = 0.5 - 0.5 * Math.cos(w * t + m.phase);
  const dk = 0.5 * w * Math.sin(w * t + m.phase);
  return { x: m.a[0] + (m.b[0] - m.a[0]) * k, y: m.a[1] + (m.b[1] - m.a[1]) * k, vx: (m.b[0] - m.a[0]) * dk, vy: (m.b[1] - m.a[1]) * dk };
}

// One player's go at a hole: the ball, smashed blocks, the clock for the crabs.
function newSim(L) {
  return {
    L, t: 0, broken: new Set(), bash: false, fly: false, noMovers: false, events: [],
    ball: { x: L.tee.x, y: L.tee.y, vx: 0, vy: 0, moving: false, air: 0, slow: 0, lipped: false, lock: -1, sunk: false, splash: false },
  };
}

function cloneSim(s) {
  return { ...s, broken: new Set(s.broken), events: [], ball: { ...s.ball } };
}

function shoot(s, angle, power) {
  const b = s.ball, v = Math.max(0.04, Math.min(1, power)) * MAX_SPEED;
  b.vx = Math.cos(angle) * v; b.vy = Math.sin(angle) * v;
  b.moving = true; b.air = s.fly ? FLY_TIME : 0; b.slow = 0; b.rollT = 0; b.lipped = false; b.splash = false;
}

function step(s, dt) {
  const b = s.ball;
  if (!b.moving) {
    s.t += dt;
    // a crab can walk into a ball that is sitting still
    if (s.noMovers || b.sunk || b.splash) return;
    for (const m of s.L.movers) {
      const mp = moverPos(m, s.t);
      if (Math.hypot(b.x - mp.x, b.y - mp.y) < BALL_R + m.r) { b.moving = true; b.slow = 0; b.rollT = 0; collide(s, false); return; }
    }
    return;
  }
  const sp = Math.hypot(b.vx, b.vy);
  const n = Math.max(1, Math.ceil((sp * dt) / 3));
  for (let i = 0; i < n && b.moving; i++) sub(s, dt / n);
}

function sub(s, h) {
  const L = s.L, b = s.ball;
  s.t += h;
  const air = b.air > 0;
  if (air) b.air -= h;
  let terr = air ? 'air' : terrainAt(L, b.x, b.y);
  if (terr === 'water') { b.moving = false; b.splash = true; b.vx = b.vy = 0; s.events.push({ type: 'water', x: b.x, y: b.y }); return; }
  if (s.bash && SOFT[terr]) terr = 'grass';
  const fr = TERRAIN[terr];

  // hills and the pull of the cup
  let ax = 0, ay = 0;
  if (!air && !s.bash) for (const sl of L.slopes) if (inShape(sl, b.x, b.y)) { ax += sl.fx; ay += sl.fy; }
  const slopeF = Math.hypot(ax, ay);
  let sp = Math.hypot(b.vx, b.vy);
  const cdx = L.cup.x - b.x, cdy = L.cup.y - b.y, cd = Math.hypot(cdx, cdy);
  if (!air && cd < 24 && cd > 0.5 && sp < 260) { ax += (cdx / cd) * 420; ay += (cdy / cd) * 420; }
  b.vx += ax * h; b.vy += ay * h;

  sp = Math.hypot(b.vx, b.vy);
  if (sp > 0) {
    const ns = Math.max(0, sp - (fr.decel + sp * fr.damp) * h);
    b.vx *= ns / sp; b.vy *= ns / sp;
  }
  b.x += b.vx * h; b.y += b.vy * h;

  collide(s, air);

  // the cup
  if (!air) {
    const d = Math.hypot(L.cup.x - b.x, L.cup.y - b.y);
    sp = Math.hypot(b.vx, b.vy);
    if (d < CUP_R) {
      if (sp < 560) { b.moving = false; b.sunk = true; b.x = L.cup.x; b.y = L.cup.y; b.vx = b.vy = 0; s.events.push({ type: 'sink' }); return; }
      if (!b.lipped) {
        b.lipped = true;
        const a = Math.atan2(b.vy, b.vx) + (Math.random() < 0.5 ? -0.25 : 0.25);
        b.vx = Math.cos(a) * sp * 0.85; b.vy = Math.sin(a) * sp * 0.85;
        s.events.push({ type: 'lip' });
      }
    } else if (d > CUP_R + 6) b.lipped = false;
  }

  // burrows: in at one end, out of the other
  if (!air) {
    if (b.lock >= 0) {
      const o = L.burrows[b.lock].out;
      if (Math.hypot(b.x - o[0], b.y - o[1]) > BURROW_R + 6) b.lock = -1;
    }
    for (let i = 0; i < L.burrows.length; i++) {
      const bu = L.burrows[i];
      if (Math.hypot(b.x - bu.in[0], b.y - bu.in[1]) < BURROW_R) {
        s.events.push({ type: 'burrow', from: bu.in, to: bu.out });
        b.x = bu.out[0]; b.y = bu.out[1]; b.lock = i;
        sp = Math.hypot(b.vx, b.vy);
        if (sp < 150) {
          const a = sp > 1 ? Math.atan2(b.vy, b.vx) : 0;
          b.vx = Math.cos(a) * 150; b.vy = Math.sin(a) * 150;
        }
        break;
      }
    }
  }

  sp = Math.hypot(b.vx, b.vy);
  b.slow = sp < 18 ? b.slow + h : 0;
  b.rollT = (b.rollT || 0) + h;
  if ((sp < 5 && slopeF <= fr.decel) || b.slow > 1.2 || b.rollT > 25) {
    if (air) return;
    b.moving = false; b.vx = b.vy = 0; s.events.push({ type: 'stop' });
  }
}

function bounce(b, nx, ny, e) {
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
  return -vn;
}

function collide(s, air) {
  const L = s.L, b = s.ball;
  for (const g of L.segs) {
    if (g.block && (s.broken.has(g.block.id) || air)) continue;
    const ex = g.bx - g.ax, ey = g.by - g.ay, len2 = ex * ex + ey * ey;
    let k = ((b.x - g.ax) * ex + (b.y - g.ay) * ey) / len2;
    k = Math.max(0, Math.min(1, k));
    const cx = g.ax + ex * k, cy = g.ay + ey * k;
    let dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
    const R = BALL_R + g.t;
    if (d >= R) continue;
    if (g.block && g.block.breakable && s.bash && Math.hypot(b.vx, b.vy) > 120) {
      s.broken.add(g.block.id);
      b.vx *= 0.8; b.vy *= 0.8;
      s.events.push({ type: 'break', block: g.block });
      continue;
    }
    if (d < 0.001) { const l = Math.sqrt(len2); dx = -ey / l; dy = ex / l; d = 1; } else { dx /= d; dy /= d; }
    b.x = cx + dx * R; b.y = cy + dy * R;
    const hit = bounce(b, dx, dy, 0.72);
    if (hit > 40) s.events.push({ type: 'bounce', v: hit });
  }
  for (const p of L.posts) {
    if (air && LOW_POSTS[p.kind]) continue;
    let dx = b.x - p.x, dy = b.y - p.y;
    const d = Math.hypot(dx, dy), R = BALL_R + p.r;
    if (d >= R || d < 0.001) continue;
    dx /= d; dy /= d;
    b.x = p.x + dx * R; b.y = p.y + dy * R;
    if (p.kind === 'bumper') {
      // a springy bounce, a bit faster than it came in, so it always dies down
      const hit = bounce(b, dx, dy, Math.min(1.3, 1 + 60 / Math.max(1, b.vx * -dx + b.vy * -dy)));
      if (hit > 0) s.events.push({ type: 'bumper', post: p });
    } else {
      const hit = bounce(b, dx, dy, p.kind === 'tree' ? 0.55 : 0.7);
      if (hit > 40) s.events.push({ type: 'bounce', v: hit, post: p });
    }
  }
  if (!air && !s.noMovers) {
    for (const m of L.movers) {
      const mp = moverPos(m, s.t);
      let dx = b.x - mp.x, dy = b.y - mp.y;
      const d = Math.hypot(dx, dy), R = BALL_R + m.r;
      if (d >= R || d < 0.001) continue;
      dx /= d; dy /= d;
      b.x = mp.x + dx * R; b.y = mp.y + dy * R;
      const rvx = b.vx - mp.vx, rvy = b.vy - mp.vy, vn = rvx * dx + rvy * dy;
      if (vn < 0) {
        b.vx = rvx - 2 * vn * dx + mp.vx; b.vy = rvy - 2 * vn * dy + mp.vy;
        b.moving = true;
        s.events.push({ type: 'crab', v: -vn });
      }
    }
  }
}

// Where would this shot go? Used for the capybara's Calm Aim.
function predict(s, angle, power, maxT = 5) {
  const c = cloneSim(s);
  c.noMovers = true;
  shoot(c, angle, power);
  const pts = [[c.ball.x, c.ball.y]];
  let n = 0;
  for (let t = 0; t < maxT && c.ball.moving; t += 1 / 120) {
    step(c, 1 / 120);
    if (++n % 3 === 0) pts.push([c.ball.x, c.ball.y]);
  }
  pts.push([c.ball.x, c.ball.y]);
  return { pts, sunk: c.ball.sunk, splash: c.ball.splash };
}

if (typeof module !== 'undefined') module.exports = { buildLevel, newSim, cloneSim, shoot, step, predict, terrainAt, inShape, moverPos, BALL_R, CUP_R, WALL_T, BURROW_R, MAX_SPEED };
