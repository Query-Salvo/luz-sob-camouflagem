// Ordem nova? Crie um arquivo nesta pasta com { tipo, nome, validar, custo, descrever, aplicar, concluir? } e some à lista.
// validar devolve um texto quando a ordem não vale. concluir só existe nas que viram obra.
import explorar from './explorar.mjs';
import construir from './construir.mjs';
import melhorar from './melhorar.mjs';
import recrutar from './recrutar.mjs';
import mover from './mover.mjs';
import pesquisar from './pesquisar.mjs';
import diplomacia from './diplomacia.mjs';
import { convocar, desmobilizar } from './levas.mjs';
import presente from './presente.mjs';
import anexar from './anexar.mjs';
export const ORDENS = Object.fromEntries([explorar, construir, melhorar, recrutar, mover, pesquisar, diplomacia, convocar, desmobilizar, presente, anexar].map(o => [o.tipo, o]));

// Tenta executar no estado do contexto. Devolve { erro } ou { custo, descricao }.
export function executar(c, tipo, dados, f) {
  const o = Object.hasOwn(ORDENS, tipo) ? ORDENS[tipo] : null; if (!o) return { erro: 'Ordem desconhecida.' };
  const erro = o.validar(c, dados, f); if (erro) return { erro };
  const custo = o.custo(c, dados, f), descricao = o.descrever(c, dados, f), fac = c.T.faccao[f];
  if (custo > 0 && custo > fac.tesouro) return { erro: `Tesouro insuficiente: custa ${Math.round(custo).toLocaleString('pt-BR')} e restam ${Math.round(fac.tesouro).toLocaleString('pt-BR')}.` };
  o.aplicar(c, dados, f); fac.tesouro -= custo;
  return { custo, descricao };
}
