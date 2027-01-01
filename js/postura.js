// Chi si china a lavorare a terra: quanto si piega, dove sta il bacino e dove devono stare i piedi perché non cada in avanti.
//
// Misurato su persone che raccolgono e posano qualcosa a terra (archivio di Carnegie Mellon, soggetti 26 e 69, dieci gesti): il torace arriva a 95-120 gradi, metà della
// piega la fa il bacino; il bacino scende di 5-9 cm (le ginocchia si piegano di 30-50 gradi) e arretra di 6-9 cm, così il baricentro resta 6-9 cm davanti alle caviglie, sulla
// pianta del piede. Per scendere ci mettono 1,1-1,3 s, e cominciano mezzo secondo prima di aver finito di camminare. Prima i piedi stavano sotto il bacino, 25 cm troppo indietro:
// nessuno sta in piedi così.
// Parti del corpo e loro peso: De Leva 1996. q: i 16 numeri della postura (operatore.js)
import * as THREE from 'three';
const V = THREE.Vector3, RD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), _m = new THREE.Matrix4(), _u = new V();
const [PX, PZ, PH, YAW, LEAN, SIDE, TWIST, , EL, ER, , , LA, LF, RA, RF] = [...Array(16).keys()];
export const KG = 82;
export const fw = (y) => new V(Math.sin(y * RD), 0, Math.cos(y * RD)), lf = (y) => new V(Math.cos(y * RD), 0, -Math.sin(y * RD));

// dove stanno spalle, collo e testa nella postura q
export function busto(O, q) {
  const H0 = O.H0, M = O.chest(q, new THREE.Matrix4()), at = (k) => H0[k].clone().sub(H0.Spine2).applyMatrix4(M), nec = at('Neck'), su = new V().setFromMatrixColumn(M, 1);
  return { M, nec, tes: nec.clone().addScaledVector(su, 0.17), L: at('L UpperArm'), R: at('R UpperArm'), bac: new V(q[PX], q[PH], q[PZ]) };
}
// baricentro. W: dove stanno i polsi { L, R } (null: le braccia pendono); cav: a metà fra le caviglie; cari: cose portate [{ kg, p }]
export function baricentro(O, q, W = null, cav = null, cari = []) {
  const b = busto(O, q), C = new V(); let m = 0; const add = (k, p) => { C.addScaledVector(p, k); m += k; };
  add(0.4346, b.bac.clone().lerp(b.nec, 0.52)); add(0.0694, b.tes); for (const s of 'LR') { const w = W && W[s] ? W[s] : b[s].clone().add(new V(0, -0.52, 0)); add(0.0494, b[s].clone().lerp(w, 0.42)); }
  const k = cav || new V(q[PX], 0.1, q[PZ]), an = b.bac; add(0.2832, an.clone().lerp(k, 0.21)); add(0.0866, an.clone().lerp(k, 0.72)); add(0.0274, _u.copy(k).addScaledVector(fw(q[YAW]), 0.05).clone()); for (const c of cari) add(c.kg / KG, c.p); return C.divideScalar(m);
}
// piedi per una postura: caviglie 7,5 cm dietro il baricentro, larghe 2 a, una più avanti dell'altra di 2 s (la sinistra se s > 0). Punte degli stivali
const PUNTA = 0.138;
export function piedi(C, yaw, a = 0.15, s = 0.05) { const f = fw(yaw), l = lf(yaw), F = {}; for (const k of 'LR') { const g = k === 'L' ? 1 : -1, p = C.clone().addScaledVector(f, -0.075 + PUNTA + g * s).addScaledVector(l, g * a); F[k] = { x: p.x, z: p.z, d: yaw + 11 * g }; } return F; }
// e i numeri della postura che li descrivono
function segna(q, F) { const f = fw(q[YAW]), l = lf(q[YAW]); for (const [k, a, b] of [['L', LA, LF], ['R', RA, RF]]) { const dx = F[k].x - q[PX], dz = F[k].z - q[PZ]; q[a] = dx * l.x + dz * l.z; q[b] = dx * f.x + dz * f.z; } return q; }
// bacino di chi sta dritto su quei piedi
export function ritto(F, yaw, base) { const f = fw(yaw), q = Float64Array.from(base), x = (F.L.x + F.R.x) / 2 - f.x * (PUNTA - 0.055), z = (F.L.z + F.R.z) / 2 - f.z * (PUNTA - 0.055); q[PX] = x; q[PZ] = z; q[YAW] = yaw; return segna(q, F); }

