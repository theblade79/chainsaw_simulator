// Girare il fusto a terra col giratronchi, per arrivare ai rami di sotto.
//
// Come si fa: il gancio morde il fusto dalla parte lontana e la punta del manico ci si appoggia da quella vicina; si tira la leva verso di sé, senza spingerla, con un piede
// avanti e uno arretrato pronto a reggere se il gancio scappa (Regione Piemonte, Tecniche fondamentali per l'operatore boschivo, 4.5; manuale del boscaiolo I.P.L.A., 4.2.1, dalla cui foto
// vengono anche posa e altezza delle mani; scuola forestale di Königsbronn). Finita la corsa la leva torna su a vuoto, col gancio che striscia sulla corteccia, e riprende più in là.
// Basta girare finché i rami rimasti sono fra le ore 8 e le ore 4: il quarto di sotto passa così di lato e sopra.
//
// Quanto pesa: il fusto sta su i rami di sotto come su gambe. Quelli dalla parte di chi tira si schiacciano mentre ci si passa sopra e fanno resistenza, quelli che si
// sollevano dall'altra spingono ancora un po' (un terzo, stima); in più c'è l'attrito di rotolamento sul terreno del bosco. Quanto regge ogni ramo viene dalla sua grossezza,
// lunghezza e direzione, scalato perché tutti insieme tengano il fusto all'altezza a cui sta. Fin verso i 60 cm un uomo ce la fa, oltre no ("assai impegnativo ... impossibile per
// legname lasciato lungo", I.P.L.A.).
const G = 9.81, RD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
// Attrezzo: 1,35 m (i più comuni sono da 130 a 157 cm, 3,4-4 kg). c: dalla punta all'anello del gancio; e: perno del gancio, di lato; g: dal perno alla punta del gancio; mani: sinistra
// e destra, dalla punta; eps: angolo fra il manico e la perpendicolare alla corteccia dove poggia. Chi tira: 70 kg col peso del corpo, 400 W, mani a 1,2 m/s (stime).
// att: attrito di rotolamento, in parte del peso; stacco: quanto di più ce ne vuole per partire
export const GT = { L: 1.35, c: 0.27, e: 0.036, g: 0.3, mani: [0.96, 1.23], eps: 40 * RD, F: 70 * G, P: 400, v: 1.2, morso: 4.5 * RD, corsa: 54 * RD, att: 0.08, stacco: 1.3, molla: 0.33, kg: 3.4, fin: 115 * RD };
const PASSO = 3 * RD;

