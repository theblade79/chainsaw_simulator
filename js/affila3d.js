// Catena, barra, lima e morsa da vicino, per l'affilatura (affila.js). Tutto in millimetri, nel sistema della motosega: x verso la punta, y in su, z verso
// la frizione.
//
// Proporzioni delle maglie misurate su una foto di una catena da .325" (guida all'affilatura sul sito Stihl; dalla foto solo misure): distanza fra i ribattini
// 1,067 passi nella stessa maglia e 0,933 fra una e l'altra, maglia di collegamento lunga 1,87 passi con gli angoli smussati, ribattini larghi mezzo passo,
// limitatore a pinna, spigolo del dente a 0,93 passi dal centro dei ribattini. La sagoma vale per le altre catene in proporzione al passo.
// La faccia affilata del dente non è disegnata a mano: è il pezzo di cilindro che lascia la lima, con l'asse a un quarto di diametro sotto lo spigolo e girato
// di 30°. L'angolo di 60° sotto la piastra viene da lì.
import * as THREE from 'three';
import { noiseTile, fbmTile, VN_GLSL } from './luce.js';

const RD = Math.PI / 180, V3 = THREE.Vector3, cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
// Misure di ogni catena. TY: altezza dello spigolo sui ribattini (passi); df: diametro della lima (mm, tabella Stihl); cifra: quella stampata sul limitatore
export const CATENE = {
  piccola: { ty: 0.80, df: 4.0, sp: 1.3, cifra: '6' },
  media: { ty: 0.93, df: 5.2, sp: 1.5, cifra: '3' },
  grande: { ty: 0.93, df: 5.5, sp: 1.7, cifra: '4' }
};
// contorni in passi, x nel verso di marcia, y dal centro dei ribattini
const TELAIO = [[-0.95, -0.10], [-0.93, -0.22], [-0.84, -0.34], [-0.30, -0.35], [-0.17, -0.29], [0, -0.26], [0.17, -0.29], [0.30, -0.35], [0.80, -0.36], [0.93, -0.24], [1.0, -0.08], [1.0, 0.06], [1.045, 0.20], [1.06, 0.36], [1.02, 0.53], [0.92, 0.67], [0.80, 0.77], [0.70, 0.83], [0.655, 0.845], [0.615, 0.835], [0.60, 0.79], [0.615, 0.72], [0.665, 0.61], [0.715, 0.51], [0.725, 0.44], [0.70, 0.395], [0.64, 0.372], [0.50, 0.364], [-0.80, 0.364], [-0.92, 0.28], [-0.96, 0.10]];
const LEGAME = [[-0.935, -0.13], [-0.76, -0.35], [-0.30, -0.35], [-0.17, -0.27], [0.17, -0.27], [0.30, -0.35], [0.76, -0.35], [0.935, -0.13], [0.935, 0.12], [0.73, 0.332], [-0.73, 0.332], [-0.935, 0.12]];
const MOTRICE = [[-0.80, -0.30], [-0.40, -0.60], [0.40, -0.60], [0.80, -0.30], [0.80, 0.14], [0.62, 0.335], [0.30, 0.335], [0.22, 0.30], [-0.22, 0.30], [-0.30, 0.335], [-0.62, 0.335], [-0.80, 0.14]];

const piatta = (pts, th, z, bev = 0.12) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: th - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, z + bev); };
const liscia = (pts, giri = 1) => { for (let k = 0; k < giri; k++) { const o = []; pts.forEach((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]; const d = Math.hypot(b[0] - p[0], b[1] - p[1]), c = Math.hypot(a[0] - p[0], a[1] - p[1]); if (Math.min(c, d) < 0.35) { o.push(p); return; } const u = Math.min(0.12, c * 0.25), v = Math.min(0.12, d * 0.25); o.push([p[0] + (a[0] - p[0]) / c * u, p[1] + (a[1] - p[1]) / c * u], [p[0] + (b[0] - p[0]) / d * v, p[1] + (b[1] - p[1]) / d * v]); }); pts = o; } return pts; };
function unisci(L) {
  let nv = 0, ni = 0; for (const g of L) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const nomi = ['position', 'normal', 'zona', 'bordo', 'capo'], dim = { position: 3, normal: 3, zona: 1, bordo: 1, capo: 1 }, G = new THREE.BufferGeometry(), I = new Uint32Array(ni); let o = 0, q = 0;
  const A = Object.fromEntries(nomi.map((n) => [n, new Float32Array(nv * dim[n])]));
  for (const g of L) { const c = g.attributes.position.count; for (const n of nomi) { const a = g.attributes[n]; if (a) A[n].set(a.array.subarray ? a.array.subarray(0, c * dim[n]) : a.array, o * dim[n]); else if (n === 'zona') A[n].fill(g.zona || 0, o, o + c); else if (n === 'bordo') A[n].fill(9, o, o + c); } if (g.index) for (let i = 0; i < g.index.count; i++) I[q++] = g.index.array[i] + o; else for (let i = 0; i < c; i++) I[q++] = o + i; o += c; }
  for (const n of nomi) G.setAttribute(n, new THREE.BufferAttribute(A[n], dim[n])); G.setIndex(new THREE.BufferAttribute(I, 1)); return G;
}
const specchia = (g) => { const p = g.attributes.position.array, n = g.attributes.normal.array, I = g.index.array; for (let i = 2; i < p.length; i += 3) { p[i] = -p[i]; n[i] = -n[i]; } for (let i = 0; i < I.length; i += 3) { const v = I[i]; I[i] = I[i + 1]; I[i + 1] = v; } return g; };

// quote del dente di una catena (mm). m: scheda della motosega
export function quote(id, m) {
  const F = m.fis, P = F.pitch * 1e3, c = CATENE[id], TY = c.ty * P, sp = c.sp, z0 = F.gauge * 5e2 + 0.06, KZ = F.kerf * 5e2;
  return { P, TY, sp, z0, z1: z0 + sp, KZ, zi: -1.15, t: 0.82 * sp, rc: 1.05 * P / 9.32, hG: 0.364 * P, xH: -1.0 * P, L0: 1.12 * P, R: c.df / 2, df: c.df, yc: TY - c.df / 4, gauge: F.gauge * 1e3, bar: F.bar * 1e3, dMax: F.dMax };
}
// dove passa l'asse della lima quando tocca un dente lungo L con la faccia ad angolo th: x al bordo esterno del dente
export const asseLima = (q, L, th = 30) => q.xH + L + Math.sqrt(q.R * q.R - (q.df / 4) ** 2) / Math.cos(th * RD);

