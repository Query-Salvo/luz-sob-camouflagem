// O campo de batalha: casas quadradas de 100 m com tipo de terreno, altura e estrada. Um campo inteiro tem 300 × 300 casas (30 km de lado).
// Tudo sai da semente, para a mesma batalha poder ser repetida. A luta acontece no "núcleo", no meio; o resto é espaço para manobra, marcha e fuga.
export const sorteio = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const METROS = 100, LADO = 300;                                                     // metros por casa; casas de lado do campo
// dif: 0 aberto, 1 cercado, 2 acidentado, 3 difícil, 9 intransponível. cobre = quanto corta do tiro; tapa = tapa a visão
export const TERRENOS = {
  aberto: { nome: 'Campo aberto', dif: 0 },
  lavoura: { nome: 'Lavoura cercada', dif: 1, cobre: .10, diz: 'Não desordena, mas tira o ímpeto da carga a cavalo.' },
  acidentado: { nome: 'Terreno acidentado', dif: 2, cobre: .10, diz: 'Desordena a cavalaria e a infantaria cerrada.' },
  bosque: { nome: 'Bosque', dif: 3, cobre: .50, tapa: true, esconde: true, diz: 'Tapa a visão, esconde a infantaria parada e desordena quem não é ligeiro.' },
  pantano: { nome: 'Pântano', dif: 3, cobre: .10, diz: 'Lento. Desordena quem não é ligeiro.' },
  aldeia: { nome: 'Aldeia', dif: 3, cobre: .50, tapa: true, esconde: true, diz: 'A infantaria dentro fica protegida, inclusive de ataque pelo flanco.' },
  agua: { nome: 'Rio', dif: 9, diz: 'Ninguém passa, só pela ponte ou pelo vau.' },
  ponte: { nome: 'Ponte', dif: 0 },
  vau: { nome: 'Vau', dif: 2, diz: 'Dá passagem, mas desordena quem não é ligeiro.' }
};
export const CAMPOS = { planicie: 'Planície', colinas: 'Colinas', bosque: 'Bosques', rio: 'Rio com pontes', pantano: 'Pântano' };
export const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];       // 8 direções: 6 = norte, onde o inimigo começa; 2 = sul

// ruído suave (soma de oitavas), de 0 a 1, média perto de .5
function ruido(semente) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(semente, 982451653) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const v = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t; };
  return (x, y, oit = 4) => { let s = 0, k = 1, n = 0, f = 1; for (let o = 0; o < oit; o++) { s += v(x * f + o * 17.3, y * f - o * 9.1) * k; n += k; k *= .5; f *= 2.03; } return s / n; };
}
// fila de prioridade simples, para o caminho das estradas
function fila() { const a = [], p = []; return { get n() { return a.length; }, pôr(x, q) { a.push(x); p.push(q); let i = a.length - 1; while (i) { const m = i - 1 >> 1; if (p[m] <= p[i]) break; [a[m], a[i]] = [a[i], a[m]]; [p[m], p[i]] = [p[i], p[m]]; i = m; } }, tirar() { const r = a[0], x = a.pop(), q = p.pop(); if (a.length) { a[0] = x; p[0] = q; let i = 0; for (;;) { const l = i * 2 + 1, d = l + 1; let m = i; if (l < a.length && p[l] < p[m]) m = l; if (d < a.length && p[d] < p[m]) m = d; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; [p[m], p[i]] = [p[i], p[m]]; i = m; } } return r; } }; }

