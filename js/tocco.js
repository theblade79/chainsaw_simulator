// Sramatura a tocco. Si tocca un ramo e chi srama va a tagliarlo: qui c'è quale ramo sta sotto il dito e i segni che si vedono.
// - il ramo scelto si accende d'arancione, dal fusto in fuori, finché non cade;
// - un cerchietto bianco su ogni ramo che si può tagliare da dov'è chi srama; quello più comodo per cominciare pulsa.
// I segni stanno sopra le foglie (niente profondità) e sono larghi sempre uguali sullo schermo: un solo disegno per tutti.
import * as THREE from 'three';
import { curva } from './rami.js';

const V = THREE.Vector3, cl = (v, a, b) => Math.max(a, Math.min(b, v));
const NR = 16, NP = 11, ND = 18, LUNGO = 0.85; // rami accesi, punti per ramo, cerchietti, quanto è lunga la parte accesa (m)
export const SOTTO = 2.1; // oltre quest'angolo dalla verticale il ramo sta sotto il fusto: prima bisogna girarlo (come Sramatura.basso)

// Punto del ramo b a t metri dal fusto, nel mondo. y: altezza dell'asse del fusto lì; off: di quanto è scorso il mondo lungo il fusto
export function punto(b, t, y, off, out) {
  if (b.rott || b.stub) { const h = b.R; return out.set(Math.sin(b.th) * h + b.D[0] * t, y + Math.cos(b.th) * h + b.D[1] * t, b.z + off + b.D[2] * t); }
  const c = b.cur || (b.cur = curva(b.kind, b.slope, b.f ?? 0)), u = t / b.L, r = b.R * 0.92 + t; return out.set(Math.sin(b.th) * r, Math.max(0.03, y + Math.cos(b.th) * r), b.z + off - b.L * u * (c[0] + u * (c[1] + u * c[2])));
}
// distanza del punto (x, y) dal segmento a-b, sullo schermo
export function segPx(x, y, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], t = cl(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); }

const VERT = `uniform vec2 lato; attribute vec3 verso; attribute vec4 forma, tinta; varying vec4 vC; varying vec3 vS;
void main() {
  vec4 p = projectionMatrix * viewMatrix * vec4(position, 1.0); vec2 o;
  if (forma.w < 0.5) { vec4 q = projectionMatrix * viewMatrix * vec4(position + verso * 0.03, 1.0); vec2 d = (q.xy / q.w - p.xy / p.w) * lato; float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0, 1.0); o = vec2(-d.y, d.x) * forma.x * forma.z; }
  else o = forma.xy * forma.z;
  p.xy += o * 2.0 / lato * p.w; gl_Position = p; vC = tinta; vS = vec3(forma.xy, forma.w);
}`, FRAG = `varying vec4 vC; varying vec3 vS;
void main() {
  float a; vec3 c = vC.rgb;
  if (vS.z < 0.5) { float d = abs(vS.x), g = 1.0 - smoothstep(0.25, 1.0, d); a = max(1.0 - smoothstep(0.28, 0.4, d), 0.5 * g * g); c = mix(c, vec3(1.0, 0.93, 0.74), 0.55 * (1.0 - smoothstep(0.0, 0.2, d))); }
  else { float r = length(vS.xy), s = 1.0 - smoothstep(0.82, 1.0, r); a = max(smoothstep(0.5, 0.6, r) * (1.0 - smoothstep(0.74, 0.84, r)), 0.0); c = mix(vec3(0.03, 0.06, 0.05), c, a); a = max(a, 0.42 * s); }
  gl_FragColor = vec4(c, a * vC.a);
}`;
const ARANCIO = [1, 0.7, 0.27], BIANCO = [1, 1, 1];

