'use strict';
// Shark Arena: shark battles, and Shark Trumps, a card game.
// Battles: pick 3 sharks you've found and take on 8 teams, easiest first
// (checked by robots playing hundreds of battles). Each shark's stats come from the real animal, and
// its special move from something it really does. Uses game.js's helpers.

// ================= STATS =================
// Bite, speed and weirdness are scores out of 10, for the game. Length is real.
const BITE = { greatWhite: 10, megalodon: 10, tiger: 9, bull: 9, cretoxyrhina: 9, mako: 8, hammer: 8, oceanicWhitetip: 7,
  sandTiger: 7, lemon: 7, sevengill: 7, sixgill: 7, helicoprion: 7, salmon: 7, porbeagle: 7, greenland: 6, sleeper: 6,
  thresher: 6, blue: 6, goblin: 6, wobbegong: 6, cookiecutter: 5, horn: 5, frilled: 5, spinner: 5, sandbar: 5, hybodus: 5 };
const SPEED = { mako: 10, salmon: 9, blue: 8, porbeagle: 8, greatWhite: 8, thresher: 8, spinner: 8, cretoxyrhina: 8, megalodon: 7,
  tiger: 6, bull: 6, hybodus: 5, helicoprion: 5, stethacanthus: 4, sandTiger: 3, frilled: 3, sixgill: 3, cookiecutter: 3,
  nurse: 2, angel: 2, lantern: 2, goblin: 2, whale: 2, basking: 2, wobbegong: 1, greenland: 1, sleeper: 1, megamouth: 1 };
const WEIRD = { goblin: 10, frilled: 10, helicoprion: 10, cookiecutter: 9, stethacanthus: 9, megamouth: 8, sawshark: 8, hammer: 8,
  wobbegong: 8, lantern: 8, greenland: 8, bonnethead: 7, epaulette: 7, swell: 7, thresher: 7, angel: 6, basking: 6, sandTiger: 6,
  sleeper: 6, whale: 5, zebra: 5, horn: 5, megalodon: 5, bamboo: 4, catshark: 4, dogfish: 4 };
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
function statsOf(sp) {
  return {
    m: sp.m,
    bite: sp.gentle ? 1 : BITE[sp.id] || clampN(Math.round(2 + sp.m * 1.1), 2, 8),
    speed: SPEED[sp.id] || clampN(Math.round((sp.speed - 2.65) * 11), 1, 9),
    weird: WEIRD[sp.id] || 3,
    hp: Math.round(50 + Math.sqrt(sp.m) * 30),
  };
}

// ================= SPECIAL MOVES =================
// Each shark gets one, used once a battle. fact: the true thing behind it.
const SPECIALS = {
  hammer: { name: 'Hammer Scan', about: 'Next bite is a super hit', fact: 'Hammerheads really do use their wide heads to find stingrays hiding in the sand.' },
  saw: { name: 'Saw Slash', about: 'A big slashing hit', fact: 'Sawsharks swipe their saw from side to side to stun fish.' },
  jaw: { name: 'Jaw Launch', about: 'Shoots its jaws out. Often a super hit', fact: 'Goblin sharks really can shoot their jaws forward to grab prey!' },
  tailWhip: { name: 'Tail Whip', about: 'Slaps so hard the other shark misses a go', fact: 'Thresher sharks really do slap fish with their long tails to stun them.' },
  cookie: { name: 'Cookie Bite', about: 'Bites out a chunk and gets stronger', fact: 'Cookiecutter sharks bite round, cookie-shaped chunks out of big animals.' },
  puff: { name: 'Puff Up', about: 'Takes half the hurt for 2 goes', fact: 'Swell sharks really gulp water and puff up to twice their size.' },
  glow: { name: 'Glow Flash', about: 'The next attack misses', fact: 'Lanternsharks glow in the dark, which hides their shadow from hunters below.' },
  gulp: { name: 'Big Gulp', about: 'A huge mouthful of plankton: heals a lot', fact: 'The biggest sharks eat the tiniest food, and their size keeps them safe.' },
  airGulp: { name: 'Air Gulp', about: 'Hovers still. The next attack misses', fact: 'Sand tigers gulp air at the surface so they can hover perfectly still.' },
  spin: { name: 'Spin Attack', about: 'Spins and snaps 3 times', fact: 'Spinner sharks really spin through schools of fish and leap out of the water.' },
  ambush: { name: 'Ambush', about: 'Huge hit, if the other shark has not moved yet', fact: 'Ambush hunters lie still and hidden, then strike in a flash.' },
  spikes: { name: 'Spike Guard', about: 'A biter gets spiked', fact: 'The spines in front of its back fins make hunters spit it out!' },
  eatAnything: { name: 'Eat Anything', about: 'A big bite that heals it too', fact: 'Tiger and bull sharks will eat almost anything, even turtles.' },
  slow: { name: 'Slow and Steady', about: 'Rests and heals a lot', fact: 'Slow, cold-water sharks save their energy. Some live for hundreds of years!' },
  turbo: { name: 'Turbo', about: 'So fast it attacks twice', fact: 'These sharks keep their muscles warm, so they can swim extra fast.' },
  finWalk: { name: 'Fin Walk', about: 'Walks off to heal. The next attack misses', fact: 'Epaulette and bamboo sharks can walk on their fins, even between rock pools.' },
  hide: { name: 'Hide', about: 'Blends in. The next attack misses', fact: 'Spots, stripes and saddles help sharks blend in with the sea floor.' },
  electro: { name: 'Electro-Sense', about: 'Next bite is a super hit', fact: 'All sharks can feel the tiny bit of electricity that living animals make.' },
  spiral: { name: 'Spiral Saw', about: 'A huge hit with its tooth whorl', fact: "Helicoprion's spiral of teeth was perfect for slicing up soft, squid-like prey." },
};
function specialOf(sp) {
  if (sp.whorl) return 'spiral';
  if (sp.head) return 'hammer';
  if (sp.snout === 'saw') return 'saw';
  if (sp.snout === 'goblin') return 'jaw';
  if (sp.tail === 'thresher') return 'tailWhip';
  if (sp.id === 'cookiecutter') return 'cookie';
  if (sp.id === 'swell') return 'puff';
  if (sp.glow) return 'glow';
  if (sp.gentle) return 'gulp';
  if (sp.grin) return 'airGulp';
  if (sp.id === 'spinner') return 'spin';
  if (sp.beard || sp.wings) return 'ambush';
  if (sp.spines) return 'spikes';
  if (sp.id === 'tiger' || sp.id === 'bull') return 'eatAnything';
  if (['greenland', 'sleeper', 'sixgill', 'sevengill', 'frilled'].includes(sp.id)) return 'slow';
  if (['mako', 'greatWhite', 'salmon', 'porbeagle', 'megalodon', 'cretoxyrhina'].includes(sp.id)) return 'turbo';
  if (sp.id === 'epaulette' || sp.id === 'bamboo') return 'finWalk';
  if (sp.pattern) return 'hide';
  return 'electro';
}

