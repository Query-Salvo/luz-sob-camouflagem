import { linhas } from '../economia.mjs';
export default function populacao(c) {
  const cresc = {}; for (const p of linhas(c.T.primitivo)) if (p.chave === 'CRESCIMENTO') cresc[p.faccao_id] = p.valor;
  for (const p of linhas(c.T.provincia)) p.populacao = Math.round(p.populacao * (1 + (cresc[c.entidadeDe(p.id).faccao_id] ?? 1) / 100 + c.base.nivelP[p.prosperidade].crescimento));
}
