// Reads a cat's build from its photos: how round it is, and how long its legs, ears and tail are.
// Everything is a ratio between two parts of the same cat, because a photo has no scale of its own.
'use strict';
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The raw proportions one photo shows. Anything it does not show clearly is left out. */
function proportions(p) {
  const j = p.joints, m = { eyes: p.eyes }, front = p.faceOK && p.faceScore / p.eyes > 0.62;
  const ray = (s, d, max) => { let last = 0; for (let r = 0; r < max; r++) { if (p.inside(s[0] + d[0] * r, s[1] + d[1] * r)) last = r; else if (r - last > 4) break; } return last; };
  if (front && p.hasMask) {
    const e = [(j.left_eye[0] - j.right_eye[0]) / p.eyes, (j.left_eye[1] - j.right_eye[1]) / p.eyes], dn = [-e[1], e[0]], w = [];
    for (let k = -0.15; k <= 0.35; k += 0.05) { const at = n => [j[n][0] + dn[0] * p.eyes * k, j[n][1] + dn[1] * p.eyes * k], a = ray(at('left_eye'), e, p.eyes * 1.4), b = ray(at('right_eye'), [-e[0], -e[1]], p.eyes * 1.4); if (a < p.eyes * 1.3 && b < p.eyes * 1.3) w.push(a + b + p.eyes); }
    w.sort((a, b) => a - b); if (w.length > 3) m.face = w[w.length >> 1] / p.eyes;      // no clear edge when the body is behind the cheek
    const ears = ['left', 'right'].filter(s => j[s + '_ear_top'] && j[s + '_ear_bottom']).map(s => dist2(j[s + '_ear_top'], j[s + '_ear_bottom'])); if (ears.length) m.ears = Math.max(...ears) / p.eyes; if (j.left_ear_bottom && j.right_ear_bottom) m.span = dist2(j.left_ear_bottom, j.right_ear_bottom) / p.eyes;
  }
  const N = j.neck, B = j.tail_bottom; if (!p.hasMask) return m;
  // A paw that was not found is looked for straight below its knee
  const foot = k => { const n = j[k + '_knee']; if (j[k + '_paw'] || !n || !p.inside(...n)) return j[k + '_paw']; const r = ray(n, [0, 1], p.h); return [n[0], n[1] + r - 3, 0.3]; }, F4 = Object.fromEntries(['left_front', 'right_front', 'left_back', 'right_back'].map(k => [k, foot(k)])), paws = Object.values(F4).filter(Boolean);
  if (N && B && paws.length >= 2) {
    const L = dist2(N, B), d = [(B[0] - N[0]) / L, (B[1] - N[1]) / L]; let up = [d[1], -d[0]]; const side = paws.reduce((s, q) => s + (q[0] - N[0]) * up[0] + (q[1] - N[1]) * up[1], 0); if (side > 0) up = up.map(v => -v);
    const low = Math.max(...paws.map(q => q[1])), slope = Math.abs(d[1]), down = up.map(v => -v), rows = []; m.slope = slope; m.L = L; m.sunk = (low - B[1]) / Math.max(low - N[1], 1);      // how high the tail starts, compared with the throat: low when sitting
    for (let t = 0.3; t <= 0.86; t += 0.04) { const s = [N[0] + d[0] * L * t, N[1] + d[1] * L * t]; if (p.inside(...s)) rows.push([t, ray(s, up, L), ray(s, down, L * 1.4)]); }
    if (rows.length > 6) {
      const back = rows.map(r => r[1]).sort((a, b) => a - b); m.arch = back[Math.floor(back.length * 0.8)] / L;
      if (m.sunk > 0.55) {      // standing or walking: the belly shows between the legs
        const deep = q => (q[0] - N[0]) * down[0] + (q[1] - N[1]) * down[1], along = q => ((q[0] - N[0]) * d[0] + (q[1] - N[1]) * d[1]) / L, pair = k => { const l = ['left_' + k, 'right_' + k].map(n => F4[n]).filter(Boolean); return l.length ? [Math.max(...l.map(deep)), l.reduce((s, q) => s + along(q), 0) / l.length] : null; };
        const F = pair('front') || pair('back'), H = pair('back') || F, floor = t => { const k = clamp((t - F[1]) / ((H[1] - F[1]) || 1)); return F[0] + (H[0] - F[0]) * k; };
        const open = rows.filter(r => r[2] < floor(r[0]) * 0.86); if (open.length > 2) { const mid = (l, k) => [...l].sort((a, b) => a - b)[Math.floor(l.length * k)]; m.pose = 'stand'; m.feet = paws.every(q => q[1] < p.h * 0.975); m.depth = mid(open.map(r => r[1] + r[2]), 0.6) / L; m.legs = mid(open.map(r => floor(r[0]) - r[2]), 0.5) / L; } else m.pose = m.sunk < 0.8 ? 'sit' : 'low';
      } else { m.pose = 'sit'; }
    }
  }
  // A yardstick on the head that does not change much as the head turns: from between the ears down to the nose
  { const e = ['left_ear_bottom', 'right_ear_bottom'].map(k => j[k]).filter(Boolean); if (e.length && j.nose) { const c = [0, 1].map(i => e.reduce((s, q) => s + q[i], 0) / e.length); m.headV = dist2(c, j.nose); } }
  // The body's outline without head and tail
  if (N) {
    const base = paws.length ? [paws.reduce((a, q) => a + q[0], 0) / paws.length, Math.max(...paws.map(q => q[1]))] : null, w = [];
    if (base && base[1] - N[1] > 20) for (let k = 0.2; k <= 0.65; k += 0.025) { const at = [N[0] + (base[0] - N[0]) * k, N[1] + (base[1] - N[1]) * k]; if (p.inside(...at)) w.push(ray(at, [1, 0], p.w) + ray(at, [-1, 0], p.w)); }
    if (w.length > 8) { w.sort((a, b) => a - b); m.girth = w[Math.floor(w.length * 0.7)]; m.tall = base[1] - N[1]; }
    // Sitting face-on, with no tail in sight. A lying cat is told apart by its nose being close to its paws
    const fore = [F4.left_front, F4.right_front].filter(Boolean); if (!m.pose && front && m.girth && fore.length && j.nose && m.headV) { const low = Math.max(...fore.map(q => q[1])), up = (low - j.nose[1]) / m.headV; if (up > 2.4 && up < 6 && low < p.h * 0.985) m.pose = 'front'; }
  }
  if (B && j.tail_middle && j.tail_top) {
    m.tail = (dist2(B, j.tail_middle) + dist2(j.tail_middle, j.tail_top)) / (m.L || 1e9);
    const a = [B, j.tail_top].map((q, i) => i ? q[0] - B[0] : 0), q = j.tail_middle, dx = j.tail_top[0] - B[0], dy = j.tail_top[1] - B[1], l = Math.hypot(dx, dy) || 1, n = [-dy / l, dx / l]; m.tailWidth = p.inside(...q) ? 2 * Math.min(ray(q, n, 90), ray(q, [-n[0], -n[1]], 90)) / (m.L || 1e9) : undefined;
  }
  return m;
}

