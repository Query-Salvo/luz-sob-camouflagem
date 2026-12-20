// Ordens e turnos da batalha. ordenar() e encerrar() mudam o estado e devolvem a lista do que aconteceu, para a tela animar.
import { TERRENOS, DX, DY, sorteio } from './campo.mjs';
import { TROPAS, tem, classe, montado, ligeira, art, quadro, deChoque } from './tropas.mjs';
import { SORTE, casa, terra, giroEntre, anguloDe, dist, vivas, emCasa, inimigas, emCombate, desordem, entrincheirada, flancoAmeacado, alvosTiro, podeAtirar, tiro, confronto, chances, visiveis } from './combate.mjs';
export * from './combate.mjs';

const dado = E => { const r = sorteio(E.sorte)(); E.sorte = Math.imul(E.sorte, 1664525) + 1013904223 | 0; return r; }, d6 = E => 1 + (dado(E) * 6 | 0), rumo = (a, b) => [0, 1, 2, 3, 4, 5, 6, 7].find(i => a.x + DX[i] === b.x && a.y + DY[i] === b.y);
export const porId = (E, id) => E.unidades.find(u => u.id === id);
export const unidade = (id, lado, tipo, x, y, dir) => ({ id, lado, tipo, x, y, dir, homens: TROPAS[tipo].homens, max: TROPAS[tipo].homens, coesao: 0, pa: TROPAS[tipo].pa, combate: [], perdeu: { tiro: 0, corpo: 0, art: false }, dados: {}, caiu: {}, atrelada: false, fugas: 0, ini: [x, y] });
export function criarBatalha({ campo, unidades, postura = [0, 0], semente = 1, limite = 24 }) { const E = { ...campo, unidades, postura, sorte: Math.imul(semente, 69069) + 1 | 0, turno: 1, vez: 0, limite, fim: null }; for (const u of unidades) u.ini = [u.x, u.y]; return E; }

