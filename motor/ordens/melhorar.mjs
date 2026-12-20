const nomeC = ({ base, T }, id) => base.tipo[base.receita[T.construcao[id].receita_id].construcao_tipo_id].nome;
export default {
  tipo: 'melhorar', nome: 'Melhorar construção',
  validar(c, { construcao }, f) {
    const k = c.T.construcao[construcao]; if (!k) return 'Construção inexistente.';
    const e = c.entidadeDe(k.cidade_id);
    if (e.faccao_id !== f || e.tipo !== 'núcleo') return 'Essa construção não é do seu núcleo.';
    if (k.nivel >= c.base.rank[c.T.cidade[k.cidade_id].rank].nivel_max) return 'Esta cidade não comporta um nível maior.';
    if (Object.values(c.T.obra).some(o => o.tipo === 'melhorar' && JSON.parse(o.dados).construcao === construcao)) return 'Já está em obra.';
  },
  custo: ({ base, T }, { construcao }) => base.nivelC[T.construcao[construcao].nivel + 1].custo,
  descrever: (c, { construcao }) => `Melhorar ${nomeC(c, construcao)} em ${c.T.cidade[c.T.construcao[construcao].cidade_id].nome} para o nível ${c.T.construcao[construcao].nivel + 1}`,
  aplicar(c, { construcao }, f) { c.novo('obra', { faccao_id: f, tipo: 'melhorar', provincia_id: c.T.construcao[construcao].cidade_id, dados: JSON.stringify({ construcao }), turnos_restantes: c.base.regra.TURNOS_CONSTRUCAO }); },
  concluir(c, o) { const k = c.T.construcao[JSON.parse(o.dados).construcao]; if (!k) return; k.nivel++; return `${c.T.cidade[k.cidade_id].nome}: ${nomeC(c, k.id)} subiu para o nível ${k.nivel}`; }
};
