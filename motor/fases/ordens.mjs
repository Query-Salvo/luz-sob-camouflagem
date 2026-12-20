import { executar } from '../ordens/index.mjs';
export default function ordens(c) {
  for (const o of Object.values(c.T.ordem).filter(o => o.situacao === 'pendente').sort((a, b) => a.id - b.id)) {
    const r = executar(c, o.tipo, JSON.parse(o.dados), o.faccao_id);
    o.situacao = r.erro ? 'recusada' : 'feita'; o.resposta = r.erro ?? null;
    if (r.erro) c.evento('recusada', o.faccao_id, `Ordem recusada (${o.descricao}): ${r.erro}`);
  }
}
