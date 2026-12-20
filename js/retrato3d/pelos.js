// Pelos: cabelo, barba, sobrancelha e pelagem fio a fio.
// Primeiro penteia algumas mechas-guia (com peso, direção do pente e colisão), depois preenche com milhares de fios ao redor delas.
import { CC, CT, suave, lim, cobre } from './corpo.js';

export const sorteador = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const nor = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, som = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], esc = (a, k) => [a[0] * k, a[1] * k, a[2] * k], mis = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], pon = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export { nor, som, esc, mis, cruz, pon };

// Cada ponto: posição + espessura (negativa = fim do fio) e 4 bytes (altura no fio, sorteio do fio, cor da paleta, sorteio da mecha)
export class Fios {
  constructor() { this.p = new Float32Array(4 * 65536); this.a = new Uint8Array(4 * 65536); this.n = 0; }
  fio(pts, esp, cor, r1, r2, ponta = .25) {
    const L = pts.length; if (this.n + L + 2 > this.p.length / 4) { const p = new Float32Array(this.p.length * 2), a = new Uint8Array(this.a.length * 2); p.set(this.p); a.set(this.a); this.p = p; this.a = a; }
    for (let i = 0; i < L; i++) { const t = i / (L - 1), q = (this.n + i) * 4, w = esp * (t > .55 ? 1 - (1 - ponta) * (t - .55) / .45 : 1); this.p[q] = pts[i][0]; this.p[q + 1] = pts[i][1]; this.p[q + 2] = pts[i][2]; this.p[q + 3] = i === L - 1 ? -w : w; this.a[q] = t * 255; this.a[q + 1] = r1 * 255; this.a[q + 2] = cor; this.a[q + 3] = r2 * 255; }
    this.n += L;
  }
}

// Pontos sorteados na pele, com a chance dada por uma máscara
// das raízes sorteadas, fica com n bem espaçadas (as mechas grossas não podem deixar clareira)
function espalha(L, n) { if (L.length <= n) return L; const d = L.map(() => 9), S = []; let k = 0; for (let j = 0; j < n; j++) { S.push(L[k]); let m = -1, q = 0; for (let i = 0; i < L.length; i++) { const a = L[i].p, b = L[k].p, e = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (e < d[i]) d[i] = e; if (d[i] > m) { m = d[i]; q = i; } } k = q; } return S; }
export function raizes(B, R, mascara, qtd, rnd) {
  const { S, N } = R, d = B.S.dono, ix = B.S.idx, b = B.ext.base, M = B.ext.mascaras, ac = [], tr = []; let s = 0;
  for (let i = 0; i < ix.length; i += 3) { const t = [d[ix[i]], d[ix[i + 1]], d[ix[i + 2]]], m = (mascara(t[0], b, M) + mascara(t[1], b, M) + mascara(t[2], b, M)) / 3; if (m < .02) continue; const A = t.map(k => [S[k * 3], S[k * 3 + 1], S[k * 3 + 2]]), x = cruz(som(A[1], A[0], -1), som(A[2], A[0], -1)); s += Math.hypot(...x) * m; ac.push(s); tr.push([...t, m]); }
  const R0 = []; if (!tr.length) return R0;
  for (let q = 0; q < qtd; q++) { const x = rnd() * s; let a = 0, z = ac.length - 1; while (a < z) { const m = a + z >> 1; if (ac[m] < x) a = m + 1; else z = m; } let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = [1 - u - v, u, v], t = tr[a], mix = (F) => [0, 1, 2].map(c => F[t[0] * 3 + c] * w[0] + F[t[1] * 3 + c] * w[1] + F[t[2] * 3 + c] * w[2]); R0.push({ p: mix(S), n: nor(mix(N)), b: mix(b), m: Math.min(1, t[3]) }); }
  return R0;
}

function colide(R, p, folga, peito = .1, teto = 6.35) {
  if (p[1] > 5.95) { const d = [p[0] - CC[0], p[1] - CC[1], p[2] - CC[2]], l = Math.hypot(...d), r = R.raioCab(...d) + folga, w = suave(5.95, 6.3, p[1]); if (l < r) { const k = 1 + (r / l - 1) * w; p = [CC[0] + d[0] * k, CC[1] + d[1] * k, CC[2] + d[2] * k]; } }
  if (p[1] < teto) { const dx = p[0] - CT[0], dz = p[2] - CT[2], l = Math.hypot(dx, dz) || 1e-3, th = Math.atan2(dx, dz), f = peito + folga * .5, r = R.raioTro(th, p[1]) + f; if (l < r) { let s = 0; while (s < .5 && R.raioTro(th, p[1] + s) + f > l) s += .03; if (s < r - l) p = [p[0], p[1] + s, p[2]]; else p = [CT[0] + dx * r / l, p[1], CT[2] + dz * r / l]; } }
  return p;
}

