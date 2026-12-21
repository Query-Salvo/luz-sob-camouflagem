// Camada de baixo: o mapa em 3D, desenhado pela placa de vídeo (WebGL2).
// O terreno é uma malha com altura real. Cada ponto lê o ID da província e busca a cor numa paleta: mudar de modo ou de dono só troca a paleta.
// As bordas saem de distâncias contínuas (dist, rio), por isso ficam lisas em qualquer zoom.
import { CAM, SOL, LUZ, rampa } from './glsl.js';
import { criarEstradas, TIPOS, PROGRAMAS as ESTRADAS } from './estradas3d.js';
import { criarTropas, PROGRAMAS as TROPAS } from './tropas3d.js';
import { criarCidades, PROGRAMAS as CIDADES } from './cidades3d.js';
import { RAIO } from './montagem.js';

const VERT = `#version 300 es
precision highp float; precision highp sampler2D; ${CAM}
layout(location=0) in vec2 aTile; uniform float uPasso, uLod; out vec3 vM;
void main(){ vec2 g = vec2(gl_VertexID%33, gl_VertexID/33), m = (aTile+g)*uPasso; vM = vec3(m,alturaEm(m,uLod)); gl_Position = projeta(vM); }`;
const FRAG = `#version 300 es
precision highp float; precision highp int; precision highp usampler2D; precision highp sampler2D; ${CAM}${LUZ}
in vec3 vM; out vec4 saida;
uniform usampler2D uIds; uniform sampler2D uDist, uCosta, uRio, uFluxo, uRelevo, uPaleta, uDono, uBrilho, uGrupo, uRuido, uDet;
uniform float uTempo, uMistura, uNuvens, uFronteira; uniform int uSel, uFoco; uniform ivec4 uClasse; // mar, lago, rio, ermo
vec3 agua; vec4 rel, ter; vec3 det; float luz, t, colado;
bool molhado(int id){ return id==uClasse.x||id==uClasse.y; }
vec3 chao(int id){
  if(molhado(id)) return agua;
  float gr = det.z*2.-1.;
  if(id==uClasse.w){ vec3 c = mix(vec3(.150,.132,.136),vec3(.235,.212,.212),clamp(.5+gr*.8,0.,1.)); c = mix(c, vec3(.46,.43,.42), smoothstep(.45,.85,ter.b+gr*.12)*.75); return mix(c,vec3(.36,.33,.315)*(1.+gr*.5),colado*.5)*luz*1.12; }
  vec4 c = mix(texelFetch(uPaleta,ivec2(id,0),0),texelFetch(uPaleta,ivec2(id,1),0),uMistura);
  vec3 solo = mix(rel.rgb, vec3(.50,.45,.40), smoothstep(.30,.75,ter.a+gr*.22)*.6); solo = mix(solo, vec3(.93,.94,.96), smoothstep(.55,.72,ter.b+gr*.07)*.85);
  vec3 r = mix(solo, c.rgb, c.a*(.93-.10*smoothstep(1.5,6.,uZoom)-.28*smoothstep(8.,20.,uZoom)));          // bem de perto aparece mais o chão de verdade
  r *= (1.+gr*.16)*luz;
  return mix(r, vec3(1.,.93,.70), texelFetch(uBrilho,ivec2(id,0),0).r*.75);
}
void main(){
  vec2 m = vM.xy, uv = m/uMapa; t = uTempo; float px = max(length(vec2(length(dFdx(m)),length(dFdy(m))))*.707, 1e-4);
  bool fora = any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)));
  vec3 olho = normalize(uCentro+vec3(0.,uCam.x*uCam.z,uCam.x*uCam.w)-vM);
  rel = fora ? vec4(.6,.6,.5,1.) : texture(uRelevo,uv); ter = fora ? vec4(.5,.5,0.,0.) : texture(uTerreno,uv);
  // ---- de quem é este ponto: soma as distâncias dos 4 vizinhos; a borda é onde a diferença dá zero
  int id = uClasse.x, id2 = -1; float d = 8.;
  if(!fora){
    ivec2 tam = textureSize(uIds,0); vec2 st = uv*vec2(tam)-.5, f = fract(st); ivec2 b = ivec2(floor(st)), mx = tam-1; ivec4 q; vec4 ds;
    ivec2 p0 = clamp(b,ivec2(0),mx), p3 = clamp(b+1,ivec2(0),mx);
    q = ivec4(texelFetch(uIds,p0,0).r, texelFetch(uIds,ivec2(p3.x,p0.y),0).r, texelFetch(uIds,ivec2(p0.x,p3.y),0).r, texelFetch(uIds,p3,0).r);
    ds = vec4(texelFetch(uDist,p0,0).r, texelFetch(uDist,ivec2(p3.x,p0.y),0).r, texelFetch(uDist,ivec2(p0.x,p3.y),0).r, texelFetch(uDist,p3,0).r)*7.97+.02;
    vec4 w = vec4((1.-f.x)*(1.-f.y), f.x*(1.-f.y), (1.-f.x)*f.y, f.x*f.y)*ds;
    if(q.x==q.y&&q.x==q.z&&q.x==q.w){ id = q.x; d = w.x+w.y+w.z+w.w; }
    else { float a = -99., a2 = -99.; for(int k=0;k<4;k++){ int c = q[k]; if(c==id&&a>-99.||c==id2) continue; float v = dot(w, vec4(equal(q,ivec4(c)))*2.-1.); if(v>a){ a2 = a; id2 = a>-99. ? id : -1; a = v; id = c; } else if(v>a2){ a2 = v; id2 = c; } } d = max((a-a2)*.5,0.); }
  }
  bool mar = molhado(id), mar2 = id2>=0&&molhado(id2); float cobre = id2<0 ? 1. : clamp(.5+d/px,0.,1.);
  float rr = fora ? -6. : (texture(uRio,uv).r*255.-128.)/20., foz = 1.-smoothstep(-2.5,-.3,rr), rio = mar ? -6. : rr, crio = clamp(.5+rio/px,0.,1.);
  // ---- luz: relevo + grão fino do chão, que só aparece de perto
  float perto = smoothstep(1.6,5.,uZoom); vec3 d1 = texture(uDet,m*.0137).rgb, d2 = texture(uDet,m*.061+.37).rgb; det = mix(d1,mix(d1,d2,.55),perto);
  colado = smoothstep(9.,18.,uZoom); vec3 d3 = vec3(.5); if(colado>0.){ d3 = texture(uDet,m*.29+.11).rgb; det.z = mix(det.z,d3.z,colado*.45); }
  float rugoso = id==uClasse.w ? 1.5 : .45+1.1*ter.a; vec3 N = vec3(ter.rg*2.-1., 0.); N.xy += ((d1.xy-.5)*.5+(d2.xy-.5)*.75*perto*(1.-colado*.35)+(d3.xy-.5)*.55*colado)*rugoso*(1.-crio); N.z = sqrt(max(1.-dot(N.xy,N.xy),.08)); N = normalize(N);
  luz = clareia((.42+.62*max(dot(N,SOL),0.)/SOL.z)*(.30+.80*rel.a));
  // ---- água
  agua = vec3(.5,.05,.08);
  if(mar||mar2||crio>0.){
    vec2 o1 = texture(uDet,m*.011+vec2(t*.0030,t*.0017)).xy-.5, o2 = texture(uDet,m*.037-vec2(t*.0050,-t*.0032)).xy-.5; float n2 = texture(uRuido,m*.006+t*.001).r;
    vec3 Na = normalize(vec3((o1*.7+o2*.6)*(mar ? .35+.25*perto : .30),1.)); float br = pow(max(dot(Na,normalize(SOL+olho)),0.),90.), fr = pow(1.-max(dot(Na,olho),0.),3.);
    float cd = mar ? mix(d, fora ? 64. : texture(uCosta,uv).r*63.75, fora ? 1. : smoothstep(3.,6.,d)) : 0.;
    agua = mix(vec3(.640,.072,.100), vec3(.400,.028,.058), smoothstep(0.,60.,cd)); agua *= .82+.36*n2+dot(o1+o2,vec2(-.28,-.30))*(mar?1.:.35); agua += vec3(1.,.62,.52)*br*(mar?.16:.05) + vec3(.30,.09,.09)*fr*(mar?1.:.4);
    float crista = sin(cd*.95-t*1.1+n2*16.+o1.x*5.); agua += vec3(.36,.17,.15)*smoothstep(.55,1.,crista)*exp(-cd/6.)*.8*foz;
    if(mar) agua += vec3(.42,.22,.19)*(1.-smoothstep(.25,.9+.35*sin(t*.9+n2*20.),cd))*foz;
  }
  vec3 cor = chao(id); if(cobre<1.) cor = mix(chao(id2),cor,cobre);
  // ---- linhas: província, facção, seleção
  if(!mar){
    float longe = smoothstep(.7,3.,uZoom), fina = smoothstep(5.,22.,uZoom), lg = max(mix(.16,.06,fina),.75*px); cor = mix(cor, vec3(.12,.08,.07), (1.-smoothstep(lg*.5,lg*.5+px,d))*mix(mix(.16,.60,longe),.45,fina));
    if(id!=uClasse.w){
      float dd = texture(uDono,uv).r*15.94; cor *= 1.-uFronteira*.36*(1.-.65*fina)*exp(-dd/2.4);
      float divisa = 1.-smoothstep(.7,1.2,dd-d); if(divisa>0.){ float lf = max(mix(.36,.10,fina),1.1*px); cor = mix(cor, vec3(.07,.035,.035), uFronteira*(1.-smoothstep(lf-px*.5,lf+px*.5,d))*.92*divisa); }
    }
    if(id==uFoco) cor = cor*1.16+.04;
    // país ou domínio selecionado (1º e 2º clique): clareia por dentro e contorna por fora
    float gA = texelFetch(uGrupo,ivec2(id,0),0).r, gB = id2>=0 ? texelFetch(uGrupo,ivec2(id2,0),0).r : gA;
    if(gA<.5 && texelFetch(uGrupo,ivec2(textureSize(uGrupo,0).x-1,0),0).r>.5) cor *= .62;          // o resto do mundo apaga um pouco
    if(gA>.5){ float pulso=.5+.5*sin(t*2.4); cor = mix(cor*1.10+.04, vec3(1.,.86,.48), .16+.05*pulso); if(gB<.5){ float l3=max(mix(1.1,.22,fina),3.2*px); cor = mix(cor, mix(vec3(1.,.74,.18),vec3(1.,.95,.70),pulso), 1.-smoothstep(l3-px,l3,d)); } }
    if(id==uSel){ float pulso=.5+.5*sin(t*3.2), l2=max(mix(.5,.12,fina),2.2*px); cor = cor*1.07+.03; cor += vec3(.30,.20,.04)*exp(-d/mix(1.6,.5,fina))*.7; cor = mix(cor, mix(vec3(1.,.78,.26),vec3(1.,.95,.72),pulso), 1.-smoothstep(l2-px,l2,d)); }
    // ---- rio por cima, com margem escura e corrente
    if(rio>-2.){
      cor *= 1.-.42*smoothstep(-1.4,0.,rio);
      if(crio>0.){ vec2 fv = texture(uFluxo,uv).rg*2.-1.; float fase = atan(fv.y,fv.x), r1 = texture(uRuido,m*.02).r*9.; float corr = .5+.5*sin(fase*2.-t*1.7+r1+rio*1.5);
        vec3 cr = agua*(.80+.30*smoothstep(0.,1.6,rio))*(.55+.5*rel.a)+vec3(.15,.055,.05)*corr*corr*smoothstep(.1,1.3,rio); cr += vec3(.22,.10,.09)*(1.-smoothstep(0.,max(.22,px),rio)); cor = mix(cor,cr,crio); }
    }
  }
  if(uNuvens>.001){
    vec2 q = m*.0042+vec2(t*.0065,t*.0022); float w1 = texture(uRuido,q*.22).r*.12; float nv = smoothstep(.50,.80,texture(uRuido,q*.125+w1).r), sb = smoothstep(.50,.80,texture(uRuido,q*.125+w1+vec2(.005,-.007)).r);
    cor *= 1.-sb*.24*uNuvens; cor = mix(cor, vec3(1.,.95,.90), nv*.34*uNuvens);
  }
  saida = vec4(ar(cor),1.);
}`;
// Árvores: dois cones por árvore, só de perto. De longe são maiores e mais raras; de perto encolhem para a escala das casas e aparecem as que faltavam (w = 1)
const VARV = `#version 300 es
precision highp float; precision highp sampler2D; ${CAM}${SOL}
layout(location=0) in vec4 aArv; layout(location=1) in vec3 aCor; uniform float uCresce, uTempo, uSombra, uFolga; uniform int uLados; out vec3 vC;
void main(){
  int v = gl_VertexID%3, k = gl_VertexID/3; bool baixo = k<uLados; float a = (float(k%uLados)+(v==1?1.:0.))*6.28319/float(uLados)+aArv.x, cima = baixo?0.:.42, r = baixo?1.:.72; vec3 p = v==2 ? vec3(0.,0.,(baixo?1.5:2.2)) : vec3(cos(a)*r,sin(a)*r,cima+.12+.25);
  float T = aArv.z*uCresce*mix(1.,.42,smoothstep(6.,17.,uZoom))*(aArv.w>.5 ? smoothstep(7.5,11.,uZoom) : 1.); p *= vec3(T*.62,T*.62,T); p.x += sin(uTempo*1.3+aArv.x)*.03*p.z; vec3 b = vec3(aArv.xy,alturaEm(aArv.xy,0.)); vec3 n = normalize(vec3(cos(a),sin(a),.6));
  float l = .55+.6*max(dot(n,SOL),0.); vC = aCor*(v==2?1.18:l)*(baixo?.86:1.);
  if(uSombra>0.){ vec2 m = b.xy+p.xy-SOL.xy/SOL.z*p.z; gl_Position = projeta(vec3(m,alturaEm(m,0.)+.02),uFolga); } else gl_Position = projeta(b+p);
}`;
const FARV = `#version 300 es
precision highp float; precision highp sampler2D; ${CAM}${LUZ}
in vec3 vC; out vec4 saida; uniform float uSombra; void main(){ saida = uSombra>0. ? vec4(.05,.02,.04,.30*uSombra) : vec4(ar(vC),1.); }`;

