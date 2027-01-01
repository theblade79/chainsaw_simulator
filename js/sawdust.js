// Segatura: trucioli in volo, polvere fine, segatura posata sul tronco e mucchio a terra.
// Fisica: ogni truciolo ha dimensioni reali, è frenato dall'aria (resistenza quadratica, soluzione esatta) e cade con
// la gravità. Forma, misure e velocità di uscita sono prese dal video a 20.000 fotogrammi al secondo di The Chainsaw
// Manual ("See How a Chainsaw Actually Cuts Wood"): trucioli arricciati lunghi 2-10 mm e larghi fino alla piastra del
// dente (~4 mm); la catena si sposta di ~1,1 mm per fotogramma (22 m/s), i trucioli appena usciti dal solco di
// 0,3-0,5 mm (7-11 m/s): escono a circa metà della velocità della catena, nella direzione in cui corre la catena dove
// lascia il legno. Il getto è quello del video di un taglio vero ("The $1,600 Chainsaw You Should Buy"): con la barra
// che scende di punta va indietro e in su fino al petto di chi taglia, vicino a terra va basso contro le gambe; i
// trucioli che urtano il corpo della motosega rimbalzano e scivolano via (non vengono fermati e buttati in basso);
// la polvere più fine fa una nuvola chiara a cono lungo il getto. Poi si posano sul tronco o a terra.
// Resa: in volo ogni truciolo si disegna come lo registra una videocamera, cioè una scia lunga quanto lo spostamento
// durante l'otturatore (1/420 s, come nei fotogrammi del video di riferimento: scie di 3-5 cm all'uscita, poi scaglie nette), con la
// copertura distribuita sulla scia.
// Scaglie e trucioli medi si calcolano uno per uno; del fine si disegna un campione e attorno a ogni granello un velo con la copertura
// vera di quelli che rappresenta (vedi Sawdust). Il volume di tutti va nel mucchio.
import * as THREE from 'three';
import { GRAV } from './physics.js';
import { TURN, skyAt, SKY_GLSL, VERT_LIGHT, noiseTile, VN_GLSL } from './luce.js';

// otturatore di un telefono alla luce del giorno: nel video dell'abbattimento le scaglie si vedono quasi ferme, come
// trattini lunghi due o tre volte il truciolo
const SHUTTER = 1 / 420;
// segatura fresca sciolta: occupa circa 2,7 volte il volume del legno (massa volumica apparente ~300 kg/m³ contro
// ~800 kg/m³ del legno fresco); angolo di riposo del mucchio ~40° (valori tipici per segatura)
const LOOSE = 2.7, REPOSE = Math.tan(40 * Math.PI / 180);
// un truciolo arricciato occupa in lunghezza poco più di metà del nastro steso
const CURL = 0.55, FLAT = 0.82; // le scaglie grosse sono quasi stese
// colore medio della segatura vera nella foto dell'ambiente (sRGB 203, 181, 147) e taratura della resa del mucchio
const SAWDUST = new THREE.Color().setRGB(203 / 255, 181 / 255, 147 / 255, THREE.SRGBColorSpace);
// taratura: moltiplicatore dell'albedo che fa uscire nella scena lo stesso colore della segatura della foto
// (misurato sul mucchio con la texture a riccioli: 197, 177, 145 con 1,37 1,03 0,47, contro 202, 181, 147)
const PILE_CAL = new THREE.Color(1.45, 1.08, 0.48);
const rand = Math.random;
// primo punto (0-1) in cui il segmento a→b entra nella scatola [x0, x1, y0, y1, z0, z1]; -1 se non la tocca
// corpo della motosega per gli urti dei trucioli (sistema della motosega: x dai ramponi, y dalla linea di taglio, z dal
// piano della barra verso il lato frizione): fondo e ingombri dalla scansione di quella in uso. OUT: dove il carter butta fuori i
// trucioli, sotto il pignone. FK: grandezza dei trucioli rispetto a una catena 3/8" (solco di 8 mm): una catena più stretta fa scaglie
// più strette e un po' più corte
let UNDER = [[-0.45, 0], [0.012, 0]]; const BODY = { x0: -0.45, x1: 0.012, y0: -0.03, y1: 0.26, z0: -0.22, z1: 0.035 }, OUT = { x: -0.1, y: -0.024 }, FK = { w: 1, l: 1, t: 1 };
export function corpoMoto(hull, box, xS, kerf, dMax) {
  const x0 = box[0], x1 = Math.min(box[3], 0.012), n = 12; UNDER = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * (0.01 + 0.98 * i / n); let y = 9;
    for (let k = 0; k < hull.length; k++) { const a = hull[k], b = hull[(k + 1) % hull.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) y = Math.min(y, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); }
    if (y < 9) UNDER.push([x, y]);
  }
  Object.assign(BODY, { x0, x1, y0: Math.min(...UNDER.map((q) => q[1])) - 0.004, y1: box[4], z0: box[2], z1: box[5] }); OUT.x = xS; OUT.y = underY(xS) - 0.007;
  FK.w = kerf / 8e-3; FK.l = FK.w ** 0.7; FK.t = Math.sqrt(dMax / 0.65);
}
function under(x) {
  for (let i = 1; i < UNDER.length; i++) if (x <= UNDER[i][0]) {
    const [xa, ya] = UNDER[i - 1], [xb, yb] = UNDER[i], u = (x - xa) / (xb - xa);
    return [ya + (yb - ya) * u, (yb - ya) / (xb - xa)];
  }
  return [UNDER[UNDER.length - 1][1], 0];
}
// quota del fondo in x (senza creare array: si chiama per ogni truciolo vicino al corpo)
function underY(x) {
  for (let i = 1; i < UNDER.length; i++) if (x <= UNDER[i][0]) {
    const a = UNDER[i - 1], b = UNDER[i];
    return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
  }
  return UNDER[UNDER.length - 1][1];
}
const inBody = (x, y, z) => x > BODY.x0 && x < BODY.x1 && y < BODY.y1 && z > BODY.z0 && z < BODY.z1 && y > underY(x);
function segBox(a, b, box) {
  let t0 = 0, t1 = 1;
  for (let k = 0; k < 3; k++) {
    const d = b[k] - a[k], lo = box[2 * k], hi = box[2 * k + 1];
    if (Math.abs(d) < 1e-12) { if (a[k] < lo || a[k] > hi) return -1; continue; }
    let ta = (lo - a[k]) / d, tb = (hi - a[k]) / d;
    if (ta > tb) { const q = ta; ta = tb; tb = q; }
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t0 > t1) return -1;
  }
  return t0;
}

// Luce dei trucioli: quella del cielo misurata una volta sola (vedi luce.js). Il riflesso (5%, superficie ruvida) è la stessa
// luce vista nella direzione riflessa
// I trucioli in volo girano su sé stessi: in media sono illuminati come una superficie rivolta un po' in su e un po' verso chi
// guarda. La luce è quindi la stessa per tutti: si calcola una volta per immagine
const FLY = { ...TURN, luD: { value: new THREE.Vector3() }, luS: { value: new THREE.Vector3() }, shutter: { value: SHUTTER }, pxK: { value: 0 } };
function flyLight(cam, h) {
  FLY.pxK.value = 2 * Math.tan(cam.fov * Math.PI / 360) / cam.zoom / h; // metri per punto dello schermo a un metro di distanza
  const e = cam.matrixWorld.elements, n = [0.4 * e[8], 0.6 + 0.4 * e[9], 0.4 * e[10]], l = Math.hypot(...n); for (let i = 0; i < 3; i++) n[i] /= l;
  const v = [e[8], e[9], e[10]], d = 2 * (n[0] * v[0] + n[1] * v[1] + n[2] * v[2]);
  FLY.luD.value.fromArray(skyAt(...n)); FLY.luS.value.fromArray(skyAt(d * n[0] - v[0], d * n[1] - v[1], d * n[2] - v[2]).map((x) => 0.05 * x));
}
const flyMat = (vertexShader, fragmentShader) => new THREE.ShaderMaterial({ uniforms: FLY, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide });
function streakMaterial() {
  return flyMat(`${VERT_LIGHT}
attribute vec3 iPos; attribute vec3 iVel; attribute vec3 iSize; attribute vec3 iCol; attribute float iW; attribute float iSeed;
uniform float shutter, pxK; uniform vec3 luD, luS; varying vec3 vC; varying float vA; varying vec2 vQ; varying float vDust, vSc, vSd;
void main() {
  vec3 dsp = iVel * shutter;
  vec4 pa = viewMatrix * vec4(iPos - 0.5 * dsp, 1.0), pb = viewMatrix * vec4(iPos + 0.5 * dsp, 1.0);
  vec2 ax = pb.xy - pa.xy; float L = length(ax);
  // una scaglia lenta si vede ferma e rotola su se stessa: a volte larga, a volte di taglio
  float tum = iSeed + dot(iPos, vec3(9.0, 7.0, 11.0)), slow = iSize.z > 0.0 && L < 0.6 * iSize.x ? 1.0 : 0.0, sc = iSize.z > 1.5 ? 1.0 : 0.0;
  // le scaglie si riconoscono una per una anche da lontano: mai meno di 3 punti per 2
  float pm = -pa.z * pxK; vec2 sz = sc > 0.5 ? max(iSize.xy, pm * vec2(3.0, 2.0)) : iSize.xy;
  vec2 dn = slow > 0.5 ? vec2(cos(tum), sin(tum)) : L > 1e-7 ? ax / L : vec2(1.0, 0.0), pn = vec2(-dn.y, dn.x);
  vec4 mv = mix(pa, pb, position.x + 0.5);
  mv.xy += dn * position.x * sz.x + pn * position.y * sz.y * (slow > 0.5 || sc > 0.5 ? 0.35 + 0.65 * abs(sin(tum * 1.7 + iSeed)) : 1.0);
  gl_Position = projectionMatrix * mv;
  vA = clamp(iW * sz.x / (sz.x + length(dsp) * (1.0 - 0.45 * sc)), 0.0, 1.0) * min(1.0, abs(iSize.z));
  vDust = iSize.z < 0.0 ? 1.0 : 0.0; vSc = sc; vSd = iSeed;
  vC = shown(iCol * (sc > 0.5 ? 0.62 + 0.62 * abs(cos(tum * 1.7 + iSeed)) : slow > 0.5 ? 0.85 + 0.35 * abs(cos(tum * 1.7 + iSeed)) : 1.0) * luD + luS); vQ = position.xy * 2.0;
}`, `varying vec3 vC; varying float vA; varying vec2 vQ; varying float vDust, vSc, vSd;
void main() {
  if (vSc > 0.5) {
    // scaglia: orlo storto e scheggiato, ognuna diversa, e un lato più in luce dell'altro perché è un po' arricciata
    float a = fract(vSd * 0.37) * 6.2832, w = 1.0 - 0.30 * fract(vSd * 1.7) * abs(vQ.x) - 0.16 * sin(vQ.x * 3.1 + a), x = vQ.x + 0.32 * (fract(vSd * 2.9) - 0.5) * vQ.y + 0.10 * sin(vQ.y * 5.0 + a);
    float d = max(abs(x) * 1.06, abs(vQ.y) / w), sh = 0.80 + 0.34 * smoothstep(-0.9, 0.9, vQ.y * cos(a) + 0.6 * vQ.x * sin(a));
    gl_FragColor = vec4(vC * sh, vA * smoothstep(1.0, 0.80, d)); return;
  }
  gl_FragColor = vec4(vC, vA * (vDust > 0.5 ? smoothstep(1.0, 0.0, length(vQ)) : smoothstep(1.0, 0.45, abs(vQ.y)) * smoothstep(1.0, 0.7, abs(vQ.x))));
}`);
}

