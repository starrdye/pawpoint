// Personalities. Each is a set of dials that the brain reads, so a new one needs no new code.
// A cat's build then turns those dials: see temper() at the end.
'use strict';
/*
  start     how far away the pointer must be before the cat cares (in cat widths, roughly)
  delay     seconds it thinks about it before setting off       wait     seconds between noticing and going
  stamina   seconds it runs before giving up for a while        breather seconds it rests before trying again
  tired     what it does when it gives up                       keep     how far from the pointer it likes to stay, in cat units
  speed     running speed, 1 = normal                           stalk    chance of creeping up and pouncing instead of running
  nudge     chance that a small movement starts a game          nervous  chance that a fast pointer nearby scares it off
  scroll, type, grab   chance that it joins in with scrolling, typing and dragging
  click     what it does when clicked near, with weights        shake    what it does when the pointer is shaken
  pet       after = seconds of stroking before it purrs, limit = seconds before it has had enough: a number, or a range to draw from at each touch
  touch     greet = what it does when the pointer comes right up to it, belly = what a hand on its belly leads to (show it, trap your hand, calm, swat, back off),
            tail = seconds of teasing its tail before it answers, and how, hearts = pause between hearts, enough = how it says stop, pat = its answer to a click while your hand is on it,
            poses = what it does while you stroke its head, chin, back or belly, with weights, linger = seconds before it moves from one to the next
  page      what it does about scrolling: paddle, bat at the page, watch, peek or turn away        typed    what it does after typing along for a while
  doze      seconds without movement before it lies down, then sleeps        nap      its favourite way to sleep
  sleeps    seconds it sleeps, whatever you do; after that it wakes when you are about      light    how readily it wakes then
  woken     how it gets up when you click it awake, with weights             up       what it does next
  idle      seconds it sits between actions                     bag      what it does when left alone, with weights
  style     how it carries itself (see STYLE in motion.js)
  game      catching the pointer: itch = how fast gentle movement nearby tempts it, eager = chance of a game as soon as it arrives, rest = seconds between games,
            tries = most swipes in one go, aim = seconds a paw hovers first, pace = how fast it creeps up, gentle = touches instead of swiping,
            holds = chance it hangs on, hold = for how many seconds, both = with both paws, hop = chance it hops back afterwards,
            lying = plays without getting up, fond = with a heart, after = what it does next
*/
const EASY = {
  name: 'Easy-going', about: 'Comes over when you move away, then gets on with being a cat.',
  start: 0.9, delay: [0, 0.2], wait: [0.24, 0.36], stamina: [60, 90], breather: [1, 2], tired: ['sit'], keep: 2.5, speed: 1, stalk: 0.06, nudge: 0.35, nervous: 0,
  scroll: 1, type: 1, grab: 1, click: { tap: 7, swat: 1, meow: 0.7 }, shake: ['dizzy', 'pounce'], pet: { after: 0.6, limit: 99 }, light: 0.8, page: 'paddle', typed: 'loaf', doze: [40, 75], sleeps: [180, 360], woken: { yawn: 2, stretch: 3, shakeoff: 1 }, up: 'tilt', nap: ['sleep', 'sprawl'], idle: [7, 14],
  bag: { sit: 3, look: 2, groom: 2.2, tilt: 1.2, alert: 0.7, scratch: 0.9, yawn: 0.9, stretch: 1.1, sidewash: 1, legwash: 0.7, meow: 0.7, sneeze: 0.4, belly: 0.7, flop: 1, chinrest: 0.7, airknead: 0.5, shakeoff: 0.4, beg: 0.4, chasetail: 0.4, biscuits: 0.5, catch: 1.2 }, style: { tempo: 0.9 },
  touch: { greet: { stay: 8, back: 1.5 }, belly: { show: 6, trap: 1.5, calm: 2.5 }, tail: { limit: 3.5, then: { turn: 4, look: 1, chasetail: 1 } }, hearts: 1, linger: [3.4, 6.5], poses: {
    head: { nuzzle: 3, lean: 2.6, reachup: 1, rise: 1, happy: 1.2, rub: 1.2, biscuits: 1.2, chinrest: 1.8, flop: 1.2, airknead: 1.4, sit: 0.6, pawup: 0.8, bashful: 0.6 },
    chin: { chinup: 3.6, lean: 1.4, rise: 1.2, nuzzle: 1.2, sploot: 1, chinrest: 0.8, flop: 1, airknead: 1.4, happy: 0.8, longbelly: 0.8 },
    back: { elevator: 4, chinrest: 2, biscuits: 1.6, rub: 1, flop: 1.4, sploot: 1, lean: 0.8, longbelly: 0.6 },
    belly: { longbelly: 4, oneleg: 1.6, pawup: 2, bellyrub: 2, hug: 0.6 } }, enough: { kick: 1 }, pat: { nod: 3, chirp: 2, rise: 1 } },
  game: { itch: 0.25, rest: [12, 26], eager: 0.2, tries: 2, aim: [0.5, 1.1], pace: 1.0, gentle: 1, holds: 0.5, hold: [0.9, 1.8], both: 0, hop: 0.1, after: ['sit', 'tilt', 'groom'] },
};
const PERSONAS = {
  easy: EASY,
  lazy: { ...EASY, name: 'Lazy', about: 'Thinks about following you, walks some of the way, then lies down. Loves naps and is hard to wake.',
    touch: { greet: { stay: 1, back: 0 }, belly: { show: 8, calm: 2 }, tail: { limit: 6, then: { ignore: 3, huff: 1 } }, hearts: 1.3, linger: [5, 9.5], poses: { head: { chinrest: 4, flop: 2.4, airknead: 1.8, lean: 1, sploot: 1.4, longbelly: 1 }, chin: { chinrest: 1.6, sploot: 2.4, flop: 2, chinup: 1, airknead: 1.6, longbelly: 1.2 }, back: { sploot: 3.4, chinrest: 2.4, flop: 2, loaf: 1, longbelly: 1.4 }, belly: { longbelly: 6, oneleg: 2.4, airknead: 2, flop: 1, bellyrub: 0.8 } }, enough: { kick: 1 }, pat: { eye: 4, yawn: 1 } },
    keep: 3.0, game: { itch: 0.12, rest: [40, 90], eager: 0, tries: 1, aim: [0.4, 0.9], pace: 0.6, gentle: 1, holds: 0.5, hold: [0.7, 1.4], both: 0, hop: 0, lying: 1, after: ['yawn', 'loaf', 'flop'] },
    page: 'watch', start: 2.0, delay: [3, 9], wait: [0.5, 0.9], stamina: [1.6, 3.2], breather: [4, 9], tired: ['flop', 'pant', 'sploot', 'loaf'], speed: 0.42, stalk: 0, nudge: 0.03, scroll: 0.3, type: 0.25, grab: 0,
    click: { ignore: 5, yawn: 2, flop: 1, tap: 1 }, shake: ['ignore'], light: 0.25, doze: [9, 22], sleeps: [480, 900], woken: { yawn: 4, stretch: 1 }, up: 'loaf', nap: ['sprawl', 'sleep', 'sprawl'], idle: [9, 18],
    bag: { sit: 1, loaf: 3, flop: 3, sploot: 2.4, chinrest: 2.2, airknead: 1.2, yawn: 2, nod: 2.4, stretch: 1, belly: 1, sidewash: 0.6 }, style: { tempo: 0.72, lift: 0.7, bounce: 0.7, sway: 1.5, low: 0.05, head: 0.14, tail: -0.45, lid: 0.76, heed: 0.55, fidget: 0.6, soft: 0.05 } },
  shy: { ...EASY, name: 'Shy', about: 'Watches from a distance and bolts if you rush at it. Stay gentle and it slowly comes closer.',
    touch: { greet: { stay: 9, back: 5 }, belly: { show: 4, calm: 2, back: 3 }, tail: { limit: 1.6, then: { back: 4, turn: 2 } }, hearts: 1.4, linger: [4, 7.5], poses: { head: { chinrest: 2.6, lean: 2, loaf: 1.6, sit: 0.8, happy: 0.8, flop: 0.8, bashful: 2 }, chin: { chinup: 2.4, lean: 1.4, chinrest: 1.6, loaf: 1, flop: 0.8, bashful: 1.6 }, back: { chinrest: 2.4, loaf: 2, sploot: 1, lean: 1, elevator: 1 }, belly: { bashful: 6, bellyrub: 1.2, flop: 1, pawup: 0.8, longbelly: 1.2 } }, enough: { hide: 1 }, pat: { flinch: 3, blink: 2, nod: 1 } },
    game: { itch: 0.16, rest: [15, 35], eager: 0, tries: 1, aim: [0.8, 1.6], pace: 0.62, gentle: 1, holds: 0, hold: [0.3, 0.5], both: 0, hop: 0.8, after: ['peek', 'look', 'loaf'] },
    start: 1.6, delay: [1.2, 3.2], wait: [0.25, 0.5], stamina: [40, 60], keep: 4.3, speed: 0.72, stalk: 0, nudge: 0, nervous: 0.85, scroll: 0.35, type: 0.4, grab: 0,
    click: { flee: 5, hide: 2, peek: 2 }, shake: ['flee'], pet: { after: 1.6, limit: 99 }, light: 1, page: 'peek', typed: 'look', doze: [55, 110], sleeps: [180, 360], woken: { startle: 1 }, up: 'peek', nap: ['sleep'], idle: [6, 12],
    bag: { sit: 2, peek: 3, hide: 1.8, look: 2.6, alert: 2, loaf: 2, groom: 1.2, tilt: 1.4, sidewash: 0.6 }, style: { tempo: 0.95, lift: 0.8, bounce: 0.8, low: 0.09, head: 0.10, tail: -0.75, ear: 0.18, fidget: 1.7 } },
  playful: { ...EASY, name: 'Playful', about: 'Full of energy. Races after you, bats at the pointer, does laps of the screen and joins in with everything.',
    touch: { greet: { stay: 6, play: 2.5, back: 1.2 }, belly: { trap: 6, show: 2.5, swat: 1.5 }, tail: { limit: 2.2, then: { chasetail: 4, swat: 2, turn: 1 } }, hearts: 1, linger: [3.2, 5.6], poses: { head: { reachup: 2, rise: 1.4, nuzzle: 2.4, weave: 1.6, lean: 1, airknead: 1.2, hug: 1.6, pawup: 1.2, flop: 0.8, sploot: 1.2 }, chin: { reachup: 1.6, rise: 1.2, chinup: 1.8, nuzzle: 1.4, flop: 0.8, airknead: 1.2, pawup: 1.2, hug: 1, sploot: 1.2 }, back: { elevator: 3, pawup: 1.6, rise: 2, weave: 1.6, flop: 1, sploot: 1 }, belly: { pawup: 5, oneleg: 1.6, hug: 2, airknead: 1.4, bellyrub: 0.6 } }, enough: { kick: 3, swat: 2, playbow: 2, hop: 2 }, pat: { hug: 3, popcorn: 1, nod: 1.5 } },
    keep: 2.5, game: { itch: 0.8, rest: [9, 20], eager: 0.5, tries: 4, aim: [0.3, 0.7], pace: 1.7, gentle: 0, holds: 0.6, hold: [0.5, 1.1], both: 1, hop: 0.7, after: ['playbow', 'popcorn', 'sit', 'kick'] },
    light: 1.2, typed: 'swat', start: 0.8, delay: [0, 0], wait: [0.16, 0.26], stamina: [25, 45], tired: ['pant'], speed: 1.3, stalk: 0.4, nudge: 0.75,
    click: { swat: 4, tap: 3, popcorn: 2, kick: 1.4, playbow: 1.2 }, shake: ['pounce', 'pounce', 'dizzy'], pet: { after: 0.9, limit: [5, 11] }, doze: [90, 170], sleeps: [90, 180], woken: { stretch: 2, shakeoff: 2 }, up: 'playbow', nap: ['sleep', 'sprawl'], idle: [3.2, 7],
    bag: { sit: 1.2, zoom: 1.8, chasetail: 1.8, playbow: 2, popcorn: 2, kick: 2, catch: 4, tilt: 1.4, belly: 1.2, arch: 1, beg: 0.8, stretch: 0.6, shakeoff: 0.6 }, style: { tempo: 1.04, lift: 1.25, bounce: 1.5, sway: 1.2, head: -0.06, tail: 0.25, fidget: 1.5 } },
  clingy: { ...EASY, name: 'Clingy', about: 'Never leaves your side. Rubs against the pointer, purrs quickly and complains if you ignore it.',
    touch: { greet: { stay: 1, back: 0 }, belly: { show: 9, trap: 0.5 }, tail: { limit: 3, then: { rub: 3, turn: 2, meow: 1 } }, hearts: 0.75, linger: [2.8, 5.2], poses: { head: { nuzzle: 4, rub: 2.6, reachup: 1.6, rise: 1, biscuits: 2, happy: 1.2, lean: 2, chinrest: 1.4, airknead: 1.8, hug: 2 }, chin: { chinup: 2.6, nuzzle: 2.4, reachup: 1.2, rise: 1, lean: 1.6, biscuits: 1.4, chinrest: 1.2, airknead: 1.4, hug: 1.4 }, back: { weave: 4.5, rub: 4, elevator: 1.6, biscuits: 1.2, hug: 1, chinrest: 0.8 }, belly: { hug: 5, airknead: 2.4, bellyrub: 1.4, bashful: 1, longbelly: 0.8 } }, enough: { kick: 1 }, pat: { nod: 3, meow: 2, nuzzle: 2 } },
    game: { itch: 0.3, rest: [9, 20], eager: 0.3, tries: 3, aim: [0.3, 0.7], pace: 1.4, gentle: 1, holds: 0.8, hold: [0.8, 1.7], both: 0, hop: 0, fond: 1, after: ['happy', 'biscuits', 'sit'] },
    start: 0.7, delay: [0, 0], wait: [0.16, 0.28], stamina: [90, 120], speed: 1.12, stalk: 0, nudge: 0.05, keep: 1.8,
    click: { rub: 4, heart: 3, meow: 2, belly: 1.4, tap: 1 }, shake: ['dizzy'], pet: { after: 0.25, limit: 99 }, light: 1.2, doze: [50, 95], sleeps: [120, 240], woken: { stretch: 2, yawn: 1 }, up: 'rub', nap: ['sleep'], idle: [4.5, 9],
    bag: { sit: 2, rub: 3.4, meow: 2.4, biscuits: 2.6, beg: 1.8, belly: 1.6, flop: 1.2, airknead: 1.2, tilt: 1.4, groom: 0.8, happy: 1.4, catch: 1.4 }, style: { tempo: 0.93, bounce: 1.15, tail: 0.32, soft: 0.1, fidget: 1 } },
  grumpy: { ...EASY, name: 'Grumpy', about: 'Follows only when it feels like it, at a walk. Turns its back on you, and stroking it is at your own risk.',
    touch: { greet: { stay: 5, back: 3, huff: 3 }, belly: { swat: 8, show: 0.6 }, tail: { limit: 1.4, then: { hiss: 4, swat: 3, huff: 1 } }, hearts: 2.6, linger: [4, 8], poses: { head: { loaf: 2, sit: 1.6, chinrest: 1.4, snub: 0.8, lean: 0.5 }, chin: { chinup: 3.4, loaf: 1.4, chinrest: 1.4, sploot: 0.8 }, back: { loaf: 2, elevator: 1.4, sit: 1, chinrest: 1 }, belly: { bellyrub: 2, longbelly: 1, flop: 1 } }, enough: { huff: 3, snub: 3, swat: 2, hiss: 1, walk: 2 }, pat: { ear: 3, huff: 2, tail: 2 } },
    game: { itch: 0.10, rest: [25, 60], eager: 0.05, tries: 2, aim: [0.25, 0.5], pace: 0.9, gentle: 0, holds: 0, hold: [0.3, 0.5], both: 0, hop: 0, after: ['snub', 'huff', 'sidewash'] },
    page: 'snub', typed: 'snub', start: 2.6, delay: [5, 15], wait: [0.4, 0.8], stamina: [2.5, 5], breather: [5, 12], tired: ['huff', 'snub', 'sit'], keep: 3.4, speed: 0.55, stalk: 0, nudge: 0.05, scroll: 0.2, type: 0.15, grab: 0,
    click: { huff: 4, hiss: 2, swat: 2.4, snub: 2, ignore: 2 }, shake: ['hiss', 'huff'], pet: { after: 2.2, limit: [3.5, 9] }, light: 0.6, doze: [40, 75], sleeps: [360, 720], woken: { huff: 3, yawn: 1 }, up: 'snub', nap: ['sleep'], idle: [8, 16],
    bag: { sit: 2.4, snub: 3.2, huff: 1.6, loaf: 2.4, groom: 2, legwash: 1.4, look: 1, yawn: 0.8, sidewash: 1 }, style: { tempo: 0.86, bounce: 0.75, sway: 1.15, head: 0.05, tail: -0.2, lid: 0.80, heed: 0.6, soft: -1.1, fidget: 0.9 } },
  hunter: { ...EASY, name: 'Hunter', about: 'Your pointer is prey. Creeps up low and slow, wiggles, pounces and holds on.',
    touch: { greet: { stay: 5, play: 3.5, back: 1.2 }, belly: { trap: 7, swat: 2, show: 1 }, tail: { limit: 2, then: { swat: 4, chasetail: 2, turn: 1 } }, hearts: 1.5, linger: [3, 6], poses: { head: { lean: 1.8, chinrest: 1.8, nuzzle: 1.2, sploot: 1.4, hug: 1.4, flop: 1.2 }, chin: { chinup: 3.4, sploot: 1.8, chinrest: 1, flop: 1, lean: 1 }, back: { sploot: 4, elevator: 2, loaf: 2, flop: 1.2, chinup: 0.8 }, belly: { hug: 5, pawup: 1.6, oneleg: 0.8, flop: 1.4, longbelly: 0.5 } }, enough: { kick: 3, swat: 2, hop: 2 }, pat: { hug: 3, swat: 1, nod: 1 } },
    keep: 3.0, game: { itch: 0.6, rest: [8, 18], eager: 0.5, tries: 3, aim: [0.5, 1.2], pace: 0.85, gentle: 0, holds: 0.9, hold: [0.9, 1.9], both: 1, hop: 0.15, after: ['alert', 'groom', 'sit'] },
    light: 1.2, page: 'bat', typed: 'look', start: 1.5, delay: [0.3, 1.4], wait: [0.2, 0.4], stamina: [40, 60], speed: 1.05, stalk: 0.92, nudge: 0.8,
    click: { swat: 4, pounce: 2, tap: 2, kick: 1.4 }, shake: ['pounce'], pet: { after: 1.2, limit: [4, 9] }, doze: [60, 115], sleeps: [150, 300], woken: { stretch: 2, shakeoff: 1 }, up: 'alert', idle: [5, 10],
    bag: { sit: 2, alert: 3, look: 2.6, tilt: 1.2, catch: 3.5, kick: 1.2, groom: 1.8, stretch: 1, arch: 0.6, sidewash: 0.8 }, style: { tempo: 0.93, low: 0.07, head: 0.10, tail: -0.35, lift: 0.85, bounce: 0.8, heed: 1.1, fidget: 1.2 } },
};

