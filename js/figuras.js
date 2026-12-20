// Peças de que as unidades são feitas: gente, cavalos, armas, canhões e navios. Medidas em alturas de soldado.
import { soma, sub, vezes, uni, cruz } from './malha.js';
const PI = Math.PI;
export const ACO = '#b4bcc6', FERRO = '#6f767f', OURO = '#d9a93f', COURO = '#6d4a2e', COURO2 = '#4a3222', PAU = '#83592f', PAU2 = '#5d3d22', LINHO = '#d8c9a6', PELE = '#dba982', PRETO = '#2a2526';

// ---------- armas. p = onde a mão segura; d = para onde aponta
export const ponta = (p, d, c) => soma(p, vezes(uni(d), c));
export function haste(m, p, d, baixo, cima, r = .012, cor = PAU) { m.cor(cor).vara(ponta(p, d, -baixo), ponta(p, d, cima), r, r * .85); return ponta(p, d, cima); }
export const lanca = (m, p, d, baixo, cima, r) => { const t = haste(m, p, d, baixo, cima, r); m.cor(ACO, 1).tubo([[...t, .012], [...ponta(t, d, .035), .024, .010], [...ponta(t, d, .13), .001]], 4, false); return t; };
export function espada(m, p, d, c = .42, w = .022, o = {}) {
  d = uni(d); const V = o.V ?? uni(cruz(d, [0, 1, 0])), L = o.curva ?? 0; m.cor(COURO2).vara(ponta(p, d, -(o.cabo ?? .06)), ponta(p, d, .02), .012); m.cor(o.punho ?? OURO, 1).bola(ponta(p, d, -(o.cabo ?? .06) - .012), .018, 5, 4).vara(soma(ponta(p, d, .025), vezes(V, o.guarda ?? .065)), soma(ponta(p, d, .025), vezes(V, -(o.guarda ?? .065))), .009);
  const B = ponta(p, d, .03); m.cor(ACO, 1); if (L) { const P = []; for (let i = 0; i <= 5; i++) { const t = i / 5; P.push([c * t, L * t * t - w]); } for (let i = 4; i >= 0; i--) { const t = i / 5; P.push([c * t, L * t * t + w]); } for (let i = 0; i < 5; i++) m.chapa([P[i], P[i + 1], P[9 - i] ?? P[5], P[10 - i]], B, d, V, .008); }
  else m.chapa([[0, -w], [c * .86, -w * .8], [c, 0], [c * .86, w * .8], [0, w]], B, d, V, .014, 1);
  if (o.ganchos) m.chapa([[c * .14, -w], [c * .20, -w * 3.2], [c * .24, -w], [c * .24, w], [c * .20, w * 3.2], [c * .14, w]], B, d, V, .010);
}
export function alabarda(m, p, d, baixo, cima) {
  const t = haste(m, p, d, baixo, cima, .013), U = uni(d), V = uni(cruz([0, 1, 0], U)); m.cor(ACO, 1).chapa([[-.02, 0], [-.10, .13], [.02, .15], [.12, .12], [.05, 0]], ponta(t, d, -.07), U, V, .016, 1).chapa([[-.05, 0], [-.02, -.11], [-.005, -.02], [.02, 0]], ponta(t, d, -.04), U, V, .012, 1).tubo([[...ponta(t, d, -.03), .014], [...ponta(t, d, .20), .001]], 4, false);
}
export function machado(m, p, d, baixo, cima, k = 1) { const t = haste(m, p, d, baixo, cima, .014), U = uni(d), V = uni(cruz([0, 1, 0], U)); m.cor(ACO, 1).chapa([[-.035 * k, 0], [-.12 * k, .13 * k], [0, .16 * k], [.10 * k, .12 * k], [.035 * k, 0]], ponta(t, d, -.05), U, V, .018, 1); }
export function arco(m, p, h, curva, o = {}) {          // p = mão; h = meia altura; puxa = quanto a corda recua
  const N = 7, P = i => { const t = i / N * 2 - 1; return [p[0] - curva * t * t + (o.recurvo ? Math.max(0, Math.abs(t) - .72) * curva * 3.4 : 0), p[1], p[2] + t * h]; }, l = []; for (let i = 0; i <= N; i++) l.push([...P(i), .007 + .009 * (1 - Math.abs(i / N * 2 - 1))]);
  m.cor(o.cor ?? PAU).tubo(l, 5); const a = P(0), b = P(N), c = [Math.min(a[0], p[0]) - (o.puxa ?? 0), p[1] + (o.lado ?? 0), p[2]]; m.cor('#efe6cf').vara(a, c, .003, .003, 3).vara(c, b, .003, .003, 3);
  if (o.flecha) { m.cor('#c8a86a').vara(c, [p[0] + .05, p[1], p[2] + .01], .005, .005, 4); m.cor(FERRO, 1).vara([p[0] + .05, p[1], p[2] + .01], [p[0] + .09, p[1], p[2] + .01], .010, .001, 4); }
}
export function besta(m, p, d) {                        // p = gatilho
  d = uni(d); const L = [-d[1], d[0], 0], T = ponta(p, d, .30); m.cor(PAU2).tubo([[...ponta(p, d, -.16), .020, .030], [...p, .018, .024], [...T, .016, .020]], 5); const l = []; for (let i = 0; i <= 6; i++) { const t = i / 6 * 2 - 1; l.push([...soma(soma(T, vezes(L, t * .20)), vezes(d, -.10 * t * t)), .008 + .006 * (1 - Math.abs(t))]); }
  m.cor(FERRO, 1).tubo(l, 5); const a = l[0].slice(0, 3), b = l[6].slice(0, 3), c = ponta(p, d, .04); m.cor('#efe6cf').vara(a, soma(c, [0, 0, .022]), .004, .004, 3).vara(soma(c, [0, 0, .022]), b, .004, .004, 3); m.cor(FERRO, 1).vara(ponta(p, d, .30), ponta(p, d, .37), .007);
}
export function arcabuz(m, p, d, c = .62, r = .015, o = {}) {       // p = gatilho; c = comprimento do cano
  d = uni(d); const cima = uni(cruz(cruz(d, [0, 0, 1]), d)), alto = q => soma(q, vezes(cima, .018)); m.cor(o.pau ?? PAU2).tubo([[...soma(ponta(p, d, -.24), vezes(cima, -.05)), .020, .044], [...soma(ponta(p, d, -.12), vezes(cima, -.02)), .017, .028], [...p, .018, .022], [...ponta(p, d, c * .86), .013, .015]], 5);
  m.cor(FERRO, 1).tubo([[...alto(ponta(p, d, -.04)), r * 1.25], [...alto(ponta(p, d, c * .9)), r], [...alto(ponta(p, d, c * .93)), r * 1.35], [...alto(ponta(p, d, c)), r * 1.3]], 6); m.cor('#3a3434', 1).vara(alto(ponta(p, d, c)), alto(ponta(p, d, c + .004)), r * .7); m.cor(OURO, 1).caixa(soma(alto(p), [0, .012, -.012]), [.05, .012, .03]);
}
export function escudo(m, p, n, t, tipo = 'redondo') {  // p = centro; n = para onde olha
  n = uni(n); const L = uni(cruz([0, 0, 1], n)), U = cruz(n, L); if (tipo === 'redondo') {
    const S = 12, A = [[0, .055], [.45, .046], [.80, .022], [1, 0]], P = (i, k) => { const g = k / S * 2 * PI; return soma(p, soma(soma(vezes(L, Math.cos(g) * A[i][0] * t), vezes(U, Math.sin(g) * A[i][0] * t)), vezes(n, A[i][1] * t / .17))); };
    for (let i = 0; i < 3; i++) { if (i === 2) m.cor(ACO, 1, .9); else m.time(i ? 1 : 1.25); m.pano((u, v) => { const a = P(i, v * S), b = P(i + 1, v * S); return soma(vezes(a, 1 - u), vezes(b, u)); }, 1, S); } m.cor(OURO, 1).bola(ponta(p, n, .06 * t / .17), t * .16, 6, 4); m.cor(COURO2).pano((u, v) => soma(p, soma(soma(vezes(L, Math.cos(v * 2 * PI) * u * t), vezes(U, Math.sin(v * 2 * PI) * u * t)), vezes(n, -.006))), 1, S);
  } else { const c = [[0, -1.25], [.62, -.42], [.80, .30], [.74, .85], [0, .95], [-.74, .85], [-.80, .30], [-.62, -.42]].map(([a, b]) => [a * t, b * t]); m.cor(ACO, 1, .85).chapa(c, p, L, U, .030); m.time(1.05).chapa(c.map(([a, b]) => [a * .88, b * .88]), ponta(p, n, .009), L, U, .030); m.time(1.25, 1).chapa([[-.11, -.95], [.11, -.95], [.11, .80], [-.11, .80]].map(([a, b]) => [a * t, b * t]), ponta(p, n, .014), L, U, .030).chapa([[-.66, .12], [.66, .12], [.66, .34], [-.66, .34]].map(([a, b]) => [a * t, b * t]), ponta(p, n, .014), L, U, .030); }
}
export function bandeira(m, base, alto, larg, h, o = {}) {           // estandarte de pano, com o mastro
  const [x, y, z] = base; if (o.mastro !== 0) { m.cor(PAU2).vara(base, [x, y, z + alto], o.r ?? .014); m.cor(OURO, 1).bola([x, y, z + alto + .02], .026, 6, 4); }
  const T = z + alto - .02, P = (a, b) => (u, v) => [x - u * larg, y + .012 * Math.sin(u * 7), T - h * (a + (b - a) * v) * 1 - (o.cauda ? u * h * .18 * (1 - 2 * (a + (b - a) * v)) : 0)]; m.time(1.05).pano(P(0, .36), 6, 2, h * .55); m.time(1.35, 1).pano(P(.36, .64), 6, 1, h * .55); m.time(1.05).pano(P(.64, 1), 6, 2, h * .55); return m;
}

