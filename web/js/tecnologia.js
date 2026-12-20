// Tela da árvore de tecnologia: abas por ramo, cartões ligados por linhas e detalhes com a ordem de pesquisa.
import { economia } from '../motor/economia.mjs';
import { bonusDa, custoPesquisa, estadoDa, pesquisasDe, turnosPesquisa } from '../motor/tecnologia.mjs';
import { esc, num } from './painel.js';
const CL = 214, CA = 78, VX = 46, VY = 12, CLASSE = { 'concluída': 'feita', 'em curso': 'curso', 'ordenada': 'curso', 'disponível': 'livre', 'bloqueada': 'presa' };
const plural = n => n === 1 ? '1 turno' : `${n} turnos`;

export function criarTecnologia(el, jogo) {
  const tec = jogo.base.tec, ramos = [...new Set(Object.values(tec).map(t => t.ramo))]; let ramo = ramos[0], sel = null, aberta = false, volta = null;
  // posição: coluna = profundidade; linha = média dos filhos
  const pos = {}, tam = {}; for (const r of ramos) {
    const ts = Object.values(tec).filter(t => t.ramo === r); let lin = 0, col = 0;
    const poe = t => { const fs = ts.filter(x => x.requer === t.id); const y = fs.length ? fs.map(poe).reduce((a, b, i, l) => a + b / l.length, 0) : lin++; pos[t.id] = [(t.profundidade - 1) * (CL + VX) + 14, y * (CA + VY) + 14]; col = Math.max(col, t.profundidade); return y; };
    ts.filter(t => !t.requer).forEach(poe); tam[r] = [col * (CL + VX) - VX + 28, lin * (CA + VY) + 16];
  }
  const ordenadas = () => Object.fromEntries(jogo.lista('ordem').filter(o => o.faccao_id === jogo.eu && o.situacao === 'pendente' && o.tipo === 'pesquisar').map(o => [JSON.parse(o.dados).tecnologia, o]));
  function ver() {
    const P = pesquisasDe(jogo.T, jogo.eu), O = ordenadas(), est = id => O[id] ? 'ordenada' : estadoDa(jogo.base, jogo.T, jogo.eu, id, P); return { P, O, est };
  }
  function detalhe({ P, O, est }) {
    if (!sel) return '<p class="sub">Escolha uma tecnologia para ver os efeitos, o custo e o prazo.</p>';
    const t = tec[sel], e = est(sel), ini = P[sel]?.origem === 'ficha', custo = custoPesquisa(jogo.base, jogo.T, jogo.eu, sel), tempo = turnosPesquisa(jogo.base, sel), B = bonusDa(jogo.base, jogo.eu, sel);
    let h = `<h2>${esc(t.nome)}</h2><p class="sub">${esc(t.ramo)}${t.rotulo && t.rotulo !== t.ramo ? ` · ${esc(t.rotulo)}` : ''}</p><ul class="efeitos">${t.efeitos.map(x => `<li>${esc(x.texto)}${x.tipo === 'bonus' ? '' : '<small>Ainda sem efeito no jogo</small>'}</li>`).join('')}</ul>`;
    if (ini) return h + '<p>Sua facção começa com ela. O bônus já está nos números da ficha.</p>';
    if (e === 'concluída') return h + '<p class="bom">Pesquisada. Os bônus já valem.</p>';
    if (e === 'em curso') return h + `<p>Em pesquisa. Tempo restante: ${plural(P[sel].turnos_restantes)}.</p>`;
    if (B.length) {
      const sim = { ...jogo.estado, tabelas: { ...jogo.T, modificador: { ...jogo.T.modificador, ...Object.fromEntries(B.map((m, i) => ['n' + i, m])) } } }, d = economia(jogo.base, sim)[jogo.eu].lucro - jogo.eco[jogo.eu].lucro;
      if (Math.abs(d) >= 1) h += `<dl><dt>Efeito no lucro por turno</dt><dd class="${d > 0 ? 'bom' : 'ruim'}">${d > 0 ? '+' : '−'}${num(Math.abs(d))}</dd></dl>`;
    }
    h += `<dl><dt>Custo</dt><dd>${num(custo)}</dd><dt>Prazo</dt><dd>${plural(tempo)}</dd></dl>`;
    if (e === 'ordenada') return h + `<p>Ordem dada. Começa quando o turno passar.</p><button data-cancelar="${O[sel].id}">Cancelar ordem</button>`;
    if (e === 'bloqueada') { const falta = []; for (let r = t.requer; r && P[r]?.situacao !== 'concluída'; r = tec[r].requer) falta.unshift(r); return h + `<h3>Falta pesquisar antes</h3>${falta.map(r => `<button class="linha" data-tec="${r}">${esc(tec[r].nome)}</button>`).join('')}`; }
    const usadas = Object.values(P).filter(x => x.situacao === 'em curso').length + Object.keys(O).length, cheio = usadas >= jogo.base.regra.PESQUISA_VAGAS;
    return h + (cheio ? '<p class="sub">As vagas de pesquisa estão ocupadas.</p>' : '') + `<button class="forte" data-pesquisar="${sel}" ${cheio ? 'disabled' : ''}>Pesquisar</button>`;
  }
  function mostrar() {
    if (!aberta) return; const v = ver(), q = el.querySelector('.quadro'), rol = q ? [q.scrollLeft, q.scrollTop] : [0, 0], ids = Object.values(tec).filter(t => t.ramo === ramo).map(t => t.id), [L, A] = tam[ramo], foco = document.activeElement?.dataset?.tec;
    const curso = [...Object.values(v.P).filter(p => p.situacao === 'em curso').map(p => [p.tecnologia_id, `restam: ${plural(p.turnos_restantes)}`]), ...Object.keys(v.O).map(id => [id, 'começa no próximo turno'])];
    el.innerHTML = `<div class="cabt"><div><h1 id="tit-tec">Tecnologia</h1><span class="sub">${esc(jogo.T.faccao[jogo.eu].nome)}</span></div><div class="andam">${curso.map(([id, s]) => `<button data-tec="${id}"><b>${esc(tec[id].nome)}</b> ${s}</button>`).join('') || '<span class="sub">Nenhuma pesquisa em andamento</span>'}<span class="sub">${curso.length} de ${jogo.base.regra.PESQUISA_VAGAS} vagas em uso</span></div><button data-fechar>Fechar</button></div>
      <div class="abas" role="tablist">${ramos.map(r => { const ts = Object.values(tec).filter(t => t.ramo === r); return `<button role="tab" aria-selected="${r === ramo}" data-ramo="${esc(r)}">${esc(r)} <span>${ts.filter(t => v.P[t.id]?.situacao === 'concluída').length}/${ts.length}</span></button>`; }).join('')}</div>
      <div class="corpo"><div class="quadro"><div class="folha" style="width:${L}px;height:${A}px"><svg width="${L}" height="${A}" aria-hidden="true">${ids.filter(id => tec[id].requer).map(id => { const [x, y] = pos[id], [a, b] = pos[tec[id].requer], m = x - VX / 2; return `<path class="${v.P[tec[id].requer]?.situacao === 'concluída' ? 'on' : ''}" d="M${a + CL},${b + CA / 2}C${m},${b + CA / 2} ${m},${y + CA / 2} ${x},${y + CA / 2}"/>`; }).join('')}</svg>
      ${ids.map(id => { const t = tec[id], e = v.est(id); return `<button class="no ${CLASSE[e]}" aria-pressed="${id === sel}" data-tec="${id}" style="left:${pos[id][0]}px;top:${pos[id][1]}px"><b>${esc(t.nome)}</b><small>${esc(t.efeitos.map(x => x.texto).join(', '))}</small><span class="lido">${e}</span></button>`; }).join('')}</div></div><aside>${detalhe(v)}</aside></div>
      <div class="chave"><span class="feita"></span>Pesquisada<span class="curso"></span>Em andamento<span class="livre"></span>Disponível<span class="presa"></span>Bloqueada</div>`;
    const n = el.querySelector('.quadro'); [n.scrollLeft, n.scrollTop] = rol; if (foco) el.querySelector(`.no[data-tec="${foco}"]`)?.focus({ preventScroll: true });
  }
  // abre cada ramo na altura da tecnologia inicial
  const inicio = () => { const q = el.querySelector('.quadro'), r = Object.values(tec).find(t => t.ramo === ramo && !t.requer); q.scrollLeft = 0; q.scrollTop = pos[r.id][1] + CA / 2 - q.clientHeight / 2; };
  const escolher = id => { sel = id; ramo = tec[id].ramo; mostrar(); const b = el.querySelector(`.no[data-tec="${id}"]`); b?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  const fechar = () => { aberta = false; el.hidden = true; volta?.focus(); };
  el.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('fechar' in d) return fechar(); if (d.ramo) { ramo = d.ramo; sel = null; mostrar(); inicio(); return; } if (d.tec) return escolher(d.tec);
    b.disabled = true; const r = d.pesquisar ? await jogo.ordenar('pesquisar', { tecnologia: d.pesquisar }) : await jogo.mandar('ordens/cancelar', { id: +d.cancelar, faccao: jogo.eu }); if (r.erro) mostrar();
  });
  addEventListener('keydown', e => { if (aberta && e.key === 'Escape') { e.stopImmediatePropagation(); fechar(); } }, true);
  return { mostrar, abrir(id) { volta = document.activeElement; aberta = true; el.hidden = false; if (id) escolher(id); else { mostrar(); inicio(); } el.querySelector('[data-fechar]').focus(); }, get aberta() { return aberta; } };
}
