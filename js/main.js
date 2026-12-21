// Liga tudo: busca os dados, ouve o servidor, controla câmera e quadros.
import { api, aoVivo, arquivo } from './api.js';
import { LOCAL } from './modo.js';
import { prepararRegras, economia } from '../motor/economia.mjs';
import { caminho, turnosDaRota } from '../motor/caminho.mjs';
import { criarDesenho } from './desenho.js';
import { criarCamera } from './camera.js';
import { criarCamadas } from './camadas.js';
import { MODOS } from './modos.js';
import { criarTecnologia } from './tecnologia.js';
import { criarPainel, esc, num } from './painel.js';
import { criarInterface } from './interface.js';

const $ = id => document.getElementById(id), tela = $('mapa'), cima = $('cima'), textos = $('textos');
const operario = new Worker('js/operario.js' + (LOCAL ? '?local' : '')), buscar = u => { const r = window.cedo?.[u]; if (r) { delete cedo[u]; return r; } return arquivo(u); };          // o index.html já pede os arquivos da abertura antes de os programas carregarem
const pega = async u => { if (u.startsWith('api/') && !window.cedo?.[u]) { const j = await api(u.slice(4)); if (j?.erro) throw new Error(j.erro); return j; } const r = await buscar(u); if (!r.ok) throw new Error('O servidor não respondeu: ' + u); return r.json(); };
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const guarda = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('lsc.' + k)); localStorage.setItem('lsc.' + k, JSON.stringify(v)); } catch { return null; } };

