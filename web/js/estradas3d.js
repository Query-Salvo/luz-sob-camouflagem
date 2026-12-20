// Estradas em 3D: fitas que acompanham o terreno e pontes com arcos (pedra) ou estacas (madeira).
// O traçado já vem limpo de importar/tracado.py: pontos de controle e, em "pontes", o intervalo que passa sobre a água.
import { CAM, SOL, LUZ, CHAO, PEDRA, rampa } from './glsl.js';

// meia largura em px do mapa, largura mínima na tela e zoom em que a classe começa a aparecer e já está inteira
export const TIPOS = { principal: { meia: .46, min: .95, zoom: [1.0, 1.5] }, 'secundária': { meia: .33, min: .75, zoom: [1.7, 2.5] }, caminho: { meia: .2, min: .6, zoom: [2.7, 3.6] } };
const NOMES = Object.keys(TIPOS);
// ponte: número de arcos (ou de pares de estacas) para o vão S e altura do piso em cada ponto x (0 a 1)
const arcadas = (pedra, S) => pedra ? Math.max(1, Math.min(4, Math.round(S / 2.3))) : Math.max(2, Math.min(5, Math.round(S / 1.5)));
const lombo = (pedra, n, x) => pedra ? .06 + (.50 + n * .07) * 4 * x * (1 - x) : .05 + .34 * Math.min(1, 5 * x, 5 * (1 - x));
export const pisoPonte = (tipo, S, x) => lombo(tipo === 'principal', arcadas(tipo === 'principal', S), x);

