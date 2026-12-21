// Corpo: a malha do busto (MakeHuman, CC0) moldada pelo DNA do personagem.
// Tudo é feito na pose neutra, olhando para +z. A pose (giro da cabeça e do tronco) é aplicada no desenho.
import { idadeVisual, sorte } from '../../motor/retrato/dna.mjs';

const TIPOS = { float32: Float32Array, uint16: Uint16Array, int16: Int16Array };
export const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export async function carregarBase(raiz = new URL('../../retrato3d/', import.meta.url).href) {
  const [info, bin] = await Promise.all([fetch(raiz + 'busto.json').then(r => r.json()), fetch(raiz + 'busto.bin').then(r => r.arrayBuffer())]);
  const pega = n => { const [p, q, t] = info.buf[n]; return new TIPOS[t](bin, p, q); };
  const B = { info, pega, base: pega('base'), dono: pega('dono'), uv: pega('uv'), idx: pega('idx'), braco: pega('braco') };
  B.n = B.base.length / 3; topologia(B); mascaras(B); return B;
}

// Subdivisão de Catmull-Clark: guarda de onde vem cada ponto novo, para reaplicar rápido a cada rosto
function topologia(B) {
  const { dono, uv, idx, n } = B, quads = [], nq = idx.length / 6;
  for (let i = 0; i < idx.length; i += 6) quads.push([idx[i], idx[i + 1], idx[i + 2], idx[i + 5]]);
  const ar = new Map(), arestas = [], chave = (a, b) => a < b ? a * 65536 + b : b * 65536 + a;
  const cantosAr = new Map(), nUV = uv.length / 2, novoDono = Array.from(dono), novoUV = Array.from(uv), ix = [];
  quads.forEach((q, f) => { for (let k = 0; k < 4; k++) { const a = dono[q[k]], b = dono[q[(k + 1) % 4]], c = chave(a, b); if (!ar.has(c)) { ar.set(c, arestas.length); arestas.push([a, b, f, -1]); } else arestas[ar.get(c)][3] = f; } });
  const pF = n, pE = n + nq;
  quads.forEach((q, f) => {
    const cf = novoDono.length; novoDono.push(pF + f); novoUV.push((uv[q[0] * 2] + uv[q[1] * 2] + uv[q[2] * 2] + uv[q[3] * 2]) / 4, (uv[q[0] * 2 + 1] + uv[q[1] * 2 + 1] + uv[q[2] * 2 + 1] + uv[q[3] * 2 + 1]) / 4);
    const e = [0, 1, 2, 3].map(k => { const a = q[k], b = q[(k + 1) % 4], c = chave(a, b); if (!cantosAr.has(c)) { cantosAr.set(c, novoDono.length); novoDono.push(pE + ar.get(chave(dono[a], dono[b]))); novoUV.push((uv[a * 2] + uv[b * 2]) / 2, (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2); } return cantosAr.get(c); });
    for (let k = 0; k < 4; k++) { const a = q[k], b = e[k], d = e[(k + 3) % 4]; ix.push(a, b, cf, a, cf, d); }
  });
  const val = new Uint16Array(n), borda = new Uint8Array(n);
  for (const [a, b, , g] of arestas) { val[a]++; val[b]++; if (g < 0) borda[a] = borda[b] = 1; }
  Object.assign(B, { quads: Uint16Array.from(quads.flatMap(q => q.map(c => dono[c]))), arestas: Int32Array.from(arestas.flat()), val, borda, nq, ne: arestas.length, S: { dono: Uint16Array.from(novoDono), uv: Float32Array.from(novoUV), idx: Uint32Array.from(ix), n: n + nq + arestas.length } });
}
export function subdivide(B, V, nc = 3) {
  const { quads, arestas, val, borda, nq, ne, n } = B, R = new Float32Array((n + nq + ne) * nc), som = new Float32Array(n * nc), bor = new Float32Array(n * nc);
  for (let f = 0; f < nq; f++) for (let c = 0; c < nc; c++) { let s = 0; for (let k = 0; k < 4; k++) s += V[quads[f * 4 + k] * nc + c]; s /= 4; R[(n + f) * nc + c] = s; for (let k = 0; k < 4; k++) som[quads[f * 4 + k] * nc + c] += s; }
  for (let e = 0; e < ne; e++) {
    const a = arestas[e * 4], b = arestas[e * 4 + 1], f = arestas[e * 4 + 2], g = arestas[e * 4 + 3];
    for (let c = 0; c < nc; c++) {
      const m = (V[a * nc + c] + V[b * nc + c]) / 2; R[(n + nq + e) * nc + c] = g < 0 ? m : (m + (R[(n + f) * nc + c] + R[(n + g) * nc + c]) / 2) / 2;
      if (g < 0) { bor[a * nc + c] += V[b * nc + c]; bor[b * nc + c] += V[a * nc + c]; } som[a * nc + c] += m * 2; som[b * nc + c] += m * 2;
    }
  }
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { const v = V[i * nc + c], k = val[i]; R[i * nc + c] = !k ? v : borda[i] ? v * .75 + bor[i * nc + c] / 8 : (som[i * nc + c] / k + (k - 3) * v) / k; }
  return R;
}

// Regiões do rosto medidas na malha neutra: onde nasce cabelo, barba, o que é orelha, lábio
function mascaras(B) {
  const { base: V, n } = B, cA = B.pega('couroA'), couro = new Float32Array(n), orelha = new Float32Array(n), barba = new Float32Array(n), big = new Float32Array(n), labio = new Float32Array(n);
  const { i, d, e } = morfo(B, 'ear-scale-incr'); for (let k = 0; k < i.length; k++) orelha[i[k]] = suave(.02, .06, Math.hypot(d[k * 3], d[k * 3 + 1], d[k * 3 + 2]) * e);
  for (let k = 0; k < n; k++) {
    const x = Math.abs(V[k * 3]), y = V[k * 3 + 1], z = V[k * 3 + 2];
    // linha do cabelo: testa alta, têmpora, costeleta na frente da orelha, nuca
    const testa = 7.93 - .10 * suave(.3, .62, x), frente = z > .45 ? suave(testa - .07, testa + .07, y + .95 * Math.max(0, 1.22 - z) * suave(.42, .66, x)) : 1;
    couro[k] = y < 6.55 || orelha[k] > .4 ? 0 : frente * suave(6.62, 6.85, y + (z < 0 ? .12 : -.35 * suave(0, .5, z)));
    if (cA[k] > 45 && y > 7 && z > .9) couro[k] *= .5;
    const abaixo = suave(6.93, 6.76, y - .34 * suave(.42, .8, x) * suave(1.15, .5, z)), naFrente = suave(.12, .34, z), pescoco = suave(5.95, 6.14, y - .1 * suave(1.2, .6, z));
    labio[k] = suave(.33, .27, x) * suave(6.515, 6.54, y) * suave(6.755, 6.73, y) * suave(1.35, 1.42, z);
    barba[k] = abaixo * naFrente * pescoco * (1 - labio[k]) * (orelha[k] > .2 ? 0 : 1) * (z < .62 && x < .45 ? 0 : 1) * suave(6.86 + .25 * suave(.3, .6, x), 6.74 + .25 * suave(.3, .6, x), y);
    big[k] = suave(.36, .3, x) * suave(6.725, 6.745, y) * suave(6.88, 6.85, y) * suave(1.3, 1.38, z);
  }
  Object.assign(B, { couro, orelha, barba, bigode: big, labio });
  const ext = { mascaras: subdivide(B, Float32Array.from({ length: n * 5 }, (_, q) => [couro, orelha, barba, big, labio][q % 5][q / 5 | 0]), 5), base: subdivide(B, V) }; B.ext = ext;
}

// Modelo de roupa ou de adorno: o escolhido no editor (a, b, c...) ou, em "da pessoa", um que sai da semente
export const modelo = (ap, campo, n) => { const k = 'abcdef'.indexOf(ap[campo]); return ap[campo]?.length === 1 && k >= 0 ? k % n : Math.floor(sorte(ap.seed, campo) * n); };
// no oriente, o "chapéu de corte" é outro: asas de gaze, prancha com contas ou coroa de coque (esta não esconde o cabelo)
export const chapeuOriental = ap => ap.headgear === 'chapeu_corte' && ap.clothing_style === 'corte_oriental' ? modelo(ap, 'headgear_model', 3) + 1 : 0;
export const cobre = ap => chapeuOriental(ap) === 3 ? 'nenhum' : ap.headgear;

export function morfo(B, nome) { const e = B.info.morfos[nome]; return e === undefined ? null : { i: B.pega('i/' + nome), d: B.pega('d/' + nome), e }; }
function soma(B, V, nome, w) { if (Math.abs(w) < 1e-3) return; const m = morfo(B, nome); if (!m) return; const { i, d, e } = m, k = e * w; for (let q = 0; q < i.length; q++) { const p = i[q] * 3; V[p] += d[q * 3] * k; V[p + 1] += d[q * 3 + 1] * k; V[p + 2] += d[q * 3 + 2] * k; } }
// medida que cresce para um lado e diminui para o outro: par('nose-hump-decr','nose-hump-incr', -1..1)
const par = (B, V, nome, w, [a, b] = ['decr', 'incr']) => soma(B, V, `${nome}-${w < 0 ? a : b}`, Math.abs(w));

const ROSTO = { oval: { 'head-oval': .7 }, redondo: { 'head-round': .85, 'head-fat-incr': .15 }, quadrado: { 'head-square': .8 }, retangular: { 'head-rectangular': .8 }, triangular: { 'head-triangular': .75 }, coracao: { 'head-invertedtriangular': .75 }, diamante: { 'head-diamond': .85 }, fino: { 'head-rectangular': .2, 'head-scale-horiz-decr': .22, 'cheek-volume-decr': .28 } };
const MANDIBULA = { suave: { 'chin-bones-decr': .6, 'chin-width-decr': .15 }, media: {}, definida: { 'chin-bones-incr': .6, 'chin-prominent-incr': .15 }, larga: { 'chin-bones-incr': .7, 'chin-width-incr': .65 }, estreita: { 'chin-width-decr': .6, 'chin-triangle': .35 } };
const NARIZ = { reto: { 'nose-hump-decr': .3, 'nose-greek-incr': .25 }, aquilino: { 'nose-hump-incr': .85, 'nose-point-down': .45, 'nose-curve-convex': .6, 'nose-scale-depth-incr': .2 }, arrebitado: { 'nose-point-up': .55, 'nose-curve-concave': .6, 'nose-base-up': .2 }, largo: { 'nose-scale-horiz-incr': .55, 'nose-flaring-incr': .5, 'nose-width2-incr': .4 }, fino: { 'nose-scale-horiz-decr': .5, 'nose-point-width-decr': .5, 'nose-width1-decr': .4, 'nose-width2-decr': .4 }, bulboso: { 'nose-volume-incr': .5, 'nose-point-width-incr': .85, 'nose-width3-incr': .4 }, achatado: { 'nose-compression-compress': .5, 'nose-width1-incr': .6, 'nose-scale-horiz-incr': .35, 'nose-greek-decr': .3 } };
const OLHO = { amendoado: { 'eye-corner2-up': .2, 'eye-height2-decr': .1 }, redondo: { 'eye-height2-incr': .45, 'eye-height1-incr': .25, 'eye-height3-incr': .25 }, caido: { 'eye-corner2-down': .6, 'eye-height3-incr': .2 }, puxado: { 'eye-corner2-up': .55, 'eye-epicanthus-in': .55, 'eye-height2-decr': .35 }, fundo: { 'eye-push1-in': .45, 'eye-push2-in': .45, 'eye-bag-incr': .35, 'eyebrows-trans-forward': .35 }, semicerrado: { 'eye-height1-decr': .5, 'eye-height2-decr': .65, 'eye-height3-decr': .5 }, grande: { 'eye-scale-incr': .3, 'eye-height2-incr': .25 } };
const BOCA = { neutra: {}, serena: { 'mouth-angles-up': .22, 'mouth-dimples-in': .15 }, severa: { 'mouth-angles-down': .4, 'mouth-upperlip-volume-decr': .3, 'mouth-laugh-lines-in': .3 }, larga: { 'mouth-scale-horiz-incr': .55 }, pequena: { 'mouth-scale-horiz-decr': .5, 'mouth-cupidsbow-incr': .3 }, sorriso_de_canto: { 'mouth-angles-up': .42, 'mouth-dimples-in': .4, 'mouth-scale-horiz-incr': .15 } };
const PORTE = { franzino: [-.8, -.5], esguio: [-.3, -.35], medio: [0, 0], atletico: [.55, -.1], musculoso: [1, .12], robusto: [.6, .4], corpulento: [.3, .65], obeso: [-.1, 1] }, PESO = { muito_magro: -.65, magro: -.35, medio: 0, cheio: .35, pesado: .7 };
export const REPTEIS = ['homem_lagarto', 'kobold'];

// parentesco das feições (só para o formato do crânio): sai do tom da pele, do olho e da cultura da roupa
function feicoes(ap) {
  const escuro = { marrom: .55, marrom_escuro: .8, negro: 1, negro_retinto: 1, moreno_escuro: .3 }[ap.skin_tone] ?? 0;
  let as = ap.eye_shape === 'puxado' ? .75 : ['corte_oriental', 'estepe'].includes(ap.clothing_style) ? .6 : ['tribal_florestas', 'tribal_pantanos'].includes(ap.clothing_style) && escuro < .5 ? .5 : 0; as *= 1 - escuro;
  return { african: escuro, asian: as, caucasian: 1 - escuro - as };
}

// Expressões: cada uma mexe em músculos do rosto (1: e 2: são os dois lados), na cabeça (giro, queixo, inclinação) e no olhar
export const EXPRESSAO = {
  calma: { m: { 'mouth-corner-puller': .12, 'eye-*-slit': 0.05 } }, altiva: { m: { '1:eyebrows-*-extern-up': .55, 'eyebrows-*-up': .12, 'eye-*-slit': 0.15, 'mouth-compression': .2, 'mouth-elevation': .15 }, p: [.08, -.08, 0] },
  melancolica: { m: { 'eyebrows-*-inner-up': .6, 'eye-*-slit': 0.075, 'mouth-depression': .22 }, p: [.06, .06, .05], o: [2.6, -1.2] }, bondosa: { m: { 'mouth-corner-puller': .34, 'eye-*-slit': 0.11, 'eyebrows-*-inner-up': .22 }, p: [-.04, .03, .05] },
  sorridente: { m: { 'mouth-corner-puller': .62, 'mouth-retraction': .12, 'eye-*-slit': 0.17, 'eyebrows-*-up': .12 }, p: [-.04, 0, .04] }, desconfiada: { m: { 'eye-*-slit': 0.21, '1:eyebrows-*-down': .35, '2:eyebrows-*-extern-up': .4, 'mouth-compression': .25 }, p: [.14, .03, -.04] },
  severa: { m: { 'eyebrows-*-down': .42, 'eye-*-slit': 0.1, 'mouth-compression': .35, 'mouth-depression': .1 }, p: [0, .02, 0] }, pensativa: { m: { '1:eyebrows-*-inner-up': .35, 'eye-*-slit': 0.09, 'mouth-pursing': .12 }, p: [.16, .03, .03], o: [5.5, 1.2] },
  cansada: { m: { 'eye-*-closure': .24, 'eyebrows-*-inner-up': .25, 'mouth-depression': .16 }, p: [0, .05, .04] }, ironica: { m: { 'mouth-corner-puller': .25, 'a/mouth-1-l': .5, '1:eyebrows-*-up': .5, 'eye-*-slit': 0.12 }, p: [.06, -.02, .05] }, curiosa: { m: { 'eyebrows-*-up': .4, 'eye-*-opened-up': .22, 'mouth-corner-puller': .12 }, p: [-.05, 0, .06] }
};
const TIPO_EXP = { severa: ['severa', 'altiva', 'desconfiada', 'severa', 'cansada'], sorriso_de_canto: ['ironica', 'ironica', 'sorridente', 'bondosa', 'altiva'], serena: ['calma', 'bondosa', 'pensativa', 'bondosa', 'melancolica'], larga: ['calma', 'sorridente', 'altiva', 'ironica', 'curiosa'], pequena: ['pensativa', 'calma', 'curiosa', 'desconfiada', 'altiva'], neutra: ['calma', 'altiva', 'pensativa', 'melancolica', 'desconfiada', 'bondosa', 'curiosa'] };
export function expressao(ap) { if (EXPRESSAO[ap.expression]) return EXPRESSAO[ap.expression]; let l = TIPO_EXP[ap.mouth_shape] ?? TIPO_EXP.neutra; if (ap.eyebrow_style === 'caida') l = ['melancolica', 'cansada', ...l.filter(x => x !== 'severa')]; if (ap.eyebrow_style === 'franzida') l = ['severa', 'desconfiada', ...l]; return EXPRESSAO[l[Math.floor(sorte(ap.seed, 'expressao') * l.length)]]; }

export function montarCorpo(B, ap) {
  const V = Float32Array.from(B.base), idade = idadeVisual(ap.species, ap.age), esp = ap.species, lobo = ap.form === 'lobo', bicho = !['humano', 'elfo', 'meio_elfo', 'lobisomem', 'orc'].includes(esp) || lobo, r = k => (sorte(ap.seed, '3d/' + k) + sorte(ap.seed, '3e/' + k) + sorte(ap.seed, '3f/' + k)) * .9 - 1.35;   // sino: quase todos perto do meio, poucos no extremo
  // --- idade, sexo, músculo e peso
  const ida = idade < 1 ? { baby: 1 } : idade < 10 ? { baby: (10 - idade) / 9, child: (idade - 1) / 9 } : idade < 22 ? { child: (22 - idade) / 12, young: (idade - 10) / 12 } : { young: 1 - lim((idade - 25) / 62), old: lim((idade - 25) / 62) };
  const sexo = ap.sex === 'neutro' ? { male: .5, female: .5 } : ap.sex === 'feminino' ? { female: 1 } : { male: 1 }, [mm, pp] = PORTE[ap.body_build] ?? [0, 0], mus = lim(mm, -1, 1), pes = lim(pp + (PESO[ap.weight_tier] ?? 0), -1, 1);
  const tri = (v, a, b, c) => v < 0 ? { [a]: -v, [b]: 1 + v } : { [b]: 1 - v, [c]: v }, M = tri(mus, 'minmuscle', 'averagemuscle', 'maxmuscle'), P = tri(pes, 'minweight', 'averageweight', 'maxweight'), E = feicoes(ap);
  for (const s in sexo) for (const i in ida) { const w = sexo[s] * ida[i]; if (w < .002) continue; for (const e in E) soma(B, V, `m/${e}-${s}-${i}`, w * E[e]); for (const m in M) for (const p in P) soma(B, V, `m/universal-${s}-${i}-${m}-${p}`, w * M[m] * P[p]); }
  // --- traços escolhidos no editor
  const jovem = suave(8, 20, idade), aplica = (t, k = 1) => { for (const n in t ?? {}) soma(B, V, n, t[n] * k); };
  aplica(ROSTO[ap.face_shape], .55 + .45 * jovem); aplica(MANDIBULA[ap.jaw], jovem); if (!bicho) aplica(NARIZ[ap.nose_shape], .5 + .5 * jovem); aplica(OLHO[ap.eye_shape]); aplica(BOCA[ap.mouth_shape]);
  par(B, V, 'cheek-bones', (ap.cheekbones - .5) * 1.7); par(B, V, 'chin-prominent', (ap.chin - .5) * 1.2); par(B, V, 'chin-height', (ap.chin - .5) * .9);
  if (!bicho) { par(B, V, 'nose-scale-vert', (ap.nose_size - .5) * .9); par(B, V, 'nose-scale-depth', (ap.nose_size - .5) * .9); par(B, V, 'nose-volume', (ap.nose_size - .5) * .6); }
  const lab = (ap.lip_fullness - .5) * 1.8 - .35 * suave(45, 80, idade); par(B, V, 'mouth-upperlip-volume', lab); par(B, V, 'mouth-lowerlip-volume', lab); par(B, V, 'mouth-upperlip-height', lab * .6); par(B, V, 'mouth-lowerlip-height', lab * .6);
  const calvo = ap.hair_style === 'careca' || ap.hair_style === 'raspado' || (ap.baldness && ap.baldness !== 'nenhuma'); if (calvo && ap.face_shape === 'triangular') aplica({ 'head-triangular': -.5 });
  // --- o que faz cada rosto ser de uma pessoa só: pequenas medidas tiradas da semente
  if (!bicho) for (const [n, k] of [['nose-hump', .3], ['nose-width1', .35], ['nose-width2', .3], ['nose-flaring', .35], ['nose-nostrils-width', .3], ['nose-septumangle', .4], ['nose-point-width', .3]]) par(B, V, n, r(n) * k);
  for (const [n, k, l] of [['cheek-volume', .4], ['cheek-inner', .3], ['cheek-trans', .4, ['down', 'up']], ['chin-cleft', .45], ['chin-width', .25], ['chin-prognathism', .22], ['forehead-scale-vert', calvo ? .1 : .45], ['forehead-nubian', .3], ['forehead-temple', .4], ['forehead-trans', .25, ['backward', 'forward']], ['eye-trans', .22, ['in', 'out']], ['eye-bag', .35], ['eye-eyefold', .5, ['down', 'up']], ['eye-corner1', .3, ['down', 'up']], ['mouth-scale-horiz', .25], ['mouth-cupidsbow', .4], ['mouth-trans', .2, ['down', 'up']], ['mouth-philtrum-volume', .3], ['ear-wing', .5], ['ear-lobe', .5], ['ear-scale', .25], ['head-scale-depth', .2], ['head-angle', .25, ['in', 'out']], ['eyebrows-trans', .25, ['down', 'up']]]) par(B, V, n, r(n) * k, l);
  const velho = suave(45, 85, idade), rug = Math.max(ap.wrinkles ?? 0, velho * .6); aplica({ 'eye-bag-incr': .55 * rug, 'mouth-laugh-lines-in': .6 * rug, 'cheek-volume-decr': pes < .3 ? .45 * velho : 0, 'nose-scale-vert-incr': .18 * velho, 'ear-scale-incr': .35 * velho, 'neck-double-incr': Math.max(0, pes) * .8 + .3 * velho, 'eye-eyefold-down': .4 * velho });
  aplica({ franzida: { 'eyebrows-angle-down': .25, 'eyebrows-trans-down': .2 }, arqueada: { 'eyebrows-angle-up': .2 }, caida: { 'eyebrows-angle-up': .25 } }[ap.eyebrow_style]);
  if (!bicho && ap.sex === 'feminino') aplica({ 'nose-scale-horiz-decr': .3, 'nose-scale-vert-decr': .15, 'nose-volume-decr': .25, 'nose-hump-decr': .25, 'chin-width-decr': .3, 'chin-bones-decr': .3, 'eye-scale-incr': .14, 'mouth-upperlip-volume-incr': .25, 'mouth-lowerlip-volume-incr': .2, 'ear-scale-decr': .3, 'forehead-scale-vert-decr': .25, 'cheek-volume-incr': .15 }, jovem); else if (!bicho) aplica({ 'nose-scale-horiz-decr': .22, 'nose-volume-decr': .2, 'nose-flaring-decr': .15 }, jovem);
  // olho aberto e acordado: o MakeHuman cru deixa a pálpebra no meio da íris
  aplica({ 'x/eye-left-opened-up': .45, 'x/eye-right-opened-up': .45, 'eye-height2-incr': .35 - .2 * (ap.sex === 'feminino' ? jovem : 0) - .12 * (ap.eye_shape === 'redondo' || ap.eye_shape === 'grande' ? 1 : 0), 'eye-height1-incr': .2, 'eye-eyefold-up': .35, 'eye-scale-incr': .08 });
  // nenhum rosto é igual dos dois lados
  if (!bicho) for (const [n, k] of [['brown-1', .3], ['brown-2', .3], ['cheek-1', .45], ['cheek-2', .4], ['eye-1', .3], ['eye-3', .3], ['eye-5', .3], ['eye-7', .25], ['jaw-1', .4], ['jaw-3', .35], ['mouth-1', .35], ['mouth-2', .35], ['nose-1', .4], ['nose-3', .4], ['temple-1', .4], ['ear-2', .5]]) { const w = r('as' + n) * k * .45; soma(B, V, `a/${n}-${w < 0 ? 'l' : 'r'}`, Math.abs(w)); }
  const exp = expressao(ap), [er, al0] = sorte(ap.seed, 'lado-exp') < .5 ? ['left', 'right'] : ['right', 'left']; if (!lobo) for (const n in exp.m) { const w = exp.m[n] * (.75 + .5 * sorte(ap.seed, 'f' + n)) * (bicho ? .6 : .55) * (/slit|closure/.test(n) ? .5 : 1); if (/^[12]:/.test(n)) soma(B, V, 'x/' + n.slice(2).replace('*', n[0] === '1' ? er : al0), w); else if (n.includes('*')) { soma(B, V, 'x/' + n.replace('*', er), w); soma(B, V, 'x/' + n.replace('*', al0), w); } else soma(B, V, (n.includes('/') ? '' : 'x/') + n, w); }
  if (esp === 'orc') aplica({ 'chin-prognathism-incr': 1.2, 'chin-width-incr': .9, 'chin-bones-incr': .9, 'nose-flaring-incr': .9, 'nose-scale-horiz-incr': .7, 'nose-point-up': .6, 'nose-scale-vert-decr': .5, 'nose-compression-compress': .5, 'eyebrows-trans-forward': .85, 'eyebrows-trans-down': .25, 'eyebrows-angle-down': 1.1, 'eye-corner2-up': .4, 'eye-push1-in': .25, 'eye-scale-decr': .12, 'nose-volume-incr': .5, 'head-scale-horiz-incr': .25, 'forehead-trans-backward': 1, 'cheek-bones-incr': .7, 'mouth-lowerlip-height-incr': .6, 'mouth-scale-horiz-incr': .55, 'neck-scale-horiz-incr': .9 });
  if (esp === 'elfo' || esp === 'meio_elfo') aplica({ 'eye-corner2-up': .35, 'cheek-bones-incr': .4, 'chin-triangle': .3, 'eye-scale-incr': .12, 'head-scale-horiz-decr': .15 }, esp === 'elfo' ? 1 : .5);
  if (ap.marks?.includes('nariz_quebrado')) aplica({ 'nose-hump-incr': .6 });
  // --- braços para baixo
  const om = junta(B, V, 'l-shoulder'); for (let k = 0; k < B.n; k++) { const w = B.braco[k]; if (w < .01) continue; const s = Math.sign(V[k * 3]) || 1, a = -.5 * w, dx = V[k * 3] * s - om[0], dy = V[k * 3 + 1] - om[1]; V[k * 3] = s * (om[0] - .05 * w + dx * Math.cos(a) - dy * Math.sin(a)); V[k * 3 + 1] = om[1] + dx * Math.sin(a) + dy * Math.cos(a); }
  // --- mesma posição e tamanho de cabeça para todos: o enquadramento não muda de um para outro
  const eL = junta(B, V, 'l-eye'), eR = junta(B, V, 'r-eye'); let topo = -1e9, baixo = 1e9; for (let k = 0; k < B.n; k++) { const x = Math.abs(V[k * 3]), y = V[k * 3 + 1]; if (x < .25 && B.couro[k] > .5) topo = Math.max(topo, y); if (x < .08 && B.base[k * 3 + 1] < 6.25 && B.base[k * 3 + 1] > 6.17 && B.base[k * 3 + 2] > 1.3) baixo = Math.min(baixo, y); }
  const k0 = 2.3 / (topo - baixo) * (idade < 14 ? .93 : 1) * (ap.sex === 'feminino' ? .965 : 1), my = (eL[1] + eR[1]) / 2, mz = (eL[2] + eR[2]) / 2; for (let k = 0; k < B.n; k++) { V[k * 3] *= k0; V[k * 3 + 1] = 7.28 + (V[k * 3 + 1] - my) * k0; V[k * 3 + 2] = 1.25 + (V[k * 3 + 2] - mz) * k0; }
  const olhos = ['l', 'r'].map(s => ({ c: junta(B, V, s + '-eye'), r: .172 * k0 * (1 + (ap.eye_shape === 'grande' ? .05 : 0)) })); raioOlhos(B, V, olhos);
  especie(B, V, ap, olhos);
  const R = { V, S: subdivide(B, V), olhos, exp, idade, E, k0, pes, mus, velho, rug, esp, lobo, bicho, ap }; R.N = normais(B, R.S); palpebras(R); mapas(B, R); return R;
}
export function junta(B, V, n) { const l = B.info.juntas[n], r = [0, 0, 0]; for (const i of l) for (let c = 0; c < 3; c++) r[c] += V[i * 3 + c] / l.length; return r; }
// centro e raio do globo ocular pela peça de olho do MakeHuman (cada ponto segue três da malha)
function raioOlhos(B, V, olhos) {
  const ref = B.pega('olhos.ref'), pw = B.pega('olhos.peso'), de = B.pega('olhos.des'), pts = [[], []];
  for (let i = 0; i < ref.length; i += 3) { const p = [0, 1, 2].map(c => V[ref[i] * 3 + c] * pw[i] + V[ref[i + 1] * 3 + c] * pw[i + 1] + V[ref[i + 2] * 3 + c] * pw[i + 2] + de[i + c]); pts[p[0] > 0 ? 0 : 1].push(p); }
  pts.forEach((l, s) => { if (!l.length) return; const mi = [0, 1, 2].map(c => Math.min(...l.map(p => p[c]))), ma = [0, 1, 2].map(c => Math.max(...l.map(p => p[c]))); olhos[s].r = (ma[0] - mi[0] + ma[1] - mi[1]) / 4; olhos[s].c = [(ma[0] + mi[0]) / 2, (ma[1] + mi[1]) / 2, ma[2] - olhos[s].r]; });
}

// abertura das pálpebras: o maior vão na altura, na frente do globo. Serve para a sombra que a pálpebra deixa no olho
function palpebras(R) { for (const o of R.olhos) { const ys = []; for (let i = 0; i < R.S.length; i += 3) { const x = R.S[i] - o.c[0], y = R.S[i + 1] - o.c[1], z = R.S[i + 2] - o.c[2]; if (Math.abs(x) < .3 * o.r && Math.abs(y) < o.r && z > 0 && z > .72 * o.r && Math.hypot(x, y, z) > .97 * o.r && Math.hypot(x, y, z) < 1.2 * o.r) ys.push(y / o.r); } ys.sort((a, b) => a - b); let m = 0; o.lo = -.45; o.hi = .4; for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] > m) { m = ys[i] - ys[i - 1]; o.lo = ys[i - 1]; o.hi = ys[i]; } } }

