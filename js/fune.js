// Fune del verricello: quanto tira, quanto si allunga, quanto tengono gli ancoraggi, che momento dà alla pianta.
//
// Verricello portatile a tamburo con motore a benzina (dati Portable Winch PCW5000): 1.000 kg al massimo, 12 m di fune al minuto a vuoto e
// 7,5 vicino al carico massimo; oltre, la fune slitta sul tamburo. Fune di poliestere da 12 mm: pesa 0,1 kg al metro e a 1.000 kg si allunga
// di circa il 6% (rigidezza EA 166 kN), quindi si tende poco alla volta e, quando la pianta si muove, continua a tirare per un tratto.
// Un ceppo tiene in proporzione al quadrato del diametro: 13 kN con 20 cm, 30 con 30, 53 con 40, 83 con 50 (Forest Research).
// La carrucola su un ancoraggio porta il doppio del tiro se la fune torna indietro, meno se fa un angolo più aperto; ne perde circa il 5%.
//
// Il tirfor (tirfor.js) usa una fune d'acciaio da 16,3 mm: 1 kg al metro (scheda Tractel TU32), circa 104 mm² di metallo, si allunga dello
// 0,4% a 3.200 kg. Cedono di più le due cinghie di poliestere, attorno al fusto e all'ancoraggio: insieme 4,5 cm a 3.200 kg (stima).
//
// Coordinate del fusto: x e y in orizzontale con l'origine al ceppo, z in alto.
// kg: portata; F la stessa in newton; EA rigidezza della fune; Cs cedevolezza delle cinghie (m/N); w peso al metro (N)
export const VE = { kg: 1000, F: 9810, v0: 0.2, v1: 0.125, EA: 166e3, Cs: 0, w: 1, eff: 0.95, molla: 0.9, hmin: 1, hmax: 5.5, peso: 9.81 };
export const TF = { kg: 3200, F: 31392, EA: 8e6, Cs: 1.43e-6, w: 9.81, eff: 0.95, terra: true }; // terra: conta dove la fune si posa
export const tiene = (d) => d * d * 1e7 / 30; // diametro in metri, forza in newton
const cl = (x, a, b) => Math.max(a, Math.min(x, b));

// Tiro (N) di una fune lunga L0 a riposo tesa su tratti lunghi D. Fa pancia per il suo peso e si allunga: le due cose insieme danno una curva
// sola, che va da pochi newton quando è lenta a centinaia di chili. Σ D (1 + w² D² / 24 T²) = L0 (1 + T / EA)
// m: dati della fune; ct: quanto cede il fusto a cui è legata (m/N)
export function tiro(D, L0, m = VE, ct = 0) {
  let S = 0, C = 0; for (const x of D) { S += x; C += m.w * m.w * x ** 3 / 24; }
  const a = L0 / m.EA + m.Cs + ct, e = S - L0; let T = Math.max(e / a, 0) + Math.cbrt(C / a); // da sopra: Newton scende dritto alla soluzione
  for (let i = 0; i < 40; i++) { const f = (a * T - e) * T * T - C, g = (3 * a * T - 2 * e) * T, n = T - f / g; if (!(n > 0)) { T *= 0.5; continue; } if (Math.abs(n - T) < 1e-4 * T + 1e-3) return n; T = n; }
  return T;
}
// La fune d'acciaio pesa: quando è lenta si posa a terra e solo i due capi restano sollevati, ognuno per √(2 T z / w). Quanta fune in più del
// filo dritto ci vuole in un tratto lungo D fra le quote z1 e z2 col tiro T, e di quanto cala per ogni newton
export function avanzo(D, z1, z2, T, w) {
  const x1 = Math.sqrt(2 * T * z1 / w), x2 = Math.sqrt(2 * T * z2 / w); if (x1 + x2 >= D) { const e = w * w * D ** 3 / (24 * T * T); return [e, -2 * e / T]; }
  const e = 2 / 3 * (z1 * z1 / Math.max(x1, 1e-3) + z2 * z2 / Math.max(x2, 1e-3)); return [e - (z2 - z1) ** 2 / (2 * D), -e / (2 * T)];
}
// tiro di quella fune: Q tratti { D, z1, z2 }; T0 da dove cominciare a cercarlo
export function tiroTerra(Q, L0, m, ct, T0 = 1e3) {
  let S = -L0; for (const q of Q) S += q.D; const a = L0 / m.EA + m.Cs + ct; let lo = 1, hi = 2e6, T = Math.min(hi, Math.max(lo, T0));
  for (let i = 0; i < 60; i++) { let f = S - a * T, g = -a; for (const q of Q) { const [e, d] = avanzo(q.D, q.z1, q.z2, T, m.w); f += e; g += d; } if (f > 0) lo = T; else hi = T; let n = T - f / g; if (!(n > lo && n < hi)) n = Math.sqrt(lo * hi); if (Math.abs(n - T) < 1e-5 * T + 1e-3) return n; T = n; }
  return T;
}
// pancia in mezzo a un tratto lungo D col tiro T
export const pancia = (D, T, m = VE) => m.w * D * D / (8 * Math.max(T, 1));

