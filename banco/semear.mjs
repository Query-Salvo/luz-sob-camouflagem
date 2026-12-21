// Cria uma partida nova a partir de semente/semente.json. O banco anterior vira cópia de segurança.
import { existsSync, readFileSync, renameSync } from 'node:fs';
import { criarPersonagens } from './personagens.mjs';
import { completar as inteira } from '../motor/retrato/dna.mjs';
import { verComIdade } from '../motor/retrato/idade.mjs';
import { abrir, CAMINHO, diferenca, ESTADO, gravar, inserir, lerEstado, REGRAS, transacao } from './banco.mjs';

const REGRA = [
  ['MOVIMENTO_BASE', 4, 'Pontos de movimento por turno com marcha 100 (proposta)'],
  ['CUSTO_SEM_ESTRADA', 1, 'Custo de entrar numa província sem estrada (proposta)'],
  ['CUSTO_CAMINHO', 0.85, 'Idem, caminho'], ['CUSTO_SECUNDARIA', 0.7, 'Idem, estrada secundária'], ['CUSTO_PRINCIPAL', 0.5, 'Idem, estrada principal'],
  ['CUSTO_RIO', 0.4, 'Acréscimo para atravessar rio sem estrada principal (proposta)'],
  ['TURNOS_CONSTRUCAO', 1, 'Turnos de obra de uma construção ou melhoria (proposta)'],
  ['PESQUISA_CUSTO', 0.05, 'Ducados por habitante do núcleo, vezes a profundidade da tecnologia (proposta)'],
  ['PESQUISA_VAGAS', 2, 'Pesquisas ao mesmo tempo (proposta)'],
  ['ANOS_POR_TURNO', 1, 'Anos que os personagens envelhecem a cada turno. Aceita fração (proposta)'],
  ['DIP_ALIANCA', 0.03, 'Custo diplomático por turno de uma aliança, por habitante do núcleo de cada lado (proposta)'],
  ['DIP_DEFENSIVA', 0.015, 'Idem, aliança defensiva (proposta)'],
  ['DIP_COMERCIO', 0.005, 'Idem, acordo comercial (proposta)'],
  ['RENDA_COMERCIO', 0.5, 'Acordo comercial: parte do valor das matérias-primas do parceiro que vira renda (proposta)'],
  ['DIP_RIVAL', 0.01, 'Idem, rivalidade; paga só quem declarou (proposta)'],
  ['DIP_GUERRA', 0.04, 'Idem, guerra; pagam os dois lados (proposta)'],
  ['TURNOS_PROPOSTA', 3, 'Turnos que uma proposta diplomática espera resposta (proposta)'],
  ['PRODUCAO_POR_MIL', 16, 'Para regiões sem facção'], ['PREMIO_IMPORTACAO', 0.25, 'Para regiões sem facção']
];
const semente = () => JSON.parse(readFileSync(new URL('../semente/semente.json', import.meta.url), 'utf8')).tabelas;
// Partida criada antes de um sistema novo: preenche o que falta, sem mexer no que já foi jogado. Devolve a lista do que entrou.
export function completar(db) {
  const vazia = t => !db.prepare(`SELECT 1 FROM ${t} LIMIT 1`).get(), feito = []; if (vazia('partida')) return feito;
  const s = semente(), fotos = f => { for (const { turno, estado } of db.prepare('SELECT turno, estado FROM foto_turno').all()) { const T = JSON.parse(estado); f(T); db.prepare('UPDATE foto_turno SET estado = ? WHERE turno = ?').run(JSON.stringify(T), turno); } };
  if (vazia('tecnologia')) {
    const deQuem = new Set(db.prepare('SELECT id FROM faccao').all().map(f => f.id)), pesquisa = s.pesquisa.filter(p => deQuem.has(p.faccao_id)); transacao(db, () => {
      for (const [chave, valor, nota] of REGRA) db.prepare('INSERT OR IGNORE INTO regra VALUES (?, ?, ?)').run(chave, valor, nota);
      for (const t of ['tecnologia', 'tecnologia_efeito']) for (const l of s[t]) inserir(db, t, l); for (const l of pesquisa) inserir(db, 'pesquisa', l);
      fotos(T => { T.pesquisa = Object.fromEntries(pesquisa.map(l => [l.id, l])); });
    }); feito.push('árvore de tecnologia');
  }
  const terras = muda => {                                        // aplica a mesma mudança de dono no estado atual e nas fotos dos turnos
    const antes = lerEstado(db), novo = structuredClone(antes), ult = {}, maior = T => { for (const t in T) for (const id in T[t]) ult[t] = Math.max(ult[t] ?? 0, +id); };
    maior(antes.tabelas); for (const f of db.prepare('SELECT estado FROM foto_turno').all()) maior(JSON.parse(f.estado));      // linhas novas ganham os mesmos ids no estado atual e em todas as fotos, senão voltar turno duplicaria
    muda(novo.tabelas, ult); novo.revisao++;
    transacao(db, () => {
      db.exec('PRAGMA defer_foreign_keys = ON');                 // entidades somem e províncias trocam de dono na mesma transação
      gravar(db, novo, diferenca(antes, novo)); fotos(T => muda(T, ult));
      for (const p of s.provincia_base) db.prepare('UPDATE provincia_base SET regiao = ? WHERE id = ?').run(p.regiao, p.id);
    });
  };
  if (!db.prepare('SELECT 1 FROM faccao WHERE npc = 1').get() && s.faccao.some(f => f.npc)) { terras((T, ult) => incorporarNpcs(T, s, ult)); feito.push(`${s.faccao.filter(f => f.npc).length} NPCs`); }
  const T = lerEstado(db).tabelas, dar = aEntregar(T, s);
  if (dar.length) { const novas = oficinas(T, s, dar); terras((T, ult) => entregar(T, dar, novas, ult)); feito.push(`${dar.length} províncias sem dono entregues a vassalos`); }
  const faltam = REGRA.filter(([k]) => k !== 'ANOS_POR_TURNO' && !db.prepare('SELECT 1 FROM regra WHERE chave = ?').get(k));
  if (faltam.length) { transacao(db, () => { for (const [chave, valor, nota] of faltam) db.prepare('INSERT INTO regra VALUES (?, ?, ?)').run(chave, valor, nota); }); feito.push(`regras novas: ${faltam.map(r => r[0]).join(', ')}`); }
  if (!db.prepare("SELECT 1 FROM regra WHERE chave = 'ANOS_POR_TURNO'").get()) {
    const turno = lerEstado(db).turno, novos = governantes(db, turno);
    transacao(db, () => {
      const [chave, valor, nota] = REGRA.find(r => r[0] === 'ANOS_POR_TURNO'); db.prepare('INSERT INTO regra VALUES (?, ?, ?)').run(chave, valor, nota);
      for (const p of novos) inserir(db, 'personagem', p);
      for (const { turno: t, estado } of db.prepare('SELECT turno, estado FROM foto_turno').all()) {      // nos turnos guardados, cada um era mais novo
        const F = JSON.parse(estado); F.personagem = Object.fromEntries(novos.map(p => { const a = JSON.parse(p.aparencia); return [p.id, { ...p, aparencia: JSON.stringify(a.age > turno - t ? verComIdade(a, a.age - (turno - t)) : inteira(a)) }]; }));
        db.prepare('UPDATE foto_turno SET estado = ? WHERE turno = ?').run(JSON.stringify(F), t);
      }
    }); feito.push(`${novos.length} personagens com retrato`);
  }
  return feito;
}
const governantes = (db, turno) => { const cult = db.prepare('SELECT cultura FROM provincia_base WHERE id = ?'); return criarPersonagens(db.prepare('SELECT * FROM faccao ORDER BY id').all(), f => cult.get(f.capital_id)?.cultura, turno); };
// Dá dono às terras livres: cria as facções NPC da semente em T (as tabelas do estado atual ou da foto de um turno).
// População, exploração e prosperidade continuam como estão na partida; terra que já tem dono não muda.
export function incorporarNpcs(T, s, maiorId) {
  const ult = { ...maiorId }, poe = (t, l) => { const id = ult[t] = (ult[t] ?? 0) + 1; T[t][id] = { ...l, id }; return id; };
  for (const f of Object.values(T.faccao)) f.npc ??= 0;
  const provs = {}; for (const p of s.provincia) (provs[p.entidade_id] ??= []).push(p.id);
  const npcs = s.faccao.filter(f => f.npc).map(f => { const e = s.entidade.find(e => e.faccao_id === f.id); return { f, e, ps: provs[e.id].filter(p => T.entidade[T.provincia[p].entidade_id].tipo === 'livre') }; }).sort((a, b) => b.ps.length - a.ps.length);
  const usada = new Set(), minhas = new Set(npcs.flatMap(n => n.ps)), so = t => s[t].filter(l => minhas.has(l.cidade_id ?? l.id));
  for (const { f, e, ps } of npcs) {
    if (T.faccao[f.id]) throw new Error(`já existe uma facção ${f.id}`);
    T.faccao[f.id] = { ...f }; let k = T.provincia[f.capital_id].entidade_id; const linha = { nome: e.nome, tipo: 'núcleo', faccao_id: f.id, nivel_vassalagem: 1 };
    if (usada.has(k) || T.entidade[k].tipo !== 'livre') k = poe('entidade', linha); else T.entidade[k] = { id: k, ...linha };
    usada.add(k); for (const p of ps) T.provincia[p].entidade_id = k;
  }
  const tem = new Set(Object.values(T.provincia).map(p => p.entidade_id)); for (const id in T.entidade) if (!tem.has(+id)) delete T.entidade[id];
  for (const c of so('cidade')) T.cidade[c.id] = { ...c };
  for (const id in T.construcao) if (minhas.has(T.construcao[id].cidade_id)) delete T.construcao[id];
  for (const c of so('construcao')) poe('construcao', c);
  const ids = new Set(npcs.map(n => n.f.id)); for (const t of ['primitivo', 'modificador', 'tropa', 'pesquisa', 'exercito']) for (const l of s[t]) if (ids.has(l.faccao_id)) poe(t, t === 'exercito' ? { ...l, rota: '[]' } : l);
}
// Terra ainda livre na partida que na semente já é de um vassalo de jogador: [{ id, dono: nome do vassalo }]
function aEntregar(T, s) {
  const E = Object.fromEntries(s.entidade.map(e => [e.id, e])), tem = new Set(Object.values(T.entidade).map(e => e.nome));
  return s.provincia.filter(p => T.entidade[T.provincia[p.id].entidade_id].tipo === 'livre' && E[p.entidade_id].tipo === 'vassalo' && tem.has(E[p.entidade_id].nome)).map(p => ({ id: p.id, dono: E[p.entidade_id].nome }));
}
// a terra nova traz matéria-prima: as cidades do vassalo que estão sem nenhuma construção ganham as da semente
function oficinas(T, s, dar) {
  const donos = new Set(dar.map(d => d.dono)), E = Object.fromEntries(s.entidade.map(e => [e.id, e.nome])), P = Object.fromEntries(s.provincia.map(p => [p.id, E[p.entidade_id]])), cheia = new Set([...Object.values(T.construcao), ...Object.values(T.obra)].map(k => k.cidade_id));
  return s.construcao.filter(k => donos.has(P[k.cidade_id]) && !cheia.has(k.cidade_id) && T.cidade[k.cidade_id]);
}
function entregar(T, dar, novas, maiorId) {
  const E = Object.fromEntries(Object.values(T.entidade).map(e => [e.nome, e.id])); let k = maiorId.construcao ?? 0;
  for (const { id, dono } of dar) T.provincia[id].entidade_id = E[dono];
  const tem = new Set(Object.values(T.provincia).map(p => p.entidade_id)); for (const id in T.entidade) if (!tem.has(+id)) delete T.entidade[id];
  for (const c of novas) { k++; T.construcao[k] = { ...c, id: k }; }
}
export function semear(caminho = CAMINHO) {
  const s = semente();
  const db = abrir(caminho);
  transacao(db, () => {
    for (const [chave, valor, nota] of REGRA) inserir(db, 'regra', { chave, valor, nota });
    for (const t of [...REGRAS, ...ESTADO]) for (const l of s[t] ?? []) inserir(db, t, l);
    inserir(db, 'partida', { id: 1, turno: 1, revisao: 1 }); for (const p of governantes(db, 1)) inserir(db, 'personagem', p);
  });
  return db;
}
if (process.argv[1]?.endsWith('semear.mjs')) {
  if (existsSync(CAMINHO)) { const c = CAMINHO.replace(/\.db$/, `.${new Date().toISOString().replace(/[:.]/g, '-')}.bak.db`); renameSync(CAMINHO, c); console.log('partida anterior guardada em', c); }
  const db = semear(); console.log('partida criada:', CAMINHO, '|', db.prepare('SELECT count(*) n FROM provincia').get().n, 'províncias');
}
