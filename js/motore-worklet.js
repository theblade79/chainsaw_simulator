// Voce del motore ricostruita scoppio per scoppio.
// Ogni "grano" è un ciclo vero del motore (uno scoppio e la sua coda nella marmitta) ritagliato da una registrazione
// di una Stihl professionale: minimo, rilascio del gas, gas a vuoto, taglio, spunto in aria; più il motore che si
// siede nel legno, da un'altra motosega. Gli scoppi vengono
// rimessi in fila al ritmo dei giri calcolati dalla fisica (un due tempi scoppia una volta per giro): la frequenza
// segue i giri, mentre il timbro della marmitta resta quello vero (non si accelera la registrazione).
// A ogni scoppio si prende un grano da ciascun gruppo attivo, tutti allineati, e si mescolano coi pesi che arrivano
// dalla fisica (gas, carico del motore, catena nel legno). Dentro un gruppo si va avanti in ordine finché i giri del
// ciclo registrato sono vicini a quelli voluti, così restano le irregolarità vere (scoppi saltati, il motore che
// "caccia" a vuoto, la raspa del legno); altrimenti si salta a un ciclo registrato a giri vicini. rq: giri a cui cercare i
// cicli, in proporzione a quelli di massima potenza: una motosega più lenta, caricata allo stesso modo, suona con gli stessi scoppi più radi.
class Motore extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ready = false;
    this.state = { rpm: 2500, w: [1, 0, 0, 0, 0, 0], vol: 0 };
    this.until = 0;
    this.pool = [];
    this.act = [];
    for (let i = 0; i < 64; i++) this.pool.push({ on: false, i: 0, L: 0, H: 1, pos: 0, step: 1, amp: 0 });
    this.port.onmessage = (e) => {
      const d = e.data;
      if (d.type === 'dati') this.init(d);
      else if (d.type === 'stato') this.state = d;
    };
  }
  init(d) {
    this.A = d.audio;
    this.step = d.sr / sampleRate;
    this.banks = d.banks.map((b) => Object.assign(b, { cur: 0, n: b.m.length, lo: b.rs[Math.floor(b.rs.length * 0.03)], hi: b.rs[Math.floor(b.rs.length * 0.97)] }));
    this.ready = true;
  }
  // Prossimo ciclo di un gruppo: si continua in ordine (il ciclo dopo, nella registrazione) finché i suoi giri restano
  // entro il 12% di quelli voluti; un salto a ogni scoppio fra pochi cicli sempre uguali suona come un motore che si
  // inceppa. Quando bisogna saltare si sceglie, fra i 25 cicli a giri più vicini, uno da cui la registrazione continua.
  // Se i giri voluti sono fuori da quelli registrati per il gruppo, si confronta col bordo del gruppo: si continua in
  // ordine fra i cicli registrati più vicini invece di saltare a ogni scoppio.
  pick(b, rpm0) {
    const rpm = rpm0 < b.lo ? b.lo : rpm0 > b.hi ? b.hi : rpm0, c = b.cur + 1;
    if (c < b.n && b.s[c] === b.s[b.cur] && Math.abs(Math.log(b.r[c] / rpm)) < 0.12) { b.cur = c; return c; }
    let lo = 0, hi = b.n;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (b.rs[mid] < rpm) lo = mid + 1; else hi = mid; }
    let k = b.ord[Math.min(b.n - 1, lo)];
    for (let t = 0; t < 6; t++) {
      let i = lo + Math.floor(Math.random() * 25) - 12;
      i = i < 0 ? 0 : i >= b.n ? b.n - 1 : i;
      k = b.ord[i];
      if (k + 8 < b.n && b.s[k + 8] === b.s[k]) break;
    }
    b.cur = k;
    return k;
  }
  spawn() {
    const S = this.state, rpm = Math.max(1000, S.rpm), P = sampleRate * 60 / rpm;
    let jit = 1, wmax = 0;
    for (let n = 0; n < this.banks.length; n++) {
      const wb = S.w[n];
      if (!(wb > 0.003)) continue;
      const b = this.banks[n], k = this.pick(b, S.rq || rpm);
      const Pn = b.p[k] / this.step, H = Math.min(P, 1.8 * Pn);
      const g = this.pool.find((q) => !q.on);
      if (!g) break;
      g.on = true; g.i = 0; g.H = H; g.L = Math.floor(2 * H);
      this.act.push(g);
      // cilindrata diversa: la marmitta risuona più in alto (piccola) o più in basso (grande); il ritmo degli scoppi resta quello dei giri
      g.st = this.step * (S.k || 1); g.pos = b.m[k] - H * g.st;
      // energia di ogni scoppio costante: a più giri più scoppi al secondo, quindi più potenza sonora
      g.amp = b.g * Math.sqrt(wb) * Math.sqrt(rpm / b.r[k]) * Math.sqrt(P / H) * S.vol;
      if (wb > wmax) { wmax = wb; jit = b.j[k]; }
    }
    this.until += Math.max(8, P * jit);
  }
  process(inputs, outputs) {
    const out = outputs[0], ch0 = out[0];
    if (!this.ready) { for (const c of out) c.fill(0); return true; }
    const A = this.A, act = this.act;
    for (let i = 0; i < ch0.length; i++) {
      if (this.until <= 0) this.spawn();
      this.until -= 1;
      let s = 0;
      for (let q = act.length - 1; q >= 0; q--) {
        const g = act[q];
        const w = 0.5 - 0.5 * Math.cos(Math.PI * g.i / g.H);
        const x = g.pos + g.i * g.st, k = x | 0, fr = x - k;
        if (k >= 0 && k + 1 < A.length) s += g.amp * w * (A[k] + (A[k + 1] - A[k]) * fr);
        if (++g.i >= g.L) { g.on = false; act[q] = act[act.length - 1]; act.pop(); }
      }
      ch0[i] = s;
    }
    for (let c = 1; c < out.length; c++) out[c].set(ch0);
    return true;
  }
}
registerProcessor('motore', Motore);