// ---------- andar
const SOLTOS = ['leve', 'medio', 'turba', 'dragao'];
// pela estrada (de uma casa de estrada para outra) o passo custa 3, em qualquer terreno
const custoPasso = (E, u, x, y, d) => { const c = casa(E, x, y); if (!c) return Infinity; if (c.via && casa(E, x - DX[d], y - DY[d])?.via) return d % 2 ? 4.5 : 3; const t = TERRENOS[c.t].dif, k = TROPAS[u.tipo].classe; if (t === 9 || t === 3 && art(u)) return Infinity; const m = t === 3 ? k === 'leve' ? 4 : k === 'medio' || k === 'turba' ? 6 : 8 : t === 2 && !SOLTOS.includes(k) ? 6 : 4; return d % 2 ? m * 1.5 : m; };
export const paDe = u => u.coesao === 2 ? u.pa / 2 : u.pa;
const exerceZona = (v, u) => v.coesao < 3 && !v.persegue && !art(v) && !emCombate(v) && !(ligeira(v) && !ligeira(u)) && !quadro(u);
const naZona = (zs, x, y) => zs.filter(v => v.x + DX[v.dir] === x && v.y + DY[v.dir] === y);
const cruzaFrente = (zs, x, y, d) => { if (d % 2 === 0) return false; const X = x + DX[d], Y = y + DY[d]; return zs.some(v => { const fx = v.x + DX[v.dir], fy = v.y + DY[v.dir]; return v.dir % 2 === 1 && (x === fx && y === v.y && X === v.x && Y === fy || x === v.x && y === fy && X === fx && Y === v.y); }); };
// virar: até 45° de graça uma vez por turno (tropa ligeira: qualquer giro); até 90° custa 8; mais que isso, o turno todo
export const custoGiro = (u, n) => n === 0 ? 0 : !u.girou && (n === 1 || ligeira(u)) ? 0 : n <= 2 ? 8 : TROPAS[u.tipo].pa;
export const podeAgir = (E, u) => !E.fim && !u.fora && u.lado === E.vez && u.coesao < 3 && !emCombate(u) && !u.persegue && !u.semOrdem;
// casas onde a unidade chega: Map de casa -> { x, y, custo, dir final, cam, giro }
export function alcance(E, u, maxGiro = 4) {
  const r = new Map(); if (!podeAgir(E, u) || classe(u).atrela && !u.atrelada) return r;
  const zs = inimigas(E, u).filter(v => exerceZona(v, u)), presa = naZona(zs, u.x, u.y), pa = paDe(u), ocup = new Map(vivas(E).map(v => [v.y * E.L + v.x, v])), K0 = u.y * E.L + u.x;
  for (let D = 0; D <= maxGiro; D++) {
    const livre = pa - custoGiro(u, D); if (livre < 4) continue; const nos = new Map([[K0, { custo: 0, dir: u.dir, cam: [] }]]), fila = [K0];
    while (fila.length) {
      let m = 0; for (let i = 1; i < fila.length; i++) if (nos.get(fila[i]).custo < nos.get(fila[m]).custo) m = i;
      const k = fila.splice(m, 1)[0], n = nos.get(k), x = k % E.L, y = k / E.L | 0; if (n.feito) continue; n.feito = true; if (n.cam.length && naZona(zs, x, y).length) continue;
      const dirs = D === 4 ? [0, 1, 2, 3, 4, 5, 6, 7] : Array.from({ length: 2 * D + 1 }, (_, i) => (u.dir + i - D + 8) % 8);
      for (const d of dirs) {
        const X = x + DX[d], Y = y + DY[d], K = Y * E.L + X, c = n.custo + custoPasso(E, u, X, Y, d); if (c > livre) continue;
        const o = ocup.get(K); if (o && o !== u && (o.lado !== u.lado || emCombate(o) || !(ligeira(o) || ligeira(u)))) continue; if (cruzaFrente(zs, x, y, d)) continue;
        if (!n.cam.length && presa.some(v => Math.hypot(X - v.x, Y - v.y) <= Math.hypot(x - v.x, y - v.y))) continue;
        const a = nos.get(K); if (a && a.custo <= c) continue; nos.set(K, { custo: c, dir: d, cam: [...n.cam, [X, Y, d]] }); fila.push(K);
      }
    }
    for (const [k, n] of nos) { if (!n.cam.length || ocup.has(k)) continue; const c = n.custo + custoGiro(u, D), a = r.get(k); if (!a || a.custo > c) r.set(k, { x: k % E.L, y: k / E.L | 0, custo: c, dir: n.dir, cam: n.cam, giro: D }); }
  }
  if (maxGiro === 4) marcha(E, u, r); return r;
}
// ---------- marcha em coluna: longe do inimigo, a unidade anda o triplo, mas gasta o turno inteiro e não atira
export const MARCHA = 3, LONGE_MARCHA = 10, FIM_MARCHA = 8;
const vistosDe = (E, u) => { const l = inimigas(E, u).filter(v => dist(u, v) < 45); if (!l.length) return l; const s = visiveis(E, u.lado); return l.filter(v => s.has(v.id)); };
export const podeMarchar = (E, u, vistos = vistosDe(E, u)) => podeAgir(E, u) && !u.moveu && u.pa >= TROPAS[u.tipo].pa && u.coesao === 0 && (!classe(u).atrela || u.atrelada) && !vistos.some(v => dist(u, v) < LONGE_MARCHA);
function marcha(E, u, r) {
  const vistos = vistosDe(E, u); if (!podeMarchar(E, u, vistos)) return; const pa = TROPAS[u.tipo].pa * MARCHA, K0 = u.y * E.L + u.x, g = new Map([[K0, 0]]), de = new Map(), dono = new Map(vivas(E).filter(v => v !== u).map(v => [v.y * E.L + v.x, v])), F = [[0, K0]];
  while (F.length) {
    let m = 0; for (let i = 1; i < F.length; i++) if (F[i][0] < F[m][0]) m = i; const [c0, k] = F[m]; F[m] = F[F.length - 1]; F.pop(); if (c0 > g.get(k)) continue; const x = k % E.L, y = k / E.L | 0;
    for (let d = 0; d < 8; d++) { const X = x + DX[d], Y = y + DY[d], K = Y * E.L + X, c = c0 + custoPasso(E, u, X, Y, d); if (c > pa || X < 0 || X >= E.L) continue; const o = dono.get(K); if (o && o.lado !== u.lado) continue; if ((g.get(K) ?? Infinity) <= c) continue; g.set(K, c); de.set(K, [k, d]); F.push([c, K]); }
  }
  for (const k of g.keys()) {
    if (k === K0 || dono.has(k) || r.has(k)) continue; const x = k % E.L, y = k / E.L | 0; if (vistos.some(v => Math.hypot(v.x - x, v.y - y) < FIM_MARCHA)) continue;
    const cam = []; for (let q = k; q !== K0;) { const [p, d] = de.get(q); cam.push([q % E.L, q / E.L | 0, d]); q = p; } cam.reverse(); r.set(k, { x, y, custo: u.pa, dir: cam.at(-1)[2], cam, giro: 0, marcha: true });
  }
}

