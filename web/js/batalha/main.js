// Batalha campal: liga as regras (motor/batalha), a cena em 3D, os painéis e o adversário. Não conversa com a partida salva, só lê facções e governantes.
import { api } from '../api.js';
import { TROPAS, NOMES, ARMAS, CLASSES, QUALIDADE, COESAO, tem, art, montado, classe } from '../../motor/batalha/tropas.mjs';
import { TERRENOS, DX, DY } from '../../motor/batalha/campo.mjs';
import * as R from '../../motor/batalha/regras.mjs';
import { montar, naZonaDe } from '../../motor/batalha/montar.mjs';
import { pensar } from '../../motor/batalha/ia.mjs';
import { UNIDADES } from '../unidades.js';
import { criarCena } from './cena.js';
import { criarTeatro } from './teatro.js';
import { criarMontagem, montarRegras, mostrarFinal, esc, nomeU } from './montagem.js';

const $ = id => document.getElementById(id), EU = 0, tela = $('campo'), cena = criarCena(tela), teatro = criarTeatro({ tela, sobre: $('sobre'), cena, aviso: anunciarVez, diario: anotar });
teatro.nomes(Object.fromEntries(Object.keys(TROPAS).map(k => [k, nomeU(k)])));
let E = null, o = null, nomes = [], cores = [], sel = null, modo = null, ocupado = true, al = new Map(), cargas = [], mira = [], sobreC = null, rodada = 0, turnoLog = '';
const pct = x => `${Math.round(x * 100)}%`, minhaVez = () => E && !E.fim && E.vez === EU && !ocupado && !teatro.fase.posicionar, U = id => R.porId(E, id), cap = s => s[0].toUpperCase() + s.slice(1);
let avisoT; const avisar = t => { const a = $('aviso'); a.textContent = t; a.hidden = false; clearTimeout(avisoT); avisoT = setTimeout(() => { a.hidden = true; }, 3200); };

// ---------- começo
const est = await api('estado').then(e => e?.erro ? null : e).catch(() => null), facoes = est ? Object.values(est.tabelas.faccao).sort((a, b) => a.npc - b.npc || a.id - b.id) : [{ id: 1, nome: 'Exército azul', cor: '#3f6fb0' }, { id: 2, nome: 'Exército vermelho', cor: '#a8202c' }];
const personagens = est ? Object.values(est.tabelas.personagem ?? {}).map(p => ({ ...p, ap: typeof p.aparencia === 'string' ? JSON.parse(p.aparencia) : p.aparencia })) : [];
const montagem = criarMontagem($('montagem'), { facoes, personagens, comecar }); $('montagem').addEventListener('cancel', e => { if (!E) e.preventDefault(); }); montarRegras($('regras'));
// cores parecidas demais confundem os dois exércitos: o inimigo muda para outra
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), longe = (a, b) => Math.hypot(...rgb(a).map((x, i) => x - rgb(b)[i])) > 90;
function comecar(op) {
  o = op; rodada++; const f = op.lados.map(l => facoes.find(f => f.id === l.faccao)); nomes = f.map(f => f.nome); if (f[0].id === f[1].id) nomes[1] += ' (rebeldes)'; cores = f.map(f => f.cor); if (!longe(...cores)) cores[1] = ['#a8202c', '#2f5f9e', '#d9a92e'].find(c => longe(c, cores[0]));
  E = montar({ exercitos: op.lados.map(l => l.tropas), campo: op.campo, tipo: op.tipo, semente: op.semente, distancia: op.distancia }); sel = modo = null; turnoLog = ''; $('registro').innerHTML = '<p class="sub">Os acontecimentos da batalha aparecem aqui.</p>'; cena.preparar(E); cena.aquecer(['peao', 'pique', 'tiro', 'haste', 'cav', 'lanca', 'caido']); teatro.nomes2 = nomes;
  teatro.carregar(E, EU, cores, $('nevoa').checked); teatro.fase.posicionar = true; ocupado = false; irParaMim(); for (const i of ['placar', 'opcoes', 'comandos', 'registro']) $(i).hidden = false; tudo(); if ($('sozinho').checked) partir();
}
function irParaMim() { const z = E.zonas[EU]; teatro.abrirEm((z[0] + z[2]) / 2, z[1] - 3, Math.max(18, Math.min(60, innerWidth / (z[2] - z[0] + 10)))); }
let volta = null; function verTudo() { if (volta) { teatro.abrirEm(...volta); volta = null; } else { const c = teatro.cam; volta = [c.x, c.y, c.esc]; teatro.abrirEm(E.L / 2, E.A / 2, 0); } }
function partir() { teatro.fase.posicionar = false; for (const u of E.unidades) u.ini = [u.x, u.y]; sel = null; teatro.ver(); anunciarVez({ vez: E.vez, turno: E.turno }); tudo(); if ($('sozinho').checked) computador(); }