// ---------- penteados
// modo: para onde o pente leva; c: comprimento; vol: altura sobre o crânio; mecha: quanto os fios se juntam; onda/cacho: [raio, voltas]
const ESTILO = {
  raspado: { c: .05, vol: .0, modo: 'raio', n: 9000, rente: 1 }, rente_militar: { c: .13, vol: .02, modo: 'raio', n: 13000, rente: 1 },
  curto_para_tras: { c: .74, vol: .07, modo: 'tras', mecha: .6, onda: [.02, 1.2] }, curto_desalinhado: { c: .44, vol: .10, modo: 'raio', mecha: .72, onda: [.045, 1.3], franja: .5, solto: .5 },
  curto_cacheado: { c: .52, vol: .10, modo: 'raio', mecha: .86, cacho: [.05, 2.1], franja: .3, solto: .35 }, franja_reta: { c: .95, vol: .08, modo: 'raio', franja: 1, mecha: .45, corte: 7.62 }, chanel: { c: 1.45, vol: .13, modo: 'risca', x0: .28, mecha: .4, corteY: 6.32 },
  medio_ondulado: { c: 1.6, vol: .09, modo: 'risca', x0: -.22, mecha: .7, onda: [.07, 2.3] }, medio_liso: { c: 1.7, vol: .08, modo: 'risca', x0: 0, mecha: .55 }, longo_liso: { c: 3.1, vol: .08, modo: 'risca', x0: .02, mecha: .6, onda: [.02, 1] },
  longo_ondulado: { c: 3.1, vol: .10, modo: 'risca', x0: -.2, mecha: .72, onda: [.085, 4] }, longo_cacheado: { c: 2.9, vol: .15, modo: 'risca', x0: .12, mecha: .85, cacho: [.085, 6] }, rabo_de_cavalo: { c: 1.3, vol: .05, modo: 'preso', no: [0, 7.75, -.78], mecha: .4, rabo: 1 },
  coque: { c: 1.35, vol: .06, modo: 'preso', no: [0, 8.12, -.62], mecha: .45, coque: 1 }, tranca_unica: { c: 1.35, vol: .07, modo: 'preso', no: [.34, 6.55, -.42], mecha: .5, trancas: [[[.4, 6.5, -.2], [.72, 6.0, .35], [.62, 5.3, .98], [.55, 4.2, 1.35]]], gr: .14 },
  tranca_lateral: { c: 1.35, vol: .08, modo: 'risca', x0: -.35, mecha: .55, curvaNo: 1, trancas: [[[.72, 6.75, .3], [.82, 6.2, .5], [.7, 5.35, .95], [.62, 4.3, 1.3]]], gr: .12 }, trancas_nordicas: { c: 2.5, vol: .08, modo: 'risca', x0: 0, mecha: .65, onda: [.03, 2], trancas: [[[.7, 7.2, .72], [.8, 6.5, .75], [.72, 5.4, 1.0], [.66, 4.3, 1.3]], [[-.7, 7.2, .72], [-.8, 6.5, .75], [-.72, 5.4, 1.0], [-.66, 4.3, 1.3]]], gr: .075 },
  topo_longo: { c: 1.15, vol: .12, modo: 'tras', mecha: .6, lados: 1 }, dreadlocks: { c: 1.95, vol: .12, modo: 'risca', x0: .05, dread: .05 }, moicano: { c: .72, vol: .5, modo: 'alto', lados: 1, faixa: .2, mecha: .65 }, tonsura: { c: .42, vol: .06, modo: 'raio', mecha: .55, franja: .8, tonsura: 1 }
};
const COMP = { rente: .35, curto: .72, medio: 1, longo: 1.3, muito_longo: 1.7 };

