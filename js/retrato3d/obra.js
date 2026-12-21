// Obra: recebe a aparência (DNA) e entrega o quadro pronto. Roda num worker, fora da linha do mapa.
import { opcao, sorte } from '../../motor/retrato/dna.mjs';
import { carregarBase, montarCorpo, subdivide, suave, lim } from './corpo.js';
import { Fios, sorteador, cabelo, mascaraCabelo, barba, sobrancelhas, SOBR, pelagem, serveCabelo } from './pelos.js';
import { vestir } from './trajes.js';
import { Atelier, hexLin } from './luz.js';

const ESP = { orc: 1, homem_lagarto: 2, kobold: 3, salamandri: 4, homem_sapo: 5, homem_peixe: 6, homem_tartaruga: 7 };
const MARCA = { cicatriz_rosto_esq: 1, cicatriz_rosto_dir: 2, cicatriz_olho: 4, sardas: 8, marca_nascenca: 16, tatuagem_tribal: 32, pintura_guerra: 64, manchas_amarelas: 128, queimadura: 256, pinta: 512 };
const PUPILA = { homem_lagarto: 1, kobold: 1, homem_sapo: 2, lobisomem: 0 };
const ESTAMPAS = { feudal_ocidental: [0, 0, 3, 4, 7, 2], bizantino: [1, 1, 3, 4], oriente_proximo: [1, 7, 2, 1], corte_oriental: [6, 7, 1, 4], estepe: [5, 2, 3, 1], nordico: [5, 3, 5], tribal_florestas: [5, 5, 3], tribal_pantanos: [5, 6], elfico: [7, 4], gotico: [0, 7, 2], monastico: [3], ordem_sagrada: [4] };
const estampaDe = ap => { const l = ESTAMPAS[ap.clothing_style] ?? [0, 1, 3, 7]; return l[Math.floor(sorte(ap.seed, 'estampa') * l.length)]; };
export const VISTAS = { busto: { y: 6.5, meia: 2.62 }, peito: { y: 6.5, meia: 2.62 }, cabeca: { y: 6.98, meia: 1.85 }, rosto: { y: 7.08, meia: 1.36 } };

function esfera(olhos) { // dois globos oculares
  const P = [], N = [], M = [], idx = [], a = 28, b = 20; olhos.forEach((o, k) => { const i0 = P.length / 3; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const t = j / b * Math.PI, f = i / a * 6.2831853, n = [Math.sin(t) * Math.sin(f), Math.cos(t), Math.sin(t) * Math.cos(f)]; P.push(...n.map((x, c) => o.c[c] + x * o.r)); N.push(...n); M.push(k * 255, 0, 0, 0); } for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = i0 + j * (a + 1) + i; idx.push(q, q + a + 1, q + 1, q + 1, q + a + 1, q + a + 2); } });
  return { P: Float32Array.from(P), N: Float32Array.from(N), M: Uint8Array.from(M), idx: Uint32Array.from(idx) };
}

