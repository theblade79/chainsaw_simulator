// Freno della catena. Il paramano davanti al manico è anche la sua leva: spinto verso la punta blocca il tamburo della frizione, tirato
// verso il manico lo libera. Appena oltre il punto morto la molla lo fa scattare da solo, col suo clac.
// I due gesti sono quelli insegnati a chi taglia (Alabama Extension, FOR-2132, figure 6 e 7): per inserirlo la sinistra resta sul manico e il
// polso rotola in avanti finché il dorso della mano spinge il paramano; per toglierlo il pollice resta attorno al manico, le quattro dita
// passano sopra il paramano, lo agganciano e lo tirano indietro.
// Angoli e tempi del paramano sono misurati fotogramma per fotogramma su un video di una Stihl MS 391 (25 al secondo). Fra inserito e libero ci
// sono circa 7 gradi. Spinto, cede piano per meno di 2 gradi, poi in meno di 0,08 s è 4 gradi oltre la posizione inserita, dove torna quando la
// mano lo lascia. Tirato, prima oppone resistenza per 0,2 s e 7 gradi, poi in 0,08 s la mano lo porta contro il manico (26 gradi sul video, qui
// quanto lascia lo spessore del guanto) e, lasciato, torna avanti da solo in un quarto di secondo. Per la piccola e la grande si usano gli
// stessi numeri. Le posizioni della mano sono calcolate per contatto sulle tre scansioni.
import * as THREE from 'three';
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, RD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
// angoli del paramano (gradi, 0 inserito): libero, spinto a fondo in avanti, punto morto andando in avanti
export const LIBERO = 7; const FONDO = -4, MORTO = 5.4;
// Mano a uncino sul paramano inserito (u), libero (l) e tirato contro il manico (t, a tg gradi), nel sistema della motosega: quanto è girata
// rispetto alla presa sul manico (q), dove sta il polso (W), quanto sono a uncino le dita (w). sp: mano che spinge, spostata in avanti e in su
// rispetto al manico (m) e giro attorno al manico (gradi) quando lo ha spinto a fondo; da, db: giro a cui tocca il paramano libero e inserito
const MANO = {
  piccola: { u: { q: [-0.028, 0.03869, 0.1081, 0.99299], W: [-0.1094, 0.20276, -0.139], w: 0.941 }, l: { q: [-0.05602, 0.03306, 0.22304, 0.97264], W: [-0.1183, 0.18966, -0.14263], w: 0.78 }, t: { q: [-0.06092, -0.017, 0.46667, 0.88217], W: [-0.12235, 0.16458, -0.15258], w: 0.456 }, tg: 22, sp: [0.016, 0.004, -105], da: -63, db: -93 },
  media: { u: { q: [-0.01572, 0.06003, 0.09131, 0.99389], W: [-0.13245, 0.21499, -0.13369], w: 1 }, l: { q: [-0.03027, 0.07329, 0.14818, 0.98578], W: [-0.13689, 0.21023, -0.14891], w: 0.93 }, t: { q: [-0.1257, 0.02592, 0.4593, 0.87896], W: [-0.14755, 0.16821, -0.14942], w: 0.435 }, tg: 22, sp: [0.018, 0.004, -110], da: -74, db: -97 },
  grande: { u: { q: [-0.00406, 0.04719, 0.21905, 0.97456], W: [-0.15942, 0.21864, -0.12142], w: 0.845 }, l: { q: [0.02895, 0.02508, 0.17504, 0.98382], W: [-0.1807, 0.2493, -0.12163], w: 0.791 }, t: { q: [0.04413, -0.00275, 0.18005, 0.98266], W: [-0.19975, 0.26868, -0.12409], w: 0.666 }, tg: 15, sp: [0.006, 0.004, -95], da: -30, db: -76 }
};
// curva che passa per i punti senza superarli (Fritsch-Carlson): i gesti rallentano dove la mano si ferma o torna indietro, senza scatti
function curva(T, Y, t) {
  const n = T.length; if (t <= T[0]) return Y[0]; if (t >= T[n - 1]) return Y[n - 1]; let i = 0; while (t > T[i + 1]) i++;
  const h = (k) => T[k + 1] - T[k], d = (k) => (Y[k + 1] - Y[k]) / h(k), m = (k) => { if (k === 0 || k === n - 1) return 0; const a = d(k - 1), b = d(k); if (a * b <= 0) return 0; const w1 = 2 * h(k) + h(k - 1), w2 = h(k) + 2 * h(k - 1); return (w1 + w2) / (w1 / a + w2 / b); };
  const H = h(i), x = (t - T[i]) / H, x2 = x * x, x3 = x2 * x; return (2 * x3 - 3 * x2 + 1) * Y[i] + (x3 - 2 * x2 + x) * H * m(i) + (3 * x2 - 2 * x3) * Y[i + 1] + (x3 - x2) * H * m(i + 1);
}
// tempi (s) dei due gesti. Mettere: il polso rotola, spinge a fondo, torna. Togliere: apre e sale, sopra il paramano, agganciato, comincia a
// tirare, punto morto, contro il manico, lo lascia, torna alla presa
const METTI = { T: [0, 0.34, 0.44, 0.9] }, TOGLI = { T: [0, 0.18, 0.34, 0.46, 0.5, 0.7, 0.78, 0.92, 1.03, 1.34], tira: [0.5, 0.7, 0.78, 0.92, 1.0] };

