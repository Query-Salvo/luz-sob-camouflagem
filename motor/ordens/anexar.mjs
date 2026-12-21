// Anexar um vassalo de domínio (tecnologia DIP-18 Anexatio): as províncias dele passam ao núcleo e o vassalo deixa de existir.
// Deixa de pagar tributo e custo de vassalagem; passa a pagar imposto, produzir e contar nas levas e reservas. Custo: população × CUSTO_ANEXAR.
import { tecFeita } from '../unidades.mjs';
export const CUSTO_ANEXAR = 0.5;   // proposta
const fmt = x => Math.round(x).toLocaleString('pt-BR');
const provs = (T, e) => Object.values(T.provincia).filter(p => p.entidade_id === e);
export default {
  tipo: 'anexar', nome: 'Anexar vassalo',
  validar(c, { entidade }, f) {
    const e = c.T.entidade[entidade]; if (!e || e.faccao_id !== f || e.tipo !== 'vassalo') return 'Escolha um vassalo seu.';
    if (!tecFeita(c.T, f, 'DIP-18')) return 'Anexar vassalos pede a tecnologia Anexatio.';
    if (provs(c.T, entidade).some(p => p.ocupante)) return 'Há províncias dele ocupadas pelo inimigo.';
    if (!Object.values(c.T.entidade).some(x => x.faccao_id === f && x.tipo === 'núcleo')) return 'Sem núcleo para receber as províncias.';
  },
  custo: (c, { entidade }) => provs(c.T, entidade).reduce((s, p) => s + p.populacao, 0) * CUSTO_ANEXAR,
  descrever: (c, { entidade }) => `Anexar ${c.T.entidade[entidade].nome} ao núcleo`,
  aplicar(c, { entidade }, f) {
    const e = c.T.entidade[entidade], nuc = Object.values(c.T.entidade).find(x => x.faccao_id === f && x.tipo === 'núcleo'), ps = provs(c.T, entidade);
    for (const p of ps) p.entidade_id = nuc.id; delete c.T.entidade[entidade];
    c.evento('diplomacia', f, `${c.T.faccao[f].nome} anexou ${e.nome}: ${ps.length} ${ps.length === 1 ? 'província' : 'províncias'} e ${fmt(ps.reduce((s, p) => s + p.populacao, 0))} habitantes passam ao núcleo`, { faccoes: [f] });
  }
};
