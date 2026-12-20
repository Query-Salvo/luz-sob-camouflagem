import { custoPesquisa, estadoDa, pesquisasDe, turnosPesquisa } from '../tecnologia.mjs';
export default {
  tipo: 'pesquisar', nome: 'Pesquisar',
  validar({ base, T }, { tecnologia: id }, f) {
    if (typeof id !== 'string' || !Object.hasOwn(base.tec, id)) return 'Tecnologia inexistente.';
    const p = pesquisasDe(T, f), e = estadoDa(base, T, f, id, p);
    if (e === 'concluída') return 'Já foi pesquisada.'; if (e === 'em curso') return 'A pesquisa já está em andamento.';
    if (e === 'bloqueada') return `Antes é preciso concluir ${base.tec[base.tec[id].requer].nome}.`;
    if (Object.values(p).filter(x => x.situacao === 'em curso').length >= base.regra.PESQUISA_VAGAS) return `As ${base.regra.PESQUISA_VAGAS} vagas de pesquisa estão ocupadas.`;
  },
  custo: ({ base, T }, { tecnologia }, f) => custoPesquisa(base, T, f, tecnologia),
  descrever: ({ base }, { tecnologia }) => `Pesquisar ${base.tec[tecnologia].nome}`,
  aplicar(c, { tecnologia }, f) { c.novo('pesquisa', { faccao_id: f, tecnologia_id: tecnologia, situacao: 'em curso', turnos_restantes: turnosPesquisa(c.base, tecnologia), origem: 'jogo' }); }
};