// ---------- ordens
async function cumprir(ordem) {
  const r = R.ordenar(E, ordem); if (r.erro) { avisar(r.erro); return false; } const vez = rodada; travar(true); await teatro.encenar(r.eventos); if (vez !== rodada) return false; teatro.sincronizar(); if (E.fim) acabou(); return true;
}
async function mandar(ordem) { fecharAlvo(); modo = null; if (!await cumprir(ordem)) return tudo(); travar(false); const u = sel && U(sel); if (!u || u.fora || u.coesao === 3) sel = null; tudo(); }
function travar(x) { ocupado = x; if (x) { cena.marcar([]); teatro.caminho = null; teatro.suja(); comandos(); } }
async function passar() { if (!minhaVez()) return; sel = null; fecharAlvo(); travar(true); await virarVez(); if (E.vez !== EU && !E.fim) await computador(); }
async function virarVez() { const vez = rodada; await teatro.encenar(R.encerrar(E)); if (vez !== rodada) return; teatro.sincronizar(); placar(); if (E.fim) acabou(); }
// o computador joga a vez do inimigo e, se pedido, a sua também
async function computador() {
  const vez = rodada; travar(true); tudo(); while (!E.fim && vez === rodada && (E.vez !== EU || $('sozinho').checked)) { await teatro.espera(.25); for (const ord of pensar(E)) { if (vez !== rodada) return; const r = R.ordenar(E, ord); if (r.erro) continue; await teatro.encenar(r.eventos); if (vez !== rodada) return; placar(); if (E.fim) break; await teatro.espera(.06); } if (vez !== rodada) return; if (!E.fim) await virarVez(); }
  if (vez !== rodada) return; teatro.sincronizar(); if (E.fim) return acabou(); travar(false); tudo();
}
let mostrado = -1; function acabou() { travar(true); placar(); if (mostrado === rodada) return; mostrado = rodada; teatro.nevoa = teatro.nevoa; teatro.sincronizar(); tudo(); setTimeout(() => mostrarFinal($('final'), E, nomes, EU, { nova: () => montagem.abrir(), repete: () => comecar(o) }), 700); }

// ---------- escolher
function escolher(id) { fecharAlvo(); sel = id; modo = null; tudo(); }
function proxima(d = 1) { const l = E.unidades.filter(u => u.lado === EU && (teatro.fase.posicionar || R.podeAgir(E, u) && (u.pa >= 4 || R.alvosTiro(E, u, teatro.avistadas).length)) && !u.feito); if (!l.length) return avisar('Todas as unidades já agiram.'); const i = l.findIndex(u => u.id === sel), u = l[(i + d + l.length) % l.length]; escolher(u.id); teatro.ir(u.x, u.y); }
function tudo() { if (!E) return; marcas(); placar(); ficha(); comandos(); teatro.escolhida = sel; teatro.suja(); }
function marcas() {
  al = new Map(); cargas = []; mira = []; const l = [], u = sel && U(sel), põe = (x, y, c, a) => l.push([x, y, ...c, a]);
  if (teatro.fase.posicionar) { const z = E.zonas[EU]; for (let y = z[1]; y <= z[3]; y++) for (let x = z[0]; x <= z[2]; x++) if (TERRENOS[R.casa(E, x, y).t].dif < 9) põe(x, y, [110, 175, 240], u ? 200 : 118); if (u) põe(u.x, u.y, [255, 214, 90], 255); return cena.marcar(l); }
  if (u && !ocupado) {
    const meu = u.lado === EU && R.podeAgir(E, u);
    if (modo === 'virar') { for (let d = 0; d < 8; d++) põe(u.x + DX[d], u.y + DY[d], [150, 205, 235], 255); l.splice(0, l.length, ...l.filter(([x, y]) => x >= 0 && y >= 0 && x < E.L && y < E.A)); }
    else if (meu) { al = R.alcance(E, u); for (const c of al.values()) põe(c.x, c.y, c.marcha ? [150, 200, 240] : [246, 226, 150], c.marcha ? 150 : 200); cargas = R.alvosCarga(E, u, teatro.avistadas); mira = R.alvosTiro(E, u, teatro.avistadas); for (const m of mira) { const v = U(m.id); põe(v.x, v.y, [240, 150, 40], 255); } for (const c of cargas) { const v = U(c.id); põe(v.x, v.y, [214, 40, 32], 255); } }
    põe(u.x, u.y, [255, 214, 90], 255);
  }
  cena.marcar(l);
}

