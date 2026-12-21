// Levas: a milícia do núcleo e dos vassalos (MIL_INF_HAB, MIL_CAV_HAB, LEVY_*_VASSALO). Convocar forma exércitos na capital,
// que pagam a manutenção de milícia (MANUT_MIL_*); desmobilizar devolve os homens para casa.
const fmt = x => Math.round(x).toLocaleString('pt-BR'), GRUPOS = [['levas_inf', 'Infantaria leve', 'Levas de infantaria'], ['levas_cav', 'Cavalaria leve', 'Levas de cavalaria']];
// dados = { inf, cav }: quantos homens de cada levar. Sem número, convoca tudo o que resta daquele tipo.
const pedidos = (r, { inf, cav } = {}) => [inf ?? r.levas_inf, cav ?? r.levas_cav];
export const convocar = {
  tipo: 'convocar', nome: 'Convocar as levas',
  validar(c, d, f) {
    const cap = c.T.faccao[f].capital_id, e = cap && c.entidadeDe(cap); if (!e || e.faccao_id !== f) return 'Sem capital no próprio território para reunir as levas.';
    const r = c.economia()[f], [i, k] = pedidos(r, d);
    if (![i, k].every(q => Number.isInteger(q) && q >= 0)) return 'Diga quantos homens convocar, em números inteiros.';
    if (i > r.levas_inf) return `Só restam ${fmt(r.levas_inf)} levas de infantaria por convocar.`;
    if (k > r.levas_cav) return `Só restam ${fmt(r.levas_cav)} levas de cavalaria por convocar.`;
    if (i + k < 100) return 'Convoque ao menos 100 homens.';
  },
  custo: () => 0,
  descrever(c, d, f) { const [i, k] = pedidos(c.economia()[f], d); return `Convocar levas: ${fmt(i)} de infantaria e ${fmt(k)} de cavalaria em ${c.nome(c.T.faccao[f].capital_id)}`; },
  aplicar(c, d, f) {
    const r = c.economia()[f], cap = c.T.faccao[f].capital_id, q = pedidos(r, d);
    GRUPOS.forEach(([, tipo, nome], n) => {
      if (q[n] < 1) return; const ja = Object.values(c.T.exercito).find(e => e.faccao_id === f && e.leva && e.tipo === tipo && e.provincia_id === cap && e.rota === '[]');
      if (ja) ja.efetivo += q[n]; else c.novo('exercito', { faccao_id: f, nome, tipo, efetivo: q[n], provincia_id: cap, rota: '[]', leva: 1 });
    });
    c.evento('exercito', f, `${c.T.faccao[f].nome} convocou levas: ${fmt(q[0])} de infantaria e ${fmt(q[1])} de cavalaria em ${c.nome(cap)}`, { provincia: cap });
  }
};
export const desmobilizar = {
  tipo: 'desmobilizar', nome: 'Desmobilizar levas',
  validar(c, { exercito }, f) { const e = c.T.exercito[exercito]; if (!e || e.faccao_id !== f) return 'Exército não encontrado.'; if (!e.leva) return 'Só levas podem ser desmobilizadas; o exército regular não.'; },
  custo: () => 0,
  descrever: (c, { exercito }) => `Desmobilizar ${c.T.exercito[exercito].nome} (${fmt(c.T.exercito[exercito].efetivo)} homens)`,
  aplicar(c, { exercito }, f) { const e = c.T.exercito[exercito]; c.remover('exercito', exercito); c.evento('exercito', f, `${e.nome} desmobilizadas: ${fmt(e.efetivo)} homens voltam para casa`, { provincia: e.provincia_id }); }
};
