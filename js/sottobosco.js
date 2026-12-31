// Taglio 3D — sottobosco: piante giovani, cespugli di nocciolo, erbe, ortiche, mirtilli e felci fra le piante grosse del bosco (bosco.js).
// Le piante giovani sono fatte coi rametti delle stesse specie: un fusto sottile appena storto, i rami e le foglie, tutte insieme in poche
// mesh. Ognuna si può piegare alla base: la schiaccia la pianta che cade, la scosta chi passa. Erbe: scansioni Poly Haven (CC0) alleggerite
// (scripts/sottobosco.py). Quante sono e dove crescono è a caso; le misure sono stime da boschi misti di mezza montagna.
import * as THREE from 'three';
import { SKY_GLSL, TURN } from './luce.js';
import { isBroad, sprayTexture, branchColor } from './chioma.js';
const V = THREE.Vector3, m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new V(), v2 = new V(), s3 = new V(), X = new V(), Y = new V(), Z = new V(), AX = new V(1, 0, 0), AY = new V(0, 1, 0), col = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const cl = (x, a, b) => Math.max(a, Math.min(b, x));

// luce del cielo nei vertici per le piante basse (y in su): prevale quella che viene dall'alto; vicino a terra ce n'è meno
function luceBassa(sh, erba) {
  Object.assign(sh.uniforms, TURN); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + SKY_GLSL).replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec3 nn = normalize(mat3(instanceMatrix) * normal); nn *= nn.y < 0.0 ? -1.0 : 1.0; vColor.rgb *= skyD(normalize(mat3(modelMatrix) * (nn * 0.6 + vec3(0.0, 0.65, 0.0))))${erba ? ' * (0.42 + 0.58 * smoothstep(0.0, 0.14, position.y * length(instanceMatrix[1].xyz)))' : ''}; }`);
}
const mats = {}, foglia = (k) => {
  if (mats[k]) return mats[k]; const m = mats[k] = new THREE.MeshBasicMaterial({ map: sprayTexture(k), alphaTest: 0.42, side: THREE.DoubleSide }); m.onBeforeCompile = (sh) => luceBassa(sh, false); m.customProgramCacheKey = () => 'bassa'; return m;
};
let legnoM = null; const legno = () => { if (!legnoM) { legnoM = new THREE.MeshBasicMaterial({ color: 0xffffff }); legnoM.onBeforeCompile = (sh) => luceBassa(sh, false); legnoM.customProgramCacheKey = () => 'bassaL'; } return legnoM; };
// fusto alto 1 e di raggio 1 alla base, un po' storto; ramo lungo 1 lungo x
let fustoG = null, ramoG = null, cartaG = null;
function geo() {
  if (fustoG) return; fustoG = new THREE.CylinderGeometry(0.2, 1, 1, 6, 7, true).translate(0, 0.5, 0); const p = fustoG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + storto(y)); } fustoG.computeVertexNormals();
  ramoG = new THREE.CylinderGeometry(0.3, 1, 1, 3, 1, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0); cartaG = new THREE.PlaneGeometry(0.7, 1).translate(0, 0.5, 0);
}
const storto = (y) => 2.4 * Math.sin(y * 3.4) * y; // in raggi del fusto

export class Sottobosco {
  // o: { mobile, rand, blobGeo, blobMat }
  constructor(o) { this.o = o; this.g = new THREE.Group(); this.piante = []; this.mesh = []; this.erbe = null; }
  svuota() { this.g.traverse((x) => { if (x.isInstancedMesh) x.dispose(); }); this.g.clear(); this.piante = []; this.mesh = []; }
  // trees: piante grosse [{x, z, d}]; kinds: specie del bosco; felci: { geo, mat } o null
  semina(trees, kinds, felci) {
    geo(); this.svuota(); const R = this.o.rand, mob = this.o.mobile, free = (x, z, d) => trees.every((t) => Math.hypot(t.x - x, t.z - z) > d + t.d / 200), qui = [];
    const posto = (dT, dP, l0, l1) => { for (let i = 0; i < 60; i++) { const a = R() * 6.283, l = l0 + (l1 - l0) * Math.pow(R(), 0.8), x = Math.cos(a) * l, z = Math.sin(a) * l; if (free(x, z, dT) && qui.every(([a, b]) => Math.hypot(a - x, b - z) > dP)) { qui.push([x, z]); return [x, z]; } } return null; };
    // piante giovani: rinnovazione delle specie che ci sono attorno, soprattutto quelle che sopportano l'ombra
    const ombra = { 0: 2, 1: 3, 2: 0.6, 3: 0.3, 4: 1.2, 5: 1.6, 6: 0.8, 7: 0.3, 8: 0.7, 9: 0.4, 10: 2, 11: 0.8 }, W = [0, 1, 10, ...kinds], peso = W.map((k) => ombra[k]), tot = peso.reduce((a, b) => a + b, 0);
    const specie = () => { let u = R() * tot; for (let i = 0; i < W.length; i++) if ((u -= peso[i]) <= 0) return W[i]; return W[0]; };
    for (let i = 0, n = mob ? 18 : 26; i < n; i++) { const alta = i % 3 === 0, p = posto(alta ? 2.0 : 1.5, alta ? 1.7 : 1.1, alta ? 3 : 2.3, 13); if (p) this.piante.push(this.giovane(p[0], p[1], specie(), alta ? 1.8 + 3 * R() : 0.45 + 1.1 * R(), (R() - 0.5) * 0.16, R() * 6.283)); }
    // nocciolo: ceppaie di molti polloni che si aprono in fuori
    for (let i = 0, n = mob ? 2 : 3; i < n; i++) { const p = posto(2.2, 2.0, 3.6, 12); if (!p) continue; const a0 = R() * 6.283, N = 5 + 3 * R() | 0; for (let j = 0; j < N; j++) { const a = a0 + 6.283 * (j + 0.6 * R()) / N, b = 0.05 + 0.1 * R(); this.piante.push(this.giovane(p[0] + b * Math.cos(a), p[1] + b * Math.sin(a), 'nocciolo', 1.7 + 2.2 * R(), 0.1 + 0.32 * R(), a)); this.piante[this.piante.length - 1].primo = j === 0; } }
    this.monta(); this.semeErbe(free, felci);
  }
  // una pianta giovane alta h che pende di lean (rad) verso a: { x, z, h, r, F: fusto, B: rami, C: foglie } rispetto alla sua base
  giovane(x, z, k, h, lean, a) {
    const R = this.o.rand, noc = k === 'nocciolo', K = noc ? 6 : k, ab = k === 0, pino = k === 3, broad = noc || isBroad(k), r = (broad ? 0.0034 : 0.005) * h + 0.0035, B = [], C = [], gi = R() * 6.283, tinta = 0.82 + 0.34 * R();
    q2.setFromAxisAngle(v.set(Math.sin(a), 0, -Math.cos(a)), lean); // pende verso (cos a, sin a)
    const su = (y, o) => o.set(Math.cos(gi) * storto(y / h) * r, y, -Math.sin(gi) * storto(y / h) * r).applyQuaternion(q2);
    const carta = (P, ph, giu, roll, s, t) => { // rametto: parte da P, va verso ph (in piano) e scende di giu
      Y.set(Math.cos(ph), 0, Math.sin(ph)); X.set(-Math.sin(ph), 0, Math.cos(ph)); Z.set(0, 1, 0); m4.makeBasis(X, Y, Z); q.setFromRotationMatrix(m4).multiply(q2b.setFromAxisAngle(AY, roll)).multiply(q2b.setFromAxisAngle(AX, Math.atan(-giu)));
      const kk = tinta * (0.5 + 0.55 * t) * (0.85 + 0.3 * R()); C.push([new THREE.Matrix4().compose(P, q, s3.setScalar(s)), kk * (0.94 + 0.16 * R()), kk, kk * 0.95]);
    };
    const ramo = (y, ph, L, sl, rr) => { const P = su(y, new V()); v.set(Math.cos(ph), sl, Math.sin(ph)).normalize(); q.setFromUnitVectors(AX, v); B.push(new THREE.Matrix4().compose(P, q, s3.set(L * Math.hypot(1, sl), rr, rr))); return (t) => new V(P.x + Math.cos(ph) * L * t, P.y + sl * L * t, P.z + Math.sin(ph) * L * t); };
    if (ab || pino) {
      // palchi ogni 20-32 cm (la crescita di un anno), rami corti in cima e lunghi in basso; nell'abete qualche ramo più corto anche fra un palco e l'altro
      for (let y = h * 0.1 + 0.1 * R(), mezzo = false; y < h * 0.96; y += (0.085 + 0.025 * h) * (0.8 + 0.4 * R()), mezzo = !mezzo && !pino) { if (pino) y += 0.085 + 0.025 * h; const n = pino ? 3 : mezzo ? 2 : 4 + (R() < 0.5 ? 1 : 0), ph0 = R() * 6.283, L = (0.1 + 0.36 * (h - y)) * (0.85 + 0.3 * R()) * (h > 2.5 && y < 0.2 * h ? 0.75 : 1) * (mezzo ? 0.55 : 1); for (let j = 0; j < n; j++) { const ph = ph0 + 6.283 * j / n + 0.4 * (R() - 0.5), sl = 0.28 - 0.35 * (1 - y / h) + 0.12 * R(), P = ramo(y, ph, L, sl, 0.0016 + 0.004 * L);
        if (pino) { carta(P(0.45), ph, -sl - 0.3, (R() - 0.5) * 1.6, Math.min(0.32, 0.1 + 0.8 * L), 0.8); if (L > 0.35) carta(P(0.72), ph + 0.8 * (R() - 0.5), -sl, (R() - 0.5) * 2, 0.24, 1); }
        else { carta(P(0.04), ph, -sl, (R() - 0.5) * 0.4, Math.min(0.62, 1.04 * L), 0.75); if (L > 0.34) for (const sd of [-1, 1]) carta(P(0.42 + 0.2 * R()), ph + sd * (0.62 + 0.2 * R()), 0.12 - sl, (R() - 0.5) * 0.5, Math.min(0.42, 0.62 * L), 0.65); if (L > 0.62) carta(P(0.62), ph, -sl, (R() - 0.5) * 0.4, 0.5 * L, 1); } } }
      carta(su(h * 0.9, new V()), R() * 6.283, -7, 0, 0.12 * h + 0.06, 1); carta(su(h * 0.9, new V()), R() * 6.283, -7, 1.57, 0.12 * h + 0.06, 1);
    } else {
      const y0 = (noc ? 0.3 : 0.22) * h, n = Math.round((noc ? 5 : 6) + 3.1 * h); let ph = R() * 6.283;
      for (let i = 0; i < n; i++) { const t = (i + 0.5 * R()) / n, y = y0 + (h * 0.97 - y0) * t; ph += 2.4 + 0.5 * (R() - 0.5); const L = (0.1 + 0.17 * h * Math.sin(Math.PI * cl(0.25 + 0.72 * t, 0, 1))) * (0.8 + 0.4 * R()), sl = 0.25 + 0.55 * t + 0.2 * R(), P = ramo(y, ph, L, sl, 0.0013 + 0.0035 * L), s = 0.36 + 0.13 * R();
        carta(P(0.55), ph, -sl * 0.6 + 0.25, (R() - 0.5) * 0.7, s, 0.6 + 0.4 * t); if (L > 0.22) carta(P(0.35), ph + (R() < 0.5 ? 1 : -1) * (0.7 + 0.4 * R()), 0.1 - 0.4 * sl, (R() - 0.5) * 0.9, s * 0.85, 0.5 + 0.3 * t); }
      carta(su(h * 0.93, new V()), ph + 2, -1.6, (R() - 0.5), 0.36, 1);
    }
    m4.compose(v.set(0, 0, 0), q2, s3.set(1, 1, 1)); m5.makeRotationY(gi); const F = m4.clone().multiply(m5).multiply(new THREE.Matrix4().makeScale(r, h, r));
    return { x, z, h, r, k: K, noc, F, B, C, a: [0, 0], giu: 0, vis: true, sp: k };
  }
  // tutte le piante giovani in poche mesh: fusti, rami e una per specie di foglie. Ognuna sa quali pezzi sono suoi
  monta() {
    const L = this.piante; if (!L.length) return; const nB = L.reduce((a, p) => a + p.B.length, 0), F = new THREE.InstancedMesh(fustoG, legno(), L.length), B = new THREE.InstancedMesh(ramoG, legno(), nB), perK = new Map(); let ib = 0;
    for (const p of L) { if (!perK.has(p.k)) perK.set(p.k, 0); perK.set(p.k, perK.get(p.k) + p.C.length); }
    const Fm = this.met(F), Bm = this.met(B), Cm = new Map([...perK].map(([k, n]) => [k, { M: this.met(new THREE.InstancedMesh(cartaG, foglia(k), n)), i: 0 }]));
    L.forEach((p, i) => {
      const base = m4.makeTranslation(p.x, 0, p.z).clone(), put = (S, j, M) => m5.multiplyMatrices(base, M).toArray(S.m0, 16 * j); col.set(p.noc ? 0x6a5a44 : p.k === 1 || p.k === 10 ? 0x625a4c : branchColor(p.k)).multiplyScalar(0.55);
      put(Fm, i, p.F); F.setColorAt(i, col); const b0 = ib; for (const M of p.B) { put(Bm, ib, M); B.setColorAt(ib++, col); } const c = Cm.get(p.k), c0 = c.i; for (const [M, r, g, b] of p.C) { put(c.M, c.i, M); c.M.I.setColorAt(c.i++, col.setRGB(r, g, b)); }
      p.pezzi = [[Fm, i, i + 1], [Bm, b0, ib], [c.M, c0, c.i]]; p.B = p.C = p.F = null;
    });
    for (const S of this.mesh) { S.I.instanceMatrix.array.set(S.m0); S.I.instanceMatrix.needsUpdate = true; S.I.frustumCulled = false; this.g.add(S.I); }
    const S = L.filter((p) => !p.noc || p.primo), O = new THREE.InstancedMesh(this.o.blobGeo, this.ombraM || (this.ombraM = Object.assign(this.o.blobMat.clone(), { opacity: 0.55 })), S.length); S.forEach((p, i) => { const w = p.noc ? 1.5 : 0.22 + 0.2 * p.h; O.setMatrixAt(i, m4.compose(v.set(p.x, 0.003, p.z), q.identity(), s3.set(w, 1, w))); }); O.frustumCulled = false; this.g.add(O);
  }
  met(I) { const S = { I, m0: new Float32Array(16 * I.count) }; this.mesh.push(S); return S; }
  // rimette al loro posto i pezzi di una pianta, piegata di p.a (rad, verso x e verso z) attorno alla base; nascosta: grande zero
  piega(p) {
    const a = Math.hypot(p.a[0], p.a[1]); if (a > 1e-4) q.setFromAxisAngle(v.set(p.a[1] / a, 0, -p.a[0] / a), a); else q.identity(); m4.makeTranslation(p.x, 0, p.z); const u = cl((p.giu - 0.5) / 0.9, 0, 1); if (u > 0) m4.multiply(m5.makeScale(1, 1 - 0.72 * u * u * (3 - 2 * u), 1)); // sotto il fusto anche i rami si schiacciano a terra
    m4.multiply(m5.makeRotationFromQuaternion(q)).multiply(m5.makeTranslation(-p.x, 0, -p.z));
    for (const [S, i0, i1] of p.pezzi) { const A = S.I.instanceMatrix.array; for (let i = i0; i < i1; i++) (p.vis ? m5.fromArray(S.m0, 16 * i).premultiply(m4) : ZERO).toArray(A, 16 * i); S.I.instanceMatrix.needsUpdate = true; }
  }
  // La pianta che cade le schiaccia. L: punti lungo il fusto [{ h, p, v }] (mondo), o: { r(h), chioma(h), c0 }, back: dal mondo al bosco
  // chi: la pianta che le ha schiacciate; se si ricomincia da quella, tornano su
  schiaccia(L, o, back, chi) {
    for (const p of this.piante) {
      if (!p.vis || p.giu > 1.5) continue; let need = p.giu, dx = 0, dz = 0;
      for (const S of L) {
        const [x, z] = back(S.p.x, S.p.z), lx = p.x - x, lz = p.z - z, rf = o.r(S.h), rc = S.h > o.c0 ? 0.5 * o.chioma(S.h) : 0, l = Math.hypot(lx, lz); if (l > Math.max(rf + 0.25, rc) + 0.2) continue;
        const nudo = l < rf + 0.45, y = S.p.y - (nudo ? rf : 0.7 * Math.sqrt(Math.max(0, rc * rc - l * l))); if (y >= p.h) continue; const n = Math.min(nudo ? 1.52 : 1.2, Math.acos(cl(y / p.h, 0.03, 1)));
        if (n > need) { need = n; const [vx, vz] = back(S.p.x + S.v.x, S.p.z + S.v.z), sl = Math.hypot(vx - x, vz - z) || 1; dx = (vx - x) / sl + 0.6 * lx / Math.max(l, 0.2); dz = (vz - z) / sl + 0.6 * lz / Math.max(l, 0.2); }
      }
      if (need > p.giu + 0.004) { const l = Math.hypot(dx, dz) || 1; if (!p.dir) p.dir = [dx / l, dz / l]; p.giu = need; p.chi = chi; p.a = [p.dir[0] * need, p.dir[1] * need]; this.piega(p); }
    }
  }
  // chi passa le scosta; poi tornano su. x, z: dove sta chi taglia (nel bosco)
  tick(dt, x, z) {
    for (const p of this.piante) {
      if (!p.vis || p.giu > 0.02) continue; const lx = p.x - x, lz = p.z - z, l = Math.hypot(lx, lz), k = l < 0.55 ? 1.0 * (1 - l / 0.55) : 0; if (!k && !p.mossa) continue;
      const tx = k ? lx / Math.max(l, 0.05) * k : 0, tz = k ? lz / Math.max(l, 0.05) * k : 0, e = 1 - Math.exp(-dt / (k ? 0.12 : 0.4)); p.a[0] += (tx - p.a[0]) * e; p.a[1] += (tz - p.a[1]) * e; p.mossa = k > 0 || Math.hypot(p.a[0], p.a[1]) > 0.004; if (!p.mossa) p.a = [0, 0]; this.piega(p);
    }
  }
  // Fra la telecamera (cx, cz) e quello che si guarda (lx, lz) le piante giovani spariscono; coordinate del bosco
  sgombra(cx, cz, lx, lz) {
    const dx = lx - cx, dz = lz - cz, L2 = dx * dx + dz * dz || 1;
    for (const p of this.piante) { if (p.via) continue; const x = p.x - cx, z = p.z - cz, k = cl((x * dx + z * dz) / L2, 0, 1), vis = Math.hypot(x - dx * k, z - dz * k) > 0.25 + 0.17 * p.h * (p.giu > 1 ? 0.5 : 1); if (vis !== p.vis) { p.vis = vis; this.piega(p); } }
  }
  // toglie quelle che danno fastidio dove si lavora il fusto a terra. dove(x, z): coordinate del bosco
  togli(dove, chi) {
    for (const p of this.piante) if (!p.via && (dove(p.x, p.z) || p.giu > 0.5 && dove(p.x + p.a[0] * 0.5 * p.h, p.z + p.a[1] * 0.5 * p.h))) { p.via = true; p.vis = false; p.chi = chi; this.piega(p); }
    this.g.traverse((I) => { if (!I.userData.erba) return; let c = false; for (let i = 0; i < I.count; i++) { I.getMatrixAt(i, m4); const e = m4.elements; if (e[0] === 0 && e[1] === 0 && e[2] === 0) continue; if (dove(e[12], e[14])) { (I.userData.tolte = I.userData.tolte || []).push([i, chi, m4.clone()]); I.setMatrixAt(i, ZERO); c = true; } } if (c) I.instanceMatrix.needsUpdate = true; });
  }
  // la pianta chi torna in piedi: anche quello che aveva schiacciato o che si era tolto per farla a pezzi
  rialza(chi) {
    for (const p of this.piante) if (p.chi === chi && chi) { p.giu = 0; p.a = [0, 0]; p.dir = p.chi = null; p.via = false; p.vis = true; this.piega(p); }
    this.g.traverse((I) => { const T = I.userData.tolte; if (!T || !T.length) return; I.userData.tolte = T.filter(([i, c, M]) => { if (c !== chi) return true; I.setMatrixAt(i, M); return false; }); I.instanceMatrix.needsUpdate = true; });
  }
  // ostacoli per chi cammina: solo i fusti più grossi, in piedi
  spinge(p, R) { for (const t of this.piante) { if (t.via || t.giu > 0.8 || t.r < 0.012) continue; const dx = p[0] - t.x, dz = p[1] - t.z, d = Math.hypot(dx, dz), m = t.r + R * 0.7; if (d < m && d > 1e-6) { p[0] = t.x + dx * m / d; p[1] = t.z + dz * m / d; } } }
  // erbe a gruppi: [tipo, gruppi, quante per gruppo, larghezza del gruppo, distanza dai fusti, grandezza]
  semeErbe(free, felci) {
    const R = this.o.rand, mob = this.o.mobile, k = mob ? 0.6 : 1, tipi = [];
    if (this.erbe) tipi.push(['erba', 18, 7, 1.1, 0.8, [0.8, 0.8]], ['ortica', 3, 9, 0.9, 1.5, [0.6, 0.5]], ['ranuncolo', 7, 8, 0.8, 1.0, [0.8, 0.6]], ['mirtillo', 9, 7, 0.9, 1.2, [0.7, 0.6]], ['romice', 10, 1.4, 0.5, 1.2, [0.8, 0.7]]);
    if (felci) tipi.push(['felce', 13, 2.8, 1.6, 1.5, [0.8, 1]]);
    for (const [nome, gruppi, per, largo, via, [g0, g1]] of tipi) {
      const F = nome === 'felce' ? felci : this.erbe, G = nome === 'felce' ? felci.geo : F[nome], at = [];
      for (let i = 0; i < Math.max(1, Math.round(gruppi * (nome === 'felce' && mob ? 0.65 : k))); i++) { const a = R() * 6.283, l = 2.2 + 11.5 * Math.pow(R(), 0.7), x = Math.cos(a) * l, z = Math.sin(a) * l; for (let j = 0, n = Math.max(1, Math.round(per * (0.6 + 0.8 * R()))); j < n; j++) { const u = R() * 6.283, w = largo * Math.sqrt(R()), X1 = x + Math.cos(u) * w, Z1 = z + Math.sin(u) * w; if (free(X1, Z1, via)) at.push([X1, Z1]); } }
      G.forEach((geo, gi) => { const L = at.filter((_, i) => i % G.length === gi); if (!L.length) return; const I = new THREE.InstancedMesh(geo, F.mat, L.length); I.userData.erba = true; L.forEach(([x, z], i) => { q.setFromEuler(eu.set((R() - 0.5) * 0.24, R() * 6.283, (R() - 0.5) * 0.24)); I.setMatrixAt(i, m4.compose(v.set(x, -0.008, z), q, s3.setScalar(g0 + g1 * R()))); const t = 0.72 + 0.5 * R(); I.setColorAt(i, col.setRGB(t * (0.92 + 0.2 * R()), t, t * 0.95)); }); I.frustumCulled = false; this.g.add(I); });
    }
  }
}
// erbe e felci: luce del cielo nei vertici, niente riflessi
export function erbaMat(map, alphaTest) { const m = new THREE.MeshBasicMaterial({ map, alphaTest, side: THREE.DoubleSide }); m.onBeforeCompile = (sh) => luceBassa(sh, true); m.customProgramCacheKey = () => 'erbe'; return m; }
const q2b = new THREE.Quaternion(), eu = new THREE.Euler();
// erbe: { nome: [geometrie], mat }
export async function caricaErbe(tex) {
  const J = await (await fetch('model/sottobosco.json')).json(), b = (s) => { const u = atob(s), a = new Uint8Array(u.length); for (let i = 0; i < a.length; i++) a[i] = u.charCodeAt(i); return a.buffer; };
  const t = tex('tex/sottobosco.webp', true, false); t.flipY = false; const O = { mat: erbaMat(t, 0.38) };
  for (const n of Object.keys(J)) O[n] = J[n].map((o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(b(o.p)), (x) => x / 20000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int8Array(b(o.o)), (x) => x / 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(new Uint16Array(b(o.u)), (x) => x / 65535), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b(o.i)), 1)); return g; });
  return O;
}
