// O DNA do personagem (Appearance): quais campos existem, de que catálogo cada um sai e como validar.
// As opções ficam em catalogos.json. Opção nova lá aparece no editor sem mexer aqui.
import CATALOGOS from './catalogos.json' with { type: 'json' };
import REGRAS from './idade.json' with { type: 'json' };
import CULTURAS from './culturas.json' with { type: 'json' };
export { CATALOGOS, REGRAS, CULTURAS };

const cat = (id, nome, aba, catalogo = id, extra) => ({ id, nome, aba, tipo: 'cat', catalogo, ...extra }), num = (id, nome, aba, extra) => ({ id, nome, aba, tipo: 'num', ...extra });
export const ABAS = [['corpo', 'Corpo'], ['rosto', 'Rosto'], ['cabelo', 'Cabelo e Barba'], ['roupa', 'Roupas e Acessórios'], ['marcas', 'Marcas'], ['fundo', 'Fundo']];
export const CAMPOS = [
  cat('species', 'Espécie', 'corpo'), cat('sex', 'Gênero de apresentação', 'corpo'), cat('form', 'Forma', 'corpo'),
  { id: 'age', nome: 'Idade', aba: 'corpo', tipo: 'int', min: 0, max: 400, passo: 1, un: 'anos' }, { id: 'height', nome: 'Altura', aba: 'corpo', tipo: 'int', min: 40, max: 260, passo: 1, un: 'cm' },
  cat('skin_tone', 'Tom de pele', 'corpo'), cat('body_build', 'Porte', 'corpo'), cat('weight_tier', 'Peso', 'corpo'), num('wrinkles', 'Rugas', 'corpo'), num('stoop', 'Postura curvada', 'corpo'),
  cat('face_shape', 'Formato do rosto', 'rosto'), cat('jaw', 'Mandíbula', 'rosto'), num('cheekbones', 'Maçãs do rosto', 'rosto'), num('chin', 'Queixo', 'rosto'),
  cat('eye_shape', 'Formato dos olhos', 'rosto'), cat('eye_color', 'Cor dos olhos', 'rosto'), cat('nose_shape', 'Nariz', 'rosto'), num('nose_size', 'Tamanho do nariz', 'rosto'),
  cat('mouth_shape', 'Boca', 'rosto'), num('lip_fullness', 'Volume dos lábios', 'rosto'), cat('ears', 'Orelhas', 'rosto'), cat('eyebrow_style', 'Sobrancelhas', 'rosto'), cat('expression', 'Expressão', 'rosto'),
  cat('hair_style', 'Penteado', 'cabelo'), cat('hair_length', 'Comprimento', 'cabelo'), cat('hair_color', 'Cor natural do cabelo', 'cabelo'), num('grey', 'Fios grisalhos', 'cabelo'), cat('baldness', 'Calvície', 'cabelo'),
  cat('facial_hair_style', 'Barba', 'cabelo'), cat('facial_hair_color', 'Cor da barba', 'cabelo', 'hair_color'), cat('eyebrow_color', 'Cor das sobrancelhas', 'cabelo', 'hair_color'),
  cat('clothing_style', 'Estilo da roupa', 'roupa'), cat('clothing_model', 'Corte da roupa', 'roupa'), cat('clothing_primary_color', 'Cor principal', 'roupa', 'cloth_color'), cat('clothing_secondary_color', 'Cor de detalhe', 'roupa', 'cloth_color'), cat('armor', 'Armadura', 'roupa'), cat('headgear', 'Cabeça', 'roupa'), cat('headgear_model', 'Modelo do adorno de cabeça', 'roupa'), cat('accessory', 'Acessório', 'roupa'),
  { id: 'marks', nome: 'Marcas', aba: 'marcas', tipo: 'lista', catalogo: 'marks' }, cat('background', 'Cenário', 'fundo')
];
export const CAMPO = Object.fromEntries(CAMPOS.map(c => [c.id, c]));
const PADRAO = { species: 'humano', sex: 'masculino', form: 'humana', age: 30, birth_turn: 0, height: 172, skin_tone: 'claro', body_build: 'medio', weight_tier: 'medio', wrinkles: 0, stoop: 0, face_shape: 'oval', jaw: 'media', cheekbones: .5, chin: .5, eye_shape: 'amendoado', eye_color: 'castanho', nose_shape: 'reto', nose_size: .5, mouth_shape: 'neutra', expression: 'natural', lip_fullness: .5, ears: 'humana', eyebrow_style: 'reta', hair_style: 'curto_desalinhado', hair_length: 'medio', hair_color: 'castanho', grey: 0, baldness: 'nenhuma', facial_hair_style: 'nenhuma', facial_hair_color: 'castanho', eyebrow_color: 'castanho', clothing_style: 'feudal_ocidental', clothing_model: 'auto', clothing_primary_color: 'carmesim', clothing_secondary_color: 'dourado', armor: 'nenhuma', headgear: 'nenhum', headgear_model: 'auto', accessory: 'nenhum', marks: [], background: 'sala_trono', locked_traits: [], seed: 1 };

