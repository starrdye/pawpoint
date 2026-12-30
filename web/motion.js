// Brings the skeleton to life. Every movement is calculated from the joints, not from stored frames,
// so the same motion works for every cat and in every direction.
'use strict';
const M3 = {
  mul: (a, b) => { const [p, q, r, s, t, u, v, w, x] = a, [A, B, C, D, E, F, G, H, I] = b; return [p * A + q * D + r * G, p * B + q * E + r * H, p * C + q * F + r * I, s * A + t * D + u * G, s * B + t * E + u * H, s * C + t * F + u * I, v * A + w * D + x * G, v * B + w * E + x * H, v * C + w * F + x * I]; },
  vec: (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]],
  /** The same turn undone */
  turn: (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]],
  // pitch + = nose down, yaw + = towards the cat's left, roll + = tilts to its right
  euler: (p, y = 0, r = 0) => {
    const cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(y), sy = Math.sin(y), cr = Math.cos(r), sr = Math.sin(r);
    return [cy * cr + sy * (sp * sr), sy * (sp * cr) - cy * sr, sy * cp, cp * sr, cp * cr, -sp, cy * (sp * sr) - sy * cr, sy * sr + cy * (sp * cr), cy * cp];      // yaw × pitch × roll, multiplied out
  },
  arc: (a, b) => {
    const v = V.cross(a, b), c = V.dot(a, b), k = 1 / Math.max(1 + c, 1e-3), [x, y, z] = v;
    return [c + x * x * k, x * y * k - z, x * z * k + y, x * y * k + z, c + y * y * k, y * z * k - x, x * z * k - y, y * z * k + x, c + z * z * k];
  },
};

// A pose is a flat set of numbers, which makes blending between any two poses simple.
// h = hips, s = spine, c = chest, n = neck, q = head, a/b = front paws, c./d. = hind paws, t = tail.
// lie = roll of the whole body, up = lift off the floor, mouth = how far it is open.
const STAND = {
  hx: 0, hy: 0, hz: 0, hp: 0, hr: 0, sp: 0, sy: 0, cp: 0, cy: 0, np: 0, ny: 0, qp: 0, qy: 0, qr: 0,
  ax: 0.19, ay: 0.07, az: 0.56, ap: 0, bx: -0.19, by: 0.07, bz: 0.56, bp: 0,
  cx: 0.21, cY: 0.07, cz: -0.54, cP: 0, dx: -0.21, dy: 0.07, dz: -0.54, dp: 0,
  tp: 0.35, tc: 0.10, ty: 0, tw: 0, eye: 0.9, ear: 0, smile: 0, pupil: 0.36, lie: 0, up: 0, mouth: 0, lick: 0, soft: 0.25,      // soft = kind, sleepy eyelids; below zero = a frown
};
const SIT = { hy: -0.47, hz: 0.10, hp: -0.66, sp: 0.02, cp: 0.10, np: -0.42, az: 0.44, bz: 0.44, ax: 0.13, bx: -0.13,
  cx: 0.31, cz: 0.12, cP: -0.62, dx: -0.31, dz: 0.12, dp: -0.62, tp: -0.95, tc: 0.12, ty: 0.75, tw: 0.30 };
const LOAF = { hy: -0.50, hz: 0.02, hp: 0.02, sp: -0.05, cp: -0.02, np: -0.12, ax: 0.15, bx: -0.15, az: 0.62, bz: 0.62, ay: 0.09, by: 0.09, ap: -0.35, bp: -0.35,
  cx: 0.33, cz: -0.12, cP: -0.62, dx: -0.33, dz: -0.12, dp: -0.62, tp: -1.0, tc: 0.12, ty: 0.85, tw: 0.34 };
const SLEEP = { ...LOAF, hy: -0.54, hp: 0.04, cp: 0.10, sy: 0.55, cy: 0.50, ny: 1.35, np: 1.45, qp: 0.42, qy: 1.75, qr: -0.30, hr: 0.10, ax: 0.42, az: 0.40, bx: 0.10, bz: 0.55, eye: 0, ear: 0.3, tw: 0.36, ty: 1.0, smile: 0.4 };
const CROUCH = { hy: -0.24, hp: 0.18, sp: 0.02, cp: -0.02, np: 0.15, az: 0.66, bz: 0.60, cz: -0.30, dz: -0.36, hz: -0.06, tp: 0.0, tc: 0.02, pupil: 0.66, ear: -0.2 };
const LEAP = { hy: 0.02, hp: -0.34, sp: 0.05, cp: 0.12, np: -0.05, az: 1.08, ay: 0.72, bz: 1.02, by: 0.66, ap: -0.5, bp: -0.5, cz: -0.92, cY: 0.02, dz: -0.86, dy: 0.02, cP: 0.7, dp: 0.7, tp: 0.15, tc: 0.05, pupil: 0.66 };
const BOW = { hy: 0.03, hp: 0.36, sp: 0.18, cp: 0.05, np: -0.25, qp: -0.35, az: 0.98, bz: 0.98, ap: -0.2, bp: -0.2, hz: -0.12, cz: -0.62, dz: -0.62, tp: 1.15, tc: 0.07, eye: 0, ear: 0.5, smile: 1 };
// Stretched out like a log with the head in line, so rolling over looks natural
const BALL = { hy: -0.50, hz: 0, hp: 0, sp: 0.04, cp: 0.12, np: 0.72, qp: 0.60, ax: 0.15, bx: -0.15, ay: -0.14, by: -0.18, az: 0.78, bz: 0.66, ap: 1.0, bp: 1.0, cx: 0.19, dx: -0.19, cY: -0.16, dy: -0.12, cz: -0.66, dz: -0.78, cP: 0.5, dp: 0.5, tp: -0.10, tc: 0.02, eye: 0, ear: 0.5, smile: 1 };
const BACK = { ...BALL, lie: 2.7, hy: -0.50, np: 1.0, qp: 0.75, qr: 0.2, ax: 0.15, bx: -0.15, ay: 0.02, by: 0.05, az: 0.44, bz: 0.52, ap: 1.3, bp: 1.0, cx: 0.26, dx: -0.26, cY: 0.02, dy: 0.05, cz: -0.42, dz: -0.34, cP: 0.6, dp: 0.4, up: 0.05, eye: 0, smile: 1, tp: 0.05, ty: 0.3, tw: 0.1 };

// Lying on its side with the belly towards the viewer, head up
const SIDE = { hy: -0.52, hz: 0, hp: 0, sp: 0.02, cp: 0, np: 0.10, qp: 0.10, qr: 0.95, ny: -0.1, lie: -1.28, up: -0.03, ax: 0.10, bx: -0.12, ay: -0.10, by: -0.02, az: 0.74, bz: 0.62, ap: 0.5, bp: 0.4, cx: 0.17, dx: -0.17, cY: -0.12, dy: -0.04, cz: -0.62, dz: -0.44, cP: 0.7, dp: 0.5, tp: -0.05, tc: 0.02, ty: 0.25, tw: 0.10, eye: 0.7 };
// On its back, belly to the viewer: front paws folded in the air, hind legs open. Below zero a paw is clear of the belly, so each leg reads as one leg.
const SUPINE = { ...BACK, lie: -2.75, qr: -0.2, ty: -0.3, tw: -0.1, hp: -0.18, cp: 0.2, ax: 0.17, bx: -0.17, ay: -0.42, by: -0.36, az: 0.28, bz: 0.34, ap: 2.2, bp: 2.0, cx: 0.42, dx: -0.42, cY: -0.32, dy: -0.28, cz: -0.66, dz: -0.60, cP: 0.3, dp: 0.1 };
const LONG = { ...SUPINE, hp: -0.04, cp: 0.06, ax: 0.24, bx: -0.28, ay: -0.26, by: -0.20, az: 0.92, bz: 0.86, ap: 0.5, bp: 0.4, cx: 0.34, dx: -0.36, cY: -0.12, dy: -0.08, cz: -1.06, dz: -1.0, cP: 1.5, dp: 1.4 };
const HUG = { ...SIDE, lie: -1.62, qr: 0.30, np: 0.62, qp: 0.34, ax: 0.12, bx: -0.08, ay: -0.24, by: -0.16, az: 0.86, bz: 0.80, ap: 0.9, bp: 0.9, cx: 0.2, dx: -0.2, cY: -0.24, dy: -0.16, cz: -0.42, dz: -0.30, cP: 0.3, dp: 0.2, eye: 0, smile: 1 };
// Fast asleep and pulled along: held by the scruff, or by the hips with the front end trailing. Everything that is not held hangs or slides.
const LIMP = { hy: -0.53, hz: 0, hp: -0.20, sp: -0.10, cp: -0.12, np: 0.80, qp: 0.90, qr: 0.30, ny: 0.60, lie: -1.18, ax: 0.13, bx: -0.12, ay: -0.06, by: 0.00, az: 0.34, bz: 0.22, ap: 1.5, bp: 1.4, cx: 0.17, dx: -0.17, cY: -0.08, dy: -0.02, cz: -1.02, dz: -0.90, cP: 1.5, dp: 1.4, tp: -0.10, tc: 0.02, ty: 0.60, tw: 0.04, eye: 0, smile: 0.5, ear: 0.45 };
const LIMPBACK = { ...LIMP, hy: -0.40, hp: 0.24, sp: 0.08, cp: 0.04, ny: 0.12, az: 0.70, bz: 0.56, ay: -0.10, by: -0.04, ap: 0.5, bp: 0.4, cz: -0.62, dz: -0.50, cP: 0.9, dp: 0.8 };
const SPLOOT = { hy: -0.55, hz: 0.02, hp: -0.02, sp: 0, cp: 0.02, np: 0.12, qp: -0.02, ax: 0.20, bx: -0.20, az: 0.74, bz: 0.70, cx: 0.27, dx: -0.27, cY: 0.06, dy: 0.06, cz: -1.14, dz: -1.10, cP: 2.35, dp: 2.35, tp: -0.75, tc: 0.03, ty: 0.2, tw: 0.08, eye: 0.65 };
const ARCH = { hy: 0.10, hz: 0.10, hp: -0.62, sp: 0.88, cp: 0.62, np: -0.46, qp: -0.10, az: 0.36, bz: 0.30, cz: -0.34, dz: -0.28, tp: 1.35, tc: 0.03, ear: 0.9, pupil: 0.75, eye: 1.05 };
const PLAYBOW = { hy: 0.02, hp: 0.34, sp: 0.16, cp: 0.06, np: -0.30, qp: -0.30, az: 0.94, bz: 0.90, hz: -0.10, cz: -0.60, dz: -0.56, tp: 1.0, tc: 0.05, eye: 1.0, ear: -0.3, pupil: 0.66 };
const BEG = { hy: -0.40, hz: -0.02, hp: -1.16, sp: 0.04, cp: 0.14, np: 0.10, qp: 0.02, ax: 0.13, bx: -0.13, ay: 0.98, by: 0.94, az: 0.42, bz: 0.42, ap: 1.0, bp: 1.0, cx: 0.27, dx: -0.27, cz: -0.02, dz: -0.02, cP: -0.2, dp: -0.2, tp: -0.7, tc: 0.10, ty: 0.3, tw: 0.12, eye: 1, pupil: 0.62, ear: -0.2 };
const STALK = { hy: -0.30, hp: 0.06, sp: 0.0, cp: -0.02, np: 0.52, qp: -0.40, tp: -0.62, tc: 0.03, pupil: 0.66, ear: -0.3 };
const HIDE = { ...LOAF, hy: -0.54, hz: -0.06, np: 0.44, qp: 0.06, ax: 0.15, bx: -0.15, ay: 0.09, by: 0.09, az: 0.74, bz: 0.74, eye: 0, ear: 1.3, tp: -1.0, ty: 1.15, tw: 0.36 };      // makes itself as small and flat as it can

// Sitting at a little keyboard, paws on the keys
const TYPE = { ...SIT, hx: 0, hr: 0, sy: 0, hp: -0.72, cp: 0.17, np: -0.26, qp: 0.13, ax: 0.19, bx: -0.19, ay: 0.19, by: 0.19, az: 0.66, bz: 0.66, ap: 0.05, bp: 0.05, pupil: 0.46, ear: -0.12 };

