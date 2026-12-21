import { temFixa, FIXA } from '../economia.mjs';
import { tropaDe, ESPECIAIS, tecFeita } from '../unidades.mjs';
// tropa da ficha (ramo Terra) ou especial liberada pela tecnologia
const tropa = (T, f, tipo) => tropaDe(Object.fromEntries(Object.values(T.tropa).filter(t => t.faccao_id === f && t.ramo === 'Terra').map(t => [t.tipo, t])), tipo);
export default {
  tipo: 'recrutar', nome: 'Recrutar exército',
  validar(c, { provincia, tropa: tp, quantidade: q }, f) {
    const e = c.T.provincia[provincia] && c.entidadeDe(provincia);
    if (!e || e.faccao_id !== f || e.tipo !== 'núcleo' || !c.T.cidade[provincia]) return 'Recrute numa cidade do seu núcleo.';
    if (!tropa(c.T, f, tp)) return 'Tipo de tropa inexistente.';
    if (ESPECIAIS[tp] && !tecFeita(c.T, f, ESPECIAIS[tp].tec)) return `${tp} exigem a tecnologia ${c.base.tec[ESPECIAIS[tp].tec]?.nome ?? ESPECIAIS[tp].tec}.`;
    if (!Number.isInteger(q) || q < 100) return 'O mínimo é 100 soldados.';
    const r = Math.floor(c.economia()[f].reservas); if (q > r) return `Reservas insuficientes: restam ${r.toLocaleString('pt-BR')} homens.`;
  },
  custo: ({ T }, { provincia, tropa: tp, quantidade }, f) => tropa(T, f, tp).recrutamento * quantidade * (temFixa(T, provincia, 'Quartel') ? 1 - FIXA.QUARTEL_RECRUTA : 1),   // Quartel: −10%
  descrever: (c, { provincia, tropa: tp, quantidade }) => `Recrutar ${quantidade.toLocaleString('pt-BR')} de ${tp} em ${c.nome(provincia)}`,
  aplicar(c, { provincia, tropa: tp, quantidade }, f) {
    const n = Object.values(c.T.exercito).filter(e => e.faccao_id === f).length + 1;
    c.novo('exercito', { faccao_id: f, nome: `${n}º Exército`, tipo: tp, efetivo: quantidade, provincia_id: provincia, rota: '[]', leva: 0 });
    c.evento('exercito', f, `${n}º Exército formado em ${c.nome(provincia)}`, { provincia });
  }
};
