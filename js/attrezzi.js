// Gli attrezzi di chi abbatte, usati da chi tiene la motosega: accetta (cunei e cuneo della tacca), stanga, leva. Qui ci sono anche le forme
// di verricello, carrucola e funi; chi li usa è in tiro.js.
// Il colpo d'accetta è misurato in tre dimensioni sul video dell'abete (241,0-242,1 s a 30 immagini al secondo): un colpo ogni 1,07 s,
// accetta che resta sempre alla sua destra, sale dietro il fianco fino all'altezza della spalla e torna di fianco sul cuneo a 5 m/s,
// busto chinato di 20-32 gradi. Con il taglio più basso o più alto cambia solo quanto si china.
// L'effetto del colpo sulla pianta arriva quando il dorso dell'accetta tocca il cuneo, non quando si tocca il tasto
import * as THREE from 'three';

const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, one = new V(1, 1, 1);
export const RD = Math.PI / 180, UP = new V(0, 1, 0);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
// cammino: parte e si ferma nel primo e nell'ultimo quarto, in mezzo va a passo costante
// Posare la motosega, andare al taglio, prendere l'accetta, tornare: si fa con calma. I tempi delle fasi erano da corsa (1,55 m/s in media, mani a oltre
// 4 m/s): così il passo è di ~1 m/s e le mani si muovono come quelle di chi lavora. I colpi restano quelli misurati sul video
const CALMA = { posa: 0.62, va: 0.62, mette: 0.7, prende: 0.62, torna: 0.62, riprende: 0.62, svelto: 0.6 };
const walkK = (u) => { u = clamp(u, 0, 1); const a = 0.25, v = 1 / (1 - a); return u < a ? v * u * u / (2 * a) : u > 1 - a ? 1 - v * (1 - u) ** 2 / (2 * a) : v * (u - a / 2); };
export const wrapD = (d) => Math.atan2(Math.sin(d * RD), Math.cos(d * RD)) / RD;
const [PX, PZ, PH, YAW, LEAN, SIDE, TWIST, ROLL, EL, ER, CL, CR, LA, LF, RA, RF] = [...Array(16).keys()];
const _p = new V(), _q = new Q(), _s = new V(), _p2 = new V(), _q2 = new Q(), _m = new M4();
export const setPos = (m, v) => { m.elements[12] = v.x; m.elements[13] = v.y; m.elements[14] = v.z; return m; };
// matrice con x lungo u e y dalla parte di w
export function alongM(o, u, w, out) { const x = u.clone().normalize(), y = w.clone().addScaledVector(x, -w.dot(x)).normalize(); return setPos(out.makeBasis(x, y, new V().crossVectors(x, y)), o); }
export function lerpM(a, b, k, out, arc = 0) { a.decompose(_p, _q, _s); b.decompose(_p2, _q2, _s); _p.lerp(_p2, k); if (arc) _p.y += arc * Math.sin(Math.PI * k); return out.compose(_p, _q.slerp(_q2, k), one); }

// ---------------------------------------------------------------- forme
const AXE = { L: 0.76, head: 0.7 }; // lunga come quella del video: 0,69 m dalla mano sinistra alla testa
function axeMesh() {
  // manico di frassino: sezione ovale, un po' curvo, col pomo in fondo. Testa forgiata col dorso piatto
  const g = new THREE.BufferGeometry(), P = [], N = 12, xs = [0, 0.012, 0.03, 0.07, 0.17, 0.34, 0.52, 0.65, 0.7, 0.73, AXE.L];
  const ry = [0.012, 0.021, 0.022, 0.0165, 0.0155, 0.0165, 0.0175, 0.019, 0.02, 0.02, 0.018], rz = [0.008, 0.0125, 0.0125, 0.0105, 0.0105, 0.011, 0.0112, 0.0112, 0.0112, 0.0112, 0.010], I = [];
  xs.forEach((x, i) => { const b = 0.012 * Math.sin(x / AXE.L * Math.PI * 1.6); for (let j = 0; j < N; j++) { const a = 2 * Math.PI * j / N; P.push(x, b + ry[i] * Math.cos(a), rz[i] * Math.sin(a)); if (i) { const c = i * N + j, d = i * N + (j + 1) % N; I.push(c - N, c, d, c - N, d, d - N); } } });
  const c0 = P.length / 3; P.push(0, 0, 0, AXE.L, 0, 0); for (let j = 0; j < N; j++) { const k = (xs.length - 1) * N; I.push(c0, j, (j + 1) % N, c0 + 1, k + (j + 1) % N, k + j); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  // la testa a sezioni lungo y: dal dorso (+y) al filo (-y); per ogni sezione larghezza lungo il manico e spessore
  const h = AXE.head, S = [[0.050, 0.026, 0.0135], [0.046, 0.0275, 0.0148], [0.022, 0.0275, 0.0148], [0.002, 0.030, 0.0165], [-0.02, 0.027, 0.0135], [-0.05, 0.031, 0.0085], [-0.082, 0.041, 0.0042], [-0.104, 0.052, 0.0016], [-0.112, 0.055, 0.0003]], T = [], C = [], J = [];
  const push = (i, n) => { for (let j = 0; j < n; j++) { const a = 2 * Math.PI * (j + 0.5) / n, k = 0.72, cx = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** k, cz = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** k, [y, w, t] = S[i], bright = y > 0.045 || y < -0.088 ? 1 : 0; T.push(h + w * cx * 1.03, y - (y < -0.09 ? 0.006 * (1 - cx * cx) * -1 : 0), t * cz * 1.06); const v = bright ? 0.62 : 0.17; C.push(v, v * 1.0, v * 1.02); if (i) { const c = i * n + j, d = i * n + (j + 1) % n; J.push(c - n, d, c, c - n, d - n, d); } } };
  for (let i = 0; i < S.length; i++) push(i, 16);
  { const c = T.length / 3; T.push(h, S[0][0], 0); C.push(0.6, 0.6, 0.61); for (let j = 0; j < 16; j++) J.push(c, (j + 1) % 16, j); }
  const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); t.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); t.setIndex(J); const u = t.toNonIndexed(); u.computeVertexNormals();
  const G = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0xb58a55, roughness: 0.62 }), steel = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.48 });
  const a = new THREE.Mesh(g, wood), b = new THREE.Mesh(u, steel); for (const m of [a, b]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m); } G.matrixAutoUpdate = false; return G;
}
const rod = (r0, r1, L, col, n = 10) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, n).rotateZ(-Math.PI / 2).translate(L / 2, 0, 0), new THREE.MeshStandardMaterial({ color: col, roughness: 0.75 })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };

// cuneo di plastica 14 x 5 cm: x dal taglio verso fuori (spigolo sottile a x = 0), z verso l'alto
export const CUNEO = { L: 0.14, h: 0.025, w: 0.025 };

// Stanga da spinta: 4,2 m, pertica scortecciata con la punta di ferro
export const PALO = { L: 4.2 };
function poleMesh() { const G = new THREE.Group(), a = rod(0.026, 0.018, PALO.L - 0.06, 0xb99a6a, 12), b = rod(0.013, 0.003, 0.09, 0x50565a, 8); b.position.x = PALO.L - 0.08; b.material.metalness = 0.7; b.material.roughness = 0.45; G.add(a, b); G.matrixAutoUpdate = false; G.visible = false; return G; }
// Un attrezzo fatto di tanti pezzi: quelli dello stesso materiale diventano una maglia sola, così si disegna con poche chiamate
export function fondi(G) {
  const M = new Map(); for (const o of G.children) { o.updateMatrix(); const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix); if (!M.has(o.material)) M.set(o.material, []); M.get(o.material).push(g); o.geometry.dispose(); } G.clear();
  for (const [m, L] of M) { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const A = new Float32Array(L.reduce((n, e) => n + e.attributes[k].array.length, 0)); let i = 0; for (const e of L) { A.set(e.attributes[k].array, i); i += e.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(A, 3)); } for (const e of L) e.dispose(); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; G.add(o); }
  G.matrixAutoUpdate = false; G.visible = false; return G;
}
// Verricello portatile a tamburo col motore a benzina, forma e misure prese dai fotogrammi di uno vero (video di Portable Winch): una
// piastra di alluminio fuso in piedi, il tamburo che sporge da una parte, il motore dall'altra con la maniglia sopra, due ganci dietro per
// la fascia, due anelli che guidano la fune: entra da sotto il tamburo, davanti, ed esce dall'alto verso chi la tiene.
// x: verso il carico, y: su, z: dalla parte del tamburo; origine al centro del tamburo, che sta a 13 cm da terra
export const VERR = { y: 0.13, guida: [-0.05, 0.185, 0.012], gancio: [-0.275, -0.02], maniglia: [-0.055, 0.262, -0.15] };
export function winchMesh() {
  const G = new THREE.Group(), std = (c, m, r) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }), dark = std(0x202326, 0.15, 0.62), alu = std(0xaeb2b4, 0.55, 0.5), lucido = std(0xc9cdd0, 0.9, 0.28), steel = std(0x8d9296, 0.9, 0.35), red = std(0xb52a17, 0.1, 0.45), grey = std(0x5d6266, 0.3, 0.55), corda = std(0xd8d4c2, 0, 0.85);
  const add = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; G.add(o); return o; };
  const cy = (r0, r1, h, m, x, y, z, n = 24) => add(new THREE.CylinderGeometry(r1, r0, h, n).rotateX(Math.PI / 2), m, x, y, z), tubo = (P, r, m, n = 20) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((q) => new V(...q))), n, r, 8), m);
  // piastra: la sagoma arrotondata che si vede nelle foto
  const q = [[0.052, -0.066], [0.082, -0.01], [0.062, 0.052], [0.022, 0.115], [-0.03, 0.166], [-0.085, 0.172], [-0.128, 0.14], [-0.158, 0.082], [-0.2, 0.03], [-0.272, 0.002], [-0.288, -0.024], [-0.268, -0.046], [-0.2, -0.05], [-0.16, -0.085], [-0.06, -0.09]], sh = new THREE.Shape(new THREE.SplineCurve(q.map((e) => new THREE.Vector2(...e)).concat([new THREE.Vector2(...q[0])])).getPoints(56));
  add(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 4 }), alu, 0, 0, -0.092);
  add(new THREE.BoxGeometry(0.15, 0.045, 0.075), alu, -0.075, -0.105, -0.066); // piede
  // tamburo col bordo svasato, e quattro giri di fune
  cy(0.044, 0.029, 0.016, lucido, 0, 0, -0.026); cy(0.029, 0.029, 0.07, lucido, 0, 0, 0.01); cy(0.03, 0.056, 0.02, lucido, 0, 0, 0.048); cy(0.056, 0.056, 0.004, lucido, 0, 0, 0.06); cy(0.02, 0.02, 0.012, steel, 0, 0, 0.064, 14);
  for (const z of [-0.011, 0.002, 0.015, 0.028]) add(new THREE.TorusGeometry(0.0355, 0.0062, 7, 26), corda, 0, 0, z);
  add(new THREE.BoxGeometry(0.05, 0.034, 0.05), steel, -0.002, 0.072, -0.014); cy(0.008, 0.008, 0.06, steel, -0.268, -0.022, -0.066, 12);
  // motore, serbatoio, marmitta, avviamento a strappo, maniglia
  add(new THREE.BoxGeometry(0.2, 0.15, 0.13), dark, -0.06, 0.02, -0.165); add(new THREE.BoxGeometry(0.17, 0.05, 0.12), grey, -0.055, 0.12, -0.17); cy(0.066, 0.062, 0.03, dark, -0.06, 0.025, -0.245); for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.006, 0.07, 0.004), grey, -0.095 + 0.014 * i, 0.025, -0.262);
  add(new THREE.CylinderGeometry(0.016, 0.018, 0.018, 14), steel, 0.005, 0.153, -0.18); add(new THREE.BoxGeometry(0.055, 0.075, 0.09), steel, 0.062, 0.035, -0.17);
  tubo([[-0.155, 0.1, -0.15], [-0.158, 0.2, -0.15], [-0.128, 0.258, -0.15], [-0.055, 0.262, -0.15], [0.018, 0.258, -0.15], [0.046, 0.2, -0.15], [0.043, 0.1, -0.15]], 0.0125, dark, 30);
  // anelli guida e ganci
  tubo([[-0.055, 0.165, -0.035], [-0.052, 0.198, -0.03], [-0.05, 0.205, 0.005], [-0.05, 0.196, 0.03], [-0.05, 0.178, 0.028]], 0.0042, steel, 16); tubo([[0.07, -0.02, -0.04], [0.095, -0.045, -0.03], [0.1, -0.056, 0.004], [0.088, -0.05, 0.026], [0.082, -0.03, 0.022]], 0.0042, steel, 16);
  for (const z of [-0.105, -0.027]) tubo([[-0.268, -0.022, z], [-0.292, -0.03, z], [-0.318, -0.052, z], [-0.33, -0.03, z], [-0.316, -0.008, z], [-0.3, -0.004, z]], 0.0075, red, 16);
  return fondi(G);
}
// carrucola apribile: due guance di acciaio e la puleggia. Origine sull'asse, y verso l'ancoraggio
export function pulleyMesh() {
  const G = new THREE.Group(), std = (c, m, r) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }), a = std(0x9aa0a4, 0.85, 0.38), b = std(0xc9cdd0, 0.9, 0.3), add = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; G.add(o); return o; };
  const sh = new THREE.Shape(new THREE.SplineCurve([[0.05, 0], [0.036, -0.036], [0, -0.05], [-0.036, -0.036], [-0.05, 0], [-0.034, 0.06], [-0.018, 0.105], [0.018, 0.105], [0.034, 0.06], [0.05, 0]].map((e) => new THREE.Vector2(...e))).getPoints(40)); for (const z of [-0.018, 0.014]) add(new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false }), a, 0, 0, z);
  add(new THREE.TorusGeometry(0.037, 0.0085, 8, 26), b); add(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 20).rotateX(Math.PI / 2), b); add(new THREE.CylinderGeometry(0.01, 0.01, 0.046, 12).rotateX(Math.PI / 2), a); return fondi(G);
}

