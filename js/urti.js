// Taglio 3D — la pianta che cade contro le vicine: rami e fusti che si toccano, si piegano, si spezzano; piante impigliate
// o sradicate; fusti già a terra. Lavora nello spazio del fusto (x, y orizzontali, z in su, origine al piede della pianta).
//
// Rami: ognuno è una mensola di legno fresco (raggio alla base br, lungo L). Toccato a distanza a dalla base si piega con
// rigidezza 3 E I / a³ e cede quando il momento alla base supera mor · π br³ / 4: vicino al fusto regge molto, in punta
// quasi niente. Il legno verde non si spezza di netto: cede e continua a frenare, poi molla.
// Fusti: contatto con attrito 0,4; la parte alta, sottile, si piega.
// Vicina: oscilla attorno alla base. Frequenza 0,0948 + 3,4317 D/H² Hz (Moore e Maguire 2004, D in cm); smorzamento 9%
// (misurati: dall'8% in su con i rami). Radici: momento massimo 43,7 D²H kNm (abete rosso in bassa quota, 66 piante tirate
// con l'argano, Lundström e altri 2007, D e H in metri), poi cala piano fino a circa un terzo. Latifoglie: 1,4 volte (stima).
// Rametti e foglie che si intrecciano: freno di 12 N più 18 N per m/s, per ogni m² di chiome sovrapposte (stima);
// da fermi non reggono niente: il vento le scuote e i rametti scivolano. Due piante
// cresciute vicine non hanno le chiome intrecciate: si contano solo le sovrapposizioni nate con la caduta.
import { sweep } from './fall.js';
import { branchR, crownAt, trunkAt, isBroad } from './forma.js';

