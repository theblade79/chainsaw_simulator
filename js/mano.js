// Il telefono usato come se fosse la motosega.
//
// Serve sapere dove sta il telefono, non solo come è girato: giroscopio e accelerometro da soli bastano per le rotazioni,
// ma per gli spostamenti l'errore cresce in pochi secondi. Lo fa la realtà aumentata del telefono (WebXR, che su Android usa
// ARCore): unisce i sensori alla fotocamera e dà posizione e orientamento in metri, ~30 volte al secondo. Qui la
// fotocamera non si vede: la pagina del simulatore copre tutto lo schermo (dom-overlay) e della sessione si legge solo la
// posizione. Le immagini della stanza restano nel telefono: la pagina non le riceve.
// Dove non c'è (o dentro la pagina di Claude) si può ripiegare sulle sole rotazioni, con gli spostamenti dal joystick.
import { framed } from './sensori.js';

const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
// verso di un asse del telefono nel mondo (y in su). x: destra dello schermo, y: alto dello schermo, -z: dietro il telefono
export function dir(q, v) {
  const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
}

export class Hand {
  constructor() {
    this.on = false; this.kind = null; this.p = null; this.q = null; this.lost = true; this.seen = 0; this.ar = null;
    this.rot = !framed && 'DeviceOrientationEvent' in window;
    this.h = (e) => this.read(e);
  }
  // da chiamare prima del tocco: chiedere la sessione deve essere immediato
  async check() {
    if (framed || !navigator.xr) return (this.ar = false);
    try { this.ar = await navigator.xr.isSessionSupported('immersive-ar'); } catch { this.ar = false; }
    return this.ar;
  }
  // 'ar', 'rot' o un messaggio d'errore; tick(t): chiamata a ogni immagine della sessione
  async start(root, tick, end) {
    this.end = end; this.p = this.q = null; this.lost = true;
    this.why = '';
    if (this.ar) {
      try {
        const s = this.session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['dom-overlay'], domOverlay: { root } });
        s.addEventListener('end', () => { this.session = null; if (this.on) { this.on = false; this.end(); } });
        const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { xrCompatible: true, antialias: false, depth: false });
        if (gl.makeXRCompatible) await gl.makeXRCompatible();
        // la sessione vuole un'immagine da mostrare: piccola e nera, tanto la pagina la copre
        const layer = new XRWebGLLayer(s, gl, { antialias: false, depth: false, stencil: false, framebufferScaleFactor: 0.1 });
        s.updateRenderState({ baseLayer: layer });
        const ref = await s.requestReferenceSpace('local');
        const loop = (t, f) => {
          if (this.session !== s) return;
          s.requestAnimationFrame(loop);
          gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
          const v = f.getViewerPose(ref);
          if (v) {
            const T = (v.views[0] || v).transform, p = T.position, q = T.orientation;
            this.put([p.x, p.y, p.z], [q.x, q.y, q.z, q.w]);
            this.lost = !!v.emulatedPosition;
          } else this.lost = true;
          tick(t);
        };
        s.requestAnimationFrame(loop);
        this.on = true; this.kind = 'ar';
        return 'ar';
      } catch (e) {
        if (this.session) { const s = this.session; this.session = null; try { await s.end(); } catch { /* già chiusa */ } }
        if (e && e.name === 'NotAllowedError') return 'Permesso per la fotocamera negato: serve per seguire gli spostamenti del telefono. Si riattiva dalle impostazioni del sito nel browser';
        this.why = String((e && e.message) || e).slice(0, 90);
      }
    }
    if (!this.rot) return framed ? 'Dentro la pagina di Claude il browser blocca sensori e fotocamera: apri il simulatore da solo, in Chrome' : 'Questo dispositivo non d\u00E0 i sensori di movimento';
    try {
      const D = window.DeviceOrientationEvent;
      if (typeof D.requestPermission === 'function' && await D.requestPermission() !== 'granted') return 'Permesso per i sensori di movimento negato';
    } catch { return 'Permesso per i sensori di movimento negato'; }
    addEventListener('deviceorientation', this.h);
    this.on = true; this.kind = 'rot';
    return 'rot';
  }
  stop() {
    removeEventListener('deviceorientation', this.h);
    this.on = false;
    const s = this.session; this.session = null;
    if (s) s.end().catch(() => {});
  }
  read(e) {
    if (e.beta == null || e.gamma == null || e.alpha == null) return;
    // angoli del browser -> orientamento con y in su e -z dietro il telefono, tenendo conto dello schermo girato
    const k = Math.PI / 360, b = e.beta * k, a = e.alpha * k, g = -e.gamma * k, so = -((screen.orientation && screen.orientation.angle) || window.orientation || 0) * k;
    const c1 = Math.cos(b), c2 = Math.cos(a), c3 = Math.cos(g), s1 = Math.sin(b), s2 = Math.sin(a), s3 = Math.sin(g);
    let q = [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3];
    q = mul(mul(q, [-Math.SQRT1_2, 0, 0, Math.SQRT1_2]), [0, 0, Math.sin(so), Math.cos(so)]);
    this.put(null, q); this.lost = false;
  }
  // filtro contro il tremolio della mano: ~50 ms da fermi, quasi niente nei movimenti rapidi
  put(p, q) {
    const now = performance.now(), dt = Math.min(0.1, (now - this.seen) / 1e3); this.seen = now;
    if (!this.q || this.lost) { this.q = q; this.p = p; return; }
    let d = q[0] * this.q[0] + q[1] * this.q[1] + q[2] * this.q[2] + q[3] * this.q[3]; const s = d < 0 ? -1 : 1; d = Math.min(1, Math.abs(d));
    const w = 2 * Math.acos(d) / Math.max(dt, 1e-3), kq = 1 - Math.exp(-dt / (0.05 / (1 + w / 0.6)));
    const n = this.q.map((v, i) => v + (s * q[i] - v) * kq), l = Math.hypot(...n); this.q = n.map((v) => v / l);
    if (p && this.p) { const v = Math.hypot(p[0] - this.p[0], p[1] - this.p[1], p[2] - this.p[2]) / Math.max(dt, 1e-3), kp = 1 - Math.exp(-dt / (0.05 / (1 + v / 0.15))); this.p = this.p.map((c, i) => c + (p[i] - c) * kp); }
    else this.p = p;
  }
}