export class Girata {
  // rami: quelli ancora attaccati, che reggono il fusto; resta: quelli da portare a tiro; M: massa del fusto e dei rami rimasti (kg); Mc: quella della parte che sta sui rami; R: raggio a petto d'uomo; h0: quota dell'asse adesso, hb: a terra
  constructor({ rami, resta, M, Mc, R, h0, hb }) {
    this.rami = rami.filter((b) => !b.via && !b.stub && !b.rott); this.tutti = (resta || rami).filter((b) => !b.via); this.R = R; this.hb = hb; this.h0 = Math.max(h0, hb); this.W = Mc * G; this.fi = this.om = 0; this.F = 0; this.b = 0; this.wl = 0; this.m = 0; this.verso = -1; this.dwell = 0; this.dx = 0; this.ev = []; this.corse = 0; this.duro = 0;
    this.Ta = GT.att * M * G * R; this.I = 0.4 * M * R * R + this.rami.reduce((t, b) => t + b.m * b.L * b.L / 3, 0) + 2; let n = 0; for (const b of this.rami) n += this.spinge(b, this.h0, b.th)[0]; this.kap = n > 0 ? Math.min(1, this.W / n) : 0;
    this.t = [1, -1].map((dir) => { const T = []; for (let i = 0; i <= 84; i++) T.push(this.stato(i * PASSO, dir)); return T; }); this.serve = this.quanto(); this.kg = 0;
  }
  // forza verticale (N) con cui un ramo che esce ad angolo th regge il fusto all'altezza y, e a che distanza di lato dall'asse
  spinge(b, y, th) {
    const l = Math.hypot(1, b.slope), dy = Math.cos(th) / l; if (dy > -0.05) return [0, 0]; const dx = Math.sin(th) / l, t = Math.max(0.05, (y + Math.cos(th) * b.R - 0.06) / -dy); if (t > 0.92 * b.L) return [0, 0];
    const I = 0.4 * Math.PI * b.r ** 4 / 4, k = 3 * b.sp.E * I / t ** 3, d = Math.min(0.5 * t, (b.L - t) * -dy); return [Math.min(k * d, 0.75 * b.sp.mor * Math.PI * b.r ** 3 / 4 / t / Math.max(0.25, Math.hypot(dx, b.slope / l))), Math.sin(th) * b.R + dx * t];
  }
  // girato di fi: altezza dell'asse e momento dei rami (N·m, positivo se aiuta a girare verso chi tira). dir: da che parte sta girando
  stato(fi, dir) {
    const som = (y) => { let n = 0, T = 0; for (const b of this.rami) { const q = this.spinge(b, y, b.th - fi), N = q[0] * this.kap * (q[1] * dir > 0.02 ? GT.molla : 1); n += N; T += N * q[1]; } return [n, T]; };
    let a = this.hb, z = this.h0 + 0.25, s = som(a); if (s[0] < this.W) return { y: a, T: s[1] }; for (let i = 0; i < 18; i++) { const m = (a + z) / 2; if (som(m)[0] > this.W) a = m; else z = m; } s = som(a); return { y: a, T: s[1] };
  }
  da(dir, c, fi = this.fi) { const T = this.t[dir > 0 ? 0 : 1], q = clamp(fi / PASSO, 0, T.length - 1.001), i = Math.floor(q); return mix(T[i][c], T[i + 1][c], q - i); }
  get y() { return this.da(1, 'y'); }
  // di quanto deve girare perché tutti i rami rimasti siano a portata della motosega, e quanto si può andare oltre
  quanto() { let a = 0, z = 240 * RD; for (const b of this.tutti) { const s = b.th < 0 ? b.th + 2 * Math.PI : b.th; a = Math.max(a, s - GT.fin); if (Math.abs(b.th) > GT.fin) z = Math.min(z, s + GT.fin); } return [clamp(a, 0, 240 * RD), Math.max(z, a)]; }
  // un ramo è già a portata?
  libero(b, fi = this.fi) { const a = Math.atan2(Math.sin(b.th - fi), Math.cos(b.th - fi)); return Math.abs(a) <= GT.fin + 0.02; }
  get fatto() { return this.fi >= this.serve[0]; }
  // forza alla mano (N) che ci vuole adesso per farlo girare
  forza(fi = this.fi, R = this.R) { return Math.max(0, (GT.stacco * this.Ta - this.da(1, 'T', fi)) / this.braccio(R)); }
  // la più grande lungo tutto il giro che serve
  massimo() { let m = 0; for (let f = 0; f <= this.serve[0]; f += PASSO) m = Math.max(m, this.forza(f)); return m; }
  braccio(R = this.R) { return (GT.mani[0] + GT.mani[1]) / 2 + R * Math.cos(GT.eps); }

