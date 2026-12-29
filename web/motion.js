// Brings the skeleton to life. Every movement is calculated from the joints, not from stored frames,
// so the same motion works for every cat and in every direction.
'use strict';
const M3 = {
  mul: (a, b) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; return o; },
  vec: (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]],
  // pitch + = nose down, yaw + = towards the cat's left, roll + = tilts to its right
  euler: (p, y = 0, r = 0) => {
    const cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(y), sy = Math.sin(y), cr = Math.cos(r), sr = Math.sin(r);
    return M3.mul([cy, 0, sy, 0, 1, 0, -sy, 0, cy], M3.mul([1, 0, 0, 0, cp, -sp, 0, sp, cp], [cr, -sr, 0, sr, cr, 0, 0, 0, 1]));
  },
  arc: (a, b) => {
    const v = V.cross(a, b), c = V.dot(a, b), k = 1 / Math.max(1 + c, 1e-3), [x, y, z] = v;
    return [c + x * x * k, x * y * k - z, x * z * k + y, x * y * k + z, c + y * y * k, y * z * k - x, x * z * k - y, y * z * k + x, c + z * z * k];
  },
};

// A pose is a flat set of numbers, which makes blending between any two poses simple.
const STAND = {
  hx: 0, hy: 0, hz: 0, hp: 0, hr: 0, sp: 0, sy: 0, cp: 0, cy: 0, np: 0, ny: 0, qp: 0, qy: 0, qr: 0,
  ax: 0.19, ay: 0.07, az: 0.56, ap: 0, bx: -0.19, by: 0.07, bz: 0.56, bp: 0,
  cx: 0.21, cY: 0.07, cz: -0.54, cP: 0, dx: -0.21, dy: 0.07, dz: -0.54, dp: 0,
  tp: 0.35, tc: 0.10, ty: 0, tw: 0, eye: 0.9, ear: 0, smile: 0, pupil: 0.36, lift: 0,
};
const SIT = { hy: -0.47, hz: 0.10, hp: -0.66, sp: 0.02, cp: 0.10, np: -0.42, az: 0.44, bz: 0.44, ax: 0.13, bx: -0.13,
  cx: 0.31, cz: 0.12, cP: -0.62, dx: -0.31, dz: 0.12, dp: -0.62, tp: -0.95, tc: 0.12, ty: 0.75, tw: 0.30 };
const LOAF = { hy: -0.50, hz: 0.02, hp: 0.02, sp: -0.05, cp: -0.02, np: -0.12, ax: 0.15, bx: -0.15, az: 0.62, bz: 0.62, ay: 0.09, by: 0.09, ap: -0.35, bp: -0.35,
  cx: 0.33, cz: -0.12, cP: -0.62, dx: -0.33, dz: -0.12, dp: -0.62, tp: -1.0, tc: 0.12, ty: 0.85, tw: 0.34 };
const POSES = {
  stand: {}, sit: SIT, loaf: LOAF,
  happy: { ...SIT, eye: 0, smile: 1, qp: -0.16, qr: 0.16, np: -0.5 },
  sleep: { ...LOAF, hy: -0.54, hp: 0.04, cp: 0.10, sy: 0.55, cy: 0.50, ny: 1.35, np: 1.45, qp: 0.42, qy: 1.75, qr: -0.30, hr: 0.10, ax: 0.42, az: 0.40, bx: 0.10, bz: 0.55, eye: 0, ear: 0.3, tw: 0.36, ty: 1.0, smile: 0.4 },
  stretch: { hy: 0.03, hp: 0.36, sp: 0.18, cp: 0.05, np: -0.25, qp: -0.35, az: 0.98, bz: 0.98, ap: -0.2, bp: -0.2, hz: -0.12, cz: -0.62, dz: -0.62, tp: 1.15, tc: 0.07, eye: 0, ear: 0.5, smile: 1 },
  crouch: { hy: -0.22, hp: 0.16, sp: 0.02, cp: -0.02, np: 0.15, az: 0.66, bz: 0.60, cz: -0.30, dz: -0.36, hz: -0.06, tp: 0.0, tc: 0.02, pupil: 0.62, ear: -0.2 },
  leap: { hy: 0.02, hp: -0.34, sp: 0.05, cp: 0.12, np: -0.05, az: 1.08, ay: 0.72, bz: 1.02, by: 0.66, ap: -0.5, bp: -0.5, cz: -0.92, cY: 0.02, dz: -0.86, dy: 0.02, cP: 0.7, dp: 0.7, tp: 0.15, tc: 0.05, pupil: 0.62 },
  swat: { ...SIT, az: 0.78, ay: 0.80, ax: 0.10, ap: -0.7, pupil: 0.6, cp: 0.04, np: -0.35 },
  groom: { ...SIT, ax: 0.05, ay: 0.98, az: 0.86, ap: 0.9, np: -0.10, qp: 0.38, qy: 0.06, eye: 0, cp: 0.18 },
  scratch: { ...SIT, hr: -0.12, dx: -0.36, dy: 0.95, dz: 0.44, dp: 0.3, qr: -0.34, qy: -0.2, eye: 0, smile: 0.6 },
  alert: { ...SIT, np: -0.52, ear: -0.35, pupil: 0.55 },
  yawn: { ...SIT, qp: -0.42, eye: 0, ear: 0.6, smile: 1, np: -0.5 },
};