/** Glides through a list of [time, pose] keys with soft starts and stops. */
function keys(t, list) {
  let i = 0; while (i < list.length - 1 && t >= list[i + 1][0]) i++;
  const a = list[i], b = list[Math.min(i + 1, list.length - 1)], k = b === a ? 0 : smooth(a[0], b[0], t), wink = smooth(0.38, 0.62, k), o = {};
  for (const n of new Set([...Object.keys(a[1]), ...Object.keys(b[1])])) { const u = a[1][n] ?? STAND[n], v = b[1][n] ?? STAND[n]; o[n] = u + (v - u) * (n === 'eye' ? wink : k); }
  return o;
}
/** Part of the way from one pose to another. */
function mixed(a, b, k) { if (k <= 0) return { ...a }; if (k >= 1) return { ...b }; const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { const u = a[n] ?? STAND[n]; o[n] = u + ((b[n] ?? STAND[n]) - u) * (n === 'eye' ? smooth(0.38, 0.62, k) : k); } return o; }
/** A limp body lies on whichever side it is seen from, and rolls across its front as it is swung round. side = -1 to 1. */
function towed(pose, side) { const o = { ...STAND, ...pose }; mirror(o); o.ty = -o.ty; o.tw = -o.tw; const p = mixed(o, { ...STAND, ...pose }, (side + 1) / 2); p.eye = 0; return p; }
/** Rolls over onto its back in one go: down on its side, the head leads, the body follows and settles a little past the middle. */
function over(t, back, start) {
  if (t > 2) return back; const p = mixed(mixed(start, { ...SIDE, eye: 0, smile: 1 }, start === SIDE ? 1 : smooth(0, 0.7, t)), back, smooth(0.10, 1.25, t)), lead = smooth(0.0, 1.12, t);
  p.qr = SIDE.qr + (back.qr - SIDE.qr) * lead; p.lie -= 0.13 * Math.sin(Math.PI * smooth(0.95, 1.9, t)); return p;
}
// No cat sits the same way twice: upright, square on, slouched, or on one hip with a hind leg out
const SITS = [{}, { hp: -0.72, np: -0.50, ty: -0.70, tw: -0.28 }, { hy: -0.50, hp: -0.44, cp: 0.16, np: -0.22, az: 0.56, bz: 0.50, eye: 0.62 }, { hr: 0.24, hx: -0.06, cx: 0.46, cz: 0.30, cP: -0.2, dx: -0.12, dz: 0.02, sy: -0.08, qr: -0.08, ty: -0.60 }], SEATS = [0, 0.10, 0.95, 0.30];
const S1 = { ...SIT }, wave = (t, r, a) => Math.sin(t * r) * a;