export class Attrezzi {
  constructor(scene, oper) {
    this.oper = oper; this.axe = axeMesh(); this.axe.visible = false; scene.add(this.axe); this.axeM = this.axe.matrix; this.job = this.out = null;
    this.pose = new Float64Array(16); this.sawM = new M4(); this.gaze = { ahead: new V(), top: new V(), k: 0, on: 0 }; this.cuneo = null; // cuneo in mano: lo dà main.js
    this.pole = poleMesh(); scene.add(this.pole); this.fallen = null; // stanga, e com'è mentre cade
    this.win = null; this.scene = scene; // verricello: si costruisce la prima volta che serve
  }
  get busy() { return !!this.job; }
  appesa() { if (this.senza) return; this.cinta = true; this.belt(this.axeM); } // si rimette a posto quando il corpo è arrivato (after)
  head() { return new V(AXE.head, 0, 0).applyMatrix4(this.axeM); } // testa dell'accetta

  // Spalle, bacino e piedi si conoscono com'erano nell'ultimo fotogramma. Mani libere, cintura e attrezzi portati vanno messi dove
  // saranno in quello che si sta preparando: indietro di un fotogramma non si nota se sono tutti uguali, ma il telefono ne fa di lunghi
  // e di corti e le mani tremavano (2-3 cm camminando). cp: postura di adesso; undefined: si legge lo scheletro com'è
  punto(k, o = null) { const O = this.oper, v = O.H[k].clone(); if (o) v.add(o); return this.cp === undefined ? v : O.avanti(v, this.cp, this.fdt); }
  verso() { const O = this.oper; if (this.cp === undefined || !O.pH) return O.R.Pelvis; const a = (this.cp ? this.cp[YAW] : O.p[YAW] + O.v[YAW] * this.fdt) - O.pH[2]; return new Q().setFromAxisAngle(UP, a * RD).multiply(O.R.Pelvis); }
  // dondolio delle braccia coi passi: distanza fra i piedi nel verso in cui si va, appena in ritardo
  dondola(dt) { const O = this.oper, y = O.p[YAW] * RD, A = O.feet.L, B = O.feet.R, d = clamp((B.x - A.x) * Math.sin(y) + (B.z - A.z) * Math.cos(y), -0.6, 0.6); this.don = this.don == null ? d : this.don + (d - this.don) * (1 - Math.exp(-dt / 0.07)); }

  // accetta appesa alla cintura, dietro il fianco destro: testa in alto, manico giù. In ginocchio il manico poggia a terra e si inclina
  belt(out = new M4()) {
    const q = this.verso(), r = this.punto('Pelvis', new V(-0.165, 0.045, -0.075).applyQuaternion(this.oper.R.Pelvis)), back = new V(-0.25, 0, -1).applyQuaternion(q).setY(0).normalize();
    const c = clamp((r.y - 0.03) / AXE.head, 0.15, 0.985), u = back.multiplyScalar(-Math.sqrt(1 - c * c)).setY(c); // dal fondo del manico alla testa
    return alongM(r.clone().addScaledVector(u, -AXE.head), u, new V(0, 0, 1).applyQuaternion(q).setY(0).normalize(), out);
  }

  // postura e accetta alla fase f (0 = colpo, un giro = un colpo), col busto chinato di d gradi in più. Restituisce dove sta la testa
  swing(f, S, pose, T) {
    const C = this.oper.colpo, n = C.n, x = ((f % 1) + 1) % 1 * n, i = Math.floor(x) % n, j = (i + 1) % n, k = x - Math.floor(x), at = (a, m) => mix(a[i * m[0] + m[1]], a[j * m[0] + m[1]], k);
    for (let q = 0; q < 16; q++) pose[q] = at(C.p, [16, q]);
    pose[LEAN] = clamp(pose[LEAN] + S.d, -6, 97); pose[PH] = S.ph; const w = clamp((0.888 - S.ph) / 0.27, 0, 1);
    if (S.kn) { pose[LF] = 0.42; pose[RF] = -0.42; } else { pose[LA] += 0.07 * w; pose[RA] -= 0.05 * w; pose[RF] -= 0.26 * w; } pose[PX] = pose[PZ] = pose[YAW] = 0;
    const a = new Q(...[0, 1, 2, 3].map((z) => C.rot[4 * i + z])), b = new Q(...[0, 1, 2, 3].map((z) => C.rot[4 * j + z])); a.slerp(b, k);
    T.compose(_p.set(at(C.pos, [3, 0]), at(C.pos, [3, 1]), at(C.pos, [3, 2])), a, one).premultiply(this.oper.chest(pose, _m)); this.slide = at(C.slit, [1, 0]);
    // più in basso l'accetta non può scendere quanto nel video: indietro passa più orizzontale, sopra il terreno e in fuori dal ginocchio
    if (w > 0) {
      const g = ((f % 1) + 1) % 1, h = w * ease(clamp(1.25 - Math.abs(g - 0.33) / 0.26, 0, 1)), e = T.elements, u = new V(e[0], e[1], e[2]), c = u.clone().multiplyScalar(C.hl).add(new V(e[12], e[13], e[14])), R = _m.makeRotationAxis(u.clone().cross(UP).normalize(), 24 * RD * h);
      T.premultiply(new M4().makeTranslation(-c.x, -c.y, -c.z)).premultiply(R); e[12] += c.x - 0.05 * h; e[13] += c.y + 0.05 * h; e[14] += c.z;
    }
    if (S.sx < 0) { const e = T.elements; e[0] *= -1; e[4] *= -1; e[9] *= -1; e[10] *= -1; e[12] *= -1; mirrorPose(pose); } // mancino: tutto allo specchio
    T.premultiply(new M4().makeRotationY(S.yaw * RD).setPosition(S.x, 0, S.z)); pose[PX] = S.x; pose[PZ] = S.z; pose[YAW] = S.yaw;
    return new V(AXE.head, 0.05, 0).applyMatrix4(T);
  }

  // Dove mettersi per colpire il punto W spingendo verso D (orizzontale), destro (sx 1) o mancino (sx -1)
  stance(W, D, sx) {
    // nel video il dorso batte a 0,57 m da terra. Più in basso piega le ginocchia e si china un po' di più; sotto i 37 cm si mette in
    // ginocchio sul destro
    const S = { x: 0, z: 0, yaw: 0, sx, kn: W.y < 0.37, ph: W.y < 0.37 ? 0.52 : 0.888 - 0.72 * clamp(0.57 - W.y, 0, 0.5), d: 0, W, D }, P = new Float64Array(16), T = new M4(); let a = -28, b = 72;
    for (let i = 0; i < 24; i++) { S.d = (a + b) / 2; if (this.swing(0, S, P, T).y > W.y) a = S.d; else b = S.d; }
    this.swing(0, S, P, T); S.yaw = (Math.atan2(D.x, D.z) - Math.atan2(T.elements[4], T.elements[6])) / RD; const h = this.swing(0, S, P, T); // il dorso batte in pieno sul cuneo
    S.x = W.x - h.x; S.z = W.z - h.z; return S;
  }

