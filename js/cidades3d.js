// Cidades em 3D. Cada uma é montada com o que ela tem no banco: rank, população, construções fixas, oficinas, cultura e dono.
// Mudou algo no banco, só aquela cidade é montada de novo. O sorteio parte do id, então a mesma cidade fica sempre igual.
import { CAM, SOL, LUZ, CHAO, PEDRA, rampa } from './glsl.js';
import { criarPecas, criarPisos } from './pecas3d.js';
import { montarCidade, RAIO } from './montagem.js';

// Por ordem do rank (pequena, média, grande, sede, capital): zoom em que começa a aparecer e em que já está inteira
export const ZOOM = [[2.6, 3.4], [2.0, 2.6], [1.5, 2.0], [1.15, 1.55], [.85, 1.15]];
export const aumento = z => Math.max(1, Math.min(2, (7 / z) ** .42));                          // de longe a cidade fica maior que o real, para ser vista

const CABV = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; ${CAM}${SOL}`, CABF = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; ${CAM}${LUZ}`;
const ENTRADA = `layout(location=3) in vec4 a0; layout(location=4) in vec4 a1; layout(location=5) in vec2 a2; layout(location=6) in vec4 aC1; layout(location=7) in vec4 aC2;
uniform float uTempo, uLod, uFolga, uEsc, uNasce[5];`;
// a0 = centro da cidade e posição da peça em relação a ele; a1 = tamanho x, y, z e giro; a2 = altura acima do chão e ordem do rank
const VPECA = `${CABV}
layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in float aMat; ${ENTRADA}
uniform sampler2D uRelevo; uniform float uSombra; out vec3 vN; out vec4 vP; out float vLuz; flat out int vMat; flat out vec4 vA, vB;
void main(){
  float g = uNasce[int(a2.y)]; int mat = int(aMat); vec3 p = aV*a1.xyz, n = normalize(aN/a1.xyz);
  if(mat==3){ float f = aV.x, o = f*6.5-uTempo*5.5+a0.x; p.y += sin(o)*.15*f*a1.x; p.z -= f*f*.16*a1.z; n = normalize(vec3(-cos(o)*.75,1.,.35)); }
  vP = vec4(mat>=5 ? atan(aV.x,aV.y)*a1.x*.5 : abs(aN.x)>abs(aN.y) ? p.y : p.x, p.z, a2.x+p.z, aV.z); vMat = mat; vA = aC1; vB = aC2;
  if(aV.z==0.&&a2.x==0.) p.z = -.45;           // o pé entra no chão, para não flutuar em ladeira
  float c = cos(a1.w), s = sin(a1.w); vec2 b = a0.xy+a0.zw*uEsc, m = b+vec2(p.x*c-p.y*s,p.x*s+p.y*c)*uEsc; float h = alturaEm(b,uLod), z = (a2.x+p.z)*uEsc*g;
  vN = vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z); vLuz = .34+.76*textureLod(uRelevo,b/uMapa,1.).a;
  if(uSombra>0.){ m -= SOL.xy/SOL.z*max(z,0.); gl_Position = projeta(vec3(m,alturaEm(m,uLod)+.02),uFolga); } else gl_Position = projeta(vec3(m,h+z));
}`;
const FPECA = `${CABF}
in vec3 vN; in vec4 vP; in float vLuz; flat in int vMat; flat in vec4 vA, vB; out vec4 saida; uniform float uSombra;
float acaso(vec2 q){ return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); }
float risco(float x, float passo, float larg, float px){ float d = abs(fract(x/passo+.5)-.5)*passo; return (1.-smoothstep(larg*.5,larg*.5+px,d))*clamp(1.6-px/passo*3.2,0.,1.); }
void main(){
  if((vMat==4||vMat==6)&&(uSombra>0.||fract(vP.x/.15+.28)>.56)) discard;
  if(uSombra>0.){ saida = vec4(.05,.02,.04,.38*uSombra); return; }
  vec3 n = normalize(vN), c; if(vMat==3||vMat==4||vMat==6) n *= dot(n,vec3(0.,uCam.z,uCam.w))<0. ? -1. : 1.;          // peças finas: vale a face que se vê
  float px = max(length(fwidth(vP.xy))*.6,1e-4), x = vP.x, z = vP.y;
  if(vMat==2) c = vec3(.34,.235,.16)*(.85+.3*vP.w);
  else if(vMat==3) c = vB.rgb;
  else if(vMat==1){                            // telhado: 0 liso, 1 telha, 2 palha, 3 metal
    int e = int(vB.a*255.+.5); c = vB.rgb; if(n.z<.96){ c *= .84+.26*vP.w;
      if(e==1){ float f = floor(z/.055); c *= 1.-.30*risco(z,.055,.014,px); c *= mix(1.,.86+.26*acaso(vec2(f,floor(x/.06+f*.5))),clamp(1.5-px/.025,0.,1.)); }
      if(e==2) c *= mix(1.,.74+.46*acaso(vec2(floor(x/.028),floor(z/.10))),clamp(1.5-px/.03,0.,1.)); }
    if(e==3) c += pow(max(dot(reflect(-SOL,n),normalize(vec3(0.,.67,.74))),0.),12.)*.55;
  } else {                                     // parede: 0 reboco com janelas, 1 pedra, 2 enxaimel, 3 tábua, 4 lisa
    int e = int(vA.a*255.+.5); c = vA.rgb;
    if(e==1){ float f = floor(z/.075), w = x/.15+mod(f,2.)*.5; c *= mix(1.,.80+.36*acaso(vec2(f,floor(w))),clamp(1.6-px/.035,0.,1.)); c *= 1.-.24*risco(z,.075,.012,px); }
    if(e==2){ float v = max(risco(x,.21,.036,px),risco(z-.02,.235,.034,px)); c = mix(c,vec3(.27,.17,.11),v*.85); }
    if(e==3) c *= mix(1.,.76+.40*acaso(vec2(floor(z/.05),1.)),clamp(1.6-px/.025,0.,1.));
    if(e==0||e==2){ vec2 w = vec2(fract(x/.21)-.5,fract((z-.05)/.235)-.5)*vec2(.21,.235); float j = (1.-smoothstep(.028,.028+px,abs(w.x)))*(1.-smoothstep(.046,.046+px,abs(w.y)))*step(.05,z)*clamp(1.6-px/.04,0.,1.); c = mix(c,vec3(.17,.12,.11),j*.85); }
    c *= mix(.60,1.,smoothstep(-.04,.30,vP.z));
  }
  float l = .50+.10*n.z+.58*max(dot(n,SOL),0.)+.18*max(dot(n,vec3(.25,.80,.55)),0.); saida = vec4(ar(c*l*vLuz),1.);
}`;
// chão da cidade, praças e plantações: pintados sobre o terreno
const VPISO = `${CABV}
layout(location=0) in vec3 aV; ${ENTRADA}
out vec2 vM, vU, vT; flat out int vTipo; flat out vec4 vA, vB; flat out float vG;
void main(){ vec2 p = aV.xy*a1.xy; float c = cos(a1.w), s = sin(a1.w); vM = a0.xy+(a0.zw+vec2(p.x*c-p.y*s,p.x*s+p.y*c))*uEsc; vU = aV.xy; vT = a1.xy; vTipo = int(aV.z); vA = aC1; vB = aC2; vG = uNasce[int(a2.y)]; gl_Position = projeta(vec3(vM,alturaEm(vM,uLod)+.01),uFolga); }`;
const FPISO = `${CABF}${CHAO}${PEDRA}
in vec2 vM, vU, vT; flat in int vTipo; flat in vec4 vA, vB; flat in float vG; out vec4 saida; uniform float uEsc;
void main(){
  float px = pixel(vM), g1 = texture(uDet,vM*.061).b-.5, g2 = texture(uDet,vM*.21+.3).b-.5, a; vec3 c = vA.rgb;
  if(vTipo==0){ float r = length(vU), duro = vB.a; a = 1.-smoothstep(mix(.62,.90,duro),mix(1.,.97,duro)+px*.5,r+g1*mix(.55,.08,duro)); c *= 1.+g1*.30+g2*.22;
    if(duro>.5) c *= calcada(vU*vT,px)/CALCADA; a *= vA.a; }
  else { vec2 e = (.5-abs(vU))*vT; float b = min(e.x,e.y)+g1*.10; a = smoothstep(0.,.04+px,b); float s = .5+.5*sin(vU.y*vT.y*6.2832/.085); c = mix(c,vB.rgb,s*clamp(1.5-px/.03,0.,1.)*.75+.12); c *= 1.+g1*.35+g2*.2; c = mix(vec3(.30,.32,.18),c,smoothstep(.02,.07+px,b)); a *= vA.a*smoothstep(2.6,4.2,uZoom); }
  saida = vec4(ar(c*luzChao(vM)*1.06),a*vG);
}`;
// fumaça: seis bolas por chaminé, que sobem, crescem e somem
const VFUMO = `${CABV}
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; uniform float uTempo, uLod, uEsc, uNasce[5]; out vec2 vK; out float vA; flat out float vF;
void main(){
  int i = gl_VertexID/6, q = gl_VertexID%6; vK = vec2(q==1||q==2||q==4?1.:-1.,q==2||q==4||q==5?1.:-1.); float g = uNasce[int(a1.z)], t = fract(uTempo*.15+a1.y+float(i)/6.), f = a1.w; vec2 b = a0.xy+a0.zw*uEsc;
  vec3 p = vec3(b+(vec2(.62,.30)*t*t*1.5+vec2(sin(t*9.+a1.y*40.),cos(t*7.+a1.y*30.))*.05*t)*uEsc, alturaEm(b,uLod)+(a1.x+t*(.75+.35*f))*uEsc*g);
  gl_Position = projeta(p); gl_Position.xy += vK*mix(.05,.27,sqrt(t))*(.7+.3*f)*uEsc*uCam.y/uMeia; vA = (1.-t)*smoothstep(0.,.12,t)*min(f,1.2)*.55*g; vF = f;
}`;
const FFUMO = `${CABF}
in vec2 vK; in float vA; flat in float vF; out vec4 saida; void main(){ float d = dot(vK,vK); if(d>1.) discard; saida = vec4(ar(mix(vec3(.88,.85,.82),vec3(.36,.33,.33),clamp(vF-1.,0.,1.))*(1.+.14*vK.y)),vA*(1.-d)*(1.-d*.3)); }`;