const jogo = {
  modo: MODOS[0], sel: 0, exercito: 0, mirando: false, eu: 1, foco: 0,
  ver: { nomes: true, exercitos: true, grupo: true, caravanas: !calmo, nuvens: !calmo, cid3d: true, est3d: true, arvores: true, tres: true, animar: !calmo, ...guarda('ver') },
  lista(t) { return this._l[t] ??= Object.values(this.T[t] ?? {}); },
  versao: 0, renovar() { this.versao++; this._l = {}; this._eco = null; this.cidades = Object.values(this.T.cidade); this.porRank = this.base ? [...this.cidades].sort((a, b) => this.base.rank[b.rank].ordem - this.base.rank[a.rank].ordem || b.populacao - a.populacao) : []; },
  get eco() { return this._eco ??= economia(this.base, this.estado); },
  camera: criarCamera(),
  async mandar(rota, corpo) {
    try { const j = await api(rota, corpo ?? {}); if (j.erro) avisar(j.erro); return j; }
    catch { avisar('Sem conexão com o servidor. Confira se ele está aberto.'); return { erro: true }; }
  },
  ordenar(tipo, dados) { return this.mandar('ordens', { faccao: this.eu, tipo, dados }); },
  // seleção em três níveis: 1 país, 2 domínio (núcleo ou vassalo), 3 província
  nivel: 0, selF: 0, selE: 0, selP: 0,
  marcar(nivel, prov) {
    const e = prov ? this.T.entidade[this.T.provincia[prov].entidade_id] : null; this.nivel = e ? nivel : 0; this.selP = e ? prov : 0; this.selE = e?.id ?? 0; this.selF = e?.faccao_id ?? 0; this.sel = this.nivel === 3 ? prov : 0;
    desenho?.destacar(this.nivel === 1 ? this.lista('provincia').filter(p => this.T.entidade[p.entidade_id].faccao_id === this.selF).map(p => p.id) : this.nivel === 2 ? this.lista('provincia').filter(p => p.entidade_id === this.selE).map(p => p.id) : []);
  },
  clicarProvincia(id) {
    if (!id) return this.selecionar(0);
    const e = this.T.entidade[this.T.provincia[id].entidade_id], mesmo = this.nivel && e.faccao_id === this.selF;
    let n = !mesmo ? 1 : this.nivel === 1 ? 2 : this.nivel === 2 ? (e.id === this.selE ? 3 : 2) : id === this.selP ? 1 : e.id === this.selE ? 3 : 2;
    if (!e.faccao_id && n === 1) n = 2;
    this.exercito = 0; this.mirar(false); this.marcar(n, id); painel.mostrar();
  },
  verDominio(eid) { const p = this.lista('provincia').find(x => x.entidade_id === eid); if (!p) return; this.exercito = 0; this.mirar(false); this.marcar(2, p.id); const q = this.base.prov[p.id]; voarPara(q.x, q.y, Math.min(this.camera.zoom, 2.4)); painel.mostrar(); },
  verPais(fid) { const f = this.T.faccao[fid]; this.exercito = 0; this.mirar(false); this.marcar(1, f.capital_id); const q = this.base.prov[f.capital_id]; voarPara(q.x, q.y, Math.min(this.camera.zoom, 1.4)); painel.mostrar(); },
  selecionar(id, voar) { this.exercito = 0; this.mirar(false); this.marcar(id ? 3 : 0, id); if (id && voar) { const p = this.base.prov[id], c = this.ver.cid3d && this.T.cidade[id], s = info.sitios[id - 1]; if (c) voarPara(s[0], s[1], Math.max(this.camera.zoom, [20, 18, 16, 16, 15][this.base.rank[c.rank].ordem])); else voarPara(p.x, p.y, Math.max(this.camera.zoom, 3.4)); } painel.mostrar(); },
  selecionarExercito(id) { this.marcar(0); this.exercito = id; this.mirar(this.T.exercito[id]?.faccao_id === this.eu); painel.mostrar(); },
  // rotas para desenhar: as marchas ordenadas neste turno e a prévia sob o mouse
  _rotas: new Map(),
  rota(ex, destino) { const x = this.T.exercito[ex]; if (!x || x.provincia_id === destino) return null; const k = `${this.versao}/${ex}/${x.provincia_id}/${destino}`; if (!this._rotas.has(k)) { if (this._rotas.size > 200) this._rotas.clear(); const c = caminho(this.base, x.provincia_id, destino); this._rotas.set(k, c && { exercito: ex, rota: c.rota, turnos: turnosDaRota(this.base, x.provincia_id, c.rota, this.base.regra.MOVIMENTO_BASE * this.eco[x.faccao_id].marcha / 100) }); } return this._rotas.get(k); },
  rotasPrevistas() {
    const l = this.lista('ordem').filter(o => o.tipo === 'mover' && o.situacao === 'pendente' && o.faccao_id === this.eu).map(o => { const d = JSON.parse(o.dados); return this.rota(d.exercito, d.destino); }).filter(Boolean);
    if (this.mirando && this.exercito && this.foco) { const r = this.rota(this.exercito, this.foco); if (r) l.push({ ...r, previa: true }); } return l;
  },
  mirar(v) { this.mirando = v; tela.classList.toggle('mira', v); }
};
let desenho, camadas, painel, arvore, retratos, ui, info, sujo = true, voo = null, tAviso;
jogo.avisar = t => avisar(t); jogo.voarPara = (x, y, z) => voarPara(x, y, z); jogo.janelaAberta = () => arvore?.aberta || retratos?.aberta || ui?.aberta;
function avisar(t) { const a = $('aviso'); a.textContent = t; a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => a.hidden = true, 4500); }
const C = jogo.camera, limites = () => { C.zoom = Math.max(Math.min(C.l / info.largura, C.a / info.altura) * .8, Math.min(40, C.zoom)); C.cx = Math.max(0, Math.min(info.largura, C.cx)); C.cy = Math.max(0, Math.min(info.altura, C.cy)); };
function voarPara(x, y, z) {                  // no celular o painel cobre a parte de baixo: mira um pouco acima do meio
  [x, y] = C.mira(x, y, z); if (C.l <= 820) y += C.a * .10 / z; if (calmo) { C.cx = x; C.cy = y; C.zoom = z; return; } voo = { t: performance.now(), de: [C.cx, C.cy, C.zoom], ate: [x, y, z] }; }

// ---------- pintura
const pintar = d => desenho.pintar(id => jogo.modo.cor(jogo.T.provincia[id], jogo), performance.now(), d);
const politica = () => { camadas.calcularRotulos(); return desenho.fronteiras(id => jogo.T.entidade[jogo.T.provincia[id].entidade_id].faccao_id ?? 0); };
function legenda() { $('legenda').innerHTML = jogo.modo.legenda(jogo).map(([c, t]) => c === null ? `<li class="grupo">${esc(t)}</li>` : `<li><i style="background:${esc(c)}"></i>${esc(t)}</li>`).join('') + (jogo.modo.nota ? `<p>${esc(jogo.modo.nota)}</p>` : ''); }
function trocarModo(id) { jogo.modo = MODOS.find(m => m.id === id) ?? MODOS[0]; for (const b of $('modos').children) b.setAttribute('aria-pressed', b.dataset.id === jogo.modo.id); pintar(calmo ? 1 : 700); legenda(); guarda('modo', jogo.modo.id); }

