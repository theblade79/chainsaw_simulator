// Il verricello in mano a chi abbatte: lega la fascia alla pianta e la spinge su con la pertica, porta il verricello all'ancoraggio lasciando
// la fune dietro di sé, lo monta, e tira tenendo la coda a mani alternate.
// Posture e tempi dai fotogrammi veri (video di Portable Winch): il verricello portato nella destra per la maniglia e la fune che scende a
// terra dalla sinistra, tenuta in fuori; per montarlo si china con le gambe quasi dritte; mentre tira sta in piedi accanto all'ancoraggio,
// fuori dalla linea della fune, con la coda che sale a circa 45 gradi: una mano la accompagna per 23 cm mentre l'altra torna avanti in 0,6 s.
// w: quello che serve dal resto (verricello.js): r raggio del fusto alla fascia, h quota, pt(h) asse del fusto, dir() verso cui tira la fune,
// hook() da dove parte, band() posizione della fascia; C, B ancoraggi { x, z, r, h }, Cp e Bp tamburo e carrucola; E dove sta chi tira; Em da
// dove lo monta; ob ostacoli [x, z, raggio]; v velocità della fune; fade(f) stacco; done(cosa) avvisa a che punto è
import * as THREE from 'three';
import { alongM, setPos, lerpM, clamp, ease, mix, wrapD, UP, RD, PALO, VERR, winchMesh, pulleyMesh, ropeMesh, ropeSet, ropeCurve, strapMesh } from './attrezzi.js';
import { pancia, VE, TF } from './fune.js';
import { metodi, PRESA } from './pompa.js';

const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, one = new V(1, 1, 1), _m = new M4(), _s = new V();
const [PX, PZ, PH, YAW, LEAN, SIDE, TWIST, , , , , , LA, LF, RA, RF] = [...Array(16).keys()];
const CAMMINA = [0, 0, 0.892, 0, 5, 0, 0, 0, 14, 14, 0, 0, 0.1, 0.02, -0.1, 0], FERMO = [0, 0, 0.886, 0, 6, 0, 0, 0, 20, 20, 0, 0, 0.13, 0.08, -0.13, -0.08];
// giri della coda: tratto in cui la mano accompagna la fune, tempo per tornare avanti; posizioni davanti al corpo [avanti, altezza]
const TRATTO = 0.228, TORNA = 0.6, DAV = [0.46, 0.86], DIE = [0.28, 1.0];
const fw = (y) => new V(Math.sin(y * RD), 0, Math.cos(y * RD)), lf = (y) => new V(Math.cos(y * RD), 0, -Math.sin(y * RD)), yawOf = (x, z) => Math.atan2(x, z) / RD;

export class Tiro {
  constructor(tools, scene) { this.tools = tools; this.oper = tools.oper; this.scene = scene; this.s = null; this.w = null; this.look = new V(); this.kb = 0; }
  make() {
    if (this.g) return; const g = this.g = { win: winchMesh(), pul: pulleyMesh(), A: ropeMesh(), B: ropeMesh(), coda: ropeMesh(), sC: strapMesh(), sB: strapMesh(), fascia: strapMesh() }; g.fascia.matrixAutoUpdate = false; for (const m of Object.values(g)) { m.visible = false; this.scene.add(m); }
  }
  clear() { if (this.g) for (const m of Object.values(this.g)) m.visible = false; this.hideTF(); this.s = this.w = null; this.up = this.laid = false; this.kb = this.kc = 0; this.bOk = false; this.lv = this.rc = null; this.tl = null; this.pronta = false; }
  get ph() { return this.s ? this.s.ph : null; }
  // cosa porta nella destra: il verricello, o il manico del tirfor; e dove lo tiene
  get win() { return this.w && this.w.tf ? this.tf.manico : this.g.win; }
  get man() { return this.w.tf ? [PRESA, 0, 0] : VERR.maniglia; }

  // ---------------------------------------------------------------- comincia e passa da una fase all'altra
  // w.modo: 'monta' tutto da capo, 'va' è già montato e ci torna
  start(w) { this.make(); this.w = w; this.makeTF(); this.tools.job.look = this.look; this.hp = [0, 0.5 * TRATTO]; this.hb = [-1, -1]; if (w.modo === 'monta') { this.laid = false; this.up = false; this.band = null; this.go(w.S1); this.next('vaPianta'); } else { this.go(w.E); this.next('vaVerr'); } if (this.tools.job.salta) { this.tools.job.salta = false; this.skip(); } }
  next(ph) {
    if (this.tools.job) this.tools.job.piedi = null; this.pronta = false; const O = this.oper, h = this.tools.hands, snap = {}; for (const q of 'LR') snap[q] = h && h[q] && O.wrist && O.wq ? { W: O.wrist[q].clone(), q: O.wq[q].clone() } : null;
    this.s = { ph, t: 0, q0: Float64Array.from(this.tools.pose), snap, gm: this.win.matrix.clone() };
  }
  // mano com'era all'inizio della fase, portata dal corpo che si muove
  was(s) { const S = this.s, q = S.snap[s]; if (!q) return this.tools.hang(s); const m = this.tools.along(new M4().compose(q.W, q.q, one), S.q0, this.tools.pose, new M4()), p = new V(), r = new Q(); m.decompose(p, r, _s); return { W: p, q: r }; }
  to(H, s, b, d = 0.35, t = this.s.t) { H[s] = t < d ? { a: this.was(s), b, k: ease(t / d) } : { a: b, b: null, k: 0 }; }
  // stacco: l'immagine si scurisce un attimo e lui è già alla fase dopo
  cut(f) { const S = this.s; if (S.cut) return; S.cut = true; this.w.fade(() => { if (this.s === S && this.tools.job) f(); }); }
  place(q) { const P = this.tools.pose; P.set(q); this.oper.place(P); this.next(this.s.ph); }

