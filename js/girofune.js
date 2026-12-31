// Fusto troppo pesante per il giratronchi: lo si gira con la fune. Avvolta tre o quattro volte attorno al fusto e legata, tirandola il fusto rotola verso l'ancoraggio; col paranco a 5-10 m
// fa da carrucola mobile: mezza corsa e forza doppia (Regione Piemonte, Tecniche fondamentali per l'operatore boschivo, 10.3). Fin dove basta si usa il verricello a motore da 1.000 kg, oltre
// il tirfor da 3.200. Chi li porta, li monta e li usa è lo stesso di quando si abbatte (tiro.js, pompa.js, fune.js, tirfor.js); qui c'è dove metterli e come la fune fa girare il fusto.
import * as THREE from 'three';
import { VERR, UP } from './attrezzi.js';
import { Fune, VE, TF, tiene } from './fune.js';
import { Tirfor, LV } from './tirfor.js';
import { TU, FERRO } from './tirfor3d.js';

const V = THREE.Vector3, M4 = THREE.Matrix4, RD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), yawOf = (x, z) => Math.atan2(x, z) / RD, PX = 0;
const STA = [0, 0, 0.886, 0, 9, 0, 0, 0, 18, 18, 0, 0, 0.12, 0.05, -0.12, -0.05]; // in piedi, fermo
const GIRI = 3.6; // quante volte la fune è avvolta

export class GiroFune {
  // x: { oper, tools, scene, alberi(): [{ x, z, r, d, h, su, u }] nel mondo, cy(): quota dell'asse, R, rotola(d), quota(y), fade(f), presa(k), motore(gas, carico) }. Il fusto è lungo z, il tiro a z = 0
  constructor(x) { this.x = x; this.t = x.tools.tiro; this.ph = null; this.look = new V(); }
  // forza sulla fune (N) che ci vuole nel momento peggiore
  static serve(N, R) { let m = 0; for (let f = 0; f <= N.serve[0]; f += 0.05) m = Math.max(m, N.forza(f) * N.braccio() / (R + N.da(1, 'y', f))); return m; }

