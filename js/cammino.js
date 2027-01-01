// Una camminata da dove sta adesso a un posto preciso, decisa tutta prima di partire: la strada fra gli ostacoli (traversa.js), la velocità, da che parte
// guarda e dove si posa ogni piede (passi.js). Serve a chi porta e monta il verricello, a chi va a prendere gli attrezzi, a chi torna alla motosega.
//
// Tempi e velocità di persone vere riprese in spazi stretti (archivio di Carnegie Mellon, le stesse registrazioni di andatura.js): partono e si fermano con 1-1,4 m/s²,
// fra un punto e l'altro vanno a 0,7-1 m/s, voltano il corpo un decimo di secondo prima che la strada giri (testa, busto e bacino quasi insieme, 0,11-0,17 s) e non oltre
// i 150-200 gradi al secondo. Chi deve voltarsi indietro prima si gira sul posto, con passi piccoli, e intanto comincia a muoversi.
import { Passi } from './passi.js';
import { strada, Linea } from './traversa.js';
const RD = Math.PI / 180, H = 1 / 60, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrapD = (d) => Math.atan2(Math.sin(d * RD), Math.cos(d * RD)) / RD;
const PX = 0, PZ = 1, YAW = 3;
export const COMODO = { v: 1.1, acc: 1.35, dec: 1.15, lato: 1.5 }, CARICO = { v: 1, acc: 1.15, dec: 1, lato: 1.2 }; // con 16-20 kg in mano

// media mobile a triangolo di ±m campioni; oltre i bordi vale il primo (o si prolunga con la velocità che c'era) e l'ultimo valore
function liscia(A, m, v0 = 0) { const n = A.length, B = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let k = -m; k <= m; k++) { const c = m + 1 - Math.abs(k), j = i + k; s += c * (j < 0 ? A[0] + v0 * j * H : A[Math.min(j, n - 1)]); w += c; } B[i] = s / w; } return B; }

// distanza fra il segmento p-q e un ostacolo, e fra un punto e un ostacolo
const punto = (p, o) => { const ux = o.bx - o.ax, uz = o.bz - o.az, k = clamp(((p[0] - o.ax) * ux + (p[1] - o.az) * uz) / (ux * ux + uz * uz || 1), 0, 1); return Math.hypot(p[0] - o.ax - ux * k, p[1] - o.az - uz * k); };
function distanza(p, q, o) { let m = 1e9; const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.06)); for (let i = 0; i <= n; i++) m = Math.min(m, punto([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n], o)); return m; }

