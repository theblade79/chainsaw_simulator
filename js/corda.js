// Fune che si muove davvero: una catena di punti col suo peso, che non si allunga, non si piega oltre un certo raggio, striscia e si ferma sul terreno e gira attorno a quello
// che incontra: gambe, stivali e braccia di chi la porta, fusti, ceppi, il verricello. Prima era una curva disegnata fra la pianta e la mano, e passava attraverso le gambe.
// Si ferma ogni punto dov'è (verlet) e poi si rimettono le distanze a posto, da un capo all'altro e ritorno (Jakobsen 2001, Müller 2007); passi di 1/120 di secondo.
// r raggio; l distanza fra i punti; piega: quanto al minimo distano due punti alterni, in parti di 2 l (1 = rigida come un bastone)
import * as THREE from 'three';
const V = THREE.Vector3, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), H = 1 / 120, NM = 260, LATI = 7;

export class Corda {
  constructor({ r = 0.0065, l = 0.08, piega = 0.84, attrito = 0.55, mat = null } = {}) {
    Object.assign(this, { r, l, piega, attrito }); this.n = 0; this.x = new Float64Array(NM * 3); this.o = new Float64Array(NM * 3); this.pin = new Uint8Array(NM); this.fermo = new Uint8Array(NM); this.resto = 0; this.k0 = 1; this.lasco = 1; this.prese = new Map(); this.mesh = maglia(mat);
  }
  // lungo una spezzata di punti (Vector3), ferma
  posa(P) {
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1])); const T = Math.max(0.05, L[L.length - 1]), n = this.n = clamp(Math.round(T / this.l) + 1, 4, NM); this.passo = T / (n - 1); let j = 0;
    for (let i = 0; i < n; i++) { const s = T * i / (n - 1); while (j < L.length - 2 && s > L[j + 1]) j++; const k = (s - L[j]) / Math.max(1e-9, L[j + 1] - L[j]), a = P[j], b = P[j + 1]; this.x[3 * i] = a.x + (b.x - a.x) * k; this.x[3 * i + 1] = Math.max(this.r, a.y + (b.y - a.y) * k); this.x[3 * i + 2] = a.z + (b.z - a.z) * k; }
    this.o.set(this.x); this.pin.fill(0); this.fermo.fill(0); this.prese.clear(); this.resto = 0; this.k0 = 1; this.lasco = 1; return this;
  }
  p(i, out = new V()) { const j = 3 * (i < 0 ? this.n + i : i); return out.set(this.x[j], this.x[j + 1], this.x[j + 2]); }
  // quanta fune c'è, a riposo; e metterne un'altra quantità senza cambiare i punti
  get lunga() { return (this.n - 2 + this.k0) * this.passo * this.lasco; }
  set lunga(L) { this.lasco = L / ((this.n - 2 + this.k0) * this.passo); }
  // chi la tiene (nome) ha in mano il punto i (null: quello di prima) in q
  tiene(nome, i, q) { const h = this.prese.get(nome); if (h) { if (i != null) h.i = i < 0 ? this.n + i : i; h.q.copy(q); } else this.prese.set(nome, { i: i == null ? 0 : i < 0 ? this.n + i : i, q: q.clone() }); }
  lascia(nome) { this.prese.delete(nome); }
  // il punto più vicino a q fra a e b
  vicino(q, a = 0, b = this.n - 1) { let k = a, d = 1e9; for (let i = a; i <= b; i++) { const j = 3 * i, e = (this.x[j] - q.x) ** 2 + (this.x[j + 1] - q.y) ** 2 + (this.x[j + 2] - q.z) ** 2; if (e < d) { d = e; k = i; } } return k; }
  // un punto in più fra i e i + 1
  spezza(i) { if (this.n >= NM) return false; const X = this.x, O = this.o, n = this.n; for (const A of [X, O]) { A.copyWithin(3 * (i + 2), 3 * (i + 1), 3 * n); for (let k = 0; k < 3; k++) A[3 * (i + 1) + k] = (A[3 * i + k] + A[3 * (i + 2) + k]) / 2; } this.n++; for (const h of this.prese.values()) if (h.i > i) h.i++; return true; }
  // altra fune che entra dal capo 0 (esce dal tamburo): ds metri. In fondo, quando sono troppi, i punti si tolgono
  entra(ds) { this.k0 += ds / (this.passo * this.lasco); while (this.k0 > 1) { if (this.n >= NM - 1) this.n -= 2; if (!this.spezza(0)) break; this.k0 -= 1; } }
  // la mano lascia andare fune prima che quella sospesa si tenda: margine, quanto è più lunga del filo dritto fino a dove tocca terra (0,06 = 6%)
  // almeno: tratto minimo da guardare (m), per un capo che sta a terra
  molla(nome, margine, almeno = 0) {
    const h = this.prese.get(nome); if (!h || this.n >= NM) return; const X = this.x, e = 3 * h.i, L = this.passo * this.lasco; let g = h.i - 1, s = L; while (g > 0 && (X[3 * g + 1] > this.r + 0.02 || s < almeno)) { s += L; g--; }
    const d = Math.hypot(X[e] - X[3 * g], X[e + 1] - X[3 * g + 1], X[e + 2] - X[3 * g + 2]); if (s < d * (1 + margine)) this.spezza(h.i - 1);
  }
  // tesa fra a e b con la forma data (quota a ogni u da 0 a 1), raggiunta in fretta ma senza scatti
  tesa(a, b, quota, dt) {
    const k = dt ? 1 - Math.exp(-dt / 0.06) : 1, X = this.x, O = this.o, n = this.n; for (let i = 0; i < n; i++) { const u = i / (n - 1), j = 3 * i, x = a.x + (b.x - a.x) * u, y = Math.max(this.r, quota(u)), z = a.z + (b.z - a.z) * u, e = i && i < n - 1 ? k : 1; O[j] = X[j]; O[j + 1] = X[j + 1]; O[j + 2] = X[j + 2]; X[j] += (x - X[j]) * e; X[j + 1] += (y - X[j + 1]) * e; X[j + 2] += (z - X[j + 2]) * e; } this.resto = 0;
  }
  sposta(dx, dz = 0) { for (const A of [this.x, this.o]) for (let i = 0; i < this.n; i++) { A[3 * i] += dx; A[3 * i + 2] += dz; } for (const h of this.prese.values()) { h.q.x += dx; h.q.z += dz; } }

  // capsule: [ax, ay, az, bx, by, bz, ra, rb]; tondi: [x, z, r, alto] fusti e ceppi in piedi
  passi(dt, capsule = [], tondi = [], giri = 9) {
    this.resto = Math.min(this.resto + dt, 0.07); const X = this.x, O = this.o, n = this.n, r = this.r, pin = this.pin; if (n < 2) return; const m = Math.floor(this.resto / H); if (!m) return; this.resto -= m * H; pin.fill(0); this.capi = []; const T = [...this.prese.values()].sort((a, b) => a.i - b.i); for (const h of T) { pin[h.i] = 1; this.capi.push(h.i); }
    // i punti fermi a terra, lontani da quelli che si muovono, restano lì
    const Z = this.fermo; { const q = Math.abs(this.lasco - (this.l1 || 1)) > 1e-6; this.l1 = this.lasco; let da = 99; for (let i = 0; i < n; i++) { const j = 3 * i, su = q || X[j + 1] > r + 0.003 || pin[i] || Math.abs(X[j] - O[j]) + Math.abs(X[j + 2] - O[j + 2]) > 1e-4; da = su ? 0 : da + 1; Z[i] = Math.min(255, da); } da = 99; for (let i = n - 1; i >= 0; i--) { da = Z[i] ? da + 1 : 0; Z[i] = Math.min(Z[i], da) > 7 ? 1 : 0; } }
    // dove erano i punti tenuti: ci si arriva un po' alla volta
    const T0 = T.map((h) => [X[3 * h.i], X[3 * h.i + 1], X[3 * h.i + 2]]);
    for (let q = 0; q < m; q++) {
      for (let i = 0; i < n; i++) {
        const j = 3 * i; if (pin[i] || Z[i]) continue; const terra = X[j + 1] < r + 0.004, f = terra ? 1 - this.attrito : 0.994; let vx = (X[j] - O[j]) * f, vy = (X[j + 1] - O[j + 1]) * 0.994, vz = (X[j + 2] - O[j + 2]) * f; if (terra && Math.hypot(vx, vz) < 2e-4) vx = vz = 0; const v = Math.hypot(vx, vy, vz), vM = 0.06; if (v > vM) { vx *= vM / v; vy *= vM / v; vz *= vM / v; }
        O[j] = X[j]; O[j + 1] = X[j + 1]; O[j + 2] = X[j + 2]; X[j] += vx; X[j + 1] += vy - 9.81 * H * H; X[j + 2] += vz;
      }
      T.forEach((h, k) => { const a = (q + 1) / m, j = 3 * h.i, z = T0[k], t = h.q; X[j] = z[0] + (t.x - z[0]) * a; X[j + 1] = z[1] + (t.y - z[1]) * a; X[j + 2] = z[2] + (t.z - z[2]) * a; O[j] = X[j]; O[j + 1] = X[j + 1]; O[j + 2] = X[j + 2]; });
      for (let g = 0; g < giri; g++) { this.legami(g & 1); if (!(g % 3)) this.appesi(); this.urta(capsule, tondi, g === giri - 1); }
    }
  }
  // (Kim 2012) senza, una fune che pende da quattro metri si allungava nei primi punti
  appesi() {
    const X = this.x, n = this.n, L0 = this.passo * (this.lasco || 1); for (const c of this.capi) for (const g of [1, -1]) {
      let s = 0; for (let i = c + g; i >= 0 && i < n && !this.pin[i]; i += g) { s += Math.min(i, i - g) ? L0 : L0 * this.k0; if (this.fermo[i]) break; const a = 3 * i, b = 3 * c, dx = X[a] - X[b], dy = X[a + 1] - X[b + 1], dz = X[a + 2] - X[b + 2], d = Math.hypot(dx, dy, dz); if (d > s) { const k = s / d; X[a] = X[b] + dx * k; X[a + 1] = X[b + 1] + dy * k; X[a + 2] = X[b + 2] + dz * k; } }
    }
  }
  legami(indietro) {
    const X = this.x, n = this.n, pin = this.pin, Z = this.fermo, L0 = this.passo * (this.lasco || 1), B = 2 * L0 * this.piega;
    for (let c = 0; c < n - 1; c++) {
      const i = indietro ? n - 2 - c : c, a = 3 * i, b = a + 3, L = i ? L0 : L0 * this.k0, dx = X[b] - X[a], dy = X[b + 1] - X[a + 1], dz = X[b + 2] - X[a + 2], d = Math.hypot(dx, dy, dz) || 1e-9, w0 = pin[i] || Z[i] ? 0 : 1, w1 = pin[i + 1] || Z[i + 1] ? 0 : 1, w = w0 + w1;
      if (w) { const e = (d - L) / d / w * (d > L ? 1 : 0.5); X[a] += dx * e * w0; X[a + 1] += dy * e * w0; X[a + 2] += dz * e * w0; X[b] -= dx * e * w1; X[b + 1] -= dy * e * w1; X[b + 2] -= dz * e * w1; }
      if (i + 2 < n) { const q = a + 6, ex = X[q] - X[a], ey = X[q + 1] - X[a + 1], ez = X[q + 2] - X[a + 2], f = Math.hypot(ex, ey, ez) || 1e-9, u1 = pin[i + 2] || Z[i + 2] ? 0 : 1, u = w0 + u1; if (u && f < B) { const e = (f - B) / f / u * 0.6; X[a] += ex * e * w0; X[a + 1] += ey * e * w0; X[a + 2] += ez * e * w0; X[q] -= ex * e * u1; X[q + 1] -= ey * e * u1; X[q + 2] -= ez * e * u1; } }
    }
  }
  urta(capsule, tondi, ultimo) {
    const X = this.x, O = this.o, n = this.n, r = this.r, pin = this.pin, Z = this.fermo;
    for (let i = 0; i < n; i++) {
      if (pin[i] || Z[i]) continue; const j = 3 * i;
      for (const c of capsule) {
        const ux = c[3] - c[0], uy = c[4] - c[1], uz = c[5] - c[2], k = clamp(((X[j] - c[0]) * ux + (X[j + 1] - c[1]) * uy + (X[j + 2] - c[2]) * uz) / (ux * ux + uy * uy + uz * uz || 1), 0, 1), R = c[6] + (c[7] - c[6]) * k + r + 0.006, dx = X[j] - c[0] - ux * k, dy = X[j + 1] - c[1] - uy * k, dz = X[j + 2] - c[2] - uz * k, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-6, e = (R - d) / d; X[j] += dx * e; X[j + 1] += dy * e; X[j + 2] += dz * e; }
      }
      for (const t of tondi) { if (X[j + 1] > t[3]) continue; const dx = X[j] - t[0], dz = X[j + 2] - t[1], R = t[2] + r, d2 = dx * dx + dz * dz; if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-6, e = (R - d) / d; X[j] += dx * e; X[j + 2] += dz * e; } }
      if (X[j + 1] < r) { X[j + 1] = r; if (ultimo) O[j + 1] = Math.min(O[j + 1], r); }
    }
  }
  disegna(cam) { disegna(this.mesh, this.n, (i, p) => { const j = 3 * i; p.set(this.x[j], this.x[j + 1], this.x[j + 2]); }, this.r, cam, this.passo); }
}

