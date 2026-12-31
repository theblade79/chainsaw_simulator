// Passare dall'altra parte di un tronco coricato (tasto LATO, main.js).
//
// Un tronco più grosso della barra si taglia dai due lati. Chi taglia sfila la barra, inserisce il freno della catena (Husqvarna lo raccomanda negli
// spostamenti più lunghi) e va di là a piedi, a riprendere lo stesso taglio. Tre strade: scavalca il tronco se è basso; passa davanti alla
// testata più vicina; gira attorno all'altro capo.
// Le strade si cercano fra tronchi, pezzi caduti, cavalletto e piante su una griglia di 10 cm (A*), poi la linea si liscia e se ne ricava quanto
// in fretta la si può percorrere. Prima di partire si decide tutta la camminata: dove sta il corpo a ogni istante e dove si posa ogni piede
// (passi.js); la motosega passa dalla posizione di taglio a quella in cui la si porta camminando (oper.carry: barra di traverso davanti alle cosce) e
// di nuovo a quella di taglio. Vicino a un tronco alto prima si alza e poi si gira, per non passarci attraverso con la barra.
// Con una pianta in piedi (pianta) è lo stesso: si alza da dove sta in ginocchio, gira dietro al fusto e si rimette giù dall'altra parte. Prima di muovere il
// primo passo è già quasi in piedi, e si abbassa quando è arrivato.
// Per scavalcare i piedi seguono un percorso scritto qui: su, oltre il tronco, giù, prima il destro e poi il sinistro, col ginocchio di dietro
// che si apre in fuori. Velocità, accelerazioni e tempi sono stime (passo comodo di un uomo di 40 anni: 1,46 m/s, Bohannon 1997; qui meno, con 7-10
// kg in mano sul terreno di un bosco).
import * as THREE from 'three';
import { Passi } from './passi.js';

export const TRA = { v: 1.25, acc: 2, dec: 1.5, lato: 1.5, alto: 0.52 }; // passo, partenza, frenata, spinta di lato in curva (m/s²), tronco più alto che si scavalca (m da terra)
const RD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, minj = (t) => { t = clamp(t, 0, 1); return t * t * t * (10 + t * (6 * t - 15)); };
const wrapD = (d) => Math.atan2(Math.sin(d * RD), Math.cos(d * RD)) / RD;
const PX = 0, PZ = 1, PH = 2, YAW = 3, LEAN = 4, SIDE = 5, LA = 12, LF = 13, RA = 14, RF = 15;
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), _u = new THREE.Vector3();
const corpo = (x, z, yaw, out) => { out.makeRotationY(yaw * RD); out.elements[12] = x; out.elements[14] = z; return out; };
// curva che passa per i punti senza superarli (Fritsch-Carlson)
function curva(T, Y, t) {
  const n = T.length; if (t <= T[0]) return Y[0]; if (t >= T[n - 1]) return Y[n - 1]; let i = 0; while (t > T[i + 1]) i++;
  const h = (k) => T[k + 1] - T[k], d = (k) => (Y[k + 1] - Y[k]) / h(k), m = (k) => { if (k === 0 || k === n - 1) return 0; const a = d(k - 1), b = d(k); if (a * b <= 0) return 0; const w1 = 2 * h(k) + h(k - 1), w2 = h(k) + 2 * h(k - 1); return (w1 + w2) / (w1 / a + w2 / b); };
  const H = h(i), x = (t - T[i]) / H, x2 = x * x, x3 = x2 * x; return (2 * x3 - 3 * x2 + 1) * Y[i] + (x3 - 2 * x2 + x) * H * m(i) + (3 * x2 - 2 * x3) * Y[i + 1] + (x3 - x2) * H * m(i + 1);
}

