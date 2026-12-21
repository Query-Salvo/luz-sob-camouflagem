// Inteligência militar dos NPCs: em guerra, convocam levas conforme o caixa, defendem o que foi atacado e,
// quando são claramente mais fortes, marcham sobre a província inimiga mais próxima e a sitiam. Em paz, desmobilizam.
// Também propõem a paz (pazNpc); não declaram guerra. Sem sorteio: voltar e repetir dá o mesmo.
import { emGuerra, ativa, entre } from './diplomacia.mjs';
import { forca, dono, controle, placar, vantagem } from './guerra.mjs';
import { caminho, custoEntrar } from './caminho.mjs';
import { executar } from './ordens/index.mjs';

// números de comportamento (proposta)
export const NPC = { TURNOS_DE_CAIXA: 6, PARTE_DO_LUCRO: 0.8, ATACA_SE: 1.3, DEFENDE_SE: 1.1, ALCANCE: 40,
  PAZ_DEPOIS: 4, PAZ_A_CADA: 3, VENCENDO_EXIGE: 8, IMPASSE: 12 };

// Paz proposta pelo NPC, contra cada inimigo, depois de PAZ_DEPOIS turnos de guerra e a cada PAZ_A_CADA turnos:
// perdendo por 2 ou mais (províncias ocupadas de cada lado, a capital valendo 3), oferece ceder; ganhando por 2 ou mais há VENCENDO_EXIGE turnos, exige;
// empatado há IMPASSE turnos, propõe a branca. Sem dinheiro (tesouro abaixo de zero), propõe logo o que o placar permitir.
export function termosDaPaz(T, f, e, turno) {
  const g = ativa(T, f.id, e, 'guerra'); if (!g) return null; const dur = turno - g.desde, pobre = f.tesouro < 0;
  if (dur < NPC.PAZ_DEPOIS || (dur - NPC.PAZ_DEPOIS) % NPC.PAZ_A_CADA !== 0) return null;
  if (entre(T, f.id, e).some(r => r.tipo === 'paz')) return null;
  const sc = placar(T, f.id, e), v = vantagem(T, f.id, e);
  if (v <= -2 || (pobre && v < 0)) return sc[e] ? 'ceder' : 'branca';                   // só a capital perdida: não há o que ceder
  if (v >= 2) return sc[f.id] && (dur >= NPC.VENCENDO_EXIGE || pobre) ? 'exigir' : null;   // vencendo: continua até ter o que exigir
  if (Math.abs(v) <= 1 && (dur >= NPC.IMPASSE || pobre)) return 'branca';
  return null;
}

// custo da marcha até cada província, a partir de uma origem, até um limite (Dijkstra simples)
function distancias(base, de, limite) {
  const d = { [de]: 0 }, feito = new Set(), fila = [[0, de]];
  while (fila.length) {
    let k = 0; for (let i = 1; i < fila.length; i++) if (fila[i][0] < fila[k][0]) k = i;
    const [c, n] = fila.splice(k, 1)[0]; if (feito.has(n)) continue; feito.add(n);
    for (const [v, rio] of base.viz[n] ?? []) { const nc = c + custoEntrar(base, v, rio); if (nc <= limite && nc < (d[v] ?? Infinity)) { d[v] = nc; fila.push([nc, v]); } }
  }
  return d;
}
const marchar = (c, x, destino) => { if (x.provincia_id === destino) { x.rota = '[]'; return; } const r = caminho(c.base, x.provincia_id, destino); if (r) x.rota = JSON.stringify(r.rota); };