// Chinarsi con le mani in W (Vector3, a metà fra le due), guardando verso yaw. semi: metà distanza fra le mani; braccio: quanto sono distese (m dalla spalla al polso, 0,57 al massimo); av: quanto
// arrivano in avanti (gradi dalla verticale); a, s: piedi; lato: busto di lato. base: postura di partenza. Restituisce { q postura, F piedi, su in piedi sugli stessi piedi }
export function chino(O, { W, yaw, semi = 0.13, braccio = 0.51, av = 13, a = 0.16, s = 0.05, lato = 0, torci = 0, base, cari = [] }) {
  const q = Float64Array.from(base), f = fw(yaw), l = lf(yaw), y = W.y + braccio * Math.cos(av * RD); q[YAW] = yaw; q[SIDE] = lato; q[TWIST] = torci; q[EL] = q[ER] = 24; let b = null;
  for (let h = 0.872; h > 0.5; h -= 0.02) {
    q[PH] = h; let p = 4, r = 112; for (let i = 0; i < 18; i++) { q[LEAN] = (p + r) / 2; b = busto(O, q); if ((b.L.y + b.R.y) / 2 > y) p = q[LEAN]; else r = q[LEAN]; }
    // più si china più le ginocchia si piegano
    if (q[LEAN] < 109 && h <= 0.885 - 0.085 * clamp((q[LEAN] - 30) / 70, 0, 1)) break;
  }
  const m = b.L.clone().add(b.R).multiplyScalar(0.5); q[PX] += W.x - f.x * braccio * Math.sin(av * RD) - m.x; q[PZ] += W.z - f.z * braccio * Math.sin(av * RD) - m.z;
  const P = { L: W.clone().addScaledVector(l, semi), R: W.clone().addScaledVector(l, -semi) }; let F = null, C = null; for (let i = 0; i < 3; i++) { const cav = F ? new V((F.L.x + F.R.x) / 2, 0.1, (F.L.z + F.R.z) / 2).addScaledVector(f, -PUNTA) : null; C = baricentro(O, q, P, cav, cari); F = piedi(C, yaw, a, s); }
  segna(q, F); return { q, F, su: ritto(F, yaw, base), C };
}

// Postura per arrivare con le mani in W (a metà fra le due) coi piedi già fermi in F, restando in equilibrio: il bacino si mette dove il baricentro cade 7,5 cm davanti alle caviglie, e si
// cerca quanto piegarsi perché le braccia ci arrivino comode. sta: quanto pesa ogni scelta (gomiti quasi distesi, ginocchia come chi si china davvero)
// evita: fusto [x, z, raggio] in cui testa e petto non devono entrare: se serve ci si accovaccia invece di piegarsi
export function arriva(O, { W, F, yaw, base, semi = 0.13, braccio = 0.5, lato = 0, torci = 0, cari = [], evita = null }) {
  const f = fw(yaw), l = lf(yaw), q = Float64Array.from(base), P = { L: W.clone().addScaledVector(l, semi), R: W.clone().addScaledVector(l, -semi) }, cav = new V((F.L.x + F.R.x) / 2, 0.1, (F.L.z + F.R.z) / 2).addScaledVector(f, -PUNTA); q[YAW] = yaw; q[SIDE] = lato; q[TWIST] = torci; q[EL] = q[ER] = 24;
  let best = 1e9, bq = null; const prova = (L, h) => {
    q[PH] = h; q[LEAN] = L; q[PX] = cav.x; q[PZ] = cav.z; for (let i = 0; i < 2; i++) { const c = baricentro(O, q, P, cav, cari), e = (c.x - cav.x) * f.x + (c.z - cav.z) * f.z - 0.075; q[PX] -= f.x * e; q[PZ] -= f.z * e; }
    const b = busto(O, q), S = b.L.add(b.R).multiplyScalar(0.5), d = S.distanceTo(W), x = (q[PX] - cav.x) * f.x + (q[PZ] - cav.z) * f.z, leg = Math.hypot(x, h - 0.102), nat = 0.885 - 0.085 * clamp((L - 30) / 70, 0, 1); let c = 30 * (d - braccio) ** 2 + 2.2 * (h - nat) ** 2 + 0.00002 * L * L; if (d > 0.545) c += 400 * (d - 0.545) ** 2; if (leg > 0.81) c += 600 * (leg - 0.81) ** 2; if (S.y < W.y + 0.12) c += 4 * (W.y + 0.12 - S.y) ** 2; if (evita) { for (const [p, r] of [[b.tes, 0.175], [b.nec, 0.15], [S, 0.13]]) { const m = evita[2] + r - Math.hypot(p.x - evita[0], p.z - evita[1]); if (m > 0) c += 260 * m * m + 0.4 * m; } } if (c < best) { best = c; bq = Float64Array.from(q); } return c;
  };
  for (let L = 6; L <= 114; L += 9) for (let h = 0.89; h > 0.5; h -= 0.055) prova(L, h); for (let g = 1; g <= 3; g++) { const L0 = bq[LEAN], h0 = bq[PH]; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) prova(clamp(L0 + i * 9 / 2 ** g, 4, 114), clamp(h0 + j * 0.055 / 2 ** g, 0.5, 0.895)); }
  return segna(bq, F);
}
// in piedi fermo, col bacino in (x, z): postura e piedi
export function diritto(x, z, yaw, base, a = 0.12, s = 0.03) { const f = fw(yaw), c = new V(x, 0, z).addScaledVector(f, 0.02); const F = piedi(c, yaw, a, s), q = Float64Array.from(base); q[PX] = x; q[PZ] = z; q[YAW] = yaw; return { q: segna(q, F), F, su: q }; }
