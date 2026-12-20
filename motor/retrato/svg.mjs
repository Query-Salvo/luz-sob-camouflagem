// Monta o retrato em camadas SVG: fundo, corpo e roupa, pescoço, rosto, olhos, nariz, boca, sobrancelhas, barba, cabelo, acessório, chapéu e moldura.
import { CATALOGOS, opcao } from './dna.mjs';
import { contexto, contornoRosto, d, limite, medidas } from './pintura.mjs';
import * as R from './rosto.mjs';
import { acessorio, armadura, chapeu, roupa } from './roupas.mjs';
import { FAMILIAS, lobo } from './cabecas.mjs';
import { cena, estado as camadaEstado, moldura as camadaMoldura } from './cenas.mjs';

// janelas de corte: o quadro todo ou só a parte que interessa a uma miniatura
const VISTAS = { busto: '0 0 400 500', rosto: '95 85 210 262', cabeca: '70 30 260 325', peito: '30 215 340 285' };
// só a moldura do posto e o estado (luto, grades), para pôr por cima do retrato em 3D
export function sobreposicao({ ap, moldura = null, estado = 'vivo' }) { const k = contexto(ap, true), x = (estado === 'vivo' ? '' : camadaEstado(k, estado)) + (moldura ? camadaMoldura(k, moldura) : ''); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" aria-hidden="true"><defs>${k.defs.filter(s => s.startsWith('<linear')).join('')}</defs>${x}</svg>`; }
export function desenhar(ap, { vista = 'busto', simples = false, moldura = null, estado = 'vivo', classe = '', rotulo = 'Retrato', catalogos = CATALOGOS } = {}) {
  const k = contexto(ap, simples, catalogos), G = medidas(k), E = k.op('species');
  k.corBarba = opcao('hair_color', ap.facial_hair_color, catalogos)?.cor ?? G.cabelo; k.corSobrancelha = opcao('hair_color', ap.eyebrow_color, catalogos)?.cor ?? G.cabelo;
  const bicho = ap.form === 'lobo' && ap.species === 'lobisomem' ? lobo(k, G) : FAMILIAS[E.cabeca]?.(k, G), ac = acessorio(k, G), H = bicho?.chapeu ?? { t: G.t + (k.fo('hair_style').nada || ap.baldness === 'calvo' ? 0 : Math.min(9, (k.fo('hair_style').l ?? 0) * .8)), topo: G.topo - (k.fo('hair_style').moicano ? 4 : (k.fo('hair_style').v ?? 0) * .45), aba: 152 + G.cr * 4 }, ch = chapeu(k, G, H);
  let cabeca;
  if (bicho) { const m = R.marcas(k, { ...G, m: H.t }); cabeca = bicho.frente + (m.pele ? `<g ${k.recorte(bicho.pele)}>${m.pele}</g>` : '') + (m.cima && !ap.marks.includes('tapa_olho') ? m.cima : '') + ac.rosto; }
  else { const m = R.marcas(k, G), oc = ['coroa', 'coroa_imperial', 'diadema', 'louros'].includes(k.op('headgear').desenho) || !k.op('headgear').desenho; cabeca = R.orelhas(k, G) + R.pele(k, G) + m.pele + R.olho(k, G, -1) + R.olho(k, G, 1) + R.nariz(k, G) + R.barba(k, G) + R.boca(k, G) + R.sobrancelha(k, G, -1) + R.sobrancelha(k, G, 1) + (oc || k.op('headgear').desenho === 'cocar' ? R.cabeloFrente(k, G) : `<g ${k.recorte(d`M0 ${H.aba - 14}H400V500H0z`)}>${R.cabeloFrente(k, G)}</g>`) + m.cima + ac.rosto; }
  // altura e postura: gente baixa aparece mais abaixo no quadro; a cabeça de quem se curva pende para a frente
  const baixo = limite((172 - ap.height) * .34, -12, 44) + ap.stoop * 8, pende = ap.stoop * 9, escala = 1.13 + G.orc * .02;
  const topo = `<g transform="${d`translate(${pende * .3} ${pende})rotate(${ap.stoop * 2.5} 200 330)`}">`, pintura = simples ? '' : ` filter="url(#${k.id}tinta)"`;
  const corpo = `<g transform="${d`translate(${200 - 200 * escala} ${baixo - 16})scale(${escala})`}"${pintura}>${ac.tras}${topo}${ch.tras}${bicho ? bicho.tras : R.cabeloAtras(k, G)}</g>${R.pescoco(k, G)}${roupa(k, G)}${armadura(k, G)}${ac.frente}${topo}${cabeca}${ch.frente}</g></g>`;
  const fundo = vista === 'busto' || !simples ? cena(k) : `<rect width="400" height="500" fill="${k.op('background').cor ?? '#2b211d'}"/>`, quadro = moldura ? camadaMoldura(k, moldura) : '', sobre = camadaEstado(k, estado);
  if (!simples) k.defs.push(`<filter id="${k.id}tinta" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="3" seed="${ap.seed % 97}" result="r"/><feDisplacementMap in="SourceGraphic" in2="r" scale="2"/></filter><filter id="${k.id}tela" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".7 .9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .44  0 0 0 0 .36  .5 .5 0 0 -.34"/></filter>`);
  if (estado === 'morto') k.defs.push(`<filter id="${k.id}cinza"><feColorMatrix type="saturate" values=".08"/></filter>`);
  const tela = simples ? '' : `<rect width="400" height="500" fill="${k.linear([[0, '#ffdf9e', .13], [.6, '#7a3a18', .04], [1, '#12060f', .34]], 0, 0, .7, 1)}"/><rect width="400" height="500" filter="url(#${k.id}tela)" opacity=".3"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VISTAS[vista] ?? vista}" role="img" aria-label="${rotulo.replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`)}"${classe ? ` class="${classe}"` : ''}><defs>${k.defs.join('')}</defs><g${estado === 'morto' ? ` filter="url(#${k.id}cinza)"` : ''}>${fundo}${corpo}${tela}</g>${sobre}${quadro}</svg>`;
}
