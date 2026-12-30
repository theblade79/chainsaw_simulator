// Il filo della catena: quanto è consumato ogni dente, che cosa cambia nel taglio e che cosa fa la lima. Solo conti, niente disegno.
//
// Quanto si consuma. Maciak e Kubuśka (Forest Research Papers 79, 2018) hanno misurato il raggio dello spigolo mentre segavano tronchi veri con una
// catena da 3/8" di 28 denti: appena affilato 8,3-9,1 µm, poi +1,6 µm per ogni m² di taglio nel pino e +3,1 nella quercia. Un tronco da 30 cm sono
// 0,07 m²: in legno pulito ci vogliono decine di tagli. Le altre specie secondo la densità secca (esponente 2,1, dai due valori misurati).
// La terra è un'altra cosa. Poje e Mihelič (Forests 11, 2020, 1017) hanno consumato la catena tenendola 20 s a tutto gas nella sabbia di quarzo: poi lo
// stesso taglio durava 6,2 volte tanto. Con la legge qui sotto vuol dire uno spigolo di circa 33 µm: 0,28 µm per metro strisciato nella sabbia; nel terreno di bosco,
// mezzo humus, si prende la metà (stima). I sassi scheggiano qualche dente di fila, quasi sempre da una parte sola (quanti e quanto: stima).
//
// Che cosa cambia. Uno spigolo tondo prima di staccare il truciolo schiaccia il legno: serve una spinta in più (z0) e la catena striscia di più (c0), per metro
// di barra nel legno e in proporzione al raggio. Tarato sulle stesse prove: pino, +4,8 µm e +7,8 µm: il taglio rallenta del 13% e del 18%; catena
// passata nella sabbia: 6,2 volte più lento.
//
// Che cosa fa la lima. Col bordo di sopra a un quarto del suo diametro sopra il dente gli scava sotto la piastra un angolo di 60°: per rifare lo spigolo va
// tolto dalla faccia circa una volta e mezzo il raggio. Una passata intera (14 cm di lima) toglie circa 2 centesimi di millimetro (stima): un filo appena stanco vuole 1-2 passate, uno scheggiato da un sasso
// anche dieci. Se la lima è storta
// tocca da un capo solo: lì affila, dall'altro no, e piano piano gira l'angolo del dente.
export const R0 = 8.5, Q = 0.018, CORSA = 0.14, SMUSSO = 1.5e-3; // µm; mm per passata; m di lima per passata intera; mm di acciaio per µm di raggio
const KW = 1.6 * 28, KZ = 12.5, KC = 0.7, SAT = 250, SABBIA = 0.28, TERRA = 0.5, LARGO = 5, PENDE = 0.1; // LARGO: mm fra i due capi del filo; PENDE: di quanto cala il dente per mm limato
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (s) => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const NUOVO = (passo) => 1.12 * passo * 1e3; // lunghezza della piastra di un dente nuovo, mm (stima); sotto i 4 mm la catena si cambia

export class Filo {
  // F: scheda della motosega (links, pitch, dMax)
  constructor(F, dati) {
    this.n = Math.floor(F.links / 2); this.giro = F.links * 2 * F.pitch; this.L0 = NUOVO(F.pitch); this.g0 = F.dMax;
    const n = this.n; this.a = new Float32Array(n); this.b = new Float32Array(n); this.L = new Float32Array(n); this.ang = new Float32Array(n); this.lim = 0; // a, b: raggio in più (µm) dalla parte interna ed esterna del filo
    const r = rnd(7 * n + 3); this.k = Float32Array.from({ length: n }, () => 0.75 + 0.5 * r()); // un dente si consuma un po' più di un altro
    if (!dati || !this.legge(dati)) this.nuova(); this.v = 0;
  }
  // il dente k sta da una parte o dall'altra della catena, a turno: 0 destra (parte della frizione), 1 sinistra
  lato(k) { return k & 1; }
  nuova() { this.a.fill(0); this.b.fill(0); this.L.fill(this.L0); this.ang.fill(30); this.lim = 0; this.cambia(); }
  // consumata per bene, come dopo mezza giornata fra legno sporco e un sasso: per provare la lima
  consuma(r = Math.random) { const s = Math.floor(r() * this.n); for (let k = 0; k < this.n; k++) { const q = 7 + 7 * this.k[k] + 5 * r(), d = (k - s + this.n) % this.n, x = d < 7 && this.lato(k) === this.lato(s) ? 22 + 34 * r() : 0; this.a[k] = Math.max(this.a[k], q + x * (0.4 + 0.6 * r())); this.b[k] = Math.max(this.b[k], q + 3 + x); } this.cambia(); }
  cambia() { this.v = (this.v || 0) + 1; this.S = null; }
  scrive() { const q = (a, p) => Array.from(a, (v) => +v.toFixed(p)); return { a: q(this.a, 1), b: q(this.b, 1), L: q(this.L, 3), g: q(this.ang, 1), l: +this.lim.toFixed(3) }; }
  legge(d) { const n = this.n, ok = (a, x, y) => Array.isArray(a) && a.length === n && a.every((v) => Number.isFinite(v) && v >= x && v <= y); if (!d || !ok(d.a, 0, 2000) || !ok(d.b, 0, 2000) || !ok(d.L, 0, 30) || !ok(d.g, -20, 80)) return false; this.a.set(d.a); this.b.set(d.b); this.L.set(d.L); this.ang.set(d.g); this.lim = Number.isFinite(d.l) ? cl(d.l, 0, 2) : 0; this.cambia(); return true; }