// ---------- gente
const cabelo = { castanho: '#5b3a22', preto: '#2c211d', ruivo: '#9a4f25', grisalho: '#8f8980' };
export function cabeca(m, tipo, o = {}) {               // centro da cabeça em z = .885
  const pele = o.pele ?? PELE, pelo = cabelo[o.cabelo ?? 'castanho'], olhos = () => { m.cor(PRETO); for (const s of [-1, 1]) m.bola([.072, s * .028, .895], .010, 4, 3); }, rosto = () => { m.cor(pele).bola([.008, 0, .885], [.078, .070, .088], 9, 7).bola([.086, 0, .878], [.018, .014, .020], 5, 4); olhos(); if (o.barba) m.cor(pelo).bola([.030, 0, .832], [.058, .056, .052], 7, 5); if (o.bigode) m.cor(pelo).caixa([.082, 0, .850], [.020, .062, .014]); };
  if (tipo === 'elmo' || tipo === 'salada') {
    if (tipo === 'salada') rosto(); m.cor(ACO, 1); if (tipo === 'elmo') { m.tubo([[.004, 0, .780, .070, .075], [.010, 0, .845, .078, .088], [.010, 0, .915, .080, .092]], 9, false).bola([.010, 0, .912], [.092, .080, .078], 9, 4, .5, 1).chapa([[-.05, -.005], [.05, .03], [.05, .075], [-.02, .085]], [.06, 0, .835], [1, 0, 0], [0, 0, 1], .09); m.cor(PRETO).caixa([.094, 0, .902], [.018, .105, .011]).caixa([.106, 0, .862], [.012, .010, .030]); }
    else { m.bola([-.004, 0, .905], [.094, .084, .082], 9, 4, .42, 1).chapa([[0, -.07], [-.09, -.045], [-.09, .045], [0, .07]], [-.06, 0, .878], [.95, 0, .22], [0, 1, 0], .012).caixa([.030, 0, .905], [.12, .168, .018]); }
    if (o.penacho) { m.time(1.15); m.tubo([[-.02, 0, .975, .022], [-.05, 0, 1.045, .040, .034], [-.12, 0, 1.06, .042, .034], [-.18, 0, 1.00, .030], [-.20, 0, .93, .006]], 6); } return;
  }
  rosto();
  if (tipo === 'chapel') m.cor(ACO, 1).bola([.004, 0, .920], [.086, .080, .068], 9, 4, .48, 1).tubo([[.004, 0, .918, .128, .132], [.004, 0, .934, .080, .086]], 11);          // chapéu de ferro
  else if (tipo === 'morriao') { m.cor(ACO, 1).bola([.004, 0, .915], [.088, .078, .082], 9, 4, .48, 1).chapa([[-.10, 0], [.10, 0], [.06, .055], [0, .075], [-.06, .055]], [.004, 0, .955], [1, 0, 0], [0, 0, 1], .012).pano((u, v) => { const g = v * 2 * PI, r = .07 + u * .055; return [.004 + Math.cos(g) * r * 1.22, Math.sin(g) * r * .92, .922 + .045 * u * Math.abs(Math.cos(g)) ** 3 - .008 * u]; }, 1, 14); if (o.penacho) m.time(1.2).tubo([[-.07, .05, .96, .012], [-.13, .06, 1.02, .026], [-.20, .06, .98, .006]], 5); }
  else if (tipo === 'cervelheira') m.cor(ACO, 1).bola([0, 0, .905], [.088, .080, .080], 9, 4, .44, 1);
  else if (tipo === 'capuz') m.cor(o.capuz ?? '#66713f').bola([-.012, 0, .893], [.090, .084, .098], 9, 5, .40, 1).tubo([[-.008, 0, .755, .125, .100], [-.014, 0, .835, .074, .070], [-.030, 0, .90, .080, .062]], 9, false).tubo([[-.06, 0, .965, .05], [-.16, 0, .955, .012]], 5);
  else if (tipo === 'chapeu') { m.time(.85).pano((u, v) => { const g = v * 2 * PI, r = .05 + u * .105; return [.0 + Math.cos(g) * r, Math.sin(g) * r, .940 + .022 * u * Math.sin(g * 2 + 1) + (Math.sin(g) > 0 ? .03 * u : 0)]; }, 1, 14).tubo([[0, 0, .935, .082, .084], [-.01, 0, .990, .070, .074], [-.012, 0, 1.0, .03]], 9); m.time(1.5, 1).tubo([[-.04, .07, .965, .014], [-.11, .10, 1.04, .030, .022], [-.19, .10, 1.06, .030, .020], [-.27, .09, 1.01, .006]], 5); }
  else if (tipo === 'palha') m.cor('#c9a95c').tubo([[0, 0, .925, .150, .150], [0, 0, .945, .085, .088], [0, 0, .995, .050]], 10);
  else if (tipo === 'gorro') { m.cor('#5c4030').tubo([[0, 0, .915, .088, .092], [0, 0, .955, .090, .094]], 9); m.time(1).tubo([[0, 0, .950, .080, .084], [-.02, 0, 1.02, .055], [-.05, 0, 1.055, .012]], 8); }
  else if (tipo === 'pontudo') { m.cor(ACO, 1).tubo([[0, 0, .905, .086, .094], [0, 0, .955, .070, .076], [0, 0, 1.03, .020], [0, 0, 1.10, .003]], 9, false); m.cor(FERRO, 1, .9).pano((u, v) => { const g = .9 + v * (2 * PI - 1.8), r = .088 + u * .03; return [Math.cos(g) * r, Math.sin(g) * r * .95, .912 - u * .13]; }, 1, 10); }
  else m.cor(pelo).bola([-.012, 0, .905], [.086, .078, .082], 8, 4, .42, 1);
}
// o: pano, calca, bota = cores ('time', 'claro' ou '#...'); armadura 0 nada, 1 gibão, 2 peitoral, 3 completa; d, e = mãos direita e esquerda; sela = montado
export function pessoa(m, o = {}) {
  const tinge = (c, k = 1) => c === 'time' ? m.time(k) : c === 'claro' ? m.time(k * 1.25, 1) : m.cor(c, 0, k), A = o.armadura ?? 0, sobe = o.sobe ?? .022, calca = o.calca ?? '#6b5a48', bota = o.bota ?? COURO2, corpo = () => m.anima(0, 0, 0, sobe);
  for (const s of [-1, 1]) {
    if (o.sela) { corpo(); A > 2 ? m.cor(ACO, 1) : tinge(calca); m.tubo([[0, s * .07, .50, .065, .070], [.17, s * .175, .40, .048, .052], [.12, s * .195, .16, .034, .038]], 7); A > 2 ? m.cor(ACO, 1, 1.1).bola([.175, s * .178, .40], .054, 6, 4) : 0; A > 2 ? m.cor(FERRO, 1) : m.cor(bota); if (A < 3) m.tubo([[.160, s * .190, .33, .046, .050], [.12, s * .197, .14, .038, .042]], 7); m.caixa([.15, s * .20, .07], [.17, .07, .065], .8); }
    else {
      m.anima(1, 0, .48, .44, s > 0 ? 0 : PI); A > 2 ? m.cor(ACO, 1) : s > 0 || !o.bicolor ? tinge(calca) : tinge('claro'); m.tubo([[0, s * .060, .50, .060, .068], [.014, s * .068, .28, .045, .050], [0, s * .072, .06, .032, .036]], 7);
      if (A > 2) m.cor(ACO, 1, 1.1).bola([.028, s * .068, .285], .050, 6, 4); if (o.bufante) { m.time(1).bola([0, s * .068, .415], [.088, .078, .090], 8, 5); m.time(1.2, 1); for (const g of [-.9, 0, .9]) m.tubo([[Math.cos(g) * .060, s * (.068 + s * Math.sin(g) * .055), .49, .014], [Math.cos(g) * .094, s * .068 + Math.sin(g) * .084, .415, .016], [Math.cos(g) * .060, s * .068 + Math.sin(g) * .055, .34, .012]], 4, false); }
      A > 2 ? m.cor(FERRO, 1) : m.cor(bota); if (o.cano && A < 3) m.tubo([[.010, s * .070, .24, .050, .055], [0, s * .072, .06, .036, .040]], 7); m.caixa([.026, s * .074, 0], [.155, .078, .07], .78);
    }
  }
  corpo(); tinge(o.pano ?? 'time', .95).tubo([[0, 0, .46, .100, .078], [0, 0, .56, .092, .070], [.004, 0, .68, .122, .084], [0, 0, .768, .112, .068], [0, 0, .805, .045, .042]], 10);
  if (o.saia !== 0) { const z = o.saia ?? .35; if (o.malha) m.cor(FERRO, 1, 1.05); else tinge(o.pano ?? 'time', .9); m.tubo([[0, 0, .56, .098, .078], [0, 0, o.sela ? Math.max(z, .44) : z, o.sela ? .125 : .128, o.sela ? .13 : .112]], 10, false); }
  if (A === 1) { tinge(o.gibao ?? '#a98e5e').tubo([[0, 0, .50, .106, .084], [0, 0, .57, .100, .078], [.004, 0, .68, .130, .092], [0, 0, .765, .118, .075], [0, 0, .80, .05, .048]], 10); }
  if (A > 1) { m.cor(ACO, 1).tubo([[0, 0, .53, .104, .084], [.004, 0, .58, .102, .084], [.016, 0, .68, .132, .104], [.006, 0, .765, .118, .080], [0, 0, .805, .052, .050]], 10); m.cor(ACO, 1, .9).tubo([[0, 0, .555, .106, .086], [0, 0, .46, .138, .120]], 10, false); if (o.faixa !== 0) { m.time(1.1); m.tubo([[.10, .085, .75, .020, .012], [.125, 0, .66, .020, .012], [.085, -.095, .56, .020, .012]], 4, false); } }
  if (o.tabardo) { const b = o.tabardo === true ? 'time' : o.tabardo; tinge(b, 1.05).tubo([[0, 0, .52, .112, .094], [.004, 0, .58, .108, .090], [.012, 0, .69, .136, .106], [0, 0, .772, .114, .080]], 10, false).tubo([[0, 0, .54, .112, .094], [0, 0, o.sela ? .44 : .30, .142, .130]], 10, false); }
  m.cor(COURO2).tubo([[0, 0, .535, A > 1 ? .110 : .104, A > 1 ? .092 : .084], [0, 0, .562, A > 1 ? .108 : .102, A > 1 ? .090 : .082]], 10, false); m.cor(OURO, 1).caixa([A > 1 ? .092 : .084, 0, .536], [.012, .030, .026]);
  if (o.capa) tinge(o.capa, .9).pano((u, v) => [-.075 - .10 * v - .03 * Math.sin(u * PI), (u - .5) * (.20 + .16 * v), .775 - v * (o.sela ? .42 : .55)], 6, 4);
  for (const s of [1, -1]) {
    const H = s > 0 ? o.d : o.e, S = [0, s * .140, .735], h = H ?? [.05, s * .205, .45]; H ? corpo() : m.anima(1, 0, .735, .42, s > 0 ? PI : 0);
    const D = sub(h, S), L = Math.hypot(...D), u = uni(D), q = [-.50, s * .26, -.85], k = uni(sub(q, vezes(u, q[0] * u[0] + q[1] * u[1] + q[2] * u[2]))), E = soma(soma(S, vezes(D, .5)), vezes(k, Math.sqrt(Math.max(.036 - L * L / 4, .0004))));
    A > 2 ? m.cor(ACO, 1) : s > 0 || !o.bicolor ? tinge(o.manga ?? o.pano ?? 'time', 1.05) : tinge('claro'); m.tubo([[...S, .050], [...E, .038], [...h, .030]], 7); if (o.fofa) { tinge('time', 1.05).bola(soma(vezes(S, .6), vezes(E, .4)), [.075, .070, .085], 7, 5); m.time(1.25, 1); for (const g of [0, 1.6, 3.2, 4.7]) { const c = soma(vezes(S, .6), vezes(E, .4)); m.tubo([[c[0] + Math.cos(g) * .045, c[1] + Math.sin(g) * .042, c[2] + .062, .010], [c[0] + Math.cos(g) * .078, c[1] + Math.sin(g) * .073, c[2], .014], [c[0] + Math.cos(g) * .045, c[1] + Math.sin(g) * .042, c[2] - .062, .010]], 4, false); } }
    if (A > 1) { m.cor(ACO, 1, 1.08).bola([0, s * .145, .748], [.066, .062, .058], 8, 5); if (A > 2) m.bola(E, .044, 6, 4); } A > 2 ? m.cor(FERRO, 1) : m.cor(o.luva ?? o.pele ?? PELE); m.bola(h, .034, 6, 5);
  }
  corpo(); m.cor(o.pele ?? PELE).tubo([[0, 0, .78, .040], [.004, 0, .84, .038]], 6, false); cabeca(m, o.elmo, o); return m;
}