// Each action: how long it lasts, how briskly the joints follow (snap), and its pose at any moment.
const ACTIONS = {
  stand: { snap: 11, at: t => ({ hr: wave(t, 0.9, 0.02), hx: wave(t, 0.9, 0.012) }) },
  sit: { snap: 9, at: (t, k = 0) => { const s = { ...SIT, ...SITS[k] }; s.qr = (s.qr || 0) + wave(t, 0.6, 0.05); return s; } },
  loaf: { snap: 6.5, at: t => ({ ...LOAF, eye: 0.55 + wave(t, 0.7, 0.3) }) },
  sleep: { snap: 4.2, at: t => { const d = smooth(9, 9.6, t % 16) * smooth(12.5, 11.8, t % 16); return { ...SLEEP, ax: 0.42 + wave(t, 17, 0.035 * d), az: 0.40 + wave(t, 21, 0.05 * d), ear: 0.3 + Math.max(0, wave(t, 13, 0.5 * d)), qr: -0.30 + wave(t, 19, 0.02 * d) }; } },      // now and then it dreams
  happy: { snap: 8, at: t => ({ ...SIT, eye: 0, smile: 1, np: -0.5, qp: -0.18 + wave(t, 3.1, 0.07), qr: wave(t, 2.4, 0.24), qy: wave(t, 2.4, 0.2), cp: 0.1 + wave(t, 3.1, 0.03), ear: 0.25 }) },
  alert: { len: 2.2, snap: 14, at: t => ({ ...SIT, np: -0.55, ear: -0.35, pupil: 0.6 }) },
  look: { len: 3.4, snap: 9, either: 1, at: t => keys(t, [[0, S1], [0.35, { ...S1, qy: 0.75, qp: -0.1 }], [1.1, { ...S1, qy: 0.75, qp: -0.1 }], [1.6, { ...S1, qy: -0.75, qr: 0.1 }], [2.3, { ...S1, qy: -0.75, qr: 0.1 }], [2.7, { ...S1, qr: -0.36, ear: -0.3, pupil: 0.55 }], [3.4, S1]]) },
  groom: { len: 6.2, snap: 15, side: -1, at: t => {
    const base = { ...SIT, eye: 0, cp: 0.14, np: -0.14 };
    if (t < 2.3 || t > 4.6 && t < 5.6) return { ...base, ax: 0.05, ay: 1.02 + wave(t, 9, 0.03), az: 1.14, ap: -0.2, qp: 0.28 + wave(t, 9, -0.10), mouth: 0.25, lick: Math.max(0, 0.5 + wave(t, 9, 0.6)) };
    if (t >= 5.6) return S1;
    const w = (1 - Math.cos((t - 2.3) * Math.PI * 2 / 1.15)) / 2;      // wipes from behind the ear down over the cheek
    return { ...base, ax: 0.30 + w * 0.28, ay: 1.10 + w * 0.36, az: 1.26 - w * 0.24, ap: -0.5 - w * 0.5, qp: 0.24, qr: -0.06 - w * 0.26, qy: 0.08, ear: w * 0.5 };
  } },
  scratch: { len: 3.0, snap: 30, at: t => { const k = smooth(0.35, 0.6, t) * smooth(2.4, 2.2, t); return t > 2.45 ? S1 : { ...SIT, hp: -0.56, hr: -0.06, sy: -0.10, cy: -0.10, cp: 0.22, np: 0.10, ny: -0.16, dx: -0.78, dy: 1.16 + wave(t, 31, 0.15 * k), dz: 0.52 + wave(t, 31, 0.12 * k), dp: -1.5 + wave(t, 31, 0.3 * k), qr: 0.40 + wave(t, 31, 0.05 * k), qy: 0.10, qp: 0.12, eye: 0, smile: 0.7, ear: 0.3 }; } },
  yawn: { len: 2.3, snap: 10, at: t => keys(t, [[0, S1], [0.7, { ...S1, qp: -0.42, np: -0.5, mouth: 1, eye: 0, ear: 0.7 }], [1.35, { ...S1, qp: -0.46, np: -0.5, mouth: 1.1, eye: 0, ear: 0.8 }], [1.8, { ...S1, eye: 0.1, smile: 1 }], [2.3, S1]]) },
  meow: { len: 1.1, snap: 16, at: t => keys(t, [[0, S1], [0.18, { ...S1, qp: -0.3, np: -0.55, mouth: 0.8, ear: -0.1 }], [0.6, { ...S1, qp: -0.34, np: -0.58, mouth: 0.65, ear: -0.1 }], [0.85, S1], [1.1, S1]]) },
  sneeze: { len: 1.5, snap: 20, at: t => keys(t, [[0, S1], [0.35, { ...S1, qp: -0.35, eye: 0.3, mouth: 0.3 }], [0.7, { ...S1, qp: -0.5, np: -0.6, eye: 0, mouth: 0.6 }], [0.80, { ...S1, qp: 0.55, np: 0.0, cp: 0.24, eye: 0, ear: 0.8 }], [1.0, { ...S1, qr: 0.2, eye: 0 }], [1.15, { ...S1, qr: -0.2, eye: 0 }], [1.5, S1]]) },
  stretch: { len: 3.9, snap: 7.5, at: t => keys(t, [[0, {}], [0.7, BOW], [1.7, { ...BOW, hy: 0.06, tp: 1.3, az: 1.04, bz: 1.04 }], [2.4, { hz: 0.22, hp: -0.10, sp: -0.10, np: -0.5, qp: -0.2, az: 0.62, bz: 0.62, cz: -0.98, cP: 0.9, cY: 0.05, dz: -0.40, eye: 0, tp: 0.8 }], [3.1, { hz: 0.22, hp: -0.10, sp: -0.10, np: -0.5, qp: -0.2, az: 0.62, bz: 0.62, cz: -1.02, cP: 1.0, cY: 0.07, dz: -0.40, eye: 0, tp: 0.9 }], [3.9, {}]]) },
  belly: { len: 6.2, snap: 8, at: t => { if (t > 4.7) return mixed(mixed(SUPINE, SIDE, smooth(4.7, 5.5, t)), LOAF, smooth(5.2, 6.1, t)); const on = smooth(1.3, 2.1, t), p = keys(t, [[2.4, SUPINE], [3.0, LONG], [3.8, LONG], [4.4, SUPINE]]); p.lie -= wave(t, 3.4, 0.20 * on); p.qr -= wave(t, 3.4, 0.18 * on); return over(t, p, LOAF); } },
  bellyrub: { snap: 8, at: t => over(t, { ...SUPINE, lie: -2.75 - wave(t, 1.9, 0.10), qr: -0.25 - wave(t, 1.9, 0.10), ay: -0.42 + wave(t, 2.6, 0.04), by: -0.36 - wave(t, 2.6, 0.04), ty: -0.3 + wave(t, 1.6, 0.25) }, SIDE) },      // on its back for as long as you rub its belly
  // --- Under your hand: contented poses, held for as long as the stroking lasts ---
  longbelly: { snap: 6, at: t => ({ ...LONG, lie: -2.72 - wave(t, 1.3, 0.12), qr: -0.22 - wave(t, 1.3, 0.12), az: 0.92 + wave(t, 1.7, 0.05), bz: 0.86 - wave(t, 1.7, 0.05), cz: -1.06 - wave(t, 1.5, 0.05), ap: 0.5 + wave(t, 1.7, 0.2), ty: -0.3 + wave(t, 1.3, 0.2) }) },
  pawup: { snap: 7, at: t => ({ ...SUPINE, lie: -2.62, qr: -0.10 - wave(t, 1.5, 0.08), ay: -0.52 - wave(t, 3.0, 0.05), az: 0.50 + wave(t, 3.0, 0.10), ap: 0.8 + wave(t, 3.0, 0.3), by: -0.24, bz: 0.34, bp: 2.2, dy: -0.12, dz: -0.82, dp: 0.9, ty: -0.2 + wave(t, 2.2, 0.3) }) },
  bashful: { snap: 7, at: t => { const h = smooth(3.0, 3.4, t % 5) * smooth(4.8, 4.4, t % 5); return { ...SUPINE, lie: -2.6 - wave(t, 1.2, 0.06), np: 1.30, qp: 1.12 - h * 0.14, ax: 0.17 + h * 0.05, bx: -0.17 - h * 0.05, ay: -0.20 - h * 0.16, by: -0.18 - h * 0.16, az: 1.14 - h * 0.24, bz: 1.10 - h * 0.24, ap: 1.0, bp: 1.0, eye: h * 0.85 }; } },      // paws over its face, with a peep now and then
  oneleg: { snap: 6, at: t => { const f = smooth(3.6, 3.9, t % 4.6) * smooth(4.5, 4.2, t % 4.6); return { ...SUPINE, lie: -2.55 - wave(t, 1.1, 0.06), qr: -0.18 - wave(t, 1.1, 0.08), ax: 0.16, ay: -0.40 + wave(t, 1.9, 0.03), bx: -0.30, by: -0.16, bz: 0.96 + wave(t, 1.4, 0.03), bp: 0.5, cx: 0.52 + wave(t, 1.2, 0.05), cY: -0.58, cz: -0.44 + wave(t, 1.2, 0.06), cP: -0.4 + f * 0.7, dx: -0.26, dy: -0.08, dz: -1.10, dp: 1.5, ty: -0.25 + wave(t, 1.5, 0.25) }; } },      // one hind leg straight up in the air, as if it had forgotten about it
  hug: { snap: 8, at: t => { const l = smooth(0.8, 1.2, t % 4.2) * smooth(3.4, 3.0, t % 4.2); return { ...HUG, qp: 0.34 + wave(t, 7, 0.07 * l), mouth: l * (0.18 + wave(t, 7, 0.14)), az: 0.86 + wave(t, 1.4, 0.03), cY: -0.24 + wave(t, 1.8, 0.04), ty: 0.25 + wave(t, 1.6, 0.3) }; } },      // holds on to your hand and licks it
  airknead: { snap: 14, at: t => { const a = smooth(-0.5, 0.8, wave(t, 3.4, 1)), b = smooth(-0.5, 0.8, wave(t, 3.4, -1)); return { ...SIDE, lie: -1.5, np: 0.60, qp: 0.26, qr: 0.24, ay: -0.12 - a * 0.30, by: -0.06 - b * 0.30, az: 0.52 + a * 0.38, bz: 0.48 + b * 0.38, ap: 1.6 - a * 1.9, bp: 1.6 - b * 1.9, cY: -0.22, dy: -0.14, cz: -0.84, dz: -0.66, eye: 0, smile: 1, ty: 0.2 + wave(t, 1.3, 0.2) }; } },
  chinrest: { snap: 6, at: t => ({ ...LOAF, np: 0.42, qp: -0.30, ax: 0.20, bx: -0.20, az: 0.84, bz: 0.80, ay: 0.07, by: 0.07, ap: 0, bp: 0, eye: 0.8 * smooth(4.2, 4.4, t % 7.5) * smooth(6.6, 6.4, t % 7.5), soft: 0.4, smile: 0.8, qr: wave(t, 0.6, 0.05) }) },
  nuzzle: { snap: 8, at: t => { const u = Math.max(0, wave(t, 2.1, 1)); return { hy: 0.03, hz: 0.04 + u * 0.07, hp: -0.08 - u * 0.04, sp: 0.04, cp: 0.02, np: -0.30 - u * 0.08, qp: -0.12 - u * 0.08, qr: -0.10 - wave(t, 1.05, 0.22), az: 0.60, bz: 0.52, ap: u * 0.3, bp: u * 0.3, tp: 1.05, tc: 0.04, ty: wave(t, 20, 0.03), eye: 0, smile: 1 }; } },      // pushes its head up into your hand
  lean: { snap: 7, either: 1, at: t => { const u = 0.8 + wave(t, 1.3, 0.2); return { ...SIT, hr: 0.18 * u, sy: 0.12 * u, cy: -0.10 * u, ny: -0.20 * u, qr: -0.46 * u, hx: 0.07 * u, cx: 0.40, eye: 0, smile: 1, tp: -0.95 }; } },      // sits with its weight against you
  rise: { len: 3.4, snap: 8, at: t => { const u = smooth(0.1, 0.8, t) * smooth(3.2, 2.7, t); return { ...SIT, hp: -0.66 - 0.36 * u, np: -0.42 + 0.08 * u, qp: -0.20 * u, ay: 0.07 + 0.43 * u + wave(t, 4, 0.03 * u), by: 0.07 + 0.33 * u - wave(t, 4, 0.03 * u), ap: 1.5 * u, bp: 1.5 * u, qr: wave(t, 2, 0.12 * u), eye: 0, smile: 1 }; } },      // lifts its front paws off the floor to meet your hand
  reachup: { len: 3.4, snap: 8, at: t => { const u = smooth(0.1, 0.9, t) * smooth(3.2, 2.6, t); return mixed(SIT, { hy: -0.12, hz: -0.10, hp: -1.22, sp: 0.02, cp: 0.06, np: 0.34, qp: -0.34, qr: wave(t, 2, 0.10), ax: 0.13, bx: -0.13, ay: 1.24 + wave(t, 4, 0.05), by: 1.16 - wave(t, 4, 0.05), az: 0.62, bz: 0.58, ap: 0.7, bp: 0.7, cx: 0.24, dx: -0.24, cz: -0.16, dz: -0.10, tp: -0.55, tc: 0.10, ty: 0.3, tw: 0.12, eye: 0, smile: 1 }, u); } },      // up on its hind legs, both paws to your hand
  chinup: { snap: 7, either: 1, at: t => { const u = smooth(0.6, 1.4, t % 6) * smooth(5, 4.2, t % 6); return { ...SIT, hp: -0.74, np: -0.66, qp: -0.34 + wave(t, 1.6, 0.04), qr: wave(t, 0.9, 0.12), ay: 0.07 + 0.17 * u, az: 0.44 + 0.06 * u, ap: 1.1 * u, eye: 0, smile: 1 }; } },
  elevator: { snap: 8, at: t => { const u = 0.85 + wave(t, 1.7, 0.15); return { hy: 0.06, hz: 0.02, hp: 0.32 * u, sp: 0.06, cp: -0.08, np: -0.12, qp: -0.22 * u, az: 0.70, bz: 0.64, cz: -0.56, dz: -0.50, cY: 0.07 + Math.max(0, wave(t, 5, 0.09)), dy: 0.07 + Math.max(0, wave(t, 5, -0.09)), tp: 1.22, tc: 0.05, ty: wave(t, 18, 0.03), eye: 0, smile: 1 }; } },      // bottom up, treading on the spot
  weave: { len: 3.6, snap: 9, gait: 1.15, spin: t => -Math.PI * 2 * smooth(0.15, 3.3, t), at: t => ({ sy: -0.16, cy: -0.18, ny: -0.10, qr: -0.26 - wave(t, 2.4, 0.12), qy: -0.14, np: -0.10, tp: 1.0, tc: 0.05, eye: 0, smile: 1 }) },      // once round, rubbing along your hand
  chasetail: { len: 2.7, snap: 10, either: 1, gait: 2.6, spin: t => -Math.PI * 4 * smooth(0.1, 2.4, t), at: () => ({ sy: -0.34, cy: -0.34, ny: -0.3, qy: -0.35, ty: 0.7, tw: 0.22, tp: 0.1, pupil: 0.6 }) },
  ready: { snap: 14, at: () => ({ hy: -0.17, hz: -0.07, hp: -0.04, sp: 0.06, np: 0.18, az: 0.60, bz: 0.52, cz: -0.44, dz: -0.40, ear: -0.3, pupil: 0.58, tp: 0.35 }) },
  crouch: { snap: 20, at: t => ({ ...CROUCH, hx: wave(t, 17, 0.085) * smooth(0.12, 0.35, t), hr: wave(t, 17, 0.11) * smooth(0.12, 0.35, t), ty: wave(t, 9, 0.4) }) },
  leap: { snap: 22, at: () => LEAP },
  land: { len: 0.5, snap: 18, at: t => keys(t, [[0, { ...CROUCH, hy: -0.30, az: 0.86, bz: 0.84 }], [0.16, { ...CROUCH, hy: -0.26, az: 0.80, bz: 0.78 }], [0.5, {}]]) },
  startle: { len: 0.9, snap: 24, at: t => keys(t, [[0, { hy: 0.10, sp: 0.35, hp: -0.1, cp: 0.2, up: 0.30, pupil: 0.75, eye: 1.05, ear: 0.5, tp: 1.3 }], [0.14, { hy: 0.12, sp: 0.35, up: 0.42, pupil: 0.75, eye: 1.05, ear: 0.5, tp: 1.4 }], [0.34, { hy: -0.12, pupil: 0.7, eye: 1.05, tp: 1.2 }], [0.9, {}]]) },
  dizzy: { len: 2.2, snap: 9, at: t => { const k = smooth(2.2, 1.2, t); return { ...SIT, qr: wave(t, 7, 0.34 * k), qp: Math.cos(t * 7) * 0.2 * k, hr: wave(t, 7, 0.08 * k), cy: wave(t, 3.5, 0.12 * k), eye: 1, pupil: 0.62 - 0.4 * k, mouth: 0.3 * k, ear: 0.6 }; } },
  tuck: { snap: 16, at: () => BALL },
  // --- Curious and playful ---
  tilt: { len: 2.9, snap: 11, either: 1, at: t => keys(t, [[0, S1], [0.3, { ...S1, qr: 0.44, np: -0.34, ear: -0.35, pupil: 0.6 }], [1.2, { ...S1, qr: 0.44, np: -0.34, ear: -0.35, pupil: 0.6 }], [1.55, { ...S1, qr: -0.40, np: -0.34, ear: -0.35, pupil: 0.6 }], [2.4, { ...S1, qr: -0.40, np: -0.34, ear: -0.35, pupil: 0.6 }], [2.9, S1]]) },
  swat: { len: 1.7, snap: 24, either: 1, at: t => { const h = Math.max(0, Math.sin(t * 15)), on = smooth(0, 0.12, t) * smooth(1.5, 1.3, t); return t > 1.5 ? S1 : { ...SIT, hp: -0.80, cy: -0.10 * on, ax: 0.08, ay: 0.07 + on * (0.86 - h * 0.30), az: 0.44 + on * (0.34 + h * 0.36), ap: on * (-0.7 + h * 0.9), qp: h * 0.10, ear: -0.1, pupil: 0.66 }; } },
  beg: { len: 3.2, snap: 9, at: t => t > 2.8 ? S1 : { ...BEG, ay: 0.98 + wave(t, 6, 0.05), by: 0.94 - wave(t, 6, 0.05), hr: wave(t, 2.2, 0.05), qr: wave(t, 1.9, 0.12) } },
  popcorn: { len: 1.5, snap: 20, at: t => { const h = Math.max(0, Math.sin(t * Math.PI / 0.42)) * (t < 1.26 ? 1 : 0); return { up: h * 0.36, hy: h * 0.05 - (1 - h) * 0.10, hp: wave(t, 7.5, 0.16), sy: wave(t, 7.5, 0.22), ay: 0.07 + h * 0.14, by: 0.07 + h * 0.14, cY: 0.07 + h * 0.10, dy: 0.07 + h * 0.10, cP: h * 0.6, dp: h * 0.6, tp: 0.9, eye: 1, pupil: 0.6, smile: 1, ear: h * 0.3 }; } },
  playbow: { len: 2.1, snap: 13, at: t => t > 1.8 ? {} : { ...PLAYBOW, hx: wave(t, 13, 0.05), hr: wave(t, 13, 0.07), ty: wave(t, 11, 0.45), qr: t > 0.9 ? 0.22 : -0.1 } },
  kick: { len: 3.4, snap: 17, at: t => t < 0.45 || t > 3 ? { ...SIDE } : { ...SIDE, lie: -2.1, qr: 0.1, np: 0.62, qp: 0.30, ax: 0.16, bx: -0.16, ay: -0.22, by: -0.18, az: 0.72, bz: 0.68, ap: 0.6, bp: 0.6, cx: 0.26, dx: -0.26, cY: -0.34 + wave(t, 22, 0.14), cz: -0.30 + wave(t, 22, 0.36), dy: -0.30 - wave(t, 22, 0.14), dz: -0.26 - wave(t, 22, 0.36), cP: -0.6, dp: -0.6, ear: 0.6, pupil: 0.72, eye: 0.95, tp: 0.15 + wave(t, 9, 0.15) } },
  // --- Lying about ---
  flop: { snap: 7, at: t => ({ ...SIDE, eye: 0.62 + wave(t, 0.6, 0.12), ty: 0.25 + Math.max(0, wave(t, 1.9, 1) - 0.6) * 1.1, ay: -0.10 + wave(t, 0.8, 0.02) }) },
  sploot: { snap: 6.5, at: t => ({ ...SPLOOT, eye: 0.6 + wave(t, 0.5, 0.15), cz: -1.14 + wave(t, 0.9, 0.02), qr: wave(t, 0.45, 0.06) }) },
  doze: { snap: 4.4, at: t => ({ ...LOAF, np: 0.20 + wave(t, 0.35, 0.05), qp: 0.16 + wave(t, 0.35, 0.05), eye: 0, smile: 0.4, ear: 0.25 }) },
  bask: { snap: 4.4, at: t => ({ ...LONG, lie: -2.72, qr: -0.22, eye: 0, smile: 0.5, ear: 0.3, ap: 0.7, bp: 0.6 }) },
  sprawl: { snap: 4.4, at: t => ({ ...SIDE, lie: -1.5, np: 0.62, qp: 0.28, qr: 0.22, ay: -0.20, by: -0.12, az: 0.86, bz: 0.76, cY: -0.22, dy: -0.12, cz: -0.80, dz: -0.62, eye: 0, smile: 0.5, ear: 0.3 }) },
  limp: { snap: 7, at: (t, kind, side = 1) => towed(LIMP, side) },
  limpback: { snap: 7, at: (t, kind, side = 1) => towed(LIMPBACK, side) },
  pant: { len: 3.6, snap: 9, at: t => ({ ...LOAF, np: -0.22 + wave(t, 15, 0.03), cp: -0.02 + wave(t, 15, 0.045), hy: -0.49 + wave(t, 15, 0.016), qp: -0.08, mouth: 0.66 + wave(t, 15, 0.16), eye: 0.62, ear: 0.35 }) },
  nod: { len: 5.4, snap: 8, at: t => keys(t, [[0, S1], [0.8, { ...S1, eye: 0.35 }], [2.3, { ...S1, eye: 0, np: 0.12, qp: 0.34 }], [2.45, { ...S1, eye: 0.95, np: -0.5, qp: -0.08, ear: -0.3 }], [2.9, { ...S1, eye: 0.7 }], [4.7, { ...S1, eye: 0, np: 0.16, qp: 0.40, qr: 0.16 }], [4.85, { ...S1, eye: 0.9, np: -0.5, ear: -0.2 }], [5.4, S1]]) },
  // --- Washing ---
  legwash: { len: 5.6, snap: 11, at: t => t > 5.1 ? S1 : { ...SIT, hy: -0.50, hp: -1.0, sp: 0.24, cp: 0.30, sy: -0.20, cy: -0.25, ny: -0.40, np: 0.10, qp: 0.48 + wave(t, 8, 0.11), qy: -0.45, qr: 0.25, dx: -0.62, dy: 0.96, dz: 0.50, dp: -1.3, eye: 0, mouth: 0.2, lick: Math.max(0, 0.5 + wave(t, 8, 0.6)), hr: 0.06 } },
  sidewash: { len: 4.6, snap: 10, at: t => t > 4.1 ? S1 : { ...SIT, hp: -0.60, sy: -0.45, cy: -0.50, ny: -0.85, np: 0.58 + wave(t, 7, 0.09), qp: 0.48 + wave(t, 7, 0.11), qy: -0.70, eye: 0, mouth: 0.2, lick: Math.max(0, 0.5 + wave(t, 7, 0.6)), ax: 0.16, bx: -0.16 } },
  shakeoff: { len: 1.25, snap: 26, at: t => { const k = smooth(0, 0.15, t) * smooth(1.15, 0.7, t); return { hy: -0.05 * k, hr: wave(t, 34, 0.22 * k), sy: wave(t - 0.02, 34, 0.22 * k), cp: 0.05, np: 0.12 * k, qr: wave(t - 0.04, 34, 0.80 * k), qp: 0.10 * k, ear: 0.5 * k, eye: 0.9 - 0.9 * k, tp: 0.6, ty: wave(t, 40, 0.5 * k) }; } },
  // --- Affection ---
  rub: { len: 3.4, snap: 9, at: t => t > 3 ? {} : { hz: 0.08 + wave(t, 2.6, 0.10), hy: 0.02, hp: -0.03, cp: 0.05, sy: -0.12, cy: -0.14 - wave(t, 2.6, 0.12), np: 0.02, qr: -0.40 - wave(t, 2.6, 0.18), qy: -0.16 - wave(t, 2.6, 0.24), eye: 0, smile: 1, tp: 0.95, tc: 0.05, ty: wave(t, 22, 0.05), ear: 0.2 } },
  biscuits: { len: 4.8, snap: 13, at: t => { const a = Math.max(0, wave(t, 5.4, 1)), b = Math.max(0, wave(t, 5.4, -1)); return t > 4.4 ? S1 : { ...SIT, np: -0.12, qp: 0.18, ay: 0.07 + a * 0.46, by: 0.07 + b * 0.46, az: 0.54 + a * 0.10, bz: 0.54 + b * 0.10, ap: a * 0.9, bp: b * 0.9, hr: (a - b) * 0.05, cy: (b - a) * 0.07, qr: (a - b) * 0.08, eye: 0, smile: 1 }; } },
  // --- Shy ---
  peek: { len: 3.6, snap: 10, at: t => keys(t, [[0, { ...CROUCH, np: 0.42, ear: 0.5, tp: -0.6 }], [0.8, { ...CROUCH, np: 0.42, ear: 0.5, tp: -0.6 }], [1.3, { ...CROUCH, tp: -0.6, np: -0.42, qr: 0.16, ear: -0.2, pupil: 0.74 }], [2.2, { ...CROUCH, tp: -0.6, np: -0.42, qr: 0.16, ear: -0.2, pupil: 0.74 }], [2.5, { ...CROUCH, tp: -0.6, np: 0.42, ear: 0.6 }], [3.6, { ...CROUCH, tp: -0.5, np: 0.05, ear: 0.2 }]]) },
  hide: { len: 4.4, snap: 14, at: t => { const s = smooth(0.4, 0.8, t) * smooth(3.4, 2.6, t), q = { hx: wave(t, 33, 0.022 * s), hr: wave(t, 29, 0.02 * s) }; return t > 1.9 && t < 2.9 || t > 3.6 && t < 4 ? { ...HIDE, ...q, np: 0.26, qp: -0.04, ear: 0.8, eye: 1.05, pupil: 0.82 } : t > 4 ? LOAF : { ...HIDE, ...q }; } },
  arch: { len: 1.9, snap: 17, at: t => { const h = Math.abs(Math.sin(t * 7.5)) * smooth(1.6, 1.2, t); return t > 1.6 ? {} : { ...ARCH, up: h * 0.10, hx: wave(t, 7.5, 0.05), ay: 0.07 + h * 0.05, by: 0.07 + h * 0.05 }; } },
  // --- Not amused ---
  huff: { len: 2.7, snap: 13, at: t => ({ ...SIT, np: -0.30, qp: 0.10, qr: -0.10, ear: 1.0, eye: 0.54, soft: -1.5, pupil: 0.24, tp: -0.8, ty: 0.55 + wave(t, 8.5, 0.55), cp: 0.10 + smooth(0.2, 0.5, t) * smooth(1.0, 0.6, t) * -0.10 }) },
  hiss: { len: 1.3, snap: 20, at: t => t > 1.05 ? { ...CROUCH } : { hy: -0.16, hz: -0.14, hp: -0.12, sp: 0.18, cp: 0.10, np: -0.10, qp: -0.10, az: 0.60, bz: 0.52, ear: 1.3, eye: 0.7, soft: -1.6, mouth: 0.9, pupil: 0.62, tp: 0.7, ty: wave(t, 14, 0.4) } },
  snub: { snap: 8, at: t => ({ ...SIT, np: -0.52, qp: -0.06, eye: 0.7, soft: -1, qy: 0.95 * smooth(2.6, 3.1, t % 6) * smooth(4.4, 4.0, t % 6), ty: 0.5 + wave(t, 1.4, 0.35) }) },
  // --- Hunting ---
  stalk: { snap: 9, at: t => ({ ...STALK, ty: wave(t, 3.2, 0.25) }) },
  // --- The catching game: creep up, lift a paw, swipe, hold. The paws themselves are aimed at the pointer by point() ---
  prowl: { snap: 9, at: t => ({ hy: -0.15, hp: 0.05, np: 0.26, qp: -0.20, tp: -0.45, tc: 0.03, ty: wave(t, 3.6, 0.3), pupil: 0.64, ear: -0.32 }) },
  aim: { snap: 11, at: t => ({ hy: -0.24, hz: -0.02, hp: -0.30, cp: 0.04, np: 0.02, qp: 0.02, az: 0.56, bz: 0.56, cz: -0.34, dz: -0.42, tp: -0.3, tc: 0.04, ty: wave(t, 6.5, 0.45), hr: wave(t, 17, 0.012), pupil: 0.72, ear: -0.35 }) },
  reach: { snap: 24, at: t => ({ hy: -0.17, hz: 0.24, hp: -0.20, cp: 0.05, np: -0.12, qp: 0.10, az: 0.80, bz: 0.80, cz: -0.62, dz: -0.54, tp: 0.15, ty: 0.2, pupil: 0.74, ear: -0.1 }) },
  pin: { snap: 13, at: t => ({ hy: -0.10, hz: 0.05, hp: 0.16, sp: 0.06, cp: 0.02, np: -0.40, qp: 0.32, az: 0.80, bz: 0.74, qr: wave(t, 3.1, 0.13), cz: -0.56, dz: -0.50, tp: 0.75, tc: 0.05, ty: wave(t, 8, 0.4), hx: wave(t, 8, 0.02), pupil: 0.72, smile: 0.5, ear: -0.05 }) },
};
// Which way the cat turns for an action (from the viewer, for a cat facing right), and how quickly
const VIEWS = { scratch: [1.15, 6], groom: [0.35, 6], sidewash: [1.2, 6], sleep: [-0.9, 2.6], sprawl: [1.0, 5], belly: [1.0, 6], bellyrub: [1.0, 6], longbelly: [1.45, 5], pawup: [0.78, 5], bashful: [1.35, 5], oneleg: [1.45, 5], biscuits: [0.15, 5], reachup: [0.85, 6], doze: [0.62, 4], bask: [1.45, 4], hug: [1.0, 6], airknead: [1.0, 6], elevator: [1.12, 3.5], nuzzle: [0.70, 4], flop: [1.0, 6], kick: [1.0, 7], sploot: [1.15, 6], stretch: [1.15, 9], playbow: [1.15, 9], arch: [1.25, 9], legwash: [1.1, 6], snub: [2.55, 4], rub: [1.0, 7], beg: [0.4, 7], happy: [0.55, 6] };
const POSES = ACTIONS;       // names used by the maker's movement buttons
const SWAP = [['ax', 'bx', -1], ['ay', 'by', 1], ['az', 'bz', 1], ['ap', 'bp', 1], ['cx', 'dx', -1], ['cY', 'dy', 1], ['cz', 'dz', 1], ['cP', 'dp', 1]], SIDED = ['hx', 'hr', 'sy', 'cy', 'ny', 'qy', 'qr', 'lie'];
/** Swaps left and right in place, so every action exists in two versions. */
function mirror(p) { for (const [a, b, s] of SWAP) { const v = p[a]; p[a] = p[b] * s; p[b] = v * s; } for (const k of SIDED) p[k] = -p[k]; }
// How a cat carries itself. Personalities change these.
const STYLE = { tempo: 1, lift: 1, bounce: 1, sway: 1, low: 0, head: 0, tail: 0, ear: 0, lid: 1, heed: 1, fidget: 1, soft: 0 };
// Seconds an action takes to flow out of the one before it. Reactions are quick, everything else is unhurried.
const SOFT = { startle: 0.06, leap: 0.07, land: 0.05, reach: 0.07, hiss: 0.12, swat: 0.18, meow: 0.25, crouch: 0.24, ready: 0.22, aim: 0.26, pin: 0.12, alert: 0.24, popcorn: 0.3, dizzy: 0.3, stand: 0.34, stalk: 0.34, prowl: 0.36, sleep: 1.5, sprawl: 1.3, doze: 1.3, bask: 1.5, limp: 0.5, limpback: 0.5, bellyrub: 0.6, belly: 0.6, sit: 0.5 };
// Head and ears are loose and settle late; hips and paws arrive first.
const LOOSE = {}; for (const q in STAND) LOOSE[q] = q === 'eye' ? [3.4, 1] : q === 'mouth' ? [1.7, 0.9] : q === 'ear' ? [1.5, 0.55] : q[0] === 'q' ? [1.05, 0.70] : q[0] === 'n' ? [0.95, 0.76] : q[0] === 'h' ? [1.06, 0.84] : [1, 0.86];
// The same small sum for every joint, 200 times a second: written out joint by joint, which runs several times faster than a loop over names.
const JOINTS = Object.keys(STAND), written = (args, line) => new Function(...args, JOINTS.map(line).join('\n'));
const copyPose = written(['to', 'a'], q => `to.${q} = a.${q};`), easePose = written(['to', 'a', 'k'], q => `to.${q} = a.${q} + (to.${q} - a.${q}) * k;`);
const spring = written(['want', 'now', 'vel', 'w', 'dt'], q => `{ const f = w * ${LOOSE[q][0]}; vel.${q} += ((want.${q} - now.${q}) * f * f - ${2 * LOOSE[q][1]} * f * vel.${q}) * dt; now.${q} += vel.${q} * dt; }`);
// How far a joint's movement shows on screen: an ear moves little, a paw a lot
// How much an action leaves the head free to follow the pointer; 1 unless listed
const GLANCE = { sleep: 0, sprawl: 0, groom: 0, belly: 0, bellyrub: 0, longbelly: 0, pawup: 0, bashful: 0, hug: 0, airknead: 0, chinrest: 0.25, nuzzle: 0.15, lean: 0.1, rise: 0.2, chinup: 0.1, elevator: 0.2, weave: 0, oneleg: 0, reachup: 0.2, doze: 0, bask: 0, scratch: 0, chasetail: 0, stretch: 0.15, happy: 0.25, yawn: 0.2, sneeze: 0.2, look: 0.1, dizzy: 0, kick: 0, hide: 0.2, shakeoff: 0, legwash: 0, sidewash: 0, rub: 0, nod: 0, biscuits: 0.15, popcorn: 0.5, huff: 0.5, flop: 0.7, sploot: 0.8, pant: 0.6, limp: 0, limpback: 0 };
const NAPS = ['sleep', 'sprawl', 'doze', 'bask'], TOWED = ['limp', 'limpback'], ASLEEP = [...NAPS, ...TOWED];      // asleep, by itself or while you pull it along
const FOND = ['nuzzle', 'lean', 'rise', 'reachup', 'chinup', 'elevator', 'weave', 'chinrest', 'rub', 'happy'];      // already leaning into your hand
const LEVER = { lick: 0.08, eye: 0.12, pupil: 0.05, smile: 0.05, soft: 0.05, mouth: 0.12, ear: 0.12, earL: 0.08, earR: 0.08, lid: 0.12, shift: 0.05, tp: 0.3, tc: 0.3, ty: 0.3, tw: 0.3 };
const liveliest = new Function('v', `return Math.max(${JOINTS.map(q => `Math.abs(v.${q}) * ${LEVER[q] ?? 0.7}`).join(', ')});`);      // the joint moving most, as seen on screen
const FEET = [['ax', 'ay', 'az', 1], ['bx', 'by', 'bz', 0], ['cx', 'cY', 'cz', 0], ['dx', 'dy', 'dz', 1]];
const TAPS = { left: ['a', 1], right: ['b', -1] };

