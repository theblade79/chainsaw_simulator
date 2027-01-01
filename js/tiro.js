// Il verricello in mano a chi abbatte: lega la fascia alla pianta e la spinge su con la pertica, porta il verricello all'ancoraggio lasciando
// la fune dietro di sé, lo monta, e tira tenendo la coda a mani alternate.
// Posture e tempi dai fotogrammi veri (video di Portable Winch): il verricello portato nella destra per la maniglia e la fune che scende a
// terra dalla sinistra, tenuta in fuori; per montarlo si china con le gambe quasi dritte; mentre tira sta in piedi accanto all'ancoraggio,
// fuori dalla linea della fune, con la coda che sale a circa 45 gradi: una mano la accompagna per 23 cm mentre l'altra torna avanti in 0,6 s.
// Cammina coi passi decisi prima (cammino.js), si china restando in equilibrio sui piedi (postura.js) cominciando mezzo secondo prima di fermarsi e ripartendo prima di
// essere del tutto dritto, come chi raccoglie qualcosa davvero; e la fune è una catena di punti col suo peso (corda.js), che gira attorno alle gambe invece di attraversarle.
// w: quello che serve dal resto (verricello.js): r raggio del fusto alla fascia, h quota, pt(h) asse del fusto, dir() verso cui tira la fune,
// hook() da dove parte, band() posizione della fascia; C, B ancoraggi { x, z, r, h }, Cp e Bp tamburo e carrucola; E dove sta chi tira; Em da
// dove lo monta; ob ostacoli [x, z, raggio, alto]; v velocità della fune; fade(f) stacco; done(cosa) avvisa a che punto è
import * as THREE from 'three';
import { alongM, setPos, lerpM, clamp, ease, mix, wrapD, UP, RD, PALO, VERR, winchMesh, pulleyMesh, strapMesh } from './attrezzi.js';
import { pancia, VE, TF } from './fune.js';
import { metodi, PRESA } from './pompa.js';
import { Cammino, COMODO, CARICO } from './cammino.js';
import { Corda } from './corda.js';
import { chino, arriva, diritto, fw, lf, busto } from './postura.js';

const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, one = new V(1, 1, 1), _m = new M4(), _s = new V();
const [PX, PZ, PH, YAW, LEAN, SIDE, TWIST, , EL, ER, CL, CR, LA, LF, RA, RF] = [...Array(16).keys()];
const CAMMINA = [0, 0, 0.909, 0, 4, 0, 0, 0, 14, 14, 0, 0, 0.1, 0.05, -0.1, 0.02], FERMO = [0, 0, 0.9, 0, 5, 0, 0, 0, 20, 20, 0, 0, 0.12, 0.08, -0.12, 0.02];
// col verricello nella destra (16 kg): busto un po' dall'altra parte, spalla tirata giù
const PORTA = Object.assign(CAMMINA.slice(), { [LEAN]: 6, [SIDE]: -4.5, [CR]: 7, [EL]: 26 }), PORTO = Object.assign(FERMO.slice(), { [LEAN]: 7, [SIDE]: -4, [CR]: 6, [EL]: 26 });
const CORRE = Object.assign(CAMMINA.slice(), { [LEAN]: 12 });
// giri della coda: tratto in cui la mano accompagna la fune, tempo per tornare avanti; posizioni davanti al corpo [avanti, altezza]
const TRATTO = 0.228, TORNA = 0.6, DAV = [0.46, 0.86], DIE = [0.28, 1.0];
// quanto ci mette a chinarsi e a rialzarsi (s), quanto prima di arrivare comincia, e quanto prima di essere dritto riparte
const LARGO_BR = ['vaPianta', 'portaB', 'porta', 'prende', 'vaVerr', 'torna1', 'fugge', 'tira', 'guarda']; // fasi in cui le braccia devono stare alla larga da fusti e ceppi
const GIU = 1.15, SU = 1.1, PRIMA = 0.55, RIPARTE = 0.5;
const yawOf = (x, z) => Math.atan2(x, z) / RD, mj = (t) => { t = clamp(t, 0, 1); return t * t * t * (10 + t * (6 * t - 15)); };

export class Tiro {
  constructor(tools, scene) { this.tools = tools; this.oper = tools.oper; this.scene = scene; this.s = null; this.w = null; this.look = new V(); this.kb = 0; this.cam = null; this.fermi = null; this.bb = new Float64Array(16); }
  make() {
    if (this.g) return; this.cA = new Corda(); this.cB = new Corda(); this.cC = new Corda(); const g = this.g = { win: winchMesh(), pul: pulleyMesh(), A: this.cA.mesh, B: this.cB.mesh, coda: this.cC.mesh, sC: strapMesh(), sB: strapMesh(), fascia: strapMesh() }; g.fascia.matrixAutoUpdate = false; for (const m of Object.values(g)) { m.visible = false; this.scene.add(m); }
  }
  clear() { if (this.g) for (const m of Object.values(this.g)) m.visible = false; this.hideTF(); this.s = this.w = null; this.up = this.laid = false; this.kb = this.kc = 0; this.bOk = false; this.lv = this.rc = null; this.pronta = false; this.cam = this.fermi = this.anB = this.anC = null; this.coda = false; this.q = {}; this.srot = 1; if (this.cA) for (const c of [this.cA, this.cB, this.cC]) c.n = 0; }
  get ph() { return this.s ? this.s.ph : null; }
  // cosa porta nella destra: il verricello, o il manico del tirfor; e dove lo tiene
  get win() { return this.w && this.w.tf ? this.tf.manico : this.g.win; }
  get man() { return this.w.tf ? [PRESA, 0, 0] : VERR.maniglia; }
  // il terreno scorre (girofune.js)
  sposta(d) {
    for (const c of [this.cA, this.cB, this.cC]) if (c && c.n) c.sposta(d); const k = this.cam; if (k) { for (let i = 0; i < k.X.length; i++) k.X[i] += d; k.x += d; for (const s of 'LR') { const A = k.orme.f[s][0]; for (let i = 0; i < A.length; i++) A[i] += d; } k.q0[PX] += d; } if (this.fermi) for (const s of 'LR') this.fermi[s].x += d; for (const q of Object.values(this.q || {})) for (const p of Object.values(q)) if (p && p.q) { p.q[PX] += d; for (const s of 'LR') p.F[s].x += d; if (p.su && p.su !== p.q) p.su[PX] += d; } for (const a of [this.anB, this.anC]) if (a && a.e) a.e.x += d;
  }

  // ---------------------------------------------------------------- comincia e passa da una fase all'altra
  // w.modo: 'monta' tutto da capo, 'va' è già montato e ci torna
  start(w) {
    this.make(); this.w = w; this.makeTF(); this.tools.job.look = this.look; this.hp = [0, 0.5 * TRATTO]; this.hb = [-1, -1]; this.fermi = null; this.q = {};
    if (w.modo === 'monta') { this.laid = false; this.up = false; this.band = null; this.coda = false; this.q.lega = this.postoLega(); this.vai(this.q.lega); this.next('vaPianta'); } else { this.vai(this.postoTira()); this.next('vaVerr'); } if (this.tools.job.salta) { this.tools.job.salta = false; this.skip(); }
  }
  next(ph) {
    if (this.tools.job) this.tools.job.piedi = null; this.pronta = false; const O = this.oper, h = this.tools.hands, snap = {}; for (const q of 'LR') snap[q] = h && h[q] && O.wrist && O.wq ? { W: O.wrist[q].clone(), q: O.wq[q].clone(), libero: !!(h[q].k < 0.5 ? h[q].a : h[q].b || h[q].a)?.libero } : null;
    this.s = { ph, t: 0, q0: Float64Array.from(this.tools.pose), snap, gm: this.win.matrix.clone() };
  }
  // mano com'era all'inizio della fase, portata dal corpo che si muove
  was(s) { const S = this.s, q = S.snap[s]; if (!q || q.libero) return this.tools.hang(s); const m = this.tools.along(new M4().compose(q.W, q.q, one), S.q0, this.tools.pose, new M4()), p = new V(), r = new Q(); m.decompose(p, r, _s); return { W: p, q: r }; }
  to(H, s, b, d = 0.35, t = this.s.t) { H[s] = t < d ? { a: this.was(s), b, k: ease(t / d) } : { a: b, b: null, k: 0 }; }
  // stacco: l'immagine si scurisce un attimo e lui è già alla fase dopo
  cut(f) { const S = this.s; if (S.cut) return; S.cut = true; this.w.fade(() => { if (this.s === S && this.tools.job) f(); }); }

