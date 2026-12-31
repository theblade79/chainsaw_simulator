// Spaccare la legna: il ceppo, i tondi che aspettano, chi spacca. Qui ci sono la scena e i gesti; energia, crepe e caduta dei pezzi sono in spacco.js, le
// forme in legna3d.js, comandi, vista e suoni in main.js.
//
// Mondo: ceppo nell'origine, y in su. Chi spacca sta dalla parte delle x negative e guarda verso +x: il filo dell'accetta è nel piano del manico, quindi
// la crepa corre lungo x e le due metà cadono di lato (±z).
//
// Il colpo segue il video misurato (12 s, 30 immagini al secondo): accetta appoggiata sul tondo per prendere la distanza, manico in piano all'altezza del
// bacino; la mano di sopra scorre verso la testa mentre sale e torna in fondo; mani sopra la fronte, testa dietro; giù a braccia che si distendono, col manico
// di nuovo in piano quando il filo tocca, ginocchia piegate. Discesa in 0,2-0,45 s, testa a 9-10 m/s (Applied Ergonomics 2008: 8,9-10,3).
// Fra un colpo e l'altro pianta l'accetta in un ceppetto alla sua destra, prende il pezzo con due mani e lo rimette in piedi sul ceppo.
import * as THREE from 'three';
import { lerpM, clamp, ease, mix, wrapD, UP, RD, setPos } from './attrezzi.js';
import { tondo as sezione, Pezzo, Corpo, Mondo, apri as separa, dentro, dividi } from './spacco.js';
import { crepa3D, maglie, spaccatoMat, mazzaMesh, MZ, Schegge, Segni } from './legna3d.js';

const V = THREE.Vector3, M4 = THREE.Matrix4, Q4 = THREE.Quaternion, TAU = 6.283185307;
const [PX, PZ, PH, YAW, LEAN, SIDE, TWIST, ROLL, EL, ER, CL, CR, LA, LF, RA, RF, ANCA] = [...Array(17).keys()], N17 = () => new Float64Array(17);
export const CEPPO = { x: 0, z: 0, r: 0.235, h: 0.38 }, CEPPETTO = { x: -0.62, z: 0.84, r: 0.125, h: 0.30 };
const HL = 0.075, BR = MZ.testa - HL; // presa in fondo al manico; da lì alla testa
// misure dei pezzi finiti: area della sezione sotto cui non si spacca più (m²)
export const TAGLIE = [{ nome: 'grossi', A: 0.0205 }, { nome: 'medi', A: 0.0125 }, { nome: 'fini', A: 0.0070 }];

// ---------------------------------------------------------------- il colpo
// u, mani in avanti e in alto (m, dalla verticale del bacino e da terra), giro del manico sopra l'orizzontale (gradi), mano di sopra lungo il manico, busto,
// bacino, gomiti, spalle, torsione, di quanto il bacino va avanti. Tondo con la testa a 71 cm da terra
const ALZA = [
  [0, 0.37, 0.825, 0, 0.27, 26, 0.852, 20, 24, 2, 2, 0, 0],
  [0.22, 0.38, 0.93, 24, 0.50, 21, 0.864, 24, 30, 3, 6, -4, 0],
  [0.5, 0.37, 1.20, 60, 0.55, 10, 0.880, 30, 42, 8, 12, -6, 0.01],
  [0.78, 0.29, 1.55, 100, 0.43, 0, 0.888, 40, 50, 17, 20, -3, 0.02],
  [1, 0.15, 1.79, 132, 0.25, -8, 0.884, 50, 54, 25, 26, 0, 0.03]];
const CALA = [
  [0, 0.15, 1.79, 132, 0.25, -8, 0.884, 50, 54, 25, 26, 0, 0.03],
  [0.30, 0.31, 1.75, 117, 0.22, 0, 0.878, 44, 46, 21, 22, 0, 0.04],
  [0.55, 0.47, 1.53, 91, 0.205, 10, 0.866, 36, 38, 13, 14, 0, 0.03],
  [0.78, 0.50, 1.21, 55, 0.195, 21, 0.846, 28, 32, 6, 7, 0, 0],
  [0.92, 0.43, 0.97, 22, 0.19, 30, 0.828, 22, 27, 3, 4, 0, -0.03],
  [1, 0.37, 0.825, 0, 0.19, 34, 0.815, 19, 25, 2, 3, 0, -0.05],
  [1.5, 0.30, 0.67, -15, 0.19, 44, 0.780, 17, 24, 2, 2, 0, -0.08]]; // tondo aperto: il filo arriva sul ceppo