// Curva lisa que passa por todos os pontos de controle. Devolve pontos, comprimento acumulado e os intervalos de ponte.
export function tracar(e, passo = .7) {
  const P = e.pontos, n = P.length, ponte = new Set(e.pontes ?? []), d = [], l = [], T = [];
  for (let i = 0; i < n - 1; i++) { const x = P[i + 1][0] - P[i][0], y = P[i + 1][1] - P[i][1], c = Math.hypot(x, y) || 1e-6; l.push(c); d.push([x / c, y / c]); }
  for (let i = 0; i < n; i++) {                 // direção em cada ponto; na cabeceira, a da ponte
    const a = d[i - 1], b = d[i], s = ponte.has(i) ? b : ponte.has(i - 1) ? a : !a ? b : !b ? a : [a[0] * l[i] + b[0] * l[i - 1], a[1] * l[i] + b[1] * l[i - 1]], c = Math.hypot(...s) || 1; T.push([s[0] / c, s[1] / c]);
  }
  const p = [[...P[0]]], vaos = [];
  for (let i = 0; i < n - 1; i++) {
    const a = P[i], b = P[i + 1]; if (ponte.has(i)) { vaos.push([p.length - 1, p.length]); p.push([...b]); continue; }
    const q = Math.max(1, Math.round(l[i] / passo)), L = l[i]; for (let k = 1; k <= q; k++) { const t = k / q, u = 1 - t, h0 = (1 + 2 * t) * u * u, h1 = t * u * u * L, h2 = t * t * (3 - 2 * t), h3 = -t * t * u * L; p.push([0, 1].map(j => h0 * a[j] + h1 * T[i][j] + h2 * b[j] + h3 * T[i + 1][j])); }
  }
  const ac = [0]; for (let i = 1; i < p.length; i++) ac.push(ac[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { tipo: e.tipo, p, ac, vaos, solta: e.solta };
}

const VFITA = `#version 300 es
precision highp float; precision highp sampler2D; ${CAM}
layout(location=0) in vec4 aP; layout(location=1) in vec3 aQ; uniform float uLod, uFolga, uMeiaL, uBeira; out vec2 vM, vQ, vLado; out float vF;
void main(){ float l = aQ.x*uMeiaL*(uBeira>.5 ? 1.7 : 1.12); vec2 m = aP.xy+aP.zw*l; vM = m; vLado = aP.zw; vQ = vec2(l,aQ.y); vF = aQ.z; gl_Position = projeta(vec3(m,alturaEm(m,uLod)+.02),uFolga); }`;
const FFITA = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; ${CAM}${LUZ}${CHAO}${PEDRA}
in vec2 vM, vQ, vLado; in float vF; out vec4 saida; uniform int uTipo; uniform float uBeira, uOpaco, uMeiaL;
void main(){
  float v = vQ.x, u = vQ.y, L = uMeiaL, av = abs(v), px = pixel(vM), g1 = texture(uDet,vM*.061).b-.5, g2 = texture(uDet,vM*.23+.31).b-.5, luz = luzChao(vM), sol = dot(vLado*sign(v),SOL.xy);          // sol > 0: este lado da estrada olha para a luz
  if(uBeira>.5){ saida = vec4(ar(vec3(.31,.23,.155)*luz), (1.-smoothstep(L*.85,L*1.68,av+g1*L*.9))*(.62-.22*sol)*uOpaco*vF); return; }
  float borda = L*(1.+g1*.28), a = 1.-smoothstep(borda-px*.7,borda+px*.7,av); vec3 c;
  if(uTipo==0){ float fio = smoothstep(.80,.80+max(px/L,.03),av/L)*clamp(1.8-px/.05,0.,1.), j = abs(fract(u/.34+.5)-.5)*.34; c = calcada(vec2(u,v),px)*(1.+g1*.24+g2*.20)*(1.-.22*smoothstep(.45,.80,av/L)*(1.-fio));
    c = mix(c, vec3(.705,.655,.565)*(1.+g2*.25)*(1.-.35*(1.-smoothstep(.008,.008+max(px,.012),j))), fio);          // meio-fio de pedras compridas
  } else if(uTipo==1){                         // terra batida com as marcas das rodas
    c = vec3(.565,.445,.305)*(1.+g1*.22+g2*.20); float perto = clamp(1.8-px/.08,0.,1.), s = abs(av-L*.43); c = mix(c, vec3(.385,.285,.190), (1.-smoothstep(L*.08,L*.08+max(px,.05),s))*.8*perto);
    c = mix(c, vec3(.47,.46,.27), (1.-smoothstep(L*.05,L*.24,av+g2*L*.35))*.55*perto);
  } else { c = vec3(.640,.540,.375)*(1.+g1*.25+g2*.22); a *= .80+g1*.5; }
  c *= 1.+sol*.42*smoothstep(.55,1.,av/L); saida = vec4(ar(c*luz*1.08), a*uOpaco*vF);
}`;
// ponte: x ao longo do vão (0 a 1), y de lado (-1 a 1), z em px; a altura da base vai de uma cabeceira à outra
const VPONTE = `#version 300 es
precision highp float; precision highp sampler2D; ${CAM}${SOL}
layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in float aMat; layout(location=3) in vec4 aAB; layout(location=4) in vec2 aL;
uniform sampler2D uRelevo; uniform float uLod, uFolga, uSombra, uEsc; out vec3 vN, vP; out float vLuz; flat out int vMat;
void main(){
  vec2 A = aAB.xy, B = aAB.zw, e = B-A; float S = length(e); vec2 d = e/S, l = vec2(-d.y,d.x); float h = mix(alturaEm(A,uLod),alturaEm(B,uLod),clamp(aV.x,0.,1.))+aV.z;
  vec3 q = vec3(A+d*aV.x*S+l*aV.y*aL.x, h), n = normalize(vec3(aN.x/S,aN.y/aL.x,aN.z)); vN = vec3(d*n.x+l*n.y,n.z); vP = vec3(aV.x*S,aV.y*aL.x,aV.z); vMat = int(aMat); vLuz = .30+.80*textureLod(uRelevo,A/uMapa,1.).a;
  if(uSombra>0.){ vec2 m = q.xy; float z = max(h-alturaEm(m,uLod),0.); m -= SOL.xy/SOL.z*z; gl_Position = projeta(vec3(m,alturaEm(m,uLod)+.02),uFolga); } else gl_Position = projeta(q,uFolga*.35);
}`;
const FPONTE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; ${CAM}${LUZ}${PEDRA}
in vec3 vN, vP; in float vLuz; flat in int vMat; out vec4 saida; uniform float uSombra;
float acaso(vec2 q){ return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  if(uSombra>0.){ saida = vec4(.05,.02,.04,.36*uSombra); return; }
  vec3 n = normalize(vN), c; float px = max(length(fwidth(vP))*.6,1e-4);
  if(vMat==1) c = calcada(vP.xy,px);
  else if(vMat==0){ vec2 w = vec2(abs(n.z)>.7 ? vP.y : vP.x,vP.z)/vec2(.26,.115); float f = floor(w.y), x = w.x+mod(f,2.)*.5, perto = clamp(1.6-px/.035,0.,1.), j = min(min(fract(x),1.-fract(x))*.26,min(fract(w.y),1.-fract(w.y))*.115);
    c = vec3(.735,.680,.575)*mix(1.,.84+.28*acaso(vec2(f,floor(x))),perto)*(1.-.30*(1.-smoothstep(.004,.004+max(px,.012),j))*perto)*mix(.62,1.,smoothstep(-.55,.1,vP.z)); }
  else { float x = vMat==3 ? vP.x/.14 : vP.z/.2; c = vec3(.500,.365,.235)*mix(1.,.80+.36*acaso(vec2(floor(x),3.)),clamp(1.5-px/.06,0.,1.)); if(vMat==3) c *= 1.12; }
  float l = .50+.10*n.z+.58*max(dot(n,SOL),0.)+.17*max(dot(n,vec3(.25,.80,.55)),0.); saida = vec4(ar(c*l*vLuz),1.);
}`;

// ---------- formas das pontes, em medidas relativas ao vão
function formas() {
  const v = [], faixa = {}; let m = 0;
  const face = (n, ...p) => { for (let i = 1; i < p.length - 1; i++) for (const q of [p[0], p[i], p[i + 1]]) v.push(...q, ...n, m); };
  const bloco = (x0, x1, y0, y1, z0, z1, mat = 2) => { m = mat; const q = (x, y, z) => [x, y, z]; face([0, 1, 0], q(x0, y1, z0), q(x1, y1, z0), q(x1, y1, z1), q(x0, y1, z1)); face([0, -1, 0], q(x0, y0, z0), q(x1, y0, z0), q(x1, y0, z1), q(x0, y0, z1)); face([1, 0, 0], q(x1, y0, z0), q(x1, y1, z0), q(x1, y1, z1), q(x1, y0, z1)); face([-1, 0, 0], q(x0, y0, z0), q(x0, y1, z0), q(x0, y1, z1), q(x0, y0, z1)); face([0, 0, 1], q(x0, y0, z1), q(x1, y0, z1), q(x1, y1, z1), q(x0, y1, z1)); };
  const nova = (nome, f) => { const a = v.length / 7; f(); faixa[nome] = [a, v.length / 7 - a]; };
  for (let n = 1; n <= 4; n++) nova('pedra' + n, () => {
    const alto = x => lombo(true, n, x), pilar = .34 / (n * 2.2 + .6), vao = (1 - pilar * (n + 1)) / n, M = n * 12 + 4, xs = [];
    const arco = x => { for (let k = 0; k < n; k++) { const a = pilar + k * (vao + pilar), c = a + vao / 2, u = (x - c) / (vao / 2); if (Math.abs(u) < 1) { const t = alto(c) - .20; return -.5 + (t + .5) * Math.sqrt(1 - u * u); } } return -1.4; };
    for (let i = 0; i <= M; i++) xs.push(i / M); for (let k = 0; k < n; k++) { const a = pilar + k * (vao + pilar); xs.push(a + 1e-4, a - 1e-4, a + vao * .04, a + vao * .96, a + vao - 1e-4, a + vao + 1e-4); } xs.sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1], ta = alto(a), tb = alto(b), za = arco(a), zb = arco(b), pa = .15; if (b - a < 1e-6) continue;
      m = 0; for (const s of [-1, 1]) { face([0, s, 0], [a, s, za], [b, s, zb], [b, s, tb + pa], [a, s, ta + pa]); face([0, -s, 0], [a, s * .84, ta], [b, s * .84, tb], [b, s * .84, tb + pa], [a, s * .84, ta + pa]); face([0, 0, 1], [a, s * .84, ta + pa], [b, s * .84, tb + pa], [b, s, tb + pa], [a, s, ta + pa]); }
      const k = Math.hypot(zb - za, b - a) || 1; face([(zb - za) / k, 0, -(b - a) / k], [a, -1, za], [b, -1, zb], [b, 1, zb], [a, 1, za]); m = 1; const t = Math.hypot(tb - ta, b - a); face([-(tb - ta) / t, 0, (b - a) / t], [a, -.84, ta], [b, -.84, tb], [b, .84, tb], [a, .84, ta]);
    }
    for (let k = 1; k < n; k++) { const c = pilar / 2 + k * (vao + pilar); bloco(c - pilar * .42, c + pilar * .42, -1.28, 1.28, -1.4, .02, 0); }          // quebra-mar de cada pilar
  });
  for (let n = 2; n <= 5; n++) nova('madeira' + n, () => {
    const alto = x => lombo(false, n, x), M = n * 4; m = 3;
    for (let i = 0; i < M; i++) { const a = i / M, b = (i + 1) / M, ta = alto(a), tb = alto(b), t = Math.hypot(tb - ta, b - a); m = 3; face([-(tb - ta) / t, 0, (b - a) / t], [a, -1, ta], [b, -1, tb], [b, 1, tb], [a, 1, ta]); m = 2; for (const s of [-1, 1]) { face([0, s, 0], [a, s, ta - .09], [b, s, tb - .09], [b, s, tb], [a, s, ta]); for (const [h, g] of [[.17, .035]]) { face([0, s, 0], [a, s, ta + h - g], [b, s, tb + h - g], [b, s, tb + h], [a, s, ta + h]); face([0, 0, 1], [a, s * .9, ta + h], [b, s * .9, tb + h], [b, s, tb + h], [a, s, ta + h]); } } }
    for (let i = 0; i <= n; i++) { const x = Math.min(.985, Math.max(.015, i / n)), t = alto(x), w = .012 * 4 / n; for (const s of [-1, 1]) bloco(x - w, x + w, s * .95 - .13, s * .95 + .13, -1.2, t + .22); if (i && i < n) bloco(x - w * .7, x + w * .7, -1, 1, t - .18, t - .09); }
  });
  return { v: new Float32Array(v), faixa };
}

