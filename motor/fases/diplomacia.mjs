// Propostas diplomáticas: as feitas a NPCs têm resposta no mesmo turno; as outras caducam depois de TURNOS_PROPOSTA turnos.
import { rels, destinatario, efetivar, respostaNpc, recusaCasamento } from '../diplomacia.mjs';
import { voltar } from '../reputacao.mjs';
export default function diplomacia(c) {
  const T = c.T, prazo = c.base.regra.TURNOS_PROPOSTA ?? 3; voltar(T);   // a reputação volta um pouco à base
  for (const r of rels(T).filter(r => r.situacao === 'proposta').sort((a, b) => a.id - b.id)) {
    if (!T.relacao[r.id]) continue; const quem = destinatario(r), npc = T.faccao[quem]?.npc;
    if (!T.faccao[r.a] || !T.faccao[r.b]) { delete T.relacao[r.id]; continue; }
    if (npc) { if (respostaNpc(T, r)) efetivar(c, r); else { delete T.relacao[r.id]; c.evento('diplomacia', r.proposta_por, r.tipo === 'casamento' ? `${T.faccao[quem].nome} recusou o casamento proposto por ${T.faccao[r.proposta_por].nome}${recusaCasamento(T, r)}` : `${T.faccao[quem].nome} recusou a proposta de ${T.faccao[r.proposta_por].nome}`, { faccoes: [r.a, r.b] }); } continue; }
    if (c.estado.turno - r.desde >= prazo) { delete T.relacao[r.id]; c.evento('diplomacia', r.proposta_por, `A proposta de ${T.faccao[r.proposta_por].nome} a ${T.faccao[quem].nome} ficou sem resposta`, { faccoes: [r.a, r.b] }); }
  }
}
