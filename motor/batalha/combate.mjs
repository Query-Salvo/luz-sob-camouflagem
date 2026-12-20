// Contas da batalha: visão, tiro, pontos de vantagem (PV), baixas e previsão. Nada aqui muda o estado.
import { TERRENOS } from './campo.mjs';
import { TROPAS, tem, montado, ligeira, art, arma, ehPique, atirador, quadro } from './tropas.mjs';

export const casa = (E, x, y) => x >= 0 && y >= 0 && x < E.L && y < E.A ? E.casas[y * E.L + x] : null, terra = (E, u) => TERRENOS[casa(E, u.x, u.y).t];
export const giroEntre = (a, b) => { const d = Math.abs(a - b) % 8; return Math.min(d, 8 - d); };                     // em oitavos de volta (1 = 45°)
export const anguloDe = (u, x, y) => { const a = Math.atan2(y - u.y, x - u.x) - u.dir * Math.PI / 4; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180 / Math.PI; };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), vivas = (E, lado) => E.unidades.filter(u => !u.fora && (lado == null || u.lado === lado)), emCasa = (E, x, y) => E.unidades.find(u => !u.fora && u.x === x && u.y === y);
export const inimigas = (E, u) => vivas(E, 1 - u.lado), emCombate = u => u.combate.length > 0;
const vizinhas = (E, u) => vivas(E, u.lado).filter(v => v !== u && Math.abs(v.x - u.x) <= 1 && Math.abs(v.y - u.y) <= 1);

// desordem do terreno: 0 nenhuma, 1 leve, 2 média, 3 grave
export function desordem(E, u, x = u.x, y = u.y) {
  const c = casa(E, x, y), d = TERRENOS[c.t].dif, k = TROPAS[u.tipo].classe; if (d < 2 || k === 'leve') return 0; if (c.t === 'aldeia' && !montado(u)) return k === 'pesado' ? 1 : 0;
  const solto = k === 'medio' || k === 'turba' || k === 'dragao'; return d === 2 ? (solto ? 0 : k === 'couraca' ? 3 : k === 'pesado' ? 1 : 2) : solto ? 2 : 3;
}
const FRACA = [1, .9, .8, .6], MORAL = [1, .8, .5, .15];
// a trincheira cobre a frente da casa e as duas diagonais ao lado dela
export const entrincheirada = (E, u, de) => { const c = casa(E, u.x, u.y); return c.forte != null && !montado(u) && (!de || giroEntre(c.forte, Math.round(Math.atan2(de.y - u.y, de.x - u.x) / Math.PI * 4 + 8) % 8) <= 1); };
// "Pique e Tiro": pique e atirador amigos em casas vizinhas se protegem. Nas unidades do jogo eles são separados; no Pike and Shot vinham na mesma unidade
export const parceiro = (E, u) => ehPique(u) ? vizinhas(E, u).some(v => atirador(v) && v.coesao < 2) : atirador(u) && !ligeira(u) ? vizinhas(E, u).some(v => ehPique(v) && v.coesao < 2) : false;
export const protegida = (E, u, de) => !montado(u) && (entrincheirada(E, u, de) || casa(E, u.x, u.y).t === 'aldeia' || !art(u) && (parceiro(E, u) || tem(u, 'estacas') && !u.moveu));
export const flancoAmeacado = (E, u) => !quadro(u) && inimigas(E, u).some(v => v.coesao < 2 && !ligeira(v) && !art(v) && !emCombate(v) && dist(u, v) <= (montado(v) ? 4.3 : 2.3) && anguloDe(u, v.x, v.y) > 100 && anguloDe(v, u.x, u.y) <= 46);

// ---------- visão e linha de tiro
function tapado(E, a, b) {
  const n = Math.ceil(dist(a, b) * 4), ha = casa(E, a.x, a.y).h + 12, hb = casa(E, b.x, b.y).h + 12;
  for (let i = 1; i < n; i++) { const k = i / n, x = Math.round(a.x + (b.x - a.x) * k), y = Math.round(a.y + (b.y - a.y) * k); if (x === a.x && y === a.y || x === b.x && y === b.y) continue; const c = casa(E, x, y); if (c.h + (TERRENOS[c.t].tapa ? 45 : 0) > ha + (hb - ha) * k) return true; }
  return false;
}
export const avista = (E, a, b) => !tapado(E, a, b);
export const VISTA = 30;                                                                    // até onde se distingue tropa formada: 3 km
export function visiveis(E, lado) {
  const meus = vivas(E, lado), s = new Set();
  for (const v of vivas(E, 1 - lado)) { const esconde = terra(E, v).esconde && !montado(v) && !v.moveu && !v.mostrou && !emCombate(v); if (meus.some(u => dist(u, v) < 2.3 || !esconde && dist(u, v) <= VISTA && avista(E, u, v))) s.add(v.id); }
  return s;
}
function linhaDeTiro(E, u, v) {
  const D = dist(u, v), a = art(u), hu = casa(E, u.x, u.y).h, hv = casa(E, v.x, v.y).h; if (tapado(E, u, v)) return false;
  for (const w of vivas(E)) {
    if (w === u || w === v) continue; const t = ((w.x - u.x) * (v.x - u.x) + (w.y - u.y) * (v.y - u.y)) / (D * D); if (t <= .02 || t >= .98 || Math.hypot(u.x + (v.x - u.x) * t - w.x, u.y + (v.y - u.y) * t - w.y) > .38) continue;
    const dw = t * D, hw = casa(E, w.x, w.y).h; if (a && dw > 1.5 && (hu > hw || hv > hw)) continue; if (a && dw > 2.1 && w.lado === u.lado && TROPAS[w.tipo].classe === 'leve') continue; return false;
  }
  return true;
}

