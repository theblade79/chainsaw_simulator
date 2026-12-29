// L'operatore: chi tiene la motosega.
// Le mani sono rigide con le impugnature (guanti già in presa, trovati per contatto sulla motosega vera); il resto del corpo si
// adatta. La postura (bacino, busto, spalle, gomiti, giro della mano sul tubo) viene da una tabella calcolata prima: per ogni
// posizione della motosega quella che tiene polsi, gomiti e schiena più vicini alle posizioni comode. Il corpo ha un peso: segue
// la tabella con un attimo di ritardo, e i piedi restano dove sono finché non serve un passo.
// Corpo, testa e casco: Microsoft Rocketbox (MIT). Mano di partenza dei guanti: @webxr-input-profiles/assets (MIT).
import * as THREE from 'three';

const V = THREE.Vector3, Q = THREE.Quaternion, RD = Math.PI / 180, UP = new V(0, 1, 0);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (t) => t * t * (3 - 2 * t), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const B = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'L Clavicle', 'L UpperArm', 'L Forearm', 'L ForeTwist', 'L Thigh', 'L Calf', 'L Foot', 'L Toe0',
  'R Clavicle', 'R UpperArm', 'R Forearm', 'R ForeTwist', 'R Thigh', 'R Calf', 'R Foot', 'R Toe0', 'L Hand', 'L Fore', 'R Hand', 'R Fore'];
const IB = Object.fromEntries(B.map((k, i) => [k, i]));
// parametri della postura: bacino (rispetto alla motosega), altezza, verso, busto avanti, di lato, torsione, giro della mano sinistra
// sul tubo, gomiti (0 = giù, 90 = in fuori), spalle, piedi (punta rispetto al bacino: a sinistra e in avanti)
const NP = 16, [PX, PZ, PH, YAW, LEAN, SIDE, TWIST, ROLL, EL, ER, CL, CR, LA, LF, RA, RF] = [...Array(NP).keys()];