class CatMotion {
  constructor(rig) {
    this.rig = rig; this.now = { ...STAND }; this.goal = { ...STAND }; this.out = { ...STAND }; this.vel = Object.fromEntries(Object.keys(STAND).map(k => [k, 0])); this.time = Math.random() * 20; this.phase = 0; this.move = 0; this.moveV = 0; this.legs = null; this.travel = this.travelTo = 1; this.hinge = null; this.hinged = 0; this.speed = 0; this.accel = 0;
    this.lookYaw = 0; this.lookPitch = 0; this.lookV = [0, 0]; this.blink = 0; this.nextBlink = 2; this.twitch = [0, 0]; this.nextTwitch = 3; this.pose = 'stand'; this.age = 0; this.hop = 0; this.wag = 1;
    this.tail = Array.from({ length: TAIL_N }, () => ({ p: 0.4, y: 0, vp: 0, vy: 0 })); this.taps = []; this.paddle = 0; this.paddlePhase = 0; this.ball = 0; this.ballAngle = 0; this.hold = 0; this.spin = 0; this.pitch = 0;
    const paw = () => ({ k: 0, v: 0, to: 0, rate: 12, x: 0, y: 0.3, z: 0.9, tilt: -0.4, aim: { x: 0, y: 0.3, z: 0.9, tilt: -0.4 }, vel: { x: 0, y: 0, z: 0, tilt: 0 } }), hand = x => ({ t: 9, x, z: 0.66, tx: x, tz: 0.66, id: -1 });
    this.grab = { a: paw(), b: paw() }; this.type = { on: 0, hold: 0, side: 0, last: 9, a: hand(0.2), b: hand(-0.2), press: new Float32Array(KEYS.length) }; this.kind = 0; this.wink = this.winkTo = 0; this.cross = this.crossTo = 0; this.stirs = { t: 9, kind: 0 }; this.toe = { i: 0, k: 0, v: 0, to: 0 }; this.back = false; this.side = 1; this.tow = { on: 0, k: 0, v: 0, to: 0, speed: 0, pull: 0 }; this.wagFor = 0; this.wagTo = 1; this.stir = 9;
    this.from = { ...STAND }; this.want = null; this.fade = 1; this.fadeT = 0.4; this.snap = this.snap0 = 11; this.style = { ...STYLE }; this.flip = 1; this.hand = 1; this.rate = 1; this.push = 0; this.pushV = 0; this.bend = 0; this.bendV = 0; this.shut = 0;
    const none = () => ({ head: 0, chin: 0, back: 0, belly: 0, roll: 0, fore: 0, up: 0 }); this.pet = { now: none(), vel: none(), to: none() }; this.tease = null; this.root = null; this.wary = 0; this.tailAim = null; this.dodge = { p: 0, y: 0, toP: 0, toY: 0, k: 0, hold: 0 };
    this.life = { wait: 1, now: { gx: 0, gy: 0, tilt: 0, shift: 0, earL: 0, earR: 0, lid: 0 }, vel: { gx: 0, gy: 0, tilt: 0, shift: 0, earL: 0, earR: 0, lid: 0 }, to: {}, hold: {} };
  }
  set(name) { if (name !== this.pose) this.begin(name); }
  /** Flows into an action from whatever the body is doing now. */
  begin(name) {
    if (this.want) Object.assign(this.from, this.want); this.fade = 0; this.fadeT = SOFT[name] ?? 0.45; this.snap0 = this.snap; this.pose = name; this.age = 0; this.fresh = true;
    // From its side or back a cat gets its paws under it first, then stands. That takes as long as it takes: bodies have weight.
    const roll = Math.abs(this.from.lie), up = ACTIONS[name].at(0); this.via = roll > 0.6 && Math.abs(up.lie || 0) < 0.6; if (this.via) this.fadeT = Math.max(this.fadeT, name === 'startle' ? 0.35 : 0.36 + 0.19 * roll);
  }
  /** Still on its way up from lying on its side or back. */
  get rising() { return this.via && this.fade < 0.8; }
  /** Starts an action. No two performances are quite alike: the speed varies, and so does the side where either will do. */
  restart(name, flip) {
    const A = ACTIONS[name]; this.begin(name); if (flip) this.flip = flip; this.hand = A.side || (A.either && Math.random() < 0.5 ? -1 : 1); this.rate = A.len ? 0.88 + 0.26 * Math.random() : 1;
  }
  /** Settles into another way of sitting, without getting up. */
  reseat(kind) { if (kind === this.kind) return; if (this.pose === 'sit') { const age = this.age; this.begin('sit'); this.age = age; this.fadeT = 0.9; } this.kind = kind; }
  get pacing() { return this.rate * (ACTIONS[this.pose].len ? this.style.tempo : 1); }
  get length() { return ACTIONS[this.pose].len || Infinity; }
  /** 0 while lying, sitting or rolled over; 1 once it is up on its feet and able to run. */
  get ready() { return smooth(-0.40, -0.15, this.now.hy) * smooth(0.7, 0.25, Math.abs(this.now.lie)) * (1 - this.ball); }
  // --- Quick reactions, layered over whatever the cat is doing ---
  tap(side) { const old = this.taps.find(t => t.side === side); if (old) old.t = old.t < 0.1 ? old.t : 0.02; else this.taps.push({ side, t: 0, lift: 0, hit: 0 }); }
  /** One key pressed: the next paw goes to a key on its own side. The keyboard appears with the first one. */
  key() {
    const T = this.type; T.side = Math.random() < 0.8 ? 1 - T.side : T.side; const h = T.side ? T.a : T.b, own = KEYS.map((k, i) => [k, i]).filter(([k]) => (T.side ? k[0] > 0.02 : k[0] < -0.02) && Math.abs(k[0]) < 0.40 && k[1] < 0.75), [k, id] = own[Math.floor(Math.random() * own.length)];
    h.t = 0; h.tx = k[0]; h.tz = k[1]; h.id = id; T.hold = 3.2; T.last = 0;
  }
  /** Sends a front paw to a point on screen. across and up are measured from the cat's feet, in cat units; to = how far along to go, 0 to 1. */
  point(side, to, rate, across = 0, up = 0, yaw = 1, tilt = 0.36) {
    const g = this.grab[side]; g.to = to; g.rate = rate; if (!to) return; const s0 = Math.sin(yaw), s = Math.abs(s0) < 0.4 ? 0.4 * (Math.sign(s0) || 1) : s0, c = Math.cos(yaw), x = side === 'a' ? 0.07 : -0.07, st = Math.sin(tilt), ct = Math.cos(tilt);
    const T = g.aim; T.x = x; T.z = clamp((across - c * x) / s, 0.45, 1.75); T.y = clamp((up + c * st * T.z - s * st * x) / ct, 0.10, 1.8); T.z = Math.max(T.z, 0.45 + 0.35 * smooth(0.6, 1.2, T.y)); T.tilt = -0.25 - 0.55 * smooth(0.3, 1.1, T.y); if (g.k < 0.02) for (const q in T) { g[q] = T[q]; g.vel[q] = 0; }
  }
  /** A paw is touched: it is pulled back a little, or twitches. */
  shyPaw(i, to, flick = 0) { const T = this.toe; if (T.i !== i) { if (Math.abs(T.k) > 0.05) { T.to = 0; return; } T.i = i; } T.to = to; T.v += flick; }
  letGo() { this.grab.a.to = this.grab.b.to = 0; this.grab.a.rate = this.grab.b.rate = 10; }
  land(force = 1) { this.vel.hy -= 2.4 * force; this.vel.np += 2.2 * force; this.vel.ear += 6 * force; }

