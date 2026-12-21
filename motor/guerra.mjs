// Guerra no mapa: combate automático, retirada, cerco e ocupação. Usado pelas fases combate e cerco e pela paz.
// Os números marcados (proposta) ficam aqui até o autor decidir; os atributos militares vêm da economia (disciplina, choque, fogo...).
import { emGuerra } from './diplomacia.mjs';
import { temFixa, FIXA } from './economia.mjs';
import { ESPECIAIS } from './unidades.mjs';

// qualidade de cada tipo de tropa por homem (proposta); levas valem 60% da tropa regular do mesmo tipo
export const QUALIDADE = { 'Infantaria leve': 1, 'Infantaria pesada': 1.35, 'Cavalaria leve': 1.4, 'Cavalaria pesada': 1.8 };
export const LEVA = 0.6, DEFESA_EM_CASA = 1.15, MINIMO_CERCO = 500;
// turnos-base de cerco por tipo de lugar (proposta); muralhas ×1,25 e castelo ×1,5, como na tabela de construções fixas
export const CERCO_BASE = { sem: 1, 'Cidade pequena': 2, 'Cidade média': 2, 'Cidade grande': 3, 'Sede de vassalo': 3, 'Capital de facção': 4 };

// sorteio repetível: o mesmo turno e a mesma província dão o mesmo resultado (voltar turno e repetir não muda a história)
export function sorte(semente) { let a = semente >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const dono = (T, id) => T.entidade[T.provincia[id].entidade_id]?.faccao_id ?? null;
export const controle = (T, id) => T.provincia[id].ocupante ?? dono(T, id);
// força de combate de um exército: homens × qualidade × atributos da facção
export function forca(x, eco) {
  const e = eco[x.faccao_id], sp = ESPECIAIS[x.tipo], q = (sp ? QUALIDADE[sp.base] * sp.fator : QUALIDADE[x.tipo] ?? 1) * (x.leva ? LEVA : 1);
  return x.efetivo * q * (e.disciplina / 100) * ((e.choque + e.fogo + e.manobra) / 300) * (e.esprit / 100);
}
// lados de uma batalha numa província: a facção mais forte presente contra todos os que estão em guerra com ela; quem é inimigo de um inimigo dela, e não dela, entra do lado dela
function lados(T, exs, eco) {
  const por = {}; for (const x of exs) por[x.faccao_id] = (por[x.faccao_id] ?? 0) + forca(x, eco);
  const fs = Object.keys(por).map(Number).sort((a, b) => por[b] - por[a]);
  for (const a of fs) {
    const E = fs.filter(f => emGuerra(T, a, f)); if (!E.length) continue;
    const A = fs.filter(f => !E.includes(f) && (f === a || E.some(e => emGuerra(T, f, e))));
    return [A, E];
  }
  return null;
}
// para onde um exército derrotado recua: vizinho sem inimigo, de preferência sob controle dele ou de quem não está em guerra com ele
function recuo(c, x, inimigos) {
  const T = c.T, viz = (c.base.viz[x.provincia_id] ?? []).map(v => v[0]), temInimigo = p => Object.values(T.exercito).some(y => y.provincia_id === p && inimigos.includes(y.faccao_id));
  const ok = viz.filter(p => !temInimigo(p)), nota = p => { const k = controle(T, p); return k === x.faccao_id ? 0 : k == null || !emGuerra(T, k, x.faccao_id) ? 1 : 2; };
  return ok.sort((a, b) => nota(a) - nota(b) || a - b)[0];
}
const fmt = x => Math.round(x).toLocaleString('pt-BR');
// os mortos saem da população do núcleo de quem lutou, em proporção ao tamanho de cada província (senão as levas mortas voltariam a ser convocáveis)
function enterrar(T, f, n) {
  const nuc = new Set(Object.values(T.entidade).filter(e => e.faccao_id === f && e.tipo === 'núcleo').map(e => e.id)), ps = Object.values(T.provincia).filter(p => nuc.has(p.entidade_id)), tot = ps.reduce((s, p) => s + p.populacao, 0);
  if (!tot || n <= 0) return; for (const p of ps) p.populacao = Math.max(0, p.populacao - Math.round(n * p.populacao / tot));
}

// Resolve todas as batalhas do turno. Devolve a lista de batalhas (para testes e eventos).
export function combater(c) {
  const T = c.T, eco = c.economia(), feitas = [], nome = id => T.faccao[id].nome;
  const provs = [...new Set(Object.values(T.exercito).map(x => x.provincia_id))].sort((a, b) => a - b);
  for (const p of provs) {
    for (let rodada = 0; rodada < 4; rodada++) {
      const aqui = Object.values(T.exercito).filter(x => x.provincia_id === p && x.efetivo > 0), l = lados(T, aqui, eco); if (!l) break;
      const [A, E] = l, xa = aqui.filter(x => A.includes(x.faccao_id)), xe = aqui.filter(x => E.includes(x.faccao_id)), d = dono(T, p), rnd = sorte(c.estado.turno * 7919 + p * 31 + rodada);
      const lado = (xs, fs) => xs.reduce((s, x) => s + forca(x, eco), 0) * (fs.includes(d) ? DEFESA_EM_CASA : 1) * (0.8 + 0.4 * rnd());
      const fa = lado(xa, A), fe = lado(xe, E), venceA = fa >= fe, [win, los] = venceA ? [xa, xe] : [xe, xa], r = Math.max(fa, fe) / Math.max(1, Math.min(fa, fe));
      const pPerde = Math.min(0.5, 0.12 + 0.1 * Math.min(r, 3)), pGanha = Math.max(0.03, Math.min(0.15, 0.12 / r));
      const homens = xs => xs.reduce((s, x) => s + x.efetivo, 0), antes = [homens(win), homens(los)], baixas = [0, 0];
      for (const [xs, k, i] of [[win, pGanha, 0], [los, pPerde, 1]]) for (const x of xs) { const b = Math.round(x.efetivo * k); x.efetivo -= b; baixas[i] += b; enterrar(T, x.faccao_id, b); }
      const inimigosDe = venceA ? A : E, destruidos = [];
      for (const x of los) {
        const q = x.efetivo >= 50 && recuo(c, x, inimigosDe);
        if (!q) { baixas[1] += x.efetivo; enterrar(T, x.faccao_id, x.efetivo); destruidos.push(x.nome); c.remover('exercito', x.id); continue; }
        x.provincia_id = q; x.rota = '[]';
      }
      for (const x of win) if (x.efetivo < 50) c.remover('exercito', x.id);
      const [fw, fl] = venceA ? [A, E] : [E, A], ladoNome = fs => fs.map(nome).join(' e ');
      const b = { provincia: p, vencedores: fw, vencidos: fl, homens: antes, baixas, destruidos };
      feitas.push(b);
      const texto = `Batalha de ${c.nome(p)}: ${ladoNome(fw)} (${fmt(antes[0])} homens) vence ${ladoNome(fl)} (${fmt(antes[1])}). Baixas: ${fmt(baixas[0])} e ${fmt(baixas[1])}${destruidos.length ? `; sem para onde recuar, ${destruidos.join(', ')} ${destruidos.length > 1 ? 'foram destruídos' : 'foi destruído'}` : ''}.`;
      c.evento('batalha', fw[0], texto, { provincia: p, faccoes: [...fw, ...fl] });
    }
  }
  return feitas;
}

// força de cerco: atributo Cerco de quem sitia contra Fortificações de quem controla, vezes as defesas da cidade
export function cercoNecessario(c, p) {
  const k = c.T.cidade[p], cap = Object.values(c.T.faccao).some(f => f.capital_id === p);
  let n = CERCO_BASE[cap ? 'Capital de facção' : k?.rank ?? 'sem'] ?? 1; const fx = k?.fixas ?? '';
  if (/Muralhas/.test(fx)) n *= 1.25; if (/Castelo/.test(fx)) n *= 1.5; return n;
}
// Cada província com exércitos em guerra com quem a controla, sem defensores, avança o cerco; ao completar, muda de controle.
// Província do próprio dono (ou de aliado dele) retomada volta ao dono.
export function sitiar(c) {
  const T = c.T, eco = c.economia(), nome = id => T.faccao[id].nome, sitiadas = new Set();
  for (const p of [...new Set(Object.values(T.exercito).map(x => x.provincia_id))].sort((a, b) => a - b)) {
    const k = controle(T, p), d = dono(T, p); if (k == null) continue;
    const hostis = Object.values(T.exercito).filter(x => x.provincia_id === p && emGuerra(T, x.faccao_id, k) && JSON.parse(x.rota).length === 0);
    const por = {}; for (const x of hostis) por[x.faccao_id] = (por[x.faccao_id] ?? 0) + x.efetivo;
    const s = Object.keys(por).map(Number).sort((a, b) => por[b] - por[a])[0]; if (!s || por[s] < MINIMO_CERCO) continue;
    const prov = T.provincia[p], precisa = cercoNecessario(c, p), passo = Math.max(0.25, eco[s].cerco / Math.max(1, eco[k].fortificacoes + (temFixa(T, p, 'Castelo') ? FIXA.CASTELO_FORT : 0)));   // Castelo: +5 de Fortificações ali
    sitiadas.add(p); prov.cerco = Math.round((prov.cerco + passo) * 1000) / 1000;
    if (prov.cerco + 1e-9 < precisa) { if (prov.cerco === Math.round(passo * 1000) / 1000) c.evento('cerco', s, `${nome(s)} cerca ${c.nome(p)} (${nome(k)}): ${Math.ceil((precisa - prov.cerco) / passo) + 1} turnos estimados`, { provincia: p, faccoes: [s, k] }); continue; }
    const volta = s === d || (d != null && !emGuerra(T, s, d));
    prov.ocupante = volta ? null : s; prov.cerco = 0;
    c.evento('cerco', s, volta ? `${c.nome(p)} foi retomada por ${nome(s)}${s === d ? '' : ` e devolvida a ${nome(d)}`}` : `${nome(s)} tomou ${c.nome(p)} de ${nome(k)}`, { provincia: p, faccoes: [s, k] });
  }
  for (const prov of Object.values(T.provincia)) if (prov.cerco && !sitiadas.has(prov.id)) prov.cerco = 0;      // cerco levantado
}
// Ocupações entre duas facções que fizeram as pazes (ou deixaram de estar em guerra) voltam ao dono
export function desocupar(T, x, y) {
  for (const p of Object.values(T.provincia)) { if (!p.ocupante) continue; const d = T.entidade[p.entidade_id]?.faccao_id; if ((p.ocupante === x && d === y) || (p.ocupante === y && d === x)) { p.ocupante = null; p.cerco = 0; } }
}
// províncias de `de` ocupadas por `por`, exceto capitais (não se cedem)
export const ocupadasPor = (T, de, por) => Object.values(T.provincia).filter(p => p.ocupante === por && T.entidade[p.entidade_id]?.faccao_id === de && !Object.values(T.faccao).some(f => f.capital_id === p.id)).map(p => p.id);
// passa províncias para o núcleo de quem ganhou; entidade de vassalo que fica sem terra some
export function ceder(c, ids, para) {
  const T = c.T, nuc = Object.values(T.entidade).find(e => e.faccao_id === para && e.tipo === 'núcleo'); if (!nuc) return 0; let n = 0;
  for (const id of ids) { const p = T.provincia[id]; if (!p) continue; p.entidade_id = nuc.id; p.ocupante = null; p.cerco = 0; n++; }
  const tem = new Set(Object.values(T.provincia).map(p => p.entidade_id)); for (const e of Object.values(T.entidade)) if (!tem.has(e.id) && e.tipo !== 'núcleo') delete T.entidade[e.id];
  return n;
}
// Placar de uma guerra entre x e y: quantas províncias cada um ocupa do outro
export const placar = (T, x, y) => ({ [x]: ocupadasPor(T, y, x).length, [y]: ocupadasPor(T, x, y).length });
// Vantagem de x sobre y para decidir a paz: províncias ocupadas de cada lado, a capital valendo 3 (não se cede, mas pesa)
export function vantagem(T, x, y) {
  const cap = new Set(Object.values(T.faccao).map(f => f.capital_id)), pts = (de, por) => Object.values(T.provincia).filter(p => p.ocupante === por && T.entidade[p.entidade_id]?.faccao_id === de).reduce((s, p) => s + (cap.has(p.id) ? 3 : 1), 0);
  return pts(y, x) - pts(x, y);
}