// ---------------------------------------------------------------- la strada
// Ostacoli: rettangoli { x0, x1, z0, z1 } o capsule { ax, az, bx, bz, r }, con c = a che distanza il corpo ci passa comodo e m = quanto vicino al massimo
export function lontano(o, x, z) {
  if (o.x0 != null) { const dx = Math.max(o.x0 - x, x - o.x1), dz = Math.max(o.z0 - z, z - o.z1); return dx > 0 || dz > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) : Math.max(dx, dz); }
  const ux = o.bx - o.ax, uz = o.bz - o.az, t = clamp(((x - o.ax) * ux + (z - o.az) * uz) / (ux * ux + uz * uz || 1), 0, 1); return Math.hypot(x - o.ax - ux * t, z - o.az - uz * t) - o.r;
}
const PASSO = 0.1;
// da A a B ([x, z]) senza toccare gli ostacoli O, dentro il riquadro R { x0, x1, z0, z1 }. Punti ogni 5 cm circa, o null se non si passa
export function strada(A, B, O, R) {
  const nx = Math.ceil((R.x1 - R.x0) / PASSO) + 1, nz = Math.ceil((R.z1 - R.z0) / PASSO) + 1, N = nx * nz, C = new Float32Array(N), at = ([x, z]) => clamp(Math.round((x - R.x0) / PASSO), 0, nx - 1) + nx * clamp(Math.round((z - R.z0) / PASSO), 0, nz - 1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = R.x0 + i * PASSO, z = R.z0 + j * PASSO, vicino = Math.min(Math.hypot(x - A[0], z - A[1]), Math.hypot(x - B[0], z - B[1])) < 0.35; let c = 1;
    for (const o of O) { const d = lontano(o, x, z); if (d < o.m) { if (!vicino || d < 0.05) { c = Infinity; break; } c += 9; } else if (d < o.c) { const k = 1 - (d - o.m) / (o.c - o.m); c += 9 * k * k; } }
    C[i + nx * j] = c;
  }
  const a = at(A), b = at(B), D = new Float32Array(N).fill(Infinity), da = new Int32Array(N).fill(-1), H = [], bx = b % nx, bz = (b - bx) / nx, h = (k) => { const x = Math.abs(k % nx - bx), z = Math.abs(Math.floor(k / nx) - bz); return Math.max(x, z) + 0.414 * Math.min(x, z); };
  const su = (f, k) => { let i = H.length; H.push([f, k]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= f) break; H[i] = H[p]; i = p; } H[i] = [f, k]; };
  const giu = () => { const t = H[0], e = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= e[0]) break; H[i] = H[c]; i = c; } H[i] = e; } return t; };
  if (C[a] === Infinity) C[a] = 9; if (C[b] === Infinity) C[b] = 9; D[a] = 0; su(h(a), a); let ok = false;
  while (H.length) {
    const [f, k] = giu(); if (k === b) { ok = true; break; } if (f > D[k] + h(k) + 1e-3) continue; const x = k % nx, z = (k - x) / nx;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue; const n = X + nx * Z; if (C[n] === Infinity) continue;
      const d = D[k] + (dx && dz ? 1.414 : 1) * (C[k] + C[n]) / 2; if (d < D[n]) { D[n] = d; da[n] = k; su(d + h(n), n); }
    }
  }
  if (!ok) return null;
  let L = []; for (let k = b; k >= 0; k = da[k]) L.push([R.x0 + (k % nx) * PASSO, R.z0 + Math.floor(k / nx) * PASSO]); L.reverse(); L[0] = [...A]; if (L.length > 1) L[L.length - 1] = [...B]; else L.push([...B]);
  // dove la linea dritta costa meno di quella a gradini si va dritti
  const costo = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(l / 0.05)); let c = 0; for (let i = 0; i <= n; i++) c += C[at([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n])]; return c / (n + 1) * l; };
  { const S = [0]; for (let i = 1; i < L.length; i++) S.push(S[i - 1] + costo(L[i - 1], L[i])); const Q = [L[0]]; let i = 0; while (i < L.length - 1) { let j = L.length - 1; while (j > i + 1 && costo(L[i], L[j]) > (S[j] - S[i]) * 1.01 + 0.02) j--; Q.push(L[j]); i = j; } L = Q; }
  // punti fitti, poi si arrotondano gli angoli restando lontani dagli ostacoli
  let P = [L[0]]; for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / 0.08)); for (let k = 1; k <= n; k++) P.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); }
  for (let it = 0; it < 90; it++) {
    const W = P.map((p) => [...p]);
    for (let i = 1; i < P.length - 1; i++) {
      let x = P[i][0] + 0.5 * ((P[i - 1][0] + P[i + 1][0]) / 2 - P[i][0]), z = P[i][1] + 0.5 * ((P[i - 1][1] + P[i + 1][1]) / 2 - P[i][1]); const libero = Math.min(i, P.length - 1 - i) * 0.08 > 0.4;
      if (libero) for (const o of O) { const c = o.m + (o.c - o.m) * 0.85, d = lontano(o, x, z); if (d < c) { const e = 0.01, gx = (lontano(o, x + e, z) - lontano(o, x - e, z)) / (2 * e), gz = (lontano(o, x, z + e) - lontano(o, x, z - e)) / (2 * e), g = Math.hypot(gx, gz) || 1; x += gx / g * (c - d) * 0.5; z += gz / g * (c - d) * 0.5; } }
      W[i] = [x, z];
    }
    P = W;
  }
  return P;
}
// linea percorsa: lunghezze, versi e velocità massima in ogni punto (curve, frenata alla fine; v1: velocità con cui si arriva)
export class Linea {
  constructor(P, v1 = 0) {
    this.P = P; const n = P.length, S = this.S = new Float64Array(n), V = this.V = new Float64Array(n); for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); this.L = S[n - 1];
    for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 3)], b = P[i], c = P[Math.min(n - 1, i + 3)], u = [b[0] - a[0], b[1] - a[1]], w = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lw = Math.hypot(...w); let k = 0; if (lu > 0.02 && lw > 0.02) k = 2 * Math.abs(u[0] * w[1] - u[1] * w[0]) / (lu * lw * (lu + lw)); V[i] = Math.min(TRA.v, Math.sqrt(TRA.lato / Math.max(k, 0.01))); }
    V[n - 1] = Math.min(V[n - 1], v1); for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * TRA.dec * (S[i + 1] - S[i])));
  }
  cerca(s) { const S = this.S; let i = 0, j = S.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (S[m] <= s) i = m; else j = m; } return [i, clamp((s - S[i]) / (S[i + 1] - S[i] || 1), 0, 1)]; }
  punto(s) { const [i, f] = this.cerca(s), a = this.P[i], b = this.P[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }
  verso(s) { const a = this.punto(clamp(s - 0.1, 0, this.L)), b = this.punto(clamp(s + 0.1, 0, this.L)); return Math.atan2(b[0] - a[0], b[1] - a[1]) / RD; }
  vel(s) { const [i, f] = this.cerca(s); return this.V[i] + (this.V[i + 1] - this.V[i]) * f; }
  // secondi per percorrerla partendo da fermo
  tempo() { let v = 0, s = 0, t = 0; while (s < this.L - 0.02 && t < 60) { v = Math.min(v + TRA.acc * 0.02, this.vel(s) + 0.03); s += v * 0.02; t += 0.02; } return t; }
}