  // motosega immaginaria con l'impugnatura sinistra in W e la barra verso D: dà la postura di chi lavora con la sinistra in quel punto
  reach(W, D) { const x = D.clone().normalize(), y = new V().crossVectors(UP, x), M = new M4().makeBasis(x, y, UP), c = this.oper.rest.L.centro.clone().applyMatrix4(M); return setPos(M, W.clone().sub(c)); }

  // Postura di chi mette un cuneo in W, verso D, con la sinistra: sotto i 55 cm un ginocchio a terra, più in alto in piedi e chinato. Sta di
  // fianco, girato di 47 gradi, con la spalla sinistra sopra il cuneo e un po' indietro: così vede il taglio, e si vede anche da fuori
  crouch(W, D, q) {
    const O = this.oper, kn = W.y < 0.55, R = this.oper.colpo.p, i = 16 * Math.round(0.35 * this.oper.colpo.n), l = new V().subVectors(O.H0['L UpperArm'], O.H0.Spine2), S = new V(), sh = () => S.copy(l).applyMatrix4(O.chest(q, _m));
    O.goal(this.reach(W.clone().addScaledVector(D, -0.1), D), { vert: true }, q); q[YAW] = O.p[YAW] + wrapD(Math.atan2(D.x, D.z) / RD - 47 - O.p[YAW]); q[SIDE] = q[TWIST] = q[ROLL] = 0; q[ER] = 20; q[PH] = kn ? 0.52 : 0.888 - 0.5 * clamp(0.95 - W.y, 0, 0.42);
    if (kn) { q[LA] = R[i + LA]; q[RA] = R[i + RA]; q[LF] = 0.42; q[RF] = -0.42; } let a = 0, b = 88; for (let n = 0; n < 16; n++) { q[LEAN] = (a + b) / 2; if (sh().y > W.y + 0.38) a = q[LEAN]; else b = q[LEAN]; }
    sh(); q[PX] += W.x - 0.18 * D.x + 0.34 * D.z - S.x; q[PZ] += W.z - 0.18 * D.z - 0.34 * D.x - S.z; return q;
  }

  // Mano destra che tiene l'accetta corta, vicino alla testa, dove terrebbe l'impugnatura posteriore della motosega in M
  side(M, yaw) {
    const R = this.oper.rest, W = R.R.W.clone().applyMatrix4(M), q = new Q().setFromRotationMatrix(_m.extractRotation(M)).multiply(R.R.Rh), f = new V(Math.sin(yaw * RD), 0, Math.cos(yaw * RD)), T = alongM(new V(), f.multiplyScalar(0.85).setY(0.5), UP, new M4()), h = AXE.head - 0.13; let best = -1, ro = 0;
    for (let a = 0; a < 360; a += 10) { const g = this.oper.grip('R2', T, h, a, {}), c = Math.abs(g.q.dot(q)); if (c > best) { best = c; ro = a; } }
    const g = this.oper.grip('R2', T, h, ro, {}); setPos(T, W.sub(g.W)); const e = T.elements, low = e[13]; if (low < 0.03) e[13] += 0.03 - low; return { T, h, ro };
  }

  // Colpi d'accetta. o: { spots: [{ W, D }] punti dove si può colpire e verso; M motosega com'è disegnata; inWood sta nel taglio; avoid
  // [[x, z, raggio]]; pair due cunei affiancati, un colpo per uno; place mette i cunei (null se ci sono già); where() punto da colpire
  // adesso; hit() l'accetta ha colpito }. Se sta già battendo aggiunge un colpo
  blow(kind, o) {
    const J = this.job; if (J) { if (J.kind !== kind || J.ph === 'riprende' || J.ph === 'svelto') return true; J.n = Math.min(3, J.n + 1); if (J.ph === 'torna') { J.ph = 'prende'; J.t = J.Tp * 0.5; J.q0.set(this.pose); } return true; }
    const O = this.oper, B = [O.p[PX], O.p[PZ]], no = o.avoid.slice();
    if (o.place) { const s = o.spots[0], q = O.goal(this.reach(s.W.clone().addScaledVector(s.D, -0.1), s.D), { vert: true }, new Float64Array(16)); B[0] = q[PX]; B[1] = q[PZ]; } // parte da dove mette i cunei
    const Mr = o.inWood ? null : this.rest(o.M), S = this.best(o.spots, B, no, Mr || o.M);
    this.job = { kind, S, o, n: 1, t: 0, f: 0.35, hits: 0, ph: '', q0: Float64Array.from(O.p), M0: o.M.clone(), Mr, off: 0, sh: new V(), P2: new V(-S.D.z, 0, S.D.x).normalize().multiplyScalar(0.045), put: o.place ? 0 : 2 };
    this.next(Mr ? 'posa' : o.place ? 'va' : 'prende'); return true;
  }

  // fra i punti spots, da dove si batte meglio partendo da B: vicino, da destro se si può, lontano da no ([x, z, raggio]) e dalla motosega M
  best(spots, B, no, M) {
    const k = M.elements, away = [...no, [k[12] - 0.2 * k[0], k[14] - 0.2 * k[2], 0.3]]; let S = null, bc = 1e9;
    for (const s of spots) for (const sx of [1, -1]) {
      const q = this.stance(s.W, s.D, sx); let c = Math.hypot(q.x - B[0], q.z - B[1]) + (sx < 0 ? 1 : 0);
      for (const [x, z, r] of away) c += 6 * Math.max(0, r + 0.34 - Math.hypot(q.x - x, q.z - z));
      if (c < bc) { bc = c; S = q; }
    }
    return S;
  }

