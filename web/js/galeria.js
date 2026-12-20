// Vitrine das unidades: mostra um modelo por vez, fora do mapa, com as mesmas malhas e a mesma animação.
import { SOL } from './glsl.js';
import { ENTRADA, ANIMA, PINTA, ligaMalha, ligaCopias, copias, corNum, figurasDe } from './tropas3d.js';
import { UNIDADES, malhaDe } from './unidades.js';
const $ = id => document.getElementById(id), tela = $('tela'), gl = tela.getContext('webgl2', { antialias: true, alpha: false, stencil: true, preserveDrawingBuffer: true }), TEC = {};
const FACCOES = await fetch('/api/estado').then(r => r.json()).then(e => Object.values(e.tabelas.faccao)).catch(() => [{ nome: 'Vermelho', cor: '#a8202c' }]);
await fetch('/api/regras').then(r => r.json()).then(r => r.tecnologia.forEach(t => TEC[t.id] = t.nome)).catch(() => {});

const CAB = `#version 300 es
precision highp float; precision highp int;
uniform mat4 uVP; uniform vec3 uOlho; ${SOL}`;
const V = `${CAB}${ENTRADA} uniform float uSombra; out vec3 vN, vC, vP; out float vZ; flat out float vM;${ANIMA}
void main(){ vec3 n = aN, p = anima(n)*a0.w; float c = cos(a0.z), s = sin(a0.z); vec3 m = vec3(a0.xy+vec2(p.x*c-p.y*s,p.x*s+p.y*c),p.z); vN = vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z); vC = tinta(); vZ = aV.z; vM = floor(aC.a*255.+.5); if(uSombra>0.) m = vec3(m.xy-SOL.xy/SOL.z*max(m.z,0.),.004); vP = m; gl_Position = uVP*vec4(m,1.); }`;
const F = `${CAB}${PINTA} in vec3 vN, vC, vP; in float vZ; flat in float vM; out vec4 saida; uniform float uSombra; void main(){ saida = uSombra>0. ? vec4(.08,.05,.05,.34) : vec4(pinta(vN,vC,vM,vZ,normalize(uOlho-vP)),1.); }`;
const VC = `${CAB} layout(location=0) in vec2 aV; uniform float uR; out vec2 vU; void main(){ vU = aV; gl_Position = uVP*vec4(aV*uR,0.,1.); }`;
const FC = `#version 300 es
precision highp float; in vec2 vU; out vec4 saida; uniform float uMar, uTempo, uR; void main(){ float r = length(vU); vec2 q = vU*uR; vec3 c = mix(vec3(.60,.63,.42)*(1.+.05*sin(q.x*9.+sin(q.y*7.))*sin(q.y*8.)), vec3(.66,.07,.10)*(1.+.14*sin(q.x*4.+uTempo*1.2+sin(q.y*3.+uTempo))*sin(q.y*5.-uTempo)), uMar); saida = vec4(c,1.-smoothstep(.72,1.,r)); }`;
const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); return { p, u: n => gl.getUniformLocation(p, n) }; };
const P = prog(V, F), C = prog(VC, FC), bInst = gl.createBuffer(), malhas = new Map(), malha = id => { let m = malhas.get(id); if (!m) { const { dados, n } = malhaDe(id), v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW); ligaMalha(gl, b); malhas.set(id, m = { v, n }); } return m; };
const vC = gl.createVertexArray(), pts = [0, 0]; gl.bindVertexArray(vC); for (let i = 0; i <= 48; i++) pts.push(Math.cos(i / 24 * Math.PI), Math.sin(i / 24 * Math.PI)); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

const mult = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
// y cresce para a direita do modelo, como no mapa; o olho fica ao sul e acima
function camera(o, asp) { const f = 1 / Math.tan(.24), c = Math.cos(o.sobe), e = [o.alvo[0] + Math.cos(o.gira) * c * o.dist, o.alvo[1] + Math.sin(o.gira) * c * o.dist, o.alvo[2] + Math.sin(o.sobe) * o.dist], u = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], z = u(e.map((x, i) => x - o.alvo[i])), x = u(cr(z, [0, 0, 1])), y = cr(x, z), d = (a, b) => -(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]), n = o.dist * .1, g = o.dist * 5; return { e, VP: mult(new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (g + n) / (n - g), -1, 0, 0, 2 * g * n / (n - g), 0]), new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x, e), d(y, e), d(z, e), 1])) }; }
function desenha(o, t, L, A, fundo = [.914, .863, .753]) {
  const { figuras, raio } = figurasDe(o.id, o.grupo, 500), mar = UNIDADES[o.id].tipo === 'Naval', k = camera(o, L / A); gl.viewport(0, 0, L, A); gl.clearColor(...fundo, 1); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(C.p); gl.uniformMatrix4fv(C.u('uVP'), false, k.VP); gl.uniform1f(C.u('uR'), raio * 1.9 + .5); gl.uniform1f(C.u('uMar'), mar ? 1 : 0); gl.uniform1f(C.u('uTempo'), t); gl.bindVertexArray(vC); gl.drawArrays(gl.TRIANGLE_FAN, 0, 50); gl.depthMask(true);
  gl.useProgram(P.p); gl.uniformMatrix4fv(P.u('uVP'), false, k.VP); gl.uniform3f(P.u('uOlho'), ...k.e); gl.uniform1f(P.u('uTempo'), t); const g = copias([{ modelo: o.id, figuras, x: 0, y: 0, ang: 0, esc: 1, anda: o.anda ? 1 : 0, cor: corNum(o.cor), semente: 1 }]);
  for (const s of [1, 0]) { gl.uniform1f(P.u('uSombra'), s); if (s) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.depthMask(false); } else { gl.disable(gl.STENCIL_TEST); gl.depthMask(true); } for (const q of g) { const m = malha(q.id); gl.bindVertexArray(m.v); gl.bindBuffer(gl.ARRAY_BUFFER, bInst); gl.bufferData(gl.ARRAY_BUFFER, q.b, gl.DYNAMIC_DRAW); ligaCopias(gl); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, q.n); } }
}
// enquadra pelo tamanho do modelo
function enquadra(id, grupo) {
  let alto = 0, x0 = 9, x1 = -9, y1 = 0; for (const [m, x, y, k] of figurasDe(id, grupo, 500).figuras) { const f = new Float32Array(malhaDe(m).dados); for (let i = 0; i < f.length; i += 12) { alto = Math.max(alto, f[i + 2] * k); x0 = Math.min(x0, x + f[i] * k); x1 = Math.max(x1, x + f[i] * k); y1 = Math.max(y1, Math.abs(y + f[i + 1] * k)); } }
  const r = Math.hypot((x1 - x0) / 2, y1); return { alvo: [(x0 + x1) / 2, 0, alto * .44], dist: Math.max(alto * 2.25, r * 3.9, alto * 1.1 + r * 2.5) + .7 };
}