// ---------------------------------------------------------------- chi cammina
// tempi (s) di chi scavalca: piede destro, piede sinistro, fine
export const SOPRA = { R: [0.08, 0.98], L: [0.99, 1.95], T: 2.15, dav: 0.347, giuR: 0.35, giuL: 0.507, am: -0.012, dopo: 0.031, su: 0.267, via: 0.733, ap: 0.5, pol: 1, pit: 42, piR: 20, alz: 0.087, bac: 0.006, suR: 0.162, viaR: 0.65, apR: 0.479, scR: 0.733, scL: 0.6, bx: 0.341, bx2: 0.24 };
// dove si ferma il bacino prima di scavalcare, dal centro del tronco: più è alto più ci vuole spazio, perché la gamba dietro ci passa accanto di sbieco
export const davantiA = (r, alto) => r + SOPRA.dav + 0.6 * Math.max(0, alto - 0.44);
export class Traversa {
  // oper: l'operatore; M: motosega adesso; lato: da che parte parte (1 o -1); r: raggio del tronco dove si passa; alto: quanto è alto lì; via: 'scavalca',
  // 'davanti' o 'attorno'; a: prima strada; b: seconda, dopo aver scavalcato alla quota zc; arrivo(): { M, q } motosega e postura dall'altra parte; ost:
  // cosa c'è a terra; muro: quanto i piedi stanno dal centro del tronco mentre si taglia; tronchi: tratti di tronco { z0, z1, y0, y1, r } da non toccare con la
  // barra, lunga `barra` m; era: quella di prima, se si cambia strada camminando; alza: vedi passi.js; lento(x, z): quanto si va più piano lì (0-1), fra i rami a terra
  constructor(oper, { M, lato = 1, r, alto = 0, via, a, b, zc, arrivo, ost = [], muro = null, tronchi = [], barra = 0.5, era = null, pianta = null, corpo: ingombro = [], via0 = null, sA = 0, sB = 0, alza = null, lento = null }) {
    Object.assign(this, { via, lato, r, alto, zc, arrivo, ost, muro, tronchi, barra, pianta, ingombro, sA, sB, alza, lento }); this.o = oper; const giu = oper.p[PH] < 0.8; this.att = pianta ? (giu ? 0.8 : 0.3) : 0; this.fin = pianta ? 0.95 : 0; const q = this.q0 = Float64Array.from(oper.p), C = this.C = oper.carry; this.P = Float64Array.from(q); this.M = new THREE.Matrix4().copy(M);
    this.yaw = era ? era.yaw : q[YAW]; this.w1 = era ? era.w1 : 0; this.v = era ? era.v : 0; this.t = this.s = this.sg = 0; this.fase = 'a'; this.passi = this.polo = null; this.su = 0; this.done = false; this.la = new Linea(a, 0); this.lb = b ? new Linea(b, 0) : null;
    this.S = this.la.L + (this.lb ? davantiA(r, alto) + r + 0.5 + this.lb.L : 0); // quanta strada in tutto
    corpo(q[PX], q[PZ], q[YAW], _m).invert().multiply(M); this.p0 = new THREE.Vector3(); this.r0 = new THREE.Quaternion(); _m.decompose(this.p0, this.r0, _u); this.p1 = new THREE.Vector3(); this.r1 = new THREE.Quaternion();
    if (pianta) { const R = (q, W) => { const p = new THREE.Vector3(), r = new THREE.Quaternion(); corpo(q[PX], q[PZ], q[YAW], new THREE.Matrix4()).invert().multiply(W).decompose(p, r, _u); return { p, r }; }, E = arrivo(); this.q0h = via0.q; this.h0 = R(via0.q, via0.M); this.h1 = R(E.qh, E.Mh); this.e1 = R(E.q, E.M); this.qh = E.qh; }
    this.gaze = { ahead: new THREE.Vector3(), top: new THREE.Vector3(), k: 0, on: 0 }; this.yf = lato > 0 ? 90 : -90;
    if (!pianta) { const e = M.elements, t = tronchi.find((k) => e[14] > k.z0 && e[14] < k.z1); this.sta = !t || !!b || e[13] > t.y0 + (t.y1 - t.y0) * (e[14] - t.z0) / (t.z1 - t.z0) + t.r; } // parte con la barra sopra il tronco, non di fianco
    // davanti al tronco da scavalcare si ferma coi piedi pari
    const fine = this.la.P[this.la.P.length - 1], end = this.lb ? Object.assign(Float64Array.from(C.p), { [PX]: fine[0], [PZ]: fine[1], [YAW]: this.yf, [LA]: 0.12, [RA]: -0.12, [LF]: 0.1, [RF]: 0.1 }) : arrivo().q; this.c = this.prepara(this.la, end, this.lb ? 0.5 : 0.55, this.lb ? null : muro); this.passi = this.c.passi.a(0); // finché aspetta il freno i piedi stanno fermi
  }
  // a che punto è (0-1), per la telecamera
  get k() { return clamp(this.sg / this.S, 0, 1); }
  // si può ancora cambiare strada?
  get scelta() { return !this.pianta && this.fase === 'a' && this.sg < 0.5; }