// ---------- carregar
// inimigos que exigem atenção: logo à frente (2 casas; 1 na diagonal) e virados para cá, ou que têm esta unidade na sua zona
export const prioritarios = (E, u, x = u.x, y = u.y, dir = u.dir) => inimigas(E, u).filter(v => {
  if (v.coesao === 3 || emCombate(v) || ligeira(v) && !ligeira(u)) return false; if (exerceZona(v, u) && v.x + DX[v.dir] === x && v.y + DY[v.dir] === y) return true;
  for (let i = 1; i <= (dir % 2 ? 1 : 2); i++) if (v.x === x + DX[dir] * i && v.y === y + DY[dir] * i) return giroEntre(v.dir, (dir + 4) % 8) <= 1; return false;
});
export function proibeCarga(E, u, v) {
  if (art(u)) return 'Artilharia não carrega.'; if (u.coesao === 2) return 'Unidade fragmentada não carrega.'; if (v.coesao === 3) return null; const k = TROPAS[u.tipo].classe;
  if (!montado(u) && montado(v) && !quadro(u)) return 'Infantaria não carrega cavalaria, só o quadrado de piques.';
  if ((k === 'leve' || k === 'dragao') && !ligeira(v) && !art(v) && terra(E, v).dif === 0 && !(k === 'dragao' && v.coesao === 2)) return 'Tropa dispersa não carrega tropa formada em campo aberto.'; return null;
}
// 1 = flanco, 2 = retaguarda. Vale o lugar de onde a unidade começou o movimento
export function flancoDe(E, u, v, x = u.x, y = u.y) {
  if (quadro(v) || casa(E, v.x, v.y).t === 'aldeia' && !montado(v) || entrincheirada(E, v, { x, y })) return 0;
  const a = anguloDe(v, u.ini[0], u.ini[1]), b = anguloDe(v, x, y); if (a <= 91 || b < 89) return 0; return a > 135.5 && b > 134 ? 2 : 1;
}
export function alvosCarga(E, u, ve) {
  if (!podeAgir(E, u) || art(u)) return []; const r = [], pa = paDe(u), prio = prioritarios(E, u), aqui = { custo: 0, dir: u.dir, cam: [] }, travada = u.girou && !ligeira(u); let al;
  for (const v of inimigas(E, u)) {
    if (ve && !ve.has(v.id) || anguloDe(u, v.x, v.y) > (dist(u, v) < 1.6 ? 46 : 62) || (dist(u, v) - 1.5) * 4 > pa || prio.length && !prio.includes(v) || proibeCarga(E, u, v)) continue; al ??= alcance(E, u, travada ? 0 : 1); let m = null;
    for (let d = 0; d < 8; d++) {
      const x = v.x - DX[d], y = v.y - DY[d], n = x === u.x && y === u.y ? aqui : al.get(y * E.L + x); if (!n || x < 0 || x >= E.L || giroEntre(d, n.dir) > 1 || giroEntre(d, u.dir) > 1 || travada && d !== u.dir) continue;
      const c = n.custo + custoPasso(E, u, v.x, v.y, d); if (c > pa) continue; if (n !== aqui) { const p = prioritarios(E, u, x, y, d); if (p.length && !p.includes(v)) continue; }
      const f = flancoDe(E, u, v, x, y), nota = c - f * 6; if (!m || nota < m.nota) m = { nota, id: v.id, x, y, dir: d, custo: c, cam: n.cam, flanco: f };
    }
    if (m) r.push(m);
  }
  return r;
}
// como deve sair a carga: o choque e a primeira rodada de corpo a corpo
export function previsao(E, u, c) { const v = porId(E, c.id), { x, y, dir, moveu } = u; Object.assign(u, { x: c.x, y: c.y, dir: c.dir, moveu: true }); const choque = chances(E, u, v, { noChoque: true, carrega: u.id, flanco: c.flanco }), corpo = chances(E, u, v, {}); Object.assign(u, { x, y, dir, moveu }); return { choque, corpo, flanco: c.flanco, foge: ligeira(v) && !emCombate(v) && v.coesao < 2 }; }

// ---------- coesão: 2 dados, precisa de 6 ou mais
function testar(E, u, por, { mod = 0, dobra = false } = {}, ev) {
  if (u.fora || u.coesao === 3 || u.caiu[por]) return; const T = TROPAS[u.tipo], q = T.q; let d = por === 'susto' ? null : u.dados[por];
  d ??= [0, 0].map(() => { let n = d6(E); if (q < 0 && n === 6 || q === 1 && n === 1 || q === 2 && n <= 2) n = d6(E); return n; }); if (por !== 'susto') u.dados[por] = d;
  let n = d[0] + d[1] + mod + (T.classe === 'pesado' ? 1 : 0) - Math.max(u.coesao, desordem(E, u) === 3 ? 1 : 0); if (u.homens < u.max * .75) n--; if (u.homens < u.max * .5) n--; if (!montado(u) && !ligeira(u) && flancoAmeacado(E, u)) n--;
  if (n >= 6) return; if (por !== 'susto') u.caiu[por] = true; cair(E, u, dobra && n <= 2 ? 2 : 1, ev);
}
function cair(E, u, n, ev) { if (u.coesao === 3 || u.fora) return; u.coesao = Math.min(3, u.coesao + n); ev.push({ t: 'coesao', id: u.id, para: u.coesao }); if (u.coesao === 3) quebrar(E, u, ev); }
function separar(E, u, folga, ev) { if (!u.combate.length) return; for (const id of u.combate) { const v = porId(E, id); v.combate = v.combate.filter(i => i !== u.id); if (folga && !v.combate.length) v.semOrdem = true; } u.combate = []; ev.push({ t: 'solta', id: u.id }); }
const LIMITE = { '-1': .58, 0: .5, 1: .42, 2: .36 };                 // abaixo desta parte do efetivo, a unidade se desfaz sozinha
function ferir(E, u, n, ev) {
  n = Math.min(u.homens, Math.max(0, Math.round(n))); u.homens -= n; if (u.homens <= u.max * .08) sair(E, u, 'dispersa', ev); else if (u.coesao < 3 && u.homens < u.max * LIMITE[TROPAS[u.tipo].q]) { u.coesao = 3; u.exausta = true; ev.push({ t: 'coesao', id: u.id, para: 3, baixas: true }); } return n;
}
function sair(E, u, como, ev) { if (u.fora) return; separar(E, u, true, ev); for (const v of E.unidades) if (v.persegue === u.id) v.persegue = null; u.fora = como; ev.push({ t: 'sai', id: u.id, como }); }

