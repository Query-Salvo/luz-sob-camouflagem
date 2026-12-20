// Jogadores de teste: dão ordens simples para o mundo se mexer. Não é a inteligência artificial do jogo.
import { contexto } from './contexto.mjs';
import { economia, mercado, linhas } from './economia.mjs';
import { executar } from './ordens/index.mjs';
import { custoPesquisa, estadoDa } from './tecnologia.mjs';
import { cabe, vagas } from './ordens/construir.mjs';
export function ordensDeTeste(base, estado, pular = []) {
  const c = contexto(base, structuredClone(estado)), T = c.T, saida = [];
  const tenta = (f, tipo, dados) => { const r = executar(c, tipo, dados, f); if (!r.erro) saida.push({ faccao_id: f, tipo, dados, ...r }); return !r.erro; };
  for (const f of linhas(T.faccao)) {
    if (pular.includes(f.id)) continue;
    const meus = linhas(T.provincia).filter(p => c.entidadeDe(p.id).faccao_id === f.id), nuc = meus.filter(p => c.entidadeDe(p.id).tipo === 'núcleo');
    const sorte = (id, k) => ((id * 7919 + estado.turno * 104729 + k * 31) % 1009) / 1009;
    meus.filter(p => p.exploracao < 6).sort((a, b) => (b.populacao * base.bem[b.bem].preco / b.exploracao * (.5 + sorte(b.id, 1))) - (a.populacao * base.bem[a.bem].preco / a.exploracao * (.5 + sorte(a.id, 1)))).slice(0, 3).forEach(p => tenta(f.id, 'explorar', { provincia: p.id }));
    const ids = new Set(nuc.map(p => p.id)), cons = linhas(T.construcao).filter(k => ids.has(k.cidade_id)), m = mercado(base, nuc, cons, null);
    const cid = linhas(T.cidade).find(k => ids.has(k.id) && vagas(c, k.id) > 0);
    if (cid) {
      const boa = linhas(base.receita).filter(r => !cabe(c, cid.id, r)).map(r => { const n = { id: -1, cidade_id: cid.id, receita_id: r.id, nivel: 1 }; return [mercado(base, nuc, [...cons, n], null).lucro - m.lucro, r.id]; }).sort((a, b) => b[0] - a[0])[0];
      if (boa && boa[0] > 100) tenta(f.id, 'construir', { provincia: cid.id, receita: boa[1] });
    }
    const livres = linhas(base.tec).filter(t => estadoDa(base, T, f.id, t.id) === 'disponível').map(t => [custoPesquisa(base, T, f.id, t.id) * (.6 + sorte(t.id.charCodeAt(0) * 50 + +t.id.slice(4), f.id)), t.id]).sort((a, b) => a[0] - b[0])[0];
    if (livres && custoPesquisa(base, T, f.id, livres[1]) < f.tesouro * .4) tenta(f.id, 'pesquisar', { tecnologia: livres[1] });
    const exs = linhas(T.exercito).filter(e => e.faccao_id === f.id);
    if (exs.length < 2 && economia(base, c.estado)[f.id].reservas > 2000) tenta(f.id, 'recrutar', { provincia: f.capital_id, tropa: exs.length ? 'Cavalaria leve' : 'Infantaria leve', quantidade: 500 });
    for (const e of exs) if (e.rota === '[]') { const d = nuc[Math.floor(sorte(e.id, 5) * nuc.length)]; if (d) tenta(f.id, 'mover', { exercito: e.id, destino: d.id }); }
  }
  return saida;
}
