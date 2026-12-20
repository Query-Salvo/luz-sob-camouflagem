// Peças abstratas do campo: soldados, cavalos, canhões, árvores, casas, pontes e trincheiras, todos como peças de tabuleiro de poucas faces.
// Medidas em casas (1 = 100 m). Cada ponto da malha leva x, y, z, normal e a "parte", que diz a cor (ver PALETA). Parte 0 é a cor do dono.
import { TROPAS, CLASSES, tem, ehPique, atirador } from '../../motor/batalha/tropas.mjs';
import { sorteio } from '../../motor/batalha/campo.mjs';

// cores fixas das partes. 0 = cor do lado, 6 = cor do lado mais clara, 10 = cor do lado mais escura (calculadas no shader)
export const PALETA = [[0, 0, 0], [.86, .79, .66], [.27, .21, .16], [.44, .31, .21], [.60, .45, .22], [.46, .34, .23], [0, 0, 0], [.90, .86, .76], [.63, .28, .19], [.42, .33, .23], [0, 0, 0], [.64, .64, .62]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
function malha() {
  const v = [];
  // triângulo com a normal virada para fora de c (o meio da peça)
  const tri = (a, b, d, k, c) => { let n = unit(cruz(sub(b, a), sub(d, a))); const m = [(a[0] + b[0] + d[0]) / 3 - c[0], (a[1] + b[1] + d[1]) / 3 - c[1], (a[2] + b[2] + d[2]) / 3 - c[2]]; if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map(x => -x); for (const p of [a, b, d]) v.push(p[0], p[1], p[2], n[0], n[1], n[2], k); };
  const quad = (a, b, d, e, k, c) => { tri(a, b, d, k, c); tri(a, d, e, k, c); };
  const M = {
    // tronco de pirâmide em pé, de n lados: raio r0 em z0 e r1 em z1
    tronco(x, y, z0, z1, r0, r1, n, k, gira = 0) { const c = [x, y, (z0 + z1) / 2], P = (r, z, i) => { const a = gira + i / n * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; }; for (let i = 0; i < n; i++) { const a = P(r0, z0, i), b = P(r0, z0, i + 1), d = P(r1, z1, i + 1), e = P(r1, z1, i); if (r1 > 0) quad(a, b, d, e, k, c); else tri(a, b, d, k, c); if (r1 > 0) tri(e, d, [x, y, z1], k, [x, y, z0 - 1]); } return M; },
    caixa(x, y, z, sx, sy, sz, k) { const X = [x - sx / 2, x + sx / 2], Y = [y - sy / 2, y + sy / 2], Z = [z, z + sz], c = [x, y, z + sz / 2], p = (i, j, l) => [X[i], Y[j], Z[l]]; quad(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1), k, c); quad(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1), k, c); quad(p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1), k, c); quad(p(0, 0, 0), p(0, 1, 0), p(0, 1, 1), p(0, 0, 1), k, c); quad(p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1), k, c); return M; },
    // vara de n lados entre dois pontos
    vara(a, b, r, k, n = 4) { const d = unit(sub(b, a)), u = unit(Math.abs(d[2]) < .9 ? cruz(d, [0, 0, 1]) : cruz(d, [1, 0, 0])), w = cruz(d, u), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], P = (o, i) => { const t = i / n * Math.PI * 2 + Math.PI / n, s = Math.cos(t) * r, q = Math.sin(t) * r; return [o[0] + u[0] * s + w[0] * q, o[1] + u[1] * s + w[1] * q, o[2] + u[2] * s + w[2] * q]; }; for (let i = 0; i < n; i++) { quad(P(a, i), P(a, i + 1), P(b, i + 1), P(b, i), k, c); tri(P(b, i), P(b, i + 1), b, k, a); } return M; },
    // telhado de duas águas ao longo de x
    telhado(x, y, z, sx, sy, h, k, kp) { const c = [x, y, z], a = [x - sx / 2, y - sy / 2, z], b = [x + sx / 2, y - sy / 2, z], d = [x + sx / 2, y + sy / 2, z], e = [x - sx / 2, y + sy / 2, z], f = [x - sx / 2, y, z + h], g = [x + sx / 2, y, z + h]; quad(a, b, g, f, k, c); quad(e, d, g, f, k, c); tri(a, e, f, kp, [x, y, z]); tri(b, d, g, kp, [x, y, z]); return M; },
    fim: () => new Float32Array(v)
  };
  return M;
}
const peao = (m, x = 0, y = 0, z = 0, s = 1) => m.tronco(x, y, z, z + .0105 * s, .0048 * s, .0041 * s, 6, 0).tronco(x, y, z + .0105 * s, z + .0123 * s, .0041 * s, .0021 * s, 6, 0).tronco(x, y, z + .0123 * s, z + .0165 * s, .0026 * s, .0024 * s, 6, 1).tronco(x, y, z + .0165 * s, z + .0187 * s, .0029 * s, 0, 6, 10);
const cavalo = (m, lanca) => { m.caixa(0, 0, .0095, .026, .0085, .0085, 3).vara([.009, 0, .0155], [.016, 0, .0225], .0027, 3).caixa(.019, 0, .0205, .0085, .0042, .0042, 3).vara([-.012, 0, .017], [-.016, 0, .008], .0012, 2); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) m.vara([a * .0095, b * .0027, .0105], [a * .010, b * .0027, 0], .0011, 2); peao(m, -.001, 0, .0135, .85); if (lanca) m.vara([-.004, .0045, .024], [.042, .0045, .029], .0007, 2).vara([.042, .0045, .029], [.046, .0045, .0295], .0009, 11); };
const canhao = (m, s) => { m.vara([-.012 * s, 0, .0075 * s], [.017 * s, 0, .0088 * s], .0029 * s, 4, 8).caixa(-.007 * s, 0, .003 * s, .02 * s, .0075 * s, .0045 * s, 5).vara([-.016 * s, 0, .0045 * s], [-.03 * s, 0, 0], .0016 * s, 5); for (const b of [1, -1]) m.vara([-.002 * s, b * .0045 * s, .0058 * s], [-.002 * s, b * .0065 * s, .0058 * s], .0058 * s, 5, 8); };
const faz = f => { const m = malha(); f(m); return m.fim(); };
export const MALHAS = {
  peao: () => faz(m => peao(m)),
  pique: () => faz(m => { peao(m); m.vara([.0045, -.0035, .006], [.0052, -.0035, .052], .0007, 2).vara([.0052, -.0035, .052], [.0053, -.0035, .0565], .001, 11); }),
  haste: () => faz(m => { peao(m); m.vara([.0045, -.004, .005], [.0047, -.004, .028], .0008, 2).caixa(.0052, -.004, .0235, .0045, .001, .0045, 11); }),
  tiro: () => faz(m => { peao(m); m.vara([-.002, -.0042, .0088], [.012, -.0042, .0132], .0008, 2); }),
  cav: () => faz(m => cavalo(m, false)), lanca: () => faz(m => cavalo(m, true)),
  falconete: () => faz(m => canhao(m, .8)), colubrina: () => faz(m => canhao(m, 1.15)), bombarda: () => faz(m => canhao(m, 1.6)),
  caido: () => faz(m => { m.caixa(0, 0, 0, .017, .0062, .0028, 10).caixa(.0105, 0, 0, .0045, .0042, .0035, 1); }),
  conifera: () => faz(m => { m.tronco(0, 0, 0, .024, .006, .005, 5, 5).tronco(0, 0, .016, .085, .040, .012, 7, 0).tronco(0, 0, .06, .13, .028, 0, 7, 6); }),
  folhosa: () => faz(m => { m.tronco(0, 0, 0, .042, .007, .006, 5, 5).tronco(0, 0, .034, .062, .022, .049, 7, 0).tronco(0, 0, .062, .094, .049, .043, 7, 0).tronco(0, 0, .094, .116, .043, 0, 7, 6); }),
  casa: () => faz(m => { m.caixa(0, 0, 0, .075, .05, .04, 7).telhado(0, 0, .04, .084, .058, .026, 8, 7); }),
  igreja: () => faz(m => { m.caixa(0, 0, 0, .11, .056, .052, 7).telhado(0, 0, .052, .118, .064, .032, 8, 7).caixa(.072, 0, 0, .034, .034, .115, 7).tronco(.072, 0, .115, .17, .026, 0, 4, 8, Math.PI / 4); }),
  ponte: () => faz(m => { m.caixa(0, 0, -.004, 1.3, .1, .012, 5); for (const b of [1, -1]) { m.vara([-.65, b * .046, .03], [.65, b * .046, .03], .0035, 5); for (let i = -6; i <= 6; i++) m.vara([i * .1, b * .046, .006], [i * .1, b * .046, .03], .003, 5); } for (const a of [-.3, 0, .3]) m.caixa(a, 0, -.06, .05, .09, .056, 11); }),
  trincheira: () => faz(m => { m.caixa(0, 0, 0, .09, .92, .028, 9); for (let i = 0; i < 12; i++) m.vara([.03, -.42 + i * .076, .018], [.075, -.42 + i * .076, .055], .004, 5); })
};

