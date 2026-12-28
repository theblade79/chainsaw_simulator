// Ombra a terra sotto il cielo coperto del bosco: per ogni punto del terreno, quanta luce del cielo coprono tronco, pali,
// pezzi, motosega e operatore. Niente sfocature a occhio: la luce arriva quasi tutta dall'apertura fra le chiome (misurata
// sulla foto HDR della scena con tools/cielo.py), e ogni oggetto è una capsula di cui si calcola la parte di luce coperta.
// Un tronco a 77 cm da terra toglie il 40% della luce sotto di sé, uno a 27 cm l'87%: larga e tenue in alto, stretta e scura
// vicino a terra.
import * as THREE from 'three';

const MAXC = 40;
// luce sul terreno nel piano delle pendenze (x/y, z/y): peso, centro e larghezza di due campane di Gauss (scarto entro il 3%
// su cilindri di raggio e altezza diversi)
const SKY_LOBI = [[0.883, -0.014, 0.023, 0.356], [0.117, -0.511, -0.422, 1.379]];
const f3 = (x) => x.toFixed(4);
const FRAG = `
uniform vec4 cA[${MAXC}], cB[${MAXC}], bordo, primo; uniform int nC; uniform vec3 box, fusto; varying vec2 vUv;
// area sotto la campana di Gauss fino a t (scarto 1,4e-4)
float gs(float t) { t = clamp(t, -9.0, 9.0); return 1.0 / (1.0 + exp(-t * (1.5976 + 0.070565 * t * t))); }
void main() {
  vec2 P = box.xy + (vUv * 2.0 - 1.0) * box.z; float V = 1.0;
  for (int i = 0; i < ${MAXC}; i++) {
    if (i >= nC) break;
    vec4 A = cA[i], B = cB[i]; float tr = 1.0; if (A.w > 5.0) { tr = 0.4; A.w -= 10.0; B.w -= 10.0; } float ra = abs(A.w), rb = abs(B.w), ya = max(A.y, 0.012), yb = max(B.y, 0.012);
    // la capsula vista da P, nel piano delle pendenze: una striscia da a a b
    vec2 a = (A.xz - P) / ya, b = (B.xz - P) / yb, d = b - a; float L = length(d); vec2 e = L > 1e-3 ? d / L : vec2(1.0, 0.0), n = vec2(-e.y, e.x);
    // altezza e raggio nel punto della striscia più vicino allo zenit, da cui viene più luce
    float l = clamp(-dot(a, e) / max(L, 1e-3), 0.0, 1.0), iy = mix(1.0 / ya, 1.0 / yb, l), h = 1.0 / iy, r = mix(ra, rb, l / yb * h);
    float q = dot(a, n), s = min(r / (h * sqrt(1.0 + q * q)), 0.995), t = s / sqrt(1.0 - s * s), u0 = 1.0 + q * t, u1 = 1.0 - q * t;
    float lo = u0 > 0.02 ? (q - t) / u0 : -60.0, hi = u1 > 0.02 ? (q + t) / u1 : 60.0;
    // estremi tondi, o tagliati in piano (raggio negativo): un ceppo in piedi ha tutto il bordo di sopra che copre, un tronco
    // coricato visto lungo l'asse niente
    vec3 ax = B.xyz - A.xyz; float g = dot(ax.xz, e) / max(length(ax), 1e-4), fe = sqrt(max(0.0, 1.0 - g * g));
    float t0 = dot(a, e) - (A.w > 0.0 ? 0.85 : fe) * ra / ya, t1 = dot(b, e) + (B.w > 0.0 ? 0.85 : fe) * rb / yb, F = 0.0;
${SKY_LOBI.map(([w, x, z, s]) => `    { vec2 c = vec2(${f3(x)}, ${f3(z)}); float cn = dot(c, n), ce = dot(c, e); F += ${f3(w)} * (gs((hi - cn) * ${f3(1 / s)}) - gs((lo - cn) * ${f3(1 / s)})) * (gs((t1 - ce) * ${f3(1 / s)}) - gs((t0 - ce) * ${f3(1 / s)})); }`).join('\n')}
    V *= 1.0 - tr * clamp(F, 0.0, 1.0);
  }
  // fusto in piedi: uno spicchio di cielo largo quanto lo si vede da P, dal suolo fino alla chioma
  if (fusto.z > 0.0) V *= 1.0 - asin(min(1.0, fusto.z / max(length(P - fusto.xy), 1e-3))) / 3.1416;
  // un po' di luce torna dal terreno e dalla corteccia
  V = 0.03 + 0.97 * V;
  // Ai bordi del riquadro l'ombra sfuma. Un secondo riquadro segue chi si allontana e fa solo la parte che il primo non fa più:
  // dove si sovrappongono l'ombra è quella di uno solo
  if (bordo.w > 0.0) { vec2 q = abs(P - bordo.xy); V = pow(V, 1.0 - smoothstep(bordo.z, bordo.w, max(q.x, q.y))); }
  if (primo.w > 0.0) { vec2 q = abs(P - primo.xy); V = pow(V, smoothstep(primo.z, primo.w, max(q.x, q.y))); }
  float k = 1.0 - V, k2 = k * k;
  // r: luce che resta (lineare, per i trucioli). a: quanto si scurisce la foto del terreno a schermo, con la resa AgX della scena
  gl_FragColor = vec4(V, 0.0, 0.0, 1.0 - pow(V, 0.46 + 0.04 * k + 0.3 * k2 * k2));
}`;

export class OmbraCielo {
  constructor() {
    this.A = Array.from({ length: MAXC }, () => new THREE.Vector4()); this.B = Array.from({ length: MAXC }, () => new THREE.Vector4()); this.n = 0;
    this.mat = new THREE.ShaderMaterial({ uniforms: { cA: { value: this.A }, cB: { value: this.B }, nC: { value: 0 }, box: { value: new THREE.Vector3(0, 0, 2) }, fusto: { value: new THREE.Vector3() }, bordo: { value: new THREE.Vector4() }, primo: { value: new THREE.Vector4() } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FRAG });
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); q.frustumCulled = false; this.scene.add(q);
  }
  clear() { this.n = 0; const u = this.mat.uniforms; u.fusto.value.set(0, 0, 0); u.bordo.value.set(0, 0, 0, 0); u.primo.value.set(0, 0, 0, 0); }
  // capsula da a a b; raggio negativo = estremo piano; raggio + 10 = fronda, che copre il 40% della luce
  add(a, b, ra, rb = ra) { if (this.n < MAXC) { this.A[this.n].set(a.x, a.y, a.z, ra); this.B[this.n++].set(b.x, b.y, b.z, rb); } }
  draw(renderer, target, cx, cz, hw) {
    const u = this.mat.uniforms; u.nC.value = this.n; u.box.value.set(cx, cz, hw);
    renderer.setRenderTarget(target); renderer.render(this.scene, this.cam); renderer.setRenderTarget(null);
  }
}