  // ---------------------------------------------------------------- cammino
  ostacoli() {
    const w = this.w, O = w.ob.map((o) => [o[0], o[1], o[2]]); if (this.laid) { const a = w.Cp, b = w.B ? w.Bp : w.hook(this.band ? this.band.y : w.h), d = new V(b.x - a.x, 0, b.z - a.z), l = d.length(), k = w.B ? 1 : clamp(1.9 / Math.max(b.y, 0.1), 0.1, 1); O.push({ ax: a.x, az: a.z, bx: a.x + d.x * k, bz: a.z + d.z * k, r: 0.1, c: 0.45, m: 0.26, pie: 0.12 }); O.push([a.x, a.z, 0.16]); if (l < 0.1) O.pop(); } return O;
  }
  // d: posto preparato { q, F, su } (postura.js) o { x, z, yaw }; parte da com'è adesso. Se era chinato prima si tira su
  vai(d, passo = COMODO) {
    const T = this.tools, O = this.oper, via = !!(T.out && T.out.pose), q0 = Float64Array.from(via ? T.pose : O.p), a = d.su ? { x: d.su[PX], z: d.su[PZ], yaw: d.su[YAW] } : d, alza = clamp((0.82 - q0[PH]) * 1.4, 0, 0.5); if (!via) T.pose.set(O.p);
    const c = this.cam = this.path = new Cammino({ oper: O, da: { x: q0[PX], z: q0[PZ], yaw: q0[YAW], v: via ? [O.v[PX], O.v[PZ]] : null }, a, ob: this.ostacoli(), passo, piedi: d.F || null, attesa: alza }); c.q0 = q0; c.alza = alza; c.fine = false; return c;
  }
  go(to, v = COMODO.v) { return this.vai(to, v > 1.6 ? { v, acc: 2.6, dec: 1.9, lato: 2.2 } : { ...COMODO, v }); }
  // gambe e bacino: la camminata in corso, o fermo sui piedi dove sono arrivati
  muovi(dt) {
    const c = this.cam, J = this.tools.job; if (c && !c.fine) { c.fine = c.tick(dt); J.passi = c.passi; if (c.fine) this.fermi = { L: { ...c.piedi.L }, R: { ...c.piedi.R } }; return; }
    if (!this.fermi) { const f = this.oper.feet; this.fermi = { L: { x: f.L.x, z: f.L.z, d: f.L.d }, R: { x: f.R.x, z: f.R.z, d: f.R.d } }; } const F = this.fermi; J.passi = { L: { ...F.L, up: 0, pitch: 0 }, R: { ...F.R, up: 0, pitch: 0 }, h: 0.91, w: 0, an: null };
  }
  // postura di chi cammina verso il suo posto, o ci sta: base mentre va, end quando è arrivato. Vero se è arrivato
  sta(base = CAMMINA, end = FERMO) {
    const c = this.cam, P = this.tools.pose; if (!c) return true; const k0 = mj(c.t / (0.55 + c.alza)), k1 = mj(1 - (c.manca - 0.1) / 0.7); for (let i = 0; i < 16; i++) P[i] = mix(c.q0[i], mix(base[i], end[i], k1), k0); P[PX] = c.x; P[PZ] = c.z; P[YAW] = c.yaw; P[PH] = Math.min(P[PH], c.passi.h); return c.fine;
  }
  step(dt, base = CAMMINA, end = FERMO) { return this.sta(base, end); }

  // ---------------------------------------------------------------- gesti a tappe
  // K: [secondi, postura] in ordine; null: in piedi (o camminando) dov'è. Ogni tappa parte e arriva senza strappi
  corpo(K, t, base, end) { const P = this.tools.pose, B = this.bb; this.sta(base, end); B.set(P); let i = 0; while (i < K.length - 1 && t >= K[i + 1][0]) i++; const a = K[i][1] || B, n = K[i + 1], b = n ? n[1] || B : a; return this.mixP(a, b, n ? mj((t - K[i][0]) / Math.max(0.01, n[0] - K[i][0])) : 0, P); }
  // lo stesso per una mano: [secondi, meta, quanto si alza a metà strada]. La meta è quella di operatore.js, o una funzione che la dà istante per istante
  mano(H, s, K, t) { let i = 0; while (i < K.length - 1 && t >= K[i + 1][0]) i++; const val = (k) => typeof k === 'function' ? k() : k || this.tools.hang(s), a = K[i], n = K[i + 1]; if (!n || n[1] === a[1]) { H[s] = { a: val(a[1]), b: null, k: 0 }; return; } H[s] = { a: val(a[1]), b: val(n[1]), k: mj((t - a[0]) / Math.max(0.01, n[0] - a[0])), su: n[2] || 0 }; }
  shoulder(q, s) { const O = this.oper, u = O.H0[s + ' UpperArm'].clone().sub(O.H0.Spine2); return u.applyMatrix4(O.chest(q, _m)); }
  // giro della mano attorno a un manico: quello col polso più vicino alla spalla, nella postura q
  roll(s, T, h, q) { const S = this.shoulder(q, s); let b = 1e9, ro = 0; for (let a = 0; a < 360; a += 10) { const d = this.oper.grip(s === 'R' ? 'R2' : 'L', T, h, a, {}).W.distanceTo(S); if (d < b) { b = d; ro = a; } } return ro; }
  mixP(a, b, k, out = this.tools.pose) { const y = a[YAW] + wrapD(b[YAW] - a[YAW]) * k; for (let i = 0; i < 16; i++) out[i] = mix(a[i], b[i], k); out[YAW] = y; return out; }
  // chinato con le mani in W e i piedi dove serve (postura.js)
  over(W, yaw, q, o = {}) { const c = chino(this.oper, { W, yaw, base: FERMO, ...o }); q.set(c.q); return c; }

  // ---------------------------------------------------------------- a ogni immagine
  tick(dt, J, M, H) {
    const S = this.s, T = this.tools; if (!S) return 1; S.t += dt; J.sega = J.Mr; J.hand = null; T.appesa(); H.L = H.R = null; this.muovi(dt); J.evita = LARGO_BR.includes(S.ph) && this.w ? this.w.ob : null; this[S.ph](dt, J, H, S.t);
    // le mani che la fase non usa pendono, attaccate al corpo dov'è adesso
    if (this.s) for (const s of 'LR') if (!H[s]) this.to(H, s, T.hang(s)); return 1;
  }
  lookAt(p, dt, k = 6) { this.look.lerp(p, this.s.t < 0.02 && !this.look.lengthSq() ? 1 : 1 - Math.exp(-dt * k)); }
  ahead(dt, p) { const P = this.tools.pose, d = Math.hypot(p.x - P[PX], p.z - P[PZ]), c = this.cam, y = c && !c.fine ? c.Y[Math.min(c.n - 1, Math.round((c.t + 0.45) * 60))] : P[YAW], f = fw(y); this.lookAt(d > 2.4 ? new V(P[PX] + f.x * 3.4, 0.35, P[PZ] + f.z * 3.4) : p, dt, 4.5); }

