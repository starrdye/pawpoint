// Turns photos into a coat. Each photo is lined up with the model using the joints Apple's Vision
// framework found (eyes, nose, ears, legs, tail), then its colours are transferred across.
'use strict';
const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That photo could not be read.')); i.src = src; });
const lum = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const median = a => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
const medianColour = l => l.length ? [0, 1, 2].map(i => median(l.map(c => c[i]))) : null;
const mixC = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const distC = (a, b) => Math.hypot((a[0] - b[0]) * 0.8, a[1] - b[1], (a[2] - b[2]) * 0.6);

/** A photo at working size, with the background removed and its brightness evened out. */
class CatPhoto {
  static async from(a) {
    const p = new CatPhoto(), im = await loadImage(a.image), k = Math.min(1, 720 / Math.max(a.width, a.height));
    p.w = Math.round(a.width * k); p.h = Math.round(a.height * k); p.src = a.image; p.species = a.species || null;
    const c = document.createElement('canvas'); c.width = p.w; c.height = p.h; const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0, p.w, p.h); const px = g.getImageData(0, 0, p.w, p.h).data;
    p.rgb = new Float32Array(p.w * p.h * 3); for (let i = 0; i < p.w * p.h; i++) for (let j = 0; j < 3; j++) p.rgb[i * 3 + j] = px[i * 4 + j];
    p.mask = new Uint8Array(p.w * p.h).fill(1); p.hasMask = !!a.mask;
    if (a.mask) { g.drawImage(await loadImage(a.mask), 0, 0, p.w, p.h); const m = g.getImageData(0, 0, p.w, p.h).data; for (let i = 0; i < p.mask.length; i++) p.mask[i] = m[i * 4] > 128 ? 1 : 0; }
    p.joints = {}; for (const [n, v] of Object.entries(a.joints || {})) if (v[2] > 0.25) p.joints[n.replace('animal_joint_', '').replace('heck', 'neck')] = [v[0] * k, v[1] * k, v[2]];
    p.k = k; p.tone(); p.measure(); return p;
  }
  /** Lifts dim photos so a white cat stays white, without changing its hue. */
  tone() {
    const L = []; for (let i = 0; i < this.mask.length; i += 7) if (this.mask[i]) L.push(lum([this.rgb[i * 3], this.rgb[i * 3 + 1], this.rgb[i * 3 + 2]]));
    if (!L.length) return; L.sort((a, b) => a - b); const hi = L[Math.floor(L.length * 0.97)];
    const gain = clamp(232 / Math.max(hi, 1), 1, 1.45);          // capped, so a black cat is not turned grey
    const use = hi < 110 ? 1.08 : gain;
    for (let i = 0; i < this.rgb.length; i += 3) {
      let c = [0, 1, 2].map(j => 255 * (1 - Math.pow(1 - Math.min(this.rgb[i + j] * use, 255) / 255, 1.10)));
      const l = lum(c); for (let j = 0; j < 3; j++) this.rgb[i + j] = clamp(l + (c[j] - l) * 1.12, 0, 255);
    }
  }
  measure() {
    const j = this.joints; this.faceOK = !!(j.left_eye && j.right_eye && j.nose); this.view = null;
    if (!this.faceOK) return;
    const mid = [(j.left_eye[0] + j.right_eye[0]) / 2, (j.left_eye[1] + j.right_eye[1]) / 2], d = this.eyes = Math.hypot(j.left_eye[0] - j.right_eye[0], j.left_eye[1] - j.right_eye[1]);
    const nose = Math.hypot(j.nose[0] - mid[0], j.nose[1] - mid[1]); this.head = [mid[0] * 0.75 + j.nose[0] * 0.25, mid[1] * 0.75 + j.nose[1] * 0.25, Math.max(d, nose * 1.15) * 1.42];
    this.faceScore = d * Math.min(1, d / (nose * 1.1 + 1)) * j.nose[2];
    const rump = j.tail_bottom || j.tail_top;      // Apple's names: tail_bottom is where the tail meets the body, tail_top is its tip
    if (j.neck && rump) {
      const dx = j.neck[0] - rump[0], span = Math.hypot(dx, j.neck[1] - rump[1]);
      if (span > this.head[2] * 0.9 && Math.abs(dx) > this.head[2] * 0.55) { this.view = dx > 0 ? 'right' : 'left'; this.sideScore = Math.abs(dx) * Math.min(j.neck[2], rump[2] + 0.3); }
    }
  }
  inside(x, y) { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < this.w && y < this.h && this.mask[y * this.w + x] === 1; }
  around(x, y, r, test) {
    const out = []; for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++)
      if (Math.hypot(i - x, j - y) <= r && this.inside(i, j)) { const o = (j * this.w + i) * 3, c = [this.rgb[o], this.rgb[o + 1], this.rgb[o + 2]]; if (!test || test(c)) out.push(c); }
    return out;
  }
  /** The photo with everything unwanted replaced by the nearest wanted colours. */
  filled(keep) {
    const { w, h } = this, base = { w, h, c: new Float32Array(w * h * 4) }, E = 3;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; let ok = this.mask[i] && keep(x, y);
      if (ok && this.hasMask) ok = (x < E || this.mask[i - E]) && (x >= w - E || this.mask[i + E]) && (y < E || this.mask[i - E * w]) && (y >= h - E || this.mask[i + E * w]);
      if (ok) { for (let j = 0; j < 3; j++) base.c[i * 4 + j] = this.rgb[i * 3 + j]; base.c[i * 4 + 3] = 1; }
    }
    return fillHoles(base);
  }
}

