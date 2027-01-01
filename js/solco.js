// Il solco che il piede di una pianta lascia quando la si trascina: la punta del tronco raschia via foglie e muschio, scava qualche centimetro di terra umida e la butta di lato in due cordoni,
// con le zolle che rotolano, e davanti a sé spinge un mucchio che cresce nei primi metri. Terra: foto Poly Haven (CC0) brown_mud_03. Profondità (5-8 cm) e altezza dei cordoni (5-9 cm) sono stime da video
// di piante tirate via col verricello. Sta nel sistema del bosco (x, z), y in su.
// Il terreno del bosco è un piano: il fondo del solco ci sta sotto, ma si disegna come se fosse in superficie nel punto in cui lo sguardo attraversa il piano (e solo se lì c'è il solco), così si vede in profondità
import * as THREE from 'three';
import { SKY_GLSL, TURN } from './luce.js';
const V = THREE.Vector3, NS = 380, M = 25, PASSO = 0.045, LARGO = 2.0, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rn = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, rumore = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return rn(i, j) * (1 - f) * (1 - g) + rn(i + 1, j) * f * (1 - g) + rn(i, j + 1) * (1 - f) * g + rn(i + 1, j + 1) * f * g; };
// quanto è lungo il profilo medio dall'asse in fuori (in semilarghezze), un valore ogni punto
const ARCO = (() => { const f = (t) => -0.45 * (1 - sm(0.5, 1.04, t)) + 0.5 * Math.exp(-(((t - 1.3) / (t < 1.3 ? 0.21 : 0.4)) ** 2)), A = [0]; let y = f(0); const h = LARGO / (M >> 1); for (let j = 1; j <= M >> 1; j++) { let l = 0; for (let k = 1; k <= 8; k++) { const n = f((j - 1 + k / 8) * h); l += Math.hypot(h / 8, n - y); y = n; } A.push(A[j - 1] + l); } return A; })();
const KA = 34, KR = 13, NZ = 220, VIVE = 48, PIANO = '0.0045', CAMPI = [['position', 3], ['normal', 3], ['color', 3], ['tg', 3], ['lato', 3], ['uv', 2]];

