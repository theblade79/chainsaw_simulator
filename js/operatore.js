// L'operatore: chi tiene la motosega.
// Le mani sono rigide con le impugnature (guanti già in presa, trovati per contatto sulla motosega vera); il resto del corpo si
// adatta. La postura (bacino, busto, spalle, gomiti, giro della mano sul tubo) viene da una tabella calcolata prima, una per motosega: per ogni
// posizione della motosega quella più vicina alle posture misurate su chi taglia davvero (dieci fotogrammi del video "$1,600 Chainsaw", scheletro
// ricostruito in tre dimensioni) che tiene polsi, gomiti e schiena entro le loro escursioni. Chi taglia sta di fianco alla motosega, a sinistra del
// piano della barra, non dietro: prima stava 25 cm più indietro e tutte e due le braccia si allungavano di traverso. Il corpo ha un peso: segue
// la tabella con un attimo di ritardo, e i piedi restano dove sono finché non serve un passo.
// Corpo, testa e casco: Microsoft Rocketbox (MIT). Mano di partenza dei guanti: @webxr-input-profiles/assets (MIT).
import * as THREE from 'three';
import { corpo as corpoPasso, vuoto } from './andatura.js';

const V = THREE.Vector3, Q = THREE.Quaternion, RD = Math.PI / 180, UP = new V(0, 1, 0);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// La testa del modello è larga 17,9 cm e alta 24,4: per un uomo di 1,82 m la media è 15,9 e 23,9 (ANSUR II, 2012). Col casco ridotta del 6%
const TESTA = 0.94;
const ease = (t) => t * t * (3 - 2 * t), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const B = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'L Clavicle', 'L UpperArm', 'L Forearm', 'L ForeTwist', 'L Thigh', 'L Calf', 'L Foot', 'L Toe0',
  'R Clavicle', 'R UpperArm', 'R Forearm', 'R ForeTwist', 'R Thigh', 'R Calf', 'R Foot', 'R Toe0', 'L Hand', 'L Fore', 'R Hand', 'R Fore'];
const IB = Object.fromEntries(B.map((k, i) => [k, i]));
// parametri della postura: bacino (rispetto alla motosega), altezza, verso, busto avanti, di lato, torsione, giro della mano sinistra
// sul tubo, gomiti (0 = giù, 90 = in fuori), spalle, piedi (punta rispetto al bacino: a sinistra e in avanti)
const NP = 16, [PX, PZ, PH, YAW, LEAN, SIDE, TWIST, ROLL, EL, ER, CL, CR, LA, LF, RA, RF] = [...Array(NP).keys()];

