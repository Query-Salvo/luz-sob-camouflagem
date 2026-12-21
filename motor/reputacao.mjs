// Reputação dinâmica. A da ficha é a base; quebrar a palavra derruba, cumprir levanta, e a cada turno ela volta um pouco à base.
// A reputação já barateia toda a diplomacia (× (1 − reputação)); abaixo de NPC_RECUSA os NPCs recusam aliança e comércio.
// Todos os números são proposta.
export const REP = { MIN: -0.5, MAX: 0.5, VOLTA: 0.05, NPC_RECUSA: -0.1,
  GUERRA: -0.05, GUERRA_RIVAL: -0.02, GUERRA_CB: -0.01, SUBMISSAO: -0.03, PRESENTE: 0.01, PRESENTE_MAX: 3, TRAI_SUSERANO: -0.1, GUERRA_PARENTE: -0.03, CASAMENTO: 0.01, ROMPER: { alianca: -0.05, defensiva: -0.03, comercio: -0.01, vassalagem: 0.02 },
  CONQUISTA: -0.01, ACORDO: 0.005 };
const pts = x => Math.round(Math.abs(x) * 100);
export function mudar(c, f, d, motivo) {
  const F = c.T.faccao[f]; if (!F || !d) return; F.reputacao_base ??= F.reputacao ?? 0;
  const antes = F.reputacao ?? 0; F.reputacao = Math.round(Math.min(REP.MAX, Math.max(REP.MIN, antes + d)) * 1e4) / 1e4;
  if (F.reputacao !== antes) c.evento('diplomacia', f, `Reputação de ${F.nome} ${d < 0 ? 'cai' : 'sobe'} ${pts(d) || '<1'} ${pts(d) === 1 ? 'ponto' : 'pontos'} (${motivo}): agora ${Math.round(F.reputacao * 100)}%`, { faccoes: [f], reputacao: F.reputacao });
}
// fase: volta à base
export function voltar(T) {
  for (const F of Object.values(T.faccao)) { F.reputacao_base ??= F.reputacao ?? 0; const g = F.reputacao_base - (F.reputacao ?? 0); if (g) F.reputacao = Math.abs(g) < 0.001 ? F.reputacao_base : Math.round(((F.reputacao ?? 0) + g * REP.VOLTA) * 1e4) / 1e4; }
}