// onde há cabelo: couro cabeludo menos calvície, têmporas raspadas e tonsura
export function mascaraCabelo(ap, R) {
  const chapeu = { elmo: 7.62, elmo_nordico: 7.6, capuz: 7.7, turbante: 7.75, gorro_pele: 7.8, tiara_assiria: 7.85, barrete: 7.85, chapeu_corte: 7.88 }[cobre(ap)] ?? (ap.hair_style === 'moicano' && ap.headgear && ap.headgear !== 'nenhum' ? 7.9 : undefined), E = ESTILO[ap.hair_style], calv = ap.baldness, fem = ap.sex === 'feminino'; if (!E || R.lobo || !serveCabelo(R.esp)) return null;
  return (k, b, M) => {
    let m = M[k * 5] * (chapeu ? suave(chapeu, chapeu - .15, b[k * 3 + 1] - (b[k * 3 + 2] < 0 ? .25 * b[k * 3 + 2] : 0)) : 1); const x = b[k * 3], y = b[k * 3 + 1], z = b[k * 3 + 2], ax = Math.abs(x); if (!fem && !E.franja) m *= 1 - suave(.2, .5, ax) * suave(.85, 1.05, z) * suave(7.6, 7.75, y) * .6;
    if (calv === 'entradas_leves') m *= 1 - suave(.15, .4, ax) * suave(.55, .85, z) * suave(7.5, 7.7, y); if (calv === 'entradas_fortes') m *= 1 - .96 * suave(.10, .42, ax) * suave(.38, .72, z) * suave(7.5, 7.7, y);
    if (calv === 'coroa_calva') m *= suave(.5, .72, Math.hypot(x, y - 8.4, (z + .15) * .9)) * (1 - .8 * suave(.3, .7, z) * suave(7.6, 7.8, y)); if (calv === 'calvo') m *= suave(7.72, 7.48, y - .18 * suave(0, -.6, z));
    if (E.tonsura) m *= suave(.5, .58, Math.hypot(x, y - 8.45, z + .1)); if (E.faixa) m *= suave(E.faixa + .06, E.faixa - .02, ax); else if (E.lados) m *= suave(.5, .4, ax + (8.1 - y) * .3); return m;
  };
}

