// Vibrazione e giroscopio del telefono.
//
// Il browser li concede solo a una pagina aperta da sola: dentro un riquadro di un altro sito (come la pagina di Claude)
// Chrome ignora la vibrazione e i sensori di movimento sono bloccati. Safari su iPhone non ha la vibrazione; il
// giroscopio sì, dopo il permesso chiesto con un tocco.

export const framed = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Vibrazione: quella che sentono le mani sulle impugnature della 044.
// Motore: prova DLG 4612 (STIHL 044 C), accelerazione ponderata alle impugnature anteriore / posteriore:
// minimo 4,6 / 5,8 m/s², pieno gas a vuoto 4,1 / 4,7, pieno gas sotto carico 3,8 / 2,3 (gli antivibranti lavorano
// meglio sotto carico). Uso la media delle due impugnature: 5,2 al minimo (~2.800 giri), 4,4 a vuoto (~13.500),
// 3,05 a pieno carico; fra i giri si interpola, il carico (coppia / coppia massima) sposta verso il valore sotto carico.
// Corpo: l'accelerazione dell'impugnatura posteriore nel moto calcolato della motosega (urti, contraccolpo, scatti).
// Il vibratore del telefono non può riprodurre la frequenza del motore (~180 colpi al secondo a 10.800 giri): rende
// solo l'intensità, accendendosi per una frazione di ogni periodo di 40 ms (10 m/s² = sempre acceso).
const DLG = { idle: 5.2, free: 4.4, load: 3.05, nIdle: 2800, nFree: 13500, Tpk: 4.35 };
const FULL = 10, PERIOD = 40;
export class Haptics {
  constructor() {
    this.ok = !framed && typeof navigator.vibrate === 'function';
    let pref = true;
    try { pref = localStorage.getItem('taglio3d.vib') !== '0'; } catch (e) { /* niente memoria: resta attiva */ }
    this.on = this.ok && pref;
    this.p = null; this.v = null; this.aBody = 0; this.duty = 0; this.sent = -1; this.next = 0;
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.silence(); });
  }
  set(on) {
    this.on = this.ok && on;
    try { localStorage.setItem('taglio3d.vib', on ? '1' : '0'); } catch (e) { /* ignora */ }
    if (!this.on) this.silence();
  }
  silence() { if (this.ok) navigator.vibrate(0); this.sent = -1; }
  // ne giri/min, Te coppia del motore (N m), hx hy posizione dell'impugnatura posteriore (m), now in ms
  update(dt, ne, Te, hx, hy, now) {
    if (dt <= 0) return;
    // accelerazione del corpo dalla posizione dell'impugnatura (differenze finite, filtrate su ~30 ms)
    if (this.p) {
      const vx = (hx - this.p[0]) / dt, vy = (hy - this.p[1]) / dt;
      if (this.v) {
        const a = Math.hypot(vx - this.v[0], vy - this.v[1]) / dt;
        this.aBody += (Math.min(a, 200) - this.aBody) * Math.min(1, dt / 0.03);
      }
      this.v = [vx, vy];
    }
    this.p = [hx, hy];
    const a0 = lerp(DLG.idle, DLG.free, clamp((ne - DLG.nIdle) / (DLG.nFree - DLG.nIdle), 0, 1));
    const L = clamp(Te / DLG.Tpk, 0, 1), aEng = lerp(a0, DLG.load, L);
    const a = Math.hypot(aEng, this.aBody);
    this.duty = clamp(a / FULL, 0, 1);
    if (!this.on || document.hidden) return;
    // nuovo schema ogni 120 ms (dura 240 ms, così non resta mai scoperto), subito se l'intensità sale di colpo
    if (now < this.next && this.duty < this.sent + 0.25) return;
    this.next = now + 120;
    this.sent = this.duty;
    const on = Math.round(this.duty * PERIOD);
    if (on < 6) { navigator.vibrate(0); return; }
    if (PERIOD - on < 6) { navigator.vibrate(240); return; }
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