// Compagni di un truciolo disegnato: i trucioli veri che rappresenta si disegnano sulla scheda grafica, VEIL per ogni
// truciolo del campione, sparsi attorno a lui (distribuzione triangolare larga ±iH per asse, iH = distanza fra trucioli
// del campione in quel punto del getto), con la sua velocità (scia dell'otturatore) e misura e tono variati del ±40% e
// ±15%. Ognuno porta la copertura di (compagni veri / VEIL) trucioli (iW), così la copertura totale è quella vera.
// Il seme (iSeed) è del truciolo del campione: i compagni restano gli stessi da un fotogramma all'altro.
function veilMaterial(K) {
  return flyMat(`${VERT_LIGHT}
attribute vec3 iPos; attribute vec3 iVel; attribute vec3 iSize; attribute vec3 iCol; attribute float iW; attribute float iH; attribute float iSeed;
uniform float shutter; uniform vec3 luD, luS; varying vec3 vC; varying float vA; varying vec2 vQ;
// tre numeri a caso per volta, con soli interi (pcg3d)
vec3 rn(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v) * (1.0 / 4294967296.0); }
void main() {
  if (iW <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vC = vec3(0.0); vA = 0.0; vQ = vec2(0.0); return; }
  uvec3 sd = uvec3(floatBitsToUint(iSeed), uint(gl_InstanceID % ${K}), 7u);
  vec3 r1 = rn(sd), r2 = rn(sd + uvec3(0u, 0u, 1u)), r3 = rn(sd + uvec3(0u, 0u, 2u));
  vec3 P = iPos + (r1 - r2) * iH;
  vec2 sz = iSize.xy * (0.6 + 0.8 * r3.x);
  vec3 dsp = iVel * shutter;
  vec4 pa = viewMatrix * vec4(P - 0.5 * dsp, 1.0), pb = viewMatrix * vec4(P + 0.5 * dsp, 1.0);
  vec2 ax = pb.xy - pa.xy; float L = length(ax);
  // da fermo o quasi un truciolo è girato a caso
  vec2 dn = L > 2e-3 ? ax / L : vec2(cos(r3.y * 6.2832), sin(r3.y * 6.2832)), pn = vec2(-dn.y, dn.x);
  vec4 mv = mix(pa, pb, position.x + 0.5);
  mv.xy += dn * position.x * sz.x + pn * position.y * sz.y;
  gl_Position = projectionMatrix * mv;
  vA = clamp(iW * sz.x / (sz.x + L), 0.0, 1.0);
  vC = shown(iCol * (0.85 + 0.3 * r3.z) * luD + luS); vQ = position.xy * 2.0;
}`, `varying vec3 vC; varying float vA; varying vec2 vQ;
void main() { gl_FragColor = vec4(vC, vA * smoothstep(1.0, 0.45, abs(vQ.y)) * smoothstep(1.0, 0.7, abs(vQ.x))); }`);
}