export function cabelo(F, B, R, ap, rnd, q = 1) {
  const E = ESTILO[ap.hair_style]; if (!E || R.lobo || !serveCabelo(R.esp)) return 0;
  const chapeu = { elmo: 1, elmo_nordico: 1, capuz: 1, turbante: 1, gorro_pele: 1, tiara_assiria: .8, barrete: .9, chapeu_corte: .9 }[cobre(ap)] ?? 0;
  const compr = E.c * (E.rente ? 1 : COMP[ap.hair_length] ?? 1), P = Math.max(compr < .2 ? 4 : compr < 1 ? 10 : compr < 2 ? 15 : 22, Math.ceil(Math.max(E.cacho?.[1] ?? 0, (E.onda?.[1] ?? 0) * .9) * 7)), vol = (chapeu ? .03 : E.vol) * (E.rente ? 1 : .8 + .4 * rnd());
  const masc = mascaraCabelo(ap, R);
  if (E.lados) { const L = raizes(B, R, (k, b, M) => M[k * 5] * (1 - masc(k, b, M)), 6000 * q, rnd); for (const r of L) { const d = nor(som(r.n, [0, -.6, -.5])); F.fio([r.p, som(r.p, d, .035), som(r.p, d, .07)], .0075, 0, rnd(), rnd()); } }
  const no = E.no, coroa = [.08, 8.3, -.25], s0 = rnd() * 99;
  const pente = (p, r) => {
    const x = r.b[0], y = r.b[1], z = r.b[2], frente = suave(.25, .75, z) * suave(7.55, 7.85, y);
    if (E.modo === 'alto') return [x * 1.2, 1, -.25]; if (no) return nor(som(no, p, -1)); if (E.modo === 'tras') return nor([p[0] * .5, -.25 - .5 * suave(0, -.6, p[2]), -1]);
    if (E.franja && frente > .3 && rnd.f < E.franja) return nor([p[0] * .5 + (E.franja < .9 ? .45 : 0), -.55, 1]);
    if (E.modo === 'risca') { const s = x > E.x0 ? 1 : -1, c = suave(.2, -.6, z), f = suave(6.8, 7.4, p[1]); return nor([s * ((1 - .7 * c) * f - .3 * (1 - f)), -.75, -.28 - c * .5 + .12 * suave(.4, .9, z)]); }
    return nor(som(som(p, coroa, -1), [0, -.35, 0]));
  };
  const guia = (r, c, folgaK) => {
    const pts = [r.p], seg = c / (P - 1), lv = E.rente ? .5 : E.modo === 'alto' ? 2 : E.solto ?? .28; rnd.f = folgaK.f; let d = nor(som(esc(r.n, lv + .3 * rnd()), pente(r.p, r), 1)), p = r.p; const fl = vol * (.35 + .9 * folgaK.k);
    for (let i = 1; i < P; i++) {
      const t = i / (P - 1), k = pente(p, r); if (no) { const D = Math.hypot(no[0] - p[0], no[1] - p[1], no[2] - p[2]); if (D < seg * 1.1) { for (; i < P; i++) pts.push(som(no, [rnd() - .5, rnd() - .5, rnd() - .5], .05)); return pts; } d = k; }
      else d = nor(som(som(esc(d, 1), k, E.modo === 'alto' ? .25 : E.rente ? .4 : .55), [0, -1, 0], E.modo === 'alto' ? 0 : p[1] < 7.5 ? 1.1 : .25 * t));
      // sobre o crânio o pente alisa: tira a parte que aponta para fora
      if (E.modo !== 'alto' && !E.solto && p[1] > 6.7) { const u = nor(som(p, CC, -1)), o = pon(d, u); if (o > 0) d = nor(som(d, u, -o * .92)); }
      p = som(p, d, seg); p = colide(R, p, fl * suave(0, .22, t) + .012);
      if (E.modo !== 'alto' && p[1] > 6.6) { const v = som(p, CC, -1), l = Math.hypot(...v), a = R.raioCab(...v) + fl * suave(0, .22, t) + .012; if (l > a) p = som(CC, v, 1 + (a / l - 1) * (E.solto ? .38 : .7) * suave(6.6, 7.1, p[1])); }
      // cabelo não cobre o rosto: abre para os lados
      if (E.modo !== 'alto' && !(E.franja && rnd.f < E.franja && p[1] > 7.5) && p[2] > .72 && p[1] < 7.95 && p[1] > 6) { const lim0 = .585 + .08 * folgaK.k, s = Math.sign(r.b[0] - (E.x0 ?? 0)) || 1; if (p[0] * s < lim0) p = [s * (p[0] * s + (lim0 - p[0] * s) * .55), p[1], p[2] - .03]; }
      if (E.corte && p[2] > .7 && p[1] < E.corte && Math.abs(p[0]) < .6) { for (; i < P; i++) pts.push(som(p, [0, -.004, 0], i)); break; } if (p[1] < (E.corteY ?? (compr < 1.1 && !no && E.modo !== 'alto' ? 6.42 : -9))) { for (; i < P; i++) pts.push(som(p, [0, -.004, 0], i)); break; } pts.push(p);
    } return pts;
  };
  const nG = E.dread ? 240 : E.rente ? 500 : 1000, G = (E.dread ? espalha(raizes(B, R, (k, b, M) => suave(.12, .4, masc(k, b, M)), 2600, rnd), nG) : raizes(B, R, masc, nG, rnd)).map(r => { const k = { k: rnd(), f: rnd() }, fr = suave(.3, .75, r.b[2]) * suave(7.5, 7.85, r.b[1]); return { r, k: rnd(), fase: rnd() * 6.28, pts: guia(r, compr * (.82 + .3 * rnd()) * (E.franja && k.f < E.franja && fr > .3 ? .7 : 1), k), lado: Math.sign(r.b[0] - (E.x0 ?? 0)) }; }); if (!G.length) return 0;
  const onda = E.onda, cacho = E.cacho, mecha = (E.mecha ?? .5) * (cacho ? .9 : .72);
  const desvio = (g, t, d, k) => { if (cacho) { const a = g.fase + t * cacho[1] * 6.283 * (g.k > .5 ? 1 : -1), r = cacho[0] * suave(0, .25, t) * (.7 + .6 * g.k), u = nor(cruz(d, [.3, .2, 1])), v = cruz(d, u); return som(esc(u, Math.cos(a) * r), v, Math.sin(a) * r); } if (onda) { const a = g.fase * .25 + t * onda[1] * 6.283 + s0, r = onda[0] * suave(.05, .4, t), u = nor(cruz(d, [.2, .1, 1])); return esc(u, Math.sin(a) * r); } return [0, 0, 0]; };
  if (E.dread) { for (const g of G) { const cor = rnd(); for (let s = 0; s < 26 * q; s++) { const a0 = rnd() * 6.28, gi = (6 + rnd() * 8) * (rnd() > .5 ? 1 : -1), ra = E.dread * (.75 + .3 * rnd()), pts = []; for (let i = 0; i < P; i++) { const t = i / (P - 1), d = nor(som(g.pts[Math.min(P - 1, i + 1)], g.pts[Math.max(0, i - 1)], -1)), u = nor(cruz(d, [.3, .2, 1])), v = cruz(d, u), a = a0 + t * gi, rr = ra * (.8 + .22 * Math.sin(t * 40 + g.fase * 9)) * (1 - .25 * t); pts.push(som(som(g.pts[i], u, Math.cos(a) * rr), v, Math.sin(a) * rr)); } F.fio(pts, .017, 0, rnd(), cor, .7); } } }
  else {
    const n = (E.n ?? 34000) * q, esp = (E.rente ? .0055 : .0062) / Math.sqrt(q), tol = E.modo === 'risca';
    for (const r of raizes(B, R, masc, n, rnd)) {
      let m1 = 1e9, m2 = 1e9, g = null, h = null; for (const c of G) { const d = (c.r.p[0] - r.p[0]) ** 2 + (c.r.p[1] - r.p[1]) ** 2 + (c.r.p[2] - r.p[2]) ** 2 + (tol && (r.b[0] - E.x0) * c.lado < 0 ? 9 : 0); if (d < m1) { m2 = m1; h = g; m1 = d; g = c; } else if (d < m2) { m2 = d; h = c; } } h ??= g;
      const w = .5 * Math.sqrt(m1) / (Math.sqrt(m2) + 1e-6) * (1 - mecha * .6), o = som(r.p, g.r.p, -1), oh = som(r.p, h.r.p, -1), j = [rnd() - .5, rnd() - .5, rnd() - .5], fz = (E.rente ? .01 : .035) * (rnd() < .06 ? 3.2 : 1), cor2 = .86 + .14 * rnd(), pts = [], Pn = Math.max(3, P);
      for (let i = 0; i < Pn; i++) { const t = i / (Pn - 1) * cor2, f = t * (P - 1), i0 = Math.min(P - 2, Math.floor(f)), u = f - i0, pg = mis(g.pts[i0], g.pts[i0 + 1], u), ph = mis(h.pts[i0], h.pts[i0 + 1], u), k = 1 - mecha * suave(0, .8, t), d = nor(som(g.pts[i0 + 1], g.pts[i0], -1)); let p = mis(som(pg, o, k), som(ph, oh, k), w * (1 - t * .5)); p = som(p, desvio(g, t, d)); p = som(p, j, fz * t); if (i && !E.rente) p = colide(R, p, .006 + .01 * rnd()); pts.push(p); }
      F.fio(pts, esp * (.45 + .55 * r.m), 0, rnd(), g.k);
    }
  }
  if (E.coque && !chapeu) novelo(F, [0, 8.3, -.68], .34 * (.85 + .3 * rnd()), rnd, q); if (E.rabo) { const fim = -2.1 * (COMP[ap.hair_length] ?? 1), g = [[0, 7.75, -.8], [.05, 7.75, -1.18], [.2, 7.1, -1.3], [.42, 6.2 + fim * .1, -1.05], [.5, 7.6 + fim, -.9]]; feixe(F, curva(g, 22), t => .07 + .14 * suave(0, .35, t) * (1 - .5 * t), 2600 * q, rnd); }
  for (const g of E.trancas ?? []) { const gg = g.map(p => colide(R, p, E.gr * .7, .16)); trancar(F, curva(gg, 60).map(p => colide(R, p, E.gr * .55, .14)), E.gr, rnd, 0, q); }
  return 1;
}
export const serveCabelo = e => !['homem_lagarto', 'homem_sapo', 'homem_peixe', 'kobold', 'homem_tartaruga', 'homem_coruja', 'salamandri'].includes(e);