  // corsa della leva: da b0 (su, verso il fusto) a b1 (giù, verso chi tira), dalla verticale; decisa a ogni presa secondo quanto sta alto il fusto
  campo(b0, b1) { this.b0 = b0; this.b1 = b1; }
  // dt; dito: angolo a cui si vuole portare la leva (null: la tiene dov'è); gas: tira e torna da solo. Rg: raggio dove morde
  passo(dt, dito, gas) {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, a = this.braccio(); this.dx = 0; for (let i = 0; i < n; i++) this.sub(h, a, dito, gas); this.kg = this.F / G;
  }
  sub(h, a, dito, gas) {
    let to = dito; if (gas) { to = this.verso < 0 ? this.b1 : this.b0; if (Math.abs(to - this.b) < 0.8 * RD || this.verso < 0 && this.fi >= this.meta()) { if ((this.dwell += h) > (this.verso < 0 ? 0.12 : 0.2)) { this.dwell = 0; this.verso *= -1; if (this.verso < 0 && this.fi >= this.meta()) { this.finita = true; this.verso = 1; } } if (this.verso < 0) to = this.b; } } if (to != null) to = clamp(to, this.b1, this.b0);
    const wv = to == null ? 0 : clamp((to - this.b) * 9, -GT.v / a, 1.5 / a), tira = wv < -0.02, preso = this.m >= GT.morso; this.preso = preso && tira;
    // il fusto: quello che spinge chi tira, i rami, l'attrito
    let T = 0; if (preso && tira) { const sale = this.F < 60 ? 5200 : 2400; this.F = clamp(this.F + clamp((-wv - this.om) * 5200, -7000, sale) * h, 0, Math.min(GT.F, GT.P / Math.max(0.12, Math.abs(this.om)) / a)); T = this.F * a; } else this.F = Math.max(0, this.F - 9000 * h);
    const df = this.rotola(h, T, this.I + (preso && tira ? 25 * a * a : 0), preso && (tira || to == null && -(T + this.da(-1, 'T')) < GT.F * a)); this.duro = preso && tira && this.F > 0.985 * GT.F && this.om < 0.02 ? this.duro + h : 0;
    // la leva: tirando va col fusto; se il fusto scappa via da solo il gancio si allenta; di ritorno striscia
    if (tira) {
      if (preso) { const w = Math.min(this.om, 2.4); this.b -= w * h; this.wl = -w; if (this.om > 2.4) { this.m = 0; } }
      else { this.wl += clamp(wv - this.wl, -14 * h, 14 * h); const d = this.wl * h; this.b += d; this.m += -d + Math.max(0, -df); if (this.m >= GT.morso) { this.ev.push({ t: 'morde' }); this.corse++; this.F = 40; } }
    } else { this.wl += clamp(wv - this.wl, -14 * h, 14 * h); this.b += this.wl * h; if (this.wl > 0.02) this.m = Math.max(0, this.m - 2.5 * this.wl * h); }
    this.b = clamp(this.b, this.b1, this.b0);
  }
  // il fusto sotto il momento T (N·m) di chi tira, i rami e l'attrito; I: inerzia; tenuto: non può tornare indietro. Restituisce di quanto è girato
  rotola(h, T, I, tenuto) {
    const avanti = T + this.da(1, 'T'), indietro = T + this.da(-1, 'T'), st = GT.stacco * this.Ta;
    if (Math.abs(this.om) < 1e-3) { this.om = 0; if (avanti > st) { this.om = 2e-3; if (this.parte !== 1) { this.parte = 1; this.ev.push({ t: 'parte', F: this.F }); } } else if (indietro < -st && !tenuto) { this.om = -2e-3; this.parte = -1; } }
    if (this.om) { const d = this.om > 0 ? 1 : -1, w = this.om + ((d > 0 ? avanti : indietro) - d * this.Ta - 1.6 * I * this.om) / I * h; this.om = w * d <= 0 ? 0 : w; if (!this.om) this.parte = 0; }
    const f0 = this.fi, y0 = this.y; this.fi = clamp(this.fi + this.om * h, 0, this.serve[1]); if (this.fi === 0 && this.om < 0) this.om = 0; const df = this.fi - f0; this.dx += df * (this.y + y0) / 2;
    if (y0 > this.hb + 0.004 && this.y <= this.hb + 0.004) this.ev.push({ t: 'atterra', v: Math.abs(this.om) });
    // rami che passano sotto il fusto: quelli che si piegherebbero troppo in poco spazio si spezzano (fibre oltre il 4%)
    if (df > 0) for (const b of this.rami) { const s = b.th < 0 ? b.th + 2 * Math.PI : b.th, x = s - Math.PI; if (!b.rott && x > f0 && x <= this.fi) { const spazio = Math.max(0.04, this.y - b.R), ang = Math.acos(clamp(b.slope / Math.hypot(1, b.slope), 0, 1)); if (b.r * ang / spazio > 0.04) this.ev.push({ t: 'ramo', b }); } }
    return df;
  }
  // tirato da una fune: T momento (N·m). Restituisce di quanto è girato e di quanto è avanzato
  torce(h, T) { this.dx = 0; const df = this.rotola(h, T, this.I, false); return [df, this.dx]; }
  // da solo si ferma un po' dopo che anche l'ultimo ramo è a portata
  meta() { return Math.min(this.serve[0] + 5 * RD, this.serve[1]); }
}

// punta, verso del manico, perno e punta del gancio con la leva all'angolo b su un fusto di raggio R: tutto attorno all'asse del fusto (x verso il lato lontano, y in su)
export function presaGT(b, R) {
  const t = b - GT.eps, T = [R * Math.sin(t), R * Math.cos(t)], u = [Math.sin(b), Math.cos(b)], v = [Math.cos(b), -Math.sin(b)], P = [T[0] + GT.c * u[0] + GT.e * v[0], T[1] + GT.c * u[1] + GT.e * v[1]], d = Math.hypot(...P), r = R - 0.012;
  const c = clamp((d * d + r * r - GT.g * GT.g) / (2 * d * r), -1, 1), g = Math.atan2(P[0], P[1]) + Math.acos(c); return { T, u, v, P, H: [r * Math.sin(g), r * Math.cos(g)], mani: GT.mani.map((h) => [T[0] + u[0] * h, T[1] + u[1] * h]) };
}