/** Fills empty pixels from ever-coarser averages of their surroundings. */
function fillHoles(base) {
  const levels = [base];
  while (levels.at(-1).w > 1 || levels.at(-1).h > 1) {
    const a = levels.at(-1), w = Math.max(1, a.w + 1 >> 1), h = Math.max(1, a.h + 1 >> 1), c = new Float32Array(w * h * 4);
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const s = (y * a.w + x) * 4, d = ((y >> 1) * w + (x >> 1)) * 4, k = a.c[s + 3]; if (k) { for (let j = 0; j < 3; j++) c[d + j] += a.c[s + j] * k; c[d + 3] += k; } }
    for (let i = 0; i < c.length; i += 4) if (c[i + 3]) { for (let j = 0; j < 3; j++) c[i + j] /= c[i + 3]; c[i + 3] = Math.min(1, c[i + 3]); }
    levels.push({ w, h, c });
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const a = levels[l], b = levels[l + 1];
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const s = (y * a.w + x) * 4; if (a.c[s + 3] < 1) { const q = sample(b, x / 2 - 0.25, y / 2 - 0.25), k = a.c[s + 3]; for (let j = 0; j < 3; j++) a.c[s + j] = a.c[s + j] * k + q[j] * (1 - k); a.c[s + 3] = 1; } }
  }
  return base;
}
function sample(im, x, y) {
  x = clamp(x, 0, im.w - 1); y = clamp(y, 0, im.h - 1); const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, i2 = Math.min(i + 1, im.w - 1), j2 = Math.min(j + 1, im.h - 1), o = [0, 0, 0];
  for (const [p, q, k] of [[i, j, (1 - a) * (1 - b)], [i2, j, a * (1 - b)], [i, j2, (1 - a) * b], [i2, j2, a * b]]) { const s = (q * im.w + p) * 4; for (let c = 0; c < 3; c++) o[c] += im.c[s + c] * k; }
  return o;
}

/** Best straight-line fit between two sets of points, then a local nudge so every landmark lands exactly. */
function warp(pairs) {
  const W = pairs.reduce((s, p) => s + p.w, 0), mean = k => [0, 1].map(i => pairs.reduce((s, p) => s + p[k][i] * p.w, 0) / W), ma = mean('from'), mb = mean('to');
  let xx = 0, xy = 0, yy = 0; const T = [0, 0, 0, 0]; let re = 0, im = 0, vv = 0;
  for (const p of pairs) {
    const a = p.from[0] - ma[0], b = p.from[1] - ma[1], u = p.to[0] - mb[0], v = p.to[1] - mb[1], w = p.w;
    xx += w * a * a; xy += w * a * b; yy += w * b * b; T[0] += w * u * a; T[1] += w * u * b; T[2] += w * v * a; T[3] += w * v * b;
    // Similarity fit (photo y points down, model y points up)
    re += w * (u * a - v * b); im += w * (u * b + v * a); vv += w * (a * a + b * b);
  }
  const cs = re / vv, sn = im / vv, S = [cs, sn, sn, -cs], r = vv * 0.10;       // lean towards the similarity fit
  xx += r; yy += r; T.forEach((_, i) => T[i] += r * S[i]);
  const D = xx * yy - xy * xy, A = [(T[0] * yy - T[1] * xy) / D, (T[1] * xx - T[0] * xy) / D, (T[2] * yy - T[3] * xy) / D, (T[3] * xx - T[2] * xy) / D];
  const lin = q => { const a = q[0] - ma[0], b = q[1] - ma[1]; return [mb[0] + A[0] * a + A[1] * b, mb[1] + A[2] * a + A[3] * b]; };
  const rest = pairs.map(p => { const l = lin(p.from); return [p.to[0] - l[0], p.to[1] - l[1]]; });
  return q => { const l = lin(q); let s = 0.6, x = 0, y = 0; pairs.forEach((p, i) => { const d = (q[0] - p.from[0]) ** 2 + (q[1] - p.from[1]) ** 2, w = p.w * 0.02 / (d + 0.0008); s += w; x += w * rest[i][0]; y += w * rest[i][1]; }); return [l[0] + x / s, l[1] + y / s]; };
}

