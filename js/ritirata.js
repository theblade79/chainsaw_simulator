// Ritirata: appena la pianta parte chi taglia tira fuori la motosega e se ne va di sbieco, a 45 gradi dietro la direzione di caduta,
// voltandosi a guardarla; a 6 m dal ceppo si gira e aspetta che sia a terra. Angolo, distanza e "cammina svelto, non voltarle le spalle"
// sono le regole dell'OSHA (45 gradi all'indietro, 20 piedi = 6,1 m). Velocità: fra il passo comodo e quello più svelto di un uomo
// di 40 anni (1,46 e 2,53 m/s, Bohannon 1997), più vicina al primo: a 2 m/s sembrava scappare di corsa. Tempo di reazione e accelerazione sono stime. Tutta la camminata si decide appena la pianta parte: dove
// sta il corpo a ogni istante e dove si posa ogni piede (passi.js); la motosega passa dalla posizione di taglio a quella in cui la si porta camminando
// (data.carry: braccia quasi a riposo, barra di traverso davanti alle cosce).
// Se stava battendo il cuneo la motosega resta dov'è: scappa con l'accetta nella destra e l'altro braccio libero
import * as THREE from 'three';
import { Passi } from './passi.js';

export const RIT = { react: 0.35, pull: 0.45, far: 6.1, v: 1.8, acc: 3.2, dec: 1.8 };
const RD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wrapD = (d) => Math.atan2(Math.sin(d * RD), Math.cos(d * RD)) / RD;
const PX = 0, PZ = 1, PH = 2, YAW = 3, SIDE = 5, TWIST = 6;
// camminando con l'accetta in mano: dritto, spalle e gomiti sciolti
const CAMMINA = [0, 0, 0.892, 0, 5, 0, 0, 0, 14, 14, 0, 0, 0.1, 0.02, -0.1, 0.0];
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _u = new THREE.Vector3();
const body = (x, z, yaw, out) => { out.makeRotationY(yaw * RD); out.elements[12] = x; out.elements[14] = z; return out; };

export class Ritirata {
  // oper: l'operatore; M: motosega adesso; d: direzione di caduta nel mondo [x, z]; r: raggio del fusto; trees: piante vicine [x, z];
  // tool: { pose, axe } postura e accetta di adesso, se l'aveva in mano
  constructor(oper, { M, d, r, trees = [], tool = null }) {
    const q = this.q0 = tool ? Float64Array.from(tool.pose) : oper.live ? Float64Array.from(oper.p) : oper.goal(M, { vert: true }, new Float64Array(16)), C = this.C = tool ? { p: CAMMINA } : oper.carry; this.tool = tool;
    this.t = this.s = this.v = this.w1 = 0; this.yaw = q[YAW]; this.B = [q[PX], q[PZ]]; this.M = new THREE.Matrix4().copy(M); this.P = Float64Array.from(q); this.gaze = { ahead: new THREE.Vector3(), top: new THREE.Vector3(), k: 1, on: 0 }; this.done = false;
    // motosega rispetto al corpo: com'è adesso e come sarà
    body(q[PX], q[PZ], q[YAW], _m).invert().multiply(M); this.p0 = new THREE.Vector3(); this.r0 = new THREE.Quaternion(); _m.decompose(this.p0, this.r0, _u);
    const m = M.elements, bl = Math.hypot(m[0], m[2]) || 1, g = Math.hypot(q[PX], q[PZ]) || 1; this.back = tool ? [q[PX] / g, q[PZ] / g] : [-m[0] / bl, -m[2] / bl];
    // Fra le vie d'uscita (da 100 a 165 gradi dalla caduta, dai due lati) quella più vicina ai 135 che non passa dal ceppo né dalle vicine
    const go = (w) => { const b = P[0] * w[0] + P[1] * w[1]; return Math.max(2, -b + Math.sqrt(Math.max(0, b * b - P[0] * P[0] - P[1] * P[1] + RIT.far ** 2))); }; // quanto camminare per arrivare a 6,1 m dal ceppo
    const P = [this.B[0] + this.back[0] * RIT.pull, this.B[1] + this.back[1] * RIT.pull], f0 = Math.atan2(d[1], d[0]), far = Math.max(0.1, Math.hypot(...P)); let bc = 1e9;
    for (const sd of [-1, 1]) for (let a = 100; a <= 165; a += 5) {
      const g = f0 + sd * a * RD, w = [Math.cos(g), Math.sin(g)], miss = (x, z) => { const u = clamp((x - P[0]) * w[0] + (z - P[1]) * w[1], 0, go(w) + 0.5); return Math.hypot(P[0] + w[0] * u - x, P[1] + w[1] * u - z); };
      let c = Math.abs(a - 135) / 30 + 10 * Math.max(0, r + 0.45 - miss(0, 0)) - 0.5 * (w[0] * P[0] + w[1] * P[1]) / far;
      for (const [x, z] of trees) { const e = miss(x, z); if (e < 0.9) c += 4 * (0.9 - e); }
      if (c < bc) { bc = c; this.w = w; this.away = go(w); }
    }
    this.prepara(oper, [d[0] * 4, d[1] * 4], [[0, 0, r * 1.4 + 0.08], ...trees.map(([x, z]) => [x, z, 0.4])]);
  }