// ---------- dados
function topo() {
  const f = jogo.T.faccao[jogo.eu], e = jogo.eco[jogo.eu], pend = jogo.lista('ordem').filter(o => o.situacao === 'pendente' && o.faccao_id === jogo.eu), gasto = pend.reduce((s, o) => s + o.custo, 0);
  const ex = jogo.lista('exercito').filter(x => x.faccao_id === jogo.eu), armas = ex.reduce((s, x) => s + x.efetivo, 0), rep = Math.round((f.reputacao ?? 0) * 100);
  $('turno').textContent = 'Turno ' + jogo.estado.turno; $('cor').style.background = f.cor;
  // cada número é um botão com dica que explica a conta; o clique abre a aba do painel onde ela está
  const bloco = (r, v, dica, aba, k = '', x = '') => `<button class="${x}" data-aba="${aba}" title="${esc(dica)}"><span>${r}</span><b class="${k}">${v}</b></button>`;
  $('cofre').innerHTML = bloco('Tesouro', num(f.tesouro), `Ouro em caixa. ${f.tesouro < 0 ? 'Negativo: corte gastos. ' : ''}Clique para ver as contas.`, 'resumo', f.tesouro < 0 ? 'ruim' : '') +
    bloco('Lucro por turno', (e.lucro >= 0 ? '+' : '−') + num(Math.abs(e.lucro)), `Rendimentos ${num(e.rendimentos)} − gastos ${num(e.gastos)}. Clique para ver cada linha.`, 'resumo', e.lucro >= 0 ? 'bom' : 'ruim') +
    (gasto || pend.length ? bloco('Em ordens', (gasto ? '−' + num(gasto) : '0') + ` <small>(${pend.length})</small>`, `${pend.length} ordem(ns) para este turno, que custam ${num(gasto)} quando o turno passar. Clique para ver e cancelar.`, 'resumo') : '') +
    bloco('Reputação', `${rep}%`, 'Barateia a diplomacia; abaixo de −10% os NPCs recusam propostas. Volta aos poucos para a da ficha.', 'resumo', rep < -10 ? 'ruim' : '', 'extra') +
    bloco('Em armas', num(armas), `${ex.length} exército(s). Reservas para recrutar: ${num(e.reservas)}. Levas por convocar: ${num(e.levas_inf + e.levas_cav)}.`, 'militar', '', 'extra') +
    bloco('População', num(e.populacao), `Núcleo: ${num(e.populacao)}. Vassalos: ${num(e.populacao_vassalos)}.`, 'dominios', '', 'extra');
}
const imp = e => ['sucessao', 'diplomacia', 'batalha', 'cerco', 'alerta', 'recusada'].includes(e.tipo) ? 0 : e.faccao_id === jogo.eu ? 1 : 2, porImportancia = (a, b) => b.turno - a.turno || imp(a) - imp(b);
const CAT = { guerra: ['batalha', 'cerco', 'marcha', 'exercito'], diplomacia: ['diplomacia', 'recusada'], corte: ['sucessao', 'familia', 'idade'] }, FILTROS = [['tudo', 'Tudo'], ['meus', 'Meus'], ['guerra', 'Guerra'], ['diplomacia', 'Diplomacia'], ['corte', 'Corte'], ['economia', 'Economia']];
jogo.filtro = guarda('filtroDiario') ?? 'tudo';
const passa = e => { const k = jogo.filtro, meu = e.faccao_id === jogo.eu || e.dados?.faccoes?.includes(jogo.eu); if (k === 'tudo') return true; if (k === 'meus') return meu; if (k === 'economia') return !Object.values(CAT).flat().includes(e.tipo) && e.tipo !== 'alerta'; return CAT[k].includes(e.tipo); };
function diario() {
  // em cada turno, primeiro a diplomacia e os alertas, depois o que é da facção em jogo, depois o resto
  const outra = e => e.dados?.faccoes?.find(f => f !== jogo.eu) ?? 0;
  const barra = `<div class="filtros" role="toolbar" aria-label="Filtrar acontecimentos">${FILTROS.map(([k, n]) => `<button data-filtro="${k}" aria-pressed="${jogo.filtro === k}">${n}</button>`).join('')}<button data-ampliar aria-pressed="${$('diario').classList.contains('grande')}" title="Ampliar ou reduzir o diário">⤢</button></div>`, evs = jogo.eventos.filter(passa);
  let t = 0; $('diario').innerHTML = barra + (evs.length ? [...evs].sort(porImportancia).slice(0, 150).map(e => { const cab = e.turno !== t ? `<h4>Turno ${t = e.turno}</h4>` : ''; return `${cab}<button class="${e.faccao_id === jogo.eu || e.dados?.faccoes?.includes(jogo.eu) ? 'meu ' : ''}${e.tipo === 'alerta' || e.tipo === 'recusada' ? 'alerta' : ''}" data-p="${+(e.dados?.provincia ?? 0)}" ${e.tipo === 'diplomacia' && !e.dados?.provincia ? `data-f="${+outra(e)}"` : ''} ${e.tipo === 'tecnologia' ? `data-t="${esc(e.dados.tecnologia)}"` : ''} ${e.dados?.personagem ? `data-r="${+e.dados.personagem}"` : ''}>${esc(e.texto)}</button>`; }).join('') : `<p class="sub">${jogo.eventos.length ? 'Nada deste tipo nos últimos turnos.' : 'Nada aconteceu ainda. Dê suas ordens e passe o turno.'}</p>`);
}
async function recarregar() { const e = await pega('api/estado'); jogo.estado = e; jogo.T = e.tabelas; jogo.eventos = e.eventos; jogo.historico = e.historico; jogo.renovar(); if (camadas) { politica(); pintar(700); tudo(); } }
function tudo() { if (jogo.exercito && !jogo.T.exercito[jogo.exercito]) jogo.exercito = 0; topo(); diario(); legenda(); relacoes(); painel.mostrar(); arvore.mostrar(); ui?.mostrar(); }
// todas as relações ativas e propostas, agrupadas por tipo; o nome leva ao país
function relacoes() {
  const T = jogo.T, l = jogo.lista('relacao'), n = id => `<button class="link" data-f="${id}">${esc(T.faccao[id]?.nome ?? '?')}</button>`, grupo = (t, ls) => ls.length ? `<h4>${t} (${ls.length})</h4><ul>${ls.join('')}</ul>` : '';
  const ativas = t => l.filter(r => r.situacao === 'ativa' && r.tipo === t), par = r => `<li>${n(r.a)} e ${n(r.b)}</li>`;
  $('relacoes').innerHTML = !l.length ? '<p>Nenhuma relação entre facções ainda. Clique num país e use a seção Diplomacia do painel.</p>' :
    grupo('Guerras', ativas('guerra').map(r => `<li>${n(r.a)} contra ${n(r.b)}</li>`)) + grupo('Vassalagens', ativas('vassalagem').map(r => `<li>${n(r.a)}, vassalo de ${n(r.b)}</li>`)) + grupo('Alianças', ativas('alianca').map(par)) +
    grupo('Alianças defensivas', ativas('defensiva').map(par)) + grupo('Rivalidades', ativas('rival').map(r => `<li>${n(r.a)} declarou ${n(r.b)} rival</li>`)) + grupo('Acordos comerciais', ativas('comercio').map(par)) +
    grupo('Propostas esperando resposta', l.filter(r => r.situacao === 'proposta').map(r => `<li>${n(r.proposta_por)} → ${n(r.proposta_por === r.a ? r.b : r.a)}: ${{ alianca: 'aliança', defensiva: 'aliança defensiva', comercio: 'acordo comercial', paz: 'paz', vassalagem: r.proposta_por === r.a ? 'oferece vassalagem' : 'exige vassalagem' }[r.tipo]}</li>`));
}
// Cada mensagem traz só o que mudou. Se faltar alguma, busca tudo de novo.
async function chegou(m) {
  mexer();
  if (m.ola) { if (m.revisao !== jogo.estado.revisao) await recarregar(); return; }
  if (m.revisao <= jogo.estado.revisao) return;
  if (m.regra) jogo.base.regra[m.regra.chave] = m.regra.valor;
  if (m.voltou || m.revisao !== jogo.estado.revisao + 1) { await recarregar(); return retratos?.chegou({ voltou: true }); }
  const agora = performance.now(); jogo.estado.revisao = m.revisao; jogo.estado.turno = m.turno; let dono = !!m.delta.entidade;
  for (const t in m.delta) { for (const l of m.delta[t].mudou) { const a = jogo.T[t][l.id]; if (t === 'provincia' && a && (a.exploracao !== l.exploracao || a.prosperidade !== l.prosperidade || a.entidade_id !== l.entidade_id)) { desenho.acender(l.id, agora); dono ||= a.entidade_id !== l.entidade_id; } jogo.T[t][l.id] = l; } for (const i of m.delta[t].saiu) delete jogo.T[t][i]; }
  jogo.renovar(); jogo.eventos = [...[...m.eventos].reverse(), ...jogo.eventos].sort(porImportancia).slice(0, 300); jogo.historico.push(...m.historico);
  for (const e of m.eventos) { if (e.tipo === 'marcha' && !calmo) camadas.marchar(e.dados.exercito, e.dados.passos, agora); else if (e.dados?.provincia) desenho.acender(e.dados.provincia, agora); }
  if (dono) politica(); if (m.delta.provincia || dono || m.delta.cidade || (m.delta.relacao && ['diplomacia', 'guerra'].includes(jogo.modo.id))) pintar(900); tudo(); retratos?.chegou(m);
}

