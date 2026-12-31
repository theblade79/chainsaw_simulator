// Chi srama: dove stanno i piedi e come sta il corpo in ognuna delle tre posizioni della motosega, e la vista da dietro la spalla.
// Dalle foto della Husqvarna Chainsaw Academy: a sinistra del fusto, piedi larghi a 45 gradi, ginocchia piegate, gamba destra vicino al fusto, motosega appoggiata.
// Quarta posizione: sopra, tornando indietro, con la motosega rovesciata. La sinistra scorre lungo il tubo fino alla gamba del manico, la destra gira attorno all'impugnatura
// col palmo in su e dà gas col pollice (quinta foto: "adjust the throttle with your thumb").
// Il bacino si calcola dalle mani: spalle sopra e dietro le impugnature, a una distanza che lascia i gomiti piegati; busto e ginocchia si dividono il resto
// secondo quanto è basso il fusto.
import * as THREE from 'three';
import { DATI } from './moto-dati.js';
const V = THREE.Vector3, RD = Math.PI / 180, cl = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
const [PX, PZ, PH, YAW, LEAN, SIDE, TWIST, ROLL, EL, ER, CL, CR, LA, LF, RA, RF] = [...Array(16).keys()];
// lontano, sopra, vicino, sopra con la motosega rovesciata. v: verso (gradi; 180 = guarda la cima, 90 = guarda il fusto); lato: busto di lato; torce: torsione; presa: giro della sinistra sul tubo;
// gomiti; clavicole; x: spalle un po' più in là (m)
const POSE = [
  { v: 142, lato: 4, torce: -38, presa: 0, el: 38, er: 52, cl: 8, cr: 6, x: 0 },
  { v: 146, lato: 2, torce: -31, presa: 24, el: 58, er: 34, cl: 8, cr: 6, x: 0 },
  { v: 150, lato: 0, torce: -27, presa: 0, el: 42, er: 48, cl: 6, cr: 6, x: 0 },
  { v: 146, lato: 2, torce: -29, presa: 0, el: 46, er: 30, cl: 8, cr: 6, x: 0 }
];
// mani con la motosega rovesciata, da quando la barra è di traverso (primo numero) a quando è lungo il fusto (secondo): dove sta la sinistra (cm lungo il tubo) e quanto gira
// attorno al tubo, quanto gira la destra attorno all'impugnatura (gradi); h: punto dell'impugnatura. Scelti perché i polsi restino in linea con gli avambracci
export const ROV = { su: [17, 4], giro: [60, 90], ro: [78, 33], h: 0.02 }; const lungo = (q) => { const t = cl(q / 1.05, 0, 1); return t * t * (3 - 2 * t); };
const T1 = new V(), T2 = new V(), T3 = new V(), T4 = new V(), M4 = new THREE.Matrix4(), LIBERA = 0.36, AGIO = 0.4, TESO = 0.92, PIEGA = 0.62, SALE = 0.42, CAMPI = [[0, 0], [0, 0.4], [0, 0.7], [0, 1], [1, 0], [1, 0.25], [1, 0.5], [1, 0.8], [1, 1], [1, 1.3], [2, 0], [2, 0.5], [2, 1]];

// punto del giro per la posizione n (0 lontano, 1 sopra, 2 vicino) e il suo q
export const giro = (n, q) => (n > 1 ? 2.6 : n) + cl(q, 0, 1);