const BYTES = 48;                              // por peça: 10 números e 2 cores
export const PROGRAMAS = [[VPECA, FPECA], [VPISO, FPISO], [VFUMO, FFUMO]];
export function criarCidades(F, info, jogo, vias) {
  const { gl } = F, B = jogo.base, P = criarPecas(), Q = criarPisos(), prog = F.programa(VPECA, FPECA), piso = F.programa(VPISO, FPISO), fumo = F.programa(VFUMO, FFUMO); for (const p of [prog, piso, fumo]) F.preparar(p);
  // ---------- pontos das estradas a cada 0,25 px, em células de 8 px: servem para não construir em cima delas
  const cel = new Map(); for (const e of vias) for (let i = 1; i < e.p.length; i++) { const [ax, ay] = e.p[i - 1], [bx, by] = e.p[i], c = Math.hypot(bx - ax, by - ay) || 1e-6, n = Math.ceil(c / .25); for (let k = 0; k < n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n, q = (y >> 3) * 4096 + (x >> 3); let l = cel.get(q); if (!l) cel.set(q, l = []); l.push(x, y, (bx - ax) / c, (by - ay) / c, e.meia); } }
  const viasPerto = (x, y, r) => { const o = []; for (let j = (y - r) >> 3; j <= (y + r) >> 3; j++) for (let i = (x - r) >> 3; i <= (x + r) >> 3; i++) { const l = cel.get(j * 4096 + i); if (l) for (let k = 0; k < l.length; k += 5) { const a = l[k] - x, b = l[k + 1] - y; if (a * a + b * b < r * r) o.push([a, b, l[k + 2], l[k + 3], l[k + 4]]); } } return o; };

  const geo = (p, atr) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, p, gl.STATIC_DRAW); for (const [a, n, pas, o] of atr) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, gl.FLOAT, false, pas, o); } for (let a = 3; a < 8; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribDivisor(a, 1); } return v; };
  const vPeca = geo(P.v, [[0, 3, 28, 0], [1, 3, 28, 12], [2, 1, 28, 24]]), vPiso = geo(Q.v, [[0, 3, 12, 0]]), vFumo = gl.createVertexArray(); gl.bindVertexArray(vFumo); for (const a of [0, 1]) { gl.enableVertexAttribArray(a); gl.vertexAttribDivisor(a, 1); }
  const bInst = gl.createBuffer(), bFumo = gl.createBuffer(), bSolto = gl.createBuffer();
  const aponta = o => { gl.vertexAttribPointer(3, 4, gl.FLOAT, false, BYTES, o); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, BYTES, o + 16); gl.vertexAttribPointer(5, 2, gl.FLOAT, false, BYTES, o + 32); gl.vertexAttribPointer(6, 4, gl.UNSIGNED_BYTE, true, BYTES, o + 40); gl.vertexAttribPointer(7, 4, gl.UNSIGNED_BYTE, true, BYTES, o + 44); };
  const empacota = l => { const b = new ArrayBuffer(l.length * BYTES), f = new Float32Array(b), u = new Uint32Array(b); l.forEach((q, i) => { for (let k = 0; k < 10; k++) f[i * 12 + k] = q[k]; u[i * 12 + 10] = q[10]; u[i * 12 + 11] = q[11]; }); return u; };

  // ---------- cidades prontas, guardadas até algo nelas mudar
  const prontas = new Map(); let faltou = 0, versao = -1, ofic = {}, feito = '', tiras = {}, nFumo = 0, total = 0;
  function pronta(c, pode = true) {              // sem tempo neste quadro (pode = false): devolve a versão que houver
    const dono = jogo.T.faccao[jogo.T.entidade[jogo.T.provincia[c.id].entidade_id].faccao_id], of = ofic[c.id] ?? [], k = [c.rank, c.fixas, dono?.cor, Math.round(Math.log2(Math.max(c.populacao, 500)) * 3), ...of.map(x => x.receita_id + ':' + x.nivel)].join('|'); let p = prontas.get(c.id); if (p?.k === k) return p; if (!pode) { faltou++; return p; }
    const m = montarCidade({ c, dono, oficinas: of.map(x => ({ nome: B.tipo[B.receita[x.receita_id].construcao_tipo_id].nome, nivel: x.nivel })), prov: B.prov[c.id], bem: jogo.T.provincia[c.id].bem, ordem: B.rank[c.rank].ordem, sitio: info.sitios[c.id - 1], viasPerto, molhado: F.molhado, mar: F.mar, ermo: F.ermo });
    const junta = f => Object.fromEntries(Object.entries(m.pecas).map(([t, l]) => [t, empacota(l.filter(q => f(q, t)))]));
    p = { k, peca: junta(() => true), resumo: junta((q, t) => t !== 'bandeira' && Math.max(q[4], q[5]) > .22), piso: empacota(m.pisos), campo: empacota(m.campos), praca: empacota(m.pracas), fumo: m.fumo }; prontas.set(c.id, p); return p;
  }
  const renova = () => { if (versao !== jogo.versao) { versao = jogo.versao; ofic = {}; for (const k of jogo.lista('construcao')) (ofic[k.cidade_id] ??= []).push(k); } };
  let juntou = 0, atrasada = false;
  function juntar(q) {                         // só as cidades que aparecem na tela vão para a placa de vídeo, montadas aos poucos: até 5 ms por quadro
    renova();
    const e = aumento(q.z), l = jogo.porRank.filter(c => { const o = B.rank[c.rank].ordem, s = info.sitios[c.id - 1], m = RAIO[c.rank] * 1.9 * e; return q.z > ZOOM[o][0] && q.aparece(s[0] - m, s[1] - m, s[0] + m, s[1] + m); });
    const longe = q.z < 6, k = versao + '|' + longe + l.map(c => c.id).join(); if (k === feito && !atrasada) return; const t0 = performance.now(); faltou = 0; const ps = l.map(c => pronta(c, performance.now() - t0 < 5)).filter(Boolean);
    if (faltou && k === feito && t0 - juntou < 130) return; atrasada = faltou > 0; feito = k; juntou = t0; const grupos = [...P.nomes.map(n => [longe ? 'resumo' : 'peca', n]),          // de longe, sem chaminés, colunas e barris
      ['piso'], ['campo'], ['praca']];
    total = 0; tiras = {}; const tudo = []; for (const [g, n] of grupos) { const a = total; for (const p of ps) { const d = n ? p[g][n] : p[g]; if (d?.length) { tudo.push(d); total += d.length / 12; } } tiras[n ?? g] = [a * BYTES, total - a]; }
    const b = new Uint32Array(total * 12); let o = 0; for (const d of tudo) { b.set(d, o); o += d.length; } gl.bindBuffer(gl.ARRAY_BUFFER, bInst); gl.bufferData(gl.ARRAY_BUFFER, b, gl.DYNAMIC_DRAW);
    const fu = ps.flatMap(p => p.fumo); nFumo = fu.length / 8; gl.bindBuffer(gl.ARRAY_BUFFER, bFumo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fu), gl.DYNAMIC_DRAW);
  }
  const liga = (p, q) => { const U = p.U; gl.useProgram(p.p); q.comum(U); gl.uniform1f(U.uLod, q.lod); gl.uniform1f(U.uFolga, q.folga); gl.uniform1f(U.uEsc, aumento(q.z)); gl.uniform1fv(U['uNasce[0]'], ZOOM.map(([a, b]) => rampa(a, b, q.z) * q.chega)); };
  const desenhaPiso = (q, forma, tira) => { const [o, n] = tiras[tira] ?? []; if (!n) return; liga(piso, q); gl.bindVertexArray(vPiso); gl.bindBuffer(gl.ARRAY_BUFFER, bInst); aponta(o); gl.drawArraysInstanced(gl.TRIANGLES, ...Q.faixa[forma], n); };
  // ---------- carroças: poucas peças, refeitas a cada quadro
  let soltas = [];
  return {
    get pecas() { return total; }, juntar,
    sitio: id => info.sitios[id - 1],
    chao(q) { if (q.z > 2.6) desenhaPiso(q, 'campo', 'campo'); desenhaPiso(q, 'disco', 'piso'); },
    pracas(q) { desenhaPiso(q, 'disco', 'praca'); },
    pecasVivas(q, sombra) { liga(prog, q); gl.uniform1f(prog.U.uSombra, sombra); gl.bindVertexArray(vPeca); gl.bindBuffer(gl.ARRAY_BUFFER, bInst); for (const n of P.nomes) { const [o, k] = tiras[n] ?? []; if (k) { aponta(o); gl.drawArraysInstanced(gl.TRIANGLES, ...P.faixa[n], k); } } },
    poeCarrocas(q, lista) { const g = { caixa: [], casa: [] }, e = aumento(q.z); for (const { x, y, dx, dy, z, cor } of lista) { const a = Math.atan2(dy, dx), poe = (t, u, v, sx, sy, sz, c1, c2, h) => g[t].push([x, y, (dx * u - dy * v), (dy * u + dx * v), sx, sy, sz, a, h + z / e, 4, c1, c2]); poe('caixa', -.12, 0, .36, .20, .09, 0x03365a7a, 0x00365a7a, .06); poe('casa', -.12, 0, .34, .21, .22, cor, cor, .12); poe('caixa', .24, 0, .20, .08, .12, 0x04253a52, 0x00304a66, .07); poe('caixa', .35, 0, .07, .06, .10, 0x04253a52, 0x00304a66, .15); } soltas = lista.length ? Object.entries(g).map(([t, l]) => [t, empacota(l)]) : []; },
    carrocas(q, sombra) {
      if (!soltas.length) return; liga(prog, q); gl.uniform1f(prog.U.uSombra, sombra); gl.bindVertexArray(vPeca); gl.bindBuffer(gl.ARRAY_BUFFER, bSolto);
      for (const [t, d] of soltas) { gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); aponta(0); gl.drawArraysInstanced(gl.TRIANGLES, ...P.faixa[t], d.length / 12); }
    },
    fumaca(q) { if (!nFumo || q.z < 4) return; liga(fumo, q); gl.bindVertexArray(vFumo); gl.bindBuffer(gl.ARRAY_BUFFER, bFumo); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, nFumo); }
  };
}