// Catmull-Rom por pontos de controle
export function curva(P, n) { const R = []; for (let i = 0; i < n; i++) { const f = i / (n - 1) * (P.length - 1), k = Math.min(P.length - 2, Math.floor(f)), t = f - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)]; R.push([0, 1, 2].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } return R; }
const eixos = (pts, i) => { const d = nor(som(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)], -1)), u = nor(cruz([0, .15, 1], d)); return [u, cruz(d, u), d]; };
function feixe(F, C, raio, n, rnd, cor = 0) { const ex = C.map((_, i) => eixos(C, i)); for (let s = 0; s < n; s++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()), fa = rnd() * 6, pts = C.map((p, i) => { const t = i / (C.length - 1), R = raio(t) * r, [u, v] = ex[i], o = .03 * Math.sin(t * 9 + fa); return som(som(p, u, Math.cos(a) * R + o), v, Math.sin(a) * R); }); F.fio(pts, .013, cor, rnd(), rnd()); } }
export function trancar(F, C, gr, rnd, cor = 0, q = 1) {
  const ex = C.map((_, i) => eixos(C, i)), L = C.reduce((s, p, i) => i ? s + Math.hypot(p[0] - C[i - 1][0], p[1] - C[i - 1][1], p[2] - C[i - 1][2]) : 0, 0), voltas = L / (gr * 5.2);
  for (let m = 0; m < 3; m++) { const f = m * 2.0944; for (let s = 0; s < 300 * q; s++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * gr * .62, gi = rnd() * 3, pts = []; for (let i = 0; i < C.length; i++) { const t = i / (C.length - 1), w = t * voltas * 6.283 + f, [u, v] = ex[i], fi = (1 - .45 * t) * suave(-.05, .05, t), X = Math.sin(w) * gr * .85 * fi, Z = Math.sin(2 * w) * gr * .42 * fi, aa = a + t * gi; pts.push(som(som(C[i], u, X + Math.cos(aa) * r * fi), v, Z + Math.sin(aa) * r * fi)); } F.fio(pts, .0125, cor, rnd(), m / 3 + .1, .8); } }
  const p = C.at(-1), [, , d] = ex.at(-1); for (let s = 0; s < 260 * q; s++) { const j = [rnd() - .5, rnd() - .5, rnd() - .5]; F.fio([som(p, j, gr), som(som(p, d, gr * 1.2), j, gr * .9), som(som(p, d, gr * 3), j, gr * 1.8)], .012, cor, rnd(), rnd()); }
}
function novelo(F, c, r, rnd, q) { for (let s = 0; s < 3200 * q; s++) { const ax = nor([rnd() - .5, .5 + rnd() * .5, rnd() - .5]), u = nor(cruz(ax, [.3, .1, 1])), v = cruz(ax, u), a0 = rnd() * 6.28, h = (rnd() - .5) * 1.5, R = r * (.86 + .16 * rnd()) * Math.sqrt(Math.max(.05, 1 - h * h * .9)), pts = []; for (let i = 0; i < 10; i++) { const a = a0 + i / 9 * 2.6; pts.push(som(som(som(c, ax, h * r), u, Math.cos(a) * R), v, Math.sin(a) * R)); } F.fio(pts, .013, 0, rnd(), Math.floor(a0 * 3) / 19); } }

