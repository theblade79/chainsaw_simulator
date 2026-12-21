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
// Livelli (frazione accesa di ogni periodo di 50 ms; il vibratore del telefono si può solo accendere e spegnere):
// minimo 15% (0 con "Vibra al minimo" su No), gas fuori dal legno fino al 30% coi giri, taglio dal 60% al 100% con lo
// sforzo del motore (coppia / coppia massima: spingendo di più cresce, quando il motore cala di giri è quasi continua).
// In più gli scatti: l'accelerazione dell'impugnatura posteriore nel moto calcolato della motosega (urti, contraccolpo),
// tenuta per ~80 ms perché uno scatto breve si senta (30 m/s² = sempre acceso).
const LV = { idle: 0.15, air: 0.3, cut0: 0.6, cut1: 1, nIdle: 2800, nFree: 13500, Tpk: 4.35, body: 30 };
const PERIOD = 50;
export class Haptics {
  constructor() {
    this.ok = !framed && typeof navigator.vibrate === 'function';
    let pref = true, idle = true;
    try { pref = localStorage.getItem('taglio3d.vib') !== '0'; idle = localStorage.getItem('taglio3d.vibIdle') !== '0'; } catch (e) { /* niente memoria */ }
    this.on = this.ok && pref;
    this.idle = idle;
    this.p = null; this.v = null; this.aBody = 0; this.level = 0; this.duty = 0; this.sent = -1; this.next = 0;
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
    this.sent = -1; this.next = 0;
  }
  silence() { if (this.ok) navigator.vibrate(0); this.sent = -1; }
  // ne giri/min, Te coppia del motore (N m), state 0 al minimo, 1 gas fuori dal legno, 2 taglio; hx hy posizione
  // dell'impugnatura posteriore (m), now in ms
  update(dt, ne, Te, state, hx, hy, now) {
    if (dt <= 0) return;
    if (this.p) {
      const vx = (hx - this.p[0]) / dt, vy = (hy - this.p[1]) / dt;
      if (this.v) {
        const a = Math.min(200, Math.hypot(vx - this.v[0], vy - this.v[1]) / dt);
        this.aBody = Math.max(a, this.aBody * Math.exp(-dt / 0.08));
      }
      this.v = [vx, vy];
    }
    this.p = [hx, hy];
    const target = state === 2 ? lerp(LV.cut0, LV.cut1, clamp(Te / LV.Tpk, 0, 1))
      : state === 1 ? lerp(LV.idle, LV.air, clamp((ne - LV.nIdle) / (LV.nFree - LV.nIdle), 0, 1))
      : this.idle ? LV.idle : 0;
    // passaggi morbidi (~0,1 s), salvo quando il motore si ferma
    this.level += (target - this.level) * Math.min(1, dt / 0.1);
    this.duty = clamp(Math.hypot(this.level, this.aBody / LV.body), 0, 1);
    if (!this.on || document.hidden) return;
    // nuovo schema ogni 150 ms (dura 300 ms, così non resta mai scoperto), subito se l'intensità sale di colpo
    if (now < this.next && this.duty < this.sent + 0.2) return;
    this.next = now + 150;
    this.sent = this.duty;
    const on = Math.round(this.duty * PERIOD);
    if (on < 6) { navigator.vibrate(0); return; }
    if (PERIOD - on < 8) { navigator.vibrate(300); return; }
    const pat = [];
    for (let k = 0; k < 6; k++) pat.push(on, PERIOD - on);
    navigator.vibrate(pat);
  }
}

// Giroscopio: il telefono tenuto in verticale si inclina in avanti (parte alta lontano da chi lo tiene) o indietro.
// L'angolo di cui lo inclini attorno all'asse orizzontale dello schermo (dal verso dell'alto nel sistema del telefono,
// calcolato dall'orientamento misurato dai sensori) diventa l'inclinazione voluta della barra, grado per grado, a
// partire dalla posizione azzerata: in avanti la punta scende, indietro sale. Ruotarlo di lato non conta. Con il
// telefono tenuto di taglio (lato lungo in basso) l'angolo non è definito e il comando si ferma.
export class Gyro {
  constructor() {
    this.ok = !framed && 'DeviceOrientationEvent' in window;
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
    this.on = true; this.zero = null; this.valid = false; this.raw = null; this.seen = this.got = performance.now();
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
  // inclinazione in avanti dall'azzeramento (rad)
  get fwd() { return this.theta; }
}
