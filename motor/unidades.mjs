// Tropas especiais liberadas pela árvore de tecnologia (ramo Militar). Somam-se às quatro tropas da ficha, sem tirar nenhuma.
// Custo, manutenção e força vêm da tropa-base da ficha de cada facção, multiplicados pelo valor da unidade na batalha campal
// (pontos por homem em motor/batalha/tropas.mjs) dividido pelo valor da tropa-base. Proposta.
import { TROPAS } from './batalha/tropas.mjs';
const BASE_BAT = { 'Infantaria leve': 'infleve', 'Infantaria pesada': 'infpesada', 'Cavalaria leve': 'cavleve', 'Cavalaria pesada': 'reiters' };   // sem cavalaria pesada genérica na batalha campal: os reiters servem de régua
const vale = k => TROPAS[k].custo / TROPAS[k].homens;
const esp = (nome, chave, tec, base) => [nome, { chave, tec, base, fator: Math.round(vale(chave) / vale(BASE_BAT[base]) * 100) / 100 }];
export const ESPECIAIS = Object.fromEntries([
  esp('Alabardeiros', 'alabardeiros', 'MIL-03', 'Infantaria pesada'), esp('Rodeleiros', 'rodeleiros', 'MIL-06', 'Infantaria pesada'),
  esp('Zweihänders', 'zweihanders', 'MIL-31', 'Infantaria pesada'), esp('Piqueiros', 'piqueiros', 'MIL-04', 'Infantaria leve'),
  esp('Piqueiros pesados', 'piqpesados', 'MIL-05', 'Infantaria pesada'), esp('Arqueiros', 'arqueiros', 'MIL-32', 'Infantaria leve'),
  esp('Arqueiros longos', 'arqlongos', 'MIL-33', 'Infantaria leve'), esp('Besteiros', 'besteiros', 'MIL-34', 'Infantaria leve'),
  esp('Homens de armas', 'homensarmas', 'MIL-35', 'Cavalaria pesada'), esp('Gendarmes', 'gendarmes', 'MIL-36', 'Cavalaria pesada')
]);
// linha de tropa (recrutamento, manutenção) de uma facção para qualquer tipo, especial ou não. linhas = tropas da facção por tipo
export function tropaDe(linhas, tipo) {
  if (linhas?.[tipo]) return linhas[tipo]; const e = ESPECIAIS[tipo], b = e && linhas?.[e.base]; if (!b) return null;
  return { ...b, tipo, recrutamento: b.recrutamento * e.fator, manutencao: b.manutencao * e.fator, especial: e };
}
export const tecFeita = (T, f, tec) => Object.values(T.pesquisa ?? {}).some(p => p.faccao_id === f && p.tecnologia_id === tec && p.situacao === 'concluída');
export const liberadas = (T, f) => Object.keys(ESPECIAIS).filter(n => tecFeita(T, f, ESPECIAIS[n].tec));
