// Sfondo della radura: la foto a 360° (Poly Haven, "Niederwihl Forest") proiettata sul terreno piano e, più in là, in piedi.
// GroundedSkybox la stendeva sul terreno per 80 metri: i tronchi della foto partivano a 7-15 m e il loro primo metro e mezzo finiva spalmato a
// terra, quindi guardando da qualche metro di lato sembravano piegati. Qui il terreno arriva fino al piede delle piante e da lì la foto sale
// in verticale: i tronchi restano dritti e alla distanza giusta.
import * as THREE from 'three';

// piede delle cose in piedi, letto sulla foto (terreno piano, foto scattata a 1,7 m): direzione in gradi, mezza larghezza, distanza in metri
const PIEDI = [[35, 1.2, 10.2], [48, 1, 10], [63, 2, 9.3], [95, 10, 6.4], [116, 1.4, 9.3], [129, 1.2, 10.8], [158.5, 1.5, 8.5], [161, 1, 6.8], [168, 1.5, 9.7], [174, 1, 10.2], [181, 1.8, 10], [187, 0.7, 10.2],
  [199, 1, 9], [209.7, 0.6, 7], [235, 0.5, 9.2], [249.5, 1.2, 10], [268, 0.7, 7.2], [276, 1.9, 5.7], [286, 2, 7.2], [306, 7, 7.6], [345, 14, 6.6], [12, 9, 6.8]], LONTANO = 11, PENDIO = 0.35;
export function piede(az) {
  let r = LONTANO;
  for (const [a, w, b] of PIEDI) { const d = Math.abs(((az - a) % 360 + 540) % 360 - 180); r = Math.min(r, b + Math.max(0, d - w) * PENDIO); }
  return r;
}
// h: altezza da cui è stata scattata la foto. L'origine è l'obiettivo; le trame sono quelle di una foto equirettangolare
export function fondale(h, nu = 240, ng = 22, nw = 34, nc = 4) {
  const rows = ng + nw + nc + 1, P = new Float32Array((nu + 1) * rows * 3), T = new Float32Array((nu + 1) * rows * 2), I = [], top = 72 * Math.PI / 180;
  // la distanza varia piano da una direzione all'altra
  const R = Array.from({ length: nu }, (_, i) => piede(i / nu * 360)), S = R.map((_, i) => (R[(i + nu - 1) % nu] + 2 * R[i] + R[(i + 1) % nu]) / 4);
  for (let i = 0, k = 0; i <= nu; i++) {
    const u = i / nu, r = S[i % nu], c = -Math.cos(2 * Math.PI * u), s = -Math.sin(2 * Math.PI * u), e0 = -Math.atan(h / r), H = r * Math.tan(top);
    for (let j = 0; j < rows; j++, k++) {
      let d, y, e;
      if (j <= ng) { d = r * (j / ng) ** 1.15; y = -h; e = d > 1e-6 ? -Math.atan(h / d) : -Math.PI / 2; }
      else if (j <= ng + nw) { e = e0 + (top - e0) * (j - ng) / nw; d = r; y = r * Math.tan(e); }
      else { e = top + (Math.PI / 2 - top) * (j - ng - nw) / nc; d = j === rows - 1 ? 0 : H / Math.tan(e); y = H; }
      P[3 * k] = c * d; P[3 * k + 1] = y; P[3 * k + 2] = s * d; T[2 * k] = u; T[2 * k + 1] = 0.5 + e / Math.PI;
      if (i < nu && j < rows - 1) I.push(k, k + 1, k + rows, k + 1, k + rows + 1, k + rows);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(I); return g;
}