  // Un tratto a piedi lungo la linea l, fino alla postura q (che comincia a guardare dove deve negli ultimi `ult` metri), deciso tutto adesso: dove sta e
  // dove guarda ogni sessantesimo di secondo, e i passi. La velocità sale e scende senza strappi
  prepara(l, q, ult, muro) {
    const H = 1 / 60, m = 8, v0 = this.v, V = []; { let v = v0, s = 0; for (let i = 0; i < this.att * 60; i++) V.push(0); for (let i = 0; i < 3600 && l.L - s > 0.003; i++) { v = Math.min(v + TRA.acc * H, l.vel(s) * (this.lento ? this.lento(...l.punto(s)) : 1) + 0.01); s += v * H; V.push(v); } }
    const G = [], n = V.length + (v0 > 0.05 ? m : 2 * m) + Math.round(this.fin * 60), k0 = v0 > 0.05 ? 0 : m; for (let i = 0; i < n - Math.round(this.fin * 60); i++) { let a = 0, w = 0; for (let k = -m; k <= m; k++) { const c = m + 1 - Math.abs(k), j = i - k0 + k; a += c * (j < 0 ? v0 > 0.05 ? v0 : 0 : j >= V.length ? 0 : V[j]); w += c; } G.push(a / w); }
    while (G.length < n) G.push(0);
    const tutto = G.reduce((a, b) => a + b, 0) * H || 1, kv = l.L / tutto, S = [0], X = [], Z = [], Y = [], fermo = this.att * 60 - 14; let y = this.yaw, w = this.w1, e = 99; for (let i = 0; i < n; i++) S.push(Math.min(l.L, S[i] + G[i] * H * kv)); if (l.L > 0) S[n] = l.L;
    for (let i = 0; i <= n || Math.abs(e) > 1.5 && i < n + 120; i++) { const s = S[Math.min(i, n)], [x, z] = l.punto(s); X.push(x); Z.push(z); Y.push(y); e = wrapD((this.pianta ? this.guarda(s, l, q) : l.L - s < ult ? q[YAW] : l.verso(Math.min(l.L, s + 0.2))) - y); if (i < fermo) { e = 99; continue; } w += (clamp(e * 4.5, -165, 165) - w) * Math.min(1, H * 7); y += clamp(w * H, -Math.abs(e), Math.abs(e)); }
    const O = this.o, F = {}, meta = {}, env = O.env; O.env = this.pianta ? { vert: true, trunk: this.pianta } : { wall: muro, lato: -this.lato }; for (const s of 'LR') { const f = O.feet[s]; F[s] = { x: f.x, z: f.z, d: f.d, up: f.up || 0, pitch: f.pitch || 0 }; meta[s] = O.footGoal(s, {}, q); } O.env = env;
    const passi = new Passi({ X, Z, Y, F, meta, spingi: (p) => this.spingi(p), alza: this.alza, t0: this.att ? this.att + 0.05 : 0.2, fine: this.fin }); return { l, S, X, Z, Y, passi, t: 0, T: Math.max(passi.T, (X.length - 1) * H), fine: false };
  }
  // pianta in piedi: arretra e avanza guardando il fusto, in mezzo guarda dove va
  guarda(s, l, q) { const m = l.L - s; return m < 0.03 ? q[YAW] : m < this.sB + 0.5 ? this.qh[YAW] : s < this.sA * 0.85 ? this.q0h[YAW] : l.verso(Math.min(l.L, s + 0.2)); }
  // La barra non attraversa il tronco: se girandosi ci passerebbe dentro, la motosega sta più vicina a chi la porta, o più in alto se la barra è già sopra
  scansa() {
    if (this.pianta) return this.scansaP();
    const e = this.M.elements, meta = this.sg > this.S / 2, su = this.sta || meta, L = meta ? this.lato : -this.lato, m = 0.028 + 0.03 * Math.min(ease(this.t / 0.35), ease((this.S - this.sg) / 0.4)); let k = 0;
    for (let i = 0; i <= 12; i++) {
      const q = 0.02 + (this.barra - 0.02) * i / 12, x = e[12] + e[0] * q, y = e[13] + e[1] * q, z = e[14] + e[2] * q; for (const t of this.tronchi) {
        const w = clamp(Math.min(z - t.z0, t.z1 - z) / 0.06 + 1, 0, 1); if (!w) continue; const f = clamp((z - t.z0) / (t.z1 - t.z0 || 1), 0, 1), dy = y - t.y0 - (t.y1 - t.y0) * f, R = (t.ra == null ? t.r : t.ra + (t.rb - t.ra) * f) + m;
        if (su) { if (Math.abs(x) < R && dy > 0) k = Math.max(k, w * (Math.sqrt(R * R - x * x) - dy)); } else if (Math.abs(dy) < R) k = Math.max(k, w * (Math.sqrt(R * R - dy * dy) - x * L));
      }
    }
    if (su) e[13] += k; else e[12] += L * k;
  }
  // pianta in piedi: barra e corpo macchina girano al largo del fusto (spostati in fuori, e con loro le mani)
  scansaP() {
    const e = this.M.elements, T = this.pianta, R = T.r * 1.06 + 0.02; for (let it = 0; it < 3; it++) { let k = 0, nx = 0, nz = 0; const via = (px, py, pz) => { const x = e[12] + e[0] * px + e[4] * py + e[8] * pz - T.x, z = e[14] + e[2] * px + e[6] * py + e[10] * pz - T.z, l = Math.hypot(x, z) || 1e-3; if (R - l > k) { k = R - l; nx = x / l; nz = z / l; } };
      for (let i = 0; i <= 14; i++) for (const y of [0, this.ingombro[4] || 0.08]) via(this.barra * i / 14, y - (this.ingombro[4] || 0.08) / 2, 0); const b = this.ingombro; if (b.length) for (const x of [b[0], 0]) for (const y of [b[1], b[2]]) via(x, y, 0); if (k < 1e-4) return; e[12] += nx * k; e[14] += nz * k; }
  }
  // un'orma che cadrebbe su un tronco o su un pezzo si sposta accanto
  spingi(p) { const a = p.d * RD, sx = Math.sin(a) * 0.1, sz = Math.cos(a) * 0.1; for (const o of this.ost) { const x = p.x - sx, z = p.z - sz, d = lontano(o, x, z); if (d > 0.11) continue; const e = 0.01, gx = (lontano(o, x + e, z) - lontano(o, x - e, z)) / (2 * e), gz = (lontano(o, x, z + e) - lontano(o, x, z - e)) / (2 * e), g = Math.hypot(gx, gz) || 1; p.x += gx / g * (0.11 - d); p.z += gz / g * (0.11 - d); } }
  // un istante dopo lungo la camminata c. Restituisce quanto manca (m)
  cammina(dt, c) {
    c.t += dt; const q = clamp(c.t * 60, 0, c.X.length - 1), i = Math.min(Math.max(0, c.X.length - 2), Math.floor(q)), k = q - i, v = (A) => c.X.length < 2 ? A[0] : A[i] + (A[i + 1] - A[i]) * k, n = c.S.length - 1, s = c.S[Math.min(i, n)] + (c.S[Math.min(i + 1, n)] - c.S[Math.min(i, n)]) * k, ds = s - this.s;
    this.s = s; this.sg += ds; this.v = ds / Math.max(dt, 1e-3); this.x = v(c.X); this.z = v(c.Z); const y = v(c.Y); this.w1 = (y - this.yaw) / Math.max(dt, 1e-3); this.yaw = y; this.passi = c.passi.a(c.t); this.dopo = c.passi.a(c.t - 0.06); c.fine = c.t >= c.T; return c.l.L - s;
  }
  gira(dt, to) { const e = wrapD(to - this.yaw); this.w1 += (clamp(e * 4.5, -165, 165) - this.w1) * Math.min(1, dt * 7); this.yaw += clamp(this.w1 * dt, -Math.abs(e), Math.abs(e)); }