export class Corpo {
  // oper: operatore; x.R(z), x.y(z): fusto (z del mondo)
  constructor(oper) { this.o = oper; this.piedi = null; this.q = new Float64Array(16); this.passi = 0; this.kr = this.kp = 0; this.rovescio = ROV; }
  // Tubo del manico anteriore: terna a u centimetri dalla presa di sempre (verso il lato dell'avviamento), con la normale portata lungo la curva
  tubo(id, u, out) {
    let k = this._tb; if (!k || k.id !== id) { const P = DATI[id].manico.map((p) => new V(...p)), T = P.map((p, i) => P[Math.max(0, i - 1)].clone().sub(P[Math.min(P.length - 1, i + 1)]).normalize()), N = []; N[5] = new V(0, 1, 0).addScaledVector(T[5], -T[5].y).normalize(); for (let i = 6; i < P.length; i++) N[i] = N[i - 1].clone().addScaledVector(T[i], -N[i - 1].dot(T[i])).normalize(); for (let i = 4; i >= 0; i--) N[i] = N[i + 1].clone().addScaledVector(T[i], -N[i + 1].dot(T[i])).normalize(); k = this._tb = { id, P, T, N }; k.inv = this.tubo(id, 0, new THREE.Matrix4()).invert(); }
    const i = Math.min(k.P.length - 2, Math.floor(5 + u)), f = 5 + u - i, p = T1.lerpVectors(k.P[i], k.P[i + 1], f), t = T2.lerpVectors(k.T[i], k.T[i + 1], f).normalize(), n = T3.lerpVectors(k.N[i], k.N[i + 1], f).addScaledVector(t, 0); n.addScaledVector(t, -n.dot(t)).normalize(); return out.makeBasis(t, n, T4.crossVectors(t, n)).setPosition(p);
  }
  // mani sulla motosega in M (mondo); k: quanto è rovesciata (0-1); kl: quanto la sinistra ha già scorso lungo il tubo; g: punto del giro (0 di traverso, 1 e oltre lungo il fusto)
  mani(M, k, kl = k, g = 0.5) {
    if (k <= 0 && kl <= 0) return null; const o = this.o, id = o.id || 'media', p = DATI[id].post, e = (x) => x * x * (3 - 2 * x), t = lungo(g), di = (v) => mix(v[0], v[1], t), A = this.tubo(id, di(ROV.su) * e(cl(kl, 0, 1)), new THREE.Matrix4()).multiply(new THREE.Matrix4().makeRotationX(di(ROV.giro) * RD * kl)).multiply(this._tb.inv).multiply(o.adj.L).premultiply(M);
    const x = T1.set(...p.a), y = T2.set(0, 1, 0).addScaledVector(x, -x.y).normalize(), T = new THREE.Matrix4().makeBasis(x, y, T3.crossVectors(x, y)).setPosition(...p.c).premultiply(M);
    return { L: kl > 0 ? { a: { A }, b: null, k: 0 } : null, R: k > 0 ? { a: null, b: { T, h: ROV.h, ro: di(ROV.ro) }, k: e(cl(k * 1.25 - 0.1, 0, 1)), su: 0.012 } : null };
  }
  // piedi per lavorare coi ramponi alla quota z: sinistro avanti e in fuori, destro dietro accanto al fusto
  posto(z, R) { const x = -(R + 0.23); return { L: { x: x - 0.34, z: z + 0.12, d: 166, up: 0 }, R: { x, z: z + 0.62, d: 146, up: 0 } }; }
  // Spalle lungo tutto il giro attorno al fusto (g: 0-1 lontano, 1-2 sopra, 2.6-3.6 vicino: fra sopra e vicino le mani risalgono di 40 cm), dai ramponi: il corpo pesa dieci volte la
  // motosega e si muove prima e più piano delle mani. Di lato e in avanti le segue per un terzo; in altezza sta dove i gomiti restano piegati (AGIO), mai più su
  // di dove il braccio arriva (TESO), e scende al massimo di SALE metri per ogni posizione del giro: comincia prima, non quando il braccio è già disteso
  profilo(G, z, R, yA, rov = 0) {
    const C = this._pr || (this._pr = []), k = C[rov]; if (k && k.id === this.o.id && Math.abs(k.z - z) < 0.06 && Math.abs(k.yA - yA) < 0.008 && Math.abs(k.R - R) < 0.004) return k.t;
    const o = this.o, A = o.La + o.Lb, xH = -(R + 0.13), P = [];
    const Y0 = DATI[o.id || 'media'].Y0; for (const [n, q] of CAMPI) { const f = rov && n === 1, M = G.posa(n, Math.min(q, G.arco(z)[n].r), z, f ? 1 : 0), g = giro(n, q), W = (f ? this.polsi(q) : [o.WL, o.WR]).map((w) => [0, 1, 2].map((i) => M.O[i] + M.X[i] * w.x + M.Y[i] * (w.y + Y0) + M.Z[i] * w.z - (i === 2 ? z : 0))); P.push({ g, n: f ? 3 : n, W, H: [0, 1, 2].map((i) => (W[0][i] + W[1][i]) / 2) }); }
    const media = (g, i, s) => { let a = 0, b = 0; for (const p of P) { const w = Math.exp(-(((p.g - g) / s) ** 2)); a += w * p.H[i]; b += w; } return a / b; }, t = [];
    for (let i = 0; i <= 18; i++) { const g = i / 5, x = xH - 0.09 + 0.46 * (media(g, 0, 0.3) - xH), zz = 0.2 + 0.6 * (media(g, 2, 0.35) - 0.12); t.push({ g, x, z: zz, y: media(g, 1, 0.35) + AGIO }); }
    // dove arriva il braccio, da ogni punto del giro; e dove invece è troppo piegato (PIEGA): lì il corpo si tira un po' indietro e in fuori, altrimenti l'avambraccio
    // finisce dentro il busto. Due passate: tirandosi indietro cambia anche quanto in alto si arriva
    const sp = (p) => { const u = t[Math.round(p.g * 5)], a = POSE[p.n], v = (a.v + 0.8 * a.torce) * RD; return [u, -Math.cos(v) * 0.19, Math.sin(v) * 0.19]; }, y0 = t.map((e) => e.y), alti = () => { t.forEach((e, i) => { e.y = y0[i]; }); for (const p of P) { const [u, lx, lz] = sp(p); let y = 9; p.W.forEach((w, i) => { const e = i ? 1 : -1, dx = u.x + e * lx - w[0], dz = u.z + e * lz - w[2]; y = Math.min(y, w[1] + Math.sqrt(Math.max(0.02, (TESO * A) ** 2 - dx * dx - dz * dz))); }); for (const e of t) e.y = Math.min(e.y, y + SALE * Math.abs(e.g - p.g)); } };
    alti(); for (let k = 0; k < 2; k++) {
      const S = t.map(() => [0, 0, 0]); for (const p of P) { const [u, lx, lz] = sp(p); p.W.forEach((w, i) => { const e = i ? 1 : -1, d = [u.x + e * lx - w[0], u.y - w[1], u.z + e * lz - w[2]], l = Math.hypot(...d); if (l >= PIEGA * A) return; let nx = Math.min(d[0], -0.08), nz = Math.max(d[2], 0.08); const n = Math.hypot(nx, nz); nx /= n; nz /= n; const b = d[0] * nx + d[2] * nz, h = Math.min(0.16, Math.sqrt(Math.max(0, b * b + (PIEGA * A) ** 2 - l * l)) - b); t.forEach((q, j) => { const f = h - 0.4 * Math.abs(q.g - p.g); if (f > S[j][2]) S[j] = [nx * f, nz * f, f]; }); }); }
      t.forEach((q, j) => { q.x += S[j][0]; q.z += S[j][1]; }); alti();
    }
    C[rov] = { z, R, yA, t, id: this.o.id }; return t;
  }
  // polsi con la motosega rovesciata, nel sistema della barra
  polsi(g) { const o = this.o, H = this.mani(new THREE.Matrix4(), 1, 1, g), r = o.rest; return [r.L.W.clone().applyMatrix4(H.L.a.A), o.grip('R2', H.R.b.T, H.R.b.h, H.R.b.ro, {}).W]; }
  // postura per la motosega in M (sistema della scansione, nel mondo). g: punto del giro, G: sramatura; zS: ramponi, zC: dove stanno piantati i piedi (mondo)
  posa(M, w, R, yA, zS, zC, G, g, g1 = g, kg = 0) {
    const o = this.o, q = this.q, P = {}; for (const k in POSE[0]) P[k] = POSE.reduce((t, p, i) => t + p[k] * w[i], 0);
    q.fill(0); q[YAW] = P.v; q[SIDE] = P.lato; q[TWIST] = P.torce; q[ROLL] = P.presa; q[EL] = P.el; q[ER] = P.er; q[CL] = P.cl; q[CR] = P.cr; q[LA] = 0.2; q[LF] = 0.16; q[RA] = -0.16; q[RF] = -0.2;
    const kp = this.kp, F0 = kp < 1 ? this.profilo(G, G.z, R, yA) : null, F1 = kp > 0 ? this.profilo(G, G.z, R, yA, 1) : null, da = (g) => { const i = Math.min(17, Math.floor(g * 5)), k = g * 5 - i, v = (T, c) => mix(T[i][c], T[i + 1][c], k); return ['x', 'y', 'z'].map((c) => F0 && F1 ? mix(v(F0, c), v(F1, c), kp) : v(F0 || F1, c)); }, A = da(g), B = kg ? da(g1) : A, v = P.v + 0.8 * P.torce, f = [Math.sin(v * RD), Math.cos(v * RD)], S = [mix(A[0], B[0], kg) + P.x, mix(A[1], B[1], kg), zC + 0.6 * (zS - zC) + mix(A[2], B[2], kg)];
    // poi bacino e busto: più il fusto è basso, più si piegano ginocchia e schiena insieme
    const hM = o.hMax || 0.93, risolvi = () => {
      let lo = 0, hi = 1.55, C = null; for (let i = 0; i < 12; i++) { const u = (lo + hi) / 2; q[LEAN] = Math.min(84, 14 + 52 * u); q[PH] = hM - 0.03 - 0.33 * Math.pow(u, 1.15); q[PX] = q[PZ] = 0; C = o.chest(q, M4).elements; if (C[13] + 0.2 * Math.cos(q[LEAN] * RD) > S[1]) lo = u; else hi = u; }
      const l = q[LEAN] * RD; q[PX] = S[0] - C[12] - f[0] * 0.2 * Math.sin(l); q[PZ] = S[2] - C[14] - f[1] * 0.2 * Math.sin(l);
      // la gamba destra sta accanto al fusto, non dentro
      q[PX] = Math.min(q[PX], -(R + 0.2)); };
    risolvi();
    // la testa non va addosso alla motosega: quando passa da una parte all'altra del fusto, chi taglia si tira indietro
    { const h = T1.copy(o.H0.Head).sub(o.H0.Spine2).applyMatrix4(o.chest(q, M4)), p0 = T2.set(-0.42, 0.1, -0.09).applyMatrix4(M), u = T3.set(0.02, 0.07, -0.05).applyMatrix4(M).sub(p0); h.y += 0.06; const w = T4.subVectors(h, p0); w.addScaledVector(u, -cl(w.dot(u) / u.lengthSq(), 0, 1)); const d = w.length(), e = LIBERA - d; if (e > 0) { const n = 1 / Math.max(d, 0.05); S[0] += Math.min(0, w.x * n) * e; S[1] += Math.max(0.35, w.y * n) * e; S[2] += Math.max(0.2, w.z * n) * e; risolvi(); } }
    return q;
  }
}