// ---------- tiro
export function podeAtirar(E, u) { return !u.fora && !!arma(u) && !u.atirou && u.coesao < 3 && !emCombate(u) && !u.persegue && !u.semOrdem && !(art(u) && (u.moveu || u.atrelada)); }
export function tiro(E, u, v) {
  const w = arma(u), d = dist(u, v), ang = anguloDe(u, v.x, v.y); if (!w || v.fora || emCombate(v) || d > Math.max(w.curto, w.longo) + .45 || ang > 46 || !linhaDeTiro(E, u, v)) return null;
  const longe = d > w.curto + .45, meio = ang > 24, itens = [], T = TROPAS[v.tipo], m = (nome, k) => { if (k !== 1) itens.push([nome, k]); return k; };
  let f = w.forca ? w.forca * u.homens / u.max * w.fator : Math.min(u.homens, montado(u) ? 250 : 500) * w.fator;
  f *= m('Alcance longo', longe ? .5 : 1) * m('Alvo no canto do arco', meio ? .5 : 1) * m('Moveu-se ou virou', u.moveu ? .65 : 1) * m(['', 'Atirador abalado', 'Atirador fragmentado', ''][u.coesao], MORAL[u.coesao]) * m('Terreno desordena o atirador', FRACA[desordem(E, u)]);
  f *= m('Alvo disperso', ligeira(v) ? .66 : 1) * m('Armadura', w.fogo ? 1 - T.arm / 100 * (longe ? .25 : .08) : 1 - T.arm / 100 * .55);
  f *= m('Cobertura', 1 - Math.max(terra(E, v).cobre ?? 0, entrincheirada(E, v, u) ? .5 : 0, tem(v, 'paves') && !v.moveu && anguloDe(v, u.x, u.y) <= 70 ? .33 : 0));
  if (w.forca && v.max > 600) f *= m('Alvo grande', 1.25); if (w.forca && anguloDe(v, u.x, u.y) > 100) f *= m('Tiro de enfiada', 1.3);
  if (!montado(u) && !art(u) && !montado(v) && flancoAmeacado(E, u)) f *= m('Flanco do atirador ameaçado', .8);
  if (montado(v)) f *= .5; return { id: v.id, longe, meio, media: f, min: Math.round(f * .7), max: Math.round(f * 1.3), itens, d };
}
export const alvosTiro = (E, u, ve) => podeAtirar(E, u) ? inimigas(E, u).filter(v => !ve || ve.has(v.id)).map(v => tiro(E, u, v)).filter(Boolean) : [];