class CatMotion {
  constructor(rig) { this.rig = rig; this.now = { ...STAND }; this.time = Math.random() * 20; this.phase = 0; this.move = 0; this.speed = 0;
    this.lookYaw = 0; this.lookPitch = 0; this.blink = 0; this.nextBlink = 2; this.twitch = [0, 0]; this.nextTwitch = 3; this.pose = 'stand'; this.wag = 1; this.age = 0; this.hop = 0; }
  set(name) { if (name !== this.pose) { this.pose = name; this.age = 0; } }

  /** speed: ground speed in cat units a second. look: where the head should turn, relative to the body. */
  update(dt, { speed = 0, look = [0, 0], turn = 0 } = {}) {
    dt = Math.min(dt, 0.05); this.time += dt; this.age += dt;
    const t = this.time, want = { ...STAND, ...POSES[this.pose] }, quick = { leap: 16, swat: 15, crouch: 11, sleep: 3.2, yawn: 5, stretch: 5 }[this.pose] || 7.5;
    this.speed += (speed - this.speed) * (1 - Math.exp(-dt * 14));
    this.move += ((speed > 0.12 ? 1 : 0) - this.move) * (1 - Math.exp(-dt * 11));
    const age = this.age, cyc = (r, a = 1) => Math.sin(age * r) * a;
    if (this.pose === 'groom') { want.ay += cyc(7.5, 0.10); want.qp += cyc(7.5, -0.13); want.az += cyc(7.5, 0.03); }
    if (this.pose === 'swat') { const h = cyc(15); want.az += h * 0.20; want.ay += h * -0.17; want.ax += cyc(7.5, 0.16); }
    if (this.pose === 'scratch') { want.dz += cyc(34, 0.07); want.dy += cyc(34, 0.07); want.qr += cyc(17, 0.03); }
    if (this.pose === 'crouch') { want.hx = cyc(17, 0.035); want.hr = cyc(17, 0.05); }
    if (this.pose === 'yawn') { const o = smooth(0, 0.5, age) * smooth(1.7, 1.1, age); want.qp = -0.42 * o; }
    const k = 1 - Math.exp(-dt * quick), slow = 1 - Math.exp(-dt * 26), fast = this.pose === 'scratch' || this.pose === 'swat';
    for (const n in STAND) this.now[n] += (want[n] - this.now[n]) * (fast && 'axayazdxdydz'.includes(n) ? slow : k);
    const p = { ...this.now }, m = this.move, v = Math.max(this.speed, 0.01);

    // --- Walking, trotting and galloping: one formula, with the leg timing shifting as speed rises ---
    if (m > 0.01) {
      const trot = smooth(1.3, 2.4, v), gallop = smooth(3.4, 5.2, v), duty = 0.64 - 0.14 * trot - 0.14 * gallop;
      const stride = Math.min(0.30 + 0.20 * v, 1.02), rate = Math.min(v * duty / stride, 3.6); this.phase = (this.phase + dt * rate) % 1;
      const mix = (w, tr, g) => { const a = w + (tr - w) * trot; return a + (g - a) * gallop; };
      const offs = [mix(0.25, 0.0, 0.52), mix(0.75, 0.5, 0.62), mix(0.0, 0.5, 0.0), mix(0.5, 0.0, 0.10)];
      const keys = [['ax', 'ay', 'az', 'ap'], ['bx', 'by', 'bz', 'bp'], ['cx', 'cY', 'cz', 'cP'], ['dx', 'dy', 'dz', 'dp']];
      const S = STAND, T = Math.PI * 2 * this.phase, lift = 0.13 + 0.10 * trot + 0.06 * gallop;
      keys.forEach(([x, y, z, q], i) => {
        const f = (this.phase + offs[i]) % 1, hind = i > 1; let dz, dy = 0, r = 0;
        if (f < duty) { dz = stride * (0.5 - f / duty); r = smooth(0.7, 1, f / duty) * 0.55; }
        else { const s = (f - duty) / (1 - duty), e = s * s * (3 - 2 * s); dz = stride * (e - 0.5); dy = Math.sin(Math.PI * s) * lift; r = 0.55 * (1 - s) + Math.sin(Math.PI * s) * (hind ? 0.35 : 0.75) - 0.18 * s; }
        p[x] += (S[x] * (1 - 0.35 * trot) - p[x]) * m; p[y] += (S[y] + dy - p[y]) * m; p[z] += (S[z] + dz + (hind ? 0.04 : -0.04) - p[z]) * m; p[q] += (r - p[q]) * m;
      });
      for (const n of ['hy', 'hz', 'hp', 'sp', 'cp', 'cy', 'sy', 'hr', 'np', 'tp', 'tc', 'ty', 'tw', 'eye', 'ear', 'smile']) p[n] += (S[n] - p[n]) * m;
      p.hy += m * (-0.02 + Math.sin(T * 2) * 0.018 * (1 - gallop) + Math.sin(T + 1.2) * 0.07 * gallop - 0.05 * gallop);
      p.hp += m * gallop * Math.sin(T + 0.4) * 0.16; p.sp += m * gallop * Math.sin(T + 2.2) * 0.22; p.cp += m * gallop * Math.sin(T + 2.6) * 0.10;
      p.hr += m * Math.sin(T) * 0.05 * (1 - gallop); p.sy += m * (Math.sin(T) * 0.06 * (1 - gallop) + turn * 0.22); p.cy += m * turn * 0.22; p.hx += m * Math.sin(T) * 0.012;
      p.np += m * (0.10 * trot + 0.22 * gallop - Math.sin(T * 2 + 0.8) * 0.03); p.tp += m * (0.30 * (1 - gallop) - 0.25 * gallop + Math.sin(T + 1) * 0.08); p.tc += m * (0.06 - 0.03 * gallop); p.ear += m * gallop * 0.5;
      p.pupil += (0.44 - p.pupil) * m;
    }

    // --- Small signs of life ---
    const calm = this.pose === 'sleep' ? 1.7 : 1, breath = Math.sin(t * (this.pose === 'sleep' ? 1.5 : 2.3));
    p.hy += breath * 0.006 * calm; p.cp += breath * -0.012 * calm;
    this.nextBlink -= dt; if (this.nextBlink < 0) { this.blink = 1; this.nextBlink = 1.6 + Math.random() * 4.5; }
    this.blink = Math.max(0, this.blink - dt * 6.5); const lid = p.eye * (1 - Math.sin(Math.PI * clamp(this.blink)));
    this.nextTwitch -= dt; if (this.nextTwitch < 0) { this.twitch[Math.random() < 0.5 ? 0 : 1] = 1; this.nextTwitch = 1.5 + Math.random() * 5; }
    this.twitch = this.twitch.map(x => Math.max(0, x - dt * 4.5));
    const free = this.pose === 'sleep' || this.pose === 'groom' ? 0 : this.pose === 'happy' || this.pose === 'yawn' ? 0.25 : 1, ease = 1 - Math.exp(-dt * 9);
    this.lookYaw += (clamp(look[0], -1.15, 1.15) * free - this.lookYaw) * ease; this.lookPitch += (clamp(look[1], -0.6, 0.55) * free - this.lookPitch) * ease;
    p.qy += this.lookYaw * 0.72; p.ny += this.lookYaw * 0.38; p.qp += this.lookPitch * 0.8; p.np += this.lookPitch * 0.25; p.qr += this.lookYaw * -0.06;
    return this.solve(p, lid, t);
  }