  // ---- consumo
  // A: m² segati; rho12: densità secca del legno; h: quanto è più duro di quello pulito (nodi); x: moltiplicatore del consumo scelto nel menu
  legno(A, rho12, h = 1, x = 1) { if (!(A > 0)) return; const q = KW * A / this.n * Math.pow(rho12 / 510, 2.1) * h * x; for (let k = 0; k < this.n; k++) { this.a[k] += q * this.k[k]; this.b[k] += q * this.k[k]; } this.cambia(); }
  // m: metri di catena passati; lungo: metri di barra dentro la terra. Restituisce true se ha preso un sasso
  terra(m, lungo, x = 1, r = Math.random) {
    if (!(m > 0 && lungo > 0)) return false; const q = SABBIA * TERRA * m * lungo / this.giro * x; for (let k = 0; k < this.n; k++) { this.a[k] += q * this.k[k]; this.b[k] += 1.2 * q * this.k[k]; } this.cambia();
    if (r() > 1 - Math.exp(-0.1 * m * lungo)) return false; // un sasso ogni 10 m² strisciati, circa uno ogni 2 s con 20 cm di barra nella terra (stima)
    this.sasso(r); return true;
  }
  sasso(r = Math.random) { const s = Math.floor(r() * this.n), q = 5 + Math.floor(8 * r()), l = this.lato(s); for (let i = 0; i < q; i++) { const k = (s + i) % this.n, x = (this.lato(k) === l ? 1 : 0.2) * (50 + 100 * r()); this.a[k] += x * (0.3 + 0.7 * r()); this.b[k] += x; } this.cambia(); }

  // ---- com'è adesso
  raggio(k) { return R0 + (this.a[k] + this.b[k]) / 2; }
  // quanto taglia un dente rispetto a quand'era affilato (0-1)
  buono(k) { return cl(1 - (this.a[k] + this.b[k]) / 68, 0, 1); }
  // medie: z spinta in più (N/m), da: differenza fra i due lati, g: quanto sporge il dente sul limitatore (mm)
  stato() {
    if (this.S) return this.S; const n = this.n, z = [0, 0], c = [0, 0], L = [0, 0], g = [0, 0], b = [0, 0]; let p = 0;
    for (let k = 0; k < n; k++) { const s = this.lato(k), q = (this.a[k] + this.b[k]) / 2; z[s] += KZ * q / (1 + q / SAT); L[s] += this.L[k]; g[s] += this.ang[k]; b[s] += this.buono(k); p += ((this.ang[k] - 30) / 30) ** 2; c[s]++; }
    for (const s of [0, 1]) { z[s] /= c[s]; L[s] /= c[s]; g[s] /= c[s]; b[s] /= c[s]; }
    const G = this.g0 - PENDE * (this.L0 - (L[0] + L[1]) / 2) + this.lim;
    // tira: verso il lato che morde di più (denti più affilati, più lunghi o con meno angolo). Positivo: a destra, dalla parte della frizione
    return this.S = { z: (z[0] + z[1]) / 2, filo: (b[0] + b[1]) / 2, lati: b, tira: cl((z[1] - z[0]) / 260 + (L[0] - L[1]) * 0.9 + (g[1] - g[0]) / 40, -1, 1), g: G, k: Math.pow(this.g0 / cl(G, 0.2, 1.2), 0.4) * (1 + 0.6 * p / n), corto: Math.min(...this.L) };
  }
  // quello che serve alla fisica (physics.js, cutLaw): spinta e attrito dello spigolo tondo per metro di barra (N/m), resistenza del truciolo
  fisica(S) { const s = this.stato(); S.zE = s.z; S.cE = KC * s.z; S.kF = s.k; S.tira = s.tira; }

  // ---- lima
  // Una passata sul dente k: lunga m metri (di lima), con la lima ad angolo th (gradi, 30 giusto). Restituisce i mm tolti ai due capi
  lima(k, m, th, peso = 1) {
    // con più angolo della faccia la lima arriva prima al capo interno, con meno a quello esterno
    const q = Q * m / CORSA * peso, e = cl((th - this.ang[k]) * 0.25, -1, 1), ia = q * (1 + e), ib = q * (1 - e); this.a[k] = Math.max(0, this.a[k] - ia / SMUSSO); this.b[k] = Math.max(0, this.b[k] - ib / SMUSSO);
    this.ang[k] += Math.atan2(ia - ib, LARGO) * 180 / Math.PI; this.L[k] -= q / Math.cos(Math.PI / 6); this.cambia(); return [ia, ib];
  }
  affilato(k) { return this.a[k] < 0.5 && this.b[k] < 0.5; }
  // passate che mancano a quel dente, tenendo la lima dritta
  mancano(k) { return Math.ceil(Math.max(this.a[k], this.b[k]) * SMUSSO / Q - 0.05); }
  limitatori() { const s = this.stato(), d = this.g0 - s.g; if (d < 0.08) return 0; this.lim += d; this.cambia(); return d; }
}
