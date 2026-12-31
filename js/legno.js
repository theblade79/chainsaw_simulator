// Legno tagliato: com'è fatta la faccia di un taglio, fresca o vecchia.
// - rilievo della catena (taglio_testa, taglio_fianco): piastrelle cucite con toppe di scansioni vere di tronchi segati con la
//   motosega (ambientCG TreeEnd001, CC0; vedi scripts/grana.py). Ogni punto usa il verso che aveva la barra quando è passata lì
//   (vedi Slot.fill in physics.js), quindi le righe seguono il taglio che si è fatto davvero;
// - anelli, durame, pori e raggi di ogni specie: sezioni simulate senza segni di sega (scripts/sezioni.py);
// - corteccia in sezione, con placche e fessure: strisce srotolate da scansioni vere (TreeEnd001, 002, 003; scripts/anello.py);
// - trucioli e polvere sulle facce che guardano in alto: la stessa piastrella dei trucioli a terra.
import * as THREE from 'three';
import { noiseTile, VN_GLSL } from './luce.js';
import { chipTex } from './sawdust.js';
import { contornoU } from './carattere.js';

const TILE = 0.20; // lato della piastrella del rilievo (m)
// strisce di corteccia: lunghezza della striscia in spessori, colore medio della metà interna (lineare)
const STR = { placche: [24.5, 0.324, 0.177, 0.070], scaglie: [24, 0.423, 0.149, 0.058], liscia: [27, 0.534, 0.293, 0.143] };
const SEZ = ['scaglie', 'liscia', 'placche', 'scaglie', 'placche', 'placche', 'liscia', 'liscia', 'placche', 'placche', 'liscia', 'placche'];
// quanto pesano: rilievo della catena, sua tinta, onde della barra, contrasto degli anelli
export const PESI = { value: new THREE.Vector4(0.28, 1.2, 0.14, 1.0) };
const loader = new THREE.TextureLoader(), cache = new Map();
let aniso = 4;
export const setAniso = (n) => { aniso = n; };
export function load(url, srgb = false, wrap = THREE.RepeatWrapping) {
  if (cache.has(url)) return cache.get(url);
  const t = loader.load(url); t.wrapS = t.wrapT = wrap; t.anisotropy = aniso; t.userData.url = url.replace('tex/', ''); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  const v = { value: t }; cache.set(url, v); return v;
}
// la stessa piastrella dei trucioli a terra
const chips = () => { const c = chipTex(); return { trC: c.sCol, trN: c.sNor, trR: c.sRank }; };

