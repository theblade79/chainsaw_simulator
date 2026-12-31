// Rami della pianta a terra: quanto sono grossi e pesanti, come la catena li taglia, come si piegano e si strappano. Solo numeri, niente disegno. Da quando cadono: ramaglia.js
//
// Assi del fusto coricato: x di traverso (verso il lato lontano da chi taglia), y in alto, z lungo il fusto: la cima è verso -z. Un ramo esce dal fusto alla
// quota z e ad angolo th dalla verticale (0 in alto, positivo verso il lato lontano), nella direzione D.
//
// Grossezza (abete): diametro medio alla base secondo la distanza dalla cima, equazione di Loubère e altri 2004 (98 abeti rossi della Lorena): cresce in fretta
// nei primi 3 metri e poi resta uguale, ~2,8 cm in una pianta da 30 cm e ~3,2 in una da 40. Nello stesso palco i rami variano (scarto 0,32 sul logaritmo).
// Peso: legno del ramo più rametti e aghi, in proporzione alla sezione (Foliage and Branch Biomass Estimation, Silva Fennica 520: 0,093 kg secchi per cm²
// nell'abete, 0,185 nel faggio); acqua e parte di sezione che porta foglie sono stime.
import { cutLaw, SAW } from './physics.js';
export const G = 9.81;
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export const conifera = (kind) => kind === 0 || kind === 3 || kind === 9;
// Quanto il legno dei rami è più duro da segare di quello del fusto. La forza di taglio cresce in proporzione alla densità (pino silvestre: Chuchala e altri 2014), quindi
// è il rapporto fra le densità misurate. Abete: 576 kg/m³ in media lungo il ramo contro 430 del fusto (Gryc e altri 2011, dieci boschi cechi), ma vicino al fusto, dove passa la
// barra, 800-880 contro 400 (secco; Wood Science and Technology 2024): circa 1,9 volte. Pino: rami 400-579 contro 308-418 (Norvegia), all'attacco circa 1,4. Faggio 1,20 e
// acero 1,13 (Gurau e altri 2008); le altre latifoglie stanno in mezzo. Larice: stima, fra abete e pino. Da un ramo all'altro cambia del 15%
export const DURO = (kind) => kind === 0 ? 1.9 : kind === 3 ? 1.4 : kind === 9 ? 1.5 : kind === 1 ? 1.2 : kind === 10 ? 1.13 : 1.17;

