// Dondolio della pianta in piedi spinta con la stanga: la cerniera che si piega (th, in fall.js) e il fusto che si flette come una canna
// (primo modo, u = spostamento della cima rispetto all'asse girato), accoppiati dal peso che sta lassù.
// Frequenza propria della pianta intera: f = 0,0948 + 3,4317 · D/H² (D in cm a petto d'uomo, H in m), regressione di Moore e Maguire (2004) su
// conifere vere; latifoglie: la stessa per 0,85 (stima: chioma più larga e pesante). Smorzamento 7% del critico (misure su piante: 4-10%).
// Con la cerniera sottile la base cede e il dondolio diventa molto più lento: 3-7 s invece di 2-4.
const G = 9.81;
export const ZITA = 0.07;
// Chi spinge con una pertica di 4 m, puntata a circa 3,8 m: 380 N di colpo, che calano verso 230 se non molla mai (sforzi massimi di
// spinta in piedi: 250-450 N, stima dalle tabelle di ergonomia); fra una spinta e l'altra tiene la punta appoggiata con 110 N, altrimenti cade
export const SPINTA = { F: 380, tieni: 230, base: 110, tau: 1.0, sale: 0.16, scende: 0.12 };
export class Dondolo {
  constructor(T) {
    const L = this.L = T.H - T.hb, n = 80, dz = L / n; let mqq = 0, mqt = 0, kgt = 0;
    for (let i = 0; i < n; i++) { const s = (i + 0.5) * dz, z = T.hb + s, dm = (T.sp.rho * Math.PI * T.rAt(z) ** 2 + 2 * T.crown(z) * 1.6) * dz, f = (s / L) ** 2; mqq += dm * f * f; mqt += dm * s * f; kgt += G * dm * f; }
    const D = 200 * T.rAt(1.3), f = (0.0948 + 3.4317 * D / T.H ** 2) * ([0, 3, 9].includes(T.kind) ? 1 : 0.85); this.f = f; this.w = 2 * Math.PI * f;
    Object.assign(this, { mqq, mqt, kgt, kq: this.w ** 2 * mqq, cq: 2 * ZITA * this.w * mqq, u: 0, v: 0, us: 0, vs: 0, tp: 0, top: 0, vtop: 0, amp: 0, N: 0 });
  }
  phi(h) { return (h / this.L) ** 2; }
  // flessione ferma con l'asse girato di th: il peso la tira dalla sua parte (il momento load() di fall.js la comprende già)
  ue(th) { return this.kgt * th / this.kq; }
  // solo il fusto che si flette, con la base ferma o già in caduta
  free(h, Fs = 0) { this.v += (-this.kq * this.u - this.cq * this.v) / this.mqq * h; this.u += this.v * h; this.vs += (-this.kq * this.us - this.cq * this.vs + Fs) / this.mqq * h; this.us += this.vs * h; }
  get still() { return Math.abs(this.v) + Math.abs(this.vs) < 0.004 && Math.abs(this.us) < 0.004; }
}
// Quanta spinta ferma servirebbe (N, alla quota h e con verso girato di a rispetto alla caduta) e dove la pianta parte da sola:
// si segue l'inclinazione th da dov'è adesso e si guarda dove il suo peso vince la cerniera; prima di quel punto, il divario più grande
export function serve(T, h, a = 0) {
  const lev = h - T.hb, l = T.H - T.hb, c = Math.max(0.05, Math.cos(a)); let go = null, M = 0; const S = T.sw;
  if (T.phase === 'su') {
    const k = Math.max(T.k, 1), Mp = T.Mp, m = (v) => Math.min(Mp, Math.max(-Mp, v)), tp = S ? S.tp : T.th - m(T.load(T.th)) / k;
    for (let th = T.th; th < 0.2; th += 5e-4) { const L = T.load(th), R = m(k * (th - tp)); if (th > 0.002 && L > 0 && (L > Mp || L > R && R > 0.6 * Mp)) { go = th; break; } M = Math.max(M, R - L); }
  } else for (let th = T.th0; th < T.th0 + 0.3; th += 1e-3) { const L = T.load(th) - T.Mp * T.fib; if (L > 0) { go = th - T.th0; break; } if (th >= T.th) M = Math.max(M, -L); }
  return { N: M / lev / c, top: go == null ? null : go * l + (S ? S.ue(go) : 0) };
}
// Prima di spingere si prova su una copia della pianta, con la stessa fisica: con una spinta ferma (al massimo 8 s) e, se non basta, a tempo
// con 0,25 s di ritardo, come fa una persona. Restituisce { a: 'ferma' | 'tempo', t secondi, n spinte } o null se non parte in 40 s
export function prova(T, h, a = 0) {
  const c = Math.cos(a), s = Math.sin(a), dt = 1 / 60, copia = (o) => Object.assign(Object.create(Object.getPrototypeOf(o)), o), P = SPINTA;
  const go = (tempo, tm) => {
    const C = copia(T), ph = T.phase, l = T.H - T.hb; C.events = []; C.cu = copia(T.cu); C.cu.list = T.cu.list.map((o) => ({ ...o })); C.sw = T.sw ? copia(T.sw) : null; C.urti = null; C.fune = null; if (ph !== 'su') { C.rock = true; C.poised = false; }
    let tp = 0, su = 0, n = 0, was = false; const q = [];
    for (let i = 0; i < tm / dt; i++) {
      q.push(C.om * l + (C.sw ? C.sw.v : 0)); const w = !tempo || i < 20 || q[Math.max(0, i - 15)] > 0.012; if (w) { tp += dt; su = Math.min(1, su + dt / P.sale); } else { tp = Math.max(0, tp - 2 * dt); su = Math.max(0, su - dt / P.scende); } if (w && !was) n++; was = w;
      C.pole = { F: P.base + (P.tieni + (P.F - P.tieni) * Math.exp(-tp / P.tau) - P.base) * su, h, c, s }; C.step(dt); C.events.length = 0; if (C.phase !== ph || ph !== 'su' && C.th - C.th0 > 0.075) return { a: tempo ? 'tempo' : 'ferma', t: i * dt, n };
    }
    return null;
  };
  return go(false, 8) || go(true, 40);
}