// valori alla u, con una curva liscia che passa per le chiavi
function chiave(K, u, out = []) {
  const n = K.length; let i = 0; while (i < n - 2 && u > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], t = clamp((u - a[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t, p = K[i - 1], q = K[i + 2];
  for (let j = 1; j < a.length; j++) { const s = (b[j] - a[j]) / h, m0 = p ? ((a[j] - p[j]) / (a[0] - p[0]) + s) / 2 : s, m1 = q ? ((q[j] - b[j]) / (q[0] - b[0]) + s) / 2 : s; out[j - 1] = (2 * t3 - 3 * t2 + 1) * a[j] + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * b[j] + (t3 - t2) * h * m1; } return out;
}
const inPiu = [], TOP0 = CEPPO.h + 0.33;

// ---------------------------------------------------------------- un pezzo di legno: numeri, corpo che cade, maglia
class Legno {
  constructor(L, pz, tondo) { this.L = L; this.pz = pz; this.tondo = tondo; this.c = new Corpo(pz); this.g = null; this.A = new M4().set(1, 0, 0, -pz.c[0], 0, 0, 1, -tondo.z0 - pz.L / 2, 0, -1, 0, -pz.c[1], 0, 0, 0, 1); this.M = new M4(); this.q = new Q4(); this.p = new V(); this.apre = null; }
  veste() {
    if (this.g) return this.g; const X = this.L.x, m = maglie({ P: this.pz.P, L: this.pz.L, z0: this.tondo.z0 }, this.L.F, this.tondo.crepe, X.mobile), g = this.g = new THREE.Group(), metti = (geo, mat) => { if (!geo) return null; const o = new THREE.Mesh(geo, mat); o.matrixAutoUpdate = false; o.frustumCulled = false; g.add(o); return o; };
    metti(m.corteccia, X.corteccia()); this.facce = metti(m.spacco, this.tondo.mat); metti(m.sotto, X.testata(this.tondo.z0)); metti(m.sopra, X.testata(this.tondo.z0 + this.pz.L)); g.matrixAutoUpdate = false; this.L.g.add(g); this.L.vivi.add(this); this.posa(); return g;
  }
  // matrice del disegno dal corpo che cade; con una crepa aperta ogni metà gira attorno al fondo della crepa
  posa() { if (!this.g) return; this.p.fromArray(this.c.x); this.q.fromArray(this.c.q); this.g.matrix.compose(this.p, this.q, UNO); if (this.apre) this.g.matrix.multiply(this.apre); this.g.matrix.multiply(this.A); this.g.matrixWorldNeedsUpdate = true; }
  via() { if (this.g) { this.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.g.removeFromParent(); this.g = null; this.L.vivi.delete(this); } }
}
const UNO = new V(1, 1, 1);

// x: { oper, tools, scene, mobile, specie() (physics.js), kind(), raggio(z), R(th, z), uv(th, z), nodi(da, a) del tronco fra due quote, forma(th, z), fibra(z) giro della fibra in superficie (rad), corteccia(), testata(z),
//      spaccatoU(z) valori di legnoU, shaded, ceppo(r, h) mesh di un ceppo, colore() del legno (lineare), coloreC() della corteccia, suono(k, v), tocco(ms), dice(testo, tempo) }
export class Legna {
  constructor(x) {
    this.x = x; this.vivi = new Set(); this.g = new THREE.Group(); this.g.visible = false; x.scene.add(this.g); this.F = { R: (th, z) => x.R(th, z), uv: (th, z) => x.uv(th, z) };
    this.q = N17(); this.q0 = N17(); this.q1 = N17(); this.T = new M4(); this.T0 = new M4(); this.H = { L: null, R: null }; this.ph = ''; this.gaze = { ahead: new V(), top: new V(), k: 0, on: 1 }; this.look = new V();
  }
  get attivo() { return this.g.visible; }

  // ---------------------------------------------------------------- scena
  // z0, z1: tratto del tronco da cui vengono i tondi; L: quanto sono lunghi; tagli: [{ z0, L }] già fatti (dai pezzi tagliati), se no li fa qui
  apri({ z0, z1, L = 0.33, tagli = null }) {
    this.sgombra(); const X = this.x, sp = X.specie(), k = X.kind(), T = tagli || []; if (!tagli) for (let z = z0 + 0.03; z + L <= z1 + 1e-6 && T.length < 7; z += L + 0.008) T.push({ z0: z, L });
    this.fatti = []; this.kg = 0; this.colpi = 0; this.spaccati = 0; this.idCrepa = 0; this.t = 0; this.auto = false; this.taglia = this.taglia ?? 1;
    this.tondi = T.map((q, i) => {
      // ogni tondo ha il suo raggio (il fusto si assottiglia), i suoi nodi e il suo materiale per le facce spaccate
      const zm = q.z0 + q.L / 2, r = X.raggio(zm), N = X.nodi(q.z0 - 0.03, q.z0 + q.L + 0.03).map((n) => ({ th: n.th, z: n.z, r: n.r, l: r * X.forma(n.th, n.z) * (n.t === 1 ? 0.72 + 0.24 * n.s : 1.04) })).sort((a, b) => b.r - a.r), t = { z0: q.z0, r, crepe: new Map(), seme: 1 + ((X.seme() * 31 + i * 977) % 100000), i, fibra: X.fibra(zm) };
      const M = { kind: k, U0: X.spaccatoU(zm), r, nodi: N, shaded: X.shaded }; t.mat = spaccatoMat(M); t.matF = () => t.mF || (t.mF = spaccatoMat(M)); return new Legno(this, new Pezzo(sp, k, sezione(r, (a) => X.forma(-a, zm)), q.L, N.map((n) => ({ ...n, th: -n.th, z: n.z - q.z0 }))), t);
    });
    // ceppo, ceppetto per l'accetta, tondi in attesa alla sua sinistra
    if (this.ceppi) { this.ceppi.removeFromParent(); this.ceppi.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } this.ceppi = new THREE.Group(); const c = X.ceppo(CEPPO.r, CEPPO.h, 1), d = X.ceppo(CEPPETTO.r, CEPPETTO.h, 2); c.rotation.y = 0.7; d.position.set(CEPPETTO.x, 0, CEPPETTO.z); this.ceppi.add(c, d); this.g.add(this.ceppi);
    this.segni = new Segni(this.ceppi); for (let i = 0; i < 26; i++) { const a = TAU * Math.random(), q = CEPPO.r * 0.62 * Math.sqrt(Math.random()); this.segni.metti(q * Math.cos(a), q * Math.sin(a), (Math.random() - 0.5) * 0.9, 0.045 + 0.02 * Math.random(), 0.0016 + 0.002 * Math.random(), 0.7 + 0.9 * Math.random()); } this.segni.m.position.y = CEPPO.h;
    if (!this.mazza) { this.mazza = mazzaMesh(); this.g.add(this.mazza); this.mazza.matrix = this.T; } this.schegge = this.schegge || new Schegge(this.g); this.schegge.via();
    this.piedi = [{ x: 9, z: 9, r: 0.075, h: 0.45, gamba: true }, { x: 9, z: 9, r: 0.075, h: 0.45, gamba: true }]; this.mondo = new Mondo([CEPPO, CEPPETTO]); this.su = null;
    const r = Math.max(...this.tondi.map((l) => l.tondo.r)), s = 2 * r + 0.055, P0 = [-0.42 - r, -0.86 - r], e1 = [-0.97, -0.24], e2 = [0.24, -0.97]; this.tondi.forEach((l, i) => { if (!i) return; const j = i - 1, a = j % 3, b = Math.floor(j / 3); l.c.metti([P0[0] + s * (e1[0] * a + e2[0] * b), 0, P0[1] + s * (e1[1] * a + e2[1] * b)], TAU * Math.random()); l.c.fermo = true; this.mondo.corpi.push(l.c); });
    for (const l of this.tondi) l.c.legno = l; this.attesa = this.tondi.slice(1); for (const l of this.tondi) l.veste();
    this.g.visible = true; this.metti(this.tondi[0], this.migliore(this.tondi[0].pz)); this.mira = [0, 0]; this.r1 = 0; this.vu = 0; this.next('mira'); this.pronto(true);
  }
  sgombra() { this.pre = null; this.fess = null; for (const q of [...this.vivi]) q.via(); if (this.fili) { this.fili.geometry.dispose(); this.fili.removeFromParent(); this.fili = null; } this.su = this.preso = null; if (this.segni) { this.segni.m.geometry.dispose(); this.segni = null; } for (const l of this.tondi || []) { l.tondo.mat.dispose(); if (l.tondo.mF) l.tondo.mF.dispose(); } this.tondi = null; this.mondo = null; }
  chiudi() { this.sgombra(); this.g.visible = false; this.ph = ''; }

  // pezzo in piedi al centro del ceppo, girato di giro (in pianta)
  metti(l, giro) { const c = Math.cos(giro), s = Math.sin(giro), [a, b] = l.pz.c; l.c.metti([CEPPO.x - (a * c - b * s), CEPPO.h, CEPPO.z - (a * s + b * c)], giro); l.c.tenuto = false; l.c.fermo = true; l.giro = giro; this.su = l; l.posa(); }
  get top() { return CEPPO.h + (this.su ? this.su.pz.L : 0.33); }
  // punto del mondo in pianta nel pezzo che sta sul ceppo, e verso del filo
  inPianta(x, z) { const l = this.su, c = Math.cos(l.giro), s = Math.sin(l.giro), [a, b] = l.pz.c, X = x - CEPPO.x, Z = z - CEPPO.z; return [X * c + Z * s + a, -X * s + Z * c + b]; }
  // giro con cui la crepa migliore finisce lungo x: poca energia, due parti simili, forme poco schiacciate
  migliore(pz) {
    let bg = 0, bc = 1e9; const c = pz.c, tutto = pz.P.every((p) => !p.k);
    for (let i = 0; i < 36; i++) { const a = Math.PI * i / 36, u = [Math.cos(a), Math.sin(a)], K = pz.costo(c, u); if (!K) continue; const w = K.w, sp = pz.A / w; let e = K.E * (1 + 0.5 * Math.max(0, sp / w - 1)); if (!tutto) e *= 1 + 0.9 * Math.max(0, w / sp - 1.5); if (e < bc) { bc = e; bg = a; } } return -bg;
  }
  // che cosa farebbe un colpo dato adesso: { E: quanta energia manca, colpi, nodi, dentro }
  previsione(v = 9.4) {
    const l = this.su; if (!l) return null; const c = this.inPianta(...this.mira), a = -l.giro, u = [Math.cos(a), Math.sin(a)], P = l.pz; if (!dentro(P.P, c[0], c[1])) return { fuori: true, c, u }; const h = 0.031, lungo = [-1, -0.5, 0, 0.5, 1].filter((q) => dentro(P.P, c[0] + u[0] * h * q, c[1] + u[1] * h * q)).length; const K = P.costo(c, u); if (!K || lungo < 2) return { fuori: true, c, u };
    let gia = 0; for (const k of P.crepe) { const da = Math.abs(Math.asin(clamp(u[0] * k.u[1] - u[1] * k.u[0], -1, 1))), d = Math.abs((c[0] - k.c[0]) * -k.u[1] + (c[1] - k.c[1]) * k.u[0]), s = Math.max(d / 0.025, da / 0.25); if (s < 1) gia = Math.max(gia, k.e / k.need * K.E); } const E = Math.max(0, K.E - gia), e1 = 0.5 * 2.9 * v * v; return { E, colpi: Math.max(1, Math.ceil(E / e1)), nodi: K.nodi > 0.12 * K.chiaro, c, u, corda: K.corda };
  }

  // ---------------------------------------------------------------- corpo e accetta
  spalla(q, s) { const O = this.x.oper, u = O.H0[s + ' UpperArm'].clone().sub(O.H0.Spine2); return u.applyMatrix4(O.chest(q, new M4(), q[ANCA] || 0)); }
  mix(a, b, k, out = this.q) { for (let i = 0; i < 17; i++) out[i] = mix(a[i], b[i], k); out[YAW] = a[YAW] + wrapD(b[YAW] - a[YAW]) * k; return out; }
  giroM(s, T, h, q) { const S = this.spalla(q, s); let b = 1e9, ro = 0; for (let a = 0; a < 360; a += 10) { const d = this.x.oper.grip(s === 'R' ? 'R2' : 'L', T, h, a, {}).W.distanceTo(S); if (d < b) { b = d; ro = a; } } return ro; }
  // accetta col fondo del manico tenuto in (f, y) davanti a chi sta in (x, z) girato di yaw, manico alzato di fi gradi
  accetta(x, z, yaw, f, y, fi, T) { const a = yaw * RD, dx = Math.sin(a), dz = Math.cos(a), c = Math.cos(fi * RD), s = Math.sin(fi * RD), X = new V(dx * c, s, dz * c), Y = new V(-dx * s, c, -dz * s); T.makeBasis(X, Y, new V().crossVectors(X, Y)); return setPos(T, new V(x + dx * f, y, z + dz * f).addScaledVector(X, -HL)); }
  // postura e accetta da una riga di chiavi. S: { x, z, yaw } bacino quando il filo tocca
  daRiga(R, S, q, T) {
    const [f, y0, fi, hr, le, ph, el, er, cl, cr, tw, dx] = R, d = this.top - TOP0, w = clamp((1.7 - y0) / 0.8, 0, 1), y = y0 + d * w, a = S.yaw * RD; q.fill(0); q[YAW] = S.yaw; q[LEAN] = le - 45 * d * w; q[PH] = Math.min(0.888, ph + 0.22 * d * w); q[EL] = el; q[ER] = er; q[CL] = cl; q[CR] = cr; q[TWIST] = tw; q[LA] = 0.17; q[RA] = -0.17; q[LF] = 0.06; q[RF] = -0.08; q[PX] = S.x + Math.sin(a) * dx; q[PZ] = S.z + Math.cos(a) * dx;
    this.accetta(S.x, S.z, S.yaw, f, y, fi, T); return hr;
  }
  // dove sta chi colpisce il punto della mira
  posto() { return { x: this.mira[0] - (ALZA[0][1] + BR), z: this.mira[1], yaw: 90 }; }
  // chi tiene qualcosa con le mani in W (punto di mezzo), girato di yaw: più è in basso più si china
  tiene(W, yaw, q, f = 0.40) {
    q.fill(0); const y = W.y, K = [[1.8, -8, 0.884], [1.2, 9, 0.88], [0.93, 20, 0.866], [0.8, 28, 0.85], [0.65, 44, 0.80]]; let i = 0; while (i < K.length - 2 && y < K[i + 1][0]) i++; const t = clamp((y - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1); q[LEAN] = mix(K[i][1], K[i + 1][1], t); q[PH] = mix(K[i][2], K[i + 1][2], t); q[YAW] = yaw; q[EL] = q[ER] = 24; q[CL] = q[CR] = 3; q[LA] = 0.16; q[RA] = -0.16; q[LF] = 0.06; q[RF] = -0.07; q[PX] = W.x - Math.sin(yaw * RD) * f; q[PZ] = W.z - Math.cos(yaw * RD) * f; return q;
  }
  // chinato con le mani in W: prima la schiena, poi il bacino sulle anche, infine le ginocchia
  chino(W, yaw, q, up = 0.47, ph = 0.8, f0 = 0.06) {
    q.fill(0); q[YAW] = yaw; q[LA] = 0.18; q[RA] = -0.18; q[LF] = 0.12; q[RF] = -0.10; q[EL] = q[ER] = 26; const mid = () => this.spalla(q, 'L').add(this.spalla(q, 'R')).multiplyScalar(0.5); let a = 0, b = 1; for (let i = 0; i < 16; i++) { const k = (a + b) / 2; q[LEAN] = 78 * Math.min(1, 1.5 * k); q[ANCA] = 32 * clamp((k - 0.3) / 0.5, 0, 1); q[PH] = ph - 0.12 * clamp(k / 0.6, 0, 1) - 0.27 * clamp((k - 0.62) / 0.38, 0, 1); if (mid().y > W.y + up) a = k; else b = k; }
    const m = mid(), s = Math.sin(yaw * RD), c = Math.cos(yaw * RD); q[PX] += W.x - s * f0 - m.x; q[PZ] += W.z - c * f0 - m.z; return q;
  }
  // accetta piantata nel ceppetto: il manico sale verso chi la prende
  get piantata() { if (!this._pt) { const S = this.posto(), dx = CEPPETTO.x - S.x, dz = CEPPETTO.z - S.z, yaw = Math.atan2(dx, dz) / RD + 6, fi = -40 * RD, X = new V(Math.sin(yaw * RD) * Math.cos(fi), Math.sin(fi), Math.cos(yaw * RD) * Math.cos(fi)), Y = new V(-Math.sin(yaw * RD) * Math.sin(fi), Math.cos(fi), -Math.cos(yaw * RD) * Math.sin(fi)), H = new V(CEPPETTO.x, CEPPETTO.h - 0.018, CEPPETTO.z).addScaledVector(Y, MZ.filo); this._pt = { T: setPos(new M4().makeBasis(X, Y, new V().crossVectors(X, Y)), H.addScaledVector(X, -MZ.testa)), yaw }; } return this._pt; }
  puntoM(T, h, o = new V()) { const e = T.elements; return o.set(e[12] + e[0] * h, e[13] + e[1] * h, e[14] + e[2] * h); }

  next(ph) { this.ph = ph; this.t = 0; this.q0.set(this.q); this.T0.copy(this.T); this.hr0 = this.hr; this.k0 = null; }
  // subito al suo posto, accetta appoggiata sul tondo
  pronto(taglio = false) {
    const S = this.posto(), R = chiave(ALZA, 0), q = this.q; this.hr = this.daRiga(R, S, q, this.T); if (this.roL == null) { const q1 = N17(), T1 = new M4(); this.daRiga(chiave(ALZA, 0.45), S, q1, T1); const a = this.giroM('L', this.T, HL, q), b = this.giroM('L', T1, HL, q1), c = this.giroM('R', this.T, 0.27, q), d = this.giroM('R', T1, 0.5, q1); this.roL = a + wrapD(b - a) * 0.5; this.roR = c + wrapD(d - c) * 0.5; }
    this.ph = 'mira'; this.r1 = this.vu = 0; this.t = 0; this.k0 = null; if (taglio && this.x.oper.ready) this.x.oper.place(q.subarray(0, 16), {}); this.manico(1); this.look.set(this.mira[0], this.top, this.mira[1]);
  }
  // le due mani sul manico; k: da dove erano (this.Hv) alla presa
  manico(k = 1, T = this.T) { const L = { T, h: HL, ro: this.roL }, R = { T, h: this.hr, ro: this.roR }; this.H.L = k >= 1 || !this.Hv ? { a: L, b: null, k: 0 } : { a: this.Hv.L, b: L, k }; this.H.R = k >= 1 || !this.Hv ? { a: R, b: null, k: 0 } : { a: this.Hv.R, b: R, k }; }

  // ---------------------------------------------------------------- crepa che si apre senza dividere il pezzo
  // le due metà si disegnano già separate, girate attorno al fondo della crepa: la fessura è vera, ed è buia dentro
  mostraCrepa(cr, m) {
    const l = this.su, F = this.fess; if (F && F.cr === cr) { F.va = cr.apre; F.x1 = cr.x; return; } this.chiudeCrepa(false); if (m.length < 2) { l.g.visible = true; return; }
    for (const q of m) { q.g.visible = true; q.posa(); } l.g.visible = false; this.fess = { cr, m, l, a: 0, va: cr.apre, x: 0.02, x1: cr.x }; this.vecchie();
  }
  // le crepe aperte prima, che non sono quella dove si sta battendo, si richiudono ma restano visibili: una riga scura sulla testa e giù per la corteccia
  vecchie() {
    const l = this.su, F = this.fess, C = l ? l.pz.crepe.filter((c) => c.x && !(F && F.cr === c)) : []; if (this.fili) { this.fili.geometry.dispose(); this.fili.removeFromParent(); this.fili = null; } if (!C.length) return; const P = [], I = [], [cx, cy] = l.pz.c, L = l.pz.L;
    const nastro = (Q) => { Q.forEach(([a, b], i) => { P.push(...a, ...b); if (i) { const k = P.length / 3 - 4; I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }); };
    for (const c of C) {
      const n = [-c.u[1], c.u[0]], w = 0.0009, D = c.corda, p = (t, d, h, f = 1) => [(c.c[0] + c.u[0] * t) * f + n[0] * d - cx, h - L / 2, (c.c[1] + c.u[1] * t) * f + n[1] * d - cy], Q = []; let d = 0;
      for (let i = 0; i <= 16; i++) { const t = mix(D[0], D[1], i / 16); d += (Math.random() - 0.5) * 0.0018; d *= 0.9; const e = w * (0.6 + 0.8 * Math.random()); Q.push([p(t, d - e, L + 0.0009), p(t, d + e, L + 0.0009)]); } nastro(Q);
      for (const t of D) { const G = [], x = 0.75 * c.x; d = 0; for (let i = 0; i <= 10; i++) { d += (Math.random() - 0.5) * 0.004; const h = L - x * i / 10, e = w * 1.3 * (1 - i / 10.5), q = p(t, 0, h), th = Math.atan2(-(q[2] + cy), q[0] + cx), r = this.x.R(th, l.tondo.z0 + h) + 0.0012, k = r / Math.max(0.02, Math.hypot(q[0] + cx, q[2] + cy)); if (k > 0.86 && k < 1.2) G.push([p(t, d - e, h, k), p(t, d + e, h, k)]); } nastro(G); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const m = this.fili = new THREE.Mesh(g, this.filoM || (this.filoM = new THREE.MeshBasicMaterial({ color: 0x120b06, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }))); m.renderOrder = 3; m.matrixAutoUpdate = false; m.frustumCulled = false; this.g.add(m); this.posaFili();
  }
  posaFili() { const m = this.fili, l = this.su; if (!m || !l) return; l.p.fromArray(l.c.x); l.q.fromArray(l.c.q); m.matrix.compose(l.p, l.q, UNO); m.matrixWorldNeedsUpdate = true; }
  chiudeCrepa(mostra = true) { const F = this.fess; if (!F) return; for (const q of F.m) q.via(); if (mostra && F.l.g) F.l.g.visible = true; this.fess = null; }
  tickCrepa(dt) {
    const F = this.fess; if (!F) return; const k = 1 - Math.exp(-dt / 0.022); F.a += ((this.presa ? F.va : 0.45 * F.va) + (this.leva || 0) - F.a) * k; F.x += (F.x1 - F.x) * k; const L = F.l.pz.L, th = Math.atan2(F.a / 2, Math.max(0.04, F.x)), cr = F.cr, n = [-cr.u[1], cr.u[0]], [cx, cy] = F.l.pz.c;
    // asse della crepa in fondo, nel sistema del corpo (x, altezza, y)
    const O = new V(cr.c[0] - cx, L / 2 - F.x, cr.c[1] - cy), ax = new V(cr.u[0], 0, cr.u[1]); F.m.forEach((q, i) => { const s = i ? -1 : 1, d = new V(n[0] * s, 0, n[1] * s), v = new V().crossVectors(ax, UP).dot(d) > 0 ? 1 : -1; q.apre.makeTranslation(O.x, O.y, O.z).multiply(new M4().makeRotationAxis(ax, v * th)).multiply(new M4().makeTranslation(-O.x, -O.y, -O.z)); q.posa(); });
    F.l.tondo.matF().userData.U.fe.value.set(F.l.tondo.z0 + L, F.x, th, 0);
  }

  // ---------------------------------------------------------------- il colpo arriva
  // Come finisce si sa già da metà discesa, quando mira e velocità non cambiano più: crepa e metà si costruiscono allora, un pezzo per
  // fotogramma, e all'impatto si mostrano soltanto. Così il colpo non fa scatti. Restituisce falso quando non c'è più niente da preparare
  prepara() {
    const l = this.su, p = this.pre || (this.pre = { r: null, k: 0, m: [] }); if (!p.r) { p.r = l.pz.colpo(this.inPianta(...this.mira), -l.giro, this.v, ++this.idCrepa); return true; }
    const r = p.r, cr = r.crepa, t = l.tondo, apre = r.esito === 'spaccato'; if (!cr || p.k > 2 || !apre && (r.esito === 'scivola' || r.esito === 'fuori' || this.fess && this.fess.cr === cr)) return false;
    if (!p.k) { if (!t.crepe.has(cr.id)) t.crepe.set(cr.id, crepa3D({ c: cr.c, u: cr.u, L: l.pz.L, r: t.r, fibra: t.fibra, nodi: l.pz.nodi, seme: t.seme + cr.id * 7 })); p.P = apre ? r.pezzi : (dividi(l.pz.P, cr.c, cr.u, cr.id) || []).map((P) => new Pezzo(l.pz.sp, l.pz.kind, P, l.pz.L, l.pz.nodi)); }
    else if (p.P[p.k - 1]) { const q = new Legno(this, p.P[p.k - 1], t); if (!apre) { q.A.copy(l.A); q.c = l.c; q.apre = new M4(); } q.veste(); if (!apre && q.facce) q.facce.material = t.matF(); q.g.visible = false; p.m.push(q); }
    p.k++; return true;
  }
  // v: velocità della testa (m/s)
  batte(v) {
    while (this.prepara()); const l = this.su, X = this.x, { r, m: M } = this.pre; this.pre = null; this.colpi++; const W = [this.mira[0], this.top, this.mira[1]], w = X.colore(), co = new THREE.Color(w.r * 1.35, w.g * 1.35, w.b * 1.3); this.esito = r; r.v = v;
    if (r.esito === 'spaccato') {
      this.chiudeCrepa(false); this.spaccati++;
      const O = l.c.punto(0, 0, 0); for (const q of M) { q.c.metti(O, l.giro); q.c.legno = q; q.g.visible = true; this.mondo.corpi.push(q.c); q.posa(); } separa(M[0].c, M[1].c, r.n, l.giro, r.extra, this.top); l.via(); this.su = null; this.vecchie(); this.nuovi = M; for (const q of M) { q.fatto = q.pz.A < TAGLIE[this.taglia].A; if (q.fatto) { this.fatti.push(q); this.kg += q.pz.m; } }
      X.suono('spacca', clamp(r.E / 90, 0.4, 1.3)); X.tocco(30); this.schegge.lancia(W, [0, 1.5, 0], 9 + Math.round(8 * Math.random()), co, X.coloreC()); this.segni.metti(this.mira[0], this.mira[1], 0, 0.06, 0.003, 1); this.mondo.sveglia = true;
    } else if (r.esito === 'incastrata' || r.esito === 'crepa') { this.presa = r.esito === 'incastrata'; this.mostraCrepa(r.crepa, M); X.suono('pianta', clamp(r.E / 90, 0.4, 1.3)); X.tocco(24); this.schegge.lancia(W, [0, 1.2, 0], 3 + Math.round(3 * Math.random()), co, null); this.leve = r.leve; this.fatte = 0; }
    else { X.suono('scivola', 1); X.tocco(20); this.schegge.lancia(W, [0.6, 1.2, 0], 6, X.coloreC(), X.coloreC()); }
    if (X.esito) X.esito(r, this); return r;
  }
  // lancia il colpo: v velocità voluta (m/s); non più di quanto permette l'altezza da cui parte
  colpisci(v) {
    if (this.ph !== 'mira' || this.r1 < 0.12 || !this.su) return false; const r = this.r1, vm = 10.4 * Math.sqrt(clamp(0.12 + 0.88 * ease(r), 0.1, 1)); this.vm = vm; this.v = clamp(v, 3.5, vm); let s = 0; const fi = chiave(ALZA, r)[2]; while (s < 0.96 && chiave(CALA, s)[2] > fi) s += 0.01; this.s0 = this.s = s; this.off = chiave(ALZA, r, []).map((x, i) => x - chiave(CALA, s, inPiu)[i]);
    // quanto dura: la testa deve arrivare a velocità v, partendo da ferma (s cresce come t^1,8)
    const T = new M4(), q = N17(), S = this.posto(), H = (u) => { this.daRiga(chiave(CALA, u), S, q, T); return this.puntoM(T, MZ.testa); }, d = H(1).distanceTo(H(0.985)) / 0.015; this.Tc = 1.8 * (1 - s) * d / this.v; this.next('cala'); this.x.suono('sibilo', this.v / 9.6); return true;
  }

  // il dito accelera ancora mentre l'accetta è già partita: il colpo diventa più forte
  spingi(v) {
    if (this.ph !== 'cala' || this.t > 0.55 * this.Tc) return; const w = Math.min(v, this.vm); if (w <= this.v) return; const k = this.v / w; this.v = w; this.Tc *= k; this.t *= k;
  }

  // ---------------------------------------------------------------- che cosa prendere dopo
  grande(l) { return l.pz.A >= TAGLIE[this.taglia].A; }
  prossimo() {
    const P = [...this.oper2()], G = this.mondo.corpi.filter((c) => c.legno && !this.attesa.includes(c.legno) && this.grande(c.legno)).map((c) => c.legno); let b = null, bd = 1e9; for (const l of G) { const sopra = this.mondo.corpi.filter((c) => c !== l.c && c.x[1] > l.c.x[1] + 0.05 && Math.hypot(c.x[0] - l.c.x[0], c.x[2] - l.c.x[2]) < 0.2).length, d = Math.hypot(l.c.x[0] - P[0], l.c.x[2] - P[1]) + 1.2 * sopra; if (d < bd) { bd = d; b = l; } }
    if (b) return b; b = null; bd = 1e9; for (const l of this.attesa) { const d = Math.hypot(l.c.x[0] - P[0], l.c.x[2] - P[1]); if (d < bd) { bd = d; b = l; } } return b;
  }
  oper2() { return [this.q[PX], this.q[PZ]]; }
  // dove toccano le mani: punti, normali e versi delle dita nel sistema del corpo del pezzo. yaw: come è girato chi prende
  prese(l, yaw, inPiedi) {
    const c = l.c, p = l.pz, q = new Q4().fromArray(c.q), qi = q.clone().invert(), left = new V(Math.cos(yaw * RD), 0, -Math.sin(yaw * RD)), fw = new V(Math.sin(yaw * RD), 0, Math.cos(yaw * RD)), out = {};
    for (const s of 'LR') {
      const d = left.clone().multiplyScalar(s === 'L' ? 1 : -1), v = d.clone().applyQuaternion(qi); let P, N, F;
      if (inPiedi) { let m = -1; for (const e of p.P) m = Math.max(m, (e.x - p.c[0]) * v.x + (e.y - p.c[1]) * v.z); v.y = 0; v.normalize(); P = v.clone().multiplyScalar(m); P.y = p.L * 0.06; N = v.clone(); F = fw.clone().multiplyScalar(0.8).setY(-0.6).applyQuaternion(qi); }
      else { const y = v.y >= 0 ? 1 : -1; P = new V(0, y * p.L / 2, 0); N = new V(0, y, 0); F = fw.clone().multiplyScalar(0.55).setY(-0.85).applyQuaternion(qi); }
      out[s] = { P, N, F };
    } return out;
  }
  mano(s, G) { const c = this.preso.c, q = new Q4().fromArray(c.q), X = new V().fromArray(c.x); return { P: G[s].P.clone().applyQuaternion(q).add(X), N: G[s].N.clone().applyQuaternion(q), F: G[s].F.clone().applyQuaternion(q) }; }
  // postura per prendere il pezzo l da terra, dal lato più comodo
  perPrendere(l) {
    const c = l.c, dritto = Math.abs(c.asse()[1]) > 0.8, W = new V(c.x[0], c.x[1] + (dritto ? l.pz.L * 0.06 : 0), c.x[2]), P = this.oper2(), q = N17(); let best = null, bc = 1e9;
    for (let i = 0; i < 24; i++) { const yaw = i * 15, a = yaw * RD; this.chino(W, yaw, q); const x = q[PX], z = q[PZ]; let e = Math.hypot(x - P[0], z - P[1]); if (!dritto) { const ax = c.asse(), k = Math.abs(ax[0] * Math.cos(a) - ax[2] * Math.sin(a)); e += 1.1 * (1 - k); } // le mani vanno ai due capi: di traverso al pezzo
      for (const [ox, oz, r] of [[CEPPO.x, CEPPO.z, CEPPO.r], [CEPPETTO.x, CEPPETTO.z, CEPPETTO.r + 0.05], ...this.attesa.filter((t) => t !== l).map((t) => [t.c.x[0], t.c.x[2], t.tondo.r])]) e += 5 * Math.max(0, r + 0.2 - Math.hypot(x - ox, z - oz)); for (const o of this.mondo.corpi) if (o !== c && Math.hypot(o.x[0] - x, o.x[2] - z) < 0.25) e += 0.25; if (e < bc) { bc = e; best = { q: Float64Array.from(q), yaw, W, dritto }; } } return best;
  }
  // da che parte appoggia il pezzo sul ceppo, venendo da dove l'ha preso
  perPosare(l, giro) {
    const P = this.oper2(), a0 = Math.atan2(P[1], P[0]), d = Math.atan2(Math.sin(a0 - Math.PI), Math.cos(a0 - Math.PI)), a = Math.PI + clamp(d, -0.85, 0.85), W = new V(CEPPO.x, CEPPO.h + l.pz.L * 0.56, CEPPO.z), yaw = Math.atan2(-Math.cos(a), -Math.sin(a)) / RD, q = this.chino(W, yaw, N17(), 0.40, 0.87, 0.12); void giro; return { q, yaw, W };
  }

  // ---------------------------------------------------------------- un istante
  // c: { alza: voluta (0-1) o null, leva: -1..1 col dito quando è incastrata, auto }. Restituisce { pose, anca, hands, gaze, tools } per il corpo
  tick(dt, c = {}) {
    const S = this.posto(), q = this.q, ph = this.ph; this.t += dt; const t = this.t; let presa = true;
    if (ph === 'mira') {
      const to = c.alza ?? 0, k = 1 - Math.exp(-dt / 0.05), d = clamp((to - this.r1) * k, -3.2 * dt, 1.9 * dt); this.r1 += d; const R = chiave(ALZA, this.r1); this.hr = this.daRiga(R, S, q, this.T); if (this.k0) this.daPrima(ease(t / this.k0)); this.manico(); this.look.set(this.mira[0], this.top, this.mira[1]);
    } else if (ph === 'cala') {
      const u = Math.min(1, t / this.Tc), s = this.s0 + (1 - this.s0) * Math.pow(u, 1.8), R = chiave(CALA, s), k = 1 - ease((s - this.s0) / (1 - this.s0) / 0.75); for (let i = 0; i < R.length; i++) R[i] += this.off[i] * k; this.hr = this.daRiga(R, S, q, this.T); this.manico(); this.look.set(this.mira[0], this.top, this.mira[1]);
      if (u >= 1) { const v = this.v, h = this.top, r = this.batte(v); this.r1 = 0; this.hT = h; if (r.esito === 'spaccato') { this.vg = Math.sqrt(Math.max(6, 2 * r.extra / 2.9)); this.next('affonda'); } else if (r.esito === 'incastrata') { this.s = r.crepa.s; this.next('dentro'); } else if (r.esito === 'crepa') { this.s = r.crepa.s; this.next('dentro'); } else this.next('scivola'); } else if (u > 0.56) this.prepara();
    } else if (ph === 'affonda') {
      // il tondo si apre e l'accetta arriva fino al ceppo
      const D = clamp(0.33 / this.vg, 0.05, 0.16), k = Math.min(1, t / D), d = this.hT - TOP0, R = chiave(CALA, 1 + 0.5 * k); R[1] += d * (1 - k); this.hr = this.daRiga(R, S, q, this.T, true); this.manico(); this.look.set(this.mira[0], CEPPO.h, this.mira[1]); if (k >= 1 && !this.k0) { this.k0 = 1; this.x.suono('ceppo', 0.7); this.x.tocco(12); } if (t > D + 0.32) { this.x.dopo(this); }
    } else if (ph === 'dentro') {
      // il filo resta nel legno; se è stretta va liberata muovendo il manico in su e in giù. Se nessuno fa niente, dopo un po' ci pensa lui
      const h0 = this.top + MZ.filo - this.s; let a = 0; if (this.presa) { if (c.leva != null) a = c.leva; else if (c.auto || t > 6) a = Math.sin((t - 0.5) * 9.5) * ease((t - (c.auto ? 0.45 : 6)) / 0.3); const g = Math.sign(Math.abs(a) > 0.55 ? a : 0); if (g && g !== this.gl) { this.gl = g; this.fatte += 0.5; this.x.suono('scricchia', 0.5 + 0.5 * Math.random()); this.x.tocco(8); if (this.fatte >= this.leve) { this.presa = false; this.x.suono('esce', 1); this.next('esce'); } } this.leva = 0.0025 * Math.abs(a); }
      const fi = -11 * a - 2, y = h0 - BR * Math.sin(fi * RD), R = chiave(CALA, 1); R[2] = fi; R[1] = y - (this.top - TOP0) * clamp((1.7 - y) / 0.8, 0, 1); R[0] = this.mira[0] - S.x - BR * Math.cos(fi * RD); R[4] -= 6 * a; R[5] += 0.02 * a; const k = Math.min(1, t / 0.07); this.hr = this.daRiga(R, S, q, this.T); if (k < 1) { this.mix(this.q0, Float64Array.from(q), k); lerpM(this.T0, this.T.clone(), k, this.T); } this.manico(); this.look.set(this.mira[0], this.top, this.mira[1]); if (this.ph === 'dentro' && !this.presa && t > 0.35) { this.next('esce'); }
    } else if (ph === 'esce' || ph === 'scivola') {
      // tira fuori l'accetta (o la riprende dopo un colpo sull'orlo) e torna a prendere la mira
      const D = ph === 'esce' ? 0.55 : 0.75; this.leva = 0; this.hr = this.daRiga(chiave(ALZA, 0.16 * Math.sin(Math.PI * Math.min(1, t / D))), S, q, this.T); this.daPrima(ease(t / D)); this.manico(); this.look.set(this.mira[0], this.top, this.mira[1]); if (t >= D) { this.pronto(); }
    } else if (ph === 'pianta') {
      // si gira verso il ceppetto e ci pianta l'accetta
      const D = 0.95, P = this.piantata, k = ease(t / D), su = Math.sin(Math.PI * clamp((t / D - 0.12) / 0.88, 0, 1)); const W = this.puntoM(P.T, 0.16), q1 = this.tiene(W, P.yaw, N17(), 0.34); this.mix(this.q0, q1, k); q[LEAN] -= 10 * su; lerpM(this.T0, P.T, ease((t / D) ** 1.25), this.T, 0.30); this.hr = mix(this.hr0, 0.26, k); this.manico(); this.look.set(CEPPETTO.x, 0.3, CEPPETTO.z); if (t >= D) { this.T.copy(P.T); this.x.suono('ceppo', 0.6); this.x.tocco(10); this.Hv = this.H; this.next('va'); this.scegli(); }
    } else if (ph === 'va') {
      // lascia il manico e va a prendere il pezzo
      const A = this.prende, l = this.preso, k = ease(t / this.D); if (!l) { this.next('finito'); return this.dice(); } this.mix(this.q0, A.q, k); if (this.D > 0.95) { const g = Math.sin(Math.PI * k) ** 2; q[LEAN] *= 1 - 0.75 * g; q[ANCA] *= 1 - g; q[PH] += (0.885 - q[PH]) * g; } const f = ease((t - 0.03) / Math.min(0.35, 0.4 * this.D)), g = ease((t - this.D + 0.42) / 0.4), T = this.T;
      for (const s of 'LR') { const m = this.mano(s, this.Gr); this.H[s] = g > 0 ? { a: this.pende(s), b: m, k: g, su: 0.02 } : { a: { T, h: s === 'L' ? HL : this.hr, ro: s === 'L' ? this.roL : this.roR }, b: this.pende(s), k: f }; } this.look.set(...l.c.x); presa = false;
      if (t >= this.D + 0.08) { l.c.tenuto = true; l.c.v.fill(0); l.c.w.fill(0); this.mondo.corpi = this.mondo.corpi.filter((o) => o !== l.c); for (const o of this.mondo.corpi) if (o.fermo && Math.hypot(o.x[0] - l.c.x[0], o.x[2] - l.c.x[2]) < 0.45) o.sveglia(); this.X0 = { x: new V().fromArray(l.c.x), q: new Q4().fromArray(l.c.q) }; const g1 = this.migliore(l.pz); this.dest = this.perPosare(l, g1); const cc = new Corpo(l.pz, [0, 0, 0], g1), c1 = Math.cos(g1), s1 = Math.sin(g1), [a, b] = l.pz.c; cc.metti([CEPPO.x - (a * c1 - b * s1), CEPPO.h, CEPPO.z - (a * s1 + b * c1)], g1); this.X1 = { x: new V().fromArray(cc.x), q: new Q4().fromArray(cc.q) }; this.g1 = g1; const fake = { c: cc, pz: l.pz }; this.G1 = this.prese(fake, this.dest.yaw, true); const di = Math.hypot(this.dest.q[PX] - q[PX], this.dest.q[PZ] - q[PZ]); this.next('porta'); this.D = Math.max(1.15, 0.55 + di / 0.95 + Math.min(0.5, l.pz.m / 60)); if (this.attesa.includes(l)) this.attesa.splice(this.attesa.indexOf(l), 1); }
    } else if (ph === 'porta') {
      // lo solleva, ci va e lo mette in piedi sul ceppo
      const l = this.preso, D = this.D, k = ease(t / D), A = this.dest, u = t / D, alto = ease(clamp(u / 0.42, 0, 1)), giu = ease(clamp((u - 0.80) / 0.20, 0, 1)), via = ease(clamp((u - 0.10) / 0.78, 0, 1)); this.mix(this.q0, A.q, ease(clamp((u - 0.04) / 0.86, 0, 1))); { const g = Math.sin(Math.PI * clamp(u, 0, 1)) ** 2; q[LEAN] += (4 - q[LEAN]) * 0.75 * g; q[ANCA] *= 1 - g; q[PH] += (0.87 - q[PH]) * 0.8 * g; }
      const yM = Math.max(this.X1.x.y + 0.09, 0.62), x = this.X0.x.clone().lerp(this.X1.x, via); x.y = mix(mix(this.X0.x.y, yM, alto), this.X1.x.y, giu); { const y = q[YAW] * RD, d = new V(q[PX] + Math.sin(y) * 0.46, 0, q[PZ] + Math.cos(y) * 0.46), g = Math.sin(Math.PI * clamp((u - 0.05) / 0.9, 0, 1)) ** 1.5; x.x += (d.x - x.x) * g; x.z += (d.z - x.z) * g; } // a metà strada sta davanti a lui, non sulla retta
      if (u > 0.60) for (const c of this.mondo.corpi) if (c.x[1] > CEPPO.h - 0.03 && Math.hypot(c.x[0] - CEPPO.x, c.x[2] - CEPPO.z) < CEPPO.r + 0.12 && !c.spinto) { const dx = CEPPO.x - x.x, dz = CEPPO.z - x.z, m = Math.hypot(dx, dz) || 1; c.spinto = true; c.sveglia(); c.v[0] += 1.7 * dx / m + 0.3 * (c.x[0] - CEPPO.x); c.v[1] += 0.7; c.v[2] += 1.7 * dz / m + 2 * (c.x[2] - CEPPO.z); }
      const r = ease(clamp((u - 0.22) / 0.56, 0, 1)), qq = this.X0.q.clone().slerp(this.X1.q, r); l.c.x.set([x.x, x.y, x.z]); l.c.q.set([qq.x, qq.y, qq.z, qq.w]); l.c.gira(); l.posa();
      const G = {}; for (const s of 'LR') { const a = this.Gr[s], b = this.G1[s], w = this.prende.dritto ? ease(u) : ease(clamp((u - 0.30) / 0.45, 0, 1)), P = a.P.clone().lerp(b.P, w), N = a.N.clone().lerp(b.N, w).normalize(), F = a.F.clone().lerp(b.F, w).normalize(); P.addScaledVector(N, 0.05 * Math.sin(Math.PI * w)); G[s] = { P, N, F }; this.H[s] = { a: this.mano(s, G), b: null, k: 0 }; } this.look.copy(x); presa = false;
      if (t >= D) { this.metti(l, this.g1); this.preso = null; this.x.suono('posa', clamp(l.pz.m / 15, 0.3, 1.2)); this.Hm = { L: this.H.L.a, R: this.H.R.a }; this.mira = this.miraBuona(); this.next('riprende'); const P = this.piantata; this.D = 1.0; void k; void P; }
    } else if (ph === 'riprende') {
      // torna all'accetta, la stacca dal ceppetto e riprende la mira
      const P = this.piantata, D1 = this.D, D2 = 0.85, W = this.puntoM(P.T, 0.16), q1 = this.tiene(W, P.yaw, N17(), 0.34);
      if (t < D1) { const k = ease(t / D1); this.mix(this.q0, q1, k); const g = Math.sin(Math.PI * k) ** 2; q[LEAN] += (3 - q[LEAN]) * 0.7 * g; this.T.copy(P.T); this.hr = 0.26; for (const s of 'LR') { const m = { T: this.T, h: s === 'L' ? HL : this.hr, ro: s === 'L' ? this.roL : this.roR }; this.H[s] = t < 0.45 * D1 ? { a: this.Hm[s], b: this.pende(s), k: ease(t / (0.4 * D1)) } : { a: this.pende(s), b: m, k: ease((t - 0.45 * D1) / (0.52 * D1)) }; } this.look.set(CEPPETTO.x, 0.4, CEPPETTO.z); }
      else { if (!this.k0) { this.k0 = 1; this.q0.set(q); this.x.suono('esce', 0.6); } const k = ease((t - D1) / D2), qa = N17(), Ta = new M4(), h = this.daRiga(chiave(ALZA, 0), S, qa, Ta); this.mix(this.q0, qa, k); lerpM(P.T, Ta, k, this.T, 0.22); this.hr = mix(0.26, h, k); this.manico(); this.look.set(this.mira[0], this.top, this.mira[1]).lerp(new V(CEPPETTO.x, 0.4, CEPPETTO.z), 1 - k); if (t >= D1 + D2) { this.pronto(); this.x.pronta && this.x.pronta(this); } }
    } else if (ph === 'finito') { const P = this.piantata, W = this.puntoM(P.T, 0.16), q1 = this.tiene(W, P.yaw, N17(), 0.42); q1[LEAN] = 4; q1[PH] = 0.888; this.mix(this.q0, q1, ease(t / 0.8)); for (const s of 'LR') this.H[s] = { a: { T: this.T, h: s === 'L' ? HL : 0.26, ro: s === 'L' ? this.roL : this.roR }, b: this.pende(s), k: ease(t / 0.5) }; this.look.set(0, 0.6, 0); presa = false; }
    // pezzi, schegge, crepa; le gambe scostano i pezzi che trovano
    const O = this.x.oper; if (O.on && O.live) ['L', 'R'].forEach((s, i) => { const f = O.feet[s], p = this.piedi[i], m = Math.hypot(f.x - p.x, f.z - p.z); p.x = f.x; p.z = f.z; if (m > 0.004) for (const c of this.mondo.corpi) if (c.fermo && c.x[1] < 0.25 && !this.attesa.includes(c.legno) && Math.hypot(c.x[0] - f.x, c.x[2] - f.z) < c.R + 0.02) c.sveglia(); }); this.mondo.appoggi = [CEPPO, CEPPETTO, ...this.piedi];
    if (this.mondo.passo(dt)) for (const c of this.mondo.corpi) if (!c.fermo && c.legno) c.legno.posa(); for (const b of this.mondo.botte) this.x.suono(b.dove === 0 ? 'terra' : 'legno', clamp(b.v * b.m / 26, 0, 1.4), b.m); for (const c of this.mondo.corpi) if (c.fermo && c.legno && !c.legno.steso) { c.legno.steso = true; c.legno.posa(); } else if (!c.fermo && c.legno) c.legno.steso = false;
    this.schegge.tick(dt, (x, z) => Math.hypot(x - CEPPO.x, z - CEPPO.z) < CEPPO.r ? CEPPO.h : 0); this.tickCrepa(dt); this.posaFili(); this.mazza.matrixWorldNeedsUpdate = true; void presa; return this.dice();
  }
  // dalla postura e dall'accetta com'erano all'inizio della fase a quelle di adesso
  daPrima(k) { if (k >= 1) return; const q1 = Float64Array.from(this.q), T1 = this.T.clone(), h1 = this.hr; this.mix(this.q0, q1, k); lerpM(this.T0, T1, k, this.T); this.hr = mix(this.hr0 ?? h1, h1, k); }
  dice() { this.gaze.ahead.copy(this.look); this.gaze.top.copy(this.look); return { pose: this.q.subarray(0, 16), anca: this.q[ANCA], hands: this.H, gaze: this.gaze }; }
  // mano libera lungo il fianco
  pende(s) { const S = this.spalla(this.q, s), a = this.q[YAW] * RD, g = s === 'L' ? 1 : -1; return { W: new V(S.x + Math.cos(a) * 0.07 * g + Math.sin(a) * 0.12, Math.max(0.15, S.y - 0.49), S.z - Math.sin(a) * 0.07 * g + Math.cos(a) * 0.12) }; }
  // mira di partenza sul pezzo appena posato: in mezzo, un po' verso di lui
  miraBuona() { return [0, 0]; }
  // sceglie il pezzo e prepara i gesti per prenderlo
  scegli() { const l = this.preso = this.prossimo(); if (!l) { this.prende = null; return; } this.prende = this.perPrendere(l); this.Gr = this.prese(l, this.prende.yaw, this.prende.dritto); const d = Math.hypot(this.prende.q[PX] - this.q[PX], this.prende.q[PZ] - this.q[PZ]); this.D = Math.max(0.95, 0.5 + d / 1.05); }
  // finito con questo pezzo: posa l'accetta e va a prenderne un altro (o ha finito)
  avanti() { if (this.ph === 'pianta' || this.ph === 'va' || this.ph === 'porta' || this.ph === 'riprende') return; this.next('pianta'); }
  // salta i gesti: il pezzo dopo è già sul ceppo
  salta() {
    if (!['affonda', 'pianta', 'va', 'porta', 'riprende'].includes(this.ph)) return false; let l = this.preso; if (this.ph === 'riprende' || this.su) l = null; else if (!l) l = this.prossimo(); this.preso = null; if (l) { l.c.tenuto = false; this.mondo.corpi = this.mondo.corpi.filter((o) => o !== l.c); if (this.attesa.includes(l)) this.attesa.splice(this.attesa.indexOf(l), 1); this.metti(l, this.migliore(l.pz)); this.mira = this.miraBuona(); } if (!this.su) { this.T.copy(this.piantata.T); this.next('finito'); return true; } this.pronto(true); return true;
  }
}
