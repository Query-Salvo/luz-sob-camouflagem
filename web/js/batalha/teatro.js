// O que se vê acontecer: guarda a situação de cada unidade na tela, encena os acontecimentos que as regras devolvem e desenha placas e números por cima do campo.
import { TROPAS, ARMAS, montado, art, ligeira } from '../../motor/batalha/tropas.mjs';
import { DX, DY } from '../../motor/batalha/campo.mjs';
import { visiveis } from '../../motor/batalha/combate.mjs';
import { forma, MALHAS } from './cenario.js';

export const RUMO = d => d * Math.PI / 4;
const limpoGiro = a => Math.atan2(Math.sin(a), Math.cos(a)), reduz = matchMedia('(prefers-reduced-motion: reduce)').matches, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// símbolo de cada tipo na placa, como nos mapas militares: P piques, T tiro, A arco e besta, E espada e haste, C cavalaria, L ligeira, ● artilharia
const SIMBOLO = tipo => { const T = TROPAS[tipo], u = { tipo }, a = ARMAS[T.arma]; return art(u) ? '●' : montado(u) ? ligeira(u) ? 'L' : 'C' : T.pontos.includes('pique') ? 'P' : a && a.fogo ? 'T' : a ? 'A' : ligeira(u) ? 'L' : 'E'; };