// ================= THE TEAMS =================
const ARENA = [
  { name: 'Reef Rumble', hab: 'reef', team: ['epaulette', 'blacktipReef', 'nurse'] },
  { name: 'Sandy Showdown', hab: 'sandy', team: ['bonnethead', 'sharpnose', 'sandTiger'] },
  { name: 'Kelp Clash', hab: 'kelp', team: ['sawshark', 'angel', 'sevengill'] },
  { name: 'Deep Dark Duel', hab: 'deep', team: ['goblin', 'sixgill', 'greenland'] },
  { name: 'Ice Battle', hab: 'cold', team: ['porbeagle', 'salmon', 'sleeper'] },
  { name: 'Ocean Brawl', hab: 'open', team: ['blue', 'thresher', 'mako'] },
  { name: 'Ancient Bosses', hab: 'ancient', team: ['hybodus', 'helicoprion', 'megalodon'] },
  { name: 'Champions', hab: 'reef', team: ['bull', 'tiger', 'greatWhite'] },
];
const STARTERS = ['epaulette', 'whitetipReef', 'blacktipReef'];
let arenaWon = store.get('sharkArenaWon', 0);   // how many teams beaten (they open in order)
let arenaTeam = (store.get('sharkArenaTeam', []) || []).filter(id => BY[id]);
let bat = null;
const choices = () => { const s = SPECIES.filter(sp => seen.has(sp.id)); return s.length >= 3 ? s : [...new Set([...s, ...STARTERS.map(id => BY[id])])]; };

function fighter(sp) {
  const st = statsOf(sp);
  return { sp, st, hp: st.hp, max: st.hp, sp2: specialOf(sp), used: false, crit: false, dodge: false, shield: 0, spikes: false, stun: false, acted: false };
}
function startBattle(lv) {
  const mine = arenaTeam.map(id => BY[id]);
  store.set('sharkArenaTeam', arenaTeam);
  bat = { lv, A: ARENA[lv], mine: mine.map(fighter), foe: ARENA[lv].team.map(id => fighter(BY[id])), mi: 0, fi: 0,
          steps: [], wait: 0, phase: 'intro', msg: '', anim: null, fact: null };
  bat.foe.forEach(f => spot(f.sp));
  batSay('The ' + bat.A.name + ' begins! Your ' + bat.mine[0].sp.name + ' takes on ' + aOrAn(bat.foe[0].sp.name) + '!');
  bat.steps.push(() => { bat.phase = 'choose'; return 1; });
  bat.wait = 90;
  sfx.evolve(); setState('battle');
}
const myF = () => bat.mine[bat.mi], foeF = () => bat.foe[bat.fi];
function batSay(text) { bat.msg = text; speak(text); }