// Dente (parte che taglia). L: lunghezza della piastra, th: angolo della faccia, w: [acciaio da togliere al capo interno, all'esterno] in mm, seme: disegno delle tacche
export function dente(q, L, th, w, seme, lato) {
  const { TY, KZ, z1, z0, zi, t, rc, hG, xH, R, yc } = q, xe = xH + L, tg = Math.tan(th * RD), cs = Math.cos(th * RD), xc = asseLima(q, L, th);
  // sezione: fianco che si apre, spigolo raccordato, piastra. Punti esterni e interni appaiati
  const O = [], I = [], put = (a, b) => { O.push(a); I.push(b); }, yb = hG - 0.55 * q.sp;
  for (let i = 0; i <= 3; i++) { const k = i / 3; put([z1 + 0.02, mix(yb, hG + 0.5, k)], [z0 - 0.02, mix(yb, hG + 0.7, k)]); } // appena fuori dal telaio, così le due superfici non si confondono
  const yA = hG + 0.5, yB = TY - rc - 0.35, zB = KZ - 0.05; for (let i = 1; i <= 7; i++) { const k = i / 7, s = k * k * (3 - 2 * k); put([mix(z1 + 0.02, zB, s), mix(yA, yB, k)], [mix(z0 - 0.02, zB - t * 1.02, s), mix(yA + 0.2, TY - t - 0.75, k)]); }
  for (let i = 0; i <= 7; i++) { const a = i / 7 * Math.PI / 2; put([KZ - rc + rc * Math.cos(a), TY - rc + rc * Math.sin(a)], [KZ - t - 0.75 + 0.7 * Math.cos(a), TY - t - 0.7 + 0.7 * Math.sin(a)]); }
  for (let i = 1; i <= 7; i++) { const k = i / 7; put([mix(KZ - rc, zi, k), TY - 0.05 * k * k], [mix(KZ - t - 0.75, zi, k), TY - t + 0.12 * k]); }
  const n = O.length, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1]));
  // capo: 0 all'estremità interna della piastra, 1 in fondo al fianco. La lima lo vede come 0 interno, 1 spigolo esterno e fianco
  const capo = S.map((s) => 1 - s / S[n - 1]), rum = (u) => { const f = (k) => { const a = Math.sin((k + seme * 7.13) * 127.1) * 43758.5453; return a - Math.floor(a); }, i = Math.floor(u), k = u - i; return mix(f(i), f(i + 1), k * k * (3 - 2 * k)); };
  const cons = (c) => mix(w[0], w[1], cl(c / 0.55, 0, 1)), tacca = (c) => { const q0 = cons(c); return q0 < 0.05 ? 0 : (q0 - 0.05) * (1.7 * Math.max(0, rum(c * 17) - 0.45) + 0.8 * Math.max(0, rum(c * 46 + 9) - 0.5)); };
  const xf = (z, y, c) => { const h = cl(y - yc, -0.93 * R, 0.98 * R); return xc + (z - KZ) * tg - Math.sqrt(R * R - h * h) / cs - tacca(c); };
  const G = [];
  const pelle = (T, zona, verso, nx) => {
    const pos = [], brd = [], cap = [], idx = [];
    for (let i = 0; i < n; i++) { const [z, y] = T[i], x0 = xf(z, y, capo[i]), xr = xH + (y < hG + 1 ? 0.35 : 0) + 0.16 * (TY - y), su = cl((y - hG) / (TY - hG), 0, 1); for (let j = 0; j <= nx; j++) { const k = (j / nx) ** 1.7, x = mix(x0, xr, k), ind = Math.max(0, xe - x); pos.push(x, y - 0.1 * ind * su * su, z - 0.035 * ind * su); brd.push(x0 - x); cap.push(capo[i]); } }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < nx; j++) { const a = i * (nx + 1) + j, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    G.push(fai(pos, idx, zona, brd, cap, verso));
  };
  // verso: che cosa deve guardare la faccia (la normale di ogni vertice, o una direzione sola); se i triangoli guardano dall'altra parte si girano
  const fai = (pos, idx, zona, brd, cap, verso) => { let q0 = 0; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], P = (k, d) => pos[3 * k + d], ux = P(b, 0) - P(a, 0), uy = P(b, 1) - P(a, 1), uz = P(b, 2) - P(a, 2), vx = P(c, 0) - P(a, 0), vy = P(c, 1) - P(a, 1), vz = P(c, 2) - P(a, 2), D = verso.length > 3 ? verso.slice(3 * a, 3 * a + 3) : verso; q0 += (uy * vz - uz * vy) * D[0] + (uz * vx - ux * vz) * D[1] + (ux * vy - uy * vx) * D[2]; }
    if (q0 < 0) for (let i = 0; i < idx.length; i += 3) { const v = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = v; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('bordo', new THREE.Float32BufferAttribute(brd, 1)); g.setAttribute('capo', new THREE.Float32BufferAttribute(cap, 1)); g.zona = zona; return g; };
  pelle(O, 0, [0, 0.6, 0.8], 14); pelle(I, 2, [0, -0.6, -0.8], 8);
  { // faccia affilata: il solco della lima attraverso lo spessore. Normali esatte: verso l'asse della lima
    const m = 6, pos = [], nor = [], brd = [], cap = [], idx = [];
    for (let i = 0; i < n; i++) { const th0 = Math.hypot(O[i][0] - I[i][0], O[i][1] - I[i][1]); for (let j = 0; j <= m; j++) { const k = j / m, z = mix(O[i][0], I[i][0], k), y = mix(O[i][1], I[i][1], k), h = cl(y - yc, -0.93 * R, 0.98 * R), s = Math.sqrt(R * R - h * h); pos.push(xf(z, y, capo[i]) , y, z); nor.push(s / R * cs, -h / R, -s / R * Math.sin(th * RD)); brd.push(k * th0); cap.push(capo[i]); } }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = fai(pos, idx, 1, brd, cap, nor); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.push(g);
  }
  { // testa interna della piastra e retro
    const e = n - 1, nx = 8, pos = [], idx = [], b0 = []; for (let j = 0; j <= nx; j++) for (const T of [O, I]) { const [z, y] = T[e], x0 = xf(z, y, capo[e]), x = mix(x0, xH + 0.16 * (TY - y), j / nx), ind = Math.max(0, xe - x); pos.push(x, y - 0.1 * ind, z - 0.035 * ind); b0.push(9); }
    for (let j = 0; j < nx; j++) { const a = 2 * j; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } G.push(fai(pos, idx, 2, b0, b0, [0, 0, -1]));
    const p2 = [], i2 = [], b2 = []; for (let i = 0; i < n; i++) for (const T of [O, I]) { const [z, y] = T[i], su = cl((y - hG) / (TY - hG), 0, 1), x = xH + (y < hG + 1 ? 0.35 : 0) + 0.16 * (TY - y), ind = Math.max(0, xe - x); p2.push(x, y - 0.1 * ind * su * su, z - 0.035 * ind * su); b2.push(9); }
    for (let i = 0; i < n - 1; i++) { const a = 2 * i; i2.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } G.push(fai(p2, i2, 2, b2, b2, [-1, 0, 0]));
  }
  const g = unisci(G); return lato ? specchia(g) : g;
}

// ---- materiali. Il cielo della radura fa tutta la luce: metalli con graffi, unto e segatura fatti di rumore, senza immagini in più
const NT = { value: null }, FT = { value: null };
const GLSL = VN_GLSL + `
uniform sampler2D fbT; float fb(vec2 p) { return texture2D(fbT, p / 16.0).r; }
varying vec3 vQ; varying float vSeme;
// graffi sottili quasi paralleli: d direzione, f quanti per mm
float graffi(vec2 p, vec2 d, float f) { vec2 q = vec2(dot(p, d), dot(p, vec2(-d.y, d.x))); float a = vn2(vec2(q.x * 0.35, q.y * f)), b = vn2(vec2(q.x * 0.9 + 31.0, q.y * f * 2.3)); return a * 0.6 + b * 0.4; }`;
// Luce tolta dalle cose vicine: la lima (cilindro) e fino a 4 palle (dita, pugno). La luce viene da tutto il cielo, quindi l'ombra è l'angolo coperto
const OMB = { limA: { value: new THREE.Vector4(0, 1e4, 0, 1) }, limB: { value: new THREE.Vector4(1, 1e4, 0, 0) }, palle: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1e4, 0, 1)) } };
const OMBRA = `
uniform vec4 limA, limB, palle[4]; varying vec3 vPg;
float coperto(vec3 p, vec3 n) {
  vec3 ab = limB.xyz - limA.xyz, q = limA.xyz + ab * clamp(dot(p - limA.xyz, ab) / dot(ab, ab), 0.0, 1.0) - p; float d = length(q), k = 1.0;
  k *= 1.0 - 0.92 * clamp(limA.w / max(d, limA.w) * clamp(dot(n, q / d) * 1.1 + 0.08, 0.0, 1.0), 0.0, 1.0);
  for (int i = 0; i < 4; i++) { q = palle[i].xyz - p; d = length(q); float f = palle[i].w / max(d, palle[i].w); k *= 1.0 - 0.85 * f * f * clamp(dot(n, q / d) + 0.12, 0.0, 1.0); }
  return k;
}`;
function metallo(o, testa, corpo, colore = '') {
  const { ombra: _o, MF: _f, ...oo } = o, m = new THREE.MeshStandardMaterial(Object.assign({ metalness: 1, envMapIntensity: 1 }, oo)); NT.value = NT.value || noiseTile(); FT.value = FT.value || fbmTile();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { vnT: NT, fbT: FT }, OMB, o.userData && o.userData.U || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ, vPg; varying float vSeme;' + (testa ? '\nattribute float zona, bordo, capo; varying vec3 vZ;' : '')).replace('#include <begin_vertex>', `#include <begin_vertex>
  vQ = position; vPg = position; vSeme = 0.0;
  #ifdef USE_INSTANCING
    vPg = (instanceMatrix * vec4(position, 1.0)).xyz;
    vSeme = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.31) * 40.0;
  #endif
