// Quello che copre il terreno del bosco visto da vicino: foglie secche, rametti, pigne, sassi (i rami spezzati stanno in bosco.js, scatter). Attorno a chi guarda, fino a 6 metri: più in là bastano le foto del terreno.
// Ogni metro quadro ha le sue cose, sempre le stesse (il caso dipende da dove si trova), così si va e si torna e sono ancora lì; chi trascina un tronco le sposta (spazza).
// Foglie: foto di foglie secche vere (ambientCG LeafSet 008, 011, 012 e 028, CC0; tools/foglie_secche.py). Quante per metro quadro: stime da foto di boschi misti in inverno.
import * as THREE from 'three';
import { SKY_GLSL, TURN } from './luce.js';
import { isBroad } from './forma.js';
import { SHADE, SHADE_GLSL } from './sawdust.js';
const V = THREE.Vector3, N = 13, R0 = 4.9, R1 = 6.1, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new V(), s3 = new V(), Y = new V(0, 1, 0), X = new V(1, 0, 0), c3 = new THREE.Color();
// pezzi per metro quadro
const QUANTI = { foglie: 21, rametti: 6, pigne: 1, sassi: 1 }, ATL = [1024, 633];
// dove stanno nell'immagine [x, y, larghezza, altezza], picciolo in basso
const Q = [[0, 0, 113, 249], [115, 0, 112, 246], [834, 0, 105, 200], [0, 251, 104, 200], [106, 251, 104, 200], [212, 251, 101, 198], [315, 251, 87, 197], [404, 251, 87, 196]], B = [[229, 0, 96, 243], [534, 0, 92, 231], [493, 251, 103, 191], [684, 251, 97, 186]], D = [[327, 0, 99, 237], [428, 0, 104, 236], [628, 0, 101, 230], [598, 251, 84, 188], [0, 453, 90, 180], [191, 453, 97, 173]], A = [[731, 0, 101, 207], [783, 251, 98, 186], [883, 251, 96, 183], [92, 453, 97, 176], [290, 453, 96, 154]];
// per specie: foglie, lunghezza col picciolo (m), tinta
const SECCHE = { 1: [[...D, B[2]], 0.088, [1, 0.94, 0.86]], 2: [Q, 0.105, [0.95, 0.95, 0.95]], 4: [D, 0.155, [1.1, 1.0, 0.82]], 5: [B, 0.05, [0.8, 0.85, 0.8]], 6: [B, 0.095, [0.85, 0.8, 0.8]], 7: [A, 0.19, [1, 1, 0.95]], 8: [B, 0.058, [1.05, 1.05, 0.85]], 10: [A, 0.15, [0.9, 0.9, 0.92]], 11: [B, 0.042, [0.95, 1, 0.8]] };

