// Freno della catena. Il paramano davanti al manico è anche la sua leva: spinto verso la punta blocca il tamburo della frizione, tirato
// verso il manico lo libera. A metà corsa la molla passa il punto morto e lo fa scattare da solo, col suo clac.
// I due gesti sono quelli insegnati a chi taglia (Alabama Extension, FOR-2132, figure 6 e 7): per inserirlo la sinistra resta sul manico e il
// polso rotola in avanti finché il dorso della mano spinge il paramano; per toglierlo il pollice resta attorno al manico, le quattro dita
// passano sopra il paramano, lo agganciano e lo tirano indietro. Corsa: 12,4 gradi, misurati sui disegni del manuale Stihl MS 311/391
// (pag. 20); 9 sulla 881. Le posizioni della mano sono calcolate per contatto sulle tre scansioni; le durate sono stime.
import * as THREE from 'three';
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, RD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// Mano a uncino sul paramano inserito (u) e su quello libero (l), nel sistema della motosega: quanto è girata rispetto alla presa sul manico
// (q), dove sta il polso (W), quanto sono a uncino le dita (w). sp: mano che spinge, spostata in avanti e in su rispetto al manico (m) e giro
// attorno al manico quando il paramano scatta (gradi); da: giro a cui comincia a toccarlo
const MANO = {
  piccola: { u: { q: [-0.028, 0.03869, 0.1081, 0.99299], W: [-0.1094, 0.20276, -0.139], w: 0.941 }, l: { q: [-0.00364, -0.00398, 0.14841, 0.98891], W: [-0.12897, 0.22363, -0.14863], w: 0.744 }, sp: [0.016, 0.004, -92], da: -58 },
  media: { u: { q: [-0.01572, 0.06003, 0.09131, 0.99389], W: [-0.13245, 0.21499, -0.13369], w: 1 }, l: { q: [-0.09613, 0.05896, 0.29895, 0.94758], W: [-0.14528, 0.18737, -0.14626], w: 0.677 }, sp: [0.018, 0.004, -96], da: -62 },
  grande: { u: { q: [-0.00406, 0.04718, 0.21905, 0.97456], W: [-0.15942, 0.21864, -0.12142], w: 0.845 }, l: { q: [0.01209, 0.03649, 0.18931, 0.98116], W: [-0.18785, 0.24361, -0.12388], w: 0.86 }, sp: [0.006, 0.004, -78], da: -46 }
};
// curva che passa per i punti senza superarli (Fritsch-Carlson): i gesti rallentano dove la mano si ferma o torna indietro, senza scatti
function curva(T, Y, t) {
  const n = T.length; if (t <= T[0]) return Y[0]; if (t >= T[n - 1]) return Y[n - 1]; let i = 0; while (t > T[i + 1]) i++;
  const h = (k) => T[k + 1] - T[k], d = (k) => (Y[k + 1] - Y[k]) / h(k), m = (k) => { if (k === 0 || k === n - 1) return 0; const a = d(k - 1), b = d(k); if (a * b <= 0) return 0; const w1 = 2 * h(k) + h(k - 1), w2 = h(k) + 2 * h(k - 1); return (w1 + w2) / (w1 / a + w2 / b); };
  const H = h(i), x = (t - T[i]) / H, x2 = x * x, x3 = x2 * x; return (2 * x3 - 3 * x2 + 1) * Y[i] + (x3 - 2 * x2 + x) * H * m(i) + (3 * x2 - 2 * x3) * Y[i + 1] + (x3 - x2) * H * m(i + 1);
}
// tempi (s) dei due gesti e istante del clac
const METTI = { T: [0, 0.27, 0.33, 0.74], clac: 0.21 }, TOGLI = { T: [0, 0.16, 0.3, 0.42, 0.47, 0.68, 0.84, 1.1], tira: [0.47, 0.68] };

export class Freno {
  // x: { moto(), id(), oper, suono(k) , tocco() }
  constructor(x) { this.x = x; this.on = false; this.g = 0; this.v = 0; this.a = 0; this.gesto = null; this.t = 0; this.fatto = null; this.K = null; this.mano = (ro) => this.posa(ro); }
  // in che posizione deve stare subito, senza gesto (motosega nuova, scena nuova, accensione saltata)
  poni(on) { this.on = on; this.g = this.a = on ? 1 : 0; this.v = 0; this.gesto = null; this.fatto = null; this.x.moto().freno(this.g); }
  get fa() { return !!this.gesto; }
  // la sinistra lo inserisce o lo toglie; fatto() al clac. Senza operatore si muove solo la leva
  metti(fatto) { if (this.gesto || this.on) return false; return this.via('metti', fatto); }
  togli(fatto) { if (this.gesto || !this.on) return false; return this.via('togli', fatto); }
  via(k, fatto) { this.gesto = k; this.t = 0; this.fatto = fatto || null; this.K = null; this.solo = !(this.x.oper.on && this.x.oper.ready); return true; }
  // contraccolpo: il paramano parte in avanti da solo, per inerzia o contro il polso
  scatta() { this.gesto = null; this.fatto = null; if (!this.on) this.clac(true); }
  clac(on) { this.on = on; this.a = on ? 1 : 0; this.x.suono(on ? 'metti' : 'togli'); this.x.tocco(on); const f = this.fatto; this.fatto = null; if (f) f(); }

