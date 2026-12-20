// O que ordens e fases recebem: regras, estado e atalhos.
import { economia } from './economia.mjs';
export function contexto(base, estado) {
  const T = estado.tabelas, eventos = [];
  return {
    base, estado, T, eventos,
    novo(tabela, linha) { const id = Object.keys(T[tabela]).reduce((m, k) => Math.max(m, +k), 0) + 1; return T[tabela][id] = { id, ...linha }; },
    remover(tabela, id) { delete T[tabela][id]; },
    evento(tipo, faccao_id, texto, dados) { eventos.push({ turno: estado.turno, tipo, faccao_id, texto, dados }); },
    entidadeDe: p => T.entidade[T.provincia[p]?.entidade_id],
    nome: p => base.prov[p].nome,
    economia: () => economia(base, estado)
  };
}