  // L'ancoraggio migliore dalla parte di chi lavora: un albero o un ceppo a 4-12 m, non troppo di sbieco, che regga
  scegli(F) {
    let b = null, bs = 1e9; for (const a of this.x.alberi()) { const D = -a.x - a.r, sb = Math.abs(Math.atan2(a.z, -a.x)) / RD; if (D < 3.4 || D > 15 || sb > 48 || tiene(a.d) * 0.93 < 1.35 * F) continue; const s = Math.abs(D - 6) / 3 + sb / 14 + (a.su ? 0 : 0.5); if (s < bs) { bs = s; b = a; } } return b;
  }
  // scena per chi lavora (vedi geometry in verricello.js)
  scena(A, tf, Mg) {
    const x = this.x, R = x.R, self = this, C = { x: A.x, z: A.z, r: A.r, h: A.su ? 9 : A.h }, C0 = new V(C.x, 0, C.z), Cf = new V(-C.x, 0, -C.z).normalize(), alto = () => new V(0, x.cy() + R + 0.01, 0), gamba = Math.max(0.42, C.r), Sp = C0.clone().setY(C.h > 1 ? 0.22 : Math.min(0.2, C.h - 0.08)), h0 = alto(), el = Math.atan2(h0.y - Sp.y, Math.hypot(h0.x - Sp.x, h0.z - Sp.z)), xm = TU.P1[0] * Math.cos(el) + LV.R * Math.sin((LV.min + LV.max) / 2 - el) - 0.07;
    const Cp = C0.clone().addScaledVector(Cf, C.r + (tf ? gamba : 0.62)).setY(tf ? TU.y : VERR.y), stare = (s) => tf ? Cp.clone().addScaledVector(Cf, xm).addScaledVector(s, xm < -0.15 ? Math.max(0.5, C.r + 0.26) : 0.5) : Cp.clone().addScaledVector(Cf, -0.95).addScaledVector(s, C.r + 0.36), ob = x.alberi().map((a) => [a.x, a.z, a.r]); ob.push([Mg.elements[12], Mg.elements[14], 0.32]); const free = (X, Z) => ob.reduce((s, [a, b, r]) => Math.min(s, Math.hypot(X - a, Z - b) - r), 9);
    let Cs = null, bs = -9; for (const g of [1, -1]) { const s = new V(Cf.z * g, 0, -Cf.x * g), e = stare(s), k = Math.min(0.5, free(e.x, e.z)) * 4 + 0.4 * Math.sign(s.z); if (k > bs) { bs = k; Cs = s; } } // meglio dalla parte del piede: di là ci sono i rami
    const lato = Cs.x * Cf.z - Cs.z * Cf.x > 0 ? -1 : 1, e = stare(Cs), look = Cp.clone().addScaledVector(Cf, -0.05), E = { x: e.x, z: e.z, yaw: tf ? yawOf(Cf.x, Cf.z) + lato * 50 : yawOf(look.x - e.x, look.z - e.z) }, m = Cp.clone().addScaledVector(Cs, 0.62).addScaledVector(Cf, tf ? 0.42 : -0.16), Em = { x: m.x, z: m.z, yaw: yawOf(-Cs.x, -Cs.z) }, drum = () => new V(Cp.x, Cp.y - 0.034, Cp.z), flat = new M4(), rope = () => self.f;
    return { modo: 'monta', tf, lato, gamba, Sp, corda: rope, verso: () => alto(), r: R, rA: () => R + 0.01, h: h0.y, B: null, C, Bp: null, Bn: null, Bz: null, Cp, Cf, Cs, E, Em, S1: { x: -(R + 0.46), z: 0.06, yaw: 90 }, Bs: null, ob, lod: true, pt: (y) => new V(0, y, 0), dirL: () => Cf.clone().negate(), top: () => new V(0, x.cy() + 0.2, 0), T: () => rope() ? rope().T : 0, v: () => rope() ? rope().v : 0, drum, band: (y) => flat.makeTranslation(0, -20, 0), hook: () => alto(), F: null, fade: (f) => x.fade(f), done: (k) => { if (k === 'montato') self.tesa(); else if (k === 'pronto') self.pronto = true; } };
  }
  // N: Girata; Mg: motosega posata a terra. Falso se non c'è a cosa legarsi
  comincia(N, Mg, qg) {
    const F = GiroFune.serve(N, this.x.R), tf = F > 0.8 * VE.F, A = this.scegli(F); if (!A) return false; this.N = N; this.tf = tf; this.Fs = F; this.Mg = Mg; this.qg = qg; this.pronto = false; this.fine = 0; this.gx = 0;
    const w = this.w = this.scena(A, tf, Mg), o = { h: w.h, C: { p: [w.Cp.x + (tf ? 0.6 * w.Cf.x : 0), -w.Cp.z - (tf ? 0.6 * w.Cf.z : 0), tf ? 0.2 : w.Cp.y], d: A.d, F: tiene(A.d) }, B: null }; this.f = tf ? new Tirfor(o, 0.5) : new Fune(o); this.f.L0 = 0;
    const T = this.x.tools; if (T.job) T.drop(); T.out = null; this.t.clear(); if (!T.hand('verricello', 0, { M: Mg.clone(), inWood: true, win: w, rim: () => ({ W: new V(0, this.x.cy(), 0), D: new V(1, 0, 0) }) })) return false; T.job.Mr = Mg; this.ph = 'monta'; return true;
  }
  P() { return [0, 0, this.x.cy() + this.x.R]; }
  tesa() { if (this.f.L0 > 0) return; this.f.lay(this.P(), 0.12); }
  get tira() { return this.t.ph === 'tira' && this.pronto && (!this.tf || this.t.pronta); }
  salta() { if (this.t.s && !this.tira) this.t.skip(); }
  // basta così: torna alla motosega
  // (stacco, come quando porta il verricello: smonta, riporta tutto e torna dalla motosega)
  basta() { if (this.ph !== 'monta') return; this.ph = 'torna'; this.x.motore(0, 0); this.x.fade(() => { if (this.ph !== 'torna') return; const q = Float64Array.from(STA); q[PX] = this.qg[PX]; q[1] = this.qg[1] - 0.1; q[3] = this.qg[3]; this.x.oper.place(q, { wall: this.x.R + 0.1, lato: 1 }); this.ph = 'finito'; }); }
  chiudi() { if (!this.ph) return; this.x.tools.senza = false; this.x.motore(0, 0); this.t.clear(); if (this.x.tools.job) this.x.tools.drop(); if (this.coil) this.coil.visible = false; this.ph = null; }