export class Cammino {
  // oper: chi cammina; da: { x, z, yaw, v: [vx, vz] }; a: { x, z, yaw }; ob: ostacoli tondi [x, z, raggio] e capsule { ax, az, bx, bz, r, c, m }; passo: velocità (COMODO, CARICO);
  // piedi: dove stanno alla fine { L, R }: { x, z, d }, o null (li sceglie lui, pari sotto il bacino); ult: negli ultimi metri guarda già dove deve; attesa: secondi prima di muoversi
  constructor({ oper, da, a, ob = [], passo = COMODO, piedi = null, ult = 0.45, attesa = 0, dritto = false }) {
    const A = [da.x, da.z], B = [a.x, a.z], O = ob.map((o) => Array.isArray(o) ? { ax: o[0], az: o[1], bx: o[0], bz: o[1], r: o[2], c: 0.5, m: 0.3 } : o), D = Math.hypot(B[0] - A[0], B[1] - A[1]); this.a = a;
    const vicino = O.filter((o) => Math.min(Math.hypot(o.ax - A[0], o.az - A[1]), Math.hypot(o.bx - A[0], o.bz - A[1])) < D + 3), R = { x0: Math.min(A[0], B[0]) - 2.4, x1: Math.max(A[0], B[0]) + 2.4, z0: Math.min(A[1], B[1]) - 2.4, z1: Math.max(A[1], B[1]) + 2.4 };
    // la via dritta, se ci passa (20 cm fra lui e quello che c'è di lato); se no la cerca
    const libera = O.every((o) => { const d = distanza(A, B, o) - o.r, a = Math.min(punto(A, o), punto(B, o)) - o.r; return d >= Math.min(o.m == null ? 0.2 : Math.min(o.m, 0.2), a - 0.02); });
    let P = D < 0.05 || dritto || libera ? null : strada(A, B, vicino, R); if (!P) { const n = Math.max(1, Math.round(D / 0.08)); P = Array.from({ length: n + 1 }, (_, i) => [A[0] + (B[0] - A[0]) * i / n, A[1] + (B[1] - A[1]) * i / n]); }
    const l = this.l = new Linea(P, 0, passo), v0 = da.v ? Math.hypot(da.v[0], da.v[1]) : 0, X = [], Z = [], Y = [], S = []; let s = 0, v = Math.min(v0, passo.v), y = da.yaw, w = 0, ac = 0;
    // passi lunghi solo avanti: per arretrare o spostarsi di poco non ci si volta
    this.corto = l.L < 0.55; for (let i = 0; i < Math.round(attesa * 60); i++) { X.push(A[0]); Z.push(A[1]); Y.push(y); S.push(0); }
    for (let i = 0; i < 4000; i++) {
      const left = l.L - s, guarda = this.corto || left < ult ? a.yaw : l.verso(Math.min(l.L, s + 0.12 + 0.13 * v)), e = wrapD(guarda - y), piano = this.corto ? 0.55 : clamp(Math.cos(Math.min(Math.abs(wrapD(l.verso(Math.min(l.L, s + 0.1)) - y)), 86) * RD), left < ult ? 0.5 : 0.16, 1), to = Math.min(l.vel(s) + 0.012, passo.v) * piano;
      X.push(l.punto(s)[0]); Z.push(l.punto(s)[1]); Y.push(y); S.push(s); if (left < 0.003 && Math.abs(e) < 0.5) break; if (left < 0.003 && Y.length > 3 && i > 3000) break;
      ac += (clamp((to - v) / 0.1, -2.2 * passo.dec, passo.acc) - ac) * 0.25; v = Math.max(0, v + ac * H); if (left < 0.25) v = Math.min(v, Math.sqrt(2 * passo.dec * Math.max(left, 0)) + 0.02); s = Math.min(l.L, s + Math.max(v, left > 0.003 ? 0.02 : 0) * H);
      w += (clamp(e * 4.2, -170, 170) - w) * 0.11; y += clamp(w * H, -Math.abs(e), Math.abs(e));
    }
    const m = 8, vx = da.v ? da.v[0] : 0, vz = da.v ? da.v[1] : 0; for (let i = 0; i < m; i++) { X.push(B[0]); Z.push(B[1]); Y.push(Y[Y.length - 1]); S.push(l.L); }
    this.X = liscia(X, m, vx); this.Z = liscia(Z, m, vz); this.Y = liscia(Y, 6); this.S = S; this.n = X.length; this.len = Math.max(l.L, 1e-3); this.s = 0; this.v = 0; this.t = 0; this.yaw = da.yaw;
    const F = {}; for (const k of 'LR') { const f = oper.feet[k]; F[k] = { x: f.x, z: f.z, d: f.d, up: f.up || 0, pitch: f.pitch || 0 }; }
    // un'orma non cade su un ostacolo
    const spingi = (p) => { for (const o of vicino) { const ux = o.bx - o.ax, uz = o.bz - o.az, k = clamp(((p.x - o.ax) * ux + (p.z - o.az) * uz) / (ux * ux + uz * uz || 1), 0, 1), dx = p.x - o.ax - ux * k, dz = p.z - o.az - uz * k, q = Math.hypot(dx, dz) || 1, r = (o.pie == null ? o.r * 1.25 + 0.13 : o.pie); if (q < r) { p.x += dx / q * (r - q); p.z += dz / q * (r - q); } } };
    const meta = piedi || (() => { const q = {}; for (const k of 'LR') { const g = k === 'L' ? 1 : -1, y = a.yaw * RD; q[k] = { x: a.x + Math.cos(y) * 0.1 * g + Math.sin(y) * (0.05 + 0.03 * g), z: a.z - Math.sin(y) * 0.1 * g + Math.cos(y) * (0.05 + 0.03 * g), d: a.yaw + 9 * g }; spingi(q[k]); } return q; })(); this.piedi = meta;
    this.orme = new Passi({ X: this.X, Z: this.Z, Y: this.Y, F, meta, spingi, t0: attesa + 0.16 }); this.T = Math.max(this.orme.T, (this.n - 1) * H); this.passi = this.orme.a(0); this.x = X[0]; this.z = Z[0];
  }
  // quanto manca: metri e secondi
  get left() { return this.len - this.s; }
  get manca() { return Math.max(0, this.T - this.t); }
  tick(dt) {
    this.t += dt; const q = clamp(this.t * 60, 0, this.n - 1), i = Math.min(Math.max(0, this.n - 2), Math.floor(q)), k = q - i, v = (A) => this.n < 2 ? A[0] : A[i] + (A[i + 1] - A[i]) * k, s = v(this.S);
    this.v = (s - this.s) / Math.max(dt, 1e-3); this.s = s; this.x = v(this.X); this.z = v(this.Z); this.yaw = v(this.Y); this.passi = this.orme.a(this.t); this.dopo = this.orme.a(this.t - 0.07); return this.t >= this.T;
  }
}
