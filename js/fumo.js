// Fumo di scarico di un motore a due tempi: olio della miscela uscito senza bruciare, in goccioline finissime.
//
// Getto. Dalla marmitta esce la portata del motore (cilindrata × giri × riempimento, dilatata dal calore) da un'apertura di circa
// 2,5 cm² (stima, su 59 cm³). Un getto turbolento rallenta come u = 6,2·d·u0 / x sull'asse, in media circa la metà, e si allarga di
// ~0,2 x: a gas pieno il fumo parte a 70-80 m/s ed è già disperso a mezzo metro; al minimo esce a 4-5 m/s, si ferma lì davanti, sale
// piano perché è caldo e lo porta l'aria.
// Quanto se ne vede. L'olio che esce incombusto è il 25-35% di quello nella miscela al 2% (circa 0,5 mg/s al minimo e 2-3 mg/s a
// gas pieno su 60 cm³); un grammo di goccioline copre 3-4 m². Fa pochi cm² al secondo: a motore caldo quasi non si vede. A freddo
// brucia male e ne esce molto di più, e il minimo lascia un velo d'olio nel carter: quando si apre il gas parte tutto insieme.
// Le quantità a freddo e nello sbuffo sono stime, tarate a occhio perché si riconosca il fumo azzurrino delle motoseghe vere.
// Ogni sbuffo porta la sua copertura m (m²): allargandosi diventa trasparente da solo, tau = m / (area che occupa).
import * as THREE from 'three';
import { VERT_LIGHT, TURN, skyAt, fbmTile } from './luce.js';

const N = 48, SHUT = 1 / 90, cl = (v, a, b) => Math.max(a, Math.min(b, v));
const U = { ...TURN, nT: { value: null }, luF: { value: new THREE.Vector3() }, shut: { value: SHUT },
  sI: { value: new THREE.Matrix4() }, bar: { value: new THREE.Vector2() }, b0: { value: new THREE.Vector3() }, b1: { value: new THREE.Vector3() }, cil: { value: new THREE.Vector4() }, ends: { value: new THREE.Vector2() } };

