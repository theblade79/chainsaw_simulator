// Vibrazione e giroscopio del telefono.
//
// Il browser li concede solo a una pagina aperta da sola: dentro un riquadro di un altro sito (come la pagina di Claude)
// Chrome ignora la vibrazione e i sensori di movimento sono bloccati. Safari su iPhone non ha la vibrazione; il
// giroscopio sì, dopo il permesso chiesto con un tocco.

export const framed = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Vibrazione: fa sentire quanto si sta caricando la motosega (scelta di Michele: più forte tagliando), non le
// vibrazioni misurate alle impugnature. Per la prova DLG 4612 la 044 vibra di più a gas pieno fuori dal legno che
// tagliando; ma qui il joystick sinistro dà gas pieno ogni volta che si sposta la motosega, e il taglio non si
// distinguerebbe più.
// Livelli (frazione accesa di ogni periodo; il vibratore del telefono si può solo accendere e spegnere): minimo 15% (0 con
// "Vibra al minimo" su No), gas fuori dal legno fino al 30% coi giri, taglio dal 60% al 100% con lo sforzo del motore (coppia /
// coppia massima). In più gli scatti: l'accelerazione dell'impugnatura posteriore nel moto calcolato della motosega (urti,
// contraccolpo), tenuta per ~80 ms (30 m/s² = sempre acceso).
// Il periodo è di 50 ms. Al vibratore servono ~20 ms per fermarsi e ripartire: con pause più corte i colpi si fondono e nella
// mano la vibrazione cala proprio sotto sforzo. Quindi sopra il 60% la pausa resta di 20 ms e si allunga il colpo, tenendo la
// stessa frazione; dal 92% in su è continua.
// Dentro un nodo (rough da 0 a 1) i colpi diventano larghi e irregolari, 55-110 ms: la mano distingue subito la catena che salta sul legno
// duro dal taglio nel legno pulito, che vibra continuo
const LV = { idle: 0.15, air: 0.3, cut0: 0.6, cut1: 1, nIdle: 2800, nFree: 13000, Tpk: 3.3, body: 30 };
// ogni motosega ha il suo: giri a vuoto, coppia massima, e quanto si sente nel taglio (la piccola meno, la grande di più: stima)
export function vibraMoto(m) { LV.nFree = m.fis.nMax; LV.Tpk = m.fis.Tpk; [LV.cut0, LV.cut1] = m.vibra; }
const PERIOD = 50, PAUSE = 20;
export function level(ne, Te, state, idle = true) {
  if (state === 2) return lerp(LV.cut0, LV.cut1, clamp(Te / LV.Tpk, 0, 1));
  if (state === 1) return lerp(LV.idle, LV.air, clamp((ne - LV.nIdle) / (LV.nFree - LV.nIdle), 0, 1));
  return idle && state === 0 ? LV.idle : 0; // -1: freno della catena inserito
}
// frazione accesa -> [ms acceso, ms spento]
export function beat(d) {
  if (d > 0.92) return [300, 0];
  const off = Math.max(PAUSE, PERIOD * (1 - d));
  return [Math.round(off * d / (1 - d)), Math.round(off)];
}
export class Haptics {
  constructor() {
    this.ok = !framed && typeof navigator.vibrate === 'function';
    let pref = true, idle = true;
    try { pref = localStorage.getItem('taglio3d.vib') !== '0'; idle = localStorage.getItem('taglio3d.vibIdle') !== '0'; } catch (e) { /* niente memoria */ }
    this.on = this.ok && pref;
    this.idle = idle;
    this.p = null; this.v = null; this.aBody = 0; this.rough = 0; this.level = 0; this.duty = 0; this.sent = -1; this.next = 0;
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.silence(); });
  }
  set(on) {
    this.on = this.ok && on;
    try { localStorage.setItem('taglio3d.vib', on ? '1' : '0'); } catch (e) { /* ignora */ }
    if (!this.on) this.silence();
  }
  setIdle(on) {
    this.idle = on;
    try { localStorage.setItem('taglio3d.vibIdle', on ? '1' : '0'); } catch (e) { /* ignora */ }
    this.next = 0;
  }
  silence() { if (this.ok) navigator.vibrate(0); this.next = 0; }
  // ne giri/min, Te coppia del motore (N m), state 0 al minimo, 1 gas fuori dal legno, 2 taglio, -1 freno inserito, -2 motore spento
  // (niente vibrazione, nemmeno per i movimenti: prima bastava muoverla in aria per sentirla ronzare); hx hy posizione
  // dell'impugnatura posteriore (m), now in ms
  update(dt, ne, Te, state, hx, hy, now) {
    if (dt <= 0) return;
    if (state === -2) { this.p = [hx, hy]; this.v = null; this.level = this.aBody = this.duty = 0; if (this.on && this.sent > 0 && now >= this.next) navigator.vibrate(0); if (now >= this.next) this.sent = 0; return; }
    if (this.p) {
      const vx = (hx - this.p[0]) / dt, vy = (hy - this.p[1]) / dt;
      if (this.v) {
        const a = Math.min(200, Math.hypot(vx - this.v[0], vy - this.v[1]) / dt);
        this.aBody = Math.max(a, this.aBody * Math.exp(-dt / 0.08));
      }
      this.v = [vx, vy];
    }
    this.p = [hx, hy];
    // passaggi morbidi (~0,1 s)
    this.level += (level(ne, Te, state, this.idle) - this.level) * Math.min(1, dt / 0.1);
    this.duty = clamp(Math.hypot(this.level, this.aBody / LV.body), 0, 1);
    if (!this.on || document.hidden) return;
    // lo schema nuovo parte alla fine di un colpo intero, subito se l'intensità sale di colpo
    if (now < this.next && this.duty < this.sent + 0.2) return;
    this.sent = this.duty;
    if (this.rough > 0) { const a = 55 + 55 * Math.random(), b = 28 + 14 * this.rough, c = 55 + 55 * Math.random(); navigator.vibrate([a, b, c, b, a, b].map(Math.round)); this.next = now + a + 2 * b + c; return; }
    const [on, off] = beat(this.duty);
    if (on < 6) { navigator.vibrate(0); this.next = now + 150; return; }
    if (!off) { navigator.vibrate(300); this.next = now + 150; return; }
    // colpi interi per ~150 ms; lo schema ne contiene il doppio, così non resta mai scoperto
    const n = Math.max(1, Math.round(150 / (on + off))), pat = [];
    this.next = now + n * (on + off);
    for (let q = 0; q < 2 * n; q++) pat.push(on, off);
    navigator.vibrate(pat);
  }
  // colpo di durata scelta: compressioni del cordino, scoppi
  colpo(ms) { if (this.on && !document.hidden) { navigator.vibrate(ms); this.next = performance.now() + ms + 40; this.sent = 1; } }
  // tocco breve: una tacca dell'angolo
  tick() { if (this.on && !document.hidden) { navigator.vibrate(25); this.next = performance.now() + 90; this.sent = 1; } }
}

