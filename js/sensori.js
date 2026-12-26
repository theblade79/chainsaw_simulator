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
// Il vibratore del telefono si può solo accendere e spegnere, e per fermarsi e ripartire gli servono ~20 ms: con pause più
// corte i colpi si fondono in un ronzio che nella mano sembra più debole, proprio quando dovrebbe essere più forte
// (misurato sui comandi inviati: sotto sforzo le pause scendevano a 10 ms). Quindi le pause non scendono mai sotto i 20 ms e
// lo sforzo allunga i colpi: al minimo colpetti radi, gas fuori dal legno colpetti fitti, nel taglio colpi pieni che
// diventano più lunghi e più lenti quando il motore fatica (coppia / coppia massima), come la motosega che cala di giri.
// Gli scatti (urti, contraccolpo: accelerazione dell'impugnatura posteriore) allungano il colpo per ~80 ms.
// Ogni voce: [ms acceso, ms spento]
const LV = { idle: [9, 61], air0: [11, 45], air1: [16, 34], cut0: [24, 26], cut1: [84, 22], nIdle: 2800, nFree: 13500, Tpk: 4.35, body: 30 };
export function beat(ne, Te, state, idle = true) {
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  if (state === 2) return mix(LV.cut0, LV.cut1, clamp(Te / (0.75 * LV.Tpk), 0, 1));
  if (state === 1) return mix(LV.air0, LV.air1, clamp((ne - LV.nIdle) / (LV.nFree - LV.nIdle), 0, 1));
  return idle ? LV.idle : [0, 60];
}
export class Haptics {
  constructor() {
    this.ok = !framed && typeof navigator.vibrate === 'function';
    let pref = true, idle = true;
    try { pref = localStorage.getItem('taglio3d.vib') !== '0'; idle = localStorage.getItem('taglio3d.vibIdle') !== '0'; } catch (e) { /* niente memoria */ }
    this.on = this.ok && pref;
    this.idle = idle;
    this.p = null; this.v = null; this.aBody = 0; this.b = [0, 60]; this.next = 0; this.duty = 0;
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
    const T = beat(ne, Te, state, this.idle), k = Math.min(1, dt / 0.08), jolt = clamp(this.aBody / LV.body, 0, 1);
    this.b = [this.b[0] + (T[0] - this.b[0]) * k, this.b[1] + (T[1] - this.b[1]) * k];
    let [on, off] = this.b;
    if (jolt > 0.25) { on = Math.max(on, 110 * jolt); off = 22; }
    this.duty = on / (on + off);
    if (!this.on || document.hidden) return;
    // lo schema nuovo parte alla fine di un colpo intero, mai a metà; solo gli scatti entrano subito
    if (now < this.next - 8 && !(jolt > 0.6 && !this.hit)) return;
    this.hit = jolt > 0.6;
    on = Math.round(on); off = Math.max(20, Math.round(off));
    if (on < 5) { navigator.vibrate(0); this.next = now + 60; return; }
    // colpi interi per almeno 140 ms; lo schema ne contiene il doppio, così non resta mai scoperto
    const n = Math.max(1, Math.ceil(140 / (on + off))), pat = [];
    this.next = now + n * (on + off);
    for (let q = 0; q < 2 * n; q++) pat.push(on, off);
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
