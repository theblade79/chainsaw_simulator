import { GRAV } from './physics.js';
const clamp2 = (x, a, b) => Math.max(a, Math.min(x, b));
var MU_G = 0.55, E_G = 0.15, MU_W = 0.45, E_W = 0.1;
// terreno/legno e legno/legno: valori tipici, non misurati
// Terreno del bosco (erba e lettiera): modulo di Winkler stimato 4 MN/m³ (un piede di 700 N su 250 cm² affonda
// di circa 7 mm). Il tronco schiaccia il terreno davanti a sé e non lo ritrova dietro (deformazione plastica):
// cilindro rigido su suolo di Winkler, carico per metro w = (2/3)·k·z·√(2Rz), resistenza k·z²/2 →
// coefficiente di rotolamento Crr = 0,75·√(z/2R). Per un abete di 30 cm: affonda ~7 mm, Crr ≈ 0,12.
export var K_SOIL = 4e6;
export function rollingCoeff(m, R, L) {
  const w = m * GRAV / L, z = Math.pow(3 * w / (2 * K_SOIL * Math.sqrt(2 * R)), 2 / 3);
  return { z, crr: 0.75 * Math.sqrt(z / (2 * R)) };
}
var vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
var vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var vscale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
var vnorm = (a) => vscale(a, 1 / Math.hypot(a[0], a[1], a[2]));
var mul3 = (M, a) => [M[0] * a[0] + M[1] * a[1] + M[2] * a[2], M[3] * a[0] + M[4] * a[1] + M[5] * a[2], M[6] * a[0] + M[7] * a[1] + M[8] * a[2]];
function inv3(M) {
  const [a, b, c, d, e, f, g, h, i] = M, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  return [A / det, (c * h - b * i) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, (c * d - a * f) / det, C / det, (b * g - a * h) / det, (a * e - b * d) / det];
}
function qrot(q, x, y, z) {
  const [qx, qy, qz, qw] = q, tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  return [x + qw * tx + qy * tz - qz * ty, y + qw * ty + qz * tx - qx * tz, z + qw * tz + qx * ty - qy * tx];
}
const RINGS = 3, AROUND = 72, SECTORS = 8;
// punto (lx, ly, lz) del sistema di un tronco (asse z) rispetto al cilindro z0..z1 di raggio R: se è dentro, la via
// d'uscita più corta (di lato o dalle facce) con la sua normale
function insideCyl(lx, ly, lz, rad, z0, z1, R, rot) {
  if (lz <= z0 || lz >= z1 || rad >= R) return null;
  const side = R - rad, d0 = lz - z0, d1 = z1 - lz;
  if (side <= d0 && side <= d1) return { pen: side, n: rot(rad > 1e-9 ? [lx / rad, ly / rad, 0] : [0, 1, 0]) };
  return d0 < d1 ? { pen: d0, n: rot([0, 0, -1]) } : { pen: d1, n: rot([0, 0, 1]) };
}
// distanza fra due segmenti 3D: punti più vicini (parametri s, t)
function segSeg(p1, q1, p2, q2) {
  const d1 = [q1[0] - p1[0], q1[1] - p1[1], q1[2] - p1[2]], d2 = [q2[0] - p2[0], q2[1] - p2[1], q2[2] - p2[2]], r = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const a = vdot(d1, d1), e = vdot(d2, d2), f = vdot(d2, r), c = vdot(d1, r), b = vdot(d1, d2), den = a * e - b * b;
  let s = den > 1e-12 ? clamp2((b * f - c * e) / den, 0, 1) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp2(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp2((b - c) / a, 0, 1); }
  return { s, t, a: [p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s], b: [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t] };
}
// Pezzo tagliato come corpo rigido con la sua forma vera: prof(th, z) è il raggio della sezione (ovalità, lobi e
// rilievo della corteccia, gli stessi della mesh) all'angolo th e alla quota z del tronco; il pezzo va da z0 a z1.
// Massa, baricentro e tensore d'inerzia si ricavano integrando quella forma; i punti di contatto stanno su tre anelli
// del profilo vero, così il pezzo dondola sull'ovalità e sobbalza sulle creste della corteccia quando rotola.
export class Body {
  constructor(m, prof, z0, z1, axisY) {
    Object.assign(this, { m, z0, z1 });
    const NZ = 24, NT = 96, dz = (z1 - z0) / NZ, dt = 2 * Math.PI / NT;
    let V = 0, Sx = 0, Sy = 0, Sz = 0, Mxx = 0, Myy = 0, Mzz = 0, Mxy = 0, Mxz = 0, Myz = 0;
    for (let j = 0; j < NZ; j++) {
      const z = z0 + (j + 0.5) * dz;
      for (let i = 0; i < NT; i++) {
        const th = (i + 0.5) * dt, r = prof(th, z), c = Math.cos(th), s = Math.sin(th);
        const dV = r * r / 2 * dt * dz, r3 = r * r * r / 3 * dt * dz, r4 = r * r * r * r / 4 * dt * dz;
        V += dV; Sx += r3 * c; Sy += r3 * s; Sz += z * dV;
        Mxx += r4 * c * c; Myy += r4 * s * s; Mxy += r4 * c * s; Mzz += z * z * dV; Mxz += z * r3 * c; Myz += z * r3 * s;
      }
    }
    const c = [Sx / V, Sy / V, Sz / V], rho = m / V;
    // momenti del secondo ordine attorno al baricentro (teorema di Huygens-Steiner)
    Mxx -= V * c[0] * c[0]; Myy -= V * c[1] * c[1]; Mzz -= V * c[2] * c[2];
    Mxy -= V * c[0] * c[1]; Mxz -= V * c[0] * c[2]; Myz -= V * c[1] * c[2];
    this.I = [Myy + Mzz, -Mxy, -Mxz, -Mxy, Mxx + Mzz, -Myz, -Mxz, -Myz, Mxx + Myy].map((v) => v * rho);
    this.Ii = inv3(this.I);
    this.c = c;
    this.R = Math.sqrt(V / (Math.PI * (z1 - z0)));
    this.L = z1 - z0;
    const roll = rollingCoeff(m, this.R, this.L);
    this.crr = roll.crr;
    this.sink = roll.z;
    this.x = [c[0], axisY + c[1], c[2]];
    this.v = [0, 0, 0];
    this.w = [0, 0, 0];
    this.q = [0, 0, 0, 1];
    this.pts = [];
    for (let k = 0; k < RINGS; k++) {
      const z = z0 + 1e-3 + (z1 - z0 - 2e-3) * k / (RINGS - 1);
      for (let i = 0; i < AROUND; i++) {
        const th = 2 * Math.PI * (i + 0.5) / AROUND, r = prof(th, z);
        this.pts.push({ p: [r * Math.cos(th) - c[0], r * Math.sin(th) - c[1], z - c[2]], key: k * SECTORS + Math.floor(i * SECTORS / AROUND) });
      }
    }
    this.rest = 0;
    this.asleep = false;
    this.impact = 0;
  }
  // punto o del tronco (coordinate del tronco, asse in y = 0) nella scena
  toWorld(o) {
    const r = qrot(this.q, o[0] - this.c[0], o[1] - this.c[1], o[2] - this.c[2]);
    return [this.x[0] + r[0], this.x[1] + r[1], this.x[2] + r[2]];
  }
  // il punto w (scena) è dentro questo pezzo? restituisce compenetrazione e normale uscente (scena)
  inside(w) {
    const q = this.q, r = qrot([-q[0], -q[1], -q[2], q[3]], w[0] - this.x[0], w[1] - this.x[1], w[2] - this.x[2]);
    const lx = r[0] + this.c[0], ly = r[1] + this.c[1], lz = r[2] + this.c[2], rad = Math.hypot(lx, ly);
    return insideCyl(lx, ly, lz, rad, this.z0, this.z1, this.R, (n) => qrot(q, n[0], n[1], n[2]));
  }
  invI(a) {
    const q = this.q, l = qrot([-q[0], -q[1], -q[2], q[3]], a[0], a[1], a[2]), m = mul3(this.Ii, l);
    return qrot(q, m[0], m[1], m[2]);
  }
  Iw(a) {
    const q = this.q, l = qrot([-q[0], -q[1], -q[2], q[3]], a[0], a[1], a[2]), m = mul3(this.I, l);
    return qrot(q, m[0], m[1], m[2]);
  }
  push(P, r) {
    for (let i = 0; i < 3; i++) this.v[i] += P[i] / this.m;
    const d = this.invI(vcross(r, P));
    for (let i = 0; i < 3; i++) this.w[i] += d[i];
  }
  vel(r) {
    const c = vcross(this.w, r);
    return [this.v[0] + c[0], this.v[1] + c[1], this.v[2] + c[2]];
  }
  kInv(r, n) {
    return 1 / (1 / this.m + vdot(vcross(this.invI(vcross(r, n)), r), n));
  }
  // env: statics (tratti di tronco fermi: z0, z1, R, cy), poles (pali e tronchetti: segmenti a, b con raggio r),
  // bodies (gli altri pezzi)
  // Ultime fibre di un pezzo che sporge: legno verde e corteccia non si spezzano di netto. La striscia rimasta (A area, M momento plastico)
  // si piega sotto il peso, il taglio si apre in alto, poi le fibre si strappano da sopra a sotto mentre il pezzo gira attorno a loro (o:
  // punto della cerniera nella scena, asse lungo x), e solo alla fine cade. Strapparle costa circa 25 kJ/m² (lavoro di frattura del legno
  // verde di traverso alle fibre, stima da 10-60): è quasi quanto lavora il peso, perciò il pezzo scende frenato. Da lì viene anche l'angolo
  // a cui l'ultima cede. Col tempo cedono comunque: la catena sta ancora finendo di raschiarle
  fold(o, t, M, A = 5e-4) {
    const H = this.hinge = { o, M, th: 0, om: 0, T: 0, max: clamp2(25e3 * A / (0.6 * M), 0.32, 0.8), r: [this.x[0] - o[0], this.x[1] - o[1], this.x[2] - o[2]], free: false, crack: 0 };
    H.I = this.I[0] + this.m * (H.r[1] ** 2 + H.r[2] ** 2); H.L = Math.abs(this.m * GRAV * H.r[2]);
  }
  foldStep(h) {
    const H = this.hinge, c = Math.cos(H.th), s = Math.sin(H.th), dz = H.r[1] * s + H.r[2] * c, W = this.m * GRAV * dz, sg = Math.sign(H.r[2]) || 1;
    H.T += h;
    // quanto tiene la striscia rispetto al peso: di più finché è intera, poi quasi uguale mentre si strappa, niente alla fine
    const u = Math.min(1, Math.abs(H.th) / H.max), q = u < 0.05 ? 1.25 - 6 * u : u < 0.65 ? 0.95 - 0.2 * (u - 0.05) : 0.83 * (1 - (u - 0.65) / 0.35), R = H.L * q * Math.exp(-((H.T / 1.8) ** 2));
    // e più va in fretta più le fibre lo frenano
    const om0 = H.om; H.om += (W - sg * Math.min(Math.abs(W), R) - 0.5 * H.L * H.om) / H.I * h; if (Math.abs(W) <= R) H.om += (sg * 0.07 - om0) * Math.min(1, h * 25);
    const d = H.om * h; H.th += d; H.crack += Math.abs(d);
    const c2 = Math.cos(H.th), s2 = Math.sin(H.th), y = H.r[1] * c2 - H.r[2] * s2, z = H.r[1] * s2 + H.r[2] * c2;
    this.x = [H.o[0] + H.r[0], H.o[1] + y, H.o[2] + z];
    this.q = [Math.sin(H.th / 2), 0, 0, Math.cos(H.th / 2)];
    this.w = [H.om, 0, 0];
    this.v = [0, -H.om * z, H.om * y];
    if (Math.abs(H.th) >= H.max || H.T > 3) { this.hinge = null; this.snapped = true; }
  }
  step(h, env = {}) {
    if (this.asleep) return;
    if (this.hinge) return this.foldStep(h);
    this.v[1] -= GRAV * h;
    const cs = [], q = this.q;
    for (const { p: p2, key } of this.pts) {
      const r = qrot(q, p2[0], p2[1], p2[2]), wx = this.x[0] + r[0], wy = this.x[1] + r[1], wz = this.x[2] + r[2];
      if (wy < 0) cs.push({ r, n: [0, 1, 0], pen: -wy, mu: MU_G, e: E_G, g: true, key: 'g' + key });
      if (env.solid) { const c = env.solid([wx, wy, wz]); if (c) cs.push({ r, n: c.n, pen: c.pen, mu: MU_W, e: E_W, key: 'f' + key }); }
      for (const [k, s] of (env.statics || []).entries()) {
        const lx = wx, ly = wy - s.cy, c = insideCyl(lx, ly, wz, Math.hypot(lx, ly), s.z0, s.z1, s.R, (n) => n);
        if (c) cs.push({ r, n: c.n, pen: c.pen, mu: MU_W, e: E_W, key: 's' + k + ':' + key });
      }
      for (const [k, b] of (env.bodies || []).entries()) {
        if (b === this) continue;
        const c = b.inside([wx, wy, wz]);
        if (c) cs.push({ r, n: c.n, pen: c.pen, mu: MU_W, e: E_W, key: 'b' + k + ':' + key });
      }
    }
    // pali del cavalletto e tronchetti: cilindri contro l'asse del pezzo
    const A = this.toWorld([0, 0, this.z0]), B = this.toWorld([0, 0, this.z1]);
    for (const [k, pl] of (env.poles || []).entries()) {
      const g = segSeg(A, B, pl.a, pl.b), d = [g.a[0] - g.b[0], g.a[1] - g.b[1], g.a[2] - g.b[2]], dist = Math.hypot(...d);
      if (dist >= this.R + pl.r || dist < 1e-9) continue;
      const n = vscale(d, 1 / dist), pt = [g.a[0] - n[0] * this.R, g.a[1] - n[1] * this.R, g.a[2] - n[2] * this.R];
      cs.push({ r: [pt[0] - this.x[0], pt[1] - this.x[1], pt[2] - this.x[2]], n, pen: this.R + pl.r - dist, mu: MU_W, e: E_W, key: 'p' + k });
    }
    // i punti vicini dello stesso tratto di anello diventano un contatto solo (media dei punti, compenetrazione
    // massima): tanti punti quasi coincidenti rendono il calcolo instabile
    const groups = new Map();
    for (const c of cs) {
      const o = groups.get(c.key);
      if (!o) groups.set(c.key, { ...c, r: c.r.slice(), k: 1 });
      else {
        for (let i = 0; i < 3; i++) o.r[i] += c.r[i];
        o.k++;
        o.pen = Math.max(o.pen, c.pen);
      }
    }
    cs.length = 0;
    for (const o of groups.values()) {
      o.r = vscale(o.r, 1 / o.k);
      cs.push(o);
    }
    for (const c of cs) {
      c.vn0 = vdot(this.vel(c.r), c.n);
      c.t1 = vnorm(vcross(c.n, Math.abs(c.n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
      c.t2 = vcross(c.n, c.t1);
      c.kn = this.kInv(c.r, c.n);
      c.k1 = this.kInv(c.r, c.t1);
      c.k2 = this.kInv(c.r, c.t2);
      c.ln = c.l1 = c.l2 = c.rx = c.rz = 0;
      if (c.g && c.vn0 < -0.3) this.impact = Math.max(this.impact, -c.vn0);
    }
    // resistenza al rotolamento: il centro di pressione del terreno sta avanti di b = Crr·R rispetto al punto più
    // basso, quindi ogni contatto col terreno oppone alla rotazione orizzontale un momento fino a b·N
    const arm = this.crr * this.R, ax = [[1, 0, 0], [0, 0, 1]], ka = ax.map((a) => 1 / vdot(a, this.invI(a)));
    const order = cs.concat(cs.slice().reverse());
    for (let it = 0; it < 10; it++) for (const c of order) {
      const vn = vdot(this.vel(c.r), c.n), target = c.vn0 < -0.3 ? -c.e * c.vn0 : 0;
      const nl = Math.max(0, c.ln + (target - vn) * c.kn), dl = nl - c.ln;
      c.ln = nl;
      this.push(vscale(c.n, dl), c.r);
      for (const [t, key, kk] of [[c.t1, "l1", c.k1], [c.t2, "l2", c.k2]]) {
        const vt = vdot(this.vel(c.r), t), lim = c.mu * c.ln, nt = clamp2(c[key] - vt * kk, -lim, lim), d = nt - c[key];
        c[key] = nt;
        this.push(vscale(t, d), c.r);
      }
      if (c.g) for (let k = 0; k < 2; k++) {
        const a = ax[k], key = k ? 'rz' : 'rx', lim = arm * c.ln, nt = clamp2(c[key] - vdot(this.w, a) * ka[k], -lim, lim), d = this.invI(vscale(a, nt - c[key]));
        c[key] = nt;
        for (let i = 0; i < 3; i++) this.w[i] += d[i];
      }
    }
    // correzione delle compenetrazioni con velocità fittizie che spostano il corpo ma non gli danno energia
    const sv = [0, 0, 0], sw = [0, 0, 0];
    for (let it = 0; it < 6; it++) for (const c of order) {
      const cw = vcross(sw, c.r), vn = vdot([sv[0] + cw[0], sv[1] + cw[1], sv[2] + cw[2]], c.n);
      const nl = Math.max(0, (c.lp || 0) + (0.8 * Math.max(0, c.pen - 2e-4) / h - vn) * c.kn), dl = nl - (c.lp || 0);
      c.lp = nl;
      const P = vscale(c.n, dl), dw = this.invI(vcross(c.r, P));
      for (let i = 0; i < 3; i++) {
        sv[i] += P[i] / this.m;
        sw[i] += dw[i];
      }
    }
    for (let i = 0; i < 3; i++) this.x[i] += (this.v[i] + sv[i]) * h;
    // il momento angolare resta quello (nessun momento esterno durante il passo); la velocità angolare cambia con
    // l'orientamento perché il pezzo non è un cilindro perfetto
    const Lw = this.Iw(this.w);
    const [wx, wy, wz] = [this.w[0] + sw[0], this.w[1] + sw[1], this.w[2] + sw[2]], [qx, qy, qz, qw] = q;
    const nq = [qx + 0.5 * h * (wx * qw + wy * qz - wz * qy), qy + 0.5 * h * (wy * qw + wz * qx - wx * qz), qz + 0.5 * h * (wz * qw + wx * qy - wy * qx), qw + 0.5 * h * (-wx * qx - wy * qy - wz * qz)];
    const ql = Math.hypot(...nq);
    this.q = nq.map((v) => v / ql);
    this.w = this.invI(Lw);
    const still = cs.length && Math.hypot(...this.v) < 0.02 && Math.hypot(...this.w) < 0.08;
    this.rest = still ? this.rest + h : 0;
    if (this.rest > 0.4) {
      this.asleep = true;
      this.v = [0, 0, 0];
      this.w = [0, 0, 0];
    }
  }
}

// Cuneo della tacca di una pianta in piedi (sopra il piano v.A, sotto v.B, dentro il fusto): massa, baricentro e inerzia
// dal volume vero, punti di contatto sugli spigoli. Coordinate del corpo: il mondo com'era al momento del distacco
// (x, y in su, z), cioè (x, z, -y) del fusto. Il cuneo resterebbe seduto sul taglio in piano: lo butta fuori chi taglia
// con un colpo di barra (~0,8 m/s, stima).
export function wedgeBody(v, prof, r, rho) {
  const n = 44, h = 2.1 * r / n, hz = (P, x, y) => (P[3] - P[0] * x - P[1] * y) / P[2], S = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = -1.05 * r + (i + 0.5) * h, y = -1.05 * r + (j + 0.5) * h, z0 = hz(v.A, x, y), z1 = hz(v.B, x, y);
    if (z1 <= z0 || x * v.d[0] + y * v.d[1] < v.t0) continue;
    let t = Math.atan2(y, x);
    if (t < 0) t += 2 * Math.PI;
    if (Math.hypot(x, y) > prof(t, (z0 + z1) / 2)) continue;
    for (let k = 0; k < 4; k++) S.push([x, z0 + (z1 - z0) * (k + 0.5) / 4, -y, h * h * (z1 - z0) / 4]);
  }
  let V = 0; const c = [0, 0, 0];
  for (const p of S) { V += p[3]; for (let k = 0; k < 3; k++) c[k] += p[k] * p[3]; }
  for (let k = 0; k < 3; k++) c[k] /= V;
  let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
  for (const p of S) { const a = p[0] - c[0], b = p[1] - c[1], d = p[2] - c[2], w = p[3]; xx += a * a * w; yy += b * b * w; zz += d * d * w; xy += a * b * w; xz += a * d * w; yz += b * d * w; }
  const b = Object.create(Body.prototype), I = [yy + zz, -xy, -xz, -xy, xx + zz, -yz, -xz, -yz, xx + yy].map((q) => q * rho), size = Math.cbrt(V);
  const pts = [], half = Math.acos(Math.max(-1, Math.min(1, v.t0 / r))), t0 = Math.atan2(v.d[1], v.d[0]);
  for (let i = 0; i <= 12; i++) for (const [P, s] of [[v.A, 1], [v.B, -1]]) {
    const th = t0 - half + 2 * half * i / 12, t = (th % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    let R0 = r, z = 0;
    for (let q = 0; q < 2; q++) { z = hz(P, R0 * Math.cos(th), R0 * Math.sin(th)); R0 = prof(t, z); }
    pts.push({ p: [R0 * Math.cos(th) - c[0], z + s * 0.004 - c[1], -R0 * Math.sin(th) - c[2]], key: 'w' + pts.length });
  }
  Object.assign(b, { m: rho * V, z0: -size / 2, z1: size / 2, I, Ii: inv3(I), c, R: size / 2, L: size, crr: 0.2, sink: 0, x: c.slice(), v: [0.8 * v.d[0], 0.25, -0.8 * v.d[1]], w: [0, 0, 0], q: [0, 0, 0, 1], pts, rest: 0, asleep: false, impact: 0 });
  // si gira un po' cadendo in avanti
  const k = 1.5; b.w = [-k * v.d[1], 0, -k * v.d[0]];
  return b;
}
