// Caduta della pianta: cerniera, distacco dal ceppo, schianto.
//
// Piano verticale della caduta: s orizzontale nella direzione della tacca (0 = asse del fusto), z in su. La pianta è un
// corpo rigido (fusto rastremato più chioma); th è l'inclinazione in avanti.
//
// 1) In piedi: la cerniera (spessore t, larghezza w) regge la pianta come una piastra di legno piegata. Momento massimo
//    Mp = sc · w t² / 4, con sc la resistenza a compressione del legno fresco lungo le fibre (abete ~17 MPa, faggio e
//    quercia ~25, Wood Handbook): le fibre davanti si schiacciano molto prima che quelle dietro si strappino, rigidezza k = E w t³ / 12 / Lf con le fibre che si piegano su un
//    tratto Lf ~ 1,5 t + 2 cm (stima). La pianta parte quando il momento del suo peso supera quello che la cerniera regge.
//    Se è dritta, o pende un po' indietro, la fanno partire i cunei: ogni colpo solleva il dietro di 3 mm.
// 2) Sulla cerniera: le fibre si schiacciano davanti e si strappano dietro una dopo l'altra, il momento cala con l'angolo.
//    Quando la tacca si chiude le due facce fanno leva e strappano la cerniera entro ~15°. Misurato sul video "Felling a
//    Big Spruce" inseguendo la corteccia: 5° 11° 24° 52° a un secondo l'uno dall'altro, tacca chiusa a ~52°, cerniera
//    strappata fra 60° e 75°.
// 3) Libera: il piede scivola sul ceppo, il fusto tocca terra. I rami sotto si piegano come molle e oltre metà della loro
//    lunghezza si spezzano; il terreno del bosco cede e smorza. L'aria frena la chioma (per l'abete pesa molto).
const G = 9.81;
const SC = [17e6, 25e6, 25e6];
export class TreeFall {
  // o: r raggio, H altezza, hb quota del taglio di abbattimento, sp specie (rho, mor, E), rAt(z) raggio del fusto,
  // crown(z) lunghezza dei rami alla quota z (0 sotto la chioma), lean pendenza nella direzione della tacca (rad),
  // t0 distanza del fondo della tacca dall'asse, close angolo della tacca (rad), h quota del fondo della tacca
  constructor(o) {
    Object.assign(this, o);
    const n = 80, dz = (o.H - o.hb) / n;
    let m = 0, S = 0, I2 = 0, D = 0;
    this.crownA = [];
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) * dz, z = o.hb + s, b = o.crown(z);
      // rami e aghi: ~1,1 kg per m² di chioma vista di lato e per metro (peso fresco della chioma ~15-20% del fusto)
      const dm = (o.sp.rho * Math.PI * o.rAt(z) ** 2 + 2 * b * 1.6) * dz;
      m += dm; S += dm * s; I2 += dm * s * s;
      // area che ferma l'aria: la chioma è porosa (Cd ~0,45 sull'ingombro, valori da prove su conifere col vento forte)
      const A = (0.45 * 2 * b + 1.0 * 2 * o.rAt(z)) * dz;
      D += 0.5 * 1.2 * A * s * s * s;
      this.crownA.push([s, 0.5 * 1.2 * A]);
    }
    this.m = m; this.Lc = S / m; this.Ih = I2; this.I = I2 - m * this.Lc ** 2; this.D = D;
    this.th = 0; this.om = 0; this.wedge = 0; this.phase = 'su'; this.time = 0;
    this.t = o.r; this.w = 2 * o.r; this.fib = 1;
    this.events = [];
    // rami: lunghezza rimasta davanti (verso terra), ogni mezzo metro
    this.br = [];
    for (let z = Math.ceil(o.hb * 2) / 2 + 0.25; z < o.H; z += 0.5) this.br.push({ s: z - o.hb, L: o.crown(z), L0: o.crown(z), r: o.rAt(z) });
  }
  hinge(t, w) { this.t = Math.max(t, 0); this.w = Math.max(w, 0); }
  // perno: mezzeria della cerniera, alla quota del taglio di abbattimento
  get pivot() { return this.t0 - this.t / 2; }
  get Mp() { return SC[this.kind] * this.w * this.t ** 2 / 4; }
  get k() { return this.sp.E * this.w * this.t ** 3 / 12 / (1.5 * this.t + 0.02); }
  // momento del peso attorno alla cerniera con l'inclinazione th (il baricentro parte dietro il perno)
  load(th) { const a = th + this.lean; return this.m * G * (this.Lc * Math.sin(a) - this.pivot * Math.cos(a)); }
  // sollevamento dei cunei (m) sul bordo dietro
  hit() { this.wedge = Math.min(0.045, this.wedge + 0.003); this.events.push(['cuneo', 1]); }
  static(dt) {
    // equilibrio: molla della cerniera contro il peso; i cunei tengono almeno il loro angolo; senza cunei la pianta non
    // si siede indietro (la barra o un cuneo tengono aperto il taglio: la barra pizzicata arriva con la tappa 4)
    const tw = this.wedge / (this.r + this.pivot + 1e-6), k = Math.max(this.k, 1), W = this.m * G * this.Lc;
    let e = this.load(0) > 0 ? this.load(0) / Math.max(k - W, 1e-3 * k) : 0;
    e = Math.max(e, tw);
    this.th += (Math.min(e, 0.12) - this.th) * Math.min(1, dt * 6);
    if (this.load(this.th) >= Math.min(this.Mp, Math.max(k * this.th, 0)) && (this.load(this.th) > this.Mp || k < W) || this.t < 1e-3) this.go();
  }
  go() { this.phase = 'cerniera'; this.th0 = this.th; this.om = Math.max(this.om, 0.004); this.events.push(['parte', 1]); }
  step(dt) {
    if (this.phase === 'fermo') return;
    if (this.phase === 'su') return this.static(dt);
    this.time += dt;
    const n = Math.ceil(dt / (this.phase === 'libera' ? 2e-4 : 1e-3)), h = dt / n;
    for (let i = 0; i < n; i++) this.phase === 'cerniera' ? this.onHinge(h) : this.free(h);
  }
  onHinge(h) {
    const c = this.close, x = this.th - this.th0;
    // fibre ancora intere: si strappano da dietro man mano che la cerniera si apre; chiusa la tacca, tutte entro 15°
    let f = Math.exp(-x / 0.45);
    if (this.th > c) f *= Math.max(0, 1 - (this.th - c) / 0.26);
    if (f < this.fib - 0.06) this.events.push(['fibre', this.fib - f]);
    if (f < this.fib - 0.06 || f === 0) this.fib = f;
    const M = this.Mp * f, a = this.load(this.th) - Math.sign(this.om) * this.D * this.om ** 2;
    const I = this.Ih + this.m * this.pivot ** 2;
    this.om = Math.max(0, this.om + (a - M) / I * h);
    // tacca chiusa: le facce si toccano e il perno passa al bordo davanti del ceppo; l'urto toglie un po' di velocità
    if (this.th > c && !this.shut) { this.shut = true; this.om *= 0.93; this.events.push(['chiusa', this.om]); }
    this.th += this.om * h;
    // la cima tocca terra prima che la cerniera ceda (pendii, tacche molto aperte): comunque si passa al corpo libero
    if (f <= 0 || this.th > 1.45) {
      this.fib = 0;
      this.events.push(['strappo', 1]);
      const p = this.com();
      this.phase = 'libera';
      this.X = p[0]; this.Z = p[1];
      const rx = p[0] - this.pivot, rz = p[1] - this.hb;
      this.vx = this.om * rz; this.vz = -this.om * rx;
    }
  }
  com() {
    const c = Math.cos(this.th), s = Math.sin(this.th), x = -this.pivot, z = this.Lc;
    return [this.pivot + x * c + z * s, this.hb - x * s + z * c];
  }
  // punto del corpo: q di traverso (davanti positivo, dall'asse), l lungo il fusto dal taglio in su -> piano della caduta
  at(q, l) {
    if (this.phase !== 'libera' && this.phase !== 'fermo') {
      const c = Math.cos(this.th), s = Math.sin(this.th), x = q - this.pivot;
      return [this.pivot + x * c + l * s, this.hb - x * s + l * c];
    }
    const c = Math.cos(this.th), s = Math.sin(this.th), z = l - this.Lc;
    return [this.X + q * c + z * s, this.Z - q * s + z * c];
  }
  free(h) {
    const c = Math.cos(this.th), s = Math.sin(this.th);
    let Fx = 0, Fz = -this.m * G, T = 0;
    const add = (px, pz, fx, fz) => { Fx += fx; Fz += fz; T += (pz - this.Z) * fx - (px - this.X) * fz; };
    const vel = (px, pz) => [this.vx + this.om * (pz - this.Z), this.vz - this.om * (px - this.X)];
    // aria sulla chioma: contro la velocità di traverso al fusto
    for (let i = 0; i < this.crownA.length; i += 4) {
      const [l, A] = this.crownA[i], z = l - this.Lc, px = this.X + z * s, pz = this.Z + z * c, v = vel(px, pz), vn = v[0] * c - v[1] * s, F = -4 * A * vn * Math.abs(vn);
      add(px, pz, F * c, -F * s);
    }
    // terreno: fusto (davanti e dietro) e rami. Contatto del fusto: cede qualche cm e smorza molto (suolo di bosco)
    const K = this.m * G / 0.02 / 6, C = 2 * 0.7 * Math.sqrt(K * this.m / 8);
    let hit = 0;
    const ground = (q, l) => {
      const px = this.X + q * c + (l - this.Lc) * s, pz = this.Z - q * s + (l - this.Lc) * c;
      if (pz >= 0) return;
      const v = vel(px, pz), N = Math.max(0, -K * pz - C * v[1]);
      add(px, pz, -0.6 * N * Math.tanh(v[0] / 0.05), N);
      hit = Math.max(hit, -v[1]);
    };
    ground(this.r, 0); ground(-this.r, 0);
    for (const b of this.br) {
      ground(b.r, b.s);
      if (b.L <= 0.05) continue;
      const px = this.X + (b.s - this.Lc) * s, pz = this.Z + (b.s - this.Lc) * c, gap = pz - b.r;
      const u = b.L - Math.max(gap, 0);
      if (u <= 0 || s < 0.3) continue;
      // ogni mezzo metro ci sono 2-3 rami rivolti a terra, grossi ~2,5 cm alla base: legno fresco a ~36 MPa e braccio di
      // 1 m, si spezzano con ~55 N l'uno; insieme ~150 N quando sono piegati a metà
      const v = vel(px, pz), F = Math.max(0, 300 * u / Math.max(b.L0, 0.3) - 60 * v[1]);
      add(px, pz, -0.4 * F * Math.tanh(v[0] / 0.2), F);
      if (u > 0.5 * b.L) { const L = Math.max(gap * 1.6, 0.02); if (b.L0 > 0.3 && L < 0.7 * b.L) this.events.push(['ramo', b.L0]); b.L = Math.min(b.L, L); }
    }
    // ceppo: il suo bordo davanti (r, h) contro il fusto, il piede del fusto contro la faccia del ceppo
    const corner = (cx, cz) => {
      const dx = cx - this.X, dz = cz - this.Z, q = dx * c - dz * s, l = dx * s + dz * c + this.Lc;
      if (l < 0 || l > 3 || Math.abs(q) > this.r) return;
      // il cuneo della tacca non c'è più: sotto la faccia inclinata è vuoto
      const lb = q > this.t0 ? Math.max(0, (q - this.t0) * Math.tan(this.close)) : 0;
      if (l < lb) return;
      const p1 = this.r - q, p2 = l - lb, side = p1 < p2, pen = Math.min(p1, p2 * (q > this.t0 ? Math.cos(this.close) : 1));
      const nx = side ? 1 : 0, nz = side ? 0 : -1; // verso cui il ceppo esce dal corpo (assi del corpo)
      const N0 = 6 * K * Math.min(pen, 0.06), wx = nx * c + nz * s, wz = -nx * s + nz * c, v = vel(cx, cz), vn = -(v[0] * wx + v[1] * wz);
      const N = Math.max(0, N0 + (vn < 0 ? 0 : 0) + C * Math.max(0, v[0] * wx + v[1] * wz));
      const tx = -wz, tz = wx, vt = v[0] * tx + v[1] * tz, Ff = -0.4 * N * Math.tanh(vt / 0.05);
      add(cx, cz, -N * wx + Ff * tx, -N * wz + Ff * tz);
    };
    corner(this.r, this.h); corner(this.t0, this.hb);
    for (const q of [-this.r, 0, this.t0]) {
      const px = this.X + q * c - this.Lc * s, pz = this.Z - q * s - this.Lc * c, top = px > this.t0 ? this.h : this.hb;
      if (Math.abs(px) > this.r || pz > top || pz < top - 0.1) continue;
      const v = vel(px, pz), N = Math.max(0, 6 * K * Math.min(top - pz, 0.05) - C * v[1]);
      add(px, pz, -0.4 * N * Math.tanh(v[0] / 0.05), N);
    }
    this.vx += Fx / this.m * h; this.vz += Fz / this.m * h; this.om += T / this.I * h;
    this.X += this.vx * h; this.Z += this.vz * h; this.th += this.om * h;
    if (hit > 1.2 && this.time - (this.lastHit || -1) > 0.15) { this.lastHit = this.time; this.events.push(['terra', hit]); }
    const still = Math.abs(this.om) < 0.01 && Math.hypot(this.vx, this.vz) < 0.04 && this.th > 1;
    this.rest = still ? (this.rest || 0) + h : 0;
    if (this.rest > 0.5) this.phase = 'fermo';
  }
}