export function estrategia(c) {
  const T = c.T, base = c.base, R = base.regra;
  for (const f of Object.values(T.faccao).filter(f => f.npc).sort((a, b) => a.id - b.id)) {
    const inimigos = Object.values(T.faccao).filter(g => g.id !== f.id && emGuerra(T, f.id, g.id)).map(g => g.id);
    const meus = () => Object.values(T.exercito).filter(x => x.faccao_id === f.id);
    if (!inimigos.length) {                                   // paz: levas para casa, regulares de volta à capital
      for (const x of meus()) if (x.leva) executar(c, 'desmobilizar', { exercito: x.id }, f.id); else if (f.capital_id && controle(T, x.provincia_id) !== f.id && dono(T, x.provincia_id) !== f.id) marchar(c, x, f.capital_id);
      continue;
    }
    for (const e of inimigos) { const t = termosDaPaz(T, f, e, c.estado.turno); if (t) executar(c, 'diplomacia', { acao: 'propor', alvo: e, tipo: 'paz', termos: t }, f.id); }
    // 1. levas: quantas o caixa sustenta por alguns turnos
    let eco = c.economia()[f.id]; const pm = k => Object.values(T.primitivo).find(p => p.faccao_id === f.id && p.chave === k)?.valor ?? 0;
    const m0 = eco.levas_inf_mob + eco.levas_cav_mob, porHomem = Math.max(1e-9, m0 ? eco.manut_levas / m0 : pm('MANUT_MIL_INF')), verba = (eco.lucro + eco.manut_levas) * NPC.PARTE_DO_LUCRO + f.tesouro / NPC.TURNOS_DE_CAIXA;   // dívida corta a verba
    const mob = eco.levas_inf_mob + eco.levas_cav_mob, alvoLevas = Math.floor(verba / porHomem), cabem = alvoLevas - mob, resta = eco.levas_inf + eco.levas_cav;
    const cap = f.capital_id && T.provincia[f.capital_id], capLivre = cap && !cap.ocupante && !cap.cerco && !Object.values(T.exercito).some(y => y.provincia_id === cap.id && inimigos.includes(y.faccao_id));
    // capital cercada: levas novas nasceriam no meio do inimigo
    if (capLivre && cabem >= 100 && resta >= 100) { const q = Math.min(cabem, resta), inf = Math.floor(q * eco.levas_inf / resta); executar(c, 'convocar', { inf, cav: Math.min(eco.levas_cav, q - inf) }, f.id); }
    else if (mob > alvoLevas * 1.2 + 100) {                     // o caixa não aguenta: manda parte das levas para casa, por igual
      const k = alvoLevas / mob; for (const x of meus().filter(x => x.leva)) { x.efetivo = Math.floor(x.efetivo * k); if (x.efetivo < 50) c.remover('exercito', x.id); }
      c.evento('exercito', f.id, `${f.nome} dispensou ${(mob - alvoLevas).toLocaleString('pt-BR')} homens das levas: o tesouro não sustenta a guerra`, {});
    }
    const junta = {}; for (const x of meus().filter(x => x.leva).sort((a, b) => a.id - b.id)) { const k = `${x.tipo}|${x.provincia_id}`, y = junta[k]; if (y) { y.efetivo += x.efetivo; c.remover('exercito', x.id); } else junta[k] = x; }   // levas do mesmo tipo no mesmo lugar viram um exército
    const xs = meus(); if (!xs.length) continue;
    eco = c.economia(); const S = xs.reduce((s, x) => s + forca(x, eco), 0);
    const hostis = p => Object.values(T.exercito).filter(y => y.provincia_id === p && inimigos.includes(y.faccao_id));
    const perigo = p => [p, ...(base.viz[p] ?? []).map(v => v[0])].reduce((s, q) => s + hostis(q).reduce((t, y) => t + forca(y, eco), 0), 0);
    // 2. defesa: terra própria ocupada, sitiada ou invadida; a capital primeiro, depois a mais perto dela
    const casa = f.capital_id, dc = casa ? distancias(base, casa, NPC.ALCANCE * 4) : {};
    const ameacas = Object.values(T.provincia).filter(p => dono(T, p.id) === f.id && (p.ocupante || p.cerco > 0 || hostis(p.id).length))
      .sort((a, b) => (b.id === casa) - (a.id === casa) || (dc[a.id] ?? 1e9) - (dc[b.id] ?? 1e9) || a.id - b.id);
    let alvo = null;
    for (const p of ameacas) { if (S >= perigo(p.id) * NPC.DEFENDE_SE) { alvo = p.id; break; } }
    if (!alvo && ameacas.length) alvo = casa && controle(T, casa) === f.id ? casa : null;   // fraco demais: junta tudo na capital
    // 3. ataque: se ninguém ameaça, a província inimiga mais próxima do grosso do exército, sem defesa maior que a nossa
    if (!alvo && !ameacas.length) {
      const grosso = xs.reduce((a, b) => forca(b, eco) > forca(a, eco) ? b : a), aqui = grosso.provincia_id;
      if (inimigos.includes(controle(T, aqui)) && !hostis(aqui).length) alvo = aqui;   // já está sitiando: fica
      else {
        const d = distancias(base, aqui, NPC.ALCANCE);
        alvo = Object.keys(d).map(Number).filter(p => inimigos.includes(controle(T, p)) && S >= perigo(p) * NPC.ATACA_SE).sort((a, b) => d[a] - d[b] || a - b)[0] ?? null;
      }
    }
    if (alvo) for (const x of xs) marchar(c, x, alvo);
  }
}
