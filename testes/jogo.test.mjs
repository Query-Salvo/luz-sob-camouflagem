import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { completar, semear } from '../banco/semear.mjs';
import { lerEstado } from '../banco/banco.mjs';
import { economia } from '../motor/economia.mjs';
import { abrirPartida } from '../servidor/partida.mjs';
const ref = JSON.parse(readFileSync(new URL('../semente/semente.json', import.meta.url))).referencia;
const nova = () => { const db = semear(':memory:'), msgs = []; return { db, msgs, p: abrirPartida(db, m => msgs.push(m)) }; };
const { p: P0 } = nova(), id = n => Object.values(P0.estado.tabelas.faccao).find(f => f.nome === n).id, CAL = id('Império de Calagion');

test('o motor dá os mesmos números das fichas de jogadores e NPCs', () => {
  const eco = economia(P0.base, P0.estado); let n = 0;
  for (const [nome, r] of Object.entries(ref)) for (const [k, v] of Object.entries(r)) { n++; const x = eco[id(nome)][k]; assert.ok(Math.abs(x - v) <= Math.max(1e-6 * Math.abs(v), 1e-3), `${nome} ${k}: motor ${x}, ficha ${v}`); }
  assert.equal(Object.keys(ref).length, Object.keys(P0.estado.tabelas.faccao).length); assert.ok(n >= 90 * 26, `só ${n} valores`);
});
test('o turno soma o lucro, faz a população crescer e fica gravado', () => {
  const { db, p } = nova(), a = p.estado, eco = economia(p.base, a); p.turno();
  const b = p.estado; assert.equal(b.turno, 2);
  for (const f in eco) assert.ok(Math.abs(b.tabelas.faccao[f].tesouro - a.tabelas.faccao[f].tesouro - eco[f].lucro) < .01);
  const s = e => Object.values(e.tabelas.provincia).reduce((t, x) => t + x.populacao, 0); assert.ok(s(b) > s(a));
  assert.deepEqual(lerEstado(db).tabelas, JSON.parse(JSON.stringify(b.tabelas)));
});
test('voltar turno restaura tudo', () => {
  const { db, p } = nova(), antes = JSON.stringify(p.estado.tabelas);
  p.turno({ simular: true }); p.turno({ simular: true }); p.voltar(); p.voltar();
  assert.equal(p.estado.turno, 1); assert.deepEqual(p.estado.tabelas, JSON.parse(antes)); assert.deepEqual(lerEstado(db).tabelas, JSON.parse(antes)); assert.ok(p.voltar().erro);
});
test('explorar: cobra, leva os turnos da tabela e sobe o nível', () => {
  const { p } = nova(), T = () => p.estado.tabelas, nuc = Object.values(T().entidade).find(e => e.faccao_id === CAL && e.tipo === 'núcleo').id, cap = Object.values(T().provincia).find(x => x.entidade_id === nuc && x.exploracao === 3).id, n = T().provincia[cap].exploracao, turnos = p.base.nivelE[n + 1].turnos;
  const teso = T().faccao[CAL].tesouro, r = p.ordenar(CAL, 'explorar', { provincia: cap }); assert.ok(r.ok && r.custo > 0);
  assert.match(p.ordenar(CAL, 'explorar', { provincia: cap }).erro, /Já há uma obra/);
  const lucro = economia(p.base, p.estado)[CAL].lucro; for (let i = 0; i < turnos; i++) { assert.equal(T().provincia[cap].exploracao, n); p.turno(); if (!i) assert.ok(Math.abs(T().faccao[CAL].tesouro - (teso + lucro - r.custo)) < 1); }
  assert.equal(T().provincia[cap].exploracao, n + 1); assert.equal(Object.keys(T().obra).length, 0);
});
test('ordens inválidas são recusadas', () => {
  const { p } = nova(), T = p.estado.tabelas, alheia = T.faccao[id('Ikara')].capital_id, cap = T.faccao[CAL].capital_id;
  for (const [t, d] of [['explorar', { provincia: alheia }], ['explorar', { provincia: 99999 }], ['explorar', {}], ['construir', { provincia: alheia, receita: 1 }], ['construir', { provincia: cap, receita: 1 }], ['construir', { provincia: 99999, receita: 1 }], ['melhorar', { construcao: 99999 }],
    ['recrutar', { provincia: cap, tropa: 'Infantaria leve', quantidade: -500 }], ['recrutar', { provincia: cap, tropa: 'Infantaria leve', quantidade: 9e9 }], ['recrutar', { provincia: cap, tropa: 'Infantaria leve', quantidade: '500' }], ['mover', { exercito: 99, destino: cap }], ['toString', {}]])
    assert.ok(p.ordenar(CAL, t, d).erro, `${t} ${JSON.stringify(d)}`);
  assert.ok(p.ordenar(999, 'explorar', { provincia: cap }).erro); assert.equal(Object.keys(p.estado.tabelas.ordem).length, 0);
});
test('exército recrutado marcha por províncias vizinhas até o destino', () => {
  const { p, msgs } = nova(), cap = p.estado.tabelas.faccao[CAL].capital_id;
  assert.ok(p.ordenar(CAL, 'recrutar', { provincia: cap, tropa: 'Infantaria leve', quantidade: 1000 }).ok); p.turno();
  const e = Object.values(p.estado.tabelas.exercito).find(x => x.efetivo === 1000); let longe = cap; for (const _ of '1234567') longe = p.base.viz[longe].map(v => v[0]).sort((a, b) => Math.abs(p.base.prov[b].x - p.base.prov[cap].x) - Math.abs(p.base.prov[a].x - p.base.prov[cap].x))[0];
  assert.ok(p.ordenar(CAL, 'mover', { exercito: e.id, destino: longe }).ok); let k = 0;
  do { p.turno(); for (const ev of msgs.at(-1).eventos.filter(v => v.tipo === 'marcha' && v.dados.exercito === e.id)) ev.dados.passos.reduce((a, b) => { assert.ok(p.base.viz[a].some(v => v[0] === b)); return b; }); } while (p.estado.tabelas.exercito[e.id].provincia_id !== longe && ++k < 20);
  assert.ok(k < 20); assert.equal(p.estado.tabelas.exercito[e.id].rota, '[]');
});
test('pesquisa: pré-requisito, vagas, custo, prazo e bônus aplicado uma vez', () => {
  const { p } = nova(), T = () => p.estado.tabelas, tec = p.base.tec, eco = () => economia(p.base, p.estado)[CAL], pesq = t => p.ordenar(CAL, 'pesquisar', { tecnologia: t });
  assert.match(pesq('CEN-02').erro, /Privilégios e deveres/); assert.match(pesq('MIL-01').erro, /Já foi/); for (const x of ['XXX', undefined, 'constructor']) assert.ok(pesq(x).erro);
  const a = eco(), teso = T().faccao[CAL].tesouro, r = pesq('CEN-01'); assert.ok(r.ok && Math.abs(r.custo - a.populacao * .05) < 1);
  assert.match(pesq('CEN-01').erro, /andamento/); assert.ok(pesq('COR-01').ok); assert.match(pesq('GOV-01').erro, /vagas/);
  p.turno(); assert.equal(eco().centralizacao, a.centralizacao); assert.ok(T().faccao[CAL].tesouro < teso + a.lucro); p.turno();
  assert.equal(eco().centralizacao, a.centralizacao + 2); assert.ok(Math.abs(eco().estabilidade / eco().populacao - a.estabilidade / a.populacao * ((1 + mod(T(), 'ESTAB')) / (1.1 + mod(T(), 'ESTAB')))) < 1e-9);
  assert.ok(pesq('CEN-02').ok); p.turno(); p.turno(); assert.equal(eco().centralizacao, a.centralizacao + 4); p.voltar(); p.voltar(); p.voltar(); p.voltar(); assert.equal(eco().centralizacao, a.centralizacao);
  assert.equal(Object.keys(tec).length, 129);
});
const mod = (T, alvo) => Object.values(T.modificador).filter(m => m.faccao_id === CAL && m.alvo === alvo).reduce((s, m) => s + m.valor, 0);
test('todas as 129 tecnologias pesquisadas: contas continuam válidas', () => {
  const { p } = nova(); const e = structuredClone(p.estado); let i = 1e6;
  for (const t of Object.values(p.base.tec)) for (const x of t.efeitos) if (x.tipo === 'bonus') e.tabelas.modificador[++i] = { id: i, faccao_id: CAL, alvo: x.alvo, valor: x.valor, fonte: t.id, turnos_restantes: null };
  const r = economia(p.base, e)[CAL]; for (const k in r) assert.ok(Number.isFinite(r[k]) && (k === 'lucro' || r[k] >= 0), k);
});
test('partida antiga ganha a árvore sem perder o que foi jogado', () => {
  const { db, p } = nova(); p.turno({ simular: true }); db.exec("DELETE FROM pesquisa; DELETE FROM tecnologia_efeito; DELETE FROM tecnologia; UPDATE foto_turno SET estado = json_remove(estado, '$.pesquisa')");
  const t = db.prepare('SELECT sum(tesouro) s FROM faccao').get().s; assert.equal(completar(db).length, 1); assert.equal(completar(db).length, 0); const q = abrirPartida(db);
  assert.equal(db.prepare('SELECT sum(tesouro) s FROM faccao').get().s, t); assert.equal(q.estado.turno, 2); q.voltar(); assert.ok(Object.keys(q.estado.tabelas.pesquisa).length >= 30); q.turno({ simular: true });
});
test('NPCs: toda terra tem dono; cada NPC tem capital com cidade, exército e conta no azul', () => {
  const T = P0.estado.tabelas, eco = economia(P0.base, P0.estado), npcs = Object.values(T.faccao).filter(f => f.npc); assert.equal(npcs.length, 75);
  assert.equal(Object.values(T.provincia).filter(p => !T.entidade[p.entidade_id].faccao_id).length, 0);
  for (const f of npcs) { assert.ok(T.cidade[f.capital_id], f.nome); assert.equal(T.entidade[T.provincia[f.capital_id].entidade_id].faccao_id, f.id); assert.ok(Object.values(T.exercito).some(e => e.faccao_id === f.id)); assert.ok(eco[f.id].lucro > 0, `${f.nome}: lucro ${eco[f.id].lucro}`); }
  assert.equal(new Set(Object.values(T.faccao).map(f => f.cor)).size, Object.keys(T.faccao).length);
});
test('partida antiga ganha os NPCs sem perder o que foi jogado, inclusive nos turnos guardados', () => {
  const { db } = nova(); db.exec(`PRAGMA foreign_keys = OFF; DELETE FROM construcao WHERE cidade_id IN (SELECT capital_id FROM faccao WHERE npc = 1); DELETE FROM cidade WHERE id IN (SELECT capital_id FROM faccao WHERE npc = 1);
    UPDATE entidade SET tipo = 'livre', faccao_id = NULL, nome = 'Terra ' || id WHERE faccao_id IN (SELECT id FROM faccao WHERE npc = 1); ${['primitivo', 'modificador', 'pesquisa', 'tropa', 'exercito'].map(t => `DELETE FROM ${t} WHERE faccao_id IN (SELECT id FROM faccao WHERE npc = 1);`).join('')} DELETE FROM faccao WHERE npc = 1; PRAGMA foreign_keys = ON`);
  const p = abrirPartida(db); p.turno({ simular: true }); p.turno({ simular: true }); const a = structuredClone(p.estado.tabelas), dele = (T, t) => Object.values(T[t]).filter(l => l.faccao_id <= 15);
  assert.deepEqual(completar(db), ['75 NPCs']); assert.equal(completar(db).length, 0); assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
  const q = abrirPartida(db), b = q.estado.tabelas; assert.equal(q.estado.turno, 3); assert.equal(Object.keys(b.faccao).length, 90); assert.equal(Object.keys(b.cidade).length, Object.keys(P0.estado.tabelas.cidade).length);
  for (let f = 1; f <= 15; f++) assert.deepEqual(b.faccao[f], a.faccao[f]); for (const t of ['primitivo', 'modificador', 'pesquisa', 'tropa', 'exercito', 'obra']) assert.deepEqual(dele(b, t), dele(a, t)); for (const i in a.provincia) assert.equal(b.provincia[i].populacao, a.provincia[i].populacao);
  const eco = economia(q.base, q.estado); for (const f in eco) for (const k in eco[f]) assert.ok(Number.isFinite(eco[f][k])); q.voltar(); assert.equal(Object.keys(q.estado.tabelas.faccao).length, 90); q.voltar(); assert.equal(Object.keys(q.estado.tabelas.faccao).length, 90); q.turno({ simular: true }); assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
});
test('terra livre de partida antiga passa ao vassalo que a recebeu na semente', () => {
  const { db } = nova(), terra = [1268, 1269, 1318, 1336, 1337, 1353]; db.exec(`INSERT INTO entidade VALUES (900, 'Região 131', 'livre', NULL, 1); UPDATE provincia SET entidade_id = 900 WHERE id IN (${terra}); DELETE FROM construcao WHERE cidade_id IN (1268, 1324)`);
  const p = abrirPartida(db); p.turno({ simular: false }); p.turno({ simular: false }); const a = structuredClone(p.estado.tabelas); assert.equal(completar(db).length, 1); assert.equal(completar(db).length, 0);
  const q = abrirPartida(db), b = q.estado.tabelas, g = Object.values(b.entidade).find(e => e.nome === 'Gremamn').id; for (const i of terra) { assert.equal(b.provincia[i].entidade_id, g); assert.equal(b.provincia[i].populacao, a.provincia[i].populacao); }
  assert.ok(!b.entidade[900]); assert.deepEqual(b.faccao, a.faccao); assert.equal(Object.keys(b.construcao).length, Object.keys(P0.estado.tabelas.construcao).length); q.voltar(); q.voltar(); assert.equal(q.estado.tabelas.provincia[1268].entidade_id, g); assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
});
test('30 turnos simulados: regras respeitadas e avisos ao vivo completos', () => {
  const { p, msgs } = nova(), copia = structuredClone(p.estado.tabelas); let pior = 0;
  for (let i = 0; i < 30; i++) { const t = performance.now(); p.turno({ simular: true }); pior = Math.max(pior, performance.now() - t); }
  for (const m of msgs) for (const t in m.delta) { for (const l of m.delta[t].mudou) copia[t][l.id] = l; for (const i of m.delta[t].saiu) delete copia[t][i]; }
  assert.deepEqual(copia, p.estado.tabelas);
  for (const c of Object.values(p.estado.tabelas.cidade)) { const k = Object.values(p.estado.tabelas.construcao).filter(x => x.cidade_id === c.id); assert.ok(k.length <= p.base.rank[c.rank].vagas); }
  for (const f of Object.values(p.estado.tabelas.faccao)) assert.ok(Number.isFinite(f.tesouro));
  console.log('turno mais lento:', Math.round(pior), 'ms');
});
