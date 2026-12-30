// The cat's body: a set of soft shapes fused into one skin, attached to a skeleton.
// Space: x = cat's left, y = up, z = forward. One unit is roughly the cat's shoulder height.
'use strict';
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const BONE = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, earL: 5, earR: 6, tail: 7, legs: 14 };
const TAIL_N = 7, BONE_COUNT = 26;
// The little keyboard it types on: [x, z, half width] of each key, in front of the sitting cat
const KEYS = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) KEYS.push([(3.5 - i) * 0.128 + (r - 1) * 0.02, 0.83 - r * 0.125, 0.054]); KEYS.push([0.42, 0.455, 0.07], [0, 0.455, 0.27], [-0.42, 0.455, 0.07]);
const HEAD = [0, 1.52, 0.84];           // centre of the skull at rest

// Resting joint positions. Legs are ordered front-left, front-right, hind-left, hind-right.
function restSkeleton(shape) {
  const s = shape, legDrop = (1 - s.legs) * 0.22, big = bulk(s.chub), wide = 1 + 0.35 * (Math.min(s.chub, 1.3) - 1) + 0.80 * big;
  const leg = (x, pts) => pts.map(([y, z]) => [x, y, z]);
  const front = [[0.80, 0.40], [0.47, 0.34], [0.14, 0.42], [0.07, 0.56]];
  const hind = [[0.80, -0.54], [0.50, -0.42], [0.25, -0.76], [0.07, -0.54]];
  const tailLen = 1.25 * s.tail, tail = [];
  for (let i = 0; i <= TAIL_N; i++) {
    const t = i / TAIL_N;
    tail.push([0, 1.0 + 0.30 * t * tailLen, -0.80 - 0.95 * t * tailLen]);
  }
  return {
    legDrop, tail, stance: wide, girth: waist(s.chub), big, spread: 0.27 * big, sag: 0.16 * (Math.min(s.chub, 1.3) - 1) + 0.055 * big, headSize: s.head * (1 + 0.05 * clamp((s.chub - 1) / 0.3) + 0.15 * big),      // legs stand further apart under a wide body
    hips: [0, 0.86, -0.5], spine: [0, 0.88, -0.15], chest: [0, 0.9, 0.2], neck: [0, 1.02, 0.48],
    head: [0, 1.28, 0.70], earL: [0.27 + 0.035 * big, 1.84, 0.80], earR: [-0.27 - 0.035 * big, 1.84, 0.80],
    earX: 0.275 + 0.035 * big, legs: [leg(0.19 * wide, front), leg(-0.19 * wide, front), leg(0.21 * wide, hind), leg(-0.21 * wide, hind)],
  };
}

