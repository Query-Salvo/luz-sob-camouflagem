import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TROPAS, NOMES, ARMAS, CLASSES } from '../motor/batalha/tropas.mjs';
import { criarCampo, CAMPOS, DX, DY, METROS } from '../motor/batalha/campo.mjs';
import { montar, EXERCITOS, recrutar, custoDe } from '../motor/batalha/montar.mjs';
import * as R from '../motor/batalha/regras.mjs';
import { pensar } from '../motor/batalha/ia.mjs';

// campo liso com as unidades dadas: [lado, tipo, x, y, dir]
const liso = (l, semente = 1, lado = 14) => { const L = lado, A = lado; return R.criarBatalha({ campo: { L, A, campo: 'planicie', semente, casas: Array.from({ length: L * A }, () => ({ t: 'aberto', h: 0 })) }, unidades: l.map((u, i) => R.unidade(i + 1, ...u)), semente }); };
const confere = E => {
  const s = new Set(); for (const u of E.unidades) { if (u.fora) { assert.equal(u.combate.length, 0); continue; } const k = u.y * E.L + u.x; assert.ok(!s.has(k), 'duas unidades na mesma casa'); s.add(k); assert.ok(R.casa(E, u.x, u.y) && R.casa(E, u.x, u.y).t !== 'agua'); assert.ok(u.homens > 0); if (u.coesao === 3) assert.equal(u.combate.length, 0); for (const id of u.combate) { const v = R.porId(E, id); assert.ok(v.combate.includes(u.id) && Math.max(Math.abs(v.x - u.x), Math.abs(v.y - u.y)) === 1); } }
};
const jogar = E => { let n = 0; while (!E.fim) { for (const o of pensar(E)) { R.ordenar(E, o); confere(E); if (E.fim) break; assert.ok(++n < 5000); } R.encerrar(E); confere(E); } return E; };

