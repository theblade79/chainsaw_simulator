// I passi di chi cammina.
//
// Chi parte sa già dove passerà: tutti i passi si decidono prima. Ogni piede si posa dove il bacino sarà a metà del suo appoggio, quindi arriva davanti
// e si stacca quando è altrettanto indietro. Prima i passi partivano quando un piede era rimasto troppo indietro: il corpo stava sempre 14 cm davanti
// ai piedi, col sinistro che faceva passi lunghi e il destro corti (misurato), e sembrava pattinare.
// Proporzioni del cammino comodo: appoggio 62% del ciclo e volo 38%, due piedi a terra per un quarto del tempo, tacco che tocca per primo con la punta su di una
// quindicina di gradi, tallone che si alza dopo metà appoggio fino a una cinquantina (Perry e Burnfield, Gait Analysis). Passi di 63 cm a 1,25 m/s,
// un po' corti: si cammina in un bosco con 7-10 kg in mano.
const RD = Math.PI / 180, H1 = 1 / 60, PER = 0.51, VOLO = 0.78, LARGO = 0.085, PUNTA = 0.075, GAMBA = 0.816, CAV = [0.1022, 0.1378, 0.0352], SCARPA = 0.24, ANCA = 0.091;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, wrapD = (d) => Math.atan2(Math.sin(d * RD), Math.cos(d * RD)) / RD;
// il piede in volo parte piano, va quasi costante e frena in poco: arriva davanti all'ultimo, senza allungare la gamba prima di toccare terra
const SU = 0.34, GIU = 0.2, VP = 1 / (1 - (SU + GIU) / 2);
const passo = (t) => t <= 0 ? 0 : t >= 1 ? 1 : t < SU ? VP * (t / 2 - SU / (2 * Math.PI) * Math.sin(Math.PI * t / SU)) : t < 1 - GIU ? VP * (t - SU / 2) : VP * (1 - GIU - SU / 2 + (t - 1 + GIU) / 2 + GIU / (2 * Math.PI) * Math.sin(Math.PI * (t - 1 + GIU) / GIU));
const media = (A, m, giri = 1) => { for (let q = 0; q < giri; q++) { const B = Float64Array.from(A), n = A.length; for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let k = -m; k <= m; k++) { const c = m + 1 - Math.abs(k); s += c * B[clamp(i + k, 0, n - 1)]; w += c; } A[i] = s / w; } } return A; };