export function criarTeatro({ tela, sobre, cena, aviso, diario }) {
  const c2 = sobre.getContext('2d'); let E, eu = 0, cores = ['#8f1420', '#3f6fb0'], nevoa = true, veloz = 1, V = new Map(), fumaca = [], textos = [], tiros = [], anims = new Set(), dpr = 1, sujo = true, ultimo = 0, rolando = 0, escolhida = null, sobreU = null, tempo = 0, pausa = false, avistadas = new Set();
  const cam = cena.cam, alvoCam = { x: 0, y: 0, esc: 60, gira: cam.gira };

  // ---------- estado na tela
  const novo = u => ({ id: u.id, lado: u.lado, tipo: u.tipo, x: u.x, y: u.y, ang: RUMO(u.dir), homens: u.homens, max: u.max, coesao: u.coesao, luta: new Set(u.combate), anda: 0, some: u.fora ? 1 : 0, atrelada: u.atrelada, dx: 0, dy: 0, veu: 0, chave: '' });
  function carregar(estado, lado, pinta, comNevoa) { E = estado; eu = lado; cores = pinta; nevoa = comNevoa; V = new Map(E.unidades.map(u => [u.id, novo(u)])); nCaidos = 0; caiuNovo = true; fumaca = []; textos = []; tiros = []; anims.clear(); ver(); sujo = true; }
  function sincronizar() { for (const u of E.unidades) { const v = V.get(u.id), m = novo(u); m.veu = v?.veu ?? 0; m.dx = v?.dx ?? 0; m.dy = v?.dy ?? 0; V.set(u.id, m); } ver(); sujo = true; }
  function ver() { avistadas = nevoa && !E.fim ? visiveis(E, eu) : new Set(E.unidades.map(u => u.id)); }
  const aVista = v => v.lado === eu || !nevoa || avistadas.has(v.id) || E.fim;

  // ---------- tempo: cada animação é uma função de 0 a 1
  const animar = (seg, f) => new Promise(ok => { if (reduz || seg <= 0) { f(1); sujo = true; return ok(); } anims.add({ t: 0, seg: seg / veloz, f, ok }); }), espera = seg => animar(seg, () => {});
  const flutua = (v, txt, cor, grande) => textos.push({ x: v.x + v.dx, y: v.y + v.dy, txt, cor, t: 0, grande, sobe: textos.filter(q => q.id === v.id && q.t < .5).length * .16, id: v.id });
  let caidos = new Float32Array(8 * 4096), nCaidos = 0, caiuNovo = false;
  function cairam(v, n) {
    v.homens = Math.max(0, v.homens - n); if (art(v) || !n) return; const f = forma(v.tipo), a = v.ang, c = Math.cos(a), s = Math.sin(a), cor = rgb(cores[v.lado]), larg = f.col * f.sy / 2, fundo = Math.ceil(v.max / f.col) * f.sx / 2; n = Math.min(n, 400);
    if ((nCaidos + n) * 8 > caidos.length) { if (caidos.length < 8 * 60000) { const d = new Float32Array(caidos.length * 2); d.set(caidos); caidos = d; } else nCaidos = 0; }
    for (let i = 0; i < n; i++) { const fx = (Math.random() * 2 - 1) * fundo, fy = (Math.random() * 2 - 1) * larg, o = nCaidos++ * 8; caidos.set([v.x + v.dx + fx * c - fy * s, v.y + v.dy + fx * s + fy * c, Math.random() * 6.3, 1.5, ...cor, 0], o); } caiuNovo = true;
  }
  function fumar(v, forte) { const n = forte ? 9 : Math.min(14, Math.ceil(v.homens / 40)), a = v.ang, fr = forma(v.tipo), larg = Math.min(.9, fr.col * fr.sy), fundo = Math.ceil(v.homens / fr.col) * fr.sx / 2; for (let i = 0; i < n; i++) { const l = forte ? (Math.random() - .5) * .3 : (i / Math.max(1, n - 1) - .5) * larg, f = (forte ? .3 : fundo + .03) + Math.random() * .08, x = v.x + v.dx + Math.cos(a) * f - Math.sin(a) * l, y = v.y + v.dy + Math.sin(a) * f + Math.cos(a) * l; fumaca.push({ x, y, z: cena.altura(x, y) + .02, r: forte ? .12 : .06, vx: Math.cos(a) * (forte ? .5 : .22), vy: Math.sin(a) * (forte ? .5 : .22), t: -Math.random() * .18, vida: 2.2 + Math.random() * 1.6 }); } }
  const nome = id => { const u = E.unidades.find(u => u.id === id); return { u, n: NOME[u.tipo] ?? u.tipo }; };
  let NOME = {};

  // ---------- acontecimentos. Devolve quando acabou de encenar
  async function encenar(evs) {
    const porVir = [], vira = (v, dir) => { const a = v.ang, d = limpoGiro(RUMO(dir) - a); return animar(Math.abs(d) * .16, k => { v.ang = a + d * k; }); };
    for (const e of evs) {
      const v = V.get(e.id ?? e.de ?? e.a), w = V.get(e.em ?? e.b), visto = v && aVista(v) || w && aVista(w); diario?.(e, visto); if (!visto && !['vez', 'fim', 'sai', 'volta', 'cava'].includes(e.t)) { aplicar(e, v, w); continue; } sujo = true;
      if (e.t === 'move') {
        await Promise.all(porVir.splice(0)); v.luta.size || (v.dx = v.dy = 0); const passo = e.foge ? .13 : e.carga ? .12 : e.re ? .26 : montado(v) ? .14 : .2; let mostrou = false;
        for (const [x, y, d] of e.cam) { const x0 = v.x, y0 = v.y, a0 = v.ang, da = limpoGiro(RUMO(d) - a0), dist = Math.hypot(x - x0, y - y0); if (!mostrou && e.cam.length) { mostrou = true; if (v.lado !== eu) seguir(x, y); } await animar(passo * dist, k => { v.anda = 1; v.x = x0 + (x - x0) * k; v.y = y0 + (y - y0) * k; v.ang = a0 + da * Math.min(1, k * 2.2); }); } v.anda = 0;
      } else if (e.t === 'vira') porVir.push(vira(v, e.dir));
      else if (e.t === 'tiro') { const A = ARMAS[e.arma], d = Math.hypot(w.x - v.x, w.y - v.y); if (v.lado !== eu) seguir(v.x, v.y); if (A.fogo) fumar(v, !!A.forca); tiros.push({ a: [v.x, v.y], b: [w.x, w.y], ang: v.ang, t: 0, seg: A.fogo ? .12 + d * .02 : .35 + d * .06, n: A.forca ? 1 : A.fogo ? 0 : 12, forca: !!A.forca }); porVir.push(espera(A.fogo ? .16 + d * .02 : .38 + d * .06).then(() => { if (e.n) flutua(w, `−${e.n}`, '#fff1d6'); cairam(w, e.n); if (A.forca) w.treme = 1; })); await espera(A.forca ? .5 : .3); }
      else if (e.t === 'encosta') { v.luta.add(w.id); w.luta.add(v.id); if (e.flanco) flutua(w, e.flanco === 2 ? 'Pela retaguarda!' : 'Pelo flanco!', '#ffd27a', true); await espera(.22); }
      else if (e.t === 'choque' || e.t === 'corpo') { v.treme = w.treme = 1; flutua(v, `−${e.na}`, '#fff1d6'); flutua(w, `−${e.nb}`, '#fff1d6'); cairam(v, e.na); cairam(w, e.nb); await espera(e.t === 'choque' ? .55 : .34); }
      else { const p = aplicar(e, v, w); if (e.t === 'coesao') { flutua(v, e.melhora ? ['Recompôs-se', 'Reagrupou', 'Parou de fugir'][e.para] : ['', 'Abalada', 'Fragmentada', 'Debandou!'][e.para], e.melhora ? '#c9e8b4' : '#ffb59b', e.para === 3); await espera(.3); } else if (e.t === 'golpe') { flutua(w, `−${e.n}`, '#fff1d6'); await espera(.25); } else if (e.t === 'sai') await animar(.35, k => { v.some = k; }); else if (e.t === 'interrompe') { flutua(v, 'Parou sob fogo', '#ffd27a'); await espera(.3); } else if (e.t === 'desengaja') flutua(v, 'Desengajou', '#ffe9b8'); else if (e.t === 'vez') { await Promise.all(porVir.splice(0)); aviso?.(e); } await p; }
    }
    await Promise.all(porVir); ver(); sujo = true;
  }
  // efeito sem encenação, para o que acontece fora da vista
  function aplicar(e, v, w) {
    if (e.t === 'move') { const c = e.cam.at(-1); if (c) { v.x = c[0]; v.y = c[1]; v.ang = RUMO(c[2]); } } else if (e.t === 'vira') v.ang = RUMO(e.dir); else if (e.t === 'tiro' || e.t === 'golpe') { if (e.t === 'golpe' && v) cairam(w, e.n); else w.homens -= e.n; } else if (e.t === 'encosta') { v.luta.add(w.id); w.luta.add(v.id); } else if (e.t === 'choque' || e.t === 'corpo') { v.homens -= e.na; w.homens -= e.nb; }
    else if (e.t === 'coesao') v.coesao = e.para; else if (e.t === 'solta') { for (const id of v.luta) V.get(id).luta.delete(v.id); v.luta.clear(); } else if (e.t === 'atrela') v.atrelada = e.sim; else if (e.t === 'cava') cena.trincheiras(); else if (e.t === 'volta') Object.assign(v, { x: e.x, y: e.y, ang: RUMO(e.dir), some: 0 });
    else if (e.t === 'sai') { for (const id of v.luta) V.get(id).luta.delete(v.id); v.luta.clear(); if (!aVista(v)) v.some = 1; }
  }

  // ---------- câmera
  function seguir(x, y) { const [a, b] = cena.tela(x, y); if (a < 90 || b < 90 || a > cam.L - 90 || b > cam.A - 150) ir(x, y); }
  function ir(x, y) { alvoCam.x = x; alvoCam.y = y; prende(); }
  function prende() { if (!E) return; alvoCam.x = Math.max(0, Math.min(E.L - 1, alvoCam.x)); alvoCam.y = Math.max(0, Math.min(E.A - 1, alvoCam.y)); alvoCam.esc = Math.max(Math.min(6, cam.L / E.L * .9), Math.min(1800, alvoCam.esc)); sujo = true; }
  function zoom(f, sx, sy) { const a = cena.mundo(sx, sy), e0 = alvoCam.esc; alvoCam.esc *= f; prende(); const k = 1 - e0 / alvoCam.esc; alvoCam.x += (a[0] - alvoCam.x) * k; alvoCam.y += (a[1] - alvoCam.y) * k; prende(); }
  const girar = q => { alvoCam.gira += q * Math.PI / 2; sujo = true; };
  function arrastar(dx, dy) { const s = Math.sin(cam.sobe), a = Math.cos(cam.gira), b = Math.sin(cam.gira); const X = -dx / cam.esc, Y = -dy / cam.esc / s; alvoCam.x += b * X + a * Y; alvoCam.y += -a * X + b * Y; prende(); cam.x = alvoCam.x; cam.y = alvoCam.y; }
  function abrirEm(x, y, esc) { Object.assign(alvoCam, { x, y, esc }); prende(); Object.assign(cam, { x: alvoCam.x, y: alvoCam.y, esc: alvoCam.esc }); }

  // ---------- desenho
  const grupos = [];
  function povoar(dt) {
    grupos.length = 0; let mexe = false;
    for (const v of V.values()) {
      const vis = v.some < 1 && aVista(v), alvo = vis ? 1 : 0; if (v.veu !== alvo) { v.veu += Math.sign(alvo - v.veu) * Math.min(Math.abs(alvo - v.veu), dt * 5); mexe = true; } if (v.veu <= .01) continue;
      let ax = 0, ay = 0; if (v.luta.size) { for (const id of v.luta) { const w = V.get(id), d = Math.hypot(w.x - v.x, w.y - v.y) || 1, f = Math.max(0, d - .62) / 2; ax += (w.x - v.x) / d * f; ay += (w.y - v.y) / d * f; } ax /= v.luta.size; ay /= v.luta.size; } if (Math.abs(ax - v.dx) + Math.abs(ay - v.dy) > .003) { v.dx += (ax - v.dx) * Math.min(1, dt * 9); v.dy += (ay - v.dy) * Math.min(1, dt * 9); mexe = true; }
      if (v.treme > 0) { v.treme = Math.max(0, v.treme - dt * 2.4); mexe = true; } const f = v.forma ??= forma(v.tipo), a = v.ang + (v.atrelada ? Math.PI : 0), cor = rgb(cores[v.lado]), alfa = v.veu * (1 - v.some), luta = v.luta.size > 0;
      const jit = f.jit + [0, .002, .006, .012][v.coesao] + (v.treme > 0 ? .004 * v.treme : 0) + (luta ? .002 : 0), base = { x: v.x + v.dx, y: v.y + v.dy, ang: a, cor, alfa, anda: v.anda, foge: v.coesao === 3, sem: v.id * 7.31, jit, giro: [.15, .3, .7, 1.2][v.coesao] };
      grupos.push({ ...base, n: Math.max(1, Math.round(v.homens)), f });
      if (f.canhoes) grupos.push({ ...base, n: f.canhoes, f: { col: f.canhoes, sx: .05, sy: .5 / f.canhoes, jit: .002, desloc: .05, fig: f.canhao, forma: 2, rx: .018 * (MALHAS[f.canhao] ? { falconete: .8, colubrina: 1.15, bombarda: 1.6 }[f.canhao] : 1), ry: .0065 }, jit: .002, giro: .04, foge: false });
    }
    if (caiuNovo) { caiuNovo = false; cena.caidos(caidos, nCaidos); } return mexe;
  }
  const bandeira = (x, y, l, a) => { c2.beginPath(); c2.moveTo(x, y); c2.lineTo(x + l, y); c2.lineTo(x + l, y + a); c2.lineTo(x + l / 2, y + a + 4); c2.lineTo(x, y + a); c2.closePath(); };
  function placas() {
    const L = cam.L, A = cam.A; c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, L, A); c2.textAlign = 'center'; c2.textBaseline = 'middle'; const k = Math.max(.78, Math.min(1.15, cam.esc / 62)), l = 44 * k, a = 15 * k, longe = cam.esc < 9; api.placas = [];
    for (const t of tiros) { const p = t.t / t.seg; if (!t.n) continue; const s = Math.sin(t.ang), c = Math.cos(t.ang); c2.strokeStyle = t.forca ? '#1c1411' : 'rgba(40,24,14,.85)'; c2.fillStyle = '#1c1411'; for (let i = 0; i < t.n; i++) { const o = t.forca ? 0 : (i / (t.n - 1) - .5) * .8, q = k2 => { const x = t.a[0] + (t.b[0] - t.a[0]) * k2 - s * o, y = t.a[1] + (t.b[1] - t.a[1]) * k2 + c * o; return cena.tela(x, y, cena.altura(x, y) + .02 + Math.sin(k2 * Math.PI) * (t.forca ? .08 : .35)); }, u = Math.min(1, Math.max(0, p - (i % 4) * .03)), P = q(u); if (t.forca) { c2.beginPath(); c2.arc(...P, Math.max(2, cam.esc * .035), 0, 7); c2.fill(); } else { const O = q(Math.max(0, u - .05)); c2.lineWidth = 1.2; c2.beginPath(); c2.moveTo(...O); c2.lineTo(...P); c2.stroke(); } } }
    const ordem = [...V.values()].filter(v => v.some < 1 && v.veu > .5).map(v => ({ v, p: (q => [q[0], q[1] - 10 - Math.min(40, cam.esc * .05)])(cena.tela(v.x + v.dx, v.y + v.dy, cena.altura(v.x, v.y) + .03)) })).sort((a, b) => a.p[1] - b.p[1]);
    if (longe) {                                                 // de muito longe: um losango por unidade e o nome de cada exército
      const meio = [[0, 0, 0], [0, 0, 0]]; for (const { v, p } of ordem) { const m = meio[v.lado]; m[0] += p[0]; m[1] += p[1]; m[2]++; c2.fillStyle = v.coesao === 3 ? '#f3ecd9' : cores[v.lado]; c2.strokeStyle = v.id === escolhida ? '#ffd76a' : 'rgba(25,12,8,.85)'; c2.lineWidth = v.id === escolhida ? 2.5 : 1; c2.beginPath(); c2.moveTo(p[0], p[1] - 5); c2.lineTo(p[0] + 4, p[1]); c2.lineTo(p[0], p[1] + 5); c2.lineTo(p[0] - 4, p[1]); c2.closePath(); c2.fill(); c2.stroke(); api.placas.push([v.id, p[0] - 5, p[1] - 6, 10, 12]); }
      c2.font = '600 12px system-ui, sans-serif'; meio.forEach((m, i) => { if (!m[2] || !nomes?.[i]) return; const x = m[0] / m[2], y = m[1] / m[2] - 22; c2.lineWidth = 3.5; c2.strokeStyle = 'rgba(32,12,8,.85)'; c2.strokeText(nomes[i], x, y); c2.fillStyle = '#fff6e2'; c2.fillText(nomes[i], x, y); });
    }
    for (const { v, p } of longe ? [] : ordem) {
      if (p[0] < -40 || p[1] < -40 || p[0] > L + 40 || p[1] > A + 40) continue; const x = Math.round(p[0] - l / 2), y = Math.round(p[1] - a - 8), u = E.unidades.find(u => u.id === v.id), gasto = v.lado === eu && E.vez === eu && !u.combate.length && u.pa < 4 && !fase.posicionar, e = v.id === escolhida, h = v.id === sobreU; c2.globalAlpha = v.lado === eu && gasto ? .72 : 1;
      c2.lineWidth = e ? 3 : h ? 2 : 1; c2.strokeStyle = e ? '#ffd76a' : h ? '#fff3cf' : 'rgba(25,12,8,.85)'; bandeira(x, y, l, a); if (e || h) { c2.stroke(); } c2.fillStyle = v.coesao === 3 ? '#f3ecd9' : cores[v.lado]; c2.fill(); c2.lineWidth = 1; c2.strokeStyle = 'rgba(25,12,8,.85)'; if (!e) c2.stroke();
      const f = Math.max(0, v.homens / v.max); c2.fillStyle = 'rgba(20,10,6,.55)'; c2.fillRect(x + 2, y + a - 3, l - 4, 2.5); c2.fillStyle = f > .75 ? '#e8dfae' : f > .55 ? '#e7b24c' : '#e2684a'; c2.fillRect(x + 2, y + a - 3, (l - 4) * f, 2.5); c2.font = `600 ${Math.round(10.5 * k)}px system-ui, sans-serif`; c2.fillStyle = v.coesao === 3 ? '#8f1420' : claro(cores[v.lado]) ? '#24130f' : '#fff6e2'; c2.textAlign = 'left'; c2.font = `700 ${Math.round(10 * k)}px system-ui, sans-serif`; c2.fillText(SIMBOLO(v.tipo), x + 4, y + a / 2 - .5); c2.textAlign = 'right'; c2.font = `600 ${Math.round(10.5 * k)}px system-ui, sans-serif`; c2.fillText(v.coesao === 3 ? 'foge' : Math.max(0, Math.round(v.homens)), x + l - 4, y + a / 2 - .5); c2.textAlign = 'center';
      if (v.coesao === 1 || v.coesao === 2) { c2.fillStyle = v.coesao === 1 ? '#f0b63e' : '#d8402b'; c2.beginPath(); c2.arc(x + l, y, 6.5 * k, 0, 7); c2.fill(); c2.stroke(); c2.fillStyle = v.coesao === 1 ? '#24130f' : '#fff'; c2.font = `700 ${Math.round(9 * k)}px system-ui, sans-serif`; c2.fillText(v.coesao === 1 ? 'A' : 'F', x + l, y + .5); }
      if (v.luta.size) { c2.strokeStyle = '#fff3cf'; c2.lineWidth = 1.8; const X = x - 1, Y = y + 1, r = 4.5 * k; c2.beginPath(); c2.moveTo(X - r, Y - r); c2.lineTo(X + r, Y + r); c2.moveTo(X + r, Y - r); c2.lineTo(X - r, Y + r); c2.stroke(); } c2.globalAlpha = 1; api.placas.push([v.id, x, y, l, a + 4]);
    }
    if (caminho?.length > 1) { c2.beginPath(); caminho.forEach(([x, y], i) => { const p = cena.tela(x, y); i ? c2.lineTo(...p) : c2.moveTo(...p); }); c2.lineJoin = 'round'; c2.setLineDash([7, 5]); c2.lineWidth = 3.5; c2.strokeStyle = 'rgba(30,14,8,.6)'; c2.stroke(); c2.lineWidth = 2; c2.strokeStyle = caminho.cor ?? '#ffe9b0'; c2.stroke(); c2.setLineDash([]); }
    for (const t of textos) { const p = cena.tela(t.x, t.y, cena.altura(t.x, t.y) + .03); p[1] -= 44 + t.t * 22 + t.sobe * 110; c2.globalAlpha = Math.min(1, (1.5 - t.t) * 2); c2.font = `700 ${t.grande ? 16 : 14}px system-ui, sans-serif`; c2.lineWidth = 3.5; c2.lineJoin = 'round'; c2.strokeStyle = 'rgba(32,12,8,.9)'; c2.strokeText(t.txt, ...p); c2.fillStyle = t.cor; c2.fillText(t.txt, ...p); c2.globalAlpha = 1; }
  }
  const claro = h => { const n = parseInt(h.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 150; };
  let caminho = null, nomes = null; const fase = { posicionar: false };

  let d3 = 1, d3max = 1.5, lentos = 0;                          // a cena perde nitidez se a placa de vídeo não der conta; as placas e números não
  function medir() { dpr = Math.min(devicePixelRatio || 1, 1.5); const L = innerWidth, A = innerHeight; d3 = Math.min(dpr, d3max); sobre.width = Math.round(L * dpr); sobre.height = Math.round(A * dpr); tela.width = Math.round(L * d3); tela.height = Math.round(A * d3); cam.L = L; cam.A = A; sujo = true; }
  addEventListener('resize', medir); medir();
  const medidas = { quadros: 0, ms: 0 };
  function quadro(agora) {
    requestAnimationFrame(quadro); if (!E || pausa || document.hidden) { ultimo = agora; return; } const dt = Math.min(.1, (agora - ultimo) / 1000), ativo = anims.size || fumaca.length || textos.length || tiros.length || sujo || rolando > 0; if (!ativo && agora - ultimo < 60) return;      // parado: 16 quadros por segundo, só para as bandeiras
    if (ativo && dt > .034) { if (++lentos > 45 && d3 > .8) { d3max = Math.max(.75, d3 - .25); lentos = 0; medir(); } } else lentos = Math.max(0, lentos - 2); ultimo = agora; tempo += dt; sujo = false; for (const a of anims) { a.t += dt / a.seg; a.f(Math.min(1, a.t)); if (a.t >= 1) { anims.delete(a); a.ok(); } }
    let perto = 0; for (const k of ['x', 'y', 'esc', 'gira']) { const d = alvoCam[k] - cam[k]; cam[k] += d * Math.min(1, dt * 11); perto += Math.abs(d) * (k === 'esc' ? .02 : 1); } rolando = perto > .004 ? 1 : 0; if (!rolando) Object.assign(cam, { x: alvoCam.x, y: alvoCam.y, esc: alvoCam.esc, gira: alvoCam.gira });
    for (const f of fumaca) { f.t += dt * Math.min(2, veloz); if (f.t < 0) continue; const d = Math.exp(-dt * 2.2); f.x += f.vx * dt; f.y += f.vy * dt; f.vx = f.vx * d + .05 * dt; f.vy *= d; f.z += dt * .07; } fumaca = fumaca.filter(f => f.t < f.vida); for (const t of textos) t.t += dt * Math.min(2, veloz); textos = textos.filter(t => t.t < 1.5); for (const t of tiros) t.t += dt * veloz; tiros = tiros.filter(t => t.t < t.seg);
    if (povoar(dt)) sujo = true; const fu = []; for (const f of fumaca) { if (f.t < 0) continue; const k = f.t / f.vida; fu.push(f.x, f.y, f.z, f.r + Math.sqrt(k) * .26, .90, .86, .78, .62 * (1 - k) * Math.min(1, f.t * 9)); }
    const t0 = performance.now(); cena.quadro({ t: tempo, grupos, fumaca: fu, dpr: d3, grade: .34 }); placas(); medidas.quadros++; medidas.ms += performance.now() - t0;
  }
  requestAnimationFrame(quadro);
  const api = {
    cam, carregar, sincronizar, set nomes2(n) { nomes = n; }, encenar, ver, ir, zoom, girar, arrastar, abrirEm, espera, medidas, placas: [], fase, suja: () => { sujo = true; }, nomes: n => { NOME = n; }, aVista: id => aVista(V.get(id)), nomeDe: id => nome(id).n,
    set escolhida(i) { escolhida = i; sujo = true; }, set sobreU(i) { if (i !== sobreU) { sobreU = i; sujo = true; } }, set caminho(c) { if (c !== caminho) { caminho = c; sujo = true; } }, set veloz(v) { veloz = v; }, get veloz() { return veloz; }, set pausa(p) { pausa = p; sujo = true; }, set nevoa(n) { nevoa = n; if (E) ver(); sujo = true; }, get nevoa() { return nevoa; }, get avistadas() { return avistadas; },
    // o que está sob o ponteiro: a placa da unidade ganha da casa
    sob(sx, sy) { for (const [id, x, y, l, a] of [...api.placas].reverse()) if (sx >= x && sx <= x + l && sy >= y && sy <= y + a) { const u = E.unidades.find(u => u.id === id); return { x: u.x, y: u.y, id }; } const [a, b] = cena.mundo(sx, sy).map(Math.round); if (a < 0 || b < 0 || a >= E.L || b >= E.A) return null; const u = E.unidades.find(u => !u.fora && u.x === a && u.y === b && aVista(V.get(u.id))); return { x: a, y: b, id: u?.id }; }
  };
  return api;
}
