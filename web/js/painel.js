// Painel da direita: facção, província ou exército. As contas vêm do mesmo motor do servidor.
import { mercado, producao, dominio, temFixa, FIXA } from '../motor/economia.mjs';
import { contexto } from '../motor/contexto.mjs';
import { cabe, vagas } from '../motor/ordens/construir.mjs';
import { ocupadasPor, cercoNecessario, controle } from '../motor/guerra.mjs';
import { tropaDe, liberadas, ESPECIAIS, tecFeita } from '../motor/unidades.mjs';
import { casusBelli, SUBMISSAO_MIN } from '../motor/diplomacia.mjs';
import { vantagem } from '../motor/guerra.mjs';
import { CUSTO_ANEXAR } from '../motor/ordens/anexar.mjs';
import { REP } from '../motor/reputacao.mjs';
import { governante, linhaSucessao, regenteDe, atributosDe, visual, FAM, senhorDe, casaveis, quemMuda } from '../motor/familia.mjs';
// Família do governante: cônjuge, regente e linha de sucessão; cada nome abre o retrato
function familiaH(f) {
  const T = jogo.T, g = governante(T, f.id); if (!g) return '';
  const idade = p => JSON.parse(p.aparencia).age, cargo = p => JSON.parse(p.ficha).cargo ?? '', at = p => { const a = atributosDe(T, p); return a ? ` · mil ${a.apt_mil}, dip ${a.apt_dip}, adm ${a.apt_adm}` : ''; };
  const linha = (p, rot) => `<div class="item"><div class="cab"><span><b>${esc(p.nome)}</b><small>${rot}, ${idade(p)} ${idade(p) === 1 ? "ano" : "anos"}${p.estado === 'morto' ? ' (morto)' : ''}${at(p)}</small></span><button data-a="retrato" data-id="${p.id}">Retrato</button></div></div>`;
  const cj = T.personagem[g.conjuge], r = JSON.parse(g.ficha).sucedeu ? regenteDe(T, g) : null, herd = linhaSucessao(T, g).slice(0, 4);
  const pos = p => { const i = herd.indexOf(p); return i < 0 ? '' : i ? `${i + 1}º na sucessão` : JSON.parse(p.aparencia).sex === 'feminino' ? 'Herdeira' : 'Herdeiro'; }, vivoCj = cj && cj.estado === 'vivo' && cj !== r;
  return `<h3>Família</h3>${linha(g, 'Governante')}${r ? linha(r, 'Regente até a maioridade') : ''}${vivoCj ? linha(cj, ['Cônjuge', pos(cj)].filter(Boolean).join(', ')) : ''}` +
    (herd.length ? herd.filter(p => !(vivoCj && p === cj)).map(p => linha(p, pos(p))).join('') : '<p class="ruim">Sem herdeiro: se o governante morrer, um parente distante assume em crise e vassalos podem se separar.</p>') +
    `<p class="sub">A sucessão vai ao filho mais velho, depois aos irmãos, depois ao cônjuge. Menor de ${FAM.MAIORIDADE} anos governa sob regência do pai ou da mãe. As aptidões da facção são as de quem governa.</p>` +
    arvoreH(f) + personagensH(f);
}
// Árvore: dos mais antigos conhecidos da casa até os netos; cada pessoa com o cônjuge ao lado; mortos em cinza
function arvoreH(f) {
  const T = jogo.T, P = Object.values(T.personagem), da = p => p.faccao_id === f.id || JSON.parse(p.ficha).casa_de === f.id;
  const filhos = p => P.filter(x => x.pai === p.id || x.mae === p.id).sort((a, b) => JSON.parse(b.aparencia).age - JSON.parse(a.aparencia).age);
  const fi = p => JSON.parse(p.ficha), consorte = p => /^Consorte/.test(fi(p).cargo ?? '');
  const familia = P.filter(p => da(p) && !fi(p).entidade_id && (p.papel === 'governante' || fi(p).familia || fi(p).sucedeu || fi(p).familia_gerada));
  const raizes = familia.filter(p => !T.personagem[p.pai] && !T.personagem[p.mae]).sort((a, b) => consorte(a) - consorte(b) || (b.papel === 'governante') - (a.papel === 'governante') || a.id - b.id);
  const visto = new Set(), pessoa = p => `<button class="arv-p${p.estado === 'morto' ? ' morto' : ''}${p.papel === 'governante' && p.estado === 'vivo' ? ' gov' : ''}" data-a="retrato" data-id="${p.id}" title="Ver retrato">${esc(p.nome)}<small>${JSON.parse(p.aparencia).age}${p.estado === 'morto' ? ' †' : ''}</small></button>`;
  const no = p => { if (visto.has(p.id)) return ''; visto.add(p.id); const cj = T.personagem[p.conjuge]; if (cj) visto.add(cj.id); const fs = [...new Set([...filhos(p), ...(cj ? filhos(cj) : [])])];
    return `<li>${pessoa(p)}${cj ? ` <span class="arv-x">⚭</span> ${pessoa(cj)}` : ''}${fs.length ? `<ul>${fs.map(no).join('')}</ul>` : ''}</li>`; };
  const corpo = raizes.map(no).join('');
  return corpo ? `<details class="arvore"><summary>Árvore da família</summary><ul>${corpo}</ul><p class="sub">⚭ casados; † mortos; em destaque quem governa. Clique num nome para ver o retrato.</p></details>` : '';
}
// Todos os personagens vivos da facção: família, senhores dos vassalos, consortes vindos de fora e os criados à mão
function personagensH(f) {
  const T = jogo.T, vivos = Object.values(T.personagem).filter(p => p.faccao_id === f.id && p.estado === 'vivo'), mortos = Object.values(T.personagem).filter(p => p.faccao_id === f.id && p.estado === 'morto').length;
  const grupo = p => { const fi = JSON.parse(p.ficha); return p.papel === 'governante' ? 0 : fi.entidade_id ? 2 : fi.familia ? 1 : 3; }, NOMES = ['Governante', 'Família', 'Senhores dos vassalos', 'Outros'];
  const lista = vivos.sort((a, b) => grupo(a) - grupo(b) || a.id - b.id), g = [0, 1, 2, 3].map(i => lista.filter(p => grupo(p) === i)).map((l, i) => l.length ? `<h4>${NOMES[i]} (${l.length})</h4>` + l.map(p => { const fi = JSON.parse(p.ficha), at = atributosDe(T, p);
    return `<div class="item"><div class="cab"><span><b>${esc(p.nome)}</b><small>${esc(fi.cargo ?? '')}${fi.cargo ? ', ' : ''}${JSON.parse(p.aparencia).age} anos${at ? ` · mil ${at.apt_mil}, dip ${at.apt_dip}, adm ${at.apt_adm}` : ''}</small></span><button data-a="retrato" data-id="${p.id}">Retrato</button></div></div>`; }).join('') : '');
  return `<details class="personagens"><summary>Personagens da facção (${vivos.length} vivos${mortos ? `, ${mortos} mortos` : ''})</summary>${g.join('')}</details>`;
}
// resumo das fichas dos vassalos (fichas/vassalos/*.xlsx, levado ao jogo por scripts/26_vassalos_no_jogo.py)
let FICHA_VAS = {}; fetch('mapa/vassalos.json').then(r => r.ok ? r.json() : {}).then(j => { FICHA_VAS = j; }).catch(() => {});
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const num = x => Math.round(x).toLocaleString('pt-BR');
const sinal = x => `<span class="${x >= 0 ? 'bom' : 'ruim'}">${x >= 0 ? '+' : '−'}${num(Math.abs(x))}</span>`;
// conceitos explicados ao passar o mouse (como as dicas dos jogos da Paradox); os números vêm do motor
const CONCEITO = {
  'Centralização': 'Poder da coroa + aptidão administrativa × 0,5 + império × 0,3 + bônus (o Paço do governo dá +3). Soma-se à taxa no imposto de cada província do núcleo.',
  'Taxa base': 'Imposto base + aptidão administrativa × 0,2 + bônus. Com a centralização, é a porcentagem cobrada da população do núcleo.',
  'Reputação': 'Barateia toda a diplomacia: custo × (1 − reputação). Abaixo de −10% os NPCs recusam propostas. Volta 5% do caminho até a da ficha a cada turno.',
  'Disciplina': 'Base 100 + aptidão militar + bônus. Multiplica a força dos exércitos nas batalhas do mapa.',
  'Reservas': '1% da população do núcleo menos os soldados já em armas: o limite para recrutar tropas regulares.',
  "Esprit d'corps": 'Multiplica a força nas batalhas do mapa (÷ 100).',
  'Marcha': 'Velocidade dos exércitos no mapa.',
  'Choque': 'A média de choque, fogo e manobra (÷ 100) multiplica a força nas batalhas do mapa.', 'Fogo': 'A média de choque, fogo e manobra (÷ 100) multiplica a força nas batalhas do mapa.', 'Manobra': 'A média de choque, fogo e manobra (÷ 100) multiplica a força nas batalhas do mapa.',
  'Cerco': 'Acelera os cercos que os seus exércitos fazem: a defesa da província é dividida por Cerco ÷ Fortificações de quem defende.',
  'Fortificações': 'Atrasa os cercos inimigos nas suas províncias. O Castelo soma 5.',
  'Logística': 'Ainda não pesa nas batalhas do mapa.', 'Coesão': 'Ainda não pesa nas batalhas do mapa.', 'Iniciativa': 'Ainda não pesa nas batalhas do mapa.',
  'Impostos': 'Para cada província do núcleo não ocupada: população × (centralização + taxa) ÷ 100 × (1 + bônus de prosperidade).',
  'Estabilidade': 'População do núcleo × 0,2 × (1 − desconto de estabilidade) × (1 + bônus). Paço e Templos reduzem.',
  'Vassalagem': 'Custo diplomático de manter os vassalos de domínio, com o desconto da reputação.',
  'Tributos dos vassalos': 'O que os vassalos de domínio pagam por turno.', 'Matérias-primas': 'Valor do que as províncias do núcleo não ocupadas extraem por turno.',
  'Prosperidade': 'Riqueza local, de 1 a 10: aumenta os impostos e o crescimento. Ainda não muda sozinha.',
  'Exploração': 'Quanto a matéria-prima da província é explorada, de 0 a 6. Subir custa ouro e turnos.',
  'Nível de vassalagem': 'Multiplica o tributo que o vassalo paga ao suserano (a tecnologia pode aumentá-lo).',
  'Ocupadas pelo inimigo': 'Não pagam imposto nem produzem até serem retomadas ou a guerra acabar.'
};
const dl = ls => `<dl>${ls.map(([a, b, t]) => { const d = CONCEITO[a]; return `<dt class="${t ? 'total' : ''}${d ? ' conceito' : ''}"${d ? ` title="${esc(d)}" tabindex="0"` : ''}>${a}</dt><dd class="${t ? 'total' : ''}">${b}</dd>`; }).join('')}</dl>`;
const TERRA = ['Infantaria leve', 'Infantaria pesada', 'Cavalaria leve', 'Cavalaria pesada'];

