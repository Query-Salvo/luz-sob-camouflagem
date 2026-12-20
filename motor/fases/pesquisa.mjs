import { bonusDa } from '../tecnologia.mjs';
export default function pesquisa(c) {
  for (const p of Object.values(c.T.pesquisa)) {
    if (p.situacao !== 'em curso' || --p.turnos_restantes > 0) continue;
    p.situacao = 'concluída'; for (const m of bonusDa(c.base, p.faccao_id, p.tecnologia_id)) c.novo('modificador', m);
    c.evento('tecnologia', p.faccao_id, `${c.T.faccao[p.faccao_id].nome} concluiu ${c.base.tec[p.tecnologia_id].nome}`, { provincia: c.T.faccao[p.faccao_id].capital_id, tecnologia: p.tecnologia_id });
  }
}
