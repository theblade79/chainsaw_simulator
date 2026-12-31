// Carattere di ogni tronco: due tronchi della stessa specie non sono mai uguali. A ogni tronco nuovo si estraggono a caso
// - forma: sezione ovale o a lobi che cambia lungo il fusto, una leggera curva, un capo più grosso dell'altro, bozzi;
// - nodi: quanti, quanto grossi e di che tipo (ramo segato a filo, nodo chiuso dal callo con o senza resina, moncone spezzato);
// - ferite: tratti senza corteccia, freschi o ingrigiti, coi solchi degli insetti; spaccature lungo la fibra; colate di resina;
// - quello che ci cresce sopra: muschio e licheni, da quasi niente a molto, su un lato più che sull'altro; tono e umidità.
// Muschio, ferite e macchie finiscono in due mappe srotolate attorno al fusto, disegnate una volta sola dalla scheda grafica. La prima si
// rilegge: le stesse altezze che si vedono muovono i punti della corteccia, la sezione dei tagli e il contatto della barra.
// Nodi, legno nudo, muschio e licheni sono ritagliati da scansioni vere (Poly Haven e ambientCG, CC0; vedi tools/tronchi.py).
// Quantità e misure di questa pagina sono stime, da foto di tronchi in bosco.
import * as THREE from 'three';
import { noiseTile, VN_GLSL } from './luce.js';
import { fasci } from './legno.js';
const TAU = 6.283185307, W = 512, H = 2048, ALT = 0.032; // ALT: altezze da -16 a +16 mm
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, giro = (a) => a - TAU * Math.round(a / TAU);
// numeri a caso sempre uguali per lo stesso seme: la pianta che si vede nel bosco è la stessa che poi si taglia
export const dado = (s) => { let a = Math.imul(s | 0, 1597334677) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// raggio del nodo rispetto al mezzo lato del ritaglio (vedi NODI in tools/tronchi.py)
const RS = [0.36, 0.5, 0.37, 0.42, 0.4, 0.42, 0.4, 0.34, 0.3, 0.36, 0.34, 0.32, 0.3, 0.36, 0.33, 0.36];
// Specie: abete, faggio, quercia, pino silvestre, castagno, frassino, ciliegio, platano, betulla, larice, acero di monte, robinia. Ovale e lobi: ampiezza massima; onde: ammaccature
// larghe una spanna (m); gli altri sono numeri medi per un tronco di 2,4 m o quantità massime. gira: metri di giro per metro della fibra; ramo: pendenza dei rami dentro il legno
const SP = [
  { ov: 0.034, lob: 0.012, onde: 0.007, bozzi: 0.25, muschio: 0.95, dischi: 0.16, fogli: 0.7, nudo: 0.9, crepe: 0.6, resina: 0.9, tarli: 1, gira: 0.012, nodi: [0, 1, 2, 3, 4, 5, 6, 14, 15], tipi: [0.4, 0.42], bagna: 0.3, ramo: 0.22 },
  { ov: 0.045, lob: 0.022, onde: 0.010, bozzi: 0.6, muschio: 0.75, dischi: 1, fogli: 0.4, nudo: 0.3, crepe: 0.35, resina: 0, tarli: 0, gira: 0.01, nodi: [14, 15, 14, 5], tipi: [0.3, 0.6], baffi: 1, bagna: 0.5, ramo: 0.7 },
  { ov: 0.05, lob: 0.024, onde: 0.015, bozzi: 1, muschio: 1, dischi: 0.55, fogli: 0.6, nudo: 0.5, crepe: 0.9, resina: 0, tarli: 0, gira: 0.03, nodi: [7, 8, 9, 10, 11, 12, 13], tipi: [0.35, 0.45], bagna: 0.3, ramo: 0.6 },
  { ov: 0.03, lob: 0.012, onde: 0.008, bozzi: 0.2, muschio: 0.55, dischi: 0.12, fogli: 0.35, nudo: 0.9, crepe: 0.45, resina: 0.9, tarli: 1, gira: 0.015, nodi: [0, 1, 2, 4, 6, 12, 13], tipi: [0.4, 0.4], bagna: 0.2, ramo: 0.35 },
  { ov: 0.06, lob: 0.032, onde: 0.017, bozzi: 1, muschio: 0.95, dischi: 0.5, fogli: 0.5, nudo: 0.7, crepe: 0.9, resina: 0, tarli: 0, gira: 0.13, nodi: [7, 8, 9, 10, 11, 12, 13], tipi: [0.35, 0.45], bagna: 0.3, ramo: 0.6 },
  { ov: 0.036, lob: 0.013, onde: 0.010, bozzi: 0.3, muschio: 0.8, dischi: 0.85, fogli: 0.7, nudo: 0.6, crepe: 0.7, resina: 0, tarli: 0.8, gira: 0.025, nodi: [7, 8, 9, 11, 13, 15], tipi: [0.35, 0.5], bagna: 0.3, ramo: 0.6 },
  { ov: 0.042, lob: 0.018, onde: 0.010, bozzi: 0.5, muschio: 0.45, dischi: 0.55, fogli: 0.35, nudo: 0.5, crepe: 0.5, resina: 0.6, gomma: 1, tarli: 0, gira: 0.03, nodi: [5, 9, 13, 14, 15], tipi: [0.4, 0.5], bagna: 0.4, ramo: 0.55 },
  { ov: 0.05, lob: 0.028, onde: 0.013, bozzi: 0.5, muschio: 0.4, dischi: 0.35, fogli: 0.25, nudo: 0.45, crepe: 0.35, resina: 0, tarli: 0, gira: 0.012, nodi: [9, 14, 15], tipi: [0.4, 0.5], bagna: 0.4, ramo: 0.6 },
  { ov: 0.038, lob: 0.015, onde: 0.010, bozzi: 0.5, muschio: 0.4, dischi: 0.2, fogli: 0.25, nudo: 0.35, crepe: 0.4, resina: 0, tarli: 0, gira: 0.012, nodi: [14, 15, 9], tipi: [0.3, 0.6], baffi: 1, bagna: 0.3, ramo: 0.6 },
  { ov: 0.032, lob: 0.013, onde: 0.009, bozzi: 0.25, muschio: 0.5, dischi: 0.2, fogli: 0.8, nudo: 0.5, crepe: 0.5, resina: 0.8, tarli: 1, gira: 0.03, nodi: [0, 1, 2, 4, 6, 12, 13], tipi: [0.4, 0.4], bagna: 0.2, ramo: 0.3 },
  { ov: 0.045, lob: 0.02, onde: 0.011, bozzi: 0.6, muschio: 0.85, dischi: 0.8, fogli: 0.6, nudo: 0.35, crepe: 0.4, resina: 0, tarli: 0, gira: 0.015, nodi: [14, 15, 9, 5], tipi: [0.35, 0.55], bagna: 0.4, ramo: 0.6 },
  { ov: 0.06, lob: 0.034, onde: 0.017, bozzi: 0.7, muschio: 0.5, dischi: 0.35, fogli: 0.5, nudo: 0.3, crepe: 0.9, resina: 0, tarli: 0, gira: 0.05, nodi: [7, 8, 9, 10, 11, 12, 13], tipi: [0.35, 0.45], bagna: 0.2, ramo: 0.6 }
];
const quanti = (m, R) => { const n = Math.floor(m); return n + (R() < m - n ? 1 : 0); }; // un numero intero che in media fa m

// o: kind, r raggio, z0 e z1 tratto da coprire, vert pianta in piedi, bark spessore della corteccia, rep ripetizioni della foto attorno al
// fusto, rand, nodi [{th, z, r, h}] dove potrebbero stare, nord lato in ombra, fresco colore del legno appena scoperto
export function carattere(o) {
  const R = o.rand, S = SP[o.kind], u = (a, b) => a + (b - a) * R(), L = o.z1 - o.z0, k = L / 2.4, C = { kind: o.kind, r: o.r, z0: o.z0, L, vert: o.vert, rep: o.rep, T: o.bark, fresco: o.fresco || [0.5, 0.35, 0.2] };
  // forma: metà dei tronchi quasi tondi, gli altri sempre più irregolari
  const irr = 0.25 + 0.75 * R() ** 1.3; Object.assign(C, { a2: S.ov * irr * u(0.5, 1), a3: S.lob * irr * u(0.3, 1), a4: 0.4 * S.lob * irr * R(), ph: [u(0, TAU), u(0, TAU), u(0, TAU), u(0, TAU)], t2: u(-0.7, 0.7), t3: u(-0.9, 0.9), onde: S.onde * u(0.5, 1.5), curva: o.vert ? 0 : Math.min(0.13 * o.r, 0.014 * R() * (R() < 0.7 ? 1 : 1.9)), cph: u(0, TAU), cz: u(0.6, 1.3) * Math.PI / L, cono: o.vert ? 0 : u(0.0015, 0.0055) * (R() < 0.5 ? -1 : 1) });
  C.bozzi = Array.from({ length: quanti(S.bozzi * k * u(0.5, 1.6), R) }, () => ({ th: u(0, TAU), z: o.z0 + L * R(), h: u(0.006, 0.018) * Math.min(1.2, o.r / 0.15), rz: u(0.07, 0.16), rt: u(0.05, 0.11) }));
  // foto della corteccia: ogni tronco ne usa un pezzo diverso, con la fibra che gira un po'
  const g = S.gira * u(0.25, 1.25) * (o.kind === 4 ? 1 : R() < 0.5 ? -1 : 1); C.u0 = Math.floor(R() * 64) / 64; C.v0 = R(); C.tw = g / (TAU * o.r) * o.rep; C.giro = g / o.r;
  // tono: chiaro o scuro, più caldo o più grigio, asciutto o umido
  const lu = u(0.8, 1.17), ca = u(-0.09, 0.09), um = R() < S.bagna ? u(0.5, 1) : 0; C.tinta = [lu * (1 + ca) * (1 - 0.22 * um), lu * (1 - 0.18 * um), lu * (1 - ca) * (1 - 0.16 * um)]; C.umido = um;
  // muschio: metà dei tronchi non ne ha, uno su tre ha qualche chiazza piccola, pochi di più
  const m = R(), mq = m < 0.5 ? -0.4 : m < 0.83 ? u(0.03, 0.13) : m < 0.96 ? u(0.15, 0.27) : u(0.3, 0.45); C.lato = o.nord != null ? o.nord + u(-0.5, 0.5) : u(0, TAU);
  C.muschio = [mq * S.muschio, C.lato, u(0.55, 1), o.vert ? u(0, 0.3) * S.muschio * (m < 0.5 ? 0.5 : 1) : 0]; const lq = R() ** 1.2; C.licheni = [S.dischi * lq * u(0.5, 1), S.fogli * lq * u(0.4, 1), C.lato + u(1.6, 4.4)]; C.sem = [R(), R(), R(), R()];
  // tratti senza corteccia: strisciate fresche o vecchie ferite grigie
  C.nudo = Array.from({ length: Math.min(6, quanti(S.nudo * k * u(0.2, 1.7), R)) }, () => { const a = R() < 0.3 ? u(0.16, 0.42) : u(0.035, 0.15), old = R() < 0.55 ? u(0.75, 1) : u(0, 0.25); return { th: u(0, TAU), z: o.z0 + L * R(), a, b: Math.min(a * u(0.22, 0.75), 1.1 * o.r), rot: u(-0.25, 0.25), old, s: R() * 90 }; });
  // spaccature lungo la fibra: sottili e lunghe, a volte col labbro in rilievo (gelo). pr: quanto entrano nel legno, in raggi
  C.crepe = Array.from({ length: Math.min(6, quanti(S.crepe * k * u(0.3, 1.8), R)) }, () => { const gelo = o.vert && R() < 0.35; return { th: u(0, TAU), z: o.z0 + L * R(), l: u(0.18, 0.95), w: u(0.0014, 0.0058) * (gelo ? 1.2 : 1), lab: gelo ? u(0.004, 0.009) : u(0, 0.0015), pr: u(0.1, 0.45), s: R() * 90 }; });
  C.gomma = S.gomma ? 1 : 0; C.tarli = R() < S.tarli ? 1 : 0; C.nodi = nodi(o, C, S, u); C.su = o.vert || R() < 0.5 ? 1 : -1; C.ramo = S.ramo * u(0.7, 1.3); C.baffi = S.baffi ? C.nodi.filter((q) => q.t === 1).slice(0, 12) : []; C.res = [];
  if (S.resina) for (const q of [...C.nodi.filter((n) => n.t).map((n) => [n, n.z - n.r * 0.6, n.r, 0.22]), ...C.nudo.filter((n) => n.old < 0.5).map((n) => [n, n.z - n.a, 0, 0.5])]) if (C.res.length < 8 && R() < q[3] * S.resina) C.res.push({ th: q[0].th + u(-0.3, 0.3) * q[2] / o.r, z: q[1], l: u(0.04, 0.3), w: u(0.004, 0.011) });
  return C;
}
// Nodi: dove li mette la specie (o.nodi, da main.js); qui cambiano numero, grossezza e tipo. t: 0 ramo segato a filo, 1 nodo chiuso
// dal callo, 2 moncone spezzato; q: mezzo lato del ritaglio; ix: quale ritaglio
function nodi(o, C, S, u) {
  const R = o.rand, fitti = R() < 0.25 ? u(0.2, 0.5) : u(0.6, 1.25), grossi = u(0.75, 1.5), out = [];
  for (const n of o.nodi || []) {
    const via = R() > fitti, r = n.r * grossi * (R() < 0.12 ? u(1.3, 2) : u(0.7, 1.2)), x = R(), t = o.vert ? (x < 0.12 ? 0 : x < 0.75 || n.z > 1.5 ? 1 : 2) : x < S.tipi[0] ? 0 : x < S.tipi[0] + S.tipi[1] ? 1 : 2, ix = S.nodi[Math.floor(R() * S.nodi.length)];
    if (!via) out.push({ th: n.th, z: n.z, r, h: n.h * u(0.5, 1.15) * Math.sqrt(grossi), t, ix, fl: R() < 0.5 ? 1 : 0, q: t ? r / RS[ix] : 1.35 * r, len: t === 2 ? r * u(0.8, 3.2) : 0, s: R() });
  }
  // rametti secchi, piccoli, in mezzo agli altri (conifere)
  if (o.kind === 0 || o.kind === 3 || o.kind === 9) for (let i = 0, n = Math.floor(u(0, 9) * (o.vert ? 0.6 : 1)); i < n; i++) { const r = u(0.003, 0.0065); out.push({ th: u(0, TAU), z: o.vert ? u(0.3, 1.5) : o.z0 + C.L * R(), r, h: 0.002, t: 2, ix: 6, fl: 0, q: r / RS[6], len: u(0.008, 0.03), s: R() }); }
  return out.sort((a, b) => b.r - a.r).slice(0, 48);
}

// ---------------------------------------------------------------- forma
// fuori dal tratto disegnato (il fusto intero) tutto si ripete a specchio
const quota = (C, z) => { const v = Math.abs((z - C.z0) / C.L) % 2; return v > 1 ? 2 - v : v; };
// raggio rispetto a quello medio, senza nodi né ferite: è anche la forma degli anelli
function formaV(C, th, z) {
  const a = C.ph; let q = 1 + C.a2 * (1 + 0.35 * Math.sin(1.7 * z + a[3])) * Math.cos(2 * (th - C.t2 * z) + a[0]) + C.a3 * Math.cos(3 * (th - C.t3 * z) + a[1]) + C.a4 * Math.cos(5 * th + 2 * z + a[2]) + 0.003 * Math.sin(z * 9 + a[2]) * Math.cos(th);
  if (C.curva) q += C.curva / C.r * Math.sin(C.cz * (z - C.z0)) * Math.cos(th - C.cph); if (C.cono) q += C.cono / C.r * (z - C.z0 - C.L / 2);
  for (const b of C.bozzi) { const dz = (z - b.z) / b.rz; if (dz < -2.6 || dz > 2.6) continue; const dt = giro(th - b.th) * C.r / b.rt; q += b.h / C.r * Math.exp(-dt * dt - dz * dz); }
  return q;
}
// la stessa, letta da una tabella (la fisica la chiede migliaia di volte per immagine)
const NT = 72;
export function pronta(C) {
  const nz = Math.ceil(C.L / 0.035) + 1, t = new Float32Array((NT + 1) * nz); let a = 9, b = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i <= NT; i++) { const v = t[j * (NT + 1) + i] = formaV(C, i * TAU / NT, C.z0 + C.L * j / (nz - 1)); a = Math.min(a, v); b = Math.max(b, v); }
  C.tab = t; C.nz = nz; let h = 0; C.fasce = Array.from({ length: Math.ceil(C.L / 0.04) + 1 }, () => []);
  for (const n of C.nodi) { h = Math.max(h, n.h); for (let j = Math.floor((n.z - 2.2 * n.r - C.z0) / 0.04); j <= (n.z + 2.2 * n.r - C.z0) / 0.04; j++) if (C.fasce[j]) C.fasce[j].push(n); } C.min = a; C.max = b + h / C.r; return C;
}
export function forma(C, th, z) {
  if (!C.tab) return formaV(C, th, C.z0 + C.L * quota(C, z));
  const x = ((th / TAU) % 1 + 1) % 1 * NT, y = quota(C, z) * (C.nz - 1), i = Math.min(NT - 1, x | 0), j = Math.min(C.nz - 2, y | 0), f = x - i, g = y - j, a = j * (NT + 1) + i, b = a + NT + 1, t = C.tab;
  return (t[a] * (1 - f) + t[a + 1] * f) * (1 - g) + (t[b] * (1 - f) + t[b + 1] * f) * g;
}