// Trucioli a terra. Piastrella di 24 cm: scaglie arricciate di 3-14 mm, schegge e pezzetti di corteccia, coi colori della
// segatura vera della foto della ceppaia (vedi scripts/trucioli.c). Il rango dice in che ordine compaiono: ogni truciolo
// sta intero, col suo bordo e la sua ombra
let CT = null;
export function chipTex() {
  if (CT) return CT;
  const tl = new THREE.TextureLoader(), T = (u, srgb) => { const t = tl.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return { value: t }; };
  CT = { sCol: T('tex/trucioli_col.jpg', true), sNor: T('tex/trucioli_nor.jpg'), sRank: T('tex/trucioli_rango.png'), vnT: { value: noiseTile() } };
  CT.sRank.value.magFilter = THREE.NearestFilter;
  return CT;
}
// ombra di contatto degli oggetti (la stessa del terreno: vedi renderContactShadow), centro e mezzo lato in metri
export const SHADE = { shMap: { value: null }, shBox: { value: new THREE.Vector3(0, 0, 2) }, shK: { value: 0 }, shD: { value: 1 }, shL: { value: 0 } };
export const SHADE_GLSL = `
uniform sampler2D shMap; uniform vec3 shBox; uniform float shK, shD, shL;
float contactShade(vec2 p) { vec2 u = (p - shBox.xy) / shBox.z * 0.5 + 0.5; vec2 e = step(abs(u - 0.5), vec2(0.5)); vec4 t = texture2D(shMap, u); return shD * mix(1.0, shL > 0.5 ? t.r : 1.0 - t.a * shK, e.x * e.y); }`;
const CHIPS_GLSL = `
uniform vec3 tint; uniform sampler2D sCol, sNor, sRank;
${VN_GLSL}
${SHADE_GLSL}
// p: punto a terra (m), h: spessore dello strato (m). Due copie della piastrella, girate e sfalsate, scelte a chiazze: la
// ripetizione non si vede. Dove lo strato è sottile si vedono solo i trucioli arrivati per primi, uno per uno, e fra loro
// muschio e foglie; lo spessore che copre tutto cambia da punto a punto (le foglie piane si coprono subito, i ciuffi di
// muschio spuntano a lungo). Da vicino il bordo di ogni truciolo è netto, da lontano la copertura è quella media
#define CHIPS(p, h) float pick = step(0.5, vn2((p) * 9.0)); vec2 suv = pick > 0.5 ? (p) / 0.24 : vec2((p).y, -(p).x) / 0.24 + 0.37; \
  float nz = vn2((p) * 14.0) * 0.55 + vn2((p) * 37.0 + 5.0) * 0.45, full = 1.0 - exp(-1.6 * (h) / (0.006 + 0.036 * smoothstep(0.3, 0.9, nz))); \
  float px = max(length(dFdx(suv)), length(dFdy(suv))) * 1024.0, sharp = mix(40.0, 1.6, clamp((px - 1.0) / 7.0, 0.0, 1.0)), on = step(1e-5, h); \
  float cover = clamp((full - texture2D(sRank, suv).r * 1.02) * sharp + 0.5, 0.0, 1.0) * on * smoothstep(0.0, 0.12, full); \
  float under = clamp((full - texture2D(sRank, suv + vec2(0.0052, 0.0068)).r * 1.02) * sharp + 0.5, 0.0, 1.0) * on * 0.6; \
  vec3 cc = texture2D(sCol, suv).rgb; cc *= pow(dot(cc, vec3(0.3, 0.6, 0.1)) / 0.43, 0.7); \
  cc *= 0.62 + 0.55 * smoothstep(0.15, 0.9, vn2((p) * 60.0 + 9.0) * 0.5 + nz * 0.5); \
  diffuseColor.a = cover + (1.0 - cover) * under; \
  diffuseColor.rgb = mix(vec3(0.018, 0.014, 0.010), tint * cc, cover / max(diffuseColor.a, 1e-3)) * csh; \
  if (diffuseColor.a < 0.02) discard;
#define CHIPN(wn0) vec3 dn = texture2D(sNor, suv).xyz * 2.0 - 1.0; dn.xy = pick > 0.5 ? dn.xy : vec2(-dn.y, dn.x); \
  vec3 wn = normalize((wn0) + vec3(dn.x, 0.0, dn.y) * 1.3), vv = normalize(cameraPosition - vP); \
  gl_FragColor = vec4(diffuseColor.rgb * skyD(wn) + 0.05 * csh * skyD(reflect(-vv, wn)), diffuseColor.a);
`;
const groundMat = (uniforms, vertexShader, fragmentShader, more = {}) => new THREE.ShaderMaterial({ uniforms: { ...TURN, ...uniforms }, vertexShader, fragmentShader: SKY_GLSL + CHIPS_GLSL + fragmentShader, transparent: true, ...more });
// segatura rimasta attorno a un ceppo (raggio r del fusto, m): la stessa, fitta al ceppo e sempre più rada
export function chipPatch(r, tint) {
  const mat = groundMat({ ...chipTex(), ...SHADE, tint: { value: tint.clone() }, seed: { value: new THREE.Vector3(rand() * 5, rand() * 5, r) } },
    'varying vec2 vXZ; varying vec3 vP; void main() { vXZ = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    `varying vec2 vXZ; varying vec3 vP; uniform vec3 seed;
void main() {
  float csh = shD * 0.9, a0 = atan(vXZ.y, vXZ.x), rr = length(vXZ) - seed.z;
  if (rr > 0.75) discard;
  vec4 diffuseColor = vec4(1.0);
  // più da una parte (dove usciva il getto) e a chiazze
  float hh = 0.010 * exp(-rr / (0.10 + 0.16 * (0.5 + 0.5 * cos(a0 - seed.x)))) * (0.25 + 1.1 * vn2(vXZ * 7.0 + seed.xy)) * smoothstep(1.0, 0.6, rr / 0.75);
  vec2 q0 = vXZ + seed.xy;
  CHIPS(q0, hh)
  CHIPN(vec3(0.0, 1.0, 0.0))
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, { depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).scale(2 * r + 1.5, 1, 2 * r + 1.5), mat);
  m.renderOrder = 1;
  return m;
}
// Segatura rimasta indietro lungo il fusto: la forma vera del mucchio, ferma (vedi Pile.lembo)
const lemboMats = [];
function lemboMat(tint) {
  let m = lemboMats.find((q) => q.uniforms.tint.value.equals(tint)); if (m) return m;
  m = groundMat({ ...chipTex(), ...SHADE, tint: { value: tint.clone() } }, 'varying vec2 vXZ; varying float vH; varying vec3 vWN, vP; void main() { vXZ = uv; vH = position.y; vec4 w = modelMatrix * vec4(position.x, position.y + 3e-4, position.z, 1.0); vP = w.xyz; vWN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }', `varying vec2 vXZ; varying float vH; varying vec3 vWN, vP;
void main() {
  if (vH < 2e-5) discard;
  vec4 diffuseColor = vec4(1.0);
  float csh = contactShade(vP.xz);
  CHIPS(vXZ, vH)
  CHIPN(vWN)
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, { depthWrite: false }); lemboMats.push(m); return m;
}
// Mucchio a terra: griglia di altezze. Ogni truciolo che arriva aggiunge il suo volume sciolto; dove la pendenza supera
// l'angolo di riposo la segatura scivola verso il basso.
class Pile {
  constructor(scene, mobile) {
    this.cell = mobile ? 0.02 : 0.01;
    // da 1,9 m davanti a 0,6 m dietro il tronco, e per tutta la lunghezza del tronco più lungo (3 m)
    this.x0 = -1.9;
    this.z0 = -1.7;
    this.nx = Math.round(2.5 / this.cell) + 1;
    this.nz = Math.round(3.4 / this.cell) + 1;
    this.h = new Float32Array(this.nx * this.nz);
    this.active = 0;
    this.j0 = this.nz; this.j1 = -1;
    this.tex = new THREE.DataTexture(this.h, this.nx, this.nz, THREE.RedFormat, THREE.FloatType);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter;
    this.tex.needsUpdate = true;
    const g = new THREE.PlaneGeometry((this.nx - 1) * this.cell, (this.nz - 1) * this.cell, this.nx - 1, this.nz - 1).rotateX(-Math.PI / 2);
    g.translate(this.x0 + (this.nx - 1) * this.cell / 2, 0, this.z0 + (this.nz - 1) * this.cell / 2);
    this.tint = { value: new THREE.Color(1, 1, 1) };
    // off: di quanto la griglia sta spostata (meno di una cella); orig: quanto è scorso il mondo da quando è vuota, perché la trama resti ferma sul terreno
    this.off = { value: new THREE.Vector2() }; this.orig = { value: new THREE.Vector2() };
    const mat = groundMat({ ...chipTex(), ...SHADE, tint: this.tint, hMap: { value: this.tex }, grid: { value: new THREE.Vector4(this.x0, this.z0, this.cell, 0) }, dims: { value: new THREE.Vector2(this.nx, this.nz) }, off: this.off, orig: this.orig }, `
uniform sampler2D hMap; uniform vec4 grid; uniform vec2 dims, off; varying float vH; varying vec2 vXZ; varying vec3 vWN, vP;
void main() {
  ivec2 t = ivec2(round((position.x - grid.x) / grid.z), round((position.z - grid.y) / grid.z)), hi = ivec2(dims) - 1;
  float hC = texelFetch(hMap, t, 0).r;
  float hL = texelFetch(hMap, clamp(t - ivec2(1, 0), ivec2(0), hi), 0).r, hR = texelFetch(hMap, clamp(t + ivec2(1, 0), ivec2(0), hi), 0).r;
  float hD = texelFetch(hMap, clamp(t - ivec2(0, 1), ivec2(0), hi), 0).r, hU = texelFetch(hMap, clamp(t + ivec2(0, 1), ivec2(0), hi), 0).r;
  vWN = normalize(vec3(hL - hR, 2.0 * grid.z, hD - hU));
  vP = position + vec3(off.x, hC + 4e-4, off.y); vH = hC; vXZ = vP.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`, `
varying float vH; varying vec2 vXZ; varying vec3 vWN, vP; uniform vec2 orig;
void main() {
  // fuori dallo strato non c'è niente da disegnare
  if (vH < 2e-5) discard;
  vec4 diffuseColor = vec4(1.0);
  float csh = contactShade(vXZ);
  vec2 suolo = vXZ - orig;
  CHIPS(suolo, vH)
  CHIPN(vWN)
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.rows();
  }
  reset() {
    this.h.fill(0);
    this.tex.needsUpdate = true;
    this.active = 0; this.off.value.set(0, 0); this.orig.value.set(0, 0);
    this.j0 = this.nz; this.j1 = -1; this.rows();
  }
  // si disegnano solo le righe della griglia dove c'è segatura
  rows() {
    const g = this.mesh.geometry, a = Math.max(0, this.j0 - 2), b = Math.min(this.nz - 1, this.j1 + 2), k = (this.nx - 1) * 6;
    this.any = this.j1 >= 0;
    g.setDrawRange(this.any ? a * k : 0, this.any ? (b - a) * k : 0);
  }
  height(x, z) {
    const i = Math.round((x - this.off.value.x - this.x0) / this.cell), j = Math.round((z - this.off.value.y - this.z0) / this.cell);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return 0;
    return this.h[j * this.nx + i];
  }
  add(x, z, vol) {
    const fx = (x - this.off.value.x - this.x0) / this.cell, fz = (z - this.off.value.y - this.z0) / this.cell, i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= this.nx - 1 || j >= this.nz - 1) return;
    const ax = fx - i, az = fz - j, dh = vol / (this.cell * this.cell), H = this.h, n = this.nx;
    H[j * n + i] += dh * (1 - ax) * (1 - az);
    H[j * n + i + 1] += dh * ax * (1 - az);
    H[(j + 1) * n + i] += dh * (1 - ax) * az;
    H[(j + 1) * n + i + 1] += dh * ax * az;
    this.active = 1.5;
    if (j < this.j0) this.j0 = j;
    if (j + 1 > this.j1) this.j1 = j + 1;
  }
  // Il mondo scorre di (dx, dz) (chi taglia va avanti lungo il fusto, o il fusto rotola): la segatura a terra va con lui, resta dov'è caduta. Quella che esce dalla
  // griglia si stacca come superficie ferma, da lasciare lì (restituita, o null)
  scorre(dx, dz) {
    const o = this.off.value; o.x += dx; o.y += dz; this.orig.value.x += dx; this.orig.value.y += dz; const di = Math.trunc(o.x / this.cell + 1e-6 * Math.sign(o.x)), dj = Math.trunc(o.y / this.cell + 1e-6 * Math.sign(o.y)); if (!di && !dj) return null;
    const n = this.nx, m = this.nz, H = this.h, via = this.any ? this.lembo((i, j) => i + di < 0 || i + di >= n || j + dj < 0 || j + dj >= m) : null; o.x -= di * this.cell; o.y -= dj * this.cell;
    if (this.any) { const N = new Float32Array(n * m); let j0 = m, j1 = -1; for (let j = Math.max(0, this.j0 - 1); j <= Math.min(m - 1, this.j1 + 1); j++) { const J = j + dj; if (J < 0 || J >= m) continue; for (let i = Math.max(0, -di); i < Math.min(n, n - di); i++) { const h = H[j * n + i]; if (h > 0) { N[J * n + i + di] = h; if (J < j0) j0 = J; if (J > j1) j1 = J; } } } H.set(N); this.j0 = j0; this.j1 = j1; this.rows(); this.tex.needsUpdate = true; }
    return via;
  }
  // la segatura delle celle scelte come superficie a sé, a maglie di 4 cm, già spostata dove sta adesso; null se non ce n'è
  lembo(scelta) {
    const q = Math.max(1, Math.round(0.04 / this.cell)), n = Math.ceil(this.nx / q) + 1, m = Math.ceil(this.nz / q) + 1, A = new Float32Array(n * m), H = this.h; let tot = 0;
    for (let j = Math.max(0, this.j0); j <= Math.min(this.nz - 1, this.j1); j++) for (let i = 0; i < this.nx; i++) { const h = H[j * this.nx + i]; if (h > 1e-6 && scelta(i, j)) { const x = i / q, z = j / q, a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b, k = h / (q * q); A[b * n + a] += k * (1 - u) * (1 - v); A[b * n + a + 1] += k * u * (1 - v); A[(b + 1) * n + a] += k * (1 - u) * v; A[(b + 1) * n + a + 1] += k * u * v; tot += h; } }
    if (tot * this.cell * this.cell < 1e-7) return null; // meno di un decimo di centimetro cubo
    const P = [], N = [], U = [], I = [], id = new Int32Array(n * m).fill(-1), c = q * this.cell, x0 = this.x0 + this.off.value.x, z0 = this.z0 + this.off.value.y, g = this.orig.value, at = (a, b) => a < 0 || b < 0 || a >= n || b >= m ? 0 : A[b * n + a];
    const nodo = (a, b) => { const k = b * n + a; if (id[k] < 0) { id[k] = P.length / 3; const x = x0 + a * c, z = z0 + b * c, nx = at(a - 1, b) - at(a + 1, b), nz = at(a, b - 1) - at(a, b + 1), l = Math.hypot(nx, 2 * c, nz); P.push(x, at(a, b), z); N.push(nx / l, 2 * c / l, nz / l); U.push(x - g.x, z - g.y); } return id[k]; };
    for (let b = 0; b < m - 1; b++) for (let a = 0; a < n - 1; a++) if (at(a, b) + at(a + 1, b) + at(a, b + 1) + at(a + 1, b + 1) > 2e-5) { const p = nodo(a, b), r = nodo(a + 1, b), s = nodo(a, b + 1), t = nodo(a + 1, b + 1); I.push(p, s, r, r, s, t); }
    if (!I.length) return null; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I);
    const M = new THREE.Mesh(G, lemboMat(this.tint.value)); M.renderOrder = 1; return M;
  }
  // scivolamento: fra due celle vicine la differenza di quota non supera cella·tan(angolo di riposo)
  relax(dt) {
    if (this.active <= 0) return;
    this.active -= dt;
    this.j0 = Math.max(0, this.j0 - 1); this.j1 = Math.min(this.nz - 1, this.j1 + 1); this.rows();
    const H = this.h, n = this.nx, m = this.nz, lim = REPOSE * this.cell;
    for (let pass = 0; pass < 2; pass++) for (let j = this.j0; j <= Math.min(m - 1, this.j1); j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, h0 = H[k];
      if (h0 <= 0) continue;
      if (i + 1 < n) { const d = h0 - H[k + 1]; if (Math.abs(d) > lim) { const q = (Math.abs(d) - lim) * 0.25 * Math.sign(d); H[k] -= q; H[k + 1] += q; } }
      if (j + 1 < m) { const d = H[k] - H[k + n]; if (Math.abs(d) > lim) { const q = (Math.abs(d) - lim) * 0.25 * Math.sign(d); H[k] -= q; H[k + n] += q; } }
    }
    this.tex.needsUpdate = true;
  }
}

// Trucioli in volo: calcolati uno per uno (array compatti, niente oggetti per truciolo), fino a 14.000 in volo sul telefono e 30.000 sul
// computer. Un taglio di traverso stacca 60-80 cm³ di legno al secondo: qualche migliaio di scaglie, una decina di migliaia di trucioli
// medi e molto fine. Del fine si calcola un campione; per ognuno la scheda grafica
// disegna 8 compagni sparsi quanto la distanza fra un truciolo del campione e l'altro in quel punto del getto, con la
// copertura dei trucioli veri che rappresentano (vedi veilMaterial). Così la densità del getto è quella vera.
// l: lunghezza (m), w: larghezza (m), lw: lunghezza per larghezza media (m²), piu: quanti se ne disegnano per ognuno vero, quota: parte del
// limite di trucioli disegnati al secondo
const FORME = [{ l: [1.6e-3, 3.8e-3], w: [1.4e-3, 2.6e-3], lw: 4.6e-6, piu: 1, quota: 0.18 }, { l: [3.2e-3, 7.5e-3], w: [2.4e-3, 4e-3], lw: 15e-6, piu: 1.3, quota: 0.36 }, { l: [6e-3, 18e-3], w: [3.6e-3, 6.4e-3], lw: 52e-6, piu: 3.4, quota: 0.46 }];
const STREAK = 0.62; // copertura media del quadrilatero di un truciolo (bordi sfumati)
function flakeGeometry() {
  const g = new THREE.BufferGeometry(), P = [], N = [], C = [], I = [], S = 4;
  for (let k = 0; k <= S; k++) {
    const u = k / S - 0.5, y = 1 - 4 * u * u, w = 0.5 * (k === 0 ? 0.72 : k === S ? 0.86 : 1), c = 0.8 + 0.2 * y;
    for (const q of [-1, 1]) { P.push(u, y + 0.04, q * w + (k === 1 ? 0.05 : k === 3 ? -0.05 : 0)); const m = Math.hypot(8 * u * 0.3, 1); N.push(8 * u * 0.3 / m, 1 / m, 0); C.push(c, c, c); }
    if (k < S) { const o = 2 * k; I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  }
  const o = 2 * S + 2;
  for (const [x, z] of [[-0.42, -0.35], [-0.42, 0.75], [0.6, -0.35], [0.6, 0.75]]) { P.push(x, 0.015, z); N.push(0, 1, 0); C.push(0.025, 0.02, 0.016); }
  I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  return g;
}

export class Sawdust {
  constructor(scene, mobile) {
    this.maxAir = mobile ? 14000 : 30000;
    this.maxRest = mobile ? 12000 : 30000;
    this.rate = mobile ? 33000 : 54000; // trucioli del campione al secondo, al massimo
    this.restRate = mobile ? 5000 : 12000; // scaglie posate disegnate al secondo, al massimo
    this.load = 1; // quota della nuvola disegnata davvero (cala se il telefono rallenta: ogni truciolo ne vale di più)
    const N = this.maxAir, K = this.K = 8; // compagni disegnati per ogni truciolo del campione
    const q = new THREE.PlaneGeometry(1, 1);
    const dyn = (n) => new THREE.InstancedBufferAttribute(new Float32Array(N * n), n).setUsage(THREE.DynamicDrawUsage);
    this.aPos = dyn(3);
    this.aVel = dyn(3);
    this.aSize = dyn(3);
    this.aCol = dyn(3);
    this.aW = dyn(1);
    this.aVW = dyn(1);
    this.aH = dyn(1);
    this.aSeed = dyn(1);
    // per i compagni gli stessi dati, letti una volta ogni K disegni
    const per = (a) => new THREE.InstancedBufferAttribute(a.array, a.itemSize, false, K).setUsage(THREE.DynamicDrawUsage);
    this.vAttr = { iPos: per(this.aPos), iVel: per(this.aVel), iSize: per(this.aSize), iCol: per(this.aCol), iW: per(this.aVW), iH: per(this.aH), iSeed: per(this.aSeed) };
    const geo = (attrs) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = q.index;
      g.attributes.position = q.attributes.position;
      g.attributes.uv = q.attributes.uv;
      g.attributes.normal = q.attributes.normal;
      for (const [k, v] of Object.entries(attrs)) g.setAttribute(k, v);
      g.instanceCount = 0;
      return g;
    };
    this.air = new THREE.Mesh(geo({ iPos: this.aPos, iVel: this.aVel, iSize: this.aSize, iCol: this.aCol, iW: this.aW, iSeed: this.aSeed }), streakMaterial());
    this.veil = new THREE.Mesh(geo(this.vAttr), veilMaterial(K));
    for (const m of [this.veil, this.air]) { m.frustumCulled = false; m.renderOrder = 3; scene.add(m); }
    // stato di ogni particella (indice i; posizione e velocità stanno direttamente negli attributi disegnati)
    const f = () => new Float32Array(N);
    this.len = f(); this.wid = f(); this.th = f(); this.k = f(); this.A = f(); this.w = f(); this.age = f(); this.life = f();
    this.s = f(); this.q = f(); this.pre = f();
    this.defl = new Uint8Array(N);
    this.dust = new Uint8Array(N);
    this.n = 0;
    this.pend = [0, 0, 0];
    // scaglie posate (in cima al mucchio e sul tronco): le ultime arrivate, ognuna nella sua posizione
    // scaglia: nastro ad arco in 4 tratti; scala x = lunghezza, y = altezza dell'arco (da quasi piatta a ricciolo),
    // z = larghezza. Sotto, spostata di lato, la sua ombra a terra (due triangoli scuri)
    this.rest = new THREE.InstancedMesh(flakeGeometry(), new THREE.ShaderMaterial({ uniforms: { ...SHADE, ...TURN }, side: THREE.DoubleSide, vertexColors: true,
      vertexShader: `${VERT_LIGHT}${SHADE_GLSL}
varying vec3 vC;
void main() {
  mat3 im = mat3(instanceMatrix); vec4 w = instanceMatrix * vec4(position, 1.0), w0 = instanceMatrix[3];
  vec3 n = normalize(im * (normal / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])))), v = normalize(cameraPosition - w.xyz);
  if (dot(n, v) < 0.0) n = -n;
  // la faccia in basso è l'ombra sul terreno: scura, non riflette il cielo
  float k = w0.y < 0.1 ? contactShade(w0.xz) : 1.0, sh = position.y < 0.02 ? 0.12 : 1.0;
  vC = shown((color * instanceColor * k * skyD(n) + 0.05 * k * skyD(reflect(-v, n))) * sh);
  gl_Position = projectionMatrix * viewMatrix * w;
}`, fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }' }), this.maxRest);
    this.rest.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * this.maxRest).fill(1), 3);
    this.restDirty = 0;
    this.restN = 0;
    this.rest.count = 0;
    this.rest.frustumCulled = false;
    this.rest.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.rest);
    this.restData = [];
    this.restBudget = 0;
    this.pile = new Pile(scene, mobile);
    this.dummy = new THREE.Object3D();
    this.col = new THREE.Color();
    this.tint = new THREE.Color(0xf0dcb8);
    // frazione di trucioli di corteccia (area della corteccia sulla sezione) e loro colore
    this.barkFrac = 0.1;
    this.barkCol = new THREE.Color(0.13, 0.085, 0.055);
    this.knotFrac = 0; // trucioli di nodo: bruno-rossicci
    this.carry = [0, 0, 0];
    this.carryDust = 0;
    // volume di legno tagliato per ogni sbuffo di polvere disegnato
    this.dustVol = mobile ? 2.5e-7 : 1.25e-7;
    this.v = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
    this.nrm = new THREE.Vector3();
    this.tmp = new THREE.Vector3();
    this.dirty = true;
  }
  // luce dei trucioli in volo per questa inquadratura
  light(camera, h) { flyLight(camera, h); }
  get meshes() { return [this.air, this.veil, this.rest, this.pile.mesh]; }
  get airborne() { return this.n; }
  reset(tint) {
    this.n = 0;
    this.pend = [0, 0, 0];
    this.air.geometry.instanceCount = this.veil.geometry.instanceCount = 0;
    this.rest.count = this.restN = 0;
    this.restData.length = 0;
    this.carry = [0, 0, 0];
    this.pile.reset();
    if (tint) {
      // colore della segatura: quello della segatura d'abete della foto, corretto per la specie (rel)
      this.pile.tint.value.copy(tint).multiply(PILE_CAL);
      this.tint.copy(SAWDUST).multiply(PILE_CAL).multiply(tint);
    }
  }
  // weight: per un truciolo quanti trucioli veri rappresenta; per la polvere la sezione d'ombra totale delle
  // particelle fini dello sbuffo (m²). qd: secondi fra un truciolo disegnato e il successivo in quel getto
  add(px, py, pz, vx, vy, vz, len, wid, th, rho, weight, dust = false, bark = false, qd = 0, big = false) {
    if (this.n >= this.maxAir) return false;
    const i = this.n++, o = 3 * i;
    const P = this.aPos.array, V = this.aVel.array, S = this.aSize.array, C = this.aCol.array;
    P[o] = px; P[o + 1] = py; P[o + 2] = pz;
    V[o] = vx; V[o + 1] = vy; V[o + 2] = vz;
    // area esposta media del ricciolo (lunghezza raccolta CURL·len), massa del nastro intero
    const lc = dust ? len : len * (big ? FLAT : CURL), area = (lc * wid + lc * wid * 0.6 + wid * th) / 2;
    this.k[i] = 0.5 * 1.2 * 1.1 * area / (rho * len * wid * th);
    // ogni truciolo ha il suo tono (legno primaticcio più chiaro, tardivo più scuro); quelli di corteccia sono bruni
    const c = bark === 2 ? this.col.copy(this.tint).multiplyScalar(0.8 + 0.4 * rand()) : bark ? this.col.copy(this.barkCol).multiplyScalar(0.7 + 0.5 * rand()) : this.col.copy(this.tint).multiplyScalar(dust ? 1.05 : 0.74 + 0.36 * rand());
    if (bark === 2) { c.r *= 0.60; c.g *= 0.46; c.b *= 0.33; }
    C[o] = c.r; C[o + 1] = c.g; C[o + 2] = c.b;
    this.len[i] = len; this.wid[i] = wid; this.th[i] = th;
    this.dust[i] = dust ? 1 : 0;
    this.age[i] = 0;
    this.life[i] = dust ? 2.5 + 3 * rand() : 9;
    this.defl[i] = 0;
    this.s[i] = 0;
    this.q[i] = qd;
    this.pre[i] = 0;
    this.aSeed.array[i] = rand() * 1000;
    this.aVW.array[i] = 0;
    if (dust) {
      // la polvere: opacità 1 - exp(-sezione / area dello sbuffo), cala man mano che lo sbuffo si allarga
      this.A[i] = weight;
      this.w[i] = 0;
      S[o] = len; S[o + 1] = wid; S[o + 2] = -1;
      this.aW.array[i] = 1 - Math.exp(-weight / (0.785 * len * wid));
    } else {
      // dimensione apparente: un ricciolo che gira mostra la sua lunghezza raccolta e circa tre quarti della larghezza
      this.w[i] = weight;
      S[o] = len * (big ? FLAT : CURL); S[o + 1] = Math.max(wid * (big ? 0.95 : 0.75), th); S[o + 2] = big ? 2 : 1;
      this.A[i] = STREAK * S[o] * S[o + 1];
      this.aW.array[i] = 1;
    }
    this.dirty = true;
    return true;
  }
  // copia la particella j al posto della i (per togliere la i senza buchi)
  move(j, i) {
    const P = this.aPos.array, V = this.aVel.array, S = this.aSize.array, C = this.aCol.array;
    for (let k = 0; k < 3; k++) { P[3 * i + k] = P[3 * j + k]; V[3 * i + k] = V[3 * j + k]; S[3 * i + k] = S[3 * j + k]; C[3 * i + k] = C[3 * j + k]; }
    this.aW.array[i] = this.aW.array[j]; this.aVW.array[i] = this.aVW.array[j]; this.aH.array[i] = this.aH.array[j]; this.aSeed.array[i] = this.aSeed.array[j];
    this.len[i] = this.len[j]; this.wid[i] = this.wid[j]; this.th[i] = this.th[j]; this.k[i] = this.k[j]; this.A[i] = this.A[j];
    this.w[i] = this.w[j]; this.age[i] = this.age[j]; this.life[i] = this.life[j]; this.s[i] = this.s[j]; this.q[i] = this.q[j]; this.pre[i] = this.pre[j];
    this.defl[i] = this.defl[j]; this.dust[i] = this.dust[j];
    this.dirty = true;
  }
  // getto di un passo: volume tagliato (m³), avanzamento medio per dente d0 (mm), dove esce, direzione e velocità.
  // d0 è di pochi centesimi di millimetro, ma i denti non mordono tutti uguale: la catena saltella, un dente prende una scaglia spessa
  // (il limitatore ne lascia fino a 0,65 mm) e i successivi strisciano. Una catena affilata butta fuori soprattutto scaglie larghe come
  // mezzo solco, lunghe 6-18 mm; attorno volano trucioli medi e un po' di fine. Quote e spessori medi sono stime, tarate sul getto del
  // video "$1,600 Chainsaw": bianco e coprente all'uscita, poi scaglie riconoscibili una per una. Con spinta leggera più fine
  emit(vol, d0, rho, exit, dir, speed, side, dt) {
    if (vol <= 0) return;
    // catena consumata (filo da 1 a 0): schiaccia e gratta invece di piallare, niente scaglie e tanta polvere
    const k = Math.min(1, d0 / 0.03), q = this.filo ?? 1, sc = (0.35 + 0.23 * k) * q * q, me = 0.32 * (0.35 + 0.65 * q);
    this.part(0, vol * (1 - sc - me), 0.05, rho, exit, dir, speed, side, dt);
    this.part(1, vol * me, 0.12, rho, exit, dir, speed, side, dt);
    this.part(2, vol * sc, 0.17 + 0.05 * k, rho, exit, dir, speed, side, dt);
    this.fine(vol * 0.4 * (1 + 3 * (1 - q)), d0, rho, exit, dir, speed, side);
  }
  // kd: 0 fine, 1 trucioli medi, 2 scaglie; dm: spessore medio (mm)
  part(kd, vol, dm, rho, exit, dir, speed, side, dt) {
    const th = dm / 1e3 * FK.t, F = FORME[kd];
    // quanti disegnarne: al massimo rate al secondo, e meno quando lo spazio per i trucioli in volo si riempie (in modo da riempire il posto
    // libero in non meno di 0,3 s), così il campione si dirada con continuità invece di interrompersi. Uno disegnato può valere più trucioli
    // veri (il fine) o meno di uno (le scaglie, che si disegnano più fitte del vero di F.piu volte: il volume nel mucchio resta quello giusto)
    const nReal = vol / (F.lw * FK.l * FK.w * th), free = Math.max(0, this.maxAir * this.load - this.n - 200);
    const nRate = Math.min(nReal * F.piu, F.quota * this.rate * this.load * dt, F.quota * free * dt / 0.3);
    this.carry[kd] += nRate;
    const n = Math.floor(this.carry[kd]);
    this.carry[kd] -= n;
    // quelli che non trovano posto passano ai prossimi disegnati un po' alla volta: la quantità vera non si perde
    if (n <= 0) { this.pend[kd] += nReal; return; }
    const take = Math.min(this.pend[kd], nReal), weight = (nReal + take) / n, qd = dt / Math.max(1, nRate);
    this.pend[kd] -= take;
    const v = this.v, nrm = this.nrm.crossVectors(side, dir).normalize();
    for (let i = 0; i < n; i++) {
      const len = (F.l[0] + (F.l[1] - F.l[0]) * rand() ** 1.7) * FK.l, wid = Math.min(len, (F.w[0] + (F.w[1] - F.w[0]) * rand()) * FK.w);
      // quasi tutti escono lanciati dalla catena a 30-65% della sua velocità, a ventaglio (~±25° nel piano della barra,
      // ~±10° di lato); uno su sette, staccato dai denti prima dell'uscita, cade dal solco quasi da fermo
      const g1 = (rand() + rand() + rand() - 1.5) * 0.6;
      if (rand() < 0.15) v.set((rand() - 0.5) * 0.6, -0.3 - 0.8 * rand(), (rand() - 0.5) * 0.3).addScaledVector(dir, 0.6 * rand());
      // qualche scaglia rimbalza fra i denti e il bordo del solco e vola larga e lenta attorno a chi taglia (nel video si
      // vedono una per una davanti alla manica)
      else if (kd === 2 && rand() < 0.1) v.copy(dir).multiplyScalar(0.5 * rand()).addScaledVector(nrm, (rand() - 0.5) * 1.6).addScaledVector(side, (rand() - 0.5) * 1.6).multiplyScalar(speed * (0.1 + 0.14 * rand()));
      else v.copy(dir).addScaledVector(nrm, g1).addScaledVector(side, (rand() - 0.5) * 0.36).normalize().multiplyScalar(speed * (0.3 + 0.35 * rand()));
      // i trucioli escono di continuo durante il fotogramma (il getto si calcola prima del loro moto, nello stesso
      // fotogramma): ognuno vola solo per il tempo che resta dal suo istante d'uscita
      const r1 = (rand() - 0.5) * 0.007;
      if (this.add(exit.x + side.x * r1, exit.y + side.y * r1, exit.z + side.z * r1, v.x, v.y, v.z,
        len, wid, th * (0.7 + 0.6 * rand()), rho, weight, false, rand() < this.barkFrac ? 1 : rand() < this.knotFrac ? 2 : 0, qd, kd === 2)) this.pre[this.n - 1] = -rand() * Math.min(dt, 0.1);
    }
  }
  fine(vol, d0, rho, exit, dir, speed, side) {
    // polvere fine (sotto 0,125 mm): poca massa (~1,5%) ma moltissima superficie, quindi si vede come una nuvola chiara.
    // Parte col getto (20-45% della velocità della catena, a cono di ~±30°), l'aria la ferma in un metro o due, poi
    // resta sospesa qualche secondo e scende piano. Ogni sbuffo disegnato ne rappresenta molta; di più con trucioli
    // sottili (spinta leggera)
    this.carryDust += vol / this.dustVol * (d0 < 0.2 ? 1.6 : 1);
    const nd = Math.min(12, Math.floor(this.carryDust));
    this.carryDust -= nd;
    // particelle fini ~1,5% del volume, raggio medio ~25 µm: sezione d'ombra = volume · 3 / (4 r)
    const Ad = 0.015 * this.dustVol * 3 / (4 * 25e-6);
    // se la catena corre verso il corpo (taglio col tratto di sotto) la polvere esce col getto dall'apertura del carter
    // (pianta in piedi: la posa della motosega è nel sistema del tronco, il getto nel mondo; (x, y, z) -> (x, z, -y))
    const Sp = this.pose, ca = Sp ? Math.cos(Sp.a) : 1, sa = Sp ? Math.sin(Sp.a) : 0, vt = this.vert, T = this.T, L = !vt && Sp && Sp.l < 0 ? -1 : 1;
    const toBody = Sp && (vt ? -ca * (T[0] * dir.x + T[1] * dir.y + T[2] * dir.z) - sa * (T[3] * dir.x + T[4] * dir.y + T[5] * dir.z) : dir.x * -ca * L + dir.y * -sa) > 0.7;
    const v = this.v, nrm = this.nrm.crossVectors(side, dir).normalize();
    for (let i = 0; i < nd; i++) {
      const g2 = (rand() + rand() - 1) * 0.55, sz = 0.02 + 0.025 * rand(), sz2 = 0.02 + 0.025 * rand();
      if (toBody) {
        const fi = (12 + 30 * rand()) * Math.PI / 180, psi = ((rand() + rand() - 1) * 30 + 8) * Math.PI / 180, sp = speed * (0.2 + 0.25 * rand());
        const vx = -sp * Math.cos(fi) * Math.cos(psi), vy = -sp * Math.sin(fi);
        const lx = Sp.x + OUT.x * ca - OUT.y * sa, ly = Sp.y + OUT.x * sa + OUT.y * ca, lz = Sp.z + 0.03, wx = vx * ca - vy * sa, wy = vx * sa + vy * ca, wz = sp * Math.cos(fi) * Math.sin(psi);
        if (vt) this.add(T[0] * lx + T[3] * ly + T[6] * lz, T[1] * lx + T[4] * ly + T[7] * lz + this.T0, T[2] * lx + T[5] * ly + T[8] * lz, T[0] * wx + T[3] * wy + T[6] * wz, T[1] * wx + T[4] * wy + T[7] * wz, T[2] * wx + T[5] * wy + T[8] * wz, sz, sz2, 1e-4, rho, Ad * (0.6 + 0.8 * rand()), true);
        else this.add(L < 0 ? 2 * Sp.x - lx : lx, ly, L < 0 ? 2 * Sp.z - lz : lz, L * wx, wy, L * wz, sz, sz2, 1e-4, rho, Ad * (0.6 + 0.8 * rand()), true);
      } else {
        v.copy(dir).addScaledVector(nrm, g2).addScaledVector(side, (rand() - 0.5) * 0.5).normalize().multiplyScalar(speed * (0.2 + 0.25 * rand()));
        const r = 0.01 * rand();
        this.add(exit.x + dir.x * r, exit.y + dir.y * r, exit.z + dir.z * r, v.x, v.y, v.z, sz, sz2, 1e-4, rho, Ad * (0.6 + 0.8 * rand()), true);
      }
    }
  }
  // env.log: { cy, r, z0, z1, zCut }; env.saw: { x, y, z, a, l } (posizione dei ramponi e inclinazione; l -1: chi taglia sta dall'altra parte del
  // tronco coricato, con la barra verso le x negative)
  step(dt, env) {
    const log = env.log, saw = env.saw, ca = Math.cos(saw.a), sa = Math.sin(saw.a);
    this.pose = saw;
    this.vert = !!env.vertical;
    const vt = this.vert, trunk = env.trunk, body = env.body && env.body.n ? env.body : null, volta = !vt && saw.l < 0, sx = volta ? -saw.x : saw.x, sz = volta ? -saw.z : saw.z;
    // pianta: righe = assi del piano della barra (ex, ey, normale) nel mondo; origine sull'asse del fusto a quota T0
    if (vt) { const E = env.E; this.T = [E[0], E[2], -E[1], E[3], E[5], -E[4], E[6], E[8], -E[7]]; this.T0 = env.z; }
    const T = this.T, T0 = this.T0;
    this.restBudget = Math.min(this.restBudget + this.restRate * dt, this.restRate * 0.05);
    const P = this.aPos.array, V = this.aVel.array, S = this.aSize.array, H = this.aH.array, W = this.aW.array, VW = this.aVW.array, K = this.K;
    const G = GRAV, edt = Math.exp(-dt * 6);
    let i = 0;
    while (i < this.n) {
      const o = 3 * i;
      this.age[i] += dt;
      if (this.dust[i]) {
        // polvere: si ferma quasi subito nell'aria, poi scende di pochi cm/s
        V[o] *= edt; V[o + 2] *= edt; V[o + 1] = V[o + 1] * edt - 0.04 * (1 - edt);
        P[o] += V[o] * dt; P[o + 1] += V[o + 1] * dt; P[o + 2] += V[o + 2] * dt;
        S[o] += dt * 0.04; S[o + 1] += dt * 0.04;
        S[o + 2] = -Math.max(0.001, Math.min(1, (this.life[i] - this.age[i]) / 1.5));
        W[i] = 1 - Math.exp(-this.A[i] / (0.785 * S[o] * S[o + 1]));
        VW[i] = 0;
        if (this.age[i] >= this.life[i]) { this.move(--this.n, i); continue; }
        i++;
        continue;
      }
      let ox = P[o], oy = P[o + 1], oz = P[o + 2];
      const dc = dt + this.pre[i];
      this.age[i] += this.pre[i];
      this.pre[i] = 0;
      let vx = V[o], vy = V[o + 1], vz = V[o + 2];
      // aria (resistenza quadratica, soluzione esatta del moto frenato) e gravità
      const sp = Math.sqrt(vx * vx + vy * vy + vz * vz), k = this.k[i];
      let x = ox, y = oy, z = oz;
      if (sp > 1e-6) {
        const fpos = Math.log(1 + k * sp * dc) / k / sp, fv = 1 / (1 + k * sp * dc);
        x += vx * fpos; y += vy * fpos; z += vz * fpos;
        vx *= fv; vy *= fv; vz *= fv;
      }
      y -= 0.5 * G * dc * dc;
      vy -= G * dc;
      this.s[i] += sp * dc;
      // corpo della motosega: il tratto percorso nel passo si controlla tutto (a 15 m/s un truciolo fa 25 cm in un
      // fotogramma). Chi lo urta rimbalza poco (restituzione 0,3), scivola lungo la superficie perdendo un quarto
      // della velocità e si sparpaglia un po': il getto si apre attorno al corpo e continua
      // pianta in piedi: il controllo del corpo della motosega si fa nel sistema del tronco, poi si torna al mondo
      const loc = vt && this.defl[i] < 2;
      if (loc) {
        let a = ox, b = oy - T0, c = oz;
        ox = T[0] * a + T[1] * b + T[2] * c; oy = T[3] * a + T[4] * b + T[5] * c; oz = T[6] * a + T[7] * b + T[8] * c;
        a = x; b = y - T0; c = z;
        x = T[0] * a + T[1] * b + T[2] * c; y = T[3] * a + T[4] * b + T[5] * c; z = T[6] * a + T[7] * b + T[8] * c;
        a = vx; b = vy; c = vz;
        vx = T[0] * a + T[1] * b + T[2] * c; vy = T[3] * a + T[4] * b + T[5] * c; vz = T[6] * a + T[7] * b + T[8] * c;
      }
      // tagliando dall'altra parte del tronco la motosega è girata di mezzo giro: si gira anche il truciolo, e poi si torna indietro
      const gir = volta && this.defl[i] < 2; if (gir) { ox = -ox; oz = -oz; x = -x; z = -z; vx = -vx; vz = -vz; }
      if (this.defl[i] < 2) {
        const ax = ox - sx, ay = oy - saw.y, bx2 = x - sx, by2 = y - saw.y;
        const Ax = ax * ca + ay * sa, Ay = -ax * sa + ay * ca, Az = oz - sz;
        const Bx = bx2 * ca + by2 * sa, By = -bx2 * sa + by2 * ca, Bz = z - sz;
        // scarta subito chi resta lontano dal corpo (scatola allargata)
        const far = (Ax < BODY.x0 && Bx < BODY.x0) || (Ax > BODY.x1 && Bx > BODY.x1) || (Ay > BODY.y1 && By > BODY.y1) || (Ay < BODY.y0 && By < BODY.y0) || (Az < BODY.z0 && Bz < BODY.z0) || (Az > BODY.z1 && Bz > BODY.z1);
        if (!far && !inBody(Ax, Ay, Az)) {
          let lo = 0, hi = -1;
          for (let t = 0.25; t <= 1; t += 0.25) if (inBody(Ax + (Bx - Ax) * t, Ay + (By - Ay) * t, Az + (Bz - Az) * t)) { hi = t; break; } else lo = t;
          if (hi > 0) {
            for (let m2 = 0; m2 < 4; m2++) { const m = (lo + hi) / 2; if (inBody(Ax + (Bx - Ax) * m, Ay + (By - Ay) * m, Az + (Bz - Az) * m)) hi = m; else lo = m; }
            const px = Ax + (Bx - Ax) * lo, py = Ay + (By - Ay) * lo, pz = Az + (Bz - Az) * lo;
            if (px > OUT.x - 0.035 && py < 0.07 && pz > -0.035) {
              // carter della frizione (davanti in basso, attorno al pignone e alla catena che rientra): i trucioli
              // trascinati dalla catena escono dall'apertura in fondo al carter, verso il basso e indietro rispetto
              // alla motosega (15-40° sotto la barra, ±25° di lato e un po' verso il lato frizione) e conservano metà o
              // più della velocità: con la punta in giù il getto va indietro e in su verso chi taglia, con la barra
              // orizzontale basso e indietro
              const sp2 = Math.sqrt(vx * vx + vy * vy + vz * vz) * (0.5 + 0.3 * rand()), fi = (15 + 25 * rand()) * Math.PI / 180, psi = ((rand() + rand() - 1) * 25 + 8) * Math.PI / 180;
              const lx = -sp2 * Math.cos(fi) * Math.cos(psi), ly = -sp2 * Math.sin(fi);
              const e1 = (rand() - 0.5) * 0.05, e2 = -0.02 * rand();
              x = sx + (e1 + OUT.x) * ca - (e2 + OUT.y) * sa; y = saw.y + (e1 + OUT.x) * sa + (e2 + OUT.y) * ca; z = sz + 0.03 + (rand() - 0.5) * 0.03;
              vx = lx * ca - ly * sa; vy = lx * sa + ly * ca; vz = sp2 * Math.cos(fi) * Math.sin(psi);
              this.defl[i] = 2;
            } else {
              // faccia urtata: la più vicina al punto d'ingresso
              const [uy, us] = under(px);
              let f = 0, best = py - uy;
              const d1 = BODY.x1 - px, d2 = px - BODY.x0, d3 = BODY.y1 - py, d4 = BODY.z1 - pz, d5 = pz - BODY.z0;
              if (d1 < best) { best = d1; f = 1; } if (d2 < best) { best = d2; f = 2; } if (d3 < best) { best = d3; f = 3; }
              if (d4 < best) { best = d4; f = 4; } if (d5 < best) { best = d5; f = 5; }
              let nx = 0, ny = 0, nz = 0;
              if (f === 0) { const m = Math.hypot(us, 1); nx = us / m; ny = -1 / m; } else if (f === 1) nx = 1; else if (f === 2) nx = -1; else if (f === 3) ny = 1; else if (f === 4) nz = 1; else nz = -1;
              // normale e velocità nel sistema del mondo
              const wx = nx * ca - ny * sa, wy = nx * sa + ny * ca, vn = vx * wx + vy * wy + vz * nz;
              if (vn < 0) {
                vx -= 1.3 * vn * wx; vy -= 1.3 * vn * wy; vz -= 1.3 * vn * nz;
                const sp2 = Math.sqrt(vx * vx + vy * vy + vz * vz);
                vx = vx * 0.75 + (rand() - 0.5) * 0.3 * sp2; vy = vy * 0.75 + (rand() - 0.5) * 0.3 * sp2; vz = vz * 0.75 + (rand() - 0.5) * 0.3 * sp2;
              }
              x = sx + px * ca - py * sa + wx * 2e-3; y = saw.y + px * sa + py * ca + wy * 2e-3; z = sz + pz + nz * 2e-3;
              this.defl[i]++;
            }
          }
        }
      }
      if (gir) { x = -x; z = -z; vx = -vx; vz = -vz; }
      if (loc) {
        let a = x, b = y, c = z;
        x = T[0] * a + T[3] * b + T[6] * c; y = T[1] * a + T[4] * b + T[7] * c + T0; z = T[2] * a + T[5] * b + T[8] * c;
        a = vx; b = vy; c = vz;
        vx = T[0] * a + T[3] * b + T[6] * c; vy = T[1] * a + T[4] * b + T[7] * c; vz = T[2] * a + T[5] * b + T[8] * c;
      }
      // fusto della pianta in piedi (cilindro verticale attorno all'asse del mondo): rimbalzo smorzato
      if (trunk && this.age[i] > 0.04 && y > 0 && y < trunk.h) {
        const d = Math.hypot(x, z), rr = trunk.r * Math.max(0.1, 1 - y / trunk.h * 0.9);
        if (d < rr && d > 1e-6) {
          const nx = x / d, nz = z / d, vn = vx * nx + vz * nz;
          x = nx * (rr + 1e-3); z = nz * (rr + 1e-3);
          if (vn < 0) { vx -= 1.3 * vn * nx; vz -= 1.3 * vn * nz; }
          vx *= 0.5; vy *= 0.5; vz *= 0.5;
        }
      }
      // Chi tiene la motosega: capsule di gambe, busto e braccia. I vestiti sono morbidi: il truciolo perde quasi tutta la velocità e
      // cade lungo la stoffa. Si controlla tutto il tratto percorso, ogni 7 cm
      if (body && this.age[i] > 0.03) {
        const px = P[o], py = P[o + 1], pz = P[o + 2], q = body.box;
        if (!((x < q[0] && px < q[0]) || (x > q[3] && px > q[3]) || (y > q[4] && py > q[4]) || (z < q[2] && pz < q[2]) || (z > q[5] && pz > q[5]))) {
          const lx = x - px, ly = y - py, lz = z - pz, n = Math.max(1, Math.min(4, Math.ceil(Math.sqrt(lx * lx + ly * ly + lz * lz) / 0.07))), C = body.c;
          hit: for (let m = 1; m <= n; m++) {
            const X = px + lx * m / n, Y = py + ly * m / n, Z = pz + lz * m / n;
            for (let c = 0; c < body.n * 8; c += 8) {
              const dx = C[c + 3], dy = C[c + 4], dz = C[c + 5], wx = X - C[c], wy = Y - C[c + 1], wz = Z - C[c + 2], t = Math.max(0, Math.min(1, (wx * dx + wy * dy + wz * dz) * C[c + 7])), ex = wx - dx * t, ey = wy - dy * t, ez = wz - dz * t, d2 = ex * ex + ey * ey + ez * ez, r = C[c + 6];
              if (d2 >= r * r || d2 < 1e-9) continue;
              const d = Math.sqrt(d2), nx = ex / d, ny = ey / d, nz = ez / d, vn = vx * nx + vy * ny + vz * nz;
              x = X + nx * (r - d + 2e-3); y = Y + ny * (r - d + 2e-3); z = Z + nz * (r - d + 2e-3);
              if (vn < 0) { vx -= 1.1 * vn * nx; vy -= 1.1 * vn * ny; vz -= 1.1 * vn * nz; const s3 = 0.12 * Math.sqrt(vx * vx + vy * vy + vz * vz); vx = vx * 0.3 + (rand() - 0.5) * s3; vy = vy * 0.3 + (rand() - 0.5) * s3; vz = vz * 0.3 + (rand() - 0.5) * s3; }
              break hit;
            }
          }
        }
      }
      P[o] = x; P[o + 1] = y; P[o + 2] = z;
      V[o] = vx; V[o + 1] = vy; V[o + 2] = vz;
      // tronco: si posa dove la superficie è abbastanza piana, altrimenti rimbalza via smorzato.
      // Nei primi 40 ms il truciolo sta ancora uscendo dal solco
      if (log && this.age[i] > 0.04 && z > log.z0 && z < log.z1) {
        const lcy = log.cy - (z - (log.zc || 0)) * (log.sl || 0), dx = x, dy = y - lcy, d = Math.sqrt(dx * dx + dy * dy);
        if (d < log.r) {
          const nx = dx / d, ny = dy / d, th = this.th[i];
          P[o] = nx * (log.r + th);
          P[o + 1] = lcy + ny * (log.r + th);
          if (ny > 0.55) { this.settle(i, nx, ny, z > log.zCut ? 2 : 1); this.move(--this.n, i); continue; }
          const vn = V[o] * nx + V[o + 1] * ny;
          if (vn < 0) { V[o] -= 1.3 * vn * nx; V[o + 1] -= 1.3 * vn * ny; }
          V[o] *= 0.4; V[o + 1] *= 0.4; V[o + 2] *= 0.4;
        }
      }
      const g = this.pile.height(P[o], P[o + 2]);
      if (P[o + 1] <= g + this.th[i] / 2 || this.age[i] > this.life[i]) {
        // toccando terra rimbalza e rotola: metà si ferma lì attorno, gli altri si spargono, qualcuno finisce lontano
        // (stima dalla foto della ceppaia: fitti attorno al taglio, sempre più radi fino a più di un metro)
        const q1 = rand(), far = q1 < 0.5 ? 0.075 : q1 < 0.87 ? 0.2 : 0.48, u = far * Math.sqrt(-2 * Math.log(1 - rand())), f2 = rand() * 6.2832;
        P[o] += u * Math.cos(f2) + 0.012 * V[o]; P[o + 2] += u * Math.sin(f2) + 0.012 * V[o + 2];
        P[o + 1] = this.pile.height(P[o], P[o + 2]) + this.th[i] / 2;
        this.pile.add(P[o], P[o + 2], this.w[i] * this.len[i] * this.wid[i] * this.th[i] * LOOSE);
        this.settle(i, 0, 1, 0);
        this.move(--this.n, i);
        continue;
      }
      // compagni: sparsi quanto la distanza fra trucioli del campione in quel punto (sezione del getto · passo lungo il
      // getto); il getto si apre di ~±25° nel piano della barra e ~±10° di lato (sezione ~0,3·s²) più ~1 cm all'uscita
      const s2 = this.s[i], v2 = Math.sqrt(vx * vx + vy * vy + vz * vz);
      H[i] = Math.min(0.15, Math.max(0.003, 1.5 * Math.cbrt((0.3 * s2 * s2 + 1e-4) * Math.max(v2, 0.3) * this.q[i])));
      // attorno alle scaglie e ai trucioli medi appena usciti ne volano altri, sfocati: danno corpo al getto, che nel video all'uscita è quasi
      // coprente e poi si dirada
      VW[i] = this.q[i] <= 0 ? 0 : S[o + 2] > 1.5 ? 0.3 * Math.exp(-s2 / 0.55) : this.w[i] > 1 ? (this.w[i] - 1) / K : 0.24 * Math.exp(-s2 / 0.55);
      i++;
    }
    this.pile.relax(dt);
    // le scaglie posate passano alla scheda grafica non più di ~15 volte al secondo
    this.restT = (this.restT || 0) + dt;
    if (this.restDirty && this.restT > 0.066) {
      this.restT = this.restDirty = 0;
      this.rest.count = this.restN; // si disegnano solo le scaglie già passate alla scheda grafica
      this.rest.instanceMatrix.needsUpdate = true;
      if (this.rest.instanceColor) this.rest.instanceColor.needsUpdate = true;
    }
    const n = this.n;
    this.air.geometry.instanceCount = n;
    this.veil.geometry.instanceCount = n * K;
    const up = (a) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }, va = this.vAttr;
    up(this.aPos); up(this.aVel); up(this.aW); up(this.aSize); up(va.iPos); up(va.iVel); up(va.iW); up(va.iH); up(va.iSize);
    if (this.dirty) { up(this.aCol); up(this.aSeed); up(va.iCol); up(va.iSeed); this.dirty = false; }
  }
  settle(i, nx, ny, on) {
    // il volume va comunque nel mucchio; le scaglie in rilievo si disegnano fino a restRate al secondo (sempre quelle sul
    // tronco). Dove lo strato è già spesso ne basta una su quattro
    const d = this.dummy, P = this.aPos.array, C = this.aCol.array, o = 3 * i, x = P[o], y = P[o + 1], z = P[o + 2];
    if (on === 0) {
      if (this.restBudget < 1 || (rand() < 0.75 && this.pile.height(x, z) > 0.012)) return;
      this.restBudget--;
    }
    // posti finiti: se ne riusa una rimasta sepolta, altrimenti una a caso, così restano quelle sparse di tutto il lavoro
    let r = this.restN;
    if (r < this.maxRest) this.restN++;
    else for (let k = 0; k < 6; k++) {
      r = Math.floor(rand() * this.maxRest);
      const q = this.restData[r];
      if (!q || q.on < 0 || (q.on === 0 && this.pile.height(q.x.x, q.x.z) > q.x.y + 0.003)) break;
    }
    d.position.set(x, y, z);
    // si posa sulla superficie, girata a caso e un po' di sbieco
    d.quaternion.setFromUnitVectors(this.up, this.nrm.set(nx + (rand() - 0.5) * 0.5, ny, (rand() - 0.5) * 0.5).normalize());
    d.rotateY(rand() * Math.PI * 2);
    const len = this.len[i], wid = this.wid[i], cu = rand();
    // una su tre è un ricciolo stretto, le altre quasi piatte
    const h = len * (cu < 0.33 ? 0.28 + 0.25 * rand() : 0.05 + 0.16 * rand()), l = len * (cu < 0.33 ? 0.62 : 0.93);
    d.scale.set(l, h, wid);
    d.updateMatrix();
    this.rest.setMatrixAt(r, d.matrix);
    const t = 0.95 + 0.25 * rand() * (cu < 0.33 ? 1 : 0);
    this.rest.setColorAt(r, this.col.setRGB(C[o] * t, C[o + 1] * t, C[o + 2] * t));
    this.restData[r] = { on, x: d.position.clone(), len, wid, th: this.th[i], k: this.k[i], c: [C[o], C[o + 1], C[o + 2]], w: this.w[i] };
    this.restDirty = 1;
  }
  // Il mondo scorre di (dx, dz): trucioli in volo e a terra vanno con lui, quelli posati sul fusto solo lungo il fusto. Restituisce la segatura che esce dalla zona calcolata, da
  // lasciare ferma sul terreno, o null
  scorre(dx, dz) {
    const P = this.aPos.array, M = this.rest.instanceMatrix.array; for (let i = 0; i < this.n; i++) { P[3 * i] += dx; P[3 * i + 2] += dz; }
    for (let i = 0; i < this.restData.length; i++) { const r = this.restData[i]; if (!r || r.on < 0) continue; const x = r.on ? 0 : dx; r.x.x += x; r.x.z += dz; M[16 * i + 12] += x; M[16 * i + 14] += dz; }
    if (this.restN) this.rest.instanceMatrix.needsUpdate = true; return this.pile.scorre(dx, dz);
  }
  // tutta la segatura a terra, da lasciare lì quando si va via
  stacca() { return this.pile.any ? this.pile.lembo(() => true) : null; }
  // il tronco scorre sul cavalletto: la segatura posata sopra va con lui
  shiftOnLog(dz) {
    if (!dz) return;
    const m = this.mtx || (this.mtx = new THREE.Matrix4());
    let any = false;
    for (let i = 0; i < this.restData.length; i++) {
      const r = this.restData[i];
      if (!r || r.on < 1) continue;
      r.x.z += dz;
      this.rest.getMatrixAt(i, m);
      m.elements[14] += dz;
      this.rest.setMatrixAt(i, m);
      any = true;
    }
    if (any) this.rest.instanceMatrix.needsUpdate = true;
  }
  // un pezzo tagliato (da z0 a z1) cade: la segatura che c'era sopra cade con lui
  release(vel, z0 = -1e9, z1 = 1e9) {
    for (let i = 0; i < this.restData.length; i++) {
      const r = this.restData[i];
      if (!r || r.on < 1 || r.x.z < z0 || r.x.z > z1) continue;
      if (this.n < this.maxAir) {
        const j = this.n++, o = 3 * j, P = this.aPos.array, V = this.aVel.array, S = this.aSize.array, C = this.aCol.array;
        P[o] = r.x.x; P[o + 1] = r.x.y; P[o + 2] = r.x.z;
        V[o] = vel.x; V[o + 1] = vel.y; V[o + 2] = vel.z;
        C[o] = r.c[0]; C[o + 1] = r.c[1]; C[o + 2] = r.c[2];
        S[o] = r.len * CURL; S[o + 1] = Math.max(r.wid * 0.75, r.th); S[o + 2] = 1;
        this.len[j] = r.len; this.wid[j] = r.wid; this.th[j] = r.th; this.k[j] = r.k; this.w[j] = r.w; this.A[j] = STREAK * S[o] * S[o + 1];
        this.aW.array[j] = 1; this.aVW.array[j] = 0; this.aSeed.array[j] = rand() * 1000;
        this.age[j] = 0.1; this.life[j] = 9; this.defl[j] = 2; this.dust[j] = 0; this.s[j] = 0; this.q[j] = 0;
        this.dirty = true;
      }
      r.on = -1;
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.rest.setMatrixAt(i, this.dummy.matrix);
    }
    this.rest.instanceMatrix.needsUpdate = true;
  }
}
