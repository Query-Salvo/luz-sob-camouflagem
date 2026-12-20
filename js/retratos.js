// Retratos: galeria dos personagens e editor de aparência. O desenho e as regras vêm de /motor/retrato; aqui fica só a tela.
import { api } from './api.js';
import { ABAS, aleatorizar, CAMPO, CAMPOS, completar, faixaEtaria, idadeVisual, opcoes, quantosModelos, REGRAS } from '../motor/retrato/dna.mjs';
import { verComIdade } from '../motor/retrato/idade.mjs';
import { retrato3d, RetratoTridimensional } from './retrato3d.js';
import { ESTADOS, molduraDoPosto } from '../motor/retrato/cenas.mjs';
import { chavePintura, pedidoPintura, RetratoPintado } from '../motor/retrato/renderizador.mjs';
import ESTILO from '../motor/retrato/estilo.json' with { type: 'json' };
import { esc } from './painel.js';

// que pedaço do retrato a miniatura mostra; campo com cor no catálogo vira amostra de cor
const VISTA = { species: 'busto', sex: 'cabeca', form: 'cabeca', body_build: 'busto', weight_tier: 'busto', hair_style: 'cabeca', hair_length: 'busto', baldness: 'cabeca', headgear: 'cabeca', headgear_model: 'cabeca', clothing_style: 'peito', clothing_model: 'peito', armor: 'peito', accessory: 'busto', background: 'busto' };
const SEM_CHAPEU = new Set(['hair_style', 'hair_length', 'baldness', 'ears', 'face_shape']);
const FICHA = [['nome', 'Nome'], ['apelido', 'Apelido'], ['dinastia', 'Dinastia'], ['idade', 'Idade'], ['cultura', 'Cultura'], ['cargo', 'Cargo'], ['descricao_fisica', 'Descrição física', 1], ['descricao_foto', 'Descrição da foto', 1], ['historia', 'História', 1]];
const FONTE = { documento: 'Aparência baseada na ficha', parcial: 'A ficha não descreve a aparência', proposta: 'Aparência proposta' };
const CADEADO = fechado => `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="${fechado ? 'M4.5 7V5a3.5 3.5 0 0 1 7 0v2' : 'M4.5 7V4.5a3.5 3.5 0 0 1 6.6-1.6'}" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor"/></svg>`;
const AVISO = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 1.5L15 14H1z" fill="#d99a1f" stroke="#7a5408"/><path d="M8 6v4M8 11.5v1.2" stroke="#3a2704" stroke-width="1.6"/></svg>';
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function criarRetratos(el, jogo) {
  const T = () => jogo.T.personagem, ap = p => JSON.parse(p.aparencia), ficha = p => JSON.parse(p.ficha);
  let pinturas = {}, pintor = false, ia = false, aberta = false, volta = null, ed = null, filtro = '', vigia = null;
  const $ = s => el.querySelector(s);
  const pintado = new RetratoPintado({ existe: async c => ESTILO.mostrar_pintura && pinturas[c], reserva: new RetratoTridimensional() });
  const moldura = p => { const f = jogo.T.faccao[p.faccao_id]; return p.papel === 'governante' && f ? molduraDoPosto(f.rank, f.governo) : /l[ií]der|chefe|tribo/i.test(ficha(p).cargo ?? '') ? 'cla' : 'comum'; };
  const daFaccao = id => Object.values(T()).find(p => p.faccao_id === id && p.papel === 'governante');
  // retrato pronto para pôr na página: pintura guardada ou, quase sempre, o 3D
  function html(p, op = {}) {
    const a = ap(p), url = ESTILO.mostrar_pintura && pinturas[chavePintura(a, p.id)];
    return url ? `<img src="${esc(url)}" alt="Retrato de ${esc(p.nome)}">` : retrato3d({ ap: a, moldura: moldura(p), estado: p.estado, rotulo: `Retrato de ${p.nome}`, prio: 3, leve: true, ...op });
  }
  const idadeTexto = a => a.age === 1 ? '1 ano' : `${a.age} anos`;

  // ---------- galeria
  function galeria() {
    const l = Object.values(T()), f = p => jogo.T.faccao[p.faccao_id], grupos = [['Jogadores', l.filter(p => f(p) && !f(p).npc)], ['Sem facção no mapa', l.filter(p => !f(p))], ['NPCs', l.filter(p => f(p)?.npc)]];
    const cartao = p => `<button class="cartao" data-abrir="${p.id}" data-busca="${esc((p.nome + ' ' + (f(p)?.nome ?? '')).toLowerCase())}"><span class="foto" data-foto="${p.id}"></span><b>${esc(p.nome)}</b><small>${esc(f(p)?.nome ?? ficha(p).cargo ?? '')}<br>${idadeTexto(ap(p))}${p.estado === 'vivo' ? '' : ', ' + ESTADOS[p.estado].toLowerCase()}</small></button>`;
    el.innerHTML = `<div class="cabt"><div><h1 id="tit-ret">Personagens</h1><span class="sub">${l.length} retratos. Clique para ver ou editar.</span></div>
      <div class="andam"><input id="ret-busca" type="search" placeholder="Buscar personagem ou facção" aria-label="Buscar personagem ou facção" value="${esc(filtro)}"><label class="sub">Anos por turno <input id="ret-anos" type="number" min="0" max="50" step="0.25" value="${jogo.base.regra.ANOS_POR_TURNO}"></label><button data-novo>Novo personagem</button></div><button data-fechar>Fechar</button></div>
      <div class="galeria">${grupos.filter(g => g[1].length).map(([t, ps]) => `<section><h2>${t}</h2><div class="cartoes">${ps.map(cartao).join('')}</div></section>`).join('')}</div>`;
    vigia?.disconnect(); vigia = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { vigia.unobserve(e.target); e.target.innerHTML = html(T()[e.target.dataset.foto], { prio: 1 }); } }, { root: $('.galeria'), rootMargin: '300px' });
    for (const x of el.querySelectorAll('[data-foto]')) vigia.observe(x); filtrar();
  }
  function filtrar() { const q = filtro.trim().toLowerCase(); for (const c of el.querySelectorAll('.cartao')) c.hidden = !!q && !c.dataset.busca.includes(q); for (const s of el.querySelectorAll('.galeria section')) s.hidden = !s.querySelector('.cartao:not([hidden])'); }

  // ---------- editor
  const marca = () => JSON.stringify([ed.ap, ed.ficha, [...ed.palpites].sort(), ed.estado]), sujo = () => !!ed && marca() !== ed.salvo;
  function editar(id) {
    const p = T()[id], a = completar(ap(p)), k = ficha(p), f = jogo.T.faccao[p.faccao_id], max = Math.round(10 / (REGRAS.especies[a.species]?.ritmo ?? 1)) * 10;
    ed = { id, ap: a, origem: p.aparencia, ficha: { ...k, nome: p.nome }, palpites: new Set(JSON.parse(p.palpites)), estado: p.estado, antes: [], depois: [], aba: 'corpo', previa: null, rotulo: '', hist: null, sair: false }; ed.salvo = marca();
    el.innerHTML = `<div class="cabt"><div><h1 id="tit-ret">${esc(p.nome)}</h1><span class="sub">${esc([f?.nome, k.cargo].filter(Boolean).join(' · '))}</span></div>
      <div class="andam"><button data-desfazer>Desfazer</button><button data-refazer>Refazer</button><button class="forte" data-salvar>Salvar</button></div><button data-galeria>Todos os personagens</button><button data-fechar>Fechar</button></div>
      <div class="corpo editor"><div class="palco"><div class="grande"></div><p class="legenda-ret" aria-live="polite"></p>
        <div class="regua"><label for="ret-idade">Pré-visualizar idade</label><input id="ret-idade" type="range" min="1" max="${Math.max(max, a.age + 20)}" value="${a.age}"><div class="atalhos">${[20, 40, 60, 80].map(i => `<button data-idade="${i}">${i}</button>`).join('')}<button data-idade="">Hoje</button></div></div>
        <div class="regua" id="ret-linha" hidden><label for="ret-hist">Retratos dos turnos anteriores</label><input id="ret-hist" type="range" min="0" value="0"></div>
        <div class="acao"><select id="ret-estado" aria-label="Situação">${Object.entries(ESTADOS).map(([i, n]) => `<option value="${i}" ${p.estado === i ? 'selected' : ''}>${n}</option>`).join('')}</select><select id="ret-evento" aria-label="Acontecimento"><option value="">Acontecimento…</option>${REGRAS.eventos.filter(e => !e.especies || e.especies.includes(a.species)).map(e => `<option value="${e.id}">${esc(e.nome)}</option>`).join('')}</select><button data-evento>Aplicar</button></div>
        ${p.papel === 'governante' ? '' : '<button data-excluir>Excluir personagem</button>'}</div>
      <div class="ajustes"><div class="abas" role="tablist">${[...ABAS, ['ficha', 'Ficha']].map(([i, n]) => `<button role="tab" data-aba="${i}">${n}</button>`).join('')}</div><div class="campos"></div>
        <div class="pe"><button data-gerar>Gerar a partir da ficha</button><button data-sorte="tudo">Aleatorizar tudo</button><button data-sorte="aba">Aleatorizar esta aba</button><span class="sub" id="ret-nota"></span></div></div></div>`;
    aba('corpo'); retrato();
    jogo.mandar('personagem/historico', { id }).then(r => { if (ed?.id !== id || !(r.lista?.length > 1)) return; ed.hist = r.lista; const h = $('#ret-hist'); h.max = r.lista.length - 1; h.value = h.max; $('#ret-linha').hidden = false; });
  }
  function retrato(rapido = false) {
    const p = T()[ed.id], a = ed.previa ?? ed.ap, url = !ed.previa && ESTILO.mostrar_pintura && pinturas[chavePintura(a, ed.id)], n = ed.palpites.size;
    const q = { ap: completar(a), moldura: moldura(p), estado: ed.estado, rotulo: `Retrato de ${p.nome}`, prio: 9, passageiro: sujo() || !!ed.previa, rapido }, ja = $('.grande retrato-3d');
    if (url) $('.grande').innerHTML = `<img src="${esc(url)}" alt="Retrato de ${esc(p.nome)}">`; else if (ja) ja.trocar(q); else $('.grande').innerHTML = retrato3d({ ...q, inicio: true });
    $('.legenda-ret').textContent = (ed.rotulo ? ed.rotulo + ': ' : '') + `${idadeTexto(a)}, ${faixaEtaria(idadeVisual(a.species, a.age)).nome.toLowerCase()}, ${(a.height / 100).toFixed(2).replace('.', ',')} m`;
    $('[data-desfazer]').disabled = !ed.antes.length; $('[data-refazer]').disabled = !ed.depois.length; $('[data-salvar]').disabled = !sujo();
    $('#ret-nota').innerHTML = n ? `${AVISO} ${n === 1 ? '1 campo é palpite' : n + ' campos são palpite'}: a ficha não diz.` : '';
    for (const b of el.querySelectorAll('[data-aba]')) { const tem = CAMPOS.some(c => c.aba === b.dataset.aba && ed.palpites.has(c.id)); b.classList.toggle('palpite', tem); b.title = tem ? 'Tem campo que é palpite' : ''; }
  }
  function cabecaCampo(c) {
    const on = ed.ap.locked_traits.includes(c.id);
    return `<div class="cab-campo"><h3>${c.nome}</h3><span class="alerta-campo" data-alerta="${c.id}" title="Palpite: a ficha não diz" ${ed.palpites.has(c.id) ? '' : 'hidden'}>${AVISO}<span class="lido">Palpite: a ficha não diz</span></span><button class="cadeado" data-trava="${c.id}" aria-pressed="${on}" title="Travado, o atributo não muda com a idade, com acontecimentos nem ao aleatorizar">${CADEADO(on)}<span class="lido">Travar ${c.nome.toLowerCase()}</span></button></div>`;
  }
  function campo(c) {
    const v = ed.ap[c.id], alto = c.id === 'height';
    if (c.tipo === 'num') return `<section class="campo">${cabecaCampo(c)}<input type="range" min="0" max="100" value="${Math.round(v * 100)}" data-num="${c.id}" aria-label="${c.nome}"></section>`;
    if (c.tipo === 'int') return `<section class="campo">${cabecaCampo(c)}<div class="dupla"><input type="range" min="${alto ? 80 : c.min}" max="${alto ? 220 : Math.max(100, v)}" value="${v}" data-int="${c.id}" aria-label="${c.nome}"><input type="number" min="${c.min}" max="${c.max}" value="${v}" data-int="${c.id}" aria-label="${c.nome}, em ${c.un}"><span class="sub">${c.un}</span></div></section>`;
    const nm = /_model$/.test(c.id) ? quantosModelos(ed.ap, c.id) : 0; if (nm === 1) return ''; const l = opcoes(c.catalogo, ed.ap.species).slice(0, nm ? nm + 1 : undefined), cores = c.tipo !== 'lista' && !VISTA[c.id] && !!l[0]?.cor; if (l.length < 2) return '';
    const botao = o => `<button data-op="${c.id}" data-id="${esc(o.id)}" aria-pressed="${c.tipo === 'lista' ? v.includes(o.id) : v === o.id}" title="${esc(o.nome)}">${cores ? `<i style="background:${esc(o.cor)}"></i>` : `<span class="mini" data-mini="${c.id}" data-id="${esc(o.id)}"></span>`}<span>${esc(o.nome)}</span></button>`;
    return `<section class="campo">${cabecaCampo(c)}<div class="grade ${cores ? 'cores' : ''}">${l.map(botao).join('')}</div></section>`;
  }
  function telaFicha() {
    const linha = ([i, n, longo]) => `<label class="linha-ficha"><span>${n}</span>${longo ? `<textarea rows="3" data-ficha="${i}">${esc(ed.ficha[i] ?? '')}</textarea>` : `<input ${i === 'idade' ? 'type="number" min="0" max="400"' : ''} data-ficha="${i}" value="${esc(ed.ficha[i] ?? '')}" ${i === 'cultura' ? 'list="culturas"' : ''}>`}</label>`;
    return `<p class="sub">${FONTE[T()[ed.id].fonte] ?? 'Aparência proposta'}. ${ia ? 'A ficha é lida por IA.' : 'A ficha é lida por regras. Para ler com IA, veja “Retratos” no README.'}</p>${FICHA.map(linha).join('')}<datalist id="culturas">${[...new Set(Object.values(jogo.base.prov).map(x => x.cultura))].sort().map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <h3>Versão pintada por IA de imagem</h3><p class="sub">${pintor ? 'O gerador está ligado. A pintura fica em' : 'Nenhum gerador ligado. Copie o pedido, gere a imagem onde preferir e salve em'} <code>web/retratos/${esc(chavePintura(ed.ap, ed.id))}.png</code></p><textarea rows="6" readonly id="ret-pedido" aria-label="Pedido para a IA de imagem">${esc(pedidoPintura(ed.ap))}</textarea><div class="acao"><button data-copiar>Copiar pedido</button>${pintor ? '<button data-pintar>Pintar</button>' : ''}</div>`;
  }
  function aba(id, rolagem = 0) {
    ed.aba = id; for (const b of el.querySelectorAll('[data-aba]')) b.setAttribute('aria-selected', b.dataset.aba === id);
    const c = $('.campos'); c.innerHTML = id === 'ficha' ? telaFicha() : CAMPOS.filter(x => x.aba === id).map(campo).join(''); c.scrollTop = rolagem; $('[data-sorte=aba]').hidden = id === 'ficha'; minis();
  }
  const refazAba = () => aba(ed.aba, $('.campos').scrollTop);
  // miniaturas em fatias curtas, para a tela nunca travar
  let vez = 0, espera;
  function minis() {
    const eu = ++vez, l = [...el.querySelectorAll('[data-mini]')];
    const uma = m => {
      const { mini: c, id } = m.dataset, a = { ...ed.ap, [c]: CAMPO[c].tipo === 'lista' ? [id] : id }; if (SEM_CHAPEU.has(c)) a.headgear = 'nenhum'; if (c === 'ears') a.hair_style = 'curto_para_tras';
      const q = { ap: completar(a), vista: VISTA[c] ?? 'rosto', quadrado: true, prio: 2, passageiro: true }, ja = m.firstElementChild; if (ja?.trocar) ja.trocar(q); else m.innerHTML = retrato3d(q);
    };
    const passo = () => { if (eu !== vez || !ed) return; const t = performance.now(); while (l.length && performance.now() - t < 10) uma(l.shift()); if (l.length) setTimeout(passo); }; setTimeout(passo);
  }
  const minisLogo = () => { clearTimeout(espera); espera = setTimeout(() => ed && minis(), 350); };
  function limparPrevia() { ed.previa = null; ed.rotulo = ''; $('#ret-idade').value = ed.ap.age; const h = $('#ret-hist'); h.value = h.max; }
  // toda mudança passa por aqui: guarda para desfazer, tira o aviso de palpite e redesenha
  function mudar(novo, campos = [], junta = '') {
    if (!junta || ed.junta !== junta) { ed.antes.push([ed.ap, ed.palpites]); if (ed.antes.length > 100) ed.antes.shift(); } ed.junta = junta; ed.depois = [];
    ed.palpites = new Set([...ed.palpites].filter(x => !campos.includes(x))); ed.ap = completar(novo); limparPrevia(); retrato(true);
  }
  function atualizarBotoes() {
    for (const b of el.querySelectorAll('[data-op]')) { const v = ed.ap[b.dataset.op]; b.setAttribute('aria-pressed', Array.isArray(v) ? v.includes(b.dataset.id) : v === b.dataset.id); }
    for (const a of el.querySelectorAll('[data-alerta]')) a.hidden = !ed.palpites.has(a.dataset.alerta);
  }
  function passo(de, para) { const x = ed[de].pop(); if (!x) return; ed[para].push([ed.ap, ed.palpites]); [ed.ap, ed.palpites] = x; ed.junta = ''; limparPrevia(); retrato(); refazAba(); }
  async function salvar() {
    const r = await jogo.mandar('personagem/salvar', { id: ed.id, nome: ed.ficha.nome, aparencia: ed.ap, palpites: [...ed.palpites], ficha: ed.ficha, estado: ed.estado }); if (r.erro) return false;
    ed.salvo = marca(); $('#tit-ret').textContent = ed.ficha.nome; jogo.avisar('Retrato salvo.'); return true;
  }
  // com mudanças por salvar, o primeiro clique avisa e o segundo descarta
  function sair(b, fn) {
    if (sujo() && !ed.sair) { const eu = ed, texto = b.textContent; ed.sair = true; b.textContent = 'Descartar mudanças?'; setTimeout(() => { eu.sair = false; if (b.isConnected) b.textContent = texto; }, 4000); return; }
    ed = null; vez++; fn();
  }
  const fechar = () => { aberta = false; ed = null; vez++; vigia?.disconnect(); el.hidden = true; el.innerHTML = ''; if (volta?.isConnected) volta.focus(); };

  function escolher(s) {
    const c = CAMPO[s.op], v = ed.ap[s.op], n = { ...ed.ap };
    if (c.tipo === 'lista') n[s.op] = v.includes(s.id) ? v.filter(x => x !== s.id) : [...v, s.id];
    else { n[s.op] = s.id; if (s.op === 'hair_color') for (const k of ['facial_hair_color', 'eyebrow_color']) if (ed.ap[k] === v && !ed.ap.locked_traits.includes(k)) n[k] = s.id; }
    mudar(n, [s.op]); if (['species', 'clothing_style', 'headgear', 'armor'].includes(s.op)) refazAba(); else { atualizarBotoes(); minisLogo(); }
  }
  async function gerar(b) {
    b.disabled = true; const id = ed.id, r = await jogo.mandar('personagem/gerar', { ficha: ed.ficha, semente: ed.ap.seed }); b.disabled = false; if (!r.ok || ed?.id !== id) return;
    const L = ed.ap.locked_traits, n = { ...r.appearance, locked_traits: L }; for (const t of L) n[t] = ed.ap[t];
    mudar(n); ed.palpites = new Set(r.inferred_fields.filter(x => x.palpite && !L.includes(x.campo)).map(x => x.campo)); retrato(); aba(ed.aba === 'ficha' ? 'corpo' : ed.aba); jogo.avisar(r.aviso ?? 'Retrato gerado. Revise os campos com aviso e salve.');
  }
  function sortear(qual) {
    const novo = aleatorizar(ed.ap, Math.floor(Math.random() * 2 ** 31), qual); mudar(novo, CAMPOS.filter(c => (!qual || c.aba === qual) && !igual(novo[c.id], ed.ap[c.id])).map(c => c.id)); aba(ed.aba === 'ficha' ? 'corpo' : ed.aba);
  }
  async function novo() {
    const r = await jogo.mandar('personagem/criar', { ficha: { nome: 'Novo personagem' }, faccao: jogo.eu }); if (!r.ok) return;
    for (let i = 0; i < 40 && !T()[r.id]; i++) await new Promise(x => setTimeout(x, 50)); if (T()[r.id]) { editar(r.id); aba('ficha'); }          // o aviso ao vivo traz o personagem criado
  }
  el.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b) return; const s = b.dataset;
    if ('fechar' in s) return ed ? sair(b, fechar) : fechar(); if ('galeria' in s) return sair(b, galeria); if (s.abrir) return editar(+s.abrir); if ('novo' in s) return novo(); if (!ed) return;
    if (s.aba) return aba(s.aba); if (s.op) return escolher(s);
    if (s.trava) { const l = ed.ap.locked_traits, on = !l.includes(s.trava); mudar({ ...ed.ap, locked_traits: on ? [...l, s.trava] : l.filter(x => x !== s.trava) }); b.setAttribute('aria-pressed', on); b.querySelector('svg').outerHTML = CADEADO(on); return; }
    if ('desfazer' in s) return passo('antes', 'depois'); if ('refazer' in s) return passo('depois', 'antes'); if ('salvar' in s) { b.disabled = true; await salvar(); if (ed) retrato(); return; }
    if (s.sorte) return sortear(s.sorte === 'aba' ? ed.aba : null); if ('gerar' in s) return gerar(b);
    if ('idade' in s) { if (!s.idade) { limparPrevia(); return retrato(); } $('#ret-idade').value = s.idade; return previa(+s.idade); }
    if ('evento' in s) { const e = $('#ret-evento').value; if (!e) return jogo.avisar('Escolha o acontecimento.'); if (sujo()) return jogo.avisar('Salve as mudanças antes de aplicar um acontecimento.'); const r = await jogo.mandar('personagem/evento', { id: ed.id, evento: e }); if (r.ok) jogo.avisar('Aplicado ao personagem.'); return; }
    if ('excluir' in s) { if (b.textContent !== 'Confirmar exclusão') { b.textContent = 'Confirmar exclusão'; return; } const id = ed.id, r = await jogo.mandar('personagem/excluir', { id }); if (r.ok) { ed = null; delete T()[id]; galeria(); } return; }
    if ('copiar' in s) { const t = $('#ret-pedido'); try { await navigator.clipboard.writeText(t.value); } catch { t.select(); document.execCommand('copy'); } return jogo.avisar('Pedido copiado.'); }
    if ('pintar' in s) { if (sujo() && !await salvar()) return; b.disabled = true; b.textContent = 'Pintando…'; const r = await jogo.mandar('retratos/pintar', { id: ed.id }); if (r.ok) { pinturas[r.chave] = r.url; } if (ed) { retrato(); refazAba(); } }
  });
  function previa(i) { ed.previa = i === ed.ap.age ? null : verComIdade(ed.ap, i); ed.rotulo = ed.previa ? 'Prévia' : ''; retrato(true); }
  el.addEventListener('input', ev => {
    const t = ev.target, s = t.dataset; if (t.id === 'ret-busca') { filtro = t.value; return filtrar(); } if (!ed) return;
    if (t.id === 'ret-idade') return previa(+t.value); if (t.id === 'ret-estado') { ed.estado = t.value; return retrato(); }
    if (t.id === 'ret-hist') { const h = ed.hist[+t.value], fim = +t.value === ed.hist.length - 1; ed.previa = fim ? null : completar(h.aparencia); ed.rotulo = fim ? '' : `Turno ${h.turno}`; return retrato(); }
    if (s.num) { mudar({ ...ed.ap, [s.num]: t.value / 100 }, [s.num], s.num); atualizarBotoes(); return minisLogo(); }
    if (s.int && t.value !== '') {
      const c = CAMPO[s.int], v = Math.max(c.min, Math.min(c.max, Math.round(+t.value))), n = { ...ed.ap, [s.int]: v }; if (s.int === 'age') n.birth_turn = jogo.estado.turno - v;
      mudar(n, [s.int], s.int); for (const x of el.querySelectorAll(`[data-int=${s.int}]`)) if (x !== t) x.value = v; atualizarBotoes(); return minisLogo();
    }
    if (s.ficha) { ed.ficha = { ...ed.ficha, [s.ficha]: s.ficha === 'idade' ? (t.value === '' ? undefined : +t.value) : t.value }; $('[data-salvar]').disabled = !sujo(); }
  });
  el.addEventListener('change', ev => { if (ed) ed.junta = ''; if (ev.target.id === 'ret-anos') jogo.mandar('personagem/anosPorTurno', { valor: +ev.target.value }); });
  addEventListener('keydown', e => {
    if (!aberta) return; const escreve = /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range', cmd = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (e.key === 'Escape') { e.stopImmediatePropagation(); $('[data-fechar]').click(); } else if (ed && !escreve && cmd && (k === 'z' || k === 'y')) { e.preventDefault(); if (k === 'y' || e.shiftKey) passo('depois', 'antes'); else passo('antes', 'depois'); }
  }, true);
  const pronto = api('retratos').then(r => { ({ pinturas, pintor, ia } = r); }).catch(() => {});
  return {
    html, daFaccao, pronto, renderizador: pintado, get aberta() { return aberta; },
    abrir(id) { volta = document.activeElement; aberta = true; el.hidden = false; if (id && T()[id]) editar(+id); else galeria(); $('[data-fechar]').focus(); },
    // o estado mudou no servidor (turno, outra janela): mostra o novo, sem perder o que está sendo editado
    chegou(m) {
      if (!aberta || !(m.voltou || m.delta?.personagem || m.regra)) return;
      if (!ed) { const y = $('.galeria').scrollTop; galeria(); $('.galeria').scrollTop = y; } else if (!T()[ed.id]) { ed = null; galeria(); }
      else if (!sujo() && T()[ed.id].aparencia !== ed.origem) { if (igual(completar(ap(T()[ed.id])), ed.ap)) ed.origem = T()[ed.id].aparencia; else { const a = ed.aba; editar(ed.id); aba(a); } }
    }
  };
}