  /** speed: ground speed in cat units a second. look: where the head should turn. turn: how fast the body is turning. */
  update(dt, { speed = 0, look = [0, 0], turn = 0, turned = 0, lead = 0, back = false, travel = 1 } = {}) {
    dt = Math.min(dt, 0.05); this.back = back; this.travelTo = travel; const n = Math.max(1, Math.ceil(dt * 200)), h = dt / n; let p; this.evade(dt);
    for (let i = 0; i < n; i++) p = this.step(h, speed, look, turn, turned / n, lead);
    return this.solve(p, this.lid, this.time);
  }
  /** On the way from one pose to the next. Paws that have to move along the floor are lifted and put down, one after the other; they never slide. */
  flow(want, ease) {
    const from = this.from, f = this.fade; if (this.via) { const mid = this.mid ??= { ...STAND }; copyPose(mid, STAND); Object.assign(mid, LOAF, { eye: want.eye, smile: want.smile }); easePose(mid, from, smooth(0, 0.66, f)); easePose(want, mid, smooth(0.40, 1, f)); return; }
    const eye = want.eye, S = this.steps ??= [], go = this.paces ??= [0, 0, 0, 0]; let n = 0;
    if (this.fresh) { this.fresh = false; const flat = Math.abs(from.lie) < 0.5 && Math.abs(want.lie) < 0.5; FEET.forEach(([x, y, z], i) => { go[i] = flat && want[y] < 0.16 && from[y] < 0.16 && Math.hypot(want[x] - from[x], want[z] - from[z]) > 0.12; }); }      // decided once, at the start
    for (let i = 0; i < 4; i++) { if (go[i]) { const [x, y, z, first] = FEET[i], far = Math.hypot(want[x] - from[x], want[z] - from[z]); const u = clamp(first ? f / 0.62 : (f - 0.38) / 0.62), k = smooth(0, 1, u); S[n++] = [x, y, z, from[x] + (want[x] - from[x]) * k, from[z] + (want[z] - from[z]) * k, Math.min(0.17, 0.40 * far) * Math.sin(Math.PI * u)]; } }
    easePose(want, from, ease); for (let i = 0; i < n; i++) { const [x, y, z, px, pz, up] = S[i]; want[x] = px; want[z] = pz; want[y] += up; }
    want.eye = from.eye + (eye - from.eye) * smooth(0, 0.14, f * this.fadeT);      // eyes open and close in a blink, however slowly the body follows
  }
  step(dt, speed, look, turn, turned, lead) {
    this.time += dt; this.fade = Math.min(1, this.fade + dt / this.fadeT); const ease = smooth(0, 1, this.fade); this.age += dt * this.pacing * ease; const t = this.time, A = ACTIONS[this.pose], Y = this.style, want = this.goal, near = r => 1 - Math.exp(-dt * r);
    copyPose(want, STAND); Object.assign(want, A.at(this.age, this.kind, this.side * this.flip)); if (this.flip * this.hand < 0) mirror(want); if (this.flip < 0) { want.ty = -want.ty; want.tw = -want.tw; }
    if (ease < 1) this.flow(want, ease); copyPose(this.want ??= { ...STAND }, want);
    if (A.gait) speed = Math.max(speed, A.gait); this.travel += ((A.gait ? 1 : this.travelTo) - this.travel) * near(12); { const was = this.spin; this.spin = A.spin ? A.spin(this.age) * this.flip * this.hand : 0; this.spinV = this.spin && was ? (this.spin - was) / dt : 0; }
    this.lean = (this.lean || 0) + (turn - (this.lean || 0)) * near(9); turn = this.lean; const was = this.speed; this.speed += (speed - this.speed) * near(16); this.accel += ((this.speed - was) / dt - this.accel) * near(12); { const on = speed > 0.05, f = on ? 17 : 11; this.moveV += (((on ? 1 : 0) - this.move) * f * f - 2 * f * this.moveV) * dt; this.move += this.moveV * dt; }

    // --- Layers: holding on while dragging, patting the page while scrolling, curling into a ball, typing ---
    const blend = (o, k) => { if (k > 0.001) for (const q in o) want[q] += (o[q] - want[q]) * k; };
    if (this.paddle > 0.001) { const s = Math.sin(this.paddlePhase), c = Math.cos(this.paddlePhase), reach = (v, w) => ({ y: 0.66 + v * 0.36, z: 0.86 + Math.max(0, w) * 0.20 }), a = reach(s, c), b = reach(-s, -c);
      blend({ ...SIT, hx: 0, hr: 0, sy: 0, hp: -0.92, np: -0.40, qp: -0.04, ax: 0.15, ay: a.y, az: a.z, ap: -0.5, bx: -0.15, by: b.y, bz: b.z, bp: -0.5, qr: s * 0.10, cy: s * 0.10, pupil: 0.55, ear: -0.15 }, this.paddle); }
    blend(BALL, this.ball);
    if (this.hold > 0.001) blend({ hp: -0.30, hy: -0.06, cp: 0.02, np: -0.10, qp: 0.12, ax: 0.11, ay: 0.80 + wave(t, 5, 0.02), az: 0.98, ap: -0.7, bx: -0.11, by: 0.76 - wave(t, 5, 0.02), bz: 0.98, bp: -0.7, pupil: 0.6, ear: 0.1, tp: 0.6 }, this.hold);
    const T = this.type; T.hold -= dt; T.last += dt; T.on += ((T.hold > 0 && this.move < 0.5 ? 1 : 0) - T.on) * near(T.hold > 0 ? 10 : 6); blend(TYPE, T.on);

    // --- Springs: every joint has weight, so it eases in, follows through and settles ---
    const brisk = this.fadeT < 0.25 ? A.snap : Math.min(A.snap, 9), into = brisk + (A.snap - brisk) * smooth(0, 1, this.age / 0.5); this.snap = this.snap0 + (into - this.snap0) * ease;      // unhurried changes start gently and get up to speed
    const w = this.snap * (1 + 0.6 * Math.max(this.hold, this.ball, this.paddle));
    spring(want, this.now, this.vel, w, dt);
    const p = this.out, m = this.move * (1 - this.ball) * (1 - this.paddle), v = Math.max(this.speed, 0.01);
    copyPose(p, this.now); if (m > 0.005) this.gait(p, m, v, turn, dt); else this.legs = null;

    // --- Paw taps: up fast, down on the spot, back slowly ---
    this.taps = this.taps.filter(x => (x.t += dt) < 0.62);
    for (const x of this.taps) {
      const [k, s] = TAPS[x.side], u = x.t, soft = 1 - Math.exp(-dt * 55); x.lift += (smooth(0, 0.05, u) * smooth(0.46, 0.26, u) - x.lift) * soft; x.hit += (smooth(0.05, 0.11, u) * smooth(0.46, 0.24, u) - x.hit) * soft; const { lift, hit } = x;
      p[k + 'y'] += (0.86 - hit * 0.36 - p[k + 'y']) * lift; p[k + 'z'] += (0.80 + hit * 0.30 - p[k + 'z']) * lift; p[k + 'x'] += (s * 0.10 - p[k + 'x']) * lift; p[k + 'p'] += (-0.7 + hit * 0.8 - p[k + 'p']) * lift;
      p.cy += -s * 0.10 * hit; p.qp += hit * 0.14; p.np += hit * 0.08; p.hz += hit * 0.05; p.pupil += 0.2 * lift; p.cp += hit * 0.05;
    }
    // --- Typing: the paws hover just above the keys, press one, and come to rest on them when the typing stops ---
    if (T.on > 0.002) { T.press.fill(0); for (const [k, s] of [['a', 1], ['b', -1]]) {
      const h = T[k]; h.t += dt; h.x += (h.tx - h.x) * near(38); h.z += (h.tz - h.z) * near(38); const down = smooth(0, 0.035, h.t) * smooth(0.17, 0.075, h.t), idle = smooth(0.35, 0.7, T.last), y = 0.27 - 0.085 * Math.max(down, idle);
      p[k + 'x'] += (h.x - p[k + 'x']) * T.on; p[k + 'z'] += (h.z - p[k + 'z']) * T.on; p[k + 'y'] += (y - p[k + 'y']) * T.on; p[k + 'p'] += (0.12 - down * 0.10 - p[k + 'p']) * T.on; if (h.id >= 0) T.press[h.id] = Math.max(T.press[h.id], down);
      p.qp += down * 0.025 * T.on; p.cy -= s * down * 0.018 * T.on; p.hr += s * down * 0.010 * T.on; } }
    // --- Reaching for the pointer ---
    for (const k of ['a', 'b']) { const g = this.grab[k]; const f = g.rate * 1.5; g.v += ((g.to - g.k) * f * f - 2 * f * g.v) * dt; g.k += g.v * dt; { const f = clamp(g.rate * 1.8, 28, 60); for (const q in g.aim) { g.vel[q] += ((g.aim[q] - g[q]) * f * f - 2 * f * g.vel[q]) * dt; g[q] += g.vel[q] * dt; } } if (g.k < 0.002) { if (!g.to) g.k = g.v = 0; continue; } const e = g.k; p[k + 'x'] += (g.x - p[k + 'x']) * e; p[k + 'z'] += (g.z - p[k + 'z']) * e; p[k + 'y'] += (g.y - p[k + 'y']) * e + Math.sin(Math.PI * Math.min(e, 1)) * 0.10; p[k + 'p'] += (g.tilt - p[k + 'p']) * e; p.cy -= (k === 'a' ? 1 : -1) * 0.10 * e; }

    // --- Pulled along asleep: the loose end trails further the faster you pull, swings wide in the turns and wobbles to a stop ---
    { const W = this.tow, on = TOWED.includes(this.pose) ? 1 : 0; W.on += (on - W.on) * near(on ? 8 : 4); if (W.on > 0.002) { const f = 8.5; W.v += ((W.to - W.k) * f * f - 2 * 0.34 * f * W.v) * dt; W.k += W.v * dt; W.pull += (W.speed - W.pull) * near(6); const k = clamp(W.k, -1.2, 1.2) * W.on * (1 - 0.75 * this.side * this.side), s = W.pull * W.on, back = this.pose === 'limpback';
      p.sy += k * 0.30; p.cy += k * 0.26; p.ny += k * 0.34; p.qy += k * 0.30; p.qr += k * 0.16; for (const q of ['cx', 'dx']) p[q] -= k * 0.20; for (const q of ['ax', 'bx']) p[q] += k * 0.12;
      if (back) { p.az += s * 0.16; p.bz += s * 0.20; p.np -= s * 0.10; } else { p.cz -= s * 0.12; p.dz -= s * 0.18; p.az -= s * 0.10; p.bz -= s * 0.14; p.np += s * 0.10; p.hp -= s * 0.05; } } else W.k = W.v = W.pull = 0; }
    // --- Weight and breath ---
    const sleepy = ASLEEP.includes(this.pose), breath = Math.sin(t * (sleepy ? 1.5 : 2.4)), feet = smooth(-0.40, -0.20, p.hy) * smooth(0.6, 0.2, Math.abs(p.lie)); p.hy += breath * (sleepy ? 0.015 : 0.009); p.cp += breath * (sleepy ? -0.026 : -0.022); p.np += breath * 0.016;
    // Speeding up it digs in with its hind legs; braking it sits back on them with the front paws braced, then rocks forward as it settles.
    const f1 = 12.5; this.pushV += ((clamp(this.accel / (this.accel > 0 ? 36 : 25), -1, 1) - this.push) * f1 * f1 - 2 * 0.42 * f1 * this.pushV) * dt; this.push += this.pushV * dt;
    const push = this.push * feet, on = Math.max(push, 0), off = Math.max(-push, 0);
    p.hp += on * -0.12 - off * 0.15; p.hy -= on * 0.03 + off * 0.10; p.np += on * 0.20 - off * 0.06; p.qp += off * 0.10; for (const q of ['az', 'bz']) p[q] += off * 0.17; for (const q of ['cz', 'dz']) p[q] += off * 0.15 - on * 0.05; p.ear += on * 0.4 - off * 0.25; p.tp += off * 0.4;
    // Turning: the head goes first, the chest follows, the hips come round last. At speed the body leans into the curve.
    const f2 = 15; this.bendV += ((clamp(lead, -1.15, 1.15) - this.bend) * f2 * f2 - 1.7 * f2 * this.bendV) * dt; this.bend += this.bendV * dt; const bend = this.bend * (1 - this.ball);
    p.sy += bend * 0.24 * feet; p.cy += bend * 0.30 * (0.4 + 0.6 * feet); p.ny += bend * 0.26; p.qy += bend * 0.30; for (const q of ['ax', 'bx']) p[q] += bend * 0.17 * feet; p.hr += clamp(turn, -1, 1) * -0.26 * m * smooth(1.5, 9, v);
    p.hy -= Y.low * feet; p.np += Y.head * (0.4 + 0.6 * feet); p.tp += Y.tail * feet; p.ear += Y.ear;
    this.nextBlink -= dt; if (this.nextBlink < 0) { this.blink = 1; this.nextBlink = Math.random() < 0.18 ? 0.22 : 1.6 + Math.random() * 4.5; }
    this.blink = Math.max(0, this.blink - dt * 6); this.lid = clamp(p.eye * Y.lid, 0, 1.05) * (1 - Math.sin(Math.PI * smooth(0, 1, this.blink)));
    this.nextTwitch -= dt; if (this.nextTwitch < 0) { this.twitch[Math.random() < 0.5 ? 0 : 1] = 1; this.nextTwitch = 1.5 + Math.random() * 5; }
    this.twitch = this.twitch.map(x => Math.max(0, x - dt * 4));

    // --- Eyes and head follow the pointer: eyes first, head just behind ---
    const free = GLANCE[this.pose] ?? 1, joy = clamp(this.pet.now.head + this.pet.now.chin), k = free * (1 - this.ball) * (1 - 0.88 * joy) * (1 - 0.75 * clamp(this.pet.now.back + this.pet.now.belly * 0.6));
    const L = this.signs(dt, (1 - this.move) * (free > 0.45 ? 1 : 0) * (1 - this.ball) * (1 - this.paddle) * (1 - joy)); this.lid *= 1 - L.lid; p.soft += L.lid * 0.9;
    [['lookYaw', clamp(look[0], -1.15, 1.15)], ['lookPitch', clamp(look[1], -0.62, 0.6)]].forEach(([q, to], i) => { const f = 10.5; this.lookV[i] += ((to * k - this[q]) * f * f - 2 * f * this.lookV[i]) * dt; this[q] += this.lookV[i] * dt; });
    this.gaze = [clamp(look[0] * k * 0.55 + this.lookYaw * 0.3, -0.85, 0.85), clamp(-(look[1] * k * 0.8 + this.lookPitch * 0.4), -0.7, 0.7)];
    if (this.pose === 'dizzy') { const k = smooth(2.2, 1.4, this.age); this.gaze = [Math.cos(this.age * 9) * 0.8 * k, Math.sin(this.age * 9) * 0.6 * k]; }      // eyes going round
    const h = Y.heed; p.qy += this.lookYaw * 0.70 * h; p.ny += this.lookYaw * 0.36 * h; p.qp += this.lookPitch * 0.8 * h; p.np += this.lookPitch * 0.25 * h;
    p.qy += L.gx * 0.55; p.ny += L.gx * 0.22; p.qp += L.gy * 0.4; p.qr += L.tilt; p.hx += L.shift * 0.035; p.hr += L.shift * 0.05; p.cy -= L.shift * 0.06; p.qr -= L.shift * 0.04; this.gaze[0] = clamp(this.gaze[0] * (1 - Math.min(1, Math.abs(L.gx) * 1.6)) + L.gx * 0.9, -0.85, 0.85); p.qr += this.lookYaw * -0.07;

    this.stroked(p, dt, t, feet, sleepy);
    this.cross += (this.crossTo - this.cross) * near(5); if (this.cross > 0.01) { const x = this.cross; p.ear += 0.75 * x; p.ty += wave(t, 9, 0.5 * x); p.soft -= 1.3 * x; p.smile *= 1 - x; this.lid = Math.max(this.lid, 0.55 * x); }      // that is nearly enough
    { const S = this.stirs; if (S.t < 4) { S.t += dt; const k = smooth(0, 0.9, S.t) * smooth(4, 2.8, S.t); if (S.kind) { p.cz -= 0.26 * k; p.cP += 0.5 * k; p.az += 0.16 * k; p.ear += 0.2 * k; } else { p.np -= 0.30 * k; p.qp -= 0.16 * k; this.lid = Math.max(this.lid, 0.5 * k * (1 - Math.sin(Math.PI * smooth(1.7, 2.0, S.t)))); } } }      // stretches a leg, or looks up for a moment and goes back to sleep
    this.wink += (this.winkTo - this.wink) * near(9); if (this.winkTo && (this.winkFor -= dt) < 0) this.winkTo = 0;
    { const T = this.toe; if (T.k || T.to || T.v) { const f = 13; T.v += ((T.to - T.k) * f * f - 1.3 * f * T.v) * dt; T.k += T.v * dt; if (!T.to && Math.abs(T.k) + Math.abs(T.v) < 1e-3) T.k = T.v = 0; const [x, y, z] = FEET[T.i], air = Math.abs(p.lie) > 0.6 ? -1 : 1; p[y] += air * 0.10 * Math.abs(T.k); p[z] -= (T.i < 2 ? 0.13 : -0.10) * T.k; } }      // a paw you touch is drawn back

    // --- Tail: a chain of springs, looser towards the tip, that trails when the body turns ---
    // At rest the tail lies still most of the time, and swishes now and then.
    const swish = ['crouch', 'alert', 'stalk', 'swat', 'peek', 'aim', 'prowl', 'pin'].includes(this.pose) ? 2.4 : 1; if ((this.wagFor -= dt) < 0) { const on = this.wagTo < 0.5; this.wagTo = on ? 1 : 0.06; this.wagFor = on ? 2 + Math.random() * 3 : 3 + Math.random() * 7; }
    this.wag += ((swish > 1 || this.move > 0.3 ? 1 : this.wagTo) - this.wag) * near(1.6); const D = this.dodge; D.k += ((D.hold > 0 ? 1 : 0) - D.k) * near(D.hold > 0 ? 26 : 2.6); D.p += (D.toP - D.p) * near(34); D.y += (D.toY - D.y) * near(34); const calm = this.wag * (sleepy ? 0.12 : 1) * (1 - 0.8 * D.k), aims = this.tailAim ??= this.tail.map(() => [0, 0]);
    this.tail.forEach((s, i) => {
      const u = i / (TAIL_N - 1), f = (15 - 7.5 * u) * (1 + (0.8 + 0.9 * u) * D.k), share = (0.6 + 0.4 * u) * D.k; let tp = p.tp + p.tc * i + Math.sin(t * 1.7 - i * 0.55) * 0.06 * calm, ty = p.ty + p.tw * i + Math.sin(t * 2.0 * Math.sqrt(swish) - i * 0.62) * (0.05 + 0.15 * u) * calm * swish; aims[i][0] = tp; aims[i][1] = ty; tp = clamp(tp + D.p * share, Math.min(tp, -1.1), Math.max(tp, 1.75)); ty += D.y * share;
      s.y += turned * (0.25 + 0.75 * u); s.vy += ((ty - s.y) * f * f - 1.35 * f * s.vy) * dt; s.y += s.vy * dt; s.vp += ((tp + on * 0.3 * u - s.p) * f * f - 1.35 * f * s.vp) * dt; s.p += s.vp * dt;
    });
    // How fast anything visible is moving, so the app can draw less often when almost nothing is
    let stir = this.blink > 0 ? 0.7 : 0; stir = Math.max(stir, liveliest(this.vel)); for (const s of this.tail) stir = Math.max(stir, Math.abs(s.vy) * 0.5, Math.abs(s.vp) * 0.5); for (const q in this.life.vel) stir = Math.max(stir, Math.abs(this.life.vel[q]) * (LEVER[q] ?? 0.3)); if (this.pet.on) for (const q in this.pet.vel) stir = Math.max(stir, Math.abs(this.pet.vel[q]) * 0.35); this.stir = Math.max(stir, Math.abs(this.lookV[0]) * 0.5, Math.abs(this.lookV[1]) * 0.5, T.on > 0.01 && T.last < 2.5 ? 2 : 0);
    return p;
  }