// ---------- painéis
function placar() {
  const p = [0, 1].map(l => R.perdas(E, l)), lado = l => `<div class="lado"><b>${esc(nomes[l])}</b><span>${Math.floor(p[l] * 100)}% perdido</span><div class="perda" role="img" aria-label="Perdas ${pct(p[l])}, derrota em 60%"><i style="width:${p[l] * 100}%;background:${cores[l]}"></i></div></div>`;
  $('placar').innerHTML = `${lado(EU)}<div class="meio"><strong>${teatro.fase.posicionar ? 'Posicionamento' : `Turno ${Math.min(E.turno, E.limite)} de ${E.limite}`}</strong><span>${teatro.fase.posicionar ? 'Ajuste a sua linha' : E.fim ? 'Fim da batalha' : E.vez === EU ? 'Sua vez' : 'Vez do inimigo'}</span></div>${lado(1 - EU)}`;
}
function situacao(u) {
  const s = [], c = R.casa(E, u.x, u.y), d = R.desordem(E, u); if (u.combate.length) s.push(`Em combate com ${u.combate.map(i => nomeU(U(i).tipo)).join(' e ')}.`); if (u.persegue) s.push('Persegue quem foge e não recebe ordens.'); if (u.semOrdem) s.push('Está se recompondo e não recebe ordens nesta vez.'); if (d) s.push(`${['', 'Pouco', 'Bastante', 'Muito'][d]} desordenada pelo terreno.`);
  if (c.forte != null && !montado(u)) s.push('Entrincheirada pela frente.'); if (!montado(u) && !art(u) && R.parceiro(E, u)) s.push(tem(u, 'pique') ? 'Protege o atirador ao lado.' : 'Protegida pelos piques ao lado.'); else if (ARMAS[TROPAS[u.tipo].arma] && !montado(u) && !art(u) && !classe(u).ligeira && !R.protegida(E, u)) s.push('Sem piques ao lado: vulnerável à cavalaria.'); if (!montado(u) && !art(u) && u.coesao < 3 && R.flancoAmeacado(E, u)) s.push('<b class="ruim">Flanco ameaçado.</b>'); if (classe(u).atrela) s.push(u.atrelada ? 'Atrelada: pode andar, não atira.' : 'Em posição de tiro: para andar, atrele.'); return s;
}
function ficha() {
  const el = $('unidade'), u = sel && U(sel); el.hidden = !u; if (!u) return; const T = TROPAS[u.tipo], A = ARMAS[T.arma], s = situacao(u);
  el.innerHTML = `<h2>${esc(nomeU(u.tipo))}</h2><p class="sub">${CLASSES[T.classe].nome}, ${QUALIDADE[T.q].toLowerCase()}${UNIDADES[u.tipo].origem === 'proposta' ? ', unidade proposta' : ''}${u.lado !== EU ? `, de ${esc(nomes[u.lado])}` : ''}</p><dl><dt>Homens</dt><dd>${Math.round(u.homens)} de ${u.max}</dd><dt>Coesão</dt><dd class="coe${u.coesao}">${COESAO[u.coesao]}</dd><dt>Pontos de ação</dt><dd>${u.lado === EU ? `${u.pa} de ${T.pa}` : T.pa}</dd><dt>Armadura</dt><dd>${T.arm} de 100</dd>${A ? `<dt>${A.nome}</dt><dd>${A.longo ? `${A.curto * 100} m, ${A.longo * 100} m com metade do efeito` : `${A.curto * 100} m`}</dd>${u.lado === EU ? `<dt>Tiro</dt><dd>${u.atirou ? 'Já atirou' : 'Pronto'}</dd>` : ''}` : ''}</dl>${s.length ? `<p>${s.join(' ')}</p>` : ''}${T.pontos.length ? `<ul>${T.pontos.map(p => `<li><b>${NOMES[p][0]}:</b> ${NOMES[p][1]}</li>`).join('')}</ul>` : ''}`;
}
function comandos() {
  const el = $('comandos'), u = sel && U(sel), b = (a, n, pode, t = '', extra = '') => `<button data-c="${a}" ${pode ? '' : 'disabled'} title="${t}" ${extra}>${n}</button>`; if (teatro.fase.posicionar) { el.innerHTML = `<span>Clique numa unidade e na casa azul para onde ela vai.</span><button class="forte" data-c="partir">Começar a batalha</button>`; return; }
  const meu = minhaVez(), ag = meu && u && u.lado === EU && R.podeAgir(E, u); if (E.fim) { el.innerHTML = `${b('repetir', 'Repetir', true)}<button class="forte" data-c="nova">Nova batalha</button>`; return; }
  el.innerHTML = `${u && u.lado === EU ? `${b('virar', 'Virar<kbd>V</kbd>', ag, 'Escolha a direção no campo', `aria-pressed="${modo === 'virar'}"`)}${classe(u).atrela ? b('atrelar', u.atrelada ? 'Pôr em posição' : 'Atrelar', ag && u.pa >= TROPAS[u.tipo].pa, 'Toma o turno') : b('recuar', 'Recuar<kbd>R</kbd>', ag && u.pa >= 4, 'Dois passos para trás, sem dar as costas')}${tem(u, 'sapa') ? b('cavar', 'Cavar trincheira', ag && u.pa >= TROPAS[u.tipo].pa, 'Toma o turno inteiro') : ''}<i class="risca"></i>` : ''}${b('proxima', 'Próxima<kbd>Tab</kbd>', meu)}<button class="forte" data-c="passar" ${meu ? '' : 'disabled'}>${E.vez === EU ? 'Passar turno' : 'Inimigo joga…'}<kbd>Enter</kbd></button>`;
}
const barra = c => `<div class="chance" role="img" aria-label="Vence ${pct(c.vence)}, empata ${pct(c.empata)}, perde ${pct(c.perde)}">${[[c.vence, 'vence'], [c.empata, 'empata'], [c.perde, 'perde']].map(([x, n]) => `<i style="flex:${x}">${x > .17 ? `${n} ${pct(x)}` : x > .08 ? pct(x) : ''}</i>`).join('')}</div>`;
const lista = c => { const s = l => l.length ? l.map(([n, v]) => `<dt>${n}</dt><dd>${v > 0 ? '+' : ''}${v}</dd>`).join('') : '<dt>Nada a favor</dt><dd>0</dd>'; return `<details><summary>Por quê</summary><small>Suas vantagens</small><dl>${s(c.pa)}</dl><small>Vantagens do inimigo</small><dl>${s(c.pb)}</dl></details>`; };
function abrirAlvo(id, sx, sy) {
  const u = U(sel), v = U(id), c = cargas.find(c => c.id === id), t = mira.find(t => t.id === id), el = $('alvo'); let h = `<div class="cab"><div><h2>${esc(nomeU(v.tipo))}</h2><p class="sub">${Math.round(v.homens)} homens, <span class="coe${v.coesao}">${COESAO[v.coesao].toLowerCase()}</span></p></div><button data-x aria-label="Fechar">×</button></div>`;
  if (t) h += `<p><b>Atirar:</b> de ${t.min} a ${t.max} baixas${t.longe ? ', de longe' : ''}.</p><details><summary>Por quê</summary><dl>${t.itens.length ? t.itens.map(([n, k]) => `<dt>${n}</dt><dd>× ${k.toFixed(2).replace('.', ',')}</dd>`).join('') : '<dt>Sem desconto</dt><dd></dd>'}</dl></details>`;
  if (c && v.coesao === 3) h += '<p><b>Carregar:</b> persegue quem já está em fuga.</p>'; else if (c) { const p = R.previsao(E, u, c); h += `<p><b>Carregar${c.flanco ? c.flanco === 2 ? ' pela retaguarda' : ' pelo flanco' : ''}:</b> choque</p>${barra(p.choque)}${lista(p.choque)}<p>Se o combate continuar, a cada turno</p>${barra(p.corpo)}${lista(p.corpo)}${p.foge ? '<p class="sub">Tropa ligeira: deve fugir antes do choque.</p>' : ''}`; }
  else { const m = R.proibeCarga(E, u, v); if (m && !art(u)) h += `<p class="sub">${m}</p>`; }
  h += `<div class="acao">${t ? '<button class="forte" data-tiro>Atirar</button>' : ''}${c ? '<button class="forte" data-carga>Carregar</button>' : ''}</div>`; el.innerHTML = h; el.hidden = false; const por = () => { const r = el.getBoundingClientRect(); el.style.left = `${Math.max(10, Math.min(innerWidth - r.width - 10, sx + 22))}px`; el.style.top = `${Math.max(76, Math.min(innerHeight - r.height - 84, sy - r.height / 2))}px`; }; por(); el.querySelectorAll('details').forEach(d => { d.ontoggle = por; });
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('x' in b.dataset) return fecharAlvo(); mandar({ tipo: 'tiro' in b.dataset ? 'atirar' : 'carregar', id: sel, alvo: id }); }; el.querySelector('.acao button')?.focus({ preventScroll: true });
}
function fecharAlvo() { $('alvo').hidden = true; }
let anT; function anunciarVez(e) { if (E.fim) return; turnoLog = ''; const a = $('anuncio'); placar(); a.innerHTML = `${e.vez === EU ? 'Sua vez' : 'Vez do inimigo'}<small>Turno ${e.turno}, ${esc(nomes[e.vez])}</small>`; a.hidden = false; a.style.opacity = 1; clearTimeout(anT); anT = setTimeout(() => { a.style.opacity = 0; setTimeout(() => { a.hidden = true; }, 260); }, 1000 / Math.min(2, teatro.veloz)); }