// ================= A TURN =================
// moves: 'bite', 'tail', 'special', or a number (swap to that shark)
function choose(move) {
  if (bat.phase !== 'choose') return;
  sfx.click(); bat.phase = 'busy'; bat.fact = null;
  const A = myF(), B = foeF(), bm = foeMove();
  if (typeof move === 'number') {
    bat.steps.push(() => { bat.mi = move; bat.anim = { who: 'me', kind: 'enter', t0: t }; batSay('Go, ' + myF().sp.name + '!'); return 70; });
    bat.steps.push(() => doMove(bat.foe, bat.fi, bat.mine, () => bat.mi, bm));
  } else {
    const meFirst = A.st.speed > B.st.speed || (A.st.speed === B.st.speed && Math.random() < 0.5);
    const mineStep = () => doMove(bat.mine, bat.mi, bat.foe, () => bat.fi, move);
    const foeStep = () => doMove(bat.foe, bat.fi, bat.mine, () => bat.mi, bm);
    bat.steps.push(...(meFirst ? [mineStep, foeStep] : [foeStep, mineStep]));
  }
  bat.steps.push(endTurn);
}
// the other team picks a move, more cleverly in later battles
function foeMove() {
  const B = foeF(), A = myF(), smart = bat.lv >= 3;
  if (!B.used) {
    const heal = ['gulp', 'slow', 'finWalk'].includes(B.sp2), guard = ['glow', 'airGulp', 'hide', 'puff', 'spikes', 'hammer', 'electro'].includes(B.sp2);
    if (heal && B.hp < B.max * 0.5) return 'special';
    if (B.sp2 === 'ambush' && !A.acted) return 'special';
    if (!heal && Math.random() < (guard ? 0.3 : 0.4)) return 'special';
  }
  const bite = biteDmg(B), tail = tailDmg(B);
  if (smart) return bite >= tail ? 'bite' : 'tail';
  return Math.random() < 0.7 ? 'bite' : 'tail';
}
const biteDmg = f => f.sp.gentle ? 6 + f.st.m * 1.6 : 6 + f.st.bite * 2.4;
const tailDmg = f => 5 + f.st.speed * 1.6;
const side = team => team === bat.mine ? 'me' : 'foe';
const nameOf = (team, f) => (team === bat.mine ? 'Your ' : 'Their ') + f.sp.name;