// ---------- cavalos. Cernelha em z = .78; o cavaleiro entra com 0.30 de altura a mais
const PELAGEM = { baio: ['#7d4f2c', '#2b1c15'], preto: ['#39302d', '#1d1817'], tordilho: ['#b9b3a9', '#6f6a66'], alazao: ['#9a5a2c', '#c08a4c'], branco: ['#ddd6c8', '#b9b0a0'], escuro: ['#553522', '#1f1512'] };
export function cavalo(m, o = {}) {
  const [c, crina] = PELAGEM[o.pelo ?? 'baio'], sobe = .035; for (const [x, s, f] of [[.27, -1, 0], [.27, 1, PI], [-.33, -1, PI], [-.33, 1, 0]]) {
    m.anima(1, x, .55, .50, f + (x < 0 ? .35 : 0)); const t = x < 0; m.cor(c).tubo(t ? [[x + .02, s * .085, .64, .066, .105], [x + .01, s * .090, .46, .046, .062], [x - .055, s * .090, .30, .027, .032], [x - .02, s * .090, .07, .023, .026]] : [[x, s * .080, .62, .055, .075], [x, s * .088, .42, .036, .042], [x + .01, s * .088, .27, .027, .030], [x, s * .088, .07, .023, .026]], 7); m.cor(crina, 0, .9).tubo([[x + (t ? -.02 : 0), s * .089, .085, .027, .031], [x + (t ? -.005 : .015), s * .089, 0, .036, .044]], 7);
  }
  m.anima(0, 0, 0, sobe).cor(c).tubo([[-.50, 0, .70, .035], [-.46, 0, .69, .115, .12], [-.32, 0, .67, .155, .165], [-.08, 0, .645, .150, .155], [.14, 0, .65, .150, .165], [.30, 0, .68, .120, .155], [.37, 0, .70, .070, .10], [.405, 0, .70, .012, .02]], 11);
  m.tubo([[.22, 0, .74, .085, .150], [.36, 0, .90, .062, .105], [.46, 0, 1.04, .050, .072], [.50, 0, 1.10, .035, .04]], 9).tubo([[.43, 0, 1.08, .052, .062], [.54, 0, 1.03, .050, .064], [.66, 0, .94, .036, .042], [.72, 0, .895, .032, .034]], 8);
  for (const s of [-1, 1]) { m.tubo([[.445, s * .032, 1.12, .016, .010], [.450, s * .040, 1.185, .002]], 4, false); } m.cor(PRETO); for (const s of [-1, 1]) m.bola([.555, s * .047, 1.045], .011, 4, 3).bola([.725, s * .018, .905], .008, 4, 3);
  m.cor(crina); if (!o.barda) m.tubo([[.50, 0, 1.15, .014, .028], [.40, 0, 1.07, .018, .05], [.28, 0, .92, .018, .05], [.18, 0, .82, .012, .02]], 5); m.tubo([[-.49, 0, .77, .022], [-.58, 0, .70, .038], [-.61, 0, .52, .040], [-.58, 0, .34, .008]], 6);
  m.cor(COURO2).tubo([[.60, 0, .99, .048, .056], [.615, 0, .977, .047, .055]], 8, false); for (const s of [-1, 1]) m.tubo([[.66, s * .036, .95, .007], [.42, s * .085, .95, .007], [.17, s * .045, .91, .006]], 4, false);
  if (o.barda) {                                        // armadura e pano do cavalo
    m.time(1).tubo([[-.52, 0, .70, .08, .10], [-.48, 0, .68, .140, .145], [-.32, 0, .665, .180, .185], [-.08, 0, .645, .172, .175], [.14, 0, .65, .172, .185], [.30, 0, .68, .150, .175], [.40, 0, .71, .07, .10]], 11); m.time(.95).pano((u, v) => { const g = (u - .5) * 2 * PI * .90, r = 1 + v * .16; return [-.07 + Math.cos(g + PI) * .46 * r * -1, Math.sin(g + PI) * .19 * r * -1, .66 - v * .30]; }, 18, 1); m.time(1.35, 1).pano((u, v) => { const g = (u - .5) * 2 * PI * .90, r = 1.165; return [-.07 + Math.cos(g + PI) * .46 * r * -1, Math.sin(g + PI) * .19 * r * -1, .375 - v * .035]; }, 18, 1);
    m.cor(ACO, 1).tubo([[.24, 0, .76, .095, .155], [.36, 0, .91, .072, .112], [.46, 0, 1.05, .058, .078]], 9, false).tubo([[.46, 0, 1.10, .050, .050], [.56, 0, 1.045, .056, .062], [.67, 0, .955, .040, .044]], 7).bola([.33, 0, .69], [.125, .158, .150], 10, 7); m.cor(OURO, 1).tubo([[.555, 0, 1.095, .016], [.60, 0, 1.18, .002]], 5, false);
  } else if (o.manta) m.time(1).pano((u, v) => { const g = (v - .5) * 2.7; return [-.19 + u * .34, Math.sin(g) * .170, .655 + Math.cos(g) * .172]; }, 3, 7).time(1.3, 1).pano((u, v) => { const g = (v - .5) * 2.75; return [-.205 + u * .022, Math.sin(g) * .172, .655 + Math.cos(g) * .174]; }, 1, 7);
  m.cor(COURO).tubo([[-.14, 0, .825, .07, .02], [-.10, 0, .825, .085, .03], [.06, 0, .825, .080, .028], [.10, 0, .850, .045, .04]], 7); return m;
}
export const montado = (m, o, c = {}) => { cavalo(m, c); m.em([-.02, 0, .305], [0, 0, 0], 1, () => { pessoa(m, { ...o, sela: true, sobe: .035 }); o.leva?.(m); }); return m; };

