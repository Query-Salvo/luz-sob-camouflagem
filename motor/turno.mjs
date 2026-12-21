// O turno é uma lista de fases. Sistema novo (guerra, diplomacia, eventos)? Escreva a fase e ponha na ordem certa.
import { contexto } from './contexto.mjs';
import ordens from './fases/ordens.mjs';
import diplomacia from './fases/diplomacia.mjs';
import movimento from './fases/movimento.mjs';
import combate from './fases/combate.mjs';
import estrategia from './fases/estrategia.mjs';
import cerco from './fases/cerco.mjs';
import obras from './fases/obras.mjs';
import pesquisa from './fases/pesquisa.mjs';
import tesouro from './fases/tesouro.mjs';
import populacao from './fases/populacao.mjs';
import idade from './fases/idade.mjs';
import validade from './fases/validade.mjs';
export const FASES = [ordens, diplomacia, estrategia, movimento, combate, cerco, obras, pesquisa, tesouro, populacao, idade, validade];

// Não altera o estado recebido: devolve um novo.
export function processarTurno(base, anterior) {
  const c = contexto(base, structuredClone(anterior));
  for (const fase of FASES) fase(c);
  const historico = Object.values(c.T.faccao).map(f => ({ turno: anterior.turno, faccao_id: f.id, populacao: c.resumo[f.id].populacao, tesouro: f.tesouro, rendimentos: c.resumo[f.id].rendimentos, gastos: c.resumo[f.id].gastos, lucro: c.resumo[f.id].lucro }));
  c.estado.turno++;
  return { estado: c.estado, eventos: c.eventos, historico };
}