function doMove(team, i, other, oi, move) {
  const A = team[i], B = other[oi()];
  if (A.hp <= 0 || B.hp <= 0) return 1;
  bat.fact = null;
  if (A.stun) { A.stun = false; batSay(nameOf(team, A) + ' is still dizzy, and misses a go!'); return 90; }
  A.acted = true;
  const who = side(team), them = side(other);
  const hit = (power, o = {}) => {   // returns the damage done (0 if dodged)
    const dodge = !o.sure && (B.dodge || Math.random() < clampN(0.05 + (B.st.speed - A.st.speed) * 0.03, 0.05, 0.3));
    if (dodge) { B.dodge = false; floatText(posOf(them).x, posOf(them).y - 50, 'Missed!', '#bfe4ff'); return 0; }
    let d = power * rand(0.85, 1.15), crit = A.crit || Math.random() < (o.crit || 0.1);
    if (crit) { d *= 1.5; A.crit = false; }
    if (B.shield > 0) d *= 0.5;
    d = Math.max(1, Math.round(d));
    B.hp = Math.max(0, B.hp - d);
    floatText(posOf(them).x, posOf(them).y - 50, (crit ? 'SUPER! ' : '') + '-' + d, crit ? '#ffd166' : '#ff8fa3');
    burst(posOf(them).x, posOf(them).y, crit ? 22 : 12, crit ? 'rgba(255,214,102,.9)' : 'rgba(255,255,255,.8)');
    if (o.bite && B.spikes) { A.hp = Math.max(0, A.hp - 8); floatText(posOf(who).x, posOf(who).y - 50, 'Ouch! Spikes! -8', '#ff8fa3'); }
    return d;
  };
  const heal = n => { n = Math.round(n); A.hp = Math.min(A.max, A.hp + n); floatText(posOf(who).x, posOf(who).y - 50, '+' + n, '#8ee6b0'); burst(posOf(who).x, posOf(who).y, 14, 'rgba(142,230,176,.9)'); };
  let text, d;
  bat.anim = { who, kind: 'lunge', t0: t };
  if (move === 'bite') {
    d = hit(biteDmg(A), { bite: true });
    text = nameOf(team, A) + (A.sp.gentle ? ' does a BODY SLAM' : ' BITES') + (d ? '!' : ', but misses!');
    if (d) sfx.chomp(); else sfx.click();
  } else if (move === 'tail') {
    d = hit(tailDmg(A), { sure: true });
    text = nameOf(team, A) + ' does a TAIL SLAP!'; beep(200, 0.15, 'triangle', 0.08, -80);
  } else {
    A.used = true;
    const S = SPECIALS[A.sp2], bite = biteDmg(A);
    text = nameOf(team, A) + ' uses ' + S.name.toUpperCase() + '! ';
    bat.anim = { who, kind: 'special', t0: t };
    switch (A.sp2) {
      case 'hammer': case 'electro': A.crit = true; text += 'Its next bite will be a super hit.'; break;
      case 'saw': hit(bite * 1.6); break;
      case 'spiral': hit(bite * 1.8); break;
      case 'jaw': hit(bite * 1.2, { crit: 0.5 }); break;
      case 'tailWhip': if (hit(tailDmg(A) * 1.2, { sure: true })) { B.stun = true; text += 'The other shark is dizzy!'; } break;
      case 'cookie': d = hit(bite * 1.2); if (d) heal(d); break;
      case 'eatAnything': d = hit(bite * 1.1, { bite: true }); if (d) heal(d / 2); break;
      case 'puff': A.shield = 3; text += 'It takes half the hurt for 2 goes.'; break;
      case 'glow': case 'airGulp': case 'hide': A.dodge = true; text += 'The next attack will miss!'; break;
      case 'finWalk': A.dodge = true; heal(A.max * 0.15); break;
      case 'gulp': heal(A.max * 0.35); break;
      case 'slow': heal(A.max * 0.4); break;
      case 'spin': for (let k = 0; k < 3; k++) hit(bite * 0.45); break;
      case 'ambush': if (!B.acted) { hit(bite * 2.2, { sure: true }); text += 'A surprise attack!'; } else { hit(bite); text += 'But it was seen coming.'; } break;
      case 'spikes': A.spikes = true; text += 'Anyone who bites it gets spiked!'; break;
      case 'turbo': hit(tailDmg(A)); hit(tailDmg(A)); break;
    }
    sfx.spot();
    bat.fact = S.fact;
  }
  if (B.hp <= 0) text += ' ' + nameOf(other, B) + ' is too tired to fight, and swims off to rest.';
  if (A.hp <= 0) text += ' ' + nameOf(team, A) + ' is worn out!';
  batSay(text);
  return B.hp <= 0 || A.hp <= 0 ? 170 : bat.fact ? 210 : 100;
}
function endTurn() {
  for (const f of [myF(), foeF()]) if (f.shield > 0) f.shield--;
  const mineLeft = bat.mine.some(f => f.hp > 0), foeLeft = bat.foe.some(f => f.hp > 0);
  if (!foeLeft) { winBattle(); return 1; }
  if (!mineLeft) { bat.phase = 'end'; bat.won = false; batSay('Your team is worn out. Rest up and try again!'); sfx.over(); setState('battleEnd'); return 1; }
  if (foeF().hp <= 0) {
    bat.fi = bat.foe.findIndex(f => f.hp > 0);
    bat.anim = { who: 'foe', kind: 'enter', t0: t };
    batSay('In comes ' + aOrAn(foeF().sp.name) + '!');
    bat.steps.push(() => { bat.phase = myF().hp > 0 ? 'choose' : 'swap'; return 1; });
    return 90;
  }
  bat.phase = myF().hp > 0 ? 'choose' : 'swap';
  if (bat.phase === 'swap') batSay('Pick your next shark!');
  return 1;
}
function winBattle() {
  bat.phase = 'end'; bat.won = true;
  bat.newWin = bat.lv === arenaWon;
  if (bat.newWin) { arenaWon = bat.lv + 1; store.set('sharkArenaWon', arenaWon); }
  sfx.win(); setState('battleEnd');
  batSay('You won the ' + bat.A.name + '!' + (bat.newWin && ARENA[bat.lv + 1] ? ' Next up: the ' + ARENA[bat.lv + 1].name + '!' : ''));
}
function updateBattle() {
  if (bat.steps.length && --bat.wait <= 0) bat.wait = bat.steps.shift()() || 60;
}
// where each shark is, with its lunge, shake or entrance
function posOf(who) {
  const home = who === 'me' ? { x: 250, y: 255 } : { x: 710, y: 235 };
  const a = bat && bat.anim;
  if (a && a.who === who) {
    const k = (t - a.t0) / 30, dir = who === 'me' ? 1 : -1;
    if (a.kind === 'lunge' && k < 1) home.x += Math.sin(k * Math.PI) * 120 * dir;
    if (a.kind === 'special' && k < 1.5) home.y -= Math.sin(k / 1.5 * Math.PI) * 40;
    if (a.kind === 'enter' && k < 1) home.x -= (1 - k) * 400 * dir;
  }
  return home;
}