// ---------- barba, sobrancelha
const BARBA = { por_fazer: { c: .03, n: 8000, w: .005 }, bigode: { so: 'bigode', c: .13, n: 3600 }, cavanhaque: { c: .22, n: 6500, zona: x => suave(.3, .2, x) }, curta_aparada: { c: .10, n: 16000 }, cheia: { c: .27, n: 27000 }, longa: { c: 1.05, n: 28000, junta: .6 }, trancada: { c: .55, n: 19000, junta: .5, tranca: 1 }, costeletas: { c: .07, n: 9000, w: .005, zona: (x, y) => suave(.40, .62, x) }, assiria: { c: 1.3, n: 20000, junta: .1, cacho: [.05, 7], corte: 1 } };
export function barba(F, B, R, ap, rnd, q = 1) {
  const E = BARBA[ap.facial_hair_style]; if (!E || R.lobo || !serveCabelo(R.esp)) return 0;
  const bM = ap.facial_hair_style === 'por_fazer' || ap.facial_hair_style === 'costeletas' ? 0 : 1, fim = (r, t) => 1;
  const fazer = (masc, n, c, big) => {
    const P = c < .06 ? 3 : c < .4 ? 8 : 15, G = raizes(B, R, masc, big ? 90 : 520, rnd).map(r => {
      const ax = Math.abs(r.b[0]), s = Math.sign(r.b[0]) || 1, compr = big ? c * (.6 + .75 * suave(0, .27, ax)) : c * (c < .06 ? 1 : (.22 + .78 * suave(.6, .12, ax) * suave(6.75, 6.3, r.b[1])) * (.2 + .8 * r.m)) * (.85 + .25 * rnd()); let d = nor(som(esc(r.n, c < .1 ? .4 : big ? .12 : .16), big ? [s * (.75 + 1.2 * suave(.02, .14, ax)), -.62, .05] : [s * .05, -1, .12])), p = r.p; const pts = [p];
      for (let i = 1; i < P; i++) { const t = i / (P - 1), k = big ? [s * (1 - .2 * t), -.62 - .25 * suave(.2, .34, ax), -.3 * t] : [-(p[0]) * (E.junta ?? .15) * (1 + t), -1, p[1] > 5.6 ? .1 : 0]; d = nor(som(d, k, .45)); p = colide(R, som(p, d, compr / (P - 1)), .008 + (big ? .008 : .03 * suave(0, .4, t) * Math.min(1, c)), .12, 5.55); if (E.corte && p[1] < 5.05) { for (; i < P; i++) pts.push(som(p, [0, -.003, 0], i)); break; } pts.push(p); }
      return { r, pts, k: rnd(), fase: rnd() * 6.28 }; }); if (!G.length) return;
    for (const r of raizes(B, R, masc, n * q, rnd)) { let m = 1e9, g; for (const x of G) { const d = (x.r.p[0] - r.p[0]) ** 2 + (x.r.p[1] - r.p[1]) ** 2 + (x.r.p[2] - r.p[2]) ** 2; if (d < m) { m = d; g = x; } } const o = som(r.p, g.r.p, -1), j = [rnd() - .5, rnd() - .5, rnd() - .5], cf = .75 + .25 * rnd(), pts = []; for (let i = 0; i < P; i++) { const t = i / (P - 1) * cf, f = t * (P - 1), i0 = Math.min(P - 2, Math.floor(f)), a = g.fase + t * (E.cacho ? E.cacho[1] : c > .5 ? 1.6 : .7) * 6.283, ra = (E.cacho ? E.cacho[0] : .022) * suave(0, .3, t) * (c < .1 ? 0 : 1); let p = som(mis(g.pts[i0], g.pts[i0 + 1], f - i0), o, 1 - .6 * t); p = som(p, [Math.cos(a) * ra, 0, Math.sin(a) * ra]); pts.push(i && c > .1 ? colide(R, som(p, j, (c > .5 ? .06 : .035) * t), .006, .1, 5.55) : som(p, j, .02 * t)); } F.fio(pts, (E.w ?? .0056) * (.5 + .5 * r.m), 1, rnd(), g.k); }
  };
  if (E.so !== 'bigode') fazer((k, b, M) => M[k * 5 + 2] * (E.zona ? E.zona(Math.abs(b[k * 3]), b[k * 3 + 1]) : 1), E.n, E.c, false);
  if (bM) fazer((k, b, M) => M[k * 5 + 3], E.so ? E.n : 3000, E.so ? E.c : Math.min(.16, .07 + E.c * .13), true); else if (ap.facial_hair_style === 'por_fazer') fazer((k, b, M) => M[k * 5 + 3], 1600, .03, true);
  if (E.tranca) { const q0 = colide(R, [0, 5.95, 1.35], .1, .2); trancar(F, curva([[0, 6.15, 1.42], q0, colide(R, [.02, 5.2, 1.3], .1, .2), colide(R, [.03, 4.5, 1.5], .1, .2)], 40), .13, rnd, 1, q); } return 1;
}
export function sobrancelhas(F, B, R, ap, rnd) {
  if (R.lobo || !serveCabelo(R.esp)) return; const P = SOBR(ap), velho = suave(55, 80, R.idade), nt = (d, n) => nor(som(d, n, -pon(d, n)));
  // fios curtos e finos, deitados na pele: os de cima descem, os de baixo sobem e os do canto correm para fora
  let k = 0; for (const r of raizes(B, R, (i, b) => b[i * 3 + 2] > 1 && Math.abs(b[i * 3 + 1] - 7.42) < .16 && Math.abs(b[i * 3]) < .72 ? 1 : 0, 9000, rnd)) {
    const [m, t, v] = sobrEm(P, r.b[0], r.b[1]); if (rnd() > m * P.den || k++ > 1500) continue; const s = Math.sign(r.b[0]), d = nt([s * (.35 + 1.1 * suave(0, .35, t)), .75 - 1.15 * suave(0, .75, t) - v * .5 * suave(.05, .4, t), 0], r.n), l = P.c * (.6 + .6 * rnd()) * (1 - .35 * t) * (1 + velho * rnd() * .7), e = nt(som(d, [s * .1, -.18 - .1 * v, 0]), r.n), q = som(som(r.p, d, l * .5), r.n, .007);
    F.fio([som(r.p, r.n, -.004), q, som(som(q, e, l * .5), r.n, -.002)], .0046 * (P.w ?? 1), 2, rnd(), rnd(), .25);
  }
}