class Coat {
  constructor() { this.data = new Uint8ClampedArray(ATLAS_W * ATLAS_H * 4).fill(255); }
  offset(name, x, y) { const i = TILES[name].i; return ((Math.floor(i / 3) * TILE + y) * ATLAS_W + (i % 3) * TILE + x) * 4; }
  get(name, p) { const t = TILES[name], x = clamp(Math.floor(t.u(p) * TILE), 0, TILE - 1), y = clamp(Math.floor(t.v(p) * TILE), 0, TILE - 1), o = this.offset(name, x, y); return [this.data[o], this.data[o + 1], this.data[o + 2]]; }
  each(name, f) { for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) { const o = this.offset(name, x, y), c = f(TILES[name].at((x + 0.5) / TILE, (y + 0.5) / TILE), o); if (c) for (let j = 0; j < 3; j++) this.data[o + j] = c[j]; } }
  tile(name) { const c = new Float32Array(TILE * TILE * 4); this.each(name, (p, o) => { const i = (o / 4 % ATLAS_W % TILE + (Math.floor(o / 4 / ATLAS_W) % TILE) * TILE) * 4; for (let j = 0; j < 3; j++) c[i + j] = this.data[o + j]; c[i + 3] = 1; }); return { w: TILE, h: TILE, c }; }
  /** Edge-keeping smoothing: calms hair and noise but leaves the borders of markings crisp. */
  soften(name, R) {
    const { c } = this.tile(name), S = TILE, sum = [0, 1, 2, 3].map(() => new Float64Array((S + 1) * (S + 1)));
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, l = lum([c[i], c[i + 1], c[i + 2]]), v = [c[i], c[i + 1], c[i + 2], l * l]; for (let j = 0; j < 4; j++) sum[j][(y + 1) * (S + 1) + x + 1] = v[j] + sum[j][y * (S + 1) + x + 1] + sum[j][(y + 1) * (S + 1) + x] - sum[j][y * (S + 1) + x]; }
    const box = (j, x0, y0, x1, y1) => sum[j][y1 * (S + 1) + x1] - sum[j][y0 * (S + 1) + x1] - sum[j][y1 * (S + 1) + x0] + sum[j][y0 * (S + 1) + x0];
    let n = 0; this.each(name, () => {
      const x = n % S, y = Math.floor(n++ / S); let best = 1e18, out = null;
      for (const [a, b] of [[-R, -R], [0, -R], [-R, 0], [0, 0]]) {
        const x0 = clamp(x + a, 0, S - 1), y0 = clamp(y + b, 0, S - 1), x1 = clamp(x + a + R + 1, 1, S), y1 = clamp(y + b + R + 1, 1, S), k = (x1 - x0) * (y1 - y0), m = [0, 1, 2].map(j => box(j, x0, y0, x1, y1) / k), va = box(3, x0, y0, x1, y1) / k - lum(m) ** 2;
        if (va < best) { best = va; out = m; }
      } return out;
    });
  }
  /** Paints a round dab around a point on the resting cat. */
  dab(p, n, radius, colour, mirror) {
    const hits = [], head = p[1] > 1.12 && p[2] > 0.36; if (p[2] > -0.38 && p[2] < 0.24 && p[1] < 0.57) p = [p[0], 0.57, p[2]];      // a round belly takes its colour from here
    if (head) hits.push(p[2] - HEAD[2] + 0.22 * n[2] > 0 ? 'face' : 'nape');
    else { hits.push(p[0] > 0 ? 'left' : 'right'); if (n[1] > 0.55) hits.push('back'); if (n[2] > 0.35 && p[2] > 0.2) hits.push('chest'); if (Math.abs(p[0]) < radius * 0.6) hits.push(p[0] > 0 ? 'right' : 'left'); }
    for (const name of hits) this.each(name, (q, o) => {
      const d = name === 'left' || name === 'right' ? Math.hypot(q[1] - p[1], q[2] - p[2]) : name === 'back' ? Math.hypot(q[0] - p[0], q[2] - p[2]) : Math.hypot(q[0] - p[0], q[1] - p[1]);
      const k = 1 - smooth(radius * 0.75, radius, d); return k > 0 ? mixC([this.data[o], this.data[o + 1], this.data[o + 2]], colour, k) : null;
    });
    if (mirror) this.dab([-p[0], p[1], p[2]], [-n[0], n[1], n[2]], radius, colour, false);
  }
  clone() { const c = new Coat(); c.data.set(this.data); return c; }
}

