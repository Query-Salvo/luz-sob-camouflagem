// PortraitRenderer: quem transforma a Appearance em imagem. O jogo só conhece esta interface; trocar o desenho é trocar a classe.
import ESTILO from './estilo.json' with { type: 'json' };
import { CAMPOS, CATALOGOS, faixaEtaria, hash, idadeVisual, nomeDe, opcao } from './dna.mjs';
import { desenhar } from './svg.mjs';

export class PortraitRenderer {
  /** @returns {Promise<string>} HTML do retrato (svg ou img). op: { id, vista, simples, moldura, estado, classe, rotulo } */
  async render(appearance, op = {}) { throw new Error('render() não foi implementado.'); }
}
// A) camadas vetoriais, sem internet e sempre iguais para o mesmo DNA
export class RetratoEmCamadas extends PortraitRenderer { async render(appearance, op) { return desenhar(appearance, op); } }
// B) pintura por IA: usa a imagem guardada para (personagem, faixa etária, atributos). Se não há, mostra as camadas.
export class RetratoPintado extends PortraitRenderer {
  constructor({ existe, reserva = new RetratoEmCamadas() }) { super(); this.existe = existe; this.reserva = reserva; }
  async render(appearance, op = {}) {
    const chave = chavePintura(appearance, op.id), url = await this.existe(chave); if (!url) return this.reserva.render(appearance, op);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" class="${op.classe ?? ''}" role="img"><image href="${url}" width="400" height="500" preserveAspectRatio="xMidYMid slice"/></svg>`;
  }
}

// Só o que muda o desenho entra na chave. A idade entra pela faixa; cabelo grisalho e rugas, em degraus de 25%.
export function chavePintura(ap, id = 0, estilo = ESTILO) {
  const faixa = faixaEtaria(idadeVisual(ap.species, ap.age)).id, partes = CAMPOS.filter(c => c.id !== 'age').map(c => { const v = ap[c.id]; return `${c.id}=${c.tipo === 'num' ? Math.round(v * 4) : Array.isArray(v) ? [...v].sort() : c.id === 'height' ? Math.round(v / 5) : v}`; });
  return `${id || 'x'}-${faixa}-${hash([estilo.arte, estilo.evitar, ap.seed, ...partes].join('|')).toString(16).padStart(8, '0')}`;
}
// O texto enviado à IA de imagem
export function pedidoPintura(ap, estilo = ESTILO, C = CATALOGOS) {
  const n = k => String(nomeDe(ap, k, C)).toLowerCase(), v = idadeVisual(ap.species, ap.age), pelos = opcao('hair_style', ap.hair_style, C).especies || ap.hair_style !== 'careca', cor = (k, cat) => opcao(cat, ap[k], C).nome.toLowerCase(), tem = (k, vazio) => ap[k] !== vazio, E = opcao('species', ap.species, C), partes = { branquias: 'brânquias externas rosadas dos dois lados da cabeça', cauda: 'cauda', crista: 'crista na cabeça', presas: 'presas no lábio inferior', chifres: 'chifres', casco: 'casco nas costas', barbatanas: 'barbatanas no lugar das orelhas', olhos_altos: 'olhos no alto da cabeça', papo: 'papo claro' };
  const l = [
    `${n('species')}${ap.form === 'lobo' ? ' em forma de lobo' : ''}, ${n('sex')}, aparenta ${Math.round(v)} anos (${faixaEtaria(v).nome.toLowerCase()}), ${ap.height} cm, porte ${n('body_build')}, peso ${n('weight_tier')}`,
    (E.partes ?? []).map(p => partes[p]).filter(Boolean).join(', '),
    `pele ${n('skin_tone')} (${ap.skin_color_current}), rosto ${n('face_shape')}, mandíbula ${n('jaw')}, nariz ${n('nose_shape')}, boca ${n('mouth_shape')}, olhos ${n('eye_shape')} de cor ${n('eye_color')}, sobrancelhas ${n('eyebrow_style')}, orelhas: ${n('ears')}`,
    pelos ? `cabelo ${n('hair_style')}, cor ${n('hair_color')}, hoje ${ap.hair_color_current}${ap.grey > .1 ? `, ${Math.round(ap.grey * 100)}% grisalho` : ''}${tem('baldness', 'nenhuma') ? `, ${n('baldness')}` : ''}` : 'sem cabelo',
    tem('facial_hair_style', 'nenhuma') ? n('facial_hair_style') + ` ${cor('facial_hair_color', 'hair_color')}` : '', ap.wrinkles > .15 ? `rugas ${ap.wrinkles > .6 ? 'fundas' : 'leves'}` : '', ap.marks.length ? ap.marks.map(m => opcao('marks', m, C).nome.toLowerCase()).join(', ') : '',
    `roupa: ${n('clothing_style')}, ${cor('clothing_primary_color', 'cloth_color')} com detalhes em ${cor('clothing_secondary_color', 'cloth_color')}`, tem('armor', 'nenhuma') ? `armadura: ${n('armor')}` : '', tem('headgear', 'nenhum') ? `na cabeça: ${n('headgear')}` : '', tem('accessory', 'nenhum') ? n('accessory') : '', `cenário: ${n('background')}`
  ];
  return `${estilo.arte}. ${l.filter(Boolean).join('. ')}. ${estilo.formato}. Evitar: ${estilo.evitar}. Semente ${ap.seed}.`;
}