  // dopo s metri: prima dritto indietro lungo la barra, poi piega verso la via d'uscita
  dove(s) { const c = 0.5, a = Math.max(0, RIT.pull - c / 2), k = clamp((s - a) / c, 0, 1), sb = Math.min(s, a) + c * (k - k * k / 2), sw = c * k * k / 2 + Math.max(0, s - a - c); return [0, 1].map((i) => this.B[i] + this.back[i] * sb + this.w[i] * sw); }
  // look: dove guarda alla fine [x, z]; O: ceppo e piante vicine [x, z, raggio], dove i piedi non si posano
  prepara(oper, look, O) {
    const H = 1 / 60, m = 7, L = RIT.pull + this.away, V = [], G = [], k0 = Math.round(RIT.react * 60); { let v = 0, s = 0; while (L - s > 0.003 && V.length < 3000) { v = Math.min(v + RIT.acc * H, RIT.v, Math.sqrt(2 * RIT.dec * (L - s)) + 0.02); s += v * H; V.push(v); } }
    const n = V.length + k0 + m; for (let i = 0; i < n; i++) { let a = 0, w = 0; for (let k = -m; k <= m; k++) { const c = m + 1 - Math.abs(k); a += c * (V[i - k0 + k] || 0); w += c; } G.push(a / w); } // senza strappi
    const kv = L / (G.reduce((a, b) => a + b, 0) * H), S = [0], X = [], Z = [], Y = [], go = Math.atan2(this.w[0], this.w[1]) / RD; let y = this.q0[YAW], w = 0, e = 9; for (let i = 0; i < n; i++) S.push(Math.min(L, S[i] + G[i] * H * kv)); S[n] = L;
    // cammina guardando avanti; arrivato si volta verso la pianta
    for (let i = 0; i <= n || Math.abs(e) > 1.5 && i < n + 180; i++) { const s = S[Math.min(i, n)], [x, z] = this.dove(s); X.push(x); Z.push(z); Y.push(y); e = wrapD((s < RIT.pull * 0.9 ? this.q0[YAW] : L - s < 0.35 ? Math.atan2(look[0] - x, look[1] - z) / RD : go) - y); w += (clamp(e * 5, -210, 210) - w) * Math.min(1, H * 8); y += clamp(w * H, -Math.abs(e), Math.abs(e)); }
    const F = {}; for (const s of 'LR') { const f = oper.feet[s]; F[s] = { x: f.x, z: f.z, d: f.d, up: f.up || 0, pitch: f.pitch || 0 }; }
    const spingi = (p) => { for (const [x, z, r] of O) { const dx = p.x - x, dz = p.z - z, q = Math.hypot(dx, dz) || 1; if (q < r) { p.x = x + dx / q * r; p.z = z + dz / q * r; } } };
    this.c = { S, X, Z, Y, n, L }; this.orme = new Passi({ X, Z, Y, F, spingi, alto: 0.888, t0: RIT.react + 0.08, per: 0.42 }); this.passi = this.orme.a(0);
  }

