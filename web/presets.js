// Ready-made cats, coloured by formula rather than from photos, so no one else's pictures are involved.
'use strict';
const PRESETS = (() => {
  const Y = HEAD[1], WHITE = [246, 242, 235], PINK = [0.90, 0.56, 0.56], DARKNOSE = [0.22, 0.17, 0.18], isHead = t => t === 'face' || t === 'nape';
  // Shared markings. Each returns 0–1 for a point on the resting cat.
  const muzzle = (p, w = 0.2) => 1 - smooth(w * 0.85, w * 1.1, Math.hypot(p[0], (p[1] - (Y - 0.24)) * 1.1));
  const blaze = p => (1 - smooth(0.025, 0.06, Math.abs(p[0]) + (p[1] - Y) * 0.05)) * smooth(Y + 0.30, Y + 0.2, p[1]);
  const socks = (p, h = 0.24) => smooth(h + 0.05, h - 0.03, p[1]) * (p[2] > -1 ? 1 : 0);
  const bib = (p, t) => t === 'chest' ? smooth(0.40, 0.28, Math.abs(p[0])) : smooth(0.45, 0.60, p[2] - (p[1] - 0.8) * 0.25) * smooth(1.25, 1.1, p[1]);
  const belly = p => smooth(0.66, 0.54, p[1]) * (p[2] > -0.85 ? 1 : 0);
  const tail = p => smooth(-0.86, -0.98, p[2]);
  const stripes = N => (p, t) => {
    if (t === 'face') {
      const x = Math.abs(p[0]), y = p[1] - Y, brow = Math.max(0, Math.cos(x * 38)) ** 1.5 * smooth(0.13, 0.2, y) * smooth(0.34, 0.24, x);
      const cheek = Math.max(0, Math.sin((y + x * 0.35) * 42)) ** 1.5 * smooth(0.31, 0.38, x) * smooth(0.2, 0.05, y); return Math.max(brow, cheek);
    }
    if (t === 'nape') return Math.max(0, Math.cos(p[0] * 38)) ** 1.5 * 0.8;
    if (t === 'chest') return Math.max(0, Math.sin(p[1] * 30)) ** 2 * smooth(0.5, 0.3, p[1]) * 0.7;
    if (p[2] < -0.95) return smooth(-0.1, 0.5, Math.sin(p[2] * 27));
    const leg = p[1] < 0.5, w = leg ? Math.sin(p[1] * 34) : Math.sin(p[2] * 20 + (N(p[2] * 2.4, p[1] * 2.4) - 0.5) * 4 + p[1] * 1.6);
    return Math.max(smooth(0.1, 0.65, w) * (leg ? 0.75 : 1), t === 'back' ? smooth(0.09, 0.04, Math.abs(p[0])) * 0.9 : 0);
  };
  const tabby = (base, dark, pale, seed) => { const N = patches(seed), S = stripes(N); return (p, t) => {
    let c = mixC(base, dark, S(p, t) * 0.85); if (t === 'face') c = mixC(c, pale, muzzle(p) * 0.85); if (!isHead(t)) c = mixC(c, pale, Math.max(belly(p) * 0.6 * smooth(0.45, 0.52, p[1]), t === 'chest' ? smooth(0.5, 0.7, p[1]) * 0.5 : 0)); return c; }; };
  const plain = (c, shade = 10) => { const N = patches(5); return p => c.map(v => v + (N(p[0] * 3 + p[2] * 3, p[1] * 3) - 0.5) * shade); };
  const calico = (() => { const N = patches(21), black = [44, 38, 38], orange = [218, 132, 62]; return (p, t) => {
    if (t === 'face') { const e = (N(p[0] * 7 + 3, p[1] * 7) - 0.5) * 0.12; return mixC(p[0] + e > 0 ? black : orange, WHITE, Math.max(muzzle(p, 0.25), blaze(p))); }
    if (t === 'nape') return p[0] > 0 ? black : orange; if (t === 'chest') return WHITE;
    const v = N(p[2] * 2 + (p[0] > 0.12 ? 0 : 31), p[1] * 1.7), c = p[2] < -0.95 ? (Math.sin(p[2] * 7) > 0 ? black : orange) : v < 0.42 ? black : v < 0.56 ? orange : WHITE; return mixC(c, WHITE, Math.max(socks(p, 0.42), belly(p), bib(p, t))); }; })();
  const tuxedo = (() => { const black = [40, 38, 42]; return (p, t) => mixC(black, WHITE, t === 'face' ? Math.max(muzzle(p, 0.22), blaze(p) * smooth(Y + 0.16, Y + 0.04, p[1])) : t === 'nape' || t === 'back' ? 0 : Math.max(socks(p), bib(p, t))); })();
  const siamese = (() => { const cream = [238, 222, 199], seal = [74, 53, 45]; return (p, t) => {
    if (t === 'face') { const m = 1 - smooth(0.20, 0.42, Math.hypot(p[0] * 0.95, p[1] - (Y - 0.08))), ear = smooth(Y + 0.27, Y + 0.42, p[1]) * smooth(0.12, 0.2, Math.abs(p[0])); return mixC(cream, seal, Math.max(m, ear) * 0.96); }
    if (t === 'nape') return mixC(cream, seal, smooth(Y + 0.30, Y + 0.44, p[1]) * smooth(0.12, 0.2, Math.abs(p[0])) * 0.96);
    return mixC(cream, seal, Math.max(tail(p), smooth(0.48, 0.16, p[1]) * (p[2] > -0.95 ? 1 : 0)) * 0.95); }; })();
  const list = [
    { key: 'ginger', persona: 'easy', name: 'Ginger tabby', paint: tabby([226, 152, 84], [184, 98, 42], [248, 226, 196], 3), look: { eye: [0.80, 0.60, 0.20], nose: PINK } },
    { key: 'silver', persona: 'playful', name: 'Silver tabby', paint: tabby([186, 186, 184], [78, 78, 82], [240, 238, 234], 8), look: { eye: [0.50, 0.70, 0.36], nose: [0.78, 0.47, 0.44] } },
    { key: 'black', persona: 'hunter', name: 'Black', paint: plain([46, 43, 48]), look: { eye: [0.86, 0.74, 0.22], nose: DARKNOSE, earIn: [0.40, 0.31, 0.33] } },
    { key: 'white', persona: 'shy', name: 'White', paint: plain(WHITE, 5), look: { eye: [0.36, 0.64, 0.86], nose: PINK } },
    { key: 'tuxedo', persona: 'easy', name: 'Tuxedo', paint: tuxedo, look: { eye: [0.62, 0.74, 0.30], nose: DARKNOSE, earIn: [0.55, 0.40, 0.42] } },
    { key: 'calico', persona: 'grumpy', name: 'Calico', paint: calico, look: { eye: [0.72, 0.66, 0.26], nose: PINK } },
    { key: 'siamese', persona: 'clingy', name: 'Siamese', paint: siamese, look: { eye: [0.32, 0.60, 0.90], nose: DARKNOSE, earIn: [0.55, 0.42, 0.40] }, shape: { chub: 0.86, legs: 1.04, ears: 1.1, face: 0.97, tailWidth: 0.9 } },
    { key: 'grey', persona: 'lazy', name: 'British grey', paint: plain([126, 134, 146]), look: { eye: [0.88, 0.58, 0.18], nose: [0.42, 0.38, 0.43], fur: 0.07, earIn: [0.66, 0.55, 0.58] }, shape: { chub: 1.4, legs: 0.95, face: 1.04, ears: 0.9, tailWidth: 1.15 } },
  ];
  return list.map(q => ({ ...q, shape: { ...DEFAULT_SHAPE, ...q.shape }, look: { fur: 0.055, earIn: [0.93, 0.68, 0.66], eye2: null, ...q.look },
    make() { const c = new Coat(); for (const t of Object.keys(TILES)) c.each(t, p => q.paint(p, t)); return c; } }));
})();
