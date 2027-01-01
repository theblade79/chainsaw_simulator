// Come si muove davvero chi cammina: bacino, busto, braccia e piedi, istante per istante del passo.
//
// Ricavato da registrazioni di persone vere con marcatori addosso (archivio di Carnegie Mellon, soggetti 7, 8, 12, 16, 35, 36, 39, 49 e 69): 55 cicli
// di passo fra 0,7 e 1,6 m/s e 373 voli del piede, fra cui molti giri stretti in tre metri e qualche passo su terreno irregolare. Non si riproduce una
// registrazione: per ogni parte del corpo c'è la curva media lungo il ciclo e quanto cambia con la velocità (prime sei armoniche), destra e sinistra rese uguali.
// The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
//
// fase: 0 il tacco sinistro tocca terra, 0,5 il destro. Assi di chi cammina: x a sinistra, y in su, z avanti
const TAU = 2 * Math.PI, cl = (x, a, b) => Math.min(b, Math.max(a, x));
// canali: bacino x y z (cm), bacino e busto imbardata, beccheggio, rollio (gradi), omero sinistro x y z, avambraccio sinistro x y z (versi). Per ognuno media e
// sei armoniche (coseno, seno) a 1 m/s, poi di quanto cambiano per ogni m/s in più
const CO = [[[0,-.85,1.33,0,0,-.02,-.03,0,0,.02,.02,0,0], [0,0,0,-.79,-.35,0,0,.17,-.22,0,0,-.02,-.07], [0,0,0,-1.25,.45,0,0,-.16,-.28,0,0,-.06,-.13], [0,-4.75,-3.95,0,0,-.26,-.09,0,0,-.17,-.25,0,0], [0,0,0,.94,.77,0,0,.14,-.01,0,0,.04,0], [0,-4.72,2.14,0,0,-.54,-.64,0,0,.14,.01,0,0], [0,1.4,-1.88,0,0,-.54,-.06,0,0,-.05,-.16,0,0], [0,0,0,.87,.07,0,0,.23,.21,0,0,.03,.14], [0,-1.08,-.67,0,0,.26,.07,0,0,.04,.04,0,0], [.0549,-.057,-.004,.0091,-.0105,.0011,.0023,.0015,-.0007,.0002,.0011,-.0014,.0004], [-.9762,.0094,.0018,.0079,.0048,-.0007,.0012,.0012,.0007,.0001,.0003,.0003,.0008], [-.1294,-.1282,-.0073,.0102,-.0175,-.0049,-.0002,-.0019,-.0011,-.0005,-.0015,-.0017,-.0034], [.1025,.0102,.0049,-.0074,-.0028,.0018,-.0008,-.0023,.0001,.0009,.001,.0008,-.0016], [-.8938,-.0854,-.0182,.0314,-.0013,-.0044,.001,-.0006,-.0017,.0005,.0008,-.0011,-.0009], [.3582,-.2009,-.0509,.0274,-.0439,-.0004,-.0006,.0001,-.0025,.0015,.0011,-.003,-.0019]],
  [[0,1.17,-.89,0,0,.14,-.09,0,0,.01,-.01,0,0], [0,0,0,-.23,-1.75,0,0,.12,.03,0,0,-.05,.06], [0,0,0,.75,.88,0,0,-.22,.3,0,0,-.06,.03], [0,-3.1,1.58,0,0,-1.67,.87,0,0,-.52,.22,0,0], [0,0,0,-.34,-.95,0,0,-.01,.02,0,0,-.23,-.16], [0,1.05,.12,0,0,-1.26,.55,0,0,-.22,-.55,0,0], [0,2.33,4.83,0,0,-.58,1.31,0,0,-.36,-.06,0,0], [0,0,0,-.38,.19,0,0,-.08,-.76,0,0,-.04,-.18], [0,-.25,-4.57,0,0,.54,-.35,0,0,.05,-.07,0,0], [-.0488,-.0965,-.1216,.0042,.0286,.0038,-.0098,-.0079,-.0038,.0022,-.0004,.0023,-.0015], [.0702,.0079,.0132,.0837,.0451,-.0092,.0029,.0041,.0038,-.0003,-.002,.001,-.001], [.1443,-.4807,-.1543,.0189,-.0086,-.0237,-.0115,.0097,.0101,-.0063,.0021,-.0013,.007], [-.0549,.0601,.0247,-.0222,-.0375,.0015,-.0086,.0074,-.0006,.0013,-.0012,-.0023,.0015], [.2437,-.3206,-.163,.154,.1978,.0092,-.0054,-.0082,-.0061,-.004,-.0024,.0025,.0046], [-.0786,-.7557,-.3761,-.0893,.0284,.0449,.0489,.0031,.0013,-.003,-.0089,.0099,.0042]]];