export class Obra {
  constructor(tela, raiz = new URL('../../retrato3d/', import.meta.url).href) { this.at = new Atelier(tela); this.raiz = raiz; }
  async pronta() { return this.B ??= await (this.vem ??= carregarBase(this.raiz)); }
  async peles(ap, R) {
    const e = R.E.african > .5 ? 'african' : R.E.asian > .45 ? 'asian' : 'caucasian', s = ap.sex === 'feminino' ? 'female' : 'male', i = R.idade, nome = x => this.at.textura(`${this.raiz}pele_${x}_${e}_${s}.webp`);
    const [a, b, t] = i < 46 ? ['young', 'middleage', suave(24, 46, i)] : ['middleage', 'old', suave(46, 70, i)]; return [await nome(a), await nome(t > 0 ? b : a), t];
  }
  // geometria de um personagem; fica guardada para redesenhar com outra vista ou fundo sem refazer
  async montar(ap, q = 1) {
    const B = await this.pronta(), chave = JSON.stringify(ap) + q; if (this.ult?.chave === chave) return this.ult;
    const R = montarCorpo(B, ap), rnd = sorteador(ap.seed | 0), F = new Fios(), S = B.S, n = S.dono.length, M = B.ext.mascaras, bp = B.ext.base, ms = mascaraCabelo(ap, R), [tA, tB, tM] = await this.peles(ap, R), cil = await this.at.textura(this.raiz + 'cilios.webp');
    cabelo(F, B, R, ap, rnd, q); barba(F, B, R, ap, rnd, q); sobrancelhas(F, B, R, ap, rnd); pelagem(F, B, R, ap, rnd, q); const T = vestir(F, B, R, ap, rnd, q); if (q < 1) { const k = q ** -.62; for (let i = 3; i < F.n * 4; i += 4) if (F.p[i] > 0) F.p[i] *= k; }   // menos fios, porém mais grossos
    const so = SOBR(ap), temSob = !R.bicho, olN = { uOlN: R.olhos.flatMap(e => [...e.c, e.r]), uPalp: R.olhos.flatMap(e => [e.lo, e.hi]) }, P = new Float32Array(n * 3), N = new Float32Array(n * 3), bb = new Float32Array(n * 3), m = new Float32Array(n * 4), m2 = new Float32Array(n);
    for (let i = 0; i < n; i++) { const d = S.dono[i]; for (let c = 0; c < 3; c++) { P[i * 3 + c] = R.S[d * 3 + c]; N[i * 3 + c] = R.N[d * 3 + c]; bb[i * 3 + c] = bp[d * 3 + c]; } m[i * 4] = M[d * 5]; m[i * 4 + 1] = M[d * 5 + 1]; m[i * 4 + 2] = Math.max(M[d * 5 + 2], M[d * 5 + 3]); m[i * 4 + 3] = ms ? ms(d, bp, M) : 0; m2[i] = M[d * 5 + 4]; }
    const cor = (c, id) => hexLin(opcao(c, id)?.cor ?? '#555555'), hc = cor('hair_color', ap.hair_color), bc = cor('hair_color', ap.facial_hair_color), sc = cor('hair_color', ap.eyebrow_color).map((x, i) => x * .42 + [.018, .011, .007][i]), esp = R.lobo ? 0 : ESP[ap.species] ?? 0, o = opcao('eye_color', ap.eye_color) ?? {}, ol = R.olhos.map(e => [...e.c, e.r]), oy = opcao('eye_color', ap.eye_color);
    const raso = ap.hair_style === 'careca' ? .0 : ap.hair_style === 'raspado' ? .55 : .8, penas = ap.species === 'homem_coruja', orc = ap.species === 'orc', pelo = ap.species === 'lobisomem' && R.lobo, giz = ap.grey ?? 0, pele = hexLin(ap.skin_color_current ?? '#e6bb9f').map((x, i, l) => x * .8 * Math.min(1, .52 / Math.max(.01, l[0] * .8)) ** .6); if (orc) { const l = pele[0] * .3 + pele[1] * .5 + pele[2] * .2; pele.forEach((x, i) => pele[i] = (l + (x - l) * .62) * [.92, .80, .66][i]); } if (pelo) hc.forEach((x, i) => pele[i] = x * .7); if (penas) [.34, .25, .15].forEach((x, i) => pele[i] = x);
    const pal = [hc, bc, sc, ...(T.cores ?? [])]; while (pal.length < 8) pal.push([.2, .15, .1]); if (penas) { pal[0] = cor('hair_color', ap.hair_color).map((x, i) => x * .6 + [.16, .10, .05][i]); pal[1] = [.62, .52, .36]; }
    const gr = [giz, lim(giz * 1.25), giz * .7, 0, 0, 0, 0, 0]; if (penas) gr.fill(0);
    const cilio = this.cilios(B, R), pecas = [
      { tipo: 'pele', g: this.at.malha({ P, N, UV: S.uv, B: bb, M: m, M2: m2, idx: S.idx }), U: { uTa: tA, uTb: tB, uPele: pele, uCab: hc.map(x => x * (1 - giz * .4) + giz * .12), uBarba: bc.map(x => x * (1 - giz * .4) + giz * .12), uMancha: ap.species === 'salamandri' ? [.75, .45, .03] : pele.map(x => x * .35), uMix: [tM, Math.max(ap.wrinkles ?? 0, R.rug * .8), raso, { nenhuma: 0, por_fazer: .55, costeletas: 0, bigode: 0 }[ap.facial_hair_style] ?? .55], uPar: [ap.sex === 'feminino' ? 1 : ap.sex === 'neutro' ? .5 : 0, 1, 1, ['cinza_azulado', 'azul_acinzentado', 'azul_celeste', 'verde_oliva', 'verde_folha', 'cinza_pedra'].includes(ap.skin_tone) ? .3 : 1], uMarca: (ap.marks ?? []).reduce((s, k) => s | (MARCA[k] ?? 0), 0), uEsp: esp, uOl: ol.flat(), uSob: [so.a, so.b, so.y, so.arco, so.cai, so.g, temSob ? .34 * so.den / .55 : 0, 0], uSobC: sc } },
      { tipo: 'olho', g: this.at.malha(esfera(R.olhos)), U: { ...olN, uOl: ol.flat(), uIris: [...hexLin(oy?.cor ?? '#6a3f20'), ...hexLin(oy?.cor2 ?? oy?.cor ?? '#6a3f20')], uTipo: [PUPILA[ap.species] && (ap.species !== 'lobisomem') ? PUPILA[ap.species] : 0, R.lobo ? .62 : penas ? .80 : esp > 1 ? .70 : .56, penas || esp > 1 || R.lobo ? 1 : 0, ap.marks?.includes('olho_cego') || ap.marks?.includes('cicatriz_olho') && false ? 1 : 0] } }];
    if (!R.bicho) pecas.push({ tipo: 'cilio', semSombra: true, g: this.at.malha(cilio), U: { ...olN, uFem: ap.sex === 'feminino' ? 1 : 0, uTa: cil, uCab: sc } });
    if (T.malha) pecas.push({ tipo: 'peca', g: this.at.malha(T.malha), U: { uCor2: cor('cloth_color', ap.clothing_secondary_color), uEst: estampaDe(ap) } });
    if (F.n) pecas.push({ tipo: 'fio', g: this.at.fios(F), U: { uCor: pal.flat(), uGris: gr, uBri: penas ? .25 : pelo ? .7 : ap.hair_style === 'dreadlocks' ? .3 : 1 } });
    this.ult?.pecas.forEach(p => p.g.fim()); return this.ult = { chave, pecas, R, T, ap };
  }
  cilios(B, R) {
    const g = n => B.pega('cilios.' + n), ref = g('ref'), pw = g('peso'), de = g('des'), dn = g('dono'), n = ref.length / 3, Q = new Float32Array(n * 3), V = R.V; for (let k = 0; k < n; k++) for (let c = 0; c < 3; c++) Q[k * 3 + c] = V[ref[k * 3] * 3 + c] * pw[k * 3] + V[ref[k * 3 + 1] * 3 + c] * pw[k * 3 + 1] + V[ref[k * 3 + 2] * 3 + c] * pw[k * 3 + 2] + de[k * 3 + c];
    const P = new Float32Array(dn.length * 3), N = new Float32Array(dn.length * 3); dn.forEach((d, i) => { for (let c = 0; c < 3; c++) P[i * 3 + c] = Q[d * 3 + c]; N[i * 3 + 2] = 1; }); return { P, N, UV: g('uv'), idx: Uint32Array.from(g('idx')) };
  }
  async pintar(ap, { largura = 800, altura = 1000, amostras = 32, vista = 'busto', fios = 1, semTinta = false, luz = [-.74, .56, .52] } = {}) {
    const m = await this.montar(ap, fios), v = VISTAS[vista] ?? VISTAS.busto, s = (ap.seed >>> 3) % 1000 / 1000, lado = (ap.seed >>> 1) & 1 ? 1 : -1, alto = vista === 'busto' || vista === 'peito' ? m.T.alto ?? 0 : (m.T.alto ?? 0) * .6, meia = v.meia + alto * .5, y = v.y + alto * .5, f = opcao('background', ap.background) ?? {};
    const perfil = m.R.lobo || ['homem_lagarto', 'kobold', 'homem_tartaruga'].includes(ap.species), ex = m.R.exp, [gx, gy, gz] = ex.p ?? [0, 0, 0], giro = [lado * -(perfil ? .86 : .10 + .26 * s + gx), .015 + gy + .16 * (ap.stoop ?? 0), lado * (.05 * (s - .5) + gz), ap.stoop ?? 0], dist = 17, yr = 7.1, uv = [.5 + lado * -.0, .5 + (yr - y) / (2 * meia)]; const r = { uv };
    // o olhar desvia pouco do espectador: desviado demais, na cabeça girada, parece estrábico
    const oh = [0, 1].map(i => m.R.olhos[i].c), [ox, oy] = (ex.o ?? [0, 0]).map(x => x * .3), mira = [-lado * ox, 7.3 + oy, 17]; m.pecas[1].U.uMira = mira; this.girarOlhos(m, giro, lado);
    const trim = { uOl: m.olPose }; m.pecas[0].U = { ...m.pecas[0].U, ...trim }; m.pecas[1].U = { ...m.pecas[1].U, ...trim };
    await this.at.pintar({ pecas: m.pecas, giro, tronco: lado * (.30 + .12 * s), camera: { alvo: [lado * .05, y, 0], dist, meia }, luz, sol: [3.1, 2.55, 1.85], ceu: .74, abertura: .14, exposicao: 1, largura, altura, amostras, semTinta, rosto: [...r.uv, .95 / (2 * meia * largura / altura), 1.35 / (2 * meia)],
      fundo: { ad: [Math.floor(sorte(ap.seed, 'ad1') * 7), 3 + Math.floor(sorte(ap.seed, 'ad2') * 2), [0, 1, 2, 6][Math.floor(sorte(ap.seed, 'ad3') * 4)]], cena: f.cena ?? 'trono', sem: (ap.seed >>> 5) % 13, cor: hexLin(f.cor ?? '#5b2a22').map(x => x * 1.5 + .02), cor2: [.6, .42, .14], q: [vista === 'busto' || vista === 'peito' ? -.13 : -.02, vista === 'busto' || vista === 'peito' ? .46 : .34, lado * .5, 2.5] } });
    return m;
  }
  // os olhos acompanham o giro da cabeça: o shader precisa do centro já na pose
  girarOlhos(m, g, lado) { const s = (g0, p) => { const [yaw, pit, rol, cur] = g, tr = lado * (.30 + .12 * ((m.ap.seed >>> 3) % 1000 / 1000)), o = [0, 5.9, .1]; let q = [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; const rz = ([x, y, z], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z], rx = ([x, y, z], a) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)], ry = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)]; q = ry(ry(rx(rz(q, rol), pit), yaw), tr); return [q[0] + o[0], q[1] + o[1] - .25 * cur, q[2] + o[2] + .9 * cur]; }; m.olPose = m.R.olhos.flatMap(o => [...s(0, o.c), o.r]); }
}