const o = { id: 'alabardeiros', grupo: false, anda: false, cor: (FACCOES.find(f => /Asgarin/.test(f.nome)) ?? FACCOES[0]).cor, gira: .62, sobe: .30 }, troca = p => { Object.assign(o, p, enquadra(p.id ?? o.id, p.grupo ?? o.grupo)); mostra(); };
const origem = u => u.origem === 'proposta' ? 'proposta' : u.origem === 'ficha' ? 'ficha' : u.origem;
$('lista').innerHTML = ['Infantaria', 'Cavalaria', 'Artilharia', 'Naval'].map(t => `<h2>${t}</h2>` + Object.values(UNIDADES).filter(u => u.tipo === t).map(u => `<button data-id="${u.id}">${u.nome}<small>${origem(u)}</small></button>`).join('')).join('');
$('cor').innerHTML = FACCOES.map(f => `<option value="${f.cor}" ${f.cor === o.cor ? 'selected' : ''}>${f.nome}</option>`).join('');
function mostra() { const u = UNIDADES[o.id], r = UNIDADES[u.requer]?.nome ?? TEC[u.requer]; $('ficha').innerHTML = `<h3>${u.nome}</h3><p>${u.porque}</p><p>${u.origem === 'proposta' ? `Proposta: falta na árvore. Viria depois de ${r}.` : u.origem === 'ficha' ? 'Já existe nas fichas das facções.' : `Na árvore: ${TEC[u.origem] ?? ''} (${u.origem}).`}</p>`; for (const b of $('lista').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === o.id); $('um').setAttribute('aria-pressed', !o.grupo); $('varios').setAttribute('aria-pressed', o.grupo); $('anda').setAttribute('aria-pressed', o.anda); }
$('lista').onclick = e => { const b = e.target.closest('button'); if (b) troca({ id: b.dataset.id }); }; $('um').onclick = () => troca({ grupo: false }); $('varios').onclick = () => troca({ grupo: true }); $('anda').onclick = () => { o.anda = !o.anda; mostra(); }; $('cor').onchange = e => o.cor = e.target.value;
tela.onpointerdown = e => tela.setPointerCapture(e.pointerId); tela.onpointermove = e => { if (e.buttons) { o.gira += e.movementX * .01; o.sobe = Math.max(.05, Math.min(1.45, o.sobe + e.movementY * .008)); } }; tela.addEventListener('wheel', e => { e.preventDefault(); o.dist = Math.max(1.6, Math.min(30, o.dist * Math.exp(e.deltaY * .001))); }, { passive: false });
let parado = false; const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
function quadro(t) { if (!parado) { const k = Math.min(devicePixelRatio || 1, 2), L = Math.round(tela.clientWidth * k), A = Math.round(tela.clientHeight * k); if (tela.width !== L || tela.height !== A) { tela.width = L; tela.height = A; } desenha(o, calmo && !o.anda ? 0 : t / 1000, L, A); } requestAnimationFrame(quadro); }
const pedido = new URLSearchParams(location.search).get('u'); troca({ id: UNIDADES[pedido] ? pedido : o.id }); requestAnimationFrame(quadro);
// fotografa um modelo em qualquer tamanho; usado para montar as pranchas
window.galeria = { UNIDADES, FACCOES, async foto(p, L = 640, A = 640) { parado = true; tela.width = L; tela.height = A; desenha({ gira: .62, sobe: .30, anda: false, cor: o.cor, grupo: false, ...enquadra(p.id, p.grupo), ...p }, p.t ?? 1.3, L, A, p.fundo); const b = await new Promise(r => tela.toBlob(r, 'image/png')); parado = false; return b; } };