  // Pianta in piedi. La motosega: su, in piedi con la barra ancora in avanti; un passo indietro; di traverso davanti alle cosce mentre cammina; di nuovo in avanti
  // prima di arrivare al fusto, così la barra gli scorre di fianco e non lo attraversa; giù quando è arrivato
  tickP(dt) {
    this.t += dt; const C = this.C, end = this.arrivo(), G = this.gaze, P = this.P, left = this.cammina(dt, this.c), rem = this.S - this.sg; if (this.c.fine) this.done = true;
    const a0 = ease(this.t / Math.max(0.25, this.att + 0.1)), c0 = ease((this.sg - this.sA * 0.8) / 0.65), c1 = ease((rem - this.sB - 0.04) / 0.7), a1 = ease((this.c.T - this.c.t) / (this.fin + 0.12)), D = this.dopo, sway = Math.min(c0, c1);
    _p.copy(this.p0).lerp(this.h0.p, a0).lerp(C.pos, c0); _q.copy(this.r0).slerp(this.h0.r, a0).slerp(C.rot, c0); const p = this.h1.p.clone().lerp(_p, c1), r = this.h1.r.clone().slerp(_q, c1); _p.copy(this.e1.p).lerp(p, a1); _q.copy(this.e1.r).slerp(r, a1);
    if (D) { _p.y += (D.h - 0.9) * sway; _p.x += 0.014 * sway * D.w; } this.M.compose(_p, _q, one).premultiply(corpo(this.x, this.z, this.yaw, _m)); this.scansaP();
    for (let i = 0; i < 16; i++) { const c = i === PH ? 0.909 : C.p[i], v0 = this.q0[i] + (this.q0h[i] - this.q0[i]) * a0, v = this.qh[i] + (v0 + (c - v0) * c0 - this.qh[i]) * c1; P[i] = end.q[i] + (v - end.q[i]) * a1; }
    P[PX] = this.x; P[PZ] = this.z; P[YAW] = this.yaw; { const w = this.passi.w * sway, a = this.yaw * RD; P[PH] = Math.min(P[PH], this.passi.h); P[PX] += Math.cos(a) * 0.02 * w; P[PZ] -= Math.sin(a) * 0.02 * w; P[SIDE] += 1.2 * w; }
    const f = this.yaw * RD, m = end.M.elements, w = 1 - Math.exp(-dt * 6); G.on = Math.min(ease(this.t / 0.4), ease((this.c.T - this.c.t) / 0.6)); G.k += ((left < this.sB + 0.3 ? 1 : 0) - G.k) * (1 - Math.exp(-dt * 5));
    _u.set(this.x + Math.sin(f) * 2.2, 0.25, this.z + Math.cos(f) * 2.2); if (!this.visto) { this.visto = true; G.ahead.copy(_u); } else G.ahead.lerp(_u, w); G.top.set(m[12] + 0.2 * m[0], m[13], m[14] + 0.2 * m[2]); return this;
  }