// a unidade quebra: as vizinhas se assustam, ela foge e quem lutava com ela pode perseguir
function quebrar(E, u, ev) {
  u.exausta = false; if (u.fora) return; const algozes = u.combate.map(id => porId(E, id)); separar(E, u, true, ev); u.persegue = null; u.atrelada = false; if (art(u)) return sair(E, u, 'capturada', ev);
  for (const v of vivas(E, u.lado)) if (v !== u && v.coesao < 3 && Math.abs(v.x - u.x) <= 1 && Math.abs(v.y - u.y) <= 1 && !(ligeira(u) && !ligeira(v))) testar(E, v, 'susto', {}, ev);
  const cacam = algozes.filter(v => !v.fora && v.coesao < 3 && !v.combate.length && !art(v) && !entrincheirada(E, v) && dado(E) < (montado(v) ? TROPAS[v.tipo].classe === 'couraca' ? .95 : .75 : montado(u) ? .1 : deChoque(v) ? .7 : .45));
  fugir(E, u, ev); for (const v of cacam) if (!v.fora && v.coesao < 3 && !emCombate(v)) { v.persegue = u.id; perseguir(E, v, ev); }
}
// foge para longe dos inimigos e para o seu lado do campo. Sair pela borda é perder a unidade
function fugir(E, u, ev) {
  if (u.fora) return; if (++u.fugas > 5) return sair(E, u, 'dispersa', ev);
  const casas = montado(u) ? 5 : 3, lar = u.lado ? -1 : 1, cam = [], per = inimigas(E, u).filter(v => v.coesao < 3 && dist(u, v) < 7), saiu = () => { ev.push({ t: 'move', id: u.id, cam, foge: true }); sair(E, u, 'fugiu', ev); }; let x = u.x, y = u.y, dir = u.dir;
  for (let i = 0; i < casas; i++) {
    let m = null; for (let d = 0; d < 8; d++) {
      const X = x + DX[d], Y = y + DY[d], fora = !casa(E, X, Y), o = !fora && emCasa(E, X, Y); if (!fora && custoPasso(E, u, X, Y, 0) === Infinity || o && o.lado !== u.lado) continue;
      let n = DY[d] * lar * 1.1 + (cam.length && d === dir ? .3 : 0) - (o ? .6 : 0); if (fora) n = (Y < 0 ? -1 : Y >= E.A ? 1 : 0) === lar ? 4 : 1.2; else for (const v of per) n += (Math.hypot(X - v.x, Y - v.y) - Math.hypot(x - v.x, y - v.y)) * 3 / Math.max(1, Math.hypot(x - v.x, y - v.y)); if (!m || n > m.n) m = { n, d, X, Y, fora };
    }
    if (!m) break; x = m.X; y = m.Y; dir = m.d; cam.push([x, y, dir]); if (m.fora) return saiu();
  }
  while (cam.length && emCasa(E, cam.at(-1)[0], cam.at(-1)[1])) cam.pop(); if (!cam.length) return sair(E, u, 'dispersa', ev); [u.x, u.y, u.dir] = cam.at(-1); u.moveu = true; ev.push({ t: 'move', id: u.id, cam, foge: true });
}
const naFrente = (E, u, x, y, dir, menos) => inimigas(E, u).find(w => w !== menos && w.coesao < 3 && Math.abs(w.x - x) <= 1 && Math.abs(w.y - y) <= 1 && anguloDe({ x, y, dir }, w.x, w.y) <= 46);
// corre atrás de v gastando pa; se topar com outro inimigo pela frente, pode carregá-lo. Devolve o que sobrou de pa, ou -1 se topou com outro
function correr(E, u, v, pa, ev) {
  const cam = []; while (Math.max(Math.abs(v.x - u.x), Math.abs(v.y - u.y)) > 1) {
    let m = null; for (let d = 0; d < 8; d++) { const X = u.x + DX[d], Y = u.y + DY[d], c = custoPasso(E, u, X, Y, d), n = Math.hypot(X - v.x, Y - v.y); if (c <= pa && !emCasa(E, X, Y) && n < dist(u, v) - .1 && (!m || n < m.n)) m = { n, X, Y, d, c }; }
    if (!m) break; [u.x, u.y, u.dir] = [m.X, m.Y, m.d]; pa -= m.c; cam.push([u.x, u.y, u.dir]); const w = naFrente(E, u, u.x, u.y, u.dir, v); if (w) { ev.push({ t: 'move', id: u.id, cam }); topar(E, u, w, pa, ev); return -1; }
  }
  if (cam.length) { u.moveu = true; ev.push({ t: 'move', id: u.id, cam }); } return pa;
}
function perseguir(E, u, ev) {
  const v = porId(E, u.persegue); if (!v || v.fora) { u.persegue = null; return; } u.ini = [u.x, u.y]; if (correr(E, u, v, TROPAS[u.tipo].pa, ev) < 0) return; if (dist(u, v) > 2.9) { u.persegue = null; return; }
  const depois = [], n = ferir(E, v, v.homens * (montado(u) ? .10 : .06) * (.7 + dado(E) * .6), depois); ev.push({ t: 'golpe', de: u.id, em: v.id, n }, ...depois);
}
function topar(E, u, v, pa, ev) {
  u.persegue = null; u.semOrdem = true; const d = rumo(u, v); if (d == null || proibeCarga(E, u, v) || custoPasso(E, u, v.x, v.y, d) > pa) return; const flanco = flancoDe(E, u, v), c = chances(E, u, v, { noChoque: true, carrega: u.id, flanco });
  if (c.vence - c.perde < -.1 && !(TROPAS[u.tipo].classe === 'couraca' && dado(E) < .5)) return; u.dir = d; u.semOrdem = false; chocar(E, u, v, flanco, ev);
}