export class Passi {
  // X, Z, Y: dove sta il bacino e dove guarda (gradi, senza salti) ogni 1/60 s; F: i piedi adesso { L, R }: { x, z, d, up, pitch } (punta dello scarpone); meta: dove
  // finiscono { L, R }: { x, z, d }, o null; spingi(p): sposta un'orma che cadrebbe su un ostacolo; alza(x0, z0, x1, z1): quanto è alto quello che c'è da scavalcare; alto: altezza del bacino a metà passo; t0: il primo
  // piede si stacca dopo t0 secondi
  constructor({ X, Z, Y, F, meta = null, spingi = null, alza = null, alto = 0.909, t0 = 0.2, per = PER, fine = 0 }) {
    const n = X.length, D = (n - 1) * H1 - fine, at = (A, t) => { const q = clamp(t / H1, 0, n - 1), i = Math.min(Math.max(0, n - 2), Math.floor(q)); return n < 2 ? A[0] : A[i] + (A[i + 1] - A[i]) * (q - i); };
    const orma = (s, t) => { const g = s === 'L' ? 1 : -1, y = at(Y, t), c = Math.cos(y * RD), q = Math.sin(y * RD), p = { x: at(X, t) + c * g * LARGO + q * PUNTA, z: at(Z, t) - q * g * LARGO + c * PUNTA, d: y + g * 7 }; if (spingi) spingi(p); return p; };
    // distanza orizzontale fra anca e caviglia, e quanto un piede sta dalla sua parte rispetto all'altro
    const largo = (s, f, t, pi = 0) => { const g = s === 'L' ? 1 : -1, y = at(Y, t) * RD, d = f.d * RD, b = -CAV[1] * Math.cos(pi * RD) + CAV[0] * Math.sin(pi * RD); return Math.hypot(f.x + Math.sin(d) * b - g * CAV[2] * Math.cos(d) - at(X, t) - Math.cos(y) * g * ANCA, f.z + Math.cos(d) * b + g * CAV[2] * Math.sin(d) - at(Z, t) + Math.sin(y) * g * ANCA); };
    const fianco = (s, f, o, t) => { const g = s === 'L' ? 1 : -1, y = at(Y, t) * RD; return ((f.x - o.x) * Math.cos(y) - (f.z - o.z) * Math.sin(y)) * g; };
    const aria = ['L', 'R'].find((s) => F[s].up > 0.012), T0 = aria ? 0 : t0, altro = { L: 'R', R: 'L' }, n0 = (D - 0.05 - T0) / per + 1 - VOLO; let best = null;
    for (const primo of aria ? [aria] : ['L', 'R']) for (let N = aria ? 1 : 0; N <= Math.max(2, Math.ceil(n0) + 1); N++) {
      const P = N ? Math.max(0.39, (D - 0.05 - T0) / (N - 1 + VOLO)) : 0, Q = []; let c = 0.03 * N + (N ? 0.7 * ((P - per) / 0.1) ** 2 : 0);
      for (let i = 0; i < N; i++) { const s = i % 2 ? altro[primo] : primo, a = T0 + i * P; Q.push({ s, a, b: a + VOLO * P }); }
      const ora = { L: F.L, R: F.R };
      for (let i = 0; i < N; i++) {
        const q = Q[i], poi = i + 2 < N ? Q[i + 2].a : null, m = poi == null ? meta ? meta[q.s] : orma(q.s, D) : orma(q.s, (q.b + poi) / 2), era = ora[q.s], o = ora[altro[q.s]]; Object.assign(q, { x: m.x, z: m.z, d: m.d });
        // voltandosi le gambe non si incrociano: il piede si posa un po' più in fuori
        if (!meta || poi != null) { const k = clamp(0.13 - fianco(q.s, q, o, q.b), 0, 0.22) * (q.s === 'L' ? 1 : -1), y = at(Y, q.b) * RD; q.x += Math.cos(y) * k; q.z -= Math.sin(y) * k; }
        // la gamba che resta indietro e quella che arriva: né l'una né l'altra troppo lontana
        for (const e of [largo(q.s, era, q.a, 45) - 0.4, largo(q.s, q, q.b) - 0.36]) if (e > 0) c += 60 * e * e;
        const l = fianco(q.s, q, o, q.b); if (l < 0.1) c += 60 * (0.1 - l) ** 2; const w = Math.abs(wrapD(q.d - at(Y, q.b))) - 45; if (w > 0) c += (w / 30) ** 2;
        ora[q.s] = { x: q.x, z: q.z, d: q.d };
      }
      // un piede che non si muove deve essere già al suo posto
      for (const s of ['L', 'R']) if (!Q.some((q) => q.s === s)) { const m = meta ? meta[s] : orma(s, D); c += 300 * ((F[s].x - m.x) ** 2 + (F[s].z - m.z) ** 2) + 0.5 * (wrapD(F[s].d - m.d) / 20) ** 2; }
      if (!best || c < best.c) best = { c, Q, P };
    }
    this.Q = best.Q; this.P = best.P; this.T = Math.max(D + fine, best.Q.length ? best.Q[best.Q.length - 1].b + 0.1 : 0);
    // piede per piede, istante per istante
    const m = Math.ceil(this.T / H1) + 1; this.n = m; this.f = {};
    for (const s of ['L', 'R']) {
      const g = s === 'L' ? 1 : -1, S = [{ x: F[s].x, z: F[s].z, d: F[s].d, a: 0, b: 0, up: F[s].up || 0, p: F[s].pitch || 0, pt: 0 }, ...best.Q.filter((q) => q.s === s)], A = this.f[s] = Array.from({ length: 5 }, () => new Float32Array(m)), O = (t) => { const L = best.Q.filter((q) => q.s !== s && q.b <= t + 1e-6); return L.length ? L[L.length - 1] : F[altro[s]]; };
      for (let i = 1; i < S.length; i++) {
        const q = S[i], p = S[i - 1], l = Math.hypot(q.x - p.x, q.z - p.z), am = clamp(l / 0.95, 0.12, 1); q.p1 = i === 1 && p.up > 0.004 ? p.p : 8 + 40 * am + 18 * clamp((l - 1.1) / 0.4, 0, 1); q.pt = 15 * am; q.su = 0.03 + 0.032 * am; if (alza) q.su = Math.max(q.su, 0.8 * alza(p.x, p.z, q.x, q.z)); q.l = l; q.D = wrapD(q.d - p.d);
        // il piede in volo passa accanto a quello fermo, non attraverso
        const o = O(q.a); q.arco = 0; for (let k = 1; k < 12; k++) { const e = passo(k / 12), t = q.a + (q.b - q.a) * k / 12, f = { x: p.x + (q.x - p.x) * e, z: p.z + (q.z - p.z) * e }, y = at(Y, t) * RD; if (Math.abs((f.x - o.x) * Math.sin(y) + (f.z - o.z) * Math.cos(y)) < 0.27) q.arco = Math.max(q.arco, Math.min(0.14, (0.125 - fianco(s, f, o, t)) / Math.max(0.35, Math.sin(Math.PI * k / 12)))); }
      }
      for (let j = 0; j < m; j++) {
        const t = j * H1; let i = 0; while (i + 1 < S.length && t >= S[i + 1].a) i++; const p = S[i], u = S[i + 1]; let x = p.x, z = p.z, d = p.d, up = 0, pi = 0;
        if (i && t < p.b) {
          const o = S[i - 1], k = (t - p.a) / (p.b - p.a), e = passo(k), y = at(Y, t) * RD, w = p.arco * Math.sin(Math.PI * k) ** 2 * g; x = o.x + (p.x - o.x) * e + Math.cos(y) * w; z = o.z + (p.z - o.z) * e - Math.sin(y) * w; d = o.d + p.D * ease(k);
          pi = p.p1 * (1 - ease(k / 0.5)) - p.pt * ease((k - 0.4) / 0.6); up = p.su * Math.sin(Math.PI * k ** 0.75) ** 2 + SCARPA * Math.sin(p.pt * RD) * ease((k - 0.45) / 0.55) + (i === 1 ? o.up * (1 - ease(k / 0.7)) : 0);
        } else {
          if (i) { const a = p.pt * (1 - ease((t - p.b) / 0.1)); pi = -a; up = SCARPA * Math.sin(a * RD); } else if (p.up > 0.004) { up = p.up; pi = p.p; }
          if (u && !(p.up > 0.004)) { const lu = Math.min(u.a - p.b, 0.62); pi += u.p1 * clamp((t - u.a + 0.5 * lu) / (0.5 * lu), 0, 1) ** 1.8; }
        }
        A[0][j] = x; A[1][j] = z; A[2][j] = d; A[3][j] = up; A[4][j] = pi;
      }
    }
    // Quanto può stare alto il bacino perché le gambe arrivino ai piedi: più alto a metà passo, 2-3 cm più basso coi due piedi a terra; fermo sta dritto. Il peso va
    // sul piede che regge
    const H = this.h = new Float64Array(m), W = this.w = new Float64Array(m), f = {};
    for (let j = 0; j < m; j++) {
      const t = j * H1, volo = {}, u = Math.hypot(at(X, t + 0.05) - at(X, t - 0.05), at(Z, t + 0.05) - at(Z, t - 0.05)) / 0.1; let h = alto + Math.max(0, 0.909 - alto) * (1 - ease(u / 1.2)); for (const s of ['L', 'R']) { const A = this.f[s], pi = A[4][j]; f.x = A[0][j]; f.z = A[1][j]; f.d = A[2][j]; const q = largo(s, f, t, pi); h = Math.min(h, 0.0025 + A[3][j] + CAV[0] * Math.cos(pi * RD) + CAV[1] * Math.sin(pi * RD) + Math.sqrt(Math.max(0.05, GAMBA * GAMBA - q * q))); volo[s] = best.Q.some((k) => k.s === s && t > k.a && t < k.b); }
      H[j] = h; W[j] = volo.L ? -1 : volo.R ? 1 : 0;
    }
    { const B = Float64Array.from(H); for (let j = 0; j < m; j++) for (let k = -3; k <= 3; k++) H[j] = Math.min(H[j], B[clamp(j + k, 0, m - 1)]); } media(H, 3, 2); media(W, 7, 2); this.alto = alto;
  }
  // al tempo t: i due piedi, l'altezza del bacino (h) e da che parte sta il peso (w: 1 sul sinistro, -1 sul destro)
  a(t) {
    const q = clamp(t / H1, 0, this.n - 1), i = Math.min(Math.max(0, this.n - 2), Math.floor(q)), k = q - i, v = (A) => this.n < 2 ? A[0] : A[i] + (A[i + 1] - A[i]) * k, o = { h: v(this.h), w: v(this.w) };
    for (const s of ['L', 'R']) { const A = this.f[s]; o[s] = { x: v(A[0]), z: v(A[1]), d: v(A[2]), up: v(A[3]), pitch: v(A[4]) }; } return o;
  }
}