export const PROGRAMAS = [[VFITA, FFITA], [VPONTE, FPONTE]];
export function criarEstradas(F, info) {
  const { gl } = F, fita = F.programa(VFITA, FFITA), pont = F.programa(VPONTE, FPONTE), vias = info.estradas.map(e => tracar(e)); F.preparar(fita); F.preparar(pont);
  // ---------- fitas: 2 vértices por ponto, em blocos de 24 pontos. Os blocos ficam guardados por vizinhança: o que aparece junto na tela sai em poucos desenhos
  const vert = [], ind = [], blocos = Object.fromEntries(NOMES.map(n => [n, []])), pontes = {};
  for (const e of vias) {
    const { p, ac, vaos, solta } = e, fim = ac.at(-1), N = p.length, furo = new Set(vaos.map(v => v[0])), base = vert.length / 7; let bl = null;
    for (let i = 0; i < N; i++) {
      const a = p[Math.max(0, i - (furo.has(i - 1) ? 0 : 1))], b = p[Math.min(N - 1, i + (furo.has(i) ? 0 : 1))], x = b[0] - a[0], y = b[1] - a[1], c = Math.hypot(x, y) || 1, forca = Math.min(1, solta?.[0] ? ac[i] / 6 : 1, solta?.[1] ? (fim - ac[i]) / 6 : 1);
      for (const s of [-1, 1]) vert.push(p[i][0], p[i][1], -y / c, x / c, s, ac[i], forca);
      if (!i || furo.has(i - 1)) { bl = null; continue; }
      if (!bl || bl.n >= 24) { bl = { l: [], n: 0, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }; blocos[e.tipo].push(bl); }
      const k = base + i * 2; bl.l.push(k - 2, k - 1, k, k - 1, k + 1, k); bl.n++; for (const q of [p[i - 1], p[i]]) { bl.x0 = Math.min(bl.x0, q[0] - 1); bl.x1 = Math.max(bl.x1, q[0] + 1); bl.y0 = Math.min(bl.y0, q[1] - 1); bl.y1 = Math.max(bl.y1, q[1] + 1); }
    }
    for (const [i, j] of vaos) {               // a ponte avança um pouco sobre a margem para emendar com a estrada
      const a = p[i], b = p[j], S = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / S * .22, (b[1] - a[1]) / S * .22], pedra = e.tipo === 'principal', n = arcadas(pedra, S);
      (pontes[(pedra ? 'pedra' : 'madeira') + n] ??= []).push([a[0] - d[0], a[1] - d[1], b[0] + d[0], b[1] + d[1], TIPOS[e.tipo].meia * 1.12 + (pedra ? .12 : .04), TIPOS[e.tipo].zoom[0]]);
    }
  }
  const ordem = b => { let x = (b.x0 + b.x1) >> 5, y = (b.y0 + b.y1) >> 5, o = 0; for (let i = 0; i < 8; i++) o |= (x >> i & 1) << 2 * i | (y >> i & 1) << 2 * i + 1; return o; };
  for (const n of NOMES) for (const b of blocos[n].sort((a, b) => ordem(a) - ordem(b))) { b.ini = ind.length; b.qtd = b.l.length; for (const k of b.l) ind.push(k); delete b.l; }
  const vFita = gl.createVertexArray(); gl.bindVertexArray(vFita); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vert), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ind), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
  // ---------- pontes: poucas formas, repetidas em cada travessia
  const G = formas(), vPonte = gl.createVertexArray(); gl.bindVertexArray(vPonte); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, G.v, gl.STATIC_DRAW); for (const [a, n, o] of [[0, 3, 0], [1, 3, 12], [2, 1, 24]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, gl.FLOAT, false, 28, o); }
  const bPonte = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bPonte); const lista = [], tiras = []; for (const k in pontes) { tiras.push([G.faixa[k], lista.length / 6, pontes[k]]); for (const q of pontes[k]) lista.push(...q); } gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lista), gl.STATIC_DRAW); for (const a of [3, 4]) { gl.enableVertexAttribArray(a); gl.vertexAttribDivisor(a, 1); }
  return {
    vias,
    fitas(q) {                                 // chão: primeiro o acostamento de todas, depois o piso, da classe menor para a maior
      const U = fita.U; gl.useProgram(fita.p); q.comum(U); gl.uniform1f(U.uLod, q.lod); gl.uniform1f(U.uFolga, q.folga); gl.bindVertexArray(vFita);
      const vis = NOMES.map((n, i) => { const t = TIPOS[n], op = rampa(...t.zoom, q.z) * q.chega; return op > 0 && { i, op, meia: Math.max(t.meia, t.min / q.z), b: blocos[n].filter(b => q.aparece(b.x0, b.y0, b.x1, b.y1)) }; }).filter(Boolean).reverse();
      for (const beira of [1, 0]) { gl.uniform1f(U.uBeira, beira); for (const c of vis) { gl.uniform1i(U.uTipo, c.i); gl.uniform1f(U.uOpaco, c.op); gl.uniform1f(U.uMeiaL, c.meia);
        for (let i = 0; i < c.b.length;) { const a = c.b[i].ini; let f = a; while (i < c.b.length && c.b[i].ini - f < 1200) { f = c.b[i].ini + c.b[i].qtd; i++; } gl.drawElements(gl.TRIANGLES, f - a, gl.UNSIGNED_INT, a * 4); } } }
    },
    pontes(q, sombra) {
      if (q.z < 1.2 || q.chega < 1) return; const U = pont.U; gl.useProgram(pont.p); q.comum(U); gl.uniform1f(U.uLod, q.lod); gl.uniform1f(U.uFolga, q.folga); gl.uniform1f(U.uSombra, sombra); gl.bindVertexArray(vPonte); gl.bindBuffer(gl.ARRAY_BUFFER, bPonte);
      for (const [f, o, l] of tiras) for (let i = 0; i < l.length; i++) { const b = l[i]; if (q.z < b[5] + .3 || !q.aparece(Math.min(b[0], b[2]) - 2, Math.min(b[1], b[3]) - 2, Math.max(b[0], b[2]) + 2, Math.max(b[1], b[3]) + 2)) continue; let n = 1; gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 24, (o + i) * 24); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 24, (o + i) * 24 + 16); gl.drawArraysInstanced(gl.TRIANGLES, ...f, n); }
    }
  };
}