  // ---------------------------------------------------------------- cammino
  // to: { x, z, yaw }. Gira attorno a fusti e ceppi; parte e si ferma con calma, guarda dove va e alla fine si volta dove serve
  go(to, v = 1.45) {
    const P = this.tools.pose, a = [this.tools.out && this.tools.out.pose ? P[PX] : this.oper.p[PX], this.tools.out && this.tools.out.pose ? P[PZ] : this.oper.p[PZ]], b = [to.x, to.z], ob = this.w.ob;
    const seg = (p, q, n) => {
      const dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz; if (n > 5 || l2 < 0.01) return [q]; let hit = null, hk = 2;
      for (const [x, z, r] of ob) { const R = r + 0.4, k = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / l2, 0, 1), d = Math.hypot(p[0] + dx * k - x, p[1] + dz * k - z); if (d < R - 0.02 && Math.hypot(p[0] - x, p[1] - z) > R - 0.03 && Math.hypot(q[0] - x, q[1] - z) > R - 0.03 && k < hk) { hk = k; hit = [x, z, R, k]; } }
      if (!hit) return [q]; const [x, z, R, k] = hit, l = Math.sqrt(l2); let nx = p[0] + dx * k - x, nz = p[1] + dz * k - z, m = Math.hypot(nx, nz); if (m < 0.02) { nx = -dz / l; nz = dx / l; m = 1; } const c = [x + nx / m * (R + 0.14), z + nz / m * (R + 0.14)]; return [...seg(p, c, n + 1), ...seg(c, q, n + 1)];
    };
    let L = [a, ...seg(a, b, 0)]; for (let i = 0; i < 2; i++) { const N = [L[0]]; for (let j = 0; j + 1 < L.length; j++) { const p = L[j], q = L[j + 1]; if (j) N.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25]); if (j + 2 < L.length) N.push([p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]); } N.push(L[L.length - 1]); L = N; } // angoli arrotondati
    const cum = [0]; for (let i = 1; i < L.length; i++) cum.push(cum[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); this.path = { L, cum, len: cum[cum.length - 1], s: 0, v: 0, vm: v, w: 0, to, q0: Float64Array.from(P), t: 0 }; if (!(this.tools.out && this.tools.out.pose)) this.path.q0.set(this.oper.p);
  }
  at(s) { const { L, cum } = this.path; let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const k = clamp((s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), 0, 1), a = L[i - 1], b = L[i]; return [mix(a[0], b[0], k), mix(a[1], b[1], k)]; }
  // un passo del cammino; base: postura mentre va, end: postura in cui si ferma. Vero quando è arrivato
  step(dt, base = CAMMINA, end = FERMO) {
    const p = this.path, P = this.tools.pose; p.t += dt; const left = p.len - p.s, a = this.at(Math.max(0, p.s)), b = this.at(Math.min(p.len, p.s + 0.3)), y0 = p.yaw == null ? p.q0[YAW] : p.yaw, go = Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.02 ? yawOf(b[0] - a[0], b[1] - a[1]) : p.go == null ? p.to.yaw : p.go; p.go = go;
    const last = left < 0.5, e = wrapD((last ? p.to.yaw : go) - y0), slow = last ? 1 : Math.max(0.22, Math.cos(clamp(Math.abs(e), 0, 80) * RD)); p.v = Math.min(p.v + 2.4 * dt, p.vm * slow, Math.sqrt(Math.max(0, 2 * 1.5 * left)) + 0.03); p.s = Math.min(p.len, p.s + p.v * dt);
    p.w += (clamp(e * 5, -240, 240) - p.w) * Math.min(1, dt * 9); p.yaw = y0 + clamp(p.w * dt, -Math.abs(e), Math.abs(e)); const c = this.at(p.s), k0 = ease(p.t / 0.45), k1 = ease(1 - left / 0.5);
    for (let i = 0; i < 16; i++) P[i] = mix(mix(p.q0[i], base[i], k0), end[i], k1); P[PX] = c[0]; P[PZ] = c[1]; P[YAW] = p.yaw; if (left < 0.55) { const A = this.aim || (this.aim = new Float64Array(16)); A.set(end); A[PX] = p.to.x; A[PZ] = p.to.z; A[YAW] = P[YAW] + wrapD(p.to.yaw - P[YAW]); this.tools.job.aim = A; }
    return left < 0.02 && Math.abs(e) < 4;
  }

  // ---------------------------------------------------------------- posture calcolate sul posto
  shoulder(q, s) { const O = this.oper, u = O.H0[s + ' UpperArm'].clone().sub(O.H0.Spine2); return u.applyMatrix4(O.chest(q, _m)); }
  // chinato con le mani in W: gambe quasi dritte, busto quanto serve perché le braccia arrivino
  over(W, yaw, q, { ph = 0.82, up = 0.43, back = 0.08 } = {}) {
    q.set(FERMO); q[YAW] = yaw; q[PH] = ph; q[LA] = 0.17; q[RA] = -0.17; q[LF] = 0.12; q[RF] = -0.1; const mid = () => this.shoulder(q, 'L').add(this.shoulder(q, 'R')).multiplyScalar(0.5); let a = 0, b = 92; for (let i = 0; i < 16; i++) { q[LEAN] = (a + b) / 2; if (mid().y > W.y + up) a = q[LEAN]; else b = q[LEAN]; }
    const m = mid(), f = fw(yaw); q[PX] += W.x - f.x * back - m.x; q[PZ] += W.z - f.z * back - m.z; return q;
  }
  // giro della mano attorno a un manico: quello col polso più vicino alla spalla, nella postura q
  roll(s, T, h, q) { const S = this.shoulder(q, s); let b = 1e9, ro = 0; for (let a = 0; a < 360; a += 10) { const d = this.oper.grip(s === 'R' ? 'R2' : 'L', T, h, a, {}).W.distanceTo(S); if (d < b) { b = d; ro = a; } } return ro; }
  mixP(a, b, k, out = this.tools.pose) { for (let i = 0; i < 16; i++) out[i] = mix(a[i], b[i], k); out[YAW] = a[YAW] + wrapD(b[YAW] - a[YAW]) * k; return out; }

  // ---------------------------------------------------------------- a ogni immagine
  tick(dt, J, M, H) {
    const S = this.s, T = this.tools; if (!S) return 1; S.t += dt; J.sega = J.Mr; J.hand = null; T.appesa(); H.L = H.R = null; this[S.ph](dt, J, H, S.t);
    // le mani che la fase non usa pendono, attaccate al corpo dov'è adesso
    if (this.s) for (const s of 'LR') if (!H[s]) this.to(H, s, T.hang(s)); return 1;
  }
  lookAt(p, dt, k = 6) { this.look.lerp(p, this.s.t < 0.02 && !this.look.lengthSq() ? 1 : 1 - Math.exp(-dt * k)); }

  // va accanto al fusto, dove legherà la fascia
  vaPianta(dt) { const w = this.w; this.lookAt(w.pt(1.4), dt); if (this.step(dt)) { this.next('lega'); } }
  // passa la fascia attorno al fusto con le due mani e la aggancia davanti. Al piede (pianta impigliata) si china
  lega(dt, J, H, t) {
    const w = this.w, P = this.tools.pose, y = Math.min(w.h, 1.45), C = w.pt(y), R = w.rA(y) + 0.05, S = this.s, D = 1.7; if (!S.q) { S.q = new Float64Array(16); const f = fw(w.S1.yaw); if (y < 1) this.over(new V(C.x, y, C.z).addScaledVector(f, -w.r - 0.04), w.S1.yaw, S.q, { up: 0.42 }); else { S.q.set(FERMO); S.q[PX] = w.S1.x; S.q[PZ] = w.S1.z; S.q[YAW] = w.S1.yaw; S.q[LEAN] = 12; } }
    this.mixP(S.q0, S.q, ease(t / 0.45)); this.lookAt(new V(C.x, y, C.z), dt); const a = t < 0.45 ? 20 : t < 0.95 ? mix(20, 118, ease((t - 0.45) / 0.5)) : mix(118, 28, ease((t - 0.95) / 0.5)), f = fw(P[YAW]), l = lf(P[YAW]);
    for (const s of 'LR') { const g = s === 'L' ? 1 : -1, W = new V(C.x, y + 0.02 * g * Math.sin(t * 9), C.z).addScaledVector(f, -R * Math.cos(a * RD)).addScaledVector(l, g * R * Math.sin(a * RD)); this.to(H, s, { W }, 0.4); }
    this.band = { y, k: clamp((t - 0.5) / 0.55, 0, 1) }; if (t > D) { this.band.k = 1; if (w.h > 1.7) this.cut(() => this.cutAlza()); else this.cut(() => this.cutPorta()); }
  }
  // ---- la fascia più in alto di dove arrivano le mani: la spinge su con la pertica, venendo avanti man mano che si alza
  cutAlza() { this.next('alza'); this.s.y0 = 1.72; const P = this.tools.pose; this.poleAt(this.s.y0, P); this.oper.place(P); this.tools.hands = null; this.s.snap = {}; const g = this.s; g.ro0 = this.poleRoll(P); this.poleAt(this.w.h, P); g.ro1 = this.poleRoll(P); this.poleAt(g.y0, P); this.band = { y: g.y0, k: 1 }; }
  // pertica con la punta contro il fusto alla quota y: quota della mano dietro, punto in cui la tiene, inclinazione
  poleAt(y, P) {
    const w = this.w, sm = (a, b) => ease((y - a) / (b - a)), yR = 1.0 + 0.3 * sm(3.6, 5), g = 0.75 - 0.5 * sm(3.7, 5), a = Math.asin(clamp((y - yR) / (PALO.L - g), 0.05, 0.965)), o = fw(w.S1.yaw), tip = w.pt(y).addScaledVector(o, -(w.rA(y) + 0.03)), u = o.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a));
    const but = tip.clone().addScaledVector(u, -PALO.L); this.pg = g; alongM(but, u, UP, this.tools.pole.matrix); const h = but.clone().addScaledVector(u, g), l = lf(w.S1.yaw); P.set(FERMO); P[YAW] = w.S1.yaw - 14; P[TWIST] = -8; P[LEAN] = 9 - 8 * sm(2.5, 5); P[LF] = 0.24; P[RF] = -0.24; P[PX] = h.x - o.x * 0.04 + l.x * 0.14; P[PZ] = h.z - o.z * 0.04 + l.z * 0.14; return a;
  }
  poleRoll(P) { const T = this.tools.pole.matrix; return [this.roll('L', T, this.pg + 0.56, P), this.roll('R', T, this.pg, P)]; }
  alza(dt, J, H, t) {
    const w = this.w, S = this.s, D = Math.max(1.2, (w.h - S.y0) / 1.15), k = ease((t - 0.25) / D), y = mix(S.y0, w.h, k) + 0.02 * Math.sin(t * 8) * (1 - k); this.poleAt(y, this.tools.pose); this.tools.pole.visible = true; this.tools.pole.matrixWorldNeedsUpdate = true; this.band = { y: Math.min(y, w.h), k: 1 }; const p = w.pt(y); this.look.copy(p);
    const T = this.tools.pole.matrix; for (const [s, h, i] of [['L', this.pg + 0.56, 0], ['R', this.pg, 1]]) H[s] = { a: { T, h, ro: S.ro0[i] + wrapD(S.ro1[i] - S.ro0[i]) * k }, b: null, k: 0 }; if (t > D + 0.55) this.cut(() => this.cutPorta());
  }
  // La pertica usata resta a terra, più in là di dove lui si muove col taglio e non dove cade la pianta, senza toccare motosega, fusti e ceppi
  layPole() {
    const w = this.w, m = this.tools.pole; this.tools.fallen = null; m.visible = w.h > 1.7 && !w.lod; if (!m.visible) return; const D = w.dirL(), P = w.pt(0), L = PALO.L / 2; let bs = -99, b = null; for (let i = 0; i < 24; i++) for (const k of [1.8, 2.2, 2.7]) {
      const a = i * 15 * RD, u = new V(Math.cos(a), 0, Math.sin(a)), t = new V(-u.z, 0, u.x), c = P.clone().addScaledVector(u, w.r + k); let f = 9; for (const [x, z, r] of w.ob) { const q = clamp((x - c.x) * t.x + (z - c.z) * t.z, -L, L); f = Math.min(f, Math.hypot(c.x + t.x * q - x, c.z + t.z * q - z) - r); } const s = 6 * Math.min(f, 0.3) - 0.5 * k - 2 * Math.max(0, u.dot(D) + 0.4); if (s > bs) { bs = s; b = [c.addScaledVector(t, -L).setY(0.024), t]; }
    }
    alongM(b[0], b[1], UP, m.matrix); m.matrixWorldNeedsUpdate = true;
  }
  // ---- col verricello nella destra e la fune nella sinistra, verso la carrucola o l'ancoraggio
  cutPorta() {
    const w = this.w, P = this.tools.pose, S1 = w.S1, o = fw(S1.yaw); this.layPole(); this.band = { y: w.h, k: 1 }; P.set(FERMO); P[PX] = S1.x - o.x * 0.5; P[PZ] = S1.z - o.z * 0.5; const t = w.B || w.Em; P[YAW] = yawOf((w.B ? w.Bp.x : t.x) - P[PX], (w.B ? w.Bp.z : t.z) - P[PZ]);
    this.oper.place(P); this.tools.hands = null; this.up = true; if (w.tf) this.posaTF(); else this.g.win.visible = true; this.trail = [[P[PX], P[PZ]]]; this.tools.out = { pose: P }; if (w.B && !this.bOk) { this.go(w.Bs); this.next('portaB'); } else { this.go(w.Em); this.next('porta'); } this.s.snap = {}; this.look.copy(w.B ? w.Bp : w.Cp).setY(1);
  }
  // maniglia nella destra, braccio disteso; fune nella sinistra, tenuta in fuori
  carry() {
    if (this.w.tf) return this.carryTF(); const O = this.oper, P = this.tools.pose, y = P[YAW], f = fw(y), l = lf(y), sw = -(this.tools.don || 0), SR = this.tools.punto('R UpperArm'), SL = this.tools.punto('L UpperArm');
    const WR = SR.clone().addScaledVector(l, -0.13).addScaledVector(f, 0.03 + 0.12 * sw).add(new V(0, -0.535, 0)), T = alongM(new V(), new V(f.x, 0.02 - 0.05 * sw, f.z), UP, new M4()), ro = this.tools.above(), g = O.grip('R2', T, 0, ro, {}); setPos(T, WR.clone().sub(g.W));
    const WL = SL.clone().addScaledVector(l, 0.24).addScaledVector(f, 0.24 - 0.05 * sw).add(new V(0, -0.36 + 0.015 * sw, 0)), u = new V(0, 1, 0).addScaledVector(f, 0.25).normalize(), TL = alongM(new V(), u, f, new M4()); if (this.roS == null) this.roS = this.roll('L', setPos(TL.clone(), WL), 0, P); const gl = O.grip('L', TL, 0, this.roS, {}); setPos(TL, WL.clone().sub(gl.W));
    const m = this.winAt(T, new M4()); this.hand = new V().setFromMatrixPosition(TL); return { R: { T, h: 0, ro, mine: true }, L: { T: TL, h: 0, ro: this.roS }, m };
  }
  // verricello con la maniglia dove la mano stringe il manico T: il tamburo in fuori, il motore verso la gamba
  // punto stretto dalla mano s, dove è davvero dopo che il corpo è al suo posto
  palm(s, out = new V()) { const O = this.oper, r = O.rest[s === 'R' ? 'R2' : 'L'], q = O.wq[s].clone().multiply(new Q().copy(r.Rh).invert()); return out.copy(r.centro).sub(r.W).applyQuaternion(q).add(O.wrist[s]); }
  // dopo il corpo: se il braccio non è arrivato fin dove doveva, il verricello e la fune stanno comunque nella mano
  after(cam) {
    const h = this.held; this.held = null; if (!this.w) return; if (h && this.oper.wrist) { if (h.w > 0) { const d = this.palm('R').sub(h.p).multiplyScalar(h.w); if (d.lengthSq() < 0.25) { const m = this.win.matrix; m.elements[12] += d.x; m.elements[13] += d.y; m.elements[14] += d.z; this.win.matrixWorldNeedsUpdate = true; } } if (h.l) { const q = this.palm('L'); if (this.w.tf) { const o = this.hand, d = this.hand0; if (d) this.hand = o.clone().add(q).sub(d); } else this.hand = q; } } this.draw(cam);
  }
  winAt(T, out) { const [x, y, z] = this.man; return out.copy(T).multiply(_m.makeTranslation(-x, -y, -z)); }
  carried(dt, H) { const c = this.carry(); this.to(H, 'R', c.R, 0.3); this.to(H, 'L', c.L, 0.3); this.setWin(c.m); if (this.w.tf) { this.matassaIn(c.L.T); this.hand0 = new V().setFromMatrixPosition(c.L.T); } this.held = { p: new V().setFromMatrixPosition(c.R.T), w: 1, l: true }; this.drag(); return c; }
  setWin(m) { const g = this.win; g.matrix.copy(m); g.matrixWorldNeedsUpdate = true; g.visible = true; }
  // la fune lasciata a terra segue la strada fatta
  drag() { const P = this.tools.pose, L = this.trail, q = L[L.length - 1]; if (Math.hypot(P[PX] - q[0], P[PZ] - q[1]) > 0.7) L.push([P[PX], P[PZ]]); }
  portaB(dt, J, H) { const w = this.w; this.ahead(dt, w.Bp); const a = this.step(dt); this.carried(dt, H); if (a) this.next('aggancia'); }
  porta(dt, J, H) { const w = this.w; this.ahead(dt, w.Cp); const a = this.step(dt); this.carried(dt, H); if (a) this.next('monta'); }
  ahead(dt, p) { const P = this.tools.pose, d = Math.hypot(p.x - P[PX], p.z - P[PZ]), f = fw(P[YAW]); this.lookAt(d > 2.6 ? new V(P[PX] + f.x * 4, 0.7, P[PZ] + f.z * 4) : p, dt, 5); }
  // Chinato a terra: posa il verricello in Mg, lavora con le due mani in W, poi si rialza. Restituisce le mani mentre lavora
  bend(t, D, W, yaw, H, Mg, again) {
    const S = this.s, P = this.tools.pose; if (!S.q) { S.q = this.over(W, yaw, new Float64Array(16)); S.mg = Mg; const e = new V(...this.man).applyMatrix4(Mg), x = new V().setFromMatrixColumn(Mg, 0); S.Tg = alongM(e, x, UP, new M4()); S.ro = this.roll('R', S.Tg, 0, S.q); }
    const dn = ease(t / 0.55), up = ease((t - D + 0.55) / 0.55), k = dn * (1 - up); this.mixP(S.q0, S.q, k); const f = fw(yaw), l = lf(yaw), busy = t > 0.75 && t < D - (again ? 0.8 : 0.5);
    // il verricello scende con la mano; alla fine, se serve ancora, lo riprende
    const c = this.carry(), a = again ? Math.max(1 - ease(t / 0.55), ease((t - D + 0.55) / 0.55)) : 1 - ease(t / 0.55); this.setWin(lerpM(Mg, c.m, a, new M4())); const T = lerpM(S.Tg, c.R.T, a, new M4()); this.held = { p: new V().setFromMatrixPosition(T), w: a > 0.02 ? Math.min(1, 3 * a) : 0, l: t < 0.45 || again && t > D - 0.35 }; const R = { T, h: 0, ro: S.ro + wrapD(c.R.ro - S.ro) * a }, wig = (g) => new V(0.035 * Math.sin(t * 7 + g), 0.025 * Math.sin(t * 9.3 + 2 * g), 0.035 * Math.cos(t * 6 + g)), at = (g) => ({ W: W.clone().addScaledVector(l, 0.13 * g).addScaledVector(f, 0.02 + 0.05 * g).add(wig(g)) });
    H.R = t < 0.7 ? { a: this.was('R'), b: R, k: ease(t / 0.25) } : busy ? { a: R, b: at(-1), k: ease((t - 0.75) / 0.3) } : again ? { a: at(-1), b: R, k: ease((t - D + 0.8) / 0.22) } : { a: at(-1), b: this.tools.hang('R'), k: ease((t - D + 0.5) / 0.45) };
    H.L = busy || t < 0.75 ? { a: this.was('L'), b: at(1), k: ease((t - 0.35) / 0.35) } : { a: at(1), b: again ? c.L : this.tools.hang('L'), k: ease((t - D + (again ? 0.8 : 0.5)) / 0.45) }; if (!this.held.l) this.hand = W.clone().addScaledVector(f, -0.05).setY(0.06);
    return t >= D;
  }
  aggancia(dt, J, H, t) {
    const w = this.w, S = this.s; if (!S.mg0) { const y = w.Bs.yaw, f = fw(y), c = new V(w.Bp.x, w.tf ? 0.02 : VERR.y, w.Bp.z).addScaledVector(lf(y), -0.62).addScaledVector(f, -0.02); S.mg0 = alongM(c, f, UP, new M4()); }
    this.lookAt(w.Bp, dt); const end = this.bend(t, 2.6, new V(w.Bp.x, w.Bp.y + 0.05, w.Bp.z), w.Bs.yaw, H, S.mg0, true); this.kb = Math.max(this.kb, clamp((t - 0.95) / 0.4, 0, 1)); if (t > 1.3) this.bOk = true; if (end) { this.trail.push([w.Bp.x, w.Bp.z]); this.trail = [[w.Bp.x, w.Bp.z]]; this.go(w.Em); this.next('porta'); }
  }
  // sul posto: tamburo in Cp, la fascia attorno all'ancoraggio
  ground(out = new M4()) { const w = this.w; return alongM(w.Cp, w.Cf, UP, out); }
  monta(dt, J, H, t) {
    const w = this.w; if (w.tf) return this.montaTF(dt, J, H, t); this.lookAt(w.Cp, dt); const end = this.bend(t, 2.3, new V(w.Cp.x, 0.27, w.Cp.z).addScaledVector(w.Cf, -0.14), w.Em.yaw, H, this.ground(), false); this.kc = clamp((t - 0.9) / 0.5, 0, 1); if (t > 1.2 && !this.laid) this.lay(); if (end) { this.go(w.E, 1.2); this.next('prende'); }
  }
  lay() { this.laid = true; this.kc = Math.max(this.kc || 0, 0.01); this.w.done('montato'); }
  prende(dt, J, H) { if (this.w.tf) return this.prendeTF(dt, J, H); this.lookAt(this.w.Cp, dt); if (this.step(dt)) this.next('tira'); }
  // è già montato: ci va dalla motosega
  vaVerr(dt) { this.ahead(dt, this.w.Cp); if (this.step(dt)) this.next('tira'); }

  // ---------------------------------------------------------------- tira
  // La coda va dall'anello sopra il tamburo alle mani. Finché la fune corre una mano la accompagna indietro, l'altra torna avanti
  tail() { const P = this.tools.pose, f = fw(P[YAW]), l = lf(P[YAW]), at = ([a, y], s = -0.03) => new V(P[PX], y, P[PZ]).addScaledVector(f, a).addScaledVector(l, s), G = new V(...VERR.guida).applyMatrix4(this.g.win.matrix), F = at(DAV), D = at(DIE); return { G, F, D, f, l }; }
  tira(dt, J, H, t) {
    if (this.w.tf) return this.pompa(dt, J, H, t); const w = this.w, P = this.tools.pose, S = this.s; if (t - dt < 0.01 || !S.q) { S.q = Float64Array.from(FERMO); S.q[PX] = w.E.x; S.q[PZ] = w.E.z; S.q[YAW] = w.E.yaw; S.q[LEAN] = 7; S.ro = null; w.done('pronto'); }
    this.mixP(S.q0, S.q, ease(t / 0.4)); const v = Math.max(0, w.v()), T = clamp(w.T() / 9810, 0, 1); this.sway = (this.sway || 0) + ((v ? 1 : 0) - (this.sway || 0)) * Math.min(1, dt * 5);
    // mani: hp quanto è arrivata indietro la mano che tiene (m), hb tempo da quando ha lasciato (-1: tiene)
    const hp = this.hp, hb = this.hb; for (let i = 0; i < 2; i++) { if (hb[i] >= 0) { hb[i] += dt; if (hb[i] >= TORNA) { hb[i] = -1; hp[i] = 0; } } else hp[i] = Math.min(TRATTO * 1.12, hp[i] + v * dt); } for (let i = 0; i < 2; i++) if (hb[i] < 0 && hp[i] >= TRATTO && hb[1 - i] < 0) hb[i] = 0;
    const pull = Math.sin(Math.PI * clamp((hb[0] >= 0 ? hb[0] : hb[1]) / TORNA, 0, 1)) * this.sway; P[LEAN] = S.q[LEAN] - 5 * T + 1.2 * pull; P[TWIST] = 5 * pull * (hb[0] >= 0 ? -1 : 1); P[PH] -= 0.006 * pull;
    const { G, F, D, l } = this.tail(), u = D.clone().sub(F).normalize(), TT = alongM(F, u, UP, new M4()); if (!S.ro && t > 0.02) S.ro = ['L', 'R'].map((s) => [0, TRATTO].map((h) => this.roll(s, TT, h, P))); const ro = S.ro || [[0, 0], [0, 0]];
    ['L', 'R'].forEach((s, i) => { const g = s === 'L' ? 1 : -1, b = hb[i], k = b >= 0 ? ease(b / TORNA) : 0, h = b >= 0 ? mix(hp[i], 0, k) : hp[i], M = TT; let sp = { T: M, h, ro: ro[i][0] + wrapD(ro[i][1] - ro[i][0]) * clamp(h / TRATTO, 0, 1) }; if (b >= 0) { const e = Math.sin(Math.PI * k), Mb = TT.clone(); Mb.elements[12] += l.x * g * 0.07 * e; Mb.elements[13] += 0.035 * e; Mb.elements[14] += l.z * g * 0.07 * e; sp = { ...sp, T: Mb }; } this.to(H, s, sp, 0.45); });
    // guarda la pianta, ogni tanto il tamburo
    const tr = w.top(); this.lookAt(Math.sin(t * 0.9) > 0.86 ? w.Cp : tr, dt, 4); this.coda(G, F, D, u, l);
    if (J.again && J.mode !== 'verricello') this.leave();
  }
  // la coda: tesa fino alla mano davanti, poi scende a terra e si ammucchia
  coda(G, F, D, u, l) { const P = this.tools.pose, f = fw(P[YAW]), e = D.clone().addScaledVector(u, 0.12), g = (a, s, y) => new V(P[PX], y, P[PZ]).addScaledVector(f, a).addScaledVector(l, s); this.tl = [G, F, D, e, g(0.12, -0.24, 0.62), g(0.16, -0.32, 0.16), g(0.3, -0.42, 0.012), g(0.12, -0.62, 0.012), g(-0.12, -0.42, 0.014), g(0.1, -0.3, 0.016), g(0.28, -0.55, 0.012)]; }
  // la coda lasciata: scende dall'anello e resta a terra accanto al verricello
  lay0() { if (this.w.tf) return; const G = new V(...VERR.guida).applyMatrix4(this.g.win.matrix), f = this.w.Cf, s = this.w.Cs, r = this.w.C.r + 0.12, g = (a, b, y = 0.012) => new V(this.w.Cp.x, y, this.w.Cp.z).addScaledVector(f, a).addScaledVector(s, b + r); this.tl = [G, g(-0.18, -0.1 - r * 0.6, 0.15), g(-0.34, -0.1), g(-0.6, 0.12), g(-0.4, 0.34), g(-0.15, 0.17), g(-0.42, 0.05), g(-0.66, 0.3)]; }
  // lascia la coda fermata e torna alla motosega
  leave() { this.w.done('lascia'); const J = this.tools.job; this.lay0();
    const q = this.oper.goal(J.Mr || J.M || J.M0, { vert: true }, new Float64Array(16)), r = Math.hypot(q[PX], q[PZ]) || 1, a = [q[PX] / r, q[PZ] / r]; this.go({ x: q[PX] + a[0] * 0.25, z: q[PZ] + a[1] * 0.25, yaw: q[YAW] }); this.next('torna1'); }
  torna1(dt, J) { this.ahead(dt, new V(0, 0.9, 0)); if (this.step(dt)) { this.tools.job.again = J.mode !== 'sega'; this.end(); this.tools.nextOut('torna'); } }
  end() { this.s = null; }
  // torna alla motosega con uno stacco: ricompare lì
  away() { const w = this.w; if (this.leaving) return; this.leaving = true; w.done('lascia'); w.fade(() => { this.leaving = false; if (!this.s) return; this.end(); if (this.tools.job) this.tools.back(); w.done('tornato'); }); }
  // la pianta gli viene addosso: molla tutto e scappa di lato, verso w.F
  flee() { this.lay0(); this.go(this.w.F, 2.6); this.next('fugge'); }
  fugge(dt) { this.lookAt(this.w.top(), dt, 5); const a = this.step(dt, CORRE, FERMO); if (a) this.next('guarda'); }
  // fermo dov'è, guarda la pianta che cade
  guarda(dt) { const S = this.s; this.mixP(S.q0, Object.assign(Float64Array.from(FERMO), { [PX]: S.q0[PX], [PZ]: S.q0[PZ], [YAW]: S.q0[YAW] }), ease(S.t / 0.5)); this.lookAt(this.w.top(), dt, 5); }

  // salta avanti: è già tutto montato, o è già tornato alla motosega
  // (premuto mentre posa ancora la motosega: vale appena si incammina)
  skip() { const S = this.s, J = this.tools.job; if (!S && J && J.ph === 'posa') J.salta = true; if (!S || S.cut) return; if (S.ph === 'torna1') return this.cut(() => { this.end(); this.tools.back(); }); this.cut(() => this.now()); }
  // è già al verricello, con la coda in mano
  now() { this.layPole(); this.jump(); const P = this.tools.pose; P.set(FERMO); P[PX] = this.w.E.x; P[PZ] = this.w.E.z; P[YAW] = this.w.E.yaw; this.oper.place(P); this.tools.hands = null; this.tools.out = { pose: P }; this.next('tira'); this.s.snap = {}; }
  // tutto al suo posto senza passaggi
  jump() { this.make(); this.band = { y: this.w.h, k: 1 }; this.up = true; this.bOk = true; this.kb = this.kc = 1; if (this.w.tf) { this.posaTF(); this.tubo = 'leva'; this.tf.manico.userData.apri(1); this.restoTF(); } else this.setWin(this.ground()); if (!this.laid) this.lay(); }

  // ---------------------------------------------------------------- fune, fasce, carrucola
  draw(cam) {
    const g = this.g, w = this.w; if (!g || !w) return; const b = this.band; g.fascia.visible = !!b && b.k > 0; if (b) { const D = w.dirL(), r = w.rA(b.y), key = [r.toFixed(3), D.x.toFixed(2), D.z.toFixed(2), b.k.toFixed(2)].join(); if (key !== this.bk) { this.bk = key; sling(g.fascia, { x: 0, z: 0, r: r + 0.004 }, 0, D, D.clone().multiplyScalar(r + 0.1), null, 0.05, b.k); } g.fascia.matrix.copy(w.band(b.y)); g.fascia.matrixWorldNeedsUpdate = true; }
    const hook = b && b.k >= 1 ? w.hook(b.y) : null, on = this.up && hook; g.A.visible = !!on; g.B.visible = !!on && !!w.B && !!this.bOk; g.pul.visible = g.sB.visible = !!w.B && this.kb > 0; g.sC.visible = this.up && this.kc > 0; g.coda.visible = !!this.laid && !!this.tl || !!on && !this.laid;
    if (w.B && this.kb > 0) { const k = this.kb.toFixed(2); if (this.sbk !== k) { this.sbk = k; const e = w.Bp.clone().addScaledVector(w.Bn, 0.105); sling(g.sB, w.B, w.Bp.y, w.Bn.clone().negate(), e, null, 0.05, this.kb); alongM(w.Bp, new V().crossVectors(w.Bn, w.Bz), w.Bn, g.pul.matrix); g.pul.matrixWorldNeedsUpdate = true; } g.pul.visible = this.kb > 0.6; }
    if (w.tf) { if (this.up) this.drawTF(cam); } else if (this.up && this.kc > 0) { const k = this.kc.toFixed(2); if (this.sck !== k) { this.sck = k; const m = this.ground(), e = [-0.105, -0.027].map((z) => new V(-0.316, -0.03, z).applyMatrix4(m)); sling(g.sC, w.C, Math.min(0.2, w.C.h - 0.08), w.Cf, e[1], e[0], 0.05, this.kc); } }
    if (!on) return;
    if (this.laid) { // montata: due tratti con la loro pancia, che si posano a terra quando la fune è lenta
      const T = w.T(), D = w.tf ? this.bocca : w.drum(), m = w.tf ? TF : VE; arc(g.A, hook, w.B ? w.Bp : D, T, cam, m); if (w.B) arc(g.B, w.Bp, D, T, cam, m); if (this.tl) ropeSet(g.coda, this.tl, 1, cam);
    } else { // srotolata: scende dalla fascia, resta a terra dove è passato, risale alla mano
      const a = this.hand || hook, L = this.trail || [], G = [hook], c0 = w.B && this.bOk ? null : L[0]; if (c0) { const d = new V(c0[0] - hook.x, 0, c0[1] - hook.z), l = d.length() || 1; G.push(hook.clone().addScaledVector(d, 0.10 * Math.min(1, 1 / l)).setY(hook.y * 0.5), hook.clone().addScaledVector(d, Math.min(1, 0.3 / l)).setY(0.03)); }
      const flat = (q) => new V(q[0], 0.012, q[1]); if (w.B && this.bOk) { arc(g.A, hook, w.Bp, w.tf ? 160 : 14, cam, w.tf ? TF : VE); const R = [w.Bp.clone()]; for (const q of L.slice(1)) if (Math.hypot(q[0] - a.x, q[1] - a.z) > 2.2) R.push(flat(q)); this.rise(R, a, cam); ropeSet(g.B, R, R.length > 2 ? 1 : 0, cam); }
      else { for (const q of L) if (Math.hypot(q[0] - a.x, q[1] - a.z) > 2.2 && Math.hypot(q[0] - hook.x, q[1] - hook.z) > 0.6) G.push(flat(q)); this.rise(G, a, cam); ropeSet(g.A, G, G.length > 2 ? 1 : 0, cam); }
    }
  }
  // dall'ultimo punto lontano fino alla mano a: a terra fin quasi sotto di lui, poi sale
  rise(L, a, cam) {
    const q = L[L.length - 1], d = new V(q.x - a.x, 0, q.z - a.z), l = d.length() || 1, n = (k, y) => new V(a.x + d.x / l * k, y, a.z + d.z / l * k), e = Math.min(1.9, l * 0.8), s = clamp(a.y, 0, 1.2) * 0.5, C = []; if (l > 0.5) L.push(n(e, 0.013)); else L.push(n(l * 0.5, 0.02)); const p = L[L.length - 1]; C.push(p); if (e > 0.9) C.push(n(e * 0.72, 0.012), n(0.35 + s, 0.013)); if (a.y > 0.3) C.push(n(0.24 + 0.25 * s, a.y * 0.16), n(0.1, a.y * 0.55)); C.push(a.clone()); ropeSet(this.g.coda, C, C.length > 2 ? 1 : 0, cam);
  }
}
const CORRE = Object.assign(CAMMINA.slice(), { [LEAN]: 13, [PH]: 0.875 });
// tratto teso fra a e b col tiro T: la pancia del suo peso; dove toccherebbe terra ci si appoggia
function arc(m, a, b, T, cam, d) {
  if (d && d.terra) { const D = Math.hypot(a.x - b.x, a.z - b.z), x1 = Math.sqrt(2 * T * Math.max(a.y, 0.02) / d.w), x2 = Math.sqrt(2 * T * Math.max(b.y, 0.02) / d.w); if (x1 + x2 < D) return ropeCurve(m, (u, p) => { p.lerpVectors(a, b, u); const x = u * D; p.y = 0.011 + (x < x1 ? a.y * (1 - x / x1) ** 2 : D - x < x2 ? b.y * (1 - (D - x) / x2) ** 2 : 0); }, cam); }
  const f = Math.min(6, pancia(a.distanceTo(b), T, d)); ropeCurve(m, (u, p) => { p.lerpVectors(a, b, u); p.y = Math.max(0.012, p.y - 4 * f * u * (1 - u)); }, cam); }
