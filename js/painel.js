// Painel da direita: facção, província ou exército. As contas vêm do mesmo motor do servidor.
import { mercado, producao, dominio } from '../motor/economia.mjs';
import { contexto } from '../motor/contexto.mjs';
import { cabe, vagas } from '../motor/ordens/construir.mjs';
// resumo das fichas dos vassalos (fichas/vassalos/*.xlsx, levado ao jogo por scripts/26_vassalos_no_jogo.py)
let FICHA_VAS = {}; fetch('mapa/vassalos.json').then(r => r.ok ? r.json() : {}).then(j => { FICHA_VAS = j; }).catch(() => {});
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const num = x => Math.round(x).toLocaleString('pt-BR');
const sinal = x => `<span class="${x >= 0 ? 'bom' : 'ruim'}">${x >= 0 ? '+' : '−'}${num(Math.abs(x))}</span>`;
const dl = ls => `<dl>${ls.map(([a, b, t]) => `<dt class="${t ? 'total' : ''}">${a}</dt><dd class="${t ? 'total' : ''}">${b}</dd>`).join('')}</dl>`;
const TERRA = ['Infantaria leve', 'Infantaria pesada', 'Cavalaria leve', 'Cavalaria pesada'];

export function criarPainel(el, jogo) {
  const ctx = () => contexto(jogo.base, jogo.estado), prim = (f, k) => jogo.lista('primitivo').find(p => p.faccao_id === f && p.chave === k)?.valor;
  // o rosto de quem governa; enquanto o desenho não carrega, fica o quadro vazio do mesmo tamanho
  const rosto = f => { if (!f) return ''; const p = jogo.retratos?.daFaccao(f.id), n = esc(p?.nome ?? f.governante); return `<button class="rosto" data-a="retrato" data-id="${p?.id ?? ''}" aria-label="Ver retrato de ${n}" title="Ver e editar o retrato">${p ? jogo.retratos.html(p) : ''}</button>`; };
  const cab = (t, sub, fechar = true, f = null) => `<div class="cab">${rosto(f)}<div class="titulo"><h2>${esc(t)}</h2><div class="sub">${sub}</div></div>${fechar ? '<button data-a="fechar" aria-label="Fechar">Fechar</button>' : ''}</div>`;
  const pend = () => jogo.lista('ordem').filter(o => o.faccao_id === jogo.eu && o.situacao === 'pendente');
  const ordens = () => { const l = pend(); return l.length ? `<h3>Ordens para este turno</h3>${l.map(o => `<div class="item"><div class="cab"><span>${esc(o.descricao)}${o.custo ? `<small>Custa ${num(o.custo)}</small>` : ''}</span><button data-a="cancelar" data-id="${o.id}">Cancelar</button></div></div>`).join('')}` : ''; };
  function grafico(f) {
    const h = jogo.historico.filter(x => x.faccao_id === f).slice(-60); if (h.length < 2) return '<p class="sub">O gráfico do tesouro aparece a partir do 3º turno.</p>';
    const v = h.map(x => x.tesouro), a = Math.min(...v), b = Math.max(...v), p = v.map((x, i) => `${(i / (v.length - 1) * 300).toFixed(1)},${(50 - (x - a) / (b - a || 1) * 44).toFixed(1)}`).join(' ');
    return `<svg viewBox="0 0 300 56" preserveAspectRatio="none" role="img" aria-label="Tesouro por turno, de ${num(v[0])} a ${num(v.at(-1))}"><polyline points="${p}" fill="none" stroke="#8f1420" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><div class="cab sub"><span>Turno ${h[0].turno}: ${num(v[0])}</span><span>Turno ${h.at(-1).turno}: ${num(v.at(-1))}</span></div>`;
  }
  function pesquisa(f) {
    const l = jogo.lista('pesquisa').filter(p => p.faccao_id === f), c = l.filter(p => p.situacao === 'em curso');
    return c.map(p => `<div class="item"><div class="cab"><span>${esc(jogo.base.tec[p.tecnologia_id].nome)}<small>${p.turnos_restantes === 1 ? 'Falta 1 turno' : `Faltam ${p.turnos_restantes} turnos`}</small></span><button data-a="tec" data-id="0" data-t="${p.tecnologia_id}">Ver</button></div></div>`).join('') + `<div class="cab"><span class="sub">${l.length - c.length} pesquisadas${c.length ? '' : '. Nenhuma em andamento.'}</span><button data-a="tec">Abrir árvore</button></div>`;
  }
  // 1º clique: o país inteiro (sem clique: a facção em jogo)
  function faccao(fid = jogo.eu) {
    const f = jogo.T.faccao[fid], e = jogo.eco[f.id], minha = fid === jogo.eu, doms = jogo.lista('entidade').filter(x => x.faccao_id === fid).sort((a, b) => (a.tipo === 'núcleo' ? -1 : 0) - (b.tipo === 'núcleo' ? -1 : 0) || a.nome.localeCompare(b.nome)), obras = jogo.lista('obra').filter(o => o.faccao_id === f.id), ex = jogo.lista('exercito').filter(x => x.faccao_id === f.id);
    const lista = doms.map(d => { const c = dominio(jogo.base, jogo.estado, d.id); return `<div class="item"><div class="cab"><span><b>${esc(d.tipo === 'núcleo' ? `Núcleo: ${d.nome}` : d.nome)}</b><small>${d.tipo === 'núcleo' ? `${c.provincias} províncias, ${num(c.populacao)} hab.` : `Vassalo · ${c.provincias} províncias, ${num(c.populacao)} hab. · tributo ${num(c.tributo)}`}</small></span><button data-a="dominio" data-id="${d.id}">Ver</button></div></div>`; }).join('');
    return cab(f.nome, `${f.npc ? 'NPC · ' : ''}${esc(f.rank)}<br>${esc(f.governante)}`, !minha || jogo.nivel === 1, f) + `<p class="sub">${jogo.nivel === 1 ? 'País selecionado. Clique de novo no mapa para ver o domínio; mais uma vez, a província.' : 'Clique numa província: o 1º clique mostra o país, o 2º o domínio (núcleo ou vassalo) e o 3º a província.'}</p>` + (minha ? ordens() : '') + `<h3>${doms.length > 1 ? `Domínios (${doms.length})` : 'Domínio'}</h3>${lista}<h3>Tecnologia</h3>${pesquisa(f.id)}` +
      `<h3>Contas do turno</h3>` + dl([['Impostos', num(e.impostos)], ['Matérias-primas', num(e.materias)], ['Lucro das construções', num(e.construcoes)], ['Tributos dos vassalos', num(e.tributos)], ['Comércio dos vassalos', num(e.comercio_vassalos)], ['Rendimentos', num(e.rendimentos), 1], ['Estabilidade', num(e.estabilidade)], ['Vassalagem', num(e.vassalagem)], ['Exércitos', num(e.exercito)], ['Gastos', num(e.gastos), 1], ['Lucro', sinal(e.lucro), 1]]) +
      `<h3>Tesouro</h3>${grafico(f.id)}<h3>Estado</h3>` + dl([['Províncias, com vassalos', e.provincias], ['População do núcleo', num(e.populacao)], ['População dos vassalos', num(e.populacao_vassalos)], ['Centralização', e.centralizacao.toLocaleString('pt-BR')], ['Taxa base', e.taxa.toLocaleString('pt-BR', { maximumFractionDigits: 1 })], ['Disciplina', num(e.disciplina)], ['Reservas', num(e.reservas)]]) +
      `<h3>Militar</h3>` + dl([["Esprit d'corps", num(e.esprit)], ['Marcha', num(e.marcha)], ['Logística', num(e.logistica)], ['Choque', num(e.choque)], ['Fogo', num(e.fogo)], ['Manobra', num(e.manobra)], ['Coesão', num(e.coesao)], ['Iniciativa', num(e.iniciativa)], ['Cerco', num(e.cerco)], ['Fortificações', num(e.fortificacoes)], ['Levies de infantaria', num(e.levies_inf)], ['Levies de cavalaria', num(e.levies_cav)]]) +
      (ex.length ? `<h3>Exércitos</h3>${ex.map(x => `<div class="item"><div class="cab"><span><b>${esc(x.nome)}</b><small>${num(x.efetivo)} de ${esc(x.tipo)}, em ${esc(jogo.base.prov[x.provincia_id].nome)}</small></span><button data-a="exercito" data-id="${x.id}">Ver</button></div></div>`).join('')}` : '') +
      (obras.length ? `<h3>Obras</h3>${obras.map(o => `<div class="item"><button data-a="ir" data-id="${o.provincia_id}" style="float:right">Ver</button>${({ explorar: 'Exploração', construir: 'Construção nova', melhorar: 'Melhoria' })[o.tipo]} em ${esc(jogo.base.prov[o.provincia_id].nome)}<small>${o.turnos_restantes === 1 ? 'Falta 1 turno' : `Faltam ${o.turnos_restantes} turnos`}</small></div>`).join('')}` : '');
  }
  // 2º clique: o domínio, isto é, o núcleo de uma facção ou um de seus vassalos
  function dominioP(eid) {
    const T = jogo.T, d = T.entidade[eid], f = T.faccao[d.faccao_id], c = dominio(jogo.base, jogo.estado, eid), vas = d.tipo !== 'núcleo';
    const bens = Object.entries(c.bens).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([b, n]) => `${esc(b)} (${n})`).join(', ');
    let h = cab(d.nome, `${f ? `<i style="display:inline-block;width:10px;height:10px;background:${f.cor};border:1px solid #24130f"></i> ` : ''}${vas ? `Vassalo de ${esc(f?.nome ?? '—')}` : `Núcleo de ${esc(f.nome)}`}`, true, vas ? null : f);
    h += `<p class="sub">Domínio selecionado. Clique de novo numa província dele para ver a província.</p>`;
    h += dl([['População', num(c.populacao)], ['Províncias', c.provincias], ['Cidades', c.cidades.length], ['Construções', c.construcoes], ['Principais matérias-primas', bens || '—']]);
    if (!f) return h;
    const fv = vas && FICHA_VAS[d.nome];
    if (fv) h += `<h3>Governo</h3>` + dl([['Governante', esc(fv.governante)], ['Rank', esc(fv.rank)], ['Governo', esc(fv.governo)], ['Aptidões (mil./dip./adm.)', `${fv.apt_mil} / ${fv.apt_dip} / ${fv.apt_adm}`], ['Tesouro (ficha)', num(fv.tesouro)]]) + `<p class="sub">Ficha completa: fichas/vassalos/Ficha - ${esc(d.nome)}.xlsx. O laço com o suserano é o tributo abaixo.</p>`;
    if (vas) h += `<h3>Vassalagem</h3>` + dl([['Nível de vassalagem', c.nivel.toLocaleString('pt-BR', { maximumFractionDigits: 2 })], ['Valor das matérias-primas', num(c.materias)], ['Tributo ao suserano', num(c.tributo)], ['Comércio cedido ao suserano (25%)', num(c.comercio)], ['Custo diplomático para o suserano', num(c.custo_diplomatico)], ['Saldo para o suserano', sinal(c.saldo), 1], ['Subsídio que o vassalo recebe (cheio)', num(c.subsidio)], ['Tributo líquido pago pelo vassalo', num(c.tributo_liquido), 1]]);
    else h += `<h3>Contas do núcleo</h3>` + dl([['Impostos', num(c.impostos)], ['Matérias-primas', num(c.materias)], ['Lucro das construções', num(c.lucro_construcoes)], ['Rendimentos do núcleo', num(c.rendimentos), 1]]);
    if (c.cidades.length) h += `<h3>Cidades</h3>${[...c.cidades].sort((a, b) => jogo.base.rank[b.rank].ordem - jogo.base.rank[a.rank].ordem || b.populacao - a.populacao).slice(0, 12).map(k => `<div class="item"><div class="cab"><span><b>${esc(k.nome)}</b><small>${esc(k.rank)}, ${num(k.populacao)} hab.</small></span><button data-a="ir" data-id="${k.id}">Ver</button></div></div>`).join('')}`;
    return h + `<p><button data-a="pais" data-id="${f.id}">Ver o país: ${esc(f.nome)}</button></p>`;
  }
  // 3º clique: a província
  function provincia(id) {
    const b = jogo.base, T = jogo.T, p = T.provincia[id], q = b.prov[id], e = T.entidade[p.entidade_id], f = T.faccao[e.faccao_id], minha = e.faccao_id === jogo.eu, nucleo = minha && e.tipo === 'núcleo', pm = f ? prim(f.id, 'PRODUCAO_POR_MIL') : b.regra.PRODUCAO_POR_MIL, un = producao(b, p, pm);
    let h = cab(q.nome, `${f ? `<i style="display:inline-block;width:10px;height:10px;background:${f.cor};border:1px solid #24130f"></i> ` : ''}${esc(!f ? `${e.nome}, sem facção` : e.tipo === 'núcleo' ? f.nome : `${e.nome}, vassalo de ${f.nome}`)}${f ? `<br>${f.npc ? 'NPC · ' : ''}${esc(f.rank)} · ${esc(f.governante)}` : ''}`, true, f);
    h += dl([['População', num(p.populacao)], ['Prosperidade', `${p.prosperidade}. ${b.nivelP[p.prosperidade].nome}`], ['Terreno', esc(q.bioma)], ['Cultura', esc(q.cultura)], ['Estrada', esc(q.estrada)], ['Água', [q.costeira && 'costa', q.rio && 'rio'].filter(Boolean).join(' e ') || 'sem acesso']]);
    h += `<h3>${esc(p.bem)}</h3>` + dl([['Exploração', `${p.exploracao}. ${b.nivelE[p.exploracao].nome}`], ['Produção por turno', `${num(un)} un.`], ['Valor', num(un * b.bem[p.bem].preco)]]);
    const ob = jogo.lista('obra').filter(o => o.provincia_id === id), oe = ob.find(o => o.tipo === 'explorar'), dada = pend().some(o => o.tipo === 'explorar' && JSON.parse(o.dados).provincia === id);
    if (minha && p.exploracao < 6) { const n = b.nivelE[p.exploracao + 1], custo = n.custo * b.bem[p.bem].preco / prim(jogo.eu, 'PRECO_REF_EXPLORACAO'); h += oe ? `<p class="sub">Em obra: ${oe.turnos_restantes} turno(s) para o próximo nível.</p>` : dada ? '<p class="sub">Melhoria ordenada para este turno.</p>' : `<button data-a="explorar" data-id="${id}">Subir para ${n.nome}: ${num(custo)}, ${n.turnos} turno(s)</button>`; }
    const c = T.cidade[id];
    if (c) {
      const provs = jogo.lista('provincia').filter(x => x.entidade_id === p.entidade_id), ids = new Set(provs.map(x => x.id)), cons = jogo.lista('construcao').filter(x => ids.has(x.cidade_id)), P = f && { PRODUCAO_POR_MIL: pm, PREMIO_IMPORTACAO: prim(f.id, 'PREMIO_IMPORTACAO') }, m = mercado(b, provs, cons, P), max = b.rank[c.rank].nivel_max;
      h += `<h3>${esc(c.nome === q.nome ? 'Cidade' : c.nome)}</h3><p class="sub">${esc(c.rank)}, ${num(c.populacao)} habitantes${c.fixas ? `. Tem ${esc(c.fixas)}.` : '.'}</p>`;
      for (const k of cons.filter(x => x.cidade_id === id)) {
        const r = b.receita[k.receita_id], s = m.resultado[k.id], obra = ob.some(o => o.tipo === 'melhorar' && JSON.parse(o.dados).construcao === k.id) || pend().some(o => o.tipo === 'melhorar' && JSON.parse(o.dados).construcao === k.id);
        h += `<div class="item"><div class="cab"><span><b>${esc(b.tipo[r.construcao_tipo_id].nome)}</b> <span class="sub">${b.nivelC[k.nivel].nome}</span></span>${sinal(s.lucro)}</div><small>${num(s.producao)} de ${esc(r.produto)}, com ${r.insumos.map(i => esc(i.bem)).join(', ')}${s.eficiencia < .995 ? `. Falta insumo: ${Math.round(s.eficiencia * 100)}%` : ''}</small>${obra ? '<small>Melhoria em andamento</small>' : nucleo && k.nivel < max ? `<div class="acao"><button data-a="melhorar" data-id="${k.id}">Subir para ${b.nivelC[k.nivel + 1].nome}: ${num(b.nivelC[k.nivel + 1].custo)}</button></div>` : ''}</div>`;
      }
      const nova = ob.filter(o => o.tipo === 'construir').length, dadas = pend().filter(o => o.tipo === 'construir' && JSON.parse(o.dados).provincia === id).length, x = ctx(), v = vagas(x, id) - dadas;
      if (nova + dadas) h += `<p class="sub">${nova + dadas} construção(ões) a caminho.</p>`;
      if (v > 0 && nucleo) {
        const op = Object.values(b.receita).filter(r => !cabe(x, id, r)).map(r => [r, mercado(b, provs, [...cons, { id: -1, cidade_id: id, receita_id: r.id, nivel: 1 }], P).lucro - m.lucro]).sort((a, z) => z[1] - a[1]);
        h += `<p>${v === 1 ? '1 vaga livre' : `${v} vagas livres`}. O valor é o efeito no lucro da facção.</p><div class="acao"><select id="rec" aria-label="Construção">${op.map(([r, l]) => `<option value="${r.id}">${esc(b.tipo[r.construcao_tipo_id].nome)}: ${esc(r.nome)} (${l >= 0 ? '+' : '−'}${num(Math.abs(l))})</option>`).join('')}</select><button data-a="construir" data-id="${id}">Construir: ${num(b.nivelC[1].custo)}</button></div>`;
      } else if (v > 0) h += `<p class="sub">${v} vaga(s) livre(s).</p>`;
      if (nucleo) h += `<h3>Recrutar</h3><p class="sub">Reservas: ${num(jogo.eco[jogo.eu].reservas)} homens</p><div class="acao"><select id="tropa" aria-label="Tipo de tropa">${jogo.lista('tropa').filter(t => t.faccao_id === jogo.eu && TERRA.includes(t.tipo)).map(t => `<option value="${esc(t.tipo)}">${esc(t.tipo)} (${num(t.recrutamento)} por soldado)</option>`).join('')}</select><input id="qtd" type="number" min="100" step="100" value="500" aria-label="Soldados"><button data-a="recrutar" data-id="${id}">Recrutar</button></div>`;
    }
    const ex = jogo.lista('exercito').filter(x => x.provincia_id === id); if (ex.length) h += `<h3>Exércitos aqui</h3>${ex.map(x => `<div class="item"><div class="cab"><span>${esc(x.nome)}<small>${num(x.efetivo)} de ${esc(x.tipo)}, ${esc(T.faccao[x.faccao_id].nome)}</small></span><button data-a="exercito" data-id="${x.id}">Ver</button></div></div>`).join('')}`;
    return h + ordens();
  }
  function exercito(id) {
    const x = jogo.T.exercito[id], f = jogo.T.faccao[x.faccao_id], rota = JSON.parse(x.rota), t = jogo.lista('tropa').find(k => k.faccao_id === f.id && k.tipo === x.tipo);
    return cab(x.nome, `${esc(f.nome)}<br>${esc(f.governante)}`, true, f) + dl([['Efetivo', num(x.efetivo)], ['Tropa', esc(x.tipo)], ['Posição', esc(jogo.base.prov[x.provincia_id].nome)], ['Manutenção por turno', num(x.efetivo * t.manutencao)], ['Destino', rota.length ? esc(jogo.base.prov[rota.at(-1)].nome) : 'parado']]) +
      (x.faccao_id === jogo.eu ? (() => { const o = pend().find(o => o.tipo === 'mover' && JSON.parse(o.dados).exercito === id), r = o && jogo.rota(id, JSON.parse(o.dados).destino);
        return (r ? `<p>Marcha ordenada para <b>${esc(jogo.base.prov[JSON.parse(o.dados).destino].nome)}</b>: ${r.turnos === 1 ? '1 turno' : `${r.turnos} turnos`}.</p>` : '') +
          (jogo.mirando ? `<p class="sub">Clique numa província do mapa para marchar até ela. A linha dourada mostra o caminho e os turnos. Esc cancela.</p><button data-a="mirar">Parar de mirar</button>` : `<button class="forte" data-a="mirar">Mover</button>`); })() : '<p class="sub">Exército de outra facção.</p>') + ordens();
  }
  el.addEventListener('click', async ev => {
    const b = ev.target.closest('button[data-a]'); if (!b) return; const id = +b.dataset.id, a = b.dataset.a;
    if (a === 'retrato') return id && jogo.abrirRetrato(id); if (a === 'tec') return jogo.abrirTec(b.dataset.t); if (a === 'fechar') return jogo.selecionar(0); if (a === 'dominio') return jogo.verDominio(id); if (a === 'pais') return jogo.verPais(id); if (a === 'ir') return jogo.selecionar(id, true); if (a === 'exercito') { const p = jogo.base.prov[jogo.T.exercito[id].provincia_id]; jogo.selecionar(p.id, true); return jogo.selecionarExercito(id); }
    if (a === 'mirar') { jogo.mirar(!jogo.mirando); return mostrar(); }
    b.disabled = true;
    if (a === 'cancelar') await jogo.mandar('ordens/cancelar', { id, faccao: jogo.eu });
    if (a === 'explorar') await jogo.ordenar('explorar', { provincia: id }); if (a === 'melhorar') await jogo.ordenar('melhorar', { construcao: id });
    if (a === 'construir') await jogo.ordenar('construir', { provincia: id, receita: +el.querySelector('#rec').value });
    if (a === 'recrutar') await jogo.ordenar('recrutar', { provincia: id, tropa: el.querySelector('#tropa').value, quantidade: Math.round(+el.querySelector('#qtd').value) });
    b.disabled = false;
  });
  let chave = '';
  function mostrar() { const k = `${jogo.eu}/${jogo.nivel}/${jogo.selF}/${jogo.selE}/${jogo.sel}/${jogo.exercito}`, y = k === chave ? el.scrollTop : 0; chave = k; el.innerHTML = jogo.exercito ? exercito(jogo.exercito) : jogo.nivel === 3 && jogo.sel ? provincia(jogo.sel) : jogo.nivel === 2 ? dominioP(jogo.selE) : faccao(jogo.nivel === 1 ? jogo.selF : jogo.eu); el.scrollTop = y; }
  return { mostrar };
}