// Smooth random patches, used only where no photo shows that part of the cat.
function patches(seed) {
  const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = smooth(0, 1, x - i), b = smooth(0, 1, y - j); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  return (x, y) => n(x, y) * 0.68 + n(x * 2.1 + 9, y * 2.1) * 0.32;
}
/** Groups colours into a few main ones, with how common each is. */
function palette(list, k = 3) {
  if (!list.length) return []; let C = []; const s = [...list].sort((a, b) => lum(a) - lum(b)); for (let i = 0; i < k; i++) C.push(s[Math.floor((i + 0.5) / k * s.length)]);
  let G; for (let it = 0; it < 12; it++) { G = C.map(() => []); for (const c of list) { let b = 0; C.forEach((m, i) => { if (distC(c, m) < distC(c, C[b])) b = i; }); G[b].push(c); } C = C.map((m, i) => G[i].length ? [0, 1, 2].map(j => G[i].reduce((a, c) => a + c[j], 0) / G[i].length) : m); }
  let out = C.map((c, i) => ({ c, n: G[i].length / list.length })).filter(x => x.n > 0.06).sort((a, b) => b.n - a.n); const keep = [];
  for (const x of out) { const near = keep.find(q => distC(q.c, x.c) < 38); if (near) { near.c = mixC(near.c, x.c, x.n / (x.n + near.n)); near.n += x.n; } else keep.push(x); }
  return keep;
}

/** The fur at both edges of the body in a photo taken from the front: the nearest thing it shows to the cat's sides.
 *  Returns the colours, and how often light and dark take turns across them (many turns = stripes). */
function flanks(p) {
  if (!p.hasMask || !p.head) return null; const j = p.joints, [hx, hy, hr] = p.head, N = j.neck || [hx, hy + hr * 0.9], feet = ['left_front_paw', 'right_front_paw'].map(k => j[k]).filter(Boolean), out = [], rows = [], s = Math.max(2, Math.round(p.eyes / 14));
  const base = feet.length ? [feet.reduce((a, q) => a + q[0], 0) / feet.length, Math.max(...feet.map(q => q[1]))] : [N[0], Math.min(p.h - 1, N[1] + hr * 2.4)]; if (base[1] - N[1] < hr * 0.5) return null;
  const at = (x, y) => { const c = [0, 0, 0]; let n = 0; for (let b = -s; b <= s; b += s) for (let a = -s; a <= s; a += s) if (p.inside(x + a, y + b)) { const o = (Math.round(y + b) * p.w + Math.round(x + a)) * 3; for (let i = 0; i < 3; i++) c[i] += p.rgb[o + i]; n++; } return n > 6 ? c.map(v => v / n) : null; };
  for (let t = 0.12; t < 0.86; t += 0.025) {
    const y = N[1] + (base[1] - N[1]) * t, mid = N[0] + (base[0] - N[0]) * t; if (!p.inside(mid, y)) continue;
    for (const d of [1, -1]) { let far = 0; for (let r = 0; r < p.w; r++) if (p.inside(mid + d * r, y)) far = r; else if (r - far > 5) break; const row = []; if (far < hr * 0.35) continue;
      for (let r = far * 0.58; r < far - s * 3; r += s) { const x = mid + d * r; if (Math.hypot(x - hx, y - hy) < hr * 1.12) continue; const c = at(x, y); if (c) row.push(c); } if (row.length > 5) { rows.push(row); out.push(...row); } }
  }
  if (out.length < 120) return null; let turns = 0, wide = 0;
  // Slow changes across a row are light and shade; only quick ones are markings
  for (const row of rows) { const L = row.map(lum), R = Math.max(3, Math.round(p.eyes * 0.28 / s)), dev = L.map((v, i) => { const q = L.slice(Math.max(0, i - R), i + R + 1); return v / (q.reduce((a, b) => a + b, 0) / q.length) - 1; }); let was = 0; for (const v of dev) { const k = v > 0.07 ? 1 : v < -0.07 ? -1 : 0; if (k && k !== was) { if (was) turns++; was = k; } } wide += row.length * s / p.eyes; }
  return { colours: out, turns: turns / wide };
}