  // ---------------------------------------------------------------- la fascia attorno al fusto
  // dove si mette per legarla: davanti al fusto, abbastanza vicino da abbracciarlo. Al piede di una pianta impigliata si china
  postoLega() {
    const w = this.w, y = Math.min(w.h, 1.4), S1 = w.S1, f = fw(S1.yaw), C = w.pt(y); if (y < 1) { // al piede: accovacciato, con la testa fuori dal fusto che gli pende accanto
      const W = new V(C.x, Math.max(0.28, y), C.z).addScaledVector(f, -w.r - 0.03), o = chino(this.oper, { W: W.clone().addScaledVector(f, -0.1), yaw: S1.yaw, semi: 0.16, base: FERMO }), A = w.asse && w.asse(0.95) || C; o.q = arriva(this.oper, { W, F: o.F, yaw: S1.yaw, base: FERMO, semi: 0.16, evita: [A.x, A.z, w.rA(0.95)] }); return o; }
    const R = w.rA(0.3) * 1.25 + 0.16, P0 = w.pt(0.2), fa = (d) => { const o = diritto(P0.x - f.x * d, P0.z - f.z * d, S1.yaw, FERMO, 0.14, 0.05); o.q = Float64Array.from(o.su); o.q[LEAN] = 15; o.q[PH] = 0.885; o.q[EL] = o.q[ER] = 50; return o; };
    // abbracciando il fusto si sporge di altri 5 gradi: il casco (14 cm di raggio) non deve entrarci
    let d = R + 0.085, o = fa(d); for (let i = 0; i < 3; i++) { const q = Float64Array.from(o.q); q[LEAN] = 20; const T = busto(this.oper, q).tes, C = w.pt(T.y), m = w.rA(T.y) + 0.175 - Math.hypot(T.x - C.x, T.z - C.z); if (m <= 0) break; d += m + 0.003; o = fa(d); } return o;
  }
  vaPianta(dt) { this.lookAt(this.w.pt(Math.min(1.35, this.w.h)), dt); this.sta(); if (this.cam.manca < PRIMA) this.next('lega'); }
  // Le due mani passano attorno al fusto, la cinghia cambia mano dietro, tornano davanti tirandola e agganciano i due capi dalla parte dove andrà la fune
  lega(dt, J, H, t) {
    const w = this.w, S = this.s, basso = w.h < 1, y = basso ? Math.max(0.28, w.pt(w.h).y) : Math.min(w.h, 1.4), C = w.pt(basso ? w.h : y), P = this.tools.pose, G = this.q.lega, yw = G.su[YAW], f = fw(yw), l = lf(yw), R = w.rA(y) + 0.045;
    if (!S.am) { S.am = 60; for (let a = 60; a <= 172; a += 4) { const p = new V(C.x, y, C.z).addScaledVector(f, -R * Math.cos(a * RD)).addScaledVector(l, R * Math.sin(a * RD)); if (p.distanceTo(this.shoulder(G.q, 'L')) > 0.55) break; S.am = a; } const D = w.dirL(); S.gira = clamp(wrapD(yawOf(D.x, D.z) - yawOf(-f.x, -f.z)), -95, 95); }
    const am = S.am, T = [0.5, 1.15, 1.4, 2.15, 2.65, 3.0], a = t < T[0] ? 24 : t < T[1] ? mix(24, am, mj((t - T[0]) / (T[1] - T[0]))) : t < T[2] ? am : mix(am, 26, mj((t - T[2]) / (T[3] - T[2]))), giro = S.gira * mj((t - T[3]) / (T[4] - T[3]));
    this.corpo([[0, null], [T[0] + 0.1, G.q], [T[4], G.q], [T[5] + 0.3, null]], t); { const e = clamp((a - 30) / 90, 0, 1); P[LEAN] += (basso ? 2 : 5) * e; P[TWIST] += 3 * Math.sin(Math.PI * clamp((t - T[1] + 0.2) / 0.7, 0, 1)) - giro * 0.16; P[SIDE] += giro * 0.05; }
    this.lookAt(new V(C.x, y, C.z).addScaledVector(l, 0.1 * Math.sin(t * 1.7)), dt); const dirA = (g, b) => new V().addScaledVector(f, -Math.cos(b * RD)).addScaledVector(l, g * Math.sin(b * RD)), chiusa = t > T[3];
    // la fascia: si vede da dove le mani si sono incontrate dietro; poi gira col gancio verso la fune
    const nodo = dirA(1, giro); this.band = { y, k: t < T[1] + 0.05 ? 0 : clamp((180 - a) / (180 - 42), 0.04, 1), f: nodo }; if (t > T[3]) this.band.k = 1;
    for (const s of 'LR') { const g = s === 'L' ? 1 : -1, b = t < T[3] ? a : Math.max(9, 26 - 17 * (t - T[3]) / 0.3), rr = R + 0.02 + (chiusa ? 0.045 : 0.03 * Math.sin(Math.PI * clamp((t - T[0]) / (T[1] - T[0]), 0, 1))), W = new V(C.x, y + (chiusa ? 0.014 * g * Math.sin(t * 11) : 0.018 * g), C.z).addScaledVector(dirA(1, (chiusa ? giro : 0) + g * b), rr); this.mano(H, s, t < 0.5 ? [[0, this.was(s)], [0.5, { W }]] : t < T[4] ? [[0, { W }]] : [[T[4], { W }], [T[4] + 0.45, null]], t); }
    if (t > T[5]) { this.band.k = 1; this.band.f = null; if (w.h > 1.7) this.cut(() => this.cutAlza()); else this.cut(() => this.cutPorta()); }
  }
  // ---- la fascia più in alto di dove arrivano le mani: la spinge su con la pertica, venendo avanti man mano che si alza
  cutAlza() {
    this.next('alza'); const g = this.s, P = this.tools.pose, h = this.w.h; g.y0 = 1.72; this.poleAt(h, P); g.ro1 = this.poleRoll(P); const q1 = Float64Array.from(P); this.poleAt(g.y0, P); g.ro0 = this.poleRoll(P); this.cam = this.fermi = null; this.oper.place(P); this.tools.hands = null; g.snap = {}; this.band = { y: g.y0, k: 1 };
    const l = Math.hypot(q1[PX] - P[PX], q1[PZ] - P[PZ]), T = Math.max(1.5, (h - g.y0) / 0.95); g.T = T; if (l > 0.12) { const v = Math.max(0.3, 1.25 * l / T); this.cam = new Cammino({ oper: this.oper, da: { x: P[PX], z: P[PZ], yaw: P[YAW] }, a: { x: q1[PX], z: q1[PZ], yaw: q1[YAW] }, ob: [], passo: { v, acc: 0.9, dec: 0.8, lato: 1 }, dritto: true }); this.cam.q0 = Float64Array.from(P); this.cam.alza = 0; }
  }
  // pertica con la punta contro il fusto alla quota y: quota della mano dietro, punto in cui la tiene, inclinazione
  poleAt(y, P) {
    const w = this.w, sm = (a, b) => ease((y - a) / (b - a)), yR = 1.0 + 0.3 * sm(3.6, 5), g = 0.75 - 0.5 * sm(3.7, 5), a = Math.asin(clamp((y - yR) / (PALO.L - g), 0.05, 0.965)), o = fw(w.S1.yaw), tip = w.pt(y).addScaledVector(o, -(w.rA(y) + 0.03)), u = o.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a));
    const but = tip.clone().addScaledVector(u, -PALO.L); this.pg = g; alongM(but, u, UP, this.tools.pole.matrix); const h = but.clone().addScaledVector(u, g), l = lf(w.S1.yaw); P.set(FERMO); P[YAW] = w.S1.yaw - 14; P[TWIST] = -8; P[LEAN] = 9 - 8 * sm(2.5, 5); P[LF] = 0.24; P[RF] = -0.24; P[PX] = h.x - o.x * 0.04 + l.x * 0.14; P[PZ] = h.z - o.z * 0.04 + l.z * 0.14; return a;
  }
  poleRoll(P) { const T = this.tools.pole.matrix; return [this.roll('L', T, this.pg + 0.56, P), this.roll('R', T, this.pg, P)]; }
  alza(dt, J, H, t) {
    const w = this.w, S = this.s, c = this.cam, P = this.tools.pose, k = c ? clamp(c.s / c.len, 0, 1) : mj((t - 0.2) / S.T), y = mix(S.y0, w.h, k) + 0.012 * Math.sin(t * 7) * (1 - k), fine = c ? c.fine : t > S.T + 0.2; this.poleAt(y, P); if (c) { P[PX] = c.x; P[PZ] = c.z; P[PH] = Math.min(P[PH], c.passi.h); } this.tools.pole.visible = true; this.tools.pole.matrixWorldNeedsUpdate = true; this.band = { y: Math.min(y, w.h), k: 1 }; const p = w.pt(y); this.look.copy(p);
    const T = this.tools.pole.matrix; for (const [s, h, i] of [['L', this.pg + 0.56, 0], ['R', this.pg, 1]]) H[s] = { a: { T, h, ro: S.ro0[i] + wrapD(S.ro1[i] - S.ro0[i]) * k }, b: null, k: 0 }; if (fine) { S.fine = (S.fine || 0) + dt; if (S.fine > 0.45) this.cut(() => this.cutPorta()); }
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
    const w = this.w, P = this.tools.pose, S1 = w.S1, o = fw(S1.yaw); this.layPole(); this.band = { y: w.h, k: 1 }; this.up = true; if (w.B && !this.bOk) this.q.agg = this.postoAncora('B'); this.q.monta = w.tf ? this.postoMontaTF() : this.postoAncora('C'); const a = w.B && !this.bOk ? this.q.agg : this.q.monta;
    P.set(PORTO); P[PX] = S1.x - o.x * 0.45; P[PZ] = S1.z - o.z * 0.45; P[YAW] = yawOf(a.su[PX] - P[PX], a.su[PZ] - P[PZ]); this.cam = this.fermi = null; this.oper.place(P); this.tools.hands = null; if (w.tf) this.posaTF(); else this.g.win.visible = true; this.tools.out = { pose: P };
    // la fune: dal gancio scende a terra lungo il fusto, arriva ai suoi piedi e sale nella mano
    const hk = w.hook(w.h), y = P[YAW], f = fw(y), l = lf(y), m = new V(P[PX], 0, P[PZ]).addScaledVector(l, 0.38).addScaledVector(f, 0.1).setY(0.72), g = new V(hk.x, 0, hk.z).lerp(new V(m.x, 0, m.z), 0.35).setY(0.01), G2 = m.clone().addScaledVector(f, -0.4).setY(0.01); this.cA.posa(hk.y > 0.5 ? [hk, new V(mix(hk.x, g.x, 0.4), hk.y * 0.45, mix(hk.z, g.z, 0.4)), g, G2, m] : [hk, g, G2, m]); this.cA.tiene('pianta', 0, hk); this.cA.tiene('mano', -1, m); this.cB.n = this.cC.n = 0;
    { const O2 = w.ob.map((o) => [o[0], o[1], o[2] * 1.04, o[3] || 9]), L = [l.x * 0.1, l.z * 0.1], K = [1, -1].map((g) => [P[PX] + L[0] * g, 0.9, P[PZ] + L[1] * g, P[PX] + L[0] * g, 0.05, P[PZ] + L[1] * g, 0.09, 0.06]); for (let i = 0; i < 75; i++) this.cA.passi(1 / 60, K, O2, 6); }
    this.vai(a, CARICO); this.next(w.B && !this.bOk ? 'portaB' : 'porta'); this.s.snap = {}; this.look.copy(w.B ? w.Bp : w.Cp).setY(1);
  }
  // maniglia nella destra, braccio disteso che dondola col passo; fune nella sinistra, tenuta in fuori
  carry() {
    if (this.w.tf) return this.carryTF(); const O = this.oper, P = this.tools.pose, y = P[YAW], f = fw(y), l = lf(y), an = this.an(), os = this.dondolo(an, 'R', 1.25), SR = this.tools.punto('R UpperArm'), SL = this.tools.punto('L UpperArm');
    const WR = SR.clone().addScaledVector(l, -0.135).addScaledVector(f, 0.01 + 0.5 * os).add(new V(0, -0.54 + 0.14 * os * os, 0)), T = alongM(new V(), new V(f.x, 0.03 - 0.55 * os, f.z), UP, new M4()), ro = this.tools.above(), g = O.grip('R2', T, 0, ro, {}); setPos(T, WR.clone().sub(g.W));
    const ol = this.dondolo(an, 'L', 0.5), WL = SL.clone().addScaledVector(l, 0.17).addScaledVector(f, 0.15 + 0.4 * ol).add(new V(0, -0.43, 0)), u = this.versoFune(f), TL = alongM(new V(), u, f, new M4()); if (this.roS == null) this.roS = this.roll('L', setPos(TL.clone(), WL), 0, P); const gl = O.grip('L', TL, 0, this.roS, {}); setPos(TL, WL.clone().sub(gl.W));
    const m = this.winAt(T, new M4()); return { R: { T, h: 0, ro, mine: true }, L: { T: TL, h: 0, ro: this.roS }, m };
  }
  // come si muove il corpo adesso (andatura.js), e quanto un braccio oscilla rispetto a quando pende fermo
  an() { const J = this.tools.job, p = J && J.passi; return p && p.an || null; }
  dondolo(an, s, k) { const v = an ? an[s].u[2] + 0.15 : 0; this.os = this.os || { L: 0, R: 0 }; return this.os[s] += (k * (an ? an.k * v : 0) - this.os[s]) * 0.35; }
  // verso della fune nel pugno: quasi dritta in su, come arriva da terra
  versoFune(f) { return new V(0, 1, 0).addScaledVector(f, 0.28).normalize(); }
  // punto stretto dalla mano s, dove è davvero dopo che il corpo è al suo posto
  palm(s, out = new V()) { const O = this.oper, r = O.rest[s === 'R' ? 'R2' : 'L'], q = O.wq[s].clone().multiply(new Q().copy(r.Rh).invert()); return out.copy(r.centro).sub(r.W).applyQuaternion(q).add(O.wrist[s]); }
  winAt(T, out) { const [x, y, z] = this.man; return out.copy(T).multiply(_m.makeTranslation(-x, -y, -z)); }
  setWin(m) { const g = this.win; g.matrix.copy(m); g.matrixWorldNeedsUpdate = true; g.visible = true; }
  carried(dt, H) { const c = this.carry(); this.to(H, 'R', c.R, 0.3); this.to(H, 'L', c.L, 0.3); this.setWin(c.m); if (this.w.tf) this.matassaIn(c.L.T); this.held = { p: new V().setFromMatrixPosition(c.R.T), w: 1 }; return c; }
  portaB(dt, J, H) { const w = this.w; this.ahead(dt, w.Bp); this.sta(PORTA, PORTO); this.carried(dt, H); if (this.cam.manca < PRIMA) this.next('aggancia'); }
  porta(dt, J, H) { const w = this.w; this.ahead(dt, w.Cp); this.sta(PORTA, PORTO); this.carried(dt, H); if (this.cam.manca < PRIMA) this.next('monta'); }

  // ---------------------------------------------------------------- a un ancoraggio: posa il verricello, mette la cinghia, aggancia
  // k: 'B' carrucola, 'C' verricello. Dove stanno i piedi, e le posture per posare (giu), infilare la cinghia sul ceppo (ceppo) e agganciare (lavora)
  postoAncora(k) {
    const w = this.w, O = this.oper, A = w[k], alto = A.h > 1, C = new V(A.x, 0, A.z), B = k === 'B'; let W, yaw, giuW, Mg;
    if (B) { const t = w.Bn.clone().negate(); W = new V(w.Bp.x, Math.max(0.24, w.Bp.y + 0.06), w.Bp.z); yaw = yawOf(-t.x, -t.z); const l = lf(yaw), f = fw(yaw), P = W.clone().setY(0).addScaledVector(l, -0.44).addScaledVector(f, -0.1); Mg = alongM(new V(P.x, VERR.y, P.z), f, UP, new M4()); }
    else { W = w.Cp.clone().addScaledVector(w.Cf, -0.3).setY(0.25); yaw = yawOf(-w.Cs.x, -w.Cs.z); Mg = this.ground(); }
    giuW = new V(...VERR.maniglia).applyMatrix4(Mg); giuW.y += 0.05; const f = fw(yaw), l = lf(yaw), base = chino(O, { W: B ? W.clone().addScaledVector(f, alto ? -0.08 : 0.06) : W.clone().addScaledVector(w.Cs, 0.05), yaw, a: 0.17, s: B ? 0.06 : 0, base: FERMO, av: 4 }), F = base.F, evita = alto ? [A.x, A.z, A.r] : null, at = (p, o = {}) => arriva(O, { W: p, F, yaw, base: FERMO, evita, ...o }),  lat = (p) => (p.x - base.su[PX]) * l.x + (p.z - base.su[PZ]) * l.z;
    const ys = alto ? (B ? 0.5 : 0.24) : Math.min(0.2, A.h - 0.08), cima = new V(A.x, alto ? ys : A.h + 0.1, A.z), versoA = C.clone().sub(new V(base.su[PX], 0, base.su[PZ])).normalize(), vicino = cima.clone().addScaledVector(versoA, alto ? -A.r - 0.02 : -Math.min(0.06, A.r * 0.4)), storto = (p) => clamp(lat(p) * 62, -34, 34);
    if (B && w.tf) { Mg = alongM(new V(base.su[PX], 0.02, base.su[PZ]).addScaledVector(l, -0.42).addScaledVector(f, -0.16), f, UP, new M4()); giuW = new V(...this.man).applyMatrix4(Mg); const mt = this.postoMatassa(base.su, yaw); return { q: at(W, { torci: storto(W) }), F, su: base.su, giu: at(giuW.clone().lerp(mt.presa, 0.5).addScaledVector(f, 0.05)), ceppo: at(vicino, { torci: storto(vicino), lato: clamp(-lat(vicino) * 14, -9, 9), semi: 0.1 }), W, cima, ys, alto, A, yaw, Mg, B, mt }; }
    const giu = at(giuW.clone().addScaledVector(l, B ? 0.17 : 0), { torci: storto(giuW) * 0.55, lato: B ? 5 : 0 }), ceppo = at(vicino, { torci: storto(vicino), lato: clamp(-lat(vicino) * 14, -9, 9), semi: 0.1 }), lavora = at(W, { torci: storto(W) });
    return { q: lavora, F, su: base.su, giu, ceppo, W, cima, ys, alto, A, yaw, Mg, B };
  }
  // tempi (s) dall'inizio del gesto: giù, mano via dalla maniglia, cinghia sul ceppo, stretta, agganciata, di nuovo la maniglia, su
  ancora(dt, H, t, G, riprende, extra = 0) {
    const S = this.s, O = this.oper, P = this.tools.pose, f = fw(G.yaw), l = lf(G.yaw), T = [GIU, GIU + 0.25, GIU + 0.85, GIU + 1.5, GIU + 2.35 + extra], fine = T[4] + (riprende ? 0.5 : 0); S.D = fine + SU;
    this.corpo([[0, null], [T[0], G.giu], [T[1], G.giu], [T[2], G.ceppo], [T[3], G.q], [T[4], G.q], ...(riprende ? [[fine, G.giu]] : []), [S.D, null]], t, PORTA, riprende ? PORTO : FERMO);
    // le mani lavorano in piccolo: le spalle e il busto le accompagnano
    { const e = mj((t - T[1]) / 0.4) * (1 - mj((t - T[4]) / 0.4)); P[TWIST] += 2.2 * e * Math.sin(t * 3.1); P[LEAN] += 1.4 * e * Math.sin(t * 2.3 + 1); P[SIDE] += 1.2 * e * Math.sin(t * 1.9); }
    // il verricello scende con la mano; alla fine, se serve ancora, lo riprende
    const c = this.carry(), giu = mj((t - 0.3) / (T[0] - 0.3)), ria = riprende ? mj((t - fine) / (SU * 0.8)) : 0, aria = riprende && t > fine ? ria : 1 - giu; this.setWin(lerpM(G.Mg, c.m, aria, new M4())); if (!S.Tg) { const e = new V(...this.man).applyMatrix4(G.Mg); S.Tg = alongM(e, new V().setFromMatrixColumn(G.Mg, 0), UP, new M4()); S.ro = this.roll('R', S.Tg, 0, G.giu); }
    if (G.mt) this.posaMatassa(c.L.T, G.mt, t < fine ? mj((t - 0.4) / (T[0] - 0.4)) : 1 - mj((t - fine - 0.05) / (SU * 0.75)));
    const Tm = lerpM(S.Tg, c.R.T, aria, new M4()), man = { T: Tm, h: 0, ro: S.ro + wrapD(c.R.ro - S.ro) * aria }; this.held = { p: new V().setFromMatrixPosition(Tm), w: t < T[1] * 0.96 || riprende && t > fine - 0.03 ? 1 : 0 };
    // la cinghia: ad anello calata sul ceppo, o passata attorno al fusto; poi tirata verso di lui e agganciata
    const w = this.w, an = G.B ? 'anB' : 'anC', A = G.A, cala = mj((t - T[2] + 0.12) / 0.4), tira = mj((t - T[2] - 0.2) / (T[3] - T[2] - 0.2)), aggancio = G.B ? w.Bp.clone().addScaledVector(w.Bn, 0.105) : new V(-0.316, -0.03, -0.066).applyMatrix4(this.ground()), mezzo = G.cima.clone().lerp(aggancio, tira); if (t > T[1] + 0.15) this[an] = { y: mix(G.cima.y - 0.03, G.ys, cala), e: mezzo, k: G.alto ? clamp(0.25 + 0.75 * mj((t - T[1] - 0.15) / 0.7), 0, 1) : 1, largo: 1 - tira }; if (t > T[3]) this[an] = { y: G.ys, e: aggancio, k: 1, largo: 0 };
    const k1 = G.B ? 'kb' : 'kc'; this[k1] = Math.max(this[k1] || 0, clamp((t - T[1] - 0.15) / 0.4, 0, 1)); const semi = G.alto ? A.r + 0.05 : Math.min(0.2, A.r + 0.045), va = (p, g, d = semi) => ({ W: p.clone().addScaledVector(l, g * d).add(new V(0, 0.035, 0)) }), lavoro = (g) => () => ({ W: G.W.clone().addScaledVector(l, g * (0.075 + 0.02 * Math.sin(t * 5.2 + g))).addScaledVector(f, 0.02 * g * Math.sin(t * 6.1)).add(new V(0, 0.045 + 0.018 * Math.sin(t * 7.3 + 2 * g), 0)) }), nA = new V(aggancio.x - A.x, 0, aggancio.z - A.z).normalize(),
      // dal ceppo la cinghia scende da sola: le mani restano sopra finché non sono oltre il bordo, poi vanno giù a prenderla davanti
      mezza = (g) => () => { const y = this[an] ? this[an].y : mezzo.y, o = va(mezzo.clone().setY(y), g, mix(semi, 0.07, tira)); if (!G.alto) { const q = (o.W.x - A.x) * nA.x + (o.W.z - A.z) * nA.z; o.W.y = mix(Math.max(o.W.y, A.h + 0.1), o.W.y, mj((q - A.r * 0.55) / (A.r * 0.45 + 0.1))); } return o; };
    this.mano(H, 'R', [[0, this.was('R')], [0.12, () => man], [T[1] * 0.96, () => man], [T[2], va(G.cima, -1), 0.05], [T[2] + 0.05, mezza(-1)], [T[3], mezza(-1)], [T[3] + 0.15, lavoro(-1)], [T[4] - 0.1, lavoro(-1)], ...(riprende ? [[fine - 0.03, () => man, 0.03], [99, () => man]] : [[T[4] + 0.5, null]])], t);
    const pm = G.mt && { W: G.mt.presa.clone() }; this.mano(H, 'L', [[0, this.was('L')], [0.25, () => this.carry().L], ...(pm ? [[0.45, () => this.carry().L], [T[0] - 0.05, pm]] : [[T[0] * 0.6, () => this.carry().L]]), [T[2], va(G.cima, 1), 0.05], [T[2] + 0.05, mezza(1)], [T[3], mezza(1)], [T[3] + 0.15, lavoro(1)], [T[4] - 0.1, lavoro(1)], ...(pm ? [[fine - 0.02, pm], [fine + 0.05, pm], [fine + 0.05 + SU * 0.75, () => this.carry().L]] : [[T[4] + 0.5, () => this.carry().L]])], t); S.T = T; S.fine = fine; return t;
  }
  aggancia(dt, J, H, t) {
    const w = this.w, S = this.s, G = this.q.agg; this.lookAt(t < 1 ? new V().setFromMatrixPosition(G.Mg) : w.Bp, dt); this.ancora(dt, H, t, G, true); if (t > S.T[4] - 0.35 && !this.bOk) this.infila();
    if (t > S.fine + SU - RIPARTE) { this.vai(this.q.monta, CARICO); this.next('porta'); }
  }
  // la fune passa nella carrucola: da qui sono due tratti
  infila() { const w = this.w, m = this.capo().clone(), c = this.cA; this.bOk = true; const i = c.vicino(w.Bp, Math.floor(c.n / 2)); c.n = Math.max(4, i + 1); c.lascia('mano'); c.tiene('carrucola', -1, w.Bp); const a = w.Bp, f = m.clone().sub(a); this.cB.posa([a, a.clone().addScaledVector(f, 0.3).setY(0.02), a.clone().addScaledVector(f, 0.7).setY(0.03), m]); this.cB.tiene('carrucola', 0, a); this.cB.tiene('mano', -1, m); }
  // sul posto: tamburo in Cp, la fascia attorno all'ancoraggio
  ground(out = new M4()) { const w = this.w; return alongM(w.Cp, w.Cf, UP, out); }
  monta(dt, J, H, t) {
    const w = this.w; if (w.tf) return this.montaTF(dt, J, H, t); const S = this.s, G = this.q.monta; this.lookAt(t < GIU + 0.3 ? w.Cp : t < GIU + 1.3 ? new V(w.C.x, 0.25, w.C.z) : w.Cp, dt); this.ancora(dt, H, t, G, false, 0.75);
    // gli ultimi istanti: tre giri di fune sul tamburo, poi la tira a mano finché non fa più pancia
    const t4 = S.T[4], g = clamp((t - t4 + 1.15) / 1.05, 0, 1); if (g > 0 && g < 1) { const M = this.ground(), a = 2 * Math.PI * 2.5 * g, D = new V(0.02 + 0.085 * Math.cos(a), 0.075 * Math.sin(a) + 0.03, 0.03).applyMatrix4(M), e = mj(g / 0.16) * mj((1 - g) / 0.16); for (const s of ['R']) { const h = H[s], W = (h.a && h.a.W || D).clone(); H[s] = { a: { W: W.lerp(D, e) }, b: null, k: 0 }; } }
    if (t > t4 - 0.45 && !this.laid) this.lay(); if (t > S.fine + SU - RIPARTE) { this.vai(this.postoTira(), COMODO); this.next('prende'); }
  }
  // montato: la coda resta nella sinistra
  lay() { this.laid = true; this.kc = Math.max(this.kc || 0, 0.01); this.srot = 0; this.w.done('montato'); if (!this.w.tf) this.avviaCoda(); const c = this.w.B ? this.cB : this.cA; if (c.n) { c.lascia('mano'); c.tiene('tamburo', -1, this.w.tf ? this.bocca : this.w.drum()); } }
  avviaCoda(m = this.oper.wrist ? this.palm('L') : null) {
    const w = this.w, G = new V(...VERR.guida).applyMatrix4(this.g.win.matrix), f = w.Cf, s = w.Cs, P = [G]; if (m && m.distanceTo(G) < 2.2) P.push(G.clone().lerp(m, 0.5).add(new V(0, -0.06, 0)), m); const b = (m && m.distanceTo(G) < 2.2 ? m : G.clone().addScaledVector(f, -0.1)).clone(); for (const [a, d, y] of [[0.02, 0.1, 0.4], [-0.1, 0.18, 0.02], [-0.45, 0.1, 0.012], [-0.5, 0.42, 0.014], [-0.1, 0.5, 0.012], [0.05, 0.2, 0.016], [-0.3, -0.02, 0.014], [-0.62, 0.2, 0.014], [-0.3, 0.55, 0.012]]) P.push(new V(b.x + f.x * a + s.x * d, Math.min(y, b.y), b.z + f.z * a + s.z * d)); this.cC.posa(P); this.cC.tiene('anello', 0, G); this.coda = true;
  }

  // ---------------------------------------------------------------- tira
  // in piedi accanto all'ancoraggio, un piede avanti verso la fune
  postoTira() { const w = this.w, E = w.E, o = diritto(E.x, E.z, E.yaw, FERMO, 0.13, 0.13); if (w.tf) o.F = this.piediTF(); return o; }
  prende(dt, J, H) { if (this.w.tf) return this.prendeTF(dt, J, H); this.lookAt(this.w.Cp, dt); this.sta(); const c = this.carry(); this.to(H, 'L', c.L, 0.35); if (this.cam.fine) this.next('tira'); }
  // è già montato: ci va dalla motosega
  vaVerr(dt) { this.ahead(dt, this.w.Cp); if (this.sta()) this.next(this.w.tf || !this.coda || this.cC.n < 8 ? 'tira' : 'raccoglie'); }
  // la coda era rimasta a terra: si china a prenderla con la sinistra, nel punto più vicino
  raccoglie(dt, J, H, t) {
    const S = this.s, C = this.cC, T = [0.9, 1.1, 1.8]; if (!S.G) { const o = this.postoTira(), yw = this.w.E.yaw, f = fw(yw), l = lf(yw), c = new V(o.q[PX], 0, o.q[PZ]).addScaledVector(f, 0.36).addScaledVector(l, 0.14), q = C.p(C.vicino(c, Math.min(C.n - 4, Math.ceil(0.35 / C.passo)), C.n - 3)), d = q.clone().sub(c).setY(0); if (d.length() > 0.3) q.copy(c).addScaledVector(d.normalize(), 0.3); S.W = q.setY(0.06); S.G = arriva(this.oper, { W: S.W.clone().addScaledVector(l, -0.1).setY(0.1), F: o.F, yaw: yw, base: FERMO, lato: 3 }); }
    this.corpo([[0, null], [T[0], S.G], [T[1], S.G], [T[2], null]], t, FERMO, FERMO); this.lookAt(S.W, dt); this.mano(H, 'L', [[0, this.was('L')], [T[0] - 0.05, { W: S.W.clone() }], [T[1], { W: S.W.clone() }], [T[2], () => this.carry().L]], t);
    this.stringe = t > T[0] ? ['L'] : null; if (t > T[2]) this.next('tira');
  }
  // La coda va dall'anello sopra il tamburo alle mani. Finché la fune corre una mano la accompagna indietro, l'altra torna avanti
  tail() { const P = this.tools.pose, f = fw(P[YAW]), l = lf(P[YAW]), at = ([a, y], s = -0.03) => new V(P[PX], y, P[PZ]).addScaledVector(f, a).addScaledVector(l, s), G = new V(...VERR.guida).applyMatrix4(this.g.win.matrix), F = at(DAV), D = at(DIE); return { G, F, D, f, l }; }
  tira(dt, J, H, t) {
    if (this.w.tf) return this.pompa(dt, J, H, t); const w = this.w, P = this.tools.pose, S = this.s; if (!S.q) { S.q = Float64Array.from(FERMO); S.q[PX] = P[PX]; S.q[PZ] = P[PZ]; S.q[YAW] = w.E.yaw; S.q[LEAN] = 7; S.q[PH] = 0.882; S.ro = null; w.done('pronto'); }
    this.mixP(S.q0, S.q, mj(t / 0.6)); const v = Math.max(0, w.v()), T = clamp(w.T() / 9810, 0, 1); this.sway = (this.sway || 0) + ((v ? 1 : 0) - (this.sway || 0)) * Math.min(1, dt * 5);
    // mani: hp quanto è arrivata indietro la mano che tiene (m), hb tempo da quando ha lasciato (-1: tiene)
    const hp = this.hp, hb = this.hb; for (let i = 0; i < 2; i++) { if (hb[i] >= 0) { hb[i] += dt; if (hb[i] >= TORNA) { hb[i] = -1; hp[i] = 0; } } else hp[i] = Math.min(TRATTO * 1.12, hp[i] + v * dt); } for (let i = 0; i < 2; i++) if (hb[i] < 0 && hp[i] >= TRATTO && hb[1 - i] < 0) hb[i] = 0;
    // il busto asseconda le braccia: si gira verso la mano che tira e il peso passa da un piede all'altro; col carico si appoggia all'indietro
    const g0 = hb[0] >= 0 ? -1 : 1, pull = Math.sin(Math.PI * clamp((hb[0] >= 0 ? hb[0] : hb[1]) / TORNA, 0, 1)) * this.sway, f0 = fw(P[YAW]), ri = 0.5 * (hp[0] + hp[1]) / TRATTO * this.sway; P[LEAN] = S.q[LEAN] - 6 * T + 2.2 * pull - 1.5 * ri; P[TWIST] = 7 * pull * g0; P[SIDE] = 1.6 * pull * g0; P[PH] -= 0.01 * pull; P[PX] -= f0.x * (0.03 * T + 0.018 * ri - 0.012 * pull); P[PZ] -= f0.z * (0.03 * T + 0.018 * ri - 0.012 * pull);
    const { G, F, D, l } = this.tail(), u = D.clone().sub(F).normalize(), TT = alongM(F, u, UP, new M4()); if (!S.ro && t > 0.02) S.ro = ['L', 'R'].map((s) => [0, TRATTO].map((h) => this.roll(s, TT, h, P))); const ro = S.ro || [[0, 0], [0, 0]];
    ['L', 'R'].forEach((s, i) => { const g = s === 'L' ? 1 : -1, b = hb[i], k = b >= 0 ? mj(b / TORNA) : 0, h = b >= 0 ? mix(hp[i], 0, k) : hp[i], M = TT; let sp = { T: M, h, ro: ro[i][0] + wrapD(ro[i][1] - ro[i][0]) * clamp(h / TRATTO, 0, 1) }; if (b >= 0) { const e = Math.sin(Math.PI * k), Mb = TT.clone(); Mb.elements[12] += l.x * g * 0.07 * e; Mb.elements[13] += 0.035 * e; Mb.elements[14] += l.z * g * 0.07 * e; sp = { ...sp, T: Mb }; } this.to(H, s, sp, 0.5); });
    this.stringe = ['L', 'R'].filter((s, i) => s === 'L' && t <= 0.55 || hb[i] < 0 && t > 0.55); this.corre = v;
    // guarda la pianta, ogni tanto il tamburo
    const tr = w.top(); this.lookAt(Math.sin(t * 0.9) > 0.86 ? w.Cp : tr, dt, 4);
    if (J.again && J.mode !== 'verricello') this.leave();
  }
  // lascia la coda fermata e torna alla motosega
  leave() { this.w.done('lascia'); const J = this.tools.job; this.stringe = null;
    const q = this.oper.goal(J.Mr || J.M || J.M0, { vert: true }, new Float64Array(16)), r = Math.hypot(q[PX], q[PZ]) || 1, a = [q[PX] / r, q[PZ] / r]; this.vai({ x: q[PX] + a[0] * 0.25, z: q[PZ] + a[1] * 0.25, yaw: q[YAW] }); this.next('torna1'); }
  torna1(dt, J) { this.ahead(dt, new V(0, 0.9, 0)); if (this.sta()) { this.tools.job.again = J.mode !== 'sega'; J.passi = null; this.end(); this.tools.nextOut('torna'); } }
  end() { this.s = null; this.stringe = null; if (this.tools.job) this.tools.job.passi = null; }
  // torna alla motosega con uno stacco: ricompare lì
  away() { const w = this.w; if (this.leaving) return; this.leaving = true; w.done('lascia'); w.fade(() => { this.leaving = false; if (!this.s) return; this.end(); if (this.tools.job) this.tools.back(); w.done('tornato'); }); }
  // la pianta gli viene addosso: molla tutto e scappa di lato, verso w.F
  flee() { this.stringe = null; this.go(this.w.F, 2.3); this.next('fugge'); }
  fugge(dt) { this.lookAt(this.w.top(), dt, 5); if (this.sta(CORRE, FERMO)) this.next('guarda'); }
  // fermo dov'è, guarda la pianta che cade
  guarda(dt) { const S = this.s, c = this.cam; this.stringe = null; if (c && !c.fine) this.sta(); else this.mixP(S.q0, Object.assign(Float64Array.from(FERMO), { [PX]: S.q0[PX], [PZ]: S.q0[PZ], [YAW]: S.q0[YAW] }), ease(S.t / 0.5)); this.lookAt(this.w.top(), dt, 5); }

  // salta avanti: è già tutto montato, o è già tornato alla motosega
  // (premuto mentre posa ancora la motosega: vale appena si incammina)
  skip() { const S = this.s, J = this.tools.job; if (!S && J && J.ph === 'posa') J.salta = true; if (!S || S.cut) return; if (S.ph === 'torna1') return this.cut(() => { this.end(); this.tools.back(); }); this.cut(() => this.now()); }
  // è già al verricello, con la coda in mano
  now() { this.layPole(); this.jump(); const P = this.tools.pose, E = this.postoTira(); P.set(E.q); this.cam = null; this.fermi = { L: { ...E.F.L }, R: { ...E.F.R } }; this.oper.place(P); for (const s of 'LR') Object.assign(this.oper.feet[s], this.fermi[s]); this.tools.hands = null; this.tools.out = { pose: P }; this.next('tira'); this.s.snap = {}; }
  // tutto al suo posto senza passaggi
  jump() {
    this.make(); const w = this.w; this.band = { y: w.h, k: 1 }; this.up = true; this.bOk = true; this.kb = this.kc = 1; this.anB = this.anC = null; const hk = w.hook(w.h), n = w.B ? w.Bp : w.Cp; this.cA.posa([hk, new V(mix(hk.x, n.x, 0.5), Math.max(0.02, 0.4 * hk.y), mix(hk.z, n.z, 0.5)), n]); this.cA.tiene('pianta', 0, hk); this.cA.tiene(w.B ? 'carrucola' : 'mano', -1, n); if (w.B) { this.cB.posa([w.Bp, w.Bp.clone().lerp(w.Cp, 0.5).setY(0.02), w.Cp]); this.cB.tiene('carrucola', 0, w.Bp); this.cB.tiene('mano', -1, w.Cp); } this.cC.n = 0;
    if (w.tf) { this.posaTF(); this.tubo = 'leva'; this.tf.manico.userData.apri(1); this.restoTF(); } else this.setWin(this.ground()); if (!this.laid) { this.laid = true; this.srot = 1; w.done('montato'); if (!w.tf) this.avviaCoda(new V(w.E.x, 0.9, w.E.z).addScaledVector(fw(w.E.yaw), 0.3)); const c = w.B ? this.cB : this.cA; c.lascia('mano'); c.tiene('tamburo', -1, w.tf ? this.bocca : w.drum()); }
  }

  // ---------------------------------------------------------------- fune, fasce, carrucola
  // dopo il corpo: se il braccio non è arrivato fin dove doveva, il verricello e la fune stanno comunque nella mano
  after(cam, dt = 0) {
    const h = this.held; this.held = null; if (!this.w) return; if (h && h.w > 0 && this.oper.wrist) { const d = this.palm('R').sub(h.p).multiplyScalar(h.w); if (d.lengthSq() < 0.25) { const m = this.win.matrix; m.elements[12] += d.x; m.elements[13] += d.y; m.elements[14] += d.z; this.win.matrixWorldNeedsUpdate = true; } } this.draw(cam, dt);
  }
  // quello che la fune incontra: chi la porta, il verricello, fusti e ceppi
  solidi() {
    const K = [], O = this.oper, w = this.w; if (O.on && O.live && O.H.Pelvis) O.capsules((a, b, ra, rb, k) => { if (k !== 'braccio' && k !== 'testa') K.push([a.x, a.y, a.z, b.x, b.y, b.z, ra, rb]); }); if (!w.tf && this.g.win.visible) { const M = this.g.win.matrix, p = (x, y, z) => _s.set(x, y, z).applyMatrix4(M).toArray(); K.push([...p(-0.12, 0.03, -0.19), ...p(0, 0.03, -0.19), 0.09, 0.09]); }
    const mo = this.tools.job && this.tools.job.Mr; if (mo) { const e = mo.elements; K.push([e[12] - 0.3 * e[0], e[13] - 0.3 * e[1] + 0.06, e[14] - 0.3 * e[2], e[12] - 0.05 * e[0], e[13] + 0.06, e[14] - 0.05 * e[2], 0.11, 0.1]); K.push([e[12], e[13], e[14], e[12] + 0.45 * e[0], e[13] + 0.45 * e[1], e[14] + 0.45 * e[2], 0.035, 0.03]); }
    return [K, w.ob.map((o) => [o[0], o[1], o[2] * 1.04, o[3] || 9])];
  }
  draw(cam, dt = 0) {
    const g = this.g, w = this.w; if (!g || !w) return; this.dt = dt; const b = this.band; g.fascia.visible = !!b && b.k > 0; if (b) { const D = w.dirL(), F = b.f || D, r = w.rA(b.y), key = [r.toFixed(3), F.x.toFixed(2), F.z.toFixed(2), b.k.toFixed(2)].join(); if (key !== this.bk) { this.bk = key; sling(g.fascia, { x: 0, z: 0, r: r + 0.004 }, 0, F, F.clone().multiplyScalar(r + 0.1), null, 0.05, b.k); } g.fascia.matrix.copy(w.band(b.y)); g.fascia.matrixWorldNeedsUpdate = true; }
    const hook = b && b.k >= 1 ? w.hook(b.y) : null, on = this.up && hook; g.pul.visible = g.sB.visible = !!w.B && this.kb > 0; g.sC.visible = this.up && this.kc > 0;
    if (w.B && this.kb > 0) { const a = this.anB, e = a ? a.e : w.Bp.clone().addScaledVector(w.Bn, 0.105), y = a ? a.y : w.Bp.y, k = a ? a.k : this.kb, key = [e.x, e.y, e.z, y, k].map((v) => v.toFixed(3)).join(); if (this.sbk !== key) { this.sbk = key; const d = new V(e.x - w.B.x, 0, e.z - w.B.z); if (d.length() < w.B.r + 0.03) d.copy(w.Bn).negate(); d.normalize(); const q = e.clone(); if (Math.hypot(e.x - w.B.x, e.z - w.B.z) < w.B.r + 0.03) q.set(w.B.x + d.x * (w.B.r + 0.03), y, w.B.z + d.z * (w.B.r + 0.03)); sling(g.sB, w.B, y, d, q, null, 0.05, k); alongM(w.Bp, new V().crossVectors(w.Bn, w.Bz), w.Bn, g.pul.matrix); g.pul.matrixWorldNeedsUpdate = true; } g.pul.visible = !a || a.largo < 0.02; }
    if (w.tf) { if (this.up) this.drawTF(cam); } else if (this.up && this.kc > 0) { const a = this.anC, m = this.ground(), e = a && a.largo > 0.01 ? [a.e, a.e] : [-0.105, -0.027].map((z) => new V(-0.316, -0.03, z).applyMatrix4(m)), y = a ? a.y : Math.min(0.2, w.C.h - 0.08), k = a ? a.k : this.kc, key = [e[0].x, e[0].y, e[0].z, y, k].map((v) => v.toFixed(3)).join(); if (this.sck !== key) { this.sck = key; const c = (p) => { const d = new V(p.x - w.C.x, 0, p.z - w.C.z), l = d.length(); if (l >= w.C.r + 0.03) return p; if (l < 0.02) d.copy(w.Cf); d.normalize(); return new V(w.C.x + d.x * (w.C.r + 0.03), y, w.C.z + d.z * (w.C.r + 0.03)); }; sling(g.sC, w.C, y, w.Cf, c(e[1]), c(e[0]), 0.05, k); } }
    g.A.visible = g.B.visible = false; if (!w.tf) g.coda.visible = false; if (!on || !this.cA.n) { g.coda.visible = false; return; } const [K, O] = this.solidi(), A = this.cA, B = this.cB, C = this.cC, mano = this.oper.wrist && this.s && !this.laid ? this.capo() : null; A.tiene('pianta', 0, hook);
    if (this.laid) {
      // Montata: la fune della fisica (fune.js) dice quanta ce n'è e quanto tira. Lenta si muove da sola, a terra e attorno alle cose; tesa è una linea dritta con la sua pancia
      const T = w.T(), D = w.tf ? this.bocca : w.drum(), f = w.corda && w.corda(), m = w.tf ? TF : VE; this.srot = Math.min(1, (this.srot == null ? 1 : this.srot) + dt / 1.5); const tr = [[A, hook, w.B ? w.Bp : D]]; if (w.B) tr.push([B, w.Bp, D]); const S = tr.reduce((s, [, a, c]) => s + a.distanceTo(c), 0), L0 = f && f.L0 > 0 ? f.L0 : S + 0.4, tesa = w.tf ? T > 260 : T > 120;
      for (const [c, a, e] of tr) { if (!c.n) c.posa([a, e]); const d = a.distanceTo(e), lunga = Math.max(d * 1.0005, d + Math.max(0, L0 - S) * d / S); c.lunga = this.srot < 1 ? mix(c.lunga, lunga, 1 - Math.exp(-dt / 0.3)) : lunga; c.tiene(c === A ? 'pianta' : 'carrucola', 0, a); c.tiene(c === A && w.B ? 'carrucola' : 'tamburo', -1, e); if (tesa && this.srot > 0.4) c.tesa(a, e, forma(a, e, T, m), dt); else c.passi(dt, K, O); c.disegna(cam); c.mesh.visible = true; }
      if (this.coda && C.n) {
        const G = new V(...VERR.guida).applyMatrix4(this.g.win.matrix), pr = this.stringe || [], L = this.s && this.s.ph !== 'tira' && ['monta', 'prende'].includes(this.s.ph) ? ['L'] : pr; C.tiene('anello', 0, G); if (this.corre > 0 && dt) C.entra(this.corre * dt); for (const s of 'LR') { const h = C.prese.get(s); if (L.includes(s)) { const p = this.palm(s); if (!h) { const o = C.prese.get(s === 'L' ? 'R' : 'L'), pr2 = Math.round(p.distanceTo(G) * 1.02 / C.passo), davanti = o && p.distanceTo(G) < o.q.distanceTo(G), a = davanti || !o ? 1 : o.i + 1, z = davanti ? Math.max(1, o.i - 1) : Math.min(C.n - 2, a + Math.ceil(1.2 / C.passo)), v = C.vicino(p, a, z); C.tiene(s, clamp(clamp(pr2, v - 2, v + 2), a, z), p); } else C.tiene(s, null, p); } else if (h) C.lascia(s); }
        C.passi(dt, K, O); C.disegna(cam); g.coda.visible = true;
      }
    } else { // srotolata: scende dalla fascia, resta a terra dove è passato, risale alla mano
      const c = w.B && this.bOk ? B : A; if (c !== A) { A.tiene('carrucola', -1, w.Bp); A.passi(dt, K, O); A.disegna(cam); A.mesh.visible = true; c.tiene('carrucola', 0, w.Bp); } if (mano) { c.tiene('mano', null, mano); if (w.tf && this.posata) c.molla('mano', 0.004, 1.2); else c.molla('mano', w.tf ? 0.03 : 0.055); } c.passi(dt, K, O); c.disegna(cam); c.mesh.visible = true;
    }
  }
}
// tratto teso fra a e b col tiro T: la pancia del suo peso; dove toccherebbe terra ci si appoggia. Restituisce la quota lungo il tratto (u da 0 a 1)
function forma(a, b, T, d) {
  if (d && d.terra) { const D = Math.hypot(a.x - b.x, a.z - b.z), x1 = Math.sqrt(2 * T * Math.max(a.y, 0.02) / d.w), x2 = Math.sqrt(2 * T * Math.max(b.y, 0.02) / d.w); if (x1 + x2 < D) return (u) => { const x = u * D; return 0.011 + (x < x1 ? a.y * (1 - x / x1) ** 2 : D - x < x2 ? b.y * (1 - (D - x) / x2) ** 2 : 0); }; }
  const f = Math.min(6, pancia(a.distanceTo(b), T, d)); return (u) => Math.max(0.012, a.y + (b.y - a.y) * u - 4 * f * u * (1 - u));
}
// Fascia attorno a un tronco A alla quota y, larga 2 h, coi due capi in e1 ed e2 (o tutti e due in e1). k: quanta se ne vede, da dietro in avanti
function sling(m, A, y, f, e1, e2, h, k) {
  const P = [], I = [], a0 = Math.atan2(f.z, f.x), n = 30, r = A.h > 1 ? A.r * 1.05 + 0.012 : A.r + 0.006, d = Math.hypot(e1.x - A.x, e1.z - A.z), q = Math.acos(clamp(r / Math.max(d, r * 1.02), 0, 1)) || 0.5, g = Math.PI - (Math.PI - q) * k, U = [], put = (x, yy, z, w) => { const i = P.length - 6, l = i < 0 ? 0 : U[U.length - 1] + Math.hypot(x - P[i], z - P[i + 2], yy - 0.5 * (P[i + 1] + P[i + 4])) / 0.05; U.push(0, l, 1, l); P.push(x, yy - w, z, x, yy + w, z); }; e2 = e2 || e1;
  if (k >= 1) put(e1.x, e1.y, e1.z, h * 0.35); for (let i = 0; i <= n; i++) { const a = a0 + g + (2 * Math.PI - 2 * g) * i / n; put(A.x + r * Math.cos(a), y, A.z + r * Math.sin(a), h * 0.5); } if (k >= 1) put(e2.x, e2.y, e2.z, h * 0.35);
  for (let i = 1; i < P.length / 6; i++) { const c = 2 * i; I.push(c - 2, c - 1, c, c, c - 1, c + 1); } const G = m.geometry; G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals();
}
Object.assign(Tiro.prototype, metodi, { sling: (...a) => sling(...a) });