// colore della corteccia interna, un po' smorzato: all'aria imbrunisce in pochi minuti
// (la tinta della specie entra solo per metà: nella striscia ci sono anche segatura e scaglie grigie, che restano del loro colore)
function corTint(c, s) { const l = (r, g, b) => 0.3 * r + 0.55 * g + 0.15 * b, k = 0.85 * l(c.r, c.g, c.b) / l(s[1], s[2], s[3]), f = (v, q) => k * Math.sqrt(v / q * l(s[1], s[2], s[3]) / l(c.r, c.g, c.b)); return new THREE.Color(f(c.r, s[1]), f(c.g, s[2]), f(c.b, s[3])); }
// valori per lo shader. k: specie, name: il suo nome, r: raggio, ring: spessore della corteccia, rel: rilievo, inner: colore della
// corteccia interna (sRGB), tilt: taglio inclinato, a: verso delle righe (solo nelle testate vecchie, definite da VECCHIO)
export function legnoU({ k, name, r, ring, rel, inner, tilt = false, chipTint, a = 0 }) {
  const s = STR[SEZ[k]], T = ring + 0.25 * rel, c = new THREE.Color().setRGB(...inner.map((v) => v / 255), THREE.SRGBColorSpace), cor = load(`tex/sez_${SEZ[k]}.webp`, true);
  cor.value.wrapT = THREE.ClampToEdgeWrapping;
  return {
    legT: load(tilt ? 'tex/taglio_fianco.jpg' : 'tex/taglio_testa.jpg'), sezT: load(`tex/${name}_sez.jpg`, true, THREE.ClampToEdgeWrapping), corT: cor, ...chips(), vnT: { value: noiseTile() },
    corK: { value: new THREE.Vector4(Math.max(1, Math.round(2 * Math.PI * r / (s[0] * T))), 1 - ring / r, 1 + 0.25 * rel / r, 1 / TILE) },
    corTint: { value: corTint(c, s) }, trTint: { value: chipTint || new THREE.Color(1, 1, 1) },
    dirA: { value: a }, eta: { value: 1 }, sem: { value: 0 }, pesi: PESI, ...contornoU(), sezR: { value: new THREE.Vector4(1, 0, 0, 0) }
  };
}
// il legno segato è ruvido e poroso: il cielo ci si riflette appena
export const LEGNO_SPEC = 'reflectedLight.indirectSpecular *= 0.25; reflectedLight.directSpecular *= 0.25;';
// da mettere nel vertex shader, dopo begin_vertex: quanto la faccia guarda in alto nel mondo
export const LEGNO_VERT = 'vUp = normalize(mat3(modelMatrix) * objectNormal).y;';
export const LEGNO_GLSL = `
uniform sampler2D legT, sezT, corT, trC, trN, trR; uniform sampler2D ctrT; uniform vec4 corK, shp, pesi, sezR, nk[6]; uniform vec2 nf[6]; uniform int nN; uniform vec3 corTint, trTint; uniform float shA, dirA, sem; varying float vUp;
#ifdef VECCHIO
varying float vLato; uniform float eta; // eta: 1 tagliata da mesi, 0 appena tagliata
#endif
${VN_GLSL}
// righe della catena con la barra nel verso i · 7,5°: pendenza nel piano del taglio e tinta (0 = media)
vec3 passata(float i, vec2 p, vec2 dx, vec2 dy) {
  float a = i * 0.1308997, c = cos(a), s = sin(a); mat2 R = mat2(c, -s, s, c);
  vec3 t = textureGrad(legT, R * p * corK.w + fract(vec2(i * 0.618, i * 0.382) + sem), R * dx * corK.w, R * dy * corK.w).rgb;
  return vec3((vec2(t.x - 0.5, 0.5 - t.y) * 2.0) * R, t.z - 0.5);
}`;
// Corpo: vuole vP (punto nel piano del taglio), vH (punto nella sezione del fusto), rad, mk e lay (maschera e suo piano), aperto
// (0-1: faccia all'aria, dove si posano i trucioli), fondo (distanza dal fondo della tacca, m). Dà wood, wsl (pendenza), wrg
export const LEGNO_MAIN = `
  vec3 wood; vec2 wsl; float wrg = 0.88;
  {
    vec2 dx = dFdx(vP), dy = dFdy(vP);
    float rr = max(length(vH), 1e-5), th = shp.w > 0.0 ? atan(vH.y, vH.x) : shA - atan(vH.y, vH.x);
    vec2 hu = vH / rr;
    // contorno vero del fusto (vedi carattere.js): dentro la forma liscia degli anelli, verso la corteccia anche i colletti dei nodi
    vec4 ou = texture2D(ctrT, vec2(th / 6.2831853, 0.5)); float rs = rad * mix(ou.r, ou.g, smoothstep(0.55, 0.97, rr / (rad * ou.g))), tt = rr / rs;
    // verso della barra quando la catena è passata di qui; il confine fra due passate è irregolare
    vec2 jit = vec2(vn2(vP * 420.0 + sem * 9.0), vn2(vP * 420.0 + 57.0)) - 0.5;
    
#ifdef VECCHIO
    float an = dirA / 0.1308997, i0 = floor(an), lig = 0.0;
#else
    float a8 = texelFetch(maskTex, ivec3(clamp(ivec2((vP + gHalf) / (2.0 * gHalf) * mN + jit * 1.6), ivec2(0), ivec2(int(mN) - 1)), lay), 0).a;
    float an = (max(a8 * 255.0, 1.0) - 1.0) / 254.0 * 24.0, i0 = floor(an);
#endif
    vec3 p0 = passata(i0, vP, dx, dy), p1 = passata(i0 + 1.0, vP, dx, dy), pm = mix(p0, p1, smoothstep(0.38, 0.62, an - i0 + (p1.z - p0.z) * 0.7));
    wsl = pm.xy * pesi.x; float ti = pm.z * pesi.y * (1.0 + 0.7 * smoothstep(0.4, 0.9, vUp));
    // oscillazione della barra: onde larghe parallele alla barra, coi gradini dove il taglio si era fermato
#ifndef VECCHIO
    { float A = an * 0.1308997; wsl += vec2(-sin(A), cos(A)) * (mk.b - 0.502) * pesi.z * step(0.5, mk.r); }
    // fibre strappate alla fine del taglio: niente righe, buche e ciuffi
    float lig = step(0.5, mk.g + (jit.x + jit.y) * 0.5) * step(tt, corK.y);
    if (lig > 0.0) { vec3 q = textureGrad(legT, vP.yx * corK.w * 1.7 + 0.31, dx.yx * corK.w * 1.7, dy.yx * corK.w * 1.7).rgb - 0.5; wsl = q.xy * vec2(3.4, -3.4) * pesi.x; ti = (q.z * 1.7 - 0.05) * pesi.y; }
#endif
    // legno: anelli e colore della specie; nelle cavità la luce rimbalza sul legno (più scuro e più carico), le fibre sfilacciate
    // sono più chiare e slavate
    // midollo fuori centro, e sezione girata: ogni tronco ha i suoi anelli. I nodi sono i rami presi dal taglio: nascono dal midollo e
    // arrivano alla corteccia; gli anelli gli girano attorno; se il ramo è morto resta un orlo di corteccia scura
    vec2 pc = vec2(cos(th), sin(th)) * min(tt / corK.y, 1.0), ps = pc + sezR.zw * (1.0 - dot(pc, pc)), dv = vec2(0.0); vec4 no = vec4(0.0);
    for (int i = 0; i < 6; i++) {
      if (i >= nN) break; vec4 k = nk[i]; vec2 nd = vec2(cos(k.x), sin(k.x)); float ro = dot(ps, nd), x = ps.x * nd.y - ps.y * nd.x; if (ro < 0.03) continue;
      float w = k.y * (0.2 + 0.8 * ro), dz = k.z + k.w * (1.0 - ro), fi = nf[i].x; w *= sqrt(clamp((fi - ro) / (0.8 * k.y), 0.0025, 1.0)); float d = length(vec2(x, dz)) / w;
      d += (vn2(vec2(ro * 60.0 + k.x * 9.0, 2.0)) - 0.5) * 0.10; float ew = length(vec2(fwidth(x), 0.0)) / w + 0.02, m = 1.0 - smoothstep(1.0 - ew, 1.0 + ew, d);
      dv -= nd * 0.6 * w * exp(-1.6 * max(d - 1.0, 0.0)) * (1.0 - m) * step(0.0, ro);
      // rami chiusi dal callo: dopo la fine del ramo una riga scura fino alla corteccia
      float cu = step(fi, ro) * smoothstep(0.0055, 0.0020, abs(x + 0.004 * sin(ro * 70.0))) * smoothstep(0.35 * k.y, 0.0, abs(dz)); 
      if (m > no.x) { no.x = m; no.y = d; no.z = nf[i].y; } no.w = max(no.w, cu);
    }
    ps += dv; ps /= max(1.0, length(ps)); wood = texture2D(sezT, 0.5 + 0.5 * vec2(ps.x * sezR.x - ps.y * sezR.y, ps.x * sezR.y + ps.y * sezR.x)).rgb;
    if (no.x > 0.0) { vec3 c = wood * mix(vec3(0.62, 0.47, 0.34), vec3(0.80, 0.68, 0.54), no.z) * (0.90 + 0.16 * sin(no.y * 26.0 + vn2(vP * 300.0) * 3.0)) * mix(0.72, 1.0, smoothstep(0.05, 0.3, no.y)); c *= 1.0 - 0.62 * step(no.z, 0.5) * smoothstep(0.80, 0.93, no.y); wood = mix(wood, c, no.x); }
    wood *= 1.0 - 0.6 * no.w;
    // spaccature che entrano dalla corteccia, larghe in fuori e sottili dentro
    { float cr = ou.b - (1.0 - min(tt, 1.0)); wood *= 1.0 - 0.86 * smoothstep(0.0, 0.035, cr) * step(0.001, ou.b); }
    float ex = exp(ti), dk = clamp(-ti * 3.2, 0.0, 1.0), lt = clamp(ti * 2.4, 0.0, 1.0);
    wood *= ex * mix(vec3(1.0), vec3(1.0, 0.92, 0.78), dk);
    wood = mix(wood, dot(wood, vec3(0.35, 0.5, 0.15)) * vec3(1.17, 1.03, 0.76), 0.32 * lt);
    wood *= mix(vec3(1.0), vec3(0.93, 0.80, 0.66), lig);
    // corteccia in sezione
    float dep = (tt - corK.y) * rs, tw = dep + ti * 0.0012 + (vn2(vec2(th * rad * 320.0, 3.0)) - 0.5) * 0.0011, ap = 0.6 * max(length(dx), length(dy));
    if (tt > corK.y - 0.004 / rad) {
      float v = 0.86 * (tt - corK.y) / (corK.z - corK.y), kt = corK.x / 6.2831853 * shp.w, kv = 0.86 / (rs * (corK.z - corK.y) * 1.05);
      vec2 gx = vec2((vH.x * dx.y - vH.y * dx.x) / (rr * rr) * kt, dot(hu, dx) * kv), gy = vec2((vH.x * dy.y - vH.y * dy.x) / (rr * rr) * kt, dot(hu, dy) * kv);
      vec4 cs = textureGrad(corT, vec2(th * corK.x / 6.2831853 + sem, (v + 0.05) / 1.05), gx, gy);
      vec3 bc = cs.rgb * mix(corTint, vec3(1.0), smoothstep(0.45, 0.85, v)) * mix(0.35, 1.0, smoothstep(0.35, 0.65, cs.a));
      // fuori le scaglie morte: bruno-grigie e scure
      bc = mix(bc, vec3(0.105, 0.082, 0.064) * (0.35 + 1.5 * min(dot(cs.rgb, vec3(0.3, 0.55, 0.15)), 1.0)), smoothstep(0.34, 0.60, v));
      bc *= 1.0 - 0.4 * exp(-pow(max(dep, 0.0) / 0.0007, 2.0));
      float bk = smoothstep(-ap, ap, tw);
      wood = mix(wood, bc * mix(1.0, ex, 0.6), bk); wsl *= 1.0 - 0.45 * bk; wrg = mix(wrg, 0.95, bk);
    }
    // testata vecchia: giorni all'aria. Il legno ingrigisce e si macchia, asciugando si apre in crepe dal bordo verso il centro
#ifdef VECCHIO
    {
      float sv = fract(sem + (vLato > 0.0 ? 0.37 : 0.0));
      float g = dot(wood, vec3(0.3, 0.55, 0.15)), mc = vn2(vH * 26.0 + sv * 31.0) * 0.6 + vn2(vH * 70.0 + sv * 17.0) * 0.4;
      wood = mix(wood, mix(wood, g * vec3(1.05, 1.0, 0.90), 0.42) * mix(0.62, 0.86, smoothstep(0.2, 0.75, mc)), eta);
      for (int i = 0; i < 6; i++) {
        float h = fract(sin(float(i) * 12.9898 + sv * 78.233) * 43758.5453), h2 = fract(h * 97.31), a0 = 6.2831853 * h, d = th - a0 - (vn2(vec2(rr * 90.0, float(i) * 7.0 + sv * 50.0)) - 0.5) * 0.10; d -= 6.2831853 * floor(d / 6.2831853 + 0.5);
        float q0 = 0.25 + 0.5 * h2, w = (0.0006 + 0.0013 * h2) * min(1.0, rad / 0.10) * pow(clamp((tt - q0) / (corK.y - q0), 0.0, 1.0), 1.2) * step(tt, corK.y);
        w *= 0.35 + 0.65 * eta; wood *= 1.0 - 0.85 * smoothstep(w + ap, max(w - ap, 0.0), abs(d) * rr) * step(q0, tt) * min(1.0, w / max(ap, 1e-6));
      }
    }
#endif
    // trucioli e polvere posati: solo sulle facce che guardano in alto, a chiazze, più fitti in fondo alla tacca
    if (vUp > 0.55 && aperto > 0.0) {
      vec2 su = vH / 0.155 + sem; float nz = vn2(vH * 17.0 + sem * 40.0) * 0.6 + vn2(vH * 45.0 + 7.0) * 0.4, full = aperto * (0.07 + 0.36 * smoothstep(0.40, 0.85, nz) + 0.30 * exp(-fondo / 0.012)) * (1.0 - 0.55 * step(corK.y, tt));
      float px = max(length(dFdx(su)), length(dFdy(su))) * 1024.0, sharp = mix(40.0, 1.8, clamp((px - 1.0) / 7.0, 0.0, 1.0));
      float co = clamp((full - texture2D(trR, su).r * 1.02) * sharp + 0.5, 0.0, 1.0), un = clamp((full - texture2D(trR, su + vec2(0.0055, 0.0075)).r * 1.02) * sharp + 0.5, 0.0, 1.0);
      vec3 cc = texture2D(trC, su).rgb; cc *= pow(dot(cc, vec3(0.3, 0.6, 0.1)) / 0.43, 0.7);
      float dust = smoothstep(0.35, 0.9, vn2(vH * 1500.0) * 0.55 + vn2(vH * 640.0 + 3.0) * 0.45) * smoothstep(0.25, 0.7, nz) * aperto;
      wood = mix(wood, trTint * vec3(0.60, 0.46, 0.29), 0.4 * dust);
      wood = mix(wood * (1.0 - 0.45 * un), trTint * cc * vec3(0.80, 0.74, 0.64), co); vec3 dn = texture2D(trN, su).xyz * 2.0 - 1.0; wsl = mix(wsl, -dn.xy * 0.3, co);
    }
  }`;
