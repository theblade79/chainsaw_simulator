// Fune del verricello: quanto tira, quanto si allunga, quanto tengono gli ancoraggi, che momento dà alla pianta.
//
// Verricello portatile a tamburo con motore a benzina (dati Portable Winch PCW5000): 1.000 kg al massimo, 12 m di fune al minuto a vuoto e
// 7,5 vicino al carico massimo; oltre, la fune slitta sul tamburo. Fune di poliestere da 12 mm: pesa 0,1 kg al metro e a 1.000 kg si allunga
// di circa il 6% (rigidezza EA 166 kN), quindi si tende poco alla volta e, quando la pianta si muove, continua a tirare per un tratto.
// Un ceppo tiene in proporzione al quadrato del diametro: 13 kN con 20 cm, 30 con 30, 53 con 40, 83 con 50 (Forest Research).
// La carrucola su un ancoraggio porta il doppio del tiro se la fune torna indietro, meno se fa un angolo più aperto; ne perde circa il 5%.
//
// Coordinate del fusto: x e y in orizzontale con l'origine al ceppo, z in alto.
export const VE = { F: 9810, v0: 0.2, v1: 0.125, EA: 166e3, w: 1, eff: 0.95, molla: 0.9, hmin: 1, hmax: 5.5, peso: 9.81 };
export const tiene = (d) => d * d * 1e7 / 30; // diametro in metri, forza in newton
const cl = (x, a, b) => Math.max(a, Math.min(x, b));

// Tiro (N) di una fune lunga L0 a riposo tesa su tratti lunghi D. Fa pancia per il suo peso e si allunga: le due cose insieme danno una curva
// sola, che va da pochi newton quando è lenta a centinaia di chili. Σ D (1 + w² D² / 24 T²) = L0 (1 + T / EA)
export function tiro(D, L0) {
  let S = 0, C = 0; for (const x of D) { S += x; C += VE.w * VE.w * x ** 3 / 24; }
  const a = L0 / VE.EA, e = S - L0; let T = Math.max(e / a, 0) + Math.cbrt(C / a); // da sopra: Newton scende dritto alla soluzione
  for (let i = 0; i < 40; i++) { const f = (a * T - e) * T * T - C, g = (3 * a * T - 2 * e) * T, n = T - f / g; if (!(n > 0)) { T *= 0.5; continue; } if (Math.abs(n - T) < 1e-4 * T + 1e-3) return n; T = n; }
  return T;
}
// pancia in mezzo a un tratto lungo D col tiro T
export const pancia = (D, T) => VE.w * D * D / (8 * Math.max(T, 1));

export class Fune {
  // h: quota della fascia sul fusto; C: { p, d } dove sta il verricello e diametro del suo ancoraggio; B: lo stesso per la carrucola, o null.
  // doppia: carrucola anche sul carico, forza doppia e metà velocità
  constructor({ h, C, B = null, doppia = false }) { Object.assign(this, { h, C, B, doppia, L0: 0, T: 0, run: 0, slip: false, broke: null, v: 0 }); this.P = [0, 0, h]; }
  get to() { return this.B || this.C; }
  // tratti di fune dalla pianta al verricello
  spans(P) { const l = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), n = this.to.p, k = this.doppia ? 2 : 1, D = [k * l(P, n)]; if (this.B) D.push(l(this.B.p, this.C.p)); return D; }
  // montata adesso, con un po' di fune in più
  lay(P, more = 0.5) { this.P = P; this.L0 = this.spans(P).reduce((a, b) => a + b, 0) + more; this.T = tiro(this.spans(P), this.L0); }
  // forza sulla pianta se il punto legato è in P
  force(P) {
    const D = this.spans(P), n = this.to.p, k = this.doppia ? 2 : 1, F = tiro(D, this.L0) * (this.B || this.doppia ? VE.eff : 1) * k, l = D[0] / k || 1;
    return [F * (n[0] - P[0]) / l, F * (n[1] - P[1]) / l, F * (n[2] - P[2]) / l];
  }
  // carico (N) sull'ancoraggio del verricello e su quello della carrucola
  loads() {
    const T = this.T, B = this.B; if (!B) return [T * (this.doppia ? 2 : 1), 0]; const u = (a, b) => { const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, p = u(B.p, this.P), q = u(B.p, this.C.p);
    return [T, T * Math.hypot(p[0] + q[0], p[1] + q[1], p[2] + q[2])];
  }
  // P: punto legato, adesso; gas: sta tirando; molla: la sta lasciando andare. Restituisce chi ha ceduto ('C' o 'B') o null
  step(dt, P, gas, molla) {
    this.P = P; const D = this.spans(P), S = D.reduce((a, b) => a + b, 0), T0 = tiro(D, this.L0), full = T0 >= VE.F; this.slip = gas && full;
    let v = 0; if (gas && !full) v = VE.v0 + (VE.v1 - VE.v0) * cl(T0 / VE.F, 0, 1); else if (molla && this.L0 < S + 0.8) v = -VE.molla;
    this.v = v; if (v) { this.L0 = Math.max(1, this.L0 - v * dt); this.run += Math.max(0, v) * dt; } this.T = tiro(this.spans(P), this.L0);
    if (this.broke) return null; const [c, b] = this.loads(); if (this.B && b > this.B.F) return this.fail('B'); if (c > this.C.F) return this.fail('C'); return null;
  }
  // l'ancoraggio si strappa: la fune si allenta di colpo e lui resta spostato verso il carico
  fail(k) { const A = this[k]; this.broke = k; this.brokeT = this.loads()[k === 'B' ? 1 : 0]; A.F *= 0.35; this.L0 += 0.9; this.T = tiro(this.spans(this.P), this.L0); return k; }
}
