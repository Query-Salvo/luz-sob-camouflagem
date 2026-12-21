// Levas: a milícia do núcleo e dos vassalos (MIL_INF_HAB, MIL_CAV_HAB, LEVY_*_VASSALO). Convocar forma exércitos na capital,
// que pagam a manutenção de milícia (MANUT_MIL_*); desmobilizar devolve os homens para casa.
const fmt = x => Math.round(x).toLocaleString('pt-BR'), GRUPOS = [['levas_inf', 'Infantaria leve', 'Levas de infantaria'], ['levas_cav', 'Cavalaria leve', 'Levas de cavalaria']];
export const convocar = {
  tipo: 'convocar', nome: 'Convocar as levas',
  validar(c, _, f) {
    const cap = c.T.faccao[f].capital_id, e = cap && c.entidadeDe(cap); if (!e || e.faccao_id !== f) return 'Sem capital no próprio território para reunir as levas.';
    const r = c.economia()[f]; if (r.levas_inf + r.levas_cav < 100) return 'Não há levas por convocar.';
  },
  custo: () => 0,
  descrever(c, _, f) { const r = c.economia()[f]; return `Convocar as levas: ${fmt(r.levas_inf)} de infantaria e ${fmt(r.levas_cav)} de cavalaria em ${c.nome(c.T.faccao[f].capital_id)}`; },
  aplicar(c, _, f) {
    const r = c.economia()[f], cap = c.T.faccao[f].capital_id;
    for (const [k, tipo, nome] of GRUPOS) {
      if (r[k] < 1) continue; const ja = Object.values(c.T.exercito).find(e => e.faccao_id === f && e.leva && e.tipo === tipo && e.provincia_id === cap && e.rota === '[]');
      if (ja) ja.efetivo += r[k]; else c.novo('exercito', { faccao_id: f, nome, tipo, efetivo: r[k], provincia_id: cap, rota: '[]', leva: 1 });
    }
    c.evento('exercito', f, `${c.T.faccao[f].nome} convocou as levas: ${fmt(r.levas_inf)} de infantaria e ${fmt(r.levas_cav)} de cavalaria em ${c.nome(cap)}`, { provincia: cap });
  }
};
export const desmobilizar = {
  tipo: 'desmobilizar', nome: 'Desmobilizar levas',
  validar(c, { exercito }, f) { const e = c.T.exercito[exercito]; if (!e || e.faccao_id !== f) return 'Exército não encontrado.'; if (!e.leva) return 'Só levas podem ser desmobilizadas; o exército regular não.'; },
  custo: () => 0,
  descrever: (c, { exercito }) => `Desmobilizar ${c.T.exercito[exercito].nome} (${fmt(c.T.exercito[exercito].efetivo)} homens)`,
  aplicar(c, { exercito }, f) { const e = c.T.exercito[exercito]; c.remover('exercito', exercito); c.evento('exercito', f, `${e.nome} desmobilizadas: ${fmt(e.efetivo)} homens voltam para casa`, { provincia: e.provincia_id }); }
};
