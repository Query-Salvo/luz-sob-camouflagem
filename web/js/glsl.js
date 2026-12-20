// Trechos de GLSL que todos os programas do mapa usam: câmera, altura do terreno, sol e ar.
// folga = quanto o ponto passa à frente do que está na mesma distância (px do mapa). Serve para o que fica colado no chão não ser engolido por ele.
export const CAM = `
uniform vec3 uCentro; uniform vec2 uMapa, uMeia; uniform vec4 uCam; uniform float uAlt, uZoom; uniform sampler2D uTerreno;
vec4 projeta(vec3 q, float folga){ vec3 p = q-uCentro; float w = uCam.x-p.y*uCam.z-p.z*uCam.w, n = uCam.x*.05, f = uCam.x*4., v = max(w-folga,n*.5);
  return vec4(p.x*uCam.y/uMeia.x, (p.z*uCam.z-p.y*uCam.w)*uCam.y/uMeia.y, ((f+n)/(f-n)-2.*f*n/(f-n)/v)*w, w); }
vec4 projeta(vec3 q){ return projeta(q,0.); }
float clareia(float luz){ return mix(luz, .20+.78*luz, smoothstep(5.,16.,uZoom)); }          // de perto a sombra das montanhas não fecha em preto
float alturaEm(vec2 m, float lod){ vec2 uv=m/uMapa; return any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))) ? 0. : textureLod(uTerreno,uv,lod).b*uAlt; }`;

// sol baixo, a noroeste
export const SOL = `
const vec3 SOL = normalize(vec3(-.52,-.56,.645));`;

// só em shader de pixel: névoa ao longe e cantos da tela mais escuros
export const LUZ = `${SOL}
uniform vec2 uTela;
vec3 ar(vec3 cor){ vec2 tp = gl_FragCoord.xy/uTela, vg = tp-.5; return mix(cor, vec3(.50,.20,.20), smoothstep(.55,1.15,tp.y)*.30*smoothstep(.45,.75,uCam.z))*(1.-dot(vg,vg)*.36); }`;

// luz do chão num ponto do mapa: declive + sombra das montanhas. E o tamanho de um pixel da tela em px do mapa.
export const CHAO = `
uniform sampler2D uRelevo, uDet;
float luzChao(vec2 m){ vec2 uv = m/uMapa; vec3 N = vec3(texture(uTerreno,uv).rg*2.-1.,0.); N.z = sqrt(max(1.-dot(N.xy,N.xy),.08)); return clareia((.42+.62*max(dot(normalize(N),SOL),0.)/SOL.z)*(.30+.80*texture(uRelevo,uv).a)); }
float pixel(vec2 m){ return max(length(vec2(length(dFdx(m)),length(dFdy(m))))*.707,1e-4); }`;

// calçamento de pedra em fiadas desencontradas, com junta escura. p em px do mapa; px = tamanho de um pixel da tela ali
export const PEDRA = `
const vec3 CALCADA = vec3(.600,.552,.470);
vec3 calcada(vec2 p, float px){ float ln = floor(p.x/.17), x = p.y/.15+mod(ln,2.)*.5, perto = clamp(1.7-px/.035,0.,1.); vec2 q = vec2(fract(p.x/.17),fract(x));
  float junta = min(min(q.x,1.-q.x)*.17,min(q.y,1.-q.y)*.15), h = fract(sin(dot(vec2(ln,floor(x)),vec2(12.9898,78.233)))*43758.5453);
  return mix(CALCADA*mix(1.,.86+.26*h,perto), CALCADA*vec3(.60,.56,.53), (1.-smoothstep(.006,.006+max(px,.014),junta))*perto*.60); }`;

export const rampa = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
