import { RANK_MIN } from '../economia.mjs';
export function vagas({ T, base }, cid) {
  return base.rank[T.cidade[cid].rank].vagas - Object.values(T.construcao).filter(c => c.cidade_id === cid).length - Object.values(T.obra).filter(o => o.tipo === 'construir' && o.provincia_id === cid).length;
}
export function cabe({ T, base }, cid, receita) {
  const t = base.tipo[receita.construcao_tipo_id], r = base.rank[T.cidade[cid].rank], p = base.prov[cid];
  if (r.ordem < RANK_MIN[t.rank_min]) return `${t.nome} exige cidade ${t.rank_min} ou maior.`;
  if (t.costeira && !p.costeira) return `${t.nome} só pode ser feita na costa.`;
  if (t.cultura && t.cultura !== p.cultura) return `${t.nome} exige cultura ${t.cultura}.`;
}
export default {
  tipo: 'construir', nome: 'Construir',
  validar(c, { provincia, receita }, f) {
    const r = c.base.receita[receita], e = c.entidadeDe(provincia);
    if (!c.T.cidade[provincia]) return 'Não há cidade nesta província.';
    if (!r) return 'Receita inexistente.';
    if (e.faccao_id !== f || e.tipo !== 'núcleo') return 'Só dá para construir nas cidades do seu núcleo.';
    if (vagas(c, provincia) < 1) return 'Não há vaga livre nesta cidade.';
    return cabe(c, provincia, r);
  },
  custo: ({ base }) => base.nivelC[1].custo,
  descrever: ({ base, T }, { provincia, receita }) => `Construir ${base.tipo[base.receita[receita].construcao_tipo_id].nome} (${base.receita[receita].nome}) em ${T.cidade[provincia].nome}`,
  aplicar(c, { provincia, receita }, f) { c.novo('obra', { faccao_id: f, tipo: 'construir', provincia_id: provincia, dados: JSON.stringify({ receita }), turnos_restantes: c.base.regra.TURNOS_CONSTRUCAO }); },
  concluir(c, o) {
    const { receita } = JSON.parse(o.dados); c.novo('construcao', { cidade_id: o.provincia_id, receita_id: receita, nivel: 1 });
    return `${c.T.cidade[o.provincia_id].nome}: ${c.base.tipo[c.base.receita[receita].construcao_tipo_id].nome} pronta`;
  }
};