  // ---------------------------------------------------------------- cunei e accetta guidati col dito
  // Chi gioca decide dove va il cuneo e come parte il colpo; il resto (camminare attorno al fusto, prendere il cuneo dalla tasca, tornare in
  // posizione) lo fa lui. o: { rim(a) { W, D } orlo del taglio all'angolo a e verso che va dentro; M, inWood, avoid come in blow; r raggio;
  // place(a) spinto dentro a mano: restituisce { W, D } del dorso, null se non è entrato; hit(b) l'accetta è arrivata, b il colpo; more()
  // ha ancora cunei in tasca }. a: angolo attorno al fusto, nel piano del taglio
  hand(mode, a, o) {
    if (this.job) return false; const Mr = o.inWood ? null : this.rest(o.M);
    this.job = { kind: 'mano', man: true, mode, o, S: null, Mr, M0: o.M.clone(), q0: Float64Array.from(this.oper.p), P2: new V(), sh: new V(), off: 0, t: 0, ph: '', put: 2, hits: 0, f: 0.35, to: a, w: a, a, u: 0, uf: 0, rh: null, tgt: null, hand: null };
    this.next(Mr ? 'posa' : mode === 'cunei' ? 'va' : mode === 'verricello' ? 'tiro' : 'prende'); return true;
  }
  // tiene un cuneo davanti al taglio (m 'cunei'), batte quello in tgt { W() dorso adesso, D } ('accetta') o torna alla motosega ('sega')
  mode(m, tgt) {
    const J = this.job; if (!J || !J.man) return; J.mode = m; if (tgt) J.tgt = tgt; J.again = true; if (['tiene', 'attende', 'batte'].includes(J.ph) && !J.sw) this.obey();
  }
  // passa a quello che gli è stato chiesto, appena finisce quello che sta facendo. Falso se sta già facendo quello
  obey() {
    const J = this.job; if (!J.again) return false; J.again = false;
    if (J.mode === 'sega') { this.nextOut('torna'); return true; } if (J.mode === 'verricello') { this.nextOut('tiro'); return true; }
    if (J.mode === 'cunei') { if (J.ph === 'tiene' || !J.o.more()) return false; this.nextOut('va'); return true; }
    if (J.ph === 'batte' && J.S && Math.hypot(J.S.D.x - J.tgt.D.x, J.S.D.z - J.tgt.D.z) < 0.02) return false;
    this.nextOut('prende'); return true;
  }
  // cuneo tenuto dalla sinistra davanti al taglio all'angolo a, con la punta dentro di tip (m)
  hold(a, tip) {
    const J = this.job, { W, D } = J.o.rim(a), T = alongM(W.clone().addScaledVector(D, tip - 0.11), D, UP, new M4());
    if (J.roL == null) { const O = this.oper, q = new Q().setFromRotationMatrix(_m.extractRotation(this.reach(W, D))).multiply(O.rest.L.Rh); let b = -1; for (let i = 0; i < 360; i += 10) { const c = Math.abs(O.grip('L', T, 0, i, {}).q.dot(q)); if (c > b) { b = c; J.roL = i; } } }
    return { T, h: 0, ro: J.roL };
  }
  // Cuneo portato dalla tasca sul fianco sinistro (k = 0) al taglio (k = 1): in tasca ha già il verso con cui lo infilerà
  carry(a, tip, k) {
    const O = this.oper, h = this.hold(a, tip); if (k >= 1) return h; const W = this.punto('Pelvis', new V(0.225, 0.02, 0.05).applyQuaternion(O.R.Pelvis)), g = O.grip('L', h.T, 0, h.ro, {}), T0 = h.T.clone(), e = T0.elements; e[12] += W.x - g.W.x; e[13] += W.y - g.W.y; e[14] += W.z - g.W.z;
    return { T: lerpM(T0, h.T, k, new M4(), 0.05), h: 0, ro: h.ro };
  }
  // Una fase del lavoro guidato col dito: go cammina da una postura a un'altra, blow(f) mette postura e accetta alla fase f del colpo, H
  // riceve le mani. Restituisce quanto guarda il lavoro (0 o 1)
  handTick(dt, J, M, go, blow, H) {
    const O = this.oper, P = this.pose, T = this.axeM, o = J.o, C = O.colpo, t = J.t, S = J.S, near = AXE.head - 0.08, tube = (h, ro) => ({ T, h, ro }), wr = (a) => Math.atan2(Math.sin(a), Math.cos(a)); J.sega = J.Mr; J.hand = null; J.aL = null;
    // mano com'era all'inizio della fase, portata dal corpo che si muove
    const was = (s) => { const q = J.snap[s]; if (!q) return null; const m = this.along(new M4().compose(q.W, q.q, one), J.q0, P, new M4()), p = new V(), r = new Q(); m.decompose(p, r, _s); return { W: p, q: r }; };
    // l'accetta passa da com'era a T1 tenuta in h1 e girata di ro1, sempre nella destra (o dalla cintura, se era lì); d quanto ci mette
    const take = (T1, h1, ro1, d) => {
      const f = J.rh0; let a, h, ro; if (f) { a = ease(t / d); h = this.shift(this.along(J.T0, J.q0, P, new M4()), f.h, T1, h1, a, T); ro = f.ro + wrapD(ro1 - f.ro) * a; H.R = { a: { ...tube(h, ro), mine: true }, b: null, k: 0 }; }
      else { a = ease((t - 0.24) / d); h = this.shift(this.belt(), near, T1, h1, a, T); ro = J.roB + wrapD(ro1 - J.roB) * a; H.R = { a: was('R'), b: { ...tube(h, ro), mine: t > 0.24 }, k: ease(t / 0.24) }; } J.rh = { h, ro };
    };
    const lim = (x, m) => clamp(x, -m, m);
    // rimette l'accetta alla cintura in u secondi, poi la destra pende libera
    const away = (u) => { const f = J.rh0; if (!f) { this.appesa(); H.R = { a: was('R'), b: this.hang('R'), k: ease(t / 0.3) }; return; } J.roB += wrapD(this.roll('R', this.belt(), near) - J.roB) * Math.min(1, dt * 12); const a = ease(t / u), h = this.shift(this.along(J.T0, J.q0, P, new M4()), f.h, this.belt(), near, a, T), g = { ...tube(h, f.ro + wrapD(J.roB - f.ro) * a), mine: t < u }; H.R = t < u ? { a: g, b: null, k: 0 } : { a: g, b: this.hang('R'), k: ease((t - u) / 0.32) }; };
    // corpo attorno al fusto, all'angolo J.a, con l'accetta alla cintura; in ginocchio, per spostarsi si tira su
    const stand = () => {
      if (Math.abs(wr(J.a - J.qa)) > 0.002) { const c = o.rim(J.a); J.qa = J.a; this.crouch(c.W, c.D, J.q1); }
      J.up = clamp(J.up + (Math.abs(J.va) > 0.45 ? 4 : -4) * dt, 0, 1); P.set(J.q1); if (P[PH] < 0.76) { P[PH] += (0.76 - P[PH]) * ease(J.up); if (P[LEAN] > 48) P[LEAN] += (48 - P[LEAN]) * ease(J.up); }
      this.appesa(); H.R = { a: this.hang('R'), b: null, k: 0 }; J.rh = null;
    };
    // il cuneo segue il dito; finché basta allungare il braccio il corpo non si muove, poi gli va dietro a passo svelto. gap: quanto deve
    // allungarsi (m), contando anche il cuneo che si gira
    const gap = (a, b) => { const p = o.rim(a), q = o.rim(b); return p.W.distanceTo(q.W) + 0.3 * p.D.distanceTo(q.D); };
    const follow = (to) => {
      const w0 = J.w; J.w += lim(lim(wr(to - J.w) * 14, 5) * dt, Math.abs(wr(to - J.w))); let g = gap(J.w, J.a); if (g > 0.15 && g > gap(w0, J.a)) { J.w = w0; g = gap(w0, J.a); } const e = wr(J.w - J.a);
      J.mv = g > 0.13 || J.mv && Math.abs(e) > 0.05; J.va += ((J.mv ? lim(e * 6, 1.6) : 0) - J.va) * Math.min(1, dt * 12); J.a += J.va * dt;
    };
    const held = (tip) => J.up > 0.02 ? this.carry(J.w, tip, 1 - 0.5 * J.up) : this.hold(J.w, tip);
    if (J.ph === 'va') {
      const k = walkK(t / J.Tp); go(J.q0, J.q1, k, ease(t / J.Tp)); away(Math.min(0.55, J.Tp - 0.34));
      const c = this.carry(J.w, 0.012, ease((t - J.Tp + 0.4) / 0.4)), g = Math.min(0.32, J.Tp - 0.42); H.L = { a: was('L'), b: c, k: ease(t / g) }; J.hand = { T: c.T, on: t >= g };
      if (t >= J.Tp) { J.rh = null; this.nextOut('tiene'); if (J.again) this.obey(); }
    } else if (J.ph === 'tiene') {
      follow(J.to); stand(); const h = held(0.012); H.L = { a: h, b: null, k: 0 }; J.hand = { T: h.T, on: true };
      if (J.go && Math.abs(wr(J.to - J.w)) < 0.02 && J.up < 0.02) { J.go = false; J.dh = o.depth(J.w); this.nextOut('infila'); } else if (J.again) this.obey();
    } else if (J.ph === 'infila') {
      follow(J.w); stand(); const h = this.hold(J.w, mix(0.012, J.dh, ease(t / 0.32))); H.L = { a: h, b: null, k: 0 }; J.hand = { T: h.T, on: true };
      if (t >= 0.36) { J.hand = null; J.in = J.w; o.place(J.w); if (this.job === J) this.nextOut('tasca'); }
    } else if (J.ph === 'tasca') {
      // lascia il cuneo, ne prende un altro dalla tasca (se ce n'è) e lo porta dove serve adesso
      const more = o.more(); if (t < 0.34) J.w = J.a; follow(more && t >= 0.34 ? J.to : J.a); stand();
      if (!more) { H.L = { a: was('L'), b: this.hang('L'), k: ease(t / 0.4) }; if (t >= 0.4) { this.nextOut('attende'); if (J.again) this.obey(); } }
      else { const c = this.carry(J.w, 0.012, ease((t - 0.34) / 0.4)); H.L = { a: was('L'), b: c, k: ease(t / 0.32) }; J.hand = { T: c.T, on: t >= 0.32 }; if (t >= 0.74) { this.nextOut('tiene'); if (J.again) this.obey(); } }
    } else if (J.ph === 'attende') {
      follow(J.a); stand(); H.L = { a: this.hang('L'), b: null, k: 0 }; if (J.again) this.obey();
    } else if (J.ph === 'prende') {
      // va a mettersi dove batte bene il cuneo scelto, con l'accetta in mano
      const k = walkK(t / J.Tp); blow(0.35); const R = Float64Array.from(P), T1 = T.clone(), sR = S.sx > 0; go(J.q0, R, k, ease(t / (0.7 * J.Tp))); this.along(T1.clone(), R, P, T1);
      const hR = sR ? C.hr + this.slide : C.hl, roR = S.sx * C.ro[sR ? 1 : 0], hL = sR ? C.hl : C.hr + this.slide, roL = S.sx * C.ro[sR ? 0 : 1]; take(T1, hR, roR, J.Tp - 0.1);
      H.L = J.keep ? { a: tube(hL, roL), b: null, k: 0 } : t < 0.3 ? { a: was('L'), b: this.hang('L'), k: ease(t / 0.3) } : { a: this.hang('L'), b: tube(hL, roL), k: ease((t - J.Tp + 0.4) / 0.36) };
      if (t >= J.Tp) { this.nextOut('batte'); J.both = true; if (J.again) this.obey(); }
    } else if (J.ph === 'batte') {
      J.both = true; const sR = S.sx > 0, w = J.sw;
      if (w) {
        w.s = Math.min(1, w.s + dt / w.D); blow(w.f0); const P0 = Float64Array.from(P), T0 = T.clone(), h0 = this.slide; blow(0.75 + 0.25 * w.s); const b = w.f0 > 0.745 ? 1 : ease(w.s / 0.7); for (let i = 0; i < 16; i++) P[i] = mix(P0[i], P[i], b); lerpM(T0, T.clone(), b, T); this.slide = mix(h0, this.slide, b); J.f = 0.75;
        if (w.s >= 1) { J.sw = null; J.f = J.u = J.uf = 0; J.back = true; J.miss = w.b.miss || 0; J.thru = w.b.thru || 0; J.tm = 0; o.hit(w.b, w.v); if (this.job !== J) return 1; }
        else J.miss = (w.b.miss || 0) * ease(w.s);
      } else if (J.back) { // rimbalzo: come nel video, torna su da sola fin dove aspetta. Mancato il cuneo, prima arriva fino al fusto
        J.tm += dt; if (J.tm > (J.thru ? 0.16 : 0)) { J.f += dt / C.T; J.thru *= Math.exp(-dt * 9); J.miss *= Math.exp(-dt * 7); } if (J.f >= 0.35) { J.f = 0.35; J.back = false; J.uf = J.miss = J.thru = 0; if (J.again) this.obey(); }
        blow(J.f);
      } else { J.uf += lim((J.u - J.uf) * 12, 2.6) * dt; J.f = 0.35 + 0.4 * J.uf; blow(J.f); if (J.again) this.obey(); }
      if (J.miss || J.thru) { const c = Math.min(1, J.tm / 0.05) * J.thru, e = T.elements, x = J.P2.x * J.miss + S.D.x * c, z = J.P2.z * J.miss + S.D.z * c; e[12] += x; e[14] += z; P[PX] += 0.5 * x; P[PZ] += 0.5 * z; }
      const hR = sR ? C.hr + this.slide : C.hl, roR = S.sx * C.ro[sR ? 1 : 0]; H.R = { a: tube(hR, roR), b: null, k: 0 }; H.L = { a: tube(sR ? C.hl : C.hr + this.slide, S.sx * C.ro[sR ? 0 : 1]), b: null, k: 0 }; J.rh = { h: hR, ro: roR };
    } else if (J.ph === 'torna') {
      const k = walkK(t / J.Tp); O.goal(J.Mr || M, { vert: true }, J.q1); go(J.q0, J.q1, k, ease((t - 0.3 * J.Tp) / (0.7 * J.Tp))); const last = ease((t - J.Tp + 0.42) / 0.42), u = Math.min(0.62, J.Tp - 0.28), f = J.rh0;
      away(u); if (last > 0 && (!f || t > u + 0.32)) H.R = { a: this.hang('R'), b: null, k: last }; else if (f && J.Tp < 1.05) H.R = { a: H.R.a, b: null, k: ease((t - J.Tp + 0.26) / 0.26) };
      H.L = last > 0 ? { a: this.hang('L'), b: null, k: last } : { a: was('L'), b: this.hang('L'), k: ease(t / 0.3) };
      if (t >= J.Tp) { J.rh = null; this.hands = null; if (J.again && J.mode !== 'sega') { this.obey(); } else if (J.Mr) this.nextOut('riprende'); else this.end(); }
      return 1 - k;
    }
    return 1;
  }
  // colpo lanciato: v velocità della testa (m/s), b.miss di quanto passa di fianco al cuneo (m)
  launch(v, b) { const J = this.job; if (!J || J.ph !== 'batte' || J.sw || J.uf < 0.12) return false; J.sw = { v, b, f0: J.f, s: 0, D: 0.25 * this.oper.colpo.T * (5.4 / v) * (0.35 + 0.65 * J.uf) }; J.u = J.tm = J.thru = 0; return true; }