// ---------- tiro
function disparar(E, u, v, ev, reacao = false) {
  const t = tiro(E, u, v); if (!t) return 0; u.atirou = u.mostrou = true; const depois = [], n = ferir(E, v, t.media * (.7 + dado(E) * .6), depois); v.perdeu.tiro += n; if (art(u)) v.perdeu.art = true; ev.push({ t: 'tiro', de: u.id, em: v.id, n, arma: TROPAS[u.tipo].arma, reacao }, ...depois);
  if (v.exausta) quebrar(E, v, ev); else if (v.perdeu.tiro > v.max * .05) testar(E, v, 'tiro', { mod: -(v.perdeu.tiro > v.max * .08) - v.perdeu.art }, ev); return n;
}
// quem ainda não atirou responde a quem se move a curta distância, de frente para ele
function reagir(E, u, ev) { let n = 0; for (const v of inimigas(E, u)) { if (u.fora || u.coesao === 3) break; if (art(v) || !podeAtirar(E, v)) continue; const t = tiro(E, v, u); if (t && !t.longe && !t.meio) n += disparar(E, v, u, ev, true); } return n; }

// ---------- choque e corpo a corpo
function lutar(E, pares, noChoque, ev) {
  const conta = new Map(), nota = u => { let c = conta.get(u.id); if (!c) conta.set(u.id, c = { u, deu: 0, levou: 0, baixas: 0, vs: [] }); return c; };
  for (const { a, b, carrega, flanco = 0 } of pares) {
    const c = confronto(E, a, b, { noChoque, carrega, flanco }), ka = SORTE[0] + dado(E) * SORTE[1], kb = SORTE[0] + dado(E) * SORTE[1], A = nota(a), B = nota(b);
    A.deu += c.danoA * ka; B.levou += c.danoA * ka; B.deu += c.danoB * kb; A.levou += c.danoB * kb; A.baixas += c.baixasA * kb; B.baixas += c.baixasB * ka; A.vs.push(b); B.vs.push(a); ev.push({ t: noChoque ? 'choque' : 'corpo', a: a.id, b: b.id, na: Math.round(c.baixasA * kb), nb: Math.round(c.baixasB * ka), liq: c.liq, flanco });
  }
  for (const c of conta.values()) c.u.perdeu.corpo += ferir(E, c.u, c.baixas, ev);
  for (const c of conta.values()) {
    const { u } = c; if (u.fora) continue; if (u.exausta) { quebrar(E, u, ev); continue; } if (u.coesao === 3 || c.deu >= c.levou * .8) continue; c.feio = c.deu < c.levou * .5;
    const aberta = SOLTOS.includes(TROPAS[u.tipo].classe) && c.vs.some(montado), brutal = noChoque && c.vs.some(v => tem(v, 'lanca') || tem(v, 'investida') || !montado(u) && tem(v, 'impeto')); testar(E, u, noChoque ? 'choque' : 'corpo', { dobra: c.feio, mod: -(u.perdeu.corpo > u.max * .05) - c.feio - aberta - brutal }, ev);
  }
  // a cavalaria pode se soltar da infantaria que não vai vencer; quem apanha feio de tropa comum também pode recuar
  for (const c of conta.values()) { const { u } = c; if (u.fora || u.coesao === 3 || u.combate.length !== 1) continue; const v = porId(E, u.combate[0]); let p = 0; if (montado(u) && !montado(v)) { if (confronto(E, u, v).liq < 0) p = .7; } else if (c.feio && montado(u) === montado(v) && !deChoque(v)) p = montado(u) ? .35 : .15; if (p && dado(E) < p) desengajar(E, u, v, ev); }
}
function desengajar(E, u, v, ev) {
  const d = rumo(u, v) ?? u.dir, cam = []; let x = u.x, y = u.y; for (let i = 0; i < (montado(u) ? 3 : 1); i++) { const X = x - DX[d], Y = y - DY[d]; if (custoPasso(E, u, X, Y, 0) === Infinity || emCasa(E, X, Y)) break; x = X; y = Y; cam.push([x, y, d]); }
  if (!cam.length) return; separar(E, u, true, ev); u.semOrdem = true; [u.x, u.y, u.dir] = cam.at(-1); ev.push({ t: 'desengaja', id: u.id }, { t: 'move', id: u.id, cam, re: true });
}
function chocar(E, u, v, flanco, ev) {
  u.persegue = v.persegue = null; u.combate.push(v.id); v.combate.push(u.id); ev.push({ t: 'encosta', a: u.id, b: v.id, flanco }); if (flanco && !(ligeira(u) && !ligeira(v))) { cair(E, v, 1, ev); if (v.coesao === 3 || v.fora) return; }
  if (v.combate.length === 1 && !flanco && !art(v)) { const d = (u.dir + 4) % 8; if (giroEntre(v.dir, d) <= 1) { v.dir = d; ev.push({ t: 'vira', id: v.id, dir: d }); } } lutar(E, [{ a: u, b: v, carrega: u.id, flanco }], true, ev); u.moveu = v.moveu = true;
}
// tropa ligeira foge da carga. Devolve true se o choque já se resolveu por aqui
function evadir(E, v, u, sobra, ev) {
  const c = chances(E, v, u, { noChoque: true, carrega: u.id }); if (c.vence - c.perde > .05) return false; const d0 = Math.round(Math.atan2(v.y - u.y, v.x - u.x) / Math.PI * 4 + 8) % 8, n = Math.round(TROPAS[v.tipo].pa / 4 + dado(E) * 3 - 1.5), cam = []; let x = v.x, y = v.y, saiu = false;
  for (let i = 0; i < n && !saiu; i++) { const op = [0, 1, 7].map(g => (d0 + g) % 8).map(d => [x + DX[d], y + DY[d], d]).find(([X, Y]) => !casa(E, X, Y) || custoPasso(E, v, X, Y, 0) < 9 && !emCasa(E, X, Y)); if (!op) break; cam.push(op); [x, y] = op; saiu = !casa(E, x, y); }
  if (!cam.length) return false; ev.push({ t: 'move', id: v.id, cam, evade: true }); v.moveu = true; if (saiu) { v.fora = 'recuou'; v.volta = E.turno + 2; ev.push({ t: 'sai', id: v.id, como: 'recuou' }); return true; } [v.x, v.y, v.dir] = cam.at(-1);
  const pa = correr(E, u, v, sobra, ev); if (pa < 0) return true; const d = rumo(u, v); if (d != null && custoPasso(E, u, v.x, v.y, d) <= pa) { u.dir = d; ev.push({ t: 'alcanca', id: u.id, em: v.id }); chocar(E, u, v, 2, ev); } return true;
}