export class Solco {
  // o: { tex, spazza(x, z, r, dx, dz, passo): sposta rami ed erbe }; lett: la lettiera da spostare
  constructor(o, lett) { this.o = o; this.lett = lett; this.g = new THREE.Group(); this.n = 0; this.L = 0; this.T = []; this.nz = 0; this.vive = []; this.lasciate = []; this.pie = { value: new THREE.Vector4() }; this.asse = { value: new V() }; }
  monta() {
    const t = this.o.tex('tex/terra_smossa_col.webp', true), q = this.o.tex('tex/terra_smossa_nq.webp'); for (const x of [t, q]) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; }
    const m = this.mat = new THREE.MeshBasicMaterial({ vertexColors: true }); m.onBeforeCompile = (sh) => {
      // tg: verso della prima coordinata della foto; lato: di traverso al solco (x, z: quante semilarghezze per metro) e a quante semilarghezze dall'asse sta il punto
      Object.assign(sh.uniforms, TURN, { tc: { value: t }, tq: { value: q }, pie: this.pie, asse: this.asse });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tg, lato; varying vec3 vN, vT, vW, vL; varying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vW = (modelMatrix * vec4(position, 1.0)).xyz; vN = mat3(modelMatrix) * normal; vT = mat3(modelMatrix) * tg; { vec3 l = mat3(modelMatrix) * vec3(lato.x, 0.0, lato.y); vL = vec3(l.x, l.z, lato.z); } vQ = uv;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat4 projectionMatrix; uniform sampler2D tc, tq; uniform vec4 pie; uniform vec3 asse; varying vec3 vN, vT, vW, vL; varying vec2 vQ;' + SKY_GLSL).replace('#include <map_fragment>', `
  if (vW.y < ${PIANO}) { vec3 P0 = cameraPosition + (vW - cameraPosition) * ((cameraPosition.y - ${PIANO}) / (cameraPosition.y - vW.y)); if (abs(vL.z + dot(P0.xz - vW.xz, vL.xy)) > 1.06) discard; vec4 cp = projectionMatrix * viewMatrix * vec4(P0, 1.0); gl_FragDepth = cp.z / cp.w * 0.5 + 0.5; } else gl_FragDepth = gl_FragCoord.z;
  vec2 uq = vQ / 0.66; vec3 nq = texture2D(tq, uq).xyz, n2 = texture2D(tq, uq * 2.7 + 0.3).xyz; float h = 0.62 * nq.z + 0.38 * n2.z;
  if (h < 0.78 * smoothstep(1.3, 1.95, abs(vL.z)) * step(vW.y, 0.045)) discard; // verso i bordi la terra si sbriciola
  vec3 c = mix(texture2D(tc, uq).rgb, texture2D(tc, uq * 2.7 + 0.3).rgb, 0.45) * vec3(0.86, 0.75, 0.62);
  vec3 N = normalize(vN), T = normalize(vT - N * dot(N, vT)), B = cross(N, T); vec2 s = (nq.xy * 2.0 - 1.0) * 1.2 + (n2.xy * 2.0 - 1.0) * 0.9; N = normalize(N + T * s.x + B * s.y);
  diffuseColor.rgb = c * (0.4 + 0.95 * smoothstep(0.12, 0.8, h));`).replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= skyD(N);
  if (pie.w > 0.0) { vec2 q = vW.xz - pie.xy; float t = dot(q, asse.xy), y = abs(dot(q, vec2(-asse.y, asse.x))), hh = max(0.0, t) * asse.z; diffuseColor.rgb *= (1.0 - 0.45 * exp(-dot(q, q) / (1.6 * pie.z * pie.z))) * (1.0 - 0.7 * smoothstep(-0.5 * pie.z, pie.z, t) * pie.z / (pie.z + 0.9 * hh) * (1.0 - smoothstep(0.5 * pie.z, 1.1 * pie.z + 0.8 * hh, y))); }`);
    }; m.customProgramCacheKey = () => 'solco';
    const mk = (nv, I) => { const g = new THREE.BufferGeometry(); for (const [k, s] of CAMPI) { const a = new THREE.BufferAttribute(new Float32Array(nv * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.setIndex(I); const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.g.add(o); return o; };
    const I = []; for (let i = 0; i < NS - 1; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j; I.push(a, a + M, a + 1, a + 1, a + M, a + M + 1); } this.nastro = mk(NS * M, I); this.nastro.geometry.setDrawRange(0, 0);
    const P = []; for (let i = 0; i < KR - 1; i++) for (let j = 0; j < KA - 1; j++) { const a = i * KA + j; P.push(a, a + KA, a + 1, a + 1, a + KA, a + KA + 1); } this.prua = mk(KR * KA, P); this.prua.visible = false;
    // zolle: piccoli blocchi irregolari
    const z = new THREE.SphereGeometry(1, 7, 5), p = z.attributes.position, v = new V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.7 + 0.55 * rumore(v.x * 2.1 + 9, v.y * 2.1 + v.z * 3.3 + 7); p.setXYZ(i, v.x * k, v.y * k * 0.8, v.z * k); } z.computeVertexNormals();
    const zm = new THREE.MeshBasicMaterial(); zm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, TURN); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + SKY_GLSL).replace('#include <begin_vertex>', '#include <begin_vertex>\n  { vec3 n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vColor.rgb *= skyD(n) * (0.4 + 0.6 * smoothstep(-0.7, 0.5, n.y)) * (0.75 + 0.5 * fract(sin(dot(position, vec3(12.9, 78.2, 37.7))) * 437.5)); }'); }; zm.customProgramCacheKey = () => 'zolle';
    this.zolle = new THREE.InstancedMesh(z, zm, NZ); this.zolle.frustumCulled = false; this.zolle.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NZ * 3), 3); this.zolle.count = 0; this.g.add(this.zolle); this.m4 = new THREE.Matrix4(); this.e = new THREE.Euler(); this.ps = new V();
  }
  pulisci() { this.n = 0; this.L = 0; this.T = []; this.nz = 0; this.vive = []; this.dir = null; for (const m of this.lasciate) { this.g.remove(m); m.geometry.dispose(); } this.lasciate = []; this.pie.value.w = 0; if (this.nastro) { this.nastro.geometry.setDrawRange(0, 0); this.prua.visible = false; this.zolle.count = 0; } }
  // il piede si è alzato, o la pianta è un'altra: il mucchio resta lì, il fondo risale, e il prossimo tratto comincia da capo
  stacca() {
    if (!this.T.length) return; const F = this.T.filter((s) => s.i != null).slice(-7); F.forEach((s, k) => { const n = this.n; this.n = s.i; s.a *= 1 - (k + 1) / (F.length + 0.5); this.riga(s); this.n = n; }); this.T.length = 0; this.dir = null; this.pie.value.w = 0;
    if (this.prua.visible) { const m = new THREE.Mesh(this.prua.geometry.clone(), this.mat); m.frustumCulled = false; this.g.add(m); this.lasciate.push(m); if (this.lasciate.length > 5) { const o = this.lasciate.shift(); this.g.remove(o); o.geometry.dispose(); } this.prua.visible = false; }
  }
  // riga che non si vede, fra un tratto e l'altro: tutta sotto terra e fuori dal solco
  vuota(x, z) { if (this.n >= NS) return; const i = this.n++, g = this.nastro.geometry, P = g.attributes.position.array, Q = g.attributes.lato.array; for (let k = i * M; k < (i + 1) * M; k++) { P[3 * k] = x; P[3 * k + 1] = -0.3; P[3 * k + 2] = z; Q[3 * k] = Q[3 * k + 1] = 0; Q[3 * k + 2] = 99; } this.carica(i); }
  // alla scheda grafica va solo la striscia cambiata
  carica(i) { for (const a of Object.values(this.nastro.geometry.attributes)) { a.addUpdateRange(i * M * a.itemSize, M * a.itemSize); a.needsUpdate = true; } }
  // il tronco fa ombra sul solco: (x, z) del piede, raggio, verso in cui il tronco sale e quanto (altezza per metro). Nel mondo
  ombra(x, z, r, ax, az, su) { this.pie.value.set(x, z, r, 1); this.asse.value.set(ax, az, su); }

  // quota (m) a s semilarghezze dall'asse, dopo L metri; a: quanto scava (0-1); w: semilarghezza
  quota(s, L, a, w) {
    const t = Math.abs(s), lato = s > 0 ? 1 : 2, k = a * Math.min(1.2, w / 0.15), cordone = k * (0.036 + 0.052 * rumore(L * 3.1, 7 * lato) + 0.022 * rumore(L * 9, 3 * lato)), c = (t - 1.3 - 0.14 * (rumore(L * 2.3, 11 * lato) - 0.5)) / (t < 1.3 ? 0.21 : 0.4), sparsa = sm(1.35, 1.9, t);
    return 0.003 - k * (0.058 + 0.026 * rumore(L * 1.7, 31)) * (1 - sm(0.5, 1.04, t)) + cordone * Math.exp(-c * c) + a * (0.024 * (rumore(s * w * 41 + 5, L * 39) - 0.5) + 0.012 * (rumore(s * w * 90 + 15, L * 83) - 0.5)) * (0.35 + 0.65 * sm(0.8, 1.1, t)) - 0.016 * sparsa + a * 0.02 * sparsa * (rumore(s * w * 23 + 40, L * 21) - 0.4);
  }
  // Il piede striscia in (x, z), con semilarghezza w. Va chiamato a ogni fotogramma finché tocca terra
  segna(x, z, w) {
    if (!this.nastro) this.monta(); const T = this.T, u = T[T.length - 1]; if (!u) { if (this.n) { const k = (this.n - 1) * M + (M >> 1), P = this.nastro.geometry.attributes.position.array; this.vuota(P[3 * k], P[3 * k + 2]); this.vuota(x, z); } T.push({ x, z, w, a: 0, L: this.L }); this.da = this.L; return; }
    const d = Math.hypot(x - u.x, z - u.z), dir = d > 1e-4 ? [(x - u.x) / d, (z - u.z) / d] : this.dir; if (!this.dir && d > 0.02) this.dir = dir;
    if (d >= PASSO && this.dir) {
      const n = Math.min(12, Math.floor(d / PASSO)); for (let k = 1; k <= n; k++) { const f = k * PASSO / d; this.L += PASSO; { const a0 = Math.atan2(this.dir[1], this.dir[0]), da = Math.atan2(dir[1], dir[0]) - a0, g = a0 + clamp(Math.atan2(Math.sin(da), Math.cos(da)), -0.2, 0.2); this.dir = [Math.cos(g), Math.sin(g)]; } const s = { x: u.x + (x - u.x) * f, z: u.z + (z - u.z) * f, w, a: sm(0, 0.5, this.L - this.da), L: this.L, d: this.dir }; T.push(s); this.riga(s); if (this.lett) this.lett.spazza(s.x, s.z, w * 1.15); this.o.spazza(s.x, s.z, w, s.d[0], s.d[1], PASSO); const c = Math.round(this.L * 1000); if (this.nz < NZ && rn(c, 5) < 0.5) this.zolla(s, rn(c, 9), rn(c, 13) < 0.3); }
      if (T.length > 40) T.splice(0, T.length - 40);
    }
    if (this.dir) this.spinge(x, z, w, sm(0.02, 1.2, this.L - this.da));
  }
  // una striscia di M punti di traverso, più fitti dove il terreno si piega
  riga(s) {
    const i = s.i = this.n; if (i >= NS) return; this.n++; const g = this.nastro.geometry, A = g.attributes, P = A.position.array, N = A.normal.array, C = A.color.array, U = A.tg.array, Q = A.lato.array, W = A.uv.array, [dx, dz] = s.d, nx = dz, nz = -dx, e = 2 * LARGO / (M - 1);
    for (let j = 0; j < M; j++) {
      const q = (j / (M - 1) * 2 - 1) * LARGO, k = i * M + j, y = this.quota(q, s.L, s.a, s.w), y1 = this.quota(q + e, s.L, s.a, s.w), y0 = this.quota(q - e, s.L, s.a, s.w), y2 = this.quota(q, s.L + PASSO, s.a, s.w), y3 = this.quota(q, s.L - PASSO, s.a, s.w), sx = (y1 - y0) / (2 * e * s.w), sl = (y2 - y3) / (2 * PASSO), l = Math.hypot(sx, sl, 1), t = Math.abs(q);
      P[3 * k] = s.x + nx * q * s.w; P[3 * k + 1] = y; P[3 * k + 2] = s.z + nz * q * s.w; N[3 * k] = (-sx * nx - sl * dx) / l; N[3 * k + 1] = 1 / l; N[3 * k + 2] = (-sx * nz - sl * dz) / l; U[3 * k] = nx; U[3 * k + 1] = sx; U[3 * k + 2] = nz; Q[3 * k] = nx / s.w; Q[3 * k + 1] = nz / s.w; Q[3 * k + 2] = q; W[2 * k] = Math.sign(q) * ARCO[Math.abs(j - (M >> 1))] * 0.13; W[2 * k + 1] = s.L;
      // in fondo arriva meno cielo, ed è più umida; in cima ai cordoni asciuga
      const lu = t < 1.05 ? 0.5 + 0.1 * rumore(q * 7, s.L * 2.1) + 0.3 * sm(0.55, 1.05, t) : 0.8 + 0.3 * sm(1.05, 1.35, t); C[3 * k] = lu; C[3 * k + 1] = lu * 0.985; C[3 * k + 2] = lu * 0.96;
    }
    this.carica(i); g.setDrawRange(0, Math.max(0, Math.max(this.n, i + 1) - 1) * (M - 1) * 6);
  }
  // il mucchio davanti al piede: a ferro di cavallo attorno alla punta del tronco. La terra spinta rotola in avanti
  spinge(x, z, w, a) {
    const o = this.prua, A = o.geometry.attributes, P = A.position.array, N = A.normal.array, C = A.color.array, U = A.tg.array, Q = A.lato.array, W = A.uv.array, [dx, dz] = this.dir, nx = dz, nz = -dx, hp = a * 0.135 * Math.min(1.25, w / 0.15), R = this.L, alt = (r, b) => { const q = (r - 1.0) / (r < 1.0 ? 0.55 : 0.43), lati = 0.5 + 0.5 * Math.cos(Math.min(Math.PI, Math.abs(b) * 1.15)); return 0.002 + hp * Math.exp(-q * q) * (0.18 + 0.82 * lati) * (0.72 + 0.5 * rumore(b * 2.6 + 4, r * 4 - R * 6)) + a * (0.026 * (rumore(b * 9 + 3, r * 9 - R * 15) - 0.5) + 0.014 * (rumore(b * 19, r * 21 - R * 33) - 0.5)) * sm(0.2, 0.7, r) - 0.02 * sm(1.55, 2.0, r) - 0.03 * sm(1.7, 2.25, Math.abs(b)); }; o.visible = a > 0.01;
    for (let i = 0; i < KR; i++) for (let j = 0; j < KA; j++) { const r = 0.25 + 1.75 * i / (KR - 1), b = (j / (KA - 1) * 2 - 1) * 2.25, k = i * KA + j, c = Math.cos(b), s = Math.sin(b), y = alt(r, b), yr = (alt(r + 0.14, b) - alt(r - 0.14, b)) / (0.28 * w), yb = (alt(r, b + 0.13) - alt(r, b - 0.13)) / (0.26 * w * Math.max(r, 0.5)), rx = dx * c + nx * s, rz = dz * c + nz * s, bx = -dx * s + nx * c, bz = -dz * s + nz * c, l = Math.hypot(yr, yb, 1); P[3 * k] = x + rx * r * w; P[3 * k + 1] = y; P[3 * k + 2] = z + rz * r * w; N[3 * k] = (-yr * rx - yb * bx) / l; N[3 * k + 1] = 1 / l; N[3 * k + 2] = (-yr * rz - yb * bz) / l; U[3 * k] = nx; U[3 * k + 1] = 0; U[3 * k + 2] = nz; Q[3 * k] = Q[3 * k + 1] = 0; Q[3 * k + 2] = Math.max(1.07, 1.07 + 1.1 * (r - 1.2), 1.07 + 0.85 * sm(1.75, 2.25, Math.abs(b))); W[2 * k] = s * r * w * 1.15; W[2 * k + 1] = c * r * w * 1.15 - R * 0.7; const q = 0.72 + 0.32 * sm(0.8, 1.2, r); C[3 * k] = q; C[3 * k + 1] = q * 0.985; C[3 * k + 2] = q * 0.96; }
    for (const t of Object.values(A)) t.needsUpdate = true;
  }
  // zolla che rotola giù dal cordone, o dal mucchio davanti
  zolla(s, r, avanti) {
    const i = this.nz++, g = r < 0.5 ? 1 : -1, nx = s.d[1] * g, nz = -s.d[0] * g, [dx, dz] = s.d, k = 0.006 + 0.019 * (r * 7 % 1) ** 2.5, v = 0.25 + 0.5 * (r * 13 % 1), f = avanti ? 1 : 0.15, l = avanti ? 0.5 * (r * 29 % 1) : 1; const p = { i, x: s.x + (nx * 1.15 * l + dx * (avanti ? 1.3 : 0)) * s.w, y: 0.08, z: s.z + (nz * 1.15 * l + dz * (avanti ? 1.3 : 0)) * s.w, vx: nx * v * l + dx * f * v, vy: 0.3 + 0.45 * (r * 17 % 1), vz: nz * v * l + dz * f * v, k, a: 6 * r, w: 9 * (r * 19 % 1) }, c = this.zolle.instanceColor.array, lu = 0.05 + 0.045 * (r * 23 % 1);
    c[3 * i] = lu * 1.22; c[3 * i + 1] = lu * 0.95; c[3 * i + 2] = lu * 0.62; this.zolle.instanceColor.needsUpdate = true; this.zolle.count = this.nz; this.vive.push(p); if (this.vive.length > VIVE) { const q = this.vive.shift(); q.y = q.k * 0.5; this.mette(q); } this.mette(p);
  }
  mette(p) { this.m4.makeRotationFromEuler(this.e.set(p.a, p.a * 1.7, p.a * 0.6)).scale(this.ps.set(p.k, p.k, p.k)).setPosition(p.x, p.y, p.z); this.zolle.setMatrixAt(p.i, this.m4); this.zolle.instanceMatrix.needsUpdate = true; }
  // zolle in volo
  tick(dt) { if (!this.vive.length) return; const d = Math.min(dt, 0.04); this.vive = this.vive.filter((p) => { p.vy -= 9.81 * d; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; p.a += p.w * d; const t = p.k * 0.5; if (p.y < t) { p.y = t; p.vy = p.vy < -0.5 ? -0.2 * p.vy : 0; const f = Math.exp(-d * 9); p.vx *= f; p.vz *= f; p.w *= f; } this.mette(p); return Math.hypot(p.vx, p.vz) > 0.02 || p.y > t + 0.004; }); }
}