  tick(dt) {
    if (this.pianta) return this.tickP(dt);
    this.t += dt; const r = this.r, L = this.lato, C = this.C, end = this.arrivo(), G = this.gaze; let left = 9, posa = null;
    if (this.fase === 'a') { left = this.cammina(dt, this.c); if (this.c.fine) { if (this.lb) this.sopra(); else this.done = true; } }
    else if (this.fase === 'sopra') posa = this.scavalca(dt);
    else { left = this.cammina(dt, this.c); if (this.c.fine) this.done = true; }
    // Quanto la motosega è già (o ancora) in mano come la si porta camminando: 0 al posto di taglio, 1 portata. Prima si scosta e si gira, poi si
    // abbassa; arrivando il contrario, così la barra passa sopra il tronco e non attraverso
    const u0 = clamp(Math.max(this.sg / 1.35, this.t / 1.45), 0, 1), u1 = clamp((this.S - this.sg) / 1.2, 0, 1), F = corpo(this.x, this.z, this.yaw, _m), P = this.P, sway = Math.min(u0, u1), D = posa ? null : this.dopo;
    const via = (u) => [ease(u / 0.85), ease((u - 0.38) / 0.62), ease((u - 0.06) / 0.82)], [xa, ya, ra] = via(u0), [xb, yb, rb] = via(u1), p0 = this.p0, p1 = this.p1;
    if (u1 < 1) { corpo(end.q[PX], end.q[PZ], end.q[YAW], new THREE.Matrix4()).invert().multiply(end.M).decompose(p1, this.r1, _u); }
    _p.set(p0.x + (C.pos.x - p0.x) * xa, p0.y + (C.pos.y - p0.y) * ya, p0.z + (C.pos.z - p0.z) * xa); _q.copy(this.r0).slerp(C.rot, ra); if (u1 < 1) { _p.x = p1.x + (_p.x - p1.x) * xb; _p.z = p1.z + (_p.z - p1.z) * xb; _p.y = p1.y + (_p.y - p1.y) * yb; const w = this.r1.clone(); _q.copy(w.slerp(_q, rb)); }
    // la motosega segue il corpo un attimo dopo: sale e scende col bacino e si sposta col peso, da un piede all'altro
    _p.y += (D ? (D.h - 0.9) * sway : 0) + this.su; if (D) _p.x += 0.014 * sway * D.w; this.M.compose(_p, _q, one).premultiply(F); this.scansa();
    const e0 = ease(u0), e1 = ease(u1); for (let i = 0; i < 16; i++) { const c = i === PH ? 0.909 : C.p[i]; P[i] = end.q[i] + (this.q0[i] + (c - this.q0[i]) * e0 - end.q[i]) * e1; }
    P[PX] = this.x; P[PZ] = this.z; P[YAW] = this.yaw; if (posa) { P[PH] = posa[0]; P[LEAN] = posa[1]; }
    else { const w = this.passi.w * ease((this.c.T - this.c.t) / 0.3), a = this.yaw * RD; P[PH] = Math.min(P[PH], this.passi.h); P[PX] += Math.cos(a) * 0.02 * w; P[PZ] -= Math.sin(a) * 0.02 * w; P[SIDE] += 1.2 * w; }
    // guarda dove mette i piedi, un paio di metri più avanti; alla fine il taglio
    const f = this.yaw * RD, far = this.fase === 'sopra' ? [L * (r + 0.45), this.zc, 0.1] : [this.x + Math.sin(f) * 2.2, this.z + Math.cos(f) * 2.2, 0.25], m = end.M.elements; G.on = Math.min(ease(this.t / 0.4), ease((this.S - this.sg) / 0.5)); G.k += ((left < 0.9 && this.fase !== 'sopra' ? 1 : 0) - G.k) * (1 - Math.exp(-dt * 5));
    const w = 1 - Math.exp(-dt * 6); if (!this.visto) { this.visto = true; G.ahead.set(far[0], far[2], far[1]); } else G.ahead.lerp(_u.set(far[0], far[2], far[1]), w); G.top.set(m[12] + 0.2 * m[0], m[13], m[14] + 0.2 * m[2]);
    return this;
  }