// ---------- controles
function controles() {
  const dedos = new Map(); let andou = 0, pinca = 0, ancora = null;             // ancora = ponto do chão que o dedo segurou
  const pos = e => [e.clientX, e.clientY];
  const zoomEm = (x, y, k) => { voo = null; const [mx, my] = C.mundo(x, y), h = C.altura(mx, my); C.zoom *= k; limites(); C.gruda(mx, my, h, x, y); limites(); };
  tela.addEventListener('pointerdown', e => { tela.setPointerCapture(e.pointerId); dedos.set(e.pointerId, pos(e)); if (dedos.size === 1) andou = 0; ancora = null; voo = null; });
  tela.addEventListener('pointermove', e => {
    const a = dedos.get(e.pointerId); if (!a) return foco(e); const b = pos(e); dedos.set(e.pointerId, b);
    if (dedos.size === 2) { const [p, q] = [...dedos.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinca) zoomEm((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, d / pinca); pinca = d; andou = 99; return; }
    andou += Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]); if (andou > 4) { tela.classList.add('arrasta'); $('dica').hidden = true; if (!ancora) { const p = C.mundo(...a); ancora = [...p, C.altura(...p)]; } C.gruda(...ancora, ...b); limites(); }
  });
  const solta = e => { const tinha = dedos.delete(e.pointerId); pinca = 0; ancora = null; tela.classList.remove('arrasta'); if (tinha && e.type === 'pointerup' && andou <= 4) clicar(...pos(e)); };
  tela.addEventListener('pointerup', solta); tela.addEventListener('pointercancel', solta);
  tela.addEventListener('pointerleave', () => { jogo.foco = 0; $('dica').hidden = true; });
  tela.addEventListener('wheel', e => { e.preventDefault(); zoomEm(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016))); }, { passive: false });
  function foco(e) {
    const id = desenho.idEm(...C.mundo(...pos(e))), d = $('dica'); jogo.foco = id; if (!id || e.pointerType === 'touch') { d.hidden = true; return; }
    const p = jogo.T.provincia[id]; d.innerHTML = `<b>${esc(jogo.base.prov[id].nome)}</b>${esc(jogo.modo.valor(p, jogo))}`; d.hidden = false; d.style.left = Math.min(e.clientX + 16, innerWidth - d.offsetWidth - 8) + 'px'; d.style.top = Math.min(e.clientY + 18, innerHeight - d.offsetHeight - 8) + 'px';
  }
  async function clicar(x, y) {
    const id = desenho.idEm(...C.mundo(x, y));
    const e = jogo.ver.exercitos && camadas.exercitoEm(x, y);
    if (jogo.mirando && jogo.exercito && e !== jogo.exercito) {
      if (e && (!id || jogo.T.exercito[e].faccao_id === jogo.eu)) return jogo.selecionarExercito(e); if (!id) return jogo.selecionar(0);
      const ex = jogo.exercito, r = jogo.rota(ex, id); if (!r) return avisar(jogo.T.exercito[ex].provincia_id === id ? 'O exército já está aí.' : 'Não há caminho por terra até lá.');
      const ant = jogo.lista('ordem').find(o => o.tipo === 'mover' && o.situacao === 'pendente' && JSON.parse(o.dados).exercito === ex); if (ant) await jogo.mandar('ordens/cancelar', { id: ant.id, faccao: jogo.eu });
      const o = await jogo.ordenar('mover', { exercito: ex, destino: id }); if (o.ok) avisar(`${jogo.T.exercito[ex].nome} marcha para ${jogo.base.prov[id].nome}: ${r.turnos === 1 ? '1 turno' : `${r.turnos} turnos`}. Sai quando o turno passar.`); return;
    }
    if (e) jogo.selecionarExercito(e); else jogo.clicarProvincia(id);
  }
  addEventListener('keydown', e => {
    if (arvore.aberta || retratos?.aberta || ui?.aberta || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return; const d = 90 / C.zoom, k = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
    if (k) { voo = null; C.cx += k[0]; C.cy += k[1]; limites(); e.preventDefault(); } else if (e.key === '+' || e.key === '=') zoomEm(C.l / 2, C.a / 2, 1.25); else if (e.key === '-') zoomEm(C.l / 2, C.a / 2, .8); else if (e.key === 'Escape') { if (jogo.mirando) jogo.mirar(false); else jogo.selecionar(0); } else if (/^[0-9]$/.test(e.key) && MODOS[(+e.key + 9) % 10]) trocarModo(MODOS[(+e.key + 9) % 10].id);
  });
  $('modos').innerHTML = MODOS.map((m, i) => `<button data-id="${m.id}" title="${i < 10 ? `Tecla ${(i + 1) % 10}` : ''}">${m.nome}${i < 10 ? `<kbd>${(i + 1) % 10}</kbd>` : ''}</button>`).join(''); $('modos').onclick = e => e.target.dataset.id && trocarModo(e.target.dataset.id);
  const NV = { nomes: 'Nomes', exercitos: 'Exércitos', grupo: 'Exércitos em grupo', caravanas: 'Caravanas', nuvens: 'Nuvens', cid3d: 'Cidades em 3D', est3d: 'Estradas em 3D', arvores: 'Árvores', tres: 'Visão em 3D', animar: 'Água e animações' };
  $('camadas').innerHTML = Object.entries(NV).map(([k, v]) => `<label><input type="checkbox" data-k="${k}" ${jogo.ver[k] ? 'checked' : ''}> ${v}</label>`).join('') + '<a href="unidades.html" target="_blank">Ver todas as unidades em 3D</a><br><a href="batalha.html" target="_blank">Testar batalha campal</a>'; $('camadas').onchange = e => { jogo.ver[e.target.dataset.k] = e.target.checked; C.tres = jogo.ver.tres; guarda('ver', jogo.ver); };
  const caixas = [...document.querySelectorAll('#lado details')], estreito = matchMedia('(max-width: 820px)'), fecha = menos => { if (estreito.matches) for (const d of caixas) if (d !== menos) d.open = false; };       // na tela estreita a legenda e as camadas viram menus: um aberto por vez
  fecha(); estreito.onchange = () => { if (estreito.matches) fecha(); else caixas[0].open = true; }; for (const d of caixas) d.addEventListener('toggle', () => d.open && fecha(d)); tela.addEventListener('pointerdown', () => fecha());
  const opcoes = npc => jogo.lista('faccao').filter(f => !!f.npc === npc).sort((a, b) => npc ? a.nome.localeCompare(b.nome, 'pt-BR') : a.id - b.id).map(f => `<option value="${f.id}">${esc(f.nome)}</option>`).join(''), dosNpcs = opcoes(true);
  $('faccao').innerHTML = `<optgroup label="Jogadores">${opcoes(false)}</optgroup>` + (dosNpcs && `<optgroup label="NPCs">${dosNpcs}</optgroup>`); $('faccao').value = jogo.eu;
  $('faccao').onchange = e => { jogo.eu = +e.target.value; guarda('eu', jogo.eu); const p = jogo.base.prov[jogo.T.faccao[jogo.eu].capital_id]; jogo.selecionar(0); if (['diplomacia', 'guerra'].includes(jogo.modo.id)) { pintar(500); legenda(); } voarPara(p.x, p.y, Math.max(C.zoom, 1.8)); topo(); diario(); ui.mostrar(); };
  const porNome = new Map(Object.values(jogo.base.prov).map(p => [p.nome.toLowerCase(), p.id])); $('nomes').innerHTML = [...Object.values(jogo.base.prov)].map(p => `<option value="${esc(p.nome)}">`).join('');
  $('busca').onchange = e => { const q = e.target.value.trim().toLowerCase(); if (!q) return; const id = porNome.get(q) ?? [...porNome].find(([k]) => k.startsWith(q))?.[1]; if (id) { jogo.selecionar(id, true); e.target.value = ''; e.target.blur(); } else avisar('Nenhuma província com esse nome.'); };
  $('relacoes').onclick = e => { const f = +e.target.dataset.f; if (f) jogo.verPais(f); };
  $('cofre').onclick = e => { const b = e.target.closest('button[data-aba]'); if (b) jogo.abrirAba(b.dataset.aba, jogo.eu); };
  $('diario').onclick = e => { const fb = e.target.closest('[data-filtro]'); if (fb) { jogo.filtro = fb.dataset.filtro; guarda('filtroDiario', jogo.filtro); return diario(); } if (e.target.closest('[data-ampliar]')) { $('diario').classList.toggle('grande'); return diario(); }
    const { p: q, t, r, f } = e.target.closest('button')?.dataset ?? {}, p = +q; if (+f) jogo.verPais(+f); else if (r) jogo.abrirRetrato(+r); else if (t) jogo.abrirTec(t); else if (p) jogo.selecionar(p, true); };
  let ocupado = false, auto = null; const passar = async () => { if (ocupado) return {}; ocupado = true; $('passar').disabled = true; const r = await jogo.mandar('turno', { simular: $('simular').checked, eu: jogo.eu }); ocupado = false; $('passar').disabled = false; return r; };
  $('passar').onclick = passar; $('voltar').onclick = async () => { const r = await jogo.mandar('turno/voltar', {}); if (r.ok) avisar('De volta ao turno ' + r.turno + '.'); };
  const parar = () => { clearInterval(auto); auto = null; $('auto').setAttribute('aria-pressed', false); };
  $('auto').onclick = () => { if (auto) return parar(); $('auto').setAttribute('aria-pressed', true); const f = async () => { if ((await passar()).erro) parar(); }; f(); auto = setInterval(f, 3000); };
}
let quali = 1, usada = 1;                        // quali = resolução do fundo em movimento; usada = a deste instante
new ResizeObserver(() => document.body?.style.setProperty('--topo', ($('topo')?.offsetHeight ?? 0) + 'px')).observe($('topo'));
function medir() { C.dpr = Math.min(devicePixelRatio || 1, 2); C.l = innerWidth; C.a = innerHeight; for (const [c, q] of [[tela, usada], [cima, 1], [textos, 1]]) { const w = Math.round(C.l * C.dpr * q), h = Math.round(C.a * C.dpr * q); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }          // mudar o tamanho apaga a tela: só mexe na que mudou
  if (info) limites(); }