  /** Being stroked, it leans into your hand: eyes closed under a hand on its head, chin up for a scratch, hips up when you run along its back. */
  stroked(p, dt, t, feet, sleepy) {
    const A = this.pet, a = A.now, T = A.to; if (!A.on && !(T.head || T.chin || T.back || T.belly || T.roll || T.fore || T.up)) return; let any = 0; for (const q in a) { const f = q === 'roll' || q === 'fore' || q === 'up' ? 9 : 7; A.vel[q] += ((A.to[q] - a[q]) * f * f - 2 * f * A.vel[q]) * dt; a[q] += A.vel[q] * dt; any = Math.max(any, Math.abs(a[q]), Math.abs(A.vel[q])); } A.on = any > 1e-3; if (!A.on) return;
    A.fond = (A.fond || 0) + ((FOND.includes(this.pose) ? 1 : 0) - (A.fond || 0)) * (1 - Math.exp(-dt * 5)); const k = (sleepy ? 0.3 : 1) * (1 - 0.65 * A.fond), h = a.head * k, c = a.chin * k, b = a.back * k, over = smooth(1.2, 2.2, Math.abs(p.lie)), up = 1 - smooth(0.5, 1.1, Math.abs(p.lie));      // over = on its back, up = right way up
    const peep = 0.84 * smooth(0.22, 0.55, Math.max(a.head + a.chin, a.back, a.belly)) * smooth(0.50, 0.60, Math.sin(t * 0.55 + 1.7 * Math.sin(t * 0.21)));      // now and then it looks up at you, softly
    this.lid = Math.max(this.lid * (1 - smooth(0.22, 0.55, Math.max(a.head + a.chin, a.back))), sleepy ? 0 : peep); p.soft += 1.1 * clamp(h + c + b + a.belly * 0.5) * (1 - 0.8 * peep); p.smile = Math.max(p.smile, clamp((h + c) * 1.2), clamp(b * 0.7), clamp(a.belly * over));
    p.np -= up * (h * (0.13 + 0.09 * a.up) + c * 0.34); p.qp -= up * (h * (0.05 - 0.13 * a.fore) + c * 0.40); p.qr -= a.roll * (h * 0.34 + c * 0.20); p.ny += up * a.roll * h * 0.14; p.cp -= up * (h * 0.03 + c * 0.05); p.hz += up * feet * (h * 0.03 + c * 0.05); p.ear += h * 0.42 + c * 0.16;
    p.hp += b * 0.15 * feet; p.hy += b * 0.05 * feet; p.tp += b * 0.85 * feet; p.cp -= b * 0.05 * (1 - feet) * up; p.np -= b * 0.08 * (1 - feet) * up;
    const r = a.belly * over; p.lie += wave(t, 3.4, 0.10 * r); p.qr -= wave(t, 3.4, 0.12 * r); p.ay += wave(t, 6.8, 0.06 * r); p.by -= wave(t, 6.8, 0.06 * r); p.cz += wave(t, 13, 0.07 * r); p.cY += wave(t, 13, 0.05 * r); p.dy -= wave(t, 5.1, 0.05 * r); p.hp -= a.belly * 0.05 * up;      // a hind leg cannot keep still
  }
  /** The pointer is by the tail. Tries out places to put the tail and picks the one well out of reach, so it works in every pose. */
  evade(dt) {
    const D = this.dodge, q = this.tease, R = this.root; D.hold -= dt; if (!q || !R || !this.tailAim || (this.wary -= dt) > 0) return; const floor = 0.105 * this.tailWidth(), T = this.rig.tail;
    const gap = angle => {      // how close the pointer comes to the tail on screen, now and in a moment
      let j = R.j, near = 9; for (let i = 0; i < TAIL_N; i++) {
        const rest = V.sub(T[i + 1], T[i]), len = V.len(rest), [tp, yaw] = angle(i), d = V.norm(M3.vec(M3.euler(tp, -yaw), rest)), n = V.add(j, V.mul(d, len)); if (!R.G && n[1] < floor) n[1] = floor;
        for (const e of [0.5, 1]) { let v = V.lerp(j, n, e); if (R.G) v = V.add(V.add(R.P, M3.vec(R.G, V.sub(v, R.P))), R.shift); if (!i && e < 1) continue; const x = v[0] * q.c + v[2] * q.s - q.x, y = v[1] * 0.936 - (v[2] * q.c - v[0] * q.s) * 0.352 - q.y; near = Math.min(near, Math.hypot(x, y), Math.hypot(x - q.vx, y - q.vy)); } j = n;
      } return near;
    };
    const now = gap(i => [this.tail[i].p, this.tail[i].y]); this.tailGap = now; this.wary = D.hold > 0 || now < 0.8 ? 0 : Math.min(0.12, (now - 0.7) * 0.12); if (now > (D.hold > 0 ? 0.60 : 0.45)) { if (D.hold > 0 && now < 1) D.hold = Math.max(D.hold, 0.35); return; } let best = -9; const held = D.hold > 0;
    for (const p of [-1.2, -0.7, -0.35, 0, 0.35, 0.7, 1.2, 1.8, 2.4]) for (const y of [-1.5, -0.8, 0, 0.8, 1.5]) {
      const g = Math.min(1, gap(i => { const [tp, ty] = this.tailAim[i], s = 0.6 + 0.4 * i / (TAIL_N - 1); return [clamp(tp + p * s, Math.min(tp, -1.1), Math.max(tp, 1.75)), ty + y * s]; })) - 0.05 * (Math.abs(p) + Math.abs(y)) - (held ? 0.05 * (Math.abs(p - D.toP) + Math.abs(y - D.toY)) : 0); if (g > best) { best = g; D.nextP = p; D.nextY = y; }
    }
    D.toP = D.nextP; D.toY = D.nextY; if (D.k < 0.05) { D.p = D.toP; D.y = D.toY; } D.hold = 0.9;
  }