  // comincia a scavalcare: da dove stanno i piedi adesso a dove arrivano
  sopra() {
    this.fase = 'sopra'; this.ts = 0; const F = this.o.feet, L = this.lato, r = this.r, cop = (f) => ({ x: f.x, z: f.z, d: f.d, up: 0, pitch: 0 }); this.F0 = { L: cop(F.L), R: cop(F.R) };
    // a sinistra di chi guarda il tronco è verso -z da una parte, +z dall'altra
    this.ph = this.P[PH]; this.F1 = { R: { x: L * (r + SOPRA.giuR), z: this.zc + L * 0.12, d: this.yf - 14 }, L: { x: L * (r + SOPRA.giuL), z: this.zc - L * 0.13, d: this.yf + 12 } }; this.x0 = this.x; this.v = 0;
    // all'appoggio del destro le due gambe sono distese, col tronco in mezzo: il bacino sta dove arrivano tutte e due
    { const l = { x: this.F0.L.x, pitch: 50 }, q = { x: this.F1.R.x, pitch: 0 }; let a = -0.2, b = 0.35; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (this.max(l, m) > this.max(q, m)) a = m; else b = m; } this.am = a + SOPRA.am; }
  }
  // quanto può stare alto il bacino, a metri oltre il centro del tronco, perché la gamba del piede q ci arrivi quasi distesa (caviglia 14 cm dietro e
  // 10 sopra la pianta, più su se il tallone è alzato di q.pitch gradi; gamba di 82 cm)
  max(q, a) { const p = q.pitch * RD, d = a - (this.lato * q.x - 0.138 * Math.cos(p) + 0.102 * Math.sin(p)); return 0.003 + 0.102 * Math.cos(p) + 0.138 * Math.sin(p) + Math.sqrt(Math.max(0.05, 0.654 - d * d)); }
  // Un piede dopo l'altro oltre il tronco. Restituisce [altezza del bacino, busto in avanti]
  scavalca(dt) {
    const t = this.ts += dt, L = this.lato, r = this.r, H = this.alto + SOPRA.alz, S = this.passi = { L: null, R: null }, T = SOPRA.T, era = this.x;
    for (const s of 'LR') {
      const [a, b] = SOPRA[s], k = clamp((t - a) / (b - a), 0, 1), A = this.F0[s], B = this.F1[s], q = S[s] = { x: A.x, z: A.z, d: A.d, up: 0, pitch: 0 }; if (k <= 0) { if (s === 'L') q.pitch = 50 * ease((t - 0.45) / 0.5); continue; } if (k >= 1) { Object.assign(q, { x: B.x, z: B.z, d: B.d }); continue; }
      // su quasi dritto, poi oltre, poi giù: sopra il tronco il piede è già tutto alto
      const e = minj((k - (s === 'R' ? SOPRA.suR : SOPRA.su)) / (s === 'R' ? SOPRA.viaR : SOPRA.via)), sc = s === 'R' ? SOPRA.scR : SOPRA.scL, g = ease(k / (s === 'R' ? SOPRA.apR : SOPRA.ap)) * (1 - ease((k - sc) / (1 - sc))); q.x = A.x + (B.x - A.x) * e; q.z = A.z + (B.z - A.z) * e; q.d = A.d + wrapD(B.d - A.d) * e; q.up = H * g;
      // quello davanti tiene la punta un po' su; quello dietro parte dal tallone e lo segue col piede steso
      q.pitch = s === 'R' ? 14 * Math.sin(Math.PI * Math.min(1, k * 3)) * (k < 0.34 ? 1 : 0) - SOPRA.piR * ease((k - 0.3) / 0.2) * (1 - ease((k - 0.8) / 0.2)) : (50 + (SOPRA.pit - 50) * ease((k - 0.1) / 0.3)) * (1 - ease((k - 0.55) / 0.4));
    }
    // il bacino passa sul piede davanti prima che si alzi quello dietro
    this.x = L * curva([0, 0.42, 0.98, 1.12, 1.48, T], [L * this.x0, -(r + SOPRA.bx), this.am, this.am + SOPRA.dopo, r + SOPRA.bx2, r + 0.5], t); this.z = this.zc - L * 0.045 * Math.sin(Math.PI * clamp(t / 1.05, 0, 1)) + L * 0.05 * Math.sin(Math.PI * clamp((t - 1.05) / 1.05, 0, 1)); this.sg += Math.abs(this.x - era);
    this.gira(dt, this.yf); const k = Math.sin(Math.PI * clamp((t - SOPRA.L[0]) / (SOPRA.L[1] - SOPRA.L[0]), 0, 1)); this.polo = { L: Math.max(k, SOPRA.pol * ease((t - 0.55) / 0.35) * (t < 1.2 ? 1 : 0)) }; this.su = 0.13 * ease(t / 0.5) * (1 - ease((t - 1.55) / 0.6)); this.v = Math.abs(this.x - era) / Math.max(dt, 1e-3);
    if (t >= T) { this.fase = 'b'; this.s = 0; this.polo = null; this.su = 0; this.v = Math.min(this.v, 0.5); this.c = this.prepara(this.lb, this.arrivo().q, 0.7, this.muro); }
    let h = this.C.p[PH] + SOPRA.bac * (Math.sin(Math.PI * clamp((t - 0.2) / 0.7, 0, 1)) + Math.sin(Math.PI * clamp((t - 1.1) / 0.75, 0, 1))); const a = L * this.x, su = SOPRA.L[0]; if (t < su + 0.05) h = Math.min(h, this.max(S.L, a)); { const w = ease((t - 0.84) / 0.14); if (w > 0) h = Math.min(h, this.max({ x: this.F1.R.x, pitch: 0 }, a) + 0.2 * (1 - w)); } this.ph += (h - this.ph) * (1 - Math.exp(-dt / 0.04));
    return [this.ph, this.C.p[LEAN] + 9 * Math.sin(Math.PI * clamp(t / T, 0, 1))];
  }
}
