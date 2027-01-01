// Taglio 3D — disegno delle piante: fusto, rami, foglie (le misure sono in forma.js). La usano la pianta che si taglia (main.js) e quelle attorno (bosco.js)
import * as THREE from 'three';
import { isBroad, branchR, sagoma } from './forma.js';
export { isBroad, heightOf, SHAPE, trunkAt, crownAt, branchR, treeParts } from './forma.js';
export const branchColor = (kind) => ({ 3: 0x8a5a38, 7: 0x8f8a78, 8: 0x54403a, 9: 0x75624e, 10: 0x6a6152, 11: 0x5f5242 })[kind] || 0x5d5042;
// Foglie delle latifoglie: contorno (metà destra, x larghezza e y dalla base alla punta, unità della lunghezza), lunghezza
// in punti del disegno (512 punti = ~45 cm), quante per rametto, colore
const LEAF = {
  1: { L: 62, n: 58, c: [0.85, 1.05, 0.45], p: [[0.1, 0.05], [0.3, 0.25], [0.34, 0.5], [0.24, 0.78], [0, 1]] },
  2: { L: 100, n: 41, c: [0.82, 1.0, 0.42], p: [[0.06, 0.06], [0.16, 0.2], [0.1, 0.27], [0.24, 0.4], [0.15, 0.47], [0.32, 0.62], [0.2, 0.7], [0.27, 0.84], [0.12, 0.97], [0, 1]] },
  4: { L: 178, n: 23, c: [0.72, 0.85, 0.42], p: [[0.08, 0.06], [0.14, 0.2], [0.13, 0.22], [0.18, 0.42], [0.165, 0.44], [0.17, 0.62], [0.15, 0.64], [0.1, 0.84], [0, 1]] },
  5: { L: 66, n: 14, c: [0.74, 0.88, 0.48], pinnate: 9, p: [[0.08, 0.05], [0.18, 0.3], [0.19, 0.5], [0.1, 0.82], [0, 1]] },
  6: { L: 104, n: 30, c: [0.72, 0.84, 0.42], p: [[0.1, 0.05], [0.25, 0.25], [0.28, 0.5], [0.18, 0.78], [0.05, 0.94], [0, 1]] },
  7: { L: 140, n: 17, c: [0.78, 0.86, 0.5], p: [[0.12, 0.08], [0.42, 0.06], [0.3, 0.2], [0.62, 0.42], [0.36, 0.42], [0.4, 0.66], [0.16, 0.58], [0.14, 0.78], [0, 1]] },
  8: { L: 62, n: 50, c: [0.88, 1.06, 0.46], p: [[0.1, 0.04], [0.36, 0.2], [0.4, 0.32], [0.2, 0.66], [0.06, 0.88], [0, 1]] },
  10: { L: 138, n: 17, c: [0.74, 0.92, 0.46], p: [[0.12, 0.08], [0.42, 0.06], [0.3, 0.2], [0.55, 0.45], [0.33, 0.45], [0.36, 0.7], [0.16, 0.62], [0.14, 0.8], [0, 1]] },
  11: { L: 48, n: 15, c: [0.76, 0.94, 0.52], pinnate: 13, p: [[0.14, 0.06], [0.3, 0.3], [0.32, 0.6], [0.2, 0.9], [0, 1]] }
};
// Foglie e ciuffi d'aghi veri ritagliati da scansioni (tex/foglie_vere2.webp), ognuna della sua specie: dove stanno nell'atlante [x, y, larghezza, altezza], picciolo in basso. Faggio e quercia:
// ambientCG LeafSet 024 e 016; pino: Poly Haven Pine Tree 01; castagno, frassino, ciliegio e platano: fogli d'erbario (Naturalis, Université Laval, University of New Hampshire), tutto CC0; betulla: Université de Montréal, acero di monte e robinia: Naturalis, CC0.
// Quelle di frassino e robinia sono foglie composte intere, con le foglioline sul loro picciolo
export const FOTO = { 1: [[767, 1580, 101, 132], [870, 1580, 92, 132], [0, 1786, 96, 132], [98, 1786, 97, 132], [197, 1786, 97, 132], [296, 1786, 97, 132]], 2: [[267, 1308, 106, 204], [375, 1308, 139, 204], [516, 1308, 154, 204], [672, 1308, 150, 204], [824, 1308, 138, 204], [0, 1580, 125, 204]], 3: [[0, 0, 204, 440], [498, 442, 196, 300]], 4: [[0, 442, 106, 320], [108, 442, 111, 320], [221, 442, 138, 320], [361, 442, 135, 320]], 5: [[206, 0, 157, 330], [365, 0, 135, 330], [502, 0, 124, 330]], 6: [[127, 1580, 133, 204], [262, 1580, 109, 204], [373, 1580, 160, 204], [535, 1580, 115, 204], [652, 1580, 113, 204]], 7: [[696, 442, 215, 270], [0, 764, 284, 270], [286, 764, 331, 270], [619, 764, 311, 270]], 8: [[395, 1786, 103, 132], [500, 1786, 117, 132], [619, 1786, 108, 132], [729, 1786, 103, 132], [834, 1786, 106, 132]], 10: [[0, 1036, 285, 270], [287, 1036, 308, 270], [597, 1036, 250, 270], [0, 1308, 265, 270]], 11: [[628, 0, 189, 330], [819, 0, 159, 330]] };
let atlante = null; if (typeof Image !== 'undefined') { const im = new Image(); im.onload = () => { atlante = im; for (const k of Object.keys(sprayTex)) if (FOTO[k]) try { dipingi(+k, sprayTex[k]); } catch { /* resta il disegno */ } }; im.src = 'tex/foglie_vere2.webp'; }
// Le foglie di una specie, a tre luci: in ombra, normali, al sole. E la loro sagoma scura, per l'ombra che fanno su quelle sotto
function foglieVere(kind) {
  return FOTO[kind].map(([x, y, w, h]) => { const una = (f, a) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(atlante, x, y, w, h, 0, 0, w, h); if (a) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = f; g.globalAlpha = a; g.fillRect(0, 0, w, h); } return c; };
    return { w, h, c: [una('#0a1404', 0.27), una('#0a1404', 0.03), una('#d6e27a', 0.14)], ombra: una('#070d03', 1) }; });
}
const sprayTex = {};
export function sprayTexture(kind) {
  if (sprayTex[kind]) return sprayTex[kind];
  const t = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; sprayTex[kind] = t; dipingi(kind, t); return t;
}
function dipingi(kind, t) {
  const broad = isBroad(kind), vere = atlante && FOTO[kind] ? foglieVere(kind) : null;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 1024;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(2, 2);
  let seed = broad ? 7 : 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.lineCap = 'round';
  if (kind === 3 && vere) {
    // punta di un ramo di pino: ciuffi veri, quelli dietro in ombra
    const ciuffo = (y, a, L, i, luce) => { const q = vere[i], W = L * q.w / q.h, x = 128 + 4 * Math.sin(y / 40); g.save(); g.translate(x, y); g.rotate(a); if (rnd() < 0.5) g.scale(-1, 1); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.45; g.drawImage(q.ombra, -W * 0.53, -L * 1.02 + 4, W * 1.06, L * 1.04); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(q.c[luce], -W / 2, -L, W, L); g.restore(); };
    for (const c of [[455, -0.5, 235, 1, 0], [448, 0.48, 240, 1, 0], [380, -0.62, 175, 0, 0], [372, 0.6, 180, 0, 0], [508, 0.02, 462, 0, 1], [405, -0.3, 210, 1, 2], [392, 0.34, 205, 1, 1], [320, -0.2, 215, 0, 1], [312, 0.24, 205, 1, 2]]) ciuffo(...c);
  } else if (kind === 3) {
    // ciuffo di pino silvestre: aghi a coppie lunghi 5-7 cm, verde spento, a ventaglio attorno alla punta
    for (let q = 0; q < 420; q++) {
      const y = 470 - 400 * rnd() ** 1.3, up = (470 - y) / 400, a = -Math.PI / 2 + (rnd() - 0.5) * (2.7 - 0.9 * up), L = (95 + 60 * rnd()) * (0.75 + 0.25 * up), k = 0.55 + 0.6 * rnd();
      g.strokeStyle = `rgb(${86 * k | 0},${94 * k | 0},${50 * k | 0})`; g.lineWidth = 2.1;
      g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(128 + Math.cos(a) * L * 0.5, y + Math.sin(a) * L * 0.55, 128 + Math.cos(a) * L, y + Math.sin(a) * L * 0.9); g.stroke();
    }
    g.strokeStyle = '#7a5a3c'; g.lineWidth = 7; g.beginPath(); g.moveTo(128, 508); g.lineTo(128, 120); g.stroke();
  } else if (kind === 9) {
    // larice: rametto sottile, paglierino, con ciuffi di 25-40 aghi morbidi di 2-3,5 cm, verde chiaro, uno ogni centimetro o due
    const ax = (y) => 128 + 7 * Math.sin(y / 74 + 1) + 3 * Math.sin(y / 27), ciuffo = (x, y, a0, k) => {
      const n = 13 + 9 * rnd() | 0; for (let q = 0; q < n; q++) { const a = a0 + (rnd() + rnd() - 1) * 1.5, L = (23 + 16 * rnd()) * k, c = 0.52 + 0.62 * rnd(), pi = (rnd() - 0.5) * 7; g.strokeStyle = `rgb(${98 * c | 0},${118 * c | 0},${58 * c | 0})`; g.lineWidth = 1.25; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * 0.55 + pi, y + Math.sin(a) * L * 0.55, x + Math.cos(a) * L, y + Math.sin(a) * L + 3); g.stroke(); }
      g.fillStyle = '#6b5740'; g.beginPath(); g.arc(x, y, 2.1, 0, 7); g.fill();
    };
    const ramo = (P, w) => { g.strokeStyle = '#8a7354'; for (let i = 1; i < P.length; i++) { g.lineWidth = Math.max(0.9, w * (1 - 0.75 * i / P.length)); g.beginPath(); g.moveTo(...P[i - 1]); g.lineTo(...P[i]); g.stroke(); } };
    const main = []; for (let y = 511; y > 22; y -= 8) main.push([ax(y), y]);
    const lati = []; for (let y = 452, s = 1; y > 120; y -= 46 + 34 * rnd(), s = -s) { const L = 62 + 62 * rnd(), a = -Math.PI / 2 + s * (0.55 + 0.45 * rnd()), P = []; for (let d = 0; d <= L; d += 8) P.push([ax(y) + Math.cos(a) * d, y + Math.sin(a) * d + 0.0016 * d * d]); lati.push(P); }
    for (const P of [...lati, main]) { let s = 1; for (let i = P === main ? 5 : 1; i < P.length; i++) if (rnd() < 0.8) { s = -s; ciuffo(P[i][0], P[i][1], Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]) + s * 0.95, i > P.length - 4 ? 0.75 : 1); } }
    for (const P of lati) ramo(P, 2.2); ramo(main, 3.6);
    for (const P of [...lati, main]) for (let i = P === main ? 7 : 2; i < P.length; i += 2) if (rnd() < 0.55) ciuffo(P[i][0], P[i][1], -Math.PI / 2 + (rnd() - 0.5) * 2.4, 0.8);
    ciuffo(...main[main.length - 1], -Math.PI / 2, 0.9);
  } else if (!broad) {
    // rametto d'abete: asse e aghi di 1,5-2,5 cm a pettine sui due lati, verde scuro, punte più chiare
    const twig = (x0, y0, x1, y1, w, tip) => {
      const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len;
      for (let pass = 0; pass < 2; pass++) for (let d = 0; d < len; d += 1.9) for (const sd of [-1, 1]) {
        const t = d / len, px = x0 + ux * d, py = y0 + uy * d, L = (9 + 7 * rnd()) * (1 - 0.45 * t * t), a = sd * (0.55 + 0.6 * rnd());
        const dx = ux * Math.cos(a) - uy * Math.sin(a), dy = ux * Math.sin(a) + uy * Math.cos(a);
        const k = (pass ? 0.85 : 0.5) + 0.35 * rnd() + 0.25 * t * tip;
        g.strokeStyle = `rgb(${66 * k | 0},${82 * k | 0},${54 * k | 0})`;
        g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + dx * L, py + dy * L); g.stroke();
      }
      g.strokeStyle = '#6b5238'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + ux * len * 0.8, y0 + uy * len * 0.8); g.stroke();
    };
    for (let y = 475; y > 50; y -= 38 + 16 * rnd()) for (const sd of [-1, 1]) {
      const L = (45 + 65 * rnd()) * Math.min(1, 0.35 + y / 330);
      twig(128, y, 128 + sd * L, y - L * (0.7 + 0.3 * rnd()), 1.6, 1);
    }
    twig(128, 505, 128, 12, 4, 0.6);
  } else {
    // ciuffo di foglie: ellissi verdi sovrapposte con nervatura
    // il rametto: storto e sempre più sottile, coi rametti laterali che portano le foglie
    const asse = (y) => 128 + 5 * Math.sin(y / 61 + kind) + 2.5 * Math.sin(y / 23), legno = (x0, y0, x1, y1, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    for (let y = 511; y > 34; y -= 6) legno(asse(y), y, asse(y - 7), y - 7, 1 + 3.2 * (y / 511), '#4d3e2b');
    const S = LEAF[kind], blade = (x, y, a, L, k) => {
      g.save(); g.translate(x, y); g.rotate(a);
      if (vere) {
        // vista un po' di sbieco: più stretta; e a volte dal rovescio, specchiata
        const q = vere[Math.floor(rnd() * vere.length)], W = L * q.w / q.h * (0.62 + 0.38 * rnd()) * (rnd() < 0.5 ? -1 : 1), H = L * (0.86 + 0.14 * rnd()); g.scale(Math.sign(W), 1);
        const l = Math.abs(W); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.34; g.drawImage(q.ombra, -l * 0.55, -H * 1.02 + 2.5, l * 1.1, H * 1.06); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(q.c[k < 76 ? 0 : k < 98 ? 1 : 2], -l / 2, -H, l, H); g.restore(); return;
      }
      g.fillStyle = `rgb(${k * S.c[0] | 0},${k * S.c[1] + 6 | 0},${k * S.c[2] | 0})`;
      g.beginPath(); g.moveTo(0, 0); for (const [px, py] of S.p) g.lineTo(px * L, -py * L); for (const [px, py] of [...S.p].reverse()) g.lineTo(-px * L, -py * L); g.fill();
      g.strokeStyle = 'rgba(30,50,20,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -0.95 * L); g.stroke();
      g.restore();
    };
    for (let i = 0; i < S.n; i++) {
      const y = 490 - i * 420 / S.n, k = 60 + 50 * rnd(), intera = S.pinnate && vere, L = (intera ? 262 : S.L) * (0.8 + 0.35 * rnd()), R = 30 * rnd(), largo = intera ? L : S.pinnate ? 190 + L : L + R, a = (i % 2 ? 1 : -1) * Math.min(0.35 + 0.95 * rnd(), Math.asin(Math.min(1, 112 / largo)) * (0.75 + 0.25 * rnd())); // le foglie lunghe puntano in avanti: non escono dalla foto
      const xa = asse(y), x = xa + Math.sin(a) * R, y0 = y - Math.cos(a) * R; if (R > 3) legno(xa, y, x, y0, 1.6, '#5a4b33');
      if (!S.pinnate || intera) { blade(x, y0, a, L, k); continue; }
      // frassino: foglia composta, foglioline a coppie lungo un picciolo di ~20 cm e una in punta
      const ax = Math.sin(a), ay = -Math.cos(a), len = 190;
      g.strokeStyle = '#55602f'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + ax * len, y0 + ay * len); g.stroke();
      for (let q = 0; q < 4; q++) for (const sd of [-1, 1]) blade(x + ax * len * (0.3 + 0.2 * q), y0 + ay * len * (0.3 + 0.2 * q), a + sd * 1.0, L, k * (0.9 + 0.2 * rnd()));
      blade(x + ax * len, y0 + ay * len, a, L, k);
    }
  }
  // Fuori dalle foglie il canvas è nero e trasparente: rimpicciolendo la foto nasceva un orlo scuro attorno a ogni foglia. Lì si mette il verde medio (gli aghi no: il buio fra l'uno e l'altro è giusto)
  const D = g.getImageData(0, 0, 512, 1024), d = D.data, m = [0, 0, 0], bu = broad ? 1 : 0.5; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 200) { m[0] += d[i]; m[1] += d[i + 1]; m[2] += d[i + 2]; n++; } if (vere) for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 24) { d[i] = m[0] * bu / n; d[i + 1] = m[1] * bu / n; d[i + 2] = m[2] * bu / n; }
  const R = new Uint8Array(d.length); for (let y = 0; y < 1024; y++) R.set(d.subarray(y * 2048, y * 2048 + 2048), (1023 - y) * 2048); // la prima riga in basso, come una foto caricata
  t.dispose(); t.image = { data: R, width: 512, height: 1024 }; t.needsUpdate = true; ritaglia(kind);
}
// Carta di un rametto visto da vicino (rami a terra), larga 0,7 e alta 1, ritagliata sulla sua foto (sagoma in forma.js): una striscia di NF fasce. Finché la foto non c'è è un rettangolo intero
const NF = 6, carteGeo = {};
export function cartaGeo(kind) {
  if (carteGeo[kind]) return carteGeo[kind]; const g = carteGeo[kind] = new THREE.BufferGeometry(), I = [], n = 2 * (NF + 1), N = new Float32Array(3 * n); for (let i = 0; i < n; i++) N[3 * i + 2] = 1;
  for (let k = 0; k < NF; k++) { const a = 2 * k; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * n), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(2 * n), 2));
  sprayTexture(kind); ritaglia(kind); return g;
}
function ritaglia(kind) {
  const g = carteGeo[kind], im = sprayTex[kind].image; if (!g) return; const p = g.attributes.position, u = g.attributes.uv;
  sagoma(im.data, im.width, [0, 0, im.width, im.height], NF).forEach(([a, b, y], k) => { p.setXYZ(2 * k, (a - 0.5) * 0.7, y, 0); p.setXYZ(2 * k + 1, (b - 0.5) * 0.7, y, 0); u.setXY(2 * k, a, y); u.setXY(2 * k + 1, b, y); }); p.needsUpdate = u.needsUpdate = true; g.computeBoundingSphere();
}
// shift(h): spostamento del fusto alla quota h, per le piante che pendono e non usano la curva nello shader
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), NONE = () => [0, 0];
export function stubMesh(P, mat, shift = NONE) {
  const stubGeo = new THREE.CylinderGeometry(0.55, 1, 1, 8).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
  const stubM = new THREE.InstancedMesh(stubGeo, mat, P.stubs.length);
  P.stubs.forEach(([h, ph, L, w], i) => {
    const rr = P.rAt(h) * 0.97, d = shift(h);
    e.set(0, 0, ph); q.setFromEuler(e);
    m4.compose(v.set(Math.cos(ph) * rr + d[0], Math.sin(ph) * rr + d[1], h), q, sc.set(L, w, w));
    stubM.setMatrixAt(i, m4);
  });
  return stubM;
}
export function branchMesh(P, mat, shift = NONE, far = false) {
  const brGeo = new THREE.CylinderGeometry(0.25, 1, 1, far ? 3 : 5, far ? 1 : 7).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
  const brM = new THREE.InstancedMesh(brGeo, mat, P.branches.length);
  P.branches.forEach(([h, ph, slope, L, rr], i) => {
    const d = shift(h);
    e.set(0, -Math.atan(slope), ph, 'ZYX'); q.setFromEuler(e);
    m4.compose(v.set(Math.cos(ph) * rr * 0.9 + d[0], Math.sin(ph) * rr * 0.9 + d[1], h), q, sc.set(L * Math.hypot(1, slope), branchR(P.kind, L), branchR(P.kind, L)));
    brM.setMatrixAt(i, m4);
  });
  return brM;
}
// every > 1: pianta lontana, una carta ogni tante ma più grande
export function cardMesh(P, mat, shift = NONE, every = 1, grow = 1) {
  const rnd = P.rnd, cards = every > 1 ? P.cards.filter((c, i) => i % every === 0) : P.cards;
  // il rametto è disegnato col suo asse lungo y: lo si stende quasi in piano lungo la sua direzione
  const cardGeo = new THREE.PlaneGeometry(0.7, 1).translate(0, 0.5, 0); // viste da lontano: ritagliarle non conviene (scripts/srstrati2.py)
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), qr = new THREE.Quaternion(), ax = new THREE.Vector3();
  const cardM = new THREE.InstancedMesh(cardGeo, mat, cards.length);
  const cc = new THREE.Color();
  cards.forEach(([px, py, pz, ph, roll, s, tilt, t], i) => {
    // verso il fusto c'è meno luce; colore un po' diverso da un rametto all'altro
    const kk = (0.4 + 0.75 * t) * (0.85 + 0.3 * rnd()); cardM.setColorAt(i, cc.setRGB(kk * (0.95 + 0.15 * rnd()), kk, kk * 0.95));
    // asse del rametto (y della carta) verso fuori lungo ph, normale in su (piano orizzontale); poi rollio attorno al
    // suo asse e inclinazione in su o in giù
    Y.set(Math.cos(ph), Math.sin(ph), 0); X.set(Math.sin(ph), -Math.cos(ph), 0);
    m4.makeBasis(X, Y, Z); q.setFromRotationMatrix(m4);
    q.multiply(qr.setFromAxisAngle(ax.set(0, 1, 0), roll)).multiply(qr.setFromAxisAngle(ax.set(1, 0, 0), Math.atan(tilt || 0)));
    const d = shift(pz);
    m4.compose(v.set(px + d[0], py + d[1], pz), q, sc.setScalar(s * grow));
    cardM.setMatrixAt(i, m4);
  });
  cardM.userData.br = Int16Array.from(cards, (c) => c[8]);
  return cardM;
}
// ramo i spezzato: resta un moncone corto e se ne vanno le sue foglie. br: mesh dei rami, card: mesh delle foglie
const zero = new THREE.Matrix4().makeScale(0, 0, 0);
export function breakBranch(br, card, i) {
  br.getMatrixAt(i, m4); br.setMatrixAt(i, m4.scale(v.set(0.12, 1, 1))); br.instanceMatrix.needsUpdate = true;
  const b = card.userData.br; let on = false;
  for (let k = 0; k < b.length; k++) if (b[k] === i) { card.setMatrixAt(k, zero); on = true; } else if (on && b[k] > i) break;
  if (on) card.instanceMatrix.needsUpdate = true;
}
// toglie dalla pianta il ramo i (tagliato alla base): spariscono ramo e foglie
export function dropBranch(br, card, i) {
  br.setMatrixAt(i, zero); br.instanceMatrix.clearUpdateRanges(); br.instanceMatrix.needsUpdate = true; card.instanceMatrix.clearUpdateRanges();
  const b = card.userData.br; let on = false;
  for (let k = 0; k < b.length; k++) if (b[k] === i) { card.setMatrixAt(k, zero); on = true; } else if (on && b[k] > i) break;
  if (on) card.instanceMatrix.needsUpdate = true;
}
// i rami scelti passano a mesh nuove (per esempio con il pezzo di fusto che si stacca) e spariscono da quelle vecchie
export function takeBranches(br, card, list) {
  if (!list.length) return [];
  const S = new Set(list), out = [], b = card.userData.br, ks = [], c = new THREE.Color();
  for (let k = 0; k < Math.min(b.length, card.count); k++) if (S.has(b[k])) ks.push(k);
  for (const [src, ids] of [[br, list], [card, ks]]) {
    if (!ids.length) continue;
    const M = new THREE.InstancedMesh(src.geometry, src.material, ids.length);
    ids.forEach((id, n) => { src.getMatrixAt(id, m4); M.setMatrixAt(n, m4); if (src.instanceColor) { src.getColorAt(id, c); M.setColorAt(n, c); } src.setMatrixAt(id, zero); });
    src.instanceMatrix.clearUpdateRanges(); src.instanceMatrix.needsUpdate = true; M.frustumCulled = false; out.push(M);
  }
  return out;
}
