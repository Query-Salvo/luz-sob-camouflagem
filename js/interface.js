// Usabilidade à moda dos jogos da Paradox: alertas no alto (clicáveis e que se podem ocultar), resumo lateral (outliner),
// comparação de facções (ledger) e atalhos de teclado. Tudo lê o mesmo estado do painel; nada aqui dá ordens sozinho.
import { esc, num } from './painel.js';
import { contexto } from '../motor/contexto.mjs';
import { vagas } from '../motor/ordens/construir.mjs';
import { governante, linhaSucessao, regenteDe, visual, FAM } from '../motor/familia.mjs';
import { vantagem } from '../motor/guerra.mjs';
import { estadoDa } from '../motor/tecnologia.mjs';
import { REP } from '../motor/reputacao.mjs';

const $ = id => document.getElementById(id);
const guarda = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('lsc.' + k)); localStorage.setItem('lsc.' + k, JSON.stringify(v)); } catch { return null; } };
const pl = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;

export function criarInterface(jogo, { trocarModo, MODOS }) {
  const T = () => jogo.T, F = id => T().faccao[id], nomeF = id => F(id)?.nome ?? '?', prov = id => jogo.base.prov[id]?.nome ?? '?';
  const relDe = f => jogo.lista('relacao').filter(r => r.a === f || r.b === f), outro = (r, f) => r.a === f ? r.b : r.a;

  // ---------- alertas: o que pede a sua atenção, do mais urgente ao menos
  let ocultos = new Set(guarda('alertasOcultos') ?? []);
  function alertas() {
    const eu = jogo.eu, f = F(eu), e = jogo.eco[eu], R = relDe(eu), L = [], poe = (id, nivel, texto, dica, acao) => L.push({ id, nivel, texto, dica, acao });
    const recebidas = R.filter(r => r.situacao === 'proposta' && r.proposta_por !== eu);
    if (recebidas.length) poe('propostas', 'alto', pl(recebidas.length, 'proposta esperando você', 'propostas esperando você'), `De ${[...new Set(recebidas.map(r => nomeF(r.proposta_por)))].join(', ')}. Aceite ou recuse na aba Diplomacia; sem resposta, caducam.`, () => jogo.abrirAba('diplomacia', eu));
    for (const r of R.filter(r => r.tipo === 'guerra' && r.situacao === 'ativa')) {
      const o = outro(r, eu), v = vantagem(T(), eu, o);
      poe('guerra', 'alto', `Guerra com ${nomeF(o)} (placar ${v > 0 ? '+' : ''}${v})`, `Placar: províncias ocupadas de cada lado (capital vale 3). Clique para ver os termos de paz.`, () => jogo.abrirAba('diplomacia', o));
    }
    const minhas = jogo.lista('provincia').filter(p => T().entidade[p.entidade_id]?.faccao_id === eu);
    const inimigos = jogo.lista('exercito').filter(x => x.faccao_id !== eu && R.some(r => r.tipo === 'guerra' && r.situacao === 'ativa' && outro(r, eu) === x.faccao_id) && T().entidade[T().provincia[x.provincia_id]?.entidade_id]?.faccao_id === eu);
    if (inimigos.length) { const x = inimigos.sort((a, b) => b.efetivo - a.efetivo)[0]; poe('invasao', 'alto', `${pl(inimigos.length, 'exército inimigo', 'exércitos inimigos')} nas suas terras`, `O maior: ${num(x.efetivo)} de ${nomeF(x.faccao_id)} em ${prov(x.provincia_id)}.`, () => jogo.selecionar(x.provincia_id, true)); }
    const ocup = minhas.filter(p => p.ocupante), cerco = minhas.filter(p => !p.ocupante && p.cerco > 0);
    if (ocup.length) poe('ocupadas', 'alto', `${pl(ocup.length, 'província ocupada', 'províncias ocupadas')}`, `Não pagam imposto nem produzem até serem retomadas ou a guerra acabar: ${ocup.slice(0, 6).map(p => prov(p.id)).join(', ')}${ocup.length > 6 ? '…' : ''}.`, () => jogo.selecionar(ocup[0].id, true));
    if (cerco.length) poe('cerco', 'alto', `Cerco em ${prov(cerco[0].id)}${cerco.length > 1 ? ` e mais ${cerco.length - 1}` : ''}`, 'Mande um exército para levantar o cerco antes que a província caia.', () => jogo.selecionar(cerco[0].id, true));
    if (f.tesouro < 0) poe('tesouro', 'alto', 'Tesouro negativo', `Tesouro: ${num(f.tesouro)}. Corte gastos (exércitos, levas, acordos) ou aumente a renda.`, () => jogo.abrirAba('resumo', eu));
    else if (e.lucro < 0) poe('lucro', 'medio', `Prejuízo de ${num(-e.lucro)} por turno`, `Rendimentos ${num(e.rendimentos)} − gastos ${num(e.gastos)}. Veja as contas na aba Resumo.`, () => jogo.abrirAba('resumo', eu));
    const g = governante(T(), eu);
    if (g && !linhaSucessao(T(), g).length) poe('herdeiro', 'medio', 'Sem herdeiro', `Se ${g.nome} morrer, um parente distante assume em crise e vassalos podem se separar. Um casamento pode resolver.`, () => jogo.abrirAba('corte', eu));
    const reg = g && JSON.parse(g.ficha).sucedeu && regenteDe(T(), g);
    if (reg) poe('regencia', 'baixo', `Regência de ${reg.nome.split(/[ ,]/)[0]}`, `${g.nome} tem ${JSON.parse(g.aparencia).age} anos; governa sob regência até os ${FAM.MAIORIDADE}. Valem as aptidões do regente.`, () => jogo.abrirAba('corte', eu));
    if ((f.reputacao ?? 0) <= REP.NPC_RECUSA) poe('reputacao', 'medio', `Reputação baixa (${Math.round((f.reputacao ?? 0) * 100)}%)`, 'Abaixo de −10% os NPCs recusam alianças, comércio e casamentos. Volta aos poucos para a da ficha; presentes ajudam.', () => jogo.abrirAba('resumo', eu));
    const pend = jogo.lista('ordem').filter(o => o.faccao_id === eu && o.situacao === 'pendente');
    const pesq = jogo.lista('pesquisa').some(p => p.faccao_id === eu && p.situacao === 'em curso') || pend.some(o => o.tipo === 'pesquisar');
    if (!pesq && Object.keys(jogo.base.tec).some(id => estadoDa(jogo.base, T(), eu, id) === 'disponível')) poe('pesquisa', 'medio', 'Nenhuma pesquisa em curso', 'Há tecnologias disponíveis. Abra a árvore (tecla T) e escolha uma.', () => jogo.abrirTec());
    const emGuerra = R.some(r => r.tipo === 'guerra' && r.situacao === 'ativa'), livres = e.levas_inf + e.levas_cav;
    if (emGuerra && livres >= 1000 && !pend.some(o => o.tipo === 'convocar')) poe('levas', 'medio', `${num(livres)} homens de levas por convocar`, 'Em guerra, as levas reforçam a defesa. Convoque na aba Militar.', () => jogo.abrirAba('militar', eu));
    const c = contexto(jogo.base, jogo.estado), cidades = jogo.lista('cidade').filter(k => { const p = T().provincia[k.id], en = p && T().entidade[p.entidade_id]; return en?.faccao_id === eu && en.tipo === 'núcleo' && !p.ocupante; })
      .map(k => [k, vagas(c, k.id) - pend.filter(o => o.tipo === 'construir' && JSON.parse(o.dados).provincia === k.id).length]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    if (cidades.length) poe('vagas', 'baixo', `${pl(cidades.length, 'cidade com vaga', 'cidades com vagas')} para construir`, `${cidades.slice(0, 5).map(([k, v]) => `${k.nome} (${v})`).join(', ')}${cidades.length > 5 ? '…' : ''}. Clique para ir à primeira.`, () => jogo.selecionar(cidades[0][0].id, true));
    return L;
  }
  let lista = [];
  function mostrarAlertas() {
    lista = alertas(); const vis = lista.filter(a => !ocultos.has(a.id)), esc2 = lista.length - vis.length, el = $('alertas');
    el.innerHTML = vis.map((a, i) => `<span class="alerta ${a.nivel}"><button class="abre" data-i="${lista.indexOf(a)}" title="${esc(a.dica)}">${esc(a.texto)}</button><button class="tira" data-tira="${esc(a.id)}" title="Ocultar alertas deste tipo" aria-label="Ocultar alertas deste tipo">×</button></span>`).join('') +
      (ocultos.size ? `<button class="ocultos" data-volta title="Mostrar de novo os alertas ocultos">${esc2 ? `${esc2} oculto${esc2 > 1 ? 's' : ''}` : 'Mostrar ocultos'}</button>` : '');
    el.hidden = !el.innerHTML;
  }
  $('alertas').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tira) { ocultos.add(b.dataset.tira); guarda('alertasOcultos', [...ocultos]); return mostrarAlertas(); }
    if ('volta' in b.dataset) { ocultos = new Set(); guarda('alertasOcultos', []); return mostrarAlertas(); }
    lista[+b.dataset.i]?.acao();
  };

  // ---------- resumo lateral (outliner): seus exércitos, obras, pesquisa e corte; clique leva até lá
  function resumo() {
    const eu = jogo.eu, ex = jogo.lista('exercito').filter(x => x.faccao_id === eu).sort((a, b) => b.efetivo - a.efetivo), ob = jogo.lista('obra').filter(o => o.faccao_id === eu);
    const pend = jogo.lista('ordem').filter(o => o.faccao_id === eu && o.situacao === 'pendente'), pe = jogo.lista('pesquisa').filter(p => p.faccao_id === eu && p.situacao === 'em curso'), g = governante(T(), eu), h = g && linhaSucessao(T(), g)[0];
    const estado = x => { const r = JSON.parse(x.rota ?? '[]'), m = pend.find(o => o.tipo === 'mover' && JSON.parse(o.dados).exercito === x.id), p = T().provincia[x.provincia_id];
      return m ? `ordem: marchar a ${prov(JSON.parse(m.dados).destino)}` : r.length ? `marcha a ${prov(r.at(-1))}` : p?.cerco > 0 && T().entidade[p.entidade_id]?.faccao_id !== eu ? 'sitiando' : 'parado'; };
    const grupo = (t, ls) => ls.length ? `<h4>${t}</h4>${ls.join('')}` : '';
    $('resumo').innerHTML = grupo(`Exércitos (${ex.length})`, ex.map(x => `<button data-x="${x.id}" title="${esc(x.nome)} em ${esc(prov(x.provincia_id))}"><b>${num(x.efetivo)}</b> ${esc(x.nome)}<small>${esc(prov(x.provincia_id))} · ${esc(estado(x))}</small></button>`)) +
      grupo(`Obras (${ob.length})`, ob.map(o => `<button data-p="${o.provincia_id}">${({ explorar: 'Exploração', construir: 'Construção', melhorar: 'Melhoria' })[o.tipo]} em ${esc(prov(o.provincia_id))}<small>${pl(o.turnos_restantes, 'turno', 'turnos')}</small></button>`)) +
      grupo('Pesquisa', pe.length ? pe.map(p => `<button data-t="${esc(p.tecnologia_id)}">${esc(jogo.base.tec[p.tecnologia_id].nome)}<small>${pl(p.turnos_restantes, 'turno', 'turnos')}</small></button>`) : ['<button data-t="">Nenhuma em curso<small>Abrir a árvore (T)</small></button>']) +
      grupo('Corte', [g && `<button data-r="${g.id}">${esc(g.nome)}<small>Governante, ${JSON.parse(g.aparencia).age} anos</small></button>`, h ? `<button data-r="${h.id}">${esc(h.nome)}<small>${JSON.parse(h.aparencia).sex === 'feminino' ? 'Herdeira' : 'Herdeiro'}, ${JSON.parse(h.aparencia).age} anos</small></button>` : '<button data-aba="corte" class="ruim">Sem herdeiro<small>Ver a corte</small></button>'].filter(Boolean)) +
      (pend.length ? `<h4>Ordens deste turno (${pend.length})</h4><button data-aba="resumo">${pl(pend.length, 'ordem', 'ordens')}, custo ${num(pend.reduce((s, o) => s + o.custo, 0))}<small>Ver e cancelar</small></button>` : '');
  }
  $('resumo').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.x) { const x = T().exercito[+d.x]; if (x) { jogo.selecionar(x.provincia_id, true); jogo.selecionarExercito(x.id); } }
    else if (d.p) jogo.selecionar(+d.p, true); else if ('t' in d) jogo.abrirTec(d.t || undefined); else if (d.r) jogo.abrirRetrato(+d.r); else if (d.aba) jogo.abrirAba(d.aba, jogo.eu);
  };

  // ---------- comparar facções (ledger): tabela ordenável de todas as facções
  const COLS = [
    ['nome', 'Facção', f => f.nome, 'txt'], ['prov', 'Províncias', f => jogo.eco[f.id].provincias], ['pop', 'População', f => jogo.eco[f.id].populacao + jogo.eco[f.id].populacao_vassalos],
    ['rend', 'Rendimentos', f => jogo.eco[f.id].rendimentos], ['lucro', 'Lucro', f => jogo.eco[f.id].lucro], ['tes', 'Tesouro', f => f.tesouro],
    ['ex', 'Exércitos', f => jogo.lista('exercito').filter(x => x.faccao_id === f.id).reduce((s, x) => s + x.efetivo, 0)], ['rep', 'Reputação', f => f.reputacao ?? 0, 'pct'],
    ['tec', 'Tecnologias', f => jogo.lista('pesquisa').filter(p => p.faccao_id === f.id && p.situacao === 'concluída').length], ['rel', 'Com você', f => relacaoComigo(f.id), 'txt']
  ];
  const ORDEM_REL = ['Você', 'Guerra', 'Seu suserano', 'Seu vassalo', 'Aliança', 'Aliança defensiva', 'Casamento', 'Comércio', 'Rival', '—'];
  function relacaoComigo(f) {
    if (f === jogo.eu) return 'Você'; const R = jogo.lista('relacao').filter(r => r.situacao === 'ativa' && ((r.a === f && r.b === jogo.eu) || (r.b === f && r.a === jogo.eu))), tem = t => R.some(r => r.tipo === t);
    if (tem('guerra')) return 'Guerra'; const v = R.find(r => r.tipo === 'vassalagem'); if (v) return v.a === f ? 'Seu vassalo' : 'Seu suserano';
    return tem('alianca') ? 'Aliança' : tem('defensiva') ? 'Aliança defensiva' : tem('casamento') ? 'Casamento' : tem('comercio') ? 'Comércio' : tem('rival') ? 'Rival' : '—';
  }
  let ordem = guarda('ledgerOrdem') ?? ['pop', -1], filtro = 'todas', busca = '', aberta = false, volta = null;
  const el = $('comparar');
  function mostrarLedger() {
    if (!aberta) return; const [k, d] = ordem, col = COLS.find(c => c[0] === k) ?? COLS[2];
    let fs = jogo.lista('faccao').filter(f => (filtro === 'todas' || (filtro === 'jogadores' ? !f.npc : filtro === 'npcs' ? f.npc : relacaoComigo(f.id) !== '—')) && (!busca || f.nome.toLowerCase().includes(busca)));
    const v = f => col[2](f); fs.sort((a, b) => k === 'rel' ? (ORDEM_REL.indexOf(v(a)) - ORDEM_REL.indexOf(v(b))) * d : col[3] === 'txt' ? v(a).localeCompare(v(b), 'pt-BR') * d : (v(a) - v(b)) * d);
    const cel = (c, f) => { const x = c[2](f); return c[3] === 'txt' ? (c[0] === 'nome' ? `<button class="link" data-f="${f.id}">${esc(x)}</button>${f.npc ? ' <small>NPC</small>' : ''}` : esc(x)) : c[3] === 'pct' ? `${Math.round(x * 100)}%` : c[0] === 'lucro' ? `<span class="${x >= 0 ? 'bom' : 'ruim'}">${x >= 0 ? '+' : '−'}${num(Math.abs(x))}</span>` : num(x); };
    el.querySelector('tbody').innerHTML = fs.map(f => `<tr class="${f.id === jogo.eu ? 'eu' : ''}"><td><i style="background:${esc(f.cor)}"></i></td>${COLS.map(c => `<td class="${c[3] === 'txt' ? '' : 'n'}">${cel(c, f)}</td>`).join('')}</tr>`).join('');
    el.querySelector('thead').innerHTML = `<tr><th></th>${COLS.map(c => `<th class="${c[3] === 'txt' ? '' : 'n'}" aria-sort="${c[0] === k ? (d > 0 ? 'ascending' : 'descending') : 'none'}"><button data-col="${c[0]}">${c[1]}${c[0] === k ? (d > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr>`;
    el.querySelector('.conta').textContent = `${fs.length} de ${jogo.lista('faccao').length} facções`;
  }
  el.innerHTML = `<div class="cabt"><div><h1 id="tit-comp">Comparar facções</h1><p class="sub">Clique no título de uma coluna para ordenar; no nome, para ver o país.</p></div><div class="andam"><input type="search" id="cmp-busca" placeholder="Buscar facção" aria-label="Buscar facção">
    <select id="cmp-filtro" aria-label="Quais facções"><option value="todas">Todas</option><option value="jogadores">Só jogadores</option><option value="npcs">Só NPCs</option><option value="relacao">Com relação com você</option></select><span class="conta sub"></span><button data-fechar>Fechar</button></div></div>
    <div class="tabela"><table><thead></thead><tbody></tbody></table></div>`;
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('fechar' in b.dataset) return fecharLedger();
    if (b.dataset.col) { ordem = [b.dataset.col, ordem[0] === b.dataset.col ? -ordem[1] : (COLS.find(c => c[0] === b.dataset.col)[3] === 'txt' ? 1 : -1)]; guarda('ledgerOrdem', ordem); return mostrarLedger(); }
    if (b.dataset.f) { fecharLedger(); jogo.verPais(+b.dataset.f); }
  });
  el.querySelector('#cmp-busca').oninput = e => { busca = e.target.value.trim().toLowerCase(); mostrarLedger(); };
  el.querySelector('#cmp-filtro').onchange = e => { filtro = e.target.value; mostrarLedger(); };
  function abrirLedger() { volta = document.activeElement; aberta = true; el.hidden = false; mostrarLedger(); el.querySelector('#cmp-busca').focus(); }
  function fecharLedger() { aberta = false; el.hidden = true; volta?.focus?.(); }

  // ---------- atalhos de teclado
  const ATALHOS = [['1 a 9, 0', 'Modos de mapa (Político, Diplomacia, Guerra…)'], ['F ou Home', 'Sua facção'], ['T', 'Árvore de tecnologia'], ['P', 'Personagens e retratos'], ['C', 'Comparar facções'], ['Backspace', 'Voltar ao painel anterior'],
    ['Esc', 'Fechar a janela, parar de mirar ou limpar a seleção'], ['Setas', 'Mover o mapa'], ['+ e −', 'Aproximar e afastar'], ['Shift + Enter', 'Passar o turno'], ['?', 'Esta lista']];
  const ajuda = $('atalhos');
  ajuda.innerHTML = `<div class="caixa"><h2 id="tit-atalhos">Atalhos do teclado</h2><dl>${ATALHOS.map(([k, t]) => `<dt><kbd>${esc(k)}</kbd></dt><dd>${esc(t)}</dd>`).join('')}</dl><p class="sub">Os atalhos não valem enquanto você digita num campo.</p><button data-fechar class="forte">Fechar</button></div>`;
  ajuda.onclick = e => { if (e.target === ajuda || e.target.closest('[data-fechar]')) ajuda.hidden = true; };
  const algumaAberta = () => !el.hidden || !ajuda.hidden;
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && algumaAberta()) { e.stopImmediatePropagation(); if (!ajuda.hidden) ajuda.hidden = true; else fecharLedger(); return; }
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey || jogo.janelaAberta?.()) return;
    if (algumaAberta() && e.key !== '?') return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'Enter' && e.shiftKey) { e.preventDefault(); $('passar').click(); }
    else if (k === 'f' || k === 'Home') { jogo.selecionar(0); const c = jogo.base.prov[F(jogo.eu).capital_id]; jogo.voarPara?.(c.x, c.y, Math.max(jogo.camera.zoom, 1.8)); }
    else if (k === 't') jogo.abrirTec(); else if (k === 'p') jogo.abrirRetrato(); else if (k === 'c') abrirLedger();
    else if (k === 'Backspace') { e.preventDefault(); jogo.painelAtras?.(); }
    else if (k === '?') ajuda.hidden = !ajuda.hidden;
    else return; e.stopImmediatePropagation();
  }, true);

  // no celular os alertas ficam logo abaixo da barra de modos, que muda de altura
  new ResizeObserver(() => document.body.style.setProperty('--lado', ($('lado')?.offsetHeight ?? 44) + 'px')).observe($('lado'));
  // as caixas da lateral lembram se estavam abertas
  for (const d of document.querySelectorAll('#lado details[id]')) { const v = guarda('caixa.' + d.id); if (v != null && innerWidth > 820) d.open = v; d.addEventListener('toggle', () => innerWidth > 820 && guarda('caixa.' + d.id, d.open)); }

  return { mostrar() { mostrarAlertas(); resumo(); mostrarLedger(); }, abrirLedger, ajuda: () => { ajuda.hidden = false; }, get aberta() { return algumaAberta(); } };
}
