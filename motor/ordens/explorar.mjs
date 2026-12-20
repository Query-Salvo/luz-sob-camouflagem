export default {
  tipo: 'explorar', nome: 'Melhorar exploração',
  validar({ T, entidadeDe, nome }, { provincia }, f) {
    const p = T.provincia[provincia]; if (!p) return 'Província inexistente.';
    if (entidadeDe(provincia).faccao_id !== f) return `${nome(provincia)} não é sua.`;
    if (p.exploracao >= 6) return 'Já está no nível máximo.';
    if (Object.values(T.obra).some(o => o.tipo === 'explorar' && o.provincia_id === provincia)) return 'Já há uma obra de exploração aqui.';
  },
  custo({ T, base }, { provincia }, f) {
    const p = T.provincia[provincia], ref = Object.values(T.primitivo).find(x => x.faccao_id === f && x.chave === 'PRECO_REF_EXPLORACAO').valor;
    return base.nivelE[p.exploracao + 1].custo * base.bem[p.bem].preco / ref;
  },
  descrever: ({ T, nome }, { provincia }) => `Explorar ${T.provincia[provincia].bem} em ${nome(provincia)} no nível ${T.provincia[provincia].exploracao + 1}`,
  aplicar(c, { provincia }, f) { const n = c.T.provincia[provincia].exploracao + 1; c.novo('obra', { faccao_id: f, tipo: 'explorar', provincia_id: provincia, dados: JSON.stringify({ nivel: n }), turnos_restantes: c.base.nivelE[n].turnos }); },
  concluir(c, o) { const p = c.T.provincia[o.provincia_id]; p.exploracao = JSON.parse(o.dados).nivel; return `${c.nome(p.id)}: exploração de ${p.bem} chegou ao nível ${p.exploracao}`; }
};