// colletto dei nodi (m): rigonfiamento liscio fino a 2,2 raggi del ramo
export function collare(C, th, z) {
  if (!C.fasce) return 0; const y = quota(C, z) * C.L, F = C.fasce[y / 0.04 | 0]; let b = 0;
  for (const n of F) { const d = Math.hypot(giro(th - n.th) * C.r, (y + C.z0 - n.z) * 0.85) / (2.2 * n.r); if (d < 1) b += n.h * (1 - d * d) ** 2; }
  return b;
}
// Monconi di rami spezzati: tronchetti un po' conici che salgono verso la cima, con la punta a fasci di fibre rotte ad altezze diverse.
// L: [{a angolo, y quota, R raggio della corteccia lì, r, len, s}]; su: verso della cima lungo y; wood: colore del legno
let monM = null;
export function monconi(C, L, su, wood) {
  const P = [], N = [], K = [], F = [], B2 = [], M = 14, v = () => new THREE.Vector3(), G = new THREE.Group(), rnd = dado(C.nodi.length + 5), put = (p, q, c, f) => { P.push(p.x, p.y, p.z); N.push(q.x, q.y, q.z); K.push(...c); F.push(...f); };
  for (const o of L) {
    const R = dado(1 + Math.floor(o.s * 1e6)), i = Math.atan(C.ramo) * (0.6 + 0.8 * R()), up = su * C.su, D = new THREE.Vector3(Math.cos(o.a) * Math.cos(i), Math.sin(o.a) * Math.cos(i), up * Math.sin(i)), X = new THREE.Vector3(-Math.sin(o.a), Math.cos(o.a), 0), Y = v().crossVectors(D, X), O = new THREE.Vector3((o.R - 0.004) * Math.cos(o.a), (o.R - 0.004) * Math.sin(o.a), o.y);
    const eta = R(), vecchio = eta < 0.6, gr = vecchio ? [0.125, 0.108, 0.088] : [0.075, 0.056, 0.042], ta = vecchio ? [0.19, 0.16, 0.122] : wood.map((w, k) => w * [0.78, 0.74, 0.66][k]), tw = R() * 6.28, el = 0.78 + 0.22 * R(), sk = (R() - 0.5) * 0.9, bu = [R() * 6.28, R() * 6.28];
    // superficie: sezione un po' irregolare, che si assottiglia; cima della parte intera
    const cima = (a) => Math.max(0.35 * o.r, o.len + o.r * sk * Math.cos(a + tw)), at = (a, d, k) => O.clone().addScaledVector(D, d).addScaledVector(X, o.r * k * (1 + 0.06 * Math.sin(2 * a + bu[0]) + 0.05 * Math.sin(5 * a + bu[1])) * Math.cos(a)).addScaledVector(Y, o.r * k * el * (1 + 0.06 * Math.sin(2 * a + bu[0]) + 0.05 * Math.sin(5 * a + bu[1])) * Math.sin(a));
    const ring = (q) => Array.from({ length: M + 1 }, (_, j) => { const a = 6.283185307 * (j % M) / M, d = [-0.014, 0.22 * o.r, 0.6 * cima(a), cima(a)][q]; return { p: at(a, d, [1.42, 1.07, 0.98, 0.94][q]), n: X.clone().multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a)), f: [o.r * 6.283 * j / M, d] }; }), E = [0, 1, 2, 3].map(ring), c0 = gr.map((c) => c * 0.55);
    for (let q = 0; q < 3; q++) for (let j = 0; j < M; j++) { const a = E[q][j], b = E[q][j + 1], c = E[q + 1][j], d = E[q + 1][j + 1], ca = q ? gr : c0; for (const [w, col] of [[a, ca], [b, ca], [c, gr], [b, ca], [d, gr], [c, gr]]) put(w.p, w.n, col, w.f); }
    // fondo della rottura, un po' più in basso, e fasci sopra: i vicini si rompono a lunghezze simili
    const cen = { p: at(0, cima(0) * 0.5 + cima(3.14) * 0.5 - 0.15 * o.r, 0), f: [0, o.len] }; for (let j = 0; j < M; j++) { put(E[3][j].p, D, ta.map((c) => c * 0.6), E[3][j].f); put(E[3][j + 1].p, D, ta.map((c) => c * 0.6), E[3][j + 1].f); put(cen.p, D, ta.map((c) => c * 0.5), cen.f); }
    const passo = Math.max(0.0022, o.r / 3.2); for (let x = -o.r; x <= o.r; x += passo) for (let y = -o.r; y <= o.r; y += passo) { const h = Math.hypot(x, y) / o.r; if (h > 0.9) continue; const a = Math.atan2(y, x), bn = Math.sin(x / o.r * 2.7 + bu[0]) * Math.sin(y / o.r * 2.3 + bu[1]);
      B2.push({ p: at(a, cima(a) * h + cima(a + 3.14) * (1 - h) * 0.5 + cima(a) * (1 - h) * 0.5 - 0.25 * o.r, h), d: D, w: passo * 1.05, l: o.r * Math.max(0.35, 0.65 + 0.55 * bn + 0.5 * (R() - 0.4) + (R() < 0.08 ? 0.9 * R() : 0)), c: ta.map((c) => c * (0.75 + 0.5 * R())) }); }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', P, 3], ['normal', N, 3], ['color', K, 3], ['fq', F, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z));
  if (!monM) { monM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, side: THREE.DoubleSide }); monM.onBeforeCompile = (sh) => { sh.uniforms.vnT = { value: noiseTile() }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fq; varying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = fq;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;' + VN_GLSL).replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= (0.5 + 0.85 * vn2(vec2(vF.x / 0.0009, vF.y / 0.02))) * (0.68 + 0.6 * vn2(vec2(vF.x / 0.0032 + 9.0, vF.y / 0.012)));').replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  reflectedLight.indirectSpecular *= 0.3; reflectedLight.directSpecular *= 0.3;'); }; }
  const m = new THREE.Mesh(g, monM); m.castShadow = m.receiveShadow = true; G.add(m); if (B2.length) G.add(fasci(B2, rnd)); return G;
}