// ---------- artilharia
export function canhao(m, o = {}) {                     // sobre duas rodas, apontado para a frente
  const { c = 1, r = .075, z = .34, aro = .30, cor = '#b08a3c', inc = .06 } = o; for (const s of [-1, 1]) m.cor(PAU2).roda([0, s * (r + .13), aro], aro, .05, 8); m.cor(PAU).tubo([[0, -r - .15, aro, .025], [0, r + .15, aro, .025]], 6);
  for (const s of [-1, 1]) m.cor(PAU).chapa([[.22, .02], [.18, .12], [-.12, .10], [-.82, -.24], [-.82, -.32], [-.60, -.30], [-.10, -.06]], [0, s * (r + .035), z], [1, 0, 0], [0, 0, 1], .040); m.caixa([-.74, 0, z - .30], [.10, r * 2 + .06, .05]).caixa([-.25, 0, z - .07], [.08, r * 2 + .06, .05]);
  m.em([0, 0, z + r + .06], [0, -inc, 0], 1, () => { const f = c * .68, t = c * .32; m.cor(cor, 1).bola([-t - .055, 0, 0], r * .42, 7, 5).tubo([[-t - .03, 0, 0, r * .5], [-t, 0, 0, r * 1.18], [-t + .05, 0, 0, r * 1.18], [-t + .06, 0, 0, r * 1.02], [0, 0, 0, r * .98], [.02, 0, 0, r * 1.10], [.05, 0, 0, r * 1.10], [.06, 0, 0, r * .86], [f - .08, 0, 0, r * .70], [f - .07, 0, 0, r * .84], [f - .04, 0, 0, r * .92], [f, 0, 0, r * .86]], 11); m.cor('#1d1818').tubo([[f, 0, 0, r * .50], [f + .003, 0, 0, r * .50]], 9); m.cor(cor, 1, .9).tubo([[.03, -r * 1.7, 0, r * .30], [.03, r * 1.7, 0, r * .30]], 7); });
  return m;
}

