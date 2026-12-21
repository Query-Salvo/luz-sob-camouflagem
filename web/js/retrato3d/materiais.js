// Materiais do retrato (GLSL): pele, olho, pelos, panos e metais, e o tratamento de pintura a óleo no fim.
export const RUIDO = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float rd(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return rd(p)*.5+rd(p*2.03)*.25+rd(p*4.1)*.125+rd(p*8.2)*.0625;}
vec2 vor(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),o=vec3(h3(i+g),h3(i+g+31.7),h3(i+g+77.1))*.8;float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b-a);}`;
const POSE = `
uniform mat4 uVP;uniform vec4 uGiro;uniform float uTronco;
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}
mat3 giro(float y){float w=smoothstep(5.45,6.4,y);return ry(uTronco)*ry(uGiro.x*w)*rx(uGiro.y*w)*rz(uGiro.z*w);}
vec3 posa(vec3 p){vec3 o=vec3(0,5.9,.1);float w=smoothstep(4.6,6.2,p.y);return giro(p.y)*(p-o)+o+vec3(0,-.25,.9)*uGiro.w*w;}`;
const COMUM = `#version 300 es
precision highp float;precision highp sampler2DShadow;
uniform mat4 uLM,uDM;uniform sampler2DShadow uSL,uSD;uniform vec3 uL,uLc,uD,uDc,uOlho;uniform float uPx;
${RUIDO}
vec3 ceu(vec3 d){float y=d.y;vec3 c=mix(vec3(.86,.60,.26),vec3(.20,.34,.31),smoothstep(0.,.5,y));c=mix(c,vec3(.035,.085,.09),smoothstep(.3,1.,y));vec3 g=mix(vec3(.40,.25,.10),vec3(.16,.09,.04),smoothstep(0.,-.8,y));return mix(g,c,smoothstep(-.04,.05,y));}
float sombra(sampler2DShadow s,mat4 M,vec3 p,vec3 n,float b){vec4 q=M*vec4(p+n*b,1);vec3 c=q.xyz*.5+.5;return texture(s,vec3(c.xy,c.z-.0012));}
float sombraLarga(sampler2DShadow s,mat4 M,vec3 p,vec3 n,float b,float r){vec4 q=M*vec4(p+n*b,1);vec3 c=q.xyz*.5+.5;float a=0.;for(int i=0;i<6;i++){float t=float(i)*1.047;a+=texture(s,vec3(c.xy+vec2(cos(t),sin(t))*r,c.z-.002));}return a/6.;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return a/(3.1416*d*d);}
float brilho(vec3 n,vec3 v,vec3 l,float r){vec3 h=normalize(v+l);float nl=max(dot(n,l),0.),nv=max(dot(n,v),.05),k=r*r*.5;return ggx(max(dot(n,h),0.),r)*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k));}
float fres(float c,float f){return f+(1.-f)*pow(1.-clamp(c,0.,1.),5.);}
vec3 relevo(vec3 p,vec3 n,float h,float k){vec3 dx=dFdx(p),dy=dFdy(p);float a=dFdx(h),b=dFdy(h);vec3 r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);vec3 g=sign(d)*(a*r1+b*r2);return normalize(max(abs(d),1e-9)*n-g*k);}
`;

export const VS_MALHA = `#version 300 es
precision highp float;layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aUV;layout(location=3)in vec3 aB;layout(location=4)in vec4 aM;layout(location=5)in float aM2;
${POSE}
out vec3 vP,vN,vB,vQ;out vec2 vUV;out vec4 vM;out float vM2;
void main(){vQ=aP;vP=posa(aP);vN=giro(aP.y)*aN;vB=aB;vUV=aUV;vM=aM;vM2=aM2;gl_Position=uVP*vec4(vP,1);}`;
export const VS_FIO = `#version 300 es
precision highp float;layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;layout(location=2)in vec4 a2;layout(location=3)in vec4 a3;layout(location=4)in vec4 c1;layout(location=5)in vec4 c2;
${POSE}
uniform vec3 uVis;uniform float uMin;out vec3 vP,vT,vQ;out vec4 vC;out float vS,vW;
void main(){bool fim=a1.w<0.;float q=float(gl_VertexID&1),s=float(gl_VertexID>>1)*2.-1.;vec3 p1=posa(a1.xyz),p2=posa(a2.xyz),p0=a0.w<0.?p1:posa(a0.xyz),p3=a2.w<0.?p2:posa(a3.xyz);
vec3 t1=normalize(p2-p0+1e-6),t2=normalize(p3-p1+1e-6),p=mix(p1,p2,q),t=normalize(mix(t1,t2,q));float w0=mix(abs(a1.w),abs(a2.w),q),w=max(w0,uMin);vW=w0/w;vec3 l=normalize(cross(t,uVis)+1e-6);
p+=l*s*w*.5;vP=p;vT=t;vS=s;vC=mix(c1,c2,q);vQ=mix(a1.xyz,a2.xyz,q);gl_Position=fim?vec4(2,2,2,1):uVP*vec4(p,1);}`;
export const FS_NADA = `#version 300 es
precision mediump float;void main(){}`;

const FS_PELE = COMUM + `
in vec3 vP,vN,vB,vQ;in vec2 vUV;in vec4 vM;in float vM2;out vec4 o;
uniform sampler2D uTa,uTb;uniform vec3 uPele,uCab,uBarba,uMancha;uniform vec4 uMix;uniform vec4 uPar;uniform int uMarca,uEsp;uniform vec4 uOl[2];uniform vec4 uSob[2];uniform vec3 uSobC;
// uMix: mistura de idade, rugas, cabelo raspado, barba raspada | uPar: feminino, mancha de textura, brilho, calor
float lin(float v,float c,float w){return smoothstep(w,0.,abs(v-c));}
void main(){
 vec3 n=normalize(vN),v=normalize(uOlho-vP),b=vB;float ax=abs(b.x);
 vec3 ta=pow(texture(uTa,vUV).rgb,vec3(2.2))*2.,tb=pow(texture(uTb,vUV).rgb,vec3(2.2))*2.,t=mix(ta,tb,uMix.x);float L=dot(t,vec3(.3,.5,.2)),co=vM.x,or=vM.y,ba=vM.z,la=vM2;
 bool gente=uEsp<2;t=max(vec3(.25),1.+(t-1.)*(1.4-.25*uPar.x));t=mix(vec3(mix(1.,L,.55)),t,gente?uPar.y:.12);t=mix(t,vec3(1),smoothstep(0.,.35,co));
 vec3 c=uPele*t;float tronco=smoothstep(6.1,5.6,b.y);c=mix(c,uPele*mix(vec3(1),t,.6),tronco);
 float alt=dot(mix(textureLod(uTa,vUV,1.4).rgb,textureLod(uTb,vUV,1.4).rgb,uMix.x),vec3(.3,.5,.2))*.9;
 // rugas: testa, entre as sobrancelhas, pés de galinha, olheira, pescoço
 float rg=uMix.y,nz=fb(b*vec3(3.,7.,3.))*2.2;
 float tes=smoothstep(7.5,7.62,b.y)*smoothstep(8.02,7.85,b.y)*smoothstep(.62,.3,ax)*smoothstep(1.,1.2,b.z);alt-=tes*rg*pow(.5+.5*sin(b.y*66.+nz*3.+ax*3.),5.)*.18*(.6+.8*fb(b*4.));
 float gla=smoothstep(.16,.06,ax)*smoothstep(7.36,7.44,b.y)*smoothstep(7.66,7.56,b.y);alt-=gla*rg*pow(.5+.5*cos(ax*62.+nz),4.)*.35;
 vec2 pe=vec2(ax-.5,b.y-7.27);float ra=length(pe),an=atan(pe.y,pe.x);alt-=rg*smoothstep(.02,.07,ra)*smoothstep(.26,.1,ra)*smoothstep(1.3,.7,abs(an))*pow(.5+.5*cos(an*11.+nz),4.)*.3;
 vec2 bo=vec2(ax-.32,b.y-7.06);alt-=rg*smoothstep(.22,.1,abs(bo.x))*(lin(b.y,7.09-.35*(.1-bo.x*bo.x*2.),.02)+.7*lin(b.y,7.03-.35*(.1-bo.x*bo.x*2.),.02))*.2*step(1.1,b.z);
 alt-=rg*smoothstep(6.15,5.95,b.y)*smoothstep(5.2,5.5,b.y)*pow(.5+.5*sin(b.y*34.+nz*4.),5.)*.28;
 float poro=rd(b*46.)*.6+rd(b*88.)*.4;alt+=(poro-.5)*(gente?.022:.05)*(1.-la);c*=.96+.08*fb(b*6.)+.02*(poro-.5);
 float spec=1.,rug=.5;
 // lábios, faces, ponta do nariz e orelhas mais vermelhos
 if(gente){c=mix(c,uPele*vec3(.80,.40,.36)*(uPar.x>.5?vec3(1.02,.82,.8):vec3(1)),la*(.30+.36*uPar.x));alt-=la*pow(.5+.5*sin(b.x*95.+sin(b.y*40.)),2.)*.05;
  float man=.6+.8*fb(b*5.+3.);float rub=(smoothstep(.36,.04,length(vec3(ax-.44,(b.y-6.96)*1.2,(b.z-1.25)*.8)))*.62+smoothstep(.17,.02,length(vec3(ax,b.y-6.95,b.z-1.66)))*.7+or*.6+smoothstep(.2,.05,length(vec2(ax,b.y-6.33)))*step(1.2,b.z)*.22)*man;c*=mix(vec3(1),vec3(1.08,.74,.66),min(1.,rub*1.25)*uPar.w);c*=mix(vec3(1),vec3(1.03,.96,.93),uPar.w);
  // a testa puxa para o amarelo, a pálpebra para o vinho, a olheira para o roxo
  c*=mix(vec3(1),vec3(1.03,1.0,.88),smoothstep(7.5,7.8,b.y)*(1.-co)*.7);vec2 oc=vec2(ax-.31,b.y-7.28);float pal=smoothstep(.27,.12,length(oc*vec2(.85,1.15)))*step(1.15,b.z);c*=mix(vec3(1),vec3(.92,.82,.78),pal*.5*uPar.w);float olh=smoothstep(.15,.03,length((oc-vec2(-.02,-.17))*vec2(.65,1.3)));c*=mix(vec3(1),vec3(.87,.81,.84),olh*(.25+.35*rg));
  // a sobrancelha tem um fundo de pelo curto, sem borda
  float st=(ax-uSob[0].x)/(uSob[0].y-uSob[0].x),su=clamp(st,0.,1.),sy=uSob[0].z+uSob[0].w*sin(3.14159*min(1.,su*.82))-uSob[1].x*su*su*su,sg=uSob[1].y*(.72+.28*smoothstep(0.,.25,su))*(1.-.78*smoothstep(.45,1.,su));float sob=smoothstep(1.35,.2,abs(b.y-sy)/sg)*smoothstep(-.12,.2,st)*smoothstep(1.02,.6,st)*step(1.,b.z);c=mix(c,mix(uPele*.5,uSobC,.65),sob*uSob[1].z);c*=mix(vec3(1),vec3(.93,.95,1.03),smoothstep(.2,.8,ba)*(1.-uPar.x)*.8);rug=mix(.52,.42,smoothstep(.35,.1,ax)*step(6.8,b.y));rug=mix(rug,.40,la);}
 // raiz dos cabelos e barba por fazer
 float gr=rd(b*120.);c=mix(c,uCab*.8,clamp(vM.w*uMix.z*(.75+.5*gr),0.,.95));c=mix(c,mix(uPele,uBarba,.75),clamp(ba*uMix.w*(.5+.9*gr),0.,.9));
 // espécies: 1 orc, 2 lagarto, 3 kobold, 4 salamandri, 5 sapo, 6 peixe, 7 tartaruga
 if(uEsp==2||uEsp==3){float esc=uEsp==3?13.:9.,cara=smoothstep(1.,1.5,b.z);vec2 w=vor(vec3(b.x,b.y,b.z*.9)*mix(esc,esc*1.9,cara));float e=smoothstep(.02,.16,w.y);alt+=e*.55-w.x*.35;c*=mix(.42,1.,e)*(.8+.4*h3(floor(b*3.)));c=mix(c,uPele*vec3(1.5,1.45,1.),smoothstep(6.5,6.2,b.y)*smoothstep(.5,1.,b.z)*.7);c=mix(c,uMancha,smoothstep(.55,.7,fb(b*vec3(2.,3.,2.)+4.))*smoothstep(1.3,.6,b.z)*.6);rug=.36;}
 if(uEsp==4){float m=smoothstep(.5,.56,fb(b*3.2+9.));c=mix(c,uMancha,m*.85);c=mix(c,c*vec3(1.35,1.2,1.05),smoothstep(6.6,6.2,b.y)*.5);alt+=rd(b*40.)*.12;rug=.33;spec=1.2;}
 if(uEsp==5){vec2 w=vor(b*7.);alt+=smoothstep(.5,.15,w.x)*.6*smoothstep(.62,.3,rd(b*2.));c*=.75+.5*fb(b*4.);c=mix(c,uPele*vec3(1.6,1.5,1.1),smoothstep(6.65,6.3,b.y)*.7);rug=.4;spec=1.1;}
 if(uEsp==6){vec2 q=vec2(atan(b.x,b.z-.3)*7.,b.y*8.);float l=floor(q.y);q.x+=mod(l,2.)*.5;vec2 f=fract(q)-vec2(.5,.0);float e=length(f*vec2(1.,.85));float k=smoothstep(1.2,.9,b.z);alt+=smoothstep(.75,.2,e)*.6*k;c*=mix(1.,.6+.6*smoothstep(.8,.3,e),k);c=mix(c,c*vec3(1.6,1.55,1.4),smoothstep(6.8,6.3,b.y)*.7);rug=.32;spec=1.5;}
 if(uEsp==7){vec2 w=vor(b*vec3(6.,8.,6.));alt+=smoothstep(.02,.14,w.y)*.45;c*=mix(.5,1.,smoothstep(.0,.12,w.y))*(.85+.3*rd(b*5.));rug=.5;}
 if(uEsp==1){vec2 w=vor(b*9.);alt+=(fb(b*9.)-.4)*.35+smoothstep(.3,.08,w.x)*.3*smoothstep(.6,.4,rd(b*2.5));c*=(.62+.62*fb(b*5.))*mix(vec3(1),vec3(1.15,.9,.8),fb(b*2.)*.8);c*=.8;}
 // marcas
 if((uMarca&3)!=0){float s=(uMarca&1)!=0?1.:-1.;vec2 q=vec2(b.x*s,b.y);float x=.34+.16*(q.y-7.)+.02*sin(q.y*21.);float m=lin(q.x,x,.022)*smoothstep(6.62,6.7,q.y)*smoothstep(7.28,7.16,q.y)*step(.6,b.z);alt-=m*.5;c=mix(c,uPele*vec3(1.12,.72,.66),m*.85);}
 if((uMarca&4)!=0){float x=.30+.03*sin(b.y*18.)-.1*(b.y-7.3);float m=lin(b.x,x,.02)*smoothstep(6.92,7.,b.y)*smoothstep(7.74,7.66,b.y)*step(.8,b.z);alt-=m*.5;c=mix(c,uPele*vec3(1.12,.70,.64),m*.85);}
 if((uMarca&8)!=0){float m=smoothstep(.34,.14,vor(b*30.).x)*smoothstep(.42,.62,rd(b*13.))*smoothstep(.75,.2,ax)*smoothstep(6.8,7.,b.y)*smoothstep(7.45,7.15,b.y)*step(.9,b.z);c=mix(c,c*vec3(.66,.47,.36),m*.8);}
 if((uMarca&16)!=0){float m=smoothstep(.2,.13,length(vec2(b.x+.47,(b.y-7.55)*.8))+.12*(fb(b*9.)-.5));c=mix(c,c*vec3(.62,.22,.22),m*.75*step(.7,b.z));}
 if((uMarca&32)!=0){float m=0.;vec2 q=vec2(ax,b.y);m=max(m,lin(q.y,7.02-.35*(q.x-.3),.024)*smoothstep(.2,.24,q.x));m=max(m,lin(q.y,6.92-.35*(q.x-.3),.016)*smoothstep(.22,.26,q.x));m=max(m,lin(q.x,0.,.03)*smoothstep(7.5,7.54,q.y)*smoothstep(8.,7.95,q.y));m=max(m,lin(q.x,.1*abs(sin(q.y*14.)),.014)*smoothstep(7.5,7.54,q.y));m=max(m,lin(q.x,.06,.022)*smoothstep(6.5,6.46,q.y)*smoothstep(6.15,6.2,q.y));c=mix(c,vec3(.03,.06,.08),m*.82*step(.55,b.z));}
 if((uMarca&64)!=0){float m=max(smoothstep(.07,.06,abs(b.y-7.12+.02*sin(ax*30.)))*smoothstep(.12,.2,ax)*smoothstep(.82,.7,ax),lin(b.y,6.86-.2*ax,.028)*smoothstep(.36,.42,ax));m=max(m,smoothstep(.05,.04,ax)*smoothstep(6.5,6.45,b.y)*smoothstep(6.1,6.2,b.y));m*=.55+.6*rd(b*26.);c=mix(c,vec3(.30,.018,.012),clamp(m,0.,1.)*.86*step(.5,b.z));}
 if((uMarca&128)!=0){float m=smoothstep(.58,.62,fb(b*4.+2.));c=mix(c,vec3(.75,.52,.06),m*.85);}
 if((uMarca&256)!=0){float m=smoothstep(.05,.25,b.x+.5*fb(b*4.)-.12)*smoothstep(6.1,6.4,b.y)*smoothstep(7.9,7.4,b.y);alt+=m*(fb(b*11.)-.4)*1.1;c=mix(c,uPele*mix(vec3(1.05,.55,.48),vec3(.7,.33,.3),fb(b*7.)*1.6),m*.8);rug=mix(rug,.32,m);}
 if((uMarca&512)!=0){float m=smoothstep(.026,.018,length(vec2(b.x-.33,b.y-6.79)))*step(.8,b.z);alt+=m*.2;c=mix(c,vec3(.04,.02,.015),m*.9);}
 // sombra de contato entre o globo e a pálpebra
 for(int i=0;i<2;i++){float d=length(vP-uOl[i].xyz)/uOl[i].w;c*=mix(vec3(.70,.56,.52),vec3(1),smoothstep(1.0,1.16,d));}
 vec3 nb=relevo(vP,n,alt,.030*(1.+rg*.6));
 float nl=dot(nb,uL),s=sombra(uSL,uLM,vP,n,.012),s2=sombraLarga(uSL,uLM,vP,n,.04,.006);
 vec3 w=vec3(.115,.07,.055),dif=clamp((vec3(nl)+w)/(1.+w),0.,1.)*vec3(mix(s,s2,.62),mix(s,s2,.50),mix(s,s2,.46));
 float nd=dot(normalize(mix(nb,n,.3)),uD),sd=sombra(uSD,uDM,vP,n,.03);vec3 am=uDc*clamp((vec3(nd)+w*.6)/(1.+w*.6),0.,1.)*sd;
 vec3 r=c*(uLc*dif+am);
 float nv=max(dot(nb,v),0.),F=fres(nv,.035),sp=brilho(nb,v,uL,rug)*.75+brilho(nb,v,uL,rug*.55)*.18;
 r+=uLc*sp*s*.055*spec*uPar.z;r+=uDc*brilho(nb,v,uD,rug)*sd*.035*spec;r+=ceu(reflect(-v,nb))*F*.06*spec;
 if(gente){float tm=smoothstep(-.15,.2,nl)*smoothstep(.55,.15,nl);r+=c*uLc*tm*vec3(.10,.035,.02)*(.6+.4*s);}
 o=vec4(r,1);}`;

const FS_OLHO = COMUM + `
in vec3 vP,vN,vB,vQ;in vec2 vUV;in vec4 vM;in float vM2;out vec4 o;
uniform vec4 uOl[2],uOlN[2];uniform vec2 uPalp[2];uniform vec3 uIris[2];uniform vec3 uMira;uniform vec4 uTipo;
// uTipo: pupila (0 redonda, 1 fenda, 2 deitada), tamanho da íris, cor do branco, olho cego (1 = esquerdo)
void main(){int k=vM.x>.5?1:0;vec3 n=normalize(vP-uOl[k].xyz),v=normalize(uOlho-vP),f=normalize(uMira-uOl[k].xyz),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);
 vec3 q=vec3(dot(n,r),dot(n,u),dot(n,f));float d=length(q.xy),ir=uTipo.y,x=q.z<0.?9.:d/ir,a=atan(q.y,q.x);vec3 I=uIris[k];I=mix(I,vec3(dot(I,vec3(.3,.55,.15))),.38)*.8;vec3 nq=(vQ-uOlN[k].xyz)/uOlN[k].w;float px2=nq.x*nq.x,hi=uPalp[k].y-.30*px2,lo=uPalp[k].x+.22*px2;
 vec3 bra=mix(vec3(.60,.545,.49),I*.8,uTipo.z);bra=mix(bra,vec3(.50,.16,.11),smoothstep(.35,1.,abs(q.x))*.45*(1.-uTipo.z));float ve=smoothstep(.56,.6,fb(vec3(q.xy*14.,d*5.)));bra=mix(bra,vec3(.5,.1,.07),ve*.18*smoothstep(ir,.9,d)*(1.-uTipo.z));
 float fi=rd(vec3(cos(a)*7.,sin(a)*7.,d*4.))*.6+rd(vec3(cos(a)*17.,sin(a)*17.,d*7.))*.4;vec3 iri=I*(.35+1.25*fi);iri=mix(iri,I*vec3(1.5,1.2,.75),smoothstep(.62,.36,x)*.55);iri*=1.-.86*smoothstep(.70,.98,x);iri*=.7+.5*smoothstep(.35,-.5,q.y/ir);
 float pu=uTipo.x<.5?x:uTipo.x<1.5?length(q.xy*vec2(4.2,.95))/ir:length(q.xy*vec2(.9,3.2))/ir;iri*=smoothstep(.34,.41,pu);
 bool cego=uTipo.w>.5&&k==0;if(cego)iri=mix(iri,vec3(.45,.48,.47),.82);
 vec3 c=mix(iri,bra,smoothstep(.90,1.08,x));
 vec3 ni=normalize(n-f*.9*smoothstep(1.,.2,x));float s=sombra(uSL,uLM,vP,n,.02),sd=sombra(uSD,uDM,vP,n,.03);
 float ab=mix(.45,1.,smoothstep(hi+.02,hi-.16,nq.y))*mix(.55,1.,smoothstep(lo-.02,lo+.10,nq.y))*mix(.5,1.,smoothstep(.80,.50,abs(nq.x)));
 vec3 N=x<1.?ni:n;vec3 L=c*ab*(uLc*(max(dot(N,uL),0.)*.8+.12)*s+uDc*(max(dot(N,uD),0.)*.8+.15)*sd);
 vec3 nc=normalize(n+f*.35*smoothstep(1.15,.6,x));L+=uLc*min(brilho(nc,v,uL,.13)*s,14.)*.04*ab;L+=ceu(reflect(-v,nc))*(.028+.22*pow(1.-max(dot(nc,v),0.),4.))*ab;
 vec3 hj=normalize(v+normalize(vec3(-.55,.62,.56)));L+=vec3(1.,.95,.84)*smoothstep(.984,.994,dot(nc,hj))*1.25*smoothstep(1.3,1.,x);float lag=smoothstep(.05,.0,abs(nq.y-lo-.045))*smoothstep(.75,.4,abs(nq.x));L+=uLc*lag*.055*s+uDc*lag*.05*sd;
 o=vec4(L,1);}`;

const FS_CILIO = COMUM + `in vec3 vP,vN,vB,vQ;in vec2 vUV;in vec4 vM;in float vM2;out vec4 o;uniform sampler2D uTa;uniform vec3 uCab;uniform vec4 uOlN[2];uniform float uFem;void main(){int k=vQ.x>0.?0:1;float alt=(vQ.y-uOlN[k].y)/uOlN[k].w;if(alt<.06)discard;float a=texture(uTa,vec2(vUV.x,1.-vUV.y)).a;if(a<mix(.62,.40,uFem))discard;o=vec4(uCab*.05+.002,1);}`;

export const FS_FIO = COMUM + `
in vec3 vP,vT,vQ;in vec4 vC;in float vS,vW;out vec4 o;uniform vec3 uCor[8];uniform float uGris[8];uniform float uBri,uSem;
void main(){if(vW<.999&&h1(gl_FragCoord.xy+uSem*vec2(17.3,9.1)+vC.y*91.)>vW)discard;int k=int(vC.z*255.+.5);float r=vC.y,t=vC.x;vec3 c=uCor[k];
 c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),.18);c*=.66+.55*fract(r*7.31)+.5*(vC.w-.5);c=mix(c,c*vec3(1.22,1.03,.85),step(.8,fract(r*3.7))*.6);c=mix(c,mix(vec3(.30,.29,.27),vec3(.46,.45,.42),fract(r*5.1)),smoothstep(0.,.45,uGris[k]*1.45-fract(r*13.7))*uGris[k]);
 c*=mix(.42,1.08,smoothstep(0.,.45,t));vec3 T=normalize(vT),v=normalize(uOlho-vP),N=normalize(cross(T,cross(v,T)));vec3 nn=normalize(N+normalize(cross(T,v))*vS*.75);
 float s=sombra(uSL,uLM,vP,uL,.045),sd=sombra(uSD,uDM,vP,uD,.05);float tl=dot(T,uL),sl=sqrt(max(0.,1.-tl*tl)),td=dot(T,uD),sn=sqrt(max(0.,1.-td*td));
 vec3 L=c*(uLc*sl*(.42+.4*max(dot(nn,uL),0.))*s+uDc*sn*(.45+.45*max(dot(nn,uD),0.))*sd);
 vec3 h=normalize(uL+v);float j=(r-.5)*.16,e1=dot(normalize(T+N*(-.10+j)),h),e2=dot(normalize(T+N*(.14+j)),h);float p1=pow(sqrt(max(0.,1.-e1*e1)),130.),p2=pow(sqrt(max(0.,1.-e2*e2)),34.);
 L+=uLc*s*smoothstep(-.1,.3,dot(v,uL)+.8)*(p1*.055*vec3(1.,.95,.86)+p2*.55*c)*uBri;vec3 hd=normalize(uD+v);float e3=dot(T,hd);L+=uDc*sd*pow(sqrt(max(0.,1.-e3*e3)),40.)*.05*uBri;
 o=vec4(L,1);}`;

const FS_PECA = COMUM + `
in vec3 vP,vN,vB,vQ;in vec2 vUV;in vec4 vM;in float vM2;out vec4 o;uniform vec3 uCor2;uniform int uEst;
// materiais: 0 pano 1 veludo 2 brocado 3 metal polido 4 metal batido 5 malha 6 escamas 7 couro 8 osso 9 gema 10 pena 11 folha 12 chifre 13 pele viva 14 máscara 15 lã
float dm(float d,float w){return smoothstep(w+.012,w-.012,d);}
float flor(vec2 p,float r,float k){float a=atan(p.y,p.x),l=length(p);return max(dm(abs(l-r*(.72+.28*cos(a*k))),.022),dm(l,r*.26));}
// estampas do brocado: 0 romãs em malha ogival, 1 medalhões, 2 listras com losangos, 3 losangos, 4 florzinhas soltas, 5 faixas em ziguezague, 6 ondas em escama, 7 ramagem
float estampa(vec2 u,int k){
 if(k==0){u*=vec2(1.1,.62);float d=9.;vec2 c=vec2(0);for(int i=-1;i<3;i++){float n=floor(u.x)+float(i),s=mod(n,2.)<.5?1.:-1.;d=min(d,abs(u.x-n-s*.26*cos(u.y*6.2832)));}float n=floor(u.x+.5),par=mod(n,2.);vec2 p=vec2(u.x-n,(fract(u.y+(par<.5?.0:.5))-.5)/.62);vec2 p2=vec2(fract(u.x)-.5,0.);float g=max(dm(d,.035),dm(abs(d-.075),.012));vec2 q=vec2(u.x-n,(fract(u.y+(par<.5?.5:0.))-.5)*1.6);return max(g*.9,max(flor(q,.20,5.),dm(abs(length(q*vec2(1.,.72))-.27),.014)));}
 if(k==1){u*=1.15;float l=floor(u.y);u.x+=mod(l,2.)*.5;vec2 f=fract(u)-.5;float r=length(f),a=atan(f.y,f.x);float g=max(dm(abs(r-.43),.018),dm(abs(r-.31),.014));g=max(g,dm(length(vec2((fract(a*3.183)-.5)*.1*r*6.28,r-.37)),.024));g=max(g,flor(f,.2,8.));vec2 h=fract(u+.5)-.5;h.y=fract(u.y)-.5;return max(g,0.);}
 if(k==2){float x=fract(u.x*1.4)-.5;float g=max(dm(abs(abs(x)-.36),.02),dm(abs(abs(x)-.44),.010));vec2 p=vec2(x,fract(u.y*1.5)-.5);g=max(g,dm(abs(abs(p.x)*1.5+abs(p.y)-.34),.03));return max(g,dm(length(p),.06));}
 if(k==3){u*=1.7;vec2 p=vec2(u.x+u.y*.7,u.x-u.y*.7),f=fract(p)-.5;float g=dm(.5-max(abs(f.x),abs(f.y)),.035);g=max(g,flor(vec2(f.x+f.y,f.x-f.y)*.7,.2,4.));return g;}
 if(k==4){u*=1.9;float l=floor(u.y);u.x+=mod(l,2.)*.5;vec2 f=fract(u)-.5;float g=0.;f.x=abs(f.x);g=dm(length(vec2(f.x*2.1,f.y-.04))-.17+.25*max(0.,f.y-.1),0.);g=max(g,dm(abs(length(f-vec2(.14,-.0))-.10),.028)*step(-.04,f.y));g=max(g,dm(abs(f.y+.1),.022)*step(f.x,.15));g=max(g,dm(length(vec2(f.x*1.5,f.y+.2)),.07));return g;}
 if(k==5){float b=u.y*2.2,n=floor(b),t=fract(b),z=abs(fract(u.x*(mod(n,2.)<.5?3.:6.))-.5)*2.;float m=mod(n,3.);float g=dm(min(t,1.-t),.05);if(m<.5)g=max(g,dm(abs(t-.22-.5*z),.07));else if(m<1.5)g=max(g,step(abs(floor(t*7.)-3.)+floor(z*4.),2.));else g=max(g,step(z,t)*step(.1,t)*step(t,.9));return g;}
 if(k==6){u*=vec2(2.2,3.6);float g=0.;for(int j=2;j>=0;j--){float l=floor(u.y)-float(j)+1.;vec2 c=vec2((floor(u.x+mod(l,2.)*.5)+.5)-mod(l,2.)*.5,l);float r=length((u-c)*vec2(1.,.5));if(r<.52&&u.y>=l){g=max(dm(abs(r-.48),.03),max(dm(abs(r-.33),.026),dm(abs(r-.18),.024)));}}return g;}
 {u*=1.25;float y=u.y*3.1416,w=.28*sin(y*2.),s=mod(floor(u.x+.5),2.)<.5?1.:-1.;float x=u.x-floor(u.x+.5)-s*w*.8;float g=dm(abs(x),.028);vec2 p=vec2(x,fract(u.y*2.+.25)-.5);p.x=abs(p.x);vec2 q=p-vec2(.17,.02);float a=.7;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;g=max(g,dm(length(q*vec2(1.,2.4))-.13,0.));g=max(g,flor(vec2(u.x-floor(u.x)-.5+s*w*.2,fract(u.y)-.5),.12,5.));return g;}
}
void main(){int m=int(vM.w*255.+.5);vec3 n=normalize(vN),v=normalize(uOlho-vP);if(dot(n,v)<0.)n=-n;vec3 c=pow(vM.rgb,vec3(2.2));float alt=0.,rug=.8,metal=0.,sheen=0.,k=.03,tr=0.;
 vec2 u=vUV;if(m==0||m==15){float tw=m==15?150.:260.;alt=(sin(u.x*tw)*sin(u.y*tw))*.05+(fb(vQ*3.)-.4)*.5+(m==15?fb(vQ*28.)*.5:0.);c*=.82+.36*fb(vQ*vec3(5.,2.5,5.));sheen=.12;}
 if(m==1){c*=.75+.4*fb(vQ*4.);sheen=.75;alt=(fb(vQ*3.)-.4)*.5;}
 if(m==2){float d=estampa(u*(uEst==5?1.3:1.8),uEst);float fio=.8+.2*sin(u.y*420.);c=mix(c*(.9+.12*sin(u.x*300.)),uCor2*1.25*fio,d*.9);alt=d*.5+sin(u.y*420.)*.04;rug=mix(.7,.38,d);metal=d*.55;sheen=.25*(1.-d);}
 if(m==3){rug=.24;metal=1.;alt=(fb(vQ*6.)-.4)*.16+fb(vQ*24.)*.05;c*=.8+.3*fb(vQ*8.);}
 if(m==4){rug=.36;metal=1.;alt=(vor(vQ*9.).x)*-.5+(fb(vQ*20.)-.4)*.2;c*=.55+.65*fb(vQ*7.);}
 if(m==5){vec2 q=u*34.;float l=floor(q.y);q.x+=mod(l,2.)*.5;vec2 f=fract(q)-.5;float a=length(f*vec2(1.,1.15)),an=smoothstep(.16,.04,abs(a-.36));alt=an*.9;c*=mix(.10,1.,an);rug=.34;metal=.9;k=.02;}
 if(m==6){vec2 q=u*vec2(11.,13.);float l=floor(q.y);q.x+=mod(l,2.)*.5;vec2 f=fract(q);f.x-=.5;float e=length(vec2(f.x,max(0.,f.y-.5)));float s=smoothstep(.52,.44,e);alt=s*.6+f.y*.7;c*=mix(.25,1.,s)*(.75+.5*h1(vec2(floor(q.x),l)));rug=.36;metal=.75;}
 if(m==7){vec2 w=vor(vQ*16.);alt=smoothstep(0.,.2,w.y)*.25+(fb(vQ*5.)-.4)*.5;c*=.7+.5*fb(vQ*6.);rug=.6;}
 if(m==8){alt=(fb(vQ*vec3(20.,5.,20.))-.4)*.4;c*=.7+.45*fb(vQ*9.);rug=.4;}
 if(m==9){rug=.07;c*=.7;}
 if(m==10){float b=abs(u.x-.5)*2.,e=fract(u.y*46.-b*9.);alt=smoothstep(.0,.3,e)*smoothstep(1.,.6,e)*.4-b*.3;c*=.72+.4*smoothstep(.1,.5,e);float fe=rd(vec3(u.y*13.,floor(u.x*2.)*7.+c.r*40.,c.g*31.));if(b>.35&&fe>.70&&fract(u.y*13.+b*1.4)<.5*(b-.3))discard;c=mix(c,vec3(.45,.40,.30),smoothstep(.06,.02,b)*.8);c=mix(c,c*vec3(1.25,1.1,.8),smoothstep(.35,.0,u.y)*.6);c*=mix(1.,.14,smoothstep(.70,.80,u.y+.06*b+.05*fe)*vM2);c*=.85+.3*rd(vec3(u.y*60.-b*12.,b*3.,1.));tr=.35;rug=.55;sheen=.15;}
 if(m==11){float b=abs(u.x-.5)*2.;alt=-smoothstep(.1,0.,b)*.5+sin(u.y*30.-b*8.)*.06;c*=.8+.35*u.y;rug=.4;tr=.25;}
 if(m==12){alt=sin(u.y*60.)*.12+fb(vQ*9.)*.2;c*=.55+.6*u.y;rug=.35;}
 if(m==13){alt=fb(vQ*14.)*.3;c*=.8+.35*fb(vQ*8.);rug=.4;tr=.3;}
 if(m==14){alt=(fb(vQ*7.)-.4)*.25-smoothstep(.02,.0,abs(fb(vQ*2.6)-.46))*.2;c*=.8+.28*fb(vQ*3.);rug=.3;}
 vec3 nb=relevo(vP,n,alt,k);float nl=dot(nb,uL),s=sombra(uSL,uLM,vP,n,.016),nd=dot(nb,uD),sd=sombra(uSD,uDM,vP,n,.035),nv=max(dot(nb,v),0.);
 vec3 dc=c*(1.-metal*.92),F0=mix(vec3(.04),c*1.15,metal);
 vec3 L=dc*(uLc*(max(nl,0.)+tr*max(-nl,0.))*s+uDc*(max(nd,0.)+tr*max(-nd,0.))*sd);if(tr>0.)L+=dc*uLc*tr*.25;
 vec3 fr=F0+(1.-F0)*pow(1.-nv,5.)*(1.-rug);L+=uLc*min(brilho(nb,v,uL,rug)*2.8,m==9?9.:1.5)*s*F0*step(0.,nl);L+=uDc*brilho(nb,v,uD,max(rug,.3))*sd*F0*2.2;
 vec3 R=reflect(-v,nb);vec3 amb=ceu(R);amb*=mix(.35,1.1,smoothstep(-.2,.5,sin(R.x*5.+R.y*3.)*.5+.5));L+=amb*fr*(metal>.1?1.15:.55*(1.-rug))*mix(.35,1.,sd);
 float fz=pow(1.-nv,2.5);L+=c*sheen*fz*(uLc*s*.5*clamp(nl+.4,0.,1.)+uDc*sd*.9);if(m==9){L+=c*uLc*.7*pow(max(dot(-nb,uL)*.5+.6,0.),3.)+uLc*step(.93,dot(nb,normalize(v+uL)))*.9;}
 o=vec4(L,1);}`;
export const FS = { pele: FS_PELE, olho: FS_OLHO, cilio: FS_CILIO, peca: FS_PECA };

// ---------- pintura
export const VS_TELA = `#version 300 es
out vec2 u;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);u=p;gl_Position=vec4(p*2.-1.,0,1);}`;
const PRE = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D A,B,C;uniform vec2 px;uniform vec4 q,q2;
`;
export const FS_COPIA = PRE + `void main(){o=texture(A,u)*q.x;}`;
// junta busto e fundo e leva para a paleta: sombras verde-terra, luz amarela, contraste de fim de tarde
export const FS_JUNTA = PRE + `vec3 tom(vec3 c){c=max(c,0.)*q.x;return c*(1.+c/6.2)/(1.+c*.92);}
void main(){vec4 a=texture(A,u);vec3 f=texture(B,u).rgb;
 vec3 c=a.rgb+f*(1.-a.a);c=tom(c);float l=dot(c,vec3(.3,.55,.15));c=mix(vec3(l),c,mix(1.22,1.10,a.a));c=mix(c*vec3(.99,.98,.95),c*vec3(1.04,1.,.92),smoothstep(.02,.5,l));c+=vec3(.004,.0055,.003)*(1.-l);
 vec2 d=u-vec2(.5,.56);c*=1.-.55*smoothstep(.3,.95,length(d*vec2(1.,1.05)));
 o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),a.a);}`;