// What an ordinary cat measures, from about forty photos of real cats
const USUAL = { depth: 0.505, gap: 0.52, height: 0.79, arch: 0.32, girth: 1.0, front: 0.85, face: 2.45, span: 1.66, ear: 0.52, tail: 0.68, tailWidth: 0.09 };

/** In a photo even a very fat cat measures only a third wider than usual, because its outline is mostly fur and legs. Past "sturdy", each step counts double. */
const plump = c => c > 1.1 ? 1.1 + (c - 1.1) * 2.1 : c;

/** Combines all photos into a body shape. `seen` says what could really be read; the rest keeps the neutral value. */
function readBuild(photos) {
  const shape = { ...DEFAULT_SHAPE }, seen = {}, votes = [], legs = [], L = (v, k) => Math.log(v / USUAL[k]), P = photos.map(p => [p, proportions(p)]);
  P.forEach(([p, m], i) => {
    if (m.pose === 'stand' && m.slope < 0.6) {
      // Standing at an angle hides some of its length, which shows as a cat too tall for its length. The gap under the belly is not affected.
      const gap = m.legs / m.depth, turned = Math.max(1, (m.depth + m.legs) / USUAL.height), D = L(m.depth / turned, 'depth'), s = m.feet || gap > USUAL.gap ? 1.6 * D - 0.55 * L(gap, 'gap') : 1.9 * D; votes.push([1 + s * (s > 0 ? 0.5 : 0.6), turned > 1.25 ? 0.7 : 1, i]);
      if (m.feet) legs.push(gap > 0.6 ? 1 + 0.5 * L(gap, 'gap') : 1 + 3 * Math.min(0, L(m.depth + m.legs, 'height') + 0.06));
    } else if (m.pose === 'sit' && m.girth) {
      const w = L(m.girth / m.tall, 'girth'), s = m.slope < 0.8 && m.arch ? (w + 0.5 * L(m.arch, 'arch')) / 2 : w; votes.push([1 + 0.75 * s, m.slope < 0.8 ? 0.7 : 0.5, i]);
    } else if (m.pose === 'front' && m.girth / m.tall < 2.4) votes.push(      // wider than that is a cat lying down
      [1 + 0.75 * L(m.girth / m.tall, 'front'), 0.8, i]);
  });
  const F = P.filter(([p, m]) => m.span).sort((a, b) => b[0].faceScore - a[0].faceScore)[0];
  if (F) {
    const m = F[1], e = m.ears ? L(m.ears / m.span, 'ear') : 0, apart = L(m.span, 'span'), wide = e > 0.12 ? Math.min(apart, 0) : apart, edge = m.face ? L(m.face, 'face') : wide; shape.face = 1 + 0.55 * (wide + edge) / 2;      // big ears stand further apart on any head
    shape.ears = Math.exp(0.7 * e); seen.face = true;
    const v = 1 + 0.7 * wide, big = Math.max(0, ...votes.map(q => q[0])) > 1.15 && v < 1.15; votes.push([v, big ? 0.08 : 0.4, -1]);      // a broad head usually sits on a sturdy body; in a close-up it is the only clue. A narrow one proves nothing: weight shows on the body first
  }
  if (votes.length) { const W = votes.reduce((s, v) => s + v[1], 0), c = votes.reduce((s, v) => s + v[0] * v[1], 0) / W, sure = Math.min(1, Math.max(...votes.map(v => v[1])) + 0.2); shape.chub = plump(1 + (c - 1) * sure); const best = [...votes].sort((a, b) => b[1] - a[1])[0]; seen.body = best[2] >= 0; seen.photo = best[2]; }
  if (legs.length) { shape.legs = legs.reduce((a, b) => a + b, 0) / legs.length; seen.legs = true; }
  const T = P.map(p => p[1]).filter(m => m.tail && m.pose)[0];
  if (T) {
    if (T.pose === 'stand') { const t = L(T.tail, 'tail'); shape.tail = 1 + Math.sign(t) * Math.max(0, Math.abs(t) - 0.3) * 0.9; seen.tail = true; }      // tails curl, so only a clear difference counts
    if (T.tailWidth) { shape.tailWidth = 1 + 0.8 * L(Math.min(T.tailWidth, T.headV ? T.tailWidth * T.L / T.headV / 5 : 9), 'tailWidth'); seen.brush = true; }
  }
  if (shape.tailWidth > 1.25 && shape.chub > 1.1) shape.chub = 1.1 + (shape.chub - 1.1) * 0.5;      // with a bushy tail, much of that outline is fur
  const read = { ...shape }; for (const [k, a, b, share] of LIMITS) shape[k] = !Number.isFinite(shape[k]) ? 1 : Math.round(clamp(1 + (shape[k] - 1) * share, a, b) * 100) / 100;
  return { shape, read, seen, fur: seen.brush && read.tailWidth > 1.3 ? 0.075 : 0.055 };
}
// Every cat keeps nearly the same proportions, so they all look like one family: mostly the body gets slimmer or fatter,
// and past "round" the cheeks, head and legs fill out with it (see model.js). Leg thickness and head size cannot be read from a photo; they are for the owner.
// For each part: the smallest, the largest, and how much of what the photo shows is used.
const LIMITS = [['chub', 0.82, 1.8, 0.9], ['legs', 0.8, 1.06, 0.45], ['limbs', 0.85, 1.35, 1], ['head', 0.92, 1.18, 1], ['face', 0.96, 1.1, 0.45], ['ears', 0.86, 1.12, 0.4], ['tail', 0.75, 1.1, 0.5], ['tailWidth', 0.85, 1.35, 0.6]];

/** The build in words, for example "a sturdy body, short legs and small ears". */
function describeBuild(s, seen) {
  const of = (v, ...l) => l.find(([to]) => v < to)?.[1], w = [T(`${of(s.chub, [0.85, 'a slim'], [0.94, 'a slender'], [1.07, 'an average'], [1.2, 'a sturdy'], [1.42, 'a round'], [9, 'a very bulky'])} body`)];
  if (seen.legs) w.push(of(s.legs, [0.72, 'short legs'], [1.12, ''], [9, 'long legs'])); if (seen.face) w.push(of(s.ears, [0.86, 'small ears'], [1.13, ''], [9, 'big ears']), of(s.face, [0.94, 'a narrow face'], [1.06, ''], [9, 'a broad face']));
  if (seen.tail) w.push(of(s.tail, [0.8, 'a short tail'], [9, ''])); if (seen.brush) w.push(of(s.tailWidth, [1.3, ''], [9, 'a bushy tail'])); return listed(w.filter(Boolean).map(q => T(q)));
}