/** How heavy a cat is for its kind, from -1 (small and slight) to 1 (big and round). */
const heft = (shape = {}, size = 210) => clamp(2.2 * ((shape.chub ?? 1) - 1) + 1.75 * Math.log2(size / 210), -1, 1);
/** Its natural energy, from -1 (calm) to 1 (lively): light, long-legged cats have more of it. */
const natural = (shape = {}, size = 210) => clamp(-heft(shape, size) + 0.35 * ((shape.legs ?? 1) - 1), -1, 1);
const LIVELY = ['zoom', 'chasetail', 'playbow', 'popcorn', 'kick', 'catch', 'arch', 'beg'], RESTFUL = ['loaf', 'flop', 'sploot', 'chinrest', 'airknead', 'yawn', 'nod', 'belly', 'sit'];
/** The same personality in a different body. Weight changes how it moves, energy how often it bothers. */
function temper(P, h = 0, e = 0) {
  if (!h && !e) return { ...P, spring: 1, thump: 1 }; const x = Math.exp, all = (a, k) => a.map(v => v * k), G = P.game, S = { ...STYLE, ...P.style }, up = Math.max(h, 0), bag = {};
  for (const [n, w] of Object.entries(P.bag)) bag[n] = w * (LIVELY.includes(n) ? x(1.1 * e) * (['zoom', 'popcorn'].includes(n) ? 1 - 0.5 * up : 1) : RESTFUL.includes(n) ? x(-0.9 * e) : 1);
  return { ...P, bag, spring: 1 - 0.35 * h, thump: 1 + 0.5 * h, start: P.start * x(-0.35 * e), delay: all(P.delay, x(-0.6 * e)), wait: all(P.wait, 1 + 0.35 * h), stamina: all(P.stamina, x(1.5 * Math.min(e, 0) + 0.5 * Math.max(e, 0))), breather: all(P.breather, x(-0.7 * e)),
    tired: e < -0.3 && !P.tired.includes('pant') ? [...P.tired, 'pant', 'pant'] : P.tired, speed: P.speed * (1 - 0.22 * h) * (1 + 0.1 * e), stalk: Math.min(1, P.stalk * x(0.4 * e)), nudge: Math.min(1, P.nudge * x(0.6 * e)), scroll: Math.min(1, P.scroll * x(0.4 * e)), type: Math.min(1, P.type * x(0.4 * e)),
    doze: all(P.doze, x(0.6 * e)), sleeps: all(P.sleeps, x(-0.4 * e)), idle: all(P.idle, x(-0.45 * e)), game: { ...G, itch: G.itch * x(0.8 * e), rest: all(G.rest, x(-0.7 * e)), eager: Math.min(0.9, G.eager * x(0.5 * e)), tries: Math.max(1, Math.round(G.tries * x(0.4 * e))), pace: G.pace * (1 - 0.2 * h) * (1 + 0.1 * e), hop: clamp(G.hop * (1 - 0.7 * h)) },
    style: { ...S, tempo: S.tempo * (1 - 0.13 * h), lift: S.lift * (1 - 0.28 * h), bounce: S.bounce * (1 - 0.4 * h), sway: S.sway * (1 + 0.55 * up) } };
}