export const FS_TENSOR = PRE + `vec3 t(vec2 d){return texture(A,u+d*px).rgb;}void main(){vec3 x=(-t(vec2(-1,-1))-2.*t(vec2(-1,0))-t(vec2(-1,1))+t(vec2(1,-1))+2.*t(vec2(1,0))+t(vec2(1,1)))/4.,y=(-t(vec2(-1,-1))-2.*t(vec2(0,-1))-t(vec2(1,-1))+t(vec2(-1,1))+2.*t(vec2(0,1))+t(vec2(1,1)))/4.;o=vec4(dot(x,x),dot(y,y),dot(x,y),1);}`;
export const FS_BORRA = PRE + `void main(){vec4 s=vec4(0);float w=0.;for(int i=-9;i<=9;i++){float k=exp(-float(i*i)/(2.*q.z*q.z));s+=texture(A,u+q.xy*float(i)*px)*k;w+=k;}o=s/w;}`;
// Kuwahara anisotrópico: achata a cor em pinceladas que seguem a forma, sem borrar os contornos
export const FS_KUWA = PRE + `void main(){vec3 g=texture(B,u).xyz;float r=sqrt(max(0.,(g.y-g.x)*(g.y-g.x)+4.*g.z*g.z)),l1=.5*(g.y+g.x+r),l2=.5*(g.y+g.x-r);vec2 t=length(vec2(l1-g.x,-g.z))>1e-7?normalize(vec2(l1-g.x,-g.z)):vec2(0,1);float A0=l1+l2>1e-7?(l1-l2)/(l1+l2):0.;
 vec2 dc=(u-q2.xy)/q2.zw;float R=mix(q.x,q.y,smoothstep(.75,1.25,length(dc)));float a=R*clamp(1.+A0,1.,2.),b=R*clamp(1./(1.+A0),.5,1.);mat2 S=mat2(.5/a,0,0,.5/b),Ro=mat2(t.x,-t.y,t.y,t.x),SR=S*Ro;
 int mx=int(sqrt(a*a*t.x*t.x+b*b*t.y*t.y))+1,my=int(sqrt(a*a*t.y*t.y+b*b*t.x*t.x))+1;vec4 m[8];vec3 s[8];vec3 c=texture(A,u).rgb;for(int k=0;k<8;k++){m[k]=vec4(c,1)*.02;s[k]=c*c*.02;}
 for(int j=-my;j<=my;j++)for(int i=-mx;i<=mx;i++){vec2 v=SR*vec2(i,j);float d=dot(v,v);if(d>.25)continue;vec3 x=textureLod(A,u+vec2(i,j)*px,0.).rgb;float w=exp(-d*9.),an=(i==0&&j==0?0.:atan(v.y,v.x))/.7853982+8.;int k0=int(floor(an))&7;float f=fract(an);m[k0]+=vec4(x,1)*w*(1.-f);s[k0]+=x*x*w*(1.-f);int k1=(k0+1)&7;m[k1]+=vec4(x,1)*w*f;s[k1]+=x*x*w*f;}
 vec4 O=vec4(0);for(int k=0;k<8;k++){m[k].rgb/=m[k].w;s[k]=abs(s[k]/m[k].w-m[k].rgb*m[k].rgb);float s2=s[k].r+s[k].g+s[k].b,w=1./(1.+pow(255.*s2*3.,q.z*.5));O+=vec4(m[k].rgb*w,w);}
 vec3 k=O.rgb/O.w;o=vec4(mix(k,c,mix(.45,q.w,smoothstep(.75,1.25,length(dc)))),texture(A,u).a);}`;
