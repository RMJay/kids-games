# Kids games: handover

Tablet games for the family's kids, published with GitHub Pages and
installed on their Samsung tablets as apps.

- Repo: `github.com/RMJay/kids-games`, cloned here. Pages serves `main`
  from `/`.
- Live: https://rmjay.github.io/kids-games/ (the account is **rmjay**;
  "rmajay" is a 404).
- Installing on a tablet: open a game in Chrome, ⋮ menu, then
  **Install app** or **Add to Home screen**. Once installed, it works
  offline.

## The games

| Folder | Game | For | Cache |
|---|---|---|---|
| `scavenger/` | Desert Scavenger | | `scavenger-v1` |
| `sharks/` | Shark Reef: Swim & Grow, quiz, Arena, Tunnel, Keeper, Dentist | Alex (younger, loves sharks) | `sharks-v7` |
| `bigblue/` | Big Blue: whales, dolphins, seals, penguins | Alex | `bigblue-v2` |
| `goobers/` | Goober Chaos, a silly lab sandbox | | `goobers-v1` |
| `longdog/` | Long Dog Games: three wiener dog games | Josh (10) | `longdog-v1` |
| `golf/` | Critter Golf: mini golf with the family's favourite animals | Josh (loves golf), the whole family | `golf-v1` |

`index.html` at the top is the "Pick a game!" page, with a card for each.

## How each game is built

Every folder is the same:

- `index.html`: the game. Plain HTML, CSS and JavaScript, no build step
  and no libraries. Some games split their script into extra `.js` files.
- `manifest.webmanifest`: makes it installable (fullscreen, landscape).
- `sw.js`: the service worker that keeps the game working offline.
- `icon-192.png`, `icon-512.png`: the app icon. The 512 one is also
  used as the maskable icon, so keep the picture inside the middle 80%.

## Changing a game

1. Edit it here.
2. **Bump the `CACHE` version in that game's `sw.js`** (`longdog-v1` to
   `longdog-v2`), and add any new file to its `FILES` list. Otherwise a
   tablet that has it installed keeps showing the old version.
3. Check it at tablet size, 1280×800 landscape. Headless Chromium can
   screenshot it:
   `chromium --headless=new --window-size=1280,800 --screenshot=shot.png file://$PWD/longdog/index.html`
4. Commit and push. Commits are signed with 1Password, so unlock it
   first: a locked 1Password makes the commit fail.
5. Pages takes about a minute. Then reload the game on the tablet (twice,
   if it's installed: the first load fetches the new version).

## Shark Reef (`sharks/`)

Alex's shark game. Files: `data.js` (places, sharks, quiz questions,
teeth), `game.js` (Swim & Grow, Free Swim, the quiz, the Sharkopedia),
`dentist.js` (Shark Dentist), `arena.js` (Shark Arena), `tunnel.js`
(Shark Tunnel), `keeper.js` (Aquarium Keeper). Facts are written for a
young shark expert: short, and true. The extra games plug in through
`SCREENS` in `game.js` (draw, update, tap, drag, release, back for each
screen), so a new game is a new file plus a menu button.

- **Swim & Grow:** 7 places, in this order: Coral Reef, Sandy Shores,
  Kelp Forest, Open Ocean, Icy North, Deep Sea, Ancient Seas (the
  "Secret!"). Finishing a place opens the next. 47 sharks in all.
- **Difficulty:** each place can be played as Pup (1 star), Hunter (2) or
  Shark Expert (3). Winning one opens the next for that place. Harder
  means more food to grow, faster sharks that chase from further away,
  more jellyfish, and fishing hooks to dodge (no hooks in Ancient Seas).
  The numbers are in `DIFFS` in `game.js`. A robot finished every place
  at every difficulty.
- **Quiz:** 157 questions in `FACTS` (`d`: 1 Pup, 2 Hunter, 3 Expert),
  plus questions made from the shark data. Three 10-question quizzes,
  and Shark Streak: it goes on until you miss 3, and gets harder as you go.
- **Shark Arena** (`arena.js`): turn-based battles. Pick 3 sharks you've
  found and beat 8 teams in turn (Reef Rumble up to the Champions). Stats
  come from the real shark: energy from its length, a bite and a speed
  score, and a special move based on something it really does (thresher
  Tail Whip, swell shark Puff Up, goblin Jaw Launch...), with the true
  fact shown when it's used. Robots played hundreds of battles to put the
  teams in order of difficulty. Also **Shark Trumps**, a card game:
  Length, Bite, Speed, Weirdness.
- **Shark Tunnel** (`tunnel.js`): sharks, rays, a sawfish, a sea turtle
  and a grouper swim over an aquarium's glass tunnel. Tap everything on
  the spotting list. Lists get longer each visit, and from visit 3 show
  only shadows.
- **Aquarium Keeper** (`keeper.js`): a day at a time. Drag each shark's
  food to it on a pole (the right food, its own share, and keep it from
  the bossy shark once that one is full), scrub algae off the glass, then
  a vet check-up. A new shark arrives each day (14 in all).
- Saved in localStorage: `sharkSeen2`, `sharkDone`, `sharkStars` (each
  place's difficulties won), `sharkQuizBest` (the 4th number is the
  streak), `sharkArenaWon`, `sharkArenaTeam`, `sharkTrumpsBest`,
  `sharkTunnelVisits`, `sharkKeeperDay`. The old `sharkUnlocked` count is only read, so places opened
  before the new ones were added stay open.