  /** Small signs of life at rest: glances, head tilts, shifting weight, ears turning to a sound, tail flicks, slow blinks. */
  signs(dt, on) {
    const F = this.life, R = (a, b) => a + Math.random() * (b - a), set = (k, v, hold) => { F.to[k] = v; F.hold[k] = hold; };
    if (on > 0.5 && (F.wait -= dt * this.style.fidget) < 0) {
      const r = Math.random(), s = Math.random() < 0.5 ? -1 : 1; F.wait = R(0.9, 3.4);
      if (r < 0.28) { const h = R(1.0, 2.8); set('gx', s * R(0.35, 0.8), h); set('gy', R(-0.3, 0.2), h); if (Math.random() < 0.6) set(s > 0 ? 'earL' : 'earR', R(0.5, 1), h); }
      else if (r < 0.46) set('tilt', s * R(0.10, 0.24), R(1.2, 3)); else if (r < 0.62) set('shift', s * R(0.6, 1), R(2.5, 6)); else if (r < 0.80) set(s > 0 ? 'earL' : 'earR', R(0.6, 1), R(0.25, 0.9));
      else if (r < 0.93) this.flick(R(5, 11) * s); else set('lid', 1, R(0.35, 0.7));
    }
    for (const k in F.now) { if ((F.hold[k] = (F.hold[k] || 0) - dt) < 0) F.to[k] = 0; const f = k === 'shift' ? 4 : k === 'lid' ? 9 : k[0] === 'e' ? 16 : 7.5; F.vel[k] += (((F.to[k] || 0) * on - F.now[k]) * f * f - 1.7 * f * F.vel[k]) * dt; F.now[k] += F.vel[k] * dt; }
    return F.now;
  }
  flick(v) { this.tail.forEach((s, i) => { s.vy += v * (i / (TAIL_N - 1)) ** 2; }); }
  /** An ear turns towards a sound: the smallest possible answer to being poked. */
  perk() { const k = Math.random() < 0.5 ? 'earL' : 'earR'; this.life.to[k] = 1; this.life.hold[k] = 0.5; this.flick(6); }

  /**
   * Walking, trotting and galloping: one formula, with the leg timing shifting as speed rises.
   * Each paw is either planted, sliding back exactly as fast as the cat moves forward, or swinging to its next place.
   * A change of gait only makes a swing quicker or slower, so no paw ever skips to a new spot.
   */
  gait(p, m, v, turn, dt) {
    this.pace = (this.pace ?? v) + (v - (this.pace ?? v)) * (1 - Math.exp(-dt * 7)); const w = this.pace, trot = smooth(1.3, 2.4, w), gallop = smooth(3.6, 5.6, w), duty = 0.64 - 0.14 * trot - 0.16 * gallop - 0.08 * smooth(11, 19, w), stride = Math.min(0.30 + 0.20 * v, 1.30), rate = Math.min(v * duty / stride, 4.6);
    const way = this.back ? -1 : 1; this.phase = (this.phase + dt * rate) % 1; this.beat = ((this.beat ?? this.phase) + dt * rate * way + 1) % 1; const mix = (w, tr, g) => { const a = w + (tr - w) * trot; return a + (g - a) * gallop; }, S = STAND, T = Math.PI * 2 * this.beat, Y = this.style, lift = (0.17 + 0.07 * trot + 0.07 * gallop) * Y.lift, held = this.hold;
    const offs = [mix(0.25, 0.0, 0.52), mix(0.75, 0.5, 0.62), mix(0.0, 0.5, 0.0), mix(0.5, 0.0, 0.10)], fresh = !this.legs; if (fresh) this.legs = offs.map(() => ({}));
    [['ax', 'ay', 'az', 'ap'], ['bx', 'by', 'bz', 'bp'], ['cx', 'cY', 'cz', 'cP'], ['dx', 'dy', 'dz', 'dp']].forEach(([x, y, z, q], i) => {
      const hind = i > 1, k = hind ? m : m * (1 - held), at = (this.phase + offs[i]) % 1, home = S[z] + (hind ? 0.04 : -0.04), L = this.legs[i];
      if (fresh) { L.up = at >= duty; L.s = L.up ? (at - duty) / (1 - duty) : at / duty; L.z = L.z0 = clamp(p[z] - home, -0.6, 0.6); L.way = way; }      // sets off from wherever its paws are
      const late = ((at - (L.up ? duty + L.s * (1 - duty) : L.s * duty) + 1.5) % 1) - 0.5, land = L.way * stride * 0.5 * this.travel;
      if (!L.up) { L.s += dt * rate / duty; L.z -= way * v * this.travel * dt; if (L.s >= 1 || -way * L.z > stride * 0.5 + 0.12) { L.up = true; L.s = 0; L.z0 = L.z; L.way = way; } }
      else { L.s += dt * rate / (1 - duty) * clamp(1 + 2.6 * late, 0.6, 1.7); if (L.s >= 1) { L.up = false; L.s = 0; L.z = land; } }
      let dy = 0, r = 0; const s = L.s, u = L.way < 0 ? 1 - s : s;
      if (L.up) { const c = -L.way * Math.min(0.45 * v * this.travel * (1 - duty) / Math.max(rate, 0.1), 0.42), a = s * s, b = a * s; L.z = L.z0 * (2 * b - 3 * a + 1) + c * (b - 2 * a + s) + land * (3 * a - 2 * b) + c * (b - a); dy = Math.sin(Math.PI * s) ** 1.2 * lift * (hind ? 1 - 0.28 * gallop : 1); r = 0.55 * (1 - u) + Math.sin(Math.PI * u) * (hind ? 0.30 - 0.25 * gallop : 0.85) - 0.18 * u; }
      else r = smooth(0.6, 1, u) * 0.55 - 0.18 * smooth(0.3, 0, u);
      p[x] += (S[x] * (1 - 0.35 * trot) - p[x]) * k; p[y] += (S[y] + dy - p[y]) * k; p[z] += (home + L.z - p[z]) * k; p[q] += (r - p[q]) * k;
    });
    const big = this.rig.big || 0, b = m * (1 - held * 0.7);      // a bulky cat bounces less, keeps its belly off the floor and rolls from side to side
    const easy = (1 - gallop) * Y.sway, sway = Math.sin(T + 0.3) * 0.11 * easy, roll = Math.sin(T - 1.2) * 0.09 * easy, bob = Y.bounce * (1 - 0.5 * big);
    p.hy += m * (-0.02 + Math.sin(T * 2) * (0.026 + 0.022 * trot) * (1 - gallop) * bob + Math.sin(T + 1.2) * 0.10 * gallop * bob - 0.05 * gallop + big * (0.02 + 0.09 * gallop)); p.hp += b * gallop * Math.sin(T + 0.4) * 0.22; p.sp += b * gallop * Math.sin(T + 2.2) * 0.31; p.cp += b * (gallop * Math.sin(T + 2.6) * 0.14 + Math.sin(T * 2 + 0.6) * 0.03 * (1 - gallop) * bob);
    // Hips and shoulders roll against each other while the head stays level, the way a cat keeps its eyes steady
    p.hr += b * Math.sin(T) * (0.09 + 0.07 * big) * easy; p.hx += m * Math.sin(T) * 0.032 * easy; p.sy += b * sway; p.cy -= b * roll; p.ny -= b * (sway - roll) * 0.8; p.qr -= b * Math.sin(T) * 0.03 * easy;
    p.np += b * (0.10 * trot + 0.24 * gallop - Math.sin(T * 2 + 0.8) * 0.06 * bob * (1 - gallop) - Math.sin(T + 1.9) * 0.06 * gallop); p.qp += b * (Math.sin(T * 2 + 1.6) * 0.05 * (1 - gallop) - Math.sin(T + 2.4) * 0.10 * gallop); p.ty += b * Math.sin(T - 0.9) * 0.24 * easy;
    p.tp += b * (0.30 * (1 - gallop) - 0.25 * gallop + Math.sin(T + 1) * 0.10); p.tc += b * (0.06 - 0.03 * gallop); p.ear += b * gallop * (0.5 + Math.sin(T) * 0.15); p.pupil += (0.46 - p.pupil) * b;
  }

