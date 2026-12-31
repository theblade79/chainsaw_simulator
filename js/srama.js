// Sramatura della pianta a terra, col metodo a leva: la motosega sta appoggiata al fusto, con la barra a filo della corteccia, e gira attorno al fusto.
//
// Come si fa (Husqvarna Chainsaw Academy, "How to limb a tree"; manuali di sicurezza della Regione Veneto e della Regione Piemonte): si sta a sinistra del fusto e si va
// dal piede verso la cima. Lato lontano: motosega diritta appoggiata sopra il fusto, barra dall'altra parte, si fa leva in su e taglia il lato di sopra (catena che spinge).
// Sopra: motosega coricata sul fianco, corpo accanto al fusto, barra di traverso che gira in avanti. Lato vicino: motosega diritta fra il fusto e la gamba, si spinge in giù
// col lato di sotto (catena che tira). Al palco dopo si torna indietro nello stesso modo, dal lato vicino a quello lontano: sono i sei passi del metodo. Le tre posizioni
// e i loro angoli sono misurati sulle sei foto di quella pagina (servite solo per misurare).
//
// Due gradi di libertà: giro (0-3: lontano, sopra, vicino, un'unità ciascuno) e avanzamento lungo il fusto. In ogni posizione la motosega è messa dove il corpo tocca il
// fusto senza entrarci. Chi taglia spinge verso il punto voluto con una forza limitata; i rami la trattengono finché la catena non li taglia.
// Solo numeri: disegno, suoni e comandi stanno in main.js e rami3d.js. Assi come in rami.js.
import { SAW, POLY } from './physics.js';
import { tocca, taglia, larghezza, forze, cerniera, bordoDi, area, regge } from './rami.js';
import { Caduta, Ramaglia } from './ramaglia.js';
const RD = Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => { k = cl(k, 0, 1); return k * k * (3 - 2 * k); };
const MANI = [-0.29, 0.17], LONTANO = 0, SOPRA = 1, VICINO = 2, DELTA = 0.011; // DELTA: la barra passa a poco più di un centimetro dalla corteccia
const GIRO = [[62, 97], [-16, 34], [-99, -56]]; // quanto può girare il piano della barra attorno al fusto in ogni posizione (gradi)
// da che posizione si taglia un ramo
// A che angolo del fusto si trova quello che c'è da tagliare. Un ramo spezzato passando sotto il fusto pende di lato, disteso sulla corteccia: la barra lo prende dove se ne stacca,
// non dove nasce (cercandolo lì passava parallela al ramo e non lo toccava mai)
const dove = (b) => { if (!b.rott) return b.th; const R = b.R, x = Math.sin(b.th) * R, y = Math.cos(b.th) * R, [dx, dy] = b.D, A = dx * dx + dy * dy, B = x * dx + y * dy, C = R * R - (R + DELTA) ** 2, t = (-B + Math.sqrt(Math.max(0, B * B - A * C))) / A; return Math.atan2(x + dx * t, y + dy * t); };
const zonaDi = (b) => { const a = dove(b); return a > (b.rott ? 0.7 : 0.77) ? LONTANO : a < -0.5 ? VICINO : SOPRA; };
export const ZONE = ['lato lontano', 'sopra', 'lato vicino'];
const comb = (O, l) => { const o = [...O]; for (const [v, k] of l) for (let i = 0; i < 3; i++) o[i] += v[i] * k; return o; };
const lin = (l) => { const o = [0, 0, 0]; for (const [v, k] of l) for (let i = 0; i < 3; i++) o[i] += v[i] * k; return o; };
const F = [0, 0, -1];
// direzione d alzata di fi (rad) nel suo piano verticale
export function piega(d, fi) { if (!fi) return d; const l = Math.hypot(d[0], d[2]); if (l < 1e-3) return d; const a = Math.atan2(d[1], l) + fi, c = Math.cos(a) / l; return [d[0] * c, Math.sin(a), d[2] * c]; }
// rotazioni come quaternioni, per passare da una posizione all'altra
function quat({ X, Y, Z }) { const m = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]], t = m[0] + m[4] + m[8]; if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); return [(m[7] - m[5]) * s, (m[2] - m[6]) * s, (m[3] - m[1]) * s, 0.25 / s]; } if (m[0] > m[4] && m[0] > m[8]) { const s = 2 * Math.sqrt(1 + m[0] - m[4] - m[8]); return [0.25 * s, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; } if (m[4] > m[8]) { const s = 2 * Math.sqrt(1 + m[4] - m[0] - m[8]); return [(m[1] + m[3]) / s, 0.25 * s, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; } const s = 2 * Math.sqrt(1 + m[8] - m[0] - m[4]); return [(m[2] + m[6]) / s, (m[5] + m[7]) / s, 0.25 * s, (m[3] - m[1]) / s]; }
function slerp(a, b, k) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } const w = Math.acos(Math.min(1, d)), q = Math.sin(w); return a.map((v, i) => q < 1e-4 ? v + (s * b[i] - v) * k : (Math.sin((1 - k) * w) * v + Math.sin(k * w) * s * b[i]) / q); }
function assi([x, y, z, w]) { return { X: [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], Y: [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], Z: [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)] }; }