` + (testa ? '  vZ = vec3(zona, bordo, capo);' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL + (o.ombra === false ? '' : OMBRA) + (testa ? '\nvarying vec3 vZ; uniform vec4 usoU; uniform float semeU, segnoU, segnoY, versoU;' : '') + '\nfloat gRuv = 0.0, gOmb = 1.0; vec3 gNor = vec3(0.0);')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + corpo)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + gRuv, 0.06, 1.0);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + mat3(viewMatrix) * mat3(modelMatrixF) * gNor);')
      .replace('#include <opaque_fragment>', 'outgoingLight *= gOmb' + (o.ombra === false ? '' : ' * coperto(vPg, inverseTransformDirection(normal, viewMatrix))') + ';' + colore + '\n#include <opaque_fragment>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat4 modelMatrixF;'); s.uniforms.modelMatrixF = o.MF || MF;
  };
  m.customProgramCacheKey = () => 'aff' + corpo.length + '|' + colore.length + (testa ? 't' : '') + (o.ombra === false ? 'n' : ''); return m;
}
// orientamento del gruppo della catena nel mondo, per piegare le normali nel sistema della motosega
const MF = { value: new THREE.Matrix4() };
// legame e motrice: acciaio brunito, consumato sugli spigoli; in basso c'è l'olio con la segatura impastata
const BRUNITO = `
  { vec2 p = vQ.xy + vSeme; float g = graffi(p, vec2(0.96, 0.28), 11.0), u = fb(p * 0.55 + vSeme), alto = smoothstep(-3.2, 2.6, vQ.y);
    gRuv = 0.10 * (g - 0.5) - 0.16 * smoothstep(0.45, 0.7, u) * (1.0 - alto); diffuseColor.rgb *= mix(0.80, 1.15, smoothstep(0.2, 0.8, g * 0.35 + u * 0.65));
    float sp = smoothstep(0.80, 0.93, g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.35, 0.36), 0.22 * sp);
    float pasta = smoothstep(0.56, 0.74, fb(p * 1.3 + 7.0)) * (1.0 - smoothstep(-2.4, -0.4, vQ.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.042, 0.03), 0.8 * pasta); gRuv += 0.3 * pasta;
    gOmb = mix(0.32, 1.0, smoothstep(-3.4, 0.6, vQ.y)); gNor = 0.045 * vec3(vn2(p * 14.0) - 0.5, vn2(p * 14.0 + 17.0) - 0.5, 0.0); }`;
const CHIARO = `
  { vec2 p = vQ.xy + vSeme; float g = graffi(p, vec2(1.0, 0.05), 6.0), u = fb(p * 0.7 + vSeme); gRuv = 0.18 * (g - 0.4); diffuseColor.rgb *= mix(0.6, 1.1, smoothstep(0.2, 0.75, u * 0.5 + g * 0.5));
    gOmb = mix(0.35, 1.0, smoothstep(-1.5, 2.6, vQ.y)); gNor = 0.04 * vec3(vn2(p * 8.0) - 0.5, vn2(p * 8.0 + 9.0) - 0.5, 0.0); }`;
// Dente. usoU: x, y acciaio ancora da togliere ai due capi (mm), z, w quanto la lima ci è già passata (0-1, ai due capi)
const TAGLIENTE = `
  { float zo = vZ.x, b = vZ.y, c = vZ.z, k = clamp(c / 0.55, 0.0, 1.0), uso = mix(usoU.x, usoU.y, k), nuovo = smoothstep(0.0, 1.0, mix(usoU.z, usoU.w, k) * 1.25);
    vec2 p = vec2(vQ.x, vQ.y * 0.7 + vQ.z) + semeU * 3.1; float u = fb(p * 0.8), g = graffi(p, vec2(0.97, 0.22), 7.0);
    if (zo < 0.5) { // cromo: chiaro e liscio, opaco e brunito di resina dove striscia
      float res = smoothstep(0.42, 0.72, fb(p * 0.45 + 3.0)) * smoothstep(0.3, 3.5, b); diffuseColor.rgb = mix(vec3(0.62, 0.63, 0.64), vec3(0.30, 0.255, 0.20), 0.62 * res); gRuv = 0.10 + 0.20 * res + 0.16 * (g - 0.5);
      float rig = graffi(vec2(vQ.x, vQ.z), vec2(1.0, 0.0), 9.0); gRuv += 0.12 * smoothstep(0.55, 0.9, rig);
      float inc = 1.0 - smoothstep(0.07, 0.15, abs(vQ.x - segnoU - (abs(versoU) * versoU * vQ.z - 3.0) * 0.577)); inc *= step(segnoY, vQ.y); diffuseColor.rgb *= 1.0 - 0.72 * inc; gRuv += 0.3 * inc; }
    else if (zo < 1.5) { // faccia affilata: vecchia, grigia e sporca, o appena limata, coi segni della lima lungo lo spigolo
      float f = vn2(vec2(vQ.y * 9.0, semeU)) * 0.5 + vn2(vec2(vQ.y * 23.0, semeU + 5.0)) * 0.5; diffuseColor.rgb = mix(mix(vec3(0.27, 0.25, 0.225), vec3(0.16, 0.135, 0.11), smoothstep(0.4, 0.75, u)), vec3(0.80, 0.81, 0.83) * (0.80 + 0.30 * f), nuovo);
      gRuv = mix(0.30 + 0.15 * u, 0.02 + 0.10 * f, nuovo); gNor = vec3(0.0, (f - 0.5) * mix(0.10, 0.24, nuovo), 0.0); }
    else { diffuseColor.rgb = mix(vec3(0.20, 0.21, 0.225), vec3(0.09, 0.075, 0.06), smoothstep(0.45, 0.7, u)); gRuv = 0.25 + 0.15 * u; gOmb = 0.62; }
    gOmb *= mix(0.45, 1.0, smoothstep(2.6, 5.2, vQ.y));
    // spigolo tondo: riflette la luce, si vede un filo chiaro che a dente affilato non c'è (è così che lo si riconosce)
    if (zo < 1.5 && uso > 0.004) { float ru = vn2(vec2(c * 60.0 + semeU * 11.0, 3.0)), l = (0.13 + 4.2 * uso) * (0.65 + 0.7 * ru), q = 1.0 - smoothstep(0.55 * l, l, b); filoB = q * smoothstep(0.004, 0.02, uso); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93), filoB); gRuv = mix(gRuv, 0.22, filoB); }
  }`;

// Lima tonda: 200 mm di taglio, codolo, ghiera e manico di faggio. Asse lungo x locale, punta verso +x; l'origine è l'inizio del taglio. Il taglio è un'elica doppia
const TAGLIO = `
  { float a = atan(vQ.z, vQ.y) * rL, x = vQ.x; float l1 = sin(6.2832 * (x * 1.9 + a * 1.1)), l2 = sin(6.2832 * (x * 0.95 - a * 1.9)), fit = 1.0 - smoothstep(0.27, 0.55, max(fwidth(x) * 1.9, fwidth(a) * 1.1)), den = mix(0.42, smoothstep(-0.2, 0.9, l1) * 0.65 + smoothstep(0.1, 1.0, l2) * 0.35, fit), on = step(0.0, x) * step(x, 199.0);
    float pol = smoothstep(0.42, 0.75, fb(vec2(x * 0.12, a * 0.5)));
    diffuseColor.rgb = mix(vec3(0.42, 0.43, 0.44), mix(vec3(0.16, 0.165, 0.17), vec3(0.44, 0.45, 0.46), den), on); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.35, 0.34), 0.45 * pol * on); gRuv = mix(-0.08, 0.10 - 0.12 * den, on);
    vec3 rad = normalize(vec3(0.0, vQ.y, vQ.z)), tan = vec3(0.0, -rad.z, rad.y); gNor = fit * on * 0.34 * (cos(6.2832 * (x * 1.9 + a * 1.1)) * (vec3(-0.86, 0.0, 0.0) - 0.5 * tan) + 0.5 * cos(6.2832 * (x * 0.95 - a * 1.9)) * (vec3(-0.5, 0.0, 0.0) + 0.86 * tan)); }`;
const FAGGIO = `
  { float a = atan(vQ.z, vQ.y), f = fb(vec2(vQ.x * 0.05, a * 5.0)), v = vn2(vec2(vQ.x * 0.35, a * 24.0)), s = fb(vec2(vQ.x * 0.09 + 4.0, a * 1.4)); diffuseColor.rgb = mix(vec3(0.62, 0.43, 0.25), vec3(0.46, 0.29, 0.155), smoothstep(0.3, 0.75, f)) * mix(0.86, 1.05, v); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.10, 0.075), 0.6 * smoothstep(0.50, 0.74, s)); gRuv = 0.12 * (v - 0.5); }`;
export class Lima {
  constructor() {
    this.g = new THREE.Group(); this.mano = null; this.df = 0; const giro = (P, n = 26) => new THREE.LatheGeometry(P.map(([a, b]) => new THREE.Vector2(a, b)), n).rotateZ(-Math.PI / 2);
    this.rL = { value: 2.6 }; this.MF = { value: new THREE.Matrix4() }; const L0 = { ombra: false, MF: this.MF }, mt = metallo({ color: 0xffffff, roughness: 0.36, ...L0 }, false, TAGLIO), f = mt.onBeforeCompile; mt.onBeforeCompile = (s) => { f(s); s.uniforms.rL = this.rL; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float rL;'); }; this.mt = mt;
    this.corpo = new THREE.Mesh(new THREE.BufferGeometry(), mt); this.g.add(this.corpo);
    const gh = new THREE.Mesh(giro([[0.01, -40], [6.2, -40], [6.5, -39.4], [6.5, -26.5], [6.1, -26], [2.6, -25.8]]), metallo({ color: 0xc9b98a, roughness: 0.34, ...L0 }, false, 'gRuv = 0.25 * (graffi(vQ.xy, vec2(0.0, 1.0), 5.0) - 0.5); diffuseColor.rgb *= mix(0.6, 1.05, fb(vQ.xy * 0.5));'));
    const mn = new THREE.Mesh(giro([[0.01, -143], [6, -142.6], [10.5, -140.5], [12.6, -136], [13.4, -128], [12.8, -115], [11.2, -98], [10.2, -82], [10.0, -68], [9.4, -54], [7.9, -44], [6.7, -39.5]], 34), metallo({ color: 0xffffff, roughness: 0.55, metalness: 0, ...L0 }, false, FAGGIO)); this.g.add(gh, mn);
  }
  // mette la lima: punto della lima a s mm dal tallone in p, asse verso la punta a, lato 0/1 (di là è tutto allo specchio)
  metti(p, a, s, lato) {
    const y = new V3(0, 1, 0), z = new V3().crossVectors(a, y).normalize(), u = new V3().crossVectors(z, a); if (lato) z.negate(); const M = this.g.matrix.makeBasis(a, u, z); this.g.matrixAutoUpdate = false; M.setPosition(p.x - a.x * s, p.y - a.y * s, p.z - a.z * s); this.g.matrixWorldNeedsUpdate = true;
    this.MF.value.extractRotation(M); const A = OMB.limA.value, B = OMB.limB.value, R = this.df / 2; A.set(p.x - a.x * (s + 30), p.y - a.y * (s + 30), p.z - a.z * (s + 30), R); B.set(p.x + a.x * (200 - s), p.y + a.y * (200 - s), p.z + a.z * (200 - s), 0);
    const T = (i, x, yy, zz, r) => { const v = new V3(x, yy, zz).applyMatrix4(M); OMB.palle.value[i].set(v.x, v.y, v.z, r); }; if (this.mani && this.mani.visible) { T(0, 180, 4, -6, 15); T(1, 192, 52, -36, 34); T(2, 190, 95, -66, 30); T(3, -78, 2, 2, 30); } else for (let i = 0; i < 4; i++) OMB.palle.value[i].set(0, 1e4, 0, 1);
  }
  misura(df) { if (this.df === df) return; this.df = df; const R = df / 2; this.rL.value = R; this.corpo.geometry.dispose(); this.corpo.geometry = new THREE.LatheGeometry([[1.3, -28], [1.5, -14], [R * 0.82, -5], [R, 0], [R, 178], [R * 0.93, 196], [R * 0.82, 199.6], [0.01, 200]].map(([a, b]) => new THREE.Vector2(a, b)), 30).rotateZ(-Math.PI / 2); }
}

// Banco: morsa da ceppo che stringe la barra sotto il dente, e il ceppo. Dietro è fuori fuoco come in una ripresa da vicino: ogni punto del ceppo legge la
// trama in un cerchio largo quanto la sfocatura dell'obiettivo a quella distanza
export class Banco {
  constructor(tex) {
    this.g = new THREE.Group(); this.fuoco = { value: 0.42 }; this.aper = { value: 9 }; this.cen = { value: new THREE.Vector4(200, 0, 34, 22) }; const T = (u, c) => ({ value: tex(u, c) });
    const mU = 'uniform vec4 morU;'; const U = { sezT: T('tex/quercia_sez.jpg', true), relT: T('tex/taglio_testa.jpg'), trC: T('tex/trucioli_col.jpg', true), trN: T('tex/trucioli_nor.jpg'), trR: T('tex/trucioli_rango.png'), suoT: T('tex/suolo_muschio_col.jpg', true), fuoco: this.fuoco, aper: this.aper, cen: this.cen, latoC: this.lato = { value: 1 } }, m = this.mc = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { vnT: NT, fbT: FT }, OMB); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPg;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPg = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + VN_GLSL + OMBRA + `