export class Freno {
  // x: { moto(), id(), oper, suono(k) , tocco() }. g: gradi del paramano, a: gradi dove lo tengono la mano o la sua molla
  constructor(x) { this.x = x; this.on = false; this.g = this.a = LIBERO; this.v = 0; this.molle = false; this.gesto = null; this.t = 0; this.fatto = null; this.K = null; this.mano = (ro) => this.posa(ro); }
  // in che posizione deve stare subito, senza gesto (motosega nuova, scena nuova, accensione saltata)
  poni(on) { this.on = on; this.g = this.a = on ? 0 : LIBERO; this.v = 0; this.gesto = null; this.fatto = null; this.x.moto().leva(this.g); }
  get fa() { return !!this.gesto; }
  // la sinistra lo inserisce o lo toglie; fatto() al clac. Senza operatore si muove solo la leva
  metti(fatto) { if (this.gesto || this.on) return false; return this.via('metti', fatto); }
  togli(fatto) { if (this.gesto || !this.on) return false; return this.via('togli', fatto); }
  via(k, fatto) { this.gesto = k; this.t = 0; this.fatto = fatto || null; this.K = null; this.solo = !(this.x.oper.on && this.x.oper.ready); return true; }
  // contraccolpo: il paramano parte in avanti da solo, per inerzia o contro il polso
  scatta() { this.gesto = null; this.fatto = null; if (!this.on) this.clac(true); }
  clac(on) { this.on = on; this.a = on ? 0 : LIBERO; this.molle = false; this.x.suono(on ? 'metti' : 'togli'); this.x.tocco(on); const f = this.fatto; this.fatto = null; if (f) f(); }

