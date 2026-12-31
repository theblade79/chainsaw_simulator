// Taglio 3D — forma delle piante in numeri: altezza, fusto, chioma, rami. Niente disegno: la usano la fisica della caduta (urti.js), le prove
// di caduta in un altro filo (prova.js) e chioma.js, che la disegna
const CONIFER = [0, 3, 9];
export const isBroad = (kind) => !CONIFER.includes(kind);
export const heightOf = (d) => d <= 20 ? 15 : d <= 30 ? 15 + (d - 20) * 0.5 : d <= 40 ? 20 + (d - 30) * 0.4 : d <= 60 ? 24 + (d - 40) * 0.3 : 30 + (d - 60) * 0.17;
export const SHAPE = [
  { c0: 0.4, taper: 0.92 }, { c0: 0.3, taper: 0.75, L: [1.2, 2.6] }, { c0: 0.3, taper: 0.75, L: [1.2, 2.6] },
  { c0: 0.6, taper: 0.88 }, { c0: 0.34, taper: 0.75, L: [1.3, 2.8] }, { c0: 0.42, taper: 0.78, L: [0.9, 2.1] },
  { c0: 0.36, taper: 0.8, L: [0.9, 2.0] }, { c0: 0.28, taper: 0.72, L: [1.4, 3.0] },
  // betulla: chioma stretta e leggera; larice: cono rado; acero di monte: larga; robinia: alta e irregolare
  { c0: 0.36, taper: 0.86, L: [0.7, 1.7] }, { c0: 0.46, taper: 0.9 }, { c0: 0.34, taper: 0.76, L: [1.2, 2.7] }, { c0: 0.42, taper: 0.76, L: [0.9, 2.2] }
];
// raggio del fusto e lunghezza dei rami alla quota h della pianta o = {kind, r, H, c0}: gli stessi per il disegno e per la
// fisica della caduta. Sotto 1,6 m il fusto è cilindrico (è il tratto della fisica del taglio)
export const trunkAt = (o, h) => o.r * (h < 1.6 ? 1 : Math.max(0.08, 1 - (h - 1.6) / (o.H - 1.6) * SHAPE[o.kind].taper));
export const crownAt = (o, h) => {
  const f = (o.H - h) / (o.H - o.c0);
  if (h < o.c0 || h > o.H) return 0;
  const S = SHAPE[o.kind], k = o.H / 20;
  // pino: ombrello, largo a metà chioma; latifoglie: ovale; abete: cono
  return k * (o.kind === 3 ? 0.4 + 1.9 * Math.sin(Math.PI * (0.1 + 0.68 * f)) : S.L ? S.L[0] + S.L[1] * Math.sin(Math.PI * Math.min(1, f * 1.1)) : o.kind === 9 ? 0.2 + 1.75 * Math.pow(f, 0.8) : 0.25 + 2.4 * Math.pow(f, 0.9));
};
// raggio alla base di un ramo lungo L: 1,3-2,2 cm nelle conifere, 2,5-3,7 cm nelle latifoglie (stima)
export const branchR = (kind, L) => (0.012 + 0.01 * L / 2.6) * (isBroad(kind) ? 1.4 : 1);
// Elenco di monconi, rami e rametti (carte con la foto disegnata del rametto) della pianta o
export function treeParts(o, seed) {
  const H = o.H, c0 = o.c0, broad = isBroad(o.kind), pine = o.kind === 3, larice = o.kind === 9, pende = o.kind === 8 ? 1 : 0, rAt = (h) => trunkAt(o, h);
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // monconi di rami secchi sotto la chioma
  const stubs = [];
  for (let h = 2.2; h < c0; h += 0.35 + 0.3 * rnd()) stubs.push([h, rnd() * 6.283, 0.04 + 0.08 * rnd(), 0.01 + 0.008 * rnd()]);
  // rami e rametti
  const branches = [], cards = [];
  const per = broad ? 3 : pine || larice ? 4 : 5, dz = pende ? 0.62 : broad ? 0.8 : pine ? 0.55 : larice ? 0.5 : 0.45;
  for (let h = c0; h < H - 0.3; h += dz * (0.8 + 0.4 * rnd())) {
    const f = (H - h) / (H - c0), L = crownAt(o, h), ph0 = rnd() * 6.283;
    for (let k = 0; k < per; k++) {
      const ph = ph0 + k * 6.283 / per + (rnd() - 0.5) * 0.5, slope = broad ? 0.35 + 0.3 * rnd() + 0.2 * pende : pine ? 0.05 + 0.3 * rnd() + 0.3 * (1 - f) : -0.15 - 0.2 * f + 0.25 * (1 - f), rr = rAt(h);
      const dx = Math.cos(ph), dy = Math.sin(ph);
      branches.push([h, ph, slope, L, rr]);
      // rametti lungo il ramo: ogni 15-25 cm due rametti laterali (a ~50-70° dal ramo, uno per parte) e uno in punta,
      // stesi quasi in piano (i rami dell'abete sono "a ventaglio"), lunghi fino a ~35 cm verso la base del ramo
      // pino: gli aghi stanno in ciuffi solo nella parte esterna dei rami, girati in tutte le direzioni e un po' in su
      if (pine) {
        for (let i = 0, n = Math.max(4, Math.round(L / 0.075)); i < n; i++) {
          const t = 0.4 + 0.6 * (i + rnd()) / n, off = 0.28 * L * (rnd() - 0.5) * (1.3 - t), px = dx * (rr + L * t) - dy * off, py = dy * (rr + L * t) + dx * off, pz = h + slope * L * t + 0.12 * rnd();
          for (let q2 = 0; q2 < 3; q2++) cards.push([px, py, pz, rnd() * 6.283, (rnd() - 0.5) * 2.4, 0.2 + 0.1 * rnd(), 0.2 + 0.9 * rnd(), 0.35 + 0.65 * t, branches.length - 1]);
        }
        continue;
      }
      // larice: rami quasi in piano, coi rametti sottili che pendono, radi; la luce ci passa attraverso
      if (larice) {
        for (let i = 0, n = Math.max(3, Math.round(L / 0.2)); i < n; i++) {
          const t = 0.12 + 0.88 * (i + rnd() * 0.7) / n, px = dx * (rr + L * t), py = dy * (rr + L * t), pz = h + slope * L * t - 0.25 * L * t * (1 - t), s = (0.3 + 0.16 * rnd()) * (0.6 + 0.4 * Math.min(1, L / 1.3));
          for (const sd of [-1, 1]) cards.push([px, py, pz, ph + sd * (0.7 + 0.5 * rnd()), (rnd() - 0.5) * 1.1, s, -0.35 - 0.7 * rnd(), t, branches.length - 1]);
          cards.push([px, py, pz, rnd() * 6.283, (rnd() - 0.5) * 1.6, s * 1.05, -1.6 - 1.4 * rnd(), t * 0.9, branches.length - 1]);
        }
        cards.push([dx * (rr + L * 0.86), dy * (rr + L * 0.86), h + slope * L * 0.86, ph, (rnd() - 0.5) * 0.6, 0.34, slope, 1, branches.length - 1]);
        continue;
      }
      const n = Math.max(2, Math.round(L / (broad ? 0.3 : 0.13)));
      for (let i = 0; i < n; i++) {
        const t = 0.1 + 0.9 * (i + rnd() * 0.6) / n, px = dx * (rr + L * t), py = dy * (rr + L * t), pz = h + slope * L * t - (broad || pine ? 0 : 0.45) * L * t * (1 - t);
        const s = (broad ? 0.6 : 0.4) * (0.7 + 0.5 * rnd()) * (0.45 + 0.55 * (1 - t)) * (0.6 + 0.5 * Math.min(1, L / 1.5));
        for (const sd of [-1, 1]) cards.push([px, py, pz, ph + sd * (0.9 + 0.35 * rnd()), (rnd() - 0.5) * 0.7, s, slope * 0.5 - 0.1 - (broad ? pende * (0.5 + 1.6 * t * rnd()) : 0.5 * rnd()), t, branches.length - 1]);
        // rametti che pendono sotto il ramo, tipici dell'abete rosso
        if (!broad) cards.push([px, py, pz, ph + (rnd() < 0.5 ? 1 : -1) * (0.6 + 0.8 * rnd()), (rnd() - 0.5) * 1.5, s * 0.8, -1.2 - rnd(), t * 0.8, branches.length - 1]);
        cards.push([px, py, pz, ph + (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.4, s * 0.9, slope, t, branches.length - 1]);
      }
    }
  }
  return { kind: o.kind, stubs, branches, cards, rAt, rnd };
}

// Contorno di una foto di rametto: la striscia più stretta, a N fasce, che contiene tutti i punti non trasparenti. Le carte delle foglie sono vuote per tre quarti e il vuoto costa quanto
// il pieno: ritagliandole si disegna la metà dei punti. A: RGBA larga W, righe dal basso; [x0, y0, w, h] il riquadro. Restituisce N + 1 righe [sinistra, destra, altezza], da 0 a 1
export function sagoma(A, W, [x0, y0, w, h], N = 6, soglia = 40, orlo = 3) {
  const a = [], b = [], ys = []; for (let y = 0; y < h; y++) { let p = -1, q = -1; const r = (y0 + y) * W + x0; for (let x = 0; x < w; x++) if (A[(r + x) * 4 + 3] > soglia) { if (p < 0) p = x; q = x + 1; } if (p >= 0) { ys.push(y); a.push(Math.max(0, p - orlo)); b.push(Math.min(w, q + orlo)); } }
  if (!ys.length) return Array.from({ length: N + 1 }, (_, k) => [0, 1, k / N]);
  const lo = Math.max(0, ys[0] - orlo), hi = Math.min(h, ys[ys.length - 1] + 1 + orlo), dy = (hi - lo) / N, pos = ys.map((y) => (y + 0.5 - lo) / dy);
  // il lato sinistro deve stare a sinistra di ogni punto, il destro a destra: si parte largo e si stringe una riga alla volta finché tocca
  const lato = (v, sg) => { const L = []; for (let k = 0; k <= N; k++) { let m = 1e9; pos.forEach((t, i) => { if (Math.abs(t - k) <= 1) m = Math.min(m, sg * v[i]); }); L.push(m > 1e8 ? sg * v[0] : m); }
    for (let g = 0; g < 60; g++) for (let j = 0; j <= N; j++) { const k = g & 1 ? N - j : j; let m = 1e9; pos.forEach((t, i) => { const d = Math.abs(t - k); if (d >= 0.999) return; const o = L[t > k ? k + 1 : k - 1]; m = Math.min(m, (sg * v[i] - (d > 1e-6 ? o * d : 0)) / (1 - d)); }); if (m < 1e8) L[k] += (Math.min(m, L[k] + w * 0.25) - L[k]) * 0.5; } return L.map((x) => sg * x); };
  const s = lato(a, 1), d = lato(b, -1); return s.map((x, k) => [Math.max(0, x / w), Math.min(1, d[k] / w), (lo + k * dy) / h]);
}
