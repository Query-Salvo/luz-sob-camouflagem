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
  const eco = economia(P0.base, P0.estado, { fixas: false }); let n = 0;   // as fichas não têm os efeitos das construções fixas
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
  const { p } = nova(), T = () => p.estado.tabelas, tec = p.base.tec, eco = () => economia(p.base, p.estado, { fixas: false })[CAL], pesq = t => p.ordenar(CAL, 'pesquisar', { tecnologia: t });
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
  const r = economia(p.base, e)[CAL]; for (const k in r) if (!['relacoes', 'fixas'].includes(k)) assert.ok(Number.isFinite(r[k]) && (k === 'lucro' || r[k] >= 0), k);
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
  const eco = economia(q.base, q.estado); for (const f in eco) for (const k in eco[f]) if (!['relacoes', 'fixas'].includes(k)) assert.ok(Number.isFinite(eco[f][k])); q.voltar(); assert.equal(Object.keys(q.estado.tabelas.faccao).length, 90); q.voltar(); assert.equal(Object.keys(q.estado.tabelas.faccao).length, 90); q.turno({ simular: true }); assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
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
test('diplomacia: propostas, NPC responde, guerra chama aliados, paz, custos', () => {
  const { p } = nova(), T = () => p.estado.tabelas, F = Object.values(T().faccao), npc = F.filter(f => f.npc).slice(0, 2).map(f => f.id), SOL = id('Império do Sol Negro'), SUS = id('Susserania Áurea');
  const ord = (f, d) => p.ordenar(f, 'diplomacia', d), ativas = () => Object.values(T().relacao).filter(r => r.situacao === 'ativa');
  assert.ok(ord(CAL, { acao: 'propor', alvo: npc[0], tipo: 'alianca' }).ok); assert.ok(ord(CAL, { acao: 'propor', alvo: npc[0], tipo: 'alianca' }).erro);
  assert.ok(ord(CAL, { acao: 'propor', alvo: npc[1], tipo: 'comercio' }).ok); assert.ok(ord(CAL, { acao: 'propor', alvo: SOL, tipo: 'defensiva' }).ok);
  assert.ok(ord(CAL, { acao: 'propor', alvo: npc[1], tipo: 'vassalo' }).ok);       // NPC aceita vassalo...
  assert.ok(ord(SUS, { acao: 'propor', alvo: npc[0], tipo: 'suserano' }).ok);     // ...mas não vira vassalo de ninguém
  const antes = economia(p.base, p.estado)[CAL]; p.turno();
  assert.equal(ativas().length, 3); assert.equal(Object.values(T().relacao).filter(r => r.situacao === 'proposta').length, 1);
  assert.ok(ativas().some(r => r.tipo === 'vassalagem' && r.a === CAL && r.b === npc[1]));
  const e = economia(p.base, p.estado)[CAL]; assert.ok(e.diplomacia > 0 && e.comercio_acordos > 0 && e.tributo_suserano > 0 && e.subsidio_suserano > 0); assert.equal(antes.diplomacia, 0);
  assert.ok(Math.abs(e.lucro - (e.rendimentos - e.gastos)) < 1e-6);
  const prop = Object.values(T().relacao).find(r => r.situacao === 'proposta'); assert.ok(p.ordenar(CAL, 'diplomacia', { acao: 'aceitar', id: prop.id }).erro);   // só o destinatário aceita
  assert.ok(ord(SOL, { acao: 'aceitar', id: prop.id }).ok); assert.ok(ord(SUS, { acao: 'declarar', alvo: CAL, tipo: 'guerra' }).ok); p.turno();
  const guerras = ativas().filter(r => r.tipo === 'guerra'); assert.deepEqual(guerras.map(r => r.b).sort((a, b) => a - b), [CAL, SOL, npc[0], npc[1]].sort((a, b) => a - b));   // aliados, defensivo e suserano entram
  assert.ok(guerras.every(r => r.a === SUS)); assert.ok(ord(CAL, { acao: 'propor', alvo: SUS, tipo: 'alianca' }).erro);
  assert.ok(ord(CAL, { acao: 'propor', alvo: SUS, tipo: 'paz' }).ok); p.turno(); const paz = Object.values(T().relacao).find(r => r.tipo === 'paz');
  assert.ok(ord(SUS, { acao: 'aceitar', id: paz.id }).ok); p.turno(); assert.ok(!ativas().some(r => r.tipo === 'guerra' && (r.a === CAL || r.b === CAL)));
  const rel = ativas().find(r => r.tipo === 'alianca'); assert.ok(ord(CAL, { acao: 'romper', id: rel.id }).ok); p.turno(); assert.ok(!T().relacao[rel.id]);
});
test('levas: convocar forma exércitos na capital, custa manutenção de milícia e desmobiliza', () => {
  const { p } = nova(), T = () => p.estado.tabelas, e0 = economia(p.base, p.estado)[CAL];
  assert.ok(e0.levas_inf > 1000 && e0.levas_cav > 100); assert.ok(p.ordenar(CAL, 'convocar', {}).ok); assert.ok(p.ordenar(CAL, 'convocar', {}).erro); p.turno();
  const lv = Object.values(T().exercito).filter(x => x.leva && x.faccao_id === CAL), e1 = economia(p.base, p.estado)[CAL];
  assert.equal(lv.length, 2); assert.ok(lv.every(x => x.provincia_id === T().faccao[CAL].capital_id)); assert.equal(lv.reduce((s, x) => s + x.efetivo, 0), Math.floor(e0.levies_inf + e0.levies_inf_vas) + Math.floor(e0.levies_cav + e0.levies_cav_vas));
  assert.ok(e1.manut_levas > 0 && e1.reservas >= e0.reservas); assert.ok(p.ordenar(CAL, 'desmobilizar', { exercito: Object.values(T().exercito).find(x => !x.leva && x.faccao_id === CAL)?.id ?? 0 }).erro);
  for (const x of lv) assert.ok(p.ordenar(CAL, 'desmobilizar', { exercito: x.id }).ok); p.turno(); assert.equal(economia(p.base, p.estado)[CAL].manut_levas, 0);
});
test('levas: o jogador escolhe quantas convocar', () => {
  const { p } = nova(), T = () => p.estado.tabelas, e0 = economia(p.base, p.estado)[CAL];
  assert.ok(p.ordenar(CAL, 'convocar', { inf: 50, cav: 0 }).erro); assert.ok(p.ordenar(CAL, 'convocar', { inf: e0.levas_inf + 1, cav: 0 }).erro); assert.ok(p.ordenar(CAL, 'convocar', { inf: -5, cav: 200 }).erro);
  assert.ok(p.ordenar(CAL, 'convocar', { inf: 5000, cav: 300 }).ok); assert.ok(p.ordenar(CAL, 'convocar', { inf: e0.levas_inf - 5000 + 1, cav: 0 }).erro);   // a fila já conta
  assert.ok(p.ordenar(CAL, 'convocar', { inf: 1000, cav: 0 }).ok); p.turno();
  const lv = Object.values(T().exercito).filter(x => x.leva && x.faccao_id === CAL), e1 = economia(p.base, p.estado)[CAL];
  assert.equal(lv.find(x => /infantaria/i.test(x.tipo)).efetivo, 6000); assert.equal(lv.find(x => /cavalaria/i.test(x.tipo)).efetivo, 300); assert.ok(e1.levas_inf > e0.levas_inf - 6000 - 1);
});
test('guerra no mapa: marcha, batalha, cerco, ocupação, perda de renda e paz com cessão', () => {
  const { p } = nova(), T = () => p.estado.tabelas, b = p.base, SUS = id('Susserania Áurea'), dono = i => T().entidade[T().provincia[i].entidade_id].faccao_id;
  const fronteira = Object.values(T().provincia).find(x => dono(x.id) === SUS && !T().cidade[x.id] && (b.viz[x.id] ?? []).some(([v]) => dono(v) === CAL)).id;
  assert.ok(p.ordenar(CAL, 'diplomacia', { acao: 'declarar', alvo: SUS, tipo: 'guerra' }).ok); assert.ok(p.ordenar(CAL, 'convocar', { inf: 30000, cav: 5000 }).ok);
  assert.ok(p.ordenar(SUS, 'convocar', { inf: 20000, cav: 0 }).ok); p.turno();
  for (const x of Object.values(T().exercito).filter(x => x.faccao_id === CAL)) assert.ok(p.ordenar(CAL, 'mover', { exercito: x.id, destino: fronteira }).ok);
  for (const x of Object.values(T().exercito).filter(x => x.faccao_id === SUS)) assert.ok(p.ordenar(SUS, 'mover', { exercito: x.id, destino: fronteira }).ok);
  const pop0 = Object.values(T().provincia).filter(x => dono(x.id) === CAL).reduce((s, x) => s + x.populacao, 0);
  let batalhas = 0; for (let t = 0; t < 10 && !(batalhas && T().provincia[fronteira].ocupante === CAL); t++) { p.turno(); batalhas += p.inicio().eventos.filter(e => e.tipo === 'batalha' && e.turno === p.estado.turno - 1).length; }
  assert.ok(batalhas >= 1, 'houve batalha'); assert.equal(T().provincia[fronteira].ocupante, CAL);
  assert.ok(!Object.values(T().exercito).some(x => x.faccao_id === SUS && x.provincia_id === fronteira), 'o vencido recuou');
  const e = economia(b, p.estado)[SUS], livre = structuredClone(p.estado); livre.tabelas.provincia[fronteira].ocupante = null;
  assert.ok(e.ocupadas >= 1 && e.rendimentos < economia(b, livre)[SUS].rendimentos, 'a ocupada não rende ao dono');
  assert.ok(Object.values(T().provincia).filter(x => dono(x.id) === CAL).reduce((s, x) => s + x.populacao, 0) < pop0 * 1.05);
  // ocupação some numa paz branca, fica com quem exige
  assert.ok(p.ordenar(CAL, 'diplomacia', { acao: 'propor', alvo: SUS, tipo: 'paz', termos: 'ceder' }).erro);
  assert.ok(p.ordenar(CAL, 'diplomacia', { acao: 'propor', alvo: SUS, tipo: 'paz', termos: 'exigir' }).ok); p.turno();
  const pz = Object.values(T().relacao).find(r => r.tipo === 'paz'); assert.ok(p.ordenar(SUS, 'diplomacia', { acao: 'aceitar', id: pz.id }).ok); p.turno();
  assert.equal(dono(fronteira), CAL); assert.equal(T().provincia[fronteira].ocupante, null); assert.ok(!Object.values(T().relacao).some(r => r.tipo === 'guerra' && [r.a, r.b].includes(CAL)));
  assert.ok(Object.values(T().provincia).every(x => !x.ocupante || ![CAL, SUS].includes(x.ocupante)));
});
test('combate: o sorteio é repetível e a força segue os números', async () => {
  const { sorte, forca, QUALIDADE } = await import('../motor/guerra.mjs'), a = sorte(42), c = sorte(42); assert.equal(a(), c()); assert.ok(QUALIDADE['Cavalaria pesada'] > QUALIDADE['Infantaria leve']);
  const eco = { 1: { disciplina: 100, choque: 100, fogo: 100, manobra: 100, esprit: 100 } }; assert.equal(forca({ faccao_id: 1, tipo: 'Infantaria leve', efetivo: 1000 }, eco), 1000); assert.equal(forca({ faccao_id: 1, tipo: 'Infantaria leve', efetivo: 1000, leva: 1 }, eco), 600);
});
test('NPCs em guerra convocam, marcham e sitiam; em paz ficam parados', () => {
  const { p } = nova(), T = () => p.estado.tabelas, G = id('Gharazuk'), pos = () => JSON.stringify(Object.values(T().exercito).filter(x => T().faccao[x.faccao_id].npc).map(x => [x.id, x.provincia_id, x.efetivo]));
  const a = pos(); p.turno(); assert.equal(pos(), a, 'em paz nenhum NPC se mexe');
  assert.ok(p.ordenar(CAL, 'diplomacia', { acao: 'declarar', alvo: G, tipo: 'guerra' }).ok); p.turno();
  assert.ok(Object.values(T().exercito).some(x => x.faccao_id === G && x.leva), 'convocou levas');
  for (let t = 0; t < 6; t++) p.turno();
  assert.ok(economia(p.base, p.estado)[CAL].ocupadas >= 1, 'o NPC tomou terra de quem não se defendeu');
  assert.ok(T().faccao[G].tesouro > 0, 'sem quebrar o tesouro');
});
test('NPC perdendo propõe a paz cedendo o que perdeu', () => {
  const { p } = nova(), T = () => p.estado.tabelas, G = id('Gharazuk'), dono = i => T().entidade[T().provincia[i].entidade_id].faccao_id;
  const deG = Object.values(T().provincia).filter(x => dono(x.id) === G && x.id !== T().faccao[G].capital_id).slice(0, 3).map(x => x.id);
  assert.ok(p.ordenar(CAL, 'diplomacia', { acao: 'declarar', alvo: G, tipo: 'guerra' }).ok); p.turno();
  for (const i of deG) T().provincia[i].ocupante = CAL;                     // Calagion ocupa 3 províncias de Gharazuk
  for (let t = 0; t < 8 && !Object.values(T().relacao).some(r => r.tipo === 'paz'); t++) { p.turno(); for (const i of deG) T().provincia[i].ocupante = CAL; }
  const pz = Object.values(T().relacao).find(r => r.tipo === 'paz'); assert.ok(pz, 'o NPC propôs a paz'); assert.equal(pz.proposta_por, G); assert.equal(JSON.parse(pz.termos).tipo, 'ceder');
  assert.ok(p.ordenar(CAL, 'diplomacia', { acao: 'aceitar', id: pz.id }).ok); p.turno();
  assert.ok(deG.every(i => dono(i) === CAL), 'Calagion ficou com as províncias'); assert.ok(!Object.values(T().relacao).some(r => r.tipo === 'guerra' && [r.a, r.b].includes(G)));
});
test('construções fixas: paço, mercado, templo, quartel e castelo entram nas contas; ocupada não conta', () => {
  const { p } = nova(), b = p.base, T = () => p.estado.tabelas, com = economia(b, p.estado)[CAL], sem = economia(b, p.estado, { fixas: false })[CAL], cap = T().faccao[CAL].capital_id;
  assert.equal(com.centralizacao, sem.centralizacao + 3, 'paço +3 de centralização'); assert.ok(com.estabilidade < sem.estabilidade * 0.9 + 1e-6, 'paço e templos baratearam a estabilidade');
  assert.ok(com.mercados > 0 && com.materias > sem.materias); assert.ok(com.reservas > sem.reservas); assert.ok(com.manut_fixas > 0);
  const tp = 'Infantaria pesada', cheio = Object.values(T().tropa).find(t => t.faccao_id === CAL && t.tipo === tp).recrutamento * 1000;
  assert.ok(Math.abs(p.ordenar(CAL, 'recrutar', { provincia: cap, tropa: tp, quantidade: 1000 }).custo - cheio * 0.9) < 1e-6, 'quartel: recrutar 10% mais barato');
  T().provincia[cap].ocupante = id('Susserania Áurea'); assert.equal(economia(b, p.estado)[CAL].centralizacao, sem.centralizacao, 'capital ocupada perde o paço');
});
test('reputação: cai ao declarar guerra e romper, volta aos poucos à base, e NPC recusa quem tem má fama', () => {
  const { p } = nova(), T = () => p.estado.tabelas, G = id('Gharazuk'), K = id('Krulmog'), r0 = T().faccao[CAL].reputacao;
  assert.ok(p.ordenar(CAL, 'diplomacia', { acao: 'declarar', alvo: G, tipo: 'guerra' }).ok); p.turno();
  const r1 = T().faccao[CAL].reputacao; assert.ok(Math.abs(r1 - (r0 - 0.05)) < 0.003, `${r0} → ${r1}`);
  p.turno(); assert.ok(T().faccao[CAL].reputacao > r1 && T().faccao[CAL].reputacao < r0, 'volta aos poucos');
  T().faccao[CAL].reputacao = -0.3; assert.ok(p.ordenar(CAL, 'diplomacia', { acao: 'propor', alvo: K, tipo: 'comercio' }).ok); p.turno();
  assert.ok(!Object.values(T().relacao).some(r => r.tipo === 'comercio' && [r.a, r.b].includes(CAL)), 'NPC recusou');
});
test('liberações: tropas especiais, casus belli, presente, anexação e submissão só com a tecnologia', () => {
  const { p } = nova(), T = () => p.estado.tabelas, G = id('Gharazuk'), cap = T().faccao[CAL].capital_id;
  const dar = tec => p.estado.tabelas.pesquisa[9e6 + tec.length + Object.keys(T().pesquisa).length] = { id: 9e6 + Object.keys(T().pesquisa).length, faccao_id: CAL, tecnologia_id: tec, situacao: 'concluída', turnos_restantes: 0, origem: 'teste' };
  assert.match(p.ordenar(CAL, 'recrutar', { provincia: cap, tropa: 'Gendarmes', quantidade: 500 }).erro, /Gendarmes/);
  assert.match(p.ordenar(CAL, 'presente', { alvo: G, valor: 50000 }).erro, /tecnologia/);
  const vas = Object.values(T().entidade).find(e => e.faccao_id === CAL && e.tipo === 'vassalo'); assert.match(p.ordenar(CAL, 'anexar', { entidade: vas.id }).erro, /Anexatio/);
  for (const t of ['MIL-36', 'DIP-23', 'DIP-18', 'DIP-04', 'DIP-17']) dar(t);
  const r = p.ordenar(CAL, 'recrutar', { provincia: cap, tropa: 'Gendarmes', quantidade: 500 }); assert.ok(r.ok && r.custo > 0, r.erro);
  const tes = T().faccao[G].tesouro, rep0 = T().faccao[CAL].reputacao; assert.ok(p.ordenar(CAL, 'presente', { alvo: G, valor: 200000 }).ok);
  const nv = Object.values(T().provincia).filter(x => x.entidade_id === vas.id).length; assert.ok(p.ordenar(CAL, 'anexar', { entidade: vas.id }).ok);
  assert.ok(p.ordenar(CAL, 'diplomacia', { acao: 'declarar', alvo: G, tipo: 'guerra' }).ok); p.turno();
  assert.ok(Object.values(T().exercito).some(x => x.faccao_id === CAL && x.tipo === 'Gendarmes'));
  assert.ok(T().faccao[G].tesouro > tes, 'presente chegou'); assert.ok(!T().entidade[vas.id] && nv > 0, 'vassalo anexado');
  assert.ok(T().faccao[CAL].reputacao > rep0 - 0.05, 'casus belli e presente amortecem a queda');
  // submissão: com vantagem 4 (capital + 1 província ocupadas)
  const deG = Object.values(T().provincia).filter(x => T().entidade[x.entidade_id]?.faccao_id === G); for (const x of [T().provincia[T().faccao[G].capital_id], deG.find(x => x.id !== T().faccao[G].capital_id)]) x.ocupante = CAL;
  assert.ok(p.ordenar(CAL, 'diplomacia', { acao: 'propor', alvo: G, tipo: 'paz', termos: 'submissao' }).ok); p.turno();
  assert.ok(Object.values(T().relacao).some(r => r.tipo === 'vassalagem' && r.situacao === 'ativa' && r.a === G && r.b === CAL), 'Gharazuk virou vassalo');
});
test('família e sucessão: governante morre, o filho mais velho assume sob regência e as aptidões mudam; sem ninguém, crise', async () => {
  const { governante, linhaSucessao, regenteDe } = await import('../motor/familia.mjs');
  const { p } = nova(), T = () => p.estado.tabelas, g = governante(T(), CAL), ap = x => JSON.parse(x.aparencia);
  const fam = Object.values(T().personagem).filter(x => x.faccao_id === CAL && x.id !== g.id); assert.ok(fam.length >= 1, 'Calagion tem família');
  const h = linhaSucessao(T(), g)[0]; assert.ok(h, 'há herdeiro');
  const a = ap(g); a.age = 130; g.aparencia = JSON.stringify(a); p.turno();
  assert.equal(T().personagem[g.id].estado, 'morto'); const n = governante(T(), CAL); assert.equal(n.id, h.id); assert.equal(T().faccao[CAL].governante, n.nome);
  const r = regenteDe(T(), n), quem = JSON.parse((r ?? n).ficha).atributos; assert.equal(T().faccao[CAL].apt_adm, Math.max(0, quem.apt_adm - (r || JSON.parse(n.ficha).sucedeu === undefined || ap(n).age >= 16 ? 0 : 2)));
  assert.ok(p.inicio().eventos.some(e => e.tipo === 'sucessao' && e.texto.includes(n.nome)));
  // crise: governante sem ninguém
  const G = id('Gharazuk'), gg = governante(T(), G); for (const x of Object.values(T().personagem)) if (x.faccao_id === G && x.id !== gg.id) x.estado = 'morto';
  const b = ap(gg); b.age = 200; gg.aparencia = JSON.stringify(b); p.turno();
  assert.ok(p.inicio().eventos.some(e => ['sucessao', 'familia'].includes(e.tipo) && /Crise de sucessão/.test(e.texto) && e.faccao_id === G)); assert.notEqual(governante(T(), G).id, gg.id);
  p.voltar(); assert.equal(governante(T(), G).id, gg.id, 'voltar desfaz a sucessão');
});
test('senhor de cada vassalo vem da ficha; casamento real com NPC muda o cônjuge de corte e cria o laço', async () => {
  const { senhorDe, casaveis, governante } = await import('../motor/familia.mjs');
  const { p } = nova(), T = () => p.estado.tabelas, vas = Object.values(T().entidade).filter(e => e.tipo === 'vassalo' && T().faccao[e.faccao_id]);
  for (const e of vas) assert.ok(senhorDe(T(), e.id), `${e.nome} tem senhor`);
  const avil = vas.find(e => e.nome === 'Avil'); if (avil) { const s = senhorDe(T(), avil.id); assert.match(s.nome, /Izyaslav/); assert.match(JSON.parse(s.ficha).cargo, /Duque/); }
  for (const e of vas) assert.ok(JSON.parse(senhorDe(T(), e.id).ficha).cargo, 'senhor tem cargo');
  const G = id('Gharazuk'), meu = casaveis(T(), CAL).find(x => x.papel !== 'governante'), dele = casaveis(T(), G).find(x => x.papel !== 'governante' && x.id !== governante(T(), G)?.id);
  if (!meu || !dele) return;   // sem solteiros nesta semente
  const r = p.ordenar(CAL, 'diplomacia', { acao: 'propor', tipo: 'casamento', alvo: G, de: meu.id, para: dele.id }); assert.ok(!r.erro, r.erro);
  p.turno();
  const rel = Object.values(T().relacao).find(x => x.tipo === 'casamento');
  if (rel) { assert.equal(rel.situacao, 'ativa'); assert.equal(T().personagem[dele.id].faccao_id, CAL); assert.equal(T().personagem[meu.id].conjuge, dele.id); }
  else assert.ok(p.inicio().eventos.some(e => /recusou/.test(e.texto)), 'recusou ou aceitou');
  assert.ok(p.ordenar(CAL, 'diplomacia', { acao: 'propor', tipo: 'casamento', alvo: G, de: governante(T(), CAL).id, para: governante(T(), G).id }).erro, 'dois governantes não se casam');
});