  // ---------------------------------------------------------------- stanga
  // Spinta con la stanga. o: { D verso della spinta; where(h) punto del fusto a quell'altezza dalla parte di chi spinge; start() comincia a
  // spingere; over() finito; M motosega; force() quanto sta spingendo (0-1) quando comanda il dito }. Si comincia già in posizione (stacco come
  // in un video)
  push(o) {
    const O = this.oper, q = O.pose.stanga; if (!q || this.job) return false; const u = q.M.elements, h = u[13] + u[1] * PALO.L, D = o.D.clone().setY(0).normalize(), W = o.where(h);
    this.job = { kind: 'stanga', o, q, h, D, S: { W, D, sx: 1 }, Mr: o.inWood ? null : this.rest(o.M), t: 0, ph: 'spinge', fr: 0, at: W.clone(), P2: new V() }; this.fallen = null; return true;
  }
  pushTick(dt, J) {
    const O = this.oper, o = J.o, q = J.q, P = this.pose, D = J.D, y = Math.atan2(D.x, D.z), W = o.where(J.h), M = this.pole.matrix, F = new M4().makeRotationY(y), t = J.t; J.at.lerp(W, 1 - Math.exp(-dt * 10));
    // la punta è contro il fusto; il corpo spinge a ritmo (circa un'oscillazione al secondo), sempre più piegato in avanti
    const tip = new V(PALO.L, 0, 0).applyMatrix4(q.M).applyMatrix4(F), dito = !!o.force, e = dito ? ease((t - 0.1) / 0.5) : ease((t - 0.5) / 1.2), w = dito ? 0 : Math.sin(t * 5.6), fr = J.fr = dito ? J.fr + (o.force() - J.fr) * (1 - Math.exp(-dt * 11)) : 0, x = J.at.x - tip.x, z = J.at.z - tip.z; M.copy(q.M).premultiply(F); M.elements[12] += x; M.elements[13] += J.at.y - J.h; M.elements[14] += z;
    for (let i = 0; i < 16; i++) P[i] = q.p[i]; const a = dito ? -0.05 + 0.02 * e + 0.075 * fr : -0.05 + 0.07 * e + 0.022 * e * w; P[PX] = x + D.x * a; P[PZ] = z + D.z * a; P[YAW] = y / RD; P[LEAN] += dito ? 1.5 * e + 7.5 * fr : 5 * e + 2.2 * e * w; P[PH] -= dito ? 0.012 * e + 0.035 * fr : 0.03 * e;
    if (!J.on && t > 0.6) { J.on = true; o.start(); } this.pole.visible = true;
    const g = (h, ro) => ({ a: { T: M, h, ro }, b: null, k: 0 }); this.hands = { L: g(q.hl, q.ro[0]), R: g(q.hr, q.ro[1]) }; const G = this.gaze; G.ahead.copy(J.at); G.ahead.y += 1; G.top.copy(G.ahead); G.on = 1;
    if (J.on && t > (dito ? 0.7 : 1.5) && o.over()) { this.dropPole(); return this.back(); }
    if (!J.put) { J.put = 1; O.place(P); }
    return this.out = { pose: P, hands: this.hands, saw: J.Mr, gaze: G };
  }
  // lasciata andare, la stanga cade: gira attorno al fondo mentre il fondo scende a terra
  dropPole() { const e = this.pole.matrix.elements; if (!this.pole.visible) return; this.fallen = { y: Math.atan2(-e[2], e[0]), a: Math.asin(clamp(e[1], -1, 1)), w: 0, x: e[12], h: e[13], z: e[14], v: 0 }; }
  poleTick(dt) {
    const f = this.fallen; if (!f || f.a <= 0 && f.h <= 0.026) return;
    f.w -= 1.5 * 9.81 / PALO.L * Math.cos(f.a) * dt; f.a = Math.max(0, f.a + f.w * dt); f.v -= 9.81 * dt; f.h = Math.max(0.026, f.h + f.v * dt); this.pole.matrix.makeRotationZ(f.a).premultiply(_m.makeRotationY(f.y)).setPosition(f.x, f.h, f.z); this.pole.matrixWorldNeedsUpdate = true;
  }

  // ---------------------------------------------------------------- cuneo nel taglio di un tronco a terra o sul cavalletto
  // La barra resta nel taglio. Lui, dov'è, infila un cuneo dall'alto con la sinistra e lo batte due volte col dorso dell'accetta tenuta corta.
  // o: { W dove entra (in alto sul tronco), depth quanto entra a mano; place() cuneo nel taglio; hit(i) colpo dato }
  wedgeLog(o) {
    if (this.job) return false; const D = new V(0, -1, 0); this.job = { kind: 'zeppa', ph: 'zeppa', o, S: { W: o.W, D, sx: 1 }, Mr: null, t: 0, P2: new V(), put: 0, hits: 0, roL: null }; this.hands = null; return true;
  }
  logTick(dt, J, M) {
    const O = this.oper, o = J.o, t = (J.t += dt * 0.7), T = this.axeM, H = { L: null, R: null }, y = O.p[YAW] * RD, f = new V(Math.sin(y), 0, Math.cos(y)), r = new V(-Math.cos(y), 0, Math.sin(y)), UPN = new V(0, -1, 0);
    // tempi (in decimi più lenti, vedi 0,7): prende (0-0,45) posa il cuneo (0,45-0,85), colpi a 1,25 e 1,80, rimette a posto (fino a 2,6)
    const K = [1.25, 1.8], tail = (d) => o.W.clone().add(new V(0, CUNEO.L - d, 0)), last = K[1];
    for (let i = 0; i < 2; i++) if (J.hits === i && t >= K[i]) { J.hits++; o.hit(i); }
    if (J.put === 0 && t > 0.82) { J.put = 1; o.place(); }
    // sinistra: cuneo dalla tasca al taglio, poi torna sull'impugnatura
    const w = tail(o.depth).addScaledVector(UP, 0.10 * (1 - ease((t - 0.5) / 0.3))), Tw = alongM(w.clone().add(new V(0, 0.012, 0)), UPN, r, new M4()); if (J.roL == null) J.roL = this.roll('L', Tw, 0); const hw = { T: Tw, h: 0, ro: J.roL };
    J.hand = { T: Tw, on: J.put === 0 && !o.ribatte }; H.L = t < 0.95 ? { a: null, b: hw, k: ease(t / 0.45) } : { a: hw, b: null, k: ease((t - 0.95) / 0.4) };
    // destra: accetta corta. b: quanto è alzata (rad); a: di quanto è già al suo posto
    const up = (x) => x < K[0] ? ease((K[0] - x) / 0.24) : x < K[1] ? Math.sin(Math.PI * clamp((x - K[0]) / (K[1] - K[0]), 0, 1)) ** 0.8 : ease((x - K[1]) / 0.3), b = 0.62 * up(t), d = o.depth + 0.007 * J.hits, hh = 0.35, c = tail(d).add(new V(0, 0.047, 0));
    const u0 = f.clone().addScaledVector(r, -0.32).normalize(), hand = c.clone().addScaledVector(u0, -(AXE.head - hh)).add(new V(0, 0.13 * b, 0)).addScaledVector(u0, -0.06 * b), u = u0.clone().multiplyScalar(Math.cos(b)).addScaledVector(UP, Math.sin(b)), T1 = alongM(hand.clone().addScaledVector(u, -hh), u, UPN, new M4());
    if (J.roA == null) { J.roA = this.roll('R', T1, hh); J.roB = this.roll('R', this.belt(), AXE.head - 0.08); }
    const a = Math.min(ease((t - 0.24) / 0.6), 1 - ease((t - last - 0.12) / 0.45)), g = { T, h: 0, ro: J.roB + wrapD(J.roA - J.roB) * a }; g.h = this.shift(this.belt(), AXE.head - 0.08, T1, hh, a, T); H.R = { a: null, b: g, k: Math.min(ease(t / 0.24), 1 - ease((t - last - 0.57) / 0.24)) };
    const G = this.gaze; G.ahead.copy(o.W); G.top.copy(o.W); G.on += ((t < last ? 1 : 0) - G.on) * (1 - Math.exp(-dt * 8)); this.hands = H; const q = this.cuneo; if (q) { q.visible = J.hand.on && t > 0.16; if (q.visible) q.matrix.copy(Tw).multiply(_m.makeRotationX(-Math.PI / 2)).multiply(new M4().makeTranslation(CUNEO.L - 0.012, 0, -CUNEO.h / 2)); }
    if (t > last + 0.82) return this.end(); return this.out = { pose: null, hands: H, saw: null, gaze: G };
  }

  // ---------------------------------------------------------------- mano contro il fusto
  // La pianta si è seduta sulla barra e non c'è posto per il cuneo: con la sinistra spinge il fusto, con la destra tiene la motosega.
  // on: sta spingendo; r raggio del fusto; d verso in cui la pianta deve cadere (mondo, x z)
  lean(dt, on, r, d) {
    const O = this.oper; this.lk = clamp((this.lk || 0) + (on ? dt / 0.35 : -dt / 0.3), 0, 1); if (!this.lk || !O.on || !O.live || this.job) { this.lk = on ? this.lk : 0; return null; }
    const S = O.H['L UpperArm'], l = Math.hypot(S.x, S.z) || 1, nx = 0.72 * S.x / l - 0.45 * d[0], nz = 0.72 * S.z / l - 0.45 * d[1], q = Math.hypot(nx, nz) || 1, N = new V(nx / q, 0, nz / q), y = clamp(S.y - 0.02, 0.4, 1.55), P = N.clone().multiplyScalar(r + 0.004).setY(y); if (!this.lp || this.lk < 0.05) this.lp = P; else this.lp.lerp(P, 1 - Math.exp(-dt * 6));
    const yw = O.p[YAW] * RD; return { L: { a: null, b: { P: this.lp, N, F: new V(Math.cos(yw) * 0.3, 1, -Math.sin(yw) * 0.3) }, k: ease(this.lk) }, R: null };
  }

  // a pianta giù, o cambiando pianta: via stanga, verricello e corda
  clear() { this.drop(); if (this.tiro) this.tiro.clear(); if (this.cuneo) this.cuneo.visible = false; this.pole.visible = false; this.fallen = null; }