  // dove si ferma
  end() { return [0, 1].map((i) => this.B[i] + this.back[i] * RIT.pull * 0.97 + this.w[i] * this.away); }

  // look: dove è caduta [x, z]; top: la cima che scende (Vector3)
  tick(dt, look, top) {
    this.t += dt; const c = this.c, w = this.w, q = clamp(this.t * 60, 0, c.X.length - 1), i = Math.min(c.X.length - 2, Math.floor(q)), k = q - i, v = (A) => A[i] + (A[i + 1] - A[i]) * k, s0 = this.s, s = this.s = c.S[Math.min(i, c.n)] + (c.S[Math.min(i + 1, c.n)] - c.S[Math.min(i, c.n)]) * k, left = c.L - s, x = v(c.X), z = v(c.Z), last = left < 0.35;
    this.v = (s - s0) / Math.max(dt, 1e-3); this.yaw = v(c.Y); this.passi = this.orme.a(this.t); const dopo = this.orme.a(this.t - 0.06);
    // appena la barra è fuori si alza e porta la motosega davanti a sé, che segue il corpo un attimo dopo
    const up = this.tool ? ease((this.t - 0.1) / 0.7) : ease((s - RIT.pull * 0.8) / 1.0), F = body(x, z, this.yaw, _m);
    if (!this.tool) { _p.copy(this.p0).lerp(this.C.pos, up); _q.copy(this.r0).slerp(this.C.rot, up); _p.y += (dopo.h - 0.89) * up; _p.x += 0.014 * up * dopo.w; this.M.compose(_p, _q, _s).premultiply(F); }
    this.up = up;
    const P = this.P; for (let i = 0; i < 16; i++) P[i] = this.q0[i] + (this.C.p[i] - this.q0[i]) * up;
    // in ginocchio non si cammina: prima ancora di muoversi si tira su accovacciato. Poi il bacino sta quanto le gambe arrivano ai piedi, col peso su quello che regge
    const h0 = this.q0[PH]; P[PH] = Math.min(Math.max(P[PH], h0 < 0.74 ? h0 + (0.74 - h0) * ease((this.t - 0.1) / 0.6) : 0), Math.max(h0, this.passi.h) + (this.passi.h - Math.max(h0, this.passi.h)) * ease(this.t / 0.6));
    { const g = this.passi.w * ease((this.t - 0.3) / 0.4), a = this.yaw * RD; P[PX] = x + Math.cos(a) * 0.02 * g; P[PZ] = z - Math.sin(a) * 0.02 * g; P[YAW] = this.yaw; P[SIDE] += 1.2 * g; }
    // camminando guarda dove mette i piedi e ogni tanto si volta verso la pianta, girando anche le spalle; all'inizio e alla fine guarda solo lei
    const walk = s > RIT.pull && !last, back = walk ? ease(1.6 * Math.sin((this.t - 0.75) * 2 * Math.PI / 1.9) + 0.75) : 1, side = Math.sign(wrapD(Math.atan2(top.x - x, top.z - z) / RD - this.yaw)) || 1;
    const G = this.gaze; G.k += (back - G.k) * (1 - Math.exp(-dt * 6)); G.on = ease(this.t / 0.4); G.ahead.set(x + w[0] * 4, 0.6, z + w[1] * 4); G.top.copy(top);
    P[TWIST] += 13 * side * G.k * up * (walk ? 1 : 0); this.done = this.t >= Math.max(this.orme.T, (c.X.length - 1) / 60);
    return this;
  }
}