const PROGRAMA_ARVORE = [VARV, FARV];
// Abre com as camadas leves e só o chão. As camadas cheias chegam logo depois, em segundo plano; cidades, estradas, árvores e tropas em 3D só são montadas no primeiro zoom.
export async function criarDesenho(tela, info, progresso, jogo, buscar, operario) {
  const gl = tela.getContext('webgl2', { antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('Este navegador não tem WebGL 2. Atualize o navegador ou ligue a aceleração de vídeo.');
  // a placa compila os programas em paralelo: comeca() pede, programa() espera e entrega
  const paralelo = gl.getExtension('KHR_parallel_shader_compile'), emObra = new Map();
  function comeca(v, f) {
    let o = emObra.get(v + f); if (o) return o; const p = gl.createProgram(), s = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); emObra.set(v + f, o = { p, s }); return o;
  }
  function programa(v, f) {
    const { p, s } = comeca(v, f); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(s.map(x => gl.getShaderInfoLog(x)).join('\n') || gl.getProgramInfoLog(p)); emObra.delete(v + f);
    const U = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; U[n] = gl.getUniformLocation(p, n); } return { p, U };
  }
  const folga = () => new Promise(r => { let f = () => { f = () => {}; setTimeout(r, 0); }; requestAnimationFrame(() => f()); setTimeout(() => f(), 60); });       // devolve a vez para a tela
  const aquecer = async pares => { for (const [v, f] of pares) comeca(v, f); if (paralelo) while (pares.some(([v, f]) => emObra.has(v + f) && !gl.getProgramParameter(emObra.get(v + f).p, paralelo.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 12)); };
  comeca(VERT, FRAG);

  const B = gl.UNSIGNED_BYTE, CAMADA = { ids: ['uIds', gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, '', 2], dist: ['uDist', gl.R8, gl.RED, B, '', 1], costa: ['uCosta', gl.R8, gl.RED, B, 'l', 1], rio: ['uRio', gl.R8, gl.RED, B, 'm', 1], fluxo: ['uFluxo', gl.RG8, gl.RG, B, 'l', 2], relevo: ['uRelevo', gl.RGBA8, gl.RGBA, B, 'm', 4], terreno: ['uTerreno', gl.RGBA8, gl.RGBA, B, 'm', 4] };
  const nomes = Object.keys(info.leves); let prontas = 0;
  const bruto = Object.fromEntries(await Promise.all(nomes.map(async n => {
    const r = await buscar('mapa/' + info.leves[n].arquivo); if (!r.ok) throw new Error('Faltou a camada ' + n);
    const b = await r.arrayBuffer(); progresso(++prontas / nomes.length); return [n, b];
  })));
  let ids = new Uint16Array(bruto.ids), L = info.leves.ids.l, A = info.leves.ids.a; const LP = info.provincias + 8;
  const chao = programa(VERT, FRAG), U = chao.U; gl.useProgram(chao.p);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const unid = {}, postas = {}; let prox = 0; const aniso = gl.getExtension('EXT_texture_filter_anisotropic'), RESERVA = 15;
  function parametros(filtro, repete) {           // filtro: '' exato, 'l' suave, 'm' suave com níveis para longe
    const P = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v), f = filtro ? gl.LINEAR : gl.NEAREST, w = repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    P(gl.TEXTURE_MIN_FILTER, filtro === 'm' ? gl.LINEAR_MIPMAP_LINEAR : f); P(gl.TEXTURE_MAG_FILTER, f); if (filtro === 'm') { gl.generateMipmap(gl.TEXTURE_2D); if (aniso) P(aniso.TEXTURE_MAX_ANISOTROPY_EXT, 2); } P(gl.TEXTURE_WRAP_S, w); P(gl.TEXTURE_WRAP_T, w);
  }
  function textura(nome, l, a, dados, interno, formato, tipo, filtro, repete) {
    const t = postas[nome] = gl.createTexture(), u = prox++; unid[nome] = u; gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, interno, l, a, 0, formato, tipo, dados); parametros(filtro, repete); gl.uniform1i(U[nome], u);
  }
  const atualiza = (nome, l, a, formato, dados) => { gl.activeTexture(gl.TEXTURE0 + unid[nome]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, l, a, formato, gl.UNSIGNED_BYTE, dados); };
  const vista = (n, b) => n === 'ids' ? new Uint16Array(b) : new Uint8Array(b);
  for (const n of nomes) { const [uni, interno, formato, tipo, filtro] = CAMADA[n], { l, a } = info.leves[n]; textura(uni, l, a, vista(n, bruto[n]), interno, formato, tipo, filtro); }
  const pal = new Uint8Array(LP * 8), brilho = new Uint8Array(LP); textura('uPaleta', LP, 2, pal, gl.RGBA8, gl.RGBA, B); textura('uBrilho', LP, 1, brilho, gl.R8, gl.RED, B); const grupo = new Uint8Array(LP); textura('uGrupo', LP, 1, grupo, gl.R8, gl.RED, B);
  const DL = L, DA = A, dono = new Uint8Array(DL * DA).fill(255); textura('uDono', DL, DA, dono, gl.R8, gl.RED, B, 'l');
  // ruídos de 512 px que se repetem sem emenda: um largo (nuvens, água) e um fino com a inclinação (grão do chão, ondas)
  const R = 512; let sm = 11; const ale = () => (sm = (sm * 16807) % 2147483647) / 2147483647;
  const ruido = oitavas => { const rd = new Float32Array(R * R), I = new Uint16Array(R), I2 = new Uint16Array(R), S = new Float32Array(R), linha = new Float32Array(R), acima = new Float32Array(R);
    for (const [n, p] of oitavas) {
      const gr = new Float32Array(n * n); for (let k = 0; k < n * n; k++) gr[k] = ale(); for (let x = 0; x < R; x++) { const u = x / R * n, q = u - (u | 0); I[x] = u | 0; I2[x] = ((u | 0) + 1) % n; S[x] = q * q * q * (q * (q * 6 - 15) + 10); }
      const corre = (j, o) => { for (let x = 0; x < R; x++) { const a = gr[j * n + I[x]]; o[x] = (a + (gr[j * n + I2[x]] - a) * S[x]) * p; } }; let j0 = -1;
      for (let y = 0; y < R; y++) { const j = I[y], b = S[y]; if (j !== j0) { corre(j, acima); corre(I2[y], linha); j0 = j; } for (let x = 0, k = y * R; x < R; x++, k++) rd[k] += acima[x] + (linha[x] - acima[x]) * b; }
    } return rd; };
  textura('uRuido', R, R, Uint8Array.from(ruido([[6, .5], [12, .28], [24, .14], [48, .08]]), v => v * 255), gl.R8, gl.RED, B, 'm', true);
  const fino = ruido([[10, .34], [21, .26], [43, .18], [87, .13], [173, .09]]), dt = new Uint8Array(R * R * 4), lim = v => Math.max(0, Math.min(255, v));
  for (let y = 0, i = 0; y < R; y++) for (let x = 0; x < R; x++, i++) { const gx = fino[y * R + (x + 1) % R] - fino[y * R + (x + R - 1) % R], gy = fino[((y + 1) % R) * R + x] - fino[((y + R - 1) % R) * R + x]; dt[i * 4] = lim(128 - gx * 1500); dt[i * 4 + 1] = lim(128 - gy * 1500); dt[i * 4 + 2] = lim((fino[i] - .5) * 400 + 128); dt[i * 4 + 3] = 255; }
  textura('uDet', R, R, dt, gl.RGBA8, gl.RGBA, B, 'm', true);
  const C = info.classes; let alt = new Uint8Array(bruto.terreno), AL = info.leves.terreno.l, AA = info.leves.terreno.a;
  const preparar = ({ p, U }) => { gl.useProgram(p); for (const n of ['uTerreno', 'uRelevo', 'uDet']) if (U[n]) gl.uniform1i(U[n], unid[n]); gl.uniform2f(U.uMapa, info.largura, info.altura); gl.uniform1f(U.uAlt, info.altura_max); };
  preparar(chao); gl.uniform4i(U.uClasse, C.mar, C.lago, C.rio, C.ermo);
  // altura no processador, para cliques e nomes
  const cam3 = jogo.camera; cam3.altMax = info.altura_max;
  cam3.altura = (x, y) => { x = x / info.largura * AL - .5; y = y / info.altura * AA - .5; const i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= AL - 1 || j >= AA - 1) return 0; const u = x - i, v = y - j, k = (j * AL + i) * 4 + 2, q = AL * 4; return ((alt[k] * (1 - u) + alt[k + 4] * u) * (1 - v) + (alt[k + q] * (1 - u) + alt[k + q + 4] * u) * v) / 255 * info.altura_max; };

  const MC = 8, ML = Math.ceil(info.largura / MC), MA = Math.ceil(info.altura / MC); let md = new Float32Array(ML * MA);              // altura média da região: casas de 8 px, borradas três vezes
  for (let j = 0; j < MA; j++) for (let i = 0; i < ML; i++) { let s = 0; for (let v = 2; v < MC; v += 4) for (let u = 2; u < MC; u += 4) s += cam3.altura(i * MC + u, j * MC + v); md[j * ML + i] = s / 4; }
  for (let n = 0; n < 3; n++) for (const [dx, dy] of [[1, 0], [0, 1]]) { const o = new Float32Array(md.length), P = (i, j) => md[Math.max(0, Math.min(MA - 1, j)) * ML + Math.max(0, Math.min(ML - 1, i))]; for (let j = 0; j < MA; j++) for (let i = 0; i < ML; i++) o[j * ML + i] = P(i - dx, j - dy) * .25 + P(i, j) * .5 + P(i + dx, j + dy) * .25; md = o; }
  cam3.media = (x, y) => { x = Math.max(0, Math.min(ML - 1.001, x / MC - .5)); y = Math.max(0, Math.min(MA - 1.001, y / MC - .5)); const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * ML + i; return (md[k] * (1 - u) + md[k + 1] * u) * (1 - v) + (md[k + ML] * (1 - u) + md[k + ML + 1] * u) * v; };

  // ---------- camadas cheias: o operário busca, e aqui elas sobem para a placa em tiras, uma por quadro. A troca é de uma vez, sem piscar
  const cheias = {}, espera = {};
  async function completar() {
    const chegou = {}; for (const n of nomes) { chegou[n] = new Promise((ok, erro) => espera[n] = { ok, erro }); chegou[n].catch(() => {}); }
    operario.postMessage({ tipo: 'camadas', lista: ['rio', 'dist', 'ids', 'terreno', 'relevo', 'costa', 'fluxo'].map(n => [n, info.camadas[n].arquivo]) }); const novas = {};
    for (const n of ['rio', 'dist', 'ids', 'terreno', 'relevo', 'costa', 'fluxo']) {
      const d = vista(n, await chegou[n]), [uni, interno, formato, tipo, filtro, bytes] = CAMADA[n], { l, a } = info.camadas[n], t = novas[uni] = gl.createTexture(), fila = Math.max(16, Math.floor(3e6 / (l * bytes))), nc = d.length / (l * a);
      const aqui = () => { gl.activeTexture(gl.TEXTURE0 + RESERVA); gl.bindTexture(gl.TEXTURE_2D, t); }; aqui(); gl.texStorage2D(gl.TEXTURE_2D, filtro === 'm' ? Math.floor(Math.log2(Math.max(l, a))) + 1 : 1, interno, l, a);
      for (let y = 0; y < a; y += fila) { await folga(); const h = Math.min(fila, a - y); aqui(); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, l, h, formato, tipo, d.subarray(y * l * nc, (y + h) * l * nc)); }
      await folga(); aqui(); parametros(filtro); cheias[n] = d;
    }
    await folga(); for (const uni in novas) { gl.activeTexture(gl.TEXTURE0 + unid[uni]); gl.bindTexture(gl.TEXTURE_2D, novas[uni]); gl.deleteTexture(postas[uni]); postas[uni] = novas[uni]; }
    ids = cheias.ids; L = info.camadas.ids.l; A = info.camadas.ids.a; alt = cheias.terreno; AL = info.camadas.terreno.l; AA = info.camadas.terreno.a; mrio = cheias.rio; mdist = cheias.dist;
  }
  // ---------- estradas, cidades e tropas
  let mrio, mdist, limpo, est, cid, tropa, arv, chegada = 0, montando = null; const cel = (x, y) => { const i = Math.floor(x / info.largura * L), j = Math.floor(y / info.altura * A); return i < 0 || j < 0 || i >= L || j >= A ? -1 : j * L + i; };
  const mar = (x, y) => { const k = cel(x, y); return k < 0 || ids[k] === C.mar || ids[k] === C.lago; }, molhado = (x, y, f = 0) => { const k = cel(x, y); return k < 0 || mrio[k] > 128 - f * 20 || mar(x, y) || f > 0 && (mar(x + f, y) || mar(x - f, y) || mar(x, y + f) || mar(x, y - f)); };
  const ermo = (x, y) => ids[cel(x, y)] === C.ermo, F = { gl, programa, preparar, mar, molhado, ermo }; let completas = null;
  const inteiro = () => completas ??= completar().catch(e => { completas = null; throw e; });
  async function montar() {                       // um passo por quadro, para a câmera não engasgar enquanto o 3D nasce
    const compila = aquecer([...ESTRADAS, ...CIDADES, ...TROPAS, PROGRAMA_ARVORE]); await inteiro(); await compila; await folga();
    const e3 = criarEstradas(F, info); await folga(); const c3 = criarCidades(F, info, jogo, e3.vias.map(e => ({ ...e, meia: TIPOS[e.tipo].meia }))); await folga(); const t3 = criarTropas(F), a3 = programa(...PROGRAMA_ARVORE); preparar(a3); await folga();
    limpo = new Uint8Array(L * A); const e = L / info.largura, limpa = (x, y, r, v) => { const r2 = r * r; for (let j = Math.max(0, Math.floor((y - r) * e)), jf = Math.min(A - 1, (y + r) * e); j <= jf; j++) for (let i = Math.max(0, Math.floor((x - r) * e)), f = Math.min(L - 1, (x + r) * e); i <= f; i++) { const a = (i + .5) / e - x, b = (j + .5) / e - y; if (a * a + b * b < r2 && limpo[j * L + i] < v) limpo[j * L + i] = v; } };      // onde não nasce árvore: 2 nunca, 1 quase nunca
    for (const q of e3.vias) for (const [x, y] of q.p) limpa(x, y, TIPOS[q.tipo].meia + .75, 2); await folga();
    for (const c of jogo.cidades) { const [x, y] = info.sitios[c.id - 1]; limpa(x, y, RAIO[c.rank] * 1.85, 1); limpa(x, y, RAIO[c.rank] * 1.22, 2); }
    est = e3; cid = c3; tropa = t3; arv = a3; chegada = performance.now(); jogo.camadas?.comVias(est.vias);
  }

  // ---------- malha: blocos de 32×32 casas, repetidos só onde a câmera vê
  const vMalha = gl.createVertexArray(); gl.bindVertexArray(vMalha); const ind = []; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const a = y * 33 + x; ind.push(a, a + 1, a + 33, a + 1, a + 34, a + 33); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ind), gl.STATIC_DRAW);
  const bBloco = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bBloco); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1);

  // ---------- árvores, sorteadas por bioma em quadras de 32 px. Cada quadra só é plantada quando aparece na tela. Duas listas: a de sempre e a que só se vê de perto
  const MATA = { 'Floresta temperada': [.085, [.20, .33, .15], 2.1], Taiga: [.085, [.13, .27, .20], 2.3], 'Floresta tropical': [.11, [.11, .33, .13], 2.2], 'Mato mediterrâneo': [.03, [.34, .39, .18], 1.4], Savana: [.012, [.42, .42, .17], 1.6], 'Campos e pradarias': [.010, [.28, .40, .17], 1.7], 'Alta montanha': [.02, [.17, .28, .20], 1.7] };
  const QL = 32, qx = Math.ceil(info.largura / QL), qy = Math.ceil(info.altura / QL), matas = [.22, .42].map((densa, extra) => {
    const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const a of [0, 1]) { gl.enableVertexAttribArray(a); gl.vertexAttribDivisor(a, 1); } gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16); return { v, b, densa, extra, quadras: new Map(), feito: '', n: 0 };
  });
  function plantar(m, q) {
    let s2 = (q * 2 + m.extra) * 48271 % 2147483646 + 1; const ale = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647, qi = q % qx, qj = q / qx | 0, lista = []; ale(); ale();
    for (let n = QL * QL * m.densa; n > 0; n--) {
      const x = (qi + ale()) * QL, y = (qj + ale()) * QL, s = ale(), z = ale(), c = ale(); if (x >= info.largura || y >= info.altura) continue; const k = Math.floor(y / info.altura * A) * L + Math.floor(x / info.largura * L), b = jogo.base.prov[ids[k]]; if (!b || mrio[k] > 70 || mdist[k] < 24 || limpo[k] > 1 || limpo[k] && z < .8) continue;
      const t = MATA[b.bioma]; if (!t || s > t[0] / .11) continue; const h = cam3.altura(x, y); if (h > info.altura_max * .5) continue; const T = t[2] * (.42 + z * .42), v = .8 + c * .45; lista.push(x, y, T, m.extra, t[1][0] * v, t[1][1] * v, t[1][2] * v);
    }
    return new Float32Array(lista);
  }
  function mataVisivel(m, vis) {                  // junta as quadras à vista num desenho só; as que faltam nascem aos poucos
    const lim = performance.now() + 3; let falta = false; const l = []; for (const q of vis) { let d = m.quadras.get(q); if (!d) { if (performance.now() > lim) { falta = true; continue; } m.quadras.set(q, d = plantar(m, q)); } l.push(q); }
    const k = l.length + ':' + l[0] + ':' + l.at(-1) + ':' + l.reduce((a, q) => (a * 31 + q) | 0, 7); if (k === m.feito) return; m.feito = k; let n = 0; for (const q of l) n += m.quadras.get(q).length; const b = new Float32Array(n); let o = 0; for (const q of l) { const d = m.quadras.get(q); b.set(d, o); o += d.length; }
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, b, gl.DYNAMIC_DRAW); m.n = n / 7;
  }
  for (const n of nomes) delete bruto[n];
  gl.enable(gl.DEPTH_TEST); gl.clearColor(.40, .03, .06, 1);

  let pedido = 0, avisos = []; operario.onmessage = ({ data: d }) => {
    if (d.tipo === 'camada') return d.erro ? espera[d.nome].erro(new Error('Faltou a camada ' + d.nome)) : espera[d.nome].ok(d.b);
    if (d.n === pedido) { atualiza('uDono', DL, DA, gl.RED, d.dono); for (const f of avisos) f(); avisos = []; }
  };
  const zoomInicial = cam3.zoom;
  let ini = -1e9, dur = 1; const acesos = new Map(); const mistura = t => { const k = Math.min(1, Math.max(0, (t - ini) / dur)); return k * k * (3 - 2 * k); };
  return {
    get est() { return est; }, get cid() { return cid; }, get tropa() { return tropa; }, get volume() { return !!tropa; }, get ocupado() { return !!montando && !tropa; }, inteiro,
    volumes: () => montando ??= montar().catch(e => { console.error(e); setTimeout(() => { montando = null; }, 5000); }),          // falhou: tenta de novo daqui a pouco
    idEm(x, y) { const i = Math.floor(x / info.largura * L), j = Math.floor(y / info.altura * A); if (i < 0 || j < 0 || i >= L || j >= A) return 0; const v = ids[j * L + i]; return v <= info.provincias ? v : 0; },
    // Pinta as províncias: cores = função id -> [r,g,b,a] (0 a 255). A troca é suave.
    pintar(cores, t, duracao = 700) {
      const k = mistura(t); for (let i = 0; i < LP * 4; i++) pal[i] = pal[i] * (1 - k) + pal[LP * 4 + i] * k;
      for (let id = 1; id <= info.provincias; id++) pal.set(cores(id), (LP + id) * 4);
      ini = t; dur = duracao; atualiza('uPaleta', LP, 2, gl.RGBA, pal);
    },
    // Dono de cada província e distância até terra de outro dono; refeito só quando o mapa político muda, e em segundo plano
    fronteiras(donoDe) { const tab = new Int32Array(info.provincias + 8).fill(-1); for (let id = 1; id <= info.provincias; id++) tab[id] = donoDe(id); operario.postMessage({ tipo: 'fronteiras', n: ++pedido, tab, l: DL, a: DA }); return new Promise(r => avisos.push(r)); },
    acender(id, t) { acesos.set(id, t); },
    // províncias destacadas como um bloco (o país ou o domínio selecionado)
    destacar(ids = []) { grupo.fill(0); for (const id of ids) grupo[id] = 255; grupo[LP - 1] = ids.length ? 255 : 0; atualiza('uGrupo', LP, 1, gl.RED, grupo); },
    quadro({ t, tempo, sel, foco, nuvens, fronteira, arvores, cidades, estradas, carrocas = [], tropas = [] }) {
      const c = cam3, K = c.k, z = c.zoom; if (!montando && z > .6 && z > zoomInicial * 1.06) this.volumes(); if (!tropa) { cidades = estradas = arvores = false; tropas = carrocas = []; }
      gl.viewport(0, 0, tela.width, tela.height); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      if (acesos.size) { for (const [id, q] of acesos) { const k = (t - q) / 1800; brilho[id] = k >= 1 ? 0 : k < 0 ? brilho[id] : 255 * Math.sin(Math.PI * k) ** 2; if (k >= 1) acesos.delete(id); } atualiza('uBrilho', LP, 1, gl.RED, brilho); }
      // pedaço do mapa que aparece: cantos da tela no nível do mar e no topo das montanhas
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const cantos = [0, Math.min(info.altura_max, K.H + K.D * K.c * .95)].map(h => [[0, 0], [c.l, 0], [0, c.a], [c.l, c.a]].map(([a, b]) => { const p = c.plano(a, b, h); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); return p; }));
      // a vista é um trapézio: para a faixa entre ya e yb, de que x até que x aparece
      const faixa = (ya, yb) => { let p = 1e9, q = -1e9; for (const [A, B, C, D] of cantos) for (const y of [ya, yb]) { const k = (y - A[1]) / (C[1] - A[1]); p = Math.min(p, A[0] + (C[0] - A[0]) * k); q = Math.max(q, B[0] + (D[0] - B[0]) * k); } return [Math.max(p, x0), Math.min(q, x1)]; };
      const aparece = (xa, ya, xb, yb) => { if (yb < y0 || ya > y1) return false; const [p, q] = faixa(ya, yb); return xb > p && xa < q; };
      const comum = U => { gl.uniform3f(U.uCentro, c.cx, c.cy, K.H); gl.uniform2f(U.uMeia, c.l / 2, c.a / 2); gl.uniform4f(U.uCam, K.D, K.F, K.s, K.c); gl.uniform1f(U.uTempo, tempo % 3600); gl.uniform1f(U.uZoom, z); gl.uniform2f(U.uTela, tela.width, tela.height); };
      const ideal = 10 / z, passo = Math.max(.5, 2 ** Math.floor(Math.log2(ideal))), bloco = passo * 32, b = []; for (let y = Math.floor(y0 / bloco); y * bloco < y1; y++) { const [p, q] = faixa(y * bloco, (y + 1) * bloco); for (let x = Math.floor(p / bloco); x * bloco < q; x++) b.push(x * 32, y * 32); }
      const q = { z, aparece, lod: Math.max(0, Math.log2(ideal) - .5), folga: .35 + .6 * passo, sombra: rampa(2.8, 4, z), deita: Math.max(0, .92 - Math.asin(Math.min(1, K.s))), comum, chega: Math.max(0, Math.min(1, (t - chegada) / 450)) };                  // sombra: de longe não se vê, então nem é desenhada
      gl.useProgram(chao.p); comum(U); gl.uniform1f(U.uPasso, passo); gl.uniform1f(U.uLod, q.lod); gl.uniform1f(U.uMistura, mistura(t));
      gl.uniform1f(U.uNuvens, nuvens); gl.uniform1f(U.uFronteira, fronteira); gl.uniform1i(U.uSel, sel || -1); gl.uniform1i(U.uFoco, foco || -1);
      gl.bindVertexArray(vMalha); gl.bindBuffer(gl.ARRAY_BUFFER, bBloco); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b), gl.DYNAMIC_DRAW); gl.drawElementsInstanced(gl.TRIANGLES, ind.length, gl.UNSIGNED_SHORT, 0, b.length / 2);
      const cresce = arvores ? rampa(3, 5, z) * q.chega : 0, vistas = z > 7.5 ? matas : [matas[0]];
      if (cresce) { const vis = []; for (let j = Math.max(0, Math.floor(y0 / QL)); j < qy && j * QL < y1; j++) { const [p, f] = faixa(j * QL - 3, (j + 1) * QL + 3), i0 = Math.max(0, Math.floor((p - 2) / QL)), i1 = Math.min(qx, Math.ceil((f + 2) / QL)); for (let i = i0; i < i1; i++) vis.push(j * qx + i); } for (const m of vistas) mataVisivel(m, vis); }
      const plantas = sombra => {
        if (!cresce) return; gl.useProgram(arv.p); comum(arv.U); gl.uniform1f(arv.U.uCresce, cresce); gl.uniform1f(arv.U.uSombra, sombra); gl.uniform1f(arv.U.uFolga, q.folga); const lados = z > 13 ? 7 : z > 7.5 ? 5 : 4; gl.uniform1i(arv.U.uLados, lados);
        for (const m of vistas) if (m.n) { gl.bindVertexArray(m.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, lados * (sombra ? 3 : 6), m.n); }
      };
      // ---- pintado no chão: terreiros, plantações, estradas e praças; depois as sombras, que escurecem cada ponto uma vez só
      if (cidades) cid.juntar(q); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      if (cidades) cid.chao(q); if (estradas) est.fitas(q); if (cidades) cid.pracas(q);
      if (!tropa) { gl.disable(gl.BLEND); gl.depthMask(true); return; }
      cid.poeCarrocas(q, carrocas); tropa.poe(q, tropas); tropa.aneis(q); if (q.sombra || tropas.length) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); if (q.sombra) { if (estradas) est.pontes(q, q.sombra); if (cidades) cid.pecasVivas(q, q.sombra); cid.carrocas(q, q.sombra); plantas(q.sombra); } tropa.desenha(q, .55 + .45 * q.sombra); gl.disable(gl.STENCIL_TEST); }
      // ---- o que tem volume
      gl.disable(gl.BLEND); gl.depthMask(true); if (estradas) est.pontes(q, 0); if (cidades) cid.pecasVivas(q, 0); cid.carrocas(q, 0); plantas(0); tropa.desenha(q, 0);
      if (cidades) { gl.enable(gl.BLEND); gl.depthMask(false); cid.fumaca(q); gl.disable(gl.BLEND); gl.depthMask(true); }
    }
  };
}
