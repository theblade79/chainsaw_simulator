// Forma del tirfor da 3.200 kg, misurata sulla foto di uno vero (Tractel TU32, Wikimedia Commons, «Tirfor T35 grip puller 02») con le quote della
// scheda: corpo di alluminio fuso in due gusci, lungo 68 cm e alto 25, largo 15; davanti entra la fune, dietro c'è il perno a cui si aggancia
// la cinghia. Dalla fessura in alto escono la leva che tira, quella che molla e la maniglia. Il manico telescopico si infila sulla leva.
// x: verso il carico, y: su, z: di fianco; origine nel perno di ancoraggio, sulla linea della fune
import * as THREE from 'three';
import { fondi } from './attrezzi.js';
const V = THREE.Vector3, RD = Math.PI / 180;
// cerniera della leva che tira (P1) e di quella che molla (P2); da che distanza dalla cerniera comincia il manico; dove entra la fune; quota del
// perno col tirfor appoggiato a terra; mani sul manico (m dal suo fondo)
export const TU = { P1: [0.159, -0.011], P2: [0.348, 0.04], r0: 0.175, a2: 40 * RD, L: 1.17, corto: 0.51, bocca: 0.66, y: 0.092, mani: [0.965, 1.095], presa: 0.3 };
const std = (c, m, r) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
// poligono con gli spigoli arrotondati di r
function tondo(P, r) {
  const s = new THREE.Shape(), n = P.length; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], u = Math.hypot(a[0] - b[0], a[1] - b[1]), v = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(r, 0.45 * u, 0.45 * v), p = [b[0] + (a[0] - b[0]) * k / u, b[1] + (a[1] - b[1]) * k / u], q = [b[0] + (c[0] - b[0]) * k / v, b[1] + (c[1] - b[1]) * k / v]; if (i) s.lineTo(...p); else s.moveTo(...p); s.quadraticCurveTo(b[0], b[1], q[0], q[1]); } s.closePath(); return s;
}
const lastra = (P, r, z0, z1, b = 0) => { const g = new THREE.ExtrudeGeometry(tondo(P, r), { depth: Math.max(1e-4, z1 - z0 - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 4 }); return g.translate(0, 0, z0 + b); };
const CORPO = [[0.061, -0.039], [0.17, -0.082], [0.573, -0.085], [0.645, -0.049], [0.658, 0.087], [0.604, 0.135], [0.561, 0.147], [0.371, 0.159], [0.267, 0.122], [0.123, 0.075], [0.061, 0.048]];

export function tirforMesh() {
  const alu = std(0xc6cacd, 0.5, 0.4), zinco = std(0xd2d5d2, 0.72, 0.34), buio = std(0x25282a, 0.3, 0.7), blu = std(0x1d4f9c, 0.05, 0.42), bianco = std(0xd9e2ea, 0, 0.6), legno = std(0x9c7748, 0, 0.7), nero = std(0x17191a, 0, 0.75);
  const pezzo = (G) => { const add = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); G.add(o); return o; }, tubo = (a, b, r0, r1, m, n = 14) => { const p = new V(...a), q = new V(...b), d = q.clone().sub(p), o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), n), m); o.position.copy(p).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize()); G.add(o); return o; }; return { add, tubo }; };
  // ---- corpo
  const G = new THREE.Group(), { add, tubo } = pezzo(G); add(lastra(CORPO.map(([x, y]) => [x * 0.985 + 0.005, y > 0.1 ? y - 0.02 : y * 0.96]), 0.012, -0.012, 0.012), buio); // dentro la fessura
  for (const s of [1, -1]) {
    const pan = (P, r, a, b, m, bv) => { const g = lastra(P, r, a, b, bv); if (s < 0) { g.scale(1, 1, -1); const I = g.index, A = g.attributes; if (I) { for (let i = 0; i < I.count; i += 3) { const t = I.getX(i); I.setX(i, I.getX(i + 1)); I.setX(i + 1, t); } } else for (const k of ['position', 'normal', 'uv']) { const q = A[k]; for (let i = 0; i < q.count; i += 3) for (let c = 0; c < q.itemSize; c++) { const t = q.array[i * q.itemSize + c]; q.array[i * q.itemSize + c] = q.array[(i + 1) * q.itemSize + c]; q.array[(i + 1) * q.itemSize + c] = t; } } } add(g, m); };
    pan(CORPO, 0.02, 0.013, 0.049, alu, 0.007); // guscio
    pan([[0.083, -0.03], [0.168, -0.066], [0.572, -0.069], [0.632, -0.044], [0.641, 0.027], [0.19, 0.031], [0.098, 0.024]], 0.016, 0.044, 0.057, alu, 0.004); // fascia in rilievo
    pan([[0.27, 0.05], [0.62, 0.05], [0.622, 0.09], [0.59, 0.121], [0.375, 0.136], [0.285, 0.104]], 0.014, 0.044, 0.053, alu, 0.004);
    pan([[0.31, 0.056], [0.585, 0.056], [0.585, 0.112], [0.31, 0.112]].map(([x, y]) => [x, y > 0.1 && x < 0.4 ? 0.1 : y]), 0.004, 0.0528, 0.0538, blu, 0); for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.14 + 0.02 * (i % 2), 0.0022, 0.0008), bianco, 0.4, 0.093 - 0.0075 * i, s * 0.0541); // targa con le istruzioni
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.2, 0.0065, 0.005), alu, 0.53, 0.012 - 0.016 * i, s * 0.0585); // nervature
    add(new THREE.CylinderGeometry(0.041, 0.043, 0.006, 30).rotateX(Math.PI / 2), alu, TU.P1[0], TU.P1[1], s * 0.0585); add(new THREE.CylinderGeometry(0.012, 0.012, 0.005, 6).rotateX(Math.PI / 2), zinco, TU.P1[0], TU.P1[1], s * 0.063);
    for (const [x, y] of [[0.075, 0.03], [0.212, 0.05], [0.08, -0.034], [0.215, -0.074], [0.603, 0.117], [0.637, -0.05]]) add(new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 8).rotateX(Math.PI / 2), zinco, x, y, s * 0.05);
    const sh = new THREE.Shape(); sh.moveTo(0.09, 0.046); sh.lineTo(0.012, 0.028); sh.absarc(0, 0, 0.03, 68 * RD, 292 * RD, false); sh.lineTo(0.09, -0.038); sh.closePath(); { const g = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: false, curveSegments: 14 }); add(g, alu, 0, 0, s > 0 ? 0.024 : -0.032); } // orecchie del perno
    tubo([0.56, 0.136, s * 0.02], [0.607, 0.18, s * 0.02], 0.006, 0.006, zinco, 8); tubo([0.605, 0.18, s * 0.02], [0.644, 0.165, s * 0.02], 0.006, 0.006, zinco, 8);
  }
  tubo([0, 0, -0.05], [0, 0, 0.05], 0.0135, 0.0135, zinco, 18); tubo([0, 0, 0.044], [0, 0, 0.052], 0.019, 0.019, zinco, 18); { const t = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0025, 6, 20), zinco); t.position.set(0.004, -0.004, -0.044); t.rotation.set(0.5, 0.6, 0); G.add(t); } // perno col fermaglio
  tubo([0.642, 0.163, -0.062], [0.642, 0.163, 0.062], 0.0135, 0.0135, legno, 14); // maniglia
  tubo([0.62, 0, 0], [0.672, 0, 0], 0.021, 0.017, zinco, 18); tubo([0.668, 0, 0], [0.6735, 0, 0], 0.0105, 0.0105, nero, 12); // boccola da cui entra la fune
  const corpo = fondi(G);
  // ---- leva che tira: x lungo la leva, origine nella sua cerniera
  const L = new THREE.Group(), l = pezzo(L); l.add(new THREE.BoxGeometry(0.17, 0.036, 0.016), zinco, 0.085, 0, 0); l.add(new THREE.BoxGeometry(0.046, 0.044, 0.036), zinco, 0.168, 0.002, 0); l.tubo([0.165, 0.024, -0.024], [0.165, 0.024, 0.024], 0.005, 0.005, nero, 8); l.tubo([0.18, 0, 0], [0.2975, 0, 0], 0.0155, 0.0155, zinco, 18);
  const leva = fondi(L);
  // leva che molla, fatta allo stesso modo
  const L2 = new THREE.Group(), l2 = pezzo(L2); l2.add(new THREE.BoxGeometry(0.14, 0.03, 0.014), zinco, 0.115, 0, 0); l2.add(new THREE.BoxGeometry(0.03, 0.036, 0.03), zinco, 0.183, 0, 0); l2.tubo([0.19, 0, 0], [0.285, 0, 0], 0.0145, 0.0145, zinco, 16); const leva2 = fondi(L2);
  // ---- manico: x verso l'impugnatura, origine in fondo. La parte sopra rientra (aperto: 0 chiuso, 1 allungato)
  const M = new THREE.Group(), a = new THREE.Group(), b = new THREE.Group(), pa = pezzo(a), pb = pezzo(b); pa.tubo([0, 0, 0], [0.665, 0, 0], 0.0175, 0.0175, zinco, 18); pa.tubo([0.645, 0, 0], [0.668, 0, 0], 0.0188, 0.0188, zinco, 18); pb.tubo([0.6, 0, 0], [1.16, 0, 0], 0.0145, 0.0145, zinco, 18); pb.tubo([1.13, 0, 0], [TU.L + 0.004, 0, 0], 0.0168, 0.0168, nero, 16);
  const sotto = fondi(a), sopra = fondi(b); sotto.visible = sopra.visible = true; M.add(sotto, sopra); M.matrixAutoUpdate = false; M.visible = false; M.userData.apri = (k) => { sopra.matrix.makeTranslation(-TU.corto * (1 - k), 0, 0); sopra.matrixWorldNeedsUpdate = true; }; M.userData.apri(1);
  return { corpo, leva, leva2, manico: M, matassa: matassa(), resto: matassa() };
}
// Matassa di fune d'acciaio: giri intrecciati alla buona. Origine al centro, nel piano x y. quanta(k): quanta ne resta, da 0 a 1
const GIRI = 13;
export function matassa(R = 0.205) {
  const P = [], N = [], I = [], S = 34, Q = 5, r = 0.0082, p = new V(), t = new V(), e = new V(), f = new V(), at = (n, a, o) => { const q = n * 2.4, c = n < 1 ? 0 : 0.0125 * Math.sqrt(n * 1.9), x = c * Math.cos(q) + 0.006 * Math.sin(2 * a + n * 1.7), z = c * Math.sin(q) + 0.007 * Math.sin(3 * a + n * 2.9), w = R + x; return o.set(w * Math.cos(a), w * Math.sin(a) * 1.04, z); };
  for (let n = 0; n < GIRI; n++) for (let i = 0; i <= S; i++) { const a = 2 * Math.PI * i / S; at(n, a, p); at(n, a + 0.02, t).sub(p).normalize(); e.set(0, 0, 1).cross(t).normalize(); f.crossVectors(t, e); for (let j = 0; j < Q; j++) { const b = 2 * Math.PI * j / Q, c = Math.cos(b), s = Math.sin(b); N.push(e.x * c + f.x * s, e.y * c + f.y * s, e.z * c + f.z * s); P.push(p.x + r * N[N.length - 3], p.y + r * N[N.length - 2], p.z + r * N[N.length - 1]); } if (i < S) { const k = (n * (S + 1) + i) * Q; for (let j = 0; j < Q; j++) { const u = k + j, v = k + (j + 1) % Q; I.push(u, u + Q, v, v, u + Q, v + Q); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const m = new THREE.Mesh(g, FERRO); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; const uno = S * Q * 6; m.userData.quanta = (k) => { g.setDrawRange(0, uno * Math.max(1, Math.round(GIRI * k))); }; return m;
}
export const FERRO = new THREE.MeshStandardMaterial({ color: 0x858b8f, metalness: 0.7, roughness: 0.46, side: THREE.DoubleSide });