uniform sampler2D fbT, sezT, relT, trC, trN, trR, suoT; uniform float fuoco, aper, latoC; uniform vec4 cen; vec3 nCep; float oCep;
float fb(vec2 p) { return texture2D(fbT, p / 16.0).r; }
// ceppo di quercia vecchio: legno ingrigito, anelli, spaccature a raggiera, segatura rimasta
vec4 ceppo(vec2 p, float b, out vec2 pend) {
  vec2 c = p - vec2(cen.x - 18.0, 46.0 * latoC); float r = length(c), an = atan(c.y, c.x), R = 236.0 + 9.0 * sin(an * 3.0 + 1.0) + 5.0 * sin(an * 7.0); vec2 uv = 0.5 + c / 480.0; float lod = log2(max(1.0, b * 2.1 * 0.7)); vec3 q = textureLod(sezT, uv, lod).rgb; float l = dot(q, vec3(0.35, 0.5, 0.15));
  float vec = fb(p * 0.045 + 5.0), mac = fb(p * 0.012 + 9.0); q = mix(q * vec3(0.72, 0.66, 0.60), vec3(l) * vec3(0.92, 0.80, 0.64), 0.45 + 0.35 * vec); q *= mix(0.62, 1.08, smoothstep(0.25, 0.75, mac)); q *= 0.90 + 0.22 * vn2(p * vec2(0.9, 5.0) * 0.35) * (1.0 - min(1.0, b * 0.5));
  vec4 rl = textureLod(relT, p / 150.0, log2(max(1.0, b * 5.0))); pend = (rl.rg - 0.5) * 1.5 * (1.0 - smoothstep(0.6, 4.0, b)); q *= 0.80 + 0.40 * rl.b;
  float cr = 0.0; for (int i = 0; i < 6; i++) { float a0 = float(i) * 1.07 + 0.35 * sin(float(i) * 5.1), da = abs(sin((an - a0) * 0.5 + 0.05 * (vn2(vec2(r * 0.05, float(i) * 9.0)) - 0.5))) * 2.0 * r, w = (0.4 + 3.4 * smoothstep(30.0, 230.0, r) * fract(float(i) * 0.618 + 0.3)) * step(cos(an - a0), 1.0) * smoothstep(-1.0, 0.2, cos(an - a0)); cr = max(cr, smoothstep(w + 0.5 + b * 0.7, max(0.0, w - 0.3 - b * 0.6), da) * smoothstep(12.0, 60.0, r) * min(1.0, w / (0.4 + b * 0.5))); } q *= 1.0 - 0.88 * cr;
  float den = smoothstep(0.42, 0.80, fb(p * 0.016 + 21.0)) * 0.62 + 0.10; vec2 su = p / 300.0; float cop = smoothstep(-0.06 - b * 0.02, 0.06 + b * 0.02, den - textureLod(trR, su, log2(max(1.0, b * 2.4))).r) * smoothstep(R, R - 25.0, r); vec3 tc = textureLod(trC, su, log2(max(1.0, b * 2.4))).rgb * vec3(0.80, 0.74, 0.66); q = mix(q, tc, 0.92 * cop); pend = mix(pend, (textureLod(trN, su, log2(max(1.0, b * 2.4))).rg - 0.5) * 0.9, cop);
  q *= vec3(1.12, 1.0, 0.82); return vec4(q, smoothstep(R + 1.5 + b * 0.5, R - 1.5 - b * 0.5, r));
}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  { float dist = vViewPosition.z, b = aper * abs(dist - fuoco) / max(dist, 0.05) * 1.35, g0 = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec4 s4 = vec4(0.0); vec2 pe = vec2(0.0), pd;
    for (int i = 0; i < 18; i++) { float k = float(i), rr = sqrt((k + 0.4) / 18.0) * b * 0.55, a = g0 + k * 2.39996; s4 += ceppo(vPg.xz + rr * vec2(cos(a), sin(a)), b * 0.36, pd); pe += pd; } s4 /= 18.0; pe /= 18.0;
    // oltre il bordo c'è il terreno, mezzo metro più giù: del tutto fuori fuoco
    vec3 su = textureLod(suoT, vPg.xz / 900.0 + 0.3, 5.2).rgb * 0.75; diffuseColor.rgb = mix(su, s4.rgb, s4.a); nCep = normalize(vec3(-pe.x, 1.0, -pe.y)); vec3 pq = vPg; vec2 dv = max(abs(pq.xz - cen.xy) - cen.zw, 0.0); oCep = mix(1.0, (1.0 - 0.72 * exp(-dot(dv, dv) / 700.0) - 0.20 * exp(-length(dv) / 55.0)) * (1.0 - 0.34 * exp(-abs(pq.z) / 42.0)), s4.a); }`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(nCep, 0.0)).xyz);').replace('#include <opaque_fragment>', 'outgoingLight *= oCep;\n#include <opaque_fragment>');
    }; m.customProgramCacheKey = () => 'affceppo';
    const g = new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2); this.top = new THREE.Mesh(g, m); this.top.frustumCulled = false; this.solo = new THREE.Scene(); this.solo.add(this.top); this.vecchio = true; this.img = null; // vecchio: va ridisegnato
    this.res = { value: new THREE.Vector2(1, 1) }; this.velo = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...OMB, img: { value: null }, res: this.res }, vertexShader: 'varying vec3 vPg; void main() { vPg = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: OMBRA + ' uniform sampler2D img; uniform vec2 res; void main() { gl_FragColor = vec4(texture2D(img, gl_FragCoord.xy / res).rgb * coperto(vPg, vec3(0.0, 1.0, 0.0)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.velo.frustumCulled = false; this.g.add(this.velo); this.morsa = new THREE.Group(); this.g.add(this.morsa);
    // ghisa verniciata a martellata, sbeccata sugli spigoli; vite e traversino lucidi
    this.ghisa = metallo({ color: 0x3d4a45, roughness: 0.42, metalness: 0.35, userData: { U: { morU: this.mor = { value: new THREE.Vector4(200, -30, 32, 34) } } } }, false, `
  { vec2 p = vQ.xy + vQ.zx * 0.7; float h = fb(p * 0.75), u = fb(p * 0.22 + 4.0), g = graffi(p, vec2(0.8, 0.6), 2.6); vec2 dd = abs(vec2(vQ.x - morU.x, vQ.y - morU.y)) - morU.zw; float bo = max(dd.x, dd.y), scr = smoothstep(0.0, 0.10, bo * 0.055 + 0.16 * (u - 0.5) + 0.10 * (g - 0.5) + 0.10 * (fb(p * 0.9 + 3.0) - 0.5) + 0.02); diffuseColor.rgb = mix(diffuseColor.rgb * mix(0.85, 1.15, fb(vQ.xy * 0.2 + vQ.z)), mix(vec3(0.30, 0.29, 0.28), vec3(0.20, 0.11, 0.06), smoothstep(0.4, 0.7, h)), scr); gRuv = 0.22 * scr - 0.16 * (h - 0.5); gNor = 0.30 * (1.0 - scr) * vec3(vn2(vQ.xy * 0.42 + vQ.z) - 0.5, vn2(vQ.xy * 0.42 + vQ.z + 31.0) - 0.5, 0.0); gOmb = mix(0.35, 1.0, smoothstep(-74.0, -36.0, vPg.y)); }`); { const f = this.ghisa.onBeforeCompile; this.ghisa.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + mU); }; }
    this.ferro = metallo({ color: 0xc4c5c6, roughness: 0.3 }, false, `
  { vec2 p = vec2(vQ.x + vQ.z, vQ.y); float u = fb(p * 0.6), g = graffi(p, vec2(0.7, 0.7), 5.0); gRuv = 0.3 * (u - 0.35) + 0.1 * (g - 0.5); diffuseColor.rgb = mix(diffuseColor.rgb * mix(0.65, 1.05, g), vec3(0.25, 0.15, 0.09), 0.55 * smoothstep(0.58, 0.72, u)); gOmb = mix(0.5, 1.0, smoothstep(-60.0, -20.0, vPg.y)); }`);
  }
  // ceppo e terreno in un'immagine: costano tanto e stanno fermi finché sta ferma la telecamera. M: posizione del gruppo nel mondo; k: nitidezza
  disegna(R, cam, M, env, giro, k = 0.6) {
    const v = R.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(64, Math.round(v.x * k)), h = Math.max(64, Math.round(v.y * k)); this.res.value.copy(v); if (!this.vecchio && this.img && this.img.width === w && this.img.height === h) return;
    if (!this.img) this.img = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); else if (this.img.width !== w || this.img.height !== h) this.img.setSize(w, h);
    this.top.matrixAutoUpdate = false; this.top.matrix.copy(M); this.top.matrixWorldNeedsUpdate = true; this.solo.environment = env; this.solo.environmentRotation.y = giro; const t = R.getRenderTarget(); R.setRenderTarget(this.img); R.clear(); R.render(this.solo, cam); R.setRenderTarget(t); this.velo.material.uniforms.img.value = this.img.texture; this.vecchio = false;
  }
  // x0: sotto quale punto della barra (mm); mezza: mezza altezza della barra; sp: spessore
  metti(x0, mezza, sp) {
    const key = [x0, mezza, sp].join(); if (this.key === key) return; this.key = key; for (const c of [...this.morsa.children]) { this.morsa.remove(c); c.geometry.dispose(); } const Y = -mezza - 44, w = 33, top = Math.min(6, mezza - 22), add = (g, m) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; this.morsa.add(q); return q; }; this.Y = Y; this.top.geometry.dispose(); this.top.geometry = this.velo.geometry = new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2).translate(x0, Y, 0); this.vecchio = true; this.cen.value.set(x0, 0, 40, 19); this.mor.value.set(x0, (top + Y) / 2, w - 0.5, (top - Y) / 2 - 0.5);
    const S = new THREE.Shape([[-w, Y + 22], [-w - 5, Y + 16], [-w - 5, Y - 2], [w + 5, Y - 2], [w + 5, Y + 16], [w, Y + 22], [w, top - 7], [w - 7, top], [-w + 7, top], [-w, top - 7]].map(([a, b]) => new THREE.Vector2(a, b))), jaw = () => new THREE.ExtrudeGeometry(S, { depth: 6.4, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelOffset: -0.8, bevelSegments: 2 });
    add(jaw().translate(x0, 0, sp / 2 + 0.9), this.ghisa); add(jaw().translate(x0, 0, -sp / 2 - 0.9 - 6.4), this.ghisa);
    const yv = -mezza - 15, giro = (P, n = 28) => new THREE.LatheGeometry(P.map(([a, b]) => new THREE.Vector2(a, b)), n).rotateX(-Math.PI / 2); // asse verso -z
    for (const s of [-1, 1]) { const b = giro([[0.01, 0], [11, 0], [11, 5.5], [10, 6.8], [6, 7], [6, 26], [5.4, 27], [0.01, 27]]); if (s > 0) b.rotateY(Math.PI); add(b.translate(x0, yv, s * (sp / 2 + 7.6)), this.ferro); }
    const t = giro([[0.01, -29], [4.2, -28], [4.8, -25.5], [4, -23], [2.6, -22], [2.6, 22], [4, 23], [4.8, 25.5], [4.2, 28], [0.01, 29]], 20).rotateY(Math.PI / 2).rotateZ(0.42); for (const s of [-1, 1]) add(t.clone().translate(x0, yv, s * (sp / 2 + 7.6 + 20)), this.ferro);
  }
}

// Limatura: granelli d'acciaio di due o tre decimi che cadono dal dente; qualcuno resta sulla catena e sul bordo della barra
export class Limatura {
  constructor(n = 260) {
    this.n = n; this.P = new Float32Array(n * 3).fill(1e5); this.v = new Float32Array(n * 3); this.t = new Float32Array(n); this.k = new Float32Array(n); this.i = 0; this.resto = 0; const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('k', new THREE.BufferAttribute(this.k, 1));
    this.px = { value: 5 }; this.g = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { px: this.px }, vertexShader: 'attribute float k; varying float vK; uniform float px; void main() { vK = k; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = max(1.0, px * (0.12 + 0.22 * fract(k * 7.3)) * 0.42 / max(0.05, -p.z)); }',
      fragmentShader: 'varying float vK; void main() { float s = step(0.86, vK); gl_FragColor = vec4(mix(vec3(0.045 + 0.10 * vK), vec3(0.62, 0.64, 0.66), s), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.g.frustumCulled = false; this.vivi = 0;
  }
  // q: quanti granelli; p: punto (mm), a: verso della lima
  getta(q, p, a) { this.resto += q; while (this.resto >= 1) { this.resto--; const i = this.i = (this.i + 1) % this.n, o = 3 * i, R = () => Math.random() - 0.5; this.P[o] = p.x + 1.6 * R(); this.P[o + 1] = p.y + 1.2 * R(); this.P[o + 2] = p.z + 3 * R(); this.v[o] = a.x * 70 + 90 * R(); this.v[o + 1] = 40 * R(); this.v[o + 2] = a.z * 70 + 90 * R(); this.t[i] = 1; this.k[i] = Math.random(); this.vivi = 1; } }
  // yR: quota della rotaia; hz: mezzo spessore di barra e catena; dx: di quanto è avanzata la catena (chi ci sta sopra va con lei)
  tick(dt, yR, hz, Y, dx = 0) {
    if (!this.vivi && !dx) return; let n = 0; const P = this.P, v = this.v; for (let i = 0; i < this.n; i++) { const o = 3 * i; if (this.t[i] === 1) { n++; v[o + 1] -= 9800 * dt; for (let c = 0; c < 3; c++) P[o + c] += v[o + c] * dt; const su = Math.abs(P[o + 2]) < hz; if (su && P[o + 1] < yR && P[o + 1] > yR - 12) { P[o + 1] = yR + 0.05; this.t[i] = Math.random() < 0.5 ? 2 : 0; } else if (P[o + 1] < Y) { P[o + 1] = Y + 0.05; this.t[i] = 3; } if (!this.t[i]) P[o] = 1e5; } else if (this.t[i] === 2 && dx) P[o] += dx; } this.vivi = n; this.geo.attributes.position.needsUpdate = this.geo.attributes.k.needsUpdate = true;
  }
  via() { this.P.fill(1e5); this.t.fill(0); this.vivi = 0; this.geo.attributes.position.needsUpdate = true; }
}

// Mani coi guanti e maniche, già in posa sulla lima (mani/mani_lima.py): destra a pugno sul manico, sinistra che tiene la punta fra pollice, indice e medio
export async function mani(ver, tex) {
  const b = await fetch(ver('model/mani_lima.bin')).then((r) => { if (!r.ok) throw new Error('mani'); return r.arrayBuffer(); }), n = new DataView(b).getUint32(4, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), nv = h.nv; let o = 8 + n;
  const pr = (T, c) => { const a = new T(b.slice(o, o + c * T.BYTES_PER_ELEMENT)); o += c * T.BYTES_PER_ELEMENT; return a; }, p16 = pr(Uint16Array, nv * 3), n16 = pr(Int16Array, nv * 3), u16 = pr(Uint16Array, nv * 2), ix = pr(Uint16Array, h.nf * 3), ao = pr(Uint8Array, nv), pos = new Float32Array(nv * 3);
  for (let i = 0; i < nv * 3; i++) pos[i] = (h.min[i % 3] + h.dim[i % 3] * p16[i] / 65535) * 1e3; const A = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(n16, 3, true), uv: new THREE.BufferAttribute(u16, 2, true), aoM: new THREE.BufferAttribute(ao, 1, true) };
  const mat = (o2, ny) => { const m = new THREE.MeshStandardMaterial({ metalness: 0, ...o2 }); m.normalScale.set(1, ny); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aoM; varying float vAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vAo = aoM;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;').replace('#include <opaque_fragment>', 'outgoingLight *= mix(0.10, 1.0, pow(vAo, 1.15));\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'affmani'; return m; };
  const M = { guanto: mat({ map: tex('tex/op_guanto_col.jpg', true), normalMap: tex('tex/op_guanto_nor.jpg'), roughness: 0.86 }, 1), manica: mat({ map: tex('tex/op_giacca_col.jpg', true), normalMap: tex('tex/op_giacca_nor.jpg'), roughness: 1, side: THREE.DoubleSide }, -1) }, G = new THREE.Group(); G.name = 'mani';
  for (const q of h.parti) { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new THREE.BufferAttribute(ix.slice(q.i0, q.i0 + q.ni), 1)); const m = new THREE.Mesh(g, M[q.tipo]); m.name = q.nome + ' ' + q.tipo; m.frustumCulled = false; G.add(m); } return G;
}

export class CatenaVicina {
  constructor(tex) {
    this.tex = tex; this.g = new THREE.Group(); this.g.name = 'affilatura'; this.g.scale.setScalar(1e-3); this.cat = new THREE.Group(); this.g.add(this.cat); this.den = [[], []]; this.memo = new Map(); this.id = null;
    this.mat = {
      legame: metallo({ color: 0x6d757f, roughness: 0.54 }, false, BRUNITO), motrice: metallo({ color: 0xa3a4a3, roughness: 0.44 }, false, CHIARO), rib: metallo({ color: 0xd2d3d4, roughness: 0.2 }, false, 'gRuv = 0.22 * (fb(vQ.xy * 1.4 + vSeme) - 0.35); diffuseColor.rgb *= mix(0.72, 1.08, fb(vQ.xy * 0.8 + vSeme)); gOmb = mix(0.55, 1.0, smoothstep(-2.0, 1.2, vQ.y));'),
      telaio: metallo({ color: 0x8794a3, roughness: 0.4 }, false, BRUNITO), rotaia: metallo({ color: 0xb9bcbf, roughness: 0.34 }, false, 'float gg = graffi(vQ.xz, vec2(1.0, 0.0), 8.0); gRuv = 0.25 * (gg - 0.5); diffuseColor.rgb *= mix(0.6, 1.1, gg) * mix(1.0, 0.45, smoothstep(0.45, 0.7, fb(vQ.xz * 0.4)));'),
      buio: new THREE.MeshStandardMaterial({ color: 0x0c0b0a, roughness: 0.9 })
    };
    // la catena un po' unta: riflessi più bassi in basso
  }
  // m: scheda, P: percorso della catena, B: misure della trama della barra, map: trama della barra
  monta(id, m, P, B, map) {
    if (this.id === id) return; this.id = id; for (const c of [this.lati, this.rot]) if (c) { this.g.remove(c); c.geometry.dispose(); } for (const c of [...this.cat.children]) { this.cat.remove(c); c.geometry.dispose(); if (c.isInstancedMesh) c.dispose(); } this.den = [[], []]; for (const g of this.memo.values()) g.dispose(); this.memo.clear();
    const q = this.q = quote(id, m), p = q.P, sc = (L, ky = 1) => L.map(([x, y]) => [x * p, (y > 0.364 ? 0.364 + (y - 0.364) * ky : y) * p]), N = 22; this.P = P; this.m = m; this.dls = 2 * m.fis.pitch; this.ndl = m.fis.links; this.giro = this.ndl * this.dls; this.kP = P.tot / this.giro;
    // piano dei ribattini: più alto di quello del disegno da lontano, perché le maglie poggino sulle rotaie
    this.r = 2.3 * m.out / 6.55e-3; this.su = 0.35 * p - this.r; const ky = (q.TY / p - 0.364) / (0.93 - 0.364) * (q.TY - q.dMax - 0.364 * p) / (0.481 * p * (q.TY / p - 0.364) / (0.93 - 0.364));
    const inst = (g, mat, n) => { const o = new THREE.InstancedMesh(g, mat, n); o.frustumCulled = false; this.cat.add(o); return o; };
    const rib = (() => { const r = 0.232 * p, h = 0.066 * p, L = [[r * 1.10, 0], [r * 1.10, h * 0.16], [r, h * 0.34], [r * 0.97, h * 0.62], [r * 0.78, h * 0.86], [r * 0.45, h * 0.98], [0.001, h]].map(([a, b]) => new THREE.Vector2(a, b)); return new THREE.LatheGeometry(L, 28).rotateX(Math.PI / 2); })();
    const leg = piatta(liscia(sc(LEGAME)), q.sp, q.z0, 0.16), tel = piatta(liscia(sc(TELAIO, ky)), q.sp, q.z0, 0.18), mot = piatta(liscia(sc(MOTRICE)), q.gauge, -q.gauge / 2, 0.14);
    const flip = (g) => { const h = g.index ? g.toNonIndexed() : g.clone(), a = h.attributes.position.array, n = h.attributes.normal.array; for (let i = 2; i < a.length; i += 3) { a[i] = -a[i]; n[i] = -n[i]; } for (let i = 0; i < a.length; i += 9) for (const A of [a, n]) for (let k = 0; k < 3; k++) { const v = A[i + k]; A[i + k] = A[i + 3 + k]; A[i + 3 + k] = v; } return h; };
    this.I = { mot: inst(mot, this.mat.motrice, N), leg: [inst(leg, this.mat.legame, N), inst(flip(leg), this.mat.legame, N)], tel: [inst(tel, this.mat.telaio, N), inst(flip(tel), this.mat.telaio, N)], rib: [inst(rib, this.mat.rib, 2 * N), inst(flip(rib), this.mat.rib, 2 * N)] };
    this.barra(B, map); this.uso = {};
  }
  barra(B, map) {
    const { P, q, m } = this, n = 90, x0 = 0.07, x1 = P.xt - 0.002, b = q.bar / 2, gola = q.gauge / 2 + 0.12, Y0 = 0, pos = [], uv = [], idx = [], pr = [], ir = [], r = this.r;
    for (let i = 0; i <= n; i++) { const x = mix(x0, x1, i / n), y = P.h(x) * 1e3 - r; for (const [z, yy] of [[-b, y - 0.35], [-b, -y + 0.35], [b, y - 0.35], [b, -y + 0.35]]) { pos.push(x * 1e3, yy, z); const v = 0.25 + yy / 1e3 / B.v * 0.25; uv.push((x - B.u0) / (B.u1 - B.u0), z > 0 ? 0.5 + v : v); }
      for (const s of [-1, 1]) for (const [z, yy] of [[b, y - 0.35], [b - 0.12, y - 0.06], [b - 0.4, y], [gola + 0.15, y], [gola, y - 0.15], [gola, y - 6]]) pr.push(x * 1e3, yy, s * z); }
    for (let i = 0; i < n; i++) { const a = 4 * i; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5, a + 2, a + 3, a + 6, a + 3, a + 7, a + 6); for (let k = 0; k < 5; k++) { const c = 12 * i + k; ir.push(c, c + 1, c + 12, c + 1, c + 13, c + 12); const d = c + 6; ir.push(d, d + 12, d + 1, d + 1, d + 12, d + 13); } }
    const mk = (p, I, u) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
    // vernice chiara graffiata, consumata fino all'acciaio lungo la rotaia, con l'olio che cola
    if (!this.mat.barra) this.mat.barra = metallo({ color: 0xffffff, roughness: 0.5, metalness: 0.25 }, false, `
  { vec2 p = vQ.xy; float g = graffi(p, vec2(1.0, 0.03), 3.0), g2 = graffi(p, vec2(0.9, 0.42), 2.2), alto = vQ.y, u = fb(p * 0.16), c = fb(vec2(p.x * 0.9, p.y * 0.12)); vec3 ver = vec3(0.60, 0.60, 0.575) * mix(0.80, 1.06, fb(p * 0.05 + 3.0)); ver = mix(ver, vec3(0.24, 0.21, 0.17), 0.42 * smoothstep(0.50, 0.85, fb(vec2(p.x * 0.03, p.y * 0.16) + 11.0)));
    float nudo = smoothstep(bordoU - 3.4 - 2.2 * u, bordoU - 1.2, alto) + 0.55 * smoothstep(0.80, 0.93, g) + 0.35 * smoothstep(0.84, 0.95, g2), olio = smoothstep(0.50, 0.78, c) * smoothstep(bordoU - 8.0 - 26.0 * u, bordoU - 1.0, alto) * mix(0.25, 1.0, smoothstep(0.35, 0.65, fb(p * 0.05 + 17.0))); nudo = clamp(nudo, 0.0, 1.0);
    diffuseColor.rgb = mix(ver, vec3(0.45, 0.455, 0.46) * (0.7 + 0.5 * g), nudo); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.40, 0.33, 0.25), 0.75 * olio); gRuv = -0.22 * olio + 0.1 * (g - 0.5) - 0.08 * nudo; metalV = mix(0.05, 0.95, nudo); gOmb = mix(1.0, 0.5, smoothstep(bordoU - 1.6, bordoU, alto)); }`);
    const old = this.mat.barra.onBeforeCompile; if (!this.bU) { this.bU = { value: 30 }; this.mat.barra.onBeforeCompile = (s) => { old(s); s.uniforms.bordoU = this.bU; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float bordoU; float metalV = 0.0;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalV;'); }; }
    this.lati = new THREE.Mesh(mk(pos, idx, uv), this.mat.barra); this.rot = new THREE.Mesh(mk(pr, ir), this.mat.rotaia); this.g.add(this.lati, this.rot);
  }
  // punto (mm) e angolo della catena a s metri lungo il giro
  at(s, o) { const P = this.P, u = ((s / this.giro) % 1 + 1) % 1 * P.N, i = Math.min(P.N - 1, u | 0), f = u - i; o.a = P.A[i] + (P.A[i + 1] - P.A[i]) * f; const c = Math.cos(o.a), z = Math.sin(o.a); o.x = (P.X[i] + (P.X[i + 1] - P.X[i]) * f) * 1e3 - z * this.su; o.y = (P.Y[i] + (P.Y[i + 1] - P.Y[i]) * f) * 1e3 + c * this.su; return o; }
  // s (m) a cui la rotaia di sopra è a x (m)
  sDi(x) { const P = this.P; let a = 0, b = Math.floor(P.N * 0.5); while (b - a > 1) { const c = (a + b) >> 1; if (P.X[c] < x && P.Y[c] > 0) a = c; else b = c; } return (a + (x - P.X[a]) / Math.max(1e-9, P.X[b] - P.X[a])) / P.N * this.giro; }
  // fase della catena che porta il dente j col filo a x0 (m)
  fase(j, x0, L) { const q = this.q; return this.sDi(x0) - (2 * j + 0.5) * this.dls - (q.xH + L - 1.2) * 1e-3; }
  // disegna le maglie attorno a x0. fase: metri; filo: stato dei denti (filo.js); fresco(j): [quanto è già passata la lima ai due capi]
  posa(fase, x0, filo, fresco) {
    const s0 = this.sDi(x0) - fase, k0 = Math.round(s0 / this.dls), n = this.ndl, o = {}, d = _d, I = this.I, c = { mot: 0, leg: [0, 0], tel: [0, 0], rib: [0, 0] }, usati = [0, 0], q = this.q, nd = filo.n;
    const put = (m, i, x, y, a, z = 0) => { d.position.set(x, y, z); d.rotation.set(0, 0, a); d.updateMatrix(); m.setMatrixAt(i, d.matrix); };
    for (let k = k0 - 8; k <= k0 + 8; k++) {
      this.at(k * this.dls + fase, o); put(I.mot, c.mot++, o.x, o.y, o.a);
      this.at((k + 0.5) * this.dls + fase, o); const w = ((k % n) + n) % n, j = w % 2 === 0 && w < 2 * nd ? w / 2 : -1, l = j >= 0 ? filo.lato(j) : -1, ca = Math.cos(o.a), sa = Math.sin(o.a);
      for (const s of [0, 1]) { const T = l === s ? I.tel : I.leg, C = l === s ? c.tel : c.leg; put(T[s], C[s]++, o.x, o.y, o.a); for (const e of [-0.5335, 0.5335]) put(I.rib[s], c.rib[s]++, o.x + ca * e * q.P, o.y + sa * e * q.P, o.a, (s ? -1 : 1) * (q.z1 - 0.02)); }
      if (j >= 0) this.dente(l, usati[l]++, j, filo, fresco ? fresco(j) : null, o);
    }
    I.mot.count = c.mot; for (const s of [0, 1]) { I.leg[s].count = c.leg[s]; I.tel[s].count = c.tel[s]; I.rib[s].count = c.rib[s]; for (let i = usati[s]; i < this.den[s].length; i++) this.den[s][i].visible = false; } for (const m of [I.mot, ...I.leg, ...I.tel, ...I.rib]) m.instanceMatrix.needsUpdate = true;
  }
  dente(l, i, j, filo, fr, o) {
    let e = this.den[l][i]; if (!e) { const U = { usoU: { value: new THREE.Vector4() }, semeU: { value: 0 }, segnoU: { value: this.q.xH + 4 }, segnoY: { value: this.q.TY - 1.3 }, versoU: { value: l ? -1 : 1 } }, mat = metallo({ color: 0xffffff, roughness: 0.2, userData: { U } }, true, TAGLIENTE); const f = mat.onBeforeCompile; mat.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('float gRuv = 0.0', 'float filoB = 0.0, gRuv = 0.0').replace('outgoingLight *= gOmb;', 'outgoingLight *= gOmb; outgoingLight += filoB * 0.55;'); }; e = new THREE.Mesh(new THREE.BufferGeometry(), mat); e.U = U; e.frustumCulled = false; this.cat.add(e); this.den[l][i] = e; }
    const w = [filo.a[j] * 1.5e-3, filo.b[j] * 1.5e-3], key = j + '|' + filo.L[j].toFixed(3) + '|' + filo.ang[j].toFixed(1) + '|' + w.map((v) => v.toFixed(2)).join(); let g = this.memo.get(j); if (!g || g.key !== key) { if (g) g.dispose(); g = dente(this.q, filo.L[j], filo.ang[j], w, j + 1, l); g.key = key; this.memo.set(j, g); }
    e.geometry = g; e.visible = true; e.position.set(o.x, o.y, 0); e.rotation.z = o.a; e.U.usoU.value.set(w[0], w[1], fr ? fr[0] : 0, fr ? fr[1] : 0); e.U.semeU.value = j * 1.37 + l; e.U.segnoU.value = this.q.xH + 4; e.U.segnoY.value = this.q.TY - 1.3;
  }
  mondo() { this.cat.updateWorldMatrix(true, false); MF.value.extractRotation(this.cat.matrixWorld); }
}
const _d = new THREE.Object3D();
