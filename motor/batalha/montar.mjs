// Monta uma batalha de teste: escolhe as tropas dentro dos pontos e põe os dois exércitos no campo.
import { TROPAS, CLASSES, ehPique, atirador } from './tropas.mjs';
import { criarCampo, TERRENOS, LADO } from './campo.mjs';
import { criarBatalha, unidade } from './regras.mjs';

export const EXERCITOS = {
  piquetiro: { nome: 'Pique e Tiro', tropas: { piqueiros: 3, mosqueteiros: 3, arcabuzeiros: 1, piqpesados: 1, reiters: 2, hussardos: 1, arccav: 1, colubrina: 1, falconete: 1 } },
  arvore: { nome: 'Unidades da árvore', tropas: { alabardeiros: 2, piqueiros: 2, arqlongos: 2, besteiros: 2, rodeleiros: 1, homensarmas: 2, gendarmes: 1, cavleve: 1, arqueiros: 1 } },
  fichas: { nome: 'Tropas das fichas', tropas: { infleve: 4, infpesada: 4, cavleve: 2, homensarmas: 2 } },
  choque: { nome: 'Infantaria de choque', tropas: { piqpesados: 3, zweihanders: 2, rodeleiros: 2, arcabuzeiros: 3, gendarmes: 2, falconete: 1 } },
  estepe: { nome: 'Cavalaria da estepe', tropas: { arqcav: 4, hussardos: 3, cavleve: 2, levascav: 2, infleve: 2, arqueiros: 2 } },
  milicia: { nome: 'Levas e milícia (fraco)', tropas: { levas: 4, alabardeiros: 2, infleve: 3, arqueiros: 2, cavleve: 1, sapadores: 1 } }
};
export const TAMANHOS = { pequena: { nome: 'Pequena', pontos: 620 }, media: { nome: 'Média', pontos: 950 }, grande: { nome: 'Grande', pontos: 1350 } };
export const TIPOS = { aberta: { nome: 'Campo aberto', diz: 'Os dois lados avançam.' }, ataque: { nome: 'Atacar trincheiras', diz: 'O inimigo tem um quinto a menos de tropas, atrás de trincheiras.' }, defesa: { nome: 'Defender trincheiras', diz: 'Você tem um quinto a menos de tropas, atrás de trincheiras.' } };
export const custoDe = l => Object.entries(l).reduce((s, [k, n]) => s + TROPAS[k].custo * n, 0);

// reparte os pontos seguindo as proporções da lista
export function recrutar(proporcao, pontos) { const l = {}; let resta = pontos; for (;;) { const k = Object.keys(proporcao).filter(k => TROPAS[k].custo <= resta).sort((a, b) => ((l[a] ?? 0) + .5) / proporcao[a] - ((l[b] ?? 0) + .5) / proporcao[b])[0]; if (!k || Object.values(l).reduce((s, n) => s + n, 0) >= 30) return l; l[k] = (l[k] ?? 0) + 1; resta -= TROPAS[k].custo; } }