// volo di un piede, dalla punta che comincia a muoversi alla pianta ferma (21 istanti): strada fatta, altezza della punta (cm), quanto passa in fuori (cm), tallone alzato (gradi);
// pre: il tallone che si alza nei 0,35 s prima, post: la punta che scende nei 0,16 s dopo. l: quanto si sposta quel piede (m)
const VOLI = [{ v: .62, l: .85, e: [0,.005,.014,.029,.055,.102,.159,.226,.3,.386,.475,.571,.66,.753,.836,.912,.963,.985,.994,.998,1], h: [0,.6,1.2,2,3,4.2,5,5,4.7,3.9,2.9,2.1,1.5,1.3,1.4,1.9,2.5,2.5,1.8,.8,0], la: [0,.3,.8,1.3,1.6,1.9,2.2,3.1,4.1,4.9,5.3,5.8,6.1,5.4,4.6,3.4,2.6,2,1.1,.4,0], pi: [17,24,33,43,49,48,46,41,35,29,22,15,8,2,-4,-10,-13,-13,-11,-8,-4], pre: [-.9,-.3,.4,1.2,2.6,5,9.4,17], post: [-4,-3.4,-2.3,-2.1,-2] },
  { v: .81, l: 1.05, e: [0,.007,.018,.035,.063,.11,.173,.246,.327,.41,.499,.588,.677,.765,.846,.911,.953,.977,.986,.993,1], h: [0,.6,1.1,1.9,3.4,5,6,6.1,5.4,4.4,3,2,1.4,1.2,1.6,2.9,3.6,3.2,2.1,.8,0], la: [0,0,.2,.7,1.1,1.5,1.7,2,2.2,2.3,2.6,2.8,2.7,2.9,2.7,2.5,2.1,1.8,1.1,.3,0], pi: [19,28,38,48,55,55,52,48,40,32,22,13,5,-2,-8,-15,-19,-18,-15,-9,-5], pre: [-.8,-.2,.3,1.3,3.1,5.8,10.6,19.3], post: [-5,-3.2,-2.4,-1.8,-1.5] },
  { v: 1.14, l: 1.36, e: [0,.005,.013,.03,.053,.101,.163,.239,.318,.399,.483,.573,.661,.75,.834,.903,.951,.974,.983,.994,1], h: [0,.7,1.4,2.4,4.2,6.3,7.6,7.5,6.8,5.6,4.1,2.9,2,1.5,2.4,4.2,5.2,4.4,2.4,.9,0], la: [0,0,0,.2,.7,1.2,1.3,1.4,1.5,1.6,1.8,2.2,2.7,3.2,3.2,2.8,2.2,1.6,.8,.4,0], pi: [18,27,40,52,60,60,59,54,46,36,26,16,6,-2,-10,-20,-26,-24,-17,-10,-6], pre: [-.7,-.2,.3,1.1,2.6,4.8,9.7,18.4], post: [-5.9,-3.4,-2.1,-1.4,-1.1] },
  { v: 1.49, l: 1.54, e: [0,.006,.015,.032,.069,.126,.192,.267,.347,.425,.508,.593,.679,.763,.838,.9,.945,.969,.985,.996,1], h: [0,.5,1.3,2.6,5.4,7,7.7,7.5,6.5,5.1,3.7,2.8,2.3,2.3,3.5,5.7,7.1,6.3,3.1,.9,0], la: [0,.4,1.5,2.9,4,3.7,3.8,3.7,3.7,3.6,3.6,3.3,3.4,3.3,3.3,2.7,1.5,.6,.3,.1,0], pi: [27,40,57,64,67,68,68,61,51,40,27,15,2,-9,-18,-27,-31,-30,-21,-10,-4], pre: [-1,-.4,.4,1.6,4.5,9.2,15.4,27.4], post: [-4.4,-1.9,-1.1,-.7,-.3] }];