// ---------- diário
function anotar(e, visto) {
  if (!visto && e.t !== 'sai') return; const n = id => { const u = U(id); return `${nomeU(u.tipo)}${u.lado === EU ? '' : ' (inimigo)'}`; }, C = { tiro: () => e.n ? `${n(e.de)} ${e.reacao ? 'respondem' : 'atiram'}: ${e.n} baixas em ${n(e.em)}` : null, encosta: () => `${n(e.a)} carregam ${n(e.b)}${e.flanco ? e.flanco === 2 ? ' pela retaguarda' : ' pelo flanco' : ''}`, choque: () => `Choque: ${n(e.a)} −${e.na}, ${n(e.b)} −${e.nb}`, corpo: () => `Combate: ${n(e.a)} −${e.na}, ${n(e.b)} −${e.nb}`, coesao: () => `${n(e.id)}: ${e.melhora ? 'recupera-se, agora ' : ''}${COESAO[e.para].toLowerCase()}`, sai: () => `${n(e.id)}: ${{ dispersa: 'dispersou', fugiu: 'fugiu do campo', capturada: 'capturada', recuou: 'saiu do campo e volta depois' }[e.como]}`, golpe: () => `${n(e.de)} perseguem: ${e.n} baixas em ${n(e.em)}`, cava: () => `${n(e.id)} cavam uma trincheira`, volta: () => `${n(e.id)} de volta ao campo`, desengaja: () => `${n(e.id)} se soltam do combate` }[e.t]?.(); if (!C) return;
  const el = $('registro'); el.querySelector('.sub')?.remove(); const cab = `Turno ${E.turno}`; if (turnoLog !== cab) { turnoLog = cab; if (el.lastElementChild?.dataset.t !== cab) { const ult = [...el.querySelectorAll('h4')].at(-1); if (ult?.textContent !== cab) el.insertAdjacentHTML('beforeend', `<h4>${cab}</h4>`); } }
  const grave = e.t === 'coesao' && e.para === 3 && !e.melhora || e.t === 'sai' && e.como !== 'recuou'; el.insertAdjacentHTML('beforeend', `<button data-id="${e.id ?? e.em ?? e.b}" class="${grave ? 'grave' : ''}">${esc(C)}</button>`); while (el.children.length > 260) el.firstElementChild.remove(); el.scrollTop = el.scrollHeight;
}
$('registro').onclick = e => { const u = E && U(+e.target.dataset.id); if (u && !u.fora && teatro.aVista(u.id)) teatro.ir(u.x, u.y); };

