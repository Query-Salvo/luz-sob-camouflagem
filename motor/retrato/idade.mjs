// O tempo passa no rosto. Tudo é calculado pela semente: o mesmo personagem envelhece igual toda vez, de um em um ano ou de uma vez só.
import { CATALOGOS, completar, entre, escolhe, idadeVisual, opcoes, REGRAS, sorte } from './dna.mjs';

// valor de uma curva [[idade, a, b?], ...]; k escolhe o ponto entre a e b
function curva(pontos, x, k = 0) {
  const y = p => p.length > 2 ? p[1] + (p[2] - p[1]) * k : p[1]; if (x <= pontos[0][0]) return y(pontos[0]);
  for (let i = 1; i < pontos.length; i++) if (x <= pontos[i][0]) { const [a, b] = [pontos[i - 1], pontos[i]]; return y(a) + (y(b) - y(a)) * (x - a[0]) / (b[0] - a[0]); }
  return y(pontos.at(-1));
}
const ESTAGIOS = CATALOGOS.baldness.map(b => b.id), PESOS = CATALOGOS.weight_tier.map(p => p.id);
// parte da altura adulta em cada idade
const CRESCE = [[0, .29], [2, .49], [6, .66], [10, .79], [13, .89], [16, .97], [18, 1]];

// marcas do tempo que dependem só da idade: nunca voltam atrás, mas respeitam um valor maior posto à mão
function marcasDoTempo(r, v) {
  const R = REGRAS, e = R.especies[r.species] ?? R.especies.humano;
  if (e.grisalho !== false) r.grey = Math.max(r.grey, curva(R.curvas.grey, v, sorte(r.seed, 'grisalho')));
  r.wrinkles = Math.max(r.wrinkles, curva(R.curvas.wrinkles, v)); r.stoop = Math.max(r.stoop, curva(R.curvas.stoop, v));
  const c = R.calvicie; if (e.calvo !== false && sorte(r.seed, 'calvo') < (c.chance[r.sex] ?? 0)) {
    const n = Math.floor((v - entre(r.seed, 'calvo_comeca', c.comeca)) / entre(r.seed, 'calvo_ritmo', c.anos_por_estagio)) + 1;
    r.baldness = ESTAGIOS[Math.min(ESTAGIOS.length - 1, Math.max(ESTAGIOS.indexOf(r.baldness), n))];
  }
}
// Aparência recém-criada: põe cabelo branco, rugas e calvície que a idade dela já pede.
export function assentar(ap) { const r = { ...ap }; marcasDoTempo(r, idadeVisual(r.species, r.age)); for (const t of ap.locked_traits ?? []) r[t] = ap[t]; return completar(r); }

export function ageCharacter(ap, years) {
  if (!(years > 0) || ap.locked_traits.includes('age')) return completar(ap);      // idade travada: não envelhece
  const R = REGRAS, r = { ...ap, marks: [...ap.marks], age: ap.age + years }, v0 = idadeVisual(ap.species, ap.age), v = idadeVisual(ap.species, r.age);
  const passou = (chave, faixa) => { const x = entre(ap.seed, chave, faixa); return v0 < x && v >= x; };       // a data de cada mudança já nasce com o personagem
  marcasDoTempo(r, v);
  if (ap.age < 18) r.height = Math.round(ap.height * curva(CRESCE, r.age) / curva(CRESCE, ap.age) * 10) / 10;
  const pelos = opcoes('facial_hair_style', ap.species).length > 1;
  for (const k of ['barba_adolescente', 'barba_adulta']) { const b = R[k]; if (pelos && ap.sex === 'masculino' && ap.age < 18 + (k === 'barba_adulta' ? 6 : 0) && ['nenhuma', 'por_fazer'].includes(r.facial_hair_style) && passou(k, b.idade) && sorte(ap.seed, k + '?') < b.chance) r.facial_hair_style = escolhe(ap.seed, k + '!', b.estilos); }
  R.peso.forEach((p, i) => { if (passou('peso' + i, p.idade) && sorte(ap.seed, 'peso?' + i) < p.chance) r.weight_tier = passo(r.weight_tier, p.passo); });
  const a = R.acessorio_velhice; if (r.accessory === 'nenhum' && passou('acessorio', a.idade) && sorte(ap.seed, 'acessorio?') < a.chance) r.accessory = a.id;
  for (const t of ap.locked_traits) r[t] = ap[t];
  const f = completar(r); if (ap.locked_traits.includes('hair_color')) { f.grey = ap.grey; f.hair_color_current = ap.hair_color_current; }
  return f;
}
const passo = (p, n) => PESOS[Math.min(PESOS.length - 1, Math.max(0, PESOS.indexOf(p) + n))];

// Acontecimento que muda a aparência na hora (a lista está em idade.json). Devolve a aparência nova.
export function applyEvent(ap, eventId) {
  const e = REGRAS.eventos.find(x => x.id === eventId); if (!e) throw new Error(`Acontecimento desconhecido: ${eventId}`);
  if (e.especies && !e.especies.includes(ap.species)) throw new Error('Esse acontecimento não serve para esta espécie.');
  const r = { ...ap, marks: [...ap.marks] };
  for (const k in e.passo ?? {}) r[k] = passo(r[k], e.passo[k]);
  for (const k in e.soma ?? {}) r[k] = Math.min(1, r[k] + e.soma[k]);
  Object.assign(r, e.valor);
  if (e.marca_uma_de) { const cabem = e.marca_uma_de.filter(m => !r.marks.includes(m) && opcoes('marks', ap.species).some(o => o.id === m)); if (cabem.length) r.marks.push(escolhe(ap.seed, `${eventId}/${r.marks.length}`, cabem)); }
  for (const t of ap.locked_traits) r[t] = ap[t];
  return completar(r);
}
// Como a pessoa seria em outra idade, sem salvar: para a frente envelhece; para trás, desfaz só as marcas do tempo.
export function verComIdade(ap, idade) {
  if (idade >= ap.age) return ageCharacter({ ...ap, locked_traits: ap.locked_traits.filter(t => t !== 'age') }, idade - ap.age);
  const v = idadeVisual(ap.species, ap.age), r = { ...ap, age: idade, grey: 0, wrinkles: 0, stoop: 0, baldness: 'nenhuma' }; marcasDoTempo(r, idadeVisual(ap.species, idade));
  if (v >= 18 && idade < 18) r.height = ap.height * curva(CRESCE, idade);
  for (const t of ap.locked_traits) if (t !== 'age') r[t] = ap[t];
  return completar(r);
}