  solve(p, lid, t) {
    const R = this.rig, B = new Float32Array(BONE_COUNT * 12);
    const put = (b, rot, joint, rest) => { const o = V.sub(joint, M3.vec(rot, rest)); for (let r = 0; r < 3; r++) B.set([rot[r * 3], rot[r * 3 + 1], rot[r * 3 + 2], o[r]], b * 12 + r * 4); };
    const from = (joint, rot, rest, q) => V.add(joint, M3.vec(rot, V.sub(q, rest)));
    const drop = -R.legDrop;
    const hipsJ = V.add(R.hips, [p.hx, p.hy + drop, p.hz]), hipsR = M3.euler(p.hp, 0, p.hr);
    const spineJ = from(hipsJ, hipsR, R.hips, R.spine), spineR = M3.mul(hipsR, M3.euler(p.sp, p.sy));
    const chestJ = from(spineJ, spineR, R.spine, R.chest), chestR = M3.mul(spineR, M3.euler(p.cp, p.cy));
    const neckJ = from(chestJ, chestR, R.chest, R.neck), bodyYaw = p.sy + p.cy, neckR = M3.euler(p.np, this.pose === 'sleep' ? p.ny : p.ny + bodyYaw);
    const headJ = from(neckJ, neckR, R.neck, R.head), headR = M3.euler(p.qp, this.pose === 'sleep' ? p.qy : p.qy + bodyYaw, p.qr);
    put(0, hipsR, hipsJ, R.hips); put(1, spineR, spineJ, R.spine); put(2, chestR, chestJ, R.chest); put(3, neckR, neckJ, R.neck); put(4, headR, headJ, R.head);
    [['earL', 1, 0], ['earR', -1, 1]].forEach(([n, s, i]) => {
      const j = from(headJ, headR, R.head, R[n]), tw = Math.sin(this.twitch[i] * Math.PI * 2) * 0.22;
      put(BONE[n], M3.mul(headR, M3.euler(-p.ear * 0.55, s * (p.ear * 0.5 + tw), s * (-p.ear * 0.35 + tw * 0.4))), j, R[n]);
    });
    const feet = [[p.ax, p.ay, p.az, p.ap], [p.bx, p.by, p.bz, p.bp], [p.cx, p.cY, p.cz, p.cP], [p.dx, p.dy, p.dz, p.dp]];
    feet.forEach(([x, y, z, pitch], i) => {
      const J = R.legs[i], b = BONE.legs + i * 3, hind = i > 1;
      const root = hind ? from(hipsJ, hipsR, R.hips, J[0]) : from(chestJ, chestR, R.chest, J[0]);
      const footR = M3.euler(pitch, hind ? 0 : p.cy * 0.5), toe = [x + (hind ? 0 : p.hx), y, z];
      let ankle = V.sub(toe, M3.vec(footR, V.sub(J[3], J[2])));
      const l1 = V.len(V.sub(J[1], J[0])), l2 = V.len(V.sub(J[2], J[1])); let d = V.sub(ankle, root), L = V.len(d);
      const max = (l1 + l2) * 0.995, min = Math.abs(l1 - l2) + 0.05, use = clamp(L, min, max); d = V.mul(d, 1 / (L || 1));
      if (L > max) ankle = V.add(root, V.mul(d, max)); else if (L < min) ankle = V.add(root, V.mul(d, min));
      const a = (l1 * l1 - l2 * l2 + use * use) / (2 * use), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
      let pole = [x * 0.25, hind ? 0.25 : 0, hind ? 1 : -1]; pole = V.norm(V.sub(pole, V.mul(d, V.dot(pole, d))));
      const knee = V.add(V.add(root, V.mul(d, a)), V.mul(pole, h));
      put(b, M3.arc(V.norm(V.sub(J[1], J[0])), V.norm(V.sub(knee, root))), root, J[0]);
      put(b + 1, M3.arc(V.norm(V.sub(J[2], J[1])), V.norm(V.sub(ankle, knee))), knee, J[1]);
      put(b + 2, footR, ankle, J[2]);
    });
    // Tail: each link follows the last with a travelling wave, and rests on the floor when it reaches it.
    let j = from(hipsJ, hipsR, R.hips, R.tail[0]); const w = this.wag * (this.pose === 'sleep' ? 0.15 : 1);
    for (let i = 0; i < TAIL_N; i++) {
      const u = i / (TAIL_N - 1), rest = V.sub(R.tail[i + 1], R.tail[i]), len = V.len(rest);
      const pitch = p.tp + p.tc * i + Math.sin(t * 1.7 - i * 0.55) * 0.05 * w, yaw = p.ty + p.tw * i + Math.sin(t * 2.1 - i * 0.6) * (0.05 + 0.13 * u) * w * (1 + (this.pose === 'crouch' ? 1.2 : 0));
      let dir = V.norm(M3.vec(M3.euler(pitch, -yaw), V.norm(rest))), next = V.add(j, V.mul(dir, len)); const floor = 0.105 * this.tailWidth();
      if (next[1] < floor) { const y = Math.max((floor - j[1]) / len, -0.95), hz = Math.hypot(dir[0], dir[2]) || 1, k = Math.sqrt(1 - Math.min(y * y, 0.95)) / hz; dir = V.norm([dir[0] * k, y, dir[2] * k]); next = V.add(j, V.mul(dir, len)); }
      put(BONE.tail + i, M3.arc(V.norm(rest), dir), j, R.tail[i]); j = next;
    }
    const mid = [(hipsJ[0] + chestJ[0]) / 2, (hipsJ[2] + neckJ[2]) / 2], up = this.hop;
    return { bones: B, face: [lid, lid, p.pupil, p.smile], gaze: [clamp(this.lookYaw * 0.8, -0.8, 0.8), clamp(-this.lookPitch * 1.2, -0.7, 0.7)], whisker: Math.sin(t * 9) * 0.012 * (this.pose === 'happy' ? 2 : 0.5),
      head: headJ, shadow: [mid[0], mid[1] + 0.02, 0.52, 0.98], shadowAlpha: 0.34 * (1 - clamp(up * 0.8, 0, 0.6)) };
  }
  tailWidth() { return 1; }
}