test('toda unidade tem classe, arma e capacidades que existem', () => { for (const [k, t] of Object.entries(TROPAS)) { assert.ok(CLASSES[t.classe], k); if (t.arma) assert.ok(ARMAS[t.arma], k); for (const p of t.pontos) assert.ok(NOMES[p], `${k}: ${p}`); } });
test('o mesmo número repete o campo, e as unidades começam em casas livres', () => { for (const campo in CAMPOS) { assert.deepEqual(criarCampo({ L: 26, A: 24, campo, semente: 5 }), criarCampo({ L: 26, A: 24, campo, semente: 5 })); for (const distancia of ['perto', 'longe']) confere(montar({ exercitos: [EXERCITOS.piquetiro.tropas, EXERCITOS.estepe.tropas], campo, semente: 9, distancia })); } });
test('o campo tem 30 km de lado, com estradas, e a distância escolhida separa os exércitos', () => {
  const C = criarCampo({ campo: 'rio', semente: 3 }); assert.equal(C.L * METROS, 30000); assert.equal(C.A * METROS, 30000); assert.ok(C.vias.length > 5); assert.ok(C.casas.some(c => c.t === 'ponte'));
  const sep = d => { const E = montar({ exercitos: [EXERCITOS.piquetiro.tropas, EXERCITOS.estepe.tropas], campo: 'planicie', semente: 4, distancia: d }); return E.zonas[0][1] - E.zonas[1][3]; }; assert.ok(sep('perto') < sep('media') && sep('media') < sep('longe')); assert.ok(sep('longe') * METROS >= 9000);
});
test('marcha em coluna anda o triplo longe do inimigo e pela estrada o passo é mais barato', () => {
  const E = liso([[0, 'piqueiros', 3, 12, 6], [1, 'piqueiros', 10, 1, 2]], 1, 40), u = E.unidades[0], pa = R.alcance(E, u), longe = [...pa.values()].filter(c => c.marcha); assert.ok(longe.length > 0); assert.ok(Math.max(...longe.map(c => Math.hypot(c.x - 3, c.y - 12))) > Math.max(...[...pa.values()].filter(c => !c.marcha).map(c => Math.hypot(c.x - 3, c.y - 12))) * 2);
  const F = liso([[0, 'piqueiros', 3, 12, 6], [1, 'piqueiros', 10, 1, 2]], 1, 40); for (let y = 0; y < 40; y++) R.casa(F, 3, y).via = true; const passo = G => R.alcance(G, G.unidades[0], 3).get(11 * 40 + 3).custo; assert.equal(passo(E), 4); assert.equal(passo(F), 3);
});
test('recrutar respeita os pontos', () => { for (const e of Object.values(EXERCITOS)) assert.ok(custoDe(recrutar(e.tropas, 950)) <= 950); });
test('pique firme barra a carga de lança; pelo flanco a carga derruba a coesão', () => {
  let E = liso([[0, 'homensarmas', 5, 8, 6], [1, 'piqueiros', 5, 5, 2]]), c = R.alvosCarga(E, E.unidades[0])[0]; assert.ok(R.previsao(E, E.unidades[0], c).choque.liq < 0); E.unidades[1].dir = 4; E = liso([[0, 'homensarmas', 8, 5, 4], [1, 'piqueiros', 5, 5, 2]]); c = R.alvosCarga(E, E.unidades[0])[0]; assert.equal(c.flanco, 0, 'de lado exato não conta'); E = liso([[0, 'homensarmas', 5, 2, 2], [1, 'piqueiros', 5, 5, 2]]); c = R.alvosCarga(E, E.unidades[0])[0]; assert.equal(c.flanco, 2); R.ordenar(E, { tipo: 'carregar', id: 1, alvo: 2 }); assert.ok(E.unidades[1].coesao > 0);
});
test('atirador ao lado de pique fica protegido da cavalaria', () => { const E = liso([[0, 'arcabuzeiros', 5, 8, 6], [0, 'piqueiros', 6, 8, 6], [1, 'homensarmas', 5, 5, 2]]); assert.ok(R.protegida(E, E.unidades[0], E.unidades[2])); E.unidades[1].x = 9; assert.ok(!R.protegida(E, E.unidades[0], E.unidades[2])); });
test('um tiro por vez, e a zona de controle prende', () => {
  const E = liso([[0, 'mosqueteiros', 5, 8, 6], [1, 'infpesada', 5, 5, 2]]); assert.ok(R.ordenar(E, { tipo: 'atirar', id: 1, alvo: 2 }).ok); assert.ok(R.ordenar(E, { tipo: 'atirar', id: 1, alvo: 2 }).erro); assert.ok(E.unidades[1].homens < 500);
  const F = liso([[0, 'cavleve', 5, 6, 6], [1, 'homensarmas', 5, 5, 2]]); for (const c of R.alcance(F, F.unidades[0]).values()) { const [x, y] = c.cam[0]; assert.ok(Math.hypot(x - 5, y - 5) > 1, 'só pode sair se afastando'); }
});
test('trincheira cobre a frente', () => { const E = liso([[0, 'mosqueteiros', 5, 8, 6], [1, 'infpesada', 5, 6, 2]]), antes = R.tiro(E, ...E.unidades).media; R.casa(E, 5, 6).forte = 2; assert.ok(R.tiro(E, ...E.unidades).media < antes * .6); });
test('batalhas inteiras entre computadores terminam sem quebrar nenhuma regra', () => { const ks = Object.keys(EXERCITOS); let i = 0; for (const campo in CAMPOS) for (const tipo of ['aberta', 'ataque', 'defesa']) { const E = jogar(montar({ exercitos: [recrutar(EXERCITOS[ks[i % 6]].tropas, 800), recrutar(EXERCITOS[ks[(i * 5 + 2) % 6]].tropas, 800)], campo, tipo, semente: ++i * 17 })); assert.ok(E.fim); } });
test('a mesma semente dá a mesma batalha', () => { const f = () => JSON.stringify(jogar(montar({ exercitos: [recrutar(EXERCITOS.fichas.tropas, 600), recrutar(EXERCITOS.choque.tropas, 600)], campo: 'colinas', semente: 77 })).unidades.map(u => [u.x, u.y, u.homens])); assert.equal(f(), f()); });
