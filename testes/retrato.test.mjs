// Critérios de aceitação dos retratos. Rode com: npm run teste
import test from 'node:test';
import assert from 'node:assert/strict';
import { semear, completar as completarPartida } from '../banco/semear.mjs';
import { abrirPartida } from '../servidor/partida.mjs';
import { traduzir } from '../servidor/ia.mjs';
import { CAMPOS, CATALOGOS, completar, faixaEtaria, idadeVisual, opcoes, validar, aleatorizar } from '../motor/retrato/dna.mjs';
import { ageCharacter, applyEvent } from '../motor/retrato/idade.mjs';
import { aparenciaDaFicha, generateAppearanceFromBio } from '../motor/retrato/ficha.mjs';
import { desenhar, sobreposicao } from '../motor/retrato/svg.mjs';
import { chavePintura, pedidoPintura, PortraitRenderer, RetratoEmCamadas, RetratoPintado } from '../motor/retrato/renderizador.mjs';

const ap = p => JSON.parse(p.aparencia), humano = (m = {}) => completar({ ...aparenciaDaFicha({ nome: 'Teste', sexo: 'masculino', idade: 25, cultura: 'franco' }, { seed: 77 }).appearance, hair_color: 'castanho', ...m });

test('(a) Aevianor: loiro platinado, rosto fino, alto, ordem sagrada, 16 anos', async () => {
  const { appearance: a, inferred_fields: i, leitor } = await generateAppearanceFromBio({ nome: "Aevianor L'Aevia", idade: 16, descricao_fisica: 'Alto, rosto fino, cabelos loiros quase brancos.', historia: 'Grão-Mestre de uma ordem de cavalaria solar.' }, {});
  assert.equal(leitor, 'regras'); assert.equal(a.hair_color, 'loiro_platinado'); assert.equal(a.face_shape, 'fino'); assert.ok(['alto', 'muito_alto'].includes(a.height_tier)); assert.equal(a.clothing_style, 'ordem_sagrada'); assert.equal(a.age, 16); assert.deepEqual(validar(a), []);
  const palpite = Object.fromEntries(i.map(x => [x.campo, x.palpite])); assert.equal(palpite.hair_color, false); assert.equal(palpite.nose_shape, true);
});
test('(b) Caramuru: salamandri com brânquias e cauda, 1,40 m, marcas amarelas', async () => {
  const { appearance: a } = await generateAppearanceFromBio({ nome: 'Caramuru', descricao_fisica: 'Salamandri com condição de axolote, 1,40 m de altura, marcas amarelas no rosto.' }, {}), E = CATALOGOS.species.find(e => e.id === a.species);
  assert.equal(a.species, 'salamandri'); assert.ok(E.partes.includes('branquias') && E.partes.includes('cauda')); assert.equal(a.height, 140); assert.ok(a.marks.includes('manchas_amarelas')); assert.match(a.skin_tone, /amarel|azul/);
});
test('(c) 40 turnos: o castanho fica grisalho aos poucos, sem saltos, e igual para a mesma semente', () => {
  let a = humano(), b = humano(), antes = a.grey; for (let t = 0; t < 40; t++) { a = ageCharacter(a, 1); b = ageCharacter(b, 1); assert.ok(a.grey >= antes && a.grey - antes < .12, `salto de ${antes} para ${a.grey} aos ${a.age}`); antes = a.grey; }
  assert.equal(a.age, 65); assert.ok(a.grey > .3); assert.deepEqual(a, b); assert.notEqual(a.hair_color_current, humano().hair_color_current); assert.deepEqual(ageCharacter(humano(), 40), a);
});
test('(d) elfo de 22 anos continua jovem depois de 40 turnos', () => {
  let a = completar({ ...aparenciaDaFicha({ nome: 'Elfo', especie: 'elfo', idade: 22 }, { seed: 5 }).appearance }); for (let t = 0; t < 40; t++) a = ageCharacter(a, 1);
  assert.equal(a.age, 62); assert.match(faixaEtaria(idadeVisual(a.species, a.age)).nome, /jovem/i); assert.ok(a.grey < .1);
});
test('(e) atributo travado nunca muda com a idade, com acontecimentos nem ao aleatorizar', () => {
  const t = ['grey', 'wrinkles', 'weight_tier', 'baldness', 'facial_hair_style', 'hair_style', 'accessory', 'hair_color', 'marks'], a = humano({ locked_traits: t }); let b = ageCharacter(a, 55); b = applyEvent(b, 'doenca'); b = applyEvent(b, 'ferimento_batalha'); b = aleatorizar(b, 999); for (const k of t) assert.deepEqual(b[k], a[k], k);
});
test('(f) cor nova no catálogo aparece no editor e é aceita, sem mexer em código', () => {
  const C = { ...CATALOGOS, hair_color: [...CATALOGOS.hair_color, { id: 'azul_teste', nome: 'Azul de teste', cor: '#2244cc' }] }, a = completar({ ...humano(), hair_color: 'azul_teste', grey: 0 }, C);
  assert.ok(opcoes('hair_color', 'humano', C).some(o => o.id === 'azul_teste')); assert.deepEqual(validar(a, C), []); assert.ok(validar(a).length); assert.match(a.hair_color_current, /^#/);
});
test('retratos: mesmo DNA dá o mesmo desenho, e toda opção do catálogo desenha sem erro', async () => {
  const a = humano(), semIds = s => s.replace(/r\d+([a-z])/gi, '$1').replace(/r\d+/g, ''); assert.equal(semIds(desenhar(a)), semIds(desenhar(structuredClone(a))));
  for (const s of CATALOGOS.species) for (const c of CAMPOS.filter(c => c.catalogo && c.id !== 'species')) for (const o of opcoes(c.catalogo, s.id)) { const d = desenhar(completar({ ...a, species: s.id, [c.id]: c.tipo === 'lista' ? [o.id] : o.id }), { simples: true }); assert.ok(!/NaN|undefined/.test(d), `${s.id} ${c.id}=${o.id}`); }
});
test('moldura e estado saem sozinhos, para ir por cima do retrato em 3D', () => {
  const a = humano(), s = sobreposicao({ ap: a, moldura: 'imperador', estado: 'prisioneiro' }); assert.match(s, /^<svg/); assert.ok(!/undefined|NaN/.test(s)); for (const [, i] of s.matchAll(/url\(#(\w+)\)/g)) assert.ok(s.includes(`id="${i}"`)); assert.notEqual(sobreposicao({ ap: a, estado: 'morto' }), sobreposicao({ ap: a }));
});
test('PortraitRenderer: camadas e pintura; a chave da pintura só muda quando a aparência muda', async () => {
  const a = humano(), k = chavePintura(a, 3); assert.equal(chavePintura(ageCharacter(a, 1), 3), k); assert.notEqual(chavePintura(ageCharacter(a, 30), 3), k); assert.notEqual(chavePintura({ ...a, eye_color: 'verde' }, 3), k);
  await assert.rejects(new PortraitRenderer().render(a)); assert.match(await new RetratoEmCamadas().render(a), /^<svg/);
  const com = new RetratoPintado({ existe: async c => c === k && '/retratos/x.png' }); assert.match(await com.render(a, { id: 3 }), /retratos\/x\.png/); assert.ok(!(await com.render(a, { id: 4 })).includes('x.png')); assert.ok(!/undefined|NaN/.test(pedidoPintura(a)));
});
test('leitura por IA: o que ela lê entra, o que ela não sabe vira palpite, e falha cai nas regras', async () => {
  const campos = Object.fromEntries(CAMPOS.map(c => [c.id, c.tipo === 'cat' ? 'nao_informado' : c.tipo === 'lista' ? [] : -1])), f = { nome: 'X', sexo: 'masculino', idade: 30 };
  const bom = await generateAppearanceFromBio(f, { llm: async () => traduzir({ campos: { ...campos, hair_color: 'ruivo_vivo', eye_color: 'verde' }, do_texto: ['hair_color'] }) }); assert.equal(bom.leitor, 'IA'); assert.equal(bom.appearance.hair_color, 'ruivo_vivo'); const p = Object.fromEntries(bom.inferred_fields.map(x => [x.campo, x.palpite])); assert.equal(p.hair_color, false); assert.equal(p.eye_color, true); assert.equal(p.jaw, true); assert.deepEqual(validar(bom.appearance), []);
  const mau = await generateAppearanceFromBio(f, { llm: async () => { throw new Error('caiu'); } }); assert.equal(mau.leitor, 'regras'); assert.ok(mau.aviso); assert.deepEqual(validar(mau.appearance), []);
});
test('toda facção tem governante com retrato válido; o turno envelhece, voltar desfaz e o histórico guarda', () => {
  const db = semear(':memory:'), p = abrirPartida(db), P = () => p.estado.tabelas.personagem; for (const f of Object.values(p.estado.tabelas.faccao)) { const g = Object.values(P()).filter(x => x.faccao_id === f.id && x.papel === 'governante'); assert.equal(g.length, 1, f.nome); assert.equal(g[0].nome, f.governante); } for (const x of Object.values(P())) assert.deepEqual(validar(ap(x)), [], x.nome);
  const antes = structuredClone(P()); p.turno({}); p.turno({}); for (const i in antes) if (P()[i].estado === 'vivo') assert.equal(ap(P()[i]).age, ap(antes[i]).age + 2);   // quem morreu parou de envelhecer const h = p.personagens.historico({ id: 1 }).lista; assert.deepEqual(h.map(x => x.turno), [1, 2, 3]); assert.equal(h[0].aparencia.age, ap(antes[1]).age);
  p.personagens.salvar({ id: 2, estado: 'morto' }); const morto = ap(P()[2]).age; assert.ok(p.personagens.anosPorTurno({ valor: .5 }).ok); p.turno({}); p.turno({}); assert.equal(ap(P()[1]).age, ap(antes[1]).age + 3); assert.equal(ap(P()[2]).age, morto); for (let i = 0; i < 4; i++) p.voltar(); assert.deepEqual(P(), antes);
});
test('salvar, acontecimento, criar e excluir personagem; entrada ruim é recusada', async () => {
  const p = abrirPartida(semear(':memory:')), x = p.personagens, P = () => p.estado.tabelas.personagem, a = ap(P()[1]); assert.ok(x.salvar({ id: 1, aparencia: { ...a, hair_color: 'inexistente' } }).erro); assert.ok(x.salvar({ id: 999 }).erro); assert.ok(x.evento({ id: 1, evento: 'nada' }).erro); assert.ok(x.anosPorTurno({ valor: -1 }).erro); assert.ok((await x.gerar({ ficha: {} })).erro); assert.ok(x.excluir({ id: 1 }).erro);
  assert.ok(x.salvar({ id: 1, aparencia: { ...a, eye_color: 'verde' }, palpites: ['jaw'] }).ok); assert.equal(ap(P()[1]).eye_color, 'verde'); assert.equal(P()[1].palpites, '["jaw"]'); assert.ok(x.evento({ id: 1, evento: 'perda_olho' }).ok); assert.ok(ap(P()[1]).marks.includes('tapa_olho'));
  const r = x.criar({ ficha: { nome: 'Fulana', sexo: 'feminino' }, faccao: 2 }); assert.ok(r.ok); assert.equal(P()[r.id].nome, 'Fulana'); assert.ok((await x.gerar({ ficha: { nome: 'Fulana' } })).ok); assert.ok(x.excluir({ id: r.id }).ok); assert.equal(P()[r.id], undefined);
});
test('partida antiga ganha os retratos, mais novos nos turnos guardados', () => {
  const db = semear(':memory:'), p = abrirPartida(db); p.turno({}); p.turno({}); db.exec("DELETE FROM personagem; DELETE FROM regra WHERE chave = 'ANOS_POR_TURNO'; UPDATE foto_turno SET estado = json_remove(estado, '$.personagem')");
  assert.equal(completarPartida(db).length, 1); assert.equal(completarPartida(db).length, 0); const q = abrirPartida(db), P = () => q.estado.tabelas.personagem, a = ap(P()[15]).age; assert.equal(a, 16); q.voltar(); q.voltar(); assert.equal(ap(P()[15]).age, 14); q.turno({}); assert.equal(ap(P()[15]).age, 15);
});