// ---------------------------------------------------------------- mappe
const FRAG = `
precision highp float; layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oB; in vec2 vUv;
uniform float raggio, z0, lungo, spes, vert, umido, passo, onde; uniform vec4 nud[6], nudB[6], cre[6], creB[6], res[8], baf[12], mus, lic, sem; uniform int nNud, nCre, nRes, nBaf;
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fb(vec3 p) { return 0.53 * n3(p) + 0.27 * n3(p * 2.03 + 7.1) + 0.13 * n3(p * 4.1 + 3.3) + 0.07 * n3(p * 8.2 + 1.7); }
float gira(float a) { return a - 6.2831853 * floor(a / 6.2831853 + 0.5); }
void main() {
  float th = vUv.x * 6.2831853, z = z0 + vUv.y * lungo, px = passo; vec3 P = vec3(raggio * cos(th), raggio * sin(th), z), s = sem.xyz * 60.0;
  // ammaccature larghe una spanna
  float h = onde * (fb(P * vec3(9.0, 9.0, 6.0) + s) - 0.5), scuro = 0.0, eta = 0.0, g = -1.0;
  // tratti senza corteccia: bordo frastagliato, sfilacciato lungo la fibra
  for (int i = 0; i < 6; i++) {
    if (i >= nNud) break; vec4 a = nud[i], b = nudB[i]; vec2 q = vec2(gira(th - a.x) * raggio, z - a.y); q = vec2(q.x * cos(b.x) - q.y * sin(b.x), q.x * sin(b.x) + q.y * cos(b.x));
    if (abs(q.y) > 1.7 * a.z || abs(q.x) > 1.9 * a.w) continue;
    float d = (1.0 - length(q / vec2(a.w, a.z))) * min(a.z, a.w) + (fb(P * vec3(42.0, 42.0, 13.0) + b.w) - 0.5) * 0.8 * min(a.w, 0.09) + (n3(P * vec3(260.0, 260.0, 30.0) + b.w) - 0.5) * 0.008;
    if (d > g) { g = d; eta = b.y; }
  }
  float nu = smoothstep(-0.0012, 0.0014, g); h = mix(h, -spes * 0.93 + 0.0006 * (fb(P * vec3(120.0, 120.0, 9.0)) - 0.5), nu);
  // la corteccia si solleva un po' sull'orlo
  h += 0.0016 * exp(-pow((g + 0.006) / 0.005, 2.0)) * (1.0 - nu);
  // spaccature
  for (int i = 0; i < 6; i++) {
    if (i >= nCre) break; vec4 a = cre[i], b = creB[i]; float t = (z - a.y) / a.z; if (abs(t) > 1.0) continue;
    float d = gira(th - a.x - b.x * (z - a.y)) * raggio + (n3(vec3(z * 11.0, b.w, 2.0)) - 0.5) * 0.022 + (n3(vec3(z * 70.0, b.w, 5.0)) - 0.5) * 0.005;
    float en = sqrt(max(0.0, 1.0 - t * t)), w = a.w * en * (0.45 + 1.1 * n3(vec3(z * 34.0, b.w, 9.0)));
    h += b.z * en * exp(-pow(d / 0.013, 2.0)); scuro = max(scuro, smoothstep(w + 0.7 * px, max(0.0, w - 0.5 * px), abs(d)) * min(1.0, 2.2 * w / px) * smoothstep(0.0, 0.35, en));
  }
  // muschio: una soglia sul rumore, che si abbassa dal lato giusto e verso terra
  float lato = mix(1.0, smoothstep(-0.55, 0.95, cos(th - mus.y)), mus.z), base = mus.x * (0.15 + 0.95 * lato) + mus.w * exp(-max(z, 0.0) / 0.55) * (0.5 + 0.5 * lato), n0 = fb(P * vec3(7.5, 7.5, 5.0) + s.yzx), n1 = fb(P * vec3(30.0, 30.0, 24.0) + s.zxy);
  float mo = smoothstep(0.0, 0.30, base * 1.30 - 1.50 + 1.75 * n0 + 0.42 * n1); mo *= 1.0 - 0.75 * nu * (1.0 - eta); mo = clamp(mo + 0.35 * scuro * step(0.12, base) * n1, 0.0, 1.0);
  // licheni: quanti ce ne possono stare qui; niente dove c'è il muschio o il legno fresco
  float li = (0.35 + 0.65 * smoothstep(-0.5, 0.8, cos(th - lic.z))) * smoothstep(0.30, 0.62, fb(P * vec3(3.4, 3.4, 2.2) + s.zyx)) * (1.0 - smoothstep(0.1, 0.5, mo)) * (1.0 - nu * (1.0 - eta));
  // macchie e colate d'acqua; sotto, terra
  float to = 0.5 + 1.9 * (fb(P * vec3(6.0, 6.0, 2.6) + s.xzy) - 0.5) + vert * 0.5 * (fb(vec3(P.xy * 38.0, z * 1.3) + s) - 0.5) - 0.25 * umido * smoothstep(0.35, 0.7, fb(P * 5.0 + s.yxz + 9.0));
  if (vert < 0.5) to -= 0.35 * smoothstep(-0.55, -0.95, sin(th)) * smoothstep(0.3, 0.6, fb(P * 11.0 + s));
  // faggio: i «baffi» scuri che scendono ai lati di un ramo chiuso
  for (int i = 0; i < 12; i++) {
    if (i >= nBaf) break; vec4 a = baf[i]; vec2 q = vec2(gira(th - a.x) * raggio, (z - a.y) * a.w); float x = abs(q.x), l = a.z * 5.5; if (x > l) continue;
    float y = 0.8 * a.z - 0.95 * x * (0.6 + 0.4 * x / l) + (n3(vec3(q.x * 90.0, a.y * 7.0, 1.0)) - 0.5) * 0.010; to -= 0.55 * smoothstep(0.0055, 0.0012, abs(q.y - y)) * smoothstep(l, 0.5 * l, x) * smoothstep(0.5 * a.z, a.z, x);
  }
  // resina: gocce che colano in giù
  float re = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= nRes) break; vec4 a = res[i]; float t = (a.y - z) / a.z; if (t < -0.12 || t > 1.05) continue;
    float d = gira(th - a.x) * raggio + (n3(vec3(z * 26.0, a.x * 9.0, 1.0)) - 0.5) * 0.010, w = a.w * (0.35 + 0.9 * n3(vec3(z * 40.0, a.x * 5.0, 3.0))) * sqrt(max(0.0, 1.0 - t)) * smoothstep(-0.12, 0.06, t);
    float m = smoothstep(w + px, max(0.0, w - px), abs(d)); re = max(re, m); h += 0.0014 * m;
  }
  oA = vec4(clamp(0.5 + h / ${ALT}, 0.0, 1.0), clamp(0.5 + g / 0.024, 0.0, 1.0), mo, scuro); oB = vec4(li, clamp(to, 0.0, 1.0), re, eta);
}`;
const v4 = (...a) => ({ value: new THREE.Vector4(...a) });
export const newCarU = () => ({ carA: { value: null }, carB: { value: null }, carT: v4(0, 0, 0, 1), carR: v4(0, 1, 1 / W, 1 / H), carS: v4(0, 0, 0, 0), carK: v4(1, 1, 1, 0), carN: v4(0.5, 0.35, 0.2, 0), carH: { value: new THREE.Vector2() }, carF: { value: 0 } });
let scena = null, cam = null, mat = null; const vet = (n) => ({ value: Array.from({ length: n }, () => new THREE.Vector4()) }), SPENTE = new WeakMap();
// disegna le mappe di C nei valori U e, se rileggi, tiene le altezze ('dopo': senza fermare la pagina, restituisce una promessa). piccole: metà
// lato, per le piante già tagliate e per quella vicina a chi cammina
export function disegna(renderer, C, U, rileggi = true, piccole = false) {
  if (!mat) {
    const n = () => ({ value: 0 }); mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: 'in vec3 position; in vec2 uv; out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FRAG,
      uniforms: { raggio: n(), z0: n(), lungo: n(), spes: n(), vert: n(), umido: n(), passo: n(), onde: n(), nud: vet(6), nudB: vet(6), cre: vet(6), creB: vet(6), res: vet(8), baf: vet(12), mus: v4(), lic: v4(), sem: v4(), nNud: n(), nCre: n(), nRes: n(), nBaf: n() } });
    scena = new THREE.Scene(); const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.frustumCulled = false; scena.add(m); cam = new THREE.Camera();
  }
  const w = piccole ? W / 2 : W, h = piccole ? H / 2 : H; let rt = SPENTE.get(U);
  if (!rt || rt.width !== w) { if (rt) rt.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { count: 2, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, anisotropy: 1 }); SPENTE.set(U, rt); }
  const Q = mat.uniforms; Q.raggio.value = C.r; Q.z0.value = C.z0; Q.lungo.value = C.L; Q.spes.value = C.T; Q.vert.value = C.vert ? 1 : 0; Q.umido.value = C.umido; Q.passo.value = C.L / h; Q.onde.value = C.onde; Q.mus.value.set(...C.muschio); Q.lic.value.set(...C.licheni, 0); Q.sem.value.set(...C.sem);
  Q.nNud.value = C.nudo.length; C.nudo.forEach((q, i) => { Q.nud.value[i].set(q.th, q.z, q.a, q.b); Q.nudB.value[i].set(q.rot, q.old, 0, q.s); }); Q.nCre.value = C.crepe.length; C.crepe.forEach((q, i) => { Q.cre.value[i].set(q.th, q.z, q.l / 2, q.w); Q.creB.value[i].set(C.giro, 0, q.lab, q.s); });
  Q.nRes.value = C.res.length; C.res.forEach((q, i) => Q.res.value[i].set(q.th, q.z, q.l, q.w)); Q.nBaf.value = C.baffi.length; C.baffi.forEach((q, i) => Q.baf.value[i].set(q.th, q.z, q.r, C.su));
  const t0 = renderer.getRenderTarget(), ac = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; renderer.autoClear = true; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.render(scena, cam);
  let p = null; if (rileggi) { const m = new Uint8Array(w * h * 4), ok = () => { C.map = m; C.mw = w; C.mh = h; }; if (rileggi === 'dopo') p = renderer.readRenderTargetPixelsAsync(rt, 0, 0, w, h, m).then(ok, () => {}); else { renderer.readRenderTargetPixels(rt, 0, 0, w, h, m); ok(); } } renderer.setRenderTarget(t0); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sh;
  U.carA.value = rt.textures[0]; U.carB.value = rt.textures[1]; U.carT.value.set(C.u0, C.v0, C.tw, 1 / C.rep); U.carR.value.set(C.z0, 1 / C.L, 1 / w, 1 / h); U.carH.value.set(ALT / (TAU * C.r / w), ALT / (C.L / h)); U.carS.value.set(C.licheni[0], C.licheni[1], C.sem[3], C.tarli); U.carK.value.set(...C.tinta, C.umido); U.carN.value.set(...C.fresco, C.gomma); return p;
}
export const libera = (U) => { const rt = SPENTE.get(U); if (rt) { rt.dispose(); SPENTE.delete(U); } };
// canale c della mappa (0 altezza, 1 legno nudo, 2 muschio, 3 spaccature) nel punto, fra 0 e 1
function leggi(C, th, z, c) {
  const w = C.mw, h = C.mh, x = ((th / TAU) % 1 + 1) % 1 * w - 0.5, y = cl(quota(C, z) * h - 0.5, 0, h - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = (i + w) % w, b = (i + 1) % w, m = C.map, p = j * w, q = p + w;
  return ((m[(p + a) * 4 + c] * (1 - f) + m[(p + b) * 4 + c] * f) * (1 - g) + (m[(q + a) * 4 + c] * (1 - f) + m[(q + b) * 4 + c] * f) * g) / 255;
}
export const altezza = (C, th, z) => C.map ? (leggi(C, th, z, 0) - 0.50196) * ALT : 0;
export const spessoreMuschio = (C, th, z) => C.map ? 0.002 * sm(0.3, 1, leggi(C, th, z, 2)) : 0;
export const conCorteccia = (C, th, z) => C.map ? 1 - sm(0.44, 0.56, leggi(C, th, z, 1)) : 1;

// ---------------------------------------------------------------- contorno nel piano di un taglio
// Per disegnare la faccia di un taglio: R forma degli anelli, G confine fra legno e corteccia (con i nodi), B quanto entrano le spaccature, in
// raggi. zAt(th): quota del fusto dove il piano incontra la corteccia; bump(th, z): colletto dei nodi (m). nk e nf: nodi attraversati dal piano
const NC = 1024, NN = 6;
export const contornoU = () => ({ ctrT: { value: tondo() }, nk: { value: Array.from({ length: NN }, () => new THREE.Vector4()) }, nf: { value: Array.from({ length: NN }, () => new THREE.Vector2()) }, nN: { value: 0 } });
const mezzo = (d, n) => { const t = new THREE.DataTexture(Uint16Array.from(d, THREE.DataUtils.toHalfFloat), n, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
let TO = null; const tondo = () => TO || (TO = mezzo([1, 1, 0, 1, 1, 1, 0, 1], 2));
export function contorno(C, zAt, bump) {
  const d = new Float32Array(NC * 4), k = [];
  for (let i = 0; i < NC; i++) {
    const th = (i + 0.5) / NC * TAU, z = zAt(th), f = forma(C, th, z); d[4 * i] = f; d[4 * i + 1] = f + bump(th, z) / C.r + (C.map ? altezza(C, th, z) + C.T * 0.93 * (1 - conCorteccia(C, th, z)) : 0) / C.r; d[4 * i + 3] = 1;
    let p = 0; for (const c of C.crepe) { const t = 2 * (z - c.z) / c.l; if (Math.abs(t) < 1) p = Math.max(p, c.pr * Math.sqrt(1 - t * t)); } if (p && C.map) d[4 * i + 2] = p * leggi(C, th, z, 3);
  }
  for (const n of C.nodi) {
    // il ramo nasce dal midollo, più in basso, e sale verso la corteccia ingrossando
    const f = forma(C, n.th, n.z), dz = C.su * (zAt(n.th) - n.z) / (C.r * f), r = n.r / (C.r * f), fine = n.t === 1 ? 0.72 + 0.24 * n.s : 1.1; let b = 9;
    for (let ro = 0.06; ro <= Math.min(1, fine); ro += 0.05) b = Math.min(b, Math.abs(dz + C.ramo * (1 - ro)) / (r * (0.2 + 0.8 * ro))); if (b < 1) k.push([b - n.r * 9, n.th, r, dz, C.ramo, fine, n.s]);
  }
  return { t: mezzo(d, NC), d, k: k.sort((a, b) => a[0] - b[0]).slice(0, NN) };
}
// Durezza del legno nel piano di un taglio, per la fisica: 0 legno normale, 255 nodo. Sono gli stessi rami, con la stessa forma, che lo shader
// disegna sulla faccia (LEGNO_MAIN in legno.js): la catena rallenta dove il nodo si vede. c: contorno, s: il taglio (Slot), R raggio, cy confine del
// legno (in raggi), sez: midollo fuori centro, a0: fusto abbattuto, girato. Un valore ogni due celle (~4 mm); null se il piano non incontra rami
export function durezza(c, s, R, cy, sez, a0 = null) {
  if (!c.k.length) return null;
  const { N, G, hc, E } = s, H = new Uint8Array(N * N), K = c.k.map(([, th, r, dz, su, fi]) => ({ x: Math.cos(th), y: Math.sin(th), r, dz, su, fi })), ca = a0 == null ? 1 : Math.cos(a0), sa = a0 == null ? 0 : Math.sin(a0); let n = 0;
  for (let i = 0; i < N; i += 2) for (let j = 0; j < N; j += 2) {
    const x = -G + (j + 1) * hc, y = -G + (i + 1) * hc, X = E[0] * x + E[3] * y, Y = E[1] * x + E[4] * y, h = Math.hypot(X, Y); if (h > 1.25 * R || h < 1e-6) continue;
    const vx = a0 == null ? X / h : (ca * X + sa * Y) / h, vy = a0 == null ? Y / h : (sa * X - ca * Y) / h, q = 4 * (((Math.atan2(vy, vx) / TAU + 1) % 1) * NC | 0), f = c.d[q], g = c.d[q + 1], p = Math.min(1, h / (R * (f + (g - f) * sm(0.55, 0.97, h / (R * g)))) / cy); if (p >= 1) continue;
    const px = vx * p + sez[0] * (1 - p * p), py = vy * p + sez[1] * (1 - p * p); let m = 0;
    for (const o of K) { const ro = px * o.x + py * o.y; if (ro < 0.03) continue; const w = o.r * (0.2 + 0.8 * ro) * Math.sqrt(cl((o.fi - ro) / (0.8 * o.r), 0.0025, 1)); m = Math.max(m, 1 - sm(0.9, 1.1, Math.hypot(px * o.y - py * o.x, o.dz + o.su * (1 - ro)) / w)); }
    if (m <= 0) continue; const v = Math.round(255 * m), k = i * N + j; n++; H[k] = v; if (j + 1 < N) H[k + 1] = v; if (i + 1 < N) { H[k + N] = v; if (j + 1 < N) H[k + N + 1] = v; }
  }
  return n ? H : null;
}
export function metti(U, c) { U.ctrT.value = c ? c.t : tondo(); U.nN.value = c ? c.k.length : 0; if (c) c.k.forEach((q, i) => { U.nk.value[i].set(q[1], q[2], q[3], q[4]); U.nf.value[i].set(q[5], q[6]); }); }

// ---------------------------------------------------------------- corteccia nello shader
export const CAR_PARS = `
uniform sampler2D carA, carB, nodT, nudT, musT, macT; uniform vec4 carT, carR, carS, carK, carN; uniform vec2 carH; uniform float carF;
vec3 cPen; float cRuv, cSpec = 0.3; // pendenze in più (x attorno, y lungo il fusto) e quanto resta del rilievo della foto; ruvidezza (< 0: quella della foto); riflessi (la corteccia ruvida si fa ombra da sola)
vec2 pend(sampler2D t, vec2 u, vec2 dx, vec2 dy, float e, float k) { float a = textureGrad(t, u, dx, dy).a; return vec2(a - textureGrad(t, u + vec2(e, 0.0), dx, dy).a, a - textureGrad(t, u + vec2(0.0, e), dx, dy).a) * k; }
float carAlt(vec4 a) { return a.r - 0.05 * a.a; }`;
// coordinate del fusto dalla foto: cs in metri (attorno, lungo il fusto), cu nelle mappe; poi tono e macchie. Vuole bFine, BUV, rad, tileV
export const CAR_BASE = `
  float cz = (vMapUv.y - carT.y) * tileV - 5.0; vec2 cu = vec2((vMapUv.x - carT.x - carT.z * cz) * carT.w, (cz - carR.x) * carR.y), cs = vec2(cu.x * 6.2831853 * rad, cz), sdx = dFdx(cs), sdy = dFdy(cs);
  vec4 cA = texture2D(carA, cu), cB = texture2D(carB, cu); float grana = texture2D(nz, BUV * vec2(11.0, 9.0)).g; cRuv = -1.0;
  // pianta vicina: in cima si dissolve a chiazze nel fusto semplice
  if (carF > 0.0 && cz > carF - 0.32 * smoothstep(0.25, 0.75, 0.55 * cB.g + 0.45 * bFine)) discard;
  { float h0 = carAlt(cA); vec2 p = vec2(h0 - carAlt(texture2D(carA, cu + vec2(carR.z, 0.0))), h0 - carAlt(texture2D(carA, cu + vec2(0.0, carR.w)))) * carH * 0.8; float l = length(p); cPen = vec3(p * smoothstep(0.10, 0.32, l) / max(1.0, l / 1.3), 1.0); }
  float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
  diffuseColor.rgb *= carK.rgb * mix(vec3(0.62, 0.64, 0.66), vec3(1.36, 1.32, 1.24), smoothstep(0.08, 0.92, cB.g));`;
// nodi veri, ritagliati dalle scansioni: k = (angolo, quota, mezzo lato, tipo · 100 + ritaglio + 0,5 se specchiato). q: punto rispetto al nodo (m)
export const CAR_NODO = `
      float ix = floor(mod(k.w, 100.0)), fl = fract(k.w) > 0.25 ? -1.0 : 1.0; vec2 p = vec2(q.x * fl, q.y) / k.z; float d = length(p) + 0.12 * (bFine - 0.5);
      if (d < 1.0) {
        vec2 c0 = vec2(mod(ix, 4.0) + 0.5, 3.5 - floor(ix / 4.0)), nu = (c0 + 0.485 * clamp(p, -1.0, 1.0)) * 0.25, ga = vec2(fl, 1.0) * sdx * 0.12125 / k.z, gb = vec2(fl, 1.0) * sdy * 0.12125 / k.z; vec4 c = textureGrad(nodT, nu, ga, gb); float w = 1.0 - smoothstep(0.66, 0.96, d);
        vec3 fondo = textureLod(map, bUV, 5.0).rgb * carK.rgb * diffuse; diffuseColor.rgb = mix(diffuseColor.rgb, fondo * exp2((c.rgb - 0.5) * 6.0), w);
        vec2 pe = pend(nodT, nu, ga, gb, 0.0022, 44.0); cPen = mix(cPen, vec3(pe.x * fl, pe.y, 0.0), w); lum = mix(lum, 0.1, w);
      }`;
// quello che sta sopra: legno nudo, spaccature, licheni, muschio, resina. Vuole inner (colore della corteccia interna)
export const CAR_SOPRA = `
  float cng = cA.g + (bFine - 0.5) * 0.13 + (grana - 0.5) * 0.09, cnu = smoothstep(0.47, 0.53, cng), cmo = 0.0;
  if (cnu > 0.0) {
    vec2 u = cs * 2.0 + carS.z; vec4 w = textureGrad(nudT, u, sdx * 2.0, sdy * 2.0); float l = dot(w.rgb, vec3(0.3, 0.55, 0.15)) / 0.13, orlo = clamp((cng - 0.5) / 0.5, 0.0, 1.0);
    vec3 c = mix(carN.rgb * (0.42 + 0.58 * clamp(l, 0.0, 1.5)), w.rgb * vec3(1.12, 1.08, 1.0) * (0.75 + 0.5 * grana), cB.a);
    // resti di corteccia interna, soprattutto vicino all'orlo; poi l'ombra del gradino
    float resti = smoothstep(0.30, 0.02, orlo + 0.55 * (grana - 0.42) + 0.35 * (bFine - 0.5)); c = mix(c, inner * (0.30 + 0.35 * bFine) * mix(1.0, 0.55, cB.a), 0.85 * resti);
    // gallerie degli insetti sotto la corteccia: una madre lungo la fibra e i figli di lato
    if (carS.w > 0.5) for (int i = 0; i < 2; i++) { vec2 ce = i == 0 ? vec2(0.10, 0.17) : vec2(0.13, 0.12), cp = cs + (i == 0 ? vec2(0.0) : vec2(0.041, 0.067)), id = floor(cp / ce); float r1 = fract(sin(dot(id, vec2(127.1, 311.7)) + carS.z * 17.0 + float(i) * 5.3) * 43758.5), r2 = fract(r1 * 57.0), r3 = fract(r1 * 911.0);
      if (r1 > 0.42) continue; vec2 f = (fract(cp / ce) - 0.5) * ce + vec2(r2 - 0.5, r3 - 0.5) * vec2(0.035, 0.05); f.x += 0.12 * (r2 - 0.5) * f.y + 0.004 * sin(f.y * 70.0 + r1 * 9.0);
      float lm = 0.018 + 0.045 * r3, x = abs(f.x), ma = smoothstep(0.0017, 0.0009, x) * step(abs(f.y), lm), y0 = (f.y - 0.45 * x * f.y / lm + 0.0016 * sin(x * 330.0 + r2 * 6.0 + f.y * 200.0)) / 0.0056, n = floor(y0), rn = fract(sin(n * 91.7 + step(0.0, f.x) * 17.3 + r1 * 53.0) * 4375.5);
      float ll = (0.012 + 0.034 * r2) * sqrt(max(0.0, 1.0 - f.y * f.y / (lm * lm))) * (0.35 + 0.9 * rn), w = 0.10 + 0.13 * x / 0.04, fi = smoothstep(w + 0.07, w - 0.05, abs(fract(y0) - 0.5 + 0.3 * (rn - 0.5))) * smoothstep(ll, ll - 0.003, x) * step(0.0012, x);
      c *= 1.0 - (0.26 + 0.24 * r3) * max(ma, fi * 0.85); }
    c *= 1.0 - 0.62 * exp(-orlo * 20.0); diffuseColor.rgb = mix(diffuseColor.rgb, c, cnu); cPen = mix(cPen, vec3(pend(nudT, u, sdx * 2.0, sdy * 2.0, 0.001, 71.0), 0.0), cnu); cRuv = mix(cRuv, 0.82, step(0.5, cnu)); lum = mix(lum, 0.12, cnu);
  }
  diffuseColor.rgb *= 1.0 - 0.9 * cA.a;
  // licheni: macchie vere, ognuna col suo rango; ne restano tante quante ne vuole la mappa
  if (cB.r > 0.02) {
    vec3 m = textureGrad(macT, cs / 0.9 + carS.z * 3.0, sdx / 0.9, sdy / 0.9).rgb; vec2 so = 1.0 - cB.r * carS.xy * vec2(0.95, 1.0); float a = smoothstep(so.x, so.x + 0.05, m.r) * step(0.05, carS.x), b = smoothstep(so.y, so.y + 0.06, m.g) * step(0.05, carS.y);
    a *= mix(1.0, smoothstep(0.02, 0.09, lum), 0.55); vec3 c1 = mix(vec3(0.29, 0.275, 0.185), vec3(0.43, 0.40, 0.275), fract(carS.z * 7.3)), c2 = mix(vec3(0.31, 0.33, 0.22), vec3(0.38, 0.355, 0.11), step(0.62, fract(carS.z * 13.7)));
    vec2 g2 = texture2D(nz, cs * 7.0 + 0.3).rg; float t = exp2((m.b - 0.5) * 4.5) * mix(0.5, 1.1, smoothstep(0.015, 0.13, lum)) * (0.55 + 0.9 * g2.r) * mix(0.62, 1.0, smoothstep(0.30, 0.45, g2.g)); diffuseColor.rgb = mix(diffuseColor.rgb, c1 * t, a * 0.74); diffuseColor.rgb = mix(diffuseColor.rgb, c2 * t, b * 0.88); cPen.z *= 1.0 - 0.2 * max(a, b); cRuv = max(cRuv, 0.9 * step(0.5, max(a, b)));
  }
  if (cA.b > 0.01) {
    vec2 u = cs / 0.17 + carS.z * 5.0 + (bUV - vMapUv) * 1.7; vec4 m = textureGrad(musT, u, sdx / 0.17, sdy / 0.17); float cr = 1.0 - smoothstep(0.02, 0.16, lum);
    cmo = 0.9 * smoothstep(0.38, 0.66, cA.b * 1.05 + 0.75 * (m.a - 0.5) + 0.30 * (grana - 0.45) + 0.26 * (bFine - 0.5) + 0.16 * cr * smoothstep(0.02, 0.25, cA.b));
    vec3 c = mix(vec3(dot(m.rgb, vec3(0.3, 0.6, 0.1))), m.rgb, 0.78) * mix(vec3(2.15, 1.24, 1.35), vec3(1.25, 0.86, 1.0), smoothstep(0.25, 0.7, 0.6 * bFine + 0.4 * cB.g + 0.35 * (grana - 0.5))) * (0.45 + 0.75 * cA.b) * mix(0.75, 1.2, cB.g); diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(0.0, 0.3, cmo) * (1.0 - cmo); diffuseColor.rgb = mix(diffuseColor.rgb, c, cmo);
    cPen = mix(cPen, vec3(cPen.xy + pend(musT, u, sdx / 0.17, sdy / 0.17, 0.004, 13.0), 0.0), cmo); cRuv = mix(cRuv, 1.0, step(0.5, cmo));
  }
  if (cB.b > 0.02) { float a = smoothstep(0.35, 0.65, cB.b + 0.9 * (grana - 0.5) + 0.7 * (bFine - 0.55)) * (1.0 - cmo) * (0.72 + 0.28 * grana); diffuseColor.rgb = mix(diffuseColor.rgb, carN.w > 0.5 ? vec3(0.30, 0.10, 0.02) * (0.6 + 0.8 * bFine) : mix(vec3(0.42, 0.24, 0.09), vec3(0.50, 0.46, 0.35), smoothstep(0.35, 0.6, grana)) * (0.55 + 0.75 * bFine), a * 0.9); cRuv = mix(cRuv, 0.36, step(0.5, a)); cSpec = mix(cSpec, 1.0, a); cPen.z *= 1.0 - 0.7 * a; }`;
// la normale della foto più le pendenze di prima
export const CAR_SPEC = 'reflectedLight.indirectSpecular *= cSpec; reflectedLight.directSpecular *= cSpec;';
export const carNorm = (s) => s.replace('mapN.xy *= normalScale;', 'mapN.xy = mapN.xy * normalScale * cPen.z + cPen.xy;');
const tx = new THREE.TextureLoader(), cache = new Map(); let aniso = 4; export const setAniso = (n) => { aniso = n; };
function foto(url, srgb, wrap = true) { if (!cache.has(url)) { const t = tx.load(url); if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(2, aniso); if (srgb) t.colorSpace = THREE.SRGBColorSpace; cache.set(url, { value: t }); } return cache.get(url); }
export const fotoU = () => ({ nodT: foto('tex/nodi.webp', false, false), nudT: foto('tex/legno_nudo.webp', true), musT: foto('tex/muschio.webp', true), macT: foto('tex/macchie.webp', false) });
