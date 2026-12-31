// Legna da spaccare: tondi, metà e quarti con la corteccia vera del tronco da cui vengono, facce aperte lungo la fibra, accetta da spacco, schegge.
// Solo forme e materiali; i numeri (energia, crepe, caduta) sono in spacco.js, i gesti in legna.js.
//
// Coordinate in pianta di un pezzo in piedi: (x, y) col midollo in (0, 0), h da terra. Nel tronco (x, y, z) stanno in (x, -y, z0 + h): la maglia è scritta
// nel tronco, così corteccia, nodi e anelli sono quelli che si vedevano prima di tagliarlo, e un quarto di giro la mette in piedi.
//
// La faccia spaccata non è un piano: segue la fibra, che nel fusto gira a elica di qualche grado, salta da un fascio all'altro e gira attorno ai nodi. Le due
// metà usano lo stesso rilievo, quindi combaciano. Il rilievo fine è una scansione vera di legno a fibra strappata (ambientCG Wood061, CC0), i colori
// sono quelli della sezione della specie (legno.js): gli anelli visti di lato diventano righe lungo la fibra.
import * as THREE from 'three';
import { noiseTile, VN_GLSL } from './luce.js';
import { load, LEGNO_SPEC } from './legno.js';
import { fascioGeo } from './legno.js';

const V = THREE.Vector3, TAU = 6.283185307, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hs = (i, j, s) => { let a = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(s | 0, 2147483647); a = Math.imul(a ^ (a >>> 13), 1274126177); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (hs(i, j, s) * (1 - f) + hs(i + 1, j, s) * f) * (1 - g) + (hs(i, j + 1, s) * (1 - f) + hs(i + 1, j + 1, s) * f) * g - 0.5; };

// ---------------------------------------------------------------- rilievo di una crepa
// c, u: punto e verso in pianta; L: altezza; r: raggio; fibra: quanto gira l'elica della fibra in superficie (rad, 1-4 gradi nelle piante normali);
// nodi: [{ th, z, r, l }] in pianta. h(t, y): di quanto la faccia sta fuori dal piano, lungo la normale, a t metri da c e y da terra
export function crepa3D({ c, u, L, r, fibra = 0, nodi = [], seme = 1 }) {
  const n = [-u[1], u[0]], cu = c[0] * u[0] + c[1] * u[1], k = Math.tan(fibra) / r, K = [];
  for (const q of nodi) { const d = [Math.cos(q.th), Math.sin(q.th)], den = d[0] * u[1] - d[1] * u[0]; if (Math.abs(den) < 0.12) continue; const t = (c[0] * u[1] - c[1] * u[0]) / den; if (t < 0.01 || t > q.l) continue; const rr = q.r * clamp(t / Math.max(q.l, 0.02), 0.25, 1); K.push({ t: (d[0] * t - c[0]) * u[0] + (d[1] * t - c[1]) * u[1], y: q.z, r: rr, s: hs(Math.round(q.th * 1e3), Math.round(q.z * 1e3), seme) < 0.5 ? -1 : 1 }); }
  const h = (t, y) => {
    // sotto il filo la crepa parte dritta; lontano dal colpo, e più in basso, va dove vuole il legno
    const giu = L - y, a = Math.max(0.18 + 0.82 * sm(0, 0.09, giu), sm(0.026, 0.075, Math.abs(t))); let v = k * -giu * (t + cu);
    // onde larghe, poi gradini fra un fascio di fibre e l'altro, che corrono lungo la fibra
    v += a * 0.0085 * vn(t / 0.055 + 3, y / 0.24, seme) + a * 0.0042 * vn(t / 0.017, y / 0.13, seme + 1);
    const g = vn(t / 0.0105 + 0.35 * vn(t / 0.03, y / 0.05, seme + 4), y / 0.21, seme + 2) * 3.2, gi = Math.floor(g); v += a * 0.0021 * (gi + sm(0.40, 0.60, g - gi));
    for (const q of K) { const e = Math.exp(-(((t - q.t) / (1.7 * q.r)) ** 2) - ((y - q.y) / (3.6 * q.r)) ** 2); v += 0.85 * q.s * q.r * e; }
    return v;
  };
  return { c, u, n, h, seme, nodi: K };
}