  // motosega posata a terra lì vicino: dritta sul fondo, un po' più lontana dal fusto
  rest(M) {
    const m = M.elements, l = Math.hypot(m[0], m[2]) || 1, ux = m[0] / l, uz = m[2] / l;
    const [b, h] = this.oper.base; return setPos(new M4().makeRotationY(Math.atan2(-uz, ux)).multiply(_m.makeRotationZ(b)), new V(m[12] - ux * 0.22, h, m[14] - uz * 0.22));
  }

  // Attrezzo portato dal corpo: come stava rispetto a chi era nella postura p0, adesso che è nella p
  along(T0, p0, p, out) {
    const F = (q, o) => setPos(o.makeRotationY(q[YAW] * RD), new V(q[PX], 0, q[PZ])); out.copy(F(p0, _m)).invert().multiply(T0).premultiply(F(p, _m)); out.elements[13] += 0.7 * (p[PH] - p0[PH]); return out;
  }
  // mano libera che pende lungo il corpo e dondola coi passi (il braccio va avanti col piede dell'altro lato)
  hang(s) {
    const O = this.oper, y = (this.cp ? this.cp[YAW] : O.p[YAW] + (this.cp === null ? O.v[YAW] * this.fdt : 0)) * RD, f = new V(Math.sin(y), 0, Math.cos(y)), l = new V(Math.cos(y), 0, -Math.sin(y)), g = s === 'L' ? 1 : -1, sw = (this.don || 0) * g * 0.3;
    const W = this.punto(s + ' UpperArm').addScaledVector(l, 0.07 * g).addScaledVector(f, 0.09 + sw).add(new V(0, -0.5 + 0.12 * sw * sw, 0)); if (W.y < 0.1) W.y = 0.1; return { W, libero: true };
  }

  // giro della mano attorno al manico più naturale: quello col polso più vicino alla spalla, cioè la mano in linea col braccio
  roll(s, T, h) { const S = this.punto(s + ' UpperArm'); let b = 1e9, ro = 0; for (let a = 0; a < 360; a += 10) { const d = this.oper.grip(s === 'R' ? 'R2' : 'L', T, h, a, {}).W.distanceTo(S); if (d < b) { b = d; ro = a; } } return ro; }

  // Attrezzo che passa da T0 a T1 portato dalla mano che lo tiene in h0 (all'arrivo in h1): è la mano ad andare dritta, non il manico.
  // Restituisce dove lo tiene adesso
  shift(T0, h0, T1, h1, a, out, b = a) {
    const g = (T, h) => new V(T.elements[12] + T.elements[0] * h, T.elements[13] + T.elements[1] * h, T.elements[14] + T.elements[2] * h), p = g(T0, h0).lerp(g(T1, h1), a), h = mix(h0, h1, b); lerpM(T0, T1, a, out);
    const e = out.elements; e[12] = p.x - e[0] * h; e[13] = p.y - e[1] * h; e[14] = p.z - e[2] * h; return h;
  }

  // comincia una fase: la postura e l'accetta di adesso sono il punto di partenza
  next(ph) {
    const J = this.job, O = this.oper; J.ph = ph; J.t = 0; J.L = J.L || 0; if (ph === 'tiro') { if (!(this.out && this.out.pose)) this.pose.set(O.p); this.tiro.start(J.o.win); return; } if (this.out) J.q0.set(this.out.pose ? this.pose : O.p);
    // al passo svelto: 1,55 m/s in media, attorno al fusto
    const dur = (b) => { const a = J.q0, ra = Math.hypot(a[PX], a[PZ]), rb = Math.hypot(b[PX], b[PZ]), df = wrapD((Math.atan2(b[PZ], b[PX]) - Math.atan2(a[PZ], a[PX])) / RD) * RD, L = J.L = Math.hypot(rb - ra, (ra + rb) / 2 * df); return 0.2 + Math.max(L / 1.55, Math.abs(wrapD(b[YAW] - a[YAW])) / 200, Math.abs(b[PH] - a[PH]), L > 0.35 ? 2.6 * (0.76 - Math.min(0.76, a[PH], b[PH])) : 0); }; // L > 0,35: da in ginocchio ci si alza, si va e ci si riabbassa
    J.T0 = this.axeM.clone(); J.roB = this.roll('R', this.belt(), AXE.head - 0.08); if (ph !== 'mette' && !(J.man && ['tiene', 'infila', 'tasca', 'attende', 'batte'].includes(ph))) J.q1 = new Float64Array(16);
    if (J.man) {
      const h = this.hands; J.snap = {}; for (const q of 'LR') J.snap[q] = h && h[q] && O.wrist && O.wq ? { W: O.wrist[q].clone(), q: O.wq[q].clone() } : null; J.rh0 = J.rh; // da dove partono le mani; come la destra tiene l'accetta (null: è alla cintura)
      if (ph === 'va') { const { W, D } = J.o.rim(J.to); J.a = J.w = J.qa = J.to; J.va = J.up = 0; J.mv = false; J.roL = null; this.crouch(W, D, J.q1); J.Tp = Math.max(0.75, dur(J.q1)); }
      if (ph === 'prende') {
        const D = J.tgt.D, sx = J.S && J.rh && J.both ? J.S.sx : 0; J.S = this.best([{ W: J.tgt.W(), D }], [J.q0[PX], J.q0[PZ]], J.o.avoid, J.Mr || J.M || J.M0); J.keep = sx === J.S.sx; J.sh.set(0, 0, 0); J.tm = J.miss = 0; J.P2.set(-D.z, 0, D.x).normalize(); J.u = J.uf = 0; J.f = 0.35; J.sw = null; J.thru = 0;
      }
      J.both = false;
    } else if (ph === 'va') { const D = J.S.D, W = this.spot(1).addScaledVector(D, -0.1), M = this.reach(W, D); O.goal(M, { vert: true }, J.q1); J.side = this.side(M, J.q1[YAW]); J.Tp = Math.max(0.6, dur(J.q1)); }
    if (ph === 'prende') { this.swing(0.35, J.S, J.q1, J.T1 = new M4()); J.Tp = Math.max(J.side ? 0.95 : 0.75, dur(J.q1)); J.sL = J.side && O.wrist && O.wq ? { W: O.wrist.L.clone(), q: O.wq.L.clone() } : null; }
    if (ph === 'torna') { O.goal(J.Mr || J.M || J.M0, { vert: true }, J.q1); J.Tp = Math.max(0.7, dur(J.q1) * (J.man ? 1.2 : 1)); if (J.man && J.rh) J.Tp = Math.max(J.Tp, 1.4); }
    // ripresa subito perché chi gioca ha toccato un comando: in fretta, ma a passi (prima 0,7 s da qualunque distanza, fino a 3,7 m/s)
    if (ph === 'svelto') { O.goal(J.M, { vert: true }, J.q1); J.Tp = Math.max(0.4, 0.9 * dur(J.q1)); J.M1 = (J.sega || J.M).clone(); J.h0 = this.hands; J.s0 = {}; for (const q of 'LR') J.s0[q] = O.wrist && O.wq ? { W: O.wrist[q].clone(), q: O.wq[q].clone() } : null; }
  }
  // punto da colpire adesso: col cuneo che entra si sposta. e: quale dei due cunei (1, -1, 0 in mezzo)
  spot(e) { const J = this.job; if (J.ph === 'tiro') return J.look.clone(); if (J.man) return J.ph === 'prende' || J.ph === 'batte' ? J.tgt.W() : J.o.rim(J.w).W; return (J.o.where ? J.o.where() : J.S.W.clone()).addScaledVector(J.P2, J.o.pair ? e : 0); }

  // si riprende subito la motosega (chi gioca ha toccato un comando)
  cancel() { const J = this.job; if (J && J.ph === 'tiro') { if (Math.hypot(this.pose[PX], this.pose[PZ]) > 2.2) { this.tiro.away(); return; } this.tiro.end(); } if (J && J.ph !== 'svelto' && J.kind !== 'zeppa' && J.kind !== 'avvia') { if (J.o.place && J.put < 2 && J.put > 0) J.o.place(); this.next('svelto'); } }