// numeri a caso ripetibili, separati da quelli che danno la forma della pianta: così la forma non cambia
export function dado(seme) { let a = (seme * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (r) => { const u = Math.max(1e-6, r()), v = r(); return cl(Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v), -1.7, 1.7); };

// Raggio alla base (m) di ogni ramo. o: pianta { kind, r, H }, rami: [h, ph, slope, L, raggio del fusto lì]
export function raggiRami(o, rami, seme) {
  const R = dado(seme + 77), dbh = 200 * o.r, H = o.H, out = new Float32Array(rami.length), p = 0.0249 * H - 0.755 * H / dbh + 1.03, a = 1.18 * Math.exp(0.0113 * dbh);
  rami.forEach(([h, , , L, rr], i) => {
    if (conifera(o.kind)) out[i] = Math.min(0.42 * rr, 0.005 * Math.exp(p - a * Math.exp(-0.812 * (H - h)) + 0.3 * gauss(R)) * (o.kind === 3 ? 1.35 : o.kind === 9 ? 1.15 : 1));
    // latifoglie: rami grossi, da un quarto a poco più di metà del fusto in quel punto (stima)
    else out[i] = cl(rr * (0.24 + 0.3 * R()) * (0.75 + 0.25 * Math.min(1, L / 2)), 0.006, 0.075);
  });
  return out;
}
// Forma dell'abete vista di fianco: il ramo esce un po' in su, si abbassa col peso e la punta risale (più dritto e più in su verso la cima). f: 1 alla base della chioma,
// 0 in cima. pendenza(): salita della corda per metro in fuori. curva(): [s0, a, b], quota = L (s0 t + a t² + b t³) alla frazione t
export const pendenza = (kind, slope, f) => kind === 0 ? -0.15 - 0.2 * f + 0.25 * (1 - f) + 0.45 * Math.pow(1 - f, 1.5) : slope;
export function curva(kind, slope, f) { if (kind !== 0) return [slope, 0, 0]; const s0 = 0.18 + 0.5 * (1 - f), t1 = 0.15 + 0.45 * (1 - f), b = t1 + s0 - 2 * slope; return [s0, slope - s0 - b, b]; }
// massa (kg) di un ramo lungo L con raggio r alla base
export function massa(kind, r, L) {
  const A = Math.PI * r * r * 1e4, k = conifera(kind); if (L < 0.2) return Math.PI * r * r * L * 600;
  return (k ? 950 : 1000) * L * Math.PI / 3 * r * r * (1 + 0.25 + 0.0625) + (k ? 0.093 * 2.1 * 0.6 : (0.015 * 2.5 + 0.17 * 1.8) * 0.7) * A;
}

export class Ramo {
  // q: { i, z, th, slope (verso la cima, per metro in fuori), s0 (la stessa all'attacco), L, r (raggio alla base), R (raggio del fusto), stub }
  constructor(q, sp, kind) {
    Object.assign(this, q); this.sp = sp; this.kind = kind; this.duro = DURO(kind) * (1 + 0.15 * gauss(dado(this.i * 7 + kind * 131 + (this.stub ? 5003 : 11)))); this.m = massa(kind, this.r, this.L); this.lc = (conifera(kind) ? 0.42 : 0.45) * this.L;
    const v = (k) => { const l = Math.hypot(1, k); return [Math.sin(this.th) / l, Math.cos(this.th) / l, -k / l]; }; this.D = v(this.s0 ?? this.slope); this.C = v(this.slope); this.via = false; this.taglio = 0; this.fi = this.om = 0; this.forza = 0; this.sezione(); this.asse();
  }
  // due assi della sezione: E1 lungo il fusto, E2 attorno
  asse() { const D = this.D, k = D[2], e = [D[0] * k, D[1] * k, k * k - 1], l = Math.hypot(...e); this.E1 = e.map((v) => v / l); const E = this.E1; this.E2 = [D[1] * E[2] - D[2] * E[1], D[2] * E[0] - D[0] * E[2], D[0] * E[1] - D[1] * E[0]]; }
  // sezione ancora da tagliare: poligono in (E1, E2). Alla base il ramo si allarga un po' (colletto)
  sezione() { const n = 14, r = this.r * 1.1; this.P = Array.from({ length: n }, (_, i) => [r * Math.cos(6.283185 * i / n), r * Math.sin(6.283185 * i / n)]); this.A0 = area(this.P); }
  get quanto() { return 1 - area(this.P) / this.A0; }
  // peso proprio: momento alla base (N m) e da che parte sta il lato teso, nella sezione. h: quota da terra dell'attacco
  carico(h) {
    const D = this.C, orr = Math.sqrt(Math.max(0, 1 - D[1] * D[1])), M = this.m * G * this.lc * orr; let N = 0;
    // la punta arriva a terra? Il ramo è piegato in su dal terreno e sorregge il fusto: il lato teso è quello sotto
    if (!this.stub && D[1] < -0.05) { const t = (h - 0.06) / -D[1]; if (t < 0.92 * this.L) { const I = 0.4 * Math.PI * this.r ** 4 / 4, d = Math.min(0.5 * t, (this.L - t) * -D[1]), k = 3 * this.sp.E * I / t ** 3, W = Math.PI * this.r ** 3 / 4; N = Math.min(k * d, 0.75 * this.sp.mor * W / t / Math.max(0.25, orr)); this.tg = t; } }
    const Mt = N * (this.tg || 0) * orr; this.N = N; return Mt - M; // positivo: spinto in su
  }
}
export const area = (P) => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return Math.abs(a) / 2; };
// modulo di resistenza plastico della sezione che resta, piegata attorno a un asse (ux, uy) della sezione
function resiste(P, ux, uy) { if (P.length < 3) return 0; let lo = 1e9, hi = -1e9; for (const [x, y] of P) { const d = -uy * x + ux * y; lo = Math.min(lo, d); hi = Math.max(hi, d); } return area(P) * (hi - lo) / 4.7; }

