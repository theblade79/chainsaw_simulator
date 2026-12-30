// Avviamento a strappo di un due tempi: cordino, puleggia, albero motore, miscela e candela.
//
// Cordino. Avvolto su una puleggia che trascina l'albero solo in un verso: finché la mano tira più veloce di quanto l'albero gira,
// l'albero va con lei; quando il motore scoppia scappa avanti da solo. Lasciato, una molla lo riavvolge.
// Compressione. A ogni giro il pistone comprime la miscela chiusa sopra la luce di scarico: circa 8 J ogni 59 cm³ (politropica 1,3 su un
// rapporto di 6,5, meno quello che dà l'aria dall'altra parte), restituiti quasi tutti subito dopo il punto morto. La mano li sente come
// colpi, tre o quattro a strappo. MS 311 e MS 881 hanno la valvola di
// decompressione, che ne toglie quasi metà (stima): la 881 resta comunque la più dura.
// Mano. Tira fino a 320 N e non più di 430 W (stima per un uomo robusto), quindi con la grande va più piano a parità di strappo.
// Candela. L'accensione elettronica fa scintilla solo oltre circa 500 giri al minuto: uno strappo lento non parte mai.
// Miscela. A freddo la benzina non evapora: serve l'aria chiusa per bagnare il carter. Dopo due o tre strappi arriva il primo scoppietto, ma
// con l'aria chiusa il motore si soffoca subito: si passa a mezza aria (gas a metà) e parte. Insistendo con l'aria chiusa si ingolfa, e va
// asciugato tirando a vuoto con la leva su marcia. Quantità di benzina, soglie e probabilità sono stime, tarate sulle istruzioni d'uso.
const PI2 = 2 * Math.PI, cl = (v, a, b) => Math.max(a, Math.min(b, v));
export const CORSA = 0.72, SCINTILLA = 480; // corsa utile del cordino (m); giri al minuto da cui l'accensione fa scintilla
const K = 700, C = 110, FMAX = 320, FRENA = 220, PMAX = 430, MANO = 3; // presa della mano (N/m, N s/m), forza (N) tirando e frenando, potenza (W), massa (kg)
export class Cordino {
  // m: scheda della motosega. T: temperatura del motore, 0 freddo - 1 caldo
  constructor(m, T = 0, rnd = Math.random) {
    const c = m.cc; this.m = m; this.rnd = rnd; this.J = m.fis.Je; this.rp = 0.026 + 0.0075 * (c - 35) / 87; this.W = 8 * c / 59 * (m.decomp ? 0.58 : 1); this.att = 0.7 * Math.pow(c / 59, 0.8); this.molla = 9 + 5 * c / 122;
    this.T = T; this.leva = 'marcia'; this.film = 0.8 / (0.32 + 0.68 * T) * Math.min(1, T / 0.35); // benzina già nel carter: a caldo ne resta dall'ultima volta
    this.s = this.v = this.w = 0; this.th = -1.9; this.t = 0; this.n = 0; this.pic = 0; this.top = 0; this.giri = 0; this.fuochi = 0; this.scoppi = 0; this.gira = false; this.morto = 0; this.ev = []; this.F = 0; this.soglia = 0.62;
  }
  get rpm() { return this.w * 30 / Math.PI; }
  get phi() { return this.film * (0.32 + 0.68 * this.T); } // vapore di benzina rispetto a quello giusto
  get ingolfato() { return this.phi > 1.75; }
  // energia della compressione all'angolo th (0 = punto morto superiore) e sua derivata (coppia)
  coppia(th) { let a = th % PI2; if (a > Math.PI) a -= PI2; if (a < -Math.PI) a += PI2; const L = 1.745; if (Math.abs(a) >= L) return 0; const x = Math.PI * a / L, f = 0.5 + 0.5 * Math.cos(x), g = 1.5 * Math.sqrt(f) * 0.5 * Math.sin(x) * Math.PI / L; return this.W * g * (a > 0 ? 0.82 : 1) * this.w * this.w / (this.w * this.w + 220); } // piano piano la compressione trafila
  // mano: null se il cordino è lasciato, altrimenti { s, v } dove il dito vorrebbe la manopola (m, m/s)
  passo(dt, mano) {
    const n = Math.max(1, Math.ceil(dt / 5e-4)), h = dt / n, rp = this.rp; this.t += dt;
    for (let i = 0; i < n; i++) {
      let F = 0;
      if (mano) F = cl(K * (cl(mano.s, 0, CORSA + 0.03) - this.s) + C * (mano.v - this.v), -FRENA, Math.min(FMAX, PMAX / Math.max(0.3, this.v))); // il braccio sa anche fermarsi
      const Tc = this.coppia(this.th) - (this.w > 0.5 ? this.att : 0); let preso = this.v > 0 && this.v / rp >= this.w - 1e-6;
      if (preso) {
        const M = MANO + this.J / (rp * rp), a = (F - this.molla + Tc / rp) / M; let v1 = this.v + a * h; const w1 = this.w + Tc / this.J * h; // l'albero da solo
        if (w1 > v1 / rp) { this.v += (F - this.molla) / MANO * h; this.w = Math.max(0, w1); } else { this.v = Math.max(0, v1); this.w = this.v / rp; }
      } else {
        // lasciato, la mano accompagna la manopola fino alla sua sede mentre la molla riavvolge: circa 1,9 m/s (misurati sul video di una MS 391),
        // rallentando alla fine
        if (mano) this.v = Math.max(-1.5, this.v + (F - (this.s > 0.004 ? this.molla : 0)) / MANO * h); else this.v += ((this.s > 0.004 ? -Math.min(1.9, 0.18 + 8 * this.s) : 0) - this.v) * Math.min(1, 9 * h);
        this.w = Math.max(0, this.w + (Tc - 2e-4 * this.w * this.m.cc / 59) / this.J * h);
      }
      this.F = Math.max(0, F); this.s += this.v * h; if (this.s < 0) { this.s = 0; if (this.v < -0.3) this.ev.push(['riposo', -this.v]); this.v = Math.max(0, this.v); }
      if (this.s > CORSA + 0.02) { this.s = CORSA + 0.02; if (this.v > 0.5) this.ev.push(['fine', this.v]); this.v = Math.min(0, this.v); }
      this.pic = Math.max(this.pic, this.v); this.top = Math.max(this.top, this.s);
      const t0 = this.th; this.th += this.w * h; if (this.th >= Math.PI) this.th -= PI2;
      if (t0 < 0.03 && this.th >= 0.03 && this.w > 0.5) this.morte(); // appena oltre il punto morto superiore
    }
  }
  // un giro in più: aspirazione, scintilla, eventuale scoppio
  morte() {
    const L = this.leva, giri = this.rpm, va = giri > 1000, q = L === 'chiusa' ? 0.3 : L === 'mezza' ? (va ? 0.24 : 0.075) : va ? (this.T > 0.3 ? 0.22 : 0.1) : 0.05; this.giri++; this.ev.push(['giro', giri]);
    // girato piano il motore aspira poco e porta dentro poca benzina: gli strappi lenti non partono, ma nemmeno ingolfano
    this.film += q * (va ? 1 : cl(giri / 550, 0.25, 1)) - this.film * (L === 'marcia' && this.ingolfato ? 0.16 : 0.03);
    const f = this.phi, lo = L === 'mezza' ? 0.5 : this.soglia, ok = L !== 'stop' && giri > SCINTILLA && f > lo && f < 1.75 && this.morto <= 0; if (this.morto > 0) this.morto--;
    if (!ok) { this.fuochi = 0; return; }
    // lo scoppio: a miscela giusta spinge di più. Con l'aria chiusa il motore resta senza ossigeno dopo pochi giri
    const bene = 1 - 0.5 * Math.abs(cl(f, 0.5, 1.5) - 1), E = 15 * this.m.cc / 59 * bene * (0.75 + 0.5 * this.rnd()) * (this.fuochi > 2 ? 0.5 : 1); this.w = Math.sqrt(this.w * this.w + 2 * E / this.J); this.fuochi++; this.scoppi++; this.film = Math.max(0, this.film - (L === 'chiusa' ? 0.12 : 0.2)); this.ev.push(['scoppio', giri]);
    this.w = Math.min(this.w, 230);
    if (L === 'chiusa' && this.fuochi >= 2 + Math.floor(3 * this.rnd())) { this.morto = 6; this.fuochi = 0; this.ev.push(['scoppietto']); }
    if (L === 'marcia' && this.T < 0.3 && this.fuochi >= 4) { this.morto = 10; this.fuochi = 0; this.ev.push(['muore']); }
    if (L !== 'chiusa' && this.fuochi >= 5 && !(L === 'marcia' && this.T < 0.3)) { this.gira = true; this.ev.push(['parte']); }
  }
  // comincia uno strappo nuovo: azzera quello che si misura
  nuovo() { this.n++; this.pic = 0; this.top = this.s; this.giri = 0; }
}
