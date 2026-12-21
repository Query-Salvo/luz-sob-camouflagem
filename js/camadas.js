// Camadas de cima (canvas 2D). textos: nomes, refeita só quando a câmera ou os dados mudam. cima: exércitos e, de longe, caravanas, refeita a cada quadro.
import { RAIO } from './montagem.js';
import { ZOOM, aumento } from './cidades3d.js';
import { pisoPonte } from './estradas3d.js';
import { corNum, figurasDe, tamanho, LONGE } from './tropas3d.js';
import { modeloDe } from './unidades.js';
import { criarLetreiro } from './letreiro.js';

export function criarCamadas(cima, textos, info, jogo) {
  const movel = cima.getContext('2d'), fixo = textos.getContext('2d'); let g = movel, rotulos = [], feito = '';
  const prov = Object.values(jogo.base.prov);
  // ---------- nomes das facções: curva que acompanha o território
  function calcularRotulos() {
    const T = jogo.T, dono = id => T.entidade[T.provincia[id].entidade_id].faccao_id; rotulos = [];
    for (const f of jogo.lista('faccao')) {
      const meus = new Set(prov.filter(p => dono(p.id) === f.id).map(p => p.id)); let maior = [], peso = 0;
      while (meus.size) {                                       // maior pedaço contínuo
        const ini = meus.values().next().value, grupo = [], fila = [ini]; meus.delete(ini);
        while (fila.length) { const a = fila.pop(); grupo.push(jogo.base.prov[a]); for (const [v] of jogo.base.viz[a] ?? []) if (meus.delete(v)) fila.push(v); }
        const s = grupo.reduce((x, p) => x + p.area, 0); if (s > peso) { peso = s; maior = grupo; }
      }
      if (!maior.length) continue;
      let mx = 0, my = 0, xx = 0, yy = 0, xy = 0; for (const p of maior) { mx += p.x * p.area / peso; my += p.y * p.area / peso; }
      for (const p of maior) { const a = p.x - mx, b = p.y - my, w = p.area / peso; xx += a * a * w; yy += b * b * w; xy += a * b * w; }
      let ang = .5 * Math.atan2(2 * xy, xx - yy); ang = Math.max(-1.05, Math.min(1.05, ang)); const c = Math.cos(ang), s = Math.sin(ang);
      const uv = maior.map(p => [(p.x - mx) * c + (p.y - my) * s, -(p.x - mx) * s + (p.y - my) * c, p.area]); let s2 = 0, s4 = 0, sv = 0, sv2 = 0, u1 = 0, v1 = 0;
      for (const [u, v, w] of uv) { const k = w / peso; s2 += u * u * k; s4 += u ** 4 * k; sv += u * u * v * k; sv2 += v * v * k; u1 = Math.max(u1, Math.abs(u)); v1 += Math.abs(v) * k; }
      const curva = Math.max(-.0016, Math.min(.0016, (sv) / Math.max(s4 - s2 * s2, 1))), compr = Math.max(Math.min(u1 * 1.45, Math.sqrt(s2) * 3.1), 26), nome = f.nome.replace(/^(Império|Reino) d[eoa] /, '').toUpperCase();
      rotulos.push({ nome, mx, my, ang, curva, dv: -curva * s2, compr, tam: Math.max(5, Math.min(compr / nome.length * 1.15, Math.max(v1 * 1.5, 9), 46)) });
    }
  }
  // cada letra é desenhada uma vez, em três tamanhos, e depois só carimbada; assim o zoom não espera o navegador redesenhar o alfabeto
  const letras = criarLetreiro(1024, 3), nomes = criarLetreiro(2048, 3), placas = criarLetreiro(512, 2), larg = new Map(), SERIFA = 'Georgia, "Times New Roman", serif';
  const largura = (fonte, t) => { const k = fonte + t; let w = larg.get(k); if (w === undefined) { g.font = fonte; larg.set(k, w = g.measureText(t).width); } return w; };
  const letra = (l, px) => { const T = px <= 30 ? 30 : px <= 76 ? 76 : 190, w = largura(`600 100px ${SERIFA}`, l) * T / 100, m = T * .16; return { m, T, s: letras.pega(l + T, w + m * 2, T * 1.5, q => { q.font = `600 ${T}px ${SERIFA}`; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.strokeStyle = 'rgba(250,240,218,.74)'; q.lineWidth = T * .14; q.strokeText(l, m, T * .75); q.fillStyle = '#24130f'; q.fillText(l, m, T * .75); }) }; };
  function nomeFaccao(r, z) {
    const tam = r.tam * z; if (tam < 8) return; const fade = Math.min(1, (tam - 8) / 4) * Math.max(0, Math.min(1, (3.1 - z) / .7)); if (fade <= 0) return;
    const ls = [...r.nome], w = ls.map(l => largura(`600 100px ${SERIFA}`, l) * tam / 100), soma = w.reduce((a, b) => a + b, 0), esp = Math.max(tam * .04, Math.min((r.compr * z - soma) / Math.max(ls.length - 1, 1), tam * .9)); let u = -(soma + esp * (ls.length - 1)) / 2;
    const c = Math.cos(r.ang), s = Math.sin(r.ang), { dpr, l: LT, a: AT } = jogo.camera; g.globalAlpha = fade;
    for (let i = 0; i < ls.length; i++) {
      const um = (u + w[i] / 2) / z, v = r.curva * um * um + r.dv, [x, y, e] = jogo.camera.tela(r.mx + um * c - v * s, r.my + um * s + v * c), k = e / z; u += w[i] + esp; if (ls[i] === ' ' || x < -tam || y < -tam || x > LT + tam || y > AT + tam) continue;
      const { T, s: f } = letra(ls[i], tam * dpr), h = tam / T, a = r.ang + Math.atan(2 * r.curva * um), ca = Math.cos(a) * k * dpr, sa = Math.sin(a) * k * dpr, kc = jogo.camera.k.c; g.setTransform(ca, sa * kc, -sa, ca * kc, x * dpr, y * dpr); g.drawImage(f.c, f.x, f.y, f.l, f.a, -f.l * h / 2, -f.a * h / 2, f.l * h, f.a * h);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1;
  }
  // ---------- caravanas: vão e voltam pelas estradas. De longe são pontos; de perto, carroças em 3D (cidades3d.js desenha)
  let rotas = [], caravanas = []; const montarRotas = vias => vias.filter(e => e.tipo !== 'caminho' && e.ac.at(-1) > 14).map(e => ({ ...e, c: e.ac.at(-1), ponte: new Set(e.vaos.map(v => v[0])) })); let sm = 5; const sorteio = () => (sm = (sm * 16807) % 2147483647) / 2147483647;
  const LONA = [0xffc4e4f2, 0xffa8d0e8, 0xff9cc0d8, 0xffd2e6ee], carrocas = [];
  const montarCaravanas = () => rotas.flatMap(r => Array.from({ length: Math.max(1, Math.round(r.c / 55)) }, () => ({ r, d: sorteio() * r.c * 2, v: 1.1 + sorteio(), cor: LONA[sorteio() * 4 | 0] })));
  function posicao({ r, d, cor }) {
    const volta = d > r.c; if (volta) d = 2 * r.c - d; let a = 0, b = r.ac.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (r.ac[m] <= d) a = m; else b = m; }
    const S = r.ac[b] - r.ac[a] || 1, k = (d - r.ac[a]) / S, A = r.p[a], B = r.p[b], x = A[0] + (B[0] - A[0]) * k, y = A[1] + (B[1] - A[1]) * k, s = volta ? -1 / S : 1 / S, h = jogo.camera.altura;
    return { x, y, dx: (B[0] - A[0]) * s, dy: (B[1] - A[1]) * s, z: r.ponte.has(a) ? h(...A) * (1 - k) + h(...B) * k + pisoPonte(r.tipo, S, k) - h(x, y) : 0, cor };
  }
  // onde o exército acampa: ao lado da cidade, se houver uma à vista; senão, no meio da província
  const aparece = c => c && jogo.ver.cid3d && jogo.camera.zoom > ZOOM[jogo.base.rank[c.rank].ordem][0], lugar = id => { const c = jogo.T.cidade[id], p = jogo.base.prov[id]; if (!aparece(c)) return [p.x, p.y]; const [x, y] = info.sitios[id - 1], r = RAIO[c.rank] * aumento(jogo.camera.zoom); return [x + r * 1.2, y + r * .45]; };
  // ---------- exércitos: cada marcha recebida vira um trajeto animado
  const marchas = new Map(), rumo = new Map(), desvio = new Map(), tropas = []; // rumo = para onde cada exército olha
  function onde(e, t) {
    const m = marchas.get(e.id), c = lugar; if (!m) return c(e.provincia_id);
    const k = (t - m.t) / m.passo; if (k >= m.p.length - 1) { marchas.delete(e.id); return c(e.provincia_id); } if (k <= 0) return c(m.p[0]);
    const i = Math.floor(k), f = k - i, [a, b] = [c(m.p[i]), c(m.p[i + 1])]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  // plaquinha com o efetivo, embaixo da figura
  function carimba(f, x, y) { const { dpr } = jogo.camera; g.drawImage(f.c, f.x, f.y, f.l, f.a, Math.round(x * dpr) / dpr, Math.round(y * dpr) / dpr, f.l / dpr, f.a / dpr); }
  function placaEfetivo(x, y, e, sel) {
    const t = e.efetivo >= 1000 ? (e.efetivo / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : String(e.efetivo), fonte = '600 10px system-ui, sans-serif', l = Math.round(largura(fonte, t)) + 12, cor = jogo.T.faccao[e.faccao_id].cor, { dpr } = jogo.camera;
    carimba(placas.pega([t, sel, cor, dpr].join(), (l + 2) * dpr, 16 * dpr, q => { q.scale(dpr, dpr); q.font = fonte; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = sel ? '#ffd45e' : '#fbf1da'; q.fillRect(0, 0, l + 2, 16); q.fillStyle = '#24130f'; q.fillRect(1, 1, l, 14); q.fillStyle = cor; q.fillRect(1, 1, 4, 14); q.fillStyle = '#fbf1da'; q.fillText(t, l / 2 + 3, 8.5); }), x - l / 2 - 1, y - 1);
  }
  function escrever(l, a, cx, cy, z, ver, dentro) {
    letras.revisar(); nomes.revisar(); if (ver.nomes && jogo.modo.id === 'politico') for (const r of rotulos) nomeFaccao(r, z);
    const ocupado = [], livre = (x, y, w, h) => { for (const o of ocupado) if (Math.abs(o[0] - x) < (o[2] + w) / 2 && Math.abs(o[1] - y) < (o[3] + h) / 2) return false; ocupado.push([x, y, w, h]); return true; };
    if (!ver.nomes || z < 1.5) return; const { dpr } = jogo.camera, fila = [];
    const placa = (nome, x, y, tam, peso, cabe) => {
      const fonte = `${peso} ${tam}px Georgia, serif`, w = largura(fonte, nome); if (w > cabe || !livre(x, y, w + 6, tam + 3)) return;
      fila.push([nomes.pega(fonte + nome + dpr, (w + 8) * dpr, tam * 1.7 * dpr, q => { q.scale(dpr, dpr); q.font = fonte; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.strokeStyle = 'rgba(250,240,218,.88)'; q.lineWidth = 3; q.strokeText(nome, 4, tam * .85); q.fillStyle = '#24130f'; q.fillText(nome, 4, tam * .85); }), x - w / 2 - 4, y - tam * .85]);
    };
    // cidades: nome logo abaixo delas, das maiores para as menores; depois as províncias sem cidade à vista
    const feitas = new Set(); for (const c of jogo.porRank) {
      const o = jogo.base.rank[c.rank].ordem; if (!aparece(c) || z < [3, 2.6, 2.2, 1.9, 1.5][o]) continue; feitas.add(c.id); const [sx, sy] = info.sitios[c.id - 1], [x, y, e] = jogo.camera.tela(sx, sy + RAIO[c.rank] * aumento(z) * .98); if (dentro(x, y)) placa(jogo.base.prov[c.id].nome, x, y + 9, Math.round(Math.min(16, 10 + o * .8 + e * .22)), 600, 1e9);
    }
    if (z > 3) for (const p of jogo.porArea) { if (feitas.has(p.id)) continue; const [x, y] = jogo.camera.tela(p.x, p.y); if (dentro(x, y)) placa(p.nome, x, y, Math.round(Math.max(10, Math.min(16, p.raio * z * .34))), 400, p.raio * z * 4.2); }
    for (const f of fila) carimba(...f);
  }
  const bolsos = [];
  // de longe, cada exército é só um losango na cor do país (maior, se for de jogador); a tropa em 3D aparece ao chegar perto
  const emTerra = (x, y) => !!jogo.desenho?.idEm(x, y);       // capital na costa: o acampamento fica do lado da terra
  const PERTO = 2.4, marcador = (x, y, cor, R) => { const { dpr } = jogo.camera, M = R + 3; carimba(placas.pega(cor + R + dpr, M * 2 * dpr, M * 2 * dpr, q => { q.scale(dpr, dpr); q.translate(M, M); q.beginPath(); q.moveTo(0, -R); q.lineTo(R, 0); q.lineTo(0, R); q.lineTo(-R, 0); q.closePath(); q.lineWidth = 3; q.strokeStyle = '#24130f'; q.stroke(); q.lineWidth = 1; q.strokeStyle = '#faf0da'; q.stroke(); q.fillStyle = cor; q.fill(); }), x - M, y - M); };
  return {
    comVias(vias) { rotas = montarRotas(vias); caravanas = montarCaravanas(); },
    get marchando() { return marchas.size > 0; },
    calcularRotulos, carrocas, tropas,
    marchar(id, passos, t) { marchas.set(id, { p: passos, t, passo: Math.max(550, 2500 / passos.length) }); },
    exercitoEm(x, y) { for (const b of [...bolsos].reverse()) if (Math.abs(x - b.x) < b.l && y > b.y - b.a && y < b.y + b.b + 18) return b.id; return 0; },
    quadro(t, dt) {
      const { cx, cy, zoom: z, l, a, dpr } = jogo.camera, ver = jogo.ver, dentro = (x, y, m = 40) => x > -m && y > -m && x < l + m && y < a + m;
      const k = [cx, cy, z, l, a, dpr, jogo.versao, jogo.modo.id, ver.tres, ver.nomes, ver.cid3d].join();
      if (k !== feito) { feito = k; g = fixo; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, l, a); escrever(l, a, cx, cy, z, ver, dentro); }
      g = movel; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, l, a); placas.revisar();
      carrocas.length = 0; if (ver.caravanas && z > 1.1) {
        const perto = z > 3.2, tam = Math.min(1.6, .6 + z * .32); g.globalAlpha = Math.min(1, (z - 1.1) / .8);
        for (const k of caravanas) { k.d = (k.d + k.v * dt) % (2 * k.r.c); const p = posicao(k), [x, y] = jogo.camera.tela(p.x, p.y); if (!dentro(x, y, 25)) continue; if (perto) { carrocas.push(p); continue; } g.fillStyle = '#2b1811'; g.beginPath(); g.arc(x, y, tam + .8, 0, 7); g.fill(); g.fillStyle = '#ffe7a8'; g.beginPath(); g.arc(x, y, tam, 0, 7); g.fill(); } g.globalAlpha = 1;
      }
      bolsos.length = tropas.length = 0; const vagas = new Map(), pos = new Map();
      if (ver.exercitos) for (const e of jogo.lista('exercito')) {
        const p = onde(e, t), sel = jogo.exercito === e.id, dono = jogo.T.faccao[e.faccao_id];
        const meu = !dono.npc || e.faccao_id === jogo.eu, R0 = meu ? 8 : 6;
        if (!jogo.desenho?.volume || z < PERTO) { let [X, Y] = jogo.camera.tela(...p); const juntos = vagas.get(e.provincia_id) ?? 0; if (!marchas.has(e.id)) { vagas.set(e.provincia_id, juntos + 1); X += juntos * (R0 * 2 + 3); } pos.set(e.id, p); if (dentro(X, Y, 10)) { marcador(X, Y, sel ? '#ffd45e' : dono.cor, R0); if (sel || meu && z > 1.2 && !juntos) placaEfetivo(X, Y + R0 + 4, e, sel); const b = { id: e.id, x: X, y: Y, l: R0 + 3, a: R0 + 3, b: meu ? 2 : -10 }; if (meu) bolsos.push(b); else bolsos.unshift(b); } continue; }
        const modelo = modeloDe(e), esc = tamanho(ver.grupo, z, modelo), { figuras, raio } = figurasDe(modelo, ver.grupo, e.efetivo, z < LONGE), R = raio * esc, m = marchas.get(e.id); let [x, y] = p;
        const va = (k) => dt ? Math.min(1, dt * k) : 1; const cid = aparece(jogo.T.cidade[e.provincia_id]), d = desvio.get(e.id) ?? [cid ? .8 : 0, cid ? 0 : 1]; d[0] += ((!m && cid ? .8 : 0) - d[0]) * va(4); d[1] += ((!m && !cid ? 1 : 0) - d[1]) * va(4); desvio.set(e.id, d); x += R * d[0]; if (cid && !m) { const x2 = 2 * info.sitios[e.provincia_id - 1][0] - x; if (!emTerra(x, y) && emTerra(x2, y)) x = x2; } if (z > 2.6) y += (R + 12 / z) * d[1];                                  // ao lado da cidade ou abaixo do nome da província
        if (!m) { const x0 = x, y0 = y, bate = () => tropas.some(b => Math.hypot(b.x - x, b.y - y) < (b.raio * b.esc + R) * .8); for (let i = 1; i < 13 && (bate() || !emTerra(x, y) && emTerra(...p)); i++) { const q = i * 2.4, w = R * .55 * Math.sqrt(i); x = x0 + Math.cos(q) * w; y = y0 + Math.sin(q) * w; } if (!emTerra(x, y) && emTerra(...p)) [x, y] = p; }          // procura em volta um lugar livre, e nunca empurra a tropa para o mar
        let quer = 1.05, ang = rumo.get(e.id) ?? quer; if (m) { const i = Math.max(0, Math.min(m.p.length - 2, Math.floor((t - m.t) / m.passo))), A = lugar(m.p[i]), B = lugar(m.p[i + 1]); quer = Math.atan2(B[1] - A[1], B[0] - A[0]); } const gira = Math.atan2(Math.sin(quer - ang), Math.cos(quer - ang)); ang += gira * va(7); rumo.set(e.id, ang);
        const [X, Y] = jogo.camera.tela(x, y), [, Yb] = jogo.camera.tela(x, y + R, jogo.camera.altura(x, y)); if (!dentro(X, Y, 60 + R * z)) continue;
        pos.set(e.id, [x, y]); tropas.push({ modelo, figuras, raio, x, y, ang, esc, anda: m ? 1 : 0, cor: corNum(jogo.T.faccao[e.faccao_id].cor), semente: e.id, sel, grupo: ver.grupo });
        const rota = JSON.parse(e.rota); if (rota.length && (sel || z > 2)) { g.strokeStyle = jogo.T.faccao[e.faccao_id].cor; g.lineWidth = 3; g.setLineDash([7, 6]); g.lineDashOffset = -t / 45; g.beginPath(); g.moveTo(...jogo.camera.tela(x, y + R)); for (const id of rota) g.lineTo(...jogo.camera.tela(...lugar(id))); g.stroke(); g.setLineDash([]); }
        placaEfetivo(X, Yb + 4, e, sel); bolsos.push({ id: e.id, x: X, y: Y, l: Math.max(16, R * z), a: Math.max(34, esc * z * 1.5), b: Yb - Y });
      }
      // marchas ordenadas para este turno e a rota que o mouse aponta: linha dourada até o destino, com os turnos
      for (const r of jogo.rotasPrevistas?.() ?? []) {
        const de = pos.get(r.exercito); if (!de || !r.rota.length) continue; const pts = [de, ...r.rota.map(lugar)].map(q => jogo.camera.tela(...q));
        g.lineCap = 'round'; for (const [cor, lw] of [['rgba(36,19,15,.75)', r.previa ? 6 : 5], [r.previa ? '#ffe08a' : '#ffd45e', r.previa ? 3 : 2.5]]) { g.strokeStyle = cor; g.lineWidth = lw; g.setLineDash(r.previa ? [] : [8, 6]); g.lineDashOffset = -t / 45; g.beginPath(); g.moveTo(...pts[0]); for (const q of pts.slice(1)) g.lineTo(...q); g.stroke(); }
        g.setLineDash([]); const [X, Y] = pts.at(-1); g.fillStyle = '#ffd45e'; g.strokeStyle = '#24130f'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, 6, 0, 7); g.fill(); g.stroke();
        const txt = r.turnos === 1 ? '1 turno' : `${r.turnos} turnos`; g.font = '600 12px system-ui, sans-serif'; const w = g.measureText(txt).width + 10; g.fillStyle = '#24130f'; g.fillRect(X + 9, Y - 9, w, 18); g.fillStyle = '#ffe7a8'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(txt, X + 14, Y); g.textAlign = 'start'; g.textBaseline = 'alphabetic';
      }
    }
  };
}