  // M: motosega della fisica adesso. Restituisce { pose, hands, saw, gaze } oppure null
  tick(dt, M) {
    const J = this.job, O = this.oper; this.cp = undefined; this.cinta = false; if (!O.on || !O.live) { this.axe.visible = false; if (this.job) this.clear(); return this.out = null; }
    if (!J) return this.out = null; if (dt > 0) { this.fdt = dt; this.dondola(dt); }
    if (J.kind === 'zeppa') return this.logTick(dt, J, M);
    if (J.kind === 'avvia') { this.appesa(); this.hands = this.avvio.H; return this.out = this.avvio.corpo(dt); }
    if (J.kind === 'stanga') { J.t += dt; this.appesa(); return this.pushTick(dt, J); }
    const C = O.colpo, P = this.pose, T = this.axeM, S = J.S, o = J.o, G = this.gaze; J.t += dt * (CALMA[J.ph] || 1); J.M = M; J.sega = null; if (J.ph !== 'posa' && J.ph !== 'riprende') this.cp = P;
    const sx = S ? S.sx : 1, lo = sx > 0 ? 'L' : 'R', up = sx > 0 ? 'R' : 'L', H = { L: null, R: null };
    const tube = (h, ro) => ({ T, h, ro }), low = tube(C.hl, sx * C.ro[0]), high = tube(C.hr, sx * C.ro[1]), near = { h: AXE.head - 0.08 };
    // postura fra a e b girando attorno al fusto, senza attraversarlo
    const go = (a, b, k, kh = k) => {
      for (let i = 0; i < 16; i++) P[i] = mix(a[i], b[i], i === PH || i === LEAN ? kh : k); P[YAW] = a[YAW] + wrapD(b[YAW] - a[YAW]) * k;
      const fa = Math.atan2(a[PZ], a[PX]), f = fa + wrapD((Math.atan2(b[PZ], b[PX]) - fa) / RD) * RD * k, ra = Math.hypot(a[PX], a[PZ]), rb = Math.hypot(b[PX], b[PZ]); if (Math.min(ra, rb) > 0.3) { const r = mix(ra, rb, k); P[PX] = r * Math.cos(f); P[PZ] = r * Math.sin(f); }
      // in ginocchio non si cammina: per spostarsi si tira su, poi torna giù
      const w = clamp((J.L - 0.35) / 0.5, 0, 1) * ease(4 * Math.min(k, 1 - k)); if (P[PH] < 0.76) { P[PH] += (0.76 - P[PH]) * w; if (P[LEAN] > 48) P[LEAN] += (48 - P[LEAN]) * w; }
    };
    const blow = (f) => { // postura e accetta alla fase f, col cuneo dov'è arrivato
      this.swing(f, S, P, T); const w = this.spot(J.off).sub(S.W); J.sh.lerp(w, 1 - Math.exp(-dt * 9)); P[PX] += J.sh.x; P[PZ] += J.sh.z; T.elements[12] += J.sh.x; T.elements[14] += J.sh.z;
    };
    let on = 1;
    // posando e riprendendo la motosega le mani restano sulle impugnature e il corpo la segue come quando taglia (pose nulla)
    let free = false; J.aim = null;
    if (J.ph === 'posa') {
      const D = J.Td || (J.Td = Math.max(0.55, 0.4 + 0.9 * (J.M0.elements[13] - J.Mr.elements[13]))), k = ease(J.t / D); J.sega = lerpM(J.M0, J.Mr, k, this.sawM); on = 0; free = true; P.set(O.p);
      this.appesa(); if (J.t >= D + 0.08) { if (J.man) { J.again = false; this.nextOut(J.mode === 'sega' ? 'riprende' : J.mode === 'cunei' ? 'va' : J.mode === 'verricello' ? 'tiro' : 'prende'); } else this.nextOut(o.place ? 'va' : 'prende'); }
    } else if (J.ph === 'tiro') {
      on = this.tiro.tick(dt, J, M, H); if (this.job !== J) return this.out; if (J.ph !== 'tiro') return this.tick(0, M);
    } else if (J.man && J.ph !== 'riprende' && J.ph !== 'svelto') {
      on = this.handTick(dt, J, M, go, blow, H); if (this.job !== J) return this.out;
    } else if (J.ph === 'va') {
      // la destra prende l'accetta dalla cintura, la sinistra porta il cuneo al taglio
      const t = J.t, k = walkK(t / J.Tp); go(J.q0, J.q1, k, ease(t / J.Tp)); J.sega = J.Mr; const hv = this.shift(this.belt(), near.h, this.along(J.side.T, J.q1, P, new M4()), J.side.h, ease((t - 0.24) / 0.6), T);
      H.R = { a: null, b: { T, mine: t > 0.24, h: hv, ro: J.roB + wrapD(J.side.ro - J.roB) * ease((t - 0.24) / 0.6) }, k: ease(t / 0.24) }; const w = this.wedgeHand(); lerpM(this.along(w.T, J.q1, P, new M4()), w.T, ease((t - J.Tp + 0.4) / 0.4), w.T); H.L = { a: null, b: w, k: ease((t - 0.05) / 0.4) };
      if (t >= J.Tp) this.nextOut('mette');
    } else if (J.ph === 'mette') {
      // il primo cuneo entra a mano, poi il secondo accanto
      P.set(J.q1); J.sega = J.Mr; T.copy(J.side.T); H.R = { a: { T, h: J.side.h, ro: J.side.ro }, b: null, k: 0 }; const u = J.t / 0.42;
      if (J.put < 1 && u > 0.55) { J.put = 1; o.place(1); } if (J.put < 2 && u > 1.55) { J.put = 2; o.place(2); }
      H.L = { a: this.wedgeHand(u), b: null, k: 0 }; if (u >= 1.98) this.nextOut('prende');
    } else if (J.ph === 'prende') {
      const t = J.t, k = walkK(t / J.Tp), was = J.side; blow(0.35); const R = Float64Array.from(P), T1 = T.clone(); go(J.q0, R, k, ease(t / (0.7 * J.Tp))); this.along(T1.clone(), R, P, T1); J.sega = J.Mr;
      // R: la mano destra (sopra se è destro, in fondo se è mancino); L: la sinistra, che lo raggiunge alla fine
      const hR = S.sx > 0 ? C.hr + this.slide : C.hl, roR = S.sx > 0 ? high.ro : low.ro, l = S.sx > 0 ? low : tube(C.hr + this.slide, high.ro), a = ease((t - (was ? 0 : 0.24)) / (J.Tp - (was ? 0.1 : 0.34))), g = tube(0, 0); g.mine = was || t > 0.24;
      if (was) { g.h = this.shift(this.along(was.T, J.q0, P, new M4()), was.h, T1, hR, a, T); g.ro = was.ro + wrapD(roR - was.ro) * a; H.R = { a: g, b: null, k: 0 }; }
      else { g.h = this.shift(this.belt(), near.h, T1, hR, a, T); g.ro = J.roB + wrapD(roR - J.roB) * a; H.R = { a: null, b: g, k: ease(t / 0.24) }; }
      H.L = J.sL && t < 0.45 ? { a: J.sL, b: this.hang('L'), k: ease(t / 0.45) } : !was && t < 0.3 ? { a: null, b: this.hang('L'), k: ease(t / 0.3) } : { a: this.hang('L'), b: l, k: ease((t - Math.max(J.Tp - 0.4, J.sL ? 0.45 : 0)) / 0.36) };
      if (t >= J.Tp) { this.nextOut('colpi'); J.f = 0.35; J.side = null; }
    } else if (J.ph === 'colpi' || J.ph === 'attesa') {
      if (J.ph === 'colpi') {
        // v: velocità voluta della testa all'arrivo. Cambia solo la discesa, il resto del giro resta quello del video
        const g0 = J.f % 1, f0 = J.f; if (g0 < 0.7 || J.vb == null) J.vb = o.v ? o.v() : 5.4; J.f += dt / C.T * (g0 > 0.75 ? J.vb / 5.4 : 1); if (o.pair && J.f % 1 > 0.3 && J.f % 1 < 0.95) J.off += ((J.hits % 2 ? -1 : 1) - J.off) * Math.min(1, dt * 9);
        if (Math.floor(J.f) > Math.floor(f0)) { J.hits++; o.hit(J.vb); if (this.job !== J) return this.out; if (!o.until || o.until() || J.hits > 60) J.n--; }
        if (J.n <= 0 && J.f % 1 >= 0.35 && J.f > 1) { J.ph = 'attesa'; J.t = 0; J.f = 0.35; }
      } else if (J.n > 0) { J.ph = 'colpi'; J.f = 0.35; }
      blow(J.f); J.sega = J.Mr; H[lo] = { a: low, b: null, k: 0 }; high.h += this.slide; H[up] = { a: high, b: null, k: 0 };
      if (J.ph === 'attesa' && J.t > (o.wait == null ? 1 : o.wait)) this.nextOut('torna');
    } else if (J.ph === 'torna') {
      const t = J.t, k = walkK(t / J.Tp); O.goal(J.Mr || M, { vert: true }, J.q1); go(J.q0, J.q1, k, ease((t - 0.3 * J.Tp) / (0.7 * J.Tp))); J.sega = J.Mr; on = 1 - k;
      const hR = S.sx > 0 ? C.hr + this.slide : C.hl, roR = S.sx > 0 ? high.ro : low.ro, u = Math.min(0.62, J.Tp - 0.28), a = ease(t / u), last = ease((t - J.Tp + 0.42) / 0.42), g = tube(0, 0); g.mine = t < u; // al contrario di prima
      J.roB += wrapD(this.roll('R', this.belt(), near.h) - J.roB) * Math.min(1, dt * 12);
      g.h = this.shift(this.along(J.T0, J.q0, P, new M4()), hR, this.belt(), near.h, a, T); g.ro = roR + wrapD(J.roB - roR) * a;
      H.R = t < u ? { a: g, b: null, k: 0 } : { a: g, b: this.hang('R'), k: ease((t - u) / 0.2) }; if (last > 0 && t > u + 0.2) H.R = { a: this.hang('R'), b: null, k: last }; else if (J.Tp < 1.05) H.R = { a: g, b: null, k: ease((t - J.Tp + 0.26) / 0.26) };
      H.L = last > 0 ? { a: this.hang('L'), b: null, k: last } : { a: S.sx > 0 ? low : tube(C.hr + this.slide, high.ro), b: this.hang('L'), k: ease(t / 0.3) };
      if (t >= J.Tp) { if (J.Mr) this.nextOut('riprende'); else return this.end(); }
    } else if (J.ph === 'riprende') {
      const D = Math.max(0.55, 0.4 + 0.9 * (M.elements[13] - J.Mr.elements[13])); J.sega = lerpM(J.Mr, M, ease(J.t / D), this.sawM); this.appesa(); on = 0; free = true; if (J.t >= D) return this.end();
    } else { // svelto
      const k = ease(J.t / J.Tp), h = J.h0 || {}; O.goal(M, { vert: true }, J.q1); go(J.q0, J.q1, k); const b = this.belt(); on = 1 - k; lerpM(J.T0, b, k, T); for (const s of 'LR') if (h[s]) { const q = h[s].k < 0.5 ? h[s].a : h[s].b; const a = q ? q.T === T ? { ...q, T } : J.s0[s] || q : J.s0[s]; if (a) H[s] = { a, b: null, k }; } else if (J.s0[s]) H[s] = { a: J.s0[s], b: null, k };
      if (J.Mr) J.sega = lerpM(J.M1, M, k, this.sawM); if (J.t >= J.Tp) return this.end();
    }
    G.ahead.copy(this.spot(0)); G.top.copy(G.ahead); G.on += (on - G.on) * (1 - Math.exp(-dt * 8)); this.hands = H; this.held(J); if (['va', 'prende', 'torna'].includes(J.ph) && J.Tp - J.t < 0.55) J.aim = J.q1;
    return this.out = { pose: free ? null : P, hands: free ? null : H, saw: J.sega, gaze: G, aim: J.aim, piedi: J.ph === 'tiro' ? J.piedi : null, passi: J.ph === 'tiro' ? J.passi || null : null, evita: J.ph === 'tiro' ? J.evita || null : null };
  }
  nextOut(ph) { this.out = this.out || {}; this.next(ph); }
  // mano sinistra col cuneo: u da 0 a 1 mette il primo, da 1 a 2 il secondo. Il manico immaginario è il cuneo, lungo il verso del taglio
  wedgeHand(u = 0) {
    const J = this.job, D = J.S.D, e = 1 - 2 * ease((u - 0.9) / 0.35), v = u < 1 ? u : Math.max(0, (u - 1.12) / 0.86), in1 = u >= 1.98 ? 0 : ease(v / 0.5) * (1 - ease((v - 0.6) / 0.4)), p = this.spot(e).addScaledVector(D, -0.13 + 0.115 * in1), T = alongM(p, D, UP, new M4());
    if (J.roL == null) { const O = this.oper, q = new Q().setFromRotationMatrix(_m.extractRotation(this.reach(p, D))).multiply(O.rest.L.Rh); let b = -1; for (let a = 0; a < 360; a += 10) { const c = Math.abs(O.grip('L', T, 0, a, {}).q.dot(q)); if (c > b) { b = c; J.roL = a; } } }
    J.hand = { T, on: J.put < (u < 1 ? 1 : 2) }; return { T, h: 0, ro: J.roL };
  }
  // il cuneo che ha in mano si vede finché non è nel taglio
  held(J) { const c = this.cuneo; if (!c) return; const h = J.hand; c.visible = !!(h && h.on && (J.man || (J.ph === 'va' ? J.t > 0.3 * J.Tp : J.ph === 'mette'))); if (c.visible) c.matrix.copy(h.T).multiply(_m.makeRotationX(-Math.PI / 2)).multiply(new M4().makeTranslation(0.11, 0, -0.0125)); }
  // dopo che il corpo è al suo posto: l'accetta sulla cintura lo segue
  after(run, dt = 0, cam) { const O = this.oper; this.cp = undefined; this.poleTick(dt); if (this.job && this.job.ph === 'tiro') this.tiro.after(cam, dt); if (!run) this.off = null; this.axe.visible = O.on && O.live && O.u.near.value > 0.01; if (this.axe.visible && (this.cinta || !this.job && !this.off)) this.belt(this.axeM); this.axe.matrixWorldNeedsUpdate = true; if (!this.job && this.cuneo) this.cuneo.visible = false; }
  end() { this.job = this.out = null; return null; }
  // era lontano dalla motosega: ricompare lì, sfumando
  back() { const O = this.oper; O.snap(); O.u.fade.value = O.u.near.value = 0; return this.end(); }
  drop() { this.job = this.out = this.off = null; }

