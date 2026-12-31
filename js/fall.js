// Caduta della pianta: cerniera, distacco dal ceppo, schianto.
//
// Piano verticale della caduta: s orizzontale nella direzione della tacca (0 = asse del fusto), z in su. La pianta è un
// corpo rigido (fusto rastremato più chioma); th è l'inclinazione in avanti.
//
// 1) In piedi: la cerniera (spessore t, larghezza w) regge la pianta come una piastra di legno piegata. Momento massimo
//    Mp = sc · w t² / 4, con sc la resistenza a compressione del legno fresco lungo le fibre (abete ~17 MPa, faggio e
//    quercia ~25, Wood Handbook): le fibre davanti si schiacciano molto prima che quelle dietro si strappino, rigidezza k = E w t³ / 12 / Lf con le fibre che si piegano su un
//    tratto Lf ~ 1,5 t + 2 cm (stima). La pianta parte quando il momento del suo peso supera quello che la cerniera regge.
//    Se è dritta, o pende un po' indietro, la fanno partire i cunei: ogni colpo solleva il dietro di 3 mm.
// 2) Sulla cerniera: le fibre si schiacciano davanti e si strappano dietro una dopo l'altra, il momento cala con l'angolo.
//    Quando la tacca si chiude le due facce fanno leva e strappano la cerniera entro ~15°. Misurato sul video "Felling a
//    Big Spruce" inseguendo la corteccia: 5° 11° 24° 52° a un secondo l'uno dall'altro, tacca chiusa a ~52°, cerniera
//    strappata fra 60° e 75°.
// 3) Libera: il piede scivola sul ceppo, il fusto tocca terra. I rami sotto si piegano come molle e oltre metà della loro
//    lunghezza si spezzano; il terreno del bosco cede e smorza. L'aria frena la chioma (per l'abete pesa molto).
import { Cunei, alza } from './cunei.js';
import { Dondolo } from './dondolo.js';
const G = 9.81;
// Errori (tappa 4)
// - Barra pizzicata: se la pianta pende indietro si siede sul taglio. La cerniera si piega di M/(k - W) e quando cede
//   regge solo la barra (gioco: solco meno lo spessore della barra, barT) o il cuneo, che portano momento/braccio.
// - Fusto che si spacca ("barber chair"): il momento M che piega il legno rimasto (spessore t, larghezza w) può aprire una
//   fessura lungo le fibre. Energia liberata per m² di fessura: g = 6 M² / (E w² t³). La cerniera che si piega non passa
//   mai più di Mp, quindi con t piccolo g resta bassa: si spacca solo se la pianta tira molto in avanti quando il legno
//   rimasto è ancora spesso. Energia del legno verde lungo le fibre (gp): vedi physics.js. Per innescare la fessura dal
//   fondo piatto del solco e farla correre con le fibre che fanno da ponte serve più che nei provini piccoli, e di più
//   nelle piante grosse: 3 volte per innescarla e 1,5 per farla correre, in proporzione al diametro (30 cm = 1). Stime
//   tarate perché una cerniera di 1/10 del diametro su una pianta dritta non spacchi il fusto.
// - Caduta di lato: seconda rotazione sg, di traverso. La cerniera la impedisce finché regge sc·t·w²/4 per la parte di
//   fibre ancora intere; una cerniera più spessa da un lato gira l'asse di piega verso quel lato.
const cl = (x, a, b) => Math.max(a, Math.min(x, b));
// Curva del fusto che pende: dritto fino a 1,6 m (dove si taglia), poi si inclina in 3 m e prosegue diritto. Spostamento
// di lato alla quota h per una pendenza di 1 rad
export const sweep = (h) => h < 1.6 ? 0 : h < 4.6 ? (h - 1.6) ** 2 / 6 : h - 3.1;
// Legno rimasto nel taglio di abbattimento, a strisce lungo la direzione d: cerniera (dal fondo della tacca t0 indietro,
// senza interruzioni) e lembo dietro (taglio di punta che non è ancora uscito dal retro)
export function section(slot, d, t0) {
  const hc = slot.hc, by = 5 * hc, bq = 2 * hc, n = Math.ceil(slot.G / by), m = Math.ceil((slot.G + t0) / bq);
  const ins = new Float64Array(2 * n * m), unc = new Float64Array(2 * n * m);
  for (let k = 0; k < slot.inside.length; k++) {
    if (!slot.inside[k]) continue;
    const p = slot.at(k), i = Math.floor((-d[1] * p[0] + d[0] * p[1]) / by) + n, j = Math.floor((t0 - d[0] * p[0] - d[1] * p[1]) / bq);
    if (j < 0 || j >= m || i < 0 || i >= 2 * n) continue;
    ins[i * m + j]++; if (!slot.cut[k]) unc[i * m + j]++;
  }
  let A = 0, S2 = 0, S3 = 0, w = 0, Sy = 0, Syy = 0, Sty = 0, sA = 0, sQ = 0, open = 0;
  for (let i = 0; i < 2 * n; i++) {
    let t = 0, j = 0; const y = (i - n + 0.5) * by;
    // taglio della tacca andato un po' oltre il punto d'incontro (al massimo un quarto del diametro): la cerniera
    // comincia da dove c'è ancora legno
    const lim = slot.G * 0.25 / bq;
    while (j < lim && ins[i * m + j] > 0 && unc[i * m + j] < 0.35 * ins[i * m + j]) j++;
    if (j >= lim || !(ins[i * m + j] > 0)) j = 0;
    for (; j < m; j++) { const a = ins[i * m + j], f = a > 0 ? unc[i * m + j] / a : 0; if (a > 0 && f < 0.35 || !a && j > 1 && t > 0) break; t += f * bq; }
    // il lembo comincia solo dopo un tratto tagliato del tutto (il fronte del taglio può essere un po' obliquo)
    let clear = false;
    for (; j < m; j++) { if (ins[i * m + j] > 0 && unc[i * m + j] < 0.02 * ins[i * m + j]) clear = true; const a = clear ? unc[i * m + j] * hc * hc : 0; if (ins[i * m + j] > unc[i * m + j]) open += (ins[i * m + j] - unc[i * m + j]) * hc * hc; sA += a; sQ += a * (t0 - (j + 0.5) * bq); }
    if (t < 0.0015) continue;
    w += by; A += t * by; S2 += t * t * by; S3 += t ** 3 * by; Sy += y * by; Syy += y * y * by; Sty += t * y * by;
  }
  const yc = w ? Sy / w : 0, den = Syy - w * yc * yc;
  return { t: w ? A / w : 0, w, S2, S3, yc, slope: den > 1e-9 ? (Sty - A * yc) / den : 0, strapA: sA < 2e-4 ? 0 : sA, strapQ: sA ? sQ / sA : 0, open };
}
// momento del peso (delle vicine e della fune) di traverso alla caduta
const sideLoad = (T, U) => T.m * G * (T.Lc * Math.sin(T.sg) + T.yc * Math.cos(T.sg)) * Math.cos(T.th) + (U ? U.tSg : 0) + (T.fune ? T.tow()[1] : 0);
export class TreeFall {
  // o: r raggio, H altezza, hb quota del taglio di abbattimento, sp specie (rho, mor, E), rAt(z) raggio del fusto,
  // crown(z) lunghezza dei rami alla quota z (0 sotto la chioma), lean e side pendenza (rad) verso la tacca e di traverso,
  // t0 distanza del fondo della tacca dall'asse, close angolo della tacca (rad), h quota del fondo della tacca,
  // kerf altezza del solco, barT spessore della barra, stop lunghezza a cui la fessura si ferma (nodi), se il fusto si spacca
  constructor(o) {
    Object.assign(this, { lean: 0, side: 0, kerf: 0.0085, barT: 0.0047, stop: 3.5, cutK: 0 }, o);
    const n = 80, dz = (o.H - o.hb) / n;
    let m = 0, S = 0, I2 = 0, D = 0, gc = 0;
    this.crownA = [];
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) * dz, z = o.hb + s, b = o.crown(z);
      // rami e aghi: ~1,1 kg per m² di chioma vista di lato e per metro (peso fresco della chioma ~15-20% del fusto)
      const dm = (o.sp.rho * Math.PI * o.rAt(z) ** 2 + 2 * b * 1.6) * dz;
      m += dm; S += dm * s; I2 += dm * s * s; gc += dm * sweep(z);
      // area che ferma l'aria: la chioma è porosa (Cd ~0,45 sull'ingombro, valori da prove su conifere col vento forte)
      const A = (0.45 * 2 * b + 1.0 * 2 * o.rAt(z)) * dz;
      D += 0.5 * 1.2 * A * s * s * s;
      this.crownA.push([s, 0.5 * 1.2 * A]);
    }
    this.m = m; this.Lc = S / m; this.Ih = I2; this.I = I2 - m * this.Lc ** 2; this.D = D;
    this.gc = gc / m; this.qc = this.lean * this.gc; this.yc = this.side * this.gc;
    this.th = 0; this.om = 0; this.sg = 0; this.os = 0; this.wedge = 0; this.wedged = false; this.phase = 'su'; this.time = 0;
    this.fib = 1; this.barN = 0; this.wedgeN = 0; this.c = 0; this.cu = new Cunei();
    this.hinge(o.r, 2 * o.r);
    this.events = [];
    // rami: lunghezza rimasta davanti (verso terra), ogni mezzo metro
    this.br = [];
    for (let z = Math.ceil(o.hb * 2) / 2 + 0.25; z < o.H; z += 0.5) this.br.push({ s: z - o.hb, L: o.crown(z), L0: o.crown(z), r: o.rAt(z) });
  }
  hinge(t, w, sec) {
    this.t = Math.max(t, 0); this.w = Math.max(w, 0);
    Object.assign(this, sec || { S2: this.w * this.t ** 2, S3: this.w * this.t ** 3, slope: 0, strapA: 0, strapQ: 0 });
  }
  // spostamento dell'asse del fusto verso la tacca, a distanza l dal taglio
  bend(l) { return this.lean * sweep(this.hb + l); }
  // braccio dei due cunei messi dal taglio automatico: dietro, o girati di wa (rad) verso chi taglia se poi la barra deve passare in mezzo
  // quanto possono sollevare al massimo (m): coi fusti grossi se ne mettono altri sopra (Husqvarna: prima uno accanto all'altro, poi uno sull'altro)
  get wmax() { return this.r > 0.31 ? 0.07 : 0.045; }
  get lw() { return this.r * Math.cos(this.wa || 0) + this.pivot; }
  // perno: mezzeria della cerniera, alla quota del taglio di abbattimento
  get pivot() { return this.t0 - this.t / 2; }
  get Mp() { return this.sp.sc * this.S2 / 4; }
  get k() { return this.sp.E * this.S3 / 12 / (1.5 * this.t + 0.02); }
  // momento che la cerniera intera regge di traverso
  get Ms() { return this.sp.sc * this.t * this.w ** 2 / 4; }
  // momento del peso attorno alla cerniera con l'inclinazione th (il baricentro parte dietro il perno), più quello della fune del verricello
  load(th) { return this.m * G * (this.Lc * Math.sin(th) + (this.qc - this.pivot) * Math.cos(th)) + (this.fune ? this.tow(th)[0] : 0); }
  // punto del fusto a cui è legata la fune (fune.js): in avanti, di traverso, in alto
  tieAt(th = this.th) {
    const f = this.fune, l = f.h - this.hb, q = this.bend(l) + (f.back || 0); let s, z; if (this.X == null && !this.hung) { const c = Math.cos(th), n = Math.sin(th), x = q - this.pivot; s = this.pivot + x * c + l * n; z = this.hb - x * n + l * c; } else [s, z] = this.at(q, l);
    return [s, l * Math.sin(this.sg) + this.side * sweep(f.h), z];
  }
  // dal piano della caduta alle coordinate del fusto
  tieW(p = this.tieAt()) { const d = this.d, o = this.org; return [o[0] + d[0] * p[0] - d[1] * p[1], o[1] + d[1] * p[0] + d[0] * p[1], p[2]]; }
  // forza della fune in avanti, di traverso, in alto; momento sulla cerniera in avanti e di traverso
  towF(p) { const F = this.fune.force(this.tieW(p)), d = this.d; return [F[0] * d[0] + F[1] * d[1], F[1] * d[0] - F[0] * d[1], F[2]]; }
  tow(th = this.th) { const p = this.tieAt(th), F = this.towF(p), z = p[2] - this.hb; return [F[0] * z - F[2] * (p[0] - this.pivot), F[1] * z - F[2] * p[1]]; }
  // Con la fune tesa l'equilibrio si cerca a passi: la pianta che si inclina la allenta. Restituisce dove si ferma e se invece parte
  balance(floor) {
    const k = Math.max(this.k, 1), Mp = this.Mp, g = (t) => this.load(t) - cl(k * t, -Mp, Mp); let t = Math.max(this.th, floor), a = g(t); const s = a > 0 ? 1 : -1;
    for (let i = 0; i < 150; i++) { const h = i < 40 ? 2.5e-4 : 1e-3, n = t + s * h; if (n <= floor) return [floor, false]; const b = g(n); if (b * s <= 0) return [t + s * h * a / (a - b || 1), false]; t = n; a = b; }
    return [t, s > 0];
  }
  // col taglio normale da dietro il fusto si spaccherebbe? (momento del peso oltre quello che una cerniera abbastanza
  // sottile da non spaccarsi riesce a frenare)
  get risky() {
    const t = this.Gi * this.sp.E / (0.375 * this.sp.sc ** 2);
    return this.m * G * (this.qc - this.t0 + t / 2) + (this.fune ? this.tow(0)[0] : 0) > this.sp.sc * 1.9 * this.r * t * t / 4;
  }
  // energia per innescare la fessura (J/m²); per farla correre basta la metà
  get Gi() { return 3 * this.sp.gp * this.r / 0.15; }
  // energia liberata per m² di fessura lungo le fibre (J/m²) col momento M
  split(M) { return 6 * M * M / (this.sp.E * Math.max(this.w * this.S3, 1e-9)); }
  // Colpo d'accetta a v m/s su uno dei due cunei (energia e attrito in cunei.js). room: spazio libero dietro la barra (m), se è ancora nel
  // taglio. Il cuneo sale 1,8 mm ogni cm
  hit(room = 1, v = 5.6) {
    const lever = this.lw, top = Math.min(this.wmax, room * 0.18 - this.kerf);
    if (!this.wedged) { this.wedged = true; this.wedge = Math.min(0, this.th * lever); }
    const was = this.wedge;
    this.wedge = Math.max(was, Math.min(top, was + alza(this.wedgeN, v)));
    this.events.push(['cuneo', this.wedge - was]);
    return this.wedge - was;
  }
  // appoggi quando la pianta si siede indietro: solco chiuso, barra o cuneo
  prop(dt, bar) {
    const lever = this.lw, C = this.cu; let floor = -this.kerf / (this.r + this.pivot), on = 'solco';
    if (bar != null && this.pivot - bar > 0.03) { const f = -(this.kerf - this.barT) / (this.pivot - bar); if (f > floor) { floor = f; on = 'barra'; } }
    if (this.wedged && this.wedge / lever > floor) { floor = this.wedge / lever; on = 'cuneo'; }
    const F = C.list.length ? C.floor(this) : null; if (F && F.who && F.th > floor) { floor = F.th; on = 'cunei'; } // messi a mano (cunei.js)
    // qualcuno spinge il fusto e lo tiene su finché la barra non è uscita (help: secondi che restano dopo l'uscita)
    if (this.help > 0) { if (bar == null) this.help -= dt; floor = Math.max(floor, 0); on = 'spinta'; }
    return { floor, on, F };
  }
  // Spinta con la stanga (stanga.js): F forza in orizzontale (N), h quota della punta (m), c e s coseno e seno dell'angolo fra la spinta e la
  // direzione di caduta. Momento sulla cerniera in avanti e di traverso
  get poleM() { const p = this.pole; return p ? [p.F * p.c * (p.h - this.hb), p.F * p.s * (p.h - this.hb)] : [0, 0]; }
  // In piedi con qualcuno che la spinge: la pianta dondola. Cerniera elastica fino a Mp, poi si schiaccia e resta piegata (tp); fusto che si
  // flette; dietro si siede sugli appoggi e perde quasi tutta la velocità. Se passa il punto in cui il suo peso vince la cerniera, parte
  sway(dt, bar) {
    const S = this.sw || (this.sw = new Dondolo(this)); if (this.t < 1.5e-3 && !this.strapA) return this.go(); if (this.strapA || this.fune && this.fune.T > 40) { S.free(dt); return this.static(dt, bar); }
    if (!S.on) { S.on = true; S.tp = cl(this.th, -1, 1) - cl(this.load(this.th) / Math.max(this.k, 1), -this.Mp / this.k, this.Mp / this.k); this.om = 0; S.u = S.ue(this.th); }
    this.barN = 0; this.sits = false; this.held = false; const { floor, on, F } = this.prop(dt, bar), lever = on === 'cuneo' ? this.lw : this.r + this.pivot, k = Math.max(this.k, 1), Mp = this.Mp, P = this.poleM, p = this.pole, f = p ? S.phi(p.h - this.hb) * p.F : 0, W = this.m * G * this.Lc;
    const I = this.Ih + this.m * this.pivot ** 2, det = I * S.mqq - S.mqt ** 2, ct = 2 * 0.04 * Math.sqrt(k * I), n = Math.ceil(dt / 1e-3), h = dt / n; let N = 0, M = 0;
    for (let i = 0; i < n; i++) {
      M = k * (this.th - S.tp); if (Math.abs(M) > Mp) { M = Mp * Math.sign(M); S.tp = this.th - M / k; }
      const L = this.load(this.th), a = L + S.kgt * (S.u - S.ue(this.th)) - M + P[0] - ct * this.om - this.D * this.om * Math.abs(this.om), b = S.kgt * this.th - S.kq * S.u - S.cq * S.v + (p ? f * p.c : 0);
      const down = this.th <= floor + 1e-7 && this.om <= 0, vb = b / S.mqq;
      if (down && a - S.mqt * vb < 0) { // seduta sull'appoggio
        if (this.om < -0.002) { const d = -1.12 * this.om; if (this.om < -0.006) this.events.push(['siede', -this.om * this.L0top]); this.om += d; S.v -= S.mqt / S.mqq * d; } else this.om = 0; this.th = Math.max(this.th, floor); S.v += vb * h; N += (S.mqt * vb - a) / lever / n;
      } else { this.om += (a * S.mqq - S.mqt * b) / det * h; S.v += (I * b - S.mqt * a) / det * h; }
      this.th = Math.max(floor, this.th + this.om * h); S.u += S.v * h; S.vs += (-S.kq * S.us - S.cq * S.vs + (p ? f * p.s : 0)) / S.mqq * h; S.us += S.vs * h;
      if (this.split(Math.min(Math.max(M, 0), Mp)) > this.Gi) return this.crackOpen();
      if (this.om > 0 && this.th > 0.002 && L > 0 && (L > Mp || k < W && L > M && this.th - S.tp > 0)) return this.go();
    }
    this.wedgeN = N; this.cu.share(this, on === 'cunei' ? N * lever : 0, F && F.who); if (on === 'barra') this.barN = N * lever / Math.max(0.03, this.pivot - bar);
    // di traverso la cerniera è larga: non si piega, al massimo si strappa da un lato
    const Ls = sideLoad(this) + P[1], Rs = this.Ms + (this.cu.list.length ? this.cu.prop(this, Math.sign(Ls)) : 0); if (Math.abs(Ls) > Rs) this.events.push(['traverso', Math.sign(Ls)]);
    const l = this.H - this.hb; S.top = this.th * l + S.u; S.vtop = this.om * l + S.v; if (!p && Math.abs(this.om) < 2e-4 && S.still) { this.sw = null; this.om = 0; }
  }
  get L0top() { return this.H - this.hb; }
  // bar: posizione del bordo posteriore della barra lungo la direzione della tacca, se è nel taglio
  static(dt, bar) {
    const lever = this.lw, k = Math.max(this.k, 1), W = this.m * G * this.Lc, Mp = this.Mp;
    this.barN = 0; this.sits = false;
    let L0 = this.load(0);
    if (this.t < 1.5e-3 && !this.strapA) return this.go();
    if (this.strapA && L0 > 0) {
      // il lembo dietro tiene la pianta: tira come una corda, col braccio fino alla cerniera
      if (L0 < 0.7 * this.sp.mor * this.strapA * (this.pivot - this.strapQ)) { this.th += -this.th * Math.min(1, dt * 6); this.held = true; return; }
      this.strapA = 0; this.held = false; this.events.push(['lembo', 1]);
    }
    this.held = false;
    const tip = (L) => {
      if (L <= 0) return false;
      if (this.split(Math.min(L, Mp)) > this.Gi) { this.crackOpen(); return true; }
      return false;
    };
    if (tip(L0)) return;
    const C = this.cu, { floor, on, F } = this.prop(dt, bar);
    // sta per sedersi: il peso piega indietro la cerniera con oltre un terzo del momento che regge
    this.sits = L0 < 0 && !(this.help > 0) && !this.wedged && !C.list.length && -L0 > 0.35 * Mp;
    let e = k > 1.02 * W ? L0 / (k - W) : L0 > 0 ? 1 : -1, run = null;
    if (Math.abs(k * e) > Mp) e = L0 > 0 ? 1 : -1;
    if (this.fune && this.fune.T > 40) { // la fune tira: di traverso può strappare la cerniera da un lato
      const Ls = sideLoad(this), Rs = this.Ms + (C.list.length ? C.prop(this, Math.sign(Ls)) : 0); if (Math.abs(Ls) > Rs) { this.events.push(['traverso', Math.sign(Ls)]); return; }
      [e, run] = this.balance(floor);
    }
    e = Math.max(e, floor);
    this.th += (Math.min(e, 0.12) - this.th) * Math.min(1, dt * 6);
    const L = this.load(this.th), R = cl(k * this.th, -Mp, Mp), need = Math.max(0, R - L);
    this.wedgeN = need / lever; C.share(this, on === 'cunei' ? need : 0, F && F.who);
    if (on === 'barra' && this.th < floor * 0.9) this.barN = need / (this.pivot - bar);
    if (tip(L)) return;
    if (run != null ? run && this.th > 0.002 : L > 0 && (L > Mp || (k < W && L > k * this.th))) this.go();
  }
  go() {
    this.phase = 'cerniera'; this.th0 = this.th; this.om = Math.max(this.om, 0.004);
    // l'asse di piega è l'asse debole della sezione rimasta: gira verso il lato dove la cerniera è più spessa
    this.turn = Math.atan(cl(this.slope, -1, 1) / 2);
    this.events.push(['parte', 1]);
  }
  crackOpen() {
    this.phase = 'spacco'; this.c = 0.05; this.th0 = this.th; this.ths = 0; this.om = Math.max(this.om, 0.004);
    this.qs = this.t0 - this.t; this.turn = 0;
    this.events.push(['spacco', this.t]);
  }
  step(dt, bar) {
    if (this.phase === 'fermo') return;
    if (this.phase === 'su') return this.pole || this.sw ? this.sway(dt, bar) : this.static(dt, bar);
    this.time += dt; if (this.sw) this.sw.free(dt);
    const f = { cerniera: this.onHinge, spacco: this.onSplit, sedia: this.onChair, libera: this.free }[this.phase];
    const n = Math.ceil(dt / (this.phase === 'libera' || this.phase === 'sedia' ? 2e-4 : 1e-3)), h = dt / n, ph = this.phase;
    for (let i = 0; i < n && this.phase === ph; i++) f.call(this, h);
  }
  onHinge(h) {
    const c = this.close, x = this.th - this.th0;
    // fibre ancora intere: si strappano da dietro man mano che la cerniera si apre; chiusa la tacca, tutte entro 15°
    let f = Math.exp(-x / 0.45);
    if (this.th > c) f *= Math.max(0, 1 - (this.th - c) / 0.26);
    if (this.t < 1.5e-3) f = 0;
    if (f < this.fib - 0.06) this.events.push(['fibre', this.fib - f]);
    if (f < this.fib - 0.06 || f === 0) this.fib = f;
    // finché la piega è piccola la cerniera è elastica (con pochi mm di legno si flette senza cedere)
    const M = Math.min(this.Mp * f, this.k * Math.max(this.th, 0)), a = this.load(this.th) - Math.sign(this.om) * this.D * this.om ** 2;
    const I = this.Ih + this.m * this.pivot ** 2, U = this.urti;
    if (U) U.step(h);
    if (this.push > 0) { this.push -= h; if (this.th > this.pushTo) this.push = 0; }
    const al = (a - M + (U ? U.tTh : 0) + this.lifting * (this.pushM || 0) + this.poleM[0]) / I;
    // tagliata e in bilico sul ceppo: chi smette di spingere troppo presto la vede tornare a sedersi
    this.om = Math.max(this.rock && this.th > this.th0 + 1e-6 ? -9 : 0, this.om + al * h);
    // di traverso: il peso fuori asse contro la larghezza della cerniera; col fusto che si abbassa il peso non spinge più
    const Ls = sideLoad(this, U), Rs = this.Ms * f + (this.cu.list.length ? this.cu.prop(this, Math.sign(Ls)) : 0);
    if (this.os === 0 && Math.abs(Ls) <= Rs) this.os = 0;
    else {
      const was = this.os;
      this.os += (Ls - (was || Ls) / Math.abs(was || Ls) * Rs - Math.sign(was) * this.D * was * was) / I * h;
      if (was * this.os < 0) this.os = 0;
      if (!this.gave && Math.abs(Ls) > Rs && f > 0.15) { this.gave = true; this.events.push(['lato', Math.sign(Ls)]); }
    }
    this.sg += this.os * h;
    // tacca chiusa: le facce si toccano e il perno passa al bordo davanti del ceppo; l'urto toglie un po' di velocità
    if (this.th > c && !this.shut) { this.shut = true; this.om *= 0.93; this.events.push(['chiusa', this.om]); }
    this.th += this.om * h; if (this.rock && this.th < this.th0) { if (this.om < -0.006) this.events.push(['siede', -this.om * this.L0top]); this.th = this.th0; this.om = 0; }
    // senza cerniera il piede resta appoggiato al ceppo per attrito finché il fusto è abbastanza inclinato (~35°)
    const loose = this.t < 1.5e-3 ? this.th > 0.6 : f <= 0;
    // la cima tocca terra prima che la cerniera ceda (pendii, tacche molto aperte): comunque si passa al corpo libero
    if (loose || this.th > 1.45) return this.release();
    // fusto tagliato tutto e appoggiato a una vicina: la faccia del taglio poggia sullo spigolo del ceppo e la tiene solo
    // l'attrito (legno su legno umido ~0,45, stima). Se la spinta di traverso lo supera il piede scivola via
    if (this.t < 1.5e-3 && this.th > 0.08 && U && U.grip > 0) {
      const s = Math.sin(this.th), c = Math.cos(this.th), W = this.m * G - U.fz, Rt = this.m * al * this.Lc - U.fx * c - W * s, Rn = W * c - U.fx * s - this.m * this.om ** 2 * this.Lc;
      this.slipN = Math.max(this.slipN || 0, Rn > 0 ? Math.abs(Rt) / Rn : 9);
      this.slipT = Math.abs(Rt) > 0.45 * Rn ? (this.slipT || 0) + h : 0;
      if (this.slipT > 0.03) { this.events.push(['scivola', 1]); return this.release(); }
    }
    // in bilico sul ceppo: il peso cade ancora dentro la base e niente la muove più. Si può spingere (shove)
    this.calm = this.om === 0 && !(this.push > 0) && !(this.pole && this.pole.F > 20) ? (this.calm || 0) + h : 0;
    if (this.calm > 1.5 && U && U.grip > 0.01 * this.m * G) { this.phase = 'fermo'; this.lodged = true; return; }
    this.poised = this.calm > 1.5;
    // ferma contro una vicina con la cerniera ancora attaccata
    this.rest = U && U.grip > 0.01 * this.m * G && this.om < (U.creep ? 0.012 : 0.004) && this.th - this.th0 > 0.03 && !U.moving ? (this.rest || 0) + h : 0;
    if (this.rest > 1.2) { this.phase = 'fermo'; this.lodged = true; }
  }
  // la cerniera non c'è più: corpo libero
  release() {
    this.fib = 0;
    this.events.push(['strappo', 1]);
    const p = this.com();
    this.phase = 'libera'; this.rest = 0;
    this.X = p[0]; this.Z = p[1];
    const rx = p[0] - this.pivot, rz = p[1] - this.hb;
    this.vx = this.om * rz; this.vz = -this.om * rx;
    this.loose = true;
  }
  // pianta tagliata rimasta in bilico: una stanga spinge a ~4 m d'altezza con ~300 N (stima); se non basta per il suo peso,
  // la alzano i cunei battuti dietro. Si smette appena il baricentro ha passato il bordo del ceppo
  get need() { return this.X == null ? Math.max(0, -this.load(this.th)) + this.Mp * this.fib : this.m * G * Math.max(0, this.r * 0.9 - this.Lc * Math.sin(this.th)); }
  get heavy() { return 1.25 * this.need > 1200; }
  // un colpo sui cunei dietro: la alza quanto hit(), e il cuneo la tiene dov'è arrivata
  lift(v = 5.6) {
    const need = this.need, lever = 1.9 * this.r, dw = alza(need / lever, v); if (this.liftTh == null) this.pushTo = this.th0 + Math.max(0, (this.pivot - this.qc) / this.Lc) + 0.02;
    this.liftTh = Math.max(this.liftTh == null ? this.th : this.liftTh, this.th) + dw / lever; this.pushM = Math.max(1200, 1.25 * need); this.calm = 0; this.poised = false; this.wedged = true; this.wedge = Math.min(0.045, Math.max(0, this.wedge) + dw); this.events.push(['cuneo', dw]);
  }
  // quanto spinge adesso (stanga o cunei): da 0 a 1
  get lifting() { return this.push > 0 ? 1 : this.liftTh != null ? cl((this.liftTh - this.th) / 0.0015, 0, 1) : 0; }
  shove() {
    const need = this.need;
    this.hard = this.heavy;
    this.pushM = Math.max(1200, 1.25 * need); this.pushTo = this.th0 + Math.max(0, (this.pivot - this.qc) / this.Lc) + 0.02;
    this.push = 12; this.calm = 0; this.poised = false;
  }
  // pianta impigliata: il verricello prende il piede, lo sposta di fianco al ceppo e lo tira indietro (fino a 30 kN)
  winch() {
    if (!this.lodged) return;
    this.lodged = false; this.rest = 0;
    if (this.X == null) { this.phase = 'cerniera'; this.release(); } else this.phase = 'libera';
    this.pull = { x: null, off: 0, side: this.pull ? this.pull.side : 1 };
  }
  // lo stesso con la fune vera, legata al piede: tira quanto tira lei (fune.js), e si ferma se chi la tiene si ferma
  hook(f) {
    if (!this.lodged) return false; this.fune = f; this.lodged = false; this.rest = 0; if (this.X == null) { this.phase = 'cerniera'; this.release(); } else this.phase = 'libera';
    const F = this.towF(this.tieAt()); this.pull = { fune: true, off: 0, side: F[1] < 0 ? -1 : 1, still: 0 }; return true;
  }
  // il piede si sposta di traverso di y, la cima resta appoggiata dov'è
  foot2(y) {
    const p = this.at(0, 0)[0], d = this.d, e = [-d[1], d[0]], X = Math.max(1.5, Math.sin(this.th) * (this.H - this.hb) * 0.6), F = [this.org[0] + d[0] * p + e[0] * y, this.org[1] + d[1] * p + e[1] * y]; this.org = [this.org[0] + e[0] * y, this.org[1] + e[1] * y]; const was = this.d.slice(); this.turnBy(-Math.atan2(y, X));
    const q = this.at(0, 0)[0]; this.org = [F[0] - this.d[0] * q, F[1] - this.d[1] * q]; return was;
  }
  // punta della lamina rimasta sul ceppo, piegata ad arco di un angolo a: spostamento e altezza
  arc(a) { const c = this.c; return Math.abs(a) < 1e-4 ? [c * a / 2, c] : [c * (1 - Math.cos(a)) / a, c * Math.sin(a) / a]; }
  // fessura che sale: la lamina davanti (spessore t) si piega ad arco. Momento costante, quello che fa correre la fessura
  onSplit(h) {
    const E = this.sp.E, EI = E * this.S3 / 12, Mc = Math.sqrt(E * this.w * this.S3 * this.Gi / 12);
    this.ths = Math.max(0, this.th - this.th0);
    const c = Math.min(this.stop, Math.max(this.c, EI * this.ths / Mc));
    if (c - (this.cs || 0) > 0.25) { this.cs = c; this.events.push(['fessura', c]); }
    this.c = c;
    const [xt] = this.arc(this.ths), x = this.com()[0] - this.pivot - xt / 2;
    const M = this.m * G * x - this.D * this.om ** 2, I = this.I + this.m * (this.Lc - c) ** 2;
    this.om = Math.max(0, this.om + (M - Mc) / I * h);
    this.th += this.om * h;
    if (c >= this.stop) { this.phase = 'sedia'; this.th1 = this.th; this.a1 = this.ths; this.fib = 1; this.events.push(['schianto', c]); }
  }
  // la pianta gira in cima alla lamina, il piede scatta indietro e in alto; la cima arriva a terra e resta appoggiata lì
  onChair(h) {
    // se la lamina regge ancora la pianta quasi ferma, cede piano: è già piena di fessure
    if (this.om < 0.05 && this.th < 0.8) this.tire = (this.tire || 0) + h;
    const f = this.fib = Math.exp(-(this.th - this.th1) / 0.25 - (this.tire || 0) / 1.2);
    this.ths = this.a1 * f;
    const [xt, zt] = this.arc(this.ths), px = this.pivot + xt, pz = this.hb + zt, C = this.com();
    let T = this.m * G * (C[0] - px) - this.Mp * f * Math.sign(this.om || 1) - this.D * 0.5 * this.om * Math.abs(this.om);
    const s = Math.sin(this.th), c = Math.cos(this.th), K = this.m * G / 0.06, I = this.I + this.m * (this.Lc - this.c) ** 2, Cd = 0.7 * Math.sqrt(K * this.m);
    let hit = 0;
    for (const b of this.br) {
      const q = this.bend(b.s) + b.r, p = this.at(q, b.s), vz = -this.om * (p[0] - px);
      if (p[1] < 0) { T -= Math.max(0, -K * p[1] - Cd * vz) * (p[0] - px); hit = Math.max(hit, -vz); }
      const gap = Math.max(p[1], 0), u = b.L - gap;
      if (b.L <= 0.05 || u <= 0 || s < 0.3) continue;
      T -= Math.max(0, 300 * u / Math.max(b.L0, 0.3) - 60 * vz) * (p[0] - px);
      if (u > 0.5 * b.L) { const L = Math.max(gap * 1.6, 0.02); if (b.L0 > 0.3 && L < 0.7 * b.L) this.events.push(['ramo', b.L0]); b.L = Math.min(b.L, L); }
    }
    // attrito in cima alla lamina, dove il fusto resta appoggiato
    T -= 0.03 * this.m * G * Math.tanh(this.om / 0.02);
    this.om += T / I * h; this.th += this.om * h;
    const v = this.om * this.c;
    if (v > (this.kick || 0)) this.kick = v;
    if (hit > 1.2 && this.time - (this.lastHit || -1) > 0.15) { this.lastHit = this.time; this.events.push(['terra', hit]); }
    this.rest = Math.abs(this.om) < 0.02 && this.th > 1 ? (this.rest || 0) + h : 0;
    if (this.rest > 0.5) { this.phase = 'fermo'; this.chair = true; }
  }
  // rotazione di tutta la pianta attorno alla verticale del piede
  turnBy(a) {
    if (!a) return;
    const c = Math.cos(a), s = Math.sin(a), d = this.d, p = this.at(0, 0)[0], b = [this.org[0] + d[0] * p, this.org[1] + d[1] * p];
    this.d = [d[0] * c - d[1] * s, d[0] * s + d[1] * c];
    this.org = [b[0] - this.d[0] * p, b[1] - this.d[1] * p];
    if (this.roll) { const q = this.roll, w = Math.cos(a / 2), z = Math.sin(a / 2); const { x: X, y: Y, z: Z, w: W } = q; q.set(w * X - z * Y, w * Y + z * X, w * Z + z * W, w * W - z * Z); }
  }
  // rotto in alto: la pianta gira attorno alla cima della lamina
  get hung() { return this.phase === 'spacco' || this.phase === 'sedia' || this.chair; }
  com() { return this.at(this.qc, this.Lc); }
  // punto del corpo: q di traverso (davanti positivo, dall'asse alla base), l lungo il fusto dal taglio in su -> piano
  // della caduta
  at(q, l) {
    const c = Math.cos(this.th), s = Math.sin(this.th);
    if (this.hung) {
      const [xt, zt] = this.arc(this.ths), x = q - this.pivot, z = l - this.c;
      return [this.pivot + xt + x * c + z * s, this.hb + zt - x * s + z * c];
    }
    if (this.X == null) { // ancora sulla cerniera
      const x = q - this.pivot;
      return [this.pivot + x * c + l * s, this.hb - x * s + l * c];
    }
    const z = l - this.Lc, x = q - this.qc;
    return [this.X + x * c + z * s, this.Z - x * s + z * c];
  }
  // faccia di sotto del fusto alla distanza q dall'asse. Taglio inclinato: cutK è la pendenza del piano lungo la caduta
  // (positiva: sale verso dove cade), hb la sua quota sotto il perno
  foot(q) { return this.cutK * (q - this.pivot); }
  // Tagliato tutto lungo un piano inclinato: oltre l'attrito (legno su legno umido 0,45, stima: ~24°) il fusto non sta sul
  // ceppo, scivola giù lungo il taglio
  slides() { return Math.abs(this.cutK) > 0.45; }
  free(h) {
    const c = Math.cos(this.th), s = Math.sin(this.th);
    let Fx = 0, Fz = -this.m * G, T = 0;
    const add = (px, pz, fx, fz) => { Fx += fx; Fz += fz; T += (pz - this.Z) * fx - (px - this.X) * fz; };
    const vel = (px, pz) => [this.vx + this.om * (pz - this.Z), this.vz - this.om * (px - this.X)];
    // aria sulla chioma: contro la velocità di traverso al fusto
    for (let i = 0; i < this.crownA.length; i += 4) {
      const [l, A] = this.crownA[i], z = l - this.Lc, x = this.bend(l) - this.qc, px = this.X + x * c + z * s, pz = this.Z - x * s + z * c, v = vel(px, pz), vn = v[0] * c - v[1] * s, F = -4 * A * vn * Math.abs(vn);
      add(px, pz, F * c, -F * s);
    }
    // terreno: fusto (davanti e dietro) e rami. Contatto del fusto: cede qualche cm e smorza molto (suolo di bosco)
    const K = this.m * G / 0.02 / 6, C = 2 * 0.7 * Math.sqrt(K * this.m / 8);
    let hit = 0;
    const U = this.urti;
    // fusti e ceppi già a terra sotto la pianta: si rialza il terreno in quel punto (ricalcolato ogni 20 ms)
    if (U && U.logs.length && (this.bk = (this.bk || 0) - 1) <= 0) {
      this.bk = 100;
      for (const b of this.br) { const p = this.at(b.r, b.s); b.z = p[1] < 1.2 ? U.bump(this.org[0] + this.d[0] * p[0], this.org[1] + this.d[1] * p[0]) : 0; }
    }
    const ground = (q, l, b) => {
      const p = this.at(q, l), px = p[0], pz = p[1] - (b && b.z ? b.z : 0);
      if (pz >= 0) return;
      const v = vel(px, pz), N = Math.max(0, -K * pz - C * v[1]);
      add(px, pz, -0.6 * N * Math.tanh(v[0] / 0.05), N);
      hit = Math.max(hit, -v[1]);
    };
    ground(this.r, this.foot(this.r)); ground(-this.r, this.foot(-this.r));
    for (const b of this.br) {
      const off = this.bend(b.s);
      ground(off + b.r, b.s, b);
      if (b.L <= 0.05) continue;
      const [px, pz] = this.at(off, b.s), gap = pz - b.r - (b.z || 0);
      const u = b.L - Math.max(gap, 0);
      if (u <= 0 || s < 0.3) continue;
      // ogni mezzo metro ci sono 2-3 rami rivolti a terra, grossi ~2,5 cm alla base: legno fresco a ~36 MPa e braccio di
      // 1 m, si spezzano con ~55 N l'uno; insieme ~150 N quando sono piegati a metà
      const v = vel(px, pz), F = Math.max(0, 300 * u / Math.max(b.L0, 0.3) - 60 * v[1]);
      add(px, pz, -0.4 * F * Math.tanh(v[0] / 0.2), F);
      if (u > 0.5 * b.L) { const L = Math.max(gap * 1.6, 0.02); if (b.L0 > 0.3 && L < 0.7 * b.L) this.events.push(['ramo', b.L0]); b.L = Math.min(b.L, L); }
    }
    // ceppo: il suo bordo davanti (r, h) contro il fusto, il piede del fusto contro la faccia del ceppo
    const corner = (cx, cz) => {
      const dx = cx - this.X, dz = cz - this.Z, q = dx * c - dz * s + this.qc, l = dx * s + dz * c + this.Lc;
      if (l > 3 || Math.abs(q) > this.r) return;
      // il cuneo della tacca non c'è più: sotto la faccia inclinata è vuoto
      const k = this.cutK, kn = Math.hypot(1, k), lb = k ? this.foot(q) : q > this.t0 ? Math.max(0, (q - this.t0) * Math.tan(this.close)) : 0;
      if (l < lb) return;
      const back = k && this.r + q < this.r - q, p1 = back ? this.r + q : this.r - q, p2 = (l - lb) * (k ? 1 / kn : q > this.t0 ? Math.cos(this.close) : 1), side = p1 < p2, pen = Math.min(p1, p2);
      const nx = side ? (back ? -1 : 1) : k / kn, nz = side ? 0 : -1 / kn; // verso cui il ceppo esce dal corpo (assi del corpo)
      const N0 = 6 * K * Math.min(pen, 0.06), wx = nx * c + nz * s, wz = -nx * s + nz * c, v = vel(cx, cz), vn = -(v[0] * wx + v[1] * wz);
      const N = Math.max(0, N0 + (vn < 0 ? 0 : 0) + C * Math.max(0, v[0] * wx + v[1] * wz));
      const tx = -wz, tz = wx, vt = v[0] * tx + v[1] * tz, Ff = -0.4 * N * Math.tanh(vt / 0.05);
      add(cx, cz, -N * wx + Ff * tx, -N * wz + Ff * tz);
    };
    // urti con le vicine: calcolati ogni millisecondo
    let yaw = 0;
    if (U) {
      this.uk = (this.uk || 0) - 1;
      if (this.uk <= 0) { this.uk = 8; U.step(8 * h); }
      Fx += U.fx; Fz += U.fz; T += U.tq; yaw = U.tYaw;
    }
    if (this.pull && this.pull.fune && !this.fune) this.pull = null; // smontata mentre tirava
    if (this.pull && this.pull.fune) {
      // piede fermo finché la fune non vince l'attrito, poi di fianco al ceppo e via, nella direzione in cui tira
      const w = this.pull, p = this.tieAt(), F = this.towF(p), l = Math.hypot(...F) || 1, stop = 0.3 * this.m * G; w.F = l; w.need = stop;
      if (!w.go) { if (l < stop) { if (Math.abs(this.om) < 0.02 && Math.hypot(this.vx, this.vz) < 0.05) { this.vx = this.vz = this.om = 0; return; } } else { w.go = true; if (!w.off) this.events.push(['scivola', 1]); } }
      else if (l < 0.45 * stop && Math.abs(this.om) < 0.03 && Math.hypot(this.vx, this.vz) < 0.08) { w.go = false; }
      add(p[0], p[2], F[0], F[2]);
      if (w.go) { const v = 0.2 * Math.min(1, l / stop); if (w.off < 2 * this.r + 0.15) { w.off += v * h; this.foot2(w.side * v * h); } else { const vs = this.vx - this.om * (this.Z - p[2]); this.foot2(cl(Math.abs(vs) * F[1] / Math.max(Math.abs(F[0]), 0.3 * l), -0.3, 0.3) * h); } }
    }
    else if (this.pull) {
      const w = this.pull, b = this.at(0, 0.3);
      if (w.off < 2 * this.r + 0.15) { w.off += 0.25 * h; const e = [-this.d[1] * w.side, this.d[0] * w.side]; this.org = [this.org[0] + 0.25 * h * e[0], this.org[1] + 0.25 * h * e[1]]; }
      else { if (w.x == null) w.x = b[0]; w.x -= 0.45 * h; const F = Math.max(-30e3, Math.min(0, 6e4 * (w.x - b[0]))); add(b[0], b[1], F * 0.98, -F * 0.2); }
    }
    else if (this.cutK) { corner(this.r, this.hb + this.foot(this.r)); corner(-this.r, this.hb + this.foot(-this.r)); }
    else { corner(this.r, this.h); corner(this.t0, this.hb); }
    if (this.fune && !this.pull && this.fune.T > 20) { const p = this.tieAt(), F = this.towF(p); add(p[0], p[2], F[0], F[2]); yaw += F[1] * (p[0] - this.at(0, 0)[0]); }
    { const q = this.lifting; if (q > 0) { const p = this.at(0, 4); add(p[0], p[1], q * this.pushM / 4, 0); } } if (this.push > 0) { this.push -= h; if (this.th > this.pushTo) this.push = 0; }
    if (!this.pull && this.cutK) for (const q of [-this.r, 0, this.r]) {
      const [px, pz] = this.at(q, this.foot(q)), k = this.cutK, kn = Math.hypot(1, k), dep = (this.hb + this.foot(px) - pz) / kn;
      if (Math.abs(px) > this.r || dep < 0 || dep > 0.1) continue;
      const v = vel(px, pz), N = Math.max(0, 6 * K * Math.min(dep, 0.05) + C * (k * v[0] - v[1]) / kn), Ff = -0.4 * N * Math.tanh((v[0] + k * v[1]) / kn / 0.05);
      add(px, pz, (-k * N + Ff) / kn, (N + k * Ff) / kn);
    }
    else if (!this.pull) for (const q of [-this.r, 0, this.t0]) {
      const [px, pz] = this.at(q, 0), top = px > this.t0 ? this.h : this.hb;
      if (Math.abs(px) > this.r || pz > top || pz < top - 0.1) continue;
      const v = vel(px, pz), N = Math.max(0, 6 * K * Math.min(top - pz, 0.05) - C * v[1]);
      add(px, pz, -0.4 * N * Math.tanh(v[0] / 0.05), N);
    }
    this.vx += Fx / this.m * h; this.vz += Fz / this.m * h; this.om += T / this.I * h;
    this.X += this.vx * h; this.Z += this.vz * h; this.th += this.om * h;
    if (hit > 1.2 && this.time - (this.lastHit || -1) > 0.15) { this.lastHit = this.time; this.events.push(['terra', hit]); }
    // deviazione di lato: la pianta gira attorno al piede; l'attrito col terreno la frena quando è giù
    if (U) {
      const Iy = this.Ih * Math.max(s * s, 0.05), low = this.br.reduce((a, b) => a + (this.at(b.r, b.s)[1] < 0.05 ? 1 : 0), 0) / this.br.length, Mf = 0.5 * this.m * G * this.Lc * (0.05 + low);
      const w = U.oz + yaw / Iy * h, f = Mf / Iy * h;
      U.oz = Math.abs(w) <= f ? 0 : w - Math.sign(w) * f;
      this.turnBy(U.oz * h);
    }
    const held = U && U.grip > 0.02 * this.m * G, still = Math.abs(this.om) < 0.01 && Math.hypot(this.vx, this.vz) < 0.04 && (this.th > 1 || held) && !(U && (U.moving && this.com()[1] > 1.2 || Math.abs(U.oz) > 0.01)) && !this.pull; // col fusto già a terra le vicine possono dondolare ancora
    this.rest = still ? (this.rest || 0) + h : 0;
    // scivolata giù dal ceppo e rimasta in piedi, appoggiata lì: si può spingere
    this.calm = !this.pull && !held && this.th < 1 && Math.abs(this.om) < 0.004 && Math.hypot(this.vx, this.vz) < 0.02 && !(this.push > 0) && !(this.lifting > 0.99) ? (this.calm || 0) + h : 0;
    this.poised = this.calm > 1.5;
    if (this.pull && this.th > 1.35 && Math.abs(this.om) < 0.02 && this.com()[1] < 1.2 * this.r + 0.6) this.pull = null;
    if (this.rest > (held ? 1 : 0.5)) { this.phase = 'fermo'; this.lodged = !!held && this.com()[1] > 1.2; }
  }
}