// Fascia attorno a un tronco A alla quota y, larga 2 h, coi due capi in e1 ed e2 (o tutti e due in e1). k: quanta se ne vede, da dietro in avanti
function sling(m, A, y, f, e1, e2, h, k) {
  const P = [], I = [], a0 = Math.atan2(f.z, f.x), n = 30, r = A.r + 0.006, d = Math.hypot(e1.x - A.x, e1.z - A.z), q = Math.acos(clamp(r / Math.max(d, r * 1.02), 0, 1)) || 0.5, g = Math.PI - (Math.PI - q) * k, put = (x, yy, z, w) => { P.push(x, yy - w, z, x, yy + w, z); }; e2 = e2 || e1;
  if (k >= 1) put(e1.x, e1.y, e1.z, h * 0.35); for (let i = 0; i <= n; i++) { const a = a0 + g + (2 * Math.PI - 2 * g) * i / n; put(A.x + r * Math.cos(a), y, A.z + r * Math.sin(a), h * 0.5); } if (k >= 1) put(e2.x, e2.y, e2.z, h * 0.35);
  for (let i = 1; i < P.length / 6; i++) { const c = 2 * i; I.push(c - 2, c - 1, c, c, c - 1, c + 1); } const G = m.geometry; G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I); G.computeVertexNormals();
}
Object.assign(Tiro.prototype, metodi, { sling: (...a) => sling(...a) });
