// The four courses, three holes each. The world is 1000 × 600.
// outline: the fairway's edge (a wall all round). walls: extra wall lines.
// zones: patches of ground; a later zone covers an earlier one.
// blocks: crates and logs (breakable ones can be smashed by Bum Bash).
// posts: round things (tree, rock, bumper). burrows: go in one, pop out the other.
// slopes: hills that push the ball. movers: crabs that walk back and forth.
const COURSES = [
  {
    id: 'capy', animal: 'capybara', name: 'Hot Spring Marsh', theme: 'marsh',
    blurb: 'Warm ponds, sticky mud and wobbly bridges.',
    holes: [
      {
        name: 'Warm Welcome', par: 2,
        tip: 'Drag back like a slingshot, then let go. Steer round the hot spring!',
        outline: [[80, 170], [920, 170], [920, 430], [80, 430]],
        tee: [160, 300], cup: [840, 300],
        zones: [{ type: 'water', circle: [500, 258, 58] }],
      },
      {
        name: 'Mud Bath', par: 3,
        tip: 'Mud is sticky! Bounce off a wall to get round the corner.',
        outline: [[80, 70], [600, 70], [600, 330], [920, 330], [920, 540], [420, 540], [420, 230], [80, 230]],
        tee: [150, 150], cup: [850, 440],
        zones: [{ type: 'mud', rect: [420, 380, 150, 160] }, { type: 'water', circle: [700, 480, 38] }],
        posts: [{ x: 730, y: 380, r: 16, kind: 'rock' }],
      },
      {
        name: 'Two Bridges', par: 3,
        tip: 'Capybaras are great swimmers, but golf balls are not! Use a bridge.',
        outline: [[60, 60], [940, 60], [940, 540], [60, 540]],
        tee: [130, 300], cup: [860, 300],
        zones: [
          { type: 'water', rect: [400, 60, 200, 480] },
          { type: 'bridge', rect: [400, 110, 200, 70] },
          { type: 'bridge', rect: [400, 420, 200, 70] },
          { type: 'mud', circle: [250, 300, 50] },
        ],
        posts: [{ x: 780, y: 200, r: 16, kind: 'rock' }, { x: 780, y: 400, r: 16, kind: 'rock' }],
      },
    ],
  },
  {
    id: 'wombat', animal: 'wombat', name: 'Outback Burrows', theme: 'outback',
    blurb: 'Secret burrows, red sand and crates to smash.',
    holes: [
      {
        name: 'Down the Burrow', par: 2,
        tip: 'Wombats dig long burrows. Roll into the hole and pop out the other side!',
        outline: [[80, 120], [920, 120], [920, 480], [80, 480]],
        walls: [[500, 120, 500, 262], [500, 338, 500, 480]],
        blocks: [{ x: 490, y: 262, w: 20, h: 76, kind: 'crate', breakable: true }],
        burrows: [{ in: [360, 200], out: [640, 380] }],
        tee: [150, 300], cup: [830, 290],
      },
      {
        name: 'Rock Garden', par: 4,
        tip: 'Zig-zag through the rocks. Red sand slows you right down.',
        outline: [[60, 60], [940, 60], [940, 540], [60, 540]],
        walls: [[330, 60, 330, 400], [660, 200, 660, 330], [660, 410, 660, 540]],
        blocks: [{ x: 650, y: 330, w: 20, h: 80, kind: 'log', breakable: true }],
        zones: [{ type: 'sand', circle: [495, 300, 70] }, { type: 'sand', rect: [60, 440, 130, 100] }],
        posts: [
          { x: 200, y: 320, r: 22, kind: 'rock' }, { x: 480, y: 470, r: 18, kind: 'rock' },
          { x: 560, y: 150, r: 18, kind: 'rock' }, { x: 820, y: 300, r: 20, kind: 'rock' },
          { x: 770, y: 130, r: 16, kind: 'rock' },
        ],
        tee: [190, 150], cup: [830, 460],
      },
      {
        name: 'Wombat Warren', par: 3,
        tip: 'Only one burrow leads into the pen. Which one is it?',
        outline: [[60, 60], [940, 60], [940, 540], [60, 540]],
        walls: [[780, 220, 940, 220], [780, 220, 780, 272], [780, 328, 780, 380], [780, 380, 940, 380]],
        blocks: [{ x: 770, y: 272, w: 20, h: 56, kind: 'crate', breakable: true }],
        burrows: [
          { in: [300, 140], out: [830, 300] },
          { in: [300, 460], out: [130, 500] },
          { in: [560, 300], out: [660, 110] },
        ],
        zones: [{ type: 'sand', circle: [430, 300, 55] }],
        posts: [{ x: 200, y: 200, r: 16, kind: 'rock' }, { x: 200, y: 400, r: 16, kind: 'rock' }, { x: 670, y: 450, r: 20, kind: 'rock' }],
        tee: [130, 300], cup: [895, 300],
      },
    ],
  },
  {
    id: 'sable', animal: 'sable', name: 'Snowy Taiga', theme: 'taiga',
    blurb: 'Slippery ice, deep snow and a forest of pines.',
    holes: [
      {
        name: 'Ice Rink', par: 2,
        tip: 'Ice is slippery! A gentle tap goes a long way.',
        outline: [[80, 150], [920, 150], [920, 450], [80, 450]],
        zones: [{ type: 'ice', rect: [240, 150, 520, 300] }, { type: 'snow', rect: [780, 150, 140, 300] }],
        posts: [{ x: 420, y: 300, r: 22, kind: 'tree' }, { x: 600, y: 215, r: 20, kind: 'tree' }, { x: 600, y: 385, r: 20, kind: 'tree' }],
        tee: [150, 300], cup: [850, 300],
      },
      {
        name: 'Pine Slalom', par: 3,
        tip: 'The hill pushes your ball downwards. Aim high!',
        outline: [[60, 100], [940, 100], [940, 500], [60, 500]],
        slopes: [{ rect: [380, 100, 240, 400], fx: 0, fy: 260 }],
        posts: [
          { x: 250, y: 250, r: 20, kind: 'tree' }, { x: 250, y: 410, r: 20, kind: 'tree' }, { x: 330, y: 330, r: 18, kind: 'tree' },
          { x: 450, y: 200, r: 18, kind: 'tree' }, { x: 520, y: 330, r: 18, kind: 'tree' }, { x: 450, y: 440, r: 18, kind: 'tree' },
          { x: 680, y: 250, r: 20, kind: 'tree' }, { x: 700, y: 420, r: 20, kind: 'tree' }, { x: 780, y: 330, r: 18, kind: 'tree' },
        ],
        tee: [120, 430], cup: [870, 170],
      },
      {
        name: 'Frozen Pond', par: 3,
        tip: 'Do not fall through the hole in the ice! Slide round it.',
        outline: [[110, 60], [890, 60], [960, 300], [890, 540], [110, 540], [40, 300]],
        zones: [{ type: 'ice', circle: [500, 300, 230] }, { type: 'water', circle: [500, 300, 70] }],
        blocks: [{ x: 780, y: 220, w: 22, h: 160, kind: 'log', breakable: true }],
        posts: [{ x: 300, y: 110, r: 18, kind: 'tree' }, { x: 300, y: 490, r: 18, kind: 'tree' }, { x: 700, y: 110, r: 18, kind: 'tree' }, { x: 700, y: 490, r: 18, kind: 'tree' }],
        tee: [120, 300], cup: [880, 300],
      },
    ],
  },
  {
    id: 'flamingo', animal: 'flamingo', name: 'Pink Lagoon', theme: 'lagoon',
    blurb: 'Salty islands, snappy crabs and a big finish.',
    holes: [
      {
        name: 'Island Hop', par: 3,
        tip: 'Stay on the pink salt! Flamingos can fly over water. Can you?',
        outline: [[50, 60], [950, 60], [950, 540], [50, 540]],
        base: 'water',
        zones: [
          { type: 'salt', circle: [160, 300, 100] }, { type: 'salt', circle: [500, 300, 110] }, { type: 'salt', circle: [840, 300, 100] },
          { type: 'salt', rect: [250, 276, 160, 48] }, { type: 'salt', rect: [600, 276, 160, 48] },
        ],
        posts: [{ x: 470, y: 222, r: 14, kind: 'bumper' }, { x: 470, y: 378, r: 14, kind: 'bumper' }],
        tee: [130, 300], cup: [860, 300],
      },
      {
        name: 'Crab Walk', par: 3,
        tip: 'Time your shot so the crabs do not bonk your ball!',
        outline: [[60, 140], [940, 140], [940, 460], [60, 460]],
        zones: [{ type: 'water', circle: [940, 140, 80] }, { type: 'water', circle: [940, 460, 80] }],
        movers: [
          { a: [330, 180], b: [330, 420], r: 20, period: 3.2, phase: 0 },
          { a: [500, 420], b: [500, 180], r: 20, period: 2.6, phase: 1 },
          { a: [670, 180], b: [670, 420], r: 20, period: 3.8, phase: 2 },
        ],
        posts: [{ x: 415, y: 300, r: 14, kind: 'bumper' }, { x: 585, y: 300, r: 14, kind: 'bumper' }],
        tee: [130, 300], cup: [860, 300],
      },
      {
        name: 'Flamboyance Finale', par: 4,
        tip: 'The big finish! Cross the bridge to reach the flag.',
        outline: [[40, 40], [960, 40], [960, 560], [40, 560]],
        walls: [[320, 40, 320, 420], [640, 180, 640, 560]],
        zones: [
          { type: 'sand', rect: [40, 300, 120, 120] },
          { type: 'water', circle: [480, 330, 70] },
          { type: 'water', circle: [820, 430, 112] },
          { type: 'salt', circle: [820, 430, 62] },
          { type: 'bridge', rect: [798, 296, 44, 76] },
        ],
        posts: [
          { x: 200, y: 260, r: 18, kind: 'rock' },
          { x: 400, y: 110, r: 14, kind: 'bumper' }, { x: 560, y: 480, r: 14, kind: 'bumper' },
          { x: 720, y: 240, r: 14, kind: 'bumper' }, { x: 900, y: 240, r: 14, kind: 'bumper' },
        ],
        tee: [160, 120], cup: [820, 440],
      },
    ],
  },
];

if (typeof module !== 'undefined') module.exports = { COURSES };
