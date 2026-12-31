// Taglio 3D — spaccare la legna: colpo dell'accetta, crepa che avanza, accetta incastrata, metà che si aprono e cadono. Solo numeri.
//
// Un pezzo è un prisma in piedi: sezione in pianta P (metri, attorno al midollo del tondo intero, in 0,0), alto L; ogni lato della sezione è corteccia (0) o faccia
// spaccata (numero della crepa). Il legno si apre lungo le fibre, quindi la crepa è un piano verticale che passa per il filo dell'accetta.
//
// Energia. Per aprire un metro quadrato di crepa con un cuneo servono 1.400-4.200 J (EXARC Journal 2017/4, prove con cunei di pietra e di corno; tirando le due metà
// ne bastano 502), molto più dell'energia di frattura misurata sui provini (faggio, quercia... 200-750 J/m²) perché le guance del cuneo sfregano e la crepa salta fra le fibre.
// Qui 1.700 J/m² per un legno da 376 J/m², in proporzione all'energia di frattura TL della specie (gp, physics.js). Se la crepa non è radiale il legno
// resiste di più: rapporto RL/TL misurato (Özden 2017: quercia 2,2, frassino 1,6, ciliegio 1,4, larice 1,2, pino 1,4), le altre specie stimate. Dentro un nodo le fibre
// attraversano la crepa: 40 volte tanto per ogni centimetro quadrato di nodo (stima da legno tagliato di traverso alla fibra).
// Colpo: 9,6 m/s e 92 J con accette da ~2 kg (Applied Ergonomics 2008, 8,9-10,3 m/s); l'accetta da spacco pesa di più e arriva un po' più piano.
export const G = 9.81;
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = 6.283185307;
export const MAZZA = { m: 2.9, manico: 0.85, filo: 0.062, a1: 10 * Math.PI / 180, a2: 17 * Math.PI / 180, s1: 0.042 }; // testa 2,5 kg più un terzo del manico; filo largo 6,2 cm; guance: 20° aperte i primi 4 cm, poi 34°
const RAPPORTO = [1.45, 1.6, 2.2, 1.43, 1.8, 1.58, 1.37, 1.6, 1.4, 1.2, 1.5, 1.7];
export const Q0 = 1700 / 376;

// sezione tonda di raggio r (con la forma vera se c'è), n lati
export function tondo(r, forma = null, n = 40) { return Array.from({ length: n }, (_, i) => { const a = TAU * i / n, q = r * (forma ? forma(a) : 1); return { x: q * Math.cos(a), y: q * Math.sin(a), k: 0 }; }); }
export function area(P) { let A = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) A += P[j].x * P[i].y - P[i].x * P[j].y; return A / 2; }
export function centro(P) { let A = 0, x = 0, y = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const c = P[j].x * P[i].y - P[i].x * P[j].y; A += c; x += (P[j].x + P[i].x) * c; y += (P[j].y + P[i].y) * c; } return [x / (3 * A), y / (3 * A)]; }
export function dentro(P, x, y) { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i].y > y !== P[j].y > y && x < (P[j].x - P[i].x) * (y - P[i].y) / (P[j].y - P[i].y) + P[i].x) d = !d; return d; }
// taglia la sezione con la retta per c lungo u: le due parti, ognuna col suo lato nuovo segnato col numero della crepa (id, da 1 in su). null se la retta non la attraversa
export function dividi(P, c, u, id = 1) {
  const n = [-u[1], u[0]], s = P.map((p) => (p.x - c[0]) * n[0] + (p.y - c[1]) * n[1]), A = [], B = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], a = s[i], b = s[(i + 1) % P.length]; (a >= 0 ? A : B).push({ ...p }); // il lato i va da p a q ed è del tipo p.k
    if (a >= 0 !== b >= 0) { const t = a / (a - b), x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t; if (a >= 0) { A.push({ x, y, k: id }); B.push({ x, y, k: p.k }); } else { B.push({ x, y, k: id }); A.push({ x, y, k: p.k }); } }
  }
  return A.length > 2 && B.length > 2 && Math.abs(area(A)) > 1e-5 && Math.abs(area(B)) > 1e-5 ? [A, B] : null;
}
// tratto della retta dentro la sezione: [t0, t1] lungo u da c
export function corda(P, c, u) {
  const n = [-u[1], u[0]]; let a = 1e9, b = -1e9; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], s = (p.x - c[0]) * n[0] + (p.y - c[1]) * n[1], w = (q.x - c[0]) * n[0] + (q.y - c[1]) * n[1]; if (s > 0 === w > 0) continue; const k = s / (s - w), t = (p.x + (q.x - p.x) * k - c[0]) * u[0] + (p.y + (q.y - p.y) * k - c[1]) * u[1]; a = Math.min(a, t); b = Math.max(b, t); }
  return b > a ? [a, b] : null;
}