// Giroscopio: il telefono tenuto in verticale si inclina in avanti (parte alta lontano da chi lo tiene) o indietro.
// L'angolo di cui lo inclini attorno all'asse orizzontale dello schermo (dal verso dell'alto nel sistema del telefono,
// calcolato dall'orientamento misurato dai sensori) diventa l'inclinazione voluta della barra, grado per grado, a
// partire dalla posizione azzerata: in avanti la punta scende, indietro sale. Ruotarlo di lato non conta. Con il
// telefono tenuto di taglio (lato lungo in basso) l'angolo non è definito e il comando si ferma.
export class Gyro {
  constructor() {
    this.ok = !framed && 'DeviceOrientationEvent' in window;
    this.mode = 'angolo'; this.roll = 0; this.rollOk = false; this.so = null; this.soT = 0;
    this.on = false; this.valid = false; this.zero = null; this.theta = 0; this.raw = null; this.seen = 0; this.got = 0;
    this.h = (e) => this.read(e);
  }
  async enable() {
    if (!this.ok) return 'no';
    try {
      const D = window.DeviceOrientationEvent;
      if (typeof D.requestPermission === 'function') { const r = await D.requestPermission(); if (r !== 'granted') return 'negato'; }
    } catch (e) { return 'negato'; }
    addEventListener('deviceorientation', this.h);
    this.on = true; this.zero = null; this.so = null; this.rollOk = false; this.valid = false; this.raw = null; this.seen = this.got = performance.now();
    return 'ok';
  }
  disable() { removeEventListener('deviceorientation', this.h); this.on = false; this.valid = false; }
  recenter() { this.zero = null; }
  read(e) {
    if (e.beta == null || e.gamma == null) return;
    this.got = performance.now();
    const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
    // verso dell'alto (contrario alla gravità) nel sistema del telefono: x a destra, y in alto, z fuori dallo schermo
    const dx = -Math.cos(b) * Math.sin(g), dy = Math.sin(b), uz = Math.cos(b) * Math.cos(g);
    this.readRoll(dx, dy);
    // nel sistema dello schermo, se è girato in orizzontale
    const so = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * Math.PI / 180;
    const uy = dx * Math.sin(so) + dy * Math.cos(so);
    if (Math.hypot(uy, uz) < 0.35) { this.valid = false; return; }
    // inclinazione in avanti: lo schermo guarda più in su, l'alto ha una componente verso chi guarda (z)
    let t = Math.atan2(uz, uy);
    if (this.raw != null) t = this.raw + Math.atan2(Math.sin(t - this.raw), Math.cos(t - this.raw));
    this.raw = t;
    if (this.zero == null) { this.zero = t; this.theta = 0; }
    // filtro di ~40 ms contro il tremolio della mano
    const dt = Math.min(0.1, (performance.now() - this.seen) / 1e3);
    this.seen = performance.now();
    this.theta += ((t - this.zero) - this.theta) * Math.min(1, dt / 0.04);
    this.valid = true;
  }
  // Quanto il telefono è piegato di lato (rad, a destra positivo) rispetto alla verticale: la dà la gravità, non serve azzerare.
  // Piegandolo molto il telefono può girare da solo lo schermo: finché non lo si tiene dritto nel verso nuovo, il
  // riferimento resta quello di prima, così l'angolo non salta
  readRoll(dx, dy) {
    const so = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * Math.PI / 180, now = performance.now();
    this.rollOk = Math.hypot(dx, dy) > 0.35;
    if (!this.rollOk) return;
    const at = (o) => Math.atan2(-(dx * Math.cos(o) - dy * Math.sin(o)), dx * Math.sin(o) + dy * Math.cos(o));
    if (this.so == null) { this.so = so; this.roll = at(so); this.rollT = now; }
    if (so !== this.so) { if (Math.abs(at(so)) > 0.26) this.soT = now; else if (now - this.soT > 700) this.so = so; } else this.soT = now;
    const t = at(this.so), d = Math.atan2(Math.sin(t - this.roll), Math.cos(t - this.roll)), dt = Math.min(0.1, (now - (this.rollT || now)) / 1e3);
    this.rollT = now;
    // filtro di ~60 ms contro il tremolio della mano
    this.roll += d * Math.min(1, dt / 0.06); this.roll = Math.atan2(Math.sin(this.roll), Math.cos(this.roll));
  }
  // inclinazione in avanti dall'azzeramento (rad)
  get fwd() { return this.theta; }
}