- Added 2026-12-24, after the family's trip to SeaWorld: Sandy Shores (the
  sharks you see in aquarium tanks and touch pools: bamboo, sand tiger,
  sandbar, bonnethead and more) and the Icy North, plus aquarium and ray
  questions.

### Ideas for expansions

- A ray touch pool: stroke cownose rays gently with two fingers.
- A rescue game: help a stranded animal get better and go back to the sea.
- Rays and sawfish as a new place (they're shark cousins).
- Arena: two players on one tablet, and new specials for rays.

## Long Dog Games (`longdog/`)

Made 2026-12-23 for Josh, who is getting a wiener dog (dachshund) in
2027. A Claude preview of it is at
https://claude.ai/artifact/QUAzh1FxzWsaDmput34okF, but the repo is the
master copy. Progress is saved in the browser (localStorage key
`ldg-state`).

- **Setup:** the dog's name and coat (red, black and tan, dapple, cream).
- **Wiener Dog Academy:** a care game, a day at a time. Three actions a
  day (feed with a choice of portion, walk, play tug, fetch or the dig
  box, nap, train, build a couch ramp), then bedtime. Stats: Tummy,
  Happiness, Energy, Fitness, Back & health, and weight in kg (healthy
  8.0 to 10.5). Each morning brings one of 12 puppy problems (couch jump,
  lifting, chocolate, stairs, digging, doorbell, begging, snow, leaving
  for school, nails, teeth, harness), each answer with a real care tip.
  Tricks (Sit, Down, Shake, Roll over) are trained by rewarding at the
  right moment; treats from the jar make it easier.
- **Sausage Showdown:** turn-based battles against four bosses: the
  Squirrel Gang, Sir Whiskers (a crowned cat), the Mailbox Monster and
  Sucktron 3000 (a vacuum cleaner). HP, bite power and dodge time come
  from the Academy stats. Moves: Tail Whip, Bark Blast, S-t-r-e-t-c-h
  (stacks, ×0.4 each), one for each trick learned, and HOT DOG MODE when
  Hype is full. Tap anywhere on the yard to stop the power needle or to
  dodge.
- **Long Dog Dash:** a snake game in a park with trees. Each bone makes
  the dog longer; golden bones are worth 3 and vanish. Treats collected
  go in the treat jar for training.
- 17 badges. Touch first: swipe anywhere in Dash, a big arrow pad beside
  the park in landscape, and screens sized to fit 1280×800 without
  scrolling.

Not checked yet: playing on a real touchscreen (only screenshots at
tablet size), and a full playthrough of every screen.

### Ideas for expansions

None chosen yet:

- Josh's real puppy as the starting dog, once he knows its name and coat.
- More bosses (garden hose, doorbell, bath tub), a boss rush, and a
  two-player battle on one tablet.
- A shop selling hats and collars for treats, worn in every game.
- A vet visit, and the puppy growing up into an adult.
- Long-haired and wire-haired coats, more morning events, and a dog park
  with other breeds.

## Critter Golf (`golf/`)

Made 2026-12-23 for the whole family, built round Josh's love of golf.
The four favourite animals are the golfers: Capybara, Wombat, Russian
Sable and Flamingo. 1 to 4 players take turns on one tablet; each picks
an animal and gets a coloured ball. Saved in localStorage key
`golf-state` (players, and the best score on each course).

- **Four courses, three holes each** (in `holes.js`): Hot Spring Marsh
  (capybara: hot springs, mud, bridges), Outback Burrows (wombat:
  burrows, red sand, crates), Snowy Taiga (sable: ice, a hill, pines),
  Pink Lagoon (flamingo: salt islands, crabs, bumpers). Or the Grand
  Tour, all 12 holes.
- **Each animal has a power,** once per hole: Calm Aim (capybara, shows
  the ball's whole path), Bum Bash (wombat, smashes crates and logs and
  ignores sand, mud and hills), Zig-Zag (sable, tap while the ball rolls
  to send it that way), Flap Shot (flamingo, the ball flies over water,
  sand and rocks at the start).
- Real golf in it: par, birdie, eagle, albatross, bogey, hole in one, a
  proper scorecard (circles under par, squares over), the honour (best
  on the last hole tees off first), a Golf words page and golf facts.
  Animal facts on every hole intro.
- Aiming: drag anywhere, pull back like a slingshot, let go. A hole is
  picked up at par + 6 shots. Water is a one-shot penalty.
- Files: `holes.js` (the courses), `physics.js` (the ball; no drawing,
  runs in Node too), `art.js` (the four animals), `game.js` (the rest).

To change a hole, edit `holes.js`, then check it can still be finished:
the physics runs in Node, so a short script can try a few thousand shots
on each hole (one was used to check all 12 finish at or under par).

Not checked yet: a real touchscreen (only headless screenshots and a
robot playing whole rounds).

### Ideas for expansions

- More courses: another favourite animal, each with its own power.
- Hats, balls and club colours to unlock with good scores.
- A putting challenge or a "longest drive" mini game.
- Josh's dachshund from Long Dog Games as a fifth golfer.