  // pose della mano in numeri: [giro attorno al manico, rotazione residua (3), spostamento (3), uncino, aperta, gomito in fuori]
  chiavi() {
    const o = this.x.oper, r = o.rest.L, B = o.adj.L, d = MANO[this.x.id()], c = new V().copy(r.centro).applyMatrix4(B), a = new V().copy(r.asse).transformDirection(B), Wg = new V().copy(r.W).applyMatrix4(B).sub(c);
    const num = (k) => { const q = new Q(...k.q), ro = 2 * Math.atan2(a.x * q.x + a.y * q.y + a.z * q.z, q.w), e = new Q().setFromAxisAngle(a, -ro).multiply(q); if (e.w < 0) e.set(-e.x, -e.y, -e.z, -e.w); const s = Math.hypot(e.x, e.y, e.z), an = 2 * Math.atan2(s, e.w), f = s > 1e-9 ? an / s : 0, S = new V(...k.W).sub(c).sub(Wg.clone().applyQuaternion(q)); return [ro / RD, e.x * f, e.y * f, e.z * f, S.x, S.y, S.z, k.w, 0, 8]; };
    const u = num(d.u), l = num(d.l), tt = num(d.t), su = (p, ro, dy, w, o_) => { const q = [...p]; q[0] += ro; q[4] -= 0.006; q[5] += dy; q[7] = w; q[8] = o_; return q; }, mezzo = (p, k) => p.map((v, i) => i === 0 ? null : v * k), fra = tt.map((v, i) => mix(v, l[i], 0.4)), giu = [d.sp[2], 0, 0, 0, d.sp[0], d.sp[1], 0, 0, 0.26, 34];
    return { d, u, l, passi: { togli: [null, Object.assign(mezzo(u, 0.45), { 0: 'su', 7: 0.42, 8: 0.25 }), su(u, 20, 0.012, Math.min(1, u[7] + 0.06), 0), u, u, l, tt, tt, su(fra, 14, 0.016, fra[7] * 0.9, 0.12), null], metti: [null, giu, giu, null] } };
  }
  // posa della sinistra adesso; ro: giro che ha nella presa normale. Restituisce null quando sta solo tenendo il manico
  posa(ro) {
    if (!this.gesto || this.solo) return null; const K = this.K || (this.K = this.chiavi()), T = (this.gesto === 'metti' ? METTI : TOGLI).T, P = K.passi[this.gesto], pr = [ro, 0, 0, 0, 0, 0, 0, 0, 0, 0], y = [];
    for (let i = 0; i < 10; i++) y.push(curva(T, P.map((p) => p === null ? pr[i] : p[i] === 'su' ? Math.max(ro, K.u[0]) + 22 : p[i]), this.t));
    this.ro = y[0]; return { ro: y[0], e: [y[1], y[2], y[3]], s: [y[4], y[5], y[6]], w: y[7], o: y[8], el: y[9] };
  }
  // gradi a cui il dorso della mano, girata di ro, tiene il paramano
  spinto(ro) { const d = MANO[this.x.id()]; return ro > d.db ? mix(0, LIBERO, (ro - d.db) / (d.da - d.db)) : mix(FONDO, 0, (ro - d.sp[2]) / (d.db - d.sp[2])); }
  tick(dt) {
    const G = this.gesto; if (G) {
      this.t += dt; const t = this.t, T = (G === 'metti' ? METTI : TOGLI).T;
      if (this.solo) { if (t > 0.08 && (G === 'metti') !== this.on) this.clac(G === 'metti'); if (t > 0.2) this.gesto = null; }
      else if (G === 'metti') {
        // spinto dal dorso della mano: cede piano fino al punto morto, poi scatta in fondo davanti alla mano, che lo tiene lì finché non torna alla presa
        const m = this.ro == null ? LIBERO : this.spinto(this.ro); if (!this.on) { this.a = Math.min(LIBERO, m); if (m < MORTO || t > T[2]) this.clac(true); }
        if (this.on) this.a = t < T[2] ? FONDO : clamp(m, FONDO, 0);
        if (t >= T[3]) this.fine();
      } else {
        // tirato dalle dita: resiste fino al punto morto, poi la mano lo porta di colpo contro il manico; lasciato, torna avanti da solo
        const [a, b, c, d, e] = TOGLI.tira, tg = MANO[this.x.id()].tg, s = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }; if (this.on) { this.a = LIBERO * s((t - a) / (b - a)); if (t >= b) this.clac(false); }
        if (!this.on) { this.molle = t >= e; this.a = t < d ? mix(LIBERO, tg, clamp((t - b) / (c - b), 0, 1)) : t < e ? mix(tg, mix(tg, LIBERO, 0.4), s((t - d) / (e - d))) : LIBERO; }
        if (t >= T[T.length - 1]) this.fine();
      }
    }
    // la leva: molla rigida verso dove la tengono la mano o la molla del freno (arriva in ~30 ms); lasciata dopo la tirata torna in ~0,24 s
    if (this.g !== this.a || this.v) {
      const n = Math.max(1, Math.ceil(dt / 0.002)), h = dt / n, [k, c] = this.molle ? [420, 30] : [9000, 130];
      for (let i = 0; i < n; i++) { this.v += (k * (this.a - this.g) - c * this.v) * h; this.g += this.v * h; if (this.g < FONDO) { this.g = FONDO; this.v *= -0.25; } }
      if (Math.abs(this.a - this.g) < 0.01 && Math.abs(this.v) < 0.5) { this.g = this.a; this.v = 0; } this.x.moto().leva(this.g);
    }
  }
  fine() { this.gesto = null; this.ro = null; this.K = null; this.a = this.on ? 0 : LIBERO; }
}
