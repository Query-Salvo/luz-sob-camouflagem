// Modos de mapa. Modo novo? Some um objeto à lista: { id, nome, cor(p, c) -> [r,g,b,a], valor(p, c), legenda(c) }.
// a (0 a 255) é quanto a cor cobre o relevo.
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const css = c => `rgb(${c.slice(0, 3).map(Math.round).join(',')})`, mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const escala = (paradas, k) => { k = Math.max(0, Math.min(1, k)) * (paradas.length - 1); const i = Math.min(Math.floor(k), paradas.length - 2); return mix(paradas[i], paradas[i + 1], k - i); };
const VERDE = ['#8c3b2e', '#d08a4a', '#efe0a8', '#8fb36a', '#2f6b4a'].map(hex), OCRE = ['#f3e6c4', '#e0b565', '#b56f35', '#6a3320'].map(hex), AZUL = ['#f2ead6', '#c9cfb2', '#7fa7a0', '#3f6f86', '#23405e'].map(hex);
const CULT = { latino: '#c9a15a', grego: '#6f9fc4', oriental: '#d3c46a', selvagem: '#7c8a5c', ikariano: '#8ab06a', germanico: '#8b7a66', franco: '#6a74b8', nordico: '#9fc0cc', eslavo: '#5c9a6e', orc: '#4f6b44', persa: '#3f9a90', celta: '#b58ab0' };
const EST = { 'Estrada principal': '#a8632c', 'Estrada secundária': '#dcae6a', Caminho: '#ece0c0' };
const CID = { 'Capital de facção': '#d99a1f', 'Sede de vassalo': '#5b3585', 'Cidade grande': '#1f4f94', 'Cidade média': '#4f86c4', 'Cidade pequena': '#a9cbe6' };
const VAZIO = [236, 226, 204, 150];
const cheia = (c, a = 225) => [...c, a];
const n = x => Math.round(x).toLocaleString('pt-BR');
const conta = (c, f) => { const r = {}; for (const p of c.lista('provincia')) { const k = f(p); if (k) r[k] = (r[k] ?? 0) + 1; } return Object.entries(r).sort((a, b) => b[1] - a[1]); };
const faixas = (nivel, pal, max) => Object.values(nivel).map(l => [css(escala(pal, (l.nivel - 1) / (max - 1))), `${l.nivel}. ${l.nome}`]);