// --- espécies: campos que empurram a cabeça humana para a forma do bicho
function especie(B, V, ap, olhos) {
  const esp = ap.species, n = B.n, B0 = B.base, campo = f => { for (let k = 0; k < n; k++) { const b = [B0[k * 3], B0[k * 3 + 1], B0[k * 3 + 2]]; f(k * 3, b[0], b[1], b[2], k); } };
  const ponta = (alt, tras, larg = 0) => campo((p, x, y, z, k) => { const o = B.orelha[k]; if (o < .05) return; const t = suave(7.12, 7.52, y) * o; V[p + 1] += alt * t * t; V[p + 2] -= tras * t * t; V[p] += Math.sign(x) * (larg * t + .1 * t * t); V[p + 2] -= (z - .28) * .6 * t * t; });
  const pont = { elfica_leve: [.22, .08], elfica: [.55, .3], pontuda_larga: [.38, .22, .28] }[ap.ears]; if (pont) ponta(...pont);
  const semOrelha = k => campo((p, x, y, z, i) => { const o = B.orelha[i]; if (o > .05) { const s = Math.sign(x); V[p] += (s * .74 * (1 - .12 * Math.abs(y - 7.2)) - V[p]) * o * k; } });
  const semNariz = k => campo((p, x, y, z) => { const w = suave(.3, .1, Math.abs(x)) * suave(6.74, 6.86, y) * suave(7.42, 7.2, y) * suave(1.4, 1.5, z); V[p + 2] += (1.47 - V[p + 2]) * w * k; V[p] *= 1 + .25 * w * k; });
  // focinho: avança a parte de baixo do rosto e afina na direção da ponta
  const focinho = (av, afina, ach, yc = 6.72) => { semNariz(.75); campo((p, x, y, z) => { const w = suave(.55, 1.45, z) * suave(yc + .62, yc + .12, y) * suave(yc - .72, yc - .25, y) * suave(.72, .18, Math.abs(x)); V[p + 2] += av * w; V[p] *= 1 - afina * w; V[p + 1] += (yc - y) * ach * w + av * -.12 * w; const u = suave(.9, .3, z) * 0; if (u) V[p] *= 1 - u; }); };
  const olho = (dx, dy, dz, dr) => olhos.forEach((o, s) => { const sg = s ? -1 : 1, c0 = o.c.slice(), r0 = o.r; campo((p, x, y, z) => { if (z < .7) return; const d = Math.hypot(V[p] - c0[0], V[p + 1] - c0[1], (V[p + 2] - c0[2]) * .8) / r0, w = suave(2.7, 1.15, d); if (w <= 0) return; V[p] += sg * dx * w + (V[p] - c0[0]) * dr * w; V[p + 1] += dy * w + (V[p + 1] - c0[1]) * dr * w; V[p + 2] += dz * w + (V[p + 2] - c0[2]) * dr * w; }); o.c = [c0[0] + sg * dx, c0[1] + dy, c0[2] + dz]; o.r = r0 * (1 + dr); });
  const boca = (l, desce) => campo((p, x, y, z) => { const w = suave(.45, .2, Math.abs(y - 6.65)) * suave(.75, 1.25, z) * suave(.75, .2, Math.abs(x)); V[p] *= 1 + l * w; V[p + 1] += desce * w * suave(.1, .35, Math.abs(x)); V[p + 2] -= l * .3 * w * suave(.15, .5, Math.abs(x)); });
  if (ap.form === 'lobo') { olho(.02, .03, -.04, .02); focinho(.78, .42, -.05); semOrelha(1); campo((p, x, y, z) => { const w = suave(5.4, 6.3, y) * suave(6.6, 6.2, y); V[p] *= 1 + .18 * w; V[p + 2] -= .08 * w; }); }
  else if (esp === 'homem_lagarto') { olho(.1, .06, -.05, .08); focinho(.8, .18, .12); boca(.25, -.02); semOrelha(1); campo((p, x, y, z) => { const w = suave(7.6, 8.4, y); V[p + 1] -= .3 * w; V[p + 2] -= .1 * w; V[p] *= 1 - .1 * w; }); }
  else if (esp === 'kobold') { olho(.06, .04, -.02, .2); focinho(.62, .4, .18); semOrelha(1); campo((p, x, y) => { const w = suave(7.7, 8.4, y); V[p + 1] -= .22 * w; }); }
  else if (esp === 'salamandri') { olho(.07, .0, .0, .12); semNariz(.85); boca(.42, .05); semOrelha(1); campo((p, x, y) => { const w = suave(7.4, 8.1, y); V[p] *= 1 + .1 * w; }); }
  else if (esp === 'homem_sapo') { olho(.16, .3, .0, .42); semNariz(1); boca(.95, -.05); semOrelha(1); campo((p, x, y, z) => { const t = suave(7.7, 8.4, y); V[p + 1] -= .5 * t; const w = suave(7.1, 6.4, y) * suave(5.7, 6.2, y); V[p] *= 1 + .34 * w; V[p + 2] += .18 * w * suave(.4, 1, z); }); }
  else if (esp === 'homem_peixe') { olho(.16, .02, -.04, .34); semNariz(1); focinho(.26, .12, .05); boca(-.1, -.1); semOrelha(1); campo((p, x, y, z) => { V[p] *= 1 - .1 * suave(6.2, 7, y) * suave(1.4, .6, z); const w = suave(7.6, 8.4, y); V[p + 2] -= .12 * w; }); }
  else if (esp === 'homem_tartaruga') { olho(.08, .02, -.03, .06); focinho(.4, .45, .1, 6.78); boca(.1, -.07); semOrelha(1); campo((p, x, y, z) => { const t = suave(7.6, 8.4, y); V[p + 1] -= .34 * t; const w = suave(6.25, 5.9, y) * suave(5, 5.4, y); V[p] *= 1 + .16 * Math.sin(y * 26) * .12 * w; }); }
  else if (esp === 'homem_coruja') { olho(.07, .03, .1, .62); semNariz(.6); boca(-.45, 0); semOrelha(1); campo((p, x, y, z) => { const w = suave(.25, .05, Math.abs(x)) * suave(6.5, 6.7, y) * suave(7.15, 6.95, y) * suave(1.2, 1.4, z); V[p + 2] -= .1 * w; V[p] *= 1 + .12 * suave(6, 6.8, y) * suave(8.2, 7.4, y); }); }
}