// momento (N m) che spezza quello che resta della sezione, piegata dalla parte più debole. Il legno secco è fragile: niente riserva plastica
export const regge = (b) => (b.stub ? 0.55 : 0.8) * b.sp.mor * Math.min(resiste(b.P, 1, 0), resiste(b.P, 0, 1));

// taglia il poligono con la retta n·p >= c: resta la parte dalla parte di n
export function ritaglia(P, nx, ny, c) {
  const o = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = nx * P[j][0] + ny * P[j][1] - c, b = nx * P[i][0] + ny * P[i][1] - c; if (a * b < 0) { const t = a / (a - b); o.push([P[j][0] + (P[i][0] - P[j][0]) * t, P[j][1] + (P[i][1] - P[j][1]) * t]); } if (b >= 0) o.push(P[i]); } return o;
}
// larghezza del poligono alla distanza e dal suo punto più basso lungo n
function corda(P, nx, ny, c) { let lo = 1e9, hi = -1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = nx * P[j][0] + ny * P[j][1] - c, b = nx * P[i][0] + ny * P[i][1] - c; if (a * b < 0) { const t = a / (a - b), u = -ny * (P[j][0] + (P[i][0] - P[j][0]) * t) + nx * (P[j][1] + (P[i][1] - P[j][1]) * t); lo = Math.min(lo, u); hi = Math.max(hi, u); } } return hi > lo ? hi - lo : 0; }