/** Past "round", weight no longer fits under the cat and goes sideways: 0 up to a chub of 1.3, 1 at the bulkiest, 1.8. */
const bulk = c => clamp((c - 1.3) / 0.5);
/** Radius of the belly. Weight goes on around the middle first, and comes off there first. */
const waist = c => 0.345 * Math.pow(Math.min(c, 1.3), c > 1 ? 1.22 : 1.35) + 0.10 * bulk(c);
function shapes(s, rig) {
  const P = [], big = bulk(s.chub), m1 = Math.min(s.chub, 1.3), c = Math.pow(m1, 0.88) + 0.26 * big, w = rig.girth, sag = 0.16 * Math.max(0, m1 - 1) + 0.055 * big, thin = (Math.pow(m1, 0.62) + 0.46 * big) * s.limbs, paw = 1 + (thin - 1) * 0.55, sx = rig.spread, h = HEAD, e = s.ears, plump = clamp((s.chub - 1) / 0.3), jowl = 0.07 * plump + 0.18 * big;
  const cap = (a, b, ra, rb, bone, k = 0.1) => P.push({ a, b, ra, rb, bone, k });
  // A bulky body is several rounds side by side, so it grows wider than it grows tall
  for (const m of sx > 0.004 ? [1, -1, 0] : [0]) {
    cap([m * sx, 0.86, -0.56], [m * sx, 0.86, -0.40], 0.33 * c, 0.345 * c, BONE.hips, 0.1);
    cap([m * sx, 0.86 - sag, -0.34], [m * sx, 0.85 - sag, 0.04], w, w * 0.985, BONE.spine, 0.12);
    cap([m * sx * 0.7, 0.87, 0.10], [m * sx * 0.45, 0.90, 0.38], 0.34 * c, 0.32 * c, BONE.chest, 0.12);
  }
  cap([0, 1.0, 0.44], [0, 1.28, 0.68], 0.26 * c, 0.27 * Math.min(1, 0.5 + 0.5 * c) + 0.05 * big, BONE.neck, 0.14);
  P.push({ ell: h, r: [0.49 * s.face + 0.02 * plump + 0.042 * big, 0.415 + 0.03 * big, 0.41], bone: BONE.head, k: 0.07 });      // weight rounds out the whole head, not only the cheeks
  for (const m of [1, -1]) {
    cap([m * (0.22 * s.face + jowl * 0.42), h[1] - 0.12 + jowl * 0.02, h[2] + 0.12 - jowl * 0.35], [m * (0.22 * s.face + jowl * 0.42), h[1] - 0.13 + jowl * 0.02, h[2] + 0.14 - jowl * 0.35], 0.235 + jowl * 0.14, 0.235 + jowl * 0.14, BONE.head, 0.09);      // cheeks, which fill out with weight
    cap([m * 0.062, h[1] - 0.185, h[2] + 0.31], [m * 0.075, h[1] - 0.195, h[2] + 0.36 + s.snout], 0.10, 0.085, BONE.head, 0.05);
    P.push({ ear: m, at: rig.earX, e, bone: m > 0 ? BONE.earL : BONE.earR, k: 0.06 });
  }
  cap([0, h[1] - 0.27, h[2] + 0.24], [0, h[1] - 0.27, h[2] + 0.29 + s.snout], 0.075, 0.065, BONE.head, 0.05);
  cap([0, h[1] - 0.04, h[2] + 0.28], [0, h[1] - 0.12, h[2] + 0.40 + s.snout], 0.10, 0.05, BONE.head, 0.07);
  rig.legs.forEach((L, i) => {
    const b = BONE.legs + i * 3;
    if (i < 2) {
      cap(L[0], L[1], 0.17 * c, 0.115 * thin, b, 0.09);
      cap(L[1], L[2], 0.115 * thin, 0.092 * thin, b + 1, 0.04);
      cap(V.add(L[2], [0, -0.04, 0]), V.add(L[3], [0, 0.018 + 0.1 * (paw - 1), -0.03]), 0.085 * thin, 0.10 * paw, b + 2, 0.05);
    } else {
      cap(V.add(L[0], [0, -0.04, 0]), L[1], 0.25 * c, 0.15 * thin, b, 0.09);
      cap(L[1], L[2], 0.135 * thin, 0.085 * thin, b + 1, 0.05);
      cap(L[2], V.add(L[3], [0, 0.018 + 0.1 * (paw - 1), -0.03]), 0.08 * thin, 0.10 * paw, b + 2, 0.05);
    }
  });
  for (let i = 0; i < TAIL_N; i++) {
    const r = t => (0.105 - 0.03 * t) * s.tailWidth;
    cap(rig.tail[i], rig.tail[i + 1], r(i / TAIL_N), r((i + 1) / TAIL_N), BONE.tail + i, i ? 0.03 : 0.09);
  }
  return P;
}

function primDistance(q, x, y, z) {
  if (q.ell) {
    const a = (x - q.ell[0]) / q.r[0], b = (y - q.ell[1]) / q.r[1], c = (z - q.ell[2]) / q.r[2];
    const k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / q.r[0], b / q.r[1], c / q.r[2]);
    return k1 < 1e-6 ? -q.r[1] : k0 * (k0 - 1) / k1;
  }
  if (q.ear) {
    // A leaf-shaped cone, scooped out at the front.
    const px = x * q.ear - q.at, py = y - (HEAD[1] + 0.25), pz = z - (HEAD[2] - 0.03);
    const lean = 0.30, ux = px * Math.cos(lean) - py * Math.sin(lean), uy = px * Math.sin(lean) + py * Math.cos(lean);
    const H = 0.44 * q.e, t = clamp(uy / H, 0, 1), w = 0.195 * Math.pow(1 - t, 0.72) + 0.012;
    const sx = ux / w, sz = pz / (w * 0.66 + 0.02);
    let d = (Math.hypot(sx, sz) - 1) * w * 0.62;
    if (uy > H) d = Math.max(d, uy - H);
    if (uy < -0.12) d = Math.max(d, -0.12 - uy);
    const cx = ux / (w * 0.74), cz = (pz - 0.11 * (1 - t * 0.6)) / (0.115 * (1 - t * 0.5));
    const cup = (Math.hypot(cx, cz) - 1) * w * 0.55;
    return uy > 0.05 ? Math.max(d, -cup) : d;
  }
  const ax = q.a[0], ay = q.a[1], az = q.a[2], bx = q.b[0] - ax, by = q.b[1] - ay, bz = q.b[2] - az;
  const dx = x - ax, dy = y - ay, dz = z - az;
  const t = clamp((dx * bx + dy * by + dz * bz) / (bx * bx + by * by + bz * bz + 1e-9));
  return Math.hypot(dx - bx * t, dy - by * t, dz - bz * t) - (q.ra + (q.rb - q.ra) * t);
}

function field(P, x, y, z) {
  let d = 10;
  for (const q of P) {
    const e = primDistance(q, x, y, z), h = Math.max(q.k - Math.abs(d - e), 0);
    d = Math.min(d, e) - h * h / (4 * q.k);
  }
  return d;
}