// linha de frente no meio (pique e tiro alternados), ligeiros e canhões à frente, reserva atrás, cavalaria nas alas. Tudo calculado para o sul e espelhado para o norte.
// j = janela do núcleo { ox, oy, l, a }: as contas são feitas dentro dela, como num campo pequeno, e depois levadas para o campo grande
function posicionar(campo, j, lado, lista, proximo, trincheira) {
  const { L, casas } = campo, { ox, oy, l: Lj, a: A } = j, todas = Object.entries(lista).flatMap(([k, n]) => Array(n).fill(k)), de = f => todas.filter(k => f(TROPAS[k], CLASSES[TROPAS[k].classe], { tipo: k })), ocup = new Set(), r = [];
  const livre = (x, y, art) => { const c = casas[y * L + x]; return !ocup.has(y * L + x) && TERRENOS[c.t].dif < (art ? 2 : 3); };
  const poe = (tipo, x, y) => { let m = null; for (let Y = A - 6; Y < A; Y++) for (let X = 0; X < Lj; X++) { const [cx, cy] = lado ? [ox + Lj - 1 - X, oy + A - 1 - Y] : [ox + X, oy + Y]; if (!livre(cx, cy, CLASSES[TROPAS[tipo].classe].art)) continue; const d = Math.abs(X - x) + Math.abs(Y - y) * 1.7; if (!m || d < m.d) m = { d, cx, cy }; } if (!m) return; ocup.add(m.cy * L + m.cx); const u = unidade(proximo(), lado, tipo, m.cx, m.cy, lado ? 2 : 6); r.push(u); return u; };
  const piques = de((t, c, u) => ehPique(u)), tiro = de((t, c, u) => atirador(u) && !c.ligeira), espadas = de((t, c, u) => !c.montado && !c.art && !c.ligeira && !ehPique(u) && !atirador(u)), dispersos = de((t, c) => c.ligeira && !c.montado), canhoes = de((t, c) => c.art), pesada = de((t, c) => c.montado && !c.ligeira), leve = de((t, c) => c.montado && c.ligeira);
  const linha = []; while (piques.length || tiro.length) { if (tiro.length) linha.push(tiro.shift()); if (piques.length) linha.push(piques.shift()); if (tiro.length > piques.length) linha.push(tiro.shift()); }
  while (espadas.length) linha.splice(linha.length >> 1, 0, espadas.shift()); const max = Math.max(5, Math.min(Lj - 10, Math.ceil(linha.length * .72))), frente = linha.length > 6 ? linha.slice(0, max) : linha, reserva = linha.slice(frente.length), meio = (Lj - 1) / 2, f0 = meio - (frente.length - 1) / 2;
  const naFrente = frente.map((k, i) => poe(k, Math.round(f0 + i), A - 5)); reserva.forEach((k, i) => poe(k, Math.round(meio + (i - (reserva.length - 1) / 2) * 2), A - 3));
  canhoes.forEach((k, i) => poe(k, Math.round(meio + (i - (canhoes.length - 1) / 2) * Math.max(2, frente.length / (canhoes.length + .5))), A - 6)); dispersos.forEach((k, i) => poe(k, Math.round(meio + (i % 2 ? 1 : -1) * (frente.length / 2 - 1 - (i >> 1) * 2)), A - 6));
  pesada.forEach((k, i) => poe(k, Math.round(meio + (i % 2 ? 1 : -1) * (frente.length / 2 + 1 + (i >> 2))), (i >> 1) % 2 ? A - 3 : A - 5)); leve.forEach((k, i) => poe(k, Math.round(meio + (i % 2 ? 1 : -1) * (frente.length / 2 + 2 + Math.ceil(pesada.length / 4) + (i >> 1))), A - 6));
  if (trincheira) for (const u of naFrente) if (u) casas[u.y * L + u.x].forte = u.dir; return r;
}
// quão longe os dois exércitos acampam. a = casas de fundo do núcleo; as zonas de partida são as 6 primeiras e as 6 últimas
export const DISTANCIAS = { perto: { nome: 'Perto (1,5 km)', a: 24, limite: 24, diz: 'As linhas começam a 1,5 km uma da outra.' }, media: { nome: 'Média (4 km)', a: 49, limite: 32, diz: 'Dá tempo de manobrar antes do choque.' }, longe: { nome: 'Longe (10 km)', a: 109, limite: 46, diz: 'Os exércitos marcham um contra o outro. Use a marcha e as estradas.' } };
// o = { exercitos: [lista, lista], campo, tipo, semente, distancia }
export function montar({ exercitos, campo = 'colinas', tipo = 'aberta', semente = 1, distancia = 'perto', limite }) {
  const D = DISTANCIAS[distancia] ?? DISTANCIAS.perto, maior = Math.max(...exercitos.map(l => Object.values(l).reduce((s, n) => s + n, 0))), l = Math.max(22, Math.min(36, 15 + maior)), a = D.a, ox = (LADO - l) >> 1, oy = (LADO - a) >> 1, j = { ox, oy, l, a };
  const zonas = [[ox, oy + a - 6, ox + l - 1, oy + a - 1], [ox, oy, ox + l - 1, oy + 5]], c = criarCampo({ campo, semente, nucleo: { x0: ox, y0: oy, x1: ox + l - 1, y1: oy + a - 1, zonas } }); let id = 0;
  const unidades = [0, 1].flatMap(s => posicionar(c, j, s, exercitos[s], () => ++id, tipo === (s ? 'ataque' : 'defesa')));
  return criarBatalha({ campo: { ...c, tipo, zonas, distancia }, unidades, semente, limite: limite ?? D.limite, postura: [tipo === 'defesa' ? 1 : 0, tipo === 'ataque' ? 1 : 0] });
}
export const naZonaDe = (E, lado, x, y) => { const z = E.zonas?.[lado]; return !!z && x >= z[0] && x <= z[2] && y >= z[1] && y <= z[3]; };      // onde dá para reposicionar antes de começar