// ---------------------------------------------------------------- maglie di un pezzo
// P: sezione (vertici { x, y, k }: k del lato che parte da lì, 0 corteccia, se no numero della crepa), L: altezza, z0: quota nel tronco della base.
// F: { R(th, z) raggio della corteccia nel tronco (m), uv(th, z) punto della foto }. crepe: Map numero → crepa3D. fino: mobile o no
const C2 = (a, b) => [a[0], a[1]], punta = (cr, t, y) => { const h = cr.h(t, y); return [cr.c[0] + cr.u[0] * t + cr.n[0] * h, cr.c[1] + cr.u[1] * t + cr.n[1] * h]; };
export function lati(P) {
  // gruppi di lati consecutivi dello stesso tipo; se la sezione è tutta corteccia, un gruppo solo chiuso
  const n = P.length, G = []; let s = P.findIndex((p, i) => p.k !== P[(i + n - 1) % n].k); if (s < 0) return [{ k: P[0].k, a: 0, b: n, tutto: true }];
  for (let i = 0; i < n;) { const a = (s + i) % n, k = P[a].k; let m = 1; while (i + m < n && P[(a + m) % n].k === k) m++; G.push({ k, a, b: a + m }); i += m; } return G;
}
export function maglie(pz, F, crepe, mobile) {
  const { P, L, z0 } = pz, G = lati(P), N = mobile ? 104 : 176, nv = Math.max(3, Math.round(L / (mobile ? 0.0125 : 0.0085))), n = P.length, area = P.reduce((s, p, i) => { const q = P[(i + 1) % n]; return s + p.x * q.y - q.x * p.y; }, 0), giro = Math.sign(area) || 1;
  const Rp = (thp, y) => F.R(-thp, z0 + y);
  // spigoli fra un lato e il successivo, alla quota y
  const spigolo = (i, y) => {
    const g = G[i], q = G[(i + 1) % G.length], v = P[g.b % n]; if (!g.k !== !q.k) {
      const cr = crepe.get(Math.abs(g.k || q.k)), t0 = (v.x - cr.c[0]) * cr.u[0] + (v.y - cr.c[1]) * cr.u[1]; let t = t0;
      for (let k = 0; k < 5; k++) { const X = punta(cr, t, y), R = Rp(Math.atan2(X[1], X[0]), y), h = cr.h(t, y), bx = cr.c[0] + cr.n[0] * h, by = cr.c[1] + cr.n[1] * h, bu = bx * cr.u[0] + by * cr.u[1], D = Math.max(0, bu * bu - bx * bx - by * by + R * R), s = Math.sqrt(D); t = -bu + (t0 + bu > 0 ? s : -s); }
      const X = punta(cr, t, y); return { X, th: Math.atan2(X[1], X[0]), t: { [Math.abs(g.k || q.k)]: t } };
    }
    // due facce spaccate che si incontrano
    const A = crepe.get(Math.abs(g.k)), B = crepe.get(Math.abs(q.k)); let X = [v.x, v.y]; const ta = () => (X[0] - A.c[0]) * A.u[0] + (X[1] - A.c[1]) * A.u[1], tb = () => (X[0] - B.c[0]) * B.u[0] + (X[1] - B.c[1]) * B.u[1], de = A.n[0] * B.n[1] - A.n[1] * B.n[0];
    if (Math.abs(de) > 0.1) for (let k = 0; k < 4; k++) { const a = A.c[0] * A.n[0] + A.c[1] * A.n[1] + A.h(ta(), y), b = B.c[0] * B.n[0] + B.c[1] * B.n[1] + B.h(tb(), y); X = [(a * B.n[1] - b * A.n[1]) / de, (A.n[0] * b - B.n[0] * a) / de]; }
    return { X, t: { [Math.abs(g.k)]: ta(), [Math.abs(q.k)]: tb() } };
  };
  const cor = { p: [], n: [], uv: [], lz: [], i: [] }, spa = { p: [], n: [], uv: [], fu: [], tt: [], i: [] }, orlo = [[], []]; // orlo: contorno in basso e in alto, in ordine
  const e1 = new V(), e2 = new V(), nn = new V();
  const pezza = (D, nu, f, extra, verso) => {
    // griglia con una fila in più per parte, solo per le normali
    const W = nu + 3, Q = []; for (let j = -1; j <= nv + 1; j++) for (let i = -1; i <= nu + 1; i++) Q.push(f(i / nu, clamp(j, -1, nv + 1) / nv * L, i));
    const o = D.p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = (j + 1) * W + i + 1, q = Q[a]; D.p.push(q[0], q[1], q[2]); e1.set(Q[a + 1][0] - Q[a - 1][0], Q[a + 1][1] - Q[a - 1][1], Q[a + 1][2] - Q[a - 1][2]); e2.set(Q[a + W][0] - Q[a - W][0], Q[a + W][1] - Q[a - W][1], Q[a + W][2] - Q[a - W][2]); nn.crossVectors(e1, e2).multiplyScalar(verso).normalize(); D.n.push(nn.x, nn.y, nn.z); extra(D, i / nu, j / nv * L, q); }
    for (let j = 1; j <= nv; j++) for (let i = 1; i <= nu; i++) { const b = o + j * (nu + 1) + i, a = b - nu - 1; verso > 0 ? D.i.push(a - 1, a, b - 1, b - 1, a, b) : D.i.push(a - 1, b - 1, a, b - 1, b, a); }
    return Q;
  };
  G.forEach((g, gi) => {
    const S0 = new Map(), S1 = new Map(), prima = (y) => { let s = S0.get(y); if (!s) S0.set(y, s = spigolo((gi + G.length - 1) % G.length, y)); return s; }, dopo = (y) => { let s = S1.get(y); if (!s) S1.set(y, s = spigolo(gi, y)); return s; };
    if (!g.k) {
      // corteccia, da un angolo all'altro nel verso della sezione
      const A = P[g.a], B = P[g.b % n], a0 = Math.atan2(A.y, A.x); let da = Math.atan2(B.y, B.x) - a0; da = g.tutto ? giro * TAU : giro > 0 ? (da + TAU) % TAU : -((TAU - da) % TAU); const nu = Math.max(4, Math.round(N * Math.abs(da) / TAU));
      const an = (s, y) => { if (g.tutto) return a0 + da * s; const p = prima(y).th, q = dopo(y).th, w = (x, r) => r + Math.atan2(Math.sin(x - r), Math.cos(x - r)), P0 = w(p, a0), Q0 = w(q, a0 + da); return P0 + (Q0 - P0) * s; };
      const Q = pezza(cor, nu, (s, y) => { const t = an(s, y), R = Rp(t, y); return [R * Math.cos(t), -R * Math.sin(t), z0 + y]; }, (D, s, y) => { const t = -an(s, y); D.uv.push(...F.uv(t, z0 + y)); D.lz.push(z0 + y); }, -giro);
      const W = nu + 3; for (let i = 0; i < nu; i++) { orlo[0].push(Q[W + i + 1]); orlo[1].push(Q[(nv + 1) * W + i + 1]); }
    } else {
      const id = Math.abs(g.k), cr = crepe.get(id), A = P[g.a], B = P[g.b % n], l = Math.hypot(B.x - A.x, B.y - A.y), nu = Math.max(3, Math.round(l / (mobile ? 0.0050 : 0.0030))), fu = [cr.u[0], -cr.u[1]];
      const tt = (s, y) => { const a = prima(y).t[id], b = dopo(y).t[id]; return a + (b - a) * s; }, dir = Math.sign((B.x - A.x) * cr.u[0] + (B.y - A.y) * cr.u[1]) || 1;
      const Q = pezza(spa, nu, (s, y) => { const X = punta(cr, tt(s, y), y); return [X[0], -X[1], z0 + y]; }, (D, s, y, q) => { D.uv.push(tt(s, y) + cr.seme * 0.37 % 7, z0 + y); D.fu.push(fu[0], fu[1]); D.tt.push(Math.hypot(q[0], q[1]) / Rp(Math.atan2(-q[1], q[0]), y)); }, -giro);
      const W = nu + 3; for (let i = 0; i < nu; i++) { orlo[0].push(Q[W + i + 1]); orlo[1].push(Q[(nv + 1) * W + i + 1]); }
      // fibre alzate, rimaste attaccate per un capo: strisce sottili che si staccano dalla faccia
      const cx = P.reduce((s, p) => s + p.x, 0) / n, cy = P.reduce((s, p) => s + p.y, 0) / n, fuori = -Math.sign((cx - cr.c[0]) * cr.n[0] + (cy - cr.c[1]) * cr.n[1]) || 1; let q = cr.seme * 131 + (fuori > 0 ? 7 : 3); const rnd = () => hs(q++, 11, cr.seme);
      for (let e = 0, N = Math.round((mobile ? 13 : 20) * l * L / 0.1 * (0.4 + 1.2 * rnd())); e < N; e++) {
        const y0 = L * rnd(), dir = rnd() < 0.5 ? -1 : 1, len = Math.min(0.018 + 0.12 * rnd() ** 2, dir > 0 ? L - y0 : y0), t0 = tt(0.04 + 0.92 * rnd(), y0), w = 0.0020 + 0.0065 * rnd() ** 2, alz = Math.tan(0.03 + 0.22 * rnd() ** 2), sv = (rnd() - 0.5) * 0.035, K = 4, o = spa.p.length / 3; if (len < 0.01) continue;
        for (let k = 0; k <= K; k++) { const s = k / K, y = y0 + dir * len * s, t = t0 + sv * len * s, up = 0.0004 + len * alz * s * s, hw = w / 2 * (1 - 0.88 * s ** 1.4); for (const f of [-1, 1]) { const X = punta(cr, t + f * hw, y), a = fuori * up; spa.p.push(X[0] + cr.n[0] * a, -(X[1] + cr.n[1] * a), z0 + y); const nz = -dir * 2 * alz * s, m = Math.hypot(1, nz); spa.n.push(fuori * cr.n[0] / m, -fuori * cr.n[1] / m, nz / m); spa.uv.push(t + f * hw + cr.seme * 0.37 % 7 + 0.013, z0 + y + 0.02); spa.fu.push(fu[0], fu[1]); spa.tt.push(Math.min(0.9, Math.hypot(X[0], X[1]) / Rp(Math.atan2(X[1], X[0]), y))); } if (k) { const b = o + 2 * k; spa.i.push(b - 2, b - 1, b, b, b - 1, b + 1); } }
      }
    }
  });
  const geo = (D, more) => { if (!D.i.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(D.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(D.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(D.uv, 2)); for (const [k, m] of more) g.setAttribute(k, new THREE.Float32BufferAttribute(D[k], m)); g.setIndex(D.i); return g; };
  const testa = (O, su) => { const c = O.map((q) => new THREE.Vector2(q[0], q[1])), g = new THREE.BufferGeometry(), p = [], nr = [], ix = []; for (const q of O) { p.push(q[0], q[1], q[2]); nr.push(0, 0, su); } const neg = THREE.ShapeUtils.area(c) < 0; for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(c, [])) { const A = c[a], B = c[b], D = c[d], w = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x); if (w > 0 === su > 0) ix.push(a, b, d); else ix.push(a, d, b); } void neg; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setIndex(ix); return g; };
  return { corteccia: geo(cor, [['lz', 1]]), spacco: geo(spa, [['fu', 2], ['tt', 1]]), sotto: testa(orlo[0], -1), sopra: testa(orlo[1], 1) };
}