function materiale() {
  U.nT.value = fbmTile();
  return new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${VERT_LIGHT}
attribute vec4 iP; attribute vec4 iV; attribute vec3 iS; uniform vec3 luF; uniform float shut; varying vec3 vC, vW; varying vec4 vQ; varying vec3 vS;
void main() {
  // sbuffo stirato lungo la sua corsa durante l'esposizione
  vec3 d = iV.xyz * shut; vec4 a = viewMatrix * vec4(iP.xyz - 0.5 * d, 1.0), b = viewMatrix * vec4(iP.xyz + 0.5 * d, 1.0);
  vec2 ax = b.xy - a.xy; float L = length(ax), r = iP.w; vec2 dn = L > 1e-4 ? ax / L : vec2(1.0, 0.0), pn = vec2(-dn.y, dn.x);
  vec4 mv = mix(a, b, position.x + 0.5); mv.xy += dn * position.x * 2.0 * r + pn * position.y * 2.0 * r;
  gl_Position = projectionMatrix * mv; vW = (mv.xyz - viewMatrix[3].xyz) * mat3(viewMatrix);
  float h = 0.5 * L; vQ = vec4(position.x * (L + 2.0 * r), position.y * 2.0 * r, h, r); vS = iS;
  vC = shown(luF * mix(vec3(0.70, 0.80, 0.97), vec3(0.88, 0.90, 0.93), clamp(1.6 * iV.w, 0.0, 1.0)));
}`,
    fragmentShader: `uniform sampler2D nT; uniform mat4 sI; uniform vec2 bar, ends; uniform vec3 b0, b1; uniform vec4 cil; varying vec3 vC, vW; varying vec4 vQ; varying vec3 vS;
// distanza da quello che sta attorno: barra (lamina), corpo macchina (scatola), tronco (cilindro) e terreno. Dove lo sbuffo li tocca
// sfuma, altrimenti si vedrebbe il taglio netto della figurina
float lib(vec3 w) {
  vec3 p = (sI * vec4(w, 1.0)).xyz, q = max(vec3(p.x - bar.x, abs(p.y) - bar.y, abs(p.z) - 0.004), 0.0), k = max(abs(p - b0) - b1, 0.0);
  float v = cil.z > 0.5 ? w.y : w.z, t = length(cil.z > 0.5 ? w.xz : vec2(w.x, w.y - cil.x)) - cil.y;
  return min(min(length(q), length(k)), min(max(t, max(v - ends.y, ends.x - v)), w.y));
}
void main() {
  // vS: copertura al centro, seme, età (0-1). Bordi morbidi e sfilacciati: col tempo il fumo si straccia
  float x = max(0.0, abs(vQ.x) - vQ.z), d2 = (x * x + vQ.y * vQ.y) / (vQ.w * vQ.w); if (d2 > 1.0) discard;
  float c = cos(vS.y * 6.0), s = sin(vS.y * 6.0); vec2 q = mat2(c, s, -s, c) * vQ.xy / vQ.w;
  float n = texture2D(nT, q * 0.085 + vec2(vS.y, vS.y * 1.7) + 0.02 * vS.z).r, p = (1.0 - d2) * (1.0 - d2);
  float t = vS.x * p * mix(1.0, smoothstep(0.30, 0.72, n + 0.18 * p) * 1.9, 0.25 + 0.65 * vS.z);
  gl_FragColor = vec4(vC, 1.0 - exp(-t * smoothstep(0.0, 0.004 + 0.5 * vQ.w, lib(vW))));
}`
  });
}

export class Fumo {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = [['iP', 4], ['iV', 4], ['iS', 3]].map(([n, k]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
    g.instanceCount = 0; this.mesh = new THREE.Mesh(g, materiale()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; scene.add(this.mesh);
    this.L = []; this.m = 0; this.wait = 0; this.thW = 0; this.film = 0; this.cold = 1; this.wind = [0.22, -0.12]; this.p = new THREE.Vector3(); this.d = new THREE.Vector3(); this.q = new THREE.Vector3();
  }
  // motore appena preso o acceso: freddo
  freddo(k = 1) { this.cold = k; this.film = 0.03 * k; }
  // ingombri della motosega (sistema della barra): lunghezza e mezza altezza della barra, scatola del corpo macchina
  moto(L, h, a, b) { U.bar.value.set(L, h); U.b0.value.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); U.b1.value.set((b[0] - a[0]) / 2, (b[1] - a[1]) / 2, (b[2] - a[2]) / 2); }
  // M: sistema della barra nel mondo; m: scheda della motosega (marmitta, cc); ne giri al minuto, th gas (0-1); fuori(p, r): spinge il
  // punto fuori dal legno e restituisce la normale, o null; T: tronco [quota dell'asse, raggio, verticale, estremi]
  tick(dt, M, m, ne, th, fuori, T) {
    if (!(dt > 0)) return;
    const h = Math.min(dt, 0.05), s = m.cc / 59, on = ne > 700;
    if (on) {
      this.cold *= Math.exp(-h * (1 / 50 + th / 18));
      this.thW += (th - this.thW) * Math.min(1, h / 0.05);
      const w = this.thW, cap = (0.035 + 0.09 * this.cold) * s; let out = s * (0.0012 + 0.0068 * w * ne / 9750 + this.cold * (0.027 + 0.045 * w));
      if (w < 0.25) this.film += (cap - this.film) * Math.min(1, h / 5); else { const e = this.film * Math.min(1, h / 0.22 * w); this.film -= e; this.m += e; }
      this.m += out * h; this.wait += h;
      const V = m.cc * 1e-6 * ne / 60 * (0.25 + 0.55 * w) * (1.7 + 0.8 * w), d0 = 0.018 * Math.sqrt(s), u0 = Math.min(90, V / (2.6e-4 * s)), gap = w > 0.4 ? 0.024 : 0.07;
      if (this.wait >= gap) {
        const a = m.marmitta; this.p.fromArray(a.p).applyMatrix4(M); this.d.fromArray(a.d).transformDirection(M);
        const n = Math.min(4, Math.max(1, Math.round(this.wait / gap))), K = 1.6 * d0 * u0;
        // lo sbuffo che quasi non si vedrebbe non si disegna: si somma al prossimo, finché non è una bava sottile
        if (this.m / n > 2e-5) {
          for (let i = 0; i < n; i++) {
            if (this.L.length >= N) this.L.shift();
            const j = () => (Math.random() - 0.5) * 0.3, dx = this.d.x + j(), dy = this.d.y + j(), dz = this.d.z + j(), l = Math.hypot(dx, dy, dz);
            const o = { x: this.p.x, y: this.p.y, z: this.p.z, dx: dx / l, dy: dy / l, dz: dz / l, X: 0.03, K: K * (0.75 + 0.5 * Math.random()), m: this.m / n * (0.6 + 0.8 * Math.random()), t: 0, r: 0.012, u: 0, sd: Math.random(), hot: 0.6 + 0.4 * w, wv: 0.7 + 0.6 * Math.random(), vx: 0, vy: 0, vz: 0 };
            this.L.push(o); this.vai(o, this.wait * (i + Math.random()) / n, fuori);
          }
          this.m = 0;
        } else this.m *= Math.exp(-this.wait / 0.4);
        this.wait = 0;
      }
    } else { this.m = this.wait = this.thW = 0; this.cold = 1 - (1 - this.cold) * Math.exp(-h / 900); } // spento si raffredda piano (un quarto d'ora, stima)
    if (!this.L.length) { this.mesh.geometry.instanceCount = 0; this.mesh.visible = false; return; }
    for (const o of this.L) this.vai(o, h, fuori);
    this.L = this.L.filter((o) => o.t < 3.8 && o.tau > 0.007);
    const [P, V, S] = this.A.map((a) => a.array); let k = 0;
    for (const o of this.L) {
      P.set([o.x, o.y, o.z, o.r], k * 4); V.set([o.vx, o.vy, o.vz, o.tau], k * 4);
      // esce sfumato, senza comparire di colpo
      S.set([o.tau * cl(o.t / 0.03, 0.15, 1) * cl((o.tau - 0.007) / 0.012, 0, 1) * cl((3.8 - o.t) / 1.6, 0, 1), o.sd, cl(o.t / 2.2, 0, 1)], k * 3); k++;
    }
    for (const a of this.A) { a.clearUpdateRanges(); a.addUpdateRange(0, k * a.itemSize); a.needsUpdate = true; }
    this.mesh.geometry.instanceCount = k; this.mesh.visible = k > 0;
    U.luF.value.fromArray(skyAt(0, 1, 0)).multiplyScalar(0.62); U.sI.value.copy(M).invert(); U.cil.value.set(T[0], T[1], T[2] ? 1 : 0, 0); U.ends.value.set(T[3], T[4]);
  }
  vai(o, h, fuori) {
    // la corsa del getto si calcola esatta: x² cresce di 2K al secondo
    const X1 = Math.sqrt(o.X * o.X + 2 * o.K * h), dX = X1 - o.X; o.X = X1; o.u = dX / Math.max(h, 1e-5); o.t += h;
    const e = 1 - Math.exp(-o.t * 1.6), up = 0.34 * o.hot * e * Math.exp(-o.t / 3), wx = this.wind[0] * e * o.wv, wz = this.wind[1] * e * o.wv;
    o.x += o.dx * dX + wx * h; o.y += o.dy * dX + up * h; o.z += o.dz * dX + wz * h; o.r = 0.012 + 0.21 * (o.X - 0.03) + 0.05 * Math.sqrt(o.t);
    o.vx = o.dx * o.u + wx; o.vy = o.dy * o.u + up; o.vz = o.dz * o.u + wz;
    const n = fuori && fuori(this.q.set(o.x, o.y, o.z), 0.35 * o.r);
    if (n) { o.x = this.q.x; o.y = this.q.y; o.z = this.q.z; const k = o.dx * n[0] + o.dy * n[1] + o.dz * n[2]; if (k < 0) { o.dx -= k * n[0]; o.dy -= k * n[1]; o.dz -= k * n[2]; const l = Math.hypot(o.dx, o.dy, o.dz); if (l > 0.05) { o.dx /= l; o.dy /= l; o.dz /= l; } o.K *= 1 - 0.55 * Math.min(1, -k); } }
    const L = Math.hypot(o.vx, o.vy, o.vz) * SHUT; o.tau = Math.min(1.6, o.m / (0.33 * Math.PI * o.r * o.r + 1.1 * o.r * L));
  }
  // legno che si scalda sotto una catena senza filo: fumo chiaro e lento, che esce dal solco. p: da dove, d: verso della catena, m: copertura (m²)
  legno(p, d, m, fuori) {
    this.ml = (this.ml || 0) + m; if (this.ml < 1.2e-4) return; if (this.L.length >= N) this.L.shift();
    const j = () => (Math.random() - 0.5) * 0.7, x = 0.5 * d.x + j(), y = 0.45 + 0.4 * d.y + 0.4 * Math.random(), z = 0.5 * d.z + j(), l = Math.hypot(x, y, z);
    this.L.push({ x: p.x, y: p.y, z: p.z, dx: x / l, dy: y / l, dz: z / l, X: 0.03, K: 0.02 + 0.03 * Math.random(), m: this.ml, t: 0, r: 0.012, u: 0, sd: Math.random(), hot: 0.7, wv: 0.7 + 0.6 * Math.random(), vx: 0, vy: 0, vz: 0 }); this.ml = 0;
  }
  via() { this.L.length = 0; this.m = 0; this.mesh.geometry.instanceCount = 0; this.mesh.visible = false; }
}
