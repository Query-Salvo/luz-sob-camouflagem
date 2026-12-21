// Os personagens envelhecem. ANOS_POR_TURNO aceita fração: 0,25 = um ano a cada quatro turnos.
import { faixaEtaria, idadeVisual } from '../retrato/dna.mjs';
import { ageCharacter } from '../retrato/idade.mjs';
import { anoDaFamilia } from '../familia.mjs';
export default function idade(c) {
  const r = c.base.regra.ANOS_POR_TURNO ?? 1, t = c.estado.turno, anos = Math.floor((t + 1) * r + 1e-9) - Math.floor(t * r + 1e-9); if (anos <= 0) return;
  for (const p of Object.values(c.T.personagem)) {
    if (p.estado === 'morto') continue; const a = JSON.parse(p.aparencia), n = ageCharacter(a, anos), f = x => faixaEtaria(idadeVisual(x.species, x.age));
    p.aparencia = JSON.stringify(n); const dono = c.T.faccao[p.faccao_id];
    if (dono && !dono.npc && f(a).id !== f(n).id) c.evento('idade', dono.id, `${p.nome} chega aos ${n.age} anos: ${f(n).nome.toLowerCase()}`, { personagem: p.id });
  }
  anoDaFamilia(c, anos);   // mortes, sucessões, maioridades e nascimentos
}