// ---------- ponteiro e teclado
const dica = $('dicaB'); let aperta = null;
function pairar(e) {
  if (!E || aperta?.moveu) return; const c = teatro.sob(e.clientX, e.clientY); sobreC = c; teatro.sobreU = c?.id ?? null; if (!c) { dica.hidden = true; teatro.caminho = null; return; } const q = R.casa(E, c.x, c.y), T = TERRENOS[q.t], v = c.id && U(c.id), u = sel && U(sel); let h = '', cam = null;
  if (v && v.id !== sel) h = `<b>${esc(nomeU(v.tipo))}</b>${v.lado === EU ? '' : ' (inimigo)'}<br>${Math.round(v.homens)} homens, ${COESAO[v.coesao].toLowerCase()}${v.combate.length ? ', em combate' : ''}`;
  if (u && !ocupado && !modo && v && v.lado !== EU) { const t = mira.find(t => t.id === v.id), k = cargas.find(k => k.id === v.id); if (t) h += `<br>Tiro: ${t.min} a ${t.max} baixas`; if (k) { if (v.coesao < 3) { const p = R.previsao(E, u, k).choque; h += `<br>Carga: vence ${pct(p.vence)}, perde ${pct(p.perde)}${k.flanco ? ', pelo flanco' : ''}`; } cam = [[u.x, u.y], ...k.cam, [v.x, v.y]]; cam.cor = '#ff9d84'; } }
  const a = !v && !modo && al.get(c.y * E.L + c.x); if (a) { cam = [[u.x, u.y], ...a.cam]; h = a.marcha ? `Marcha em coluna: ${(a.cam.length / 10).toLocaleString('pt-BR')} km. Gasta o turno inteiro e não atira.<br>` : `Mover: ${a.custo} de ${R.paDe(u)} pontos<br>`; if (a.marcha) cam.cor = '#b9e0ff'; } if (!v || T.dif) h += `${v ? '<br>' : ''}<b>${T.nome}</b>${q.via ? ', com estrada' : ''}${q.h ? `, ${q.h} m de altura` : ''}${T.diz ? `<br>${T.diz}` : ''}${q.via ? '<br>Pela estrada o passo custa 3 pontos.' : ''}`; if (u && a) { const d = R.desordem(E, u, c.x, c.y); if (d) h += `<br><span class="ruim">Desordena esta unidade${d === 3 ? ' muito' : ''}.</span>`; }
  teatro.caminho = cam; dica.innerHTML = h; dica.hidden = !h || !$('alvo').hidden; dica.style.left = `${Math.min(innerWidth - 300, e.clientX + 18)}px`; dica.style.top = `${Math.min(innerHeight - 110, e.clientY + 18)}px`;
}
function virarPara(c) { const u = U(sel), d = Math.round(Math.atan2(c.y - u.y, c.x - u.x) / Math.PI * 4 + 8) % 8; if (c.x === u.x && c.y === u.y) return; mandar({ tipo: 'virar', id: sel, dir: d }); }
function clicar(e) {
  const c = teatro.sob(e.clientX, e.clientY); fecharAlvo(); if (!c) return escolher(null); const v = c.id && U(c.id), u = sel && U(sel);
  if (teatro.fase.posicionar) { if (v?.lado === EU && (!u || v.id === u.id)) return escolher(v.id === sel ? null : v.id); if (u && naZonaDe(E, EU, c.x, c.y)) { const T = TERRENOS[R.casa(E, c.x, c.y).t]; if (T.dif === 9 || T.dif === 3 && art(u) || v && TERRENOS[R.casa(E, u.x, u.y).t].dif === 3 && art(v)) return avisar('Essa unidade não pode ficar aí.'); if (v) [v.x, v.y] = [u.x, u.y]; [u.x, u.y] = [c.x, c.y]; teatro.sincronizar(); return escolher(null); } return u ? escolher(null) : v && escolher(v.id); }
  if (ocupado) return v && escolher(v.id); if (u && u.lado === EU && minhaVez() && (modo === 'virar' || e.shiftKey)) return R.podeAgir(E, u) ? virarPara(c) : avisar('Essa unidade não pode receber ordens agora.');
  if (v) { if (v.lado !== EU && (cargas.some(k => k.id === v.id) || mira.some(t => t.id === v.id))) { dica.hidden = true; return abrirAlvo(v.id, e.clientX, e.clientY); } return escolher(v.id === sel ? null : v.id); }
  if (u && al.has(c.y * E.L + c.x)) return mandar({ tipo: 'mover', id: sel, x: c.x, y: c.y }); escolher(null);
}
tela.onpointerdown = e => { aperta = { x: e.clientX, y: e.clientY, b: e.button, moveu: false }; tela.setPointerCapture(e.pointerId); };
tela.onpointermove = e => { if (aperta) { const dx = e.clientX - aperta.x, dy = e.clientY - aperta.y; if (aperta.moveu || Math.hypot(dx, dy) > 5) { if (!aperta.moveu) { aperta.moveu = true; tela.classList.add('arrasta'); dica.hidden = true; fecharAlvo(); } teatro.arrastar(dx, dy); aperta.x = e.clientX; aperta.y = e.clientY; } return; } pairar(e); };
tela.onpointerup = e => { const a = aperta; aperta = null; tela.classList.remove('arrasta'); if (!a || a.moveu || !E) return; if (a.b === 0) clicar(e); else escolher(null); }; tela.onpointerleave = () => { dica.hidden = true; teatro.sobreU = null; }; tela.oncontextmenu = e => e.preventDefault();
tela.addEventListener('wheel', e => { e.preventDefault(); if (E) { teatro.zoom(Math.exp(-e.deltaY * (e.deltaMode ? .04 : .0013)), e.clientX, e.clientY); fecharAlvo(); } }, { passive: false });
const ACOES = { virar: () => { modo = modo === 'virar' ? null : 'virar'; tudo(); }, recuar: () => mandar({ tipo: 'recuar', id: sel }), atrelar: () => mandar({ tipo: 'atrelar', id: sel }), cavar: () => mandar({ tipo: 'cavar', id: sel }), proxima: () => proxima(), passar, partir, nova: () => montagem.abrir(), repetir: () => comecar(o) };
$('comandos').onclick = e => { const b = e.target.closest('[data-c]'); if (b) ACOES[b.dataset.c](); };
addEventListener('keydown', e => {
  if (!E || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'checkbox') return; const k = e.key.toLowerCase(), b = n => $('comandos').querySelector(`[data-c=${n}]:not(:disabled)`), foco = e.target.closest?.('button, a, summary');
  const f = { tab: () => minhaVez() || teatro.fase.posicionar ? proxima(e.shiftKey ? -1 : 1) : null, enter: () => foco && !foco.closest('#comandos') ? false : teatro.fase.posicionar ? partir() : passar(), escape: () => !$('alvo').hidden ? fecharAlvo() : escolher(null), v: () => b('virar') && ACOES.virar(), r: () => b('recuar') && ACOES.recuar(), q: () => teatro.girar(-1), e: () => teatro.girar(1), arrowleft: () => teatro.arrastar(70, 0), a: () => teatro.arrastar(70, 0), arrowright: () => teatro.arrastar(-70, 0), d: () => teatro.arrastar(-70, 0), arrowup: () => teatro.arrastar(0, 55), w: () => teatro.arrastar(0, 55), arrowdown: () => teatro.arrastar(0, -55), s: () => teatro.arrastar(0, -55), '+': () => teatro.zoom(1.2, innerWidth / 2, innerHeight / 2), m: verTudo, home: irParaMim, '-': () => teatro.zoom(1 / 1.2, innerWidth / 2, innerHeight / 2) }[k]; if (k === 'tab' && foco && foco.closest('#alvo')) return; if (f && f() !== false) e.preventDefault();
});
$('nevoa').onchange = e => { teatro.nevoa = e.target.checked; tudo(); }; $('sozinho').onchange = e => { e.target.blur(); if (e.target.checked && teatro.fase.posicionar) partir(); else if (e.target.checked && minhaVez()) { sel = null; fecharAlvo(); computador(); } }; $('ritmo').onchange = e => { teatro.veloz = +e.target.value; e.target.blur(); }; $('gira-e').onclick = () => teatro.girar(-1); $('gira-d').onclick = () => teatro.girar(1); $('ajuda').onclick = () => $('regras').showModal(); $('tudo').onclick = verTudo; $('outra').onclick = () => montagem.abrir();
$('opcoes').open = innerWidth > 1080; montagem.abrir(); window.batalha = { get E() { return E; }, teatro, cena, comecar, montagem, R };