// como cada unidade se arruma: col = homens por fileira, sx = passo entre fileiras (para a frente), sy = passo dentro da fileira,
// jit = quanto cada um sai do lugar, solta = fileiras desencontradas, fig = peça, forma do ponto visto de longe (0 redondo, 1 cavalo), rx e ry = tamanho do ponto
export function forma(tipo) {
  const T = TROPAS[tipo], C = CLASSES[T.classe], u = { tipo }, k = T.classe;
  if (C.art) { const n = { falconete: 4, colubrina: 2, bombarda: 1 }[tipo] ?? 2; return { col: 20, sx: .028, sy: .028, jit: .009, desloc: -.035, fig: 'peao', rx: .0048, ry: .0048, canhoes: n, canhao: tipo }; }
  if (C.montado) { const leve = C.ligeira; return { col: leve ? 20 : 24, sx: leve ? .075 : .058, sy: leve ? .05 : .036, jit: leve ? .016 : .004, solta: leve, fig: tem(u, 'lanca') || tem(u, 'investida') ? 'lanca' : 'cav', forma: 1, rx: .013, ry: .0055 }; }
  const p = { fig: ehPique(u) ? 'pique' : atirador(u) ? 'tiro' : tem(u, 'haste') ? 'haste' : 'peao', rx: .0048, ry: .0048, jit: .003 };
  if (ehPique(u)) return { ...p, col: T.homens >= 800 ? 32 : 25, sx: .024, sy: .023 };
  if (k === 'leve') return { ...p, col: 30, sx: .05, sy: .03, jit: .014, solta: true };
  if (k === 'turba') return { ...p, col: 40, sx: .027, sy: .021, jit: .009 };
  if (atirador(u)) return { ...p, col: 50, sx: .024, sy: .0155 };
  if (k === 'medio') return { ...p, col: 34, sx: .025, sy: .02, jit: .004 };
  return { ...p, col: 28, sx: .024, sy: .022 };
}

