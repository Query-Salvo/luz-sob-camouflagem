// Ferramentas de desenho usadas por todas as camadas do retrato. A tela tem 400 x 500 e o eixo do rosto fica em x = 200.
import { CATALOGOS, idadeVisual, mistura, opcao } from './dna.mjs';

export const d = (t, ...v) => t.reduce((s, x, i) => s + x + (i < v.length ? (typeof v[i] === 'number' ? Math.round(v[i] * 10) / 10 : v[i]) : ''), '');
export const limite = (v, a, b) => Math.min(b, Math.max(a, v));
export const escuro = (c, k) => mistura(c, '#160c12', k), claro = (c, k) => mistura(c, '#fff0d4', k);
export const dois = s => `${s}<g transform="translate(400)scale(-1 1)">${s}</g>`;         // desenha à direita e repete espelhado à esquerda
export const traco = (p, cor, w = 1, op = 1, mais = '') => `<path d="${p}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op < 1 ? ` opacity="${op}"` : ''} ${mais}/>`;
export const forma = (p, cor, op = 1, mais = '') => `<path d="${p}" fill="${cor}"${op < 1 ? ` opacity="${op}"` : ''} ${mais}/>`;
export const elipse = (x, y, rx, ry, cor, op = 1, mais = '') => d`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${cor}" opacity="${op}" ${mais}/>`;

let serie = 0;
export function contexto(ap, simples, C = CATALOGOS) {
  const id = 'r' + (++serie).toString(36), defs = []; let s = ap.seed >>> 0, n = 0;
  const k = {
    ap, C, simples, id, defs,
    rnd: () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; },
    semente: x => { s = (ap.seed ^ x * 7919) >>> 0; },                                       // cada camada recomeça o sorteio: mudar o cabelo não mexe nas rugas
    op: campo => opcao(campo === 'clothing_primary_color' || campo === 'clothing_secondary_color' ? 'cloth_color' : campo, ap[campo], C) ?? {},
    fo: campo => opcao(campo, ap[campo], C)?.forma ?? {},
    linear: (paradas, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => { const i = `${id}g${n++}`; defs.push(`<linearGradient id="${i}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${paradas.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`); return `url(#${i})`; },
    radial: (paradas, cx, cy, r) => { const i = `${id}g${n++}`; defs.push(d`<radialGradient id="${i}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${paradas.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`); return `url(#${i})`; },
    recorte: p => { const i = `${id}c${n++}`; defs.push(`<clipPath id="${i}"><path d="${p}"/></clipPath>`); return `clip-path="url(#${i})"`; },
    padrao: (w, h, s) => { const i = `${id}p${n++}`; defs.push(`<pattern id="${i}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${s}</pattern>`); return `url(#${i})`; },
    borra: q => `filter="url(#${id}b${q})"`
  };
  for (const q of [2, 5, 10]) defs.push(`<filter id="${id}b${q}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${q}"/></filter>`);
  return k;
}
// muitos fios finos em poucas tags: um caminho por tom
export function fios(k, n, f, cor, w = 1.1, op = .55) {
  if (k.simples) n = Math.ceil(n * .35); const tons = [escuro(cor, .45), escuro(cor, .2), claro(cor, .18), claro(cor, .38)], p = ['', '', '', ''];
  for (let i = 0; i < n; i++) p[Math.floor(k.rnd() * 4)] += f((i + k.rnd() * .8) / n, k.rnd);
  return p.map((x, i) => x && traco(x, tons[i], w * (i === 3 ? .8 : 1), op * (i === 3 ? .75 : 1))).join('');
}
export function tranca(k, x0, y0, x1, y1, w, cor, arco = 0) {
  const c = Math.hypot(x1 - x0, y1 - y0), n = Math.max(3, Math.round(c / (w * .62))), ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI - 90; let s = '';
  for (let i = 0; i < n; i++) { const t = i / (n - 1), z = w * (1 - t * .45), x = x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * arco, y = y0 + (y1 - y0) * t, l = i % 2 ? 1 : -1; s += d`<g transform="translate(${x + l * z * .2} ${y})rotate(${ang + l * 34})"><ellipse rx="${z * .42}" ry="${z * .66}" fill="${l > 0 ? cor : escuro(cor, .16)}" stroke="${escuro(cor, .5)}" stroke-width=".9"/><path d="M${-z * .12} ${-z * .45}q${z * .1} ${z * .4} 0 ${z * .85}M${z * .12} ${-z * .4}q${z * .08} ${z * .4} 0 ${z * .75}" stroke="${claro(cor, .25)}" stroke-width=".8" fill="none" opacity=".7"/></g>`; }
  return s + d`<rect x="${x1 - w * .34}" y="${y1 + w * .2}" width="${w * .68}" height="5" rx="2" fill="#b88a3a" stroke="#4a3314" stroke-width=".8"/>` + forma(d`M${x1 - w * .25} ${y1 + w * .2 + 5}q${w * .25} ${w * 1.1} ${w * .5} 0z`, cor);
}