// ---------------------------------------------------------------- materiale della faccia spaccata
// specchiature: i raggi midollari di quercia, faggio, platano e acero si vedono come macchie lucide sulle facce che passano per il midollo: [quanto,
// alte lungo la fibra (m), larghe (m), tinta]
const SPECCHI = { 1: [0.30, 0.0026, 0.0075, 0.74], 2: [0.42, 0.017, 0.010, 1.22], 4: [0, 1, 1, 1], 7: [0.45, 0.0042, 0.006, 0.78], 10: [0.25, 0.0016, 0.004, 0.84] };
// U0: valori di legnoU della specie (sezione, corteccia, midollo, contorno); guad: quanto è più chiaro il legno visto di lato che di testa
// Visto di lato il legno è più chiaro e meno giallo che di testa, dove i vasi aperti mangiano la luce: rapporto fra il colore del legno piallato (stime da valori CIELAB tipici) e quello
// della sezione usata per le testate, a metà strada: tutto intero, sotto il cielo azzurrato della foto, diventava grigio
const LATO = [[1.26, 1.44, 1.62], [1.16, 1.28, 1.40], [1.24, 1.46, 1.70], [1.26, 1.50, 1.75], [1.24, 1.48, 1.70], [1.10, 1.17, 1.28], [1.10, 1.30, 1.50], [1.08, 1.22, 1.34], [1.12, 1.24, 1.40], [1.20, 1.48, 1.60], [1.08, 1.16, 1.28], [1.24, 1.42, 1.52]];
export function spaccatoMat({ kind, U0, r, nodi = [], guad = LATO[kind] || LATO[0], shaded }) {
  const S = SPECCHI[kind] || [0, 1, 1, 1], m = new THREE.MeshStandardMaterial({ roughness: 0.78, side: THREE.DoubleSide }), K = Array.from({ length: 10 }, (_, i) => { const q = nodi[i]; return q ? new THREE.Vector4(q.th, q.z, q.r, q.l) : new THREE.Vector4(0, 0, 0, 0); });
  const U = { sezT: U0.sezT, corT: U0.corT, corK: U0.corK, corTint: U0.corTint, sezR: U0.sezR, rad: { value: r }, fibT: load('tex/fibra.webp'), vnT: { value: noiseTile() }, spe: { value: new THREE.Vector4(...S) }, kn: { value: K }, nK: { value: Math.min(10, nodi.length) }, guad: { value: new THREE.Vector3(...guad) }, fe: { value: new THREE.Vector4(0, 0, -1, 0) } };
  m.userData.U = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fu; attribute float tt; varying vec3 vL, vAu, vAz; varying vec2 vF; varying float vTt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position; vF = uv; vTt = tt; vAu = normalize(normalMatrix * vec3(fu, 0.0)); vAz = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D sezT, corT, fibT; uniform vec4 corK, sezR, spe, kn[10], fe; uniform vec3 corTint, guad; uniform float rad; uniform int nK; varying vec3 vL, vAu, vAz; varying vec2 vF; varying float vTt;${VN_GLSL}`)
      .replace('#include <map_fragment>', `
  vec2 fsl; float frg = 0.80;
  {
    vec2 H = vL.xy; float z = vL.z;
    // nodi: la fibra ci gira attorno, e il ramo si vede tagliato per il lungo
    float kM = 0.0, kD = 9.0, kH = 0.0; vec2 tw = vec2(0.0);
    for (int i = 0; i < 10; i++) { if (i >= nK) break; vec4 k = kn[i]; vec2 d = vec2(cos(k.x), sin(k.x)); float ro = dot(H, d); if (ro < 0.0) continue; float w = k.z * (0.2 + 0.8 * min(1.0, ro / k.w)) * smoothstep(k.w + k.z, k.w - 0.3 * k.z, ro); vec2 q = vec2(H.x * d.y - H.y * d.x, z - k.y - 0.25 * (ro - k.w)); float e = length(q) / max(w, 1e-4); if (e < 1.0) kM = max(kM, 1.0 - smoothstep(0.90, 1.0, e)); kD = min(kD, e); float g = exp(-0.55 * max(0.0, abs(q.y) / max(w, 1e-4) - 0.6)) * exp(-0.8 * max(0.0, abs(q.x) / max(w, 1e-4) - 1.0)); kH = max(kH, g * step(1.0, e)); }
    float on = (vn2(vec2(vF.x * 34.0, z * 7.0)) - 0.5) * 0.0055 + (vn2(vec2(vF.x * 120.0, z * 16.0 + 9.0)) - 0.5) * 0.0016;
    float r0 = max(length(H), 1e-5), rs = r0 / max(vTt, 1e-4), tt = vTt, ta = tt + on / rs * smoothstep(1.0, 0.8, tt / corK.y);
    vec2 pc = H / r0 * min(ta / corK.y, 1.0), ps = pc + sezR.zw * (1.0 - dot(pc, pc)); ps /= max(1.0, length(ps));
    vec3 wood = texture2D(sezT, 0.5 + 0.5 * vec2(ps.x * sezR.x - ps.y * sezR.y, ps.x * sezR.y + ps.y * sezR.x)).rgb;
    vec3 lar = textureLod(sezT, 0.5 + 0.5 * vec2(ps.x * sezR.x - ps.y * sezR.y, ps.x * sezR.y + ps.y * sezR.x), 5.0).rgb; wood = mix(lar, wood, 0.75) * guad;
    // fibra: piastrella di 21 x 25 cm
    vec2 fu2 = vec2(z / 0.25, vF.x / 0.21 + 0.03 * vn2(vec2(z * 9.0, vF.x * 20.0))); vec4 f1 = texture2D(fibT, fu2), f2 = texture2D(fibT, fu2.xy * vec2(1.9, 2.3) + 0.37); fsl = ((f1.xy - 0.5) * 1.0 + (f2.xy - 0.5) * 0.55) * 2.0; float hh = f1.z * 0.65 + f2.z * 0.35;
    wood *= 0.62 + 0.78 * hh; wood *= 0.86 + 0.28 * vn2(vec2(vF.x * 900.0, z * 24.0)); wood *= 0.90 + 0.20 * vn2(vec2(vF.x * 26.0, z * 4.0));
    // specchiature: solo dove la faccia corre lungo i raggi
    if (spe.x > 0.0) { vec2 c1 = vec2(vF.x / spe.z, z / spe.y); float a = vn2(c1 + 3.0 * vn2(c1 * 0.21)), b = vn2(vec2(vF.x * 31.0, z * 13.0)), sp = smoothstep(0.66, 0.74, a * 0.75 + b * 0.38) * step(tt, corK.y); wood *= mix(vec3(1.0), vec3(spe.w), sp * spe.x * 2.0); frg -= 0.22 * sp; fsl *= 1.0 - 0.7 * sp; }
    // nodo: legno più denso e scuro, liscio; attorno la fibra è storta e più scura
    wood *= 1.0 - 0.22 * kH; if (kM > 0.0) { vec3 kc = lar * vec3(0.72, 0.52, 0.36) * (0.86 + 0.20 * sin(kD * 22.0) + 0.16 * vn2(vec2(vF.x * 1400.0, z * 1400.0))); wood = mix(wood, kc, kM); fsl *= 1.0 - 0.7 * kM; frg = mix(frg, 0.6, kM); }
    // corteccia vista di taglio
    float dep = (tt - corK.y) * rs + (vn2(vec2(z * 210.0, 3.0)) - 0.5) * 0.0016; if (dep > 0.0) { float v = 0.86 * (tt - corK.y) / (corK.z - corK.y); vec4 cs = texture2D(corT, vec2(z * corK.x / (6.2831853 * rad), (v + 0.05) / 1.05)); vec3 bc = cs.rgb * mix(corTint, vec3(1.0), smoothstep(0.45, 0.85, v)) * mix(0.35, 1.0, smoothstep(0.35, 0.65, cs.a)); bc = mix(bc, vec3(0.105, 0.082, 0.064) * (0.35 + 1.5 * min(dot(cs.rgb, vec3(0.3, 0.55, 0.15)), 1.0)), smoothstep(0.34, 0.60, v)); wood = mix(wood, bc * (0.75 + 0.5 * hh), smoothstep(0.0, 0.0007, dep)); frg = 0.92; }
    // dentro una crepa appena aperta entra poca luce
    if (fe.z >= 0.0) { float w = 2.0 * fe.z * max(0.0, fe.x - fe.y - (fe.x - z)) + 0.0003, d = fe.x - z; wood *= mix(0.05, 1.0, clamp(w / (w + 0.55 * d + 1e-4), 0.0, 1.0)); }
    diffuseColor.rgb = wood;
  }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = frg;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(normal - (vAz * fsl.x + vAu * fsl.y) * 1.25);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  ' + LEGNO_SPEC);
  };
  m.customProgramCacheKey = () => 'spaccato'; if (shaded) shaded(m); return m;
}