export class Fune {
  // h: quota della fascia sul fusto; C: { p, d } dove sta il verricello e diametro del suo ancoraggio; B: lo stesso per la carrucola, o null.
  // doppia: carrucola anche sul carico, forza doppia e metà velocità
  constructor({ h, C, B = null, doppia = false, m = VE }) { Object.assign(this, { h, C, B, doppia, m, ct: 0, L0: 0, T: 0, run: 0, slip: false, broke: null, v: 0 }); this.P = [0, 0, h]; }
  tende(D, L0 = this.L0, P = this.P) { if (!this.m.terra) return tiro(D, L0, this.m, this.ct); return this.Tq = tiroTerra(this.quote(D, P), L0, this.m, this.ct, this.Tq || 1e3); }
  // gli stessi tratti con le quote dei due capi
  quote(D, P) { const n = this.to.p, z = (v) => Math.max(0.02, v), Q = [{ D: D[0], z1: z(P[2]), z2: z(n[2]) }]; if (this.B) Q.push({ D: D[1], z1: z(this.B.p[2]), z2: z(this.C.p[2]) }); return Q; }
  get to() { return this.B || this.C; }
  // tratti di fune dalla pianta al verricello
  spans(P) { const l = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), n = this.to.p, k = this.doppia ? 2 : 1, D = [k * l(P, n)]; if (this.B) D.push(l(this.B.p, this.C.p)); return D; }
  // montata adesso, con un po' di fune in più
  lay(P, more = 0.5) { this.P = P; this.L0 = this.spans(P).reduce((a, b) => a + b, 0) + more; this.T = this.tende(this.spans(P)); }
  // forza sulla pianta se il punto legato è in P
  force(P) {
    const D = this.spans(P), n = this.to.p, k = this.doppia ? 2 : 1, F = this.tende(D, this.L0, P) * (this.B || this.doppia ? this.m.eff : 1) * k, l = D[0] / k || 1;
    return [F * (n[0] - P[0]) / l, F * (n[1] - P[1]) / l, F * (n[2] - P[2]) / l];
  }
  // carico (N) sull'ancoraggio del verricello e su quello della carrucola
  loads() {
    const T = this.T, B = this.B; if (!B) return [T * (this.doppia ? 2 : 1), 0]; const u = (a, b) => { const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, p = u(B.p, this.P), q = u(B.p, this.C.p);
    return [T, T * Math.hypot(p[0] + q[0], p[1] + q[1], p[2] + q[2])];
  }
  // P: punto legato, adesso; gas: sta tirando; molla: la sta lasciando andare. Restituisce chi ha ceduto ('C' o 'B') o null
  step(dt, P, gas, molla) {
    this.P = P; const D = this.spans(P), S = D.reduce((a, b) => a + b, 0), T0 = this.tende(D), full = T0 >= VE.F; this.slip = gas && full;
    let v = 0; if (gas && !full) v = VE.v0 + (VE.v1 - VE.v0) * cl(T0 / VE.F, 0, 1); else if (molla && this.L0 < S + 0.8) v = -VE.molla;
    this.v = v; if (v) { this.L0 = Math.max(1, this.L0 - v * dt); this.run += Math.max(0, v) * dt; } this.T = this.tende(this.spans(P)); return this.regge();
  }
  // gli ancoraggi reggono? Restituisce chi ha ceduto o null
  regge() {
    if (this.broke) return null; const [c, b] = this.loads(); if (this.B && b > this.B.F) return this.fail('B'); if (c > this.C.F) return this.fail('C'); return null;
  }
  // l'ancoraggio si strappa: la fune si allenta di colpo e lui resta spostato verso il carico
  fail(k) { const A = this[k]; this.broke = k; this.brokeT = this.loads()[k === 'B' ? 1 : 0]; A.F *= 0.35; this.L0 += 0.9; this.T = this.tende(this.spans(this.P)); return k; }
}