export class Tocco {
  // px(v): da un punto del mondo (che viene riscritto) a [x, y, profondità] sullo schermo; y(z): altezza dell'asse del fusto
  constructor(scene, px, y) {
    this.px = px; this.y = y; this.acc = new Map(); this.t = 0; this.pos = [new V(), new V()];
    const n = NR * NP * 2 + ND * 4, g = this.g = new THREE.BufferGeometry(), A = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, I = [];
    this.P = A('position', 3); this.D = A('verso', 3); this.F = A('forma', 4); this.C = A('tinta', 4);
    for (let r = 0; r < NR; r++) for (let i = 0; i < NP - 1; i++) { const a = 2 * (r * NP + i); I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const d0 = NR * NP * 2; for (let i = 0; i < ND; i++) { const a = d0 + 4 * i; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I);
    this.lato = { value: new THREE.Vector2(1, 1) };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { lato: this.lato }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.renderOrder = 60; this.m.visible = false; scene.add(this.m);
  }

  // Il ramo sotto il punto (x, y) dello schermo, entro R pixel: conta la distanza dal suo legno, non dalle foglie. z: dove sono i ramponi. Fra due vicini vince quello più a portata
  trova(x, y, R, rami, z, off) {
    let m = R, b1 = null, d1 = 0; const p = this.pos[0];
    for (const b of rami) {
      if (b.via) continue; const av = z - b.z; if (av > 2.7 || av < -1) continue; const T = b.stub ? 0.16 : Math.min(b.L, 1.6), n = b.stub ? 2 : 10, h = this.y(b.z); let a = null, d = 1e9;
      for (let i = 0; i <= n; i++) { const q = this.px(punto(b, 0.02 + (T - 0.02) * i / n, h, off, p)); if (q[2] > 1) { a = null; continue; } if (a) d = Math.min(d, segPx(x, y, a, q)); a = q; }
      const k = d + 9 * Math.max(0, av - 1) + (Math.abs(b.th) > SOTTO ? 12 : 0) + (b.stub ? 10 : 0); if (k < m) { m = k; b1 = b; d1 = d; }
    }
    return b1 && { b: b1, d: d1 };
  }

  // da dt secondi: scelti accesi, liberi col cerchietto. primo: il ramo che pulsa; forte: quanto si vedono i cerchietti (0-1); W, H: schermo in punti css
  tick(dt, { scelti, liberi, primo, forte, off, W, H }) {
    this.t += dt; const A = this.acc; for (const b of scelti) if (!A.has(b)) A.set(b, 0); for (const [b, k] of A) { const su = !b.via && scelti.includes(b), v = cl(k + (su ? dt / 0.1 : -dt / 0.28), 0, 1); if (!su && v <= 0) A.delete(b); else A.set(b, v); }
    let r = 0, n = 0; const p = this.pos[0], q = this.pos[1], P = this.P.array, D = this.D.array, F = this.F.array, C = this.C.array;
    for (const [b, k] of A) {
      if (r >= NR) break; const h = this.y(b.z), T = Math.min(b.L, LUNGO); if (!b.via || !b.fermo) b.fermo = h; const y0 = b.via ? b.fermo : h; // caduto: il segno si spegne dov'era
      for (let i = 0; i < NP; i++) {
        const t = T * i / (NP - 1); punto(b, t, y0, off, p); punto(b, t + 0.03, y0, off, q); const f = i / (NP - 1), al = k * (1 - f * f * 0.9);
        for (let s = 0; s < 2; s++) { const v = 2 * (r * NP + i) + s; P.set([p.x, p.y, p.z], 3 * v); D.set([(q.x - p.x) / 0.03, (q.y - p.y) / 0.03, (q.z - p.z) / 0.03], 3 * v); F.set([s ? 1 : -1, 0, 11, 0], 4 * v); C.set([...ARANCIO, al], 4 * v); }
      } r++;
    }
    const spegni = (a, b) => { for (let v = a; v < b; v++) C[4 * v + 3] = 0; }, d0 = NR * NP * 2; spegni(2 * r * NP, d0);
    if (forte > 0.01) for (const b of liberi) {
      if (n >= ND) break; if (A.has(b)) continue; punto(b, Math.min(0.3, 0.6 * b.L), this.y(b.z), off, p); const pr = b === primo, z = pr ? 13 + 3 * Math.sin(this.t * 5) : 10;
      for (let s = 0; s < 4; s++) { const v = d0 + 4 * n + s; P.set([p.x, p.y, p.z], 3 * v); F.set([s & 1 ? 1 : -1, s & 2 ? 1 : -1, z, 1], 4 * v); C.set([...(pr ? ARANCIO : BIANCO), forte * (pr ? 1 : 0.85)], 4 * v); } n++;
    }
    spegni(d0 + 4 * n, d0 + 4 * ND); this.lato.value.set(W, H); this.m.visible = r + n > 0; if (this.m.visible) for (const a of [this.P, this.D, this.F, this.C]) a.needsUpdate = true;
  }
  spegni() { this.acc.clear(); this.m.visible = false; }
}