export class Pezzo {
  // sp: specie (physics.js), kind; P: sezione; L: altezza; nodi: [{ th, z, r, l }] angolo, quota, raggio, fin dove arriva dal midollo
  constructor(sp, kind, P, L, nodi = []) { Object.assign(this, { sp, kind, P, L, nodi, crepe: [], colpi: 0 }); this.A = Math.abs(area(P)); this.m = this.A * L * sp.rho; this.c = centro(P); }
  // Energia (J) per aprire tutto il piano che passa per c lungo u, e quanta ne prendono i nodi
  costo(c, u) {
    const K = corda(this.P, c, u); if (!K) return null; const g = Q0 * this.sp.gp, R = RAPPORTO[this.kind] || 1.5, n = 24, dt = (K[1] - K[0]) / n; let S = 0;
    for (let i = 0; i < n; i++) { const t = K[0] + (i + 0.5) * dt, x = c[0] + u[0] * t, y = c[1] + u[1] * t, l = Math.hypot(x, y), co = l > 0.012 ? (x * u[0] + y * u[1]) / l : 1; S += (co * co + R * (1 - co * co)) * dt; }
    let N = 0; for (const k of this.nodi) {
      // il nodo è un ramo che parte dal midollo: dove la crepa lo attraversa
      const d = [Math.cos(k.th), Math.sin(k.th)], den = d[0] * u[1] - d[1] * u[0]; if (Math.abs(den) > 0.12) { const t = (c[0] * u[1] - c[1] * u[0]) / den; if (t > 0.01 && t < k.l && dentro(this.P, d[0] * t, d[1] * t)) { const rr = k.r * cl(t / Math.max(k.l, 0.02), 0.25, 1); N += Math.min(Math.PI * rr * rr / Math.abs(den), 2 * rr * k.l); } }
      else { const dist = Math.abs(c[0] * d[1] - c[1] * d[0]); if (dist < k.r) N += 1.4 * k.r * k.l * Math.sqrt(1 - (dist / k.r) ** 2); } // la crepa corre dentro il ramo
    }
    const chiaro = g * S * this.L, nodi = 40 * g * Math.min(N, 0.25 * S * this.L); return { E: chiaro + nodi, chiaro, nodi, corda: K, w: K[1] - K[0], area: S * this.L };
  }
  // Colpo: c punto dove batte il filo, a angolo del filo (rad), v velocità della testa (m/s), E energia se già nota. Che cosa succede
  // id: numero da dare alla crepa, se ne comincia una nuova
  colpo(c, a, v, id = 1, m = MAZZA.m) {
    let u = [Math.cos(a), Math.sin(a)]; const E0 = 0.5 * m * v * v; this.colpi++;
    // il filo cade fuori, o proprio sul bordo: scivola via
    const h = MAZZA.filo / 2, sotto = [-1, -0.5, 0, 0.5, 1].filter((q) => dentro(this.P, c[0] + u[0] * h * q, c[1] + u[1] * h * q)).length; if (sotto < 2) return { esito: sotto ? 'scivola' : 'fuori', E: E0 };
    // sulla stessa riga di prima (entro 2,5 cm e 14°) la crepa continua; se no ne comincia un'altra
    let q = null, bd = 1; for (const k of this.crepe) { const da = Math.abs(Math.asin(cl(u[0] * k.u[1] - u[1] * k.u[0], -1, 1))), d = Math.abs((c[0] - k.c[0]) * -k.u[1] + (c[1] - k.c[1]) * k.u[0]), s = Math.max(d / 0.025, da / 0.25); if (s < bd) { bd = s; q = k; } }
    if (q) q.e += E0 * (1 - 0.35 * bd); else { const k = this.costo(c, u); if (!k) return { esito: 'fuori', E: E0 }; q = { id, c: [...c], u, ...k, need: k.E, e: E0 }; this.crepe.push(q); }
    const f = q.e / q.need; q.f = Math.min(1, f);
    if (f >= 1) { const D = dividi(this.P, q.c, q.u, q.id); if (D) { const extra = Math.min(E0, q.e - q.need), K = D.map((P, i) => { const p = new Pezzo(this.sp, this.kind, P, this.L, this.nodi.filter((k) => i === 0 === ((Math.cos(k.th) * k.l * 0.6 - q.c[0]) * -q.u[1] + (Math.sin(k.th) * k.l * 0.6 - q.c[1]) * q.u[0] >= 0))); return p; }); return { esito: 'spaccato', E: E0, extra, crepa: q, pezzi: K, n: [-q.u[1], q.u[0]] }; } }
    // non si apre del tutto: quanto entra la testa, e con che forza le due metà la stringono
    q.s = cl(0.012 + 0.062 * Math.sqrt(q.f), 0.01, 0.075); q.x = this.L * Math.pow(q.f, 0.8); q.apre = 2 * q.s * Math.tan(q.s < MAZZA.s1 ? MAZZA.a1 : MAZZA.a2) * 0.55;
    const R = q.w / 2, I = 0.11 * R ** 4, N = 0.55 * Math.sqrt(q.need / q.area * q.w * this.sp.E * I) / (q.x + 0.35 * R), mu = 0.34, al = q.s < MAZZA.s1 ? MAZZA.a1 : MAZZA.a2, F = 2 * N * (mu * Math.cos(al) - Math.sin(al)); q.stretta = Math.max(0, F);
    // si libera da sola se le guance larghe sono già nel legno; se no va tirata via facendo leva col manico (200 N in fondo al manico valgono ~2,4 kN sulla testa)
    return { esito: q.stretta > 350 ? 'incastrata' : 'crepa', E: E0, crepa: q, tira: q.stretta, leve: Math.max(1, Math.min(3, Math.round(q.stretta / 2400))) };
  }
}

