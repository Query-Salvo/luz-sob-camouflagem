// Bônus temporários perdem um turno e somem quando acabam.
export default function validade(c) {
  for (const m of Object.values(c.T.modificador)) if (m.turnos_restantes != null && --m.turnos_restantes <= 0) {
    c.remover('modificador', m.id); c.evento('bonus', m.faccao_id, `${c.T.faccao[m.faccao_id].nome}: acabou o bônus temporário (${m.fonte})`);
  }
}