// árvores e casas de um pedaço do campo (de x0 a x1, de y0 a y1). Cada cópia: x, y, giro, tamanho, r, g, b, altura extra
export function plantar(E, x0, y0, x1, y1) {
  const r = sorteio(E.semente * 977 + x0 * 31 + y0 * 7919), ent = (a, b) => a + r() * (b - a), l = { conifera: [], folhosa: [], casa: [], igreja: [] }, t = (x, y) => x >= 0 && y >= 0 && x < E.L && y < E.A ? E.casas[y * E.L + x].t : null;
  const poe = (k, x, y, a, e, c, dz = 0) => l[k].push(x, y, a, e, c[0], c[1], c[2], dz);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const c = t(x, y); if (c === 'bosque') { const coni = (Math.sin(x * .21 + y * .13) + Math.sin(x * .07 - y * .19)) > .4; for (let i = 0; i < 12; i++) { if (r() < .12) continue; const X = x + ((i % 3) - 1) * .31 + ent(-.12, .12) + (i > 8 ? ent(-.3, .3) : 0), Y = y + (((i / 3 | 0) % 3) - 1) * .31 + ent(-.12, .12), k = coni && r() < .8 ? 'conifera' : 'folhosa', g = ent(.82, 1.15); poe(k, X, Y, r() * 6.3, ent(.8, 1.2), k === 'conifera' ? [.21 * g, .31 * g, .19 * g] : [.31 * g, .40 * g, .21 * g]); } }
    else if (c === 'aldeia') {
      const gira = r() < .5 ? 0 : Math.PI / 2, cs = Math.cos(gira), sn = Math.sin(gira), P = (a, b) => [x + a * cs - b * sn, y + a * sn + b * cs], igreja = r() < .09;
      for (const b of [-.2, .2]) for (const a of [-.33, -.11, .11, .33]) { if (igreja && b < 0 && Math.abs(a) < .2) continue; if (r() < .18) continue; const [X, Y] = P(a + ent(-.03, .03), b + ent(-.03, .03)); poe('casa', X, Y, gira + (r() < .5 ? 0 : Math.PI) + ent(-.08, .08), ent(.85, 1.2), [1, 1, 1]); }
      if (igreja) { const [X, Y] = P(0, -.2); poe('igreja', X, Y, gira + ent(-.05, .05), 1, [1, 1, 1]); }
    }
  }
  return l;
}
// pontes e trincheiras: [modelo, x, y, giro, tamanho, altura extra]
export function obras(E) {
  const l = [], t = (x, y) => x >= 0 && y >= 0 && x < E.L && y < E.A ? E.casas[y * E.L + x].t : null, molhado = k => k === 'agua' || k === 'ponte' || k === 'vau';
  for (let y = 0; y < E.A; y++) for (let x = 0; x < E.L; x++) {
    const c = E.casas[y * E.L + x]; if (c.t === 'ponte') l.push(['ponte', x, y, molhado(t(x - 1, y)) || molhado(t(x + 1, y)) ? Math.PI / 2 : 0, 1, .035]);
    if (c.forte != null) { const g = c.forte * Math.PI / 4, f = c.forte % 2 ? .46 : .42; l.push(['trincheira', x + Math.cos(g) * f, y + Math.sin(g) * f, g, c.forte % 2 ? 1.2 : 1, 0]); }
  }
  return l;
}
