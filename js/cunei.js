// Cunei di plastica nel taglio di abbattimento, messi e battuti uno per uno.
// Ogni cuneo sta in un punto del bordo (p, verso n che va dentro) ed è entrato di d. Dove appoggia, all'orlo del taglio, è spesso d · 25/14;
// solleva quando supera l'apertura del taglio in quel punto (solco più inclinazione della pianta per il braccio fino alla cerniera). Quello
// che alza di più regge tutto il carico: vicino alla cerniera alza di più a parità di spessore, ma il carico è più grande.
// Colpo: energia dell'accetta (1,9 kg fra testa e parte del manico) per il rendimento dell'urto; la mangiano l'attrito sulle due facce
// (plastica su legno umido 0,22, stima), il sollevamento e lo strisciare sulla corteccia e sul taglio ruvido anche senza carico (F0).
// Confronto col video dell'abete, corteccia inseguita fotogramma per fotogramma, 7 colpi a 5,6 m/s su un fusto di circa 45 cm: i cunei
// entrano di 9, -2, 18, 5, 7, 13 e 4 mm, in media 8. Qui, tre cunei: 4,5 mm con 50 cm di diametro, 9,5 con 40. F0 e passo massimo vengono
// dal più lungo di quelli misurati, col cuneo ancora quasi libero. Di lato, dalla parte dove la pianta pende, fa da puntello finché la tocca
export const CU = { L: 0.14, H: 0.025, W: 0.05, mu: 0.22, F0: 900, m: 1.9, eta: 0.7, max: 0.128, prop: 45e3, n: 4 };
// chi batte da solo picchia più forte quando il carico cresce: 5,6 m/s come nel video, fino a 8,5 (stima)
export const forza = (N) => 5.6 + 2.9 * Math.min(1, Math.max(0, (N - 4000) / 12000));
// Due cunei battuti a turno col carico N: ogni colpo raggiunge prima l'altro cuneo quasi a vuoto, poi solleva. Quanto sale la pianta (m)
export const alza = (N, v) => S * Math.min(0.022, 0.5 * CU.m * v * v * CU.eta / (N * (2 * CU.mu + S) + 2 * CU.F0));
const S = CU.H / CU.L, cl = (x, a, b) => Math.min(b, Math.max(a, x));

export class Cunei {
  constructor() { this.list = []; this.N = 0; this.who = null; }
  thick(w) { return S * w.d + (w.under ? this.thick(w.under) : 0); }
  lever(T, w) { return T.pivot - (w.p[0] * T.d[0] + w.p[1] * T.d[1]); }
  open(T, w, th = T.th) { return T.kerf + th * this.lever(T, w); }
  side(T, w) { return -w.p[0] * T.d[1] + w.p[1] * T.d[0]; }
  // fin dove può entrare: tutto, o finché la punta tocca legno o barra (eaten: punta mangiata dalla catena)
  top(w) { return Math.min(CU.max, w.room + (w.eaten || 0)); }
  full(w) { return w.d >= this.top(w) - 1e-3; }
  // in cima a una pila c'è chi non ne ha altri sopra
  tops() { return this.list.filter((w) => !this.list.some((q) => q.under === w)); }
  // inclinazione sotto la quale la pianta non può tornare indietro, e chi la tiene
  floor(T) {
    let th = -9, who = null;
    for (const w of this.tops()) { const l = this.lever(T, w); if (l < 0.02) continue; const f = (this.thick(w) - T.kerf) / l; if (f > th) { th = f; who = w; } }
    return { th, who };
  }
  // carico (N) su chi regge, dal momento che serve (N m)
  share(T, need, who) { this.who = need > 0 ? who : null; this.N = this.who ? need / this.lever(T, who) : 0; }
  need(T, th) { return Math.max(0, cl(T.k * th, -T.Mp, T.Mp) - T.load(th)); }
  // quanto entra spinto a mano: finché tocca
  byHand(T, w) { return cl((this.open(T, w) - (w.under ? this.thick(w.under) : 0)) / S - 0.001, 0.004, Math.min(CU.max, w.room)); }
  add(T, o) { const w = { p: o.p, n: o.n, a: o.a, room: o.room, d: 0, under: o.under || null }; w.d = this.byHand(T, w); this.list.push(w); return w; }
  drop(w) { this.list = this.list.filter((q) => q !== w); for (const q of this.list) if (q.under === w) q.under = w.under; }
  // colpo: v velocità della testa (m/s), q quanto è preso in pieno (0-1). Restituisce { dd quanto è entrato, stop: 'fondo' o 'testa' se
  // non può più entrare, out: è saltato fuori, N carico alla fine }
  drive(T, w, v, q) {
    const d0 = w.d, top = this.top(w), l = this.lever(T, w); let E = 0.5 * CU.m * v * v * CU.eta * q, N = 0;
    // preso di striscio mentre non regge niente: schizza via
    if (q < 0.7 && v > 4.5 && d0 < 0.06 && !(this.who === w && this.N > 60)) { this.drop(w); return { dd: 0, out: true, N: 0 }; }
    const others = this.tops().reduce((a, k) => k === w ? a : Math.max(a, this.lever(T, k) > 0.02 ? (this.thick(k) - T.kerf) / this.lever(T, k) : -9), -9), lim = Math.min(top, d0 + 0.022);
    while (E > 0 && w.d < lim) {
      const th = l > 0.02 ? (this.thick(w) - T.kerf) / l : -9; N = th > Math.max(others, T.th) - 1e-5 && th > -T.kerf / (T.r + T.pivot) ? this.need(T, th) / l : 0;
      E -= (N * (2 * CU.mu + S) + CU.F0) * 2e-4; w.d += 2e-4;
    }
    w.d = Math.min(w.d, lim); return { dd: w.d - d0, stop: w.d >= top - 1e-4 ? (w.room < CU.max ? 'fondo' : 'testa') : null, N };
  }
  // puntello di lato (N m) dalla parte s (segno della coordinata di traverso): conta finché il cuneo tocca ancora il fusto
  prop(T, s) { let m = 0; for (const w of this.tops()) { const y = this.side(T, w); if (y * s > 0.02 && this.thick(w) > this.open(T, w) - 0.0015) m += CU.prop * Math.abs(y); } return m; }
}
