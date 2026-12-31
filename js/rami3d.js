// Rami della pianta a terra, disegnati per guardarli da vicino mentre si srama: legno con corteccia vera e colletto all'attacco, rametti da scansioni vere,
// parte interna spoglia, facce dei tagli. I rami attaccati stanno fermi in una mesh sola; quelli che si piegano, cadono o sono a terra passano a una seconda
// mesh con gli stessi posti, dove si muovono uno per uno.
// Rametti e corteccia: Poly Haven "Fir Tree 01" e "Fir Sapling" (CC0), ricomposti in un atlante da sei riquadri.
import * as THREE from 'three';
import { conifera, curva, dado } from './rami.js';
import { SKY_GLSL, TURN } from './luce.js';
import { cartaGeo } from './chioma.js';
const V = THREE.Vector3, M4 = THREE.Matrix4, m = new M4(), q = new THREE.Quaternion(), qr = new THREE.Quaternion(), e = new THREE.Euler(), v = new V(), s = new V(), X = new V(), Y = new V(), Z = new V(), ax = new V(), col = new THREE.Color(), ZERO = new M4().makeScale(0, 0, 0), _I = new M4(), _K = new M4(), _T = new M4();
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), XL = 48; // quanti rami a terra si possono tagliare in due

// scostamento dalla corda (per metro di lunghezza in piano) alla frazione t: la stessa curva di rami.js, con f scritto nella matrice del ramo
const CURVA = `
float devR(float t, float f) { float g = 1.0 - f, sl = SLOPE, s0 = 0.18 + 0.5 * g, t1 = 0.15 + 0.45 * g, b = t1 + s0 - 2.0 * sl, a = sl - s0 - b; return t * (s0 - sl + t * (a + t * b)); }
float devD(float t, float f) { float g = 1.0 - f, sl = SLOPE, s0 = 0.18 + 0.5 * g, t1 = 0.15 + 0.45 * g, b = t1 + s0 - 2.0 * sl, a = sl - s0 - b; return s0 - sl + t * (2.0 * a + 3.0 * t * b); }
float colletto(float x) { return 1.0 + 0.42 * exp(-x / 0.034); }`.replace(/SLOPE/g, '(-0.15 - 0.2 * f + 0.25 * g + 0.45 * g * sqrt(g))');
export const colletto = (x) => 1 + 0.42 * Math.exp(-x / 0.034);