const G = 9.81, MU = 0.4, cl = (x, a, b) => Math.max(a, Math.min(x, b));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mv = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
const mm = (A, B) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(A[3 * i] * B[j] + A[3 * i + 1] * B[3 + j] + A[3 * i + 2] * B[6 + j]); return o; };
const rot = (x, y, z, a) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
const fromQ = (q) => { const { x, y, z, w } = q; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; };
// retta p + s u contro retta q + t v: s, t, normale (da q verso p) e distanza con segno
function lines(p, u, q, v) {
  const n = cross(u, v), l = Math.hypot(n[0], n[1], n[2]);
  if (l < 1e-3) return null;
  n[0] /= l; n[1] /= l; n[2] /= l;
  const w = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], b = dot(u, v), d = dot(u, w), e = dot(v, w), D = 1 - b * b;
  return { s: (b * e - d) / D, t: (e - b * d) / D, n, g: dot(w, n) };
}
// cedevolezza (m/N) e forza massima (N) di un fusto preso alla distanza l dal taglio: mensola che parte dal baricentro
function stem(o, z0, E, mor) {
  const N = 40, dz = (o.H - z0) / N, I = [], r = [];
  for (let i = 0; i <= N; i++) { const R = trunkAt(o, z0 + i * dz); r.push(R); I.push(Math.PI * R ** 4 / 4); }
  const flex = [], top = [];
  for (let k = 0; k <= N; k++) { let f = 0, m = 1e9; for (let i = 0; i < k; i++) { const a = (k - i - 0.5) * dz; f += a * a / (E * I[i]) * dz; m = Math.min(m, mor * Math.PI * r[i] ** 3 / 4 / Math.max(a, 0.2)); } flex.push(f); top.push(m); }
  return (z) => { const k = cl(Math.round((z - z0) / dz), 0, N); return [flex[k], top[k]]; };
}
// tabella a passi di 25 cm: molto più svelta della formula
const table = (f, H) => { const a = []; for (let z = 0; z <= H + 1; z += 0.25) a.push(f(z)); return (z) => a[cl(Math.round(z * 4), 0, a.length - 1)]; };
const localBranches = (P, lean, hb, kind, sp) => P.branches.map(([h, ph, slope, L, rr], i) => {
  const c = Math.cos(ph), s = Math.sin(ph), q = Math.hypot(1, slope), w = sweep(h), r = branchR(kind, L), I = Math.PI * r ** 4 / 4;
  return { i, h, L: L * q, r, u: [c / q, s / q, slope / q], p: [lean[0] * w + c * rr, lean[1] * w + s * rr, h - hb], EI: 0.75 * sp.E * I, M: sp.mor * Math.PI * r ** 3 / 4, side: 0, on: false, broken: false };
});
// pianta vicina. t: { x, y } posizione rispetto alla pianta che cade; o = {kind, r, H, c0}; P: elenco dei rami (chioma.js)
export function neighbour(t, o, P, lean, sp) {
  const n = 40, dz = o.H / n; let m = 0, S = 0, I = 0;
  for (let i = 0; i < n; i++) { const z = (i + 0.5) * dz, dm = (sp.rho * Math.PI * trunkAt(o, z) ** 2 + 2 * crownAt(o, z) * 1.6) * dz; m += dm; S += dm * z; I += dm * z * z; }
  const D = 2 * o.r, f = 0.0948 + 3.4317 * D * 100 / o.H ** 2, om = 2 * Math.PI * f, X = D * D * o.H, Ma = 43.7e3 * X * (isBroad(o.kind) ? 1.4 : 1);
  return { t, o, lean, sp, x: t.x, y: t.y, m, Lc: S / m, I, K: I * om * om, C: 2 * 0.09 * om * I, Ma, fa: 11.9 * X ** -0.53 * Math.PI / 180, al: [0, 0], av: [0, 0], phase: 'su',
    crown: table((z) => crownAt(o, z), o.H), rad: table((z) => trunkAt(o, z), o.H), br: localBranches(P, lean, 0, o.kind, sp), stem: stem(o, S / m, sp.E, sp.mor), side: 0, R: null, reach: Math.max(...P.branches.map((b) => b[3]), 1) };
}
export class Urti {
  // T: TreeFall; near: vicine in piedi (neighbour); own: { P, o, lean } della pianta che cade; logs: fusti e ceppi a terra
  // [{ a: [x, y, z], b: [x, y, z], r }]
  constructor(T, near, own, logs = []) {
    for (const N of near) N.d0 = Math.hypot(N.x, N.y);
    this.T = T; this.near = near; this.logs = logs; this.o = own.o; this.lean = own.lean;
    this.br = localBranches(own.P, own.lean, T.hb, own.o.kind, T.sp);
    this.stem = stem(own.o, T.hb + T.Lc, T.sp.E, T.sp.mor);
    this.crown = table((z) => crownAt(own.o, z), own.o.H); this.rad = table((z) => trunkAt(own.o, z), own.o.H);
    this.Ltop = (own.o.H - T.hb) * 0.985;
    this.tTh = this.tSg = this.fx = this.fz = this.tq = this.tYaw = 0; this.hold = this.grip = 0; this.clock = 0; this.oz = 0; this.events = [];
    this.pose();
  }
  pose() {
    const T = this.T, d = T.d, p = T.at(0, 0);
    let R = rot(-d[1], d[0], 0, T.th);
    if (T.sg) R = mm(R, rot(d[0], d[1], 0, -T.sg));
    if (T.roll) R = mm(R, fromQ(T.roll));
    this.R = R;
    const org = T.org || [0, 0];
    this.O = [org[0] + d[0] * p[0], org[1] + d[1] * p[0], p[1]];
    // fusto come una retta: sopra 4,6 m quello che pende è diritto
    const l = this.lean, u = mv(R, [l[0], l[1], 1]), q = Math.hypot(u[0], u[1], u[2]);
    this.u = [u[0] / q, u[1] / q, u[2] / q];
    const w = mv(R, [l[0] * (T.hb - 3.1), l[1] * (T.hb - 3.1), 0]);
    this.P0 = [this.O[0] + w[0], this.O[1] + w[1], this.O[2] + w[2]];
    if (T.X != null) this.C = [org[0] + d[0] * T.X, org[1] + d[1] * T.X, T.Z];
    else this.C = [d[0] * T.pivot, d[1] * T.pivot, T.hb];
    if (T.X == null) { const c = Math.cos(T.th), s = Math.sin(T.th), a = T.om, b = -T.os; this.w = [-d[1] * a + b * d[0] * c, d[0] * a + b * d[1] * c, -b * s]; this.v = [0, 0, 0]; }
    else { this.w = [-d[1] * T.om, d[0] * T.om, 0]; this.v = [d[0] * T.vx, d[1] * T.vx, T.vz]; }
  }
  vel(P) {
    const r = [P[0] - this.C[0], P[1] - this.C[1], P[2] - this.C[2]], v = cross(this.w, r), o = this.T.phase === 'libera' ? this.oz : 0;
    return [v[0] + this.v[0] - o * (P[1] - this.O[1]), v[1] + this.v[1] + o * (P[0] - this.O[0]), v[2] + this.v[2]];
  }
  // forza F nel punto P sulla pianta che cade
  push(P, F) {
    const T = this.T, d = T.d, r = [P[0] - this.C[0], P[1] - this.C[1], P[2] - this.C[2]], t = cross(r, F);
    if (T.phase !== 'libera') {
      this.tTh += -d[1] * t[0] + d[0] * t[1];
      const c = Math.cos(T.th), s = Math.sin(T.th);
      this.tSg -= t[0] * d[0] * c + t[1] * d[1] * c - t[2] * s;
      return;
    }
    this.fx += F[0] * d[0] + F[1] * d[1]; this.fz += F[2]; this.tq += -d[1] * t[0] + d[0] * t[1];
    this.tYaw += (P[0] - this.O[0]) * F[1] - (P[1] - this.O[1]) * F[0];
  }
  // contatto lungo la normale n (verso la pianta che cade): molla k fino alla forza top, smorzamento e attrito
  touch(P, n, u, k, top, N, h, mu = MU) {
    const v = this.vel(P), vj = [N.av[0] * h, N.av[1] * h, 0], r = [v[0] - vj[0], v[1] - vj[1], v[2]], vn = dot(r, n);
    const F = cl(k * u - 0.04 * Math.min(k, 2e4) * vn, 0, top), t = [r[0] - vn * n[0], r[1] - vn * n[1], r[2] - vn * n[2]], q = Math.hypot(t[0], t[1], t[2]), m = q > 1e-6 ? -mu * F * Math.tanh(q / 0.03) / q : 0;
    const f = [F * n[0] + m * t[0], F * n[1] + m * t[1], F * n[2] + m * t[2]];
    this.push(P, f); this.grip += F;
    N.f[0] -= f[0] * h; N.f[1] -= f[1] * h;
    if (f[2] > 0) this.hold += f[2];
    N.up += Math.abs(f[2]) + Math.hypot(f[0], f[1]);
    return F;
  }
  frameOf(N) {
    const a = Math.hypot(N.al[0], N.al[1]);
    N.R = a > 1e-7 ? rot(-N.al[1] / a, N.al[0] / a, 0, a) : null;
    const l = N.lean, L = (p) => { const q = N.R ? mv(N.R, p) : p; return [q[0] + N.x, q[1] + N.y, q[2]]; };
    N.at = L; const q = Math.hypot(l[0], l[1], 1);
    N.p = L([-3.1 * l[0], -3.1 * l[1], 0]); N.u = N.R ? mv(N.R, [l[0] / q, l[1] / q, 1 / q]) : [l[0] / q, l[1] / q, 1 / q];
  }
  // rami abbastanza vicini da poter toccare nei prossimi 25 ms
  gather() {
    const T = this.T;
    for (const N of this.near) {
      N.c1 = []; N.c2 = [];
      if (N.phase === 'giu') continue;
      const s = lines(this.P0, this.u, N.p, N.u), dist = s ? Math.abs(s.g) : 0;
      const top = this.P0[2] + this.u[2] * this.Ltop;
      N.close = dist < N.reach + 3.5 && (N.phase !== 'su' || top > N.o.c0 - 1.5 || dist < 1.5);
      if (!N.close) continue;
      for (const b of N.br) if (!b.broken) {
        const p = N.at(b.p), u = N.R ? mv(N.R, b.u) : b.u, l = lines(this.P0, this.u, p, u);
        if (l && Math.abs(l.g) < 0.8 + (b.on ? 1 : 0) && l.t > -0.8 && l.t < b.L + 0.8) N.c1.push(b); else { b.side = 0; b.on = false; }
      }
      for (const b of this.br) if (!b.broken) {
        const k = b.sides || (b.sides = new Map()), p = this.world(b.p), u = mv(this.R, b.u), l = lines(p, u, N.p, N.u);
        if (l && Math.abs(l.g) < 0.8 + (k.get(N) ? 1 : 0) && l.s > -0.8 && l.s < b.L + 0.8) N.c2.push(b); else k.delete(N);
      }
    }
  }
  world(p) { const q = mv(this.R, p); return [q[0] + this.O[0], q[1] + this.O[1], q[2] + this.O[2]]; }
  // un ramo cede? dopo il limite elastico regge ancora finché è piegato 2,5 volte tanto (o di 45°), poi molla
  bends(b, u, a, k, top) {
    if (u < Math.max(2.5 * top / k, 0.05) && u < a) return false;
    b.broken = true; b.on = false; this.broke = (this.broke || 0) + 1;
    return true;
  }
  step(h) {
    this.pose();
    this.tTh = this.tSg = this.fx = this.fz = this.tq = this.tYaw = 0; this.hold = this.grip = 0;
    if (!this.near.length) return;
    for (const N of this.near) { N.f = [0, 0]; N.up = 0; if (N.phase !== 'giu') this.frameOf(N); }
    if ((this.clock -= h) <= 0) { this.clock = 0.025; this.gather(); }
    for (const N of this.near) {
      if (N.phase === 'giu') continue;
      if (N.close) this.meet(N);
      this.sway(N, h);
    }
  }
  meet(N) {
    const T = this.T;
    // fusto contro fusto
    let l = lines(this.P0, this.u, N.p, N.u);
    if (l && l.s > 0.5 && l.s < this.Ltop && l.t > 0.2 && l.t < N.o.H * 0.985) {
      const R = this.rad(T.hb + l.s) + N.rad(l.t);
      if (!N.side) N.side = Math.sign(l.g) || 1;
      const u = R - N.side * l.g;
      if (u > 0) {
        const [c1, f1] = this.stem(T.hb + l.s), [c2, f2] = N.stem(l.t), k = 1 / (5e-6 + c1 + c2), n = l.n.map((v) => v * N.side), P = this.P0.map((v, i) => v + this.u[i] * l.s);
        const top = Math.min(f1, f2), F = this.touch(P, n, u, k, top, N, l.t);
        if (!N.hit && F > 300) { N.hit = true; this.events.push(['urto', F]); }
        // la cima sottile si spezza e passa oltre
        if (u > 3 * top / k + 0.3) { N.side = -N.side; this.events.push(['cima', l.s]); }
      }
    } else if (l && Math.abs(l.g) > 0.1) N.side = 0;
    // rami della vicina contro il fusto che scende
    for (const b of N.c1) {
      if (b.broken) continue;
      const p = N.at(b.p), u = N.R ? mv(N.R, b.u) : b.u;
      l = lines(this.P0, this.u, p, u);
      if (!l || l.s < 0.3 || l.s > this.Ltop || l.t < 0 || l.t > b.L * 0.97) { b.side = 0; b.on = false; continue; }
      if (!b.side) { b.side = Math.sign(l.g) || 1; if (Math.abs(l.g) < this.rad(T.hb + l.s)) b.side = this.vel(this.P0.map((v, i) => v + this.u[i] * l.s)).reduce((a, v, i) => a + v * l.n[i], 0) > 0 ? -1 : 1; }
      const w = this.rad(T.hb + l.s) + b.r - b.side * l.g;
      b.on = w > 0;
      if (!b.on) continue;
      const a = Math.max(l.t, 0.15), k = Math.min(3 * b.EI / a ** 3, 6e4), top = b.M / a, P = this.P0.map((v, i) => v + this.u[i] * l.s);
      this.touch(P, l.n.map((v) => v * b.side), w, k, top, N, p[2]);
      if (this.bends(b, w, a, k, top)) this.events.push(['ramo', b.L, N, b]);
    }
    // rami di quella che cade contro il fusto della vicina
    for (const b of N.c2) {
      if (b.broken) continue;
      const p = this.world(b.p), u = mv(this.R, b.u);
      l = lines(p, u, N.p, N.u);
      if (!l || l.t < 0.3 || l.t > N.o.H * 0.985 || l.s < 0 || l.s > b.L * 0.97) { b.sides.delete(N); continue; }
      const P = p.map((v, i) => v + u[i] * l.s), rs = N.rad(l.t);
      let sd = b.sides.get(N);
      if (!sd) { sd = Math.sign(l.g) || 1; if (Math.abs(l.g) < rs) { const v = this.vel(P); sd = dot(v, l.n) > 0 ? -1 : 1; } b.sides.set(N, sd); }
      const w = rs + b.r - sd * l.g;
      if (w <= 0) continue;
      const a = Math.max(l.s, 0.15), k = Math.min(3 * b.EI / a ** 3, 6e4), top = b.M / a;
      this.touch(P, l.n.map((v) => v * sd), w, k, top, N, l.t);
      if (this.bends(b, w, a, k, top)) this.events.push(['ramo', b.L, null, b]);
    }
    // rametti e foglie che si intrecciano
    for (let s = 1; s < this.Ltop; s += 1) {
      const P = [this.P0[0] + this.u[0] * s, this.P0[1] + this.u[1] * s, this.P0[2] + this.u[2] * s], mine = this.crown(T.hb + s);
      if (!mine || P[2] < 1 || P[2] > N.o.H) continue;
      const z = P[2], other = N.crown(z);
      if (!other) continue;
      const t = (z - N.p[2]) / Math.max(N.u[2], 0.2), rho = Math.hypot(P[0] - N.p[0] - N.u[0] * t, P[1] - N.p[1] - N.u[1] * t), o = Math.min(mine + other - rho, 2 * Math.min(mine, other));
      // quanto si sovrapponevano già in piedi
      const o1 = o - Math.max(0, this.crown(z) + other - N.d0);
      if (o1 <= 0) continue;
      const v = this.vel(P), q = Math.hypot(v[0], v[1], v[2]) || 1e-9, F = -o1 * (12 * Math.tanh(q / 0.3) + 18 * q) / q;
      this.push(P, [F * v[0], F * v[1], F * v[2]]);
      N.f[0] -= F * v[0] * z; N.f[1] -= F * v[1] * z;
      if (v[2] < 0) this.hold += F * v[2];
    }
  }
  // la vicina oscilla; oltre il momento massimo le radici cedono e va giù anche lei
  sway(N, h) {
    if (N.phase === 'su') {
      for (let i = 0; i < 2; i++) { N.av[i] += (N.f[i] - N.K * N.al[i] - N.C * N.av[i]) / N.I * h; N.al[i] += N.av[i] * h; }
      const a = Math.hypot(N.al[0], N.al[1]);
      if (N.K * a > N.Ma) { N.phase = 'sradica'; N.e = [N.al[0] / a, N.al[1] / a]; N.phi = N.phi0 = a; N.w = Math.max(0, N.av[0] * N.e[0] + N.av[1] * N.e[1]); this.events.push(['sradica', a, N]); }
      return;
    }
    const f = N.f[0] * N.e[0] + N.f[1] * N.e[1], W = N.m * G * N.Lc * Math.sin(N.phi), x = N.phi - N.phi0;
    let M = f + W - N.Ma * (0.33 + 0.67 * Math.exp(-x / (2 * N.fa))) * Math.tanh(N.w / 0.01) - 0.5 * N.C * N.w;
    // rami a terra, poi il fusto
    if (N.phi > 1.2) M -= N.m * G * N.Lc * (4 * (N.phi - 1.2) + 12 * Math.max(0, N.phi - 1.45)) + 1.2 * N.m * G * N.Lc * N.w;
    N.w += M / N.I * h; N.phi += N.w * h;
    N.al = [N.e[0] * N.phi, N.e[1] * N.phi]; N.av = [N.e[0] * N.w, N.e[1] * N.w];
    N.still = Math.abs(N.w) < 0.006 ? (N.still || 0) + h : 0;
    if (N.phi > 1.2 && !N.down) { N.down = true; this.events.push(['terra2', N.w * N.o.H * 0.6, N]); }
    if (N.still > 0.6 && N.phi > 1.2) N.phase = 'giu';
  }
  // altezza dei fusti e dei ceppi già a terra nel punto (x, y)
  bump(x, y) {
    let z = 0;
    for (const { a, b, r } of this.logs) {
      const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 > 1e-6 ? cl(((x - a[0]) * dx + (y - a[1]) * dy) / l2, 0, 1) : 0;
      if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < r + 0.3) z = Math.max(z, a[2] + (b[2] - a[2]) * t + r * (1 - 0.6 * t));
    }
    return z;
  }
  // la vicina che regge di più
  get holder() { return this.near.reduce((a, N) => N.phase !== 'giu' && (N.up || 0) > (a ? a.up : 0) ? N : a, null); }
  // una sradicata che cede piano: sotto questa velocità l'attrito delle radici, che qui è una legge continua, in realtà la terrebbe ferma
  get creep() { return this.near.some((N) => N.phase === 'sradica' && Math.abs(N.w) <= 0.012); }
  get moving() { return this.near.some((N) => N.phase === 'sradica' && Math.abs(N.w) > 0.012 || this.grip > 0.01 * this.T.m * G && Math.hypot(N.av[0], N.av[1]) > 0.01); }
  // a pianta ferma le vicine finiscono di oscillare
  idle(dt) {
    let on = false;
    for (const N of this.near) {
      if (N.phase !== 'su' || Math.hypot(N.av[0], N.av[1]) < 1e-4) continue;
      on = true;
      if (!this.T.lodged) { N.f = [0, 0]; for (let i = 0; i < 4; i++) this.sway(N, dt / 4); }
    }
    return on;
  }
}
