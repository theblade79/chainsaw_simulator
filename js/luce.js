// Luce del cielo e rumori comuni ai materiali più disegnati (trucioli, terreno, corteccia)
import * as THREE from 'three';

// Il cielo della scena è sempre lo stesso (nuvoloso, senza sole diretto). Per i materiali opachi, invece di rifare per ogni
// punto il calcolo completo dell'illuminazione (come per la motosega e il legno tagliato), si usa la luce del cielo misurata una
// volta sola su un materiale opaco in 106 direzioni e approssimata con armoniche sferiche fino al secondo grado (scarto medio
// 2,4%; tools/luce.py). Ordine: costante, x, y, z, y², xy, zy, x²−z², xz
const SKY = [[0.2022, 0.2132, 0.2413], [-0.035, -0.0365, -0.0418], [0.3872, 0.4361, 0.5576], [-0.0035, -0.0032, -0.0012], [0.2672, 0.2924, 0.3646], [-0.0239, -0.0282, -0.0371], [0.0163, 0.0196, 0.0273], [-0.0045, -0.005, -0.0061], [0.0205, 0.0217, 0.0261]];
// quando la scena gira attorno al fusto abbattuto gira anche il cielo: (cos, sin) dell'angolo
export const TURN = { skR: { value: new THREE.Vector2(1, 0) } };
export function skyTurn(f) { TURN.skR.value.set(Math.cos(f), Math.sin(f)); }
// luce diffusa (albedo 1) su una superficie rivolta verso (x, y, z)
export const skyAt = (x0, y, z0) => { const { x: c, y: s } = TURN.skR.value, x = c * x0 - s * z0, z = s * x0 + c * z0, b = [1, x, y, z, y * y, x * y, z * y, x * x - z * z, x * z]; return [0, 1, 2].map((q) => Math.max(0, SKY.reduce((a, k, i) => a + k[q] * b[i], 0))); };
const v3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(', ')})`;
export const SKY_GLSL = `
uniform vec2 skR;
vec3 skyD(vec3 n) { n = vec3(skR.x * n.x - skR.y * n.z, n.y, skR.y * n.x + skR.x * n.z); return max(vec3(0.0), ${v3(SKY[0])} + ${v3(SKY[1])} * n.x + ${v3(SKY[2])} * n.y + ${v3(SKY[3])} * n.z + ${v3(SKY[4])} * n.y * n.y + ${v3(SKY[5])} * n.x * n.y + ${v3(SKY[6])} * n.z * n.y + ${v3(SKY[7])} * (n.x * n.x - n.z * n.z) + ${v3(SKY[8])} * n.x * n.z); }
`;
// Aghi e foglie: la luce del cielo nei vertici invece che in ogni punto. In una chioma le foto dei rametti si coprono decine di volte e ogni punto deve costare
// poco; ogni rametto ha comunque una luce sola. sh: shader di un MeshBasicMaterial con i colori per copia. Il verso medio è quello della chioma: in fuori e in su
export function luceFoglie(sh) {
  Object.assign(sh.uniforms, TURN); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + SKY_GLSL).replace('#include <begin_vertex>', `#include <begin_vertex>
  vColor.rgb *= skyD(normalize(mat3(modelMatrix) * normalize(vec3(normalize(instanceMatrix[3].xy + 1e-4) * 0.75, 0.65) + 0.35 * normalize((instanceMatrix * vec4(normal, 0.0)).xyz))));`);
}
// per calcolare il colore finale nei vertici: dal valore lineare a quello dello schermo (stessa resa AgX del resto della scena)
export const VERT_LIGHT = THREE.ShaderChunk.tonemapping_pars_fragment + SKY_GLSL + `
vec3 shown(vec3 c) { c = AgXToneMapping(c); return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }`;

// Rumore a macchie da una piastrella di numeri a caso (una lettura) invece che da quattro seni per punto
const N = 256, RND = new Uint8Array(N * N);
{ let sd = 12345; for (let i = 0; i < N * N; i++) { sd = (sd * 16807) % 2147483647; RND[i] = sd / 2147483647 * 255; } }
const tile = (d, n, mip) => { const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = !!mip; t.needsUpdate = true; return t; };
let VT = null, FT = null;
export const noiseTile = () => VT || (VT = tile(RND, N));
export const VN_GLSL = 'uniform sampler2D vnT; float vn2(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return texture2D(vnT, (i + f + 0.5) / 256.0).r; }';
// Quattro ottave dello stesso rumore già sommate (0,5 + 0,25 + 0,125 + 0,125) in una piastrella di 16 unità: una lettura invece
// di quattro. Le scale delle ottave sono 1, 2, 4 e 8, così la piastrella si ripete senza salti
export function fbmTile() {
  if (FT) return FT;
  const d = new Uint8Array(N * N), at = (x, y) => RND[((y & 255) << 8) | (x & 255)];
  const vn = (x, y, m, o) => { let i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const i1 = (i + 1) % m + o, j1 = (j + 1) % m + o; i = i % m + o; j = j % m + o; const a = at(i, j), b = at(i, j1); return a + (at(i1, j) - a) * f + (b + (at(i1, j1) - b) * f - a - (at(i1, j) - a) * f) * g; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + 0.5) / 16, v = (y + 0.5) / 16; d[y * N + x] = 0.5 * vn(u, v, 16, 0) + 0.25 * vn(2 * u, 2 * v, 32, 20) + 0.125 * vn(4 * u, 4 * v, 64, 60) + 0.125 * vn(8 * u, 8 * v, 128, 125); }
  return (FT = tile(d, N, true));
}
// La corteccia legge già molte immagini e tanti telefoni ne accettano al massimo 16 per materiale: questi due rumori stanno nei canali rimasti
// liberi del disturbo della corteccia (nz, vedi bosco.js), con lo stesso risultato
export const rumori = () => [fbmTile().image.data, RND];
export const FBM_NZ = 'float fbm2(vec2 p) { return texture2D(nz, p / 16.0).b; }';
export const VN_NZ = 'float vn2(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return textureLod(nz, (i + f + 0.5) / 256.0, 0.0).a; }';
