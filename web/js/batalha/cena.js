// O campo de batalha em 3D, em perspectiva isométrica (sem ponto de fuga). Tudo abstrato e sem pixel: o chão é desenhado como um mapa
// (cores chapadas, bordas lisas em qualquer aproximação, curvas de nível, símbolos de bosque, pântano e lavoura), e as tropas são peças de tabuleiro,
// uma por soldado. De longe, cada soldado vira um ponto e a unidade vira um bloco; de perto, os pontos viram peças em pé.
// Eixos: x para leste, y para o sul, z para cima; 1 = uma casa (100 m). Não conhece as regras: recebe o que desenhar.
import { SOL } from '../glsl.js';
import { TERRENOS, METROS } from '../../motor/batalha/campo.mjs';
import { MALHAS, PALETA, plantar, obras } from './cenario.js';

export const VERT = 1.2 / METROS;                                         // altura: metros para casas, com 20% de exagero
export const PERTO = 230;                                                 // pixels por casa a partir dos quais os soldados aparecem em pé
const TIPOS = Object.keys(TERRENOS), Q = 4, QM = 6, PEDACO = 20, ARV = 46, CASAS = 30, AFUNDA = { agua: .03, ponte: .03, vau: .014, pantano: .004 };
const CAB = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform mat4 uVP; uniform sampler2D uCanto; uniform vec2 uMapa; ${SOL}
// altura do chão exatamente como a malha desenhada: dois triângulos por casa, pelos cantos
float chao(vec2 p){ vec2 q = clamp(p + .5, vec2(0.), uMapa - .001); ivec2 i = ivec2(floor(q)); vec2 f = q - vec2(i); float a = texelFetch(uCanto, i, 0).r, b = texelFetch(uCanto, i + ivec2(1, 0), 0).r, c = texelFetch(uCanto, i + ivec2(1, 1), 0).r, d = texelFetch(uCanto, i + ivec2(0, 1), 0).r; return f.x >= f.y ? a + (b - a) * f.x + (c - b) * f.y : a + (d - a) * f.y + (c - d) * f.x; }
float hs1(float i, float s){ return fract(sin(i * 12.9898 + s * 78.233) * 43758.5453); }`;
const VCHAO = `${CAB} layout(location=0) in vec3 aV; out vec2 vM; out float vB; void main(){ vM = aV.xy; vB = aV.z; gl_Position = uVP * vec4(aV.xy, aV.z > .5 ? -.8 : chao(aV.xy), 1.); }`;
const FCHAO = `${CAB} in vec2 vM; in float vB; out vec4 saida; uniform sampler2D uLiso, uM1, uM2, uMarca; uniform float uPx, uGrade, uArv, uCasa, uVert;
float hs(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hs2(vec2 p){ return vec2(hs(p), hs(p + 17.31)); }
float borda(float v){ float w = max(fwidth(v) * .7, 1e-4); return smoothstep(.5 - w, .5 + w, v); }
float linha(float v, float l){ float w = max(fwidth(v), 1e-5); return 1. - smoothstep(l * .5, l * .5 + 1., abs(v - .5) / w); }
float alt(vec2 m){ return texture(uLiso, (m + .5) / uMapa).r; }
float some(float f){ return 1. - smoothstep(.25, .6, uPx * f); }
void main(){
  vec2 m = vM; if (vB > .5) { saida = vec4(.27, .20, .14, 1.); return; }
  vec2 uv = (m + .5) / uMapa; vec4 a = texture(uM1, uv), b = texture(uM2, uv);
  float h = alt(m), e = .35; vec3 N = normalize(vec3((alt(m - vec2(e, 0.)) - alt(m + vec2(e, 0.))) * uVert / (2. * e), (alt(m - vec2(0., e)) - alt(m + vec2(0., e))) * uVert / (2. * e), 1.));
  float luz = .62 + .38 * clamp(dot(N, SOL) / SOL.z, 0., 1.4); vec3 c = mix(vec3(.66, .66, .47), vec3(.79, .74, .55), smoothstep(10., 190., h));
  float lav = borda(b.r); if (lav > 0.) { vec2 q = m + .5, ce = floor(q), l = fract(q); float s = hs(ce) < .5 ? l.x : l.y, faixa = step(.5, fract(s * 4. + hs(ce + 3.) * 4.)); vec3 lc = mix(vec3(.80, .70, .44), vec3(.72, .62, .37), faixa * some(8.)); float d = min(min(l.x, 1. - l.x), min(l.y, 1. - l.y)), hw = max(.012, uPx * .6), cerca = (1. - smoothstep(hw, hw + uPx, d)) * some(5.); c = mix(c, mix(lc, vec3(.38, .42, .24), cerca * .85), lav); }
  float aci = borda(b.g); if (aci > 0.) { vec2 g = m * 5., ce = floor(g); float d = length(fract(g) - (hs2(ce) * .5 + .25)), w = uPx * 5., p = (1. - smoothstep(.13 - w, .13 + w, d)) * step(.5, hs(ce + 9.)) * some(7.); c = mix(c, mix(vec3(.68, .62, .49), vec3(.54, .49, .40), p), aci); c = mix(c, vec3(.50, .44, .34), linha(b.g, 1.) * .5); }
  float ald = borda(a.a); if (ald > 0.) { vec3 ac = vec3(.82, .76, .60); if (uCasa < .5) { vec2 g = m / .17, ce = floor(g), f = fract(g) - .5, t = abs(f) - vec2(.30, .20); float w = uPx / .17, casa = (1. - smoothstep(-w, w, max(t.x, t.y))) * step(.35, hs(ce + 5.)) * some(6.); ac = mix(ac, mix(vec3(.64, .30, .21), vec3(.73, .39, .27), step(0., f.y)), casa); } c = mix(c, ac, ald); c = mix(c, vec3(.52, .42, .30), linha(a.a, 1.) * .7); }
  float pan = borda(a.b); if (pan > 0.) { vec2 g = vec2(m.x / .15, m.y / .085); g.x += hs(vec2(floor(g.y), 7.)) * .5; vec2 ce = floor(g), f = fract(g) - .5; float w = uPx / .085, tr = (1. - smoothstep(.10 - w, .10 + w, abs(f.y))) * (1. - smoothstep(.28, .32, abs(f.x))) * step(.3, hs(ce)) * some(12.); c = mix(c, mix(vec3(.55, .57, .44), vec3(.30, .40, .35), tr), pan); }
  float bos = borda(a.r); if (bos > 0.) { vec3 bc = vec3(.25, .31, .18); if (uArv < .5) { vec2 g = m / .21, ce = floor(g), f = fract(g), bo = vec2(0.); float best = 9.; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 o = vec2(i, j) + hs2(ce + vec2(i, j)) * .7 + .15 - f; float d = length(o); if (d < best) { best = d; bo = o; } } float w = uPx / .21, copa = 1. - smoothstep(.43 - w, .43 + w, best), sol = clamp(.5 - dot(bo, normalize(SOL.xy)) * 1.6, 0., 1.); bc = mix(vec3(.31, .39, .22), mix(vec3(.22, .29, .16), mix(vec3(.30, .39, .22), vec3(.45, .54, .31), sol), copa), some(5.)); } c = mix(c, bc, bos); c = mix(c, vec3(.18, .24, .13), linha(a.r, 1.2) * .8); }
  c *= luz;
  float fw = max(fwidth(h), 1e-3), k25 = abs(fract(h / 25. + .5) - .5) * 25. / fw, k50 = abs(fract(h / 50. + .5) - .5) * 50. / fw; c = mix(c, vec3(.30, .22, .14), max((1. - smoothstep(.3, 1.1, k25)) * .14, (1. - smoothstep(.5, 1.5, k50)) * .34) * smoothstep(.22, .08, fw / 25.));
  float ag = borda(a.g); if (ag > 0.) { vec3 wc = mix(vec3(.63, .14, .13), vec3(.52, .09, .10), smoothstep(.6, .98, a.g)); wc = mix(wc, mix(vec3(.72, .45, .34), vec3(.62, .31, .25), step(.5, fract((m.x + m.y) * 7.)) * some(14.)), borda(b.b) * .9); c = mix(c, wc, ag); c = mix(c, vec3(.34, .07, .07), linha(a.g, 1.4) * .85); }
  vec2 f = abs(fract(m + .5) - .5); float bd = .5 - max(f.x, f.y), px = uPx; c = mix(c, c * .74, (1. - smoothstep(0., px * 1.1, bd)) * uGrade);
  vec4 q = texelFetch(uMarca, ivec2(clamp(floor(m + .5), vec2(0.), uMapa - 1.)), 0); float bp = bd / px, lin = smoothstep(1.2, 2., bp) * (1. - smoothstep(min(4.5, .07 / px), min(5.5, .07 / px + 1.), bp)); c = mix(c, q.rgb, q.a * .42 * smoothstep(.4, 1.2, bp)); c = mix(c, mix(q.rgb, vec3(1.), .35), lin * step(.5, q.a) * .9);
  saida = vec4(c, 1.);
}`;
// máscaras lisas do terreno, pintadas uma vez: o valor de cada tipo cai suave entre o meio de uma casa e o da vizinha, e a borda fica em .5
const VPINT = `#version 300 es
precision highp float; layout(location=0) in vec2 aV; uniform vec2 uMapa; out vec2 vM; void main(){ vM = (aV * .5 + .5) * uMapa - .5; gl_Position = vec4(aV, 0., 1.); }`;
const FMASC = `#version 300 es
precision highp float; precision highp int; uniform highp sampler2D uTipo; uniform vec2 uMapa; in vec2 vM; layout(location=0) out vec4 s1; layout(location=1) out vec4 s2;
int tp(ivec2 q){ q = clamp(q, ivec2(0), ivec2(uMapa) - 1); return int(texelFetch(uTipo, q, 0).r * 255. + .5); }
void um(ivec2 q, float w, inout vec4 a, inout vec4 b){ int k = tp(q); a += w * vec4(k == 3, k == 6 || k == 7 || k == 8, k == 4, k == 5); b += w * vec4(k == 1, k == 2, k == 8, 0); }
void bil(vec2 p, inout vec4 a, inout vec4 b){ vec2 i = floor(p), f = p - i; ivec2 q = ivec2(i); um(q, (1. - f.x) * (1. - f.y), a, b); um(q + ivec2(1, 0), f.x * (1. - f.y), a, b); um(q + ivec2(0, 1), (1. - f.x) * f.y, a, b); um(q + ivec2(1, 1), f.x * f.y, a, b); }
void main(){ vec4 a = vec4(0.), b = vec4(0.); const float r = .2; bil(vM, a, b); bil(vM + vec2(r, r), a, b); bil(vM + vec2(-r, r), a, b); bil(vM + vec2(r, -r), a, b); bil(vM + vec2(-r, -r), a, b); s1 = a / 5.; s2 = b / 5.; }`;
// peças paradas (árvores, casas, pontes, trincheiras, caídos): uma cópia por instância
const VPECA = `${CAB} layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aK; layout(location=3) in vec4 aI; layout(location=4) in vec4 aJ; out vec3 vN, vC; flat out int vK;
void main(){ float c = cos(aI.z), s = sin(aI.z); vec3 p = aP * aI.w; vN = vec3(aN.x * c - aN.y * s, aN.x * s + aN.y * c, aN.z); vC = aJ.rgb; vK = int(aK + .5); gl_Position = uVP * vec4(aI.xy + vec2(p.x * c - p.y * s, p.x * s + p.y * c), chao(aI.xy) + aJ.a + p.z, 1.); }`;
// soldados: cada instância é um homem; o lugar dele na formação sai do número dele (fileira e coluna), igual ao ponto visto de longe
const UNI = `uniform vec4 uU, uF, uG, uH; uniform vec2 uR; uniform vec4 uCor; uniform float uForma;`;
const VFORMA = `${CAB}${UNI} layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aK; out vec3 vN, vC; flat out int vK;
void main(){
  float i = float(gl_InstanceID), C = uF.x, R = ceil(uU.w / C), f = floor(i / C), c = i - f * C, nc = min(C, uU.w - f * C);
  vec2 l = vec2(((R - 1.) * .5 - f) * uF.y + uH.y, (c - (nc - 1.) * .5) * uF.z + (uH.x > .5 && mod(f, 2.) > .5 ? uF.z * .5 : 0.)) + (vec2(hs1(i, uG.z), hs1(i + .37, uG.z)) - .5) * uF.w;
  float ang = uU.z + (hs1(i + .71, uG.z) - .5) * uH.w; if (uG.w > .5) { l *= 1.9; ang = uU.z + 3.1416 + (hs1(i + .9, uG.z) - .5) * 2.2; }
  float cu = cos(uU.z), su = sin(uU.z), ca = cos(ang), sa = sin(ang); vec2 w = uU.xy + vec2(l.x * cu - l.y * su, l.x * su + l.y * cu); vec3 p = aP * uH.z;
  vN = vec3(aN.x * ca - aN.y * sa, aN.x * sa + aN.y * ca, aN.z); vC = uCor.rgb; vK = int(aK + .5);
  gl_Position = uVP * vec4(w + vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca), chao(w) + p.z + uG.x * abs(sin(uG.y * 11. + i * 1.7)) * .0025, 1.);
}`;
const FPECA = `${CAB} in vec3 vN, vC; flat in int vK; out vec4 saida; uniform vec3 uPal[12];
void main(){ vec3 n = normalize(vN), b = vK == 0 ? vC : vK == 6 ? min(vC * 1.28, vec3(1.)) : vK == 10 ? vC * .55 : uPal[vK]; saida = vec4(b * (.52 + .5 * max(dot(n, SOL), 0.) + .06 * n.z), 1.); }`;
// o bloco da unidade, deitado no chão: de longe, um ponto por soldado (e, mais de longe ainda, a média deles); de perto, só a sombra
const VBLOCO = `${CAB}${UNI} layout(location=0) in vec2 aV; out vec2 vL;
void main(){ float C = uF.x, R = ceil(uU.w / C); vec2 meio = vec2(R * uF.y, C * uF.z) * .5 + uF.w + uR.x + .012, l = aV * meio + vec2(uH.y, 0.); vL = l; if (uG.w > .5) l *= 1.9; float cu = cos(uU.z), su = sin(uU.z); vec2 w = uU.xy + vec2(l.x * cu - l.y * su, l.x * su + l.y * cu); gl_Position = uVP * vec4(w, chao(w) + .0015, 1.); }`;
const FBLOCO = `${CAB}${UNI} in vec2 vL; out vec4 saida; uniform float uPx, uModo;
void main(){
  float C = uF.x, n = uU.w, R = ceil(n / C), best = 9.; vec2 p = vL - vec2(uH.y, 0.); float f0 = floor(((R - 1.) * .5 * uF.y - p.x) / uF.y + .5);
  for (int a = -1; a <= 1; a++) { float f = f0 + float(a); if (f < 0. || f > R - 1.) continue; float nc = min(C, n - f * C), off = uH.x > .5 && mod(f, 2.) > .5 ? uF.z * .5 : 0., c0 = floor((p.y - off) / uF.z + (nc - 1.) * .5 + .5);
    for (int b = -1; b <= 1; b++) { float c = c0 + float(b); if (c < 0. || c > nc - 1.) continue; float i = f * C + c, g = (hs1(i + .71, uG.z) - .5) * uH.w; vec2 d = p - vec2(((R - 1.) * .5 - f) * uF.y, (c - (nc - 1.) * .5) * uF.z + off) - (vec2(hs1(i, uG.z), hs1(i + .37, uG.z)) - .5) * uF.w; d = vec2(d.x * cos(g) + d.y * sin(g), -d.x * sin(g) + d.y * cos(g)) / uR; best = min(best, uForma > 1.5 ? max(abs(d.x), abs(d.y)) : length(d)); } }
  float px = uPx / min(uR.x, uR.y), ponto = 1. - smoothstep(1. - px, 1. + px, best); vec2 t = abs(p) - vec2(R * uF.y, C * uF.z) * .5; float bb = uModo > .5 ? .035 : uPx, dentro = 1. - smoothstep(-bb, bb, max(t.x, t.y));
  float dens = clamp(3.1416 * uR.x * uR.y / (uF.y * uF.z), 0., 1.), cob = mix(ponto, dentro * mix(dens, 1., .6), smoothstep(.5, 1.6, px)), sb = dentro * (uModo > .5 ? .15 : mix(.34, .13, smoothstep(.45, .15, px)));
  vec3 cor = uCor.rgb * (1.12 - .3 * smoothstep(.3, 1., best) * (1. - smoothstep(.5, 1.6, px))), fundo = uModo > .5 ? vec3(.10, .07, .05) : dot(uCor.rgb, vec3(.3, .59, .11)) < .3 ? mix(uCor.rgb, vec3(.86, .80, .66), .45) : uCor.rgb * .55; saida = vec4(cor * cob + fundo * sb * (1. - cob), cob + sb * (1. - cob)) * uCor.a; if (uModo > .5) saida = vec4(vec3(.10, .07, .05) * sb, sb) * uCor.a;
}`;
const VEST = `${CAB} layout(location=0) in vec4 aV; layout(location=1) in float aS; uniform float uLarg; out float vS; void main(){ vec2 w = aV.xy + aV.zw * aS * uLarg; vS = aS; gl_Position = uVP * vec4(w, chao(w) + .002, 1.); }`;
const FEST = `${CAB} in float vS; out vec4 saida; void main(){ saida = vec4(mix(vec3(.86, .80, .62), vec3(.55, .47, .35), smoothstep(.55, .9, abs(vS))), 1.); }`;
const VFUM = `${CAB} layout(location=0) in vec2 aV; layout(location=1) in vec4 aP; layout(location=2) in vec4 aQ; uniform vec3 uDir, uCima; out vec2 vU; out vec4 vQ; void main(){ vU = aV; vQ = aQ; gl_Position = uVP * vec4(aP.xyz + (uDir * aV.x + uCima * aV.y) * aP.w, 1.); gl_Position.z -= .004; }`;
const FFUM = `#version 300 es
precision highp float; in vec2 vU; in vec4 vQ; out vec4 saida; void main(){ float d = length(vU + vec2(sin(vU.y * 5. + vQ.a * 9.), cos(vU.x * 4.)) * .08); float a = 1. - smoothstep(.25, 1., d); saida = vec4(vQ.rgb * (.86 + .2 * (vU.y * .5 + .5)), a * vQ.a); }`;

export function criarCena(tela) {
  const gl = tela.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('Este navegador não tem WebGL2.');
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const U = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; U[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } return { p, U }; };
  const PC = prog(VCHAO, FCHAO), PM = prog(VPINT, FMASC), PP = prog(VPECA, FPECA), PF = prog(VFORMA, FPECA), PQ = prog(VBLOCO, FBLOCO), PE = prog(VEST, FEST), PS = prog(VFUM, FFUM), PAL = new Float32Array(PALETA.flat());
  const tex = (i, w, h, fi, f, t, d, filtro) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, fi, w, h, 0, f, t, d); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, filtro], [gl.TEXTURE_MAG_FILTER, filtro], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return x; };
  const buf = (d, alvo = gl.ARRAY_BUFFER, uso = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(alvo, b); gl.bufferData(alvo, d, uso); return b; };
  // malhas das peças: só sobem quando usadas
  const malhas = {}, malha = k => { if (malhas[k]) return malhas[k]; const d = MALHAS[k](), b = buf(d), v = gl.createVertexArray(); gl.bindVertexArray(v); liga(b); gl.bindVertexArray(null); return malhas[k] = { b, v, n: d.length / 7 }; };
  const liga = b => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [a, n, o] of [[0, 3, 0], [1, 3, 12], [2, 1, 24]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, gl.FLOAT, false, 28, o); } };
  // conjunto de cópias de uma peça: VAO com a malha e as cópias (x, y, giro, tamanho | r, g, b, altura extra)
  const copias = (k, dados, uso = gl.STATIC_DRAW) => { const m = malha(k), v = gl.createVertexArray(), b = buf(dados, gl.ARRAY_BUFFER, uso); gl.bindVertexArray(v); liga(m.b); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [a, o] of [[3, 0], [4, 16]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(a, 1); } gl.bindVertexArray(null); return { v, b, k, n: dados.length / 8 }; };
  const solta = c => { if (c) { gl.deleteVertexArray(c.v); gl.deleteBuffer(c.b); } };
  const quadrado = (() => { const v = [], i = [], n = 6; for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) v.push(x / n * 2 - 1, y / n * 2 - 1); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = y * (n + 1) + x; i.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf(new Float32Array(v)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); buf(new Uint16Array(i), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return { v: vao, n: i.length }; })();
  const bQ = buf(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1])), vQuad = gl.createVertexArray(); gl.bindVertexArray(vQuad); gl.bindBuffer(gl.ARRAY_BUFFER, bQ); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const vFum = gl.createVertexArray(), bFum = gl.createBuffer(); gl.bindVertexArray(vFum); gl.bindBuffer(gl.ARRAY_BUFFER, bQ); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, bFum); for (const [a, o] of [[1, 0], [2, 16]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(a, 1); } gl.bindVertexArray(null);
  let E, L = 1, A = 1, Hc = null, zMin = 0, zMax = 1, texs = {}, vChao = null, nChao = 0, vias = null, pedacos = new Map(), feitas = [], caidos = null, marcas;
  const cam = { x: 0, y: 0, z: 0, gira: Math.PI / 4, sobe: .60, esc: 40, L: 1, A: 1, r: [1, 0, 0], u: [0, 0, 1], e: [0, 1, 0] };
  // altura do chão em (x, y), igual ao shader
  function altura(x, y) { if (!Hc) return 0; const u = Math.max(0, Math.min(L - .001, x + .5)), v = Math.max(0, Math.min(A - .001, y + .5)), i = u | 0, j = v | 0, fx = u - i, fy = v - j, W = L + 1, a = Hc[j * W + i], b = Hc[j * W + i + 1], c = Hc[(j + 1) * W + i + 1], d = Hc[(j + 1) * W + i]; return fx >= fy ? a + (b - a) * fx + (c - b) * fy : a + (d - a) * fy + (c - d) * fx; }
  function preparar(estado) {
    E = estado; L = E.L; A = E.A; const W = L + 1, H = A + 1, sq = (x, y) => (Math.max(0, Math.min(A - 1, y)) * L + Math.max(0, Math.min(L - 1, x))), afunda = i => AFUNDA[E.casas[i].t] ?? 0, rel = i => E.relevo ? E.relevo[i] : E.casas[i].h;
    Hc = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (const [a, b] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) { const k = sq(a, b); s += rel(k) * VERT - afunda(k); } Hc[j * W + i] = s / 4; } zMin = Math.min(...Hc); zMax = Math.max(...Hc);
    // altura lisa em metros, para a luz e as curvas de nível
    const w = L * Q, h = A * Q, liso = new Float32Array(w * h), s = t => t * t * (3 - 2 * t), m = i => rel(i) - afunda(i) / VERT * .6;
    for (let j = 0; j < h; j++) { const y = (j + .5) / Q - .5, Y = Math.floor(y), b = s(y - Y); for (let i = 0; i < w; i++) { const x = (i + .5) / Q - .5, X = Math.floor(x), a = s(x - X); liso[j * w + i] = (m(sq(X, Y)) * (1 - a) + m(sq(X + 1, Y)) * a) * (1 - b) + (m(sq(X, Y + 1)) * (1 - a) + m(sq(X + 1, Y + 1)) * a) * b; } }
    for (const t of Object.values(texs)) gl.deleteTexture(t);
    texs = { canto: tex(0, W, H, gl.R32F, gl.RED, gl.FLOAT, Hc, gl.NEAREST), tipo: tex(1, L, A, gl.R8, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(E.casas.map(c => TIPOS.indexOf(c.t))), gl.NEAREST), marca: tex(2, L, A, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, marcas = new Uint8Array(L * A * 4), gl.NEAREST), liso: tex(5, w, h, gl.R16F, gl.RED, gl.FLOAT, liso, gl.LINEAR) };
    mascaras();
    // malha do chão: um ponto em cada canto de casa, mais a saia em volta
    const v = [], idx = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) v.push(i - .5, j - .5, 0); for (let j = 0; j < A; j++) for (let i = 0; i < L; i++) { const a = j * W + i; idx.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); }
    const aba = (x0, y0, x1, y1) => { const a = v.length / 3; v.push(x0, y0, 0, x1, y1, 0, x1, y1, 1, x0, y0, 1); idx.push(a, a + 1, a + 2, a, a + 2, a + 3); }; for (let i = 0; i < L; i++) for (const y of [-.5, A - .5]) aba(i - .5, y, i + .5, y); for (let j = 0; j < A; j++) for (const x of [-.5, L - .5]) aba(x, j - .5, x, j + .5);
    if (vChao) gl.deleteVertexArray(vChao); vChao = gl.createVertexArray(); gl.bindVertexArray(vChao); buf(new Float32Array(v)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); buf(new Uint32Array(idx), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); nChao = idx.length;
    estradas(); for (const p of pedacos.values()) Object.values(p).forEach(solta); pedacos.clear(); trincheiras(); solta(caidos); caidos = null;
  }
  function mascaras() {
    const w = L * QM, h = A * QM, f = gl.createFramebuffer(); texs.m1 = tex(3, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR); texs.m2 = tex(4, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texs.m1, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, texs.m2, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(PM.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs.tipo); gl.uniform1i(PM.U.uTipo, 1); gl.uniform2f(PM.U.uMapa, L, A); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindVertexArray(vQuad); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); for (const [i, t] of [[3, texs.m1], [4, texs.m2]]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } gl.bindVertexArray(null);
  }
  // estradas: faixas lisas pelo meio das casas, arredondadas nas curvas
  function estradas() {
    const v = [], ch = p => { let q = p; for (let k = 0; k < 2; k++) { const r = [q[0]]; for (let i = 0; i < q.length - 1; i++) { const [a, b] = [q[i], q[i + 1]]; r.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } r.push(q.at(-1)); q = r; } return q; };
    for (const t of E.vias ?? []) {
      if (t.length < 2) continue; const p = ch(t), n = p.map((a, i) => { const b = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], dx = c[0] - b[0], dy = c[1] - b[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
      const ext = (i, j) => { const dx = p[i][0] - p[j][0], dy = p[i][1] - p[j][1], l = Math.hypot(dx, dy) || 1; return [p[i][0] + dx / l * .06, p[i][1] + dy / l * .06]; }; p[0] = ext(0, 1); p[p.length - 1] = ext(p.length - 1, p.length - 2);
      for (let i = 0; i < p.length - 1; i++) { const P = (k, s) => v.push(p[k][0], p[k][1], n[k][0], n[k][1], s); P(i, -1); P(i, 1); P(i + 1, 1); P(i, -1); P(i + 1, 1); P(i + 1, -1); }
    }
    if (vias) gl.deleteVertexArray(vias.v); const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf(new Float32Array(v)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16); gl.bindVertexArray(null); vias = { v: vao, n: v.length / 5 };
  }
  // pontes e trincheiras (refeitas quando os Sapadores cavam)
  function trincheiras() { feitas.forEach(solta); const g = {}; for (const [k, x, y, a, e, dz] of obras(E)) (g[k] ??= []).push(x, y, a, e, 1, 1, 1, dz); feitas = Object.entries(g).map(([k, d]) => copias(k, new Float32Array(d))); }
  // marcas coloridas nas casas: lista de [x, y, r, g, b, força]
  function marcar(l) { marcas.fill(0); for (const [x, y, r, g, b, a = 255] of l) if (x >= 0 && y >= 0 && x < L && y < A) marcas.set([r, g, b, a], (y * L + x) * 4); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texs.marca); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, L, A, gl.RGBA, gl.UNSIGNED_BYTE, marcas); }
  // soldados caídos: x, y, giro, tamanho, r, g, b, 0
  function porCaidos(d, n) { if (!E) return; if (!caidos || caidos.cap < n) { solta(caidos); caidos = copias('caido', new Float32Array(Math.max(4096, n * 2) * 8), gl.DYNAMIC_DRAW); caidos.cap = Math.max(4096, n * 2); } gl.bindBuffer(gl.ARRAY_BUFFER, caidos.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.subarray(0, n * 8)); caidos.n = n; }

  // ---------- câmera
  function eixos() { const c = Math.cos(cam.sobe), s = Math.sin(cam.sobe), a = Math.cos(cam.gira), b = Math.sin(cam.gira); cam.e = [a * c, b * c, s]; cam.r = [b, -a, 0]; cam.u = [-a * s, -b * s, c]; }
  // a câmera olha para o chão no meio da tela (cam.z acompanha a altura dele)
  const meioZ = () => { cam.z = altura(cam.x, cam.y); return cam.z; };
  const ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], tela2 = (x, y, z = altura(x, y)) => { const p = [x - cam.x, y - cam.y, z - meioZ()]; return [cam.L / 2 + ponto(p, cam.r) * cam.esc, cam.A / 2 - ponto(p, cam.u) * cam.esc]; };
  const naAltura = (sx, sy, z) => { const a = (sx - cam.L / 2) / cam.esc, b = (cam.A / 2 - sy) / cam.esc, s = Math.sin(cam.sobe), c = Math.cos(cam.sobe), f = ((z - meioZ()) * c - b) / s; return [cam.x + cam.r[0] * a + Math.cos(cam.gira) * f, cam.y + cam.r[1] * a + Math.sin(cam.gira) * f]; };
  function mundo(sx, sy) { const d = (zMax - zMin + .1) / 240; for (let z = zMax + .05; z > zMin - .06; z -= d) { const p = naAltura(sx, sy, z); if (altura(...p) >= z) return p; } return naAltura(sx, sy, zMin); }
  const vista = () => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [a, b] of [[0, 0], [cam.L, 0], [0, cam.A], [cam.L, cam.A]]) for (const z of [zMin, zMax]) { const [x, y] = naAltura(a, b, z); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0 - 1, y0 - 1, x1 + 1, y1 + 1]; };
  const vp = () => { const D = 900, { r, u, e } = cam, c = [cam.x, cam.y, meioZ()], sx = 2 * cam.esc / cam.L, sy = 2 * cam.esc / cam.A; return new Float32Array([r[0] * sx, u[0] * sy, -e[0] / D, 0, r[1] * sx, u[1] * sy, -e[1] / D, 0, r[2] * sx, u[2] * sy, -e[2] / D, 0, -ponto(r, c) * sx, -ponto(u, c) * sy, ponto(e, c) / D, 1]); };
  const visivel = (x, y, f = 1.4) => { const [a, b] = tela2(x, y); return a > -f * cam.esc - 60 && b > -f * cam.esc - 60 && a < cam.L + f * cam.esc + 60 && b < cam.A + f * 1.6 * cam.esc + 60; };
  // árvores e casas de um pedaço, feitas na primeira vez que ele aparece de perto
  function pedaco(i, j) { const k = j * 1000 + i; let p = pedacos.get(k); if (!p) { p = {}; const l = plantar(E, i * PEDACO, j * PEDACO, Math.min(L, (i + 1) * PEDACO), Math.min(A, (j + 1) * PEDACO)); for (const [m, d] of Object.entries(l)) if (d.length) p[m] = copias(m, new Float32Array(d)); pedacos.set(k, p); } return p; }

  // ---------- quadro. grupos = [{ x, y, ang, n, f (forma), cor [r, g, b], alfa, anda, foge, sem, jit, giro }]; fumaca = [x, y, z, raio, r, g, b, a, ...]
  function quadro({ t, grupos = [], fumaca = [], grade = .3, dpr = 1 }) {
    const Wt = tela.width, Ht = tela.height; cam.L = Wt / dpr; cam.A = Ht / dpr; eixos(); const M = vp(); gl.viewport(0, 0, Wt, Ht); gl.clearColor(.125, .090, .072, 1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!E) return;
    const px = cam.esc * dpr, arv = px > ARV, casas = px > CASAS, comum = P => { gl.useProgram(P.p); gl.uniformMatrix4fv(P.U.uVP, false, M); gl.uniform1i(P.U.uCanto, 0); gl.uniform2f(P.U.uMapa, L, A); if (P.U.uPal) gl.uniform3fv(P.U.uPal, PAL); };
    for (const [i, k] of [[0, 'canto'], [2, 'marca'], [3, 'm1'], [4, 'm2'], [5, 'liso']]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texs[k]); }
    comum(PC); for (const [u, i] of [['uMarca', 2], ['uM1', 3], ['uM2', 4], ['uLiso', 5]]) gl.uniform1i(PC.U[u], i); gl.uniform1f(PC.U.uPx, 1 / px); gl.uniform1f(PC.U.uGrade, grade * Math.max(0, Math.min(1, (px - 16) / 30))); gl.uniform1f(PC.U.uArv, arv ? 1 : 0); gl.uniform1f(PC.U.uCasa, casas ? 1 : 0); gl.uniform1f(PC.U.uVert, VERT); gl.bindVertexArray(vChao); gl.drawElements(gl.TRIANGLES, nChao, gl.UNSIGNED_INT, 0);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2); if (vias?.n) { comum(PE); gl.uniform1f(PE.U.uLarg, Math.max(.034, .65 / px)); gl.bindVertexArray(vias.v); gl.drawArrays(gl.TRIANGLES, 0, vias.n); } gl.disable(gl.POLYGON_OFFSET_FILL);
    // peças paradas
    comum(PP); const desenha = c => { if (!c?.n) return; gl.bindVertexArray(c.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, malha(c.k).n, c.n); };
    if (px > 6) feitas.forEach(desenha);
    if (casas) { const [x0, y0, x1, y1] = vista(), i0 = Math.max(0, Math.floor(x0 / PEDACO)), i1 = Math.min(Math.ceil(L / PEDACO) - 1, Math.floor(x1 / PEDACO)), j0 = Math.max(0, Math.floor(y0 / PEDACO)), j1 = Math.min(Math.ceil(A / PEDACO) - 1, Math.floor(y1 / PEDACO)); if ((i1 - i0 + 1) * (j1 - j0 + 1) <= 80) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const p = pedaco(i, j); desenha(p.casa); desenha(p.igreja); if (arv) { desenha(p.conifera); desenha(p.folhosa); } } }
    if (px > 110 && caidos?.n) desenha(caidos);
    // unidades: o bloco (pontos ou sombra) e, de perto, os soldados em pé
    const emPe = px >= PERTO, vis = grupos.filter(g => g.alfa > .01 && visivel(g.x, g.y)), uni = (P, g) => { const f = g.f; gl.uniform4f(P.U.uU, g.x, g.y, g.ang, Math.max(1, Math.round(g.n))); gl.uniform4f(P.U.uF, f.col, f.sx, f.sy, g.jit ?? f.jit); gl.uniform4f(P.U.uG, g.anda ?? 0, t, g.sem ?? 1, g.foge ? 1 : 0); gl.uniform4f(P.U.uH, f.solta ? 1 : 0, f.desloc ?? 0, 1, g.giro ?? 0); gl.uniform2f(P.U.uR, f.rx, f.ry); gl.uniform4f(P.U.uCor, ...g.cor, g.alfa); gl.uniform1f(P.U.uForma, f.forma ?? 0); };
    comum(PQ); gl.uniform1f(PQ.U.uPx, 1 / px); gl.uniform1f(PQ.U.uModo, emPe ? 1 : 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); gl.bindVertexArray(quadrado.v);
    for (const g of vis) { uni(PQ, g); gl.drawElements(gl.TRIANGLES, quadrado.n, gl.UNSIGNED_SHORT, 0); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true);
    if (emPe) { comum(PF); for (const g of vis) { if (g.alfa < .5) continue; const m = malha(g.f.fig); uni(PF, g); gl.bindVertexArray(m.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, Math.max(1, Math.round(g.n))); } }
    if (fumaca.length) { comum(PS); gl.uniform3f(PS.U.uDir, ...cam.r); gl.uniform3f(PS.U.uCima, ...cam.u); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(vFum); gl.bindBuffer(gl.ARRAY_BUFFER, bFum); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fumaca), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, fumaca.length / 8); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.bindVertexArray(null);
  }
  const aquecer = ids => { for (const id of ids) if (MALHAS[id]) malha(id); };
  return { gl, cam, preparar, trincheiras, marcar, caidos: porCaidos, quadro, tela: tela2, mundo, altura, aquecer, get alturas() { return [zMin, zMax]; } };
}
