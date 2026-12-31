// Taglio ripreso dall'altra parte del tronco. I due tagli non stanno mai sullo stesso piano (vedi Slot.sfasa in physics.js): ogni faccia è fatta di due
// pezzi, uno per piano, con un gradino di legno spaccato lungo la fibra dove si incontrano. Le due facce hanno il gradino in due posti diversi, come nei
// tagli veri: dove è passata due volte la catena, conta la passata che ha scavato più a fondo da quella parte.
import * as THREE from 'three';
// valori scritti nella mappa del taglio (canali R legno tolto, G fibre strappate; vedi maskAt): 255 prima passata, 245 tutte e due, 235 solo la seconda;
// 20: legno ancora intero ma dalla parte della seconda (cerniera di una pianta già divisa dal ceppo)
export const CODICE = [255, 255, 235, 245], INTERO2 = 20;
// Il confine fra le due zone è quello lasciato dalla punta della barra, liscio: le celle (2 mm) si mediano con un peso a tenda largo tre celle, uguale qui e
// nella geometria (campo), così la faccia e il gradino combaciano
export const SCARTO_GLSL = `
uniform vec4 cutD[16]; // scarto del secondo piano al centro (m), le sue due pendenze; w: 0 non c'è, 1 solco aperto, 2 tratti staccati
vec3 chiCella(int k, vec2 c) {
  vec2 v = texelFetch(maskTex, ivec3(ivec2(clamp(c, vec2(0.0), vec2(mN - 1.0))), k), 0).rg; float q = max(v.x, v.y) * 255.0;
  return q < 8.0 ? vec3(0.0) : vec3(q < 24.0 || abs(q - 235.0) < 4.0 ? 1.0 : 0.0, abs(q - 245.0) < 4.0 ? 1.0 : 0.0, 1.0);
}
// chi è passato in p: x solo il secondo, y tutti e due, z in tutto (pesi delle celle attorno)
vec3 chiQui(int k, vec2 p) {
  vec2 u = (p + gHalf) / (2.0 * gHalf) * mN - 0.5, i0 = floor(u); vec3 c = chiCella(k, floor(u + 0.5));
  if (c == chiCella(k, i0 + vec2(-2.0)) && c == chiCella(k, i0 + vec2(3.0)) && c == chiCella(k, i0 + vec2(3.0, -2.0)) && c == chiCella(k, i0 + vec2(-2.0, 3.0)) && c.z > 0.5) return c;
  vec3 s = vec3(0.0);
  for (int j = 0; j < 36; j++) { vec2 q = i0 + vec2(float(j % 6) - 2.0, float(j / 6) - 2.0), w = max(vec2(0.0), 3.0 - abs(q - u)); s += w.x * w.y * chiCella(k, q); }
  return s;
}
// ombra ai piedi del gradino: quanto cielo copre la parte più alta a 2, 5 e 10 mm (D: secondo piano; v: verso della faccia; su: questo punto sta sul secondo?)
float piede(int k, vec2 p, vec3 D, float v, bool su) {
  float e = dot(D, vec3(1.0, p)) * v, h = su ? -e : e, o = 0.0; if (h < 4e-4) return 1.0;
  for (int j = 0; j < 12; j++) {
    float a = float(j & 3) * 1.5708 + float(j >> 2) * 0.5236, r = j < 4 ? 0.0022 : j < 8 ? 0.005 : 0.010; vec2 q = p + r * vec2(cos(a), sin(a));
    vec3 c = chiCella(k, floor((q + gHalf) / (2.0 * gHalf) * mN)); if (c.z < 0.5) continue;
    if ((c.x > 0.5 || c.y > 0.5 && dot(D, vec3(1.0, q)) * v < 0.0) != su) o = max(o, 1.0 - r / sqrt(r * r + h * h));
  }
  return 1.0 - 0.75 * o;
}`;
// Dove finisce la corteccia sotto (dir +1) o sopra (-1) il taglio: di quanto si scosta dal primo piano, ogni R·da lungo il contorno. Fra una zona e l'altra
// arriva fino al punto più lontano, poi la rifila lo shader. Restituisce una funzione dell'angolo
export function orlo(s, dir, R) {
  const n = 256, e = new Float32Array(n), o = new Float32Array(n), r = R * 0.97;
  for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n, x = r * Math.cos(a), y = r * Math.sin(a), k = s.index(x, y), c = k < 0 ? 0 : s.sec[k], d = s.scarto(x, y); e[i] = c === 2 ? d : c === 3 ? dir > 0 ? Math.min(0, d) : Math.max(0, d) : 0; }
  for (let i = 0; i < n; i++) { let m = e[i]; for (let q = -5; q <= 5; q++) { const v = e[(i + q + n) % n]; m = dir > 0 ? Math.max(m, v) : Math.min(m, v); } o[i] = m; }
  return (a) => { const u = ((a / (2 * Math.PI)) % 1 + 1) % 1 * n, i = Math.floor(u), f = u - i; return o[i % n] * (1 - f) + o[(i + 1) % n] * f; };
}
// Faccia verso dir (+1 quella di sotto, che guarda in su; -1 quella di sopra): quanto ogni cella sta sul secondo piano (0-1; -1 dove non è passato nessuno).
// Sta sul secondo dove è passato solo lui, o dove ha scavato più a fondo del primo. Si rifà solo quando il taglio è cambiato
export function campo(s, dir) {
  const M = s.campi || (s.campi = {}), o = M[dir]; if (o && o.ver === s.ver) return o.F;
  const { N, G, hc, sec, due: D } = s, n = N * N, F = o ? o.F : new Float32Array(n), L = s.zone || (s.zone = new Int8Array(n));
  for (let i = 0, k = 0; i < N; i++) { const y = -G + (i + 0.5) * hc; for (let j = 0; j < N; j++, k++) { const c = sec[k]; L[k] = !c ? -1 : c === 2 || c === 3 && (D[0] + D[1] * (-G + (j + 0.5) * hc) + D[2] * y) * dir < 0 ? 1 : 0; } }
  // lontano dal confine la cella vale quello che è; vicino, la media a tenda. Sotto -2: legno intero accanto al taglio, col valore che avrebbe
  for (let i = 0, k = 0; i < N; i++) for (let j = 0; j < N; j++, k++) {
    const l = L[k]; if (i < 2 || j < 2 || i > N - 3 || j > N - 3) { F[k] = l; continue; }
    if (L[k - 2] === l && L[k + 2] === l && L[k - 2 * N] === l && L[k + 2 * N] === l && L[k - 1] === l && L[k + 1] === l && L[k - N] === l && L[k + N] === l && L[k - 2 * N - 2] === l && L[k + 2 * N + 2] === l && L[k - 2 * N + 2] === l && L[k + 2 * N - 2] === l) { F[k] = l; continue; }
    let a = 0, b = 0; for (let p = -2; p <= 2; p++) for (let q = -2; q <= 2; q++) { const v = L[k + p * N + q]; if (v < 0) continue; const w = (3 - (p < 0 ? -p : p)) * (3 - (q < 0 ? -q : q)); b += w; a += w * v; }
    F[k] = !b ? -1 : l < 0 ? -2 - a / b : a / b;
  }
  M[dir] = { ver: s.ver, F }; return F;
}
const val = (v) => v >= 0 ? v : v <= -2 ? -2 - v : -1;
// Faccia a corone di circa 2 cm invece che a ventaglio, spostata di D (il secondo piano; null: il primo). Di ogni piano si disegnano solo i triangoli dove c'è
// davvero: su certe schede dei telefoni un triangolo scartato tutto dallo shader copre lo stesso quello che ha dietro (vedi dropTriangles)
export function corone(g, D) {
  const p = g.attributes.position, u = g.attributes.uv, N = p.count - 2, ix = g.index.array, su = ix[1] < ix[2], x0 = p.getX(0), y0 = p.getY(0), z0 = p.getZ(0), pos = [], uv = [], idx = [];
  let R = 0; for (let i = 1; i <= N; i++) R = Math.max(R, Math.hypot(p.getX(i) - x0, p.getY(i) - y0)); const M = Math.max(3, Math.ceil(R / 0.021));
  const put = (x, y, a, b) => { pos.push(x, y, z0 + (D ? D[0] + D[1] * x + D[2] * y : 0)); uv.push(a, b); };
  put(x0, y0, u.getX(0), u.getY(0));
  for (let m = 1; m <= M; m++) for (let i = 1; i <= N + 1; i++) { const f = m / M; put(x0 + (p.getX(i) - x0) * f, y0 + (p.getY(i) - y0) * f, u.getX(0) + (u.getX(i) - u.getX(0)) * f, u.getY(0) + (u.getY(i) - u.getY(0)) * f); }
  const t = (a, b, c) => su ? idx.push(a, b, c) : idx.push(a, c, b);
  for (let i = 1; i <= N; i++) t(0, i, i + 1);
  for (let m = 1; m < M; m++) for (let i = 1; i <= N; i++) { const a = (m - 1) * (N + 1) + i, b = m * (N + 1) + i; t(a, b, b + 1); t(a, b + 1, a + 1); }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); h.setIndex(idx); h.computeVertexNormals();
  h.userData.tutti = h.index.array; g.dispose(); return h;
}
// tiene i triangoli che toccano il piano q (1 o 2) della faccia dir
export function ritaglia(g, s, q, dir) {
  const { N, G, hc } = s, F = campo(s, dir), B = 6, n = Math.ceil(N / B), map = new Uint8Array(n * n), di = (v) => { const f = val(v); return f < 0 ? 1 : (f > 0.4 ? 2 : 0) | (f < 0.6 ? 1 : 0); };
  for (let k = 0; k < N * N; k++) map[Math.floor(Math.floor(k / N) / B) * n + Math.floor((k % N) / B)] |= di(F[k]);
  const p = g.attributes.position, T = g.userData.tutti, out = [], C = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + G) / hc)));
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t], b = T[t + 1], c = T[t + 2], ax = p.getX(a), ay = p.getY(a), bx = p.getX(b), by = p.getY(b), cx = p.getX(c), cy = p.getY(c);
    const j0 = C(Math.min(ax, bx, cx)), j1 = C(Math.max(ax, bx, cx)), i0 = C(Math.min(ay, by, cy)), i1 = C(Math.max(ay, by, cy)); let m = 0;
    for (let i = Math.floor(i0 / B); i <= Math.floor(i1 / B); i++) for (let j = Math.floor(j0 / B); j <= Math.floor(j1 / B); j++) m |= map[i * n + j];
    if (!(m & q)) continue;
    if (m === 3) { // vicino al gradino si guarda cella per cella
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy) || 1e-12; let ok = false;
      for (let i = i0; i <= i1 && !ok; i++) for (let j = j0; j <= j1; j++) {
        const x = -G + (j + 0.5) * hc, y = -G + (i + 0.5) * hc, u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d;
        if (u > -0.12 && v > -0.12 && u + v < 1.12 && di(F[i * N + j]) & q) { ok = true; break; }
      }
      if (!ok) continue;
    }
    out.push(a, b, c);
  }
  g.setIndex(out);
}
// Gradino della faccia dir: il confine fra le due zone. dentro(x, y): dove c'è legno. Restituisce [ax, ay, bx, by, nx, ny]: la normale guarda dove quella
// faccia è più bassa
export function bordo(s, dir, dentro) {
  const { N, G, hc } = s, F = campo(s, dir), out = [], X = (j) => -G + (j + 0.5) * hc, w = (i, j) => val(F[Math.max(0, Math.min(N - 1, i)) * N + Math.max(0, Math.min(N - 1, j))]);
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < N - 1; j++) {
    const k = i * N + j, a = val(F[k]), b = val(F[k + 1]), c = val(F[k + N + 1]), d = val(F[k + N]); if (a < 0 || b < 0 || c < 0 || d < 0) continue;
    const x = (a > 0.5 ? 1 : 0) | (b > 0.5 ? 2 : 0) | (c > 0.5 ? 4 : 0) | (d > 0.5 ? 8 : 0); if (!x || x === 15) continue;
    const x0 = X(j), y0 = X(i), h = hc / 2; if (!dentro(x0 + h, y0 + h)) continue;
    let gx = -(w(i, j + 2) + w(i + 1, j + 2) + b + c - w(i, j - 1) - w(i + 1, j - 1) - a - d), gy = -(w(i + 2, j) + w(i + 2, j + 1) + c + d - w(i - 1, j) - w(i - 1, j + 1) - a - b); // dal secondo piano al primo
    const l = Math.hypot(gx, gy) || 1, v = s.scarto(x0 + h, y0 + h) * dir > 0 ? 1 : -1, nx = gx / l * v, ny = gy / l * v, f = (p, q) => hc * (0.5 - p) / (q - p);
    const P = () => [x0 + f(a, b), y0], R = () => [x0 + hc, y0 + f(b, c)], T = () => [x0 + f(d, c), y0 + hc], L = () => [x0, y0 + f(a, d)];
    const e = { 1: [L, P], 2: [P, R], 3: [L, R], 4: [R, T], 5: [L, T, P, R], 6: [P, T], 7: [L, T], 8: [T, L], 9: [T, P], 10: [P, L, R, T], 11: [T, R], 12: [R, L], 13: [R, P], 14: [P, L] }[x];
    for (let q = 0; q < e.length; q += 2) { let A = e[q](), C = e[q + 1](); if (nx * (C[1] - A[1]) + ny * (A[0] - C[0]) < 0) [A, C] = [C, A]; out.push([...A, ...C, nx, ny]); }
  }
  return out;
}
// aggiunge a pos e nor le strisce di un gradino; z: quota del primo piano nella geometria
export function strisce(s, S, z, pos, nor) {
  for (const [ax, ay, bx, by, nx, ny] of S) {
    const a = z + s.scarto(ax, ay), b = z + s.scarto(bx, by), su = a + b > 2 * z; // la faccia davanti è quella verso la normale
    if (su) pos.push(ax, ay, z, bx, by, z, bx, by, b, ax, ay, z, bx, by, b, ax, ay, a); else pos.push(ax, ay, a, bx, by, b, bx, by, z, ax, ay, a, bx, by, z, ax, ay, z);
    for (let q = 0; q < 6; q++) nor.push(nx, ny, 0);
  }
}
export function geo(pos, nor) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g; }
