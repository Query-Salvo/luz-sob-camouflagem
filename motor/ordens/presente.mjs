// Presente diplomático (tecnologia DIP-23): ouro do seu tesouro para outra facção. Sobe a reputação de quem dá:
// 1 ponto a cada 5% da renda de um turno de quem recebe, até 3 pontos por presente (REP.PRESENTE, REP.PRESENTE_MAX). Proposta.
import { tecFeita } from '../unidades.mjs';
import { mudar, REP } from '../reputacao.mjs';
const fmt = x => Math.round(x).toLocaleString('pt-BR');
export const pontosPresente = (c, alvo, valor) => Math.min(REP.PRESENTE_MAX, Math.floor(valor / Math.max(1, c.economia()[alvo].rendimentos * 0.05)));
export default {
  tipo: 'presente', nome: 'Presente diplomático',
  validar(c, { alvo, valor }, f) {
    if (!tecFeita(c.T, f, 'DIP-23')) return 'Presentes diplomáticos pedem a tecnologia Presentes diplomáticos.';
    if (!c.T.faccao[alvo] || alvo === f) return 'Escolha outra facção.';
    if (!Number.isInteger(valor) || valor < 1000) return 'O presente mínimo é 1.000.';
  },
  custo: (c, { valor }) => valor,
  descrever: (c, { alvo, valor }) => `Presente de ${fmt(valor)} a ${c.T.faccao[alvo].nome}`,
  aplicar(c, { alvo, valor }, f) {
    const k = pontosPresente(c, alvo, valor); c.T.faccao[alvo].tesouro += valor;
    c.evento('diplomacia', f, `${c.T.faccao[f].nome} mandou um presente de ${fmt(valor)} a ${c.T.faccao[alvo].nome}`, { faccoes: [f, alvo] });
    if (k) mudar(c, f, REP.PRESENTE * k, `presente a ${c.T.faccao[alvo].nome}`);
  }
};
