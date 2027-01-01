// Taglio 3D — il bosco attorno alla pianta che si taglia: terreno vero, piante in piedi, felci, rametti, resti di quelle
// abbattute. La fisica del taglio lavora sempre con la pianta scelta nell'origine del mondo: quando ci si sposta, è il
// bosco (gruppo g) a spostarsi. Le piante attorno hanno le stesse forme e gli stessi materiali di quella vera, con meno
// dettaglio (fusto a 20 lati, una carta di foglie ogni 3-4 ma più grande).
import * as THREE from 'three';
import { sweep } from './fall.js';
import { TURN, SKY_GLSL, rumori, luceFoglie } from './luce.js';
import { forma, dado } from './carattere.js';
import { Sottobosco, erbaMat } from './sottobosco.js';
import { Lettiera, rametto } from './lettiera.js';
import { Solco } from './solco.js';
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
  const [fb, vn] = rumori(); // blu: quattro ottave già sommate; alfa: numeri a caso (vedi luce.js)
  for (let i = 0; i < S * S; i++) { d[4 * i] = 255 * f[0][i]; d[4 * i + 1] = 255 * f[1][i]; d[4 * i + 2] = fb[i]; d[4 * i + 3] = vn[i]; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
let nzT = null;
export const noiseMap = () => nzT || (nzT = noiseTexture());
// Corteccia, in comune fra la pianta che si taglia e quelle attorno. P: punto del fusto in metri (z verso l'alto). BPS: lo stesso, spostato
// di un tanto diverso per ogni tronco.
// - la foto si alterna a chiazze con sé stessa spostata: non si vede più il motivo che si ripete;
// - grana di pochi mm, per quando si guarda da vicino e i punti della foto diventano grandi;
// - muschio dal lato in ombra, più fitto verso terra (come sui tronchi della foto a 360°).
// nzc legge il disturbo lungo x e lungo y e fa la media: continuo tutto attorno al fusto, senza cucitura
export const BARK_GLSL = `
uniform sampler2D nz;
float nzc(vec3 p, float k) { return 0.5 * (texture2D(nz, vec2(p.x * k, p.z * k * 0.7)).r + texture2D(nz, vec2(p.y * k + 0.37, p.z * k * 0.7 + 0.2)).g); }
const vec2 BSH = vec2(0.37, 0.53);
vec2 bGx, bGy, bUV; float bFine;
vec3 barkGrain(vec3 c, vec3 P, vec2 uvm) {
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  // fessure più scure e creste più chiare: in un bosco la luce arriva poco in fondo alle fessure
  c *= mix(0.62, 1.16, smoothstep(0.015, 0.16, l));
  return c * (0.62 + 0.5 * bFine + 0.26 * texture2D(nz, uvm * vec2(17.0, 11.0)).g);
}
// quantità di muschio (0-1): lato in ombra sh (direzione), altezza h da terra
float barkMoss(vec3 P, vec2 sh, float h) {
  float side = dot(normalize(P.xy + 1e-5), sh), low = 1.0 - smoothstep(0.3, 4.5, h);
  float k = smoothstep(-0.25, 0.95, side) * (0.25 + 0.75 * low) + 0.55 * (1.0 - smoothstep(0.0, 0.5, h));
  return clamp(k, 0.0, 1.0);
}
// colore con il muschio: a cuscinetti, prima nelle fessure; w torna la copertura
vec3 mossOn(vec3 c, vec3 P, vec2 uvm, float amt, out float w) {
  float a = bFine, b = texture2D(nz, uvm * vec2(11.0, 9.0)).g, l = dot(c, vec3(0.3, 0.55, 0.15));
  w = smoothstep(0.5, 0.78, amt * 0.62 + 0.9 * (nzc(P.yxz + 0.3, 3.1) - 0.5) + 0.7 * (a - 0.5) + 0.45 * (b - 0.5) + 0.16 * (1.0 - smoothstep(0.02, 0.14, l)));
  vec3 m = mix(vec3(0.05, 0.062, 0.016), vec3(0.15, 0.165, 0.04), smoothstep(0.3, 0.7, b)) * (0.7 + 0.6 * a);
  w *= 0.9;
  return mix(c, m, w);
}`;
export const barkMap = `
  bFine = texture2D(nz, BUV * vec2(5.3, 2.9)).r; bGx = dFdx(vMapUv); bGy = dFdy(vMapUv);
  // confine frastagliato fra le due letture, così ne basta una per punto
  bUV = vMapUv + BSH * step(0.5, nzc(BPS, 0.8) + 0.35 * (bFine - 0.5));
  diffuseColor *= textureGrad(map, bUV, bGx, bGy);
  diffuseColor.rgb = barkGrain(diffuseColor.rgb, BP, BUV);`;
export const barkNormal = () => THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'textureGrad(normalMap, bUV, bGx, bGy)');
// lato in ombra della pianta: nord, uguale per tutto il bosco (la foto a 360° ha il muschio soprattutto da una parte)
export const NORTH = [-0.5, 0.866];
export const COUNT = 10, RADIUS = 9.5, GAP = 4;
export class Bosco {
  // o: tex(url, srgb), image, mobile, bark(k) -> materiale della corteccia (foto), look(k), rep(k, r), tileV(k), relief(k), rand,
  // car(k, r, seme) -> carattere della pianta, vicina(t, quota) -> corteccia completa per la pianta più vicina (vedi near)
  constructor(o) {
    this.o = o; this.rand = o.rand;
    this.root = new THREE.Group(); // tutto quello che c'è solo con la pianta in piedi
    this.g = new THREE.Group();    // piante, ceppi, felci: si sposta con la pianta scelta
    this.root.add(this.g);
    this.off = { value: new THREE.Vector2() }; this.turn = { value: new THREE.Vector2(1, 0) };
    this.mid = { value: new THREE.Vector2() };
    this.trees = []; this.active = null;
    this.barkMats = []; this.leafMats = []; this.woodMats = [];
    this.stubMat = new THREE.MeshStandardMaterial({ color: 0x8a7862, roughness: 0.95 });
    this.ground();
    this.blobTex = this.blob(); this.sotto = new Sottobosco({ mobile: o.mobile, rand: o.rand, blobGeo: this.blobGeo, blobMat: this.blobMat }); this.g.add(this.sotto.g);
    this.lett = new Lettiera({ tex: o.tex, mobile: o.mobile }); this.g.add(this.lett.g); this.solco = new Solco({ tex: o.tex, spazza: (...a) => this.spazza(...a) }, this.lett); this.g.add(this.solco.g);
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
      nz: { value: noiseMap() }, off: this.off, turn: this.turn, mid: this.mid, tA: { value: new THREE.Color(0.62, 0.74, 0.42) }, tB: { value: new THREE.Color(0.42, 0.36, 0.27) }
    };
    // terra, aghi e muschio sono opachi: luce del cielo in armoniche sferiche (vedi luce.js) invece del calcolo completo, che da
    // solo pesava un quarto dell'immagine
    const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, TURN);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = (modelMatrix * vec4(position, 1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D mA, nA, mB, nB, nz; uniform vec2 off, turn, mid; uniform vec3 tA, tB; varying vec2 vG;
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }${SKY_GLSL}`)
        .replace('#include <map_fragment>', `
  vec2 w = vG + off; w = vec2(turn.x * w.x - turn.y * w.y, turn.y * w.x + turn.x * w.y); vec2 q = vec2(w.x, -w.y);
  vec2 a1 = q / 1.3, a2 = rot(q, 0.65) / 1.75 + 0.37, b1 = q / 2.0, b2 = rot(q, -0.8) / 2.6 + 0.21;
  // macchie: larghe (~2,4 m), medie (~1 m), piccole (~25 cm)
  vec2 z1 = texture2D(nz, w / 19.0).rg, z2 = texture2D(nz, w.yx / 7.3 + 0.4).rg, z3 = texture2D(nz, w / 2.1 + 0.7).rg;
  // Le due copie di ogni foto si incastrano seguendo il disegno (i ciuffi chiari stanno sopra quelli scuri) invece di sfumare una sull'altra, che le fa sembrare fuori fuoco;
  // lo stesso fra muschio e aghi. Il buio fra un ciuffo e l'altro viene dalla luce della foto stessa
  vec3 A1 = texture2D(mA, a1).rgb, A2 = texture2D(mA, a2).rgb, B1 = texture2D(mB, b1).rgb, B2 = texture2D(mB, b2).rgb; const vec3 LU = vec3(0.3, 0.6, 0.1);
  float lA1 = sqrt(dot(A1, LU)), lA2 = sqrt(dot(A2, LU)), lB1 = sqrt(dot(B1, LU)), lB2 = sqrt(dot(B2, LU)), tz = (z2.g - 0.5) * 1.1, tm = smoothstep(-0.05, 0.05, tz + lA2 - lA1), tg = smoothstep(-0.05, 0.05, tz + lB2 - lB1);
  float lA = mix(lA1, lA2, tm), lB = mix(lB1, lB2, tg), moss = smoothstep(-0.07, 0.07, (z1.r + 0.2 * (z3.r - 0.5) - 0.42) * 1.5 + (lA - 0.27) - (lB - 0.33) * 0.8), t = mix(tg, tm, moss), cav = mix(smoothstep(0.17, 0.43, lB), smoothstep(0.12, 0.38, lA), moss);
  vec3 ca = mix(A1, A2, tm) * tA, cb = mix(B1, B2, tg) * tB;
  // toni che cambiano su qualche metro, come nella foto
  diffuseColor.rgb = mix(cb, ca, moss) * (0.72 + 0.6 * z2.r) * (0.62 + 0.66 * cav);
  float dm = length(vG - mid);
  diffuseColor.a = 1.0 - smoothstep(0.36, 0.64, smoothstep(13.0, 35.0, dm) + 1.0 * (z2.r - 0.5));
  if (diffuseColor.a < 0.004) discard;
  vec3 nn = mix(texture2D(nB, b1).xyz, texture2D(nA, a1).xyz, moss) * 2.0 - 1.0;
  if (t > 0.0) { vec3 n2 = mix(texture2D(nB, b2).xyz, texture2D(nA, a2).xyz, moss) * 2.0 - 1.0; n2.xy = rot(n2.xy, mix(0.8, -0.65, moss)); nn = mix(nn, n2, t); }
  nn = normalize(nn * vec3(1.9, 1.9, 1.0));
  { vec2 h = vec2(nn.x, -nn.y); h = vec2(turn.x * h.x + turn.y * h.y, -turn.y * h.x + turn.x * h.y); vec3 L = skyD(vec3(h.x, nn.z, h.y)); float gz = 1.0 - clamp(cameraPosition.y / length(cameraPosition - vec3(vG.x, 0.0, vG.y)), 0.0, 1.0); diffuseColor.rgb = (diffuseColor.rgb * 1.035 + 0.0045 + 0.012 * gz * gz * gz * gz) * L; }`);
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
    const s = this.o.bark(k), m = new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: 1, vertexColors: true });
    m.normalScale.copy(s.normalScale).multiplyScalar(1.2); m.color.copy(s.color);
    const tv = this.o.tileV(k), U = { nz: { value: noiseMap() }, tv: { value: tv } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 ax; attribute vec4 car; varying vec3 vP; varying vec4 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = ax; vC = car;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec4 vC; uniform float tv;' + BARK_GLSL)
        .replace('#include <map_fragment>', `
  vec3 BP = vP, BPS = vP + vC.w * vec3(7.3, 5.1, 9.7); vec2 BUV = vMapUv * tv;` + barkMap + `
  float n1 = nzc(BPS, 1.9), n3 = texture2D(nz, BUV * vec2(7.0, 6.0)).r;
  diffuseColor.rgb *= mix(vec3(0.78, 0.8, 0.83), vec3(1.2, 1.13, 1.04), smoothstep(0.3, 0.7, n1));
  float mk = barkMoss(BP, vec2(cos(vC.y), sin(vC.y)), BP.z) * 1.9 * max(vC.x, 0.0), ms;
  diffuseColor.rgb = mossOn(diffuseColor.rgb, BP, BUV, mk, ms);
  float li = vC.z * smoothstep(0.56, 0.62, nzc(BPS + 1.7, 6.0)) * smoothstep(0.4, 0.6, n3);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.35, 0.26), li * 0.8);`)
        .replace('#include <normal_fragment_maps>', barkNormal()).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectSpecular *= 0.3;');
    };
    return (this.barkMats[k] = m);
  }
  leaf(k) {
    if (this.leafMats[k]) return this.leafMats[k];
    const m = new THREE.MeshBasicMaterial({ map: sprayTexture(k), alphaTest: 0.42, side: THREE.DoubleSide }); m.onBeforeCompile = luceFoglie; m.customProgramCacheKey = () => 'foglie';
    return (this.leafMats[k] = m);
  }
  wood(k) { return this.woodMats[k] || (this.woodMats[k] = new THREE.MeshPhysicalMaterial({ color: branchColor(k), roughness: 1, specularIntensity: 0.3 })); }
  // piede del fusto che si allarga nelle radici, negli ultimi 22 cm (sotto la quota più bassa a cui si taglia): 4-6
  // contrafforti larghi, più scuri e muschiosi verso terra
  // live: materiale della pianta che si taglia (la stessa corteccia, con muschio e licheni, senza salti di colore)
  // In cima coincide con il fusto (stessa foto, stesso rilievo); più giù la foto segue la superficie, così non si stira
  // live: {mat, r(a, h) raggio, p(a, h) placche, m(a, h) muschio, u(a, h), v(h)}; C: carattere della pianta vicina
  flare(k, r, live, tone = 1, few, C) {
    const N = live ? 128 : few ? 40 : 96, M = live ? 30 : few ? 9 : 22, T = 0.21, pos = [], uv = [], col = [], lz = [], ax = [], ix = [], R = C ? dado(7 * C.seme + 3) : this.rand, { rep, tileV, disp, relief } = this.o, n = 5 + Math.floor(R() * 4), ph = R() * 6.283;
    const lob = Array.from({ length: n }, (_, i) => [ph + 6.283 * i / n + (R() - 0.5) * 0.9, 0.25 + 0.5 * R(), 0.24 + 0.22 * R()]), rl = relief(k), rp = rep(k, r), tv = tileV(k), arc = new Float32Array(N + 1), old = new Float32Array(N + 1), t0 = C ? C.tinta : [1, 1, 1];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const h = T + 0.02 - (T + 0.04) * j / M, a = 6.283185 * (i % N) / N, f = Math.max(0, 1 - h / T);
      let b = 0.3, c = 0; for (const [p, w, s] of lob) { const d = Math.atan2(Math.sin(a - p), Math.cos(a - p)), e = w * Math.exp(-d * d / (2 * s * s)); b += e; c += e * e; }
      const g0 = r * (0.3 * f ** 1.7 * b + 0.22 * f ** 4 * c), q0 = (live ? live.r(a, h) : C ? r * forma(C, a, h) : r) + g0, dl = j ? Math.hypot(q0 - old[i], (T + 0.04) / M) : 0;
      arc[i] += dl; old[i] = q0;
      const zf = T + 0.02 - arc[i], u = live ? live.u(6.283185 * i / N, zf) : i / N * rp + (C ? C.u0 + C.tw * zf : 0), v = live ? live.v(zf) : (zf + 5) / tv + (C ? C.v0 : 0), q = q0 + (live ? live.p(a, zf) * (1 + f) + live.m(a, zf) : rl * (disp(k, u, v) - 0.75) * (1 + f)) - 0.0012 * (1 - Math.min(1, 6 * f)) - (live ? 0 : 0.25 * rl * (1 - f));
      pos.push(q * Math.cos(a), q * Math.sin(a), h); uv.push(u, v); lz.push(h); ax.push(r * Math.cos(a), r * Math.sin(a), h);
      const w = tone * (0.62 + 0.38 * h / 0.8) * 0.96 * (1 - 0.3 * f); col.push(w * t0[0], w * t0[1], w * t0[2]);
      if (j && i < N) { const c2 = j * (N + 1) + i, z = c2 - N - 1; ix.push(z, c2, z + 1, c2, c2 + 1, z + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute(live ? 'lz' : 'ax', live ? new THREE.Float32BufferAttribute(lz, 1) : new THREE.Float32BufferAttribute(ax, 3)); if (!live) this.mark(g, C);
    g.setIndex(ix); g.computeVertexNormals(); this.seam(g, N, M + 1);
    return new THREE.Mesh(g, live ? live.mat : this.bark(k));
  }
  // carattere di una pianta (muschio, lato in ombra, licheni, seme), uguale in tutti i suoi punti
  mark(g, C) { const n = g.attributes.position.count, a = new Float32Array(4 * n), c = C ? [C.muschio[0], C.lato, Math.max(C.licheni[0], C.licheni[1]), C.sem[3]] : [0.12, 1.9, 0.3, 0.5]; for (let i = 0; i < n; i++) a.set(c, 4 * i); g.setAttribute('car', new THREE.BufferAttribute(a, 4)); }
  // la cucitura fra il primo e l'ultimo lato: stesse normali
  seam(g, N, rows) {
    const nr = g.attributes.normal, v = new THREE.Vector3();
    for (let j = 0; j < rows; j++) { const a = j * (N + 1), b = a + N; v.set(nr.getX(a) + nr.getX(b), nr.getY(a) + nr.getY(b), nr.getZ(a) + nr.getZ(b)).normalize(); nr.setXYZ(a, v.x, v.y, v.z); nr.setXYZ(b, v.x, v.y, v.z); }
  }
  facciaVecchia() { if (!this.facV) { const { tex } = this.o, m = this.facV = new THREE.MeshStandardMaterial({ map: tex('tex/ceppo_vecchio_col.webp', true), normalMap: tex('tex/ceppo_vecchio_nor.webp'), roughness: 0.95, color: 0xb4b0a8 }); m.normalScale.set(1.5, 1.5); } return this.facV; }
  // ---------------------------------------------------------------- una pianta in piedi (non quella che si taglia)
  // Vecchio ceppo di un altro taglio, a cui si lega il verricello: corteccia vera, faccia ingrigita con gli anelli
  oldStump(k, r, h, few) {
    const { rep, tileV, relief } = this.o, G = new THREE.Group(), inner = new THREE.Group(), N = 32, hs = [0, 0.42 * h, 0.75 * h, h - 0.02, h], pos = [], uv = [], col = [], ax = [], ix = [], R = rep(k, r), tone = 0.78; inner.rotation.x = -Math.PI / 2; G.add(inner);
    hs.forEach((z, j) => { const rr = r - 0.25 * relief(k) - (j === hs.length - 1 ? 0.006 : 0); for (let i = 0; i <= N; i++) { const a = 6.283185 * i / N, n = tone * (z < 0.5 ? 0.7 + 0.3 * z / 0.5 : 1); pos.push(rr * Math.cos(a), rr * Math.sin(a), z + (j > 2 ? 0.018 * Math.cos(a + 1) : 0)); uv.push(i / N * R, (z + 5) / tileV(k)); ax.push(rr * Math.cos(a), rr * Math.sin(a), z); col.push(n, n, n); if (j && i < N) { const b = j * (N + 1) + i, q = b - N - 1; ix.push(q, q + 1, b, b, q + 1, b + 1); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); g.setAttribute('ax', new THREE.Float32BufferAttribute(ax, 3)); this.mark(g, null); this.seam(g, N, hs.length);
    // la faccia: un disco con la sua immagine (tex/ceppo_vecchio_*.webp, disegnata da tools/ceppo_vecchio.py), ogni ceppo girata a modo suo
    const P = [0, 0, h], U = [0.5, 0.5], I = [], M = few ? 3 : 6, gi = (r * 977 + h * 311) % 6.283; for (let j = 1; j <= M; j++) for (let i = 0; i < N; i++) { const a = 6.283185 * i / N, q = (r - 0.25 * relief(k) - 0.004) * j / M; P.push(q * Math.cos(a), q * Math.sin(a), h + 0.018 * q / r * Math.cos(a + 1)); U.push(0.5 + 0.485 * j / M * Math.cos(a + gi), 0.5 + 0.485 * j / M * Math.sin(a + gi)); const c = 1 + (j - 1) * N + i, d = 1 + (j - 1) * N + (i + 1) % N; if (j === 1) I.push(0, c, d); else I.push(c - N, c, d - N, d - N, c, d); }
    const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); t.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); t.setIndex(I); t.computeVertexNormals();
    const b = new THREE.Mesh(this.blobGeo, this.blobMat); b.scale.set(r * 7, 1, r * 7); b.position.y = 0.004; G.add(b); inner.add(new THREE.Mesh(g, this.bark(k)), this.flare(k, r, null, tone, few), new THREE.Mesh(t, this.facciaVecchia())); return G;
  }
  // Vecchi ceppi fra gli 11 e i 16 m dal centro del bosco: ci si lega il verricello. Tutti insieme sono tre oggetti soli da disegnare
  // (corteccia, facce, ombre)
  // mis: diametro di sempre, e quello quando la pianta scelta è da 60 cm in su: dove crescono piante così anche i ceppi dei tagli vecchi sono grossi
  oldOnes(k) {
    const R = this.rand, S = [14, 16, 18, 22, 25, 28, 32, 32, 36, 40, 44, 48], B = [22, 25, 30, 34, 38, 42, 46, 50, 52, 56, 60, 66], D = S.map((d, i) => i), out = [], a0 = R() * 6.283, q = this.grosso ? 1 : 0; for (let i = D.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [D[i], D[j]] = [D[j], D[i]]; }
    D.forEach((m, i) => { const mis = [S[m], B[m]]; for (let n = 0; n < 40; n++) { const a = a0 + (i + 0.7 * (R() - 0.5)) * 6.283 / D.length, l = 11 + 5 * R(), x = Math.cos(a) * l, z = Math.sin(a) * l; if (this.trees.every((t) => Math.hypot(t.x - x, t.z - z) > 1.7 + t.d / 200)) { out.push({ x, z, d: mis[q], mis, kind: k, h: Math.min(0.46, 0.14 + 0.0062 * S[m] + 0.11 * R()), old: true }); return; } } });
    // altri più lontani, grossi: servono quando il piede di una pianta impigliata è già arrivato al primo ancoraggio e bisogna tirarlo ancora
    let sd = 1 + Math.round(Math.abs(out.length ? out[0].x * 7919 + out[0].z * 104729 : 5)) % 2147483646; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647, b0 = r() * 6.283; for (let i = 0; i < 9; i++) { const a = b0 + (i + 0.5 * (r() - 0.5)) * 6.283 / 9, l = 19.5 + 4 * r(), j = 5 + Math.floor(6.9 * r()), mis = [S[j], B[j]]; out.push({ x: Math.cos(a) * l, z: Math.sin(a) * l, d: mis[q], mis, kind: k, h: Math.min(0.46, 0.14 + 0.0062 * S[j] + 0.11 * r()), old: true, lontano: true }); }
    return out;
  }
  // cambia misura ai ceppi vecchi, negli stessi posti; si ridisegnano con fill()
  ceppi(grosso) { if (this.grosso === !!grosso) return; this.grosso = !!grosso; for (const c of this.old || []) if (!c.rotto) c.d = c.mis[grosso ? 1 : 0]; this.viaOld(); }
  viaOld() { if (!this.oldG) return; this.g.remove(this.oldG); for (const c of this.oldG.children) if (c.geometry !== this.blobGeo) c.geometry.dispose(); this.oldG = null; }
  buildOld() {
    const L = this.old.filter((c) => !c.rotto), k = this.old[0].kind, bark = [], top = [], G = this.oldG = new THREE.Group(); G.rotation.x = -Math.PI / 2;
    for (const c of L) { const o = this.oldStump(k, c.d / 200, c.h, 1), [a, b, t] = o.children[0].children; bark.push([a.geometry, c], [b.geometry, c]); top.push([t.geometry, c]); c.v = []; }
    const join = (list) => { // stesse proprietà, spostate al loro posto
      const names = Object.keys(list[0][0].attributes), g = new THREE.BufferGeometry(); for (const n of names) { const s = list[0][0].attributes[n].itemSize, A = new Float32Array(list.reduce((q, [e]) => q + e.attributes[n].count * s, 0)); let o = 0; for (const [e, c] of list) { const v = e.attributes[n].array; A.set(v, o); if (n === 'position') for (let i = 0; i < v.length; i += 3) { A[o + i] += c.x; A[o + i + 1] -= c.z; } if (n === 'position') c.v.push([list === bark ? 1 : 2, o / s, (o + v.length) / s]); o += v.length; } g.setAttribute(n, new THREE.BufferAttribute(A, s)); }
      const I = []; let b = 0; for (const [e] of list) { for (const i of e.index.array) I.push(i + b); b += e.attributes.position.count; } g.setIndex(I); return g;
    };
    const o0 = this.facciaVecchia(), s = new THREE.InstancedMesh(this.blobGeo, this.blobMat, L.length), m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    L.forEach((c, i) => s.setMatrixAt(c.si = i, m.compose(new THREE.Vector3(c.x, -c.z, 0.004), q, new THREE.Vector3(c.d / 200 * 7, 1, c.d / 200 * 7)))); for (const [e] of [...bark, ...top]) e.dispose();
    G.add(s, new THREE.Mesh(join(bark), this.bark(k)), new THREE.Mesh(join(top), o0)); for (const c of G.children) c.frustumCulled = false; this.g.add(G);
  }
  // un vecchio ceppo che cede al verricello: esce con la sua zolla. Restituisce il gruppo da piegare
  pullOld(c) { const S = this.oldStump(c.kind, c.d / 200, c.h); S.position.set(c.x, 0, c.z); this.plate({ d: c.d, g: S }); this.g.add(S); (this.torn = this.torn || []).push(S); for (const [i, a, b] of c.v) { const P = this.oldG.children[i].geometry.attributes.position; for (let j = a; j < b; j++) P.setXYZ(j, c.x, -c.z, -3); P.needsUpdate = true; } c.rotto = true; return S; }
  // ceppi vecchi proprio dove è caduto il fusto o dove si cammina: si tolgono. dove(x, z): coordinate del bosco
  togliOld(dove) { if (!this.oldG) return; this.old.forEach((c) => { if (c.rotto || !c.v || !dove(c)) return; for (const [g, a, b] of c.v) { const P = this.oldG.children[g].geometry.attributes.position; for (let j = a; j < b; j++) P.setXYZ(j, c.x, -c.z, -3); P.needsUpdate = true; } this.oldG.children[0].setMatrixAt(c.si, new THREE.Matrix4().makeScale(0, 0, 0)); this.oldG.children[0].instanceMatrix.needsUpdate = true; c.rotto = true; }); }
  build(t) {
    const { rep, tileV, relief, look } = this.o, k = t.kind, r = t.d / 200, C = t.C = this.o.car(k, r, t.seed), H = heightOf(t.d), o = { kind: k, r, H, c0: SHAPE[k].c0 * H };
    const G = new THREE.Group(), inner = new THREE.Group(), shift = (h) => { const s = sweep(h); return [t.lean[0] * s, t.lean[1] * s]; };
    inner.rotation.x = -Math.PI / 2;
    G.position.set(t.x, 0, t.z);
    // fusto: anelli fitti in basso, dove la curva di quelle che pendono è più stretta
    const N = 32, hs = [0, 0.8, 1.6]; for (let h = 2.1; h < 5; h += 0.5) hs.push(h); for (let h = 5; h < H; h += 0.9) hs.push(h); hs.push(H);
    const pos = [], uv = [], col = [], ax = [], ix = [], R = rep(k, r), up = look(k).up, u0 = up ? up[3] * H : 99, ph = this.rand() * 6.283;
    hs.forEach((h, j) => {
      const s = shift(h), rr = trunkAt(o, h) - 0.25 * relief(k), f = Math.max(0, Math.min(1, (h - u0) / 4)), dark = h < 0.8 ? 0.62 + 0.38 * h / 0.8 : 1;
      for (let i = 0; i <= N; i++) {
        const a = 6.283185 * i / N, q = rr * forma(C, a, h), n = dark * (0.94 + 0.1 * Math.sin(h * 1.7 + a + ph));
        pos.push(q * Math.cos(a) + s[0], q * Math.sin(a) + s[1], h); uv.push(i / N * R + C.u0 + C.tw * h, (h + 5) / tileV(k) + C.v0); ax.push(q * Math.cos(a), q * Math.sin(a), h);
        for (let c = 0; c < 3; c++) col.push(n * C.tinta[c] * (up ? 1 + (up[c] - 1) * f : 1));
        if (j && i < N) { const b = j * (N + 1) + i, z = b - N - 1; ix.push(z, z + 1, b, b, z + 1, b + 1); }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(ix); g.computeVertexNormals();
    // la cucitura fra il primo e l'ultimo lato
    g.setAttribute('ax', new THREE.Float32BufferAttribute(ax, 3)); this.mark(g, C); this.seam(g, N, hs.length);
    t.ph = ph;
    const P = treeParts(o, t.seed), broad = isBroad(k), ev = broad ? 3 : 4;
    inner.add(new THREE.Mesh(g, this.bark(k)), this.flare(k, r, null, 1, 0, C), stubMesh(P, this.stubMat, shift), branchMesh(P, this.wood(k), shift, true), cardMesh(P, this.leaf(k), shift, ev, Math.sqrt(ev) * 0.92));
    G.add(inner, this.shadowAt(r * 2 + 0.75));
    t.g = G; t.r = r; t.H = H;
    this.g.add(G);
  }
  // Pianta vicina a chi guarda: fino a 3 m da terra il fusto ha il rilievo e la corteccia veri, con nodi, ferite e muschio suoi, come quella
  // che si taglia (un punto ogni ~1,5 cm).
  // Ce n'è una sola alla volta, quella più vicina; se ne prepara un pezzetto per immagine, per non dare scatti
  near(p) {
    let best = null, bd = 6;
    for (const t of this.trees) if (t.g && t.state === 'su') { const [tx, tz] = this.at(t.x, t.z), d = Math.hypot(tx - p.x, tz - p.z); if (d < bd - (t === this.nearT ? 0.5 : 0)) { bd = d; best = t; } }
    if (best !== this.nearT) {
      this.unnear();
      if (!best || !this.o.intera(best.kind)) return; // la corteccia intera di quella specie si scarica adesso, se manca
      const N = this.o.mobile ? 96 : 128, M = this.o.mobile ? 150 : 200, n = (N + 1) * (M + 1);
      this.nearT = best;
      this.job = { t: best, L: this.o.vicina(best, 3), j: 0, N, M, pos: new Float32Array(n * 3), uv: new Float32Array(n * 2), lz: new Float32Array(n), nor: new Float32Array(n * 3), jn: 0 };
    }
    const J = this.job; if (!J) return;
    const { t, N, M, L } = J; if (!L.ok) return;
    const t0 = performance.now(), slot = this.o.mobile ? 1.5 : 3, rl = this.o.relief(t.kind);
    for (; J.j <= M && performance.now() - t0 < slot; J.j++) {
      const h = 3 * J.j / M, e = Math.min(1, (3 - h) / 0.25), v = L.v(h);
      for (let i = 0, c = J.j * (N + 1); i <= N; i++, c++) {
        const a = 6.283185 * i / N, q = L.r(a, h) * trunkAt({ kind: t.kind, r: 1, H: t.H }, h) + L.p(a, h) * e - 0.25 * rl * (1 - e) + L.m(a, h) * e + 0.0004 * e;
        J.pos.set([q * Math.cos(a), q * Math.sin(a), h], 3 * c); J.uv[2 * c] = L.u(a, h); J.uv[2 * c + 1] = v; J.lz[c] = h;
      }
    }
    if (J.j <= M) return;
    // normali dalla griglia stessa, anche queste un pezzetto per immagine: calcolarle tutte insieme dava uno scatto
    const Q = J.pos, W = N + 1;
    for (; J.jn <= M && performance.now() - t0 < slot; J.jn++) for (let i = 0; i <= N; i++) {
      const j = J.jn, a = 3 * (j * W + (i === N ? 1 : i + 1)), b = 3 * (j * W + (i === 0 ? N - 1 : i - 1)), c = 3 * (Math.min(M, j + 1) * W + i), d = 3 * (Math.max(0, j - 1) * W + i);
      const ux = Q[a] - Q[b], uy = Q[a + 1] - Q[b + 1], uz = Q[a + 2] - Q[b + 2], vx = Q[c] - Q[d], vy = Q[c + 1] - Q[d + 1], vz = Q[c + 2] - Q[d + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1, k3 = 3 * (j * W + i);
      J.nor[k3] = nx / l; J.nor[k3 + 1] = ny / l; J.nor[k3 + 2] = nz / l;
    }
    if (J.jn <= M) return;
    this.job = null;
    if (!this.nearIx) { const ix = []; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } this.nearIx = new THREE.Uint16BufferAttribute(ix, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(J.pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(J.uv, 2)); g.setAttribute('lz', new THREE.BufferAttribute(J.lz, 1)); g.setAttribute('normal', new THREE.BufferAttribute(J.nor, 3)); g.setIndex(this.nearIx);
    const G = t.g.children[0]; this.nearM = new THREE.Group(); const m = new THREE.Mesh(g, L.mat), st = L.stubs(); m.frustumCulled = false; this.nearM.add(m, this.flare(t.kind, t.r, L, 1, 0, L.C)); if (st) this.nearM.add(st); G.add(this.nearM);
    // il fusto semplice comincia sotto la cima del pezzo dettagliato (anelli 0; 0,8; 1,6; 2,1; 2,6 m...); il piede semplice si nasconde
    G.children[0].geometry.setDrawRange(4 * 32 * 6, Infinity); G.children[1].visible = false;
  }
  unnear() {
    const t = this.nearT; this.job = this.nearT = null;
    if (!this.nearM) return;
    this.nearM.removeFromParent(); this.nearM.traverse((m) => { if (m.isInstancedMesh) m.dispose(); else if (m.geometry) m.geometry.dispose(); }); this.nearM = null;
    if (t && t.g) { const G = t.g.children[0]; G.children[0].geometry.setDrawRange(0, Infinity); G.children[1].visible = true; }
  }
  drop(t) {
    if (t === this.nearT) this.unnear();
    for (const g of [t.g, t.relic]) if (g) { this.g.remove(g); g.traverse((o) => { if (o.geometry && o.geometry !== this.blobGeo) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
    if (t.relic && t.relic.userData.free) t.relic.userData.free();
    t.g = t.relic = null;
  }
  // ---------------------------------------------------------------- un bosco nuovo
  // first: specie, diametro e pendenza della pianta da cui si parte; kinds: le specie delle altre, la prima è la sua: si danno a giro, così ce n'è
  // il più possibile di diverse
  // ok(x, z), facoltativo: lì si può mettere una pianta (metri dalla prima)
  create(first, kinds, ok = null) {
    for (const t of this.trees) this.drop(t);
    for (const b of this.bits) this.g.remove(b.o); this.bits = []; for (const s of this.torn || []) this.g.remove(s); this.torn = [];
    const R = this.rand, D = [20, 25, 30, 30, 35, 35, 40, 45, 50], out = [{ x: 0, z: 0, ...first }];
    this.kinds = kinds;
    for (let i = 0; out.length < COUNT && i < 4000; i++) {
      const a = R() * 6.283, l = RADIUS * Math.sqrt(R()), x = Math.cos(a) * l, z = Math.sin(a) * l;
      if ((!ok || ok(x, z)) && out.every((t) => Math.hypot(t.x - x, t.z - z) > GAP)) out.push({ x, z, ...this.pick(kinds, D, out.length) });
    }
    // due piante vecchie, grosse: quelle con più spazio attorno e non addosso alla prima
    const spazio = (t) => Math.min(...out.filter((o) => o !== t).map((o) => Math.hypot(o.x - t.x, o.z - t.z)));
    out.slice(1).filter((t) => Math.hypot(t.x - out[0].x, t.z - out[0].z) > 5.5).sort((a, b) => spazio(b) - spazio(a)).slice(0, 2).forEach((t, i) => { t.d = (i ? [70, 80] : [60, 70])[Math.floor(R() * 2)]; const l = Math.hypot(...t.lean), m = Math.min(1, 0.105 / Math.max(l, 1e-6)); t.lean = [t.lean[0] * m, t.lean[1] * m]; });
    out.forEach((t) => { t.state = 'su'; t.seed = t.seed || 1 + Math.floor(R() * 1e6); t.g = t.relic = null; });
    this.trees = out; this.viaOld(); this.grosso = out[0].d >= 60; this.old = this.oldOnes(kinds[0]);
    this.lett.nuovo(kinds, [...out, ...this.old].map((t) => [t.x, t.z, t.d / 200]), 1 + Math.round(Math.abs(out[1].x * 977 + out[1].z * 131))); this.solco.pulisci();
    this.scatter();
  }
  // pendenze: metà quasi dritte (fino a 1,5°), una su tre fra 2° e 6°, le altre fra 8° e 16°, in una direzione qualsiasi
  pick(kinds, D, i) {
    const R = this.rand, u = R(), g = u < 0.5 ? 1.5 * R() : u < 0.84 ? 2 + 4 * R() : 8 + 8 * R(), a = R() * 6.283, l = g * Math.PI / 180;
    return { kind: kinds[i % kinds.length], d: D[Math.floor(R() * D.length)], lean: [Math.cos(a) * l, Math.sin(a) * l] };
  }
  // ceppi vecchi, se la corteccia della loro specie c'è
  vecchi(ready) { if (!this.oldG && this.old && this.old.some((c) => !c.rotto) && ready(this.old[0].kind)) this.buildOld(); }
  // piante delle specie già scaricate
  fill(ready) { this.vecchi(ready); for (const t of this.trees) if (t.state === 'su' && t !== this.active && !t.g && ready(t.kind)) this.build(t); }
  go(t) {
    if (this.active && this.active !== t && this.active.relic) this.active.relic.visible = true;
    this.active = t;
    if (t.g) { this.g.remove(t.g); this.drop(t); }
    this.place(-t.x, -t.z);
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
  // le foglie lasciano passare la luce: la faccia di sotto di un ramo che cade non è mai nera
  flat(k) {
    this.flatMats = this.flatMats || []; if (this.flatMats[k]) return this.flatMats[k]; const m = this.flatMats[k] = new THREE.MeshPhysicalMaterial({ map: sprayTexture(k), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1, specularIntensity: 0, color: 0xb0b0a8 });
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  { vec3 su = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); normal = normalize(normal + su * max(0.0, 0.55 - dot(normal, su))); }'); }; return m;
  }
  // uomo: dove sta chi taglia (nel mondo), per scostare le piante giovani
  tick(dt, uomo = null) {
    if (uomo) this.sotto.tick(dt, ...this.back(uomo.x, uomo.z));
    this.solco.tick(dt);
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
  // quello che sta per terra segue chi guarda: cam, telecamera (nel mondo)
  guarda(cam) { const e = cam.matrixWorld.elements, p = this.back(e[12], e[14]), q = this.back(e[12] - e[8], e[14] - e[10]), x = q[0] - p[0], z = q[1] - p[1], l = Math.hypot(x, z) || 1; this.lett.segui(p[0], p[1], x / l, z / l); }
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
  // sottobosco (sottobosco.js) e rametti secchi
  scatter() {
    const R = this.rand, P = this.plants, m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    P.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); P.clear();
        this.sotto.semina(this.trees, this.kinds, this.fern);
    // rami secchi a terra: lunghi 25-115 cm, storti, qualcuno col suo moncone
    const n = this.o.mobile ? 110 : 160, T = new THREE.InstancedMesh(this.ramoG = this.ramoG || rametto(5, 7, 5, true), new THREE.MeshStandardMaterial({ color: 0x6d5a45, roughness: 1 }), n), L = this.rami = { T, p: [] };
    for (let i = 0; i < n; i++) {
      const an = R() * 6.283, l = 14 * Math.sqrt(R()), g = 0.3 + 0.75 * R() * R(), y = { x: Math.cos(an) * l, z: Math.sin(an) * l, a: R() * 6.283, l: 0.25 + 0.9 * R(), g, t: (R() - 0.5) * 0.03, lu: 0.45 + 0.75 * R() };
      L.p.push(y); this.posaRamo(i); T.setColorAt(i, c.setRGB(y.lu, y.lu * 0.97, y.lu * 0.93));
    }
    T.frustumCulled = false;
    P.add(T);
  }
  posaRamo(i) { const y = this.rami.p[i], m = this.rM = this.rM || [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(), new THREE.Vector3()]; this.rami.T.setMatrixAt(i, m[0].compose(m[3].set(y.x, 0.006 + 0.008 * y.g, y.z), m[1].setFromEuler(m[2].set(0, y.a, y.t)), m[4].set(y.l, y.g, y.g))); }
  // Il piede di un tronco trascinato avanza in (x, z) del bosco verso (dx, dz), largo r: erbe e piante giovani finiscono sotto, i rami secchi che trova li spinge avanti e di lato
  spazza(x, z, r, dx, dz, passo) {
    if (((this.spN = (this.spN || 0) + 1) % 3) === 0) this.sotto.togli((a, b) => Math.hypot(a - x, b - z) < r * 1.25, this.active); if (!this.rami) return; let c = false;
    this.rami.p.forEach((y, i) => { if (Math.hypot(y.x - x, y.z - z) > r * 1.6 + 0.6) return; const ux = Math.cos(y.a), uz = -Math.sin(y.a), t = Math.max(-0.5 * y.l, Math.min(0.5 * y.l, (x - y.x) * ux + (z - y.z) * uz)), qx = y.x + ux * t - x, qz = y.z + uz * t - z, d = Math.hypot(qx, qz); if (d > r * 1.6 || qx * dx + qz * dz < -0.5 * r) return; const lato = (y.x - x) * dz - (y.z - z) * dx >= 0 ? 1 : -1; y.x += passo * (1.15 * dx + 0.45 * lato * dz); y.z += passo * (1.15 * dz - 0.45 * lato * dx); let g = Math.atan2(-dz, dx) - y.a; g = Math.atan2(Math.sin(2 * g), Math.cos(2 * g)) / 2; y.a += Math.max(-0.06, Math.min(0.06, 0.1 * g)); this.posaRamo(i); c = true; });
    if (c) this.rami.T.instanceMatrix.needsUpdate = true;
  }
  // chi cammina (raggio 28 cm) non passa attraverso fusti, ceppi e tronchi a terra; dove il tronco a terra è sottile
  // (meno di 14 cm) o sta più in alto di 1,9 m passa. p: posizione nel bosco [x, z], corretta sul posto
  block(p) {
    const R = 0.28;
    for (let q = 0; q < 3; q++) for (const t of this.trees) {
      const push = (x, z, m) => { const dx = p[0] - x, dz = p[1] - z, d = Math.hypot(dx, dz); if (d < m) { const k = d > 1e-6 ? m / d : 0; p[0] = k ? x + dx * k : x + m; p[1] = k ? z + dz * k : z; } };
      push(t.x, t.z, t.d / 200 * 1.2 + R);
      const G = t.state === 'su' ? t.down : t.logs;
      for (const L of G ? G.slice(1) : []) {
      const [a, b] = [L.a, L.b], ux = b[0] - a[0], uz = b[1] - a[1], l2 = ux * ux + uz * uz || 1, k = Math.max(0, Math.min(1, ((p[0] - a[0]) * ux + (p[1] - a[1]) * uz) / l2)), w = L.r + ((L.rb ?? 0.1 * L.r) - L.r) * k, y = a[2] + (b[2] - a[2]) * k;
      if (w > 0.07 && y - w < 1.9) push(a[0] + ux * k, a[1] + uz * k, w + R);
      }
    }
    for (const c of this.old || []) { const dx = p[0] - c.x, dz = p[1] - c.z, d = Math.hypot(dx, dz), m = c.d / 200 * 1.2 + R; if (d < m && d > 1e-6) { p[0] = c.x + dx * m / d; p[1] = c.z + dz * m / d; } }
    this.sotto.spinge(p, R);
    const l = Math.hypot(p[0], p[1]), M = RADIUS + 5; // oltre comincia la foto
    if (l > M) { p[0] *= M / l; p[1] *= M / l; }
    return p;
  }
  // pianta in piedi più vicina e davanti a chi cammina (d: direzione dello sguardo), entro 2,6 m dalla corteccia
  facing(p, d) {
    let best = null, bs = 1e9;
    for (const t of this.trees) {
      if (t.sosta) { // fusto a terra che si può riprendere: il tratto più vicino a chi cammina
        for (const L of t.logs.slice(1)) { const ux = L.b[0] - L.a[0], uz = L.b[1] - L.a[1], k = Math.max(0, Math.min(1, ((p[0] - L.a[0]) * ux + (p[1] - L.a[1]) * uz) / (ux * ux + uz * uz || 1))), x = L.a[0] + ux * k - p[0], z = L.a[1] + uz * k - p[1], l = Math.hypot(x, z) || 1e-3, c = (x * d[0] + z * d[1]) / l, s = l * (2 - c); if (l < 2.2 && c > 0.4 && s < bs) { bs = s; best = t; } }
        continue;
      }
      if (t.state !== 'su' || t.down) continue;
      const x = t.x - p[0], z = t.z - p[1], l = Math.hypot(x, z), c = (x * d[0] + z * d[1]) / l;
      if (l - t.d / 200 > 2.6 || c < 0.55) continue;
      const s = l * (2 - c); if (s < bs) { bs = s; best = t; }
    }
    return best;
  }
  // toglie erbe, felci e piante giovani entro w metri dalla linea x (nel mondo) fra z0 e z1
  clearFern(x, z0, z1, w) { this.sotto.togli((a, b) => { const [X, Z] = this.at(a, b); return Math.abs(X - x) < w && Z > z0 - w && Z < z1 + w; }, this.active); }
  // Il bosco si può girare attorno al fusto abbattuto (quando lo si fa a pezzi il fusto sta lungo l'asse z del mondo).
  // at: dal bosco al mondo; back: dal mondo al bosco
  place(x, z, f = 0) { this.g.rotation.y = f; this.g.position.set(x, 0, z); this.turn.value.set(Math.cos(f), Math.sin(f)); this.off.value.set(-x, -z); this.g.updateMatrixWorld(true); }
  at(x, z) { const f = this.g.rotation.y, c = Math.cos(f), s = Math.sin(f), p = this.g.position; return [x * c + z * s + p.x, -x * s + z * c + p.z]; }
  back(x, z) { const f = this.g.rotation.y, c = Math.cos(f), s = Math.sin(f), p = this.g.position; x -= p.x; z -= p.z; return [x * c - z * s, x * s + z * c]; }
  // pianta toccata sullo schermo: il fusto più vicino al raggio (fino a 40 cm fuori dal bordo, per il dito)
  hit(ray) {
    let best = null, bd = 1e9;
    for (const t of this.trees) {
      if (t.sosta && ray.direction.y < -0.02) { // dove il raggio arriva a mezza altezza del fusto a terra
        for (const L of t.logs.slice(1)) { const k = (L.a[2] - ray.origin.y) / ray.direction.y, [x, z] = this.back(ray.origin.x + ray.direction.x * k, ray.origin.z + ray.direction.z * k), ux = L.b[0] - L.a[0], uz = L.b[1] - L.a[1], q = Math.max(0, Math.min(1, ((x - L.a[0]) * ux + (z - L.a[1]) * uz) / (ux * ux + uz * uz || 1))); if (k > 0.5 && k < bd && Math.hypot(L.a[0] + ux * q - x, L.a[1] + uz * q - z) < L.r + 0.12 + 0.03 * k) { bd = k; best = t; } }
        continue;
      }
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
    const dx = l.x - c.x, dz = l.z - c.z, L2 = dx * dx + dz * dz || 1; this.sotto.sgombra(...this.back(c.x, c.z), ...this.back(l.x, l.z));
    for (const t of this.trees) {
      const [tx, tz] = this.at(t.x, t.z);
      if (t.relic) { const n = Math.hypot(tx - c.x, tz - c.z) < 12; for (const m of t.relic.userData.near) m.visible = n; }
      if (!t.g) continue; if (this.keep && this.keep.includes(t)) { t.g.visible = true; continue; }
      const x = tx - c.x, z = tz - c.z, k = Math.max(0, Math.min(1, (x * dx + z * dz) / L2));
      t.g.visible = Math.hypot(x - dx * k, z - dz * k) > t.d / 200 + 0.3;
    }
  }
}
export async function loadFern(tex) {
  const j = await (await fetch('model/felce.json')).json(), b = (s) => { const u = atob(s), a = new Uint8Array(u.length); for (let i = 0; i < a.length; i++) a[i] = u.charCodeAt(i); return a.buffer; };
  const t = tex('tex/felce.webp', true, false); t.flipY = false;
  const mat = erbaMat(t, 0.4); mat.color.setRGB(1.75, 1.8, 1.1);
  return { mat, geo: j.map((o) => {
    const g = new THREE.BufferGeometry(), P = Float32Array.from(new Int16Array(b(o.p)), (v) => v / 20000);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int8Array(b(o.n)), (v) => v / 127), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(new Uint16Array(b(o.u)), (v) => v / 65535), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b(o.i)), 1));
    return g;
  }) };
}
