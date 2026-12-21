// Ateliê: desenha o busto somando muitas luzes (sol rasante + céu inteiro, cada uma com a sua sombra) e termina o quadro como tinta a óleo.
import { FUNDO, fundoNome } from './praca.js';
import { RUIDO, VS_MALHA, VS_FIO, FS_NADA, FS_FIO, FS, VS_TELA, FS_COPIA, FS_JUNTA, FS_TENSOR, FS_BORRA, FS_KUWA, FS_TINTA } from './materiais.js';

const nor = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vista = (o, a, u = [0, 1, 0]) => { const f = nor([o[0] - a[0], o[1] - a[1], o[2] - a[2]]), r = nor(cr(u, f)), s = cr(f, r); return [r[0], s[0], f[0], 0, r[1], s[1], f[1], 0, r[2], s[2], f[2], 0, -dt(r, o), -dt(s, o), -dt(f, o), 1]; };
const vezes = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; } return r; };
const orto = (r, n, f) => [1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1];
export const hexLin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const ceuDe = d => { const y = d[1], s = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, m = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t); let k = m([.86, .60, .26], [.24, .40, .37], s(y / .5)); k = m(k, [.10, .19, .20], s((y - .3) / .7)); return m(m([.40, .29, .15], [.17, .12, .07], s(-y / .8)), k, s((y + .04) / .09)); };

