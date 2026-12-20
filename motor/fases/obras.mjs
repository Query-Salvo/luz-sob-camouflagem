import { ORDENS } from '../ordens/index.mjs';
export default function obras(c) {
  for (const o of Object.values(c.T.obra)) {
    if (--o.turnos_restantes > 0) continue;
    const texto = ORDENS[o.tipo].concluir(c, o); c.remover('obra', o.id);
    if (texto) c.evento('obra', o.faccao_id, texto, { provincia: o.provincia_id });
  }
}
