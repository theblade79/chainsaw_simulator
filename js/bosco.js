// Taglio 3D — il bosco attorno alla pianta che si taglia: terreno vero, piante in piedi, felci, rametti, resti di quelle
// abbattute. La fisica del taglio lavora sempre con la pianta scelta nell'origine del mondo: quando ci si sposta, è il
// bosco (gruppo g) a spostarsi. Le piante attorno hanno le stesse forme e gli stessi materiali di quella vera, con meno
// dettaglio (fusto a 20 lati, una carta di foglie ogni 3-4 ma più grande).
import * as THREE from 'three';
import { sweep } from './fall.js';
import { SHAPE, heightOf, trunkAt, isBroad, sprayTexture, treeParts, stubMesh, branchMesh, cardMesh, branchColor } from './chioma.js';

// disturbo a 4 ottave già pronto in una foto da 256 punti che si ripete: per il telefono costa molto meno che calcolarlo in
// ogni punto dello schermo. R e G: due disturbi a macchie indipendenti (0-1, media 0,5)
function noiseTexture() {
  const S = 256, d = new Uint8Array(S * S * 4), f = [new Float32Array(S * S), new Float32Array(S * S)];
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, sm = (t) => t * t * (3 - 2 * t);
  for (const F of f) for (const [n, a] of [[8, 0.5], [16, 0.25], [32, 0.15], [64, 0.1]]) {
    const L = Float32Array.from({ length: n * n }, rnd);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S * n, v = y / S * n, i = Math.floor(u), j = Math.floor(v), fu = sm(u - i), fv = sm(v - j), p = (a2, b) => L[(b % n) * n + a2 % n];
      F[y * S + x] += a * ((p(i, j) * (1 - fu) + p(i + 1, j) * fu) * (1 - fv) + (p(i, j + 1) * (1 - fu) + p(i + 1, j + 1) * fu) * fv);
    }
  }
  for (let i = 0; i < S * S; i++) { d[4 * i] = 255 * f[0][i]; d[4 * i + 1] = 255 * f[1][i]; d[4 * i + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
export const COUNT = 10, RADIUS = 9.5, GAP = 4;
export class Bosco {
  // o: tex(url, srgb), image, mobile, bark(k) -> materiale della corteccia (foto), look(k), rep(k, r), tileV(k), relief(k), rand
  constructor(o) {
    this.o = o; this.rand = o.rand;
    this.root = new THREE.Group(); // tutto quello che c'è solo con la pianta in piedi
    this.g = new THREE.Group();    // piante, ceppi, felci: si sposta con la pianta scelta
    this.root.add(this.g);
    this.off = { value: new THREE.Vector2() };
    this.mid = { value: new THREE.Vector2() };
    this.trees = []; this.active = null;
    this.barkMats = []; this.leafMats = []; this.woodMats = [];
    this.stubMat = new THREE.MeshStandardMaterial({ color: 0x8a7862, roughness: 0.95 });
    this.ground();
    this.blobTex = this.blob();
    this.plants = new THREE.Group(); this.g.add(this.plants);
    this.bits = []; this.bitN = 0;
    this.fern = o.fern;
  }
  // ---------------------------------------------------------------- terreno
  // muschio e terra (1,3 m) e aghi secchi (2 m), mescolati a chiazze; ogni foto è letta due volte, girata e a scala
  // diversa, perché non si vedano ripetizioni. Fra 15 e 35 m sfuma a chiazze nel terreno della foto a 360°
  ground() {
    const { tex } = this.o, U = this.gU = {
      mA: { value: tex('tex/suolo_muschio_col.jpg', true) }, nA: { value: tex('tex/suolo_muschio_nor.jpg') },
      mB: { value: tex('tex/suolo_aghi_col.jpg', true) }, nB: { value: tex('tex/suolo_aghi_nor.jpg') },
      nz: { value: noiseTexture() }, off: this.off, mid: this.mid, tA: { value: new THREE.Color(0.62, 0.74, 0.42) }, tB: { value: new THREE.Color(0.42, 0.36, 0.27) }
    };
    const m = new THREE.MeshPhysicalMaterial({ roughness: 1, specularIntensity: 0.25, transparent: true, depthWrite: false });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = (modelMatrix * vec4(position, 1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D mA, nA, mB, nB, nz; uniform vec2 off, mid; uniform vec3 tA, tB; varying vec2 vG;
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }`)
        .replace('#include <map_fragment>', `
  vec2 w = vG + off, q = vec2(w.x, -w.y);
  vec2 a1 = q / 1.3, a2 = rot(q, 0.65) / 1.75 + 0.37, b1 = q / 2.0, b2 = rot(q, -0.8) / 2.6 + 0.21;
  // macchie: larghe (~2,4 m), medie (~1 m), piccole (~25 cm)
  vec2 z1 = texture2D(nz, w / 19.0).rg, z2 = texture2D(nz, w.yx / 7.3 + 0.4).rg, z3 = texture2D(nz, w / 2.1 + 0.7).rg;
  float t = smoothstep(0.42, 0.58, z2.g), moss = smoothstep(0.34, 0.5, z1.r + 0.2 * (z3.r - 0.5));
  vec3 ca = mix(texture2D(mA, a1).rgb, texture2D(mA, a2).rgb, t) * tA, cb = mix(texture2D(mB, b1).rgb, texture2D(mB, b2).rgb, t) * tB;
  // toni che cambiano su qualche metro, come nella foto
  diffuseColor.rgb = mix(cb, ca, moss) * (0.72 + 0.6 * z2.r);
  float dm = length(vG - mid);
  diffuseColor.a = 1.0 - smoothstep(0.36, 0.64, smoothstep(13.0, 35.0, dm) + 1.0 * (z2.r - 0.5));
  if (diffuseColor.a < 0.004) discard;`)
        .replace('#include <normal_fragment_maps>', `
  vec3 nn = mix(texture2D(nB, b1).xyz, texture2D(nA, a1).xyz, moss) * 2.0 - 1.0;
  if (t > 0.0) { vec3 n2 = mix(texture2D(nB, b2).xyz, texture2D(nA, a2).xyz, moss) * 2.0 - 1.0; n2.xy = rot(n2.xy, mix(0.8, -0.65, moss)); nn = mix(nn, n2, t); }
  nn = normalize(nn * vec3(1.3, 1.3, 1.0));
  normal = normalize(mat3(viewMatrix) * vec3(nn.x, nn.z, -nn.y));`);
    };
    const g = this.floor = new THREE.Mesh(new THREE.CircleGeometry(38, 48).rotateX(-Math.PI / 2), m);
    g.position.y = -0.003; g.renderOrder = -1;
    this.root.add(g);
  }
  // ombra di contatto ai piedi di piante e ceppi
  blob() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    r.addColorStop(0, 'rgba(8,9,5,0.85)'); r.addColorStop(0.32, 'rgba(8,9,5,0.62)'); r.addColorStop(0.6, 'rgba(8,9,5,0.22)'); r.addColorStop(1, 'rgba(8,9,5,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.blobMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
    this.blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    return t;
  }
  shadowAt(r) { const m = new THREE.Mesh(this.blobGeo, this.blobMat); m.scale.setScalar(r); m.position.y = 0.001; m.renderOrder = 0; return m; }
  // ---------------------------------------------------------------- materiali delle piante attorno
  bark(k) {
    if (this.barkMats[k]) return this.barkMats[k];
    const s = this.o.bark(k), m = new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, aoMap: s.aoMap, roughness: 1, vertexColors: true });
    m.normalScale.copy(s.normalScale); m.color.copy(s.color);
    return (this.barkMats[k] = m);
  }
  leaf(k) {
    if (this.leafMats[k]) return this.leafMats[k];
    const m = new THREE.MeshPhysicalMaterial({ map: sprayTexture(k), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1, specularIntensity: 0 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
  transformedNormal = normalize(normalMatrix * normalize(vec3(normalize(instanceMatrix[3].xy + 1e-4) * 0.75, 0.65) + 0.35 * normalize((instanceMatrix * vec4(objectNormal, 0.0)).xyz)));`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    return (this.leafMats[k] = m);
  }
  wood(k) { return this.woodMats[k] || (this.woodMats[k] = new THREE.MeshPhysicalMaterial({ color: branchColor(k), roughness: 1, specularIntensity: 0.3 })); }
  // piede del fusto che si allarga nelle radici, negli ultimi 22 cm (sotto la quota più bassa a cui si taglia): 4-6
  // contrafforti larghi, più scuri e muschiosi verso terra
  // live: materiale della pianta che si taglia (la stessa corteccia, con muschio e licheni, senza salti di colore)
  flare(k, r, live) {
    const N = 48, M = 8, pos = [], uv = [], col = [], lz = [], ix = [], R = this.rand, { rep, tileV } = this.o, n = 4 + Math.floor(R() * 3), ph = R() * 6.283, lob = Array.from({ length: n }, (_, i) => [ph + 6.283 * i / n + (R() - 0.5) * 0.7, 0.5 + R(), 0.22 + 0.16 * R()]);
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const h = 0.24 * (1 - j / M) - 0.02, a = 6.283185 * (i % N) / N, f = Math.max(0, 1 - h / 0.21) ** 2.2;
      let b = 0.25; for (const [p, w, s] of lob) { const d = Math.atan2(Math.sin(a - p), Math.cos(a - p)); b += w * Math.exp(-d * d / (2 * s * s)); }
      const q = (r - 0.0045) * (1 + 0.42 * f * b) + 0.02 * f, m = Math.min(1, f * (0.6 + 0.6 * Math.sin(a * 3 + ph) ** 2));
      pos.push(q * Math.cos(a), q * Math.sin(a), h); uv.push(i / N * rep(k, r), (h + 5) / tileV(k)); lz.push(h);
      col.push((1 - 0.5 * f) * (1 - 0.35 * m), (1 - 0.5 * f) * (1 - 0.1 * m), (1 - 0.5 * f) * (1 - 0.55 * m));
      if (j && i < N) { const c = j * (N + 1) + i, z = c - N - 1; ix.push(z, c, z + 1, c, c + 1, z + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (live) g.setAttribute('lz', new THREE.Float32BufferAttribute(lz, 1));
    g.setIndex(ix); g.computeVertexNormals();
    return new THREE.Mesh(g, live || this.bark(k));
  }
  // ---------------------------------------------------------------- una pianta in piedi (non quella che si taglia)
  build(t) {
    const { rep, tileV, relief, look } = this.o, k = t.kind, r = t.d / 200, H = heightOf(t.d), o = { kind: k, r, H, c0: SHAPE[k].c0 * H };
    const G = new THREE.Group(), inner = new THREE.Group(), shift = (h) => { const s = sweep(h); return [t.lean[0] * s, t.lean[1] * s]; };
    inner.rotation.x = -Math.PI / 2;
    G.position.set(t.x, 0, t.z);
    // fusto: anelli fitti in basso, dove la curva di quelle che pendono è più stretta
    const N = 20, hs = [0, 0.8, 1.6]; for (let h = 2.1; h < 5; h += 0.5) hs.push(h); for (let h = 5; h < H; h += 0.9) hs.push(h); hs.push(H);
    const pos = [], uv = [], col = [], ix = [], R = rep(k, r), up = look(k).up, u0 = up ? up[3] * H : 99, ph = this.rand() * 6.283, tone = 0.88 + 0.24 * this.rand();
    hs.forEach((h, j) => {
      const s = shift(h), rr = trunkAt(o, h) - 0.25 * relief(k), f = Math.max(0, Math.min(1, (h - u0) / 4)), dark = h < 0.8 ? 0.62 + 0.38 * h / 0.8 : 1;
      for (let i = 0; i <= N; i++) {
        const a = 6.283185 * i / N, q = rr * (1 + 0.012 * Math.cos(2 * a + ph)), n = tone * dark * (0.94 + 0.1 * Math.sin(h * 1.7 + a + ph));
        pos.push(q * Math.cos(a) + s[0], q * Math.sin(a) + s[1], h); uv.push(i / N * R, (h + 5) / tileV(k));
        for (let c = 0; c < 3; c++) col.push(n * (up ? 1 + (up[c] - 1) * f : 1));
        if (j && i < N) { const b = j * (N + 1) + i, z = b - N - 1; ix.push(z, z + 1, b, b, z + 1, b + 1); }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(ix); g.computeVertexNormals();
    // la cucitura fra il primo e l'ultimo lato
    const nr = g.attributes.normal;
    for (let j = 0; j < hs.length; j++) { const a = j * (N + 1), b = a + N, v = new THREE.Vector3(nr.getX(a) + nr.getX(b), nr.getY(a) + nr.getY(b), nr.getZ(a) + nr.getZ(b)).normalize(); nr.setXYZ(a, v.x, v.y, v.z); nr.setXYZ(b, v.x, v.y, v.z); }
    const P = treeParts(o, t.seed), broad = isBroad(k), ev = broad ? 3 : 4;
    inner.add(new THREE.Mesh(g, this.bark(k)), this.flare(k, r), stubMesh(P, this.stubMat, shift), branchMesh(P, this.wood(k), shift, true), cardMesh(P, this.leaf(k), shift, ev, Math.sqrt(ev) * 0.92));
    G.add(inner, this.shadowAt(r * 2 + 0.75));
    t.g = G; t.r = r; t.H = H;
    this.g.add(G);
  }
  drop(t) {
    for (const g of [t.g, t.relic]) if (g) { this.g.remove(g); g.traverse((o) => { if (o.geometry && o.geometry !== this.blobGeo) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
    if (t.relic && t.relic.userData.free) t.relic.userData.free();
    t.g = t.relic = null;
  }
  // ---------------------------------------------------------------- un bosco nuovo
  // first: specie, diametro e pendenza della pianta da cui si parte; kinds: specie presenti (3-4, per non scaricare troppo)
  create(first, kinds) {
    for (const t of this.trees) this.drop(t);
    for (const b of this.bits) this.g.remove(b.o); this.bits = [];
    const R = this.rand, D = [20, 25, 30, 30, 35, 35, 40, 45, 50], out = [{ x: 0, z: 0, ...first }];
    this.kinds = kinds;
    for (let i = 0; out.length < COUNT && i < 4000; i++) {
      const a = R() * 6.283, l = RADIUS * Math.sqrt(R()), x = Math.cos(a) * l, z = Math.sin(a) * l;
      if (out.every((t) => Math.hypot(t.x - x, t.z - z) > GAP)) out.push({ x, z, ...this.pick(kinds, D) });
    }
    out.forEach((t) => { t.state = 'su'; t.seed = 1 + Math.floor(R() * 1e6); t.g = t.relic = null; });
    this.trees = out;
    this.scatter();
  }
  // pendenze: metà quasi dritte (fino a 1,5°), una su tre fra 2° e 6°, le altre fra 8° e 16°, in una direzione qualsiasi
  pick(kinds, D) {
    const R = this.rand, u = R(), g = u < 0.5 ? 1.5 * R() : u < 0.84 ? 2 + 4 * R() : 8 + 8 * R(), a = R() * 6.283, l = g * Math.PI / 180;
    return { kind: kinds[Math.floor(R() * kinds.length)], d: D[Math.floor(R() * D.length)], lean: [Math.cos(a) * l, Math.sin(a) * l] };
  }
  // piante delle specie già scaricate
  fill(ready) { for (const t of this.trees) if (t.state === 'su' && t !== this.active && !t.g && ready(t.kind)) this.build(t); }
  go(t) {
    if (this.active && this.active !== t && this.active.relic) this.active.relic.visible = true;
    this.active = t;
    if (t.g) { this.g.remove(t.g); this.drop(t); }
    this.g.position.set(-t.x, 0, -t.z);
    this.off.value.set(t.x, t.z);
  }
  // resti della pianta abbattuta: restano dove sono caduti
  leave(root) { const t = this.active; root.position.set(t.x, 0, t.z); root.add(this.shadowAt(t.d / 100 + 0.75)); t.relic = root; t.state = 'giu'; this.g.add(root); }
  // ramo spezzato: cade girando, frenato dall'aria, e resta a terra (al massimo 70, poi si riusano i più vecchi)
  litter(x, y, z, k, L) {
    const R = this.rand, old = this.bits.length >= 70 ? this.bits.shift() : null;
    if (old) this.g.remove(old.o);
    const o = new THREE.Group(), l = Math.min(L, 2.2);
    this.brGeo = this.brGeo || new THREE.CylinderGeometry(0.3, 1, 1, 4, 1).rotateZ(-Math.PI / 2);
    this.lfGeo = this.lfGeo || new THREE.PlaneGeometry(0.75, 1).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2);
    const b = new THREE.Mesh(this.brGeo, this.wood(k)); b.scale.set(l, 0.012, 0.012); o.add(b);
    for (const s of [-1, 1]) { const c = new THREE.Mesh(this.lfGeo, this.flat(k)); c.scale.set(l * 0.75, 1, l * 0.75); c.position.set(l * 0.12, 0.02, 0); c.rotation.x = s * 0.35; o.add(c); }
    o.position.set(x, y, z); o.rotation.set(R() * 6, R() * 6, R() * 6);
    this.g.add(o);
    this.bits.push({ o, v: [(R() - 0.5) * 1.5, 0, (R() - 0.5) * 1.5], w: [(R() - 0.5) * 6, (R() - 0.5) * 4, (R() - 0.5) * 6], on: true, y0: 0.03 + 0.05 * R(), a: R() * 6.283 });
  }
  flat(k) { this.flatMats = this.flatMats || []; return this.flatMats[k] || (this.flatMats[k] = new THREE.MeshPhysicalMaterial({ map: sprayTexture(k), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1, specularIntensity: 0, color: 0xb0b0a8 })); }
  tick(dt) {
    for (const b of this.bits) {
      if (!b.on) continue;
      // velocità limite di un rametto con le foglie: ~4 m/s
      const v = Math.hypot(...b.v), k = 9.81 / 16 * v;
      b.v[1] -= 9.81 * dt; for (let i = 0; i < 3; i++) b.v[i] -= Math.min(1 / dt, k) * b.v[i] * dt;
      const p = b.o.position, r = b.o.rotation;
      p.x += b.v[0] * dt; p.y += b.v[1] * dt; p.z += b.v[2] * dt; r.x += b.w[0] * dt; r.y += b.w[1] * dt; r.z += b.w[2] * dt;
      if (p.y < b.y0) { p.y = b.y0; r.set(0, b.a, (b.y0 - 0.05) * 0.6); b.on = false; }
    }
  }
  // zolla delle radici di una pianta sradicata: disco di terra largo ~5 volte il fusto per parte, che si alza con lui.
  // Sopra resta il terreno del bosco, sotto terra smossa e radici spezzate
  plate(t) {
    const R = this.rand, r = t.d / 200, R0 = 0.5 + 4.2 * r, N = 64, M = 14, H = 0.22 + 1.0 * r, inner = t.g.children[0], f = Array.from({ length: 9 }, () => [2 + Math.floor(R() * 9), R() * 6.283, 0.3 + R()]);
    const lump = (a, u) => f.reduce((q, [n, p, k], i) => q + k * Math.sin(n * a + p + (i % 3) * 7 * u) / (n + 2), 0);
    const make = (under) => {
      const pos = [], uv = [], ix = [];
      for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
        const u = j / M, a = 6.283185 * i / N, b = 6.283185 * (i % N) / N, rim = R0 * (1 + 0.16 * lump(b, 0)), q = rim * u;
        const z = under ? -H * Math.sqrt(Math.max(0, 1 - u ** 3)) * (1 + 0.55 * lump(b, u) * u) - 0.05 * Math.sin(b * 23 + u * 31) * Math.min(1, 4 * u) * (1 - u) - 0.01 : 0.012 + 0.03 * lump(b, u) * u;
        pos.push(q * Math.cos(a), q * Math.sin(a), z); uv.push(q * Math.cos(a) / 0.9, q * Math.sin(a) / 0.9);
        if (j && i < N) { const c = j * (N + 1) + i, d = c - N - 1; under ? ix.push(d, d + 1, c, c, d + 1, c + 1) : ix.push(d, c, d + 1, c, c + 1, d + 1); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
      return g;
    };
    const U = this.gU, mat = (m, n, c) => new THREE.MeshPhysicalMaterial({ map: U[m].value, normalMap: U[n].value, normalScale: new THREE.Vector2(1.6, 1.6), color: c, roughness: 1, specularIntensity: 0.15, side: THREE.DoubleSide });
    this.dirt = this.dirt || [mat('mA', 'nA', new THREE.Color(0.62, 0.74, 0.42)), mat('mB', 'nB', new THREE.Color(0.23, 0.15, 0.1))];
    inner.add(new THREE.Mesh(make(false), this.dirt[0]), new THREE.Mesh(make(true), this.dirt[1]));
    // radici: escono dal bordo e da sotto, grosse vicino al fusto, spezzate
    const n = 70, g = this.rootGeo = this.rootGeo || (() => { const q = new THREE.CylinderGeometry(0.25, 1, 1, 6, 6).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i); a.setY(i, a.getY(i) + 2.6 * Math.sin(x * 4)); a.setZ(i, a.getZ(i) + 2 * Math.sin(x * 6 + 1)); } q.computeVertexNormals(); return q; })();
    const I = new THREE.InstancedMesh(g, this.rootMat = this.rootMat || new THREE.MeshPhysicalMaterial({ color: 0x5a3f2a, roughness: 1, specularIntensity: 0.2 }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, u = 0.35 + 0.62 * Math.sqrt(R()), w = 0.004 + 0.022 * R() ** 3 * (r / 0.15), z = -H * Math.sqrt(1 - u ** 3) * (0.35 + 0.7 * R());
      m.compose(new THREE.Vector3(R0 * u * Math.cos(a), R0 * u * Math.sin(a), z), q.setFromEuler(e.set(R() * 6, 0.1 + 0.9 * R() * (1.2 - u), a + (R() - 0.5) * 0.9, 'ZYX')), new THREE.Vector3(0.2 + 0.55 * R() + 10 * w, w, w));
      I.setMatrixAt(i, m); I.setColorAt(i, c.setScalar(0.6 + 0.8 * R()));
    }
    inner.add(I);
    t.g.children[1].visible = false;
  }
  // felci a gruppi e rametti secchi, lontani dai fusti per non intralciare
  scatter() {
    const R = this.rand, P = this.plants, m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    P.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); P.clear();
    const free = (x, z, d) => this.trees.every((t) => Math.hypot(t.x - x, t.z - z) > d);
    if (this.fern) {
      const at = [];
      for (let i = 0; i < 400 && at.length < (this.o.mobile ? 26 : 40); i++) {
        const a = R() * 6.283, l = 3 + 13 * R(), x = Math.cos(a) * l, z = Math.sin(a) * l;
        for (let j = 0, n = 1 + Math.floor(R() * 4); j < n; j++) { const X = x + (R() - 0.5) * 1.6, Z = z + (R() - 0.5) * 1.6; if (free(X, Z, 1.7)) at.push([X, Z]); }
      }
      this.fern.geo.forEach((g, gi) => {
        const L = at.filter((_, i) => i % this.fern.geo.length === gi), I = new THREE.InstancedMesh(g, this.fern.mat, L.length);
        L.forEach(([x, z], i) => { m.compose(p.set(x, -0.01, z), q.setFromEuler(e.set((R() - 0.5) * 0.2, R() * 6.283, (R() - 0.5) * 0.2)), s.setScalar(1 + 0.9 * R())); I.setMatrixAt(i, m); I.setColorAt(i, c.setScalar(0.75 + 0.45 * R())); });
        P.add(I);
      });
    }
    const tg = new THREE.CylinderGeometry(0.45, 1, 1, 5, 5).rotateZ(Math.PI / 2), a = tg.attributes.position;
    for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) + 9 * Math.sin((a.getX(i) + 0.5) * 2.6)); // appena curvi
    tg.computeVertexNormals();
    const n = this.o.mobile ? 90 : 140, T = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0x6d5a45, roughness: 1 }), n);
    for (let i = 0; i < n; i++) {
      const an = R() * 6.283, l = 14 * Math.sqrt(R()), r = 0.003 + 0.007 * R() * R();
      m.compose(p.set(Math.cos(an) * l, r * 0.6, Math.sin(an) * l), q.setFromEuler(e.set(0, R() * 6.283, (R() - 0.5) * 0.03)), s.set(0.25 + 0.9 * R(), r, r)); T.setMatrixAt(i, m); T.setColorAt(i, c.setScalar(0.5 + 0.8 * R()));
    }
    P.add(T);
  }
  // pianta toccata sullo schermo: il fusto più vicino al raggio (fino a 40 cm fuori dal bordo, per il dito)
  hit(ray) {
    let best = null, bd = 1e9;
    for (const t of this.trees) {
      if (t.state !== 'su' || t === this.active) continue;
      const x = t.x + this.g.position.x - ray.origin.x, z = t.z + this.g.position.z - ray.origin.z, l = ray.direction.x ** 2 + ray.direction.z ** 2, k = (x * ray.direction.x + z * ray.direction.z) / l;
      if (k < 0.5) continue;
      const h = ray.origin.y + ray.direction.y * k, d = Math.hypot(x - ray.direction.x * k, z - ray.direction.z * k);
      if (h > -0.3 && h < 14 && d < t.d / 200 + 0.1 + 0.03 * k && k < bd) { bd = k; best = t; }
    }
    return best;
  }
  // un fusto che si mette fra la telecamera e il taglio si nasconde
  unblock(c, l) {
    const dx = l.x - c.x, dz = l.z - c.z, L2 = dx * dx + dz * dz || 1;
    for (const t of this.trees) {
      if (t.relic) { const n = Math.hypot(t.x + this.g.position.x - c.x, t.z + this.g.position.z - c.z) < 12; for (const m of t.relic.userData.near) m.visible = n; }
      if (!t.g) continue;
      const x = t.x + this.g.position.x - c.x, z = t.z + this.g.position.z - c.z, k = Math.max(0, Math.min(1, (x * dx + z * dz) / L2));
      t.g.visible = Math.hypot(x - dx * k, z - dz * k) > t.d / 200 + 0.3;
    }
  }
}
export async function loadFern(tex) {
  const j = await (await fetch('model/felce.json')).json(), b = (s) => { const u = atob(s), a = new Uint8Array(u.length); for (let i = 0; i < a.length; i++) a[i] = u.charCodeAt(i); return a.buffer; };
  const t = tex('tex/felce.webp', true, false); t.flipY = false;
  const mat = new THREE.MeshPhysicalMaterial({ map: t, color: new THREE.Color(2.6, 2.3, 1.5), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9, specularIntensity: 0.2 });
  // foglia sottile: la luce passa, il rovescio non è nero
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  return { mat, geo: j.map((o) => {
    const g = new THREE.BufferGeometry(), P = Float32Array.from(new Int16Array(b(o.p)), (v) => v / 20000);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int8Array(b(o.n)), (v) => v / 127), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(new Uint16Array(b(o.u)), (v) => v / 65535), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b(o.i)), 1));
    return g;
  }) };
}