// ================= DRAWING =================
// a shark facing left or right, fitted in a box
function sharkFacing(sp, cx, cy, w, h, left, wag, sil) {
  ctx.save(); ctx.translate(cx, cy); if (left) ctx.scale(-1, 1);
  drawSharkFit(sp, 0, 0, w, h, wag, sil); ctx.restore();
}
function hpBar(x, y, w, f) {
  const k = f.hp / f.max;
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.roundRect(x, y, w, 14, 7); ctx.fill();
  ctx.fillStyle = k > 0.5 ? '#5ed39a' : k > 0.25 ? '#ffd166' : '#ff6b6b';
  if (f.hp > 0) { ctx.beginPath(); ctx.roundRect(x, y, Math.max(8, w * k), 14, 7); ctx.fill(); }
  ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'right'; ctx.fillStyle = '#fff';
  ctx.fillText(f.hp + ' / ' + f.max, x + w, y + 30);
}
function fighterPanel(x, f, team) {
  panel(x, 58, 430, 96, 0.75);
  ctx.textAlign = 'left'; ctx.fillStyle = team === bat.mine ? '#7fe0ff' : '#ffb3b3';
  fitText((team === bat.mine ? 'YOU: ' : 'THEM: ') + f.sp.name, x + 14, 82, 300, 18);
  hpBar(x + 14, 92, 300, f);
  ctx.font = '13px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'left';
  ctx.fillText(fmtM(f.st.m) + '  ·  Bite ' + f.st.bite + '  ·  Speed ' + f.st.speed, x + 14, 142);
  team.forEach((g, i) => {   // the team: a dot for each shark
    ctx.fillStyle = g.hp > 0 ? (g === f ? '#ffd166' : '#e8f7ff') : 'rgba(255,255,255,.2)';
    ctx.beginPath(); ctx.arc(x + 350 + i * 26, 80, 9, 0, 7); ctx.fill();
  });
  const marks = [f.shield > 0 && '\u{1F6E1}️', f.dodge && '\u{1F4A8}', f.crit && '⚡', f.spikes && '\u{1F335}', f.stun && '\u{1F4AB}'].filter(Boolean);
  ctx.font = '18px system-ui'; ctx.textAlign = 'right'; ctx.fillText(marks.join(' '), x + 418, 120);
}
function drawBattle() {
  drawOcean(HAB[bat.A.hab]); dim(0.25);
  // the arena floor: a ring of sand
  ctx.fillStyle = 'rgba(255,240,200,.12)'; ctx.beginPath(); ctx.ellipse(W / 2, 260, 430, 110, 0, 0, 7); ctx.fill();
  backButton();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd166'; fitText(bat.A.name, W / 2, 38, 400, 22);
  const A = myF(), B = foeF(), sz = f => 150 + Math.min(1, f.st.m / 12) * 170;
  const pa = posOf('me'), pb = posOf('foe');
  const shake = f => bat.anim && bat.anim.kind !== 'enter' && t - bat.anim.t0 < 30 && bat.anim.who !== (f === A ? 'me' : 'foe') ? Math.sin(t * 2) * 5 : 0;
  ctx.globalAlpha = B.hp > 0 ? 1 : 0.35;
  sharkFacing(B.sp, pb.x + shake(B), pb.y, sz(B), 130, true, t * 0.12);
  ctx.globalAlpha = A.hp > 0 ? 1 : 0.35;
  sharkFacing(A.sp, pa.x + shake(A), pa.y, sz(A), 130, false, t * 0.12);
  ctx.globalAlpha = 1;
  fighterPanel(14, A, bat.mine);
  fighterPanel(W - 444, B, bat.foe);
  drawParticles();
  // what's happening
  panel(14, 336, W - 28, bat.fact ? 92 : 64, 0.85);
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 18px system-ui';
  wrapText(bat.msg, 30, 362, W - 130, 22);
  if (bat.fact) { ctx.font = '15px system-ui'; ctx.fillStyle = '#8ee6b0'; wrapText('\u{1F988} True fact: ' + bat.fact, 30, bat.msg.length > 80 ? 410 : 392, W - 130, 19); }
  speakButton(W - 74, 346, () => speak(bat.msg + (bat.fact ? ' ' + bat.fact : ''), true));
  // your moves, or your team to swap in
  const y = 446;
  if (bat.phase === 'choose') {
    const S = SPECIALS[A.sp2];
    button({ x: 14, y, w: 228, h: 74 }, A.sp.gentle ? 'Body Slam' : 'Bite', () => choose('bite'), { size: 22, sub: 'Power ' + Math.round(biteDmg(A)) });
    button({ x: 252, y, w: 228, h: 74 }, 'Tail Slap', () => choose('tail'), { size: 22, sub: 'Power ' + Math.round(tailDmg(A)) + ', never misses', bg: '#7fd8ff' });
    button({ x: 490, y, w: 228, h: 74 }, '✨ ' + S.name, () => choose('special'), { size: 20, sub: A.used ? 'Used up this battle' : S.about, bg: '#ff9ec4', off: A.used });
    button({ x: 728, y, w: 218, h: 74 }, 'Switch shark', () => { sfx.click(); bat.phase = 'swapPick'; }, { size: 20, sub: 'Costs a go', bg: '#8ee6b0',
           off: bat.mine.filter(f => f.hp > 0).length < 2 });
  } else if (bat.phase === 'swap' || bat.phase === 'swapPick') {
    bat.mine.forEach((f, i) => {
      const r = { x: 14 + i * 240, y, w: 228, h: 130 }, can = f.hp > 0 && i !== bat.mi;
      button(r, '', () => { if (bat.phase === 'swap') { sfx.click(); bat.mi = i; bat.anim = { who: 'me', kind: 'enter', t0: t }; batSay('Go, ' + f.sp.name + '!'); bat.phase = 'choose'; } else choose(i); },
             { bg: can ? 'rgba(255,255,255,.88)' : null, off: !can });
      sharkFacing(f.sp, r.x + r.w / 2, r.y + 48, 180, 60, false, t * 0.1);
      ctx.fillStyle = can ? '#1b2a38' : 'rgba(255,255,255,.5)'; ctx.textAlign = 'center'; fitText(f.sp.name, r.x + r.w / 2, r.y + 100, r.w - 16, 15);
      ctx.font = '12px system-ui'; ctx.fillText(f.hp > 0 ? 'Energy ' + f.hp + ' / ' + f.max : 'Resting', r.x + r.w / 2, r.y + 120);
    });
    if (bat.phase === 'swapPick') button({ x: 740, y: y + 30, w: 200, h: 64 }, 'Keep fighting', () => { sfx.click(); bat.phase = 'choose'; }, { ...smallBtn, size: 17, radius: 12 });
  }
}

