// Linha da tabela personagem a partir de uma ficha. Serve ao servidor e à versão que roda no navegador.
import { aparenciaDaFicha } from './retrato/ficha.mjs';

export function linhaPersonagem(id, faccao_id, ficha, fonte, turno, pronta) {
  const { appearance, inferred_fields } = pronta ?? aparenciaDaFicha(ficha, { turno });
  return { id, faccao_id, nome: ficha.nome, papel: faccao_id ? 'governante' : 'personagem', estado: 'vivo', fonte, ficha: JSON.stringify(ficha), aparencia: JSON.stringify(appearance), palpites: JSON.stringify(inferred_fields.filter(c => c.palpite).map(c => c.campo)) };
}
