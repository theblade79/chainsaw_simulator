// Taglio 3D — forma delle piante: fusto, rami, foglie. La usano la pianta che si taglia (main.js) e quelle attorno (bosco.js)
import * as THREE from 'three';
const CONIFER = [0, 3];
export const isBroad = (kind) => !CONIFER.includes(kind);
export const heightOf = (d) => d <= 20 ? 15 : d <= 30 ? 15 + (d - 20) * 0.5 : d <= 40 ? 20 + (d - 30) * 0.4 : 24 + (d - 40) * 0.3;
export const SHAPE = [
  { c0: 0.4, taper: 0.92 }, { c0: 0.3, taper: 0.75, L: [1.2, 2.6] }, { c0: 0.3, taper: 0.75, L: [1.2, 2.6] },
  { c0: 0.6, taper: 0.88 }, { c0: 0.34, taper: 0.75, L: [1.3, 2.8] }, { c0: 0.42, taper: 0.78, L: [0.9, 2.1] },
  { c0: 0.36, taper: 0.8, L: [0.9, 2.0] }, { c0: 0.28, taper: 0.72, L: [1.4, 3.0] }
];
// raggio del fusto e lunghezza dei rami alla quota h della pianta o = {kind, r, H, c0}: gli stessi per il disegno e per la
// fisica della caduta. Sotto 1,6 m il fusto è cilindrico (è il tratto della fisica del taglio)
export const trunkAt = (o, h) => o.r * (h < 1.6 ? 1 : Math.max(0.08, 1 - (h - 1.6) / (o.H - 1.6) * SHAPE[o.kind].taper));
export const crownAt = (o, h) => {
  const f = (o.H - h) / (o.H - o.c0);
  if (h < o.c0 || h > o.H) return 0;
  const S = SHAPE[o.kind], k = o.H / 20;
  // pino: ombrello, largo a metà chioma; latifoglie: ovale; abete: cono
  return k * (o.kind === 3 ? 0.4 + 1.9 * Math.sin(Math.PI * (0.1 + 0.68 * f)) : S.L ? S.L[0] + S.L[1] * Math.sin(Math.PI * Math.min(1, f * 1.1)) : 0.25 + 2.4 * Math.pow(f, 0.9));
};
// raggio alla base di un ramo lungo L: 1,3-2,2 cm nelle conifere, 2,5-3,7 cm nelle latifoglie (stima)
export const branchR = (kind, L) => (0.012 + 0.01 * L / 2.6) * (isBroad(kind) ? 1.4 : 1);
export const branchColor = (kind) => kind === 3 ? 0x8a5a38 : kind === 7 ? 0x8f8a78 : 0x5d5042;
// Foglie delle latifoglie: contorno (metà destra, x larghezza e y dalla base alla punta, unità della lunghezza), lunghezza
// in punti del disegno (512 punti = ~45 cm), quante per rametto, colore
const LEAF = {
  1: { L: 62, n: 46, c: [0.85, 1.05, 0.45], p: [[0.1, 0.05], [0.3, 0.25], [0.34, 0.5], [0.24, 0.78], [0, 1]] },
  2: { L: 100, n: 34, c: [0.82, 1.0, 0.42], p: [[0.06, 0.06], [0.16, 0.2], [0.1, 0.27], [0.24, 0.4], [0.15, 0.47], [0.32, 0.62], [0.2, 0.7], [0.27, 0.84], [0.12, 0.97], [0, 1]] },
  4: { L: 165, n: 22, c: [0.72, 0.85, 0.42], p: [[0.08, 0.06], [0.14, 0.2], [0.13, 0.22], [0.18, 0.42], [0.165, 0.44], [0.17, 0.62], [0.15, 0.64], [0.1, 0.84], [0, 1]] },
  5: { L: 66, n: 9, c: [0.74, 0.88, 0.48], pinnate: 9, p: [[0.08, 0.05], [0.18, 0.3], [0.19, 0.5], [0.1, 0.82], [0, 1]] },
  6: { L: 100, n: 28, c: [0.72, 0.84, 0.42], p: [[0.1, 0.05], [0.25, 0.25], [0.28, 0.5], [0.18, 0.78], [0.05, 0.94], [0, 1]] },
  7: { L: 140, n: 17, c: [0.78, 0.86, 0.5], p: [[0.12, 0.08], [0.42, 0.06], [0.3, 0.2], [0.62, 0.42], [0.36, 0.42], [0.4, 0.66], [0.16, 0.58], [0.14, 0.78], [0, 1]] }
};
const sprayTex = {};
export function sprayTexture(kind) {
  const broad = isBroad(kind), key = kind;
  if (sprayTex[key]) return sprayTex[key];
  const c = document.createElement('canvas');
  c.width = 512; c.height = 1024;
  const g = c.getContext('2d');
  g.scale(2, 2);
  let seed = broad ? 7 : 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.lineCap = 'round';
  if (kind === 3) {
    // ciuffo di pino silvestre: aghi a coppie lunghi 5-7 cm, verde spento, a ventaglio attorno alla punta
    for (let q = 0; q < 420; q++) {
      const y = 470 - 400 * rnd() ** 1.3, up = (470 - y) / 400, a = -Math.PI / 2 + (rnd() - 0.5) * (2.7 - 0.9 * up), L = (95 + 60 * rnd()) * (0.75 + 0.25 * up), k = 0.55 + 0.6 * rnd();
      g.strokeStyle = `rgb(${86 * k | 0},${94 * k | 0},${50 * k | 0})`; g.lineWidth = 2.1;
      g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(128 + Math.cos(a) * L * 0.5, y + Math.sin(a) * L * 0.55, 128 + Math.cos(a) * L, y + Math.sin(a) * L * 0.9); g.stroke();
    }
    g.strokeStyle = '#7a5a3c'; g.lineWidth = 7; g.beginPath(); g.moveTo(128, 508); g.lineTo(128, 120); g.stroke();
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
    g.strokeStyle = '#4a3a26'; g.lineWidth = 4; g.beginPath(); g.moveTo(128, 505); g.lineTo(128, 40); g.stroke();
    const S = LEAF[kind], blade = (x, y, a, L, k) => {
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = `rgb(${k * S.c[0] | 0},${k * S.c[1] + 6 | 0},${k * S.c[2] | 0})`;
      g.beginPath(); g.moveTo(0, 0); for (const [px, py] of S.p) g.lineTo(px * L, -py * L); for (const [px, py] of [...S.p].reverse()) g.lineTo(-px * L, -py * L); g.fill();
      g.strokeStyle = 'rgba(30,50,20,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -0.95 * L); g.stroke();
      g.restore();
    };
    for (let i = 0; i < S.n; i++) {
      const y = 490 - i * 420 / S.n, a = (i % 2 ? 1 : -1) * (0.35 + 0.95 * rnd()), k = 60 + 50 * rnd(), L = S.L * (0.8 + 0.35 * rnd()), R = 30 * rnd();
      const x = 128 + Math.sin(a) * R, y0 = y - Math.cos(a) * R;
      if (!S.pinnate) { blade(x, y0, a, L, k); continue; }
      // frassino: foglia composta, foglioline a coppie lungo un picciolo di ~20 cm e una in punta
      const ax = Math.sin(a), ay = -Math.cos(a), len = 190;
      g.strokeStyle = '#55602f'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + ax * len, y0 + ay * len); g.stroke();
      for (let q = 0; q < 4; q++) for (const sd of [-1, 1]) blade(x + ax * len * (0.3 + 0.2 * q), y0 + ay * len * (0.3 + 0.2 * q), a + sd * 1.0, L, k * (0.9 + 0.2 * rnd()));
      blade(x + ax * len, y0 + ay * len, a, L, k);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (sprayTex[key] = t);
}
// Elenco di monconi, rami e rametti (carte con la foto disegnata del rametto) della pianta o
export function treeParts(o, seed) {
  const H = o.H, c0 = o.c0, broad = isBroad(o.kind), pine = o.kind === 3, rAt = (h) => trunkAt(o, h);
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // monconi di rami secchi sotto la chioma
  const stubs = [];
  for (let h = 2.2; h < c0; h += 0.35 + 0.3 * rnd()) stubs.push([h, rnd() * 6.283, 0.04 + 0.08 * rnd(), 0.01 + 0.008 * rnd()]);
  // rami e rametti
  const branches = [], cards = [];
  const per = broad ? 3 : pine ? 4 : 5, dz = broad ? 0.8 : pine ? 0.55 : 0.45;
  for (let h = c0; h < H - 0.3; h += dz * (0.8 + 0.4 * rnd())) {
    const f = (H - h) / (H - c0), L = crownAt(o, h), ph0 = rnd() * 6.283;
    for (let k = 0; k < per; k++) {
      const ph = ph0 + k * 6.283 / per + (rnd() - 0.5) * 0.5, slope = broad ? 0.35 + 0.3 * rnd() : pine ? 0.05 + 0.3 * rnd() + 0.3 * (1 - f) : -0.15 - 0.2 * f + 0.25 * (1 - f), rr = rAt(h);
      const dx = Math.cos(ph), dy = Math.sin(ph);
      branches.push([h, ph, slope, L, rr]);
      // rametti lungo il ramo: ogni 15-25 cm due rametti laterali (a ~50-70° dal ramo, uno per parte) e uno in punta,
      // stesi quasi in piano (i rami dell'abete sono "a ventaglio"), lunghi fino a ~35 cm verso la base del ramo
      // pino: gli aghi stanno in ciuffi solo nella parte esterna dei rami, girati in tutte le direzioni e un po' in su
      if (pine) {
        for (let i = 0, n = Math.max(4, Math.round(L / 0.075)); i < n; i++) {
          const t = 0.4 + 0.6 * (i + rnd()) / n, off = 0.28 * L * (rnd() - 0.5) * (1.3 - t), px = dx * (rr + L * t) - dy * off, py = dy * (rr + L * t) + dx * off, pz = h + slope * L * t + 0.12 * rnd();
          for (let q2 = 0; q2 < 3; q2++) cards.push([px, py, pz, rnd() * 6.283, (rnd() - 0.5) * 2.4, 0.2 + 0.1 * rnd(), 0.2 + 0.9 * rnd(), 0.35 + 0.65 * t, branches.length - 1]);
        }
        continue;
      }
      const n = Math.max(2, Math.round(L / (broad ? 0.3 : 0.13)));
      for (let i = 0; i < n; i++) {
        const t = 0.1 + 0.9 * (i + rnd() * 0.6) / n, px = dx * (rr + L * t), py = dy * (rr + L * t), pz = h + slope * L * t - (broad || pine ? 0 : 0.45) * L * t * (1 - t);
        const s = (broad ? 0.6 : 0.4) * (0.7 + 0.5 * rnd()) * (0.45 + 0.55 * (1 - t)) * (0.6 + 0.5 * Math.min(1, L / 1.5));
        for (const sd of [-1, 1]) cards.push([px, py, pz, ph + sd * (0.9 + 0.35 * rnd()), (rnd() - 0.5) * 0.7, s, slope * 0.5 - 0.1 - (broad ? 0 : 0.5 * rnd()), t, branches.length - 1]);
        // rametti che pendono sotto il ramo, tipici dell'abete rosso
        if (!broad) cards.push([px, py, pz, ph + (rnd() < 0.5 ? 1 : -1) * (0.6 + 0.8 * rnd()), (rnd() - 0.5) * 1.5, s * 0.8, -1.2 - rnd(), t * 0.8, branches.length - 1]);
        cards.push([px, py, pz, ph + (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.4, s * 0.9, slope, t, branches.length - 1]);
      }
    }
  }
  return { kind: o.kind, stubs, branches, cards, rAt, rnd };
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
  const cardGeo = new THREE.PlaneGeometry(0.7, 1).translate(0, 0.5, 0);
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
  br.setMatrixAt(i, zero); br.instanceMatrix.needsUpdate = true;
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
    src.instanceMatrix.needsUpdate = true; M.frustumCulled = false; out.push(M);
  }
  return out;
}