const caso = (i, j, s) => { let h = (i * 374761393 + j * 668265263 + s * 974634777) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); let a = (h ^ (h >>> 16)) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// foglia: accartocciata, i bordi su e la punta che si alza. Lunga 1 lungo z (picciolo a z = 0,5)
function foglia() { const g = new THREE.PlaneGeometry(1, 1, 2, 2).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.75 * x * x + 0.34 * z * z * (z < 0 ? 1.7 : 0.6) + 0.5 * x * z * (x > 0 ? 1 : 0.4)); } g.computeVertexNormals(); return g; }
// rametto: un cilindro storto lungo 1, con un moncone di lato
export function rametto(lati, tratti, seme, moncone) {
  const R = caso(seme, 3, 7), P = [], I = [], A = Array.from({ length: tratti + 1 }, (_, i) => { const t = i / tratti; return [t - 0.5, 0.035 * Math.sin(t * 5 + seme), 0.06 * Math.sin(t * 3.4 + 2 * seme) + 0.02 * (R() - 0.5), 1 - 0.55 * t]; });
  const tubo = (Q) => { const b = P.length / 3; Q.forEach(([x, y, z, r], i) => { for (let j = 0; j < lati; j++) { const a = 2 * Math.PI * j / lati; P.push(x, y + r * 0.012 * Math.sin(a), z + r * 0.012 * Math.cos(a)); if (i < Q.length - 1) { const k = b + i * lati + j, n = b + i * lati + (j + 1) % lati; I.push(k, k + lati, n, n, k + lati, n + lati); } } }); };
  tubo(A); if (moncone) { const [x, y, z, r] = A[Math.floor(tratti * 0.55)]; tubo([[x, y, z, r * 0.6], [x + 0.06, y + 0.012, z + 0.05, r * 0.5], [x + 0.13, y + 0.018, z + 0.12, r * 0.3]]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function sasso() { const g = new THREE.SphereGeometry(1, 8, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.8 + 0.16 * Math.sin(v.x * 2.3 + 1) * Math.cos(v.z * 2.9) + 0.1 * Math.sin(4 * v.y + 3 * v.x + 1) * Math.sin(3.1 * v.z + 2) + 0.045 * Math.sin(9 * v.x + 7 * v.z) * Math.cos(8 * v.y); p.setXYZ(i, v.x * k, v.y * k * 0.7, v.z * k * 0.78); } g.computeVertexNormals(); return g; }
// pigna d'abete rosso: un fuso con le squame a spirale. Lunga 1 lungo x
function pigna() {
  const P = [], I = [], na = 6, nl = 7; for (let i = 0; i <= nl; i++) for (let j = 0; j < na; j++) { const t = i / nl, r = 0.135 * Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.045 + 0.94 * t)), 0.62), sq = (i + j) % 2 ? 1.16 : 0.84, a = 2 * Math.PI * (j + 0.34 * i) / na; P.push(t - 0.5 + (sq > 1 ? 0.018 : 0), r * sq * Math.sin(a), r * sq * Math.cos(a)); }
  for (let i = 0; i < nl; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na; I.push(a, a + na, b, b, a + na, b + na); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const h = g.toNonIndexed(); h.computeVertexNormals(); return h;
}

// luce del cielo nei vertici; oltre R0 rimpiccioliscono e spariscono. fo: uniform con dove guarda chi guarda
function luce(sh, fo, foglie, sassi) {
  Object.assign(sh.uniforms, TURN, SHADE, { fo }); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform vec2 fo; ${foglie ? 'attribute vec4 dove; ' : ''}${SKY_GLSL}${SHADE_GLSL}`).replace('#include <uv_vertex>', foglie ? '#include <uv_vertex>\n  vMapUv = dove.xy + uv * dove.zw;' : '#include <uv_vertex>')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
  { float d = distance(instanceMatrix[3].xz, fo), k = 1.0 - smoothstep(${R0.toFixed(1)}, ${R1.toFixed(1)}, d); transformed *= k; vec3 nn = normalize(mat3(instanceMatrix) * normal); ${foglie ? 'nn *= nn.y < 0.0 ? -1.0 : 1.0;' : ''} ${sassi ? 'vColor.rgb = mix(vColor.rgb, vec3(0.045, 0.062, 0.018), smoothstep(0.35, 0.85, nn.y + 0.5 * sin(position.x * 5.0 + instanceMatrix[3].x * 9.0) * cos(position.z * 4.0)) * step(0.45, fract(instanceMatrix[3].z * 7.3)));' : ''} { vec4 w = modelMatrix * vec4(instanceMatrix[3].xyz, 1.0); vColor.rgb *= contactShade(w.xz); } vColor.rgb *= skyD(normalize(mat3(modelMatrix) * nn)) * (${foglie ? '0.82 + 0.18' : '0.42 + 0.58'} * smoothstep(-0.9, 0.4, nn.y)); }`);
  if (foglie) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
  vec4 f = texture2D(map, vMapUv); diffuseColor.a *= f.a; diffuseColor.rgb *= f.rgb * (gl_FrontFacing ? 1.0 : 1.12);`);
}

export class Lettiera {
  // o: { tex(percorso, colore), mobile }
  constructor(o) { this.o = o; this.g = new THREE.Group(); this.fo = { value: new THREE.Vector2(1e3, 1e3) }; this.celle = new Int32Array(N * N * 2).fill(1e6); this.solchi = []; this.vivo = false; this.q = o.mobile ? 0.8 : 1; this.seme = 1; }
  monta() {
    const mk = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n * N * N); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * N * N * 3), 3); this.g.add(m); return { m, n }; }, base = (k, o = {}) => { const m = new THREE.MeshBasicMaterial(o); m.onBeforeCompile = (sh) => luce(sh, this.fo, k === 1, k === 2); m.customProgramCacheKey = () => 'lettiera' + k; return m; };
    const t = this.o.tex('tex/foglie_secche.webp', true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; const L = base(1, { map: t, alphaTest: 0.5, side: THREE.DoubleSide }), W = base(0), nf = Math.round(QUANTI.foglie * this.q); this.T = { foglie: mk(foglia(), L, nf), rametti: mk(rametto(3, 2, 2, false), W, Math.round(QUANTI.rametti * this.q)), pigne: mk(pigna(), W, QUANTI.pigne), sassi: mk(sasso(), base(2), QUANTI.sassi) };
    this.T.foglie.m.geometry.setAttribute('dove', this.dove = new THREE.InstancedBufferAttribute(new Float32Array(nf * N * N * 4), 4)); this.vivo = true;
  }
  // bosco nuovo: specie che ci sono, e dove stanno fusti e ceppi [[x, z, raggio]]
  nuovo(kinds, piante, seme = 1) { this.kinds = kinds; this.piante = piante; this.seme = seme; this.solchi = []; this.celle.fill(1e6); const b = kinds.filter((k) => isBroad(k) && SECCHE[k]); this.latif = b.length ? b : [1]; this.parte = b.length / Math.max(1, kinds.length); this.coni = kinds.some((k) => !isBroad(k)); }
  // tutto com'era, senza i solchi
  rimetti() { this.solchi = []; this.celle.fill(1e6); }
  // chi guarda è in (x, z) nel bosco, e guarda verso (dx, dz)
  segui(x, z, dx, dz) {
    if (!this.kinds) return; if (!this.vivo) this.monta(); const cx = x + dx * 2.6, cz = z + dz * 2.6; this.fo.value.set(cx, cz); const i0 = Math.floor(cx) - (N >> 1), j0 = Math.floor(cz) - (N >> 1); let fatte = 0; const C = this.celle;
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const i = i0 + a, j = j0 + b, k = ((i % N) + N) % N + N * (((j % N) + N) % N); if (C[2 * k] === i && C[2 * k + 1] === j) continue; C[2 * k] = i; C[2 * k + 1] = j; this.cella(k, i, j); fatte++; }
    if (fatte) { for (const t of Object.values(this.T)) { t.m.instanceMatrix.needsUpdate = true; t.m.instanceColor.needsUpdate = true; } this.dove.needsUpdate = true; }
  }
  libera(x, z, r) { for (const [a, b, c] of this.piante) if (Math.hypot(x - a, z - b) < c * 1.45 + 0.02 + r) return false; return true; }
  metti(t, k, x, y, z, yaw, pit, rol, sx, sy, sz, r, g, b) {
    q.setFromAxisAngle(Y, yaw).multiply(q2.setFromAxisAngle(X, pit)).multiply(q2.setFromAxisAngle(v.set(0, 0, 1), rol)); m4.compose(v.set(x, y, z), q, s3.set(sx, sy, sz)); m4.toArray(t.m.instanceMatrix.array, 16 * k); const c = t.m.instanceColor.array; c[3 * k] = r; c[3 * k + 1] = g; c[3 * k + 2] = b;
  }
  via(t, k) { t.m.instanceMatrix.array.fill(0, 16 * k, 16 * k + 16); t.m.instanceMatrix.array[16 * k + 15] = 1; }
  // dove è passato un tronco le cose stanno sui bordi del solco
  spinto(p) { for (const [x, z, r] of this.solchi) { const dx = p[0] - x, dz = p[1] - z, d = Math.hypot(dx, dz); if (d < r) { const k = (r * (1.02 + 0.25 * (d / r))) / Math.max(d, 1e-3); p[0] = x + dx * k; p[1] = z + dz * k; p[2] = 0.035; } } return p; }
  cella(k, i, j) {
    const R = caso(i, j, this.seme), T = this.T, mucchio = 0.35 + 1.3 * R() * R(); // in certi punti si ammucchiano, in altri quasi niente
    { const t = T.foglie, n = Math.min(t.n, Math.round(t.n * mucchio * (0.42 + 0.58 * this.parte))); for (let a = 0; a < t.n; a++) { const s = k * t.n + a, p = this.spinto([i + R(), j + R(), 0]), K = this.latif[Math.floor(R() * this.latif.length)], u = [R(), R(), R(), R(), R(), R()]; if (a >= n || !this.libera(p[0], p[1], 0)) { this.via(t, s); continue; } const [F, l0, c] = SECCHE[K], f = F[Math.floor(u[0] * F.length)], L = l0 * (0.72 + 0.5 * u[1]), w = L * f[2] / f[3], lu = 0.34 + 0.5 * u[2], sotto = u[3] < 0.45 ? -1 : 1, y = p[2] + (sotto < 0 ? 0.16 * L : 0.003) + 0.012 * u[4]; this.metti(t, s, p[0], y, p[1], 6.283 * u[5], 0.45 * (u[0] - 0.5), 0.45 * (u[4] - 0.5), w, L * sotto * (0.25 + 0.75 * u[1]), L, c[0] * lu, c[1] * lu * (0.93 + 0.14 * u[3]), c[2] * lu); this.dove.setXYZW(s, f[0] / ATL[0], 1 - (f[1] + f[3]) / ATL[1], f[2] / ATL[0], f[3] / ATL[1]); } }
    { const t = T.rametti; for (let a = 0; a < t.n; a++) { const s = k * t.n + a, p = this.spinto([i + R(), j + R(), 0]), L = 0.07 + 0.26 * R() * R(), lu = 0.5 + 0.5 * R(), g = R(), yaw = 6.283 * R(), pit = 0.24 * (R() - 0.5), ro = 6.283 * R(); if (!this.libera(p[0], p[1], 0)) { this.via(t, s); continue; } const sp = 0.16 + 0.14 * R(); this.metti(t, s, p[0], p[2] + 0.005 + 0.3 * L * Math.abs(Math.sin(pit)), p[1], yaw, ro, pit, L, sp, sp, 0.2 * lu + 0.03 * g, 0.155 * lu + 0.03 * g, 0.115 * lu + 0.03 * g); } }
    { const t = T.pigne, s = k, c = R(), p = this.spinto([i + R(), j + R(), 0]), L = 0.075 + 0.05 * R(), yaw = 6.283 * R(), lu = 0.75 + 0.5 * R(); if (!this.coni || c > 0.5 || !this.libera(p[0], p[1], 0.03)) this.via(t, s); else this.metti(t, s, p[0], p[2] + 0.012, p[1], yaw, 6.283 * R(), 0.1 * (R() - 0.5), L, L, L, 0.25 * lu, 0.15 * lu, 0.085 * lu); }
    { const t = T.sassi, s = k, c = R(), p = this.spinto([i + R(), j + R(), 0]), r = 0.014 + 0.05 * R() ** 2.5, yaw = 6.283 * R(), lu = 0.55 + 0.7 * R(), mu = R(); if (c > 0.6 || !this.libera(p[0], p[1], 0.05)) this.via(t, s); else this.metti(t, s, p[0], p[2] - r * 0.12, p[1], yaw, 0.3 * (R() - 0.5), 0.3 * (R() - 0.5), r, r, r, (0.17 + 0.03 * mu) * lu, 0.155 * lu, (0.135 - 0.03 * mu) * lu); }
  }
  // un tronco trascinato passa in (x, z) largo r: le cose che trova finiscono di lato
  spazza(x, z, r) {
    const S = this.solchi, u = S[S.length - 1]; if (u && Math.hypot(u[0] - x, u[1] - z) < r * 0.35) return; S.push([x, z, r]); if (S.length > 260) S.shift(); if (!this.vivo) return; let fatto = false; const C = this.celle; for (let k = 0; k < N * N; k++) { const i = C[2 * k], j = C[2 * k + 1]; if (i > 9e5 || x < i - r || x > i + 1 + r || z < j - r || z > j + 1 + r) continue; this.cella(k, i, j); fatto = true; }
    if (fatto) { for (const t of Object.values(this.T)) { t.m.instanceMatrix.needsUpdate = true; t.m.instanceColor.needsUpdate = true; } this.dove.needsUpdate = true; }
  }
}