export class Sramatura {
  // x: { R(z), y(z) raggio e quota dell'asse del fusto, z0, z1 (dove finisce la cima da sramare e dove comincia il piede), rami: [Ramo], F: spinta di chi taglia (N), massa }
  constructor(x) {
    this.x = x; this.bordo = bordoDi(POLY, SAW.noseX, SAW.noseY); this.nx = SAW.noseX; this.Lb = SAW.noseX + SAW.noseR; this.Y0 = SAW.noseY;
    // contorno di sotto e davanti del corpo macchina: basta per sapere dove tocca il fusto
    const H = SAW.hull, G = []; for (let x0 = -0.44; x0 < 0.02; x0 += 0.05) { let y = 9; for (const [a, b] of H) if (Math.abs(a - x0) < 0.035) y = Math.min(y, b); if (y < 0.2) G.push([x0, y]); } this.sotto = [...G, [SAW.box[2], SAW.box[1] ?? 0], [0, 0.01]]; this.largo = -0.155 * Math.sqrt(x.massa / 8.1); this.frizione = 0.034;
    this.rami = x.rami; this.vivi = x.rami.length; this.ram = new Ramaglia(); this.gx = 0; this.ev = []; this.trucioli = [];
    this.zona = VICINO; this.rov = 0; this.q = 0.5; this.z = x.z1; this.vq = this.vz = 0; this.tr = null; this.Q = 2.5; this.zt = this.z; this.kd = this.kv = 0; this.urto = 0; this.auto = null; this.tagliati = 0; this.Fc = 0; this.spinta = 0; this.M = this.posa(this.zona, this.q, this.z);
  }
  // Il centro della barra gira attorno al fusto a filo della corteccia: angoli (gradi, 0 sopra, + verso il lato lontano) da dove comincia a dove finisce ogni posizione,
  // da dove si entra tornando indietro (r) e dove si finisce (i). Larghezza della barra compresa: il bordo che taglia parte prima del primo ramo e finisce dopo l'ultimo.
  archi(R, alto = 1) {
    const g1 = mix(8, -16, cl((alto - 0.03) / 0.22, 0, 1)), am = this.am, k = this._ar; if (k && Math.abs(k.R - R) < 1e-4 && Math.abs(k.g1 - g1) < 0.05 && k.am === am) return k.v;
    const v = [[119, 42, 54, 115], [50, -34, -33, 48], [-27, -123, -121, -25]].map(([a, b, d, e], n) => { if (am && n === zonaDi(am)) { const t = dove(am) / RD, w = Math.asin(Math.min(0.8, am.r / R)) / RD + 5; a = Math.max(a, Math.min(t + w, 125)); e = Math.max(e, Math.min(t + w, 121)); b = Math.min(b, Math.max(t - w, -129)); d = Math.min(d, Math.max(t - w, -127)); } const G = n === 1 ? [g1, GIRO[1][1]] : GIRO[n], A = this.centro(a, -1, G, R), C = this.centro(b, -1, G, R); return { G, a: A, c: C, r: (this.centro(d, 1, G, R) - A) / (C - A), i: (this.centro(e, 1, G, R) - A) / (C - A) }; }); this._ar = { R, g1, am, v }; return v;
  }
  // angolo del centro della barra quando un suo bordo (q: +1 quello verso il lato lontano) sta sopra il punto della corteccia all'angolo t
  centro(t, q, [lo, hi], R) { const D = R + DELTA, h = SAW.barH / 2; let g = cl(t, lo, hi), o = t; for (let n = 0; n < 4; n++) { o = g + Math.atan((D * Math.tan(cl(t - g, -62, 62) * RD) - q * h) / D) / RD; g = cl(o, lo, hi); } return o; }
  // Un ramo grosso va coperto tutto, da un fianco all'altro: la posizione da cui lo si taglia si allarga quanto serve (b null: torna come prima). La barra resta dov'è
  ampia(b) {
    if ((this.am || null) === (b || null)) return; const A = this.arco(); this.am = b || null; const B = this.arco(), k = (n, q) => cl((A[n].a + (A[n].c - A[n].a) * q - B[n].a) / (B[n].c - B[n].a), 0, B[n].r);
    if (this.tr) { this.tr.q0 = k(this.tr.da, this.tr.q0); this.tr.q1 = k(this.tr.a, this.tr.q1); } else this.q = k(this.zona, this.q);
  }
  arco(z = this.z) { const R = this.x.R(z); return this.archi(R, this.x.y(z) - R); }
  // punto del giro in cui il bordo che taglia andando nel verso v sta all'angolo t (gradi)
  qDi(zona, t, v) { const A = this.arco()[zona]; return cl((this.centro(t, v > 0 ? -1 : 1, A.G, this.x.R(this.z)) - A.a) / (A.c - A.a), 0, A.r); }
  largh(z, zona = this.zona) { const R = this.x.R(z), A = this.arco(z)[zona]; return Math.abs(A.c - A.a) * RD * (R + DELTA); }

