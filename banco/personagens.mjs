// Cria os personagens da partida a partir de semente/personagens.json e das facções que existem nela.
import { readFileSync } from 'node:fs';
import { aparenciaDaFicha } from '../motor/retrato/ficha.mjs';

export const CAMPOS_FICHA = ['nome', 'apelido', 'dinastia', 'idade', 'sexo', 'especie', 'cultura', 'cargo', 'rank', 'historia', 'descricao_fisica', 'descricao_foto', 'cor', 'corporal', 'sugestao'];
const fichas = () => JSON.parse(readFileSync(new URL('../semente/personagens.json', import.meta.url), 'utf8')).personagens;
// faccoes: linhas da tabela faccao; culturaDe: facção -> cultura do mapa; turno: quando a ficha vale (a idade dela é a idade nesse turno)
export function criarPersonagens(faccoes, culturaDe, turno) {
  const porId = Object.fromEntries(fichas().filter(f => f.faccao).map(f => [f.faccao, f])), todos = [...faccoes.map(f => ({ ...porId[f.id], faccao: f.id, f })), ...fichas().filter(f => !f.faccao)];
  return todos.map(({ f, faccao, fonte = 'proposta', ...p }, i) => {
    const ficha = { ...p, nome: f?.governante ?? p.nome, cultura: p.cultura ?? (f ? culturaDe(f) : null), cargo: p.cargo ?? (f ? `Governa ${f.nome}` : null), rank: f ? `${f.rank} ${f.governo ?? ''}`.trim() : null, cor: f?.cor, corporal: f && !f.npc ? f.corporal : undefined };
    return linhaPersonagem(i + 1, faccao ?? null, ficha, fonte, turno);
  });
}
export function linhaPersonagem(id, faccao_id, ficha, fonte, turno, pronta) {
  const { appearance, inferred_fields } = pronta ?? aparenciaDaFicha(ficha, { turno });
  return { id, faccao_id, nome: ficha.nome, papel: faccao_id ? 'governante' : 'personagem', estado: 'vivo', fonte, ficha: JSON.stringify(ficha), aparencia: JSON.stringify(appearance), palpites: JSON.stringify(inferred_fields.filter(c => c.palpite).map(c => c.campo)) };
}
