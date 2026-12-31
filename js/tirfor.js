// Tirfor: argano a mano con la fune che lo attraversa. Dentro due coppie di ganasce afferrano la fune a turno, come due mani: mentre una tira
// l'altra torna avanti. Così la fune viene sia spingendo la leva sia tirandola, e da ferma resta tenuta.
// Dati del modello da 3.200 kg (schede Tractel TU32): 30 mm di fune a ogni andata e ritorno della leva, 48 quando si molla, con la leva più in
// là; alla mano 54 kg con 3.200 kg di tiro, 25 a mollare; 27 kg di peso, manico da 1,19 m. Oltre la portata si trancia una spina apposta: di solito
// fra 1,25 e 1,75 volte la portata (USDA Forest Service, Rigging for Trail Work). Le ganasce non si aprono sotto carico.
// La corsa della leva, 58 gradi, viene dalla foto di un TU32 vero: con 54 kg alla mano vuol dire un rendimento del 72%.
// Stime: gioco a ogni cambio di verso (da 1 a 6 gradi, le ganasce mordono), e quanto spinge un uomo per meno di un minuto: 400 W e al massimo 90 kg
import { Fune, TF, avanzo } from './fune.js';
const RD = Math.PI / 180, G = 9.81, cl = (x, a, b) => Math.max(a, Math.min(x, b));
// angoli della leva dalla perpendicolare al corpo, positivi verso il carico; R dalla cerniera alle mani
export const LV = { min: -18 * RD, max: 40 * RD, R: 1.22, av: 0.03, ind: 0.048, sf: 54 * G, si: 25 * G, attr: 4 * G, P: 400, v0: 2.6, Pa: 330, va: 1.55, acc: 13, Fmax: 90 * G, cambio: 1.15, spina: 6 };
const CORSA = LV.max - LV.min, gioco = (T) => (1 + 5 * cl(T / TF.F, 0, 1)) * RD, PASSO = (mm) => mm / 2 / (CORSA - 6 * RD);

export class Tirfor extends Fune {
  // u: caso fra 0 e 1, a che carico cede la spina
  constructor(o, u = 0.5) { super({ ...o, m: TF }); Object.assign(this, { a: LV.max - 4 * RD, w: 0, dir: 0, play: 0, tr: 0, verso: -1, dwell: 0, rotta: false, spinaT: 0, spinaF: (1.25 + 0.4 * u) * TF.F, corse: 0, ev: [], duro: false }); }
  // montata adesso: la fune si tende a mano, con 30 kg, poi si chiudono le ganasce
  lay(P) { this.P = P; const T = 300, D = this.spans(P); let S = -(this.m.Cs + this.ct) * T; for (const q of this.quote(D, P)) S += q.D + avanzo(q.D, q.z1, q.z2, T, this.m.w)[0]; this.L0 = S / (1 + T / this.m.EA); this.T = this.tende(D); }
  // forza alla mano (N) col tiro T, con la leva che si sta usando
  sforzo(T = this.T) { return LV.attr + (this.rotta && this.tr < 0.5 ? 0 : (this.tr < 0.5 ? LV.sf : LV.si) * T / TF.F); }
  // leva: da 0 (verso l'ancoraggio) a 1 (verso il carico)
  get s() { return (this.a - LV.min) / CORSA; }
  // gas: pompa da solo; molla: idem, con la leva che lascia andare; dito: angolo a cui la si vuole portare, o null
  step(dt, P, gas, molla, dito = null) {
    this.P = P; const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n, L = this.L0; this.slip = this.duro = false;
    for (let i = 0; i < n; i++) this.leva(h, gas, molla, dito);
    this.v = (L - this.L0) / Math.max(dt, 1e-4); return this.regge();
  }
  leva(h, gas, molla, dito) {
    const su = molla ? 1 : gas || dito != null ? 0 : this.tr >= 0.5 ? 1 : 0; let to = null, P = LV.P, v0 = LV.v0;
    if (this.tr !== su) { this.tr = cl(this.tr + Math.sign(su - this.tr) * h / LV.cambio, 0, 1); this.w = 0; this.dir = 0; return; } // sposta il manico sull'altra leva
    if (this.spinaT > 0) { this.w = 0; if ((this.spinaT -= h) <= 0) { this.rotta = false; this.ev.push('nuova'); } return; }
    if (gas || molla) {
      P = LV.Pa; v0 = LV.va; to = this.verso > 0 ? LV.max : LV.min;
      if (Math.abs(to - this.a) < 0.7 * RD) { this.dwell += h; if (this.dwell > 0.07) { this.dwell = 0; this.verso *= -1; } }
    } else if (dito != null) to = cl(dito, LV.min, LV.max);
    const F = this.sforzo(), vm = F > LV.Fmax && !molla ? 0 : Math.min(v0, P / F) / LV.R, am = LV.acc / LV.R * h, wv = to == null ? 0 : cl((to - this.a) * 15, -vm, vm); this.duro = this.duro || to != null && vm === 0;
    this.w += cl(wv - this.w, -am, am); const a0 = this.a; this.a = cl(a0 + this.w * h, LV.min, LV.max); if (this.a === LV.min || this.a === LV.max) this.w = 0; if (to != null && !(gas || molla)) this.verso = this.w < 0 ? -1 : 1;
    const da = this.a - a0; if (!da) return; const d = Math.sign(da); if (d !== this.dir) { this.dir = d; this.play = gioco(this.T); this.corse++; }
    let e = Math.abs(da); if (this.play > 0) { const p = Math.min(e, this.play); this.play -= p; e -= p; if (!(this.play > 1e-9)) { this.play = 0; this.ev.push('presa'); } }
    if (!e || this.rotta && !molla) return;
    if (molla) { const S = this.spans(this.P).reduce((a, b) => a + b, 0); if (this.L0 < S + 0.6) this.L0 += e * PASSO(LV.ind); }
    else { const s = e * PASSO(LV.av); this.L0 = Math.max(1, this.L0 - s); this.run += s; }
    this.T = this.tende(this.spans(this.P)); if (!molla && this.T > this.spinaF) { this.rotta = true; this.rottaT = this.T; this.spinaT = LV.spina; this.ev.push('spina'); }
  }
}