// Diplomacia: cada facção pintada pela relação com a facção em jogo (a mais grave vence)
export const REL = { eu: ['#d9a62e', 'Sua facção'], guerra: ['#b3262e', 'Em guerra'], suserano: ['#5b3585', 'Seu suserano'], vassalo: ['#9b72cf', 'Facção vassala sua'], alianca: ['#3f8f4e', 'Aliada'], defensiva: ['#93c47d', 'Aliada defensiva'], rival: ['#e08a3a', 'Rival'], comercio: ['#4f86c4', 'Acordo comercial'], neutro: ['#d8cfbd', 'Sem relação'] };
const GRAVE = ['guerra', 'suserano', 'vassalo', 'alianca', 'defensiva', 'rival', 'comercio'];
export function relacoesCom(c, eu = c.eu) {
  const k = `${c.versao}/${eu}`; if (c._dipK === k) return c._dip; const m = {};
  for (const r of c.lista('relacao')) {
    if (r.situacao !== 'ativa' || (r.a !== eu && r.b !== eu)) continue; const o = r.a === eu ? r.b : r.a, t = r.tipo === 'vassalagem' ? (r.a === eu ? 'suserano' : 'vassalo') : r.tipo;
    if (!m[o] || GRAVE.indexOf(t) < GRAVE.indexOf(m[o])) m[o] = t;
  }
  c._dipK = k; return c._dip = m;
}
const relDe = (p, c) => { const e = c.T.entidade[p.entidade_id], f = e.faccao_id; return !f ? null : f === c.eu ? 'eu' : relacoesCom(c)[f] ?? 'neutro'; };
// Guerra: o que é seu, o que perdeu, o que tomou, o inimigo e o que está sob cerco
const GUERRA = { meu: ['#d9a62e', 'Seu território'], perdido: ['#5a0f14', 'Seu, ocupado pelo inimigo'], tomado: ['#3f8f4e', 'Inimigo, ocupado por você ou aliados'], cerco: ['#e08a3a', 'Sob cerco'], inimigo: ['#b3262e', 'Inimigo em guerra com você'], paz: ['#d8cfbd', 'Fora da guerra'] };
function guerraDe(p, c) {
  const e = c.T.entidade[p.entidade_id], f = e.faccao_id; if (!f) return null; const r = relacoesCom(c), dono = f === c.eu || (c.eu && relacoesCom(c)[f] === 'vassalo');
  if (p.cerco > 0) return 'cerco';
  if (dono) return p.ocupante && p.ocupante !== c.eu ? 'perdido' : 'meu';
  if (r[f] === 'guerra') return p.ocupante && (p.ocupante === c.eu || r[p.ocupante] !== 'guerra') ? 'tomado' : 'inimigo';
  return 'paz';
}
const capitalDe = (p, c) => { const f = c.T.faccao[c.T.entidade[p.entidade_id].faccao_id]; return f?.capital_id === p.id ? f : null; };     // capital de NPC pequeno pode ser só uma vila
export const MODOS = [
  { id: 'politico', nome: 'Político', fronteira: 1,
    cor(p, c) { const e = c.T.entidade[p.entidade_id], f = c.T.faccao[e.faccao_id]; if (!f) return VAZIO; const b = hex(f.cor), o = p.ocupante && c.T.faccao[p.ocupante]; if (o) return cheia(mix(b, hex(o.cor), .6), 225); return e.tipo === 'núcleo' ? cheia(b, 215) : cheia(mix(b, [244, 234, 212], .42), 205); },
    valor: (p, c) => { const e = c.T.entidade[p.entidade_id], f = c.T.faccao[e.faccao_id], o = p.ocupante && c.T.faccao[p.ocupante]; return (!f ? 'Sem facção' : e.tipo === 'núcleo' ? f.nome : `${e.nome}, vassalo de ${f.nome}`) + (o ? `, ocupada por ${o.nome}` : ''); },
    legenda: c => { const fs = c.lista('faccao'), npcs = fs.filter(f => f.npc).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), l = f => [f.cor, f.nome]; return [...fs.filter(f => !f.npc).map(l), ...(c.lista('entidade').some(e => !e.faccao_id) ? [['#ece2cc', 'Sem facção']] : []), ...(npcs.length ? [[null, `NPCs (${npcs.length})`], ...npcs.map(l)] : [])]; }, nota: 'Tom claro: vassalos.' },
  { id: 'diplomacia', nome: 'Diplomacia', fronteira: 1,
    cor(p, c) { const r = relDe(p, c); if (!r) return VAZIO; const b = hex(REL[r][0]); return c.T.entidade[p.entidade_id].tipo === 'núcleo' ? cheia(b, 220) : cheia(mix(b, [244, 234, 212], .35), 210); },
    valor: (p, c) => { const r = relDe(p, c), f = c.T.faccao[c.T.entidade[p.entidade_id].faccao_id]; return !r ? 'Sem facção' : `${f.nome}: ${REL[r][1].toLowerCase()}`; },
    legenda: c => { const m = relacoesCom(c), n = {}; for (const t of Object.values(m)) n[t] = (n[t] ?? 0) + 1; return Object.entries(REL).filter(([k]) => k === 'eu' || k === 'neutro' || n[k]).map(([k, [cor, t]]) => [cor, k === 'eu' || k === 'neutro' ? t : `${t} (${n[k]})`]); },
    nota: 'Relações da facção em jogo. Os vassalos de domínio aparecem mais claros. A lista completa está em "Relações entre facções", logo abaixo.' },
  { id: 'guerra', nome: 'Guerra', fronteira: 1,
    cor(p, c) { const g = guerraDe(p, c); return g ? cheia(hex(GUERRA[g][0]), g === 'paz' ? 120 : 225) : VAZIO; },
    valor: (p, c) => { const g = guerraDe(p, c), f = c.T.faccao[c.T.entidade[p.entidade_id].faccao_id]; return !g ? 'Sem facção' : `${f.nome}: ${GUERRA[g][1].toLowerCase()}${p.cerco ? ' (sob cerco)' : ''}`; },
    legenda: () => Object.values(GUERRA),
    nota: 'Frentes da facção em jogo. Ocupadas não pagam imposto ao dono; capitais não se cedem na paz.' },
  { id: 'materia', nome: 'Matéria-prima', cor: (p, c) => cheia(hex(c.base.bem[p.bem].cor), 235), valor: p => p.bem, legenda: c => conta(c, p => p.bem).map(([k, q]) => [c.base.bem[k].cor, `${k} (${q})`]) },
  { id: 'prosperidade', nome: 'Prosperidade', cor: p => cheia(escala(VERDE, (p.prosperidade - 1) / 9), 230), valor: (p, c) => `${p.prosperidade}. ${c.base.nivelP[p.prosperidade].nome}`, legenda: c => faixas(c.base.nivelP, VERDE, 10) },
  { id: 'exploracao', nome: 'Exploração', cor: p => cheia(escala(OCRE, (p.exploracao - 1) / 5), 230), valor: (p, c) => `${p.exploracao}. ${c.base.nivelE[p.exploracao].nome}`, legenda: c => faixas(c.base.nivelE, OCRE, 6) },
  { id: 'populacao', nome: 'População', cor: p => cheia(escala(AZUL, Math.log(Math.max(p.populacao, 1000) / 1000) / Math.log(200)), 230), valor: p => `${n(p.populacao)} habitantes`, legenda: () => [1000, 5000, 20000, 60000, 200000].map(v => [css(escala(AZUL, Math.log(v / 1000) / Math.log(200))), `${n(v)} hab.`]) },
  { id: 'cultura', nome: 'Cultura', cor: (p, c) => cheia(hex(CULT[c.base.prov[p.id].cultura] ?? '#cccccc'), 220), valor: (p, c) => c.base.prov[p.id].cultura, legenda: c => conta(c, p => c.base.prov[p.id].cultura).map(([k, q]) => [CULT[k], `${k} (${q})`]) },
  { id: 'estradas', nome: 'Estradas', cor: (p, c) => { const e = EST[c.base.prov[p.id].estrada]; return e ? cheia(hex(e), 230) : VAZIO; }, valor: (p, c) => c.base.prov[p.id].estrada, legenda: () => [...Object.entries(EST).map(([k, v]) => [v, k]), ['#ece2cc', 'Sem estrada']] },
  { id: 'cidades', nome: 'Cidades', cor: (p, c) => { const k = c.T.cidade[p.id]; return k ? cheia(hex(CID[capitalDe(p, c) ? 'Capital de facção' : k.rank]), 230) : VAZIO; }, valor: (p, c) => { const k = c.T.cidade[p.id], f = capitalDe(p, c); return !k ? 'Sem cidade' : f ? `${k.nome}, capital de ${f.nome}${/^Capital/.test(k.rank) ? '' : ` (${k.rank.toLowerCase()})`}` : `${k.nome}, ${k.rank.toLowerCase()}`; }, legenda: () => [...Object.entries(CID).map(([k, v]) => [v, k]), ['#ece2cc', 'Sem cidade']] },
  { id: 'relevo', nome: 'Relevo', cor: () => [0, 0, 0, 0], valor: (p, c) => c.base.prov[p.id].bioma, legenda: () => [], nota: 'Biomas e sombras do mapa de relevo.' }
];