// ---------- ordens: { tipo, id, ... }. Cada uma devolve um texto quando não pode ser cumprida
const gastar = (u, c) => u.pa = Math.max(0, u.pa - (u.coesao === 2 ? c * 2 : c));
// anda casa a casa e para se levar tiro de reação. Devolve false se parou no caminho
function marchar(E, u, cam, ev, carga) {
  let feito = []; const solta = () => { if (feito.length) ev.push({ t: 'move', id: u.id, cam: feito, carga }); feito = []; };
  for (const [i, c] of cam.entries()) { gastar(u, custoPasso(E, u, ...c)); [u.x, u.y, u.dir] = c; feito.push(c); if (E.unidades.some(v => v !== u && !v.fora && v.x === u.x && v.y === u.y)) continue; const t = []; if (!reagir(E, u, t)) continue; solta(); ev.push(...t); if (u.fora || u.coesao === 3 || carga && u.coesao === 2) return false; if (!carga && i < cam.length - 1) { ev.push({ t: 'interrompe', id: u.id }); return false; } }
  solta(); return true;
}
const ORDENS = {
  mover(E, u, { x, y }, ev) { const n = alcance(E, u).get(y * E.L + x); if (!n) return 'Fora do alcance.'; if (n.marcha) { Object.assign(u, { moveu: true, girou: true, marchou: true, atirou: true }); marchar(E, u, n.cam, ev); u.pa = 0; return; } gastar(u, custoGiro(u, n.giro)); u.moveu = true; if (n.giro) u.girou = true; marchar(E, u, n.cam, ev); },
  virar(E, u, { dir }, ev) {
    const n = giroEntre(u.dir, dir), c = custoGiro(u, n); if (!n) return 'Já está virada para lá.'; if (classe(u).atrela && !u.atrelada && n > 1) return 'Atrele os canhões para girar mais que 45°.'; if (c > paDe(u)) return 'Faltam pontos de ação.';
    if (prioritarios(E, u).length && !inimigas(E, u).some(v => v.coesao < 3 && dist(u, v) < 4.3 && anguloDe({ ...u, dir }, v.x, v.y) <= 46)) return 'Não dá para virar as costas ao inimigo que está à frente.'; gastar(u, c); u.dir = dir; u.girou = u.moveu = true; ev.push({ t: 'vira', id: u.id, dir });
  },
  atirar(E, u, { alvo }, ev) { const v = porId(E, alvo); if (!v || !podeAtirar(E, u) || !tiro(E, u, v)) return 'Esse alvo não está na mira.'; disparar(E, u, v, ev); if (!v.fora && v.coesao < 3 && !art(v) && podeAtirar(E, v)) disparar(E, v, u, ev, true); },
  carregar(E, u, { alvo }, ev) {
    const c = alvosCarga(E, u).find(c => c.id === alvo); if (!c) return 'Não dá para carregar esse alvo.'; const v = porId(E, alvo), sobra = paDe(u) - (c.custo - custoPasso(E, u, v.x, v.y, c.dir)); u.moveu = u.girou = true;
    if (c.cam.length) { if (!marchar(E, u, c.cam, ev, true)) { u.pa = 0; return; } } else { reagir(E, u, ev); if (u.fora || u.coesao >= 2) { u.pa = 0; return; } } u.pa = 0; u.dir = c.dir; if (v.fora) return; if (v.coesao === 3) { u.persegue = v.id; return perseguir(E, u, ev); }
    if (ligeira(v) && !emCombate(v) && v.coesao < 2 && evadir(E, v, u, sobra, ev)) return; if (v.coesao === 2 && dado(E) < .35) { cair(E, v, 1, ev); u.semOrdem = true; return; } chocar(E, u, v, c.flanco, ev);
  },
  recuar(E, u, _, ev) {
    if (classe(u).atrela) return 'Artilharia média e pesada não recua: atrele e mova.'; const d = u.dir, cam = []; let pa = paDe(u), x = u.x, y = u.y; for (let i = 0; i < 2; i++) { const X = x - DX[d], Y = y - DY[d], c = custoPasso(E, u, X, Y, d); if (c > pa || emCasa(E, X, Y)) break; pa -= c; x = X; y = Y; cam.push([x, y, d]); }
    if (!cam.length) return 'Não há espaço ou pontos para recuar.'; const perto = inimigas(E, u).some(v => v.coesao < 2 && !ligeira(v) && !art(v) && !emCombate(v) && dist(u, v) * 4.4 <= TROPAS[v.tipo].pa && anguloDe(v, u.x, u.y) <= 46); [u.x, u.y] = [x, y]; u.pa = 0; u.moveu = true; ev.push({ t: 'move', id: u.id, cam, re: true }); if (perto) testar(E, u, 'susto', {}, ev);
  },
  atrelar(E, u, _, ev) { if (!classe(u).atrela) return 'Só a artilharia média e a pesada atrelam.'; if (u.pa < TROPAS[u.tipo].pa) return 'Faltam pontos de ação.'; u.atrelada = !u.atrelada; u.moveu = true; if (!u.atrelada) u.pa = 0; ev.push({ t: 'atrela', id: u.id, sim: u.atrelada }); },
  cavar(E, u, _, ev) { if (!tem(u, 'sapa')) return 'Só os Sapadores cavam.'; const c = casa(E, u.x, u.y); if (u.pa < TROPAS[u.tipo].pa) return 'Cavar toma o turno inteiro.'; if (TERRENOS[c.t].dif > 2 || c.t === 'ponte' || c.t === 'vau') return 'Não dá para cavar aqui.'; if (c.forte === u.dir) return 'A trincheira já existe.'; c.forte = u.dir; u.pa = 0; u.moveu = true; ev.push({ t: 'cava', id: u.id, x: u.x, y: u.y, dir: u.dir }); }
};
export function ordenar(E, o) { const u = porId(E, o.id), ev = []; if (E.fim) return { erro: 'A batalha acabou.', eventos: ev }; if (!u || !podeAgir(E, u)) return { erro: 'Essa unidade não pode receber ordens agora.', eventos: ev }; const erro = ORDENS[o.tipo]?.(E, u, o, ev); if (erro) return { erro, eventos: [] }; julgar(E, ev); return { ok: true, eventos: ev }; }