// ---------------------------------------------------------------- accetta da spacco
// Testa da 2,5 kg a cuneo (guance a 10 gradi nei primi 4 cm, poi 17: gli stessi numeri di spacco.js), manico di frassino dritto col collare di gomma sotto la
// testa. x: lungo il manico dal fondo, y: dalla parte del dorso (il filo è verso -y)
export const MZ = { L: 0.838, testa: 0.805, filo: 0.115, dorso: 0.075, basso: 0.055 };
export function mazzaMesh() {
  const G = new THREE.Group(), N = 14, P = [], I = [], xs = [0, 0.010, 0.026, 0.055, 0.11, 0.24, 0.42, 0.60, 0.72, 0.79, MZ.L], ry = [0.013, 0.0205, 0.0222, 0.0200, 0.0178, 0.0172, 0.0176, 0.0185, 0.0195, 0.0200, 0.0195], rz = [0.009, 0.0145, 0.0158, 0.0146, 0.0132, 0.0128, 0.0130, 0.0132, 0.0132, 0.0125, 0.0115];
  xs.forEach((x, i) => { for (let j = 0; j < N; j++) { const a = TAU * j / N; P.push(x, ry[i] * Math.cos(a), rz[i] * Math.sin(a)); if (i) { const c = i * N + j, d = i * N + (j + 1) % N; I.push(c - N, c, d, c - N, d, d - N); } } });
  { const c0 = P.length / 3, k = (xs.length - 1) * N; P.push(0, 0, 0, MZ.L, 0, 0); for (let j = 0; j < N; j++) I.push(c0, (j + 1) % N, j, c0 + 1, k + j, k + (j + 1) % N); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  // venature del manico e segni d'uso: calcolati nello shader
  const wood = new THREE.MeshStandardMaterial({ color: 0xb98d58, roughness: 0.55 }); wood.onBeforeCompile = (sh) => { sh.uniforms.vnT = { value: noiseTile() }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;' + VN_GLSL).replace('#include <map_fragment>', 'float gr = vn2(vec2(vW.y * 620.0 + 0.8 * vn2(vec2(vW.x * 9.0, 2.0)), vW.x * 7.0)), g2 = vn2(vec2(vW.z * 1500.0 + vW.y * 700.0, vW.x * 34.0)); diffuseColor.rgb *= (0.72 + 0.42 * gr) * (0.88 + 0.22 * g2); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.55, 0.47), smoothstep(0.30, 0.05, abs(vW.x - 0.16)) * 0.55 + smoothstep(0.16, 0.02, abs(vW.x - 0.56)) * 0.30);'); };
  // testa: sezioni da dorso a filo [y, mezza larghezza lungo il manico, mezzo spessore, lucido]
  const S = [[0.075, 0.0225, 0.0222, 0.7], [0.0715, 0.0252, 0.0250, 0.6], [0.040, 0.0258, 0.0260, 0.05], [0.004, 0.0262, 0.0258, 0], [-0.018, 0.0258, 0.0228, 0], [-0.036, 0.0262, 0.0182, 0.02], [-0.056, 0.0272, 0.0125, 0.10], [-0.073, 0.0285, 0.0074, 0.55], [-0.092, 0.0298, 0.0040, 0.85], [-0.108, 0.0308, 0.0013, 1], [-0.115, 0.0310, 0.0003, 1]], T = [], C = [], J = [], M = 24;
  S.forEach(([y, w, t, l], i) => { for (let j = 0; j < M; j++) { const a = TAU * (j + 0.5) / M, k = i < 4 ? 0.42 : 0.5, cx = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** k, cz = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** k; T.push(MZ.testa + w * cx, y + (y < -0.1 ? 0.005 * cx * cx : 0), t * cz); C.push(l, l, l); if (i) { const c = i * M + j, d = i * M + (j + 1) % M; J.push(c - M, d, c, c - M, d - M, d); } } });
  { const c = T.length / 3; T.push(MZ.testa, S[0][0], 0); C.push(0.7, 0.7, 0.7); for (let j = 0; j < M; j++) J.push(c, (j + 1) % M, j); }
  const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); t.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); t.setIndex(J); const u = t.toNonIndexed(); u.computeVertexNormals(); { const K = THREE.MathUtils.degToRad(35); void K; }
  const steel = new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.55 }); steel.onBeforeCompile = (sh) => { sh.uniforms.vnT = { value: noiseTile() }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 color; varying float vLu; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLu = color.x; vW = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLu; varying vec3 vW; float luc;' + VN_GLSL).replace('#include <map_fragment>', 'float n1 = vn2(vW.xy * 210.0 + vW.z * 90.0), n2 = vn2(vW.xy * vec2(900.0, 140.0) + 7.0); luc = smoothstep(0.32, 0.62, vLu + 0.45 * (n1 - 0.5) + 0.22 * (n2 - 0.5)); vec3 ver = vec3(0.030, 0.032, 0.034) * (0.75 + 0.6 * n1), acc = vec3(0.50, 0.50, 0.51) * (0.78 + 0.34 * n2); diffuseColor.rgb = mix(ver, acc, luc);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.62, 0.34, luc);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(0.12, 0.95, luc);'); };
  const gomma = new THREE.MeshStandardMaterial({ color: 0x17191a, roughness: 0.85 }), col = new THREE.CylinderGeometry(1, 1, 0.085, 18, 1).rotateZ(-Math.PI / 2).scale(1, 0.0232, 0.0168).translate(MZ.testa - 0.0265 - 0.0425, 0, 0);
  for (const [q, m] of [[g, wood], [u, steel], [col, gomma]]) { const o = new THREE.Mesh(q, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; G.add(o); } G.matrixAutoUpdate = false; return G;
}

// ---------------------------------------------------------------- schegge che saltano, e restano a terra
export class Schegge {
  constructor(scene, n = 70) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), g = new THREE.BufferGeometry(), a = [[-0.5, -0.5, 0], [-0.5, 0.5, 0.1], [0.12, 0.42, -0.1], [0.5, 0.05, 0.05], [0.2, -0.38, 0.08]], P = [], ix = []; for (const s of [-0.5, 0.5]) for (const q of a) P.push(q[0], q[1], s * (1 - 0.55 * Math.abs(q[0] + 0.1)) + q[2]); for (let i = 1; i < 4; i++) ix.push(0, i, i + 1, 5, 6 + i, 5 + i); for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; ix.push(i, i + 5, j, j, i + 5, j + 5); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); const G = g.toNonIndexed(); G.computeVertexNormals(); this.m = new THREE.InstancedMesh(G, m, n); this.m.count = 0; this.m.frustumCulled = false; this.m.castShadow = true; scene.add(this.m); this.L = []; this.n = n; this.i = 0; this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new V();
  }
  // k schegge da p con velocità attorno a v; col: colore del legno (lineare), cor: della corteccia
  lancia(p, v, k, col, cor, r = Math.random) {
    for (let j = 0; j < k; j++) { const l = 0.012 + 0.045 * r() ** 2.2, i = this.i++ % this.n, o = this.L[i] = { x: p[0] + (r() - 0.5) * 0.06, y: p[1] + 0.01 * r(), z: p[2] + (r() - 0.5) * 0.06, vx: v[0] * (0.4 + 0.9 * r()) + (r() - 0.5) * 2.2, vy: v[1] * (0.35 + 0.9 * r()), vz: v[2] * (0.4 + 0.9 * r()) + (r() - 0.5) * 2.2, ax: new V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), an: 6.28 * r(), w: (r() - 0.5) * 40, l, h: l * (0.10 + 0.16 * r()), d: l * (0.04 + 0.08 * r()), t: 0 }; const c = r() < 0.2 && cor ? cor : col, f = 0.75 + 0.45 * r(); this.m.setColorAt(i, new THREE.Color(c.r * f, c.g * f, c.b * f)); this.metti(i, o); }
    this.m.count = Math.min(this.n, this.i); if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true; this.vive = true;
  }
  metti(i, o) { this.m.setMatrixAt(i, this.M.compose(new V(o.x, o.y, o.z), this.q.setFromAxisAngle(o.ax, o.an), this.s.set(o.l, o.h, o.d))); }
  // suolo(x, z): quota dove si ferma (ceppo o terreno)
  tick(dt, suolo) {
    if (!this.vive) return; let v = false; this.L.forEach((o, i) => { if (o.f) return; v = true; o.t += dt; o.vy -= 9.81 * dt; const k = Math.exp(-dt * 0.9); o.vx *= k; o.vz *= k; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.an += o.w * dt; const y = suolo(o.x, o.z) + 0.003; if (o.y < y && o.vy < 0) { o.y = y; if (o.vy < -1.2) { o.vy *= -0.28; o.vx *= 0.5; o.vz *= 0.5; o.w *= 0.5; } else { o.f = true; o.ax.set(o.ax.x * 0.15, 1, o.ax.z * 0.15).normalize(); } } this.metti(i, o); }); this.m.instanceMatrix.needsUpdate = true; this.vive = v;
  }
  via() { this.L.length = 0; this.i = 0; this.m.count = 0; this.vive = false; }
}