// Mexendo no mapa, todos os quadros; parado, a água anda a 30 por segundo (ou quase nada, sem animações). Poupa a placa de vídeo
let antes = 0, tempo = 0, mexeu = 0, aberto = 1e12, medidas = [], onde = '', andou = -1e9; const mexer = () => { mexeu = performance.now(); };
for (const e of ['pointermove', 'pointerdown', 'pointerup', 'wheel', 'keydown', 'resize', 'change', 'click']) addEventListener(e, mexer, { passive: true, capture: true });
function quadro(t) {
  requestAnimationFrame(quadro); const vivo = voo || t - mexeu < 900 || camadas.marchando || desenho.ocupado; if (!vivo && t - antes < (jogo.ver.animar ? 30 : 400)) return;
  const real = (t - antes) / 1000, dt = Math.min(.1, real); antes = t; if (jogo.ver.animar) tempo += dt;
  if (voo) { const k = Math.min(1, (t - voo.t) / 750), e = k * k * (3 - 2 * k); C.cx = voo.de[0] + (voo.ate[0] - voo.de[0]) * e; C.cy = voo.de[1] + (voo.ate[1] - voo.de[1]) * e; C.zoom = voo.de[2] * (voo.ate[2] / voo.de[2]) ** e; limites(); if (k >= 1) voo = null; }
  const camera = C.cx + ',' + C.cy + ',' + C.zoom; if (camera !== onde) { onde = camera; andou = t; } const movendo = t - andou < 380;
  // placa lenta: em movimento, baixa a resolução só do fundo até ficar fluido; parou, volta a ficar nítido. A abertura e a montagem do 3D não contam
  if (!movendo || desenho.ocupado || t - aberto < 1500 || real > .2) medidas = []; else if (medidas.push(real) === 30) { medidas.sort((a, b) => a - b); if (medidas[15] > .0215 && quali > .6) quali = Math.max(.6, quali * .85); medidas = []; }
  if (usada !== (movendo ? quali : 1)) { usada = movendo ? quali : 1; medir(); }
  desenho.quadro({ t, tempo, arvores: jogo.ver.arvores, cidades: jogo.ver.cid3d, estradas: jogo.ver.est3d, carrocas: camadas.carrocas, tropas: camadas.tropas, sel: jogo.sel, foco: jogo.foco, nuvens: jogo.ver.nuvens ? Math.max(0, Math.min(1, (2.6 - C.zoom) / 1.2)) : 0, fronteira: jogo.modo.fronteira ?? .55 });
  camadas.quadro(t, jogo.ver.animar ? dt : 0);
}
try {
  let regras; [info, regras] = await Promise.all([pega('mapa/mapa.json'), pega('api/regras')]); jogo.base = prepararRegras(regras); await recarregar();
  jogo.porArea = Object.values(jogo.base.prov).sort((a, b) => b.raio - a.raio); const eu = guarda('eu'); if (jogo.T.faccao[eu]) jogo.eu = eu;
  C.tres = jogo.ver.tres; medir(); addEventListener('resize', medir); // enquadra a terra no espaço livre entre os painéis
  const largo = C.l > 820, esq = largo ? 216 : 0, dir = largo ? 350 : 0, alt = largo ? C.a - 80 : C.a * .5; C.zoom = Math.min((C.l - esq - dir) / 1830, alt / 1500); C.cx = 1000 + (dir - esq) / 2 / C.zoom; C.cy = 860 - (largo ? 38 : -C.a * .06) / C.zoom; limites();
  desenho = await criarDesenho(tela, info, p => $('carga-barra').value = p, jogo, buscar, operario); camadas = jogo.camadas = criarCamadas(cima, textos, info, jogo); painel = criarPainel($('painel'), jogo); ui = criarInterface(jogo, { trocarModo, MODOS }); $('abrir-comparar').onclick = () => ui.abrirLedger(); $('abrir-atalhos').onclick = () => ui.ajuda(); arvore = criarTecnologia($('tecnologia'), jogo); jogo.abrirTec = id => arvore.abrir(id); $('abrir-tec').onclick = () => arvore.abrir();
  jogo.desenho = desenho; jogo.qualidade = () => quali; window.jogo = jogo; const divisas = politica(); controles(); trocarModo(guarda('modo') ?? 'politico'); tudo(); await Promise.race([divisas, new Promise(r => setTimeout(r, 800))]);
  requestAnimationFrame(quadro); $('carga').classList.add('sai'); aberto = performance.now(); performance.mark('mapa aberto');
  // os retratos entram depois do mapa, para não atrasar a abertura
  const trazer = import('./retratos.js').then(async m => { retratos = jogo.retratos = m.criarRetratos($('retratos'), jogo); await retratos.pronto; painel.mostrar(); }); trazer.catch(console.error); jogo.abrirRetrato = id => trazer.then(() => retratos.abrir(id)); $('abrir-retratos').onclick = () => jogo.abrirRetrato();
  setTimeout(() => desenho.inteiro().catch(console.error), 500);           // as camadas cheias vêm depois, sem travar; o 3D, só no primeiro zoom
  let fila = Promise.resolve(); aoVivo(m => { fila = fila.then(() => chegou(m)).catch(x => { console.error(x); return recarregar(); }); });
} catch (e) { console.error(e); $('carga-texto').textContent = e.message; $('carga-barra').hidden = true; }
