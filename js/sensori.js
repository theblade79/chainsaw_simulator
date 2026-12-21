// Vibrazione e giroscopio del telefono.
//
// Il browser li concede solo a una pagina aperta da sola: dentro un riquadro di un altro sito (come la pagina di Claude)
// Chrome ignora la vibrazione e i sensori di movimento sono bloccati. Safari su iPhone non ha la vibrazione; il
// giroscopio sì, dopo il permesso chiesto con un tocco.

export const framed = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Vibrazione: quella che sentono le mani sulle impugnature della 044.
// Motore: prova DLG 4612 (STIHL 044 C), accelerazione alle impugnature anteriore / posteriore: minimo 4,6 / 5,8 m/s²,
// pieno gas a vuoto 4,1 / 4,7, pieno gas sotto carico 3,8 / 2,3 (media delle due: 5,2, 4,4 e 3,05). Questi valori
// sono ponderati secondo la ISO 5349-1 (filtro Wh), che conta per il danno alla salute e sopra i 16 Hz attenua come
// 16 / f. Il motore a due tempi scuote la macchina una volta per giro: ~47 Hz al minimo (2.800 giri), ~170 Hz tagliando,
// ~225 Hz a vuoto (13.500). Tolta la ponderazione alla frequenza dei giri restano ~15 m/s² al minimo, ~32 tagliando e
// ~62 a vuoto (stima: le misure non ponderate non sono pubblicate). La soglia di percezione della mano, in
// accelerazione, è simile fra 10 e 250 Hz (~0,05-0,25 m/s²), quindi l'intensità sentita segue l'accelerazione vera.
// Fra i giri interpolo il valore ponderato; il carico (coppia / coppia massima) lo sposta verso quello sotto carico.
// Corpo: l'accelerazione dell'impugnatura posteriore nel moto calcolato della motosega (urti, contraccolpo, scatti),
// tenuta per ~80 ms perché uno scatto breve si senta.
// Il vibratore del telefono si può solo accendere e spegnere: l'intensità diventa la frazione accesa di ogni periodo
// di 50 ms (60 m/s² = sempre acceso). La frequenza vera del motore non si può rendere.
const DLG = { idle: 5.2, free: 4.4, load: 3.05, nIdle: 2800, nFree: 13500, Tpk: 4.35 };
const FULL = 60, PERIOD = 50;
const Wh = (f) => Math.min(1, 16 / Math.max(f, 1));
export class Haptics {
  constructor() {
    this.ok = !framed && typeof navigator.vibrate === 'function';
    let pref = true, idle = true;
    try { pref = localStorage.getItem('taglio3d.vib') !== '0'; idle = localStorage.getItem('taglio3d.vibIdle') !== '0'; } catch (e) { /* niente memoria */ }
    this.on = this.ok && pref;
    this.idle = idle;
    this.p = null; this.v = null; this.aBody = 0; this.aEng = 0; this.duty = 0; this.sent = -1; this.next = 0;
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
  // ne giri/min, Te coppia del motore (N m), atIdle: motore al minimo e catena fuori dal legno, hx hy posizione
  // dell'impugnatura posteriore (m), now in ms
  update(dt, ne, Te, atIdle, hx, hy, now) {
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
    const aw0 = lerp(DLG.idle, DLG.free, clamp((ne - DLG.nIdle) / (DLG.nFree - DLG.nIdle), 0, 1));
    const aw = lerp(aw0, DLG.load, clamp(Te / DLG.Tpk, 0, 1));
    this.aEng = atIdle && !this.idle ? 0 : aw / Wh(Math.max(ne, 1000) / 60);
    this.duty = clamp(Math.hypot(this.aEng, this.aBody) / FULL, 0, 1);
    if (!this.on || document.hidden) return;
    // nuovo schema ogni 150 ms (dura 300 ms, così non resta mai scoperto), subito se l'intensità sale di colpo
    if (now < this.next && this.duty < this.sent + 0.2) return;
    this.next = now + 150;
    this.sent = this.duty;
    const on = Math.round(this.duty * PERIOD);
    if (on < 8) { navigator.vibrate(0); return; }
    if (PERIOD - on < 8) { navigator.vibrate(300); return; }
    const pat = [];
    for (let k = 0; k < 6; k++) pat.push(on, PERIOD - on);
    navigator.vibrate(pat);
  }
}

// Giroscopio: il telefono come un volante. L'angolo di cui lo ruoti attorno alla perpendicolare allo schermo (dal
// verso dell'alto nel sistema del telefono, calcolato dall'orientamento misurato dai sensori) diventa l'inclinazione
// voluta della barra, grado per grado, a partire dalla posizione azzerata. Con il telefono quasi piatto l'angolo non è
// definito e il comando si ferma.
export class Gyro {
  constructor() {
    this.ok = !framed && 'DeviceOrientationEvent' in window;
    this.on = false; this.valid = false; this.zero = null; this.theta = 0; this.raw = null; this.seen = 0;
    this.h = (e) => this.read(e);
  }
  async enable() {
    if (!this.ok) return 'no';
    try {
      const D = window.DeviceOrientationEvent;
      if (typeof D.requestPermission === 'function') { const r = await D.requestPermission(); if (r !== 'granted') return 'negato'; }
    } catch (e) { return 'negato'; }
    addEventListener('deviceorientation', this.h);
    this.on = true; this.zero = null; this.valid = false; this.seen = this.got = performance.now();
    return 'ok';
  }
  disable() { removeEventListener('deviceorientation', this.h); this.on = false; this.valid = false; }
  recenter() { this.zero = null; }
  read(e) {
    if (e.beta == null || e.gamma == null) return;
    this.got = performance.now();
    const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
    // verso dell'alto (contrario alla gravità) nel sistema del telefono: x a destra, y in alto sullo schermo verticale
    const ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b);
    if (Math.hypot(ux, uy) < 0.35) { this.valid = false; return; }
    // rotazione oraria del telefono, riportata allo schermo se è girato in orizzontale
    const so = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
    let t = Math.atan2(-ux, uy) + so * Math.PI / 180;
    // continuità: niente salti di un giro intero
    if (this.raw != null) t = this.raw + Math.atan2(Math.sin(t - this.raw), Math.cos(t - this.raw));
    this.raw = t;
    if (this.zero == null) { this.zero = t; this.theta = 0; }
    // filtro di ~40 ms contro il tremolio della mano
    const dt = Math.min(0.1, (performance.now() - this.seen) / 1e3);
    this.seen = performance.now();
    this.theta += (-(t - this.zero) - this.theta) * Math.min(1, dt / 0.04);
    this.valid = true;
  }
  // rotazione antioraria dall'azzeramento (rad): lato destro del telefono che sale
  get ccw() { return this.theta; }
}