const _iq = new Q(), _g = new THREE.Matrix4(), _me = new THREE.Matrix4();
const _m = new THREE.Matrix4(), _a = new V(), _b = new V(), _c = new V(), _d = new V(), _e = new V(), _q = new Q(), _x = new V(), _y = new V(), _z = new V(), one = new V(1, 1, 1);
// rotazione che porta x su a e y sulla parte di b perpendicolare ad a
function frameQ(a, b, out) {
  _x.copy(a).normalize(); _y.copy(b).addScaledVector(_x, -_x.dot(b)).normalize(); _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
const aa = (ax, ang, out = new Q()) => out.setFromAxisAngle(ax, ang);

export class Operatore {
  constructor(scene) {
    this.scene = scene; this.ready = false; this.on = false; this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    this.u = { aoW: { value: new THREE.Vector4(0, 0, 1, 0) }, fade: { value: 1 }, near: { value: 1 }, gas: { value: 0 }, open: { value: 0 }, clip: { value: 0 }, capo: { value: 1 }, arti: { value: 0 } };
    this.p = new Float64Array(NP); this.v = new Float64Array(NP); this.t = new Float64Array(NP); this.time = 0; this.live = false; this.gas = 0; this.still = 0;
    this.feet = { L: { x: 0, z: 0, d: 0, s: 1, fx: 0, fz: 0, fd: 0, T: 0.3, up: 0 }, R: { x: 0, z: 0, d: 0, s: 1, fx: 0, fz: 0, fd: 0, T: 0.3, up: 0 } };
    this.dirs = {}; this.dt = 0; this.adj = { L: new THREE.Matrix4(), R: new THREE.Matrix4() }; this.C = new THREE.Matrix4(); this.base = [0, 0.076]; this.R = {}; this.H = {}; for (const k of B) { this.R[k] = new Q(); this.H[k] = new V(); }
  }

  // Cambia motosega: i guanti sono stati chiusi sulle impugnature di una Stihl 044; TL e TR le portano su quelle nuove (matrici per righe). C
  // porta la 044 dove avrebbe le mani negli stessi punti: con quella si legge la tabella delle posture. base: quanto pende la barra (rad) e quanto
  // è alto il suo asse quando la motosega sta posata a terra
  presa(TL, TR, base) { if (TL) { this.adj.L.set(...TL); this.adj.R.set(...TR); this.base = base; } if (!this.rest) return;
    const a = this.rest.L.W, b = this.rest.R.W, A = a.clone().applyMatrix4(this.adj.L), B = b.clone().applyMatrix4(this.adj.R), m = a.clone().add(b).multiplyScalar(0.5), M = A.clone().add(B).multiplyScalar(0.5), g = Math.atan2(A.y - B.y, A.x - B.x) - Math.atan2(a.y - b.y, a.x - b.x);
    this.C.makeRotationZ(g).setPosition(M).multiply(_m.makeTranslation(-m.x, -m.y, -m.z)); const c = this.carry0 || (this.carry0 = { pos: this.carry.pos.clone(), rot: this.carry.rot.clone() }); _m.compose(c.pos, c.rot, one).multiply(this.C.clone().invert()).decompose(this.carry.pos, this.carry.rot, new V()); this.live = false; }

  // get(percorso): legge un file json; tex(percorso, colore): trama con l'origine in alto
  async load(get, tex) {
    const H = await get('model/operatore.json'), bin = atob(H.dati), buf = new ArrayBuffer(bin.length), by = new Uint8Array(buf); for (let i = 0; i < bin.length; i++) by[i] = bin.charCodeAt(i); H.dati = null;
    const A = (d, T) => new T(buf, d[0], d[1]), v3 = (a) => new V(...a), m3 = (a) => new Q().setFromRotationMatrix(_m.set(a[0][0], a[0][1], a[0][2], 0, a[1][0], a[1][1], a[1][2], 0, a[2][0], a[2][1], a[2][2], 0, 0, 0, 0, 1));
    this.H0 = Object.fromEntries(Object.entries(H.H0).map(([k, a]) => [k, v3(a)]));
    for (const s of 'LR') this.H0[s + ' ForeTwist'] = this.H0[s + ' Forearm'];
    this.tab = { gx: H.tab.gx, gy: H.tab.gy, ga: H.tab.ga, t: A(H.tab.t, Float32Array) }; this.tabP = { gh: H.tabP.gh, gf: H.tabP.gf, t: A(H.tabP.t, Float32Array) }; { const M = new THREE.Matrix4().set(...H.porta.M), c = this.carry = { p: H.porta.p, pos: new V(), rot: new Q() }; M.decompose(c.pos, c.rot, new V()); } this.ky = H.ky;
    const h = this.H0, d = (a, b) => h[a].distanceTo(h[b]);
    this.La = d('L UpperArm', 'L Forearm'); this.Lb = d('L Forearm', 'L Hand'); this.Lc = d('L Thigh', 'L Calf'); this.Ld = d('L Calf', 'L Foot'); this.hMax = h.Pelvis.y - 0.012;
    // riposo di braccia e gambe
    this.rest = {};
    for (const s of 'LR') {
      const sg = s === 'L' ? 1 : -1, u0 = new V().subVectors(h[s + ' Forearm'], h[s + ' UpperArm']), f0 = new V().subVectors(h[s + ' Hand'], h[s + ' Forearm']), n0 = new V().crossVectors(u0, f0);
      const t0 = new V(0, 0, 1), fn = f0.clone().normalize(); t0.addScaledVector(fn, -t0.dot(fn)).normalize();
      const l0 = new V().subVectors(h[s + ' Calf'], h[s + ' Thigh']), c0 = new V().subVectors(h[s + ' Foot'], h[s + ' Calf']), m0 = new V().crossVectors(l0, c0);
      const g = H.presa[s], Rg = m3(g.bR);
      this.rest[s] = { sg, up: frameQ(u0, n0, new Q()).invert(), fo: frameQ(f0, n0, new Q()).invert(), th: frameQ(l0, m0, new Q()).invert(), ca: frameQ(c0, m0, new Q()).invert(), t0,
        W: v3(g.W), Rh: m3(g.R), palmo: g.palmo && { c: v3(g.palmo.c), n: v3(g.palmo.n), f: v3(g.palmo.f) }, asse: g.asse && v3(g.asse).normalize(), centro: g.centro && v3(g.centro), bW: v3(g.bW),
        cu: frameQ(new V(0, -1, 0).applyQuaternion(Rg), new V(0, 0, -sg).applyQuaternion(Rg), new Q()).invert(), foot: new V().subVectors(h[s + ' Foot'], h[s + ' Toe0']), toeY: h[s + ' Toe0'].y };
    }
    {
      // rotazione R vista allo specchio (x cambia segno), con la terna della mano che resta destrorsa
      const S = new THREE.Matrix4().makeScale(-1, 1, 1), B = new THREE.Matrix4().makeScale(1, 1, -1), mir = (q) => new Q().setFromRotationMatrix(new THREE.Matrix4().makeRotationFromQuaternion(q).premultiply(S).multiply(B)), mv = (v) => new V(-v.x, v.y, v.z), g = H.presa.L, L = this.rest.L, Rg = mir(m3(g.bR));
      this.rest.R2 = { ...this.rest.R, W: mv(L.W), Rh: mir(L.Rh), asse: mv(L.asse), centro: mv(L.centro), bW: mv(L.bW), cu: frameQ(new V(0, -1, 0).applyQuaternion(Rg), new V(0, 0, 1).applyQuaternion(Rg), new Q()).invert() };
      // terna della presa: asse del manico, riferimento fisso
      for (const k of ['L', 'R2']) { const r = this.rest[k], w = new V(0, 1, 0); w.addScaledVector(r.asse, -w.dot(r.asse)).normalize(); r.terna = new Q().setFromRotationMatrix(_m.makeBasis(r.asse, w, new V().crossVectors(r.asse, w))).invert(); }
    }
    // ossa: le matrici si scrivono direttamente, senza gerarchia
    this.bones = B.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    this.skel = new THREE.Skeleton(this.bones, B.map(() => new THREE.Matrix4()));
    const T = await Promise.all([tex('tex/op_giacca_col.jpg', true), tex('tex/op_giacca_nor.jpg'), tex('tex/op_testa_col.jpg', true), tex('tex/op_testa_nor.jpg'), tex('tex/op_casco_col.jpg', true), tex('tex/op_casco_nor.jpg'), tex('tex/op_rete.png', true), tex('tex/op_guanto_col.jpg', true), tex('tex/op_guanto_nor.jpg')]);
    const mat = (o, ny = -1, k) => this.material(o, ny, k), M = {
      corpo: mat({ map: T[0], normalMap: T[1], roughness: 1 }), testa: mat({ map: T[2], normalMap: T[3], roughness: 0.62 }, -1, 3), casco: mat({ map: T[4], normalMap: T[5], roughness: 0.5 }, -1, 3),
      rete: mat({ map: T[6], transparent: true, side: THREE.DoubleSide, roughness: 0.8, depthWrite: false }, -1, 3), guantoL: mat({ map: T[7], normalMap: T[8], roughness: 0.86 }, 1, 2), guantoR2: mat({ map: T[7], normalMap: T[8], roughness: 0.86 }, 1, true), guantoR: mat({ map: T[7], normalMap: T[8], roughness: 0.86 }, 1, true) };
    for (const e of H.maglie) {
      const g = new THREE.BufferGeometry(), at = (d2, T2, k, nrm = false) => new THREE.BufferAttribute(A(d2, T2), k, nrm);
      g.setAttribute('position', at(e.pos, Float32Array, 3)); g.setAttribute('normal', at(e.nor, Int8Array, 4, true)); g.setAttribute('uv', at(e.uv, Uint16Array, 2, true));
      g.setAttribute('skinIndex', at(e.si, Uint8Array, 4)); g.setAttribute('skinWeight', at(e.sw, Uint8Array, 4, true)); g.setAttribute('ao4', at(e.ao, Uint8Array, 4, true)); g.setIndex(at(e.ix, Uint16Array, 1));
      g.setAttribute('dl', e.dl ? at(e.dl, Float32Array, 3) : new THREE.BufferAttribute(new Float32Array(e.n * 3), 3));
      if (e.ap) { g.setAttribute('ap', at(e.ap, Int16Array, 4, true)); g.setAttribute('an', at(e.an, Int8Array, 4, true)); } // mano aperta
      const m = new THREE.SkinnedMesh(g, M[e.nome]); m.name = 'operatore ' + e.nome; m.frustumCulled = false; m.castShadow = true; m.matrixAutoUpdate = false;
      m.bind(this.skel, new THREE.Matrix4()); if (e.nome === 'rete') m.renderOrder = 5;
      this.group.add(m); (this.mesh || (this.mesh = {}))[e.nome] = m;
      if (e.nome === 'guantoL') {
        // destra per i manici tondi: stesse dita allo specchio
        const q = g.clone(), P = q.attributes.position, N = q.attributes.normal, I = q.attributes.skinIndex, X = q.index.array, sw = { [IB['L Hand']]: IB['R Hand'], [IB['L Fore']]: IB['R Fore'] };
        for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); N.array[4 * i] = -N.array[4 * i]; for (let j = 0; j < 4; j++) { const v = I.array[4 * i + j]; if (sw[v] != null) I.array[4 * i + j] = sw[v]; } }
        for (let i = 0; i < X.length; i += 3) { const v = X[i]; X[i] = X[i + 1]; X[i + 1] = v; }
        q.deleteAttribute('ap'); q.deleteAttribute('an'); const t = new THREE.SkinnedMesh(q, M.guantoR2); t.name = 'operatore guantoR2'; t.frustumCulled = false; t.castShadow = true; t.matrixAutoUpdate = false; t.bind(this.skel, new THREE.Matrix4()); t.visible = false; this.group.add(t); this.mesh.guantoR2 = t;
      }
    }
    this.colpo = H.colpo; this.pose = H.pose || {}; for (const q of Object.values(this.pose)) q.M = new THREE.Matrix4().set(...q.T, 0, 0, 0, 1);
    this.presa(); this.ready = true;
  }

  // mani: 1 e 2 le mani, che restano intere anche quando il corpo svanisce; 3 testa e casco, che in prima persona non si vedono
  material(o, ny, mani) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ metalness: 0 }, o)), u = this.u;
    if (o.normalMap) m.normalScale.set(1, ny);
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { aoW: u.aoW, fadeU: mani === 3 ? u.capo : mani ? u.near : u.fade, clipU: u.clip, artiU: u.arti, gasU: u.gas, openU: u.open });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ao4; attribute vec3 dl; uniform vec4 aoW; uniform float gasU; varying float vAo4, vArto;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vAo4 = dot(ao4, aoW); vArto = ' + (mani ? '1.0' : 'smoothstep(0.25, 0.4, abs(position.x))') + '; transformed += dl * (1.0 - gasU);' + (mani === 2 ? ' transformed += ap.xyz * 0.25 * openU;' : ''));
      if (mani === 2) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ap; attribute vec4 an; uniform float openU;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = normalize(objectNormal + an.xyz * 2.0 * openU);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float fadeU, clipU, artiU; varying float vAo4, vArto;')
        // quando la telecamera gli finisce addosso o dietro sparisce a puntini, senza ordinare le trasparenze
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  // in prima persona sparisce solo quello che sta addosso alla vista: restano avambracci e mani\n  float vicino = clipU * mix(1.0, 0.55, vArto), fk = clipU > 0.0 ? min(fadeU, smoothstep(0.88 * vicino, vicino, length(vViewPosition))) : fadeU;\n  fk *= mix(1.0, vArto, artiU); // con la pianta in piedi si vedono solo le braccia\n  if (fk < 0.995 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > fk) discard;')
        .replace('#include <opaque_fragment>', 'outgoingLight *= vAo4;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'operatore' + (+mani);
    return m;
  }

  // postura dalla tabella: distanza dal tronco, altezza da terra, inclinazione della barra
  look(gx, y, a, out) {
    const T = this.tab, ax = [T.gx, T.gy, T.ga], v = [gx, y, a], i = [0, 0, 0], f = [0, 0, 0];
    for (let d = 0; d < 3; d++) { const q = ax[d], x = clamp(v[d], q[0], q[q.length - 1]); let j = 0; while (j < q.length - 2 && x > q[j + 1]) j++; i[d] = j; f[d] = (x - q[j]) / (q[j + 1] - q[j]); }
    out.fill(0); const ny = T.gy.length, na = T.ga.length;
    for (let c = 0; c < 8; c++) {
      let w = 1; const k = [0, 0, 0]; for (let d = 0; d < 3; d++) { const b = (c >> d) & 1; w *= b ? f[d] : 1 - f[d]; k[d] = i[d] + b; }
      if (w > 1e-6) { const o = ((k[0] * ny + k[1]) * na + k[2]) * NP; for (let n = 0; n < NP; n++) out[n] += w * T.t[o + n]; }
    }
    return out;
  }

  // pianta in piedi, motosega coricata sul fianco: altezza da terra e inclinazione del piano (gradi, 90 = motosega diritta)
  lookP(h, phi, out) {
    const T = this.tabP, at = (q, x) => { const v = clamp(x, q[0], q[q.length - 1]); let j = 0; while (j < q.length - 2 && v > q[j + 1]) j++; return [j, (v - q[j]) / (q[j + 1] - q[j])]; };
    let [i, f] = at(T.gh, h), [j, g] = at(T.gf, phi); const nf = T.gf.length, ph = (a, b) => T.t[(a * nf + b) * NP + PH]; out.fill(0);
    // fra in ginocchio e in piedi non ci si ferma a mezz'aria: si passa dall'una all'altra in pochi centimetri
    const net = (x) => ease(clamp((x - 0.5) / 0.22 + 0.5, 0, 1)); if (Math.max(Math.abs(ph(i, j) - ph(i + 1, j)), Math.abs(ph(i, j + 1) - ph(i + 1, j + 1))) > 0.3) f = net(f); if (Math.max(Math.abs(ph(i, j) - ph(i, j + 1)), Math.abs(ph(i + 1, j) - ph(i + 1, j + 1))) > 0.3) g = net(g);
    for (const [a, b, w] of [[i, j, (1 - f) * (1 - g)], [i + 1, j, f * (1 - g)], [i, j + 1, (1 - f) * g], [i + 1, j + 1, f * g]]) if (w > 1e-6) { const o = (a * nf + b) * NP; for (let n = 0; n < NP; n++) out[n] += w * T.t[o + n]; }
    return out;
  }

  // Pianta in piedi: postura rispetto alla motosega M, come se la barra puntasse verso +x. Fra motosega coricata (tabP) e diritta (tab) si
  // passa secondo quanto è inclinata davvero. Restituisce di quanto è girata la barra attorno alla verticale (rad)
  local(m, out) {
    const f0 = Math.atan2(m[5], m[9]), phi = f0 / RD, w = ease(clamp((phi - 62) / 26, 0, 1)), WL = this.rest.L.W, WR = this.rest.R.W, sf = Math.sin(f0), cf = Math.cos(f0);
    // barra girata in un piano inclinato: la motosega sale o scende da un capo. Conta dove sono le mani, non il muso
    const oy = m[13] + (1 - w) * 0.5 * (m[1] * (WL.x + WR.x) + (m[5] - sf) * (WL.y + WR.y) + (m[9] - cf) * (WL.z + WR.z));
    if (w < 1) this.lookP(oy, clamp(phi, -45, 62), out);
    if (w > 0) { const q = this.t2 || (this.t2 = new Float64Array(NP)); this.look(-0.25, oy, Math.asin(clamp(m[1], -1, 1)) / RD, q); for (let n = 0; n < NP; n++) out[n] = w < 1 ? out[n] + (q[n] - out[n]) * w : q[n]; }
    return Math.atan2(-m[2], m[0]);
  }

  // Postura voluta per la motosega in M (env.finta: M è già quella della tabella)
  goal(M, env, out) {
    if (!env.finta) M = _g.multiplyMatrices(M, this.C); const m = M.elements, ox = m[12], oy = m[13], oz = m[14];
    if (!env.vert) { this.look(ox + env.r, oy, Math.atan2(m[1], m[0]) / RD, out); out[PX] += ox; out[PZ] += oz; return out; }
    const eta = this.local(m, out), c = Math.cos(eta), s = Math.sin(eta), px = out[PX], pz = out[PZ];
    out[PX] = ox + c * px + s * pz; out[PZ] = oz - s * px + c * pz;
    // il verso si misura dal corpo com'è adesso, così girando attorno al fusto non fa mai un giro all'indietro
    out[YAW] = this.p[YAW] + wrap((out[YAW] - this.p[YAW]) * RD + eta) / RD;
    return out;
  }

  // il mondo è scorso di dz lungo il tronco (fusto da fare a pezzi): corpo e piedi restano dov'erano rispetto al legno
  shift(dz) { this.p[PZ] += dz; if (this.to) this.to[1] += dz; for (const f of Object.values(this.feet)) { f.z += dz; f.fz += dz; } if (this.gp) this.gp.z += dz; }

  // sistema del petto per una postura: serve a sapere dove finisce un attrezzo tenuto con le mani
  chest(p, out) {
    const H0 = this.H0, qY = aa(UP, p[YAW] * RD), left = new V(1, 0, 0).applyQuaternion(qY), front = new V(0, 0, 1).applyQuaternion(qY), bend = (q, tw = 0) => aa(UP, tw * RD).multiply(aa(left, p[LEAN] * q * RD)).multiply(aa(front, p[SIDE] * q * RD)).multiply(qY);
    const P = new V(p[PX], p[PH], p[PZ]), add = (a, b, q) => P.add(_a.copy(H0[b]).sub(H0[a]).applyQuaternion(q)); add('Pelvis', 'Spine', bend(0.46)); add('Spine', 'Spine1', bend(0.6)); add('Spine1', 'Spine2', bend(0.82, p[TWIST] * 0.45));
    return out.compose(P, bend(1, p[TWIST]), one);
  }

  // Mano su un manico tondo. T: matrice dell'attrezzo (asse x lungo il manico), h: punto sul manico (m), ro: giro attorno al manico (gradi).
  // out: { W polso, q orientamento della mano }
  // Palmo aperto contro una superficie: P punto, N normale verso fuori, F verso delle dita
  palm(P, N, F) {
    const r = this.rest.L, p = r.palmo, R = frameQ(_a.copy(N).negate(), F, new Q()).multiply(frameQ(p.n, p.f, new Q()).invert()); return { W: r.W.clone().sub(p.c).applyQuaternion(R).add(P), q: R.multiply(r.Rh), open: 1 };
  }
  grip(k, T, h, ro, out) {
    const r = this.rest[k], e = T.elements, R = new Q().setFromRotationMatrix(_m.extractRotation(T)).multiply(aa(_a.set(1, 0, 0), ro * RD)).multiply(r.terna), c = _b.copy(r.centro).applyQuaternion(R);
    out.W = new V(e[12] + e[0] * h, e[13] + e[1] * h, e[14] + e[2] * h).sub(c).add(_c.copy(r.W).applyQuaternion(R)); out.q = R.multiply(r.Rh); return out;
  }

  snap() { this.live = this.seen = false; this.rt = null; this.ka = null; this.low = 0; this.dirs = {}; }

  // messo di colpo in una postura (stacco): coi piedi già al loro posto
  place(q) { this.p.set(q); this.v.fill(0); this.rt = null; this.ka = null; this.dirs = {}; this.low = 0; for (const s of 'LR') { const g = this.footGoal(s, {}); Object.assign(this.feet[s], { x: g.x, z: g.z, d: g.d, s: 1, up: 0, pitch: 0 }); } }

  // dove dovrebbero stare i piedi (punta), in base al bacino
  footGoal(s, out, pose) {
    const fx0 = this.env && this.env.piedi && this.env.piedi[s]; if (fx0) { out.x = fx0.x; out.z = fx0.z; out.d = fx0.d; return out; } // piede in un posto preciso (nell'impugnatura posteriore)
    const p = pose || this.p, y = p[YAW] * RD, lx = Math.cos(y), lz = -Math.sin(y), fx = Math.sin(y), fz = Math.cos(y), a = p[s === 'L' ? LA : RA]; let b = p[s === 'L' ? LF : RF];
    // molto in basso si mette in ginocchio sul destro: il piede arretra di quanto basta perché il ginocchio tocchi terra
    if (s === 'R' && p[PH] < 0.52) { const e = p[PH] - 0.07, k = ease(clamp((0.52 - p[PH]) / 0.07, 0, 1)), kn = Math.sqrt(Math.max(this.Lc ** 2 - e * e, 0)) - Math.sqrt(this.Ld ** 2 - 0.0081) - 0.085; b += (kn - b) * k; }
    out.x = p[PX] + lx * a + fx * b; out.z = p[PZ] + lz * a + fz * b; out.d = p[YAW] + (s === 'L' ? 16 : -26);
    // non sotto il tronco a terra, non sulle radici della pianta
    if (this.env.wall != null) out.x = Math.min(out.x, this.env.wall);
    const T = this.env.trunk; if (T) { const dx = out.x - T.x, dz = out.z - T.z, q = Math.hypot(dx, dz) || 1, R = T.r * 1.4 + 0.08; if (q < R) { out.x = T.x + dx / q * R; out.z = T.z + dz / q * R; } }
    return out;
  }

  steps(dt) {
    // negli ultimi passi i piedi vanno già dove serviranno nella postura d'arrivo (aim); un passo già cominciato non cambia meta
    const F = this.feet, A = this.env.aim || null, goal = (s) => this.footGoal(s, {}, F[s].s < 1 ? F[s].aim : A), g = { L: goal('L'), R: goal('R') }, vx = this.v[PX], vz = this.v[PZ], V = Math.hypot(vx, vz), lead = V > 0.25 ? 0.15 + 0.04 * clamp((V - 1) / 0.6, 0, 1) : 0; let worst = null, we = 0;
    for (const s of 'LR') {
      const f = F[s];
      if (f.s < 1) {
        // passo in corso: arriva dove serve adesso, non dove serviva quando è partito
        f.s = Math.min(1, f.s + dt / f.T); const e = ease(f.s), ld = f.aim ? 0 : lead; f.x = f.fx + (g[s].x + vx * ld - f.fx) * e; f.z = f.fz + (g[s].z + vz * ld - f.fz) * e; f.d = f.fd + (g[s].d - f.fd) * e; f.up = f.lift * Math.sin(Math.PI * f.s); f.pitch = 26 * Math.sin(Math.PI * Math.min(1, f.s * 1.35)) * (1 - f.s);
        if (f.s === 1) f.up = f.pitch = 0;
      } else {
        let ex = g[s].x - f.x, ez = g[s].z - f.z; if (lead) { const al = (ex * vx + ez * vz) / V; if (al < 0) { ex -= al * vx / V; ez -= al * vz / V; } }
        const e = Math.hypot(ex, ez) + Math.abs(g[s].d - f.d) * 0.0022; if (e > we) { we = e; worst = s; }
      }
    }
    const moving = F.L.s < 1 || F.R.s < 1; this.still = we > 0.045 && !moving ? this.still + dt : 0;
    if (!moving && worst && (we > 0.13 || this.still > 0.7)) {
      const f = F[worst], v = V; Object.assign(f, { aim: A && Float64Array.from(A), s: 1e-4, fx: f.x, fz: f.z, fd: f.d, T: clamp(0.40 - 0.16 * v, 0.22, 0.4), lift: clamp(0.035 + we * 0.16, 0.035, 0.1) }); this.still = 0;
    }
  }

  // gomiti e ginocchia girano piano attorno alla linea fra spalla e polso (o anca e caviglia): mai uno scatto da un lato all'altro
  glide(k, dir, u) {
    const g = this.dirs[k]; if (!g || !this.dt) { this.dirs[k] = dir.clone(); return dir; }
    g.lerp(dir, 1 - Math.exp(-this.dt * 15)); g.addScaledVector(u, -g.dot(u)); if (g.length() < 0.15) g.copy(dir); g.normalize(); return dir.copy(g);
  }

  // busto e testa non dentro il fusto, testa non addosso alla motosega: si sposta il bacino e le braccia riportano le mani sulle prese
  clearTrunk(P, T, M) {
    if (!this.seen) { this.seen = true; return; } // al primo fotogramma il corpo non c'è ancora
    const p = this.p, H = this.H; let bx = 0, bz = 0, bd = 0;
    for (const k of ['Pelvis', 'Spine1', 'Neck', 'Head', 'L UpperArm', 'R UpperArm']) { const q = H[k], dx = q.x - T.x, dz = q.z - T.z, l = Math.hypot(dx, dz) || 1e-3, d = T.r + (k[1] === ' ' ? 0.08 : 0.17) - l; if (d > bd) { bd = d; bx = dx / l; bz = dz / l; } }
    { const a = _a.set(-0.42, 0.06, -0.09).applyMatrix4(M), u = _b.set(0.42, 0.04, 0).transformDirection(M).multiplyScalar(0.42), h = _c.copy(H.Head); h.y += 0.05; const w = _d.subVectors(h, a); w.addScaledVector(u, -clamp(w.dot(u) / u.lengthSq(), 0, 1)); const l = w.length(), d = 0.25 - l, g = Math.hypot(w.x, w.z); if (d > bd && g > 0.02) { bd = Math.min(d * l / g, 0.12); bx = w.x / g; bz = w.z / g; } }
    if (bd > 0) { p[PX] += bx * bd; p[PZ] += bz * bd; P.x += bx * bd; P.z += bz * bd; for (const k of ['Spine1', 'Neck', 'Head', 'L UpperArm', 'R UpperArm']) { H[k].x += bx * bd; H[k].z += bz * bd; } }
  }

  // braccio: spalla data, polso in W; il gomito gira attorno alla linea spalla-polso (0 = in giù, 90 = in fuori)
  arm(s, S, W, swivel, R2, front) {
    const r = this.rest[s], La = this.La, Lb = this.Lb, D = _a.subVectors(W, S), dist = D.length(), dc = Math.min(dist, 0.9995 * (La + Lb)), u = _b.copy(D).divideScalar(dist), x = (La * La - Lb * Lb + dc * dc) / (2 * dc), hh = Math.sqrt(Math.max(La * La - x * x, 1e-9));
    const dn = _c.set(0, -1, 0); dn.addScaledVector(u, -dn.dot(u)); if (dn.length() < 0.05) dn.copy(front).negate().addScaledVector(u, front.dot(u)); dn.normalize();
    const out = _d.crossVectors(u, dn), side = _e.set(r.sg, 0, 0).applyQuaternion(R2); if (out.dot(side) < 0) out.negate();
    // accanto alla pianta il gomito gira quanto serve perché il braccio le passi a fianco
    let sw = swivel * RD; const T = this.env.trunk;
    if (T && Math.hypot(S.x - T.x, S.z - T.z) < T.r + 0.75) {
      const free = (a) => { const e = new V().copy(S).addScaledVector(u, x).addScaledVector(dn, hh * Math.cos(a)).addScaledVector(out, hh * Math.sin(a)); return Math.min(axisDist(S, e, T), axisDist(e, W, T)) - T.r - 0.055; };
      let best = free(sw), at = sw; for (let i = 1; i <= 8 && best < 0; i++) for (const g of [1, -1]) { const a = sw + g * i * 14 * RD, d = free(a); if (d > best + 0.002) { best = d; at = a; } } sw = at;
    }
    const q = this.glide('g' + s, dn.multiplyScalar(Math.cos(sw)).addScaledVector(out, Math.sin(sw)), u), E = this.H[s + ' Forearm'].copy(S).addScaledVector(u, x).addScaledVector(q, hh);
    const a1 = new V().subVectors(E, S), f1 = new V().subVectors(W, E), h1 = new V().crossVectors(a1, f1); if (h1.lengthSq() < 1e-10) h1.crossVectors(a1, q);
    this.H[s + ' UpperArm'].copy(S); this.R[s + ' UpperArm'].multiplyQuaternions(frameQ(a1, h1, _q), r.up); this.R[s + ' Forearm'].multiplyQuaternions(frameQ(f1, h1, _q), r.fo);
    return f1.normalize();
  }

  // saw: gruppo della motosega già al suo posto. env: { r raggio del tronco, wall limite dei piedi, gas 0-1, cam posizione della telecamera, look punto guardato }
  update(dt, saw, env) {
    if (!this.ready) return;
    this.group.visible = this.on; if (!this.on) return;
    this.env = env; this.time += dt; this.dt = this.live ? dt : 0; const M = saw.matrixWorld, m = M.elements, p = this.p, v = this.v, t = this.t, H = this.H, R = this.R, H0 = this.H0;
    const ME = _me.multiplyMatrices(M, this.C), oy = ME.elements[13]; if (env.pose) { t.set(env.pose); t[YAW] = p[YAW] + wrap((t[YAW] - p[YAW]) * RD) / RD; } else this.goal(M, env, t);
    if (!Number.isFinite(p[0] + p[1] + p[2] + p[3] + p[4])) { this.live = false; this.dirs = {}; this.ka = this.gp = this.gz = this.hy = null; this.low = this.wk = this.sw = 0; } // mai restare con numeri non validi
    if (!this.live) { p.set(t); v.fill(0); this.tv = [0, 0]; this.to = [t[PX], t[PZ]]; this.live = true; for (const s of 'LR') { const g = this.footGoal(s, {}); Object.assign(this.feet[s], { x: g.x, z: g.z, d: g.d, s: 1, up: 0, pitch: 0 }); } }
    // chi sposta la motosega cammina con lei: il corpo parte insieme e resta indietro di poco (velocità della postura voluta, fino a 1,6 m/s)
    // attrezzo in mano: la postura è già calcolata istante per istante, si segue com'è
    if (env.rigid && dt > 0) { const o = this.rt || (this.rt = Float64Array.from(t)); for (let i = 0; i < NP; i++) { v[i] += (clamp((t[i] - o[i]) / dt, -400, 400) - v[i]) * Math.min(1, dt * 25); p[i] = t[i]; } o.set(t); this.tv = [v[PX], v[PZ]]; this.to = [t[PX], t[PZ]]; }
    else { const k = 1 - Math.exp(-dt * 16), vm = env.flee ? 2.3 : 1.6, lim = (x) => clamp(x, -vm, vm); if (dt > 0) [PX, PZ].forEach((j, i) => { this.tv[i] += (lim((t[j] - this.to[i]) / dt) - this.tv[i]) * k; this.to[i] = t[j]; }); }
    // in ginocchio non si cammina: per spostarsi si tira su accovacciato, poi torna giù
    if (env.vert) { const q = Math.hypot(this.tv[0], this.tv[1]); this.up = clamp((this.up || 0) + (q > 0.22 ? 6 : -1.6) * dt, 0, 1); if (t[PH] < 0.62) t[PH] += (0.62 - t[PH]) * ease(this.up); } else this.up = 0;
    // molle: il bacino è pesante, il busto un po' meno, gomiti e mano scorrono piano
    const W0 = [9, 9, 9, 7, 9, 8, 9, 4, 6, 6, 8, 8, 9, 9, 9, 9];
    if (!env.rigid) this.rt = null;
    if (!env.rigid) for (let n = 0, k = Math.max(1, Math.ceil(dt / 0.012)), h = dt / k; n < k; n++) for (let i = 0; i < NP; i++) { const w = i === PH && env.vert ? (t[PH] > p[PH] ? 8 : 5.5) : i === YAW && env.flee ? 12 : W0[i], vt = i === PX ? this.tv[0] * 0.75 : i === PZ ? this.tv[1] * 0.75 : 0; v[i] += (w * w * (t[i] - p[i]) - 2 * w * (v[i] - vt)) * h; p[i] += v[i] * h; }
    p[PH] = Math.min(p[PH], this.hMax);
    this.steps(dt);
    // respiro e piccoli spostamenti di peso: nessuno sta fermo come una statua
    const T = this.time, br = Math.sin(T * 1.7), sw = Math.sin(T * 0.61) + 0.6 * Math.sin(T * 0.37 + 1), lean = p[LEAN] + 0.35 * br, side = p[SIDE] + 0.5 * sw, Fl = this.feet.L, Fr = this.feet.R;
    // Il peso scende un po' quando si alza un piede. Camminando dritto è il contrario: la gamba che regge si distende e il bacino è più
    // alto a metà passo, più basso coi due piedi a terra
    const swing = Math.sin(Math.PI * (Fl.s < 1 ? Fl.s : Fr.s < 1 ? Fr.s : 0)), wk = clamp((Math.hypot(v[PX], v[PZ]) - 0.45) / 0.6, 0, 1) * clamp((p[PH] - 0.8) / 0.07, 0, 1); this.wk = (this.wk || 0) + (wk - (this.wk || 0)) * (1 - Math.exp(-dt * 8)); this.sw = (this.sw || 0) + (swing - (this.sw || 0)) * (1 - Math.exp(-dt * 22));
    const bob = Math.max(Fl.up, Fr.up) * 0.16 * (1 - this.wk) + this.wk * (p[PH] - (this.hMax - 0.004) + 0.026 * (1 - this.sw));
    // gas e luce del cielo per vertice
    this.gas += (env.gas - this.gas) * Math.min(1, dt * 22); this.u.gas.value = this.gas;
    { const y = clamp(oy, this.ky[0], this.ky[3]), w = [0, 0, 0, 0]; let j = 0; while (j < 2 && y > this.ky[j + 1]) j++; const f = (y - this.ky[j]) / (this.ky[j + 1] - this.ky[j]); w[j] = 1 - f; w[j + 1] = f; this.u.aoW.value.set(...w); }
    const qY = aa(UP, p[YAW] * RD), left = new V(1, 0, 0).applyQuaternion(qY), front = new V(0, 0, 1).applyQuaternion(qY);
    let low = this.live && this.low ? this.low * Math.exp(-dt * 5) : 0; const bend = (q, tw = 0, ax = 0) => aa(UP, tw * RD).multiply(aa(left, Math.min(lean + low, 98) * q * RD)).multiply(aa(front, side * q * RD)).multiply(aa(UP, ax * (env.torci || 0) * RD)).multiply(qY); // torci: busto girato attorno alla schiena (gradi)
    const torso = () => { R.Pelvis.copy(bend(0.46)); R.Spine.copy(bend(0.6, 0, 0.35)); R.Spine1.copy(bend(0.82, p[TWIST] * 0.45, 0.7)); R.Spine2.copy(bend(1, p[TWIST], 1)); };
    const P = H.Pelvis.set(p[PX] + 0.003 * sw * left.x, p[PH] - bob, p[PZ] + 0.003 * sw * left.z), next = (a, b, q) => H[b].copy(H0[b]).sub(H0[a]).applyQuaternion(q).add(H[a]);
    // polsi: sinistra girata attorno al tubo, destra fissa sul grilletto
    const G = {}; let open = 0; for (const s of 'LR') {
      const r = this.rest[s], A = new THREE.Matrix4().multiplyMatrices(M, this.adj[s]); if (r.asse) { const q = aa(r.asse, p[ROLL] * RD), c = new V().copy(r.centro).applyQuaternion(q).negate().add(r.centro); A.multiply(_m.compose(c, q, one)); }
      G[s] = { A, W: r.W.clone().applyMatrix4(A), q: new Q().setFromRotationMatrix(_m.extractRotation(A)).multiply(r.Rh), r };
      // La mano lascia la motosega: hands[s] = { a, b, k }, da a verso b (k da 0 a 1). Ognuna è null (la motosega), { T, h, ro } (un manico
      // tondo) o { W } (mano libera: segue l'avambraccio)
      const h = env.hands && env.hands[s]; if (h) {
        const g = G[s], sega = { W: g.W, q: g.q }, at = (t) => !t ? sega : t.N ? this.palm(t.P, t.N, t.F) : t.T ? this.grip(s === 'R' ? 'R2' : 'L', t.T, t.h, t.ro, {}) : { W: t.W, q: t.q || null }, A = at(h.a), B = at(h.b), k = h.k, d = A.W.distanceTo(B.W);
        g.r = s === 'R' && (k < 0.5 ? h.a : h.b) ? this.rest.R2 : r; g.free = (A.q ? 0 : 1 - k) + (B.q ? 0 : k); g.out = true; if (s === 'L') open = (A.q ? A.open || 0 : 0.42) * (1 - k) + (B.q ? B.open || 0 : 0.42) * k; // mano libera: mezza aperta
        g.W = A.W.clone().lerp(B.W, k); if (A.q && B.q) g.W.addScaledVector(front, 0.12 * Math.min(d, 0.6) * Math.sin(Math.PI * k));
        g.q = A.q && B.q ? A.q.clone().slerp(B.q, k) : (A.q || B.q || sega.q).clone();
      }
    }
    this.u.open.value += (open - this.u.open.value) * (this.dt ? Math.min(1, dt * 14) : 1);
    if (this.mesh.guantoR2) { const t = G.R.r === this.rest.R2; this.mesh.guantoR2.visible = t; this.mesh.guantoR.visible = !t; }
    this.wrist = { L: G.L.W, R: G.R.W }; this.wq = { L: G.L.q, R: G.R.q };
    const Sh = {}, reach = (this.La + this.Lb) * 0.988; let mv = 0;
    for (let it = 0; it < 9; it++) {
      if (env.trunk && it < 6) this.clearTrunk(P, env.trunk, ME);
      torso(); next('Pelvis', 'Spine', R.Pelvis); next('Spine', 'Spine1', R.Spine); next('Spine1', 'Spine2', R.Spine1); next('Spine2', 'Neck', R.Spine2);
      let far = 0, dir = null;
      for (const s of 'LR') {
        const r = this.rest[s], C = H[s + ' Clavicle'].copy(H0[s + ' Clavicle']).sub(H0.Spine2).applyQuaternion(R.Spine2).add(H.Spine2), v0 = new V().subVectors(H0[s + ' UpperArm'], H0[s + ' Clavicle']).applyQuaternion(R.Spine2), d = new V().subVectors(G[s].W, C).normalize();
        const ax = new V().crossVectors(_a.copy(v0).normalize(), d), cl = p[s === 'L' ? CL : CR], qc = ax.length() > 1e-6 ? aa(ax.normalize(), cl * RD) : new Q();
        R[s + ' Clavicle'].multiplyQuaternions(qc, R.Spine2); Sh[s] = v0.applyQuaternion(qc).add(C); const e = _b.subVectors(G[s].W, Sh[s]); let l = e.length() - reach; if (env.pose && G[s].out) l = Math.min(l, 0.05 - mv); // con un attrezzo in mano il corpo cede di poco
        if (l > far) { far = l; dir = e.clone().normalize(); }
      }
      if (!dir || far < 1e-5) break; mv += far;
      // il braccio non arriva: si sposta tutto il corpo, le mani non lasciano mai le impugnature
      // (il bacino non scende sotto i 36 cm: più in basso di così si piega la schiena)
      p[PX] += dir.x * far; p[PZ] += dir.z * far; P.x += dir.x * far * 1.02; P.z += dir.z * far * 1.02; const y = p[PH] + dir.y * far * 1.02, h = clamp(y, env.vert ? 0.29 : 0.36, this.hMax); P.y += h - p[PH]; p[PH] = h; low += clamp((h - y) * 125, 0, 30);
    }
    this.low = low;
    // dove il braccio non arriva la mano si ferma prima, e quello che sta portando con lei
    for (const s of 'LR') if (G[s].out) { const e = _b.subVectors(G[s].W, Sh[s]), l = e.length(); if (l > reach) { e.multiplyScalar((reach - l) / l); G[s].W.add(e); const h = env.hands[s], t = h.k < 0.5 ? h.a : h.b; if (t && t.T && t.mine) { t.T.elements[12] += e.x; t.T.elements[13] += e.y; t.T.elements[14] += e.z; } } }
    for (const s of 'LR') {
      const r = G[s].r, g = G[s], f = this.arm(s, Sh[s], g.W, p[s === 'L' ? EL : ER], R.Spine2, front), lat = new V(0, 0, -r.sg).applyQuaternion(g.q);
      // mano libera: dritta con l'avambraccio, pollice in avanti
      if (g.free) { const y = _x.copy(f).negate().clone(), z = _y.copy(front).multiplyScalar(-r.sg).addScaledVector(y, r.sg * front.dot(y)).normalize().clone(), x = new V().crossVectors(y, z), q = new Q().setFromRotationMatrix(_m.makeBasis(x, y, z)); g.q.slerp(q, g.free); lat.set(0, 0, -r.sg).applyQuaternion(g.q); }
      lat.addScaledVector(f, -lat.dot(f)).normalize();
      if (g.out) { const a = _q.copy(g.q).multiply(_iq.copy(r.Rh).invert()); g.A.compose(_a.copy(r.W).applyQuaternion(a).negate().add(g.W), a, one); }
      // la manica si torce: ferma al gomito, vicino al polso segue la mano
      const tw = r.t0.clone().applyQuaternion(R[s + ' Forearm']), an = Math.atan2(_a.crossVectors(tw, lat).dot(f), tw.dot(lat)); R[s + ' ForeTwist'].multiplyQuaternions(aa(f, an * 0.85), R[s + ' Forearm']); H[s + ' ForeTwist'].copy(H[s + ' Forearm']);
      this.bones[IB[s + ' Hand']].matrixWorld.copy(g.A);
      const qc = frameQ(f, lat, new Q()).multiply(r.cu); this.bones[IB[s + ' Fore']].matrixWorld.compose(r.bW.clone().applyQuaternion(qc).negate().add(g.W), qc, one);
    }
    // testa: guarda dove taglia, con lo sguardo che ogni tanto si sposta
    { const hd = _a.copy(H0.Head).sub(H0.Neck).applyQuaternion(R.Spine2).add(H.Neck), g = new V(0.16 + 0.05 * Math.sin(T * 0.43) + 0.03 * Math.sin(T * 1.13), 0.02, 0.03 * Math.sin(T * 0.7)).applyMatrix4(M); if (!this.gp || !this.dt) this.gp = g.clone(); else g.copy(this.gp.lerp(g, 1 - Math.exp(-dt * 8))); g.sub(hd); g.y -= 0.08; g.normalize();
      const G2 = env.gaze; if (G2) {
        // Ritirata: davanti a sé o verso la cima. Conta di quanto gira il collo di lato e in su, non la linea più corta: chi si volta non
        // guarda il cielo
        const inv = _q.copy(R.Spine2).invert(), ang = (q) => { const l = _c.copy(q).applyQuaternion(inv).normalize(); let y = Math.atan2(l.x, l.z); if (Math.abs(y) > 2.6 && this.gs) y = Math.abs(y) * this.gs; else this.gs = Math.sign(y); return [clamp(y, -76 * RD, 76 * RD), clamp(Math.asin(clamp(l.y, -1, 1)), -62 * RD, 30 * RD)]; };
        const g0 = ang(g), g1 = ang(_b.copy(G2.ahead).sub(hd)), g2 = ang(_b.copy(G2.top).sub(hd)), y = g0.map((v, i) => v + (g1[i] + (g2[i] - g1[i]) * G2.k - v) * G2.on), h = this.hy && this.dt ? this.hy.map((v, i) => v + (y[i] - v) * (1 - Math.exp(-dt * 7))) : y; this.hy = h;
        g.set(Math.sin(h[0]) * Math.cos(h[1]), Math.sin(h[1]), Math.cos(h[0]) * Math.cos(h[1])).applyQuaternion(R.Spine2);
      } else this.hy = null;
      const fb = new V(0, 0, 1).applyQuaternion(R.Spine2), ax = new V().crossVectors(fb, g), a = Math.min(Math.atan2(ax.length(), fb.dot(g)), (G2 ? 80 : 68) * RD); ax.normalize(); this.gz = this.gz == null ? a : this.gz + (a - this.gz) * Math.min(1, dt * (G2 ? 20 : 7));
      R.Neck.multiplyQuaternions(aa(ax, this.gz * 0.4), R.Spine2); H.Head.copy(H0.Head).sub(H0.Neck).applyQuaternion(R.Neck).add(H.Neck); R.Head.multiplyQuaternions(aa(ax, this.gz * 0.88), R.Spine2); }
    // gambe
    for (const s of 'LR') {
      const r = this.rest[s], f = this.feet[s], S = H[s + ' Thigh'].copy(H0[s + ' Thigh']).sub(H0.Pelvis).applyQuaternion(R.Pelvis).add(P), qd = aa(UP, f.d * RD), rt = new V(1, 0, 0).applyQuaternion(qd), toe = new V(f.x, r.toeY + f.up + (env.piedi ? env.piedi[s].up * (f.s < 1 ? f.s : 1) : 0), f.z), max = (this.Lc + this.Ld) * 0.9985;
      let pitch = f.pitch || 0; const fd = new V(0, 0, 1).applyQuaternion(qd), K = H[s + ' Calf'], F = H[s + ' Foot'], u = new V(), pole = new V(), knee = new V(); let qf = null, rad = 0;
      for (let i = 0; i < 14; i++) {
        qf = aa(rt, pitch * RD).multiply(qd); const A = _d.copy(r.foot).applyQuaternion(qf).add(toe), D = u.subVectors(A, S), far = D.length() - max;
        const dist = clamp(D.length(), 0.12, max); u.normalize(); const x = (this.Lc ** 2 - this.Ld ** 2 + dist * dist) / (2 * dist), hh = Math.sqrt(Math.max(this.Lc ** 2 - x * x, 1e-9));
        pole.copy(front).multiplyScalar(0.75).addScaledVector(fd, 0.6).addScaledVector(left, 0.12 * r.sg); pole.addScaledVector(u, -pole.dot(u)).normalize();
        knee.copy(S).addScaledVector(u, x); K.copy(knee).addScaledVector(pole, hh); F.copy(S).addScaledVector(u, dist); rad = hh;
        // gamba troppo lontana o caviglia troppo piegata (in ginocchio, oltre 30 gradi): si alza il tallone, la punta resta a terra
        const tilt = Math.atan2(_e.subVectors(K, F).dot(fd), Math.max(_e.y, 0.02)) / RD - 30, need = far > 0 ? pitch + 5.5 : Math.min(tilt, 62);
        if (need <= pitch + 0.5 || pitch > 61) break; pitch += Math.max(1, (Math.min(need, 62) - pitch) * (far > 0 ? 1 : 0.7));
      }
      // il braccio dello stesso lato passa accanto alla gamba, non dentro: il ginocchio si apre in fuori quanto serve
      if (!G[s].out) { const ou = _a.crossVectors(u, pole); if (ou.dot(left) * r.sg < 0) ou.negate(); const p0 = _b.copy(pole), E = H[s + ' Forearm'], A = H[s + ' UpperArm'], Wr = G[s].W; let la = -1, fi = 0;
        for (let i = 0; i <= 11; i++) {
          const g = i * 7 * RD; K.copy(knee).addScaledVector(p0, rad * Math.cos(g)).addScaledVector(ou, rad * Math.sin(g));
          const c = Math.min(segDist(S, K, E, Wr), segDist(K, F, E, Wr), segDist(S, K, A, E), segDist(K, F, A, E)) - 0.112;
          if (c >= 0) { fi = i ? g - 7 * RD * clamp(c / (c - la), 0, 1) : 0; break; } if (c > la || !i) fi = g; la = c;
        }
        if (fi) pole.copy(p0).multiplyScalar(Math.cos(fi)).addScaledVector(ou, Math.sin(fi)); }
      this.glide('k' + s, pole, u);
      // Il ginocchio non entra nel terreno: gira attorno alla linea anca-caviglia quanto basta, dal lato dove sta già (o in fuori), e mai
      // di scatto
      { const w = _a.crossVectors(u, pole), A = pole.y, C = w.y, m2 = Math.max(Math.hypot(A, C), 1e-4), g = (0.065 - knee.y) / Math.max(rad, 1e-3), ka = this.ka || (this.ka = { L: 0, R: 0 }), a0 = this.dt ? ka[s] : 0; let to = 0;
        if (A < g) { const b = Math.atan2(C, A), e = Math.acos(clamp(g / m2, -1, 1)), q = a0 + (Math.abs(a0) < 0.15 ? 0.35 * Math.sign(w.dot(left) * r.sg) : 0), t1 = wrap(b - e - q), t2 = wrap(b + e - q); to = q + (Math.abs(t1) < Math.abs(t2) ? t1 : t2); }
        const d = wrap(to - a0), a = this.dt ? a0 + clamp(d, -13 * dt, 13 * dt) : to; ka[s] = wrap(a); if (Math.abs(a) > 1e-4) pole.multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); }
      K.copy(knee).addScaledVector(pole, rad);
      const a1 = new V().subVectors(K, S), c1 = new V().subVectors(F, K), h1 = new V().crossVectors(a1, c1);
      R[s + ' Thigh'].multiplyQuaternions(frameQ(a1, h1, _q), r.th); R[s + ' Calf'].multiplyQuaternions(frameQ(c1, h1, _q), r.ca); R[s + ' Foot'].copy(qf); R[s + ' Toe0'].copy(aa(rt, Math.min(pitch, 8) * RD).multiply(qd)); H[s + ' Toe0'].copy(H0[s + ' Toe0']).sub(H0[s + ' Foot']).applyQuaternion(qf).add(F);
    }
    for (const k of B) { if (/Hand|Fore$/.test(k)) continue; const q = R[k]; this.bones[IB[k]].matrixWorld.compose(_a.copy(H0[k]).applyQuaternion(q).negate().add(H[k]), q, one); }
    this.fade(dt, env);
  }

  // la stessa sagoma per i trucioli che gli arrivano addosso: { n, c: 8 numeri a capsula (a, b - a, raggio, 1 / lunghezza²), box }
  solid() {
    const S = this.sol || (this.sol = { n: 0, c: new Float32Array(16 * 8), box: new Float32Array(6) }), c = S.c, q = S.box; S.n = 0; if (!this.on || !this.live) return S;
    q[0] = q[1] = q[2] = 1e9; q[3] = q[4] = q[5] = -1e9;
    this.capsules((a, b, ra, rb) => {
      if (S.n >= 16) return; const o = 8 * S.n++, r = Math.max(ra, rb) * 0.94, d = [b.x - a.x, b.y - a.y, b.z - a.z]; c[o] = a.x; c[o + 1] = a.y; c[o + 2] = a.z; c[o + 3] = d[0]; c[o + 4] = d[1]; c[o + 5] = d[2]; c[o + 6] = r; c[o + 7] = 1 / Math.max(1e-6, d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
      [a.x, a.y, a.z].forEach((v, i) => { const w = v + d[i]; q[i] = Math.min(q[i], v - r, w - r); q[i + 3] = Math.max(q[i + 3], v + r, w + r); });
    });
    return S;
  }

  // sagoma semplice per l'ombra a terra: f(da, a, raggio, raggio)
  capsules(f) {
    const H = this.H, a = _a, b = _b; f(a.copy(H.Pelvis), b.copy(H.Neck), 0.15, 0.15); b.copy(H.Head); b.y += 0.09; f(b, b, 0.14, 0.14);
    for (const s of 'LR') {
      f(H[s + ' Thigh'], H[s + ' Calf'], 0.085, 0.062); f(H[s + ' Calf'], H[s + ' Foot'], 0.06, 0.055); a.copy(H[s + ' Foot']); a.y *= 0.5; b.copy(H[s + ' Toe0']); b.y = Math.max(b.y, 0) + 0.035; f(a, b, 0.05, 0.035);
      f(H[s + ' UpperArm'], H[s + ' Forearm'], 0.06, 0.05); f(H[s + ' Forearm'], a.copy(this.wrist[s]), 0.05, 0.04);
    }
  }

  // Non deve coprire il taglio: se sta in mezzo fra chi guarda e la barra il corpo diventa quasi trasparente (le mani no); se la
  // telecamera gli arriva addosso sparisce
  fade(dt, env) {
    const u = this.u, k = Math.min(1, dt * 9); if (!env.cam) { u.fade.value = u.near.value = u.capo.value = 1; return; }
    const H = this.H, a = H.Pelvis, b = _d.copy(H.Head), mid = _a.copy(env.cam).lerp(env.look, 0.93); b.y += 0.2;
    const near = clamp((segDist(env.cam, env.cam, a, b) - 0.34) / 0.2, 0, 1), cross = clamp((segDist(env.cam, mid, a, b) - 0.13) / 0.1, 0, 1);
    const io = u.clip.value > 0.3; // prima persona
    u.near.value += ((io ? 1 : near) - u.near.value) * k; u.fade.value += ((io ? 1 : near * (0.3 + 0.7 * cross)) - u.fade.value) * k; u.capo.value = u.fade.value * (1 - clamp(u.clip.value / 0.5, 0, 1)); this.group.visible = u.fade.value > 0.01 || u.near.value > 0.01;
  }
}

// distanza di un segmento dall'asse verticale di un fusto
function axisDist(a, b, T) { const x = a.x - T.x, z = a.z - T.z, dx = b.x - a.x, dz = b.z - a.z, t = clamp(-(x * dx + z * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x + dx * t, z + dz * t); }
// distanza fra due segmenti
const sA = new V(), sB = new V(), sC = new V();
function segDist(p0, p1, q0, q1) {
  const d1 = sA.subVectors(p1, p0), d2 = sB.subVectors(q1, q0), r = sC.subVectors(p0, q0), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r); let s = 0, t = clamp(f / e, 0, 1);
  if (a > 1e-9) { const c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b; s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0; t = clamp((b * s + f) / e, 0, 1); s = clamp((b * t - c) / a, 0, 1); }
  return Math.hypot(p0.x + d1.x * s - q0.x - d2.x * t, p0.y + d1.y * s - q0.y - d2.y * t, p0.z + d1.z * s - q0.z - d2.z * t);
}
