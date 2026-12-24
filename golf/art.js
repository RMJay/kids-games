// Drawing the four golfers. Each stands on its feet at (0, 0), faces right,
// and is about 115 units tall. The club angle is 0 pointing straight down,
// positive swinging forwards (towards the ball).
const Art = (() => {
  const TAU = Math.PI * 2;
  function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill(); }
  function rr(c, x, y, w, h, r, fill) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); }
  function eye(c, x, y, s = 1, closed = false) {
    if (closed) {
      c.beginPath(); c.arc(x, y + 1, 3.2 * s, Math.PI * 1.1, Math.PI * 1.9); c.strokeStyle = '#1d130b'; c.lineWidth = 1.8; c.stroke();
      return;
    }
    ell(c, x, y, 3.2 * s, 3.7 * s, '#1d130b');
    ell(c, x + 1 * s, y - 1.3 * s, 1.2 * s, 1.2 * s, '#fff');
  }
  function blush(c, x, y) { ell(c, x, y, 5, 3, 'rgba(255,110,120,.35)'); }
  function smile(c, x, y, w = 4) {
    c.beginPath(); c.arc(x, y, w, 0.2 * Math.PI, 0.8 * Math.PI);
    c.strokeStyle = 'rgba(30,15,8,.75)'; c.lineWidth = 1.6; c.lineCap = 'round'; c.stroke();
  }

  const A = {
    capybara: {
      name: 'Capybara', shoulder: [8, -60], arm: '#9a6a3c', paw: '#6e4a2a',
      body(c, o) {
        ell(c, -11, -6, 10, 7, '#6e4a2a'); ell(c, 12, -6, 10, 7, '#6e4a2a');
        ell(c, 0, -38, 26, 33, '#a8743f');
        ell(c, 7, -34, 15, 22, '#c4925c');
        // the big blocky head
        rr(c, -14, -104, 46, 38, 17, '#a8743f');
        rr(c, 12, -92, 24, 26, 11, '#94643a');
        rr(c, 27, -88, 8, 7, 3, '#3e2716');
        ell(c, -7, -103, 6.5, 5.5, '#6e4a2a');
        eye(c, 9, -90, 1, o.happy);
        blush(c, 16, -76); smile(c, 24, -76, 3.5);
        if (o.hat !== false) {
          // a yuzu fruit, like the capybaras in Japan's hot springs
          ell(c, 1, -111, 9.5, 8.5, '#ffb21e'); ell(c, -2, -114, 3, 2, 'rgba(255,255,255,.55)');
          ell(c, 7, -120, 5.5, 2.5, '#3f9a2c', -0.5);
        }
      },
    },
    wombat: {
      name: 'Wombat', shoulder: [8, -60], arm: '#7f6d5b', paw: '#5d4c3d',
      body(c, o) {
        ell(c, -13, -5, 11, 6.5, '#5d4c3d'); ell(c, 13, -5, 11, 6.5, '#5d4c3d');
        ell(c, 0, -39, 31, 35, '#8d7b68');
        ell(c, 7, -35, 18, 24, '#a8957f');
        ell(c, -10, -103, 7, 8, '#5d4c3d', -0.3); ell(c, 8, -106, 7, 8, '#5d4c3d', 0.25);
        ell(c, -10, -102, 3.5, 4.5, '#d6a39b', -0.3); ell(c, 8, -105, 3.5, 4.5, '#d6a39b', 0.25);
        ell(c, 4, -84, 24, 22, '#8d7b68');
        ell(c, 12, -78, 14, 11, '#a08c76');
        rr(c, 17, -93, 16, 14, 7, '#3a2f2a');
        ell(c, 22, -90, 3, 2, 'rgba(255,255,255,.35)');
        eye(c, 9, -91, 1, o.happy);
        blush(c, 14, -76); smile(c, 22, -77, 3.5);
      },
    },
    sable: {
      name: 'Russian Sable', shoulder: [7, -64], arm: '#432c1b', paw: '#2c1c11',
      back(c, o) {
        // big bushy tail
        const w = Math.sin((o.t || 0) * 3) * 0.08;
        ell(c, -24, -34, 14, 30, '#3a2618', -0.55 + w);
        ell(c, -32, -52, 9, 14, '#4b321f', -0.7 + w);
      },
      body(c, o) {
        ell(c, -7, -4, 8, 5, '#2c1c11'); ell(c, 10, -4, 8, 5, '#2c1c11');
        ell(c, 0, -40, 18, 33, '#4b321f');
        ell(c, 7, -58, 9, 13, '#e3a95c');
        ell(c, -9, -100, 7, 7.5, '#3a2618'); ell(c, 10, -101, 7, 7.5, '#3a2618');
        ell(c, -9, -100, 4, 4.5, '#c9a27a'); ell(c, 10, -101, 4, 4.5, '#c9a27a');
        ell(c, 2, -85, 18, 17, '#4b321f');
        ell(c, 13, -81, 12, 9, '#7a5a40');
        ell(c, 24, -83, 3.5, 3, '#140b06');
        eye(c, 11, -90, 1, o.happy);
        smile(c, 18, -78, 3);
      },
    },
    flamingo: {
      name: 'Flamingo', shoulder: [4, -62], arm: '#f7a9c4', paw: '#f7a9c4',
      back(c) {
        c.lineCap = 'round'; c.lineJoin = 'round';
        // standing on one leg, the other tucked up
        c.strokeStyle = '#e0607e'; c.lineWidth = 3.6;
        c.beginPath(); c.moveTo(0, -50); c.lineTo(1, -24); c.lineTo(0, -1); c.lineTo(9, -1); c.stroke();
        c.beginPath(); c.moveTo(-4, -50); c.lineTo(-14, -38); c.lineTo(-2, -32); c.stroke();
        ell(c, 1, -24, 2.6, 2.6, '#e0607e');
      },
      body(c, o) {
        c.beginPath(); c.moveTo(-28, -66); c.lineTo(-44, -60); c.lineTo(-28, -55); c.fillStyle = '#e0607e'; c.fill();
        ell(c, -6, -61, 26, 16, '#f58fb0', -0.12);
        // the S-shaped neck
        c.strokeStyle = '#f58fb0'; c.lineWidth = 8; c.lineCap = 'round';
        c.beginPath(); c.moveTo(13, -66); c.bezierCurveTo(30, -80, -2, -92, 12, -110); c.stroke();
        ell(c, 15, -113, 9, 8, '#f58fb0');
        c.beginPath(); c.moveTo(21, -117); c.quadraticCurveTo(33, -116, 32, -104); c.lineTo(27, -106); c.quadraticCurveTo(26, -110, 21, -109); c.closePath();
        c.fillStyle = '#fff1e6'; c.fill();
        c.beginPath(); c.moveTo(29.5, -110); c.quadraticCurveTo(33, -108, 32, -104); c.lineTo(27, -106); c.closePath(); c.fillStyle = '#231418'; c.fill();
        eye(c, 15, -115, 0.7, o.happy);
        blush(c, 11, -108);
      },
      front(c) {
        ell(c, -10, -60, 17, 10, '#f7a9c4', -0.25);
        ell(c, -25, -56, 6, 4, '#2a1a20', -0.25);
      },
    },
  };

  function clubGeom(kind, a) {
    const s = A[kind].shoulder, b = a * 0.55;
    const gx = s[0] + Math.sin(b) * 18, gy = s[1] + Math.cos(b) * 18;
    return { gx, gy, hx: gx + Math.sin(a) * 46, hy: gy + Math.cos(a) * 46 };
  }

  function drawClub(c, kind, a) {
    const d = A[kind], g = clubGeom(kind, a);
    c.lineCap = 'round';
    c.strokeStyle = '#c8ccd2'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(g.gx, g.gy); c.lineTo(g.hx, g.hy); c.stroke();
    c.strokeStyle = '#2a2a2a'; c.lineWidth = 4.5;
    c.beginPath(); c.moveTo(g.gx - Math.sin(a) * 3, g.gy - Math.cos(a) * 3); c.lineTo(g.gx + Math.sin(a) * 11, g.gy + Math.cos(a) * 11); c.stroke();
    c.save(); c.translate(g.hx, g.hy); c.rotate(-a);
    rr(c, -3, -3, 15, 7, 3, '#7d848c'); rr(c, -3, -3, 15, 2.5, 1.5, '#b9c0c8');
    c.restore();
    c.strokeStyle = d.arm; c.lineWidth = 7;
    c.beginPath(); c.moveTo(d.shoulder[0], d.shoulder[1]); c.lineTo(g.gx, g.gy); c.stroke();
    ell(c, g.gx, g.gy, 4.8, 4.8, d.paw);
  }

  // o: { facing, club (angle, or null for none), t, happy, shadow }
  function draw(c, kind, x, y, s, o = {}) {
    const d = A[kind], f = o.facing || 1, t = o.t || 0;
    c.save(); c.translate(x, y); c.scale(s * f, s);
    if (o.shadow !== false) ell(c, 4, 0, 30, 7, 'rgba(0,0,0,.18)');
    const bob = o.happy ? -Math.abs(Math.sin(t * 9)) * 12 : Math.sin(t * 2.2) * 1.2;
    c.translate(0, bob);
    if (d.back) d.back(c, o);
    d.body(c, o);
    if (d.front) d.front(c, o);
    if (o.club != null) drawClub(c, kind, o.club);
    c.restore();
  }

  // a little canvas with the animal in it, for buttons and cards
  function portrait(kind, size, opts = {}) {
    const cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = size * dpr; cv.style.width = cv.style.height = size + 'px';
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const s = size / 140;
    draw(c, kind, size * 0.44, size * 0.93, s, { club: opts.club ?? 0.35, shadow: true, hat: true, ...opts });
    return cv;
  }

  return { draw, portrait, clubGeom, NAMES: Object.fromEntries(Object.entries(A).map(([k, v]) => [k, v.name])) };
})();