export function criarPainel(el, jogo) {
  const ctx = () => contexto(jogo.base, jogo.estado), prim = (f, k) => jogo.lista('primitivo').find(p => p.faccao_id === f && p.chave === k)?.valor;
  // o rosto de quem governa; enquanto o desenho não carrega, fica o quadro vazio do mesmo tamanho
  const rosto = f => { if (!f) return ''; const p = 'senhor' in f ? f.senhor : jogo.retratos?.daFaccao(f.id), n = esc(p?.nome ?? f.governante ?? ''); return `<button class="rosto" data-a="retrato" data-id="${p?.id ?? ''}" aria-label="Ver retrato de ${n}" title="Ver e editar o retrato">${p ? jogo.retratos.html(p) : ''}</button>`; };
  const cab = (t, sub, fechar = true, f = null) => `<div class="cab">${rosto(f)}<div class="titulo"><h2>${esc(t)}</h2><div class="sub">${sub}</div></div><div class="botoes-cab">${hist.length ? '<button data-a="atras" title="Voltar ao painel anterior (tecla Backspace)" aria-label="Voltar ao painel anterior">←</button>' : ''}${fechar ? '<button data-a="fechar" aria-label="Fechar" title="Fechar (Esc)">Fechar</button>' : ''}</div></div>`;
  // histórico do painel: cada troca guarda a anterior; ← volta (como nas janelas da Paradox)
  const hist = []; let ultimo = null, voltando = false;
  function atras() {
    const v = hist.pop(); if (!v) return; voltando = true;
    if (v.exercito && jogo.T.exercito[v.exercito]) jogo.selecionarExercito(v.exercito); else if (!v.nivel || !jogo.T.provincia[v.selP]) jogo.selecionar(0); else { jogo.exercito = 0; jogo.mirar(false); jogo.marcar(v.nivel, v.selP); mostrar(); }
    voltando = false;
  }
  jogo.painelAtras = atras;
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
  // ---------- diplomacia: relações da facção mostrada; se não é a sua, também o que você pode fazer com ela
  const TR = { alianca: 'Aliança', defensiva: 'Aliança defensiva', comercio: 'Acordo comercial', paz: 'Paz', casamento: 'Casamento real' };
  const fn = id => `<button class="link" data-a="pais" data-id="${id}">${esc(jogo.T.faccao[id]?.nome ?? '?')}</button>`;
  const dipB = (rot, d, forte) => `<button ${forte ? 'class="forte" ' : ''}data-a="dip" data-d="${esc(JSON.stringify(d))}">${rot}</button>`;
  // paz: branca sempre; exigir só se você ocupa algo dele; ceder só se ele ocupa algo seu
  function pazes(eu, outro) {
    const T = jogo.T, meu = ocupadasPor(T, outro, eu).length, dele = ocupadasPor(T, eu, outro).length, pv = k => k === 1 ? '1 província' : `${k} províncias`;
    return `<small>Placar: você ocupa ${pv(meu)} dele; ele ocupa ${pv(dele)} suas (capitais não contam).</small><div class="acoes">${dipB('Paz branca', { acao: 'propor', alvo: outro, tipo: 'paz', termos: 'branca' })}` +
      (meu ? dipB(`Paz exigindo ${pv(meu)}`, { acao: 'propor', alvo: outro, tipo: 'paz', termos: 'exigir' }, 1) : '') + (dele ? dipB(`Paz cedendo ${pv(dele)}`, { acao: 'propor', alvo: outro, tipo: 'paz', termos: 'ceder' }) : '') + (tecFeita(T, eu, 'DIP-17') && vantagem(T, eu, outro) >= SUBMISSAO_MIN ? dipB('Paz exigindo submissão (vira seu vassalo)', { acao: 'propor', alvo: outro, tipo: 'paz', termos: 'submissao' }, 1) : '') + '</div>' + (tecFeita(T, eu, 'DIP-17') ? `<small>Submissão: exige vantagem ${SUBMISSAO_MIN} (província ocupada vale 1, capital 3); você tem ${vantagem(T, eu, outro)}.</small>` : '');
  }
  const porTurno = (g, r) => `<small>${g ? `Gasto ${num(g)}` : 'Sem gasto'}${r ? `, renda ${num(r)}` : ''} por turno</small>`;
  // quanto cada relação custaria por turno à facção f (mesma conta do motor)
  function custoRel(f, tipo) {
    const R = jogo.base.regra, F = jogo.T.faccao[f], dip = jogo.lista('modificador').filter(m => m.faccao_id === f && m.alvo === 'DIP').reduce((s, m) => s + m.valor, 0);
    return jogo.eco[f].populacao * (R[`DIP_${tipo}`] ?? 0) * (1 - (F.reputacao ?? 0)) * Math.max(0, 1 + dip);
  }
  function diplomacia(fid) {
    const T = jogo.T, e = jogo.eco[fid], minha = fid === jogo.eu, eu = jogo.eu, nome = esc(T.faccao[fid].nome);
    const linha = x => {
      const o = fn(x.outro); let t, b = '';
      if (x.tipo === 'vassalagem') { t = x.papel === 'vassalo' ? `Vassalo de ${o}` : `Suserano de ${o}`; if (minha && x.papel === 'suserano') b = dipB('Libertar', { acao: 'romper', id: x.id }); }
      else if (x.tipo === 'guerra') { t = `Em guerra com ${o}<small>${x.papel === 'atacante' ? 'Declarou a guerra' : 'Foi atacado'}</small>`; if (minha) return `<div class="item rel-guerra">${t}${porTurno(x.gasto, x.renda)}${pazes(fid, x.outro)}</div>`; }
      else if (x.tipo === 'rival') { t = x.papel === 'declarou' ? `Rival declarado: ${o}` : `${o} o declarou rival`; if (minha && x.papel === 'declarou') b = dipB('Desfazer', { acao: 'romper', id: x.id }); }
      else if (x.tipo === 'casamento') { const r = jogo.T.relacao[x.id], tm = JSON.parse(r?.termos ?? '{}'), P = jogo.T.personagem; t = `Laço de casamento com ${o}<small>${esc(P[tm.de]?.nome ?? '?')} ⚭ ${esc(P[tm.para]?.nome ?? '?')}</small>`; }
      else { t = `${TR[x.tipo]} com ${o}`; if (minha) b = dipB('Romper', { acao: 'romper', id: x.id }); }
      return `<div class="item rel-${x.tipo}"><div class="cab"><span>${t}${porTurno(x.gasto, x.renda)}</span>${b}</div></div>`;
    };
    const props = jogo.lista('relacao').filter(r => r.situacao === 'proposta' && (r.a === fid || r.b === fid)).map(r => {
      const de = r.proposta_por, para = de === r.a ? r.b : r.a, prazo = (jogo.base.regra.TURNOS_PROPOSTA ?? 3) - (jogo.estado.turno - r.desde);
      const tm = r.tipo === 'paz' && JSON.parse(r.termos ?? '{}'), k = tm?.provincias?.length ?? 0, pv = k === 1 ? '1 província' : `${k} províncias`;
      const paz = !tm ? '' : tm.tipo === 'exigir' ? `, exigindo ${pv} de ${fn(para)}` : tm.tipo === 'ceder' ? `, cedendo ${pv} a ${fn(para)}` : ' branca';
      const t = r.tipo === 'vassalagem' ? (de === r.a ? `${fn(r.a)} oferece-se como vassalo de ${fn(r.b)}` : `${fn(r.b)} exige que ${fn(r.a)} seja seu vassalo`) : r.tipo === 'paz' ? `${fn(de)} propõe a paz a ${fn(para)}${paz}` : r.tipo === 'casamento' ? (() => { const tm = JSON.parse(r.termos ?? '{}'), P = jogo.T.personagem; return `${fn(de)} propõe a ${fn(para)} o casamento de ${esc(P[tm.de]?.nome ?? '?')} com ${esc(P[tm.para]?.nome ?? '?')}`; })() : `${fn(de)} propõe ${TR[r.tipo].toLowerCase()} a ${fn(para)}`;
      const b = minha && para === fid ? `<div class="acoes">${dipB('Aceitar', { acao: 'aceitar', id: r.id }, 1)}${dipB('Recusar', { acao: 'recusar', id: r.id })}</div>` : `<small>${T.faccao[para]?.npc ? 'O NPC responde quando o turno passar' : `Esperando resposta${prazo > 0 ? ` (caduca em ${prazo === 1 ? '1 turno' : `${prazo} turnos`})` : ''}`}</small>`;
      return `<div class="item rel-proposta">${t}${b}</div>`;
    });
    let h = `<h3>Diplomacia</h3>` + (e.relacoes.length || props.length ? e.relacoes.map(linha).join('') + props.join('') : `<p class="sub">${nome} não tem relações com outras facções.</p>`);
    if (e.diplomacia || e.tributo_suserano) h += dl([['Gastos diplomáticos com facções', num(e.diplomacia)], ...(e.tributo_suserano ? [['Tributo ao suserano', num(e.tributo_suserano)]] : [])]);
    if (minha) return h + `<p class="sub">Para agir com outra facção, clique no país dela no mapa ou na lista "Relações entre facções".</p>`;
    // o que a facção em jogo pode fazer com esta
    const tem = t => jogo.lista('relacao').some(r => r.situacao === 'ativa' && r.tipo === t && ((r.a === eu && r.b === fid) || (r.a === fid && r.b === eu)));
    const susDe = f => jogo.lista('relacao').find(r => r.situacao === 'ativa' && r.tipo === 'vassalagem' && r.a === f)?.b, aliado = tem('alianca') || tem('defensiva'), rival = jogo.lista('relacao').some(r => r.situacao === 'ativa' && r.tipo === 'rival' && r.a === eu && r.b === fid);
    const bs = tem('guerra') ? [pazes(eu, fid)] : [
      !aliado && susDe(fid) !== eu && dipB('Declarar guerra', { acao: 'declarar', alvo: fid, tipo: 'guerra' }),
      !aliado && !rival && dipB('Propor aliança', { acao: 'propor', alvo: fid, tipo: 'alianca' }),
      !aliado && !rival && dipB('Propor aliança defensiva', { acao: 'propor', alvo: fid, tipo: 'defensiva' }),
      !tem('comercio') && dipB('Propor acordo comercial', { acao: 'propor', alvo: fid, tipo: 'comercio' }),
      !aliado && !rival && dipB('Declarar rival', { acao: 'declarar', alvo: fid, tipo: 'rival' }),
      !susDe(fid) && susDe(eu) !== fid && dipB('Exigir vassalagem', { acao: 'propor', alvo: fid, tipo: 'suserano' }),
      !susDe(eu) && susDe(fid) !== eu && dipB('Oferecer-se como vassalo', { acao: 'propor', alvo: fid, tipo: 'vassalo' })].filter(Boolean);
    const renda = (jogo.base.regra.RENDA_COMERCIO ?? 0) * jogo.eco[fid].materias, c = t => num(custoRel(eu, t));
    const dadas = pend().filter(o => ['diplomacia', 'presente'].includes(o.tipo) && JSON.parse(o.dados).alvo === fid).map(o => `<div class="item"><div class="cab"><span>${esc(o.descricao)}<small>Vale quando o turno passar</small></span><button data-a="cancelar" data-id="${o.id}">Cancelar</button></div></div>`).join('');
    const cb = !tem('guerra') && casusBelli(jogo.base, T, eu, fid), pts = x => Math.round(-x * 100);
    const guerraTxt = tem('guerra') ? '' : `<p class="sub">${cb ? `Casus belli: <b>${esc(cb.nome)}</b>. Declarar guerra custa ${pts(REP.GUERRA_CB)} ponto de reputação.` : `Sem casus belli: declarar guerra custa ${pts(rival ? REP.GUERRA_RIVAL : REP.GUERRA)} pontos de reputação.`}</p>`;
    const presente = tecFeita(T, eu, 'DIP-23') ? `<div class="acao"><input id="pr-valor" type="number" min="1000" step="1000" value="${Math.max(1000, Math.round(jogo.eco[fid].rendimentos * 0.05 / 1000) * 1000)}" aria-label="Valor do presente"><button data-a="presente" data-id="${fid}">Mandar presente</button></div><p class="sub">Cada 5% da renda de um turno dele (${num(jogo.eco[fid].rendimentos * 0.05)}) vale 1 ponto de reputação para você, até 3 por presente.</p>` : '';
    const meus = casaveis(T, eu), deles = casaveis(T, fid), herd = f => { const g = governante(T, f); return g && linhaSucessao(T, g)[0]; }, hs = [herd(eu), herd(fid)];
    const op = l => l.map(p => `<option value="${p.id}">${esc(p.nome)} (${JSON.parse(p.aparencia).age}${p.papel === 'governante' ? ', governante' : hs.includes(p) ? `, ${JSON.parse(p.aparencia).sex === 'feminino' ? 'herdeira' : 'herdeiro'}` : ''})</option>`).join('');
    const casamento = tem('guerra') ? '' : `<h4>Casamento real</h4>` + (meus.length && deles.length ? `<div class="acao"><select id="cs-de" aria-label="Da sua corte">${op(meus)}</select> ⚭ <select id="cs-para" aria-label="Da corte de ${nome}">${op(deles)}</select><button data-a="casamento" data-id="${fid}">Propor casamento</button></div>` +
      `<p class="sub">Quem não governa vai viver na corte do outro (entre dois que não governam, vai o da corte de ${nome}). Casamento dá +1 ponto de reputação aos dois lados e cria um laço: declarar guerra a parentes custa mais ${Math.round(-REP.GUERRA_PARENTE * 100)} pontos. ${T.faccao[fid].npc ? 'O NPC não entrega o herdeiro.' : ''}</p>` : `<p class="sub">${meus.length ? `${nome} não tem ninguém solteiro e adulto.` : 'Sua corte não tem ninguém solteiro e adulto.'}</p>`);
    return h + `<h3>Sua diplomacia com ${nome}</h3>${dadas}<div class="acoes">${bs.join('')}</div>${guerraTxt}${presente}${casamento}` +
      `<p class="sub">Custo por turno para ${esc(T.faccao[eu].nome)}: aliança ${c('ALIANCA')}, defensiva ${c('DEFENSIVA')}, comércio ${c('COMERCIO')} (rende ${num(renda)}), rivalidade ${c('RIVAL')}, guerra ${c('GUERRA')}. ` +
      `${T.faccao[fid].npc ? 'É NPC: responde quando o turno passar; aceita comércio e alianças de quem não é seu rival nem tem reputação abaixo de −10%, pesa o placar para a paz e nunca aceita virar vassalo.' : 'É jogador: a proposta espera a resposta dele.'} A guerra chama os aliados dos dois lados.</p>`;
  }
  // ---------- levas: milícia do núcleo e dos vassalos
  function levas(f, e, minha) {
    const ordens = pend().filter(o => o.tipo === 'convocar'), livres = e.levas_inf + e.levas_cav, P = k => prim(f, k) ?? 0;
    // as ordens pendentes já contam: o que falta convocar desconta o que está na fila
    const fila = ordens.reduce((s, o) => { const d = JSON.parse(o.dados); return [s[0] + (d.inf ?? 0), s[1] + (d.cav ?? 0)]; }, [0, 0]), li = Math.max(0, e.levas_inf - fila[0]), lc = Math.max(0, e.levas_cav - fila[1]);
    const campo = (id, max, rot, custo) => `<label class="sub" style="display:block;margin:4px 0">${rot} (até ${num(max)}, ${num(custo)} por homem por turno)<br><input id="${id}" type="number" min="0" max="${max}" step="100" value="0" style="width:120px"> <button data-a="lv-max" data-id="${max}" data-c="${id}">Tudo</button></label>`;
    return `<h3>Levas</h3>` + dl([['Infantaria (núcleo e vassalos)', num(e.levies_inf + e.levies_inf_vas)], ['Cavalaria (núcleo e vassalos)', num(e.levies_cav + e.levies_cav_vas)], ['Convocadas', num(e.levas_inf_mob + e.levas_cav_mob)], ['Por convocar', num(livres)], ...(e.manut_levas ? [['Manutenção das convocadas', num(e.manut_levas)]] : [])]) +
      (!minha ? '' : (ordens.length ? `<p class="sub">Na fila: ${num(fila[0])} de infantaria e ${num(fila[1])} de cavalaria, que se reúnem na capital quando o turno passar (cancele na lista de ordens).</p>` : '') +
        (li + lc >= 100 ? campo('lv-inf', li, 'Infantaria', P('MANUT_MIL_INF')) + campo('lv-cav', lc, 'Cavalaria', P('MANUT_MIL_CAV')) + `<p class="sub" id="lv-custo">Escolha quantos homens convocar (mínimo 100 no total).</p><button class="forte" data-a="convocar">Convocar as levas</button>` : '<p class="sub">Não há levas por convocar.</p>'));
  }
  // ---------- abas do país, como a janela de país dos jogos da Paradox; a escolhida fica guardada
  const ABAS = [['resumo', 'Resumo'], ['dominios', 'Domínios'], ['diplomacia', 'Diplomacia'], ['militar', 'Militar'], ['corte', 'Corte']];
  let aba = (() => { try { return localStorage.getItem('lsc.aba') || 'resumo'; } catch { return 'resumo'; } })();
  const abaAtual = () => ABAS.some(a => a[0] === aba) ? aba : 'resumo';
  jogo.abrirAba = (a, fid) => { aba = a; try { localStorage.setItem('lsc.aba', a); } catch {} if (fid && fid !== jogo.eu) jogo.verPais(fid); else if (fid) { jogo.selecionar(0); } mostrar(); el.scrollTop = 0; };
  // marcas nas abas: o que pede atenção ali
  function abasH(f, minha) {
    const T = jogo.T, R = jogo.lista('relacao'), g = governante(T, f.id), e = jogo.eco[f.id];
    const marca = {
      diplomacia: R.filter(r => r.situacao === 'proposta' && (r.proposta_por === f.id ? false : (r.a === f.id || r.b === f.id))).length + R.filter(r => r.tipo === 'guerra' && r.situacao === 'ativa' && (r.a === f.id || r.b === f.id)).length,
      militar: jogo.lista('exercito').filter(x => x.faccao_id === f.id).length,
      corte: g && !linhaSucessao(T, g).length ? '!' : 0,
      resumo: minha ? pend().length : 0,
      dominios: e.ocupadas ? '!' : 0
    };
    return `<div class="abas-pais" role="tablist">${ABAS.map(([k, n]) => `<button role="tab" data-a="aba" data-k="${k}" aria-selected="${abaAtual() === k}">${n}${marca[k] ? `<i class="${marca[k] === '!' ? 'urg' : ''}">${marca[k]}</i>` : ''}</button>`).join('')}</div>`;
  }
  // 1º clique: o país inteiro (sem clique: a facção em jogo)
  function faccao(fid = jogo.eu) {
    const f = jogo.T.faccao[fid], e = jogo.eco[f.id], minha = fid === jogo.eu, doms = jogo.lista('entidade').filter(x => x.faccao_id === fid).sort((a, b) => (a.tipo === 'núcleo' ? -1 : 0) - (b.tipo === 'núcleo' ? -1 : 0) || a.nome.localeCompare(b.nome)), obras = jogo.lista('obra').filter(o => o.faccao_id === f.id), ex = jogo.lista('exercito').filter(x => x.faccao_id === f.id);
    const lista = doms.map(d => { const c = dominio(jogo.base, jogo.estado, d.id); return `<div class="item"><div class="cab"><span><b>${esc(d.tipo === 'núcleo' ? `Núcleo: ${d.nome}` : d.nome)}</b><small>${d.tipo === 'núcleo' ? `${c.provincias} províncias, ${num(c.populacao)} hab.` : `Vassalo · ${c.provincias} províncias, ${num(c.populacao)} hab. · tributo ${num(c.tributo)}`}</small></span><button data-a="dominio" data-id="${d.id}">Ver</button></div></div>`; }).join('');
    const abas = {
      resumo: () => (minha ? ordens() : '') + `<h3>Estado</h3>` + dl([['Províncias, com vassalos', e.provincias], ...(e.ocupadas ? [['Ocupadas pelo inimigo', `<span class="ruim">${e.ocupadas}</span>`]] : []), ['População do núcleo', num(e.populacao)], ['População dos vassalos', num(e.populacao_vassalos)], ['Centralização', e.centralizacao.toLocaleString('pt-BR')], ['Reputação', `${Math.round((f.reputacao ?? 0) * 100)}%${f.reputacao_base != null && Math.round(f.reputacao_base * 100) !== Math.round((f.reputacao ?? 0) * 100) ? `<small> (volta aos poucos para ${Math.round(f.reputacao_base * 100)}%)</small>` : ''}`], ['Taxa base', e.taxa.toLocaleString('pt-BR', { maximumFractionDigits: 1 })], ['Disciplina', num(e.disciplina)], ['Reservas', num(e.reservas)]]) + `<h3>Tesouro</h3>${grafico(f.id)}` + `<h3>Contas do turno</h3>` + dl([['Impostos', num(e.impostos)], ['Matérias-primas', num(e.materias) + (e.mercados ? `<small> (${num(e.mercados)} dos mercados)</small>` : '')], ['Lucro das construções', num(e.construcoes)], ['Tributos dos vassalos', num(e.tributos)], ['Comércio dos vassalos', num(e.comercio_vassalos)], ...[['Acordos comerciais', e.comercio_acordos], ['Tributo de facções vassalas', e.tributo_faccoes], ['Subsídio do suserano', e.subsidio_suserano]].filter(x => x[1]).map(([a, b]) => [a, num(b)]), ['Rendimentos', num(e.rendimentos), 1], ['Estabilidade', num(e.estabilidade)], ['Vassalagem', num(e.vassalagem)], ...[['Diplomacia com facções', e.diplomacia], ['Tributo ao suserano', e.tributo_suserano]].filter(x => x[1]).map(([a, b]) => [a, num(b)]), ['Exércitos e levas', num(e.exercito)], ...(e.manut_fixas ? [['Construções fixas', num(e.manut_fixas)]] : []), ['Gastos', num(e.gastos), 1], ['Lucro', sinal(e.lucro), 1]]) + `<h3>Tecnologia</h3>${pesquisa(f.id)}`,
      dominios: () => `<h3>${doms.length > 1 ? `Domínios (${doms.length})` : 'Domínio'}</h3>${lista}` + (obras.length ? `<h3>Obras</h3>${obras.map(o => `<div class="item"><button data-a="ir" data-id="${o.provincia_id}" style="float:right">Ver</button>${({ explorar: 'Exploração', construir: 'Construção nova', melhorar: 'Melhoria' })[o.tipo]} em ${esc(jogo.base.prov[o.provincia_id].nome)}<small>${o.turnos_restantes === 1 ? 'Falta 1 turno' : `Faltam ${o.turnos_restantes} turnos`}</small></div>`).join('')}` : ''),
      diplomacia: () => diplomacia(f.id),
      militar: () => `<h3>Militar</h3>` + dl([["Esprit d'corps", num(e.esprit)], ['Marcha', num(e.marcha)], ['Logística', num(e.logistica)], ['Choque', num(e.choque)], ['Fogo', num(e.fogo)], ['Manobra', num(e.manobra)], ['Coesão', num(e.coesao)], ['Iniciativa', num(e.iniciativa)], ['Cerco', num(e.cerco)], ['Fortificações', num(e.fortificacoes)]]) + levas(f.id, e, minha) + (ex.length ? `<h3>Exércitos</h3>${ex.map(x => `<div class="item"><div class="cab"><span><b>${esc(x.nome)}</b><small>${num(x.efetivo)} de ${esc(x.tipo)}${x.leva ? ' (levas)' : ''}, em ${esc(jogo.base.prov[x.provincia_id].nome)}</small></span><button data-a="exercito" data-id="${x.id}">Ver</button></div></div>`).join('')}` : ''),
      corte: () => familiaH(f)
    };
    return cab(f.nome, `${f.npc ? 'NPC · ' : ''}${esc(f.rank)}<br>${esc(f.governante)}`, !minha || jogo.nivel === 1, f) + `<p class="sub">${jogo.nivel === 1 ? 'País selecionado. Clique de novo no mapa para ver o domínio; mais uma vez, a província.' : 'Clique numa província: o 1º clique mostra o país, o 2º o domínio (núcleo ou vassalo) e o 3º a província.'}</p>` + abasH(f, minha) + abas[abaAtual()]();
  }
  // 2º clique: o domínio, isto é, o núcleo de uma facção ou um de seus vassalos
  function dominioP(eid) {
    const T = jogo.T, d = T.entidade[eid], f = T.faccao[d.faccao_id], c = dominio(jogo.base, jogo.estado, eid), vas = d.tipo !== 'núcleo';
    const bens = Object.entries(c.bens).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([b, n]) => `${esc(b)} (${n})`).join(', ');
    let h = cab(d.nome, `${f ? `<i style="display:inline-block;width:10px;height:10px;background:${f.cor};border:1px solid #24130f"></i> ` : ''}${vas ? `Vassalo de ${esc(f?.nome ?? '—')}` : `Núcleo de ${esc(f.nome)}`}`, true, vas ? { senhor: senhorDe(jogo.T, eid) } : f);
    h += `<p class="sub">Domínio selecionado. Clique de novo numa província dele para ver a província.</p>`;
    h += dl([['População', num(c.populacao)], ['Províncias', c.provincias], ['Cidades', c.cidades.length], ['Construções', c.construcoes], ['Principais matérias-primas', bens || '—']]);
    if (!f) return h;
    const sr = vas && senhorDe(T, eid);
    if (sr) { const at = atributosDe(T, sr), fi = JSON.parse(sr.ficha); h += `<h3>Senhor do domínio</h3><div class="item"><div class="cab"><span><b>${esc(sr.nome)}</b><small>${esc(fi.cargo ?? '')}, ${JSON.parse(sr.aparencia).age} anos${at ? ` · mil ${at.apt_mil}, dip ${at.apt_dip}, adm ${at.apt_adm}` : ''}</small></span><button data-a="retrato" data-id="${sr.id}">Retrato</button></div></div>`; }
    const fv = vas && FICHA_VAS[d.nome];
    if (fv) h += `<h3>Governo</h3>` + dl([['Governante', esc(fv.governante)], ['Rank', esc(fv.rank)], ['Governo', esc(fv.governo)], ['Aptidões (mil./dip./adm.)', `${fv.apt_mil} / ${fv.apt_dip} / ${fv.apt_adm}`], ['Tesouro (ficha)', num(fv.tesouro)]]) + `<p class="sub">Ficha completa: fichas/vassalos/Ficha - ${esc(d.nome)}.xlsx. O laço com o suserano é o tributo abaixo.</p>`;
    if (vas && f.id === jogo.eu && tecFeita(jogo.T, jogo.eu, 'DIP-18')) h += `<p><button data-a="anexar" data-id="${eid}">Anexar ao núcleo por ${num(c.populacao * CUSTO_ANEXAR)}</button></p><p class="sub">As províncias passam ao núcleo: deixam de pagar tributo e custo de vassalagem, passam a pagar imposto e a contar nas levas.</p>`;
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
    if (f) {
      const k = controle(T, id), sitiantes = jogo.lista('exercito').filter(x => x.provincia_id === id && x.faccao_id !== k && jogo.lista('relacao').some(r => r.tipo === 'guerra' && r.situacao === 'ativa' && ((r.a === x.faccao_id && r.b === k) || (r.b === x.faccao_id && r.a === k))));
      const nec = cercoNecessario(ctx(), id), fx = T.cidade[id]?.fixas ?? '';
      if (p.ocupante) h += `<p class="ruim"><b>Ocupada por ${esc(T.faccao[p.ocupante]?.nome)}.</b> Não paga imposto nem produz para ${esc(f.nome)} até ser retomada ou a guerra acabar.</p>`;
      if (p.cerco > 0) h += `<p class="ruim">Sob cerco de ${esc([...new Set(sitiantes.map(x => T.faccao[x.faccao_id].nome))].join(', ') || '?')}: ${p.cerco.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} de ${nec.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}.</p>`;
      h += `<p class="sub">Defesa contra cerco: ${nec.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} turnos-base${/Muralhas|Castelo/.test(fx) ? ` (${[/Muralhas/.test(fx) && 'muralhas', /Castelo/.test(fx) && 'castelo'].filter(Boolean).join(' e ')})` : ''}, divididos pelo Cerco de quem ataca sobre as Fortificações de quem defende.</p>`;
    }
    h += `<h3>${esc(p.bem)}</h3>` + dl([['Exploração', `${p.exploracao}. ${b.nivelE[p.exploracao].nome}`], ['Produção por turno', `${num(un)} un.`], ['Valor', num(un * b.bem[p.bem].preco)]]);
    const ob = jogo.lista('obra').filter(o => o.provincia_id === id), oe = ob.find(o => o.tipo === 'explorar'), dada = pend().some(o => o.tipo === 'explorar' && JSON.parse(o.dados).provincia === id);
    if (minha && p.exploracao < 6) { const n = b.nivelE[p.exploracao + 1], custo = n.custo * b.bem[p.bem].preco / prim(jogo.eu, 'PRECO_REF_EXPLORACAO'); h += oe ? `<p class="sub">Em obra: ${oe.turnos_restantes} turno(s) para o próximo nível.</p>` : dada ? '<p class="sub">Melhoria ordenada para este turno.</p>' : `<button data-a="explorar" data-id="${id}">Subir para ${n.nome}: ${num(custo)}, ${n.turnos} turno(s)</button>`; }
    const c = T.cidade[id];
    if (c) {
      const provs = jogo.lista('provincia').filter(x => x.entidade_id === p.entidade_id), ids = new Set(provs.map(x => x.id)), cons = jogo.lista('construcao').filter(x => ids.has(x.cidade_id)), P = f && { PRODUCAO_POR_MIL: pm, PREMIO_IMPORTACAO: prim(f.id, 'PREMIO_IMPORTACAO') }, m = mercado(b, provs, cons, P), max = b.rank[c.rank].nivel_max;
      h += `<h3>${esc(c.nome === q.nome ? 'Cidade' : c.nome)}</h3><p class="sub">${esc(c.rank)}, ${num(c.populacao)} habitantes.</p>`;
      if (c.fixas) h += `<div class="fixas">${c.fixas.split(', ').map(n => `<div class="item"><b>${esc(n)}</b><small>${esc(b.fixa[n]?.efeito ?? '')}${n === 'Porto' ? ' (ainda sem efeito: não há exportação nem estaleiro)' : n === 'Mercado' ? ' (o acesso a mercado ainda não existe)' : ''}${p.ocupante ? '. Sem efeito enquanto ocupada.' : e.tipo !== 'núcleo' ? '. Sem efeito em vassalo.' : ''}</small></div>`).join('')}</div>`;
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
      if (nucleo) h += `<h3>Recrutar</h3><p class="sub">Reservas: ${num(jogo.eco[jogo.eu].reservas)} homens</p><div class="acao"><select id="tropa" aria-label="Tipo de tropa">${(() => { const meu = Object.fromEntries(jogo.lista('tropa').filter(t => t.faccao_id === jogo.eu && t.ramo === 'Terra').map(t => [t.tipo, t])), q = temFixa(jogo.T, id, 'Quartel') ? 1 - FIXA.QUARTEL_RECRUTA : 1; return [...TERRA, ...liberadas(jogo.T, jogo.eu)].map(n => tropaDe(meu, n)).filter(Boolean).map(t => `<option value="${esc(t.tipo)}">${esc(t.tipo)} (${num(t.recrutamento * q)} por soldado${t.especial ? `, força ×${t.especial.fator.toLocaleString('pt-BR')} de ${t.especial.base.toLowerCase()}` : ''})</option>`).join(''); })()}</select><input id="qtd" type="number" min="100" step="100" value="500" aria-label="Soldados"><button data-a="recrutar" data-id="${id}">Recrutar</button></div>${Object.keys(ESPECIAIS).length > liberadas(jogo.T, jogo.eu).length ? `<p class="sub">Tropas especiais (alabardeiros, besteiros, gendarmes…) aparecem aqui quando a tecnologia militar delas é concluída.</p>` : ''}`;
    }
    const ex = jogo.lista('exercito').filter(x => x.provincia_id === id); if (ex.length) h += `<h3>Exércitos aqui</h3>${ex.map(x => `<div class="item"><div class="cab"><span>${esc(x.nome)}<small>${num(x.efetivo)} de ${esc(x.tipo)}, ${esc(T.faccao[x.faccao_id].nome)}</small></span><button data-a="exercito" data-id="${x.id}">Ver</button></div></div>`).join('')}`;
    return h + ordens();
  }
  function exercito(id) {
    const x = jogo.T.exercito[id], f = jogo.T.faccao[x.faccao_id], rota = JSON.parse(x.rota), t = jogo.lista('tropa').find(k => k.faccao_id === f.id && k.tipo === x.tipo);
    const manut = x.leva ? x.efetivo * (prim(f.id, /cavalaria/i.test(x.tipo) ? 'MANUT_MIL_CAV' : 'MANUT_MIL_INF') ?? 0) : x.efetivo * (t?.manutencao ?? 0), fora = pend().some(o => o.tipo === 'desmobilizar' && JSON.parse(o.dados).exercito === id);
    return cab(x.nome, `${esc(f.nome)}<br>${esc(f.governante)}`, true, f) + dl([['Efetivo', num(x.efetivo)], ['Tropa', esc(x.tipo) + (x.leva ? ' (levas, milícia)' : '')], ['Posição', esc(jogo.base.prov[x.provincia_id].nome)], ['Manutenção por turno', num(manut)], ['Destino', rota.length ? esc(jogo.base.prov[rota.at(-1)].nome) : 'parado']]) +
      (x.leva && x.faccao_id === jogo.eu ? (fora ? '<p class="sub">Desmobilização ordenada: os homens voltam para casa quando o turno passar.</p>' : '<div class="acoes"><button data-a="desmob" data-id="' + id + '">Desmobilizar as levas</button></div>') : '') +
      (x.faccao_id === jogo.eu ? (() => { const o = pend().find(o => o.tipo === 'mover' && JSON.parse(o.dados).exercito === id), r = o && jogo.rota(id, JSON.parse(o.dados).destino);
        return (r ? `<p>Marcha ordenada para <b>${esc(jogo.base.prov[JSON.parse(o.dados).destino].nome)}</b>: ${r.turnos === 1 ? '1 turno' : `${r.turnos} turnos`}.</p>` : '') +
          (jogo.mirando ? `<p class="sub">Clique numa província do mapa para marchar até ela. A linha dourada mostra o caminho e os turnos. Esc cancela.</p><button data-a="mirar">Parar de mirar</button>` : `<button class="forte" data-a="mirar">Mover</button>`); })() : '<p class="sub">Exército de outra facção.</p>') + ordens();
  }
  el.addEventListener('click', async ev => {
    const b = ev.target.closest('button[data-a]'); if (!b) return; const id = +b.dataset.id, a = b.dataset.a;
    if (a === 'retrato') return id && jogo.abrirRetrato(id); if (a === 'tec') return jogo.abrirTec(b.dataset.t); if (a === 'fechar') return jogo.selecionar(0); if (a === 'dominio') return jogo.verDominio(id); if (a === 'pais') return jogo.verPais(id); if (a === 'ir') return jogo.selecionar(id, true); if (a === 'exercito') { const p = jogo.base.prov[jogo.T.exercito[id].provincia_id]; jogo.selecionar(p.id, true); return jogo.selecionarExercito(id); }
    if (a === 'mirar') { jogo.mirar(!jogo.mirando); return mostrar(); }
    if (a === 'aba') return jogo.abrirAba(b.dataset.k);
    if (a === 'atras') return atras();
    if (a === 'lv-max') { const c = el.querySelector('#' + b.dataset.c); c.value = id; c.dispatchEvent(new Event('input', { bubbles: true })); return; }
    b.disabled = true;
    if (a === 'cancelar') await jogo.mandar('ordens/cancelar', { id, faccao: jogo.eu });
    if (a === 'explorar') await jogo.ordenar('explorar', { provincia: id }); if (a === 'melhorar') await jogo.ordenar('melhorar', { construcao: id });
    if (a === 'construir') await jogo.ordenar('construir', { provincia: id, receita: +el.querySelector('#rec').value });
    if (a === 'dip') await jogo.ordenar('diplomacia', JSON.parse(b.dataset.d)); if (a === 'casamento') await jogo.ordenar('diplomacia', { acao: 'propor', tipo: 'casamento', alvo: +b.dataset.id, de: +el.querySelector('#cs-de').value, para: +el.querySelector('#cs-para').value }); if (a === 'presente') await jogo.ordenar('presente', { alvo: +b.dataset.id, valor: Math.round(+el.querySelector('#pr-valor').value) }); if (a === 'anexar') await jogo.ordenar('anexar', { entidade: +b.dataset.id }); if (a === 'convocar') { const q = k => Math.max(0, Math.round(+el.querySelector(k).value || 0)); await jogo.ordenar('convocar', { inf: q('#lv-inf'), cav: q('#lv-cav') }); } if (a === 'desmob') await jogo.ordenar('desmobilizar', { exercito: id });
    if (a === 'recrutar') await jogo.ordenar('recrutar', { provincia: id, tropa: el.querySelector('#tropa').value, quantidade: Math.round(+el.querySelector('#qtd').value) });
    b.disabled = false;
  });
  // custo das levas enquanto o jogador digita
  el.addEventListener('input', ev => {
    if (ev.target.id !== 'lv-inf' && ev.target.id !== 'lv-cav') return; const f = jogo.eu, q = k => Math.max(0, Math.round(+el.querySelector(k)?.value || 0)), i = q('#lv-inf'), c = q('#lv-cav');
    el.querySelector('#lv-custo').textContent = i + c ? `${num(i + c)} homens; manutenção de ${num(i * (prim(f, 'MANUT_MIL_INF') ?? 0) + c * (prim(f, 'MANUT_MIL_CAV') ?? 0))} por turno, até desmobilizar.` : 'Escolha quantos homens convocar (mínimo 100 no total).';
  });
  let chave = '';
  function mostrar() { const k = `${jogo.eu}/${jogo.nivel}/${jogo.selF}/${jogo.selE}/${jogo.sel}/${jogo.exercito}`, y = k === chave ? el.scrollTop : 0;
    if (k !== chave && ultimo && !voltando && ultimo.eu === jogo.eu) { hist.push(ultimo); if (hist.length > 30) hist.shift(); } if (ultimo?.eu !== jogo.eu) hist.length = 0;
    chave = k; ultimo = { eu: jogo.eu, nivel: jogo.nivel, selP: jogo.selP, exercito: jogo.exercito }; el.innerHTML = jogo.exercito ? exercito(jogo.exercito) : jogo.nivel === 3 && jogo.sel ? provincia(jogo.sel) : jogo.nivel === 2 ? dominioP(jogo.selE) : faccao(jogo.nivel === 1 ? jogo.selF : jogo.eu); el.scrollTop = y; }
  return { mostrar };
}