// ---------------------------------------------------------------- pezzi che cadono: prismi convessi contro ceppo (cilindro), terreno e altri pezzi
// Impulsi ripetuti con attrito, 480 volte al secondo. Conti scritti per esteso, senza creare vettori: sul telefono i mucchi hanno decine di contatti
export const qr = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
export const qi = (q, v) => qr([-q[0], -q[1], -q[2], q[3]], v);
export class Corpo {
  // p: Pezzo; o: [x, y, z] dove sta il midollo alla base (mondo, y in su), giro: rotazione in pianta (da x verso z). La sezione (x, y) va su (x, z) del mondo
  constructor(p, o = [0, 0, 0], giro = 0) {
    this.p = p; const [cx, cy] = p.c; this.cm = [cx, p.L / 2, cy]; this.m = p.m; this.v = new Float64Array(3); this.w = new Float64Array(3); this.x = new Float64Array(3); this.q = new Float64Array(4); this.M = new Float64Array(9); this.fermo = false; this.quiete = 0;
    // inerzia del prisma rispetto al baricentro: J = [xx, yy, zz, xz] dell'inversa
    let Ixx = 0, Izz = 0, Ixz = 0, A = 0; const P = p.P; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = [P[j].x - cx, P[j].y - cy], b = [P[i].x - cx, P[i].y - cy], c = a[0] * b[1] - b[0] * a[1]; A += c / 2; Izz += c * (a[0] * a[0] + a[0] * b[0] + b[0] * b[0]) / 12; Ixx += c * (a[1] * a[1] + a[1] * b[1] + b[1] * b[1]) / 12; Ixz += c * (a[0] * b[1] + 2 * a[0] * a[1] + 2 * b[0] * b[1] + b[0] * a[1]) / 24; }
    const s = Math.sign(A), d = this.m / Math.abs(A); Ixx *= s * d; Izz *= s * d; Ixz *= s * d; const h = this.m * p.L * p.L / 12, I = [Ixx + h, Ixx + Izz, Izz + h], D = I[0] * I[2] - Ixz * Ixz; this.J = [I[2] / D, 1 / I[1], I[0] / D, Ixz / D];
    // punti di contatto: gli spigoli (gli archi di corteccia a passi di ~5 cm bastano), a quattro altezze; facce con la normale in fuori
    const pt = []; P.forEach((q, i) => { const a = P[(i + P.length - 1) % P.length], v = q.k || a.k; if (v || i % 2 === 0) for (const y of v ? [0, p.L / 3, 2 * p.L / 3, p.L] : [0, p.L / 2, p.L]) pt.push(q.x - cx, y - p.L / 2, q.y - cy); }); this.pt = Float64Array.from(pt); this.pw = new Float64Array(pt.length);
    const F = []; P.forEach((q, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b.x - q.x, b.y - q.y) || 1, nx = s * (b.y - q.y) / l, nz = -s * (b.x - q.x) / l; F.push(nx, nz, nx * (q.x - cx) + nz * (q.y - cy)); }); this.fc = Float64Array.from(F); // i lati; sopra e sotto a parte
    let R = 0; for (let i = 0; i < pt.length; i += 3) R = Math.max(R, Math.hypot(pt[i], pt[i + 1], pt[i + 2])); this.R = R; this.metti(o, giro);
  }
  metti(o, giro) { this.q.set([0, Math.sin(-giro / 2), 0, Math.cos(giro / 2)]); const r = qr(this.q, this.cm); this.x.set([o[0] + r[0], o[1] + r[1], o[2] + r[2]]); this.v.fill(0); this.w.fill(0); this.gira(); }
  gira() { const [x, y, z, w] = this.q, M = this.M; M[0] = 1 - 2 * (y * y + z * z); M[1] = 2 * (x * y - z * w); M[2] = 2 * (x * z + y * w); M[3] = 2 * (x * y + z * w); M[4] = 1 - 2 * (x * x + z * z); M[5] = 2 * (y * z - x * w); M[6] = 2 * (x * z - y * w); M[7] = 2 * (y * z + x * w); M[8] = 1 - 2 * (x * x + y * y); this.vecchi = true; }
  // punti di contatto nel mondo
  punti() { if (this.vecchi) { const P = this.pt, W = this.pw, M = this.M, X = this.x; for (let i = 0; i < P.length; i += 3) { const a = P[i], b = P[i + 1], c = P[i + 2]; W[i] = X[0] + M[0] * a + M[1] * b + M[2] * c; W[i + 1] = X[1] + M[3] * a + M[4] * b + M[5] * c; W[i + 2] = X[2] + M[6] * a + M[7] * b + M[8] * c; } this.vecchi = false; } return this.pw; }
  // punto del pezzo (in pianta x, altezza, in pianta y) nel mondo
  punto(x, h, y) { const r = qr(this.q, [x - this.cm[0], h - this.cm[1], y - this.cm[2]]); return [this.x[0] + r[0], this.x[1] + r[1], this.x[2] + r[2]]; }
  asse() { return [this.M[1], this.M[4], this.M[7]]; } // verso dell'asse (dal basso in alto) nel mondo
  invI(a, b, c, o, k) { const M = this.M, J = this.J, x = M[0] * a + M[3] * b + M[6] * c, y = (M[1] * a + M[4] * b + M[7] * c) * J[1], z = M[2] * a + M[5] * b + M[8] * c, p = J[0] * x + J[3] * z, r = J[3] * x + J[2] * z; o[k] = M[0] * p + M[1] * y + M[2] * r; o[k + 1] = M[3] * p + M[4] * y + M[5] * r; o[k + 2] = M[6] * p + M[7] * y + M[8] * r; }
  // colpo (N s) in un punto del mondo
  impulso(P, dove) { const rx = dove[0] - this.x[0], ry = dove[1] - this.x[1], rz = dove[2] - this.x[2], o = [0, 0, 0]; this.invI(ry * P[2] - rz * P[1], rz * P[0] - rx * P[2], rx * P[1] - ry * P[0], o, 0); for (let i = 0; i < 3; i++) { this.v[i] += P[i] / this.m; this.w[i] += o[i]; } this.sveglia(); }
  sveglia() { this.fermo = false; this.quiete = 0; }
  // un punto del mondo sta dentro? In o: normale in fuori (mondo) e quanto è dentro. meno: quanto si restringe il pezzo
  dentro(wx, wy, wz, o) {
    const X = this.x, M = this.M, dx = wx - X[0], dy = wy - X[1], dz = wz - X[2], y = M[1] * dx + M[4] * dy + M[7] * dz, h = this.p.L / 2 - Math.abs(y); if (h <= 0) return false; const x = M[0] * dx + M[3] * dy + M[6] * dz, z = M[2] * dx + M[5] * dy + M[8] * dz, F = this.fc; let d = h, nx = 0, ny = y > 0 ? 1 : -1, nz = 0;
    for (let i = 0; i < F.length; i += 3) { const e = F[i + 2] - F[i] * x - F[i + 1] * z; if (e <= 0) return false; if (e < d) { d = e; nx = F[i]; ny = 0; nz = F[i + 1]; } }
    o[0] = M[0] * nx + M[1] * ny + M[2] * nz; o[1] = M[3] * nx + M[4] * ny + M[5] * nz; o[2] = M[6] * nx + M[7] * ny + M[8] * nz; o[3] = d; return true;
  }
  sposta(h) { const x = this.x, v = this.v, q = this.q; x[0] += v[0] * h; x[1] += v[1] * h; x[2] += v[2] * h; const a = q[0], b = q[1], c = q[2], w = q[3], p = this.w[0], r = this.w[1], s = this.w[2], e = h / 2, A = a + e * (p * w + r * c - s * b), B = b + e * (r * w + s * a - p * c), C = c + e * (s * w + p * b - r * a), D = w - e * (p * a + r * b + s * c), l = Math.sqrt(A * A + B * B + C * C + D * D); q[0] = A / l; q[1] = B / l; q[2] = C / l; q[3] = D / l; this.gira(); }
}
// Tutti i pezzi insieme. appoggi fissi (il ceppo): { x, z, r, h }. Chi è fermo non si muove finché non lo urta qualcosa di abbastanza forte
const HZ = 480, OO = new Float64Array(4);
class Contatto { constructor() { this.D = [new Float64Array(16), new Float64Array(16), new Float64Array(16)]; this.r = new Float64Array(6); } } // D: tre direzioni { verso, r×d di A, sua I⁻¹, r×d di B, sua I⁻¹, 1/massa }
export class Mondo {
  constructor(appoggi = []) { this.appoggi = appoggi; this.corpi = []; this.botte = []; this.C = []; this.n = 0; }
  // nuovo contatto: normale n che spinge A; d: quanto è dentro; B null: terreno o ceppo
  nuovo(A, B, wx, wy, wz, nx, ny, nz, d, mu, e, dove) { const c = this.C[this.n] || (this.C[this.n] = new Contatto()); this.n++; c.A = A; c.B = B; c.d = d; c.mu = mu; c.e = e; c.dove = dove; const r = c.r; r[0] = wx - A.x[0]; r[1] = wy - A.x[1]; r[2] = wz - A.x[2]; if (B) { r[3] = wx - B.x[0]; r[4] = wy - B.x[1]; r[5] = wz - B.x[2]; } const D = c.D[0]; D[0] = nx; D[1] = ny; D[2] = nz; }
  direzione(c, k, x, y, z) { const D = c.D[k], r = c.r, A = c.A; D[0] = x; D[1] = y; D[2] = z; D[3] = r[1] * z - r[2] * y; D[4] = r[2] * x - r[0] * z; D[5] = r[0] * y - r[1] * x; A.invI(D[3], D[4], D[5], D, 6); let m = 1 / A.m + D[3] * D[6] + D[4] * D[7] + D[5] * D[8]; if (c.mob) { const B = c.B; D[9] = r[4] * z - r[5] * y; D[10] = r[5] * x - r[3] * z; D[11] = r[3] * y - r[4] * x; B.invI(D[9], D[10], D[11], D, 12); m += 1 / B.m + D[9] * D[12] + D[10] * D[13] + D[11] * D[14]; } D[15] = 1 / m; }
  vel(c, k) { const D = c.D[k], v = c.A.v, w = c.A.w; let u = v[0] * D[0] + v[1] * D[1] + v[2] * D[2] + w[0] * D[3] + w[1] * D[4] + w[2] * D[5]; if (c.mob) { const a = c.B.v, b = c.B.w; u -= a[0] * D[0] + a[1] * D[1] + a[2] * D[2] + b[0] * D[9] + b[1] * D[10] + b[2] * D[11]; } return u; }
  dai(c, k, j) { const D = c.D[k], A = c.A, a = j / A.m, v = A.v, w = A.w; v[0] += a * D[0]; v[1] += a * D[1]; v[2] += a * D[2]; w[0] += j * D[6]; w[1] += j * D[7]; w[2] += j * D[8]; if (c.mob) { const B = c.B, b = j / B.m, p = B.v, q = B.w; p[0] -= b * D[0]; p[1] -= b * D[1]; p[2] -= b * D[2]; q[0] -= j * D[12]; q[1] -= j * D[13]; q[2] -= j * D[14]; } }
  // fa passare dt; in botte gli urti sentiti: { v, m, dove: 0 terra, 1 ceppo, 2 legno, x }. Vero se qualcosa si muove ancora
  passo(dt) {
    const vivi = this.corpi.filter((c) => !c.fermo && !c.tenuto); this.botte.length = 0; if (!vivi.length) return false; const n = Math.max(1, Math.ceil(dt * HZ - 0.05)), h = dt / n;
    for (let s = 0; s < n; s++) {
      this.n = 0; for (const c of vivi) if (!c.fermo) c.v[1] -= G * h;
      for (let ai = 0; ai < vivi.length; ai++) {
        const A = vivi[ai]; if (A.fermo) continue; const W = A.punti();
        if (A.x[1] < A.R) for (let i = 0; i < W.length; i += 3) if (W[i + 1] < 0) this.nuovo(A, null, W[i], W[i + 1], W[i + 2], 0, 1, 0, -W[i + 1], 0.62, 0.10, 0);
        for (const c of this.appoggi) {
          const dx0 = A.x[0] - c.x, dz0 = A.x[2] - c.z; if (dx0 * dx0 + dz0 * dz0 > (c.r + A.R) ** 2 || A.x[1] > c.h + A.R) continue;
          for (let i = 0; i < W.length; i += 3) { const Y = W[i + 1]; if (Y >= c.h || Y <= 0) continue; const dx = W[i] - c.x, dz = W[i + 2] - c.z, l2 = dx * dx + dz * dz; if (l2 >= c.r * c.r) continue; const l = Math.sqrt(l2) || 1e-6, su = c.h - Y, fuori = c.r - l; if (su < fuori || su < 0.03) this.nuovo(A, null, W[i], Y, W[i + 2], 0, 1, 0, su, 0.45, 0.13, 1); else this.nuovo(A, null, W[i], Y, W[i + 2], dx / l, 0, dz / l, fuori, 0.4, 0.1, 1); }
          // l'orlo del ceppo contro le facce del pezzo che si ribalta
          for (let i = 0; i < 28; i++) { const a = TAU * i / 28, x = c.x + c.r * Math.cos(a), z = c.z + c.r * Math.sin(a); if (A.dentro(x, c.h, z, OO) && OO[3] < 0.05) this.nuovo(A, null, x, c.h, z, -OO[0], -OO[1], -OO[2], OO[3], 0.45, 0.1, 1); }
        }
        for (const B of this.corpi) {
          if (B === A || B.tenuto || !B.fermo && vivi.indexOf(B) < ai) continue; const dx = B.x[0] - A.x[0], dy = B.x[1] - A.x[1], dz = B.x[2] - A.x[2]; if (dx * dx + dy * dy + dz * dz > (A.R + B.R) ** 2) continue;
          for (let i = 0; i < W.length; i += 3) if (B.dentro(W[i], W[i + 1], W[i + 2], OO) && OO[3] < 0.06) this.nuovo(A, B, W[i], W[i + 1], W[i + 2], OO[0], OO[1], OO[2], OO[3], 0.42, 0.08, 2);
          const Q = B.punti(); for (let i = 0; i < Q.length; i += 3) if (A.dentro(Q[i], Q[i + 1], Q[i + 2], OO) && OO[3] < 0.06) this.nuovo(A, B, Q[i], Q[i + 1], Q[i + 2], -OO[0], -OO[1], -OO[2], OO[3], 0.42, 0.08, 2);
        }
      }
      const C = this.C, N = this.n;
      // prima si decide chi si sveglia, poi si calcolano le masse: se no un pezzo svegliato a metà del conto prende una spinta fatta per un muro
      for (let i = 0; i < N; i++) { const c = C[i]; if (!c.B || !c.B.fermo) continue; const r = c.r, D = c.D[0], v = c.A.v, w = c.A.w, u = (v[0] + w[1] * r[2] - w[2] * r[1]) * D[0] + (v[1] + w[2] * r[0] - w[0] * r[2]) * D[1] + (v[2] + w[0] * r[1] - w[1] * r[0]) * D[2]; if (u < -0.9 && c.A.m * -u > 0.35 * c.B.m) { c.B.sveglia(); if (!vivi.includes(c.B)) vivi.push(c.B); } }
      for (let i = 0; i < N; i++) {
        const c = C[i], D = c.D[0], x = D[0], y = D[1], z = D[2]; c.mob = !!c.B && !c.B.fermo; this.direzione(c, 0, x, y, z); const vn = this.vel(c, 0); c.b = (vn < -0.25 ? -c.e * vn : 0) + Math.min(0.6, 22 * Math.max(0, c.d - 0.0015)); c.j = c.j1 = c.j2 = 0;
        // due direzioni nel piano di contatto
        const q = Math.abs(y) < 0.8 ? 1 : 0, ax = q ? 0 : 1, ay = q; let tx = y * 0 - z * ay, ty = z * ax - x * 0, tz = x * ay - y * ax; const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= l; ty /= l; tz /= l; this.direzione(c, 1, tx, ty, tz); this.direzione(c, 2, y * tz - z * ty, z * tx - x * tz, x * ty - y * tx);
        if (-vn > 0.35) this.senti(-vn, c.A.m, c.dove, c.A.x[0] + c.r[0], c.A.x[1] + c.r[1], c.A.x[2] + c.r[2]);
      }
      for (let it = 0; it < 9; it++) for (let i = 0; i < N; i++) {
        const c = C[i], j = Math.max(0, c.j + (c.b - this.vel(c, 0)) * c.D[0][15]); if (j !== c.j) { this.dai(c, 0, j - c.j); c.j = j; }
        const m = c.mu * j; let a = c.j1 - this.vel(c, 1) * c.D[1][15]; a = a > m ? m : a < -m ? -m : a; if (a !== c.j1) { this.dai(c, 1, a - c.j1); c.j1 = a; } let b = c.j2 - this.vel(c, 2) * c.D[2][15]; b = b > m ? m : b < -m ? -m : b; if (b !== c.j2) { this.dai(c, 2, b - c.j2); c.j2 = b; }
      }
      for (const A of vivi) A.tocca = 0; for (let i = 0; i < N; i++) { const c = C[i], t = c.dove ? 1 : 2; if (c.A.tocca < t) c.A.tocca = t; if (c.B && c.B.tocca < t) c.B.tocca = t; }
      for (const A of vivi) {
        if (A.fermo) continue; const v = A.v, w = A.w; if (A.tocca) { const k = Math.exp(-h * (A.tocca > 1 ? 3.5 : 1.4)); w[0] *= k; w[1] *= k; w[2] *= k; } // il terreno smorza il rotolamento
        const l = Math.hypot(v[0], v[1], v[2]), g = Math.hypot(w[0], w[1], w[2]); if (!Number.isFinite(l + g)) { v.fill(0); w.fill(0); A.fermo = true; continue; } if (l > 9) for (let i = 0; i < 3; i++) v[i] *= 9 / l; if (g > 30) for (let i = 0; i < 3; i++) w[i] *= 30 / g;
        A.sposta(h); A.quiete = A.tocca && l + 0.15 * g < 0.07 ? A.quiete + h : 0; if (A.quiete > 0.25) { A.fermo = true; v.fill(0); w.fill(0); }
      }
    }
    return true;
  }
  senti(v, m, dove, x, y, z) { const o = this.botte.find((q) => q.dove === dove && Math.hypot(q.x[0] - x, q.x[1] - y, q.x[2] - z) < 0.3); if (!o) this.botte.push({ v, m, dove, x: [x, y, z] }); else if (v * m > o.v * o.m) { o.v = v; o.m = m; o.x = [x, y, z]; } }
}
// Le due metà partono: la testa dell'accetta le allarga in alto. n: verso della prima in pianta; giro: rotazione del pezzo; extra: energia avanzata (J); h: quota del colpo
export function apri(A, B, n, giro, extra, h) {
  const c = Math.cos(giro), s = Math.sin(giro), N = [n[0] * c - n[1] * s, 0, n[0] * s + n[1] * c], M = A.m * B.m / (A.m + B.m), E = 2.5 + 0.3 * extra, v = Math.sqrt(2 * E / M), J = 0.72 * M * v; // v: velocità con cui si allontanerebbero senza ribaltarsi
  for (const [b, k] of [[A, 1], [B, -1]]) b.impulso([k * J * N[0], 0, k * J * N[2]], [b.x[0], h - 0.055, b.x[2]]);
}