// desenho da sobrancelha, medido no rosto neutro: [começo, fim, altura, arco, queda do canto, grossura, densidade, comprimento]
const SOBRS = { reta: [.125, .545, 7.402, .018, .035, .034, .55, .066], arqueada: [.13, .58, 7.392, .05, .05, .028, .55, .06], grossa: [.10, .56, 7.405, .026, .04, .046, .75, .078], fina: [.14, .57, 7.40, .04, .04, .018, .5, .048], franzida: [.10, .55, 7.398, .03, .03, .040, .65, .074], caida: [.125, .56, 7.418, .012, .075, .034, .5, .07], rala: [.14, .54, 7.402, .02, .035, .030, .24, .06] };
export function SOBR(ap) { if (ap.species === 'orc') return { a: .11, b: .52, y: 7.375, arco: .02, cai: -.075, g: .04, den: .4, c: .07, w: 1 }; const f = ap.sex === 'feminino', j = k => ((Math.imul(ap.seed | 0, k) >>> 7) % 1000) / 1000 - .5, [a, b, y, arco, cai, g, den, c] = SOBRS[ap.eyebrow_style] ?? SOBRS.reta; return { a: a + .02 * j(2654435761), b: b + .03 * j(1597334677), y: y + .012 * j(3812015801), arco: arco * (1 + .5 * j(2246822519)) + (f ? .012 : 0), cai, g: g * (f ? .72 : 1) * (1 + .3 * j(3266489917)), den: den * (f ? .85 : 1), c: c * (f ? .85 : 1), w: f ? .85 : 1 }; }
// quanto há de sobrancelha num ponto: [densidade, posição de dentro para fora, altura dentro da faixa]
function sobrEm(P, x, y) { const t = (Math.abs(x) - P.a) / (P.b - P.a); if (t < -.06 || t > 1.04) return [0, 0, 0]; const u = lim(t), yc = P.y + P.arco * Math.sin(Math.PI * Math.min(1, u * .82)) - P.cai * u * u * u, g = P.g * (.72 + .28 * suave(0, .25, u)) * (1 - .78 * suave(.45, 1, u)), v = (y - yc) / g; return [suave(1.05, .45, Math.abs(v)) * suave(-.06, .12, t) * suave(1.02, .72, t), u, v]; }