// acabamento: sulco das cerdas seguindo a forma, trama da tela
export const FS_TINTA = PRE + `vec2 tg(vec2 p){vec3 g=texture(B,p).xyz;float r=sqrt(max(0.,(g.y-g.x)*(g.y-g.x)+4.*g.z*g.z)),l=.5*(g.y+g.x+r);vec2 t=vec2(l-g.x,-g.z);float n=length(t);return n>1e-6?t/n:vec2(.7,.7);}
float ced(vec2 p){float s=0.,w=0.;vec2 a=p,b=p;for(int i=0;i<9;i++){float k=1.-float(i)/10.;s+=k*(texture(C,a/px/256./q.w*.62).r+texture(C,b/px/256./q.w*.62).r);w+=2.*k;a+=tg(a)*px*1.7*q.w;b-=tg(b)*px*1.7*q.w;}return s/w;}
void main(){vec4 A0=texture(A,u);vec3 c=A0.rgb;float h=ced(u),hx=ced(u+vec2(px.x,0)),hy=ced(u+vec2(0,px.y));vec2 dc=(u-q2.xy)/q2.zw;float f=smoothstep(.6,1.3,length(dc)),am=mix(q.x,q.y,f);vec2 g=vec2(hx-h,hy-h);float l=dot(c,vec3(.3,.55,.15));
 c*=1.+(g.x*-1.6+g.y*1.6)*am*(1.-.4*l);c+=(h-.5)*am*.16*(.25+l);vec2 T=u/px/q.w;float tr=sin(T.x*2.1)*.5+sin(T.y*2.1)*.5;c*=1.+tr*.018*q.z;
 float bo=0.;for(int i=0;i<8;i++){float an=float(i)*.7854;bo+=texture(A,u+px*q.w*2.2*vec2(cos(an),sin(an))).a;}bo/=8.;float ct=smoothstep(.12,.5,bo)*smoothstep(.95,.5,bo);c*=1.-.42*ct*(.6+.8*h);
 vec3 v=(texture(A,u+px*vec2(1.2,0)).rgb+texture(A,u-px*vec2(1.2,0)).rgb+texture(A,u+px*vec2(0,1.2)).rgb+texture(A,u-px*vec2(0,1.2)).rgb)*.25;c+=(texture(A,u).rgb-v)*mix(.14,.35,f);
 o=vec4(clamp(c,0.,1.),1);}`;
