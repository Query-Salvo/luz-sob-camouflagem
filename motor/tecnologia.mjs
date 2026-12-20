// Regras da pesquisa, usadas pela ordem, pelo simulador e pela tela.
export const pesquisasDe = (T, f) => Object.fromEntries(Object.values(T.pesquisa).filter(p => p.faccao_id === f).map(p => [p.tecnologia_id, p]));
export function estadoDa(base, T, f, id, p = pesquisasDe(T, f)) {
  if (p[id]) return p[id].situacao; const r = base.tec[id].requer;
  return !r || p[r]?.situacao === 'concluída' ? 'disponível' : 'bloqueada';
}
export const turnosPesquisa = (base, id) => 1 + Math.ceil(base.tec[id].profundidade / 2);
export function custoPesquisa(base, T, f, id) {
  let pop = 0; for (const p of Object.values(T.provincia)) { const e = T.entidade[p.entidade_id]; if (e.faccao_id === f && e.tipo === 'núcleo') pop += p.populacao; }
  return Math.round(pop * base.regra.PESQUISA_CUSTO * base.tec[id].profundidade);
}
export const bonusDa = (base, f, id) => base.tec[id].efeitos.filter(e => e.tipo === 'bonus').map(e => ({ faccao_id: f, alvo: e.alvo, valor: e.valor, fonte: `tecnologia ${id}`, turnos_restantes: null }));