// deita o pelo na direção do pente, sem entrar na pele
const rente = (n, t, k) => nor(som(nor(som(t, n, -pon(t, n))), n, k));
// ---------- pelagem e penas cobrindo a cabeça toda (lobo, coruja) e pele de animal em roupa e gorro
export function pelagem(F, B, R, ap, rnd, q = 1) {
  if (R.lobo) { const olho = p => Math.min(...R.olhos.map(o => Math.hypot(p[0] - o.c[0], p[1] - o.c[1], p[2] - o.c[2] - o.r) / o.r)); for (const r of raizes(B, R, (k, b) => suave(5.62, 5.8, b[k * 3 + 1]) * (1 - .97 * suave(1.45, 1.6, b[k * 3 + 2]) * suave(.16, .08, Math.abs(b[k * 3])) * suave(6.75, 6.85, b[k * 3 + 1]) * suave(7.08, 7.0, b[k * 3 + 1])), 52000 * q, rnd)) { const oi = olho(r.p); if (oi < .9) continue; const z = r.b[2], y = r.b[1], c = (.1 + .34 * suave(1.35, .5, z) + .22 * suave(6.6, 5.9, y)) * (.7 + .6 * rnd()) * suave(.7, 1.5, oi), d = rente(r.n, [r.p[0] * .9, y < 6.6 ? -.9 : y > 7.4 ? .6 : -.1, z > .8 ? -1 : -.5], .38), j = [rnd() - .5, rnd() - .5, rnd() - .5], e = nor(som(d, [0, -.55, 0])); F.fio([r.p, som(som(r.p, d, c * .5), j, .02), som(som(som(r.p, d, c * .5), e, c * .5), j, .05)], .0155, 0, rnd(), Math.sin(r.p[0] * 23 + r.p[1] * 17) * .5 + .5, .1); } return 1; }
  if (R.esp === 'homem_coruja') { for (const r of raizes(B, R, (k, b) => suave(5.2, 5.5, b[k * 3 + 1]), 21000 * q, rnd)) { const O = r.p[0] > 0 ? R.olhos[0] : R.olhos[1], d0 = som(r.p, O.c, -1), dd = Math.hypot(d0[0], d0[1]) / O.r; if (dd < 1.02 && r.p[2] > O.c[2]) continue; const disco = suave(3.4, 2.6, dd) * suave(.6, 1, r.p[2]), d = rente(r.n, disco > .3 ? [d0[0], d0[1], 0] : r.b[1] > 7.7 ? [r.p[0] * .6, .5, -1] : [r.p[0] * .5, -1, -.35], .3 + .25 * disco), c = (.14 + .12 * (1 - disco)) * (.7 + .5 * rnd()); F.fio([r.p, som(r.p, d, c * .5), som(som(r.p, nor(som(d, [0, -.3, 0])), c), r.n, .01)], disco > .3 ? .017 : .044, disco > .3 ? 1 : 0, rnd(), disco > .3 ? suave(1.2, 3.2, dd) : rnd(), .5); } return 1; }
  return 0;
}
// tufos sobre uma malha pronta: pts = [[p, n], ...]
export function tufos(F, pts, { c = .2, cor = 3, w = .016, baixo = .8, por = 8, pinta } = {}, rnd) { for (const [p, n] of pts) { const k = rnd(), cl = [(rnd() - .5) * .7, (rnd() - .5) * .7, (rnd() - .5) * .7]; for (let i = 0; i < por; i++) { const j = [rnd() - .5, rnd() - .5, rnd() - .5], l = c * (.6 + .6 * rnd()), q = som(p, j, .13), d = nor(som(som(esc(n, .8), [0, -baixo, 0]), cl, .7)), e = nor(som(d, [0, -baixo * .8, 0])); F.fio([som(q, n, -.02), som(som(q, d, l * .45), cl, .02), som(som(som(q, d, l * .45), e, l * .55), cl, .05)], w, pinta ? pinta(p, rnd) : cor, rnd(), k, .15); } } }