  // pose della mano in numeri: [giro attorno al manico, rotazione residua (3), spostamento (3), uncino, aperta, gomito in fuori]
  chiavi() {
    const o = this.x.oper, r = o.rest.L, B = o.adj.L, d = MANO[this.x.id()], c = new V().copy(r.centro).applyMatrix4(B), a = new V().copy(r.asse).transformDirection(B), Wg = new V().copy(r.W).applyMatrix4(B).sub(c);
    const num = (k) => { const q = new Q(...k.q), ro = 2 * Math.atan2(a.x * q.x + a.y * q.y + a.z * q.z, q.w), e = new Q().setFromAxisAngle(a, -ro).multiply(q); if (e.w < 0) e.set(-e.x, -e.y, -e.z, -e.w); const s = Math.hypot(e.x, e.y, e.z), an = 2 * Math.atan2(s, e.w), f = s > 1e-9 ? an / s : 0, S = new V(...k.W).sub(c).sub(Wg.clone().applyQuaternion(q)); return [ro / RD, e.x * f, e.y * f, e.z * f, S.x, S.y, S.z, k.w, 0, 8]; };
    const u = num(d.u), l = num(d.l), su = (p, ro, dy, w, o_) => { const q = [...p]; q[0] += ro; q[4] -= 0.006; q[5] += dy; q[7] = w; q[8] = o_; return q; }, mezzo = (p, k) => p.map((v, i) => i === 0 ? null : v * k);
    return { d, u, l, passi: { togli: [null, Object.assign(mezzo(u, 0.45), { 0: 'su', 7: 0.42, 8: 0.25 }), su(u, 20, 0.012, Math.min(1, u[7] + 0.06), 0), u, u, l, su(l, 20, 0.014, l[7] * 0.95, 0.1), null], metti: [null, [d.sp[2], 0, 0, 0, d.sp[0], d.sp[1], 0, 0, 0.26, 34], [d.sp[2] - 3, 0, 0, 0, d.sp[0], d.sp[1], 0, 0, 0.26, 34], null] } };
  }
  // posa della sinistra adesso; ro: giro che ha nella presa normale. Restituisce null quando sta solo tenendo il manico
  posa(ro) {
    if (!this.gesto || this.solo) return null; const K = this.K || (this.K = this.chiavi()), T = (this.gesto === 'metti' ? METTI : TOGLI).T, P = K.passi[this.gesto], pr = [ro, 0, 0, 0, 0, 0, 0, 0, 0, 0], y = [];
    for (let i = 0; i < 10; i++) y.push(curva(T, P.map((p) => p === null ? pr[i] : p[i] === 'su' ? Math.max(ro, K.u[0]) + 22 : p[i]), this.t));
    this.ro = y[0]; return { ro: y[0], e: [y[1], y[2], y[3]], s: [y[4], y[5], y[6]], w: y[7], o: y[8], el: y[9] };
  }
  tick(dt) {
    const G = this.gesto; if (G) {
      this.t += dt; const t = this.t;
      if (this.solo) { if (t > 0.08 && (G === 'metti') !== this.on) this.clac(G === 'metti'); if (t > 0.2) this.gesto = null; }
      else if (G === 'metti') {
        // spinto dal dorso della mano: segue il polso fino a metà corsa, poi scatta
        if (!this.on) { const d = MANO[this.x.id()], k = this.ro == null ? 0 : clamp((d.da - this.ro) / (d.da - d.sp[2]), 0, 1); this.a = 0.55 * k; if (t >= METTI.clac && (k > 0.8 || t > METTI.T[1])) this.clac(true); }
        if (t >= METTI.T[METTI.T.length - 1]) this.fine();
      } else {
        // tirato dalle dita: va indietro con loro, passata la metà scatta contro il fermo
        if (this.on) { const [a, b] = TOGLI.tira, k = clamp((t - a) / (b - a), 0, 1), s = k * k * (3 - 2 * k); this.a = 1 - s; if (s > 0.55) this.clac(false); }
        if (t >= TOGLI.T[TOGLI.T.length - 1]) this.fine();
      }
    }
    // la leva: molla rigida verso dove la tengono la mano o la molla del freno (arriva in ~30 ms), con un piccolo rimbalzo sul fermo
    if (this.g !== this.a || this.v) { const n = Math.max(1, Math.ceil(dt / 0.002)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (9000 * (this.a - this.g) - 130 * this.v) * h; this.g += this.v * h; if (this.g < 0) { this.g = 0; this.v *= -0.25; } else if (this.g > 1) { this.g = 1; this.v *= -0.25; } } if (Math.abs(this.a - this.g) < 1e-3 && Math.abs(this.v) < 0.05) { this.g = this.a; this.v = 0; } this.x.moto().freno(this.g); }
  }
  fine() { this.gesto = null; this.ro = null; this.K = null; }
}