/** photos: CatPhoto[]. Returns the coat, eye/nose colours and notes about anything that had to be guessed. */
function makeCoat(photos, rig, opts = {}) {
  const coat = new Coat(), notes = [], faces = photos.filter(p => p.faceOK).sort((a, b) => b.faceScore - a.faceScore), F = faces[0];
  if (!F) throw new Error('I could not find a cat\'s face in these photos.');
  const J = F.joints, hx = 0, hy = HEAD[1], look = {};

  // ---------- Face ----------
  const E = opts.shape?.ears || 1, X = rig.earX, pairs = [], add = (n, m, w = 1) => { if (J[n]) pairs.push({ from: m, to: J[n], w }); };
  add('left_eye', [0.205, hy + 0.005], 3); add('right_eye', [-0.205, hy + 0.005], 3); add('nose', [0, hy - 0.15], 3);
  for (const [s, m] of [['left', 1], ['right', -1]]) { add(s + '_ear_top', [m * (X + 0.13 * E), hy + 0.24 + 0.42 * E]); add(s + '_ear_middle', [m * (X + 0.07 * E), hy + 0.25 + 0.21 * E]); add(s + '_ear_bottom', [m * (X + 0.01), hy + 0.27], 0.7); }
  add('neck', [0, hy - 0.47], 0.4);
  const ex = [(J.left_eye[0] - J.right_eye[0]), (J.left_eye[1] - J.right_eye[1])], el = Math.hypot(...ex), eu = ex.map(v => v / el);
  if (F.hasMask) for (const [n, s] of [['left_eye', 1], ['right_eye', -1]]) { let r = 0; while (r < el * 1.1 && F.inside(J[n][0] + eu[0] * s * r, J[n][1] + eu[1] * s * r)) r++; if (r > el * 0.12) pairs.push({ from: [s * 0.50 * (opts.shape?.face || 1), hy - 0.02], to: [J[n][0] + eu[0] * s * (r - 3), J[n][1] + eu[1] * s * (r - 3)], w: 0.6 }); }
  const toFace = warp(pairs), faceImg = F.filled(() => true);
  coat.each('face', p => sample(faceImg, ...toFace([p[0], p[1]])));

  // Eye, nose and inner-ear colours, read before those spots are covered with fur
  const iris = n => { // The iris is the colourful part that least resembles the fur around the eye
    const fur = F.around(J[n][0], J[n][1], el * 0.44).filter((_, i) => i % 5 === 0), furs = palette(fur, 4), sat = c => Math.max(...c) - Math.min(...c), hue = c => { const l = lum(c) || 1; return [c[0] / l, c[1] / l, c[2] / l]; };
    const odd = c => Math.min(...furs.map(q => { const a = hue(c), b = hue(q.c); return Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] - b[2]) * 0.5); }));
    const l = F.around(J[n][0], J[n][1], el * 0.15, c => lum(c) > 45 && lum(c) < 225), score = c => sat(c) / 255 + odd(c) * 0.9; l.sort((a, b) => score(b) - score(a)); const m = medianColour(l.slice(0, Math.max(6, Math.floor(l.length * 0.3)))); if (!m || l.length <= 8 || sat(m) <= 26) return null; m.sure = odd(m); return m; };
  const vivid = c => { const l = lum(c), t = clamp(150 / l, 1, 1.7); return c.map(v => clamp((l + (v - l) * 1.25) * t / 255)); };
  let a = iris('left_eye'), b = iris('right_eye'); if (a && b && distC(a, b) > 75) { if (a.sure < b.sure * 0.6) a = null; else if (b.sure < a.sure * 0.6) b = null; }      // a closed or shaded eye shows only fur, which is not a second eye colour
  if (!a && !b) notes.push(() => T('The eye colour was hard to read, so please check it.'));
  if (a && b && distC(a, b) > 75) { look.eye = vivid(a); look.eye2 = vivid(b); } else look.eye = a || b ? vivid(a && b ? mixC(a, b, 0.5) : a || b) : [0.78, 0.62, 0.22];
  const ns = medianColour(F.around(J.nose[0], J.nose[1], Math.max(3, el * 0.075))); look.nose = ns ? mixC(ns, lum(ns) > 85 ? [232, 140, 135] : [50, 38, 40], 0.35).map(v => v / 255) : [0.86, 0.52, 0.52];
  const es = ['left_ear_middle', 'right_ear_middle'].filter(n => J[n]).flatMap(n => F.around(J[n][0], J[n][1], el * 0.08)), ec = medianColour(es); look.earIn = ec ? mixC(ec, [240, 176, 168], 0.6).map(v => v / 255) : [0.93, 0.68, 0.66];

  // Replace the photographed eyes and nose with surrounding fur; the model draws its own
  const im = coat.tile('face'), ppu = TILE / 1.4;
  for (const [x, y, rx, ry] of [[0.205, 0.005, 0.158, 0.150], [-0.205, 0.005, 0.158, 0.150], [0, -0.155, 0.070, 0.058]]) { const cx = (x + 0.7) * ppu, cy = (hy + y - 1) * ppu; for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) if (((i - cx) / (rx * ppu)) ** 2 + ((j - cy) / (ry * ppu)) ** 2 < 1) im.c.fill(0, (j * TILE + i) * 4, (j * TILE + i) * 4 + 4); }
  fillHoles(im); let n = 0; coat.each('face', () => { const i = n++ * 4; return [im.c[i], im.c[i + 1], im.c[i + 2]]; });
  coat.soften('face', 4);

  // ---------- Body ----------
  const S = opts.side === 'guess' ? null : photos.filter(p => p.view && !(typeof proportions === 'function' && proportions(p).pose === 'front')).sort((x, y) => y.sideScore - x.sideScore)[0], notHead = p => (x, y) => !p.head || Math.hypot(x - p.head[0], y - p.head[1]) > p.head[2] * 0.98;
  const front = photos.filter(p => p.joints.neck && (p.joints.left_front_paw || p.joints.right_front_paw)).sort((x, y) => (y.joints.left_front_paw ? 1 : 0) + (y.joints.right_front_paw ? 1 : 0) - (x.joints.left_front_paw ? 1 : 0) - (x.joints.right_front_paw ? 1 : 0) || y.eyes - x.eyes)[0];
  const near = (P, q, r) => medianColour(P.around(q[0], q[1], r)), topHead = []; for (let x = -0.4; x <= 0.4; x += 0.02) for (let y = 0.14; y < 0.6; y += 0.02) if (y < 0.36 || Math.abs(x) > 0.24) topHead.push(coat.get('face', [x, hy + y, 1]));
  let chest = J.neck && near(F, [J.neck[0], J.neck[1] + el * 0.35], el * 0.3) || coat.get('face', [0, hy - 0.4, 1]), paw = null;
  if (front) { const q = front.joints, l = ['left_front_paw', 'right_front_paw'].filter(k => q[k]).flatMap(k => front.around(q[k][0], q[k][1] - 2, (front.eyes || 40) * 0.2)); paw = medianColour(l); chest = near(front, [q.neck[0], q.neck[1] + (front.eyes || 40) * 0.45], (front.eyes || 40) * 0.35) || chest; }
  const crown = medianColour([...topHead]), plain = p => mixC(chest, paw || chest, smooth(0.6, 0.2, p[1]));
  coat.each('chest', plain);
  if (front) {
    const q = front.joints, P = []; const put = (n, m, w = 1) => q[n] && P.push({ from: m, to: q[n], w }); put('neck', [0, 1.12], 2);
    for (const [s, m] of [['left', 1], ['right', -1]]) { put(s + '_front_elbow', [m * 0.2, 0.55]); put(s + '_front_knee', [m * 0.19, 0.24]); put(s + '_front_paw', [m * 0.19, 0.08], 1.5); }
    if (P.length >= 4) { const f = warp(P), img = front.filled(notHead(front)); coat.each('chest', p => sample(img, ...f([p[0], p[1]]))); }
  }
  if (S) {
    const q = S.joints, v = S.view, o = v === 'left' ? 'right' : 'left', P = [], pick = n => q[v + n] && (!q[o + n] || q[v + n][2] >= q[o + n][2] - 0.25) ? q[v + n] : q[o + n], put = (t, m, w = 1) => t && P.push({ from: m, to: t, w });
    put(q.neck, [0.60, 1.0], 1.5); put(pick('_front_elbow'), [0.36, 0.56]); put(pick('_front_knee'), [0.40, 0.24]); put(pick('_front_paw'), [0.54, 0.08]);
    put(pick('_back_elbow'), [-0.40, 0.62]); put(pick('_back_knee'), [-0.62, 0.32]); put(pick('_back_paw'), [-0.54, 0.08]); const rump = q.tail_bottom || q.tail_top; put(rump, [-0.80, 1.0], 1.5);
    const T = t => { const r = rig.tail, k = t * (r.length - 1), i = Math.min(Math.floor(k), r.length - 2); const m = V.lerp(r[i], r[i + 1], k - i); return [m[2], m[1]]; }; const seen = j => j && S.inside(j[0], j[1]) ? j : null; put(seen(q.tail_middle), T(0.5), 0.8); put(seen(q.tail_top), T(1), 0.8);
    // The line of the back: step outwards from the neck–tail line until the cat ends
    const nk = q.neck, tl = rump, d = [tl[0] - nk[0], tl[1] - nk[1]], L = Math.hypot(...d); let nrm = [d[1] / L, -d[0] / L]; const paws = ['left_front_paw', 'right_front_paw', 'left_back_paw', 'right_back_paw'].map(k => q[k]).filter(Boolean);
    const side = paws.reduce((s, p) => s + (p[0] - nk[0]) * nrm[0] + (p[1] - nk[1]) * nrm[1], 0); if (paws.length ? side > 0 : nrm[1] > 0) nrm = nrm.map(x => -x);
    for (const t of [0.4, 0.62, 0.84]) { const s = [nk[0] + d[0] * t, nk[1] + d[1] * t]; let last = null; for (let r = -L * 0.1; r < L * 0.7; r++) { const p = [s[0] + nrm[0] * r, s[1] + nrm[1] * r]; if (S.inside(...p)) last = p; else if (last) break; } if (last && notHead(S)(...last)) put([last[0] - nrm[0] * 5, last[1] - nrm[1] * 5], [0.60 - 1.40 * t, 0.82 + rig.girth], 1.2); }
    const f0 = warp(P), end = seen(q.tail_top) ? -9 : seen(q.tail_middle) ? T(0.5)[0] : -0.95, f = p => f0([Math.max(p[0], end), p[0] < end ? T(0.5)[1] * 0.5 + 0.5 : p[1]]), img = S.filled(notHead(S)); coat.each(v, p => sample(img, ...f(footSafe(p)))); coat.soften(v, 5);
    const other = photos.find(p => p !== S && p.view === o); let mirrored = !other;
    if (other) { try { const flip = makeSide(other, o, rig, notHead); coat.each(o, p => sample(flip.img, ...flip.f(footSafe(p)))); coat.soften(o, 5); } catch { mirrored = true; } }
    if (mirrored) { coat.each(o, p => coat.get(v, p)); notes.push(() => T("Only the cat's {a} side was visible, so the {b} side is a mirror image.", { a: T(v), b: T(o) })); }
  } else {
    const body = photos.map(p => [p, flanks(p)]).filter(q => q[1]).sort((a, b) => b[1].colours.length - a[1].colours.length)[0]?.[1];
    notes.push(() => T('No photo showed the side of the body clearly, so the flanks and tail are a guess from {what}. A side photo would settle it.', { what: T(body ? 'what shows from the front' : 'the head') }));
    const all = palette(body ? body.colours : topHead, 5), sat = c => Math.max(...c) - Math.min(...c), vividest = [...all].sort((a, b) => sat(b.c) - sat(a.c))[0], pal = [...new Set([...all.slice(0, 2), vividest, ...all])].filter(Boolean).slice(0, 3), N = patches(opts.seed ?? 3), light = lum(chest) > 170 && distC(chest, crown) > 45, mainly = pal[0]?.c || crown;
    // Broken-up colour on the head means stripes; big solid areas mean patches
    let cross = 0, tot = 0; if (pal.length > 1) { const lab = c => pal.reduce((b, q, i) => distC(c, q.c) < distC(c, pal[b].c) ? i : b, 0); for (let y = 0.14; y < 0.34; y += 0.03) { let was = -1; for (let x = -0.34; x < 0.34; x += 0.012) { const k = lab(coat.get('face', [x, hy + y, 1])); if (was >= 0) { tot++; if (k !== was) cross++; } was = k; } } }
    // Black next to orange, or either next to white, is a patched coat even when the patches are small
    const big = all.filter(a => a.n > 0.14), white = big.some(a => a.n > 0.165 && lum(a.c) > 185 && sat(a.c) < 45), two = big.some(a => big.some(b => distC(a.c, b.c) > 115)), spread = Math.max(0, ...all.flatMap(a => all.map(b => distC(a.c, b.c)))), patched = body ? white && two || big.some(a => lum(a.c) < 62) && big.some(a => sat(a.c) > 70 && lum(a.c) > 90) : spread > 105 || all.some(a => lum(a.c) < 62) && all.some(a => sat(a.c) > 78);
    const style = opts.pattern || (pal.length < 2 ? 'plain' : patched ? 'patches' : (body ? body.turns > 1.5 : cross / (tot || 1) > 0.085) ? 'stripes' : body ? 'plain' : 'patches'), dark = pal.length > 1 ? [...pal].sort((x, y) => lum(x.c) - lum(y.c))[0].c : mainly.map(x => x * 0.62), base = pal.length > 1 && style === 'stripes' ? [...pal].sort((x, y) => lum(y.c) - lum(x.c)).find(x => lum(x.c) < 205)?.c || mainly : mainly;
    for (const s of ['left', 'right']) coat.each(s, p => {
      const z = p[2] * 1.5 + (s === 'left' ? 0 : 40), y = p[1] * 1.7; let c = mainly;
      if (style === 'patches') { const v = N(z, y); let acc = 0; for (const q of [...pal].sort((x, y) => lum(x.c) - lum(y.c))) { acc += q.n; c = q.c; if (v < 0.5 + (acc - 0.5) * 0.62) break; } }
      if (style === 'stripes') c = mixC(base, dark, smooth(0.15, 0.75, Math.sin(p[2] * 21 + (N(z * 2, y * 2) - 0.5) * 5 + p[1] * 2)) * smooth(0.4, 0.75, p[1]) * 0.8);
      if (light && p[2] > -0.85) c = mixC(c, chest, smooth(0.62, 0.52, p[1] + (N(z * 2 + 5, 3) - 0.5) * 0.3));
      return paw ? mixC(c, paw, smooth(0.26, 0.18, p[1])) : c;
    });
  }
  finish(coat); return { coat, look, notes, used: { face: photos.indexOf(F), side: S ? photos.indexOf(S) : -1 } };
}
/** The heel sits at the edge of the cut-out, so its colour is taken from further into the leg. */
const footSafe = p => [p[1] < 0.42 && p[2] < -0.5 ? mixC([p[2]], [Math.max(p[2], -0.56)], smooth(0.42, 0.3, p[1]))[0] : p[2], p[1]];
function makeSide(P2, v, rig, notHead) {
  const q = P2.joints, P = [], put = (t, m, w = 1) => t && P.push({ from: m, to: t, w });
  put(q.neck, [0.60, 1.0], 1.5); put(q[v + '_front_elbow'], [0.36, 0.56]); put(q[v + '_front_knee'], [0.40, 0.24]); put(q[v + '_front_paw'], [0.54, 0.08]); put(q[v + '_back_elbow'], [-0.40, 0.62]); put(q[v + '_back_knee'], [-0.62, 0.32]); put(q[v + '_back_paw'], [-0.54, 0.08]); put(q.tail_bottom || q.tail_top, [-0.80, 1.0], 1.5);
  if (P.length < 5) throw new Error('too few joints'); return { f: warp(P), img: P2.filled(notHead(P2)) };
}
/** Derives the parts no photo shows: the top of the back and the back of the head. */
function finish(coat) {
  coat.soften('chest', 5);
  const ridge = z => z > -0.80 ? 1.12 : 1.02 + 0.316 * (-0.80 - z);
  coat.each('back', p => { const y = ridge(p[2]), k = smooth(-0.10, 0.10, p[0]); return mixC(coat.get('right', [0, y, p[2]]), coat.get('left', [0, y, p[2]]), k); });
  coat.each('nape', p => {
    const up = coat.get('face', [clamp(p[0], -0.36, 0.36), Math.max(p[1], HEAD[1] + 0.30), 1]), k = smooth(-0.12, 0.12, p[0]), low = mixC(coat.get('right', [0, 1.12, 0.28]), coat.get('left', [0, 1.12, 0.28]), k);
    return mixC(low, up, smooth(HEAD[1] - 0.10, HEAD[1] + 0.28, p[1]));
  });
  coat.soften('nape', 6);
}