// ---------------------------------------------------------------- disegno
// trefoli: chiari e scuri in diagonale, con la loro ombra. Un giro ogni 6 cm
let TREF = null; function trefoli() {
  if (TREF) return TREF; const w = 64, h = 64, D = new Uint8Array(w * h * 4), N = new Uint8Array(w * h * 4); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (x / w * 4 + y / h * 2) % 1, b = (x / w * 4 - y / h * 2 + 8) % 1, su = Math.sin(Math.PI * a) > Math.sin(Math.PI * b), q = su ? a : b, c = 0.5 + 0.5 * Math.sin(Math.PI * q), g = (0.55 + 0.45 * c) * (0.93 + 0.07 * R()), i = 4 * (y * w + x), nx = Math.cos(Math.PI * q) * 0.55; D[i] = 255 * g; D[i + 1] = 255 * g; D[i + 2] = 255 * g; D[i + 3] = 255; N[i] = 128 + 127 * nx * 0.8; N[i + 1] = 128 + 127 * nx * (su ? 0.5 : -0.5); N[i + 2] = 255 * Math.sqrt(Math.max(0, 1 - nx * nx)); N[i + 3] = 255; }
  const t = (d, srgb) => { const q = new THREE.DataTexture(d, w, h); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.magFilter = THREE.LinearFilter; q.minFilter = THREE.LinearMipmapLinearFilter; q.generateMipmaps = true; q.anisotropy = 4; if (srgb) q.colorSpace = THREE.SRGBColorSpace; q.needsUpdate = true; return q; }; return TREF = { map: t(D, true), normalMap: t(N, false) };
}
export const FUNE = () => { const t = trefoli(); return new THREE.MeshStandardMaterial({ color: 0xcfc7ac, map: t.map, normalMap: t.normalMap, roughness: 0.82 }); };
function maglia(mat) { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat || FUNE()); m.frustumCulled = false; m.castShadow = true; m.visible = false; return m; }
const _p = Array.from({ length: 4 }, () => new V()), _t = new V(), _a = new V(), _b = new V(), _c = new V(), _q = new V();
// n punti presi da at(i, p); fra un punto e l'altro una curva morbida. La terna si porta avanti lungo la fune, così i trefoli non si attorcigliano
export function disegna(m, n, at, r, cam, passo) {
  const sud = n < 130 ? 2 : 1, N = (n - 1) * sud + 1, g = m.geometry; if (!g.attributes.position || m.userData.N < N) {
    const M = m.userData.N = Math.max(N, 64) + 40, I = []; for (let i = 0; i < M - 1; i++) for (let j = 0; j < LATI; j++) { const a = i * (LATI + 1) + j, b = a + LATI + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(M * (LATI + 1) * s), s)); g.setIndex(I);
  }
  const P = g.attributes.position.array, No = g.attributes.normal.array, U = g.attributes.uv.array; let s = 0; _a.set(0, 0, 0); _q.set(1e9, 0, 0);
  for (let i = 0; i < N; i++) {
    const k = Math.min(n - 2, Math.floor(i / sud)), f = i / sud - k; at(Math.max(0, k - 1), _p[0]); at(k, _p[1]); at(k + 1, _p[2]); at(Math.min(n - 1, k + 2), _p[3]); const [a, b, c, d] = _p, f2 = f * f, f3 = f2 * f;
    _c.set(0, 0, 0).addScaledVector(a, -0.5 * f3 + f2 - 0.5 * f).addScaledVector(b, 1.5 * f3 - 2.5 * f2 + 1).addScaledVector(c, -1.5 * f3 + 2 * f2 + 0.5 * f).addScaledVector(d, 0.5 * f3 - 0.5 * f2); _t.set(0, 0, 0).addScaledVector(a, -1.5 * f2 + 2 * f - 0.5).addScaledVector(b, 4.5 * f2 - 5 * f).addScaledVector(c, -4.5 * f2 + 4 * f + 0.5).addScaledVector(d, 1.5 * f2 - f).normalize();
    if (_c.y < r) _c.y = r; if (i) s += _c.distanceTo(_q); _q.copy(_c); if (!_a.lengthSq()) _a.set(0.3, 1, 0.2); _a.addScaledVector(_t, -_a.dot(_t)); if (_a.lengthSq() < 1e-6) _a.set(1, 0, 0).addScaledVector(_t, -_t.x); _a.normalize(); _b.crossVectors(_t, _a); const w = Math.max(r, cam ? 0.0009 * _c.distanceTo(cam) : 0);
    for (let j = 0; j <= LATI; j++) { const q = 2 * Math.PI * j / LATI, x = Math.cos(q), y = Math.sin(q), o = 3 * (i * (LATI + 1) + j), nx = _a.x * x + _b.x * y, ny = _a.y * x + _b.y * y, nz = _a.z * x + _b.z * y; No[o] = nx; No[o + 1] = ny; No[o + 2] = nz; P[o] = _c.x + w * nx; P[o + 1] = _c.y + w * ny; P[o + 2] = _c.z + w * nz; const u = 2 * (i * (LATI + 1) + j); U[u] = j / LATI; U[u + 1] = s / 0.06; }
  }
  g.setDrawRange(0, (N - 1) * LATI * 6); for (const k of ['position', 'normal', 'uv']) g.attributes[k].needsUpdate = true;
}