  // il terreno scorre: con lui verricello, ancoraggio e chi lavora
  suolo(d) {
    this.gx += d; const w = this.w, t = this.t, T = this.x.tools, O = this.x.oper; for (const p of [w.Cp, w.Sp, t.rc, t.hand, t.look]) if (p) p.x += d; w.C.x += d; for (const p of [w.E, w.Em, w.S1]) p.x += d; for (const q of w.ob) q[0] += d; this.f.C.p[0] += d; for (const q of t.trail || []) q[0] += d; for (const q of t.tl || []) q.x += d; T.pose[PX] += d; if (t.s) { t.s.q0[PX] += d; if (t.s.q) t.s.q[PX] += d; } const J = T.job; if (J && J.piedi) for (const s of 'LR') J.piedi[s].x += d; this.Mg.elements[12] += d; this.qg[PX] += d; t.sck = null;
    O.p[PX] += d; if (O.to) O.to[0] += d; if (O.anc) O.anc.x += d; O.sp = null; for (const f of Object.values(O.feet)) { f.x += d; f.fx += d; if (f.q) f.q.x += d; }
  }
  // dt; M: motosega; dito: angolo della leva del tirfor (null: ferma); gas: tira da solo. Restituisce quello che fa il corpo
  tick(dt, M, dito, gas) {
    const x = this.x, N = this.N, f = this.f, T = x.tools; if (this.ph === 'finito') return this.ult; T.senza = true; let out = T.tick(dt, M); if (!T.job || T.job.ph !== 'tiro') { this.ph = 'finito'; return this.ult; } this.ult = out;
    if (f.L0 > 0 && this.ph === 'monta') {
      // Il fusto è rotolato avanti da solo e la fune è lenta: col tirfor non la si riprende a colpi di leva, si aprono le ganasce e la si tira a mano (30 cm/s: stima)
      const tira = this.tira; if (this.tf && tira) { const S = f.spans(this.P())[0]; if (!f.recupera && f.L0 - S > 0.09 && Math.abs(N.om) < 0.05 && !this.fine) this.lenta = (this.lenta || 0) + dt; else this.lenta = 0; if (this.lenta > 0.5) { f.recupera = true; this.rc = 0; } if (f.recupera && (this.rc += dt) > 0.7) { f.L0 -= 0.3 * dt; f.T = f.tende(f.spans(this.P())); if (f.T > 300) f.recupera = false; } }
      const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, ga = tira && gas && !this.fine && !f.recupera, di = tira && this.tf && !gas && !f.recupera ? dito : null; let dx = 0; for (let i = 0; i < n; i++) { f.step(h, this.P(), ga, false, ...(this.tf ? [di] : [])); if (this.tf) f.T = f.tende(f.spans(this.P())); const [df, d] = N.torce(h, Math.max(0, f.T - (this.tf ? 320 : 40)) * (x.R + N.y)); f.L0 += x.R * df; f.C.p[0] += d; dx += d; } f.C.p[0] -= dx; if (dx) { this.suolo(dx); x.rotola(dx); } x.quota(N.y); N.F = f.T; N.kg = this.tf ? (di != null || ga ? f.sforzo() / 9.81 : 0) : 0;
      if (this.tf) for (const e of f.ev.splice(0)) if (e === 'presa') x.presa(clamp(f.T / TF.F, 0, 1)); x.motore(this.tf ? 0 : ga ? 1 : tira ? 0.25 : 0, clamp(f.T / VE.F, 0, 1));
      if (gas && N.fi >= N.meta() - 0.02 && !this.fine) this.fine = 1; if (this.fine && (this.fine += dt) > 1.7) this.basta();
    }
    this.avvolta(); return out;
  }
  // la fune avvolta sul fusto: parte da sopra, dove va verso il verricello, e finisce dov'è legata; srotolandosi i giri calano
  avvolta() {
    const n = 84, m = 6, w = this.tf ? 0.0082 : 0.0066, on = this.t.up || this.t.band && this.t.band.k > 0.6; if (!this.coil) { const g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; I.push(a, b, a + m, b, b + m, a + m); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * m * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((n + 1) * m * 3), 3)); g.setIndex(I); this.coil = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xd8d4c2, roughness: 0.8 })); this.coil.castShadow = this.coil.receiveShadow = true; this.coil.frustumCulled = false; this.corda = this.coil.material; this.x.scene.add(this.coil); }
    this.coil.visible = !!on; if (!on) return; this.coil.material = this.tf ? FERRO : this.corda; const P = this.coil.geometry.attributes.position, Q = this.coil.geometry.attributes.normal, R = this.x.R + w + 0.006, y = this.x.cy(), tot = GIRI * 2 * Math.PI - this.N.fi;
    for (let i = 0; i <= n; i++) { const a = Math.PI / 2 - tot * i / n, c = Math.cos(a), s = Math.sin(a), z = 0.024 * tot * i / n / 6.283; for (let j = 0; j < m; j++) { const b = 6.283 * j / m, u = Math.cos(b), v = Math.sin(b), k = i * m + j; Q.setXYZ(k, c * u, s * u, v); P.setXYZ(k, c * (R + w * u), y + s * (R + w * u), z + w * v); } } P.needsUpdate = Q.needsUpdate = true;
  }
}