// Barra contro un ramo. M: { O, X, Y, Z } posizione della motosega (O ramponi, X lungo la barra, Y in su, Z verso il lato frizione), nel sistema del fusto.
// bordo: contorno della catena nel piano della barra, convesso, in senso orario partendo dal corpo lungo il lato di sopra: [x, y].
// yA: quota dell'asse del fusto. Restituisce { g distanza (m, negativa se compenetrati), n normale verso il ramo, k lato, x lungo la barra, t distanza del taglio dal fusto }
const at = (b, yA) => [Math.sin(b.th) * b.R, yA + Math.cos(b.th) * b.R, b.z];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function tocca(M, bordo, b, yA, out = {}) {
  const D = b.D, zd = dot(M.Z, D); out.g = 9; if (Math.abs(zd) < 0.42) return out; // troppo di sbieco
  const B = at(b, yA), t = (dot(M.Z, M.O) - dot(M.Z, B)) / zd; out.t = t; if (t < -0.03 || t > Math.min(0.5, b.L)) return out;
  const P = [B[0] + D[0] * t - M.O[0], B[1] + D[1] * t - M.O[1], B[2] + D[2] * t - M.O[2]], cx = dot(P, M.X), cy = dot(P, M.Y); out.x = cx; out.y = cy;
  // la sezione proiettata nel piano della barra lungo il ramo
  const k1 = dot(M.Z, b.E1) / zd, k2 = dot(M.Z, b.E2) / zd, a = dot(b.E1, M.X) - k1 * dot(D, M.X), c = dot(b.E2, M.X) - k2 * dot(D, M.X), d = dot(b.E1, M.Y) - k1 * dot(D, M.Y), e = dot(b.E2, M.Y) - k2 * dot(D, M.Y); out.T = [a, c, d, e];
  if (cx < -0.1 || cx > SAW.noseX + SAW.noseR + 0.12 || Math.abs(cy - SAW.noseY) > 0.3) return out;
  const V = b.P; let best = -9, K = -1; for (let i = 0; i < bordo.length; i++) { const E = bordo[i]; let m = 9; for (const [p, q] of V) { const v = E.nx * (cx + a * p + c * q - E.x) + E.ny * (cy + d * p + e * q - E.y); if (v < m) { m = v; if (m < best) break; } } if (m > best) { best = m; K = i; } }
  out.g = best; out.k = K; out.E = bordo[K]; return out;
}
// lato del contorno per il conto: dal poligono della catena (POLY), con normale e verso della catena
export function bordoDi(POLY, noseX, noseY) {
  const n = POLY.length, o = []; for (let i = 0; i < n; i++) { const [x0, y0] = POLY[i], [x1, y1] = POLY[(i + 1) % n], l = Math.hypot(x1 - x0, y1 - y0); if (l < 1e-5) continue; const tx = (x1 - x0) / l, ty = (y1 - y0) / l, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2; let nx = -ty, ny = tx; if (nx * (xm - noseX / 2) + ny * (ym - noseY) < 0) { nx = -nx; ny = -ny; } o.push({ x: xm, y: ym, nx, ny, tx, ty, tipo: xm < 0.01 && Math.abs(nx) > 0.9 ? 'dietro' : Math.abs(nx) > 0.35 && xm > noseX - 0.02 ? 'punta' : ny > 0 ? 'sopra' : 'sotto' }); } return o;
}
// quanta spinta (N) e quanta forza della catena (N) servono per far avanzare il taglio a vn (m/s), con la catena a v (m/s). w: larghezza a contatto (m)
export function forze(b, vn, v, w) { const d = Math.min(1.6, 1000 * Math.max(0, vn) * SAW.s / Math.max(0.5, v)), F = cutLaw(b.sp, d); return { d, N: F.fz * w * b.duro, T: F.fc * w * b.duro }; }
// il taglio avanza fino al bordo q (risultato di tocca) spostato di e (m): toglie il legno, restituisce l'area tolta (m²)
export function taglia(b, q, e = 0) {
  const [a, c, d, f] = q.T, E = q.E, nx = E.nx * a + E.ny * d, ny = E.nx * c + E.ny * f, k = E.nx * (E.x - q.x) + E.ny * (E.y - q.y) + e, A = area(b.P); b.P = ritaglia(b.P, nx, ny, k); return Math.max(0, A - area(b.P));
}
export function larghezza(b, q, e = 0.001) { const [a, c, d, f] = q.T, E = q.E, nx = E.nx * a + E.ny * d, ny = E.nx * c + E.ny * f, l = Math.hypot(nx, ny); return corda(b.P, nx / l, ny / l, (E.nx * (E.x - q.x) + E.ny * (E.y - q.y) + q.g + e) / l); }

// Cerniera: il pezzo di sezione che resta regge il ramo finché può, poi si piega (il taglio si apre o si chiude sulla barra) e si strappa.
// dt; h: quota dell'attacco. Restituisce true quando il ramo si stacca
export function cerniera(b, dt, h) {
  const A = area(b.P), M = b.M ?? (b.M = b.carico(h)), D = b.D; if (A < 0.012 * b.A0) return true;
  // asse orizzontale attorno a cui gira, nella sezione
  const ax = [-D[2], 0, D[0]], l = Math.hypot(...ax) || 1, u = [dot(ax, b.E1) / l, dot(ax, b.E2) / l], ul = Math.hypot(...u) || 1, My = 0.8 * b.sp.mor * resiste(b.P, u[0] / ul, u[1] / ul), I = b.m * b.L * b.L / 3 + 0.02, T = Math.sign(M) * Math.max(0, Math.abs(M) - My);
  if (T || b.om) { b.om += (T || -Math.sign(b.om) * Math.min(Math.abs(b.om) * I / dt, Math.max(0, My - Math.abs(M)))) / I * dt; b.fi += b.om * dt; }
  // fibre: si strappano quando la parte che resta è piegata troppo (allungamento oltre il 6% su un tratto lungo quanto è spessa)
  return Math.abs(b.fi) > 0.55 || A < 0.05 * b.A0 && Math.abs(b.fi) > 0.1;
}