// la foto della corteccia è scura (rami d'ombra): si schiarisce verso il bruno grigio dei rami d'abete, l'arancio di quelli di pino, il grigio liscio di faggio,
// frassino, platano e acero, il bruno di quercia, castagno, ciliegio e robinia, il bruno rossiccio di betulla, il paglierino di larice. BASE: quanto è più scuro l'attacco, che ha ancora la corteccia del fusto
const COLORE = (kind) => [[2.55, 2.3, 2.1], [2.7, 2.65, 2.45], [2.0, 1.85, 1.65], [3.6, 2.4, 1.7], [2.2, 2.0, 1.75], [2.55, 2.5, 2.25], [2.3, 1.75, 1.5], [2.8, 2.7, 2.3], [2.0, 1.55, 1.4], [2.6, 2.3, 1.9], [2.5, 2.3, 2.0], [2.2, 1.95, 1.6]][kind], BASE = [1, 0.95, 0.5, 0.85, 0.55, 0.8, 0.6, 0.85, 0.75, 0.8, 0.85, 0.55];
// tratto: il ramo può essere solo un pezzo di quello intero (da tratto.x a tratto.y della sua lunghezza)
function legnoMat(tex, kind, tratto = false) {
  const abete = kind === 0, M = new THREE.MeshStandardMaterial({ map: tex.col, normalMap: tex.nor, roughness: 0.95 }); M.color.setRGB(...COLORE(kind)); M.normalScale.set(1.6, 1.6);
  M.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBase;').replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= vBase;');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float giro; varying float vBase;' + (tratto ? ' attribute vec2 tratto;' : '') + CURVA)
      .replace('#include <uv_vertex>', `float px = ${tratto ? 'mix(tratto.x, tratto.y, position.x)' : 'position.x'}, rk = ${tratto ? '(1.0 - 0.86 * pow(px, 0.85)) / (1.0 - 0.86 * pow(position.x, 0.85))' : '1.0'};
  float LL = length(instanceMatrix[0].xyz), rr = length(instanceMatrix[2].xyz), ff = clamp((length(instanceMatrix[1].xyz) / max(rr, 1e-6) - 1.0) * 10.0, 0.0, 1.0);
  vBase = mix(${BASE[kind].toFixed(2)}, 1.0, smoothstep(0.02, 0.4, px * LL));
  { vec2 q = vec2(giro * max(1.0, floor(6.2832 * rr / 0.075 + 0.5)), px * LL / 0.11 + fract(rr * 971.3)); vMapUv = q; vNormalMapUv = q; }`)
      .replace('#include <beginnormal_vertex>', `float dv = ${abete ? 'devD(px, ff)' : '0.0'}; vec3 nn = vec3(0.0, normal.yz), tt = vec3(1.0, 0.0, dv); nn -= tt * dot(nn, tt) / dot(tt, tt);
  vec3 objectNormal = normalize(nn) * vec3(LL, rr * (1.0 + 0.1 * ff), rr);`)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(px, position.yz * rk); transformed.yz *= colletto(px * LL); transformed.y /= 1.0 + 0.1 * ff; ${abete ? 'transformed.z += devR(px, ff) * LL / max(rr, 1e-6);' : ''}`)
      .replace('#include <project_vertex>', `vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
  if (wp.y < 0.25) { float dy = 0.25 - wp.y, hh = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9, 78.2, 37.7))) * 43758.5); wp.y = max(0.004, mix(wp.y, 0.02 + 0.23 * exp(-1.6 * dy) * mix(1.0, 0.4 + 0.6 * hh, smoothstep(0.0, 0.5, dy)), smoothstep(0.03, 0.4, px))); }
  vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', '');
  };
  M.customProgramCacheKey = () => 'ramoV' + abete + BASE[kind] + tratto; return M;
}
// Contorni dei sei rametti (tex/rametti.webp) in 6 fasce: sinistra, destra, altezza, da 0 a 1 (scripts/sagome.py, con sagoma() di forma.js)
const SAG = new Float32Array([0.481, 0.52, 0, 0.364, 0.593, 0.162, 0.123, 0.662, 0.325, 0.034, 0.924, 0.487, 0.034, 0.924, 0.649, 0.228, 0.734, 0.812, 0.513, 0.569, 0.974, 0.487, 0.518, 0, 0.38, 0.616, 0.162, 0.055, 0.751, 0.324, 0.034, 0.891, 0.486, 0.034, 0.891, 0.648, 0.284, 0.7, 0.809, 0.565, 0.606, 0.971, 0.486, 0.515, 0, 0.327, 0.604, 0.162, 0.094, 0.938, 0.325, 0.094, 0.938, 0.487, 0.263, 0.685, 0.649, 0.263, 0.69, 0.812, 0.3, 0.69, 0.974, 0.417, 0.53, 0, 0.417, 0.625, 0.158, 0.428, 1, 0.315, 0.078, 1, 0.473, 0.078, 0.945, 0.63, 0.339, 0.932, 0.788, 0.4, 0.424, 0.945, 0.443, 0.604, 0, 0.443, 0.604, 0.13, 0.468, 0.654, 0.26, 0.201, 0.924, 0.391, 0.201, 0.924, 0.521, 0.426, 0.648, 0.651, 0.499, 0.551, 0.781, 0.485, 0.516, 0, 0.366, 0.532, 0.159, 0.206, 0.715, 0.318, 0.206, 0.862, 0.477, 0.272, 0.862, 0.635, 0.274, 0.61, 0.794, 0.47, 0.604, 0.953]);
// Le foglie fra chi guarda e la barra non si disegnano, sfumando ai bordi: così si vede sempre dove taglia. x, y: centro (pixel dello schermo, dal basso), z: raggio,
// w: fin dove (m dalla telecamera; 0: niente)
export const BUCO = { value: new THREE.Vector4(0, 0, 1, 0) };
function foglieMat(map, atlante) {
  // la luce del cielo si calcola nei vertici: nella chioma le foto dei rametti si coprono decine di volte e ogni punto disegnato deve costare poco
  const M = new THREE.MeshBasicMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide });
  M.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, TURN, { buco: BUCO }); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 buco; varying float vPro;'); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + SKY_GLSL).replace('#include <project_vertex>', '{ vec3 cn = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0)); cn *= cn.y < 0.0 ? -1.0 : 1.0; vColor.rgb *= skyD(normalize(cn * 0.55 + vec3(0.0, 0.7, 0.0))); }\n#include <project_vertex>');
    // abete: sei foto in una, ognuna col suo contorno. position.x: lato (0 o 1), position.y: fascia
    if (atlante) { sh.uniforms.sag = { value: SAG }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 sag[42];').replace('#include <uv_vertex>', `float vr = floor((instanceColor.b / max(instanceColor.g, 1e-4) - 0.8) / 0.04 + 0.5); vec3 sg = sag[int(vr + 0.5) * 7 + int(position.y + 0.5)]; vec2 cu = vec2(position.x < 0.5 ? sg.x : sg.y, sg.z); vMapUv = vec2((mod(vr, 3.0) + cu.x) / 3.0, (vr > 2.5 ? 0.0 : 0.5) + cu.y * 0.5);`)
      .replace('#include <color_vertex>', '#include <color_vertex>\n  vColor.b = vColor.g * 0.95;').replace('#include <begin_vertex>', 'vec3 transformed = vec3((cu.x - 0.5) * 0.98, cu.y, 0.0);'); }
    else sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n  vec2 cu = uv;');
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
  vec4 h4 = fract(sin(vec4(0.0, 1.7, 3.1, 4.9) + dot(instanceMatrix[3].xyz, vec3(12.9, 78.2, 37.7))) * 43758.5); float hh = mix(mix(h4.x, h4.y, cu.x), mix(h4.z, h4.w, cu.x), cu.y);
  if (wp.y < 0.25) wp.y = 0.02 + 0.23 * exp((wp.y - 0.25) * 1.6) * (0.4 + 0.6 * hh);
  vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition; vPro = -mvPosition.z;`).replace('#include <common>', '#include <common>\nvarying float vPro;')
      .replace('#include <worldpos_vertex>', '');
    // da lontano gli aghi sottili sparirebbero nelle versioni piccole della foto
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `{ vec2 dx = dFdx(vMapUv) * ${atlante ? 'vec2(1152.0, 768.0)' : 'vec2(512.0, 1024.0)'}, dy = dFdy(vMapUv) * ${atlante ? 'vec2(1152.0, 768.0)' : 'vec2(512.0, 1024.0)'}; diffuseColor.a *= 1.0 + 0.28 * max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))); }
#include <alphatest_fragment>
  if (vPro < buco.w) { float d = distance(gl_FragCoord.xy, buco.xy) / buco.z; if (d < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(0.45, 1.0, d)) discard; }`);
  };
  M.customProgramCacheKey = () => 'fogliaVb' + !!atlante; return M;
}
// faccia di un ramo tagliato: legno chiaro, anelli stretti, parte bruna di legno di compressione, midollo, corteccia attorno
let facTex = null;
function facciaTex() {
  if (facTex) return facTex; const N = 192, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), D = g.createImageData(N, N), R = dado(41), ph = [R(), R(), R()].map((x) => x * 6.28);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N * 2 - 1, y = (j + 0.5) / N * 2 - 1, r = Math.hypot(x, y + 0.16 * (1 - Math.hypot(x, y))), R0 = Math.hypot(x, y), a = Math.atan2(y, x), w = r + 0.02 * Math.sin(3 * a + ph[0]) + 0.012 * Math.sin(7 * a + ph[1]), an = w * 17, k = an - Math.floor(an), scuro = Math.pow(k, 3) * 0.34, comp = cl((y + 0.15) * 1.3, 0, 1) * cl((0.95 - R0) * 6, 0, 1) * 0.5, n = (R() - 0.5) * 0.09 + 0.05 * Math.sin(a * 90 + ph[2]) * R0;
    let C = [226, 196, 150].map((u, q) => u * (1 - scuro) * (1 - comp * [0.2, 0.36, 0.5][q]) * (1 + n)); if (r < 0.045) C = [120, 82, 50]; if (R0 > 0.87) { const b = cl((R0 - 0.87) / 0.03, 0, 1), t = [74, 54, 40].map((u) => u * (0.8 + 0.5 * R())); C = C.map((u, q) => u + (t[q] - u) * b); }
    const o = (j * N + i) * 4; for (let q = 0; q < 3; q++) D.data[o + q] = cl(C[q], 0, 255); D.data[o + 3] = 255;
  }
  g.putImageData(D, 0, 0); facTex = new THREE.CanvasTexture(c); facTex.colorSpace = THREE.SRGBColorSpace; facTex.anisotropy = 4; return facTex;
}

// Rametti di un ramo visto da vicino: [distanza lungo il ramo t, di lato o (m), verso ph (da ramo), rollio, grandezza, inclinazione, riquadro, luce]
function rametti(kind, L, f, R, secco) {
  const o = [], put = (...a) => o.push(a); if (kind === 3) {
    // pino: ciuffi solo in fuori
    for (let i = 0, n = Math.max(4, Math.round(L / 0.075)); i < n; i++) { const t = 0.4 + 0.6 * (i + R()) / n, off = 0.28 * L * (R() - 0.5) * (1.3 - t); for (let k = 0; k < 3; k++) put(t, off, R() * 6.283, (R() - 0.5) * 2.4, 0.2 + 0.1 * R(), 0.2 + 0.9 * R(), 0, 0.35 + 0.65 * t); } return o;
  }
  if (kind === 9) { // larice: rametti sottili che pendono, radi
    for (let i = 0, n = Math.max(3, Math.round(L / 0.16)); i < n; i++) { const t = 0.12 + 0.88 * (i + R() * 0.7) / n, z = (0.3 + 0.16 * R()) * (0.6 + 0.4 * Math.min(1, L / 1.3)); for (const sd of [-1, 1]) put(t, 0, sd * (0.7 + 0.5 * R()), (R() - 0.5) * 1.1, z, -0.35 - 0.7 * R(), 0, t); put(t, 0, R() * 6.283, (R() - 0.5) * 1.6, z * 1.05, -1.6 - 1.4 * R(), 0, t * 0.9); }
    put(0.86, 0, 0, (R() - 0.5) * 0.6, 0.34, 0.1, 0, 1); return o;
  }
  if (!conifera(kind)) { const pende = kind === 8 ? 1 : 0, n = Math.max(2, Math.round(L / 0.3)); for (let i = 0; i < n; i++) { const t = 0.1 + 0.9 * (i + R() * 0.6) / n, z = 0.6 * (0.7 + 0.5 * R()) * (0.45 + 0.55 * (1 - t)) * (0.6 + 0.5 * Math.min(1, L / 1.5)); for (const sd of [-1, 1]) put(t, 0, sd * (0.9 + 0.35 * R()), (R() - 0.5) * 0.7, z, -0.1 + 0.2 * R() - pende * (0.5 + 1.6 * t * R()), 0, t); put(t, 0, (R() - 0.5) * 0.3, (R() - 0.5) * 0.4, z * 0.9, 0.2, 0, t); } return o; }
  // Abete rosso: dentro, all'ombra, solo ramoscelli secchi; poi rametti ogni 8-10 cm da una parte e dall'altra, lunghi a metà ramo e corti in punta, quasi in piano,
  // coi più vecchi che pendono
  const nudo = (0.06 + 0.24 * f * f) * (0.8 + 0.4 * R()), vivo = (t) => cl((t - nudo) / 0.1, 0, 1), lungo = (t) => L * 0.36 * Math.pow(cl((1.04 - t) / 0.8, 0, 1), 0.8) * (0.55 + 0.45 * cl(t / 0.35, 0, 1)) + 0.1; let sd = R() < 0.5 ? 1 : -1;
  for (let d = 0.05 + 0.05 * R(); d < L * 0.985; d += (0.045 + 0.022 * R()) * (0.8 + 0.25 * L / 2.6)) {
    const t = d / L; sd = -sd; const b = sd * (0.95 - 0.3 * t + 0.25 * (R() - 0.5)), lu = 0.27 + 0.62 * t;
    if (secco || R() > vivo(t)) { if (R() < 0.6) put(t, 0, b, (R() - 0.5) * 1.6, 0.13 + 0.16 * R(), -0.5 + 0.7 * R(), 5, 0.75); continue; }
    // un rametto lungo è fatto di due o tre pezzi uno dopo l'altro
    const T = lungo(t) * (0.7 + 0.5 * R()), n = Math.max(1, Math.round(T / 0.235)), z = Math.min(0.345, T / n * (n > 1 ? 1.24 : 1.12)), giu = -0.08 - 0.3 * f * R(); let dist = 0; for (let k = 0; k < n; k++) { put(t + dist * Math.cos(b) / L, dist * Math.sin(b), b * (1 - 0.12 * k) + 0.2 * (R() - 0.5), (R() - 0.5) * 0.8, z * (1 - 0.1 * k), giu, k === 0 && n > 1 && R() < 0.5 ? 4 : R() * 4 | 0, lu + 0.12 * k); dist += T / n * 0.92; }
    // pendenti sotto il ramo
    if (R() < 0.42 * f + 0.12) put(t, 0, b * (0.5 + 0.6 * R()), (R() - 0.5) * 1.5, 0.18 + 0.13 * R(), -1.1 - 1.2 * R(), R() * 4 | 0, lu * 0.75);
  }
  if (!secco) { put(0.9, 0, 0.1 * (R() - 0.5), 0.3 * (R() - 0.5), Math.min(0.36, 0.17 + 0.07 * L), 0.12, 0, 0.95); put(0.99, 0, 0.3 * (R() - 0.5), 0.6 * (R() - 0.5), 0.2, 0.2, 1, 1.0); }
  return o;
}

// Rametto (matrice nel mondo) vicino a terra: gira attorno al suo attacco finché è quasi in piano, con la faccia in su. Schiacciarlo e basta lo allungava in strisce
function corica(M, u) {
  const e = M.elements, k = u * cl((0.42 - e[13]) / 0.3, 0, 1); if (k <= 0) return; const l = Math.hypot(e[4], e[5], e[6]), sx = Math.hypot(e[0], e[1], e[2]); Y.set(e[4] / l, e[5] / l, e[6] / l); Z.set(e[8], e[9], e[10]).normalize(); if (Math.abs(Y.y) > 0.98) Y.set(Z.x, Y.y, Z.z);
  Y.y *= 1 - 0.88 * k; Y.normalize(); if (Z.y < 0) { Z.negate(); } Z.multiplyScalar(1 - 0.85 * k); Z.y += 0.85 * k; Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); e[0] = X.x * sx; e[1] = X.y * sx; e[2] = X.z * sx; e[4] = Y.x * l; e[5] = Y.y * l; e[6] = Y.z * l; e[8] = Z.x * l; e[9] = Z.y * l; e[10] = Z.z * l;
}

function strisciaGeo() { const g = new THREE.BufferGeometry(), P = [], I = []; for (let k = 0; k < 7; k++) { P.push(0, k, 0, 1, k, 0); if (k < 6) { const a = 2 * k; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } g.setIndex(I); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g; }

export class Rami3D {
  // P: treeParts della pianta, B: rami in numeri [{ i, stub, slope, f, L, r, rotto }] nello stesso ordine di P.branches e P.stubs; tex: { col, nor, foglie }
  constructor(P, B, kind, tex, seme) {
    this.kind = kind; this.B = B; const R = dado(seme + 5), n = P.branches.length, atl = kind === 0, cards = [], qui = this.qui = [];
    const N = 12, G = 9, geo = new THREE.CylinderGeometry(1, 1, 1, G, N, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), p = geo.attributes.position, gi = new Float32Array(p.count), uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = Math.pow(cl(p.getX(i), 0, 1), 1.7), k = 1 - 0.86 * Math.pow(x, 0.85); p.setXYZ(i, x, p.getY(i) * k, p.getZ(i) * k); gi[i] = uv.getX(i); } geo.setAttribute('giro', new THREE.BufferAttribute(gi, 1));
    const wood = legnoMat(tex, kind); this.legno = new THREE.InstancedMesh(geo, wood, n);
    B.forEach((b, i) => {
      if (b.stub) return; const [h, ph, , L, rr] = P.branches[i], L1 = b.rotto ? b.L : L; e.set(0, -Math.atan(b.slope), ph, 'ZYX'); q.setFromEuler(e); const r0 = rr * 0.92; m.compose(v.set(Math.cos(ph) * r0, Math.sin(ph) * r0, h), q, s.set((L1 + rr * 0.08) * Math.hypot(1, b.slope), b.r * (1 + 0.1 * b.f), b.r)); this.legno.setMatrixAt(i, m);
      const c0 = cards.length, C = kind === 0 ? curva(kind, b.slope, b.f) : null; if (!b.rotto) for (const [t, off, a, roll, z, tilt, vr, lu] of rametti(kind, L, b.f, R, false)) {
        const dx = Math.cos(ph), dy = Math.sin(ph), u = rr + L * t, dz = C ? L * t * (C[0] + t * (C[1] + t * C[2])) : b.slope * L * t; cards.push([dx * u - dy * off, dy * u + dx * off, h + dz - (C ? 0.12 * Math.abs(off) : 0), ph + a, roll, z, tilt, vr, lu]);
      } qui[i] = [c0, cards.length];
    });
    const cg = atl ? strisciaGeo() : cartaGeo(kind), fm = foglieMat(tex.foglie, atl); this.foglie = new THREE.InstancedMesh(cg, fm, cards.length); const br = new Int16Array(cards.length); qui.forEach(([a, b], i) => br.fill(i, a, b));
    cards.forEach(([x, y, z, a, roll, z1, tilt, vr, lu], i) => { Y.set(Math.cos(a), Math.sin(a), 0); X.set(Math.sin(a), -Math.cos(a), 0); Z.set(0, 0, 1); m.makeBasis(X, Y, Z); q.setFromRotationMatrix(m).multiply(qr.setFromAxisAngle(ax.set(0, 1, 0), roll)).multiply(qr.setFromAxisAngle(ax.set(1, 0, 0), Math.atan(tilt))); this.foglie.setMatrixAt(i, m.compose(v.set(x, y, z), q, s.setScalar(z1))); const k = lu * (0.85 + 0.3 * R()); this.foglie.setColorAt(i, atl ? col.setRGB(k * (0.95 + 0.15 * R()), k, k * (0.8 + 0.04 * vr)) : col.setRGB(k * (0.95 + 0.15 * R()), k, k * 0.95)); });
    this.foglie.userData.br = br;
    // monconi secchi sotto la chioma
    const sg = new THREE.CylinderGeometry(0.5, 1, 1, 8, 1).rotateZ(-Math.PI / 2).translate(0.5, 0, 0); this.secchi = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ map: tex.col, color: new THREE.Color(2.7, 2.5, 2.3), roughness: 1 }), P.stubs.length);
    P.stubs.forEach(([h, ph, L, w], i) => { const r0 = P.rAt(h) * 0.97; e.set(0, 0, ph); this.secchi.setMatrixAt(i, m.compose(v.set(Math.cos(ph) * r0, Math.sin(ph) * r0, h), q.setFromEuler(e), s.set(L, w, w))); });
    // gli stessi posti, vuoti, per i rami che si muovono; e le facce dei tagli
    this.n = n; this.extra = this.nf = 0; const gl = geo.clone(), tr = new Float32Array(2 * (n + XL)); for (let i = 0; i < n + XL; i++) tr[2 * i + 1] = 1; gl.setAttribute('tratto', new THREE.InstancedBufferAttribute(tr, 2)); this.libL = new THREE.InstancedMesh(gl, legnoMat(tex, kind, true), n + XL); this.libF = new THREE.InstancedMesh(cg, fm, cards.length); this.libF.instanceColor = this.foglie.instanceColor; const zeros = (M) => { for (let i = 0; i < M.count; i++) M.setMatrixAt(i, ZERO); }; zeros(this.libL); zeros(this.libF);
    const nT = this.nT = B.length, fg = new THREE.CircleGeometry(1, 18), fmat = new THREE.MeshStandardMaterial({ map: facciaTex(), roughness: 0.85 }), mg = new THREE.CylinderGeometry(1, 1.12, 1, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    this.facF = new THREE.InstancedMesh(fg, fmat, nT); this.facR = new THREE.InstancedMesh(fg, fmat, nT + 2 * XL); this.monc = new THREE.InstancedMesh(mg, new THREE.MeshStandardMaterial({ map: tex.col, color: new THREE.Color(...COLORE(kind)), roughness: 1 }), nT); [this.facF, this.facR, this.monc].forEach(zeros);
    for (const M of this.tutte()) M.frustumCulled = false; this.liberi = new Map(); this.F0 = this.foglie.instanceMatrix.array.slice(); this.L0 = this.legno.instanceMatrix.array.slice(); this.piante = [this.legno, this.foglie, this.secchi]; this.terra = [this.libL, this.libF, this.facR]; this.tronco = [this.facF, this.monc];
  }
  // Rami attaccati che toccano terra: i loro rametti sono coricati. W: matrice dalla pianta al mondo; L: quali rami guardare (tutti se manca). Si riparte ogni volta dai rametti
  // com'erano, quindi quando il fusto gira si rialzano. Uno spezzato (b.rott) si gira attorno all'attacco finché pende nel verso b.D
  aTerra(W, L = this.B) {
    const I = _I.copy(W).invert(); for (const b of L) {
      const i = b.i; if (b.stub || b.via || this.liberi.has(i)) continue; const [a, z] = this.qui[i]; let K = null;
      if (b.rott) { m.fromArray(this.L0, 16 * i).premultiply(W); const e = m.elements; v.set(e[12], e[13], e[14]); s.set(e[0], e[1], e[2]).normalize(); K = _K.makeRotationFromQuaternion(q.setFromUnitVectors(s, X.set(...b.D))).multiply(_T.makeTranslation(-v.x, -v.y, -v.z)).premultiply(_T.makeTranslation(v.x, v.y, v.z)); this.legno.setMatrixAt(i, m.premultiply(K).premultiply(I)); this.agg(this.legno, i, i + 1); }
      for (let k = a; k < z; k++) { m.fromArray(this.F0, 16 * k).premultiply(W); if (K) m.premultiply(K); if (m.elements[13] < 0.42) corica(m, 1); this.foglie.setMatrixAt(k, m.premultiply(I)); } this.agg(this.foglie, a, z);
    }
  }
  tutte() { return [this.legno, this.foglie, this.secchi, this.libL, this.libF, this.facF, this.facR, this.monc]; }

  // Il ramo b passa fra quelli che si muovono. W: matrice dal sistema della pianta a quello del terreno (con la quota dell'asse). Restituisce il suo disegno: { i posto fra i legni, ks quali
  // rametti, L e F le matrici di partenza, fac facce tagliate [posto, matrice] }
  libera(b, W) {
    const i = b.i; if (b.stub) return null; if (this.liberi.has(i)) return this.liberi.get(i); const [a, z] = this.qui[i], o = { b, i, L: new M4(), ks: [], F: [], fac: [] }; this.legno.getMatrixAt(i, o.L); o.L.premultiply(W); this.legno.setMatrixAt(i, ZERO); this.agg(this.legno, i, i + 1);
    for (let k = a; k < z; k++) { const f = new M4(); this.foglie.getMatrixAt(k, f); o.F.push(f.premultiply(W)); o.ks.push(k); this.foglie.setMatrixAt(k, ZERO); } this.agg(this.foglie, a, z); this.liberi.set(i, o); this.muovi(o, m.identity().clone()); return o;
  }
  agg(M, a, z) { if (z > a) { M.instanceMatrix.addUpdateRange(a * 16, (z - a) * 16); M.instanceMatrix.needsUpdate = true; } }
  // K: spostamento rigido da dov'era attaccato. u: quanto i rametti vicini a terra si sono coricati (0-1)
  muovi(o, K, u = 0) {
    if (!o) return; o.K = K; this.libL.setMatrixAt(o.i, m.multiplyMatrices(K, o.L)); this.agg(this.libL, o.i, o.i + 1); const n = o.ks.length; let da = -1; for (let j = 0; j < n; j++) { const k = o.ks[j]; m.multiplyMatrices(K, o.F[j]); if (u) corica(m, u); this.libF.setMatrixAt(k, m); if (da < 0) da = k; if (j === n - 1 || o.ks[j + 1] !== k + 1) { this.agg(this.libF, da, k + 1); da = -1; } }
    for (const [j, M] of o.fac) { this.facR.setMatrixAt(j, m.multiplyMatrices(K, M)); this.agg(this.facR, j, j + 1); }
  }
  // La catena lo taglia in due a distanza q dall'attacco: P, C attacco e direzione di partenza. o tiene la parte dell'attacco; restituisce il disegno dell'altra. Finiti i posti non si divide
  mozza(o, P, C, q) {
    if (this.extra >= XL) return null; const i = this.n + this.extra++, T = this.libL.geometry.attributes.tratto, d = { b: o.b, i, L: o.L.clone(), ks: [], F: [], fac: [] }, l = v.setFromMatrixColumn(o.L, 0).length(), t = v.set(o.L.elements[12] - P[0], o.L.elements[13] - P[1], o.L.elements[14] - P[2]).dot(s.set(...C)), x = cl((q - t) / l, 0.02, 0.98), x0 = T.getX(o.i), x1 = T.getY(o.i), r = v.setFromMatrixColumn(o.L, 2).length() * (1 - 0.86 * Math.pow(x, 0.85));
    T.setXY(i, x, x1); T.setXY(o.i, x0, x); T.needsUpdate = true; const K = [], F = []; o.ks.forEach((k, j) => { const e = o.F[j].elements, a = (e[12] - P[0]) * C[0] + (e[13] - P[1]) * C[1] + (e[14] - P[2]) * C[2]; if (a > q) { d.ks.push(k); d.F.push(o.F[j]); } else { K.push(k); F.push(o.F[j]); } }); o.ks = K; o.F = F;
    // le due facce nuove
    X.set(...C); Y.set(0, 1, 0).addScaledVector(X, -X.y); if (Y.length() < 0.1) Y.set(1, 0, 0).addScaledVector(X, -X.x); Y.normalize(); Z.crossVectors(X, Y); for (const [h, g, e] of [[o, 1, -0.0015], [d, -1, 0.0015]]) { const j = this.nT + this.nf++, M = new M4().makeBasis(Y.clone().multiplyScalar(r), Z.clone().multiplyScalar(r * g), X.clone().multiplyScalar(g)); M.setPosition(P[0] + C[0] * (q + e), P[1] + C[1] * (q + e), P[2] + C[2] * (q + e)); h.fac.push([j, M]); } return d;
  }
  // Facce del taglio. P: attacco sulla corteccia, D: verso del ramo, E1, E2: assi della sezione, n: normale del piano della barra, t: quanto resta sul fusto, tb: dove comincia il pezzo che cade (in mezzo c'è il solco), r: raggio lì
  facce(b, P, D, E1, E2, n, t, r, tb = t, gx = 0) {
    const j = b.j, nd = D[0] * n[0] + D[1] * n[1] + D[2] * n[2], sk = (E) => { const k = (E[0] * n[0] + E[1] * n[1] + E[2] * n[2]) / nd; return E.map((x, i) => (x - D[i] * k) * r); }, a = sk(E1), c = sk(E2), pos = (d) => P.map((x, i) => x + D[i] * d), set = (M, x, y, z, o) => { m.set(x[0], y[0], z[0], o[0], x[1], y[1], z[1], o[1], x[2], y[2], z[2], o[2], 0, 0, 0, 1); M.setMatrixAt(j, m); this.agg(M, j, j + 1); };
    set(this.facF, a, c, D, pos(t)); set(this.monc, a, c, D.map((x) => x * (t + 0.012)), pos(-0.012)); const o = this.liberi.get(b.i); if (o && !b.stub) { const u = D.map((x) => -x), p = pos(tb); p[0] -= gx; o.fac.push([j, new M4().set(c[0], a[0], u[0], p[0], c[1], a[1], u[1], p[1], c[2], a[2], u[2], p[2], 0, 0, 0, 1)]);
      // il pezzo che resta sul fusto non è più del ramo: la sua base arretra fino al taglio
      const c0 = o.L, L0 = v.setFromMatrixColumn(c0, 0).length(), k = cl(tb / L0, 0, 0.2); c0.multiply(m.makeTranslation(k, 0, 0)).multiply(m.makeScale(1 - k, 1, 1)); }
  }
  // le facce sul fusto stanno nel gruppo che segue l'asse: y in meno dell'altezza dell'asse
  abbassa(b, y) { for (const M of this.tronco) { M.getMatrixAt(b.j, m); m.elements[13] -= y; M.setMatrixAt(b.j, m); } }
  // mezzo giro del fusto: girano i segni dei tagli già fatti (i rami attaccati girano col loro gruppo)
  gira(R) { for (const M of this.tronco) { for (let j = 0; j < M.count; j++) { M.getMatrixAt(j, m); M.setMatrixAt(j, m.premultiply(R)); } M.instanceMatrix.clearUpdateRanges(); M.instanceMatrix.needsUpdate = true; } }
  secchiDi(L) { if (!L.length) return []; const N = new THREE.InstancedMesh(this.secchi.geometry, this.secchi.material, L.length); L.forEach((i, k) => { this.secchi.getMatrixAt(i, m); N.setMatrixAt(k, m); }); N.frustumCulled = false; return [N]; }
  via(b) { if (b.stub) { this.secchi.setMatrixAt(b.i, ZERO); this.agg(this.secchi, b.i, b.i + 1); } }
  // quello che sta su un pezzo di fusto che si stacca (z fra a e b): mesh nuove, tolte da qui. Rami attaccati a parte (takeBranches)
  tagli(a, z) { const S = this.B.filter((b) => b.via && b.z > a && b.z < z && b.taglio), out = []; if (!S.length) return out; for (const M of this.tronco) { const N = new THREE.InstancedMesh(M.geometry, M.material, S.length); S.forEach((b, k) => { M.getMatrixAt(b.j, m); N.setMatrixAt(k, m); M.setMatrixAt(b.j, ZERO); this.agg(M, b.j, b.j + 1); }); N.frustumCulled = false; out.push(N); } return out; }
}
