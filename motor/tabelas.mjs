// Quais tabelas guardam regras e quais guardam a partida, e a diferença entre dois estados. Serve ao servidor e à versão que roda no navegador.
export const REGRAS = ['bem', 'construcao_tipo', 'receita', 'receita_insumo', 'nivel_construcao', 'nivel_exploracao', 'nivel_prosperidade', 'rank_cidade', 'construcao_fixa', 'regra', 'provincia_base', 'vizinho', 'tecnologia', 'tecnologia_efeito'];
// Tabela de estado nova? Crie na próxima migração e ponha o nome aqui, depois das que ela referencia.
// Gravação, atualização ao vivo e "voltar turno" passam a valer para ela sem mais código.
export const ESTADO = ['faccao', 'entidade', 'primitivo', 'modificador', 'pesquisa', 'tropa', 'provincia', 'cidade', 'construcao', 'obra', 'exercito', 'ordem', 'personagem', 'relacao'];

// O que mudou entre dois estados: { tabela: { mudou: [linhas], saiu: [ids] } }
export function diferenca(antes, depois) {
  const d = {};
  for (const t of ESTADO) {
    const a = antes.tabelas[t] ?? {}, b = depois.tabelas[t] ?? {}, mudou = [], saiu = [];
    for (const id in b) if (!a[id] || JSON.stringify(a[id]) !== JSON.stringify(b[id])) mudou.push(b[id]);
    for (const id in a) if (!b[id]) saiu.push(+id);
    if (mudou.length || saiu.length) d[t] = { mudou, saiu };
  }
  return d;
}