export class Atelier {
  constructor(tela) {
    const gl = this.gl = tela.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('sem WebGL2'); if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('sem textura de ponto flutuante');
    this.tela = tela; this.progs = {}; this.alvos = {}; this.tx = {}; this.vazio = gl.createVertexArray();
    const R = new Uint8Array(256 * 256); let s = 7; for (let i = 0; i < R.length; i++) { s = s * 16807 % 2147483647; R[i] = s & 255; } this.ruido = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.ruido); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, R); this.par(gl.LINEAR, gl.REPEAT);
    this.sl = this.sombra(2048); this.sd = this.sombra(1024);
  }
  par(filtro, borda) { const gl = this.gl; for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, filtro], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, borda], [gl.TEXTURE_WRAP_T, borda]]) gl.texParameteri(gl.TEXTURE_2D, a, b); }
  criar(vs, fs) { const gl = this.gl, p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p); return { p, sh }; }
  // compila tudo de uma vez, em paralelo, e só pergunta quando acabou: perguntar antes trava o mapa
  async preparar(lista) {
    const gl = this.gl, ex = gl.getExtension('KHR_parallel_shader_compile'), l = lista.filter(([n]) => !this.progs[n] && !this.vindo?.[n]); if (!l.length) return; this.vindo = Object.fromEntries(l.map(([n, v, f]) => [n, this.criar(v, f)])); gl.flush();
    if (ex) for (const [n] of l) while (!gl.getProgramParameter(this.vindo[n].p, ex.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 12));
    for (const [n, v, f] of l) { this.prog(n, v, f); await new Promise(r => setTimeout(r)); } this.vindo = null;
  }
  prog(n, vs, fs) {
    if (this.progs[n]) return this.progs[n]; const gl = this.gl, { p, sh } = this.vindo?.[n] ?? this.criar(vs, fs); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${n}: ${sh.map(h => gl.getShaderInfoLog(h) ?? '').join('')}${gl.getProgramInfoLog(p)}`);
    p.u = {}; const q = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < q; i++) { const a = gl.getActiveUniform(p, i); p.u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type]; } return this.progs[n] = p;
  }
  usa(p, U) {
    const gl = this.gl; gl.useProgram(p); let un = 0;
    for (const n in p.u) { const [l, t] = p.u[n], v = U[n]; if (v === undefined || v === null) continue;
      if (t === gl.SAMPLER_2D || t === gl.SAMPLER_2D_SHADOW) { gl.activeTexture(gl.TEXTURE0 + un); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, un++); }
      else if (t === gl.FLOAT) gl.uniform1fv(l, typeof v === 'number' ? [v] : v); else if (t === gl.INT) gl.uniform1i(l, v); else if (t === gl.INT_VEC3) gl.uniform3iv(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v); }
  }
  sombra(n) { const gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); this.par(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); return { t, f, n }; }
  alvo(n, w, h, fmt = 'RGBA16F', prof = false) {
    const a = this.alvos[n], gl = this.gl; if (a && a.w === w && a.h === h) return a; if (a) { gl.deleteTexture(a.t); gl.deleteFramebuffer(a.f); if (a.p) gl.deleteRenderbuffer(a.p); if (n === 'fundo') this.fundoDe = null; }
    const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl[fmt], w, h); this.par(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    let p; if (prof) { p = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, p); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, p); } return this.alvos[n] = { t, f, w, h, p };
  }
  tela2(al, p, U) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, al ? al.f : null); gl.viewport(0, 0, al ? al.w : this.tela.width, al ? al.h : this.tela.height); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vazio); this.usa(p, U); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  textura(url) { return this.tx[url] ??= (async () => { const gl = this.gl, im = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); this.par(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4); im.close(); return t; })(); }
  // envia uma malha: {P, N, UV, B, M, M2, idx}
  malha(m) {
    const gl = this.gl, v = gl.createVertexArray(), bs = []; gl.bindVertexArray(v);
    const at = (i, d, n) => { if (!d) { gl.disableVertexAttribArray(i); gl.vertexAttrib4f(i, 0, 0, 0, 0); return; } const b = gl.createBuffer(), u8 = d instanceof Uint8Array; bs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, u8 ? gl.UNSIGNED_BYTE : gl.FLOAT, u8, 0, 0); };
    at(0, m.P, 3); at(1, m.N, 3); at(2, m.UV, 2); at(3, m.B, 3); at(4, m.M, 4); at(5, m.M2, 1); const b = gl.createBuffer(); bs.push(b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { v, n: m.idx.length, fim: () => { gl.deleteVertexArray(v); bs.forEach(b => gl.deleteBuffer(b)); } };
  }
  fios(F) {
    const gl = this.gl, v = gl.createVertexArray(), p = gl.createBuffer(), a = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, p);
    const P = new Float32Array((F.n + 3) * 4); P.set(F.p.subarray(0, F.n * 4), 4); P[3] = P[(F.n + 1) * 4 + 3] = P[(F.n + 2) * 4 + 3] = -1; gl.bufferData(gl.ARRAY_BUFFER, P, gl.STATIC_DRAW); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 16, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, a); const A = new Uint8Array((F.n + 3) * 4); A.set(F.a.subarray(0, F.n * 4), 4); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STATIC_DRAW); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 4, gl.UNSIGNED_BYTE, true, 4, (i + 1) * 4); gl.vertexAttribDivisor(4 + i, 1); } gl.bindVertexArray(null);
    return { v, n: Math.max(0, F.n - 1), fio: true, fim: () => { gl.deleteVertexArray(v); gl.deleteBuffer(p); gl.deleteBuffer(a); } };
  }

  // c: {pecas: [{g, tipo, U, semSombra}], giro, tronco, camera: {alvo, dist, meia}, fundo: {cena, sem, cor, cor2, q}, luz, sol, ceu, abertura, exposicao, largura, altura, amostras, rosto}
  // espera a placa de vídeo terminar o que já recebeu: entre uma fatia e outra, o mapa anda
  async respira() { const gl = this.gl, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 400; i++) { await new Promise(r => setTimeout(r, 2)); const e = gl.clientWaitSync(s, 0, 0); if (e === gl.ALREADY_SIGNALED || e === gl.CONDITION_SATISFIED || e === gl.WAIT_FAILED) break; } gl.deleteSync(s); }
  async pintar(c) {
    const ad = c.fundo.ad ?? [0, 3, 0], nf = fundoNome(c.fundo.cena, ad), tt = (n, f) => [n, VS_TELA, f]; await this.preparar([['malha0', VS_MALHA, FS_NADA], ['fio0', VS_FIO, FS_NADA], ['fio', VS_FIO, FS_FIO], ...['pele', 'olho', 'cilio', 'peca'].map(t => [t, VS_MALHA, FS[t]]), tt('copia', FS_COPIA), tt(nf, FUNDO(c.fundo.cena, RUIDO, ad)), tt('borra', FS_BORRA), tt('junta', FS_JUNTA), tt('tensor', FS_TENSOR), tt('kuwa', FS_KUWA), tt('tinta', FS_TINTA)]);
    const gl = this.gl, W = c.largura, H = c.altura, N = c.amostras, cen = this.alvo('cena', W, H, 'RGBA16F', true), ac = this.alvo('soma', W, H), fu = this.alvo('fundo', W, H); if (this.tela.width !== W || this.tela.height !== H) { this.tela.width = W; this.tela.height = H; }
    const Pm = this.prog('malha0', VS_MALHA, FS_NADA), Pf = this.prog('fio0', VS_FIO, FS_NADA), pose = { uGiro: c.giro, uTronco: c.tronco };
    const al = c.camera.alvo, dist = c.camera.dist, fh = c.camera.meia, olho = [al[0], al[1] + dist * .02, al[2] + dist], V = vista(olho, al), ct = dist / fh, nr = dist - 8, fr = dist + 8;
    const rol = g => { gl.bindVertexArray(g.v); g.fio ? gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.n) : gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); };
    const centro = [0, 6.1, .2], luzM = d => vezes(orto(3.6, .5, 13), vista(centro.map((x, i) => x + d[i] * 7), centro, Math.abs(d[1]) > .95 ? [0, 0, 1] : [0, 1, 0]));
    const fazSombra = (s, M, d) => { gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.viewport(0, 0, s.n, s.n); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2); for (const p of c.pecas) { if (p.semSombra) continue; this.usa(p.g.fio ? Pf : Pm, { uVP: M, uVis: d, uMin: 7.2 / s.n, ...pose }); rol(p.g); } gl.disable(gl.POLYGON_OFFSET_FILL); };
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, ac.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const L0 = nor(c.luz), t0 = nor(cr(L0, [0, 1, 0])), b0 = cr(L0, t0);
    for (let i = 0; i < N; i++) {
      const a = i * 2.39996, r = Math.sqrt((i + .5) / N) * c.abertura, L = nor([0, 1, 2].map(k => L0[k] + (t0[k] * Math.cos(a) + b0[k] * Math.sin(a)) * r)), y = 1 - 2 * ((i * .61803 + .37) % 1), q = Math.sqrt(1 - y * y), fi = (i + .5) / N * 6.28318, D = [Math.cos(fi) * q, y, Math.sin(fi) * q];
      // o lado oposto ao sol recebe menos céu: é o que dá o claro-escuro forte
      const lado = .55 + .45 * Math.min(1, Math.max(0, .6 + .8 * D[0] * Math.sign(L0[0]))), cor = ceuDe(D).map(x => x * 4 * c.ceu * lado), LM = luzM(L), DM = luzM(D); fazSombra(this.sl, LM, L); fazSombra(this.sd, DM, D);
      const jx = ((i * .7549 + .5) % 1 - .5) * 2 / W, jy = ((i * .5698 + .5) % 1 - .5) * 2 / H, VP = vezes([ct * H / W, 0, 0, 0, 0, ct, 0, 0, -jx, -jy, -(fr + nr) / (fr - nr), -1, 0, 0, -2 * fr * nr / (fr - nr), 0], V);
      const G = { uVP: VP, uLM: LM, uDM: DM, uSL: this.sl.t, uSD: this.sd.t, uL: L, uLc: c.sol, uD: D, uDc: cor, uOlho: olho, uVis: [0, 0, 1], uMin: 1.05 * 2 * fh / H, uSem: i, ...pose };
      gl.bindFramebuffer(gl.FRAMEBUFFER, cen.f); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const p of c.pecas) { this.usa(p.g.fio ? this.prog('fio', VS_FIO, FS_FIO) : this.prog(p.tipo, VS_MALHA, FS[p.tipo]), { ...G, ...p.U }); rol(p.g); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.tela2(ac, this.prog('copia', VS_TELA, FS_COPIA), { A: cen.t, q: [1 / N, 0, 0, 0] }); gl.disable(gl.BLEND); if (i % 4 === 3) await this.respira();
    }
    // a praça só é calculada quando muda
    const ch = [c.fundo.cena, ...(c.fundo.ad ?? []), c.fundo.sem, W, H, ...c.fundo.q, ...c.fundo.cor].join(); if (this.fundoDe !== ch) { this.tela2(fu, this.prog(nf, VS_TELA), { uRes: [W, H], uSem: c.fundo.sem, uCor: c.fundo.cor, uCor2: c.fundo.cor2, uQ: c.fundo.q, uSol: L0, uPassos: 4 }); this.fundoDe = ch; }
    const e = H / 1000, px = [1 / W, 1 / H], T = (n, f) => this.alvo(n, W, H, f), P = (n, f) => this.prog(n, VS_TELA, f), ro = c.rosto, A = T('junto', 'RGBA8'), te = T('te'), tf = T('tf'), bl = P('borra', FS_BORRA);
    this.tela2(A, P('junta', FS_JUNTA), { A: ac.t, B: fu.t, px, q: [c.exposicao, 0, 0, 0] }); if (c.semTinta) return this.tela2(null, P('copia', FS_COPIA), { A: A.t, q: [1, 0, 0, 0] });
    this.tela2(te, P('tensor', FS_TENSOR), { A: A.t, px }); this.tela2(tf, bl, { A: te.t, px, q: [1, 0, 2.6 * e + .6, 0] }); this.tela2(te, bl, { A: tf.t, px, q: [0, 1, 2.6 * e + .6, 0] });
    const ku = T('ku', 'RGBA8'); this.tela2(ku, P('kuwa', FS_KUWA), { A: A.t, B: te.t, px, q: [1.5 * e + .5, 7 * e + .5, 8, .04], q2: ro });
    this.tela2(null, P('tinta', FS_TINTA), { A: ku.t, B: te.t, C: this.ruido, px, q: [.06, .62, 1, Math.max(.6, e)], q2: ro });
  }
}