export function normais(B, S, idx = B.S.idx, dono = B.S.dono) {
  const N = new Float32Array(S.length); for (let i = 0; i < idx.length; i += 3) { const a = dono[idx[i]] * 3, b = dono[idx[i + 1]] * 3, c = dono[idx[i + 2]] * 3, ux = S[b] - S[a], uy = S[b + 1] - S[a + 1], uz = S[b + 2] - S[a + 2], vx = S[c] - S[a], vy = S[c + 1] - S[a + 1], vz = S[c + 2] - S[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N;
}

// Mapas de raio: quanto a cabeça ocupa em cada direção (esfera) e o tronco em cada altura (cilindro).
// Servem de colisão para o cabelo e de molde para roupa, chapéu e armadura.
export const CC = [0, 7.2, .42], CT = [0, 0, .12], TY0 = 3, TY1 = 6.4;
function mapas(B, R) {
  const { S } = R, M = B.ext.mascaras, idx = B.S.idx, dono = B.S.dono, W = 96, H = 64, cab = new Float32Array(W * H), tro = new Float32Array(W * H);
  const por = (g, u, v, r) => { const i = (Math.floor(u * W) + W) % W, j = Math.min(H - 1, Math.max(0, Math.floor(v * H))); if (r > g[j * W + i]) g[j * W + i] = r; };
  for (let i = 0; i < idx.length; i += 3) {
    const t = [dono[idx[i]], dono[idx[i + 1]], dono[idx[i + 2]]];
    for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [.34, .33, .33], [.5, .5, 0], [0, .5, .5], [.5, 0, .5]]) {
      const x = S[t[0] * 3] * a + S[t[1] * 3] * b + S[t[2] * 3] * c, y = S[t[0] * 3 + 1] * a + S[t[1] * 3 + 1] * b + S[t[2] * 3 + 1] * c, z = S[t[0] * 3 + 2] * a + S[t[1] * 3 + 2] * b + S[t[2] * 3 + 2] * c;
      if (y > 5.9 && M[t[0] * 5 + 1] + M[t[1] * 5 + 1] + M[t[2] * 5 + 1] < .02) { const dx = x - CC[0], dy = y - CC[1], dz = z - CC[2], r = Math.hypot(dx, dy, dz); por(cab, Math.atan2(dx, dz) / 6.28318530718 + .5, Math.acos(lim(dy / r, -1, 1)) / Math.PI, r); }
      if (y > TY0 && y < TY1) { const dx = x - CT[0], dz = z - CT[2]; por(tro, Math.atan2(dx, dz) / 6.28318530718 + .5, (y - TY0) / (TY1 - TY0), Math.hypot(dx, dz)); }
    }
  }
  for (const g of [cab, tro]) { for (let v = 0; v < 12; v++) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!g[j * W + i]) { let s = 0, q = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const z = g[Math.min(H - 1, Math.max(0, j + b)) * W + (i + a + W) % W]; if (z) { s += z; q++; } } if (q) g[j * W + i] = s / q; } }
  const le = (g, u, v) => { u = ((u % 1) + 1) % 1 * W - .5; v = lim(v * H - .5, 0, H - 1); const i = Math.floor(u), j = Math.min(H - 2, Math.floor(v)), a = u - i, b = v - j, q = (x, y) => g[y * W + (x + W) % W]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  R.raioCab = (dx, dy, dz) => le(cab, Math.atan2(dx, dz) / 6.28318530718 + .5, Math.acos(lim(dy / (Math.hypot(dx, dy, dz) || 1), -1, 1)) / Math.PI);
  R.raioTro = (th, y) => le(tro, th / 6.28318530718 + .5, (y - TY0) / (TY1 - TY0));
}