/** Turns the fused shapes into a triangle mesh (surface nets), with bone weights and fur lengths. */
function buildCat(shape) {
  const rig = restSkeleton(shape), P = shapes(shape, rig), C = 0.036;
  const far0 = 0.78 + 0.26 * bulk(shape.chub), lo = [-far0, -0.10, Math.min(-1.0, rig.tail[TAIL_N][2]) - 0.2], hi = [far0, 2.45, 1.52 + shape.snout];
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / C) + 1), [nx, ny, nz] = n;
  const F = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  // Coarse pass first, so empty space is skipped.
  const B = 4;
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const m = B / 2, c = field(P, lo[0] + (i0 + m) * C, lo[1] + (j0 + m) * C, lo[2] + (k0 + m) * C);
    const far = Math.abs(c) > C * B * 2.4;
    for (let k = k0; k < Math.min(k0 + B, nz); k++) for (let j = j0; j < Math.min(j0 + B, ny); j++)
      for (let i = i0; i < Math.min(i0 + B, nx); i++)
        F[at(i, j, k)] = far ? c : field(P, lo[0] + i * C, lo[1] + j * C, lo[2] + k * C);
  }
  const index = new Int32Array(F.length).fill(-1), pos = [], tri = [];
  const corner = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  const edges = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const f = corner.map(c => F[at(i + c[0], j + c[1], k + c[2])]);
    const neg = f.filter(v => v < 0).length;
    if (!neg || neg === 8) continue;
    let s = [0, 0, 0], m = 0;
    for (const [a, b] of edges) if ((f[a] < 0) !== (f[b] < 0)) {
      s = V.add(s, V.lerp(corner[a], corner[b], f[a] / (f[a] - f[b]))); m++;
    }
    index[at(i, j, k)] = pos.length;
    pos.push([lo[0] + (i + s[0] / m) * C, lo[1] + (j + s[1] / m) * C, lo[2] + (k + s[2] / m) * C]);
  }
  const quad = (a, b, c, d, flip) => flip ? tri.push(a, c, b, a, d, c) : tri.push(a, b, c, a, c, d);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const f = F[at(i, j, k)] < 0;
    if (f !== F[at(i + 1, j, k)] < 0) quad(index[at(i, j-1, k-1)], index[at(i, j, k-1)], index[at(i, j, k)], index[at(i, j-1, k)], !f);
    if (f !== F[at(i, j + 1, k)] < 0) quad(index[at(i-1, j, k-1)], index[at(i-1, j, k)], index[at(i, j, k)], index[at(i, j, k-1)], !f);
    if (f !== F[at(i, j, k + 1)] < 0) quad(index[at(i-1, j-1, k)], index[at(i, j-1, k)], index[at(i, j, k)], index[at(i-1, j, k)], !f);
  }
  const N = pos.length, out = {
    rig, count: tri.length, vertices: N, index: new Uint32Array(tri),
    pos: new Float32Array(N * 3), nor: new Float32Array(N * 3),
    bone: new Uint8Array(N * 4), weight: new Float32Array(N * 4), info: new Float32Array(N * 3),
  };
  pos.forEach((p, v) => {
    const g = 0.012, [x, y, z] = p;
    const nrm = V.norm([field(P, x + g, y, z) - field(P, x - g, y, z), field(P, x, y + g, z) - field(P, x, y - g, z), field(P, x, y, z + g) - field(P, x, y, z - g)]);
    const w = new Float32Array(BONE_COUNT);
    for (const q of P) w[q.bone] += Math.exp(-Math.max(primDistance(q, x, y, z), -0.02) / 0.045);
    const top = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), sum = top.reduce((s, b) => s + w[b], 0) || 1;
    let total = 0; for (const b of w) total += b;
    const part = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += w[i]; return s / (total || 1); };
    const ear = part(5, 7), head = part(4, 7), tail = part(7, 14), paw = [2, 5, 8, 11].reduce((s, i) => s + w[14 + i] / total, 0), leg = part(14, 26);
    // Fur length: short on the face, ears and feet, long on the chest, belly and tail.
    let fur = 1 - 0.55 * head - 0.35 * leg - 0.3 * paw + 0.2 * tail;
    fur += 0.5 * smooth(0.25, 0.5, z) * smooth(1.35, 1.0, y) * smooth(0.45, 0.8, y) * (1 - head);
    fur += head * 0.35 * smooth(HEAD[2] + 0.2, HEAD[2] - 0.2, z);
    if (ear > 0.5) fur = 0.28;
    out.pos.set(p, v * 3); out.nor.set(nrm, v * 3); out.info.set([head, clamp(fur, 0.12, 1.7), ear], v * 3);
    top.forEach((b, i) => { out.bone[v * 4 + i] = b; out.weight[v * 4 + i] = w[b] / sum; });
  });
  return out;
}

const DEFAULT_SHAPE = { chub: 1, legs: 1, face: 1, ears: 1, tail: 1, tailWidth: 1, snout: 0, head: 1, limbs: 1 };