// ---------- navios. Linha d'água em z = 0. S = cortes do casco: [x, meia largura, altura do convés]
const lerpS = (S, u) => { const t = Math.max(0, Math.min(S.length - 1.0001, u * (S.length - 1))), i = t | 0, f = t - i; return S[i].map((a, k) => a + (S[i + 1][k] - a) * f); };
export function casco(m, S, o = {}) {
  const cor = o.cor ?? '#7a5030', n = S.length - 1, lado = (s, de, ate, fora = 0) => (u, v) => { const [x, w, z] = lerpS(S, u), t = de + (ate - de) * v, h = -.16 + (z + .16) * t, b = w * (.35 + .65 * Math.sin(Math.min(1, t * 1.25) * PI / 2)) * (t > .75 ? 1 - (t - .75) * (o.fecha ?? .25) : 1) + fora; return [x, s * b, h]; };
  for (const s of [-1, 1]) { m.cor(cor).pano(lado(s, 0, 1), n * 2, 6); m.cor(cor, 0, .62); for (const t of o.cintas ?? [.62, .80]) m.pano(lado(s, t, t + .035, .012), n * 2, 1); if (o.faixa) m.time(1.05).pano(lado(s, o.faixa[0], o.faixa[1], .008), n * 2, 1); m.cor(cor, 0, .75).pano(lado(s, .97, 1.03, .006), n * 2, 1); for (const [t, x0, x1, q] of o.canhoes ?? []) for (let i = 0; i < q; i++) { const u = x0 + (x1 - x0) * i / Math.max(q - 1, 1), p = lado(s, t, t)(u, 0); m.cor('#c9b183').caixa([p[0], p[1], p[2] - .026], [.066, .024, .058]); m.cor('#241a18').caixa([p[0], p[1] + s * .004, p[2] - .019], [.046, .026, .044]); m.cor('#3f3c3e', 1).vara(p, [p[0], p[1] + s * .055, p[2]], .013, .012, 6); } }
  m.cor('#b08d5c').pano((u, v) => { const [x, w, z] = lerpS(S, u); return [x, (v * 2 - 1) * w * (1 - .25 * (o.fecha ?? .25)), z * .90]; }, n * 2, 2); const [x, w, z] = S[0]; m.cor(cor, 0, .9).pano((u, v) => [x, (u * 2 - 1) * w * (.35 + .65 * Math.sin(Math.min(1, v * 1.25) * PI / 2)), -.16 + (z + .16) * v], 4, 4); return m;
}
export function castelo(m, x0, x1, w0, w1, z, h, o = {}) {           // bloco do castelo de popa ou proa, com parapeito
  const cor = o.cor ?? '#8a5c36', P = (s, k) => (u, v) => [x0 + (x1 - x0) * u, s * (w0 + (w1 - w0) * u) * k, z + h * v]; for (const s of [-1, 1]) { m.cor(cor).pano(P(s, 1), 1, 1); m.cor(cor, 0, .62).pano((u, v) => { const p = P(s, 1.012)(u, .90 + v * .12); return p; }, 1, 1); if (o.cor2 !== 0) m.time(1).pano((u, v) => P(s, 1.008)(u, .45 + v * .25), 1, 1); m.cor('#241a18'); const q = o.janelas ?? 0; for (let i = 0; i < q; i++) { const p = P(s, 1)((i + .5) / q, .28); m.caixa([p[0], p[1], p[2] - .018], [.036, .020, .040]); } }
  m.cor(cor, 0, .92); for (const [x, w] of [[x0, w0], [x1, w1]]) m.pano((u, v) => [x, (u * 2 - 1) * w, z + h * v], 1, 1); m.cor('#b08d5c').pano((u, v) => { const x = x0 + (x1 - x0) * u; return [x, (v * 2 - 1) * (w0 + (w1 - w0) * u), z + h * .80]; }, 1, 1); if (o.ameias) { m.cor(cor, 0, .8); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const u = (i + .5) / 4; m.caixa([x0 + (x1 - x0) * u, s * (w0 + (w1 - w0) * u), z + h], [.05, .02, .045]); } } return m;
}
export function mastro(m, x, z, h, o = {}) { m.cor(PAU2).vara([x, 0, z], [x - (o.cai ?? 0), 0, z + h], o.r ?? .022, (o.r ?? .022) * .6, 6); if (o.cesto) m.cor(PAU).tubo([[x, 0, z + h * o.cesto, .035], [x, 0, z + h * o.cesto + .06, .062]], 8); if (o.flamula !== 0) { const T = z + h; m.time(1.15).pano((u, v) => [x - u * .30, .01 * Math.sin(u * 6), T - .01 - v * .085 * (1 - u * .75)], 6, 1, .05); } for (const s of [-1, 1]) if (o.cabos) m.cor('#40332a').vara([x - .06, s * o.cabos, z], [x, 0, z + h * .80], .004, .003, 3).vara([x + .06, s * o.cabos, z], [x, 0, z + h * .80], .004, .003, 3); return m; }
export function redonda(m, x, z, w, h, o = {}) {                     // vela quadrada, com a faixa da facção
  const V = (a, b, f) => (u, v) => { const q = a + (b - a) * u; return [x + .03 + f + (o.bojo ?? .16) * Math.sin(PI * (.12 + v * .80)) * (1 - .30 * (2 * q - 1) ** 2) * Math.min(1, w), (q - .5) * w * (1 - .16 * v), z + h * v]; }; m.cor(PAU2).vara([x + .025, -w * .50, z + h], [x + .025, w * .50, z + h], .014, .014); if (o.time) m.time(1.12).pano(V(0, 1, 0), 6, 6); else m.cor('#e6dcc2').pano(V(0, 1, 0), 6, 6); (o.time ? m.time(1.5, 1) : m.time(1.08)).pano(V(.38, .62, .006), 2, 6).pano(V(.38, .62, -.006), 2, 6); m.pano((u, v) => V(.10, .90, .007)(u, .46 + v * .18), 6, 1).pano((u, v) => V(.10, .90, -.007)(u, .46 + v * .18), 6, 1); return m;
}
export function latina(m, x, z, c, o = {}) {                          // vela triangular: verga inclinada, ponta solta para trás
  const A = [x + c * .46, 0, z - c * .12], B = [x - c * .34, 0, z + c * .60], C = [x - c * .52, 0, z - c * .16], P = (a, b, f) => (u, v) => { const q = a + (b - a) * u, Y = soma(vezes(A, 1 - q), vezes(B, q)), p = soma(vezes(Y, 1 - v), vezes(C, v)); return [p[0], p[1] + f + .16 * c * Math.sin(PI * Math.min(1, v * 1.02)) * Math.sin(PI * (.1 + q * .8)), p[2]]; };
  m.cor(PAU2).vara(A, B, .016, .010); m.cor('#e6dcc2').pano(P(0, 1, 0), 6, 6); m.time(1.08).pano(P(.36, .62, .006), 2, 6).pano(P(.36, .62, -.006), 2, 6); return m;
}
export function remos(m, x0, x1, n, w, z, c = .42) { for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * i / (n - 1); m.anima(4, x, s * w, s, z).cor('#c29a5e'); m.vara([x, s * (w - .05), z + .02], [x - .05, s * (w + c), -.02], .009, .009, 4); m.cor('#d8b678').caixa([x - .055, s * (w + c * .98), -.045], [.022, .10, .035]); } return m.anima(); }
export function chama(m, p, k = 1) { for (const [h, r, c] of [[.15, .092, '#ffe27a'], [.27, .078, '#ff9a2e'], [.40, .056, '#e2461c']]) { m.cor(c, 4); m.tubo([[p[0], p[1], p[2], r * k * .7], [p[0], p[1], p[2] + h * .3 * k, r * k], [p[0] - .03 * k, p[1], p[2] + h * .7 * k, r * .55 * k], [p[0] - .07 * k, p[1], p[2] + h * k, .002]], 7, false); } return m; }
