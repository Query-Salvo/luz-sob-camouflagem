// O adversário. pensar(E) é um gerador: entrega uma ordem por vez e lê o campo de novo depois que ela é cumprida.
// Ele segue as mesmas regras do jogador e só conhece os inimigos que suas tropas avistam.
import { DX, DY } from './campo.mjs';
import { TROPAS, montado, ligeira, art, arma, atirador, ehPique, quadro, classe } from './tropas.mjs';
import { casa, terra, dist, vivas, inimigas, emCombate, desordem, anguloDe, giroEntre, alvosTiro, alcance, alvosCarga, previsao, visiveis, podeAgir, podeAtirar, flancoAmeacado, entrincheirada, porId, custoGiro, paDe, prioritarios } from './regras.mjs';

const valorTiro = (E, t) => { const v = porId(E, t.id), p = t.media / v.max; return p + (v.perdeu.tiro + t.media > v.max * .05 ? .05 : 0) + v.coesao * .02; };
function valorCarga(E, u, c) {
  const v = porId(E, c.id), p = previsao(E, u, c), q = p.choque.vence - p.choque.perde, m = p.corpo.vence - p.corpo.perde; let n = q * .6 + m * .6 + (c.flanco ? .9 : 0) + (v.coesao === 1 ? .15 : v.coesao === 2 ? .6 : 0) + (v.coesao === 3 ? -.2 : 0) + (art(v) ? .5 : 0) + (emCombate(v) ? .25 : 0);
  if (p.foge) n -= .25; if (ligeira(v) && !ligeira(u)) n -= .3; if (arma(u) && !montado(u)) n -= .35; if (v.homens < v.max * .6) n += .2; return n;
}
// sem inimigo à vista, vai para onde o inimigo acampou (os batedores sabem)
const rumoDe = (E, u, x, y) => { const z = E.zonas?.[1 - u.lado]; return z ? Math.hypot(x - (z[0] + z[2]) / 2, y - (z[1] + z[3]) / 2) : Math.abs((u.lado ? E.A - 3 : 2) - y); };
// quão boa é a casa (x, y, dir) para u
function valorCasa(E, u, x, y, dir, ctx) {
  const { alvo, vistos, amigos, frente, defende } = ctx, T = TROPAS[u.tipo], w = arma(u), eu = { x, y, dir }, d = alvo ? dist(eu, alvo) : rumoDe(E, u, x, y); let n = 0;
  const quer = w ? art(u) ? w.curto : montado(u) || w.longo ? Math.max(w.curto, Math.min(w.longo || 9, ligeira(u) ? 3 : 2)) : w.curto : 1; n -= Math.abs(Math.max(d, quer) - quer) * (1 + E.turno * .03); if (d < quer - .6 && w) n -= (quer - d) * 1.5;
  if (alvo) { const a = anguloDe(eu, alvo.x, alvo.y); n -= a > 46 ? 2.5 : a > 24 ? .9 : 0; } else n -= giroEntre(dir, u.lado ? 2 : 6) * .5;
  n -= [0, .3, 1.2, 2.6][desordem(E, u, x, y)]; const c = casa(E, x, y); if (c.t === 'aldeia' && !montado(u)) n += .8; n += c.h / 150 * .7; if (c.t === 'bosque' && T.classe === 'leve') n += .8;
  for (const v of vistos) { if (v.coesao > 1 || art(v) || emCombate(v)) continue; const dv = dist(eu, v), perigo = montado(v) ? 4.3 : 2.4; if (dv <= perigo && anguloDe(eu, v.x, v.y) > 100 && !ligeira(v) && !quadro(u)) n -= 1.8; if (ligeira(u) && !ligeira(v) && dv < (montado(v) ? 3.2 : 1.6)) n -= 1.6; if (montado(u) && !ligeira(u) && ehPique(v) && dv < 2.3 && anguloDe(v, x, y) < 50) n -= 1.5; }
  if (!montado(u) && !ligeira(u)) { let lado = 0; for (const a of amigos) if (a !== u && Math.abs(a.x - x) <= 1 && Math.abs(a.y - y) <= 1) { lado += .35; if (ehPique(a) !== ehPique(u) && (atirador(a) || atirador(u))) lado += .45; } n += Math.min(1.5, lado); const av = u.lado ? y : E.A - 1 - y; if (av > frente + 1.5) n -= (av - frente - 1.5) * Math.max(.2, 1.1 - E.turno * .06); }
  if (defende) n -= Math.hypot(x - u.x, y - u.y) * 1.6 - (c.forte != null ? 1.2 : 0); return n;
}
// de quem cada unidade vai atrás
function escolherAlvo(E, u, vistos) {
  let m = null; for (const v of vistos) {
    if (v.coesao === 3) continue; const D = dist(u, v); let n = -D * .5; if (montado(u)) { if (montado(v)) n += ligeira(v) ? .3 : 1.2; if (ehPique(v) && !quadro(u)) n -= 3; if (art(v)) n += 1.6; if (atirador(v)) n += 1; if (emCombate(v)) n += 1.2; if (anguloDe(v, u.x, u.y) > 91) n += 1.5; }
    else { if (montado(v)) n -= atirador(u) ? .3 : 1.8; if (ligeira(v)) n -= 1; n -= Math.abs(v.x - u.x) * .25; } if (v.coesao) n += .6; if (!m || n > m.n) m = { n, v };
  }
  return m?.v;
}
export function* pensar(E) {
  const lado = E.vez, minhas = () => vivas(E, lado).filter(u => podeAgir(E, u)), ver = () => { const s = visiveis(E, lado); return vivas(E, 1 - lado).filter(v => s.has(v.id)); }, ids = l => new Set(l.map(v => v.id));
  const atira = function* (u, minimo) { const l = alvosTiro(E, u, ids(ver())).sort((a, b) => valorTiro(E, b) - valorTiro(E, a)); if (l[0] && (!minimo || !l[0].longe && !l[0].meio)) yield { tipo: 'atirar', id: u.id, alvo: l[0].id }; };
  // 1. quem já tem alvo bom, atira parado; canhões primeiro
  for (const u of minhas().sort((a, b) => art(b) - art(a))) if (podeAtirar(E, u)) yield* atira(u, !art(u));
  // 2. cargas que valem a pena, da melhor para a pior
  for (let i = 0; i < 40; i++) {
    const ve = ids(ver()); let m = null; for (const u of minhas()) for (const c of alvosCarga(E, u, ve)) { const n = valorCarga(E, u, c) - (E.postura[lado] && entrincheirada(E, u) ? .6 : 0); if (n > Math.max(.1, .34 - E.turno * .012) && (!m || n > m.n)) m = { n, u, c }; }
    if (!m) break; yield { tipo: 'carregar', id: m.u.id, alvo: m.c.id };
  }
  // 3. manobra: a infantaria mais adiantada primeiro, para abrir caminho
  const infs = () => vivas(E, lado).filter(u => !montado(u) && !ligeira(u) && !art(u) && u.coesao < 3), avanco = u => lado ? u.y : E.A - 1 - u.y;
  for (const u0 of minhas().sort((a, b) => avanco(b) - avanco(a))) {
    const u = porId(E, u0.id); if (!podeAgir(E, u)) continue; const vistos = ver(), alvo = escolherAlvo(E, u, vistos), is = infs(), frente = is.length ? is.reduce((s, v) => s + avanco(v), 0) / is.length : 99, defende = E.postura[lado] === 1 && !montado(u), ctx = { alvo, vistos, amigos: vivas(E, lado).filter(v => v.coesao < 3), frente, defende };
    if (art(u)) {                                // canhões ficam onde estão enquanto tiverem alvo; senão viram 45°
      if (u.atirou || u.atrelada) continue; const w = arma(u); if (alvo && dist(u, alvo) <= Math.max(w.curto, w.longo) && anguloDe(u, alvo.x, alvo.y) > 24) { const d = [1, 7].map(g => (u.dir + g) % 8).sort((a, b) => anguloDe({ ...u, dir: a }, alvo.x, alvo.y) - anguloDe({ ...u, dir: b }, alvo.x, alvo.y))[0]; if (custoGiro(u, 1) === 0 && anguloDe(u, alvo.x, alvo.y) > 46) yield { tipo: 'virar', id: u.id, dir: d }; } continue;
    }
    if (u.atirou && !ligeira(u) && !montado(u) && alvo && dist(u, alvo) <= arma(u).curto + .5 && !flancoAmeacado(E, u)) continue;          // atirador bem colocado recarrega parado
    const aqui = valorCasa(E, u, u.x, u.y, u.dir, ctx) + .35; let m = null; for (const c of alcance(E, u).values()) { const n = valorCasa(E, u, c.x, c.y, c.dir, ctx) - c.custo * .01; if (!m || n > m.n) m = { n, c }; }
    if (m && m.n > aqui) yield { tipo: 'mover', id: u.id, x: m.c.x, y: m.c.y };
    if (!podeAgir(E, u)) continue; const perto = alvo && !alvo.fora && dist(u, alvo) < 7 ? alvo : null;
    if (perto && anguloDe(u, perto.x, perto.y) > 24) { let d = u.dir; for (let g = 0; g < 8; g++) if (custoGiro(u, giroEntre(u.dir, g)) <= Math.min(paDe(u), ligeira(u) ? 99 : 8) && anguloDe({ ...u, dir: g }, perto.x, perto.y) < anguloDe({ ...u, dir: d }, perto.x, perto.y) - 5) d = g; if (d !== u.dir && !prioritarios(E, u).length && !(defende && entrincheirada(E, u))) yield { tipo: 'virar', id: u.id, dir: d }; }
  }
  // 4. quem chegou perto e ainda não atirou, atira
  for (const u of minhas()) if (podeAtirar(E, u)) yield* atira(u);
}