// sorteio que depende só da semente e do nome: a mesma pergunta dá sempre a mesma resposta
export function hash(txt) { let h = 2166136261; for (let i = 0; i < txt.length; i++) h = Math.imul(h ^ txt.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return (h ^ h >>> 16) >>> 0; }
export const sorte = (seed, chave) => hash(`${seed}/${chave}`) / 4294967296;
export const escolhe = (seed, chave, lista) => lista[Math.floor(sorte(seed, chave) * lista.length)];
export const entre = (seed, chave, [a, b]) => a + sorte(seed, chave) * (b - a);

export const opcao = (catalogo, id, C = CATALOGOS) => C[catalogo]?.find(o => o.id === id);
export const serve = (o, especie) => !o.especies || o.especies.includes(especie);
export const opcoes = (catalogo, especie, C = CATALOGOS) => C[catalogo].filter(o => serve(o, especie));
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const mistura = (a, b, t) => { const x = hex(a), y = hex(b), k = Math.min(1, Math.max(0, t)); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
// quantos modelos a roupa ou o adorno escolhido tem (1: não há o que escolher). Debaixo da armadura o corte da roupa não aparece
export const quantosModelos = (ap, campo) => campo === 'clothing_model' ? (ap.armor && ap.armor !== 'nenhuma' ? 1 : opcao('clothing_style', ap.clothing_style)?.modelos ?? 1) : ap.headgear === 'chapeu_corte' && ap.clothing_style === 'corte_oriental' ? 3 : opcao('headgear', ap.headgear)?.modelos ?? 1;
export const faixaAltura = (cm, C = CATALOGOS) => (C.height_tier.find(h => cm <= h.ate) ?? C.height_tier.at(-1)).id;

// Devolve uma Appearance completa: preenche o que falta, tira o que a espécie não tem e recalcula os campos derivados.
export function completar(ap, C = CATALOGOS) {
  const r = { ...PADRAO, ...ap }; r.marks = [...new Set(r.marks ?? [])]; r.locked_traits = [...new Set(r.locked_traits ?? [])];
  for (const c of CAMPOS) {
    if (c.tipo === 'num') r[c.id] = Math.round(Math.min(1, Math.max(0, +r[c.id] || 0)) * 1e4) / 1e4;
    if (c.tipo === 'int') r[c.id] = Math.min(c.max, Math.max(c.min, +r[c.id] || 0));
    if (c.tipo === 'cat' && !opcoes(c.catalogo, r.species, C).some(o => o.id === r[c.id])) { const l = opcoes(c.catalogo, r.species, C); r[c.id] = (l.find(o => o.id === PADRAO[c.id]) ?? l[0]).id; }
  }
  r.age = Math.floor(r.age); r.marks = r.marks.filter(m => opcoes('marks', r.species, C).some(o => o.id === m));
  r.height_tier = faixaAltura(r.height, C); return derivar(r, C);
}
// cores de hoje: cabelo já grisalho e pele já mudada pela idade
export function derivar(r, C = CATALOGOS) {
  const B = REGRAS.branco, alvo = mistura(B.grisalho, B.branco, r.grey), e = REGRAS.especies[r.species] ?? {}, v = idadeVisual(r.species, r.age);
  r.hair_color_current = mistura(opcao('hair_color', r.hair_color, C).cor, alvo, r.grey);
  const p = e.pele_velha ? Math.min(1, Math.max(0, (v - e.pele_de) / (e.pele_ate - e.pele_de))) * e.pele_max : 0, pele = opcao('skin_tone', r.skin_tone, C).cor;
  r.skin_color_current = p ? mistura(pele, e.pele_velha, p) : pele; return r;
}
// Idade que o rosto aparenta: até amadurecer, todos crescem no mesmo passo; depois vale o ritmo da espécie.
export function idadeVisual(especie, idade) { const e = REGRAS.especies[especie] ?? REGRAS.especies.humano; return idade <= e.madura ? idade : e.madura + (idade - e.madura) * e.ritmo; }
export const faixaEtaria = v => REGRAS.faixas.find(f => Math.floor(v) <= f.ate) ?? REGRAS.faixas.at(-1);

// Lista de problemas (vazia = válida). O servidor recusa aparência com id fora do catálogo.
export function validar(ap, C = CATALOGOS) {
  const e = []; if (!ap || typeof ap !== 'object' || Array.isArray(ap)) return ['Aparência vazia.'];
  if (!opcao('species', ap.species, C)) return ['Espécie fora do catálogo.'];
  for (const c of CAMPOS) {
    const v = ap[c.id];
    if (c.tipo === 'cat' && !opcoes(c.catalogo, ap.species, C).some(o => o.id === v)) e.push(`${c.nome}: "${String(v).slice(0, 40)}" não está no catálogo.`);
    if (c.tipo === 'num' && !(typeof v === 'number' && v >= 0 && v <= 1)) e.push(`${c.nome}: use um valor de 0 a 1.`);
    if (c.tipo === 'int' && !(Number.isFinite(v) && v >= c.min && v <= c.max)) e.push(`${c.nome}: use um valor de ${c.min} a ${c.max}.`);
    if (c.tipo === 'lista' && !(Array.isArray(v) && v.length <= 20 && v.every(m => opcoes(c.catalogo, ap.species, C).some(o => o.id === m)))) e.push(`${c.nome}: há uma opção fora do catálogo.`);
  }
  if (!Number.isInteger(ap.seed) || !Number.isInteger(ap.birth_turn)) e.push('Semente ou turno de nascimento inválido.');
  if (!Array.isArray(ap.locked_traits) || !ap.locked_traits.every(t => CAMPO[t])) e.push('Atributo travado desconhecido.');
  return e;
}
// só os campos conhecidos, para nada estranho entrar no banco
export function limpar(ap, C = CATALOGOS) { const r = {}; for (const k of [...CAMPOS.map(c => c.id), 'birth_turn', 'seed', 'locked_traits']) r[k] = ap[k]; return completar(r, C); }

// Sorteia de novo os campos de uma aba (ou de todas), sem tocar nos travados. Mesma semente, mesmo resultado.
export function aleatorizar(ap, seed, aba = null, C = CATALOGOS) {
  const r = { ...ap }, fixo = new Set([...ap.locked_traits, 'species', 'sex', 'form', 'age', 'wrinkles', 'stoop', 'grey', 'baldness', 'weight_tier']);
  for (const c of CAMPOS) {
    if (fixo.has(c.id) || (aba && c.aba !== aba)) continue;
    if (c.tipo === 'cat') { const l = opcoes(c.catalogo, r.species, C).filter(o => r.species !== 'humano' || !o.tags?.includes('fantasia')); r[c.id] = escolhe(seed, c.id, l).id; }
    if (c.tipo === 'num') r[c.id] = .15 + sorte(seed, c.id) * .7;
    if (c.id === 'height') r.height = Math.round(150 + (sorte(seed, 'height') + sorte(seed, 'height2')) * 23);
    if (c.tipo === 'lista') r.marks = opcoes('marks', r.species, C).filter(o => sorte(seed, 'm' + o.id) < .12).map(o => o.id);
  }
  if (!fixo.has('facial_hair_style') && r.sex === 'feminino' && (!aba || aba === 'cabelo')) r.facial_hair_style = 'nenhuma';
  for (const k of ['facial_hair_color', 'eyebrow_color']) if (!fixo.has(k) && (!aba || aba === 'cabelo')) r[k] = r.hair_color;
  return completar(r, C);
}
// Uma linha por campo, em português. Serve à ficha e ao texto da pintura por IA.
export const nomeDe = (ap, campo, C = CATALOGOS) => { const c = CAMPO[campo], o = c.tipo === 'cat' && opcao(c.catalogo, ap[campo], C); return o ? o.nome : ap[campo]; };