// Chi si muove ha un peso. Sui piedi il corpo non accelera più di ~6 m/s² (attrito degli scarponi sul terreno, ~0,6), il bacino si alza e si abbassa a
// meno di 1 m/s, il busto si piega al massimo a ~130 gradi al secondo (sollevamenti svelti, Marras 1993: medie di 50-100). Per ogni parametro:
// richiamo (1/s), velocità massima, accelerazione massima. Prima erano molle: partivano di colpo, con accelerazioni di 3-5 g
const KM = [5.5, 5.5, 5, 5, 5, 5, 5, 3, 4.5, 4.5, 5, 5, 6, 6, 6, 6], VM = [1.35, 1.35, 0.85, 150, 130, 90, 140, 90, 200, 200, 110, 110, 1.2, 1.2, 1.2, 1.2], AM = [6, 6, 5, 600, 600, 450, 700, 450, 1400, 1400, 800, 800, 9, 9, 9, 9];
const minj = (t) => t * t * t * (10 + t * (6 * t - 15)); // spostamento a strappo minimo, come i movimenti veri
// il piede di chi cammina svelto parte, va quasi costante e frena: punta di velocità 1,5 volte la media invece di 1,9
const passo = (t) => t < 0.34 ? 1.515 * (t / 2 - 0.34 / (2 * Math.PI) * Math.sin(Math.PI * t / 0.34)) : t > 0.66 ? 1 - passo(1 - t) : 1.515 * (t - 0.17);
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
    this.u = { aoW: { value: new THREE.Vector4(0, 0, 1, 0) }, fade: { value: 1 }, near: { value: 1 }, gas: { value: 0 }, open: { value: 0 }, openR: { value: 0 }, unc: { value: 0 }, clip: { value: 0 }, capo: { value: 1 }, arti: { value: 0 } };
    this.p = new Float64Array(NP); this.v = new Float64Array(NP); this.t = new Float64Array(NP); this.time = 0; this.live = false; this.gas = 0; this.still = 0;
    this.feet = { L: { x: 0, z: 0, d: 0, s: 1, fx: 0, fz: 0, fd: 0, T: 0.3, up: 0 }, R: { x: 0, z: 0, d: 0, s: 1, fx: 0, fz: 0, fd: 0, T: 0.3, up: 0 } };
    this.dirs = {}; this.dt = 0; this.adj = { L: new THREE.Matrix4(), R: new THREE.Matrix4() }; this.C = new THREE.Matrix4(); this.base = [0, 0.076]; this.R = {}; this.H = {}; for (const k of B) { this.R[k] = new Q(); this.H[k] = new V(); }
  }

  // Cambia motosega: i guanti sono stati chiusi sulle impugnature di una Stihl 044; TL e TR le portano su quelle nuove (matrici per righe). C
  // porta la 044 dove avrebbe le mani negli stessi punti. id: di chi è la tabella delle posture. base: quanto pende la barra (rad) e quanto
  // è alto il suo asse quando la motosega sta posata a terra
  presa(TL, TR, base, id) { if (TL) { this.adj.L.set(...TL); this.adj.R.set(...TR); this.base = base; this.id = id; } if (!this.rest) return;
    const k = this.id || 'media'; this.tab = { ...this.tabs, t: this.tabs.t[k] }; this.tabP = { ...this.tabsP, t: this.tabsP.t[k] };
    this.WL = this.rest.L.W.clone().applyMatrix4(this.adj.L); this.WR = this.rest.R.W.clone().applyMatrix4(this.adj.R);
    const a = this.rest.L.W, b = this.rest.R.W, A = a.clone().applyMatrix4(this.adj.L), B = b.clone().applyMatrix4(this.adj.R), m = a.clone().add(b).multiplyScalar(0.5), M = A.clone().add(B).multiplyScalar(0.5), g = Math.atan2(A.y - B.y, A.x - B.x) - Math.atan2(a.y - b.y, a.x - b.x);
    this.C.makeRotationZ(g).setPosition(M).multiply(_m.makeTranslation(-m.x, -m.y, -m.z)); const c = this.carry0 || (this.carry0 = { pos: this.carry.pos.clone(), rot: this.carry.rot.clone() }); _m.compose(c.pos, c.rot, one).multiply(this.C.clone().invert()).decompose(this.carry.pos, this.carry.rot, new V()); this.live = false; }

  // get(percorso): legge un file json; tex(percorso, colore): trama con l'origine in alto
  async load(get, tex) {
    const H = await get('model/operatore.json'), bin = atob(H.dati), buf = new ArrayBuffer(bin.length), by = new Uint8Array(buf); for (let i = 0; i < bin.length; i++) by[i] = bin.charCodeAt(i); H.dati = null;
    const A = (d, T) => new T(buf, d[0], d[1]), v3 = (a) => new V(...a), m3 = (a) => new Q().setFromRotationMatrix(_m.set(a[0][0], a[0][1], a[0][2], 0, a[1][0], a[1][1], a[1][2], 0, a[2][0], a[2][1], a[2][2], 0, 0, 0, 0, 1));
    this.H0 = Object.fromEntries(Object.entries(H.H0).map(([k, a]) => [k, v3(a)]));
    for (const s of 'LR') this.H0[s + ' ForeTwist'] = this.H0[s + ' Forearm'];
    const una = (t) => Object.fromEntries(Object.entries(t).map(([k, d]) => [k, A(d, Float32Array)]));
    this.tabs = { gx: H.tab.gx, gy: H.tab.gy, ga: H.tab.ga, t: una(H.tab.t) }; this.tabsP = { gh: H.tabP.gh, gf: H.tabP.gf, t: una(H.tabP.t) }; { const M = new THREE.Matrix4().set(...H.porta.M), c = this.carry = { p: H.porta.p, pos: new V(), rot: new Q() }; M.decompose(c.pos, c.rot, new V()); } this.ky = H.ky;
    const h = this.H0, d = (a, b) => h[a].distanceTo(h[b]);
    this.La = d('L UpperArm', 'L Forearm'); this.Lb = d('L Forearm', 'L Hand'); this.Lc = d('L Thigh', 'L Calf'); this.Ld = d('L Calf', 'L Foot'); this.lc = d('L Clavicle', 'L UpperArm'); this.hMax = h.Pelvis.y - 0.012;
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
      this.rest.R2 = { ...this.rest.R, W: mv(L.W), Rh: mir(L.Rh), palmo: L.palmo && { c: mv(L.palmo.c), n: mv(L.palmo.n), f: mv(L.palmo.f) }, asse: mv(L.asse), centro: mv(L.centro), bW: mv(L.bW), cu: frameQ(new V(0, -1, 0).applyQuaternion(Rg), new V(0, 0, 1).applyQuaternion(Rg), new Q()).invert() };
      // terna della presa: asse del manico, riferimento fisso
      for (const k of ['L', 'R2']) { const r = this.rest[k], w = new V(0, 1, 0); w.addScaledVector(r.asse, -w.dot(r.asse)).normalize(); r.terna = new Q().setFromRotationMatrix(_m.makeBasis(r.asse, w, new V().crossVectors(r.asse, w))).invert(); }
    }
    // ossa: le matrici si scrivono direttamente, senza gerarchia
    this.bones = B.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    this.skel = new THREE.Skeleton(this.bones, B.map(() => new THREE.Matrix4()));
    const T = await Promise.all([tex('tex/op_giacca_col.jpg', true), tex('tex/op_giacca_nor.jpg'), tex('tex/op_testa_col.jpg', true), tex('tex/op_testa_nor.jpg'), tex('tex/op_casco_col.jpg', true), tex('tex/op_casco_nor.jpg'), tex('tex/op_rete.png', true), tex('tex/op_guanto_col.jpg', true), tex('tex/op_guanto_nor.jpg')]);
    const mat = (o, ny = -1, k) => this.material(o, ny, k), M = {
      corpo: mat({ map: T[0], normalMap: T[1], roughness: 1, side: THREE.DoubleSide }), testa: mat({ map: T[2], normalMap: T[3], roughness: 0.62 }, -1, 3), casco: mat({ map: T[4], normalMap: T[5], roughness: 0.5 }, -1, 3),
      rete: mat({ map: T[6], transparent: true, side: THREE.DoubleSide, roughness: 0.8, depthWrite: false }, -1, 3), guantoL: mat({ map: T[7], normalMap: T[8], roughness: 0.86 }, 1, 2), guantoR2: mat({ map: T[7], normalMap: T[8], roughness: 0.86 }, 1, 4), guantoR: mat({ map: T[7], normalMap: T[8], roughness: 0.86 }, 1, true) };
    for (const e of H.maglie) {
      const g = new THREE.BufferGeometry(), at = (d2, T2, k, nrm = false) => new THREE.BufferAttribute(A(d2, T2), k, nrm);
      g.setAttribute('position', at(e.pos, Float32Array, 3)); g.setAttribute('normal', at(e.nor, Int8Array, 4, true)); g.setAttribute('uv', at(e.uv, Uint16Array, 2, true));
      g.setAttribute('skinIndex', at(e.si, Uint8Array, 4)); g.setAttribute('skinWeight', at(e.sw, Uint8Array, 4, true)); g.setAttribute('ao4', at(e.ao, Uint8Array, 4, true)); g.setIndex(at(e.ix, Uint16Array, 1));
      g.setAttribute('dl', e.dl ? at(e.dl, Float32Array, 3) : new THREE.BufferAttribute(new Float32Array(e.n * 3), 3));
      if (e.ap) { g.setAttribute('ap', at(e.ap, Int16Array, 4, true)); g.setAttribute('an', at(e.an, Int8Array, 4, true)); g.setAttribute('up', at(e.up, Int16Array, 4, true)); g.setAttribute('un', at(e.un, Int8Array, 4, true)); } // mano aperta, e a uncino sul paramano
      const m = new THREE.SkinnedMesh(g, M[e.nome]); m.name = 'operatore ' + e.nome; m.frustumCulled = false; m.castShadow = true; m.matrixAutoUpdate = false;
      m.bind(this.skel, new THREE.Matrix4()); if (e.nome === 'rete') m.renderOrder = 5;
      this.group.add(m); (this.mesh || (this.mesh = {}))[e.nome] = m;
      if (e.nome === 'guantoL') {
        // destra per i manici tondi: stesse dita allo specchio
        const q = g.clone(), P = q.attributes.position, N = q.attributes.normal, I = q.attributes.skinIndex, X = q.index.array, sw = { [IB['L Hand']]: IB['R Hand'], [IB['L Fore']]: IB['R Fore'] };
        for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); N.array[4 * i] = -N.array[4 * i]; for (let j = 0; j < 4; j++) { const v = I.array[4 * i + j]; if (sw[v] != null) I.array[4 * i + j] = sw[v]; } }
        for (let i = 0; i < X.length; i += 3) { const v = X[i]; X[i] = X[i + 1]; X[i + 1] = v; }
        const O = q.attributes.ap.array, U = q.attributes.an.array; for (let i = 0; i < O.length; i += 4) { O[i] = -O[i]; U[i] = -U[i]; } for (const k of ['up', 'un']) q.deleteAttribute(k); const t = new THREE.SkinnedMesh(q, M.guantoR2); t.name = 'operatore guantoR2'; t.frustumCulled = false; t.castShadow = true; t.matrixAutoUpdate = false; t.bind(this.skel, new THREE.Matrix4()); t.visible = false; this.group.add(t); this.mesh.guantoR2 = t;
      }
    }
    this.colpo = H.colpo; this.pose = H.pose || {}; for (const q of Object.values(this.pose)) q.M = new THREE.Matrix4().set(...q.T, 0, 0, 0, 1);
    this.presa(); this.ready = true;
  }

  // mani: 1, 2 e 4 le mani, che restano intere anche quando il corpo svanisce (2 sinistra, 4 destra per i manici tondi: si aprono); 3 testa e casco, che
  // in prima persona non si vedono
  material(o, ny, mani) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ metalness: 0 }, o)), u = this.u;
    if (o.normalMap) m.normalScale.set(1, ny);
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { aoW: u.aoW, fadeU: mani === 3 ? u.capo : mani ? u.near : u.fade, clipU: u.clip, artiU: u.arti, gasU: u.gas, openU: mani === 4 ? u.openR : u.open, uncU: u.unc });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ao4; attribute vec3 dl; uniform vec4 aoW; uniform float gasU; varying float vAo4, vArto;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vAo4 = dot(ao4, aoW); vArto = ' + (mani ? '1.0' : 'smoothstep(0.25, 0.4, abs(position.x))') + '; transformed += dl * (1.0 - gasU);' + (mani === 2 ? ' transformed += ap.xyz * 0.25 * openU + up.xyz * 0.25 * uncU;' : mani === 4 ? ' transformed += ap.xyz * 0.25 * openU;' : ''));
      if (mani === 2) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ap; attribute vec4 an; attribute vec4 up; attribute vec4 un; uniform float openU, uncU;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = normalize(objectNormal + an.xyz * 2.0 * openU + un.xyz * 2.0 * uncU);');
      if (mani === 4) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ap; attribute vec4 an; uniform float openU;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = normalize(objectNormal + an.xyz * 2.0 * openU);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float fadeU, clipU, artiU; varying float vAo4, vArto;')
        // quando la telecamera gli finisce addosso o dietro sparisce a puntini, senza ordinare le trasparenze
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  // in prima persona sparisce solo quello che sta addosso alla vista: restano avambracci e mani\n  float vicino = clipU * mix(1.0, 0.55, vArto), fk = clipU > 0.0 ? min(fadeU, smoothstep(0.88 * vicino, vicino, length(vViewPosition))) : fadeU;\n  fk *= mix(1.0, vArto, artiU); // con la pianta in piedi si vedono solo le braccia\n  ' + (mani ? '' : 'if (!gl_FrontFacing && vArto < 0.5) discard; // dall\'interno si vedono solo le maniche: col polso piegato la manica si apre\n  ') + 'if (fk < 0.995 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > fk) discard;')
        .replace('#include <opaque_fragment>', 'outgoingLight *= vAo4;' + (mani ? '' : ' if (!gl_FrontFacing) outgoingLight *= 0.22;') + '\n#include <opaque_fragment>');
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
    const f0 = Math.atan2(m[5], m[9]), phi = f0 / RD, w = ease(clamp((phi - 62) / 26, 0, 1)), WL = this.WL, WR = this.WR, sf = Math.sin(f0), cf = Math.cos(f0);
    // barra girata in un piano inclinato: la motosega sale o scende da un capo. Conta dove sono le mani, non il muso
    const oy = m[13] + (1 - w) * 0.5 * (m[1] * (WL.x + WR.x) + (m[5] - sf) * (WL.y + WR.y) + (m[9] - cf) * (WL.z + WR.z));
    if (w < 1) this.lookP(oy, clamp(phi, -45, 62), out);
    if (w > 0) { const q = this.t2 || (this.t2 = new Float64Array(NP)); this.look(-0.25, oy, Math.asin(clamp(m[1], -1, 1)) / RD, q); for (let n = 0; n < NP; n++) out[n] = w < 1 ? out[n] + (q[n] - out[n]) * w : q[n]; }
    return Math.atan2(-m[2], m[0]);
  }

  // Postura voluta per la motosega in M
  goal(M, env, out) {
    const m = M.elements, ox = m[12], oy = m[13], oz = m[14];
    // tronco coricato: la tabella è per chi sta dalla parte delle x negative; dall'altra (env.lato -1) la postura è girata di mezzo giro. Il verso si
    // misura dal corpo com'è adesso, così passando di là e tornando non fa mai un giro in più
    if (!env.vert) { const l = env.lato || 1; this.look(l * ox + env.r, oy, Math.atan2(m[1], l * m[0]) / RD, out); out[PX] = ox + l * out[PX]; out[PZ] = oz + l * out[PZ]; const y = this.p[YAW] || 0; out[YAW] = y + wrap((out[YAW] - y) * RD + (l < 0 ? Math.PI : 0)) / RD; return out; }
    const eta = this.local(m, out), c = Math.cos(eta), s = Math.sin(eta), px = out[PX], pz = out[PZ];
    out[PX] = ox + c * px + s * pz; out[PZ] = oz - s * px + c * pz;
    // il verso si misura dal corpo com'è adesso, così girando attorno al fusto non fa mai un giro all'indietro
    out[YAW] = this.p[YAW] + wrap((out[YAW] - this.p[YAW]) * RD + eta) / RD;
    return out;
  }

  // Per quale posizione della motosega si decide la postura. Il corpo parte subito verso dove la si vuole portare (env.meta: spostamento nel mondo e
  // angolo che mancano), senza aspettare che le braccia siano già tese. Gli spostamenti di pochi centimetri li fanno le braccia, finché ci
  // arrivano: la postura segue solo oltre i 6 cm e poi piano le torna sotto. Prima ogni centimetro spostava tutto il corpo, che sembrava scivolare
  mira(M, dt, meta) {
    const G = (this.Ma || (this.Ma = new THREE.Matrix4())).copy(M), m = M.elements; if (meta && meta.a) G.multiply(_m.makeRotationZ(meta.a)); _d.set(m[12], m[13], m[14]); if (meta) _d.add(meta.d);
    let a = this.anc; if (!a || !this.live || !dt) a = this.anc = _d.clone();
    else {
      let R = 0.06; if (this.bra) for (let i = 0; i < 2; i++) { const b = this.bra[i]; R = Math.min(R, Math.max(0, b.s - (meta ? Math.max(0, b.e.dot(meta.d)) : 0) - 0.01)); }
      _d.sub(a); const d = _d.length(), k = 1 - Math.exp(-dt * 0.9); a.addScaledVector(_d, d > R ? Math.max(k, 1 - R / d) : k);
    }
    return G.setPosition(a);
  }

  // il mondo è scorso di dz lungo il tronco (fusto da fare a pezzi): corpo e piedi restano dov'erano rispetto al legno
  shift(dz) { this.p[PZ] += dz; if (this.to) this.to[1] += dz; if (this.anc) this.anc.z += dz; if (this.sp) this.sp = null; for (const f of Object.values(this.feet)) { f.z += dz; f.fz += dz; if (f.q) f.q.z += dz; if (f.aim) f.aim[PZ] += dz; } if (this.gp) this.gp.z += dz; }

  // sistema del petto per una postura: serve a sapere dove finisce un attrezzo tenuto con le mani
  chest(p, out, anca = 0, torci = 0) {
    const H0 = this.H0, qY = aa(UP, p[YAW] * RD), left = new V(1, 0, 0).applyQuaternion(qY), front = new V(0, 0, 1).applyQuaternion(qY), bend = (q, tw = 0, ax = 0) => aa(UP, tw * RD).multiply(aa(left, (p[LEAN] * q + anca) * RD)).multiply(aa(front, p[SIDE] * q * RD)).multiply(aa(UP, ax * torci * RD)).multiply(qY);
    const P = new V(p[PX], p[PH], p[PZ]), add = (a, b, q) => P.add(_a.copy(H0[b]).sub(H0[a]).applyQuaternion(q)); add('Pelvis', 'Spine', bend(0.46)); add('Spine', 'Spine1', bend(0.6, 0, 0.35)); add('Spine1', 'Spine2', bend(0.82, p[TWIST] * 0.45, 0.7));
    return out.compose(P, bend(1, p[TWIST], 1), one);
  }

  // Mano su un manico tondo. T: matrice dell'attrezzo (asse x lungo il manico), h: punto sul manico (m), ro: giro attorno al manico (gradi).
  // out: { W polso, q orientamento della mano }
  // Palmo aperto contro una superficie: P punto, N normale verso fuori, F verso delle dita. dito: tocca con la punta dell'indice (misurata sul guanto
  // aperto, 13 cm davanti al centro del palmo e 3,1 dalla parte del pollice)
  palm(P, N, F, k = 'L', dito = false) {
    const r = this.rest[k], p = r.palmo, R = frameQ(_a.copy(N).negate(), F, new Q()).multiply(frameQ(p.n, p.f, new Q()).invert()), c = p.c.clone(); if (dito) c.addScaledVector(p.f, 0.13).addScaledVector(_c.crossVectors(p.n, p.f), 0.031 * (k === 'L' ? 1 : -1));
    return { W: r.W.clone().sub(c).applyQuaternion(R).add(P), q: R.multiply(r.Rh), open: 1 };
  }
  grip(k, T, h, ro, out) {
    const r = this.rest[k], e = T.elements, R = new Q().setFromRotationMatrix(_m.extractRotation(T)).multiply(aa(_a.set(1, 0, 0), ro * RD)).multiply(r.terna), c = _b.copy(r.centro).applyQuaternion(R);
    out.W = new V(e[12] + e[0] * h, e[13] + e[1] * h, e[14] + e[2] * h).sub(c).add(_c.copy(r.W).applyQuaternion(R)); out.q = R.multiply(r.Rh); return out;
  }

  snap() { this.giu = 0; this.feet.L.hp = this.feet.R.hp = null; this.live = this.seen = false; this.rt = this.anc = this.sp = null; this.lv = null; if (this.ac) this.ac.fill(0); this.ka = null; this.low = 0; this.dirs = {}; }

  // messo di colpo in una postura (stacco): coi piedi già al loro posto (env.piedi, se ce l'hanno)
  place(q, env) { if (env) this.env = env; this.pr = null; this.feet.L.hp = this.feet.R.hp = null; this.p.set(q); this.v.fill(0); if (this.ac) this.ac.fill(0); this.rt = this.anc = this.sp = null; this.ka = null; this.dirs = {}; this.low = 0; for (const s of 'LR') { const g = this.footGoal(s, {}); Object.assign(this.feet[s], { x: g.x, z: g.z, d: g.d, s: 1, up: 0, pitch: 0 }); } }

  // dove dovrebbero stare i piedi (punta), in base al bacino
  // passo: da 0 (fermo, coi piedi della postura) a 1 (cammina: piedi pari, uno per parte; prima il sinistro faceva passi lunghi e il destro corti)
  footGoal(s, out, pose, passo = 0) {
    const fx0 = this.env && this.env.piedi && this.env.piedi[s]; if (fx0) { out.x = fx0.x; out.z = fx0.z; out.d = fx0.d; return out; } // piede in un posto preciso (nell'impugnatura posteriore)
    const p = pose || this.p, y = p[YAW] * RD, lx = Math.cos(y), lz = -Math.sin(y), fx = Math.sin(y), fz = Math.cos(y), a = p[s === 'L' ? LA : RA] * (1 - passo) + (s === 'L' ? 0.085 : -0.085) * passo; let b = p[s === 'L' ? LF : RF] * (1 - passo) + 0.075 * passo;
    // molto in basso si mette in ginocchio sul destro: il piede arretra di quanto basta perché il ginocchio tocchi terra
    if (s === 'R' && p[PH] < 0.52) { const e = p[PH] - 0.07, k = ease(clamp((0.52 - p[PH]) / 0.07, 0, 1)), kn = Math.sqrt(Math.max(this.Lc ** 2 - e * e, 0)) - Math.sqrt(this.Ld ** 2 - 0.0081) - 0.085; b += (kn - b) * k; }
    out.x = p[PX] + lx * a + fx * b; out.z = p[PZ] + lz * a + fz * b; out.d = p[YAW] + (s === 'L' ? 16 : -26);
    // non sotto il tronco a terra, non sulle radici della pianta
    if (this.env && this.env.wall != null) out.x = this.env.lato < 0 ? Math.max(out.x, this.env.wall) : Math.min(out.x, -this.env.wall);
    const T = this.env && this.env.trunk; if (T) { const dx = out.x - T.x, dz = out.z - T.z, q = Math.hypot(dx, dz) || 1, R = T.r * 1.4 + 0.08; if (q < R) { out.x = T.x + dx / q * R; out.z = T.z + dz / q * R; } }
    return out;
  }

  // le molle col peso del corpo: verso la postura voluta (t), senza superare velocità e accelerazioni di una persona
  inerzia(dt, vert) {
    const p = this.p, v = this.v, t = this.t, ac = this.ac || (this.ac = new Float64Array(NP)), n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, sm = 1 - Math.exp(-h / 0.045), up = t[PH] > p[PH];
    // braccio quasi disteso: chi si alza o si sposta frena prima di arrivare in fondo, non quando il gomito è già dritto
    if (this.bra && this.sp) for (let i = 0; i < 2; i++) { const b = this.bra[i], q = Math.min(b.q * Math.min(1, dt / 0.05), 8 * dt); if (q > 0) { v[PX] += b.e.x * q; v[PZ] += b.e.z * q; v[PH] += b.e.y * q; } }
    for (let q = 0; q < n; q++) {
      { const ex = t[PX] - p[PX], ez = t[PZ] - p[PZ], e = Math.hypot(ex, ez), g = e > 1e-6 ? Math.min(KM[0], Math.sqrt(1.3 * AM[0] / e)) : 0; const ff = 0.6 * clamp((e - 0.05) / 0.25, 0, 1); let wx = this.tv[0] * ff + g * ex, wz = this.tv[1] * ff + g * ez; const w = Math.hypot(wx, wz); if (w > VM[0]) { wx *= VM[0] / w; wz *= VM[0] / w; }
        let ax = (wx - v[PX]) / 0.08, az = (wz - v[PZ]) / 0.08; const a = Math.hypot(ax, az); if (a > AM[0]) { ax *= AM[0] / a; az *= AM[0] / a; } ac[PX] += (ax - ac[PX]) * sm; ac[PZ] += (az - ac[PZ]) * sm; v[PX] += ac[PX] * h; v[PZ] += ac[PZ] * h; p[PX] += v[PX] * h; p[PZ] += v[PZ] * h; }
      // in ginocchio e su: con più calma
      for (let i = 2; i < NP; i++) { const A = i === PH && vert ? (up ? 3.5 : 3) : AM[i], e = t[i] - p[i], b = Math.abs(e), w = Math.sign(e) * Math.min(KM[i] * b, Math.sqrt(1.3 * A * b), i === PH && vert ? 0.7 : VM[i]); ac[i] += (clamp((w - v[i]) / 0.08, -A, A) - ac[i]) * sm; v[i] += ac[i] * h; p[i] += v[i] * h; }
      const lo = vert ? 0.29 : 0.36; if (p[PH] < lo && v[PH] < 0) { v[PH] *= 0.8; if (p[PH] < lo - 0.03) { p[PH] = lo - 0.03; v[PH] = 0; } }
    }
  }

  steps(dt) {
    // chi scavalca un tronco: il percorso dei piedi è già scritto (traversa.js)
    if (this.env.passi) { for (const s of 'LR') { const q = this.env.passi[s], f = this.feet[s]; f.x = q.x; f.z = q.z; f.d = q.d; f.up = q.up; f.pitch = q.pitch; f.s = 1; f.aim = null; } this.still = 0; return; }
    // negli ultimi passi i piedi vanno già dove serviranno nella postura d'arrivo (aim); un passo già cominciato non cambia meta
    // Per uno spostamento breve i piedi vanno subito dove serviranno alla fine, insieme al corpo: prima aspettavano che il corpo si fosse già spostato
    // e le gambe restavano indietro, storte
    const F = this.feet, E = this.env, near = !E.pose && !E.flee && !E.aim && Math.hypot(this.t[PX] - this.p[PX], this.t[PZ] - this.p[PZ]) < 0.6 && Math.hypot(...this.tv) < 0.7, A = E.aim || (near ? this.t : null); for (const s of 'LR') if (near && F[s].s < 0.7 && F[s].vivo) F[s].aim.set(this.t);
    const L = this.lv || (this.lv = [0, 0]), kv = 1 - Math.exp(-dt / 0.08), vx = L[0] += (this.v[PX] - L[0]) * kv, vz = L[1] += (this.v[PZ] - L[1]) * kv, V = Math.hypot(vx, vz), kw = ease(clamp((V - 0.4) / 0.5, 0, 1)), lead = 0.15 * ease(clamp((V - 0.12) / 0.3, 0, 1)) + 0.05 * kw;
    const goal = (s) => { const f = F[s], q = f.s < 1 ? f.aim : A, o = this.footGoal(s, {}, q, q ? 0 : kw), d = f.s < 1 && f.q ? f.q.d : f.d; o.d = d + wrap((o.d - d) * RD) / RD; return o; }, g = { L: goal('L'), R: goal('R') }; let worst = null, we = 0, ww = 0;
    for (const s of 'LR') {
      const f = F[s];
      if (f.s < 1) {
        // passo in corso: arriva dove serve adesso, non dove serviva quando è partito. Se a metà passo la meta salta (cambia il gesto, il tronco scorre)
        // il piede ci arriva con una curva: prima si spostava anche di 12 cm in un fotogramma
        const q = f.q, w = 20, ex = Math.exp(-w * dt), viv = near && f.s < 0.7 && f.vivo, mv = (k, m, u) => { const a = q[k] - m, b = q[k + 'v'] - u, c = b + w * a; q[k] = m + (a + c * dt) * ex; q[k + 'v'] = u + (b - w * c * dt) * ex; };
        mv('x', g[s].x, f.aim ? viv ? this.tv[0] : 0 : vx); mv('z', g[s].z, f.aim ? viv ? this.tv[1] : 0 : vz); mv('d', g[s].d, 0);
        const s0 = f.s, x0 = f.x, z0 = f.z; f.s = Math.min(1, f.s + dt / (E.aim || E.segue ? f.T : Math.max(Math.min(f.T, 0.36), f.T / (1 + 0.45 * kw)))); const e = minj(f.s) * (1 - f.k) + passo(f.s) * f.k, ld = f.aim ? 0 : lead; f.x = f.fx + (q.x + vx * ld - f.fx) * e; f.z = f.fz + (q.z + vz * ld - f.fz) * e; f.d = f.fd + (q.d - f.fd) * e; { const l = Math.hypot(f.x - x0, f.z - z0), m = 2.8 * dt; if (E.segue && l > m) { f.x = x0 + (f.x - x0) * m / l; f.z = z0 + (f.z - z0) * m / l; f.s = s0; } } /* la meta è cambiata a metà passo: il piede ci mette di più, non corre */ f.up = f.lift * Math.sin(Math.PI * f.s) ** 2; f.pitch = 30 * Math.sin(Math.PI * Math.min(1, f.s * 1.3)) ** 2 * (1 - 0.6 * f.s);
        if (f.s === 1) f.up = f.pitch = 0;
      } else {
        let ex = g[s].x - f.x, ez = g[s].z - f.z; if (V > 0.25) { const al = (ex * vx + ez * vz) / V; if (al < 0) { ex -= al * vx / V; ez -= al * vz / V; } }
        // di lato si muove prima il piede dalla parte dove si va: con l'altro le gambe si incrociano
        const y = this.p[YAW] * RD, la = (ex * Math.cos(y) - ez * Math.sin(y)) * (s === 'L' ? 1 : -1), e = Math.hypot(ex, ez) + Math.abs(g[s].d - f.d) * 0.0022, w = e + 0.6 * clamp(la, 0, 0.3); if (w > ww) { ww = w; we = e; worst = s; }
      }
    }
    const moving = F.L.s < 1 || F.R.s < 1; this.still = we > 0.045 && !moving ? this.still + dt : 0;
    // chi ha fretta stacca il piede rimasto lontano appena l'altro sta per posarsi: prima la gamba si tendeva e il bacino scendeva e risaliva di 9 cm in un attimo
    const tesa = moving && worst && V > 0.6 && F[worst === 'L' ? 'R' : 'L'].s > 0.7 && Math.hypot(F[worst].x - this.p[PX], F[worst].z - this.p[PZ]) > 0.48;
    if ((!moving || tesa) && worst && (we > 0.13 || this.still > 0.7)) {
      // un passo lungo camminando in fretta dura di più: il piede non passa i 4,4 m/s di media
      const f = F[worst], v = V, lungo = v > 0.8 ? Math.min(0.5, (we + 0.15 * v) / (4.4 - Math.min(v, 2.4))) : 0; Object.assign(f, { vivo: near, aim: A && Float64Array.from(A), q: { x: g[worst].x, z: g[worst].z, d: g[worst].d, xv: A ? near ? this.tv[0] : 0 : vx, zv: A ? near ? this.tv[1] : 0 : vz, dv: 0 }, s: 1e-4, fx: f.x, fz: f.z, fd: f.d, k: clamp((v - 0.6) / 0.6, 0, 1), T: E.segue ? clamp((we + 0.3 * v) / 1.7, 0.36, 0.62) : clamp(0.42 + 0.2 * we - 0.1 * v, Math.max(lungo, 0.33 + 0.03 * clamp((v - 1.2) / 0.5, 0, 1)), 0.55), lift: E.piedi && E.piedi[worst].alza || clamp(0.035 + we * 0.16, 0.035, 0.1) }); this.still = 0;
      if (E.ostacolo) { const h = E.ostacolo(f.x, f.z, g[worst].x, g[worst].z); if (h > 0.02) { f.lift = Math.max(f.lift, h + 0.07); f.T += 0.9 * Math.max(0, f.lift - 0.1); } } // rami da scavalcare: il piede sale di più e ci mette di più
    }
  }

  // gomiti e ginocchia girano piano attorno alla linea fra spalla e polso (o anca e caviglia): mai uno scatto da un lato all'altro
  glide(k, dir, u) {
    const g = this.dirs[k], U = this.us || (this.us = {}); if (!g || !this.dt || !U[k]) { this.dirs[k] = dir.clone(); U[k] = u.clone(); return dir; }
    g.applyQuaternion(_iq.setFromUnitVectors(U[k], u)); U[k].copy(u); // l'asse del braccio è girato: il gomito gira con lui
    // angolo da g a dir attorno a u; al massimo 6 rad/s (gomito e ginocchio a ~1,5 m/s), con partenza e arrivo graduali
    g.addScaledVector(u, -g.dot(u)); if (g.length() < 0.15) g.copy(dir); g.normalize(); const w = _x.crossVectors(u, g), a = Math.atan2(dir.dot(w), dir.dot(g)), dv = this.dv || (this.dv = {}), v0 = dv[k] || 0;
    const v = dv[k] = v0 + clamp(Math.sign(a) * Math.min(12 * Math.abs(a), 6, Math.sqrt(70 * Math.abs(a))) - v0, -45 * this.dt, 45 * this.dt), d = v * v0 >= 0 && Math.abs(v * this.dt) > Math.abs(a) && v * a > 0 ? a : v * this.dt;
    g.multiplyScalar(Math.cos(d)).addScaledVector(w, Math.sin(d)).normalize(); return dir.copy(g);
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
  // polo: da che parte sta il gomito (mano libera, andatura.js), e quanto conta (0-1)
  arm(s, S, W, swivel, R2, front, polo = null, kp = 0) {
    const r = this.rest[s], La = this.La, Lb = this.Lb, D = _a.subVectors(W, S), dist = D.length(), dc = Math.min(dist, 0.9995 * (La + Lb)), u = _b.copy(D).divideScalar(dist), x = (La * La - Lb * Lb + dc * dc) / (2 * dc), hh = Math.sqrt(Math.max(La * La - x * x, 1e-9));
    const dn = _c.set(0, -1, 0); dn.addScaledVector(u, -dn.dot(u)); if (dn.length() < 0.05) dn.copy(front).negate().addScaledVector(u, front.dot(u)); dn.normalize();
    const out = _d.crossVectors(u, dn), side = _e.set(r.sg, 0, 0).applyQuaternion(R2); if (out.dot(side) < 0) out.negate();
    // accanto alla pianta il gomito gira quanto serve perché il braccio le passi a fianco
    let sw = swivel * RD; const T = this.env.trunk;
    if (T && Math.hypot(S.x - T.x, S.z - T.z) < T.r + 0.75) {
      const free = (a) => { const e = new V().copy(S).addScaledVector(u, x).addScaledVector(dn, hh * Math.cos(a)).addScaledVector(out, hh * Math.sin(a)); return Math.min(axisDist(S, e, T), axisDist(e, W, T)) - T.r - 0.055; };
      let best = free(sw), at = sw; for (let i = 1; i <= 8 && best < 0; i++) for (const g of [1, -1]) { const a = sw + g * i * 14 * RD, d = free(a); if (d > best + 0.002) { best = d; at = a; } } sw = at;
    }
    const dq = dn.multiplyScalar(Math.cos(sw)).addScaledVector(out, Math.sin(sw)); if (polo && kp > 0) { const e = new V().copy(polo); e.addScaledVector(u, -e.dot(u)); if (e.length() > 0.004) dq.multiplyScalar(1 - kp).addScaledVector(e.normalize(), kp).normalize(); }
    const q = this.glide('g' + s, dq, u), E = this.H[s + ' Forearm'].copy(S).addScaledVector(u, x).addScaledVector(q, hh);
    const a1 = new V().subVectors(E, S), f1 = new V().subVectors(W, E), h1 = new V().crossVectors(a1, f1); if (h1.lengthSq() < 1e-10) h1.crossVectors(a1, q);
    this.H[s + ' UpperArm'].copy(S); this.R[s + ' UpperArm'].multiplyQuaternions(frameQ(a1, h1, _q), r.up); this.R[s + ' Forearm'].multiplyQuaternions(frameQ(f1, h1, _q), r.fo);
    return f1.normalize();
  }

  // saw: gruppo della motosega già al suo posto. env: { r raggio del tronco, wall limite dei piedi, gas 0-1, cam posizione della telecamera, look punto guardato }
  update(dt, saw, env) {
    if (!this.ready) return;
    this.group.visible = this.on; if (!this.on) return;
    const EP = env.pose && !env.segue; // segue: la postura è solo una meta, il corpo ci va col suo peso (sramatura)
    this.env = env; this.time += dt; this.dt = this.live ? dt : 0; const M = saw.matrixWorld, m = M.elements, p = this.p, v = this.v, t = this.t, H = this.H, R = this.R, H0 = this.H0;
    const ME = _me.multiplyMatrices(M, this.C), oy = ME.elements[13]; if (env.pose) { t.set(env.pose); t[YAW] = p[YAW] + wrap((t[YAW] - p[YAW]) * RD) / RD; this.anc = null; } else this.goal(this.mira(M, dt, env.meta), env, t);
    if (!Number.isFinite(p[0] + p[1] + p[2] + p[3] + p[4])) { this.snap(); if (this.cr) this.cr.set(0, 0, 0); this.gp = this.gz = this.hy = null; this.low = this.wk = this.sw = 0; } // mai restare con numeri non validi
    if (!this.live) { p.set(t); v.fill(0); this.tv = [0, 0]; this.to = [t[PX], t[PZ]]; this.live = true; for (const s of 'LR') { const g = this.footGoal(s, {}); Object.assign(this.feet[s], { x: g.x, z: g.z, d: g.d, s: 1, up: 0, pitch: 0 }); } }
    // chi sposta la motosega cammina con lei: il corpo parte insieme e resta indietro di poco (velocità della postura voluta, fino a 1,6 m/s)
    // attrezzo in mano: la postura è già calcolata istante per istante, si segue com'è
    if (env.rigid && dt > 0) {
      // chi si stava muovendo quando comincia un gesto già scritto non si ferma di colpo: la sua velocità si spegne in un paio di decimi
      const o = this.rt || (this.rq = Float64Array.from(v), this.rT = 0, this.rt = Float64Array.from(t)), kq = (this.rT += dt) * Math.exp(-this.rT / 0.14), rq = this.rq; for (let i = 0; i < NP; i++) { v[i] += (clamp((t[i] - o[i]) / dt, -400, 400) - v[i]) * Math.min(1, dt * 25); p[i] = t[i] + (this.rT < 1 ? rq[i] * kq : 0); } o.set(t); this.tv = [v[PX], v[PZ]]; this.to = [t[PX], t[PZ]]; }
    else { const k = 1 - Math.exp(-dt * 16), vm = env.flee ? 2.3 : 1.6, lim = (x) => clamp(x, -vm, vm); if (dt > 0) [PX, PZ].forEach((j, i) => { this.tv[i] += (lim((t[j] - this.to[i]) / dt) - this.tv[i]) * k; this.to[i] = t[j]; }); }
    // in ginocchio non si cammina: per spostarsi si tira su accovacciato, poi torna giù
    if (env.vert) { const q = Math.hypot(this.tv[0], this.tv[1]); this.up = clamp((this.up || 0) + (q > 0.22 ? 6 : -1.6) * dt, 0, 1); const k = clamp((m[13] - 0.36) / 0.26, 0, 1), h = 0.62 + 0.18 * k; if (t[PH] < h) {
      // con la motosega alzata cammina quasi in piedi e se la tiene più vicina: il bacino le va incontro fino a 25 cm
      const e = ease(this.up), a = 0.25 * k * e * clamp((h - t[PH]) / 0.2, 0, 1), dx = m[12] - t[PX], dz = m[14] - t[PZ], l = Math.hypot(dx, dz) || 1; t[PX] += dx / l * a; t[PZ] += dz / l * a; t[PH] += (h - t[PH]) * e; } } else this.up = 0;
    // molle: il bacino è pesante, il busto un po' meno, gomiti e mano scorrono piano
    const W0 = [9, 9, 9, 7, 9, 8, 9, 4, 6, 6, 8, 8, 9, 9, 9, 9];
    if (!env.rigid) this.rt = null;
    if (!env.rigid && !env.flee) this.inerzia(dt, env.vert);
    else if (!env.rigid) for (let n = 0, k = Math.max(1, Math.ceil(dt / 0.012)), h = dt / k; n < k; n++) for (let i = 0; i < NP; i++) { const w = i === PH && env.vert ? (t[PH] > p[PH] ? 8 : 5.5) : i === YAW && env.flee ? 12 : W0[i], vt = i === PX ? this.tv[0] * 0.75 : i === PZ ? this.tv[1] * 0.75 : 0; v[i] += (w * w * (t[i] - p[i]) - 2 * w * (v[i] - vt)) * h; p[i] += v[i] * h; }
    p[PH] = Math.min(p[PH], this.hMax);
    this.steps(dt);
    // rami a terra (env.suola): la suola sta sopra il loro spessore, schiacciato
    { let g = 0; for (const s of 'LR') { const f = this.feet[s], h = env.suola ? env.suola(f.x, f.z, f.d) : 0; f.gh = this.dt ? (f.gh || 0) + (h - (f.gh || 0)) * (1 - Math.exp(-dt / 0.06)) : h; g += 0.45 * f.gh; } this.sul = g; }
    // respiro e piccoli spostamenti di peso: nessuno sta fermo come una statua
    const T = this.time, br = Math.sin(T * 1.7), sw = Math.sin(T * 0.61) + 0.6 * Math.sin(T * 0.37 + 1), lean = p[LEAN] + 0.35 * br, side = p[SIDE] + 0.5 * sw, Fl = this.feet.L, Fr = this.feet.R;
    // Il peso scende un po' quando si alza un piede. Camminando dritto è il contrario: la gamba che regge si distende e il bacino è più
    // alto a metà passo, più basso coi due piedi a terra
    const swing = Math.sin(Math.PI * (Fl.s < 1 ? Fl.s : Fr.s < 1 ? Fr.s : 0)), wk = clamp((Math.hypot(v[PX], v[PZ]) - 0.45) / 0.6, 0, 1) * clamp((p[PH] - 0.8) / 0.07, 0, 1); this.wk = (this.wk || 0) + (wk - (this.wk || 0)) * (1 - Math.exp(-dt * 8)); this.sw = (this.sw || 0) + (swing - (this.sw || 0)) * (1 - Math.exp(-dt * 22));
    const bob = env.passi ? 0 : Math.max(Fl.up, Fr.up) * 0.16 * (1 - this.wk) + this.wk * (p[PH] - (this.hMax - 0.004) + 0.026 * (1 - this.sw));
    // gas e luce del cielo per vertice
    this.gas += (env.gas - this.gas) * Math.min(1, dt * 22); this.u.gas.value = this.gas;
    { const y = clamp(oy, this.ky[0], this.ky[3]), w = [0, 0, 0, 0]; let j = 0; while (j < 2 && y > this.ky[j + 1]) j++; const f = (y - this.ky[j]) / (this.ky[j + 1] - this.ky[j]); w[j] = 1 - f; w[j + 1] = f; this.u.aoW.value.set(...w); }
    const qY = aa(UP, p[YAW] * RD), left = new V(1, 0, 0).applyQuaternion(qY), front = new V(0, 0, 1).applyQuaternion(qY);
    let low = this.live && this.low ? this.low * Math.exp(-dt * 5) : 0; const bend = (q, tw = 0, ax = 0) => aa(UP, tw * RD).multiply(aa(left, (Math.min(lean + low, Math.max(98, Math.min(lean, 118))) * q + (env.anca || 0)) * RD)).multiply(aa(front, side * q * RD)).multiply(aa(UP, ax * (env.torci || 0) * RD)).multiply(qY); // torci: busto girato attorno alla schiena (gradi). anca: bacino chinato in avanti con le gambe diritte, oltre alla schiena
    // Chi cammina: bacino e busto girano, si inclinano e si spostano a ogni passo come in chi cammina davvero (andatura.js). an: lo dà chi ha deciso i passi
    const an = this.an = env.passi && env.passi.an || this.fermo || (this.fermo = corpoPasso(0, 0.6, 0, vuoto())), va = an.k > 0.002, off = (w) => aa(UP, (an.pel[0] + (an.tor[0] - an.pel[0]) * w) * RD).multiply(aa(left, (an.pel[1] + (an.tor[1] - an.pel[1]) * w) * RD)).multiply(aa(front, (an.pel[2] + (an.tor[2] - an.pel[2]) * w) * RD));
    const torso = () => { R.Pelvis.copy(bend(0.46)); R.Spine.copy(bend(0.6, 0, 0.35)); R.Spine1.copy(bend(0.82, p[TWIST] * 0.45, 0.7)); R.Spine2.copy(bend(1, p[TWIST], 1)); if (va) { R.Pelvis.premultiply(off(0)); R.Spine.premultiply(off(0.3)); R.Spine1.premultiply(off(0.66)); R.Spine2.premultiply(off(1)); } };
    // gamba d'appoggio che resta indietro: il bacino scende quel tanto che basta perché il piede non venga trascinato (strisciava anche di 13 cm)
    { let g = 0; if (this.dt && this.seen && !EP) for (const s of 'LR') { const f = this.feet[s]; if (f.s < 1) continue;
      const r = this.rest[s], q = aa(UP, f.d * RD), A = _d.copy(r.foot).applyQuaternion(aa(_e.set(1, 0, 0).applyQuaternion(q), 56 * RD).multiply(q)), S = H[s + ' Thigh'], h = H.Pelvis, x = p[PX] + v[PX] * 0.05 + S.x - h.x - f.x - A.x, z = p[PZ] + v[PZ] * 0.05 + S.z - h.z - f.z - A.z, m2 = ((this.Lc + this.Ld) * 0.99) ** 2 - x * x - z * z;
      g = Math.max(g, p[PH] - bob + S.y - h.y - r.toeY - A.y - Math.sqrt(Math.max(m2, 0.04))); }
      this.giu = (this.giu || 0) + (Math.min(g, 0.2) - (this.giu || 0)) * (1 - Math.exp(-dt / (g > (this.giu || 0) ? 0.05 : 0.09))); }
    const P = H.Pelvis.set(p[PX] + 0.003 * sw * left.x + an.bac[0] * left.x + an.bac[2] * front.x, p[PH] - bob - this.giu + this.sul, p[PZ] + 0.003 * sw * left.z + an.bac[0] * left.z + an.bac[2] * front.z), next = (a, b, q) => H[b].copy(H0[b]).sub(H0[a]).applyQuaternion(q).add(H[a]);
    // polsi: sinistra girata attorno al tubo, destra fissa sul grilletto. Con la barra in piano la sinistra scorre di 3 cm verso il lato frizione,
    // che sta in su: come nel video "Plunge Cut & Trigger", e l'avambraccio passa sopra la motosega col polso più dritto
    // Mano libera: il braccio pende dalla spalla e dondola col passo
    const libero = {}; if (env.hands) { torso(); next('Pelvis', 'Spine', R.Pelvis); next('Spine', 'Spine1', R.Spine); next('Spine1', 'Spine2', R.Spine1); for (const s of 'LR') { const S = new V().subVectors(H0[s + ' UpperArm'], H0.Spine2).applyQuaternion(R.Spine2).add(H.Spine2), a = an[s], u = new V(...a.u).applyQuaternion(qY).multiplyScalar(this.La), f = new V(...a.f).applyQuaternion(qY).multiplyScalar(this.Lb); libero[s] = { W: u.clone().add(f).add(S), e: u }; } }
    const f0 = Math.atan2(m[5], m[9]) / RD, scorre = 0.03 * clamp((58 - f0) / 36, 0, 1), G = {}; let open = 0, openR = 0; for (const s of 'LR') {
      const r = this.rest[s], A = new THREE.Matrix4().multiplyMatrices(M, this.adj[s]); if (r.asse) { const q = aa(r.asse, p[ROLL] * RD), c = new V().copy(r.centro).applyQuaternion(q).negate().add(r.centro).addScaledVector(r.asse, scorre * Math.sign(r.asse.z)); A.multiply(_m.compose(c, q, one)); }
      G[s] = { A, W: r.W.clone().applyMatrix4(A), q: new Q().setFromRotationMatrix(_m.extractRotation(A)).multiply(r.Rh), r };
      // La mano lascia la motosega: hands[s] = { a, b, k }, da a verso b (k da 0 a 1). Ognuna è null (la motosega), { T, h, ro } (un manico
      // tondo), { A } (stessa presa di partenza, portata altrove: matrice nel mondo), { P, N, F, dito } (palmo aperto o punta dell'indice) o { W } (mano libera: segue l'avambraccio). su: di quanto si alza a metà strada (m)
      const h = env.hands && env.hands[s]; if (h) {
        const g = G[s], sega = { W: g.W, q: g.q }, at = (t) => !t ? sega : t.A ? { W: r.W.clone().applyMatrix4(t.A), q: new Q().setFromRotationMatrix(_m.extractRotation(t.A)).multiply(r.Rh) } : t.N ? this.palm(t.P, t.N, t.F, s === 'R' ? 'R2' : 'L', t.dito) : t.T ? this.grip(s === 'R' ? 'R2' : 'L', t.T, t.h, t.ro, {}) : { W: t.libero ? libero[s].W : t.W, q: t.q || null }, A = at(h.a), B = at(h.b), k = h.k, d = A.W.distanceTo(B.W);
        const ap = Math.min(1, (A.q ? A.open || 0 : 0.42) * (1 - k) + (B.q ? B.open || 0 : 0.42) * k + (h.su != null && A.q && B.q ? 0.55 * Math.sin(Math.PI * k) : 0)); if (s === 'L') open = ap; else openR = ap; // mano libera: mezza aperta
        g.r = s === 'R' && (k < (h.a ? (h.b ? 0.5 : 0.85) : 0.15) ? h.a : h.b) ? this.rest.R2 : r; g.free = (A.q ? 0 : 1 - k) + (B.q ? 0 : k); g.kp = (h.a && h.a.libero ? 1 - k : 0) + (h.b && h.b.libero ? k : 0); g.polo = libero[s].e; g.out = true;
        g.W = A.W.clone().lerp(B.W, k); if (h.su != null) g.W.y += h.su * Math.sin(Math.PI * k); else if (A.q && B.q) g.W.addScaledVector(front, 0.12 * Math.min(d, 0.6) * Math.sin(Math.PI * k));
        g.q = A.q && B.q ? A.q.clone().slerp(B.q, k) : (A.q || B.q || sega.q).clone();
      }
    }
    // Freno della catena: la sinistra gira attorno al tubo e spinge il paramano, o ci passa sopra le dita e lo riprende (freno.js). f: giro attorno al
    // tubo in più della presa (ro, gradi), rotazione residua (e) e spostamento (s) nel sistema della motosega, dita a uncino (w) o aperte (o)
    const F = env.freno && !(env.hands && env.hands.L) ? env.freno(p[ROLL]) : null; if (F) {
      const g = G.L, r = this.rest.L, B = this.adj.L, c = new V().copy(r.centro).applyMatrix4(B), ax = _a.copy(r.asse).transformDirection(B).clone(), l = Math.hypot(...F.e), R0 = aa(ax, F.ro * RD); if (l > 1e-7) R0.multiply(aa(_b.set(F.e[0] / l, F.e[1] / l, F.e[2] / l), l));
      g.W0 = g.W.clone(); g.W = _c.copy(r.W).applyMatrix4(B).sub(c).applyQuaternion(R0).add(c).add(_b.set(...F.s)).addScaledVector(ax, scorre * Math.sign(ax.z)).clone().applyMatrix4(M);
      g.q = new Q().setFromRotationMatrix(_m.extractRotation(M)).multiply(R0).multiply(new Q().setFromRotationMatrix(_m.extractRotation(B))).multiply(r.Rh); g.fr = F; open = F.o;
    }
    this.u.unc.value = F ? F.w : 0; if (F) this.u.open.value = F.o; else
    this.u.open.value += (open - this.u.open.value) * (this.dt ? Math.min(1, dt * 14) : 1); this.u.openR.value += (openR - this.u.openR.value) * (this.dt ? Math.min(1, dt * 18) : 1);
    if (this.mesh.guantoR2) { const t = G.R.r === this.rest.R2; this.mesh.guantoR2.visible = t; this.mesh.guantoR.visible = !t; }
    this.wrist = { L: G.L.W, R: G.R.W }; this.wq = { L: G.L.q, R: G.R.q };
    const Sh = {}, reach = (this.La + this.Lb) * 0.988, dg = new V(); let mv = 0; // dg: quanto le braccia tese si tirano dietro il corpo
    // con una postura già scritta il corpo cede di poco verso le mani (al massimo 5 cm): ci arriva e torna piano, senza lo scatto di quando il braccio
    // torna ad arrivarci
    const cr = this.cr || (this.cr = new V()); if (EP && this.dt) { cr.multiplyScalar(Math.exp(-dt / 0.22)); p[PX] += cr.x; p[PZ] += cr.z; P.add(cr); p[PH] = Math.min(this.hMax, p[PH] + cr.y); mv = cr.length(); } else cr.set(0, 0, 0);
    // Col braccio quasi disteso va avanti la spalla (la scapola scivola sul torace: fino a 22 gradi di clavicola, 4-5 cm), prima che si
    // muova il corpo: è il gesto con cui si arriva un po' più in là senza fare un passo. Al massimo 260 gradi al secondo (stima)
    const pr = this.pr || (this.pr = { L: 0, R: 0 }), S0 = {}, av = { L: 0, R: 0 };
    for (let it = 0; it < 9; it++) {
      if (env.trunk && it < 6) this.clearTrunk(P, env.trunk, ME);
      torso(); next('Pelvis', 'Spine', R.Pelvis); next('Spine', 'Spine1', R.Spine); next('Spine1', 'Spine2', R.Spine1); next('Spine2', 'Neck', R.Spine2);
      let far = 0, dir = null;
      for (const s of 'LR') {
        const r = this.rest[s], C = H[s + ' Clavicle'].copy(H0[s + ' Clavicle']).sub(H0.Spine2).applyQuaternion(R.Spine2).add(H.Spine2), v0 = new V().subVectors(H0[s + ' UpperArm'], H0[s + ' Clavicle']).applyQuaternion(R.Spine2), d = new V().subVectors(G[s].W, C).normalize();
        const ax = new V().crossVectors(_a.copy(v0).normalize(), d), cl = p[s === 'L' ? CL : CR], qa = ax.length() > 1e-6; if (qa) ax.normalize();
        const spalla = (g) => { const q = qa ? aa(ax, g * RD) : new Q(); R[s + ' Clavicle'].multiplyQuaternions(q, R.Spine2); return v0.clone().applyQuaternion(q).add(C); };
        if (!it) {
          S0[s] = spalla(cl); let to = 0; if (!EP && !G[s].out && this.dt && qa) { const D = _a.subVectors(G[s].W, S0[s]), manca = D.length() - reach + 0.03; if (manca > 0) { const t = Math.sin(Math.acos(clamp(_c.subVectors(S0[s], C).normalize().dot(D.normalize()), -1, 1))); to = Math.min(22, manca / (this.lc * Math.max(0.35, t)) / RD); } }
          pr[s] = this.dt ? pr[s] + clamp((to - pr[s]) * (1 - Math.exp(-dt / 0.035)), -160 * dt, 260 * dt) : 0;
        }
        Sh[s] = spalla(cl + pr[s]); const e = _b.subVectors(G[s].W0 || G[s].W, Sh[s]); let l = e.length() - reach; if (EP && G[s].out) l = l + mv > 0 ? 0.05 * (1 - Math.exp(-(l + mv) / 0.05)) - mv : 0;
        if (l > far) { far = l; dir = e.clone().normalize(); }
      }
      if (!dir || far < 1e-5) break; mv += far;
      // il braccio non arriva: si sposta tutto il corpo, le mani non lasciano mai le impugnature
      // (il bacino non scende sotto i 36 cm: più in basso di così si piega la schiena)
      if (EP) cr.addScaledVector(dir, far).clampLength(0, 0.14); // oltre, la postura è sbagliata: meglio un braccio teso che un corpo a terra
      dg.addScaledVector(dir, far); p[PX] += dir.x * far; p[PZ] += dir.z * far; P.x += dir.x * far * 1.02; P.z += dir.z * far * 1.02; const y = p[PH] + dir.y * far * 1.02, h = clamp(y, env.vert ? 0.29 : 0.36, this.hMax); P.y += h - p[PH]; p[PH] = h; low += clamp((h - y) * 125, 0, 30);
    }
    this.low = low;
    {
      const B = this.bra || (this.bra = [{ e: new V(), k: 1, c: 0, q: 0, s: 1 }, { e: new V(), k: 0, c: 0, q: 0, s: 1 }, { e: new V(), k: -1, c: 0, q: 0 }]), o = this.sp, n = { L: S0.L.add(dg), R: S0.R.add(dg), P: P.clone(), l: (G.L.W0 || G.L.W).clone(), r: G.R.W.clone() };
      ['L', 'R'].forEach((s, i) => { const e = B[i].e.subVectors(G[s].W0 || G[s].W, Sh[s]), l = e.length(); e.divideScalar(l || 1); const vs = o && this.dt ? _a.subVectors(n[s], o[s]).sub(dg).divideScalar(this.dt).dot(e) : 0, w = i ? 'r' : 'l', vw = o && this.dt ? _b.subVectors(n[w], o[w]).divideScalar(this.dt).dot(e) : 0, left = Math.max(0, reach - l) + (EP || G[s].out ? 0 : (22 - pr[s]) * RD * this.lc * 0.85); B[i].c = vs + left / 0.08; B[i].q = vw - vs - left / 0.12; B[i].s = left; });
      // verso di sé: fino a 13 cm si piegano i gomiti, poi deve arretrare anche lui
      const D = env.meta && env.meta.d, near = (p[PX] - t[PX] + (D ? D.x : 0)) * front.x + (p[PZ] - t[PZ] + (D ? D.z : 0)) * front.z; B[2].e.copy(front).negate(); B[2].c = (o && this.dt ? -_a.subVectors(n.P, o.P).divideScalar(this.dt).dot(front) : 0) + Math.max(0, 0.13 - near) / 0.06; this.sp = n;
    }
    // Camminando accanto a fusti e ceppi (env.evita: [x, z, raggio, altezza]) il braccio non ci passa dentro: gira attorno alla spalla quanto basta, con quello che porta
    if (env.evita) for (const s of 'LR') if (G[s].out) for (const o of env.evita) {
      const W = G[s].W, S = Sh[s], ax = o[0] - S.x, az = o[1] - S.z, D = Math.hypot(ax, az), R0 = o[2] + 0.075; if (D > R0 + 0.62) continue; const dx = W.x - S.x, dz = W.z - S.z, L = Math.hypot(dx, dz), k = clamp((ax * dx + az * dz) / (L * L || 1e-9), 0, 1); if (k < 0.1 || S.y + (W.y - S.y) * k > (o[3] || 9) + 0.06 || Math.hypot(dx * k - ax, dz * k - az) >= R0) continue;
      const aA = Math.atan2(az, ax), di = Math.atan2(Math.sin(Math.atan2(dz, dx) - aA), Math.cos(Math.atan2(dz, dx) - aA)), lim = Math.asin(Math.min(0.999, R0 / D)), fuori = (-az * left.x + ax * left.z) * (s === 'L' ? 1 : -1) >= 0 ? 1 : -1, g = aA + (Math.abs(di) < 0.4 * lim ? fuori : Math.sign(di)) * lim, l = Math.max(L, 0.12), ex = S.x + Math.cos(g) * l - W.x, ez = S.z + Math.sin(g) * l - W.z, h = env.hands && env.hands[s], t = h && (h.k < 0.5 ? h.a : h.b); W.x += ex; W.z += ez; if (t && t.T && t.mine) { t.T.elements[12] += ex; t.T.elements[14] += ez; }
    }
    // dove il braccio non arriva la mano si ferma prima, e quello che sta portando con lei
    for (const s of 'LR') if (G[s].out || G[s].fr) { const e = _b.subVectors(G[s].W, Sh[s]), l = e.length(); if (l > reach) { e.multiplyScalar((reach - l) / l); G[s].W.add(e); if (G[s].fr) continue; const h = env.hands[s], t = h.k < 0.5 ? h.a : h.b; if (t && t.T && t.mine) { t.T.elements[12] += e.x; t.T.elements[13] += e.y; t.T.elements[14] += e.z; } } }
    for (const s of 'LR') {
      const r = G[s].r, g = G[s], f = this.arm(s, Sh[s], g.W, p[s === 'L' ? EL : ER] + (g.fr ? g.fr.el : 0), R.Spine2, front, g.polo, g.kp || 0), lat = new V(0, 0, -r.sg).applyQuaternion(g.q);
      // mano libera: dritta con l'avambraccio, pollice in avanti
      if (g.free) { const y = _x.copy(f).negate().clone(), z = _y.copy(front).multiplyScalar(-r.sg).addScaledVector(y, r.sg * front.dot(y)).normalize().clone(), x = new V().crossVectors(y, z), q = new Q().setFromRotationMatrix(_m.makeBasis(x, y, z)); g.q.slerp(q, g.free); lat.set(0, 0, -r.sg).applyQuaternion(g.q); }
      lat.addScaledVector(f, -lat.dot(f)).normalize();
      if (g.out || g.fr) { const a = _q.copy(g.q).multiply(_iq.copy(r.Rh).invert()); g.A.compose(_a.copy(r.W).applyQuaternion(a).negate().add(g.W), a, one); }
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
      const r = this.rest[s], f = this.feet[s], S = H[s + ' Thigh'].copy(H0[s + ' Thigh']).sub(H0.Pelvis).applyQuaternion(R.Pelvis).add(P), qd = aa(UP, f.d * RD), rt = new V(1, 0, 0).applyQuaternion(qd), toe = new V(f.x, r.toeY + f.up + (f.gh || 0) + (env.piedi ? env.piedi[s].up * (f.s < 1 ? f.s : 1) : 0), f.z), max = (this.Lc + this.Ld) * 0.9985;
      let pitch = f.pitch || 0; const fd = new V(0, 0, 1).applyQuaternion(qd), K = H[s + ' Calf'], F = H[s + ' Foot'], u = new V(), pole = new V(), knee = new V(); let qf = null, rad = 0;
      for (let i = 0; i < 15; i++) {
        // il tallone si alza e si abbassa al massimo a 350 gradi al secondo, e a quella velocità ci arriva in 3-4 fotogrammi: fra una gamba distesa
        // e una piegata la soluzione cambiava di colpo e il piede scattava di dieci centimetri
        const last = i === 14; if (last) { if (this.dt && f.hp != null) { const a = pitch - f.hp, vm = Math.min(350, Math.sqrt(14000 * Math.abs(a))), v0 = f.hv || 0; f.hv = v0 + clamp(clamp(a / dt, -vm, vm) - v0, -7000 * dt, 7000 * dt); f.hp = pitch = f.hp + f.hv * dt; } else { f.hp = pitch; f.hv = 0; } }
        qf = aa(rt, pitch * RD).multiply(qd); const A = _d.copy(r.foot).applyQuaternion(qf).add(toe), D = u.subVectors(A, S), far = D.length() - max;
        const dist = clamp(D.length(), 0.12, max); u.normalize(); const x = (this.Lc ** 2 - this.Ld ** 2 + dist * dist) / (2 * dist), hh = Math.sqrt(Math.max(this.Lc ** 2 - x * x, 1e-9));
        pole.copy(front).multiplyScalar(0.75).addScaledVector(fd, 0.6).addScaledVector(left, 0.12 * r.sg); pole.addScaledVector(u, -pole.dot(u)).normalize();
        // scavalcando, la gamba di dietro passa col ginocchio in fuori e in alto
        if (env.polo && env.polo[s]) { const k = env.polo[s]; pole.multiplyScalar(1 - k).addScaledVector(left, 0.85 * r.sg * k).addScaledVector(front, 0.35 * k).addScaledVector(UP, 0.45 * k); pole.addScaledVector(u, -pole.dot(u)).normalize(); }
        knee.copy(S).addScaledVector(u, x); K.copy(knee).addScaledVector(pole, hh); F.copy(S).addScaledVector(u, dist); rad = hh;
        // gamba troppo lontana o caviglia troppo piegata (in ginocchio, oltre 30 gradi): si alza il tallone, la punta resta a terra
        const tilt = Math.atan2(_e.subVectors(K, F).dot(fd), Math.max(_e.y, 0.02)) / RD - 30, need = far > 0 ? pitch + 5.5 : Math.min(tilt, 62);
        if (last) break; if (need <= pitch + 0.5 || pitch > 61) i = 13; else pitch += Math.max(1, (Math.min(need, 62) - pitch) * (far > 0 ? 1 : 0.7));
      }
      // il braccio dello stesso lato passa accanto alla gamba, non dentro: il ginocchio si apre in fuori quanto serve
      if (!G[s].out) { const ou = _a.crossVectors(u, pole); if (ou.dot(left) * r.sg < 0) ou.negate(); const p0 = _b.copy(pole), E = H[s + ' Forearm'], A = H[s + ' UpperArm'], Wr = G[s].W; let la = -1, fi = 0;
        for (let i = 0; i <= 11; i++) {
          const g = i * 7 * RD; K.copy(knee).addScaledVector(p0, rad * Math.cos(g)).addScaledVector(ou, rad * Math.sin(g));
          const c = Math.min(segDist(S, K, E, Wr), segDist(K, F, E, Wr), segDist(S, K, A, E), segDist(K, F, A, E)) - 0.112;
          if (c >= 0) { fi = i ? g - 7 * RD * clamp(c / (c - la), 0, 1) : 0; break; } if (c > la || !i) fi = g; la = c;
        }
        if (fi) pole.copy(p0).multiplyScalar(Math.cos(fi)).addScaledVector(ou, Math.sin(fi)); }
      // Accanto a un fusto a terra (env.fianco: fin dove può stare il ginocchio, di lato): la gamba si apre verso la cima, non entra nel legno
      if (env.fianco != null) { const w = _a.crossVectors(u, pole), A = pole.x, C = w.x, g = (env.fianco - knee.x) / Math.max(rad, 1e-3), m2 = Math.max(Math.hypot(A, C), 1e-4); if (A > g) { const b = Math.atan2(C, A), e = Math.acos(clamp(g / m2, -1, 1)), t1 = wrap(b - e), t2 = wrap(b + e), a = Math.abs(t1) < Math.abs(t2) ? t1 : t2; pole.multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); } }
      this.glide('k' + s, pole, u);
      // Il ginocchio non entra nel terreno: gira attorno alla linea anca-caviglia quanto basta, dal lato dove sta già (o in fuori), e mai
      // di scatto
      { const w = _a.crossVectors(u, pole), A = pole.y, C = w.y, m2 = Math.max(Math.hypot(A, C), 1e-4), g = (0.065 - knee.y) / Math.max(rad, 1e-3), ka = this.ka || (this.ka = { L: 0, R: 0 }), a0 = this.dt ? ka[s] : 0; let to = 0;
        if (A < g) { const b = Math.atan2(C, A), e = Math.acos(clamp(g / m2, -1, 1)), q = a0 + (Math.abs(a0) < 0.15 ? 0.35 * Math.sign(w.dot(left) * r.sg) : 0), t1 = wrap(b - e - q), t2 = wrap(b + e - q); to = q + (Math.abs(t1) < Math.abs(t2) ? t1 : t2); }
        const d = wrap(to - a0), a = this.dt ? a0 + clamp(d, -13 * dt, 13 * dt) : to; ka[s] = wrap(a); if (Math.abs(a) > 1e-4) pole.multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); }
      K.copy(knee).addScaledVector(pole, rad);
      const a1 = new V().subVectors(K, S), c1 = new V().subVectors(F, K), h1 = new V().crossVectors(a1, c1);
      R[s + ' Thigh'].multiplyQuaternions(frameQ(a1, h1, _q), r.th); R[s + ' Calf'].multiplyQuaternions(frameQ(c1, h1, _q), r.ca); R[s + ' Foot'].copy(qf); R[s + ' Toe0'].copy(aa(rt, (pitch > 0 ? Math.min(pitch, Math.max(8, Math.asin(clamp(((f.up || 0) + 0.012) / 0.085, 0, 1)) / RD)) : pitch) * RD).multiply(qd)); H[s + ' Toe0'].copy(H0[s + ' Toe0']).sub(H0[s + ' Foot']).applyQuaternion(qf).add(F);
    }
    { const o = this.pH || (this.pH = new Float64Array(4)); o[0] = p[PX]; o[1] = p[PZ]; o[2] = p[YAW]; o[3] = p[PH]; }
    for (const k of B) { if (/Hand|Fore$/.test(k)) continue; const q = R[k], c = k === 'Head' ? TESTA : 1; this.bones[IB[k]].matrixWorld.compose(_a.copy(H0[k]).multiplyScalar(c).applyQuaternion(q).negate().add(H[k]), q, _b.set(c, c, c)); }
    this.fade(dt, env);
  }

  // Corpo abbandonato (colpito.js): S(k) dà dove sono le giunture. Le ossa tengono la loro lunghezza, contano le direzioni
  disteso(S, dt, env) {
    if (!this.ready) return; this.group.visible = this.on; if (!this.on) return; const H = this.H, R = this.R, H0 = this.H0, d = (a, b) => new V().subVectors(S(b), S(a)), d0 = (a, b) => new V().subVectors(H0[b], H0[a]), da = (a, b, a0, b0) => frameQ(a, b, new Q()).multiply(frameQ(a0, b0, new Q()).invert()), next = (a, b, q) => H[b].copy(H0[b]).sub(H0[a]).applyQuaternion(q).add(H[a]); this.dt = dt; this.time += dt;
    R.Pelvis.copy(da(d('anR', 'anL'), d('pel', 'che'), d0('R Thigh', 'L Thigh'), d0('Pelvis', 'Spine2'))); R.Spine2.copy(da(d('spR', 'spL'), d('che', 'nec'), d0('R UpperArm', 'L UpperArm'), d0('Spine2', 'Neck'))); R.Spine.copy(R.Pelvis).slerp(R.Spine2, 0.3); R.Spine1.copy(R.Pelvis).slerp(R.Spine2, 0.66);
    H.Pelvis.copy(S('pel')); next('Pelvis', 'Spine', R.Pelvis); next('Spine', 'Spine1', R.Spine); next('Spine1', 'Spine2', R.Spine1); next('Spine2', 'Neck', R.Spine2);
    R.Head.copy(da(d('nec', 'tes'), d('spR', 'spL'), d0('Neck', 'Head'), d0('R UpperArm', 'L UpperArm'))); R.Neck.copy(R.Spine2).slerp(R.Head, 0.5); H.Head.copy(H0.Head).sub(H0.Neck).applyQuaternion(R.Neck).add(H.Neck);
    const front = new V(0, 0, 1).applyQuaternion(R.Spine2), lat0 = new V(1, 0, 0); this.wrist = {}; this.wq = {};
    if (this.mesh.guantoR2) { this.mesh.guantoR2.visible = true; this.mesh.guantoR.visible = false; } for (const k of ['open', 'openR']) this.u[k].value += (0.45 - this.u[k].value) * Math.min(1, dt * 8); this.u.unc.value = 0;
    for (const s of 'LR') {
      const r = this.rest[s], g = s === 'R' ? this.rest.R2 : r; next('Spine2', s + ' Clavicle', R.Spine2); R[s + ' Clavicle'].copy(R.Spine2); const A = H[s + ' UpperArm'].copy(H0[s + ' UpperArm']).sub(H0[s + ' Clavicle']).applyQuaternion(R.Spine2).add(H[s + ' Clavicle']), a = d('sp' + s, 'go' + s).setLength(this.La), f = d('go' + s, 'po' + s).setLength(this.Lb), E = H[s + ' Forearm'].copy(A).add(a), W = this.wrist[s] = E.clone().add(f), h = new V().crossVectors(a, f); if (h.length() < 0.004) h.copy(front).cross(a).negate();
      R[s + ' UpperArm'].multiplyQuaternions(frameQ(a, h, _q), r.up); R[s + ' Forearm'].multiplyQuaternions(frameQ(f, h, _q), r.fo); f.normalize(); H[s + ' ForeTwist'].copy(E); R[s + ' ForeTwist'].copy(R[s + ' Forearm']);
      // mano dritta con l'avambraccio
      const y = f.clone().negate(), z = front.clone().multiplyScalar(-r.sg).addScaledVector(y, r.sg * front.dot(y)); if (z.length() < 0.05) z.copy(h); z.normalize(); const q = new Q().setFromRotationMatrix(_m.makeBasis(new V().crossVectors(y, z), y, z)), lat = new V(0, 0, -r.sg).applyQuaternion(q); lat.addScaledVector(f, -lat.dot(f)).normalize(); this.wq[s] = q;
      const e = q.clone().multiply(new Q().copy(g.Rh).invert()); this.bones[IB[s + ' Hand']].matrixWorld.compose(g.W.clone().applyQuaternion(e).negate().add(W), e, one); const qc = frameQ(f, lat, new Q()).multiply(g.cu); this.bones[IB[s + ' Fore']].matrixWorld.compose(g.bW.clone().applyQuaternion(qc).negate().add(W), qc, one);
      // gamba
      const T = H[s + ' Thigh'].copy(H0[s + ' Thigh']).sub(H0.Pelvis).applyQuaternion(R.Pelvis).add(H.Pelvis), a1 = d('an' + s, 'gi' + s).setLength(this.Lc), c1 = d('gi' + s, 'ca' + s).setLength(this.Ld), K = H[s + ' Calf'].copy(T).add(a1), F = H[s + ' Foot'].copy(K).add(c1), m0 = new V().crossVectors(d0(s + ' Thigh', s + ' Calf'), d0(s + ' Calf', s + ' Foot')), h1 = new V().crossVectors(a1, c1); if (h1.length() < 0.006) h1.copy(m0).normalize().applyQuaternion(R.Pelvis);
      R[s + ' Thigh'].multiplyQuaternions(frameQ(a1, h1, _q), r.th); R[s + ' Calf'].multiplyQuaternions(frameQ(c1, h1, _q), r.ca); R[s + ' Foot'].copy(da(d('ca' + s, 'pt' + s), h1, d0(s + ' Foot', s + ' Toe0'), m0)); R[s + ' Toe0'].copy(R[s + ' Foot']); H[s + ' Toe0'].copy(H0[s + ' Toe0']).sub(H0[s + ' Foot']).applyQuaternion(R[s + ' Foot']).add(F);
    }
    for (const k of B) { if (/Hand|Fore$/.test(k)) continue; const q = R[k], c = k === 'Head' ? TESTA : 1; this.bones[IB[k]].matrixWorld.compose(_a.copy(H0[k]).multiplyScalar(c).applyQuaternion(q).negate().add(H[k]), q, _b.set(c, c, c)); }
    this.dirs = {}; this.fade(dt, env);
  }

  // Un punto dello scheletro (dell'ultimo fotogramma) portato dove sarà in quello che si sta preparando: con la postura scritta P, o
  // senza (null) secondo la velocità del corpo
  avanti(v, P, dt) {
    const o = this.pH, p = this.p, w = this.v; if (!o || !this.live) return v; let x, z, a, h;
    if (P) { const T = (this.rt ? this.rT : 0) + dt, k = T < 1 ? T * Math.exp(-T / 0.14) : 0, r = this.rt ? this.rq : w, c = this.cr, e = c ? Math.exp(-dt / 0.22) : 0; x = P[PX] + r[PX] * k + (c ? c.x * e : 0); z = P[PZ] + r[PZ] * k + (c ? c.z * e : 0); a = P[YAW] + r[YAW] * k; h = P[PH] + r[PH] * k + (c ? c.y * e : 0); }
    else { x = p[PX] + w[PX] * dt; z = p[PZ] + w[PZ] * dt; a = p[YAW] + w[YAW] * dt; h = p[PH] + w[PH] * dt; }
    const b = (a - o[2]) * RD, c = Math.cos(b), s = Math.sin(b), X = v.x - o[0], Z = v.z - o[1]; return v.set(x + X * c + Z * s, v.y + Math.min(h, this.hMax) - o[3], z - X * s + Z * c);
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
    const H = this.H, a = _a, b = _b; f(a.copy(H.Pelvis), b.copy(H.Neck), 0.15, 0.15, 'busto'); b.copy(H.Head); b.y += 0.09; f(b, b, 0.14, 0.14, 'testa');
    for (const s of 'LR') {
      f(H[s + ' Thigh'], H[s + ' Calf'], 0.085, 0.062, 'coscia'); f(H[s + ' Calf'], H[s + ' Foot'], 0.06, 0.055, 'polpaccio'); a.copy(H[s + ' Foot']); a.y *= 0.5; b.copy(H[s + ' Toe0']); b.y = Math.max(b.y, 0) + 0.035; f(a, b, 0.05, 0.035, 'piede');
      f(H[s + ' UpperArm'], H[s + ' Forearm'], 0.06, 0.05, 'braccio'); f(H[s + ' Forearm'], a.copy(this.wrist[s]), 0.05, 0.04, 'braccio');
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