// ---------------------------------------------------------------- fibre strappate
// Dove il legno cede senza essere tagliato resta un campo di fasci squadrati, spezzati ad altezze diverse e quasi senza vuoti fra loro
// (ceppo del video "Plunge Cut Trigger"): qui un fascio sono quattro colonnine; qualche fibra esce lunga 5-14 cm e si piega in fuori
export const fascioGeo = (() => {
  const P = [], N = [], F = [], H = [[1, 0.80], [0.62, 0.86], [0.84, 0.55], [0.48, 0.70]], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const quad = (p, q, r, s, top) => { v.crossVectors(a.fromArray(q).sub(b.fromArray(p)), b.fromArray(s).sub(new THREE.Vector3(...p))).normalize(); for (const c of [p, q, r, p, r, s]) { P.push(...c); N.push(v.x, v.y, v.z); F.push(c[0] + 1.3 * c[1], c[2], top); } };
  H.forEach(([h0, h1], k) => {
    const x0 = (k % 2) * 0.5 - 0.5, y0 = Math.floor(k / 2) * 0.5 - 0.5, x1 = x0 + 0.5, y1 = y0 + 0.5, t = 0.05, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, T = (x, y, h) => [x + (mx - x) * 2 * t, y + (my - y) * 2 * t, h];
    const A = [x0, y0, -0.12], B = [x1, y0, -0.12], C = [x1, y1, -0.12], D = [x0, y1, -0.12], hm = (h0 + h1) / 2 - 0.10, a1 = T(x0, y0, h0), b1 = T(x1, y0, h1), c1 = T(x1, y1, hm), d1 = T(x0, y1, h0 * 0.92);
    quad(A, B, b1, a1, 0); quad(B, C, c1, b1, 0); quad(C, D, d1, c1, 0); quad(D, A, a1, d1, 0); quad(a1, b1, c1, d1, 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('fq', new THREE.Float32BufferAttribute(F, 3));
  return g;
})();
const fibraMat = (col) => {
  const m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 1, specularIntensity: 0.2, side: THREE.DoubleSide }), U = { vnT: { value: noiseTile() } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 fq; varying vec4 vF;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vF = vec4(fq.x * length(instanceMatrix[0].xyz), fq.y * length(instanceMatrix[2].xyz), fq.z, fract(sin(dot(instanceMatrix[3].xyz, vec3(912.9, 778.2, 437.7))) * 43758.5));
#else
  vF = vec4(fq.x, fq.y, 0.0, 0.55);
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vF;' + VN_GLSL).replace('#include <map_fragment>', `
  // venature lungo la fibra, più scure in basso fra un fascio e l'altro; le punte rotte sono sfilacciate e più chiare
  float st = vn2(vec2(vF.x / 0.0006 + vF.w * 97.0, vF.y / 0.016)), s2 = vn2(vec2(vF.x / 0.0021 + 31.0 + vF.w * 53.0, vF.y / 0.035));
  diffuseColor.rgb *= (0.66 + 0.55 * st) * (0.80 + 0.36 * s2) * (0.84 + 0.30 * vF.w) * mix(0.40, 1.04, smoothstep(-0.001, 0.011, vF.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.10, 1.02), vF.z);`);
  };
  m.customProgramCacheKey = () => 'fibra';
  return m;
};
// fasci di fibre rotte uno per uno (punta di un moncone): L = [{p punto, d verso, w larghezza, l lunghezza, c colore}]
let fasM = null;
export function fasci(L, rnd) {
  const m = new THREE.InstancedMesh(fascioGeo, fasM || (fasM = fibraMat(new THREE.Color(1, 1, 1))), L.length), q = new THREE.Quaternion(), t = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), M = new THREE.Matrix4(), S = new THREE.Vector3(), c = new THREE.Color();
  L.forEach((o, i) => { q.setFromUnitVectors(Z, o.d).multiply(t.setFromAxisAngle(Z, rnd() * 6.283)); m.setMatrixAt(i, M.compose(o.p, q, S.set(o.w * (0.9 + 0.3 * rnd()), o.w * (0.9 + 0.3 * rnd()), o.l))); m.setColorAt(i, c.setRGB(...o.c)); });
  m.castShadow = true; m.frustumCulled = false; return m;
}
// cells: punti strappati [x, y]; ok(x, y): il punto è strappato; hinge: cerniera di una pianta; dir: verso (+1 in su, resta sul ceppo);
// lunghe: pezzo che si è piegato prima di cadere, con le fibre tirate; hd: verso di caduta; rnd: numeri a caso; col: colore del legno. Restituisce i fasci e le fibre lunghe
export function strappo({ cells, ok, hinge, dir, hd, rnd, y0, z0, col, hc, lunghe = false, dz = null }) {
  const alza = (x, y) => dz ? dz(x, y) : 0; // dz: dove la faccia è più alta o più bassa (vedi scarto.js)
  const area = cells.length * hc * hc, out = [], gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
  let q0 = 1, q1 = -1, w0 = 1, w1 = -1; const px = -hd[1], py = hd[0];
  for (const [x, y] of cells) { const q = x * hd[0] + y * hd[1], w = x * px + y * py; q0 = Math.min(q0, q); q1 = Math.max(q1, q); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
  // passo dei fasci: 4-5 mm nella cerniera, 2,5 mm nelle ultime fibre di un taglio; mai più di 700
  const s = Math.max(hinge ? 0.0044 : 0.0026, Math.sqrt(area / (hinge ? 700 : 260))), f1 = rnd() * 6, f2 = rnd() * 6;
  // i fasci vicini si strappano a lunghezze simili: ciuffi larghi ~1,5 cm
  const bunch = (x, y) => 0.9 * (Math.sin(x * 260 + f1) * Math.sin(y * 230 + f2) + Math.sin(x * 410 - y * 330 + f2) * 0.6 + Math.sin(y * 560 + x * 90 + f1) * 0.5), at = [];
  for (let q = q0 - s; q <= q1 + s; q += s) for (let w = w0 - s; w <= w1 + s; w += s) {
    const a = q + (rnd() - 0.5) * s * 0.35, b = w + (rnd() - 0.5) * s * 0.35, x = a * hd[0] + b * px, y = a * hd[1] + b * py;
    if (!ok(x, y)) continue;
    // cerniera: corte verso la tacca, 1-3 cm verso il dietro, soprattutto sul ceppo
    const u = (q1 - a) / Math.max(q1 - q0, 1e-3), L = hinge ? Math.min(0.036, (dir > 0 ? 0.004 + 0.013 * u : 0.003 + 0.006 * (1 - u)) * Math.exp(0.22 * gauss() + 0.6 * bunch(x, y))) : lunghe ? Math.min(0.034, 0.0075 * Math.exp(0.45 * gauss() + 0.5 * bunch(x, y))) : Math.min(0.022, Math.max(0.0012, 0.0036 * Math.exp(0.55 * gauss())));
    at.push([x, y, L]);
  }
  if (!at.length) return out;
  const mat = fibraMat(col), m = new THREE.InstancedMesh(fascioGeo, mat, at.length), d = new THREE.Object3D(), ha = Math.atan2(hd[1], hd[0]);
  at.forEach(([x, y, L], k) => {
    d.position.set(x, y0 + y, z0 + alza(x, y)); d.rotation.set((rnd() - 0.5) * 0.16, (dir < 0 ? Math.PI : 0) + (rnd() - 0.5) * 0.16, 0); d.rotateZ(ha + Math.floor(rnd() * 4) * Math.PI / 2 + (rnd() - 0.5) * 0.35);
    d.scale.set(s * (0.95 + 0.35 * rnd()), s * (0.85 + 0.35 * rnd()), L); d.updateMatrix(); m.setMatrixAt(k, d.matrix);
  });
  m.castShadow = true; out.push(m);
  // fibre lunghe (solo cerniera): strisce che si assottigliano e si piegano in fuori; peluria fra i fasci
  const P = [], N = [], F = [], v = (x, y, z) => new THREE.Vector3(x, y, z), tri = (p, q, r, fp, fq, fr) => { const n = q.clone().sub(p).cross(r.clone().sub(p)).normalize(); for (const [c, f] of [[p, fp], [q, fq], [r, fr]]) { P.push(c.x, c.y, c.z); N.push(n.x, n.y, n.z); F.push(...f, 0); } };
  const strand = (x, y, L, w, th, az, bend, face) => {
    let p = v(x, y0 + y, z0 + alza(x, y) - dir * 0.002), a = (rnd() - 0.5) * 0.1, prev = null; const S = 7, ax = v(Math.cos(az), Math.sin(az), 0), sd = v(-Math.sin(face), Math.cos(face), 0);
    for (let i = 0; i <= S; i++) {
      const u = i / S, t = ax.clone().multiplyScalar(Math.sin(a)).add(v(0, 0, dir * Math.cos(a))), nn = t.clone().cross(sd).normalize(), hw = w / 2 * (1 - 0.86 * u ** 1.6), ht = th / 2 * (1 - 0.8 * u), l = L * u;
      const R = [[hw, ht], [-hw, ht], [-hw, -ht], [hw, -ht]].map(([q, r]) => [p.clone().addScaledVector(sd, q).addScaledVector(nn, r), [q + r * 1.3 + w, l]]);
      if (prev) for (let j = 0; j < 4; j++) { const A = prev[j], B = prev[(j + 1) % 4], C = R[(j + 1) % 4], D = R[j]; tri(A[0], B[0], C[0], A[1], B[1], C[1]); tri(A[0], C[0], D[0], A[1], C[1], D[1]); }
      prev = R; p = p.clone().addScaledVector(t, L / S); a += bend / S * (0.5 + u);
    }
  };
  if (hinge || lunghe) {
    const n = lunghe ? 5 + Math.floor(rnd() * 5) : dir > 0 ? Math.min(9, 2 + Math.round(area * 1e4 / 16)) : 2, back = Math.atan2(-hd[1], -hd[0]);
    for (let i = 0; i < n; i++) {
      const [x, y] = at[Math.floor(rnd() * at.length)], az = back + (rnd() - 0.5) * 2.4, L = (dir > 0 ? 0.045 : 0.025) + (dir > 0 ? 0.085 : 0.03) * rnd() ** 1.5, bend = 0.1 + 0.6 * rnd(), face = rnd() * 3.14;
      for (let j = 0, c = 1 + Math.floor(rnd() * 3); j < c; j++) strand(x + (rnd() - 0.5) * 0.006, y + (rnd() - 0.5) * 0.006, L * (1 - 0.35 * j * rnd()), 0.0022 + 0.0035 * rnd(), 0.0010 + 0.0012 * rnd(), az + (rnd() - 0.5) * 0.5, bend + (rnd() - 0.5) * 0.3, face + (rnd() - 0.5) * 0.6);
    }
  }
  for (let i = 0, n = Math.min(90, Math.round(at.length * (hinge ? 0.22 : 0.5))); i < n; i++) {
    const [x, y, L] = at[Math.floor(rnd() * at.length)], az = rnd() * 6.283, tl = 0.15 + 0.7 * rnd(), l = (hinge ? 0.006 : 0.003) + 0.010 * rnd() ** 2, w = 0.0004 + 0.0005 * rnd(), p = v(x + (rnd() - 0.5) * s, y0 + y + (rnd() - 0.5) * s, z0 + alza(x, y) + dir * L * (0.3 + 0.5 * rnd())), sd = v(-Math.sin(az), Math.cos(az), 0).multiplyScalar(w), e = p.clone().add(v(Math.cos(az) * Math.sin(tl), Math.sin(az) * Math.sin(tl), dir * Math.cos(tl)).multiplyScalar(l));
    tri(p.clone().add(sd), p.clone().sub(sd), e, [0, 0.012], [w * 2, 0.012], [w, 0.02]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('fq', new THREE.Float32BufferAttribute(F, 3));
  const h = new THREE.Mesh(g, mat); h.castShadow = hinge; h.userData.fili = true; out.push(h);
  return out;
}