// ---------- corpo a corpo
export const forca = u => montado(u) ? Math.min(u.homens, 250) * 1.5 : Math.min(u.homens, 500);
// PV de a contra b, como lista de [motivo, valor]. o = { noChoque, carrega: a atacou, carregaB: b atacou, flanco: 0 | 1 | 2, por onde a pega b }
export function vantagens(E, a, b, o = {}) {
  const l = [], mais = (n, v) => l.push([n, v]), Ta = TROPAS[a.tipo], Tb = TROPAS[b.tipo];
  if (o.noChoque && o.flanco) return [[o.flanco === 2 ? 'Carga pela retaguarda' : 'Carga pelo flanco', ligeira(a) && !ligeira(b) ? 50 : 200]];
  const aberto = terra(E, a).dif === 0 && terra(E, b).dif === 0 && !entrincheirada(E, a, b) && !entrincheirada(E, b, a), da = desordem(E, a), firmeB = b.coesao === 0 && desordem(E, b) < 2, inteiraA = a.coesao < 2 && da < 3, protB = protegida(E, b, a), protA = protegida(E, a, b), quebra = tem(a, 'quebra');
  const hasteB = ehPique(b) || atirador(b) && protB, barra = firmeB && !o.carregaB && hasteB;                   // piques (ou atirador protegido) parados e firmes barram a carga
  const muralha = !quebra && (quadro(b) || hasteB && protB);
  if (art(a)) { if (!protA) mais('Artilharia desprotegida', -100); }
  else if (o.noChoque) {
    if (tem(a, 'impeto')) mais('Choque a pé', montado(b) ? -50 : 100); else if (tem(a, 'haste') && !montado(b) && !muralha) mais('Arma pesada', 100);
    if (montado(b) && !o.carrega && inteiraA) { if (ehPique(a)) mais('Piques parados', 100); else if (atirador(a) && protA) mais('Atirador protegido', 100); else if (tem(a, 'haste')) mais('Alabardas contra cavalo', 50); }
    if (tem(a, 'lancaleve') && !muralha && !montado(b)) mais('Lança curta', 50);
    if (montado(a) && aberto && !barra && !tem(b, 'lanca')) { if (tem(a, 'lanca')) mais('Lança pesada', 100); else if (tem(a, 'investida')) mais('Investida', 100); }
    if (montado(a) && !ligeira(a) && aberto && !montado(b) && !protB && ['leve', 'medio', 'turba'].includes(Tb.classe)) mais('Cavalo contra infantaria aberta', 100);
  } else {
    if (montado(b) && inteiraA && (ehPique(a) || atirador(a) && protA)) mais(ehPique(a) ? 'Piques contra cavalo' : 'Atirador protegido', 100);
    const anula = !quebra && firmeB && hasteB; if (tem(a, 'haste') && !muralha) mais('Arma pesada', 100); else if (tem(a, 'espada') && !anula) mais('Espada', 100); else if (tem(a, 'pistola') && !anula) mais('Pistola', 100);
  }
  if (quadro(a) && aberto && !tem(b, 'quebra')) mais('Quadrado de piques', 100); else if (ehPique(a) && !montado(b) && a.coesao < 2 && da < 2 && !tem(b, 'quebra') && !ehPique(b)) mais('Parede de piques', 50);
  if (!o.noChoque && !tem(b, 'haste') && !art(a) && Ta.arm > Tb.arm) mais('Armadura melhor', Math.min(50, Math.round((Ta.arm - Tb.arm) / 5) * 5));
  const h = casa(E, a.x, a.y).h - casa(E, b.x, b.y).h; if (h > 0) mais('Terreno mais alto', h >= 100 ? 100 : 25);
  if (entrincheirada(E, a, b) && !tem(b, 'sapa') && !o.carrega) mais('Trincheira', 100);
  if (Ta.q) mais(['Recrutas', '', 'Veteranos', 'Elite'][Ta.q + 1], [-50, 0, 35, 70][Ta.q + 1]); return l;
}
const soma = l => l.reduce((s, x) => s + x[1], 0);
// dano e baixas médias que cada lado causa. No choque só luta quem encosta: os dois lados entram com a força do menor
export function confronto(E, a, b, { noChoque = false, carrega = null, flanco = 0 } = {}) {
  const ca = carrega === a.id, cb = carrega === b.id, pego = noChoque && flanco, pa = pego && cb ? [] : vantagens(E, a, b, { noChoque, carrega: ca, carregaB: cb, flanco: ca ? flanco : 0 }), pb = pego && ca ? [] : vantagens(E, b, a, { noChoque, carrega: cb, carregaB: ca, flanco: cb ? flanco : 0 });
  const liq = Math.max(-200, Math.min(200, soma(pa) - soma(pb))), fa = forca(a), fb = forca(b), base = noChoque ? .050 : .058;
  const ef = (u, f, v, g) => { const k = noChoque ? Math.min(f, g) : f > g ? g + (f - g) / 2 : f, des = u.id === carrega ? Math.max(desordem(E, u), desordem(E, u, v.x, v.y)) : desordem(E, u); return k * MORAL[u.coesao] * FRACA[des] * (1 - Math.min(.5, .2 * Math.max(0, u.combate.length - 1))); };
  const danoA = ef(a, fa, b, fb) * base * (1 + liq / 300), danoB = ef(b, fb, a, fa) * base * (1 - liq / 300), homens = (u, d) => d / (montado(u) ? 1.5 : 1);
  return { liq, pa, pb, danoA, danoB, baixasA: homens(a, danoB), baixasB: homens(b, danoA) };
}
export const SORTE = [.65, .70];                 // cada lado multiplica o dano por .65 + sorte × .70
// chance de vencer, empatar e perder: vence quem causa 20% a mais
export function chances(E, a, b, o) {
  const c = confronto(E, a, b, o), N = 24, s = i => SORTE[0] + SORTE[1] * (i + .5) / N; let v = 0, p = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = c.danoA * s(i), y = c.danoB * s(j); if (x * .8 > y) v++; else if (y * .8 > x) p++; }
  return { ...c, vence: v / N / N, perde: p / N / N, empata: 1 - (v + p) / N / N };
}