// ---------- fim da vez de um lado: tiro que sobrou, corpo a corpo, troca de vez e o que anda sozinho
export const peso = u => TROPAS[u.tipo].custo;                                  // quanto a perda da unidade pesa: o valor dela em pontos
export function perdas(E, lado) { let t = 0, p = 0; for (const u of E.unidades) if (u.lado === lado) { t += peso(u); if (u.coesao === 3 || u.fora && u.fora !== 'recuou') p += peso(u); } return t ? p / t : 1; }
function julgar(E, ev) {
  if (E.fim) return; const a = perdas(E, 0), b = perdas(E, 1), cai = (x, y) => x >= .6 || x >= .4 && x - y >= .25, ca = cai(a, b), cb = cai(b, a);
  if (ca || cb) E.fim = { vence: ca && cb ? a < b ? 0 : b < a ? 1 : null : ca ? 1 : 0, perdas: [a, b] }; else if (E.turno > E.limite) E.fim = { vence: Math.abs(a - b) < .1 ? null : a < b ? 0 : 1, perdas: [a, b], tempo: true }; if (E.fim) ev.push({ t: 'fim', ...E.fim });
}
function reunir(E, u, levou, ev) {                  // chance de recuperar um nível de coesão no começo da vez
  const q = TROPAS[u.tipo].q; if (u.coesao === 3 && (E.unidades.some(v => v.persegue === u.id) || levou > u.max * .05 || u.homens < u.max * LIMITE[q])) return; if (dado(E) > (u.coesao === 3 ? .3 : .5)) return;
  let n = -u.coesao; for (let i = 0; i < 2; i++) { let d = d6(E); if (q > 0 && d <= q) d = d6(E); n += d; } if (n >= 6) { u.coesao--; u.fugas = 0; ev.push({ t: 'coesao', id: u.id, para: u.coesao, melhora: true }); }
}
export function encerrar(E) {
  const ev = []; if (E.fim) return ev; const ve = [visiveis(E, 0), visiveis(E, 1)], melhor = u => alvosTiro(E, u, ve[u.lado]).sort((a, b) => b.media / porId(E, b.id).max - a.media / porId(E, a.id).max)[0];
  for (const u of [...vivas(E, E.vez), ...vivas(E, 1 - E.vez)]) { if (!podeAtirar(E, u) || terra(E, u).esconde && !u.mostrou) continue; const m = melhor(u); if (m) disparar(E, u, porId(E, m.id), ev); }
  const pares = []; for (const u of vivas(E)) for (const id of u.combate) if (u.id < id) pares.push({ a: u, b: porId(E, id) }); if (pares.length) lutar(E, pares, false, ev);
  for (const u of vivas(E, E.vez)) u.semOrdem = false; julgar(E, ev); if (E.fim) return ev;
  E.vez = 1 - E.vez; if (!E.vez) E.turno++; julgar(E, ev); if (E.fim) return ev; ev.push({ t: 'vez', vez: E.vez, turno: E.turno });
  for (const u of E.unidades) { u.levou = u.perdeu.tiro; Object.assign(u, { perdeu: { tiro: 0, corpo: 0, art: false }, dados: {}, caiu: {}, atirou: false }); if (u.lado === E.vez) Object.assign(u, { pa: TROPAS[u.tipo].pa, girou: false, moveu: false, mostrou: false, marchou: false, ini: [u.x, u.y] }); }
  for (const u of E.unidades.filter(u => u.lado === E.vez)) {
    if (u.fora === 'recuou' && E.turno >= u.volta) { const z = E.zonas?.[u.lado], y = z ? z[u.lado ? 1 : 3] : u.lado ? 0 : E.A - 1; for (let k = 0; k < E.L * 2; k++) { const x = u.x + (k % 2 ? -1 : 1) * (k + 1 >> 1); if (casa(E, x, y) && custoPasso(E, u, x, y, 0) < 9 && !emCasa(E, x, y)) { Object.assign(u, { fora: null, x, y, dir: u.lado ? 2 : 6, ini: [x, y] }); ev.push({ t: 'volta', id: u.id, x, y, dir: u.dir }); break; } } }
    if (u.fora) continue; if (u.coesao && !emCombate(u)) reunir(E, u, u.levou, ev);
    if (u.coesao === 3) fugir(E, u, ev); else if (u.persegue) { if (dado(E) < (TROPAS[u.tipo].classe === 'couraca' ? .8 : montado(u) ? .55 : .3)) perseguir(E, u, ev); else u.persegue = null; }
  }
  julgar(E, ev); return ev;
}