  // Dove sta la motosega nella posizione `zona`, a che punto del giro (q: 0 inizio, 1 fine; oltre 1 dove si entra tornando indietro), coi ramponi alla quota z
  // rov: sopra il fusto, tornando dal lato vicino, la motosega si rovescia col lato frizione in giù: così a tagliare è ancora il lato di sopra della barra (catena che spinge)
  posa(zona, q, z, rov = this.rov) {
    const x = this.x, R = x.R(z), yA = x.y(z), A = [0, yA, z], Rb = R + 0.004, D = R + DELTA, P = this.sotto, G = this.archi(R, yA - R)[zona], tc = G.a + (G.c - G.a) * q, u = Math.max(0, D + this.largo), s0 = Math.sqrt(Math.max(0, Rb * Rb - u * u)), Y0 = this.Y0;
    if (zona === LONTANO) {
      // diritta, appoggiata sopra il fusto, barra dall'altra parte con la punta in giù: si alza facendo leva
      const tg = cl(tc, ...G.G), tz = tg * RD, n = [Math.sin(tz), Math.cos(tz), 0], e = [-Math.cos(tz), Math.sin(tz), 0], f = 0.58 * this.nx, bc = -D * Math.tan(cl(tc - tg, -62, 62) * RD);
      const base = (a) => { let m = -9; const s = Math.sin(a), c = Math.cos(a); for (const [px, py] of P) m = Math.max(m, px * s - py * c); return s0 + m; }, centro = (a) => base(a) - f * Math.tan(a) + Y0 / Math.cos(a);
      let lo = -6 * RD, hi = 58 * RD, a, b; const L = this.Lb + 0.02, gh = (a) => yA + D * Math.cos(tz) + (base(a) - L * Math.sin(a)) * Math.sin(tz); while (hi > 10 * RD && gh(hi) < 0.05) hi -= RD;
      if (bc >= centro(lo)) { a = lo; b = bc + f * Math.tan(a) - Y0 / Math.cos(a); } else if (bc <= centro(hi)) { a = hi; b = base(a); } else { for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (centro(m) > bc) lo = m; else hi = m; } a = (lo + hi) / 2; b = base(a); }
      const s = Math.sin(a), c = Math.cos(a); return { O: comb(A, [[n, D], [e, b]]), X: lin([[F, c], [e, -s]]), Y: lin([[F, s], [e, c]]), Z: n, ang: a };
    }
    if (zona === SOPRA) {
      // coricata sul fianco sinistro, corpo accanto al fusto dalla parte di chi taglia, barra di traverso a filo della corteccia: gira in avanti. Rovesciata sta sul fianco
      // destro: toccano il fusto il carter frizione, il manico o il paramano (SAW.rov), che sporgono poco oltre la barra, quindi il corpo gli sta quasi sopra
      const tg = cl(tc, ...G.G), tz = tg * RD, n = [Math.sin(tz), Math.cos(tz), 0], t = [Math.cos(tz), -Math.sin(tz), 0], f = 0.5 * this.nx, bc = D * Math.tan(cl(tc - tg, -62, 62) * RD), v = rov ? -1 : 1, V = this.appoggi(R, rov);
      const sta = (p) => { let m = -9; const s = Math.sin(p), c = Math.cos(p); if (v > 0) { for (const [px, py] of P) m = Math.max(m, px * s - py * c); m += s0; } for (const [px, py, w] of V) m = Math.max(m, w + px * s - v * py * c); return -m - 0.004; }, centro = (p) => sta(p) + f * Math.tan(p) - v * Y0 / Math.cos(p);
      let lo = 5 * RD, hi = 84 * RD; if (bc <= centro(lo)) hi = lo; else if (bc >= centro(hi)) lo = hi; else for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (centro(m) < bc) lo = m; else hi = m; } const p = (lo + hi) / 2, s = Math.sin(p), c = Math.cos(p);
      return { O: comb(A, [[n, D], [t, sta(p)]]), X: lin([[F, c], [t, s]]), Y: lin([[t, -c * v], [F, s * v]]), Z: v > 0 ? n : n.map((k) => -k), ang: p };
    }
    // diritta fra il fusto e la gamba, barra lungo il fusto dalla parte di chi taglia: si preme in giù. Il carter della frizione sta verso il fusto, quindi la barra
    // converge di qualche grado: la metà verso la punta è a filo
    const tg = cl(tc, ...G.G), tz = tg * RD, n = [Math.sin(tz), Math.cos(tz), 0], e = [Math.cos(tz), -Math.sin(tz), 0], f = 0.62 * this.nx, bc = D * Math.tan(cl(tc - tg, -62, 62) * RD), lt = 0.85 * this.nx, sy = cl((this.frizione + 0.006 - DELTA) / lt, 0, 0.2), cy = Math.sqrt(1 - sy * sy);
    let a = mix(mix(-10, 22, cl(q, 0, 1)), mix(-9, 8, cl(q, 0, 1)), this.su || 0) * RD, b = bc + f * Math.tan(a) - Y0 / Math.cos(a); const lim = 0.05 - yA; if (b < lim) { b = lim; a = Math.atan(cl((b + Y0 - bc) / f, -0.3, 0.9)); } const giu = (a) => b - (this.Lb + 0.02) * Math.sin(a); while (a > -4 * RD && giu(a) < 0.04 - yA) a -= RD;
    const s = Math.sin(a), c = Math.cos(a), X0 = lin([[F, c], [e, -s]]), Y = lin([[F, s], [e, c]]), Zn = n.map((v) => -v);
    return { O: comb(A, [[n, D + lt * sy], [e, b]]), X: lin([[X0, cy], [Zn, sy]]), Y, Z: lin([[Zn, cy], [X0, -sy]]), ang: a };
  }
  // quanto deve stare di fianco al centro del fusto ogni punto che sporge oltre la barra, perché non entri nel legno
  appoggi(R, rov) { const k = this._ap; if (k && k.rov === rov && Math.abs(k.R - R) < 2e-4) return k.V; const V = (rov ? SAW.rov : SAW.cor).map(([x, y, w]) => [x, y, Math.sqrt(Math.max(0, (R + 0.004) ** 2 - Math.max(0, R + DELTA - w) ** 2))]); this._ap = { R, rov, V }; return V; }
  mezzo() { for (const b of this.rami) if (!b.via && b.zt === this.zona && b.quanto > 0.03 && b.z < this.z - 0.02 && b.z > this.z - this.Lb) return b; return null; }
  // posizione adesso, anche mentre passa da una parte all'altra del fusto
  adesso(q = this.q, z = this.z) {
    const T = this.tr; let M; if (T) { const A = this.posa(T.da, T.q0 + T.v0 * 0.13 * (1 - Math.exp(-T.k * T.T / 0.13)), z, T.r0), B = this.posa(T.a, T.q1, z, T.r1), k = ease(T.k), S = assi(slerp(quat(A), quat(B), k)), w = Math.sin(Math.PI * k), v = T.v; M = { ...S, O: A.O.map((o, i) => mix(o, B.O[i], k) + v[i] * w), ang: 0 }; } else M = this.posa(this.zona, q, z);
    if (this.aria) M = { ...M, O: [M.O[0], M.O[1] + (0.16 + (this.am ? 1.6 * this.am.r : 0)) * ease(this.aria), M.O[2]] }; // sollevata dal fusto per passare sopra i rami
    if (this.kd) { const s = Math.sin(this.kd), c = Math.cos(this.kd), px = -0.38, X = lin([[M.X, c], [M.Y, s]]), Y = lin([[M.Y, c], [M.X, -s]]); M = { O: comb(M.O, [[M.X, px], [X, -px]]), X, Y, Z: M.Z, ang: M.ang }; }
    return M;
  }
  // quanto si muovono le mani per ogni metro della barra attorno al fusto: girando la motosega sul fianco fanno più del doppio della strada, e otto chili non si
  // spostano più in fretta di così
  leva(A, B) { let d = 0; for (let i = 0; i < 3; i++) { const u = B.O[i] - A.O[i] + (B.X[i] - A.X[i]) * MANI[0] + (B.Y[i] - A.Y[i]) * MANI[1]; d += u * u; } return Math.sqrt(d); }
  get giro() { return this.tr ? Math.max(this.tr.da, this.tr.a) : this.zona + this.q; }
  vicini(d = 0.75) { const o = [], z = this.z - 0.25; for (const b of this.rami) if (!b.via && Math.abs(b.z - z) < d) o.push(b); return o; }

  // Il corpo macchina contro un ramo ancora attaccato: quanto ci entra
  corpo(M, L) {
    let p = 0, chi = null, dove = 0; const B = SAW.box, zl = this.largo, zr = this.frizione; for (const b of L) { if (b.salta) continue; const lun = Math.min(b.L, 0.5), h = [Math.sin(b.th) * b.R, this.x.y(b.z) + Math.cos(b.th) * b.R, b.z]; for (let t = 0.03; t <= lun; t += 0.05) { const d = [h[0] + b.D[0] * t - M.O[0], h[1] + b.D[1] * t - M.O[1], h[2] + b.D[2] * t - M.O[2]], X = d[0] * M.X[0] + d[1] * M.X[1] + d[2] * M.X[2], Y = d[0] * M.Y[0] + d[1] * M.Y[1] + d[2] * M.Y[2], Z = d[0] * M.Z[0] + d[1] * M.Z[1] + d[2] * M.Z[2], r = b.r * 0.8, e = Math.min(X - B[0] + r, 0.003 - X + r, Y - B[1] + r, B[3] - 0.03 - Y + r, Z - zl + r, zr - Z + r); if (e > p) { p = e; chi = b; dove = t; } } }
    this.urtato = chi; this.urtoT = dove; return p;
  }

  // Un passo della fisica. th: gas (0-1), v: velocità della catena (m/s). Mette in this.Fc la forza che frena la catena
  passo(h, v, ear = 1) {
    // tornando verso il piede con rami interi alle spalle: la motosega si solleva e ci passa sopra; si riabbassa dove la barra non ne trova altri
    if (!this.auto) { const d = this.zt - this.z; this.att = this.urto && d > 0.12 ? (this.att || 0) + h : this.ariaT && d > 0.04 ? this.att : 0; this.ariaT = this.att > 0.25 || this.ariaT && this.aria > 0.55 && this.vicini().some((b) => tocca(this.adesso(), this.bordo, b, this.x.y(b.z), {}).g < 0.12) ? 1 : 0; }
    if (this.aria || this.ariaT) this.aria = cl((this.aria || 0) + Math.sign((this.ariaT || 0) - (this.aria || 0)) * h / 0.17, 0, 1); if (this.aria < h && !this.ariaT) this.aria = 0;
    // risalendo dal lato vicino la barra sta quasi in piano, scendendo punta in giù
    { const v = this.auto ? this.auto.verso : Math.abs(this.vq) > 0.08 ? Math.sign(this.vq) : 0; if (v) this.su = cl((this.su || 0) - v * h / 0.3, 0, 1); }
    const x = this.x, W = this.largh(this.z), dz = 1e-3, dq = 1e-3 / W; this.Fc = 0; this.spinta = 0; this.tocca = null;
    if (this.kd || this.kv) { this.kv += (-900 * this.kd - 34 * this.kv) * h; this.kd += this.kv * h; if (Math.abs(this.kd) < 1e-3 && Math.abs(this.kv) < 0.01) this.kd = this.kv = 0; }
    // passaggio da una parte all'altra: la motosega si stacca dal fusto, si gira e si riappoggia
    const vuole = cl(this.Q, 0, 2 + this.arco()[2].r); if (this.tr) { const T = this.tr; T.k += h / T.T * (Math.abs(T.a - T.da) > 1 || Math.sign(vuole - Math.max(T.da, T.a)) === Math.sign(T.a - T.da) ? 1 : 0.55); this.muoviZ(h, 0.5); if (T.k >= 1) { this.zona = T.a; this.q = T.q1; this.rov = T.r1; this.vq = 0; this.tr = null; } this.M = this.adesso(); return; }
    let qT = vuole - this.zona; const Ar = this.arco()[this.zona], qa = 0, qb = Ar.r;
    if (!this.auto) { const m = this.mezzo(); this.ampia(m && m.r > 0.024 ? m : null); }
    // un ramo tagliato a metà: prima lo si finisce, anche se la barra va un po' oltre il suo posto; poi si cambia parte
    const mezzo = this.mezzo(); if (!this.tieni) { if (qT > 1.03 && this.q > (mezzo ? qb - 0.015 : 0.985) && qT > this.q && this.zona < 2) return this.passa(this.zona + 1); if (this.zona > 0 && (qT < -0.03 && this.q < 0.015 || !mezzo && this.q < Ar.i + 0.015 && qT < this.q - 0.12)) return this.passa(this.zona - 1); } qT = cl(qT, qa, qb);
    const L = this.vicini(), alta = this.aria > 0.55, M0 = this.adesso(), Mq = this.adesso(this.q + dq), Mz = this.adesso(this.q, this.z + dz);
    // chi taglia: porta la motosega verso il punto voluto, con una forza limitata
    const C0 = this.Fc0 > 5;    const m1 = 0.62 * x.massa + 1, m2 = x.massa + 3, F1 = x.F * (this.zona === VICINO && qT > this.q ? 1.15 : 1) * ear, F2 = 300 + (this.zona === LONTANO ? 40 : 0), dolce = this.auto && !C0 ? 1 : 0, vb = Math.min(1.5 - 0.55 * dolce, (this.auto ? 1.05 : 1.7) / Math.max(0.3, this.leva(M0, Mq) / 1e-3)), v1 = cl((qT - this.q) * W * 13, -vb, vb), ez = this.zt - this.z, v2 = cl(ez * (this.auto && !C0 ? 6 : 14), -(this.piano || (this.auto ? 0.85 : 1.1)), this.piano || (this.auto ? 0.85 : 1.1));
    // chi taglia si puntella: contro la catena che spinge o tira la forza cresce in un paio di decimi finché la motosega torna al suo posto
    this.puntello = Math.abs(ez) < 0.2 && C0 ? cl((this.puntello || 0) + ez * 2.6e4 * h, -F2, F2) : (this.puntello || 0) * Math.exp(-h / 0.06);
    const Fa = dolce ? Math.min(F1, 62) : F1, Fz = dolce ? 75 : F2; let f1 = cl(m1 * (v1 - this.vq) / (dolce ? 0.07 : 0.035), -Fa, Fa), f2 = cl(m2 * (v2 - this.vz) / (dolce ? 0.09 : 0.05) + this.puntello, -Fz, Fz), a11 = m1 / h, a22 = m2 / h, a12 = 0, b1 = a11 * this.vq + f1, b2 = a22 * this.vz + f2; const C = [];
    if (!alta) for (const b of L) {
      const c = tocca(M0, this.bordo, b, x.y(b.z), {}); if (c.g > 0.004) continue; const gq = -(tocca(Mq, this.bordo, b, x.y(b.z), {}).g - c.g) / 1e-3, gz = -(tocca(Mz, this.bordo, b, x.y(b.z), {}).g - c.g) / dz; if (Math.abs(gq) > 3 || Math.abs(gz) > 3) continue;
      const vn = gq * this.vq + gz * this.vz, sega = v > 2.5 && c.E.tipo !== 'dietro'; c.b = b; c.gq = gq; c.gz = gz; c.sega = sega;
      if (sega) { if (c.g > 5e-4 && vn * h < c.g) continue; const w = larghezza(b, c) || 2e-3, vm = Math.max(vn, 0.01), K = forze(b, vm, v, w), D = K.N / vm; c.w = w; c.D = D; a11 += D * gq * gq; a22 += D * gz * gz; a12 += D * gq * gz; }
      else { if (c.g > 0) continue; const N0 = 5e4 * -c.g, D = 900; c.D = D; c.N0 = N0; b1 -= N0 * gq; b2 -= N0 * gz; a11 += D * gq * gq; a22 += D * gz * gz; a12 += D * gq * gz; }
      C.push(c);
    }
    // la catena tira o spinge la motosega lungo la barra (forza del passo prima)
    if (this.tx) { const p = [this.tx[0], this.tx[1]], u = (A, B) => [0, 1, 2].map((i) => (B.O[i] + B.X[i] * p[0] + B.Y[i] * p[1] - A.O[i] - A.X[i] * p[0] - A.Y[i] * p[1]) / 1e-3), d = [0, 1, 2].map((i) => -(M0.X[i] * this.tx[2] + M0.Y[i] * this.tx[3]) * this.tx[4]), uq = u(M0, Mq), uz = u(M0, Mz); b1 += d[0] * uq[0] + d[1] * uq[1] + d[2] * uq[2]; b2 += d[0] * uz[0] + d[1] * uz[1] + d[2] * uz[2]; } this.tx = null;
    const det = a11 * a22 - a12 * a12; this.vq = (b1 * a22 - b2 * a12) / det; this.vz = (a11 * b2 - a12 * b1) / det;
    const q0 = this.q, z0 = this.z, p0 = this.corpo(M0, L); this.q = cl(this.q + this.vq * h / W, qa, qb); if (this.q === qa || this.q === qb) this.vq = 0; this.z = cl(this.z + this.vz * h, x.z0, x.z1); let M = this.adesso();
    // il corpo della motosega non passa attraverso i rami
    const male = (M) => { const p = this.corpo(M, L); return p > p0 + 1e-6 && p > 0.004; }, q1 = this.q, z1 = this.z; let bl = !alta && male(M); if (bl) { M = this.adesso(q1, z0); if (!male(M)) { this.z = z0; this.vz = 0; this.urto = 0.4; bl = false; } else { M = this.adesso(q0, z1); if (!male(M)) { this.q = q0; this.vq = 0; this.urto = 0.4; bl = false; } } }
    if (bl) { this.q = q0; this.z = z0; const u = this.urtato; if (u && F2 * (this.urtoT + 0.04) > regge(u)) { this.stacca(u, null, 0); this.ev.push({ t: 'spezza', b: u }); } this.vq *= -0.1; this.vz *= -0.1; M = M0; this.urto = 0.4; } else if (this.urto < 0.4) this.urto = Math.max(0, this.urto - h); else this.urto = 0.399;
    for (const c of C) {
      const b = c.b, vn = Math.max(0, c.gq * this.vq + c.gz * this.vz); if (!c.sega) { this.spinta = Math.max(this.spinta, c.N0 + 900 * vn); this.tocca = { b, c, fermo: true }; continue; }
      const K = forze(b, vn, v, c.w); this.Fc += K.T; this.spinta += K.N; this.tocca = { b, c }; if (!this.tx || K.T > this.tx[4]) this.tx = [c.x - c.E.nx * b.r, c.y - c.E.ny * b.r, c.E.tx, c.E.ty, K.T];
      const n = tocca(M, this.bordo, b, x.y(b.z), {}); if (n.T && n.g < 0) { const A = taglia(b, n); b.lato = n.E.tipo; b.t = n.t; b.zt = this.zona; if (A) this.trucioli.push({ b, vol: A * SAW.kerf, d: K.d, M, x: n.x - n.E.nx * b.r * 0.5, y: n.y - n.E.ny * b.r * 0.5, tx: n.E.tx, ty: n.E.ty }); }
      // il quarto di sopra della punta morde un ramo: contraccolpo
      if (c.E.tipo === 'punta' && c.E.ny > 0.25 && c.E.nx > 0.2 && K.N > (this.auto ? 0.75 : 0.4) * x.F && v > 12) { this.morde = (this.morde || 0) + h; if (this.morde > (this.auto ? 0.12 : 0.035)) { // chi srama di mestiere sente la punta che morde e alleggerisce in tempo
        this.kv = (8 + 5 * Math.random()) * Math.min(1, b.r / 0.018); this.morde = 0; this.ev.push({ t: 'contraccolpo', b }); } } else if (c.E.tipo === 'punta') this.morde = Math.max(0, (this.morde || 0) - h);
    }
    // i rami intaccati reggono finché possono; il taglio che si chiude stringe la barra
    for (const b of L) if (b.P.length < 14 || b.om || b.fi || area(b.P) < 0.98 * b.A0) {
      const y = x.y(b.z) + Math.cos(b.th) * b.R, giu = cerniera(b, h, y), dentro = C.some((c) => c.b === b); if (dentro && b.fi) { const chiude = (b.lato === 'sotto' ? -1 : 1) * b.fi * Math.sign(b.D[0] || 1) * (this.zona === SOPRA ? 0 : -1) > 0, s = 2 * b.r - Math.sqrt(area(b.P)); if (chiude && Math.abs(b.fi) * s > SAW.kerf) { const N = Math.min(900, Math.abs(b.M) / Math.max(0.01, 0.6 * 2 * b.r)); this.Fc += 0.3 * N; b.stringe = N; } }
      if (giu || area(b.P) < 0.015 * b.A0) this.stacca(b, M, v);
    }
    this.Fc0 = this.Fc; this.M = M;
  }
  muoviZ(h, k = 1) { const v = cl((this.zt - this.z) * 9, -1.1, 1.1) * k; this.vz += (v - this.vz) * Math.min(1, h * 12); this.z = cl(this.z + this.vz * h, this.x.z0, this.x.z1); }
  // v: di quanto si scosta dal fusto a metà strada, per non strisciarci mentre si gira
  passa(a, q1) { const da = this.zona, r1 = a !== SOPRA ? 0 : this.auto ? +(this.auto.verso < 0) : +(da === VICINO || da === SOPRA && !this.rov); this.tr = { da, a, r0: this.rov, r1, q0: this.q, q1: q1 ?? (a > da ? 0 : this.arco()[a].r), v0: this.vq / this.largh(this.z), k: 0, T: 1, v: Math.abs(da - a) > 1 ? [0, 0.2, 0.12] : da === a && r1 !== this.rov ? [-0.17, 0.24, 0.05] : da + a === 3 ? r1 || this.rov ? [-0.05, 0.05, 0.02] : [-0.08, 0.06, -0.04] : this.rov ? [-0.02, 0.17, 0.08] : [-0.05, 0.1, 0.06] }; { const T = this.tr, l = this.leva(this.posa(T.da, T.q0, this.z, T.r0), this.posa(T.a, T.q1, this.z, T.r1)); T.T = Math.max(this.auto ? 0.45 : 0.36, (l + 0.08) / (this.auto ? 1 : 1.5)) * Math.sqrt(this.x.massa / 8.1); } this.vq = 0; this.M = this.adesso(); } // il tempo del passaggio va con la strada che fanno le mani

  // il ramo si stacca e cade: chi lo teneva era il fusto. M: motosega (null: spezzato), v: velocità della catena
  stacca(b, M, v) {
    if (b.via) return; b.via = b.taglio = true; this.vivi--; this.tagliati++; const x = this.x, t = Math.max(0.004, b.t ?? 0.012) + SAW.kerf / 2, y = x.y(b.z), P = [Math.sin(b.th) * b.R + b.D[0] * t, y + Math.cos(b.th) * b.R + b.D[1] * t, b.z + b.D[2] * t]; b.moncone = Math.max(0.003, t - SAW.kerf); b.base = t; // sul fusto resta quello che sta prima del solco
    // la catena, un attimo prima, trascina l'attacco nel suo verso; il ramo che reggeva il fusto scatta
    const T = M && this.tx || [0, 0, 0, 0, 0], k = Math.min(1.1, 0.9 / Math.max(0.3, b.m)) * (v > 3 ? 1 : 0), om = b.om || 0, su = b.N ? Math.min(2.2, 0.012 * b.N) : 0, D = piega(b.C || b.D, b.fi || 0), av = [0, 1, 2].map((i) => M ? (M.X[i] * T[2] + M.Y[i] * T[3]) * k : 0);
    av[1] += su; for (let i = 0; i < 3; i++) av[i] += D[i] * 0.25; if (Math.abs(b.th) < 0.6) av[0] += 0.5; // da sopra scivola giù dal lato lontano
    const w = [D[0] * -D[1] * om, (1 - D[1] * D[1]) * om, D[2] * -D[1] * om].map((q) => q * 2 * 0.277 * b.L), c = new Caduta((P[0] -= this.gx, P), D, b.L, b.r, b.m, b.lc, !b.stub, av, w); c.b = b; c.P0 = P; if (Math.abs(b.th) < 0.6 && !b.stub) c.v[1][0] += 0.9; this.ram.aggiungi(c); this.ev.push({ t: 'stacca', b, c, T: b.t ?? 0.012, n: M && Math.abs(M.Z[0] * b.D[0] + M.Z[1] * b.D[1] + M.Z[2] * b.D[2]) > 0.35 ? M.Z : b.D });
  }

  // ---------------- da solo: i sei passi. Un palco dal lato lontano a quello vicino, quello dopo tornando indietro, senza muovere i piedi; poi si va avanti con la
  // barra dall'altra parte del fusto e la catena ferma
  // rami che la barra può raggiungere: quelli di sotto aspettano che si giri il fusto
  basso(b) { return b.giu || Math.abs(b.th) > 2.1; }
  restano(sotto = false) { return this.rami.filter((b) => !b.via && !b.salta && b.z > this.x.z0 && (sotto || !this.basso(b))); }
  // quanto davanti ai ramponi lavora la barra in ogni posizione
  avanti(zona) { return [0.58, 0.5, 0.62][zona] * this.nx; }
  // scelti: quando i rami li sceglie il dito (tocco.js) si lavora solo a quelli.
  // Da solo non torna indietro apposta per i monconi secchi rimasti verso il ceppo.
  // I rami grossi (oltre 5 cm) si tagliano uno alla volta, dalla parte dove le fibre tirano, cioè dall'alto: così il taglio si apre invece di stringere la barra
  palco() { const L = this.scelti ? this.scelti.filter((b) => !b.via && !b.salta && !this.basso(b)) : this.restano().filter((b) => !b.stub || b.z < this.z + 0.2); if (!L.length) return null; const b0 = L.reduce((a, b) => b.z > a.z ? b : a); if (b0.r > 0.024) return { g: [b0], z: b0.z, volte: 0, grosso: true }; const zM = Math.max(...L.map((b) => b.z)), w = 0.4 * this.nx, g = L.filter((b) => b.z >= zM - w && b.r <= 0.024), z0 = Math.min(...g.map((b) => b.z)); return { g, z: (zM + z0) / 2, volte: 0 }; }
  // comandi del taglio da solo. Restituisce il gas voluto (0-1); null quando ha finito
  daSolo(dt) {
    this.ariaT = this.piano = 0; const A = this.auto || (this.auto = { ph: 'cerca', verso: 1, t: 0 }), DG = 180 / Math.PI; A.t += dt;
    if (A.ph === 'cerca') {
      const P = this.palco(); if (!P) { this.auto = null; this.tieni = false; this.ampia(null); return null; }
      A.P = P; A.t = 0; A.bloc = A.gas = 0; A.ph = Math.abs(this.z - (P.z + this.avanti(0))) > 0.62 ? 'cammina' : 'vai'; if (A.ph === 'cammina') A.verso = 1; this.scegli(A);
    }
    const P = A.P, k = P.grosso ? 0.8 : 1;
    if (A.ph === 'cammina') {
      // ci si sposta con la barra dall'altra parte del fusto e la catena ferma
      this.tieni = true; if (!this.tr && this.zona !== LONTANO) this.passa(LONTANO, 0.5); this.Q = 0.5; if (this.tr) { this.zt = this.z; return 0; } this.zt = P.z + this.avanti(0) + 0.3; this.ariaT = this.zt - this.z > 0.1 ? 1 : 0; if (Math.abs(this.z - this.zt) < 0.1 || A.t > 20) { A.ph = 'vai'; A.t = 0; } this.bloccata(A, dt);
      if (this.tocca && this.tocca.fermo) A.gas = 0.5; return (A.gas = (A.gas || 0) - dt) > 0 ? 1 : 0; // un ramo di sotto in mezzo: un colpo di gas
    }
    if (A.ph === 'vai') {
      // barra dalla parte da dove si comincia, appena oltre il primo ramo; poi avanti
      this.tieni = true; const q0 = A.q0; if (!this.tr && (this.zona !== A.zona || Math.abs(this.q - q0) > 0.45 || A.zona === SOPRA && this.rov !== +(A.verso < 0))) this.passa(A.zona, q0); this.Q = A.zona + q0; if (this.tr) { this.zt = this.z; return 1; }
      // un ramo tiene la barra lontana da lì: un colpo di gas, e se non basta si comincia da dov'è
      A.lega = Math.abs(this.q - q0) > 0.12 ? (A.lega || 0) + dt : 0; if (A.lega && A.lega < 0.9) { this.zt = this.z; if (this.tocca && this.tocca.fermo) A.gas = 0.4; return (A.gas = (A.gas || 0) - dt) > 0 ? 1 : 0; }
      this.zt = P.z + this.avanti(A.zona) * k; const d = Math.abs(this.z - this.zt); this.ariaT = A.verso < 0 && A.zona !== VICINO && d > 0.04 || this.zt - this.z > 0.12 || this.aria && this.zt - this.z > 0.02 ? 1 : 0; if (d < 0.02 && !this.aria) { A.ph = 'taglia'; A.t = A.fermo = 0; }
      this.bloccata(A, dt); if (d < 0.32 && !this.ariaT) this.piano = this.tocca && this.tocca.c.E.tipo === 'punta' ? 0.1 : 0.6; // vicino ai rami avanza piano: la punta non deve sbatterci
      return this.ariaT ? 0 : d < 0.3 || this.presso(0.16) ? 1 : 0;
    }
    if (A.ph === 'taglia') {
      this.tieni = !!P.grosso; const zn = this.tr ? this.tr.a : this.zona, v = A.verso; this.zt = P.z + this.avanti(zn) * k; this.spingi(0.4 * v); A.fermo = Math.abs(this.vq) < 0.02 && !this.tr ? A.fermo + dt : 0;
      const finito = P.g.every((b) => b.via), oltre = P.grosso ? zn !== A.zona : v > 0 ? zn > A.fine || zn === A.fine && this.q > (zn === VICINO ? this.arco()[2].r - 0.1 : 1.2) : zn < A.fine || zn === A.fine && this.q < 0.04;
      if (finito && !this.tr && A.t > 0.15 || oltre || A.fermo > (P.grosso ? 4 : 1.4) || A.t > (P.grosso ? 60 : 14)) {
        // rimasto qualcosa: si riprova spostandosi un po' e tornando indietro
        const resta = P.g.filter((b) => !b.via && !b.salta); for (const b of resta) this.riprova(b); const R = resta.filter((b) => !b.via && !b.salta);
        A.verso = this.tr || this.zona === SOPRA ? -v : this.zona === VICINO ? -1 : 1; A.t = 0; if (!R.length) { A.ph = 'cerca'; return 1; } P.volte++; P.g = R; P.z = R.reduce((t, b) => t + b.z, 0) / R.length + [0.05, -0.03, 0][P.volte % 3]; this.scegli(A); A.ph = 'vai';
      }
      return 1;
    }
    return 0;
  }
  // ferma contro qualcosa mentre si sposta: se è un ramo di prima lo si taglia, altrimenti si comincia da qui
  bloccata(A, dt) {
    const P = A.P; A.bloc = this.urto || Math.abs(this.vz) < 0.02 ? (A.bloc || 0) + dt : 0; if (A.bloc < 0.7 && A.t < 9) return;
    const u = this.urto && this.urtato; A.bloc = A.t = 0; if (u && (!P.g.includes(u) || P.g.length > 1)) { this.riprova(u); if (!u.via && !u.salta) { A.P = { g: [u], z: u.z, volte: 0, grosso: u.r > 0.024 }; this.scegli(A); A.ph = 'vai'; } } else { for (const b of P.g) this.riprova(b); A.ph = 'cerca'; }
  }
  // da che posizione si comincia, dove si finisce e da che punto del giro, per i rami del gruppo
  scegli(A) {
    const P = A.P, Z = P.g.map(zonaDi), DG = 180 / Math.PI; this.ampia(P.grosso ? P.g[0] : null); if (P.grosso) { this.grosso(A); A.fine = A.zona; } else { const lo = Math.min(...Z), hi = Math.max(...Z); if (A.verso < 0 && hi !== VICINO) A.verso = 1; // tornando indietro si parte solo dal lato vicino
      A.zona = A.verso > 0 ? lo : hi; A.fine = A.verso > 0 ? hi : lo; }
    const v = A.verso, R = this.x.R(P.z), T = P.g.filter((b, i) => Z[i] === A.zona).map((b) => dove(b) * DG + v * (9 + Math.asin(Math.min(0.9, b.r / R)) * DG)), t = v > 0 ? Math.max(...T) : Math.min(...T); // venendo dall'alto o da sinistra ci si avvicina con la barra alta e lungo il fusto, così la punta non urta il ramo di fronte
    A.q0 = v < 0 && A.zona !== VICINO ? this.arco()[A.zona].r : this.qDi(A.zona, t, v);
  }
  grosso(A) { const t = dove(A.P.g[0]), v = A.P.volte % 2 ? -1 : 1; A.zona = zonaDi(A.P.g[0]); A.verso = (t > 0 ? -1 : 1) * v; }
  // un tentativo in più: quasi staccato, o già spezzato e appeso per le fibre, lo si strappa; se dopo tre volte la barra non ci arriva resta per quando si gira il fusto
  riprova(b) { if (b.via) return; b.prove = (b.prove || 0) + 1; if ((b.quanto > 0.7 || b.rott) && b.prove > 1) { this.stacca(b, null, 0); this.ev.push({ t: 'spezza', b }); } else if (b.prove > 3) { if (!b.stub) b.giu = true; else { b.salta = true; if (b.quanto < 0.05) { b.via = true; this.vivi--; } } } } // moncone più corto di dove passa la barra: è già a filo
  // vuole andare avanti nel giro di d da dov'è adesso
  spingi(d) { if (this.tr) { this.Q = this.tr.a + (d > 0 ? 0.4 : 0.6); return; } this.Q = d > 0 ? this.zona + Math.max(this.q + d, this.zona === VICINO ? 0 : Math.min(this.q + d, 1.06)) : this.zona + Math.min(this.q + d, 0.97); }
  // c'è un ramo a meno di d dalla catena?
  presso(d = 0.1) { const M = this.M; for (const b of this.vicini()) if (tocca(M, this.bordo, b, this.x.y(b.z), {}).g < d) return true; return false; }
  // Il fusto è stato girato di fi verso chi taglia (giratronchi.js): i rami di sotto passano di lato e sopra
  ruota(fi) { for (const b of this.rami) { if (b.via) continue; b.th = Math.atan2(Math.sin(b.th - fi), Math.cos(b.th - fi)); this.versi(b); b.asse(); b.sezione(); b.M = null; b.salta = b.giu = false; b.prove = 0; b.fi = b.om = 0; } }
  // direzione all'attacco e della corda. Uno spezzato passando sotto il fusto pende verso terra dal lato lontano
  versi(b) { const c = Math.cos(b.th), s = Math.sin(b.th), v = (k) => { const l = Math.hypot(1, k); return [s / l, c / l, -k / l]; }; if (b.rott) { const h = Math.max(0.05, this.x.y(b.z) + c * b.R - 0.05), y = -Math.min(0.93, Math.max(0.3, h / Math.max(0.3, b.L))), o = Math.sqrt(1 - y * y), z = -0.35 * (b.slope < 0 ? -1 : 1); const l = Math.hypot(1, z); b.D = b.C = [Math.max(0.25, Math.sign(s) || 1) * o / l, y, o * z / l]; } else { b.D = v(b.s0 ?? b.slope); b.C = v(b.slope); } }

  // Rami a terra e in aria. corpi: capsule di chi taglia (coordinate del terreno: quelle del fusto meno gx, di quanto il fusto è rotolato); v: velocità della catena, null se la motosega è
  // altrove; rotola: il fusto si sta girando
  cadono(dt, corpi, v = null, rotola = false) {
    const x = this.x, R = this.ram, gx = this.gx, M = this.M, at = (a, b, c = 0) => [M.O[0] + M.X[0] * a + M.Y[0] * b + M.Z[0] * c - gx, M.O[1] + M.X[1] * a + M.Y[1] * b + M.Z[1] * c, M.O[2] + M.X[2] * a + M.Y[2] * b + M.Z[2] * c], cap = (k, p, q, r) => corpi.push({ k, a: p, u: q.map((w, i) => w - p[i]), r });
    if (v != null) { cap('barra', at(0.04, this.Y0), at(this.nx, this.Y0), SAW.barH / 2); cap('sega', at(SAW.box[0] + 0.1, 0.03), at(-0.07, 0.03), 0.085); }
    R.tocca(corpi, rotola ? (z) => z < x.z0 - 3 || z > x.z1 + 1 ? null : { x: -gx, y: x.y(z), R: x.R(z) } : null);
    const tubo = (z) => { const F = []; for (let i = -3; i < 3; i++) { const z0 = z + i * 1.1, z1 = z0 + 1.1; if (z1 < x.z0 - 3 || z0 > x.z1 + 1) continue; F.push({ x: -gx, z0, z1, y0: x.y(z0), y1: x.y(z1), r0: x.R(z0), r1: x.R(z1) }); } return F; };
    R.passo(dt, corpi, tubo, v == null ? null : { X: M.X, Y: M.Y, Z: M.Z, v, kerf: SAW.kerf }); for (const e of R.ev.splice(0)) { if (e.t !== 'sega') { this.ev.push(e); continue; } const c = e.c, B = c.base(), D = c.dir(), d = [0, 1, 2].map((i) => B[i] + D[i] * e.q - M.O[i] + (i ? 0 : gx)), p = (A) => d[0] * A[0] + d[1] * A[1] + d[2] * A[2]; this.trucioli.push({ b: c.b, vol: e.vol, d: 4e-4, M, x: p(M.X), y: p(M.Y), tx: e.tx, ty: e.ty }); }
  }
}