function drawBattleEnd() {
  drawOcean(HAB[bat.A.hab]); dim(0.7);
  ctx.textAlign = 'center';
  ctx.font = 'bold 50px system-ui'; ctx.fillStyle = bat.won ? '#ffd166' : '#ff8fa3';
  ctx.fillText(bat.won ? 'YOU WON!' : 'So close!', W / 2, 90);
  ctx.font = '22px system-ui'; ctx.fillStyle = '#fff';
  wrapText(bat.msg, W / 2, 134, 760, 28);
  bat.mine.forEach((f, i) => sharkFacing(f.sp, W / 2 + (i - 1) * 250, 250, 200, 80, false, t * 0.1, false));
  if (bat.won && bat.lv === ARENA.length - 1) {
    ctx.font = 'bold 22px system-ui'; ctx.fillStyle = '#8ee6b0';
    ctx.fillText('You beat every team. You are the Shark Arena champion!', W / 2, 340);
  }
  const next = bat.won && ARENA[bat.lv + 1];
  button({ x: W / 2 - 310, y: 380, w: 300, h: 64 }, next ? 'Next: ' + next.name : 'Try again',
         () => { if (settled()) { if (next) openTeamPick(bat.lv + 1); else startBattle(bat.lv); } }, { size: 20 });
  button({ x: W / 2 + 10, y: 380, w: 300, h: 64 }, 'Change my team', () => { if (settled()) openTeamPick(bat.lv); }, { size: 20, bg: '#7fd8ff' });
  button({ x: W / 2 - 100, y: 470, w: 200, h: 44 }, 'Arena', () => { if (settled()) setState('arenaMenu'); }, { ...smallBtn, size: 17, radius: 12 });
}

// ================= ARENA MENU AND TEAM PICK =================
function arenaRect(i) { return { x: 26 + (i % 4) * 230, y: 92 + Math.floor(i / 4) * 170, w: 218, h: 158 }; }
function drawArenaMenu() {
  drawOcean(HAB.open); dim(0.6);
  backButton();
  title('⚔️ SHARK ARENA', 52, 40, '#7fe0ff');
  ARENA.forEach((A, i) => {
    const r = arenaRect(i), open = i <= arenaWon, h = HAB[A.hab];
    ctx.save(); ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.clip();
    const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h); g.addColorStop(0, h.top); g.addColorStop(1, h.bottom);
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    if (!open) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(r.x, r.y, r.w, r.h); }
    ctx.restore();
    if (open && inRect(mouse, r)) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.stroke(); }
    A.team.forEach((id, k) => sharkFacing(BY[id], r.x + 40 + k * 69, r.y + 50 + (k % 2) * 26, 66, 36, true, t * 0.1, !open || !seen.has(id)));
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; fitText((open ? '' : '\u{1F512} ') + A.name, r.x + r.w / 2, r.y + 122, r.w - 16, 18);
    ctx.font = 'bold 13px system-ui'; ctx.fillStyle = i < arenaWon ? '#8ee6b0' : '#ffd166';
    ctx.fillText(i < arenaWon ? '✔ Beaten!' : open ? 'Tap to battle' : 'Beat the one before', r.x + r.w / 2, r.y + 145);
    hits.push({ r, fn: open ? () => { sfx.click(); openTeamPick(i); } : () => sfx.wrong() });
  });
  button({ x: W / 2 - 230, y: 440, w: 460, h: 78 }, '\u{1F0CF} Shark Trumps', startTrumps, { size: 26, sub: 'A card game: whose shark beats yours?', bg: '#ffe08a' });
  ctx.font = '16px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center';
  ctx.fillText('Battle with 3 sharks you have found. Find more sharks to build a stronger team!', W / 2, 552);
}