// Medidas do rosto e do corpo a partir do DNA
export function medidas(k) {
  const { ap } = k, v = idadeVisual(ap.species, ap.age), F = k.fo('face_shape'), J = k.fo('jaw'), B = k.fo('body_build'), O = k.fo('eye_shape'), fem = ap.sex === 'feminino' ? 1 : 0, cr = limite((17 - v) / 13, 0, 1), g = (B.g ?? 0) * .8 + (k.fo('weight_tier').g ?? 0) + cr * .5, velho = ap.wrinkles, orc = ap.species === 'orc' ? 1 : 0;
  const m = F.m + g * 3.2 + (ap.cheekbones - .5) * 7 - fem * 2.5 + orc * 2, j = limite(F.j + (J.j ?? 0) + g * 5.5 + cr * 3 - fem * 4 + velho * 2 + orc * 8, m * .74, m * 1.02), c = F.c + (ap.chin - .5) * 13 - cr * 16 - fem * 3 + orc * 2;
  const G = { v, cr, g, fem, velho, orc, t: F.t - fem, m, j, q: F.q + g * 2.5 - fem * 3 + orc * 7, c, a: limite(F.a + (J.a ?? 0) - Math.max(0, g) * .15 - cr * .35 - fem * .1, 0, 1), topo: 112, oy: 205 + cr * 7, queixo: 205 + c, dx: 27.5 * (.45 + .55 * m / 66) };
  G.ew = O.w * (1 + cr * .1 + fem * .03); G.eh = O.h * (1 + cr * .22 + fem * .06) * (1 - velho * .16); G.ei = O.i - velho * 1.3; G.fundo = (O.fundo ?? 0) + velho * .7 + orc * .7;
  G.ombro = (122 + (B.o ?? 0) - fem * 13 + orc * 14) * (1 - cr * .26); G.pesc = Math.max(19, 33 + (B.p ?? 0) * .8 + g * 2.6 - fem * 6 - cr * 8 + orc * 8); G.ny = 331 - cr * 10;
  G.pele = ap.skin_color_current; G.cabelo = ap.hair_color_current; G.pano = k.op('clothing_primary_color').cor ?? '#7a1424'; G.pano2 = k.op('clothing_secondary_color').cor ?? '#c99a2e';
  G.nariz = G.oy + (k.fo('nose_shape').c ?? 36) * (.82 + ap.nose_size * .36) * (1 - cr * .2) + velho * 2; G.boca = G.nariz + (G.queixo - G.nariz) * .37;
  return G;
}
export function contornoRosto(G, folga = 0) {
  const { t, m, j, q, a, topo, queixo } = G, T = topo - folga, f = folga, yj = 205 + G.c * .63, r = (1 - a) * 9, e = m - j;
  const lado = s => d`C${200 + s * (m + f)} 188 ${200 + s * (m + f)} 206 ${200 + s * (m - 1 + f)} 220C${200 + s * (m - 2 + f)} 236 ${200 + s * (j + 2 + r * .3 + e * .4 + f)} ${yj - 16} ${200 + s * (j + f)} ${yj}C${200 + s * (j - 3 - r * .3 - e * .4 + f)} ${yj + 15} ${200 + s * (q + 10 + r + f)} ${queixo - 5 + f} ${200 + s * (q * .55)} ${queixo + f}`;
  const volta = d`C${200 - (q + 10 + r + f)} ${queixo - 5 + f} ${200 - (j - 3 - r * .3 - e * .4 + f)} ${yj + 15} ${200 - (j + f)} ${yj}C${200 - (j + 2 + r * .3 + e * .4 + f)} ${yj - 16} ${200 - (m - 2 + f)} 236 ${200 - (m - 1 + f)} 220C${200 - (m + f)} 206 ${200 - (m + f)} 188 ${200 - (t + 2 + f)} 166`;
  return d`M200 ${T}C${200 + t * .66} ${T} ${200 + t + 2 + f} ${T + 24} ${200 + t + 2 + f} 166${lado(1)}Q200 ${queixo + 3 + f} ${200 - q * .55} ${queixo + f}${volta}C${200 - t - 2 - f} ${T + 24} ${200 - t * .66} ${T} 200 ${T}z`;
}
export const contornoCorpo = (G, dy = 0) => { const o = G.ombro, p = G.pesc, y = G.ny + dy; return d`M${200 - p} ${y - 22}C${200 - p - 3} ${y + 6} ${200 - o * .72} ${y + 10} ${200 - o} ${y + 44}C${200 - o - 18} ${y + 62} ${200 - o - 25} 450 ${200 - o - 30} 512L${200 + o + 30} 512C${200 + o + 25} 450 ${200 + o + 18} ${y + 62} ${200 + o} ${y + 44}C${200 + o * .72} ${y + 10} ${200 + p + 3} ${y + 6} ${200 + p} ${y - 22}Q200 ${y + 14} ${200 - p} ${y - 22}z`; };