// ---------------------------------------------------------------- segni dell'accetta sul ceppo: tacche sottili e scure, larghe come il filo
export class Segni {
  constructor(padre, n = 90) { const g = new THREE.BufferGeometry(), P = [], ix = [], k = 10; for (let i = 0; i <= k; i++) { const s = i / k - 0.5, w = 0.5 * Math.sqrt(Math.max(0, 1 - 4 * s * s)); P.push(s, 0, -w, s, 0, w); if (i) { const b = 2 * i; ix.push(b - 2, b - 1, b, b, b - 1, b + 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); this.m = new THREE.InstancedMesh(g, m, n); this.m.count = 0; this.m.frustumCulled = false; padre.add(this.m); this.n = n; this.i = 0; }
  // x, z e giro sul piano di sopra; w: larghezza della tacca
  metti(x, z, a, l, w, scuro) { const i = this.i++ % this.n; this.m.setMatrixAt(i, new THREE.Matrix4().compose(new V(x, 0.0008, z), new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), -a), new V(l, 1, w))); this.m.setColorAt(i, new THREE.Color(0.075, 0.05, 0.03).multiplyScalar(scuro)); this.m.count = Math.min(this.n, this.i); this.m.instanceMatrix.needsUpdate = true; if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true; }
}
void fascioGeo; void C2;