function openTeamPick(lv) {
  bat = { lv, A: ARENA[lv] };
  const ok = new Set(choices().map(s => s.id));
  arenaTeam = arenaTeam.filter(id => ok.has(id)).slice(0, 3);
  setState('teamPick');
}
function pickCard(i) { const cols = 8; return { x: 18 + (i % cols) * 116, y: 108 + Math.floor(i / cols) * 72, w: 110, h: 66 }; }
function drawTeamPick() {
  drawOcean(HAB.open); dim(0.75);
  backButton(() => setState('arenaMenu'));
  title('Pick 3 sharks to battle the ' + bat.A.name, 40, 26);
  ctx.font = '14px system-ui'; ctx.fillStyle = '#bfe4ff'; ctx.textAlign = 'center';
  ctx.fillText('Their team: ' + bat.A.team.map(id => BY[id].name).join(', '), W / 2, 72);
  const list = choices().slice(0, 48);
  list.forEach((sp, i) => {
    const r = pickCard(i), k = arenaTeam.indexOf(sp.id), st = statsOf(sp);
    ctx.fillStyle = k >= 0 ? 'rgba(255,209,102,.9)' : inRect(mouse, r) ? 'rgba(127,224,255,.3)' : 'rgba(255,255,255,.1)';
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill();
    drawSharkFit(sp, r.x + r.w / 2, r.y + 20, r.w - 14, 26, t * 0.1, false);
    ctx.textAlign = 'center'; ctx.fillStyle = k >= 0 ? '#3a2500' : '#fff'; fitText(sp.name, r.x + r.w / 2, r.y + 46, r.w - 8, 11);
    fitText('Bite ' + st.bite + ' \u00B7 Speed ' + st.speed, r.x + r.w / 2, r.y + 60, r.w - 8, 11, 'normal');
    if (k >= 0) { ctx.fillStyle = '#3a2500'; ctx.font = 'bold 14px system-ui'; ctx.fillText(k + 1, r.x + 10, r.y + 16); }
    hits.push({ r, fn: () => {
      sfx.click();
      if (k >= 0) arenaTeam.splice(k, 1);
      else if (arenaTeam.length < 3) { arenaTeam.push(sp.id); speak(sp.name + '. Special move: ' + SPECIALS[specialOf(sp)].name + '. ' + SPECIALS[specialOf(sp)].about); }
    } });
  });
  const ready = arenaTeam.length === 3;
  ctx.textAlign = 'left'; ctx.font = '15px system-ui'; ctx.fillStyle = '#e8f7ff';
  const sel = arenaTeam.map(id => BY[id]);
  ctx.fillText(sel.length ? 'Your team: ' + sel.map(s => s.name + ' (✨ ' + SPECIALS[specialOf(s)].name + ')').join(', ') : 'Tap 3 sharks. Big bites and fast swimmers are strong, but every shark has a special move!', 20, 560, 700);
  button({ x: W - 220, y: 534, w: 200, h: 54 }, ready ? 'FIGHT! ⚔️' : arenaTeam.length + ' of 3 picked', () => { if (ready) startBattle(bat.lv); else sfx.wrong(); },
         { size: 22, off: !ready });
}

