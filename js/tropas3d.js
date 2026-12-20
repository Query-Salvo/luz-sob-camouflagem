// Exércitos em 3D. Cada tipo de unidade é uma malha só (unidades.js), repetida para cada soldado. O passo, as rodas, os remos e as bandeiras se movem na placa de vídeo.
import { CAM, SOL, LUZ } from './glsl.js';
import { PASSO } from './malha.js';
import { UNIDADES, malhaDe, formacao } from './unidades.js';

export const ENTRADA = `layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aA; layout(location=4) in float aK;
layout(location=5) in vec4 a0; layout(location=6) in vec4 a1; layout(location=7) in vec4 aT; uniform float uTempo;`;
// a0 = lugar (x, y), giro e tamanho; a1 = atraso, quanto anda (0 a 1), ritmo do passo e, no último, 1 = navio ou −altura da base onde pisa; aT = cor da facção
export const ANIMA = `
vec3 anima(inout vec3 n){
  vec3 p = aV; float f = uTempo*a1.z+a1.x, g = a1.y, t = uTempo+a1.x; int k = int(aK+.5);
  if(k==0) p.z += aA.z*abs(sin(f))*g;
  else if(k==1||k==2){ float a = k==1 ? aA.z*sin(f+aA.w)*g : -f*.55*g, c = cos(a), s = sin(a); p.xz = aA.xy+mat2(c,s,-s,c)*(p.xz-aA.xy); n.xz = mat2(c,s,-s,c)*n.xz; if(k==1) p.z += .02*g*abs(sin(f)); }
  else if(k==3){ float o = aA.x*6.-t*5.5; p.y += sin(o)*aA.z*.45*aA.x; p.z -= aA.x*aA.x*aA.z*.18*(1.+.4*sin(o*.7)); n = normalize(vec3(n.x-cos(o)*.55*aA.x,n.y,n.z)); }
  else if(k==4){ float a = .34*sin(f)*g, b = (.16*cos(f)*g-.02)*aA.z, c = cos(a), s = sin(a)*aA.z; vec3 q = p-vec3(aA.x,aA.y,aA.w); q.xy = vec2(q.x*c+q.y*s,-q.x*s+q.y*c); q.yz = vec2(q.y*cos(b)-q.z*sin(b),q.y*sin(b)+q.z*cos(b)); p = q+vec3(aA.x,aA.y,aA.w); }
  if(a1.w>0.){ float r = sin(t*1.1)*.035, u = sin(t*.8+1.)*.022; p.y -= p.z*r; p.z += p.y*r+p.x*u+sin(t*1.3)*.012; }          // balanço do mar
  p.z += max(-a1.w,0.); return p;
}
vec3 tinta(){ int m = int(aC.a*255.+.5); return m==2 ? aT.rgb*aC.rgb*2. : m==3 ? mix(aT.rgb,vec3(.95,.90,.78),.66)*aC.rgb*1.6 : aC.rgb; }`;
export const PINTA = `
vec3 pinta(vec3 nn, vec3 cor, float mat, float z, vec3 olho){
  vec3 n = normalize(nn); if(dot(n,olho)<-.05) n = -n; if(mat>3.5) return cor*1.25;
  float l = .48+.10*n.z+.50*max(dot(n,SOL),0.)+.46*max(dot(n,normalize(vec3(.35,.80,.50))),0.); vec3 c = cor*l*mix(.72,1.,smoothstep(-.02,.42,z));
  if(mat>.5&&mat<1.5){ vec3 r = reflect(-olho,n); c = c*.92+vec3(1.,.97,.90)*(pow(max(dot(r,SOL),0.),14.)*.22+.10*smoothstep(.1,.9,r.z)); } return c;
}`;
const VERT = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; ${CAM}${SOL}${ENTRADA}
uniform float uLod, uFolga, uSombra, uDeita; out vec3 vN, vC; out float vZ; flat out float vM;${ANIMA}
void main(){
  vec3 n = aN, p = anima(n)*a0.w; float c = cos(a0.z), s = sin(a0.z); vec2 d = vec2(p.x*c-p.y*s,p.x*s+p.y*c), m = a0.xy+d; float h = a1.w>0. ? .05 : alturaEm(a0.xy,uLod);
  vN = vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z); vC = tinta(); vZ = aV.z; vM = floor(aC.a*255.+.5);
  if(uSombra>0.){ m -= SOL.xy/SOL.z*max(p.z,0.); gl_Position = projeta(vec3(m,(a1.w>0. ? 0. : alturaEm(m,uLod))+.02),uFolga); return; }
  // de longe a câmera olha quase de cima: a figura se deita para trás, para continuar sendo vista de frente
  float e = cos(uDeita), o = sin(uDeita); gl_Position = projeta(vec3(m.x,a0.y+d.y*e-p.z*o,h+p.z*e+d.y*o),uFolga+a0.w*o*2.2);
}`;
const FRAG = `#version 300 es
precision highp float; precision highp sampler2D; ${CAM}${LUZ}${PINTA}
in vec3 vN, vC; in float vZ; flat in float vM; out vec4 saida; uniform float uSombra;
void main(){ if(uSombra>0.){ saida = vec4(.05,.02,.04,.40*uSombra); return; } saida = vec4(ar(pinta(vN,vC,vM,vZ,vec3(0.,uCam.z,uCam.w))),1.); }`;
// anel no chão: mostra de quem é o grupo e qual exército está escolhido
const VANEL = `#version 300 es
precision highp float; precision highp sampler2D; ${CAM}
layout(location=0) in vec2 aV; uniform vec4 uOnde; uniform float uLod, uFolga; out vec2 vU;
void main(){ vU = aV; vec2 m = uOnde.xy+aV*uOnde.z; gl_Position = projeta(vec3(m,(uOnde.w>0. ? 0. : alturaEm(m,uLod))+.01),uFolga); }`;
const FANEL = `#version 300 es
precision highp float; precision highp sampler2D; ${CAM}${LUZ}
in vec2 vU; out vec4 saida; uniform vec4 uCor; uniform float uTempo;
void main(){ float r = length(vU), px = fwidth(r), esc = uCor.a, b = smoothstep(.84-px,.84+px,r)*(1.-smoothstep(.95-px,.95+px,r)), d = 1.-smoothstep(.95-px,.95+px,r); float fora = smoothstep(.95-px,.95,r)*(1.-smoothstep(1.-px,1.,r)); vec3 c = mix(mix(uCor.rgb*.42,mix(uCor.rgb,vec3(.98,.94,.85),.55),b),vec3(1.,.83,.37),esc*b); saida = vec4(ar(c*(1.-fora)),max(max(b*mix(.92,.75+.25*sin(uTempo*5.),esc),d*.42),fora*.7)); }`;

export const ligaMalha = (gl, b) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [a, n, t, o] of [[0, 3, gl.FLOAT, 0], [1, 3, gl.FLOAT, 12], [2, 4, gl.UNSIGNED_BYTE, 24], [3, 4, gl.FLOAT, 28], [4, 1, gl.FLOAT, 44]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, t, t !== gl.FLOAT, PASSO, o); } };
export const ligaCopias = gl => { for (const [a, n, t, o] of [[5, 4, gl.FLOAT, 0], [6, 4, gl.FLOAT, 16], [7, 4, gl.UNSIGNED_BYTE, 32]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, t, t !== gl.FLOAT, 36, o); gl.vertexAttribDivisor(a, 1); } };
export const RITMO = { Infantaria: 7.2, Cavalaria: 8.6, Artilharia: 5, Naval: 2.1 };
export const corNum = h => { const n = parseInt(h.slice(1), 16); return (n >> 16 & 255 | n & 0xff00 | (n & 255) << 16 | 0xff000000) >>> 0; };
// junta as cópias de cada malha: itens = { modelo, figuras, x, y, ang, esc, anda, cor, semente }
export function copias(itens) {
  const g = new Map(); for (const i of itens) { const c = Math.cos(i.ang), s = Math.sin(i.ang), t = UNIDADES[i.modelo].tipo, mar = t === 'Naval' ? 1 : 0; i.figuras.forEach(([id, fx, fy, k, pe = 0], n) => { let l = g.get(id); if (!l) g.set(id, l = []); l.push([i.x + (fx * c - fy * s) * i.esc, i.y + (fx * s + fy * c) * i.esc, i.ang, i.esc * k, (i.semente ?? 0) * 1.7 + Math.sin(n * 5.3) * (t === 'Infantaria' ? .5 : 1.6), mar ? Math.max(.45, i.anda) : i.anda, RITMO[t], mar || -pe, i.cor]); }); }
  return [...g].map(([id, l]) => { const b = new ArrayBuffer(l.length * 36), f = new Float32Array(b), u = new Uint32Array(b); l.forEach((q, i) => { for (let k = 0; k < 8; k++) f[i * 9 + k] = q[k]; u[i * 9 + 8] = q[8]; }); return { id, b, n: l.length }; });
}

// ---------- no mapa. Tamanho em px do mapa; min = altura mínima de um soldado em px da tela
const TAM = { soldado: { mapa: 2.0, min: 33 }, grupo: { mapa: 1.05, min: 18 }, longe: { mapa: 1.05, min: 24 } }, guardadas = new Map();
export const LONGE = 5; // abaixo deste zoom o grupo aparece resumido: menos figuras, maiores
export const tamanho = (grupo, z, modelo) => { const t = TAM[!grupo ? 'soldado' : z < LONGE ? 'longe' : 'grupo']; const f = UNIDADES[modelo].tipo === 'Infantaria' ? .86 : .62; return Math.max(t.mapa, t.min / z) * f * (UNIDADES[modelo].tipo === 'Naval' ? (grupo ? .70 : .85) : 1); };
export function figurasDe(modelo, grupo, n, longe = false) { const f = formacao(modelo, grupo, n, longe), k = modelo + grupo + f.length; let p = guardadas.get(k); if (!p) guardadas.set(k, p = { figuras: f, raio: Math.max(...f.map(q => Math.hypot(q[1], q[2]) + ({ Naval: 1.2, Cavalaria: .55, Artilharia: 1 }[UNIDADES[q[0]]?.tipo] ?? .3))) }); return p; }
export const PROGRAMAS = [[VERT, FRAG], [VANEL, FANEL]];
export function criarTropas({ gl, programa, preparar }) {
  const P = programa(VERT, FRAG), A = programa(VANEL, FANEL); preparar(P); preparar(A); const bInst = gl.createBuffer(), malhas = new Map(); let grupos = [], itens = [];
  const malha = id => { let m = malhas.get(id); if (!m) { const { dados, n } = malhaDe(id), v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW); ligaMalha(gl, b); malhas.set(id, m = { v, n }); } return m; };
  const vAnel = gl.createVertexArray(), disco = []; gl.bindVertexArray(vAnel); for (let r = 0; r < 3; r++) for (let i = 0; i < 28; i++) { const Q = (a, k) => [a / 3 * Math.cos(k / 14 * Math.PI), a / 3 * Math.sin(k / 14 * Math.PI)], [a, b, c, d] = [Q(r, i), Q(r, i + 1), Q(r + 1, i + 1), Q(r + 1, i)]; disco.push(...a, ...c, ...d); if (r) disco.push(...a, ...b, ...c); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(disco), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return {
    get vertices() { return grupos.reduce((s, g) => s + malha(g.id).n * g.n, 0); },
    poe(q, lista) { itens = lista.filter(i => { const r = i.raio * i.esc + i.esc * 2.5; return q.aparece(i.x - r, i.y - r, i.x + r, i.y + r); }); grupos = copias(itens); const falta = grupos.find(g => !malhas.has(g.id)); if (falta) { malha(falta.id); grupos = grupos.filter(g => malhas.has(g.id)); } },          // um modelo novo por quadro
    aneis(q) { const l = itens.filter(i => i.sel || i.grupo); if (!l.length) return; const U = A.U; gl.useProgram(A.p); q.comum(U); gl.uniform1f(U.uLod, q.lod); gl.bindVertexArray(vAnel); for (const i of l) { const r = Math.max(i.raio * i.esc * 1.06, i.sel ? i.esc * .75 : 0); gl.uniform1f(U.uFolga, q.folga + r * .4); gl.uniform4f(U.uOnde, i.x, i.y, r, UNIDADES[i.modelo].tipo === 'Naval' ? 1 : 0); gl.uniform4f(U.uCor, (i.cor & 255) / 255, (i.cor >> 8 & 255) / 255, (i.cor >> 16 & 255) / 255, i.sel ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, disco.length / 2); } },
    desenha(q, sombra) {
      if (!grupos.length) return; const U = P.U; gl.useProgram(P.p); q.comum(U); gl.uniform1f(U.uLod, q.lod); gl.uniform1f(U.uFolga, q.folga); gl.uniform1f(U.uSombra, sombra); gl.uniform1f(U.uDeita, q.deita);
      for (const g of grupos) { const m = malha(g.id); gl.bindVertexArray(m.v); gl.bindBuffer(gl.ARRAY_BUFFER, bInst); gl.bufferData(gl.ARRAY_BUFFER, g.b, gl.DYNAMIC_DRAW); ligaCopias(gl); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, g.n); }
    }
  };
}