  // La pianta parte mentre batte il cuneo: lascia tutto com'è e scappa con l'accetta. Restituisce null se in mano ha la motosega
  grab(M) {
    const J = this.job; if (!J || !this.out || ['posa', 'riprende', 'svelto'].includes(J.ph)) { this.drop(); return null; }
    const free = J.kind === 'stanga'; if (free) this.dropPole();
    const o = { free, pose: Float64Array.from(this.pose), T: this.axeM.clone(), hands: this.hands, M: J.Mr || M.clone(), G: J.Mr || this.rest(M), sx: J.S ? J.S.sx : 1, ro: this.oper.colpo.ro[1], t: 0, L: !!(J.man && !J.both) }; this.drop(); this.off = o; return o;
  }
  // giro della mano destra attorno a un manico orizzontale col polso sopra: com'è quando il braccio pende
  above() { if (this.roUp == null) { const T = alongM(new V(), new V(0, -0.12, 1), UP, new M4()); let b = -9; for (let a = 0; a < 360; a += 5) { const y = this.oper.grip('R2', T, 0, a, {}).W.y; if (y > b) { b = y; this.roUp = a; } } } return this.roUp; }
  // in ritirata: accetta nella destra, presa vicino alla testa, orizzontale lungo il fianco; braccio sinistro libero. La motosega rimasta
  // nel taglio cade dal ceppo appena il taglio si apre
  run(dt, f, out) {
    const o = this.off, P = f.P, T = this.axeM, u = f.up; o.t += dt; this.cp = null; this.fdt = dt; this.cinta = false; this.dondola(dt);
    if (o.free) { // stanga lasciata: mani libere, accetta alla cintura
      const H = {}; for (const s of 'LR') H[s] = o.t < 0.4 ? { a: o.hands[s].a, b: this.hang(s), k: ease(o.t / 0.4) } : { a: this.hang(s), b: null, k: 0 }; if (o.t < 0.4) for (const s of 'LR') { const m = o.keep || (o.keep = this.pole.matrix.clone()); H[s].a = { ...H[s].a, T: m }; } out.hands = H; out.saw = o.M; this.appesa(); return out;
    } const y = P[YAW] * RD, w = this.hang('R').W, fr = new V(Math.sin(y), -0.12, Math.cos(y)), B = alongM(new V(), fr, UP, new M4()), g = this.oper.grip('R2', B, 0.5, this.above(), {}); setPos(B, w.sub(g.W));
    const H = { L: null, R: null }, hd = o.hands.R, a0 = hd && (hd.k < 0.5 ? hd.a : hd.b), h0 = a0 && a0.T ? a0.h : 0.5, hN = this.shift(this.along(o.T, o.pose, P, new M4()), h0, B, 0.5, u, T);
    for (const s of 'LR') { const h = o.hands[s], a = h && (h.k < 0.5 ? h.a : h.b); if (s === 'R') H.R = { a: { T, mine: true, h: hN, ro: a && a.T ? a.ro + wrapD(this.above() - a.ro) * u : this.above() }, b: null, k: 0 }; else H.L = a && a.T && o.t < 0.35 ? { a: o.L ? a : { ...a, T }, b: this.hang('L'), k: ease(o.t / 0.35) } : { a: this.hang('L'), b: null, k: 0 }; }
    out.hands = H; const q = clamp((o.t - 0.25) / 0.3, 0, 1); out.saw = lerpM(o.M, o.G, q * q, this.sawM); return out;
  }
}
function mirrorPose(p) { p[YAW] *= -1; p[SIDE] *= -1; p[TWIST] *= -1; [p[EL], p[ER]] = [p[ER], p[EL]]; [p[CL], p[CR]] = [p[CR], p[CL]]; const a = p[LA], b = p[LF]; p[LA] = -p[RA]; p[LF] = p[RF]; p[RA] = -a; p[RF] = b; }
// corda: un tubo sottile lungo una spezzata; smooth = 1 passa morbida per i punti
export function ropeMesh() { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xd8d4c2, roughness: 0.8 })); m.frustumCulled = false; m.castShadow = true; m.visible = false; return m; }
const RN = 28, RS = 6;
// cam: da lontano resta larga almeno un pixel, altrimenti sparisce
export function ropeSet(m, pts, smooth, cam) { const c = smooth ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : new THREE.LineCurve3(pts[0], pts[1]); ropeCurve(m, (u, p) => c.getPoint(u, p), cam); }
// at(u, p): punto della corda per u da 0 a 1
export function ropeCurve(m, at, cam) {
  const g = m.geometry; if (!g.attributes.position) { const I = []; for (let i = 0; i < RN; i++) for (let j = 0; j < RS; j++) { const a = i * RS + j, b = i * RS + (j + 1) % RS; I.push(a, b, a + RS, b, b + RS, a + RS); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RN + 1) * RS * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((RN + 1) * RS * 3), 3)); g.setIndex(I); }
  const P = g.attributes.position, N = g.attributes.normal, p = new V(), t = new V(), a = new V(), b = new V(), L = m.userData.p || (m.userData.p = Array.from({ length: RN + 1 }, () => new V())); for (let i = 0; i <= RN; i++) at(i / RN, L[i]);
  for (let i = 0; i <= RN; i++) { p.copy(L[i]); t.subVectors(L[Math.min(RN, i + 1)], L[Math.max(0, i - 1)]).normalize(); a.set(0.3, 1, 0.2).cross(t).normalize(); b.crossVectors(t, a); const w = Math.max(m.userData.r || 0.0065, cam ? 0.0011 * p.distanceTo(cam) : 0); for (let j = 0; j < RS; j++) { const f = 2 * Math.PI * j / RS, x = Math.cos(f), y = Math.sin(f), k = i * RS + j; N.setXYZ(k, a.x * x + b.x * y, a.y * x + b.y * y, a.z * x + b.z * y); P.setXYZ(k, p.x + w * N.getX(k), p.y + w * N.getY(k), p.z + w * N.getZ(k)); } }
  P.needsUpdate = N.needsUpdate = true;
}
// fascia da legare attorno a un fusto (la forma la fa chi la usa, tiro.js)
// Fascia di poliestere da 2 t (verde, EN 1492-1): tessuto fitto a spina con le coste per il lungo, due righe scure e i bordi cuciti. u 0-1 di traverso (50 mm), v un giro ogni 5 cm
let tessuto = null;
function FASCIA() {
  if (tessuto) return tessuto; const W = 96, H = 96, c = new Uint8Array(W * H * 4), h = new Float32Array(W * H), n = new Uint8Array(W * H * 4); let sd = 77; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x, costa = Math.floor(x / 6), fx = (x % 6 + 0.5) / 6, fy = ((y + (costa % 2 ? 1 : 0) * 3 + Math.floor(costa / 4) * 2) % 6 + 0.5) / 6, filo = Math.sin(Math.PI * fx) * (0.55 + 0.45 * Math.sin(Math.PI * fy)), bordo = x < 3 || x >= W - 3 ? 0.55 : 1, riga = (x >= 21 && x < 25) || (x >= 71 && x < 75), l = (0.5 + 0.62 * filo) * bordo * (0.88 + 0.24 * r()) * (1 - 0.18 * Math.max(0, Math.sin(y * 0.13) * Math.sin(x * 0.09 + 2))); h[k] = filo * bordo; const a = riga ? [26, 34, 28] : [52, 118, 66]; c[4 * k] = Math.min(255, a[0] * l + 6); c[4 * k + 1] = Math.min(255, a[1] * l + 5); c[4 * k + 2] = Math.min(255, a[2] * l + 4); c[4 * k + 3] = 255; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x, dx = h[y * W + Math.min(W - 1, x + 1)] - h[y * W + Math.max(0, x - 1)], dy = h[(y + 1) % H * W + x] - h[(y + H - 1) % H * W + x], l = Math.hypot(dx, dy, 1.1); n[4 * k] = 127.5 - 127.5 * dx / l; n[4 * k + 1] = 127.5 - 127.5 * dy / l; n[4 * k + 2] = 127.5 + 127.5 * 1.1 / l; n[4 * k + 3] = 255; }
  const t = (d, s) => { const q = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); q.wrapS = THREE.ClampToEdgeWrapping; q.wrapT = THREE.RepeatWrapping; q.magFilter = THREE.LinearFilter; q.minFilter = THREE.LinearMipmapLinearFilter; q.generateMipmaps = true; q.anisotropy = 4; if (s) q.colorSpace = THREE.SRGBColorSpace; q.needsUpdate = true; return q; }; return (tessuto = { map: t(c, true), normalMap: t(n) });
}
export function strapMesh() { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ ...FASCIA(), color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide })); m.frustumCulled = false; m.castShadow = true; m.visible = false; return m; }