// nucleo = { x0, y0, x1, y1, zonas: [[x0, y0, x1, y1], ...] }: onde os exércitos começam. Fica sem rio (salvo no campo "rio") e mais aberto
export function criarCampo({ L = LADO, A = LADO, campo = 'colinas', semente = 1, nucleo } = {}) {
  const r = sorteio(semente * 7919 + 13), ent = (a, b) => a + r() * (b - a), N = ruido(semente * 31 + 5), casas = Array.from({ length: L * A }, () => ({ t: 'aberto', h: 0 })), em = (x, y) => x >= 0 && y >= 0 && x < L && y < A ? casas[y * L + x] : null;
  const nc = nucleo ?? { x0: L * .4 | 0, y0: A * .4 | 0, x1: L * .6 | 0, y1: A * .6 | 0, zonas: [] }, zonas = nc.zonas ?? [], naZona = (x, y, f = 0) => zonas.some(([a, b, c, d]) => x >= a - f && x <= c + f && y >= b - f && y <= d + f);
  const noNucleo = (x, y, f = 0) => x >= nc.x0 - f && x <= nc.x1 + f && y >= nc.y0 - f && y <= nc.y1 + f, cx = (nc.x0 + nc.x1) / 2, cy = (nc.y0 + nc.y1) / 2;
  // relevo contínuo em metros: colinas largas e suaves
  const amp = { planicie: 50, colinas: 150, bosque: 110, rio: 90, pantano: 30 }[campo] ?? 90, relevo = new Float32Array(L * A);
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) { const n = N(x / 58 + 3.1, y / 58 - 7.7, 5); relevo[y * L + x] = Math.pow(Math.max(0, Math.min(1, (n - .30) / .42)), 1.25) * amp; }
  // morros no núcleo, onde a batalha começa: no mesmo tamanho dos campos pequenos de antes
  const nm = { planicie: 2, colinas: 6, bosque: 3, rio: 3, pantano: 1 }[campo] ?? 3, lw = nc.x1 - nc.x0, la = nc.y1 - nc.y0;
  for (let k = 0; k < nm; k++) { const a = nc.x0 + ent(1, lw - 1), b = nc.y0 + ent(la * .2, la * .8), s = ent(2.6, 5.5), h = ent(40, campo === 'colinas' ? 130 : 85); for (let y = Math.floor(b - s * 3); y <= b + s * 3; y++) for (let x = Math.floor(a - s * 3); x <= a + s * 3; x++) if (em(x, y)) relevo[y * L + x] += h * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (s * s)); }
  // rios: curvas suaves, sempre com casas encostadas pelos lados (nunca só pela quina), para ninguém atravessar na diagonal
  const rios = [], agua = (x, y) => { const c = em(x, y); if (c) c.t = 'agua'; };
  function rio(deitado, base, perto) {
    const n = deitado ? L : A, k1 = ent(26, 44), k2 = ent(8, 14), a1 = ent(3, 7), a2 = ent(1, 2.4), f1 = ent(0, 6.3), f2 = ent(0, 6.3), traco = []; let ant = null;
    for (let i = 0; i < n; i++) {
      const calmo = perto ? Math.min(1, Math.max(.28, (Math.abs(i - (deitado ? cx : cy)) - (deitado ? (nc.x1 - nc.x0) / 2 : 0)) / 22)) : 1, v = base + (Math.sin(i / k1 + f1) * a1 + Math.sin(i / k2 + f2) * a2 + (N(i / 9, base) - .5) * 3) * calmo, j = Math.round(v);
      const de = ant ?? j; for (let k = Math.min(de, j); k <= Math.max(de, j); k++) deitado ? agua(i, k) : agua(k, i); traco.push([i, Math.min(de, j), Math.max(de, j)]); ant = j;
    }
    rios.push({ deitado, traco });
  }
  const longe = (lo, hi, a, b) => { const l = []; if (a - 30 > lo + 15) l.push(ent(lo + 15, a - 30)); if (b + 30 < hi - 15) l.push(ent(b + 30, hi - 15)); return l.length ? l[r() * l.length | 0] : null; };
  if (campo === 'rio') rio(true, cy + ent(-1.2, 1.2), true);
  const outros = { planicie: 1, colinas: 1, bosque: 1, rio: 1, pantano: 2 }[campo] ?? 1;
  for (let i = 0; i < outros; i++) { const deitado = r() < .5, b = deitado ? longe(0, A, nc.y0, nc.y1) : longe(0, L, nc.x0, nc.x1); if (b != null) rio(deitado, b, false); }
  // distância até a água (para cavar vales e pôr pântanos)
  const dAgua = new Float32Array(L * A).fill(1e9), q = []; casas.forEach((c, i) => { if (c.t === 'agua') { dAgua[i] = 0; q.push(i); } });
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % L, y = i / L | 0; for (let d = 0; d < 8; d += 2) { const X = x + DX[d], Y = y + DY[d]; if (X < 0 || Y < 0 || X >= L || Y >= A) continue; const j = Y * L + X; if (dAgua[j] > dAgua[i] + 1) { dAgua[j] = dAgua[i] + 1; q.push(j); } } }
  for (let i = 0; i < L * A; i++) relevo[i] *= .30 + .70 * Math.min(1, dAgua[i] / 16);
  casas.forEach((c, i) => { c.h = Math.min(150, Math.floor(relevo[i] / 50) * 50); });
  // manchas de terreno pelo ruído. No núcleo o campo fica mais aberto, e as zonas de partida ficam limpas
  const limiar = { planicie: .61, colinas: .60, bosque: .52, rio: .62, pantano: .63 }[campo] ?? .6, aperta = campo === 'bosque' ? .03 : .07;
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const c = em(x, y), i = y * L + x; if (c.t !== 'aberto') continue; const meio = noNucleo(x, y, 4) ? aperta : 0;
    const b = N(x / 21 + 40, y / 21 + 11, 4) * .8 + N(x / 6 + 90, y / 6 - 3, 2) * .2; if (b > limiar + meio) { c.t = 'bosque'; continue; }
    const baixo = relevo[i] < 35, umido = campo === 'pantano' ? baixo && N(x / 17 - 20, y / 17 + 60, 3) > .56 - Math.max(0, 6 - dAgua[i]) * .05 : dAgua[i] < 4 && baixo && N(x / 9 - 20, y / 9 + 60, 3) > .6;
    if (umido && !(meio && r() < .6)) { c.t = 'pantano'; continue; }
    const g = Math.hypot(relevo[Math.min(L * A - 1, i + 1)] - relevo[Math.max(0, i - 1)], relevo[Math.min(L * A - 1, i + L)] - relevo[Math.max(0, i - L)]) / 2;
    if (g > 9 && N(x / 7 + 7, y / 7 + 3, 3) > .5 - Math.min(.2, (g - 9) * .02) || N(x / 11 - 50, y / 11 - 5, 3) > .73) c.t = 'acidentado';
  }
  // no núcleo, manchas do tamanho de uma batalha: bosques, lavouras e pedregais entre os dois exércitos e nas alas
  const mancha = (tipo, x0, y0, n, se = () => true) => { const borda = [[Math.round(x0), Math.round(y0)]], feitas = []; for (let i = 0; i < n && borda.length;) { const [x, y] = borda.splice(r() * borda.length | 0, 1)[0], c = em(x, y); if (!c || c.t === tipo || c.t === 'agua' || !se(x, y)) continue; c.t = tipo; feitas.push([x, y]); i++; for (const d of [0, 2, 4, 6]) borda.push([x + DX[d], y + DY[d]]); } return feitas; };
  const K = (lw + 1) * (la + 1) / 560, manchas = { planicie: [['bosque', 2, 6], ['lavoura', 3, 9], ['acidentado', 1, 5]], colinas: [['bosque', 3, 7], ['acidentado', 4, 6], ['lavoura', 2, 7]], bosque: [['bosque', 7, 9], ['acidentado', 2, 5], ['lavoura', 1, 6]], rio: [['bosque', 3, 6], ['lavoura', 3, 8]], pantano: [['pantano', 6, 9], ['bosque', 2, 6], ['acidentado', 2, 4]] }[campo] ?? [];
  for (const [tipo, q, tam] of manchas) for (let i = 0; i < Math.round(q * K); i++) mancha(tipo, nc.x0 + ent(-3, lw + 3), nc.y0 + (tipo === 'bosque' && r() < .4 ? ent(0, la) : ent(5, la - 5)), tam * ent(.7, 1.4), (x, y) => em(x, y).t === 'aberto' && (!naZona(x, y) || tipo !== 'lavoura' && (x < nc.x0 + 3 || x > nc.x1 - 3)));
  // aldeias espalhadas a cada 3 km, mais ou menos, cercadas de lavouras; uma pode cair no meio da batalha
  const aldeias = [], fora = (x, y) => !naZona(x, y, 3) && em(x, y)?.t !== 'agua';
  if (r() < .75) { const x = cx + ent(-(nc.x1 - nc.x0) * .25, (nc.x1 - nc.x0) * .25), y = cy + ent(-1.5, 1.5), p = mancha('aldeia', x, y, ent(3, 5.9) | 0, (a, b) => fora(a, b) && em(a, b).t !== 'agua'); if (p.length) aldeias.push([Math.round(x), Math.round(y), p]); }
  for (let t = 0; t < 900 && aldeias.length < L * A / 1100; t++) {
    const x = ent(4, L - 4) | 0, y = ent(4, A - 4) | 0, c = em(x, y); if (c.t !== 'aberto' && c.t !== 'lavoura' || noNucleo(x, y, 6) || aldeias.some(([a, b]) => Math.hypot(a - x, b - y) < 30)) continue;
    const p = mancha('aldeia', x, y, r() < .1 ? ent(8, 13) | 0 : ent(2, 6) | 0, (a, b) => fora(a, b) && ['aberto', 'lavoura', 'acidentado'].includes(em(a, b).t)); if (p.length) aldeias.push([x, y, p]);
  }
  for (const [x, y, p] of aldeias) { const R = 4 + p.length * .7 + ent(0, 3); for (let Y = Math.floor(y - R); Y <= y + R; Y++) for (let X = Math.floor(x - R); X <= x + R; X++) { const c = em(X, Y); if (!c || c.t !== 'aberto' || naZona(X, Y) || Math.hypot(X - x, Y - y) > R * (.75 + N(X / 4, Y / 4) * .5) || N(X / 3 + 9, Y / 3 - 9) < .38) continue; c.t = 'lavoura'; } }
  // estradas ligando as aldeias entre si e à borda do campo. Onde cruzam o rio, ponte
  const custo = i => { const c = casas[i]; return c.via ? .55 : { aberto: 1, lavoura: 1.1, acidentado: 2.2, bosque: 2, pantano: 6, aldeia: .8, agua: 14, ponte: .6, vau: 3 }[c.t]; }, vias = [];
  function estrada(a, b) {
    const ini = a[1] * L + a[0], fim = b[1] * L + b[0], g = new Float32Array(L * A).fill(Infinity), de = new Int32Array(L * A).fill(-1), F = fila(), H = i => Math.hypot(i % L - b[0], (i / L | 0) - b[1]) * .55; g[ini] = 0; F.pôr(ini, H(ini));
    for (let n = 0; F.n && n < 60000; n++) {
      const i = F.tirar(); if (i === fim) break; const x = i % L, y = i / L | 0;
      for (let d = 0; d < 8; d++) { const X = x + DX[d], Y = y + DY[d]; if (X < 0 || Y < 0 || X >= L || Y >= A) continue; const j = Y * L + X; if (d % 2 && (casas[y * L + X].t === 'agua' || casas[Y * L + x].t === 'agua')) continue; const c = g[i] + (custo(j) + Math.abs(relevo[j] - relevo[i]) / 25) * (d % 2 ? 1.414 : 1); if (c < g[j]) { g[j] = c; de[j] = i; F.pôr(j, c + H(j)); } }
    }
    if (de[fim] < 0) return; const cam = []; for (let i = fim; i >= 0; i = de[i]) { cam.push([i % L, i / L | 0]); if (i === ini) break; } cam.reverse(); let trecho = [];
    for (const [x, y] of cam) { const c = em(x, y); if (c.via) { if (trecho.length) { trecho.push([x, y]); vias.push(trecho); } trecho = [[x, y]]; continue; } trecho.push([x, y]); c.via = true; if (c.t === 'agua' || c.t === 'vau') c.t = 'ponte'; } if (trecho.length > 1) vias.push(trecho);
  }
  const ligadas = new Set(); aldeias.forEach((a, i) => { const viz = aldeias.map((b, j) => [Math.hypot(a[0] - b[0], a[1] - b[1]), j]).filter(([d, j]) => j !== i && d < 75).sort((p, q) => p[0] - q[0]).slice(0, i === 0 ? 3 : 2); for (const [, j] of viz) { const k = Math.min(i, j) + ',' + Math.max(i, j); if (ligadas.has(k)) continue; ligadas.add(k); estrada(a, aldeias[j]); } });
  for (let i = 0; i < 4 && aldeias.length; i++) { const p = [[0, ent(30, A - 30)], [L - 1, ent(30, A - 30)], [ent(30, L - 30), 0], [ent(30, L - 30), A - 1]][i].map((v, k) => Math.max(0, Math.min((k ? A : L) - 1, Math.round(v)))), a = [...aldeias].sort((u, v) => Math.hypot(u[0] - p[0], u[1] - p[1]) - Math.hypot(v[0] - p[0], v[1] - p[1]))[0]; estrada(a, p); }
  // vaus de tanto em tanto; no campo "rio", travessias espalhadas pela frente da batalha
  const passagem = (rio, i, tipo) => { const t = rio.traco[i]; if (!t) return; for (let k = t[1]; k <= t[2]; k++) { const c = rio.deitado ? em(t[0], k) : em(k, t[0]); if (c && c.t === 'agua') c.t = tipo; } };
  for (const rio of rios) for (let i = Math.round(ent(8, 30)); i < rio.traco.length; i += Math.round(ent(22, 40))) if (!rio.traco.slice(Math.max(0, i - 8), i + 8).some(t => { for (let k = t[1]; k <= t[2]; k++) if ((rio.deitado ? em(t[0], k) : em(k, t[0]))?.t === 'ponte') return true; return false; })) passagem(rio, i, 'vau');
  if (campo === 'rio') [.10, .32, .5, .68, .88].forEach((f, i) => passagem(rios[0], Math.round(nc.x0 + (nc.x1 - nc.x0) * f + ent(-1, 1)), i % 2 ? 'ponte' : 'vau'));
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) { const c = em(x, y); if (naZona(x, y) && c.t !== 'aberto' && c.t !== 'lavoura' && c.t !== 'ponte' && !(c.t === 'bosque' && (x === nc.x0 || x === nc.x1))) c.t = 'aberto'; }
  return { L, A, campo, semente, casas, relevo, vias, nucleo: nc };
}