  solve(p, lid, t) {
    const R = this.rig, B = new Float32Array(BONE_COUNT * 12), roll = p.lie + this.ballAngle, G = M3.euler(0, 0, roll), P = [0, 0.38, 0], shift = [0, p.up + this.ball * 0.03, 0], still = Math.abs(roll) < 1e-3 && Math.abs(p.up) < 1e-3;
    const put = (b, rot, joint, rest) => {
      if (!still) { joint = V.add(V.add(P, M3.vec(G, V.sub(joint, P))), shift); rot = M3.mul(G, rot); }
      const o = V.sub(joint, M3.vec(rot, rest)); for (let r = 0, k = b * 12, i = 0; r < 3; r++) { B[k++] = rot[i++]; B[k++] = rot[i++]; B[k++] = rot[i++]; B[k++] = o[r]; }
    };
    const from = (joint, rot, rest, q) => V.add(joint, M3.vec(rot, V.sub(q, rest)));
    // Lying down, the body rests on the floor whatever its girth; standing, its height depends on the legs
    const low = smooth(-0.22, -0.46, p.hy), upright = low * smooth(-0.30, -0.62, p.hp) * smooth(0.6, 0.2, Math.abs(p.lie)), fat = R.girth - 0.345, haunch = 0.345 * (Math.pow(R.girth / 0.345, 0.72) - 1) * 0.6, lift = fat * 0.92 + (haunch - fat * 0.92) * upright, drop = lift * low - R.legDrop * (1 - 0.85 * low); P[1] += drop * low;
    const sink = upright * Math.max(lift, 0) * 1.35;      // sitting, a heavy cat settles on its haunches and its chest sinks forward, so its paws still reach the floor
    const wide = 1 + (R.stance - 1) * (1 - this.type.on);
    const hipsJ = V.add(R.hips, [p.hx, p.hy + drop, p.hz]), hipsR = M3.euler(p.hp + sink, 0, p.hr);
    const spineJ = from(hipsJ, hipsR, R.hips, R.spine), spineR = M3.mul(hipsR, M3.euler(p.sp, p.sy));
    const chestJ = from(spineJ, spineR, R.spine, R.chest), chestR = M3.mul(spineR, M3.euler(p.cp, p.cy));
    const neckJ = from(chestJ, chestR, R.chest, R.neck), bodyYaw = p.sy + p.cy, asleep = clamp(p.ny / 1.35 - 0.35) / 0.65, neckR = M3.euler(p.np, p.ny + bodyYaw * (1 - asleep));
    const headJ = from(neckJ, neckR, R.neck, R.head), headR = M3.euler(p.qp, p.qy + bodyYaw * (1 - asleep), p.qr).map(v => v * R.headSize);      // a bigger head is the same head, scaled where it meets the neck
    put(0, hipsR, hipsJ, R.hips); put(1, spineR, spineJ, R.spine); put(2, chestR, chestJ, R.chest); put(3, neckR, neckJ, R.neck); put(4, headR, headJ, R.head);
    [['earL', 1, 0], ['earR', -1, 1]].forEach(([n, s, i]) => {
      const j = from(headJ, headR, R.head, R[n]), tw = Math.sin(this.twitch[i] * Math.PI * 2) * 0.22;
      put(BONE[n], M3.mul(headR, M3.euler(-p.ear * 0.55, s * (p.ear * 0.5 + tw + this.life.now[n] * 0.75), s * (-p.ear * 0.35 + tw * 0.4))), j, R[n]);
    });
    const feet = [[p.ax, p.ay, p.az, p.ap], [p.bx, p.by, p.bz, p.bp], [p.cx, p.cY, p.cz, p.cP], [p.dx, p.dy, p.dz, p.dp]];
    const gone = Math.max(0, t - this.hinged), lately = this.hinge ? 1 - Math.exp(-gone * 22) : 1; this.hinge ??= feet.map(() => [1, 0, 0]); this.poles ??= []; this.hinged = t;
    feet.forEach(([x, y, z, tilt], i) => {
      const J = R.legs[i], b = BONE.legs + i * 3, hind = i > 1;
      const root = hind ? from(hipsJ, hipsR, R.hips, J[0]) : from(chestJ, chestR, R.chest, J[0]);
      const footR = M3.euler(tilt, hind ? 0 : p.cy * 0.5), out = 1 + (wide - 1) * (hind ? 1 : clamp((0.95 - y) / 0.5) * (1 - clamp(this.grab[i ? 'b' : 'a'].k))), toe = [x * out + (hind ? 0 : p.hx), y, z];      // paws on the ground stand wide; a raised one goes where it is aimed
      let ankle = V.sub(toe, M3.vec(footR, V.sub(J[3], J[2]))); const reach = hind ? 0 : clamp(this.grab[i ? 'b' : 'a'].k), free = Math.max(this.move, clamp(reach * 6)) * (1 - smooth(0.55, 0.97, reach)) * (1 - clamp(reach * 3) * smooth(0.10, 0.36, ankle[2] - root[2])) * (1 - this.ball); if (free > 0.01) { const over = ankle[1] - root[1] + 0.30; ankle[1] -= free * 0.05 * Math.log1p(Math.exp(Math.min(over / 0.05, 20))); }      // a running leg folds only so far
      if (!hind && R.big > 0) {      // on a bulky cat the front paws rest on the belly and chest, not inside them
        for (const [j, rot, rest, y0, z0, z1, wide2, far] of [[spineJ, spineR, R.spine, 0.86 - R.sag, -0.34, 0.04, R.spread, R.girth], [chestJ, chestR, R.chest, 0.885, 0.10, 0.38, R.spread * 0.55, 0.42 + 0.08 * R.big]]) {
          const q = V.add(rest, M3.turn(rot, V.sub(ankle, j))), n = V.sub(q, [clamp(q[0], -wide2, wide2), y0, clamp(q[2], z0, z1)]), d = V.len(n); if (d < 0.05) continue;
          const over = far + 0.05 - d, by = 0.05 * Math.log1p(Math.exp(Math.min(over / 0.05, 20))) * clamp(R.big * 2.5) * (1 - clamp(reach * 1.4)); if (by > 0.002) ankle = V.add(ankle, M3.vec(rot, V.mul(n, by / d)));
        }
      }
      if (!hind) { const k = clamp(reach * 2.5); if (k > 0.01) ankle[2] += k * 0.05 * Math.log1p(Math.exp((0.27 - V.len(V.sub(ankle, root))) / 0.05)); }      // a reaching paw passes in front of the chest, not through the shoulder
      const l1 = V.len(V.sub(J[1], J[0])), l2 = V.len(V.sub(J[2], J[1])); let d = V.sub(ankle, root), L = V.len(d);
      const max = (l1 + l2) * 0.995, min = Math.abs(l1 - l2) + 0.05, use = clamp(L, min, max); d = V.mul(d, 1 / (L || 1));
      if (L > max) ankle = V.add(root, V.mul(d, max)); else if (L < min) ankle = V.add(root, V.mul(d, min));
      const a = (l1 * l1 - l2 * l2 + use * use) / (2 * use), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
      // Knees always bend forwards and elbows back, however far the leg swings: each leg has a hinge, which turns only gradually when the leg points straight out sideways
      const bend = hind ? 1 : -1, h1 = this.hinge[i], to = V.sub([1, 0, 0], V.mul(d, d[0])), g = lately; for (let r = 0; r < 3; r++) h1[r] += (to[r] - h1[r]) * g; let pole = V.mul(V.cross(h1, d), -bend); pole[0] += x * 0.25; pole = V.norm(V.sub(pole, V.mul(d, V.dot(pole, d))));
      // ...and a knee swings round its leg at a natural speed; it never jumps to the other side
      const old = this.poles[i]; if (old && gone < 0.2) { const flat = V.sub(old, V.mul(d, V.dot(old, d))); if (V.len(flat) > 0.05) { const o = V.norm(flat), side = V.cross(d, o), a = Math.atan2(V.dot(pole, side), V.dot(pole, o)), most = 13 * gone; if (Math.abs(a) > most) { const b = Math.sign(a) * most; pole = V.add(V.mul(o, Math.cos(b)), V.mul(side, Math.sin(b))); } } } this.poles[i] = pole;
      const knee = V.add(V.add(root, V.mul(d, a)), V.mul(pole, h));
      put(b, M3.arc(V.norm(V.sub(J[1], J[0])), V.norm(V.sub(knee, root))), root, J[0]);
      put(b + 1, M3.arc(V.norm(V.sub(J[2], J[1])), V.norm(V.sub(ankle, knee))), knee, J[1]);
      put(b + 2, footR, ankle, J[2]);
    });
    // Tail: each link follows the last with a travelling wave, and rests on the floor when it reaches it.
    let j = from(hipsJ, hipsR, R.hips, R.tail[0]); this.root = { j, G: still ? null : G, P, shift };
    for (let i = 0; i < TAIL_N; i++) {
      const rest = V.sub(R.tail[i + 1], R.tail[i]), len = V.len(rest), tp = this.tail[i].p, yaw = this.tail[i].y;
      let dir = V.norm(M3.vec(M3.euler(tp, -yaw), V.norm(rest))), next = V.add(j, V.mul(dir, len)); const floor = 0.105 * this.tailWidth();
      const rests = 1 - smooth(0.1, 0.9, Math.abs(roll)); if (rests > 0 && next[1] < floor) { const y = dir[1] + (Math.max((floor - j[1]) / len, -0.95) - dir[1]) * rests, hz = Math.hypot(dir[0], dir[2]) || 1, k = Math.sqrt(1 - Math.min(y * y, 0.95)) / hz; dir = V.norm([dir[0] * k, y, dir[2] * k]); next = V.add(j, V.mul(dir, len)); }
      put(BONE.tail + i, M3.arc(V.norm(rest), dir), j, R.tail[i]); j = next;
    }
    const mid = [(hipsJ[0] + chestJ[0]) / 2, (hipsJ[2] + neckJ[2]) / 2], up = this.hop + p.up;
    return { bones: B, soft: p.soft + this.style.soft, face: [Math.max(lid, this.wink * 0.8), lid, p.pupil, p.smile], gaze: this.gaze, mouth: clamp(p.mouth), lick: clamp(p.lick), desk: this.type.on, press: this.type.press, whisker: Math.sin(t * 9) * 0.012 * (this.pose === 'happy' ? 2 : 0.5),
      head: headJ, shadow: [mid[0], mid[1] + 0.02, 0.52 * (0.4 + 0.6 * R.girth / 0.345), 0.98], shadowAlpha: 0.34 * (1 - clamp(up * 0.8, 0, 0.6)) };
  }
  tailWidth() { return 1; }
}