export const TOCCA = 0.83; // a che punto del volo il tacco tocca terra
export const PRE = 0.35, POST = 0.16;
// durata di un passo (mezzo ciclo, s) alla velocità v: 0,67 s a 65 cm al secondo, 0,56 a 1,17 m/s, 0,49 a 1,5
export const durata = (v) => 0.8 - 0.205 * cl(v, 0.4, 1.6);

// out: { bac: [x, y, z] in metri, pel e tor: [imbardata, beccheggio, rollio] in gradi, L e R: { u, f } versi di omero e avambraccio }. k: quanto (0 fermo, 1 cammina)
export function corpo(fase, v, k, out) {
  const d = cl(v, 0.6, 1.5) - 1, c = (i, f) => { const A = CO[0][i], B = CO[1][i]; let s = 0; for (let h = 1; h <= 6; h++) { const a = TAU * h * f, j = 2 * h - 1; s += (A[j] + d * B[j]) * Math.cos(a) + (A[j + 1] + d * B[j + 1]) * Math.sin(a); } return s; }, m = (i) => CO[0][i][0] + d * CO[1][i][0];
  for (let i = 0; i < 3; i++) { out.bac[i] = 0.01 * k * c(i, fase); out.pel[i] = k * c(3 + i, fase); out.tor[i] = k * c(6 + i, fase); }
  for (const s of 'LR') { const f = s === 'L' ? fase : fase + 0.5, g = s === 'L' ? 1 : -1, o = out[s]; for (const [q, i] of [[o.u, 9], [o.f, 12]]) { for (let j = 0; j < 3; j++) q[j] = m(i + j) + k * c(i + j, f); q[0] *= g; const l = Math.hypot(q[0], q[1], q[2]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; } }
  return out;
}
// Quello che si porta davanti a sé con le due mani va con le spalle: di lato, avanti e girato (metri, gradi). L'altezza la dà il bacino
export const portato = (an) => ({ x: an.bac[0] - 0.5 * Math.sin(an.tor[2] * TAU / 360), z: 0.7 * an.bac[2], yaw: 0.85 * an.tor[0] });
export const vuoto = () => ({ bac: [0, 0, 0], pel: [0, 0, 0], tor: [0, 0, 0], L: { u: [0, -1, 0], f: [0, -1, 0] }, R: { u: [0, -1, 0], f: [0, -1, 0] }, k: 0 });

const in1 = (A, x) => { const q = cl(x, 0, 1) * (A.length - 1), i = Math.min(A.length - 2, Math.floor(q)), f = q - i, a = A[Math.max(0, i - 1)], b = A[i], c = A[i + 1], d = A[Math.min(A.length - 1, i + 2)]; return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
const fra = (l, f) => { const V = VOLI; let i = 0; while (i < V.length - 2 && l > V[i + 1].l) i++; const k = cl((l - V[i].l) / (V[i + 1].l - V[i].l), 0, 1), a = f(V[i]); return k > 0 ? a + (f(V[i + 1]) - a) * k : a; };
// quanto un passo corto è in piccolo: sotto gli 85 cm il piede si alza e si piega di meno
const corto = (l) => cl(0.25 + 0.75 * l / 0.85, 0.3, 1);
// con lo stivale il tacco tocca terra 21 cm dietro la punta: con la punta alla quota vera il piede pende di un terzo in meno
const tacco = (p) => p < 0 ? 0.65 * p : p;
// piede in volo, a k (0-1) del volo, per uno spostamento di l metri: { e strada fatta 0-1, h m, la m, pi gradi }
export const volo = (l, k) => { const s = corto(l); return { e: cl(fra(l, (q) => in1(q.e, k)), 0, 1), h: 0.01 * s * Math.max(0, fra(l, (q) => in1(q.h, k))), la: 0.01 * s * Math.max(0, fra(l, (q) => in1(q.la, k))), pi: tacco(s * fra(l, (q) => in1(q.pi, k))) }; };
// tallone che si alza prima di staccarsi (t secondi prima, da PRE a 0) e punta che si posa dopo (t secondi dopo)
export const prima = (l, t) => t >= PRE ? 0 : corto(l) * Math.max(0, fra(l, (q) => in1(q.pre, 1 - t / PRE)));
export const dopo = (l, t) => t >= POST + 0.06 ? 0 : tacco(corto(l) * fra(l, (q) => in1(q.post, t / POST))) * (t > POST ? 1 - (t - POST) / 0.06 : 1);