// ================= SHARK TRUMPS =================
// Split a deck between you and the computer. Pick a number on your top card;
// the higher one wins both cards. Win all the cards (or the most after 20 goes).
const TRUMP_STATS = [
  { key: 'm', name: 'Length', show: v => fmtM(v), say: v => fmtM(v) },
  { key: 'bite', name: 'Bite power', show: v => v + ' / 10', say: v => v + ' out of 10' },
  { key: 'speed', name: 'Speed', show: v => v + ' / 10', say: v => v + ' out of 10' },
  { key: 'weird', name: 'Weirdness', show: v => v + ' / 10', say: v => v + ' out of 10' },
];
let tr = null;
function startTrumps() {
  sfx.click();
  const deck = shuffle(SPECIES.slice()).slice(0, 20);
  tr = { mine: deck.slice(0, 10), cpu: deck.slice(10), pot: [], turn: 'me', pick: -1, round: 1, msg: 'Your go! Tap the number on your card that you think will win.', best: store.get('sharkTrumpsBest', 0) };
  speak(tr.msg);
  setState('trumps');
}
function trumpPick(k) {
  if (tr.pick >= 0 || !settled()) return;
  tr.pick = k; stateT = t;
  const a = tr.mine[0], b = tr.cpu[0], S = TRUMP_STATS[k], va = statsOf(a)[S.key], vb = statsOf(b)[S.key];
  const cards = [tr.mine.shift(), tr.cpu.shift(), ...tr.pot.splice(0)];
  if (va > vb) { tr.mine.push(...cards); tr.winner = 'me'; sfx.right(); }
  else if (vb > va) { tr.cpu.push(...cards); tr.winner = 'cpu'; sfx.wrong(); }
  else { tr.pot.push(...cards); tr.winner = 'draw'; sfx.click(); }
  tr.shown = [a, b];
  tr.msg = S.name + ': ' + a.name + ' ' + S.say(va) + ', ' + b.name + ' ' + S.say(vb) + '. ' +
    (tr.winner === 'me' ? 'You win both cards!' : tr.winner === 'cpu' ? 'The computer wins them.' : "It's a draw! The cards go in the middle for next time.");
  speak(tr.msg);
}
function trumpNext() {
  if (!settled()) return;
  sfx.click();
  tr.pick = -1; tr.shown = null; tr.round++; stateT = t;
  if (tr.winner !== 'draw') tr.turn = tr.winner;
  if (!tr.mine.length || !tr.cpu.length || tr.round > 20) {
    tr.done = true;
    const n = tr.mine.length;
    if (n > tr.best) { tr.best = n; store.set('sharkTrumpsBest', n); }
    tr.msg = n > tr.cpu.length ? 'You win, with ' + n + ' cards!' : n < tr.cpu.length ? 'The computer wins this time. You had ' + n + ' cards.' : "It's a draw!";
    speak(tr.msg); if (n > tr.cpu.length) sfx.win();
    return;
  }
  if (tr.turn === 'cpu') {
    // the computer picks its card's best number (length counted out of 15)
    const st = statsOf(tr.cpu[0]), score = S => S.key === 'm' ? st.m / 1.5 : st[S.key];
    let k = 0; TRUMP_STATS.forEach((S, i) => { if (score(S) > score(TRUMP_STATS[k])) k = i; });
    tr.msg = 'The computer picks ' + TRUMP_STATS[k].name + '...';
    tr.cpuPick = k; tr.cpuT = t;
  } else { tr.msg = 'Your go! Pick a number.'; speak(tr.msg); }
}
function updateTrumps() {
  if (tr && tr.cpuPick != null && t - tr.cpuT > 80) { const k = tr.cpuPick; tr.cpuPick = null; stateT = -999; trumpPick(k); }
}
function trumpCard(sp, x, y, mine, faceUp) {
  const w = 360, h = 330;
  ctx.fillStyle = mine ? '#fff6dc' : '#ffe4ec'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = mine ? '#f4b942' : '#ff8fb0'; ctx.lineWidth = 6; ctx.stroke();
  if (!faceUp) {
    ctx.fillStyle = mine ? '#f4b942' : '#ff8fb0'; ctx.beginPath(); ctx.roundRect(x + 20, y + 20, w - 40, h - 40, 12); ctx.fill();
    ctx.font = '70px system-ui'; ctx.textAlign = 'center'; ctx.fillText('\u{1F988}', x + w / 2, y + h / 2 + 24);
    return;
  }
  const h0 = sp.home, g = ctx.createLinearGradient(0, y + 14, 0, y + 130);
  g.addColorStop(0, h0.top); g.addColorStop(1, h0.bottom);
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x + 14, y + 14, w - 28, 116, 10); ctx.fill();
  drawSharkFit(sp, x + w / 2, y + 72, w - 70, 90, t * 0.1, false);
  ctx.textAlign = 'center'; ctx.fillStyle = '#1b2a38'; fitText(sp.name, x + w / 2, y + 156, w - 30, 22);
  const st = statsOf(sp);
  TRUMP_STATS.forEach((S, k) => {
    const r = { x: x + 16, y: y + 170 + k * 38, w: w - 32, h: 34 };
    const chosen = tr.pick === k || (tr.cpuPick === k && mine === false);
    const canTap = mine && tr.turn === 'me' && tr.pick < 0 && !tr.done && tr.cpuPick == null;
    ctx.fillStyle = chosen ? '#ffd166' : canTap && inRect(mouse, r) ? '#bfe9ff' : 'rgba(0,0,0,.06)';
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 8); ctx.fill();
    ctx.fillStyle = '#1b2a38'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'left'; ctx.fillText(S.name, r.x + 12, r.y + 23);
    ctx.textAlign = 'right'; ctx.fillText(S.show(st[S.key]), r.x + r.w - 12, r.y + 23);
    if (canTap) hits.push({ r, fn: () => trumpPick(k) });
  });
}
function drawTrumps() {
  drawOcean(HAB.reef); dim(0.6);
  backButton(() => setState('arenaMenu'));
  title('\u{1F0CF} SHARK TRUMPS', 40, 30, '#ffe08a');
  ctx.font = 'bold 16px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.textAlign = 'center';
  ctx.fillText('You: ' + tr.mine.length + ' cards   ·   Go ' + Math.min(tr.round, 20) + ' of 20   ·   Computer: ' + tr.cpu.length + ' cards' + (tr.pot.length ? '   ·   Middle: ' + tr.pot.length : ''), W / 2, 76);
  if (!tr.done) {
    const a = tr.shown ? tr.shown[0] : tr.mine[0], b = tr.shown ? tr.shown[1] : tr.cpu[0];
    trumpCard(a, 60, 96, true, true);
    trumpCard(b, W - 420, 96, false, !!tr.shown);
    ctx.font = 'bold 40px system-ui'; ctx.fillStyle = '#ffd166'; ctx.textAlign = 'center'; ctx.fillText('VS', W / 2, 270);
  }
  panel(40, 444, W - 80, 70, 0.85);
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 17px system-ui';
  wrapText(tr.msg, 60, 472, W - 420, 21);
  speakButton(W - 96, 462, () => speak(tr.msg, true));
  if (tr.done) {
    ctx.textAlign = 'center'; ctx.font = 'bold 44px system-ui'; ctx.fillStyle = '#ffd166';
    ctx.fillText(tr.mine.length > tr.cpu.length ? 'YOU WIN!' : 'GAME OVER', W / 2, 240);
    ctx.font = '20px system-ui'; ctx.fillStyle = '#e8f7ff'; ctx.fillText('Most cards you have ever won: ' + tr.best, W / 2, 290);
    button({ x: W / 2 - 310, y: 530, w: 300, h: 56 }, 'Play again', startTrumps, { size: 20 });
    button({ x: W / 2 + 10, y: 530, w: 300, h: 56 }, 'Arena', () => setState('arenaMenu'), { size: 20, bg: '#7fd8ff' });
  } else if (tr.pick >= 0) button({ x: W - 300, y: 452, w: 180, h: 54 }, 'Next ▶', trumpNext, { size: 20 });
}

SCREENS.arenaMenu = { draw: drawArenaMenu };
SCREENS.teamPick = { draw: drawTeamPick, back: () => setState('arenaMenu') };
SCREENS.battle = { draw: drawBattle, update: updateBattle, back: () => setState('arenaMenu') };
SCREENS.battleEnd = { draw: drawBattleEnd, back: () => setState('arenaMenu') };
SCREENS.trumps = { draw: drawTrumps, update: updateTrumps, back: () => setState('arenaMenu') };
