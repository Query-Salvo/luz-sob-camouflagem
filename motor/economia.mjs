// Contas da ficha, em funções puras. O servidor e o navegador usam este mesmo arquivo.
export const RANK_MIN = { pequena: 0, média: 1, grande: 2 };
import { tropaDe } from './unidades.mjs';
export const linhas = t => Object.values(t);
// Construções fixas das cidades (dados/construcoes.py). Só valem em cidade do núcleo que não esteja ocupada.
// Porto ainda sem efeito: não há exportação nem estaleiro.
export const FIXA = { MERCADO: 0.05, TEMPLO: 0.05, PACO_CENTR: 3, PACO_ESTAB: 0.1, QUARTEL_RESERVAS: 0.1, QUARTEL_RECRUTA: 0.1, CASTELO_FORT: 5 };
export const temFixa = (T, id, nome) => (T.cidade?.[id]?.fixas ?? '').split(', ').includes(nome);

// Organiza as tabelas de regras para busca rápida
export function prepararRegras(r) {
  const por = (t, k) => Object.fromEntries(r[t].map(l => [l[k], l]));
  const b = { bem: por('bem', 'nome'), tipo: por('construcao_tipo', 'id'), receita: por('receita', 'id'), nivelC: por('nivel_construcao', 'nivel'), nivelE: por('nivel_exploracao', 'nivel'),
    nivelP: por('nivel_prosperidade', 'nivel'), rank: por('rank_cidade', 'nome'), fixa: por('construcao_fixa', 'nome'), prov: por('provincia_base', 'id'), regra: Object.fromEntries(r.regra.map(l => [l.chave, l.valor])), viz: {} };
  b.tec = por('tecnologia', 'id'); for (const t of r.tecnologia) t.efeitos = []; for (const e of r.tecnologia_efeito) b.tec[e.tecnologia_id].efeitos.push(e);
  for (const x of r.receita) x.insumos = r.receita_insumo.filter(i => i.receita_id === x.id).sort((a, c) => a.ordem - c.ordem);
  for (const v of r.vizinho) { (b.viz[v.a] ??= []).push([v.b, v.rio]); (b.viz[v.b] ??= []).push([v.a, v.rio]); }
  return b;
}
export const producao = (base, p, porMil) => p.populacao / 1000 * porMil * base.nivelE[p.exploracao].coeficiente * base.bem[p.bem].volume;

// Mercado de uma entidade: oferta das províncias -> 1º estágio -> 2º estágio
export function mercado(base, provs, construcoes, prim) {
  const porMil = prim?.PRODUCAO_POR_MIL ?? base.regra.PRODUCAO_POR_MIL, premio = prim?.PREMIO_IMPORTACAO ?? base.regra.PREMIO_IMPORTACAO;
  const oferta = {}, demanda = {}, feito1 = {}, demanda2 = {}, resultado = {};
  let valorBruto = 0, lucro = 0;
  for (const p of provs) { const u = producao(base, p, porMil); oferta[p.bem] = (oferta[p.bem] ?? 0) + u; valorBruto += u * base.bem[p.bem].preco; }
  const qtd = (c, i) => base.nivelC[c.nivel].producao * i.quantidade * base.nivelC[c.nivel].fator_insumo;
  for (const c of construcoes) for (const i of base.receita[c.receita_id].insumos) {
    const d = base.bem[i.bem].tipo === 'manufatura' ? demanda2 : demanda; d[i.bem] = (d[i.bem] ?? 0) + qtd(c, i);
  }
  const abast = b => base.bem[b].tipo === 'manufatura' ? (demanda2[b] ? Math.min(1, (feito1[b] ?? 0) / demanda2[b]) : 1) : (demanda[b] ? Math.min(1, (oferta[b] ?? 0) / demanda[b]) : 1);
  for (const est of [1, 2]) for (const c of construcoes) {
    const r = base.receita[c.receita_id]; if (r.estagio !== est) continue;
    const n = base.nivelC[c.nivel], ef = abast(r.insumos[0].bem), preco = base.bem[r.produto].preco, feito = n.producao * ef;
    const insumos = r.insumos.reduce((s, i, k) => s + qtd(c, i) * base.bem[i.bem].preco * (k ? 1 + premio * (1 - abast(i.bem)) : 1), 0) * ef;
    const manut = n.producao * preco * n.manutencao, l = feito * preco - insumos - manut;
    if (est === 1) feito1[r.produto] = (feito1[r.produto] ?? 0) + feito;
    resultado[c.id] = { produto: r.produto, eficiencia: ef, producao: feito, valor: feito * preco, insumos, manutencao: manut, lucro: l }; lucro += l;
  }
  return { oferta, demanda, feito1, demanda2, abast, resultado, valorBruto, lucro };
}

// Resumo econômico e militar de todas as facções
// opc.fixas = false: sem os efeitos das construções fixas (é assim que as fichas das facções calculam; o teste de paridade usa)
export function economia(base, estado, opc = {}) {
  const T = estado.tabelas, ent = T.entidade, provs = {}, cons = {}, mod = {}, prim = {}, exer = {}, tropa = {}, saida = {};
  const ents = {}; for (const e of linhas(ent)) (ents[e.faccao_id] ??= []).push(e);
  for (const p of linhas(T.provincia)) (provs[p.entidade_id] ??= []).push(p);
  for (const c of linhas(T.construcao)) (cons[T.provincia[c.cidade_id].entidade_id] ??= []).push(c);
  for (const m of linhas(T.modificador)) { const f = mod[m.faccao_id] ??= {}; f[m.alvo] = (f[m.alvo] ?? 0) + m.valor; }
  for (const p of linhas(T.primitivo)) (prim[p.faccao_id] ??= {})[p.chave] = p.valor;
  for (const t of linhas(T.tropa)) (tropa[t.faccao_id] ??= {})[t.tipo] = t;
  for (const e of linhas(T.exercito)) (exer[e.faccao_id] ??= []).push(e);
  for (const f of linhas(T.faccao)) {
    const P = prim[f.id], M = a => mod[f.id]?.[a] ?? 0, mil = a => M(a) + M('ATRIBUTOS_MILITARES');
    const r = { populacao: 0, populacao_vassalos: 0, provincias: 0, ocupadas: 0, impostos: 0, materias: 0, construcoes: 0, tributos: 0, comercio_vassalos: 0 };
    // fixas das cidades livres do núcleo
    const nucLivres = opc.fixas === false ? [] : (ents[f.id] ?? []).filter(e => e.tipo === 'núcleo').flatMap(e => provs[e.id] ?? []).filter(p => !p.ocupante && T.cidade[p.id]), tem = n => nucLivres.filter(p => temFixa(T, p.id, n));
    r.fixas = {}; for (const p of nucLivres) for (const n of (T.cidade[p.id].fixas || '').split(', ').filter(Boolean)) r.fixas[n] = (r.fixas[n] ?? 0) + 1;
    r.manut_fixas = Object.entries(r.fixas).reduce((s, [n, k]) => s + k * (base.fixa[n]?.manutencao ?? 0), 0);
    const paco = tem('Paço do governo').length > 0, quartel = tem('Quartel').length > 0;
    r.centralizacao = P.PODER_COROA + f.apt_adm * 0.5 + f.imperio * 0.3 + M('CENTR') + (paco ? FIXA.PACO_CENTR : 0);
    r.taxa = P.IMPOSTO_BASE + M('TAXA') + f.apt_adm * 0.2;
    let custoVas = 0;
    for (const e of ents[f.id] ?? []) {
      const ps = provs[e.id] ?? []; r.provincias += ps.length;
      // província ocupada pelo inimigo não paga imposto, não produz e não manda tributo
      const ls = ps.filter(p => !p.ocupante), livres = new Set(ls.map(p => p.id)); r.ocupadas += ps.length - ls.length;
      const pop = ps.reduce((s, p) => s + p.populacao, 0), popL = ls.reduce((s, p) => s + p.populacao, 0);
      if (e.tipo === 'núcleo') {
        r.populacao += pop;
        for (const p of ls) r.impostos += p.populacao * (r.centralizacao + r.taxa) / 100 * (1 + base.nivelP[p.prosperidade].impostos);
        const m = mercado(base, ls, (cons[e.id] ?? []).filter(c => livres.has(c.cidade_id)), P); r.materias += m.valorBruto;
        r.mercados = tem('Mercado').reduce((s, p) => s + producao(base, p, P.PRODUCAO_POR_MIL) * base.bem[p.bem].preco * FIXA.MERCADO, 0); r.materias += r.mercados; r.construcoes += m.lucro;
      } else {
        r.populacao_vassalos += pop; custoVas += pop * P.CUSTO_DIP_VASSALO; r.tributos += popL * P.TRIBUTO_VASSALO * (e.nivel_vassalagem + M('VASSALAGEM'));
        r.comercio_vassalos += P.PARTE_COMERCIO_VASSALO * ls.reduce((s, p) => s + producao(base, p, P.PRODUCAO_POR_MIL) * base.bem[p.bem].preco, 0);
      }
    }
    r.rendimentos = r.impostos + r.materias + r.construcoes + r.tributos + r.comercio_vassalos;
    const popTemplo = tem('Templo').reduce((s, p) => s + p.populacao, 0);
    r.estabilidade = (r.populacao - popTemplo * FIXA.TEMPLO) * P.ESTABILIDADE_BASE * (1 - f.desconto_estabilidade) * Math.max(0, 1 + M('ESTAB')) * (paco ? 1 - FIXA.PACO_ESTAB : 1);
    r.vassalagem = custoVas * (1 - f.reputacao) * Math.max(0, 1 + M('DIP'));
    // levas convocadas (leva = 1) pagam a manutenção de milícia e não gastam as reservas do exército regular
    const es = exer[f.id] ?? [], cav = e => /cavalaria/i.test(e.tipo), lev = es.filter(e => e.leva), reg = es.filter(e => !e.leva); r.soldados = reg.reduce((s, e) => s + e.efetivo, 0);
    r.levas_inf_mob = lev.filter(e => !cav(e)).reduce((s, e) => s + e.efetivo, 0); r.levas_cav_mob = lev.filter(cav).reduce((s, e) => s + e.efetivo, 0);
    r.exercito = reg.reduce((s, e) => s + e.efetivo * (tropaDe(tropa[f.id], e.tipo)?.manutencao ?? 0), 0); r.manut_levas = r.levas_inf_mob * (P.MANUT_MIL_INF ?? 0) + r.levas_cav_mob * (P.MANUT_MIL_CAV ?? 0); r.exercito += r.manut_levas;
    r.gastos = r.estabilidade + r.vassalagem + r.exercito + r.manut_fixas; r.lucro = r.rendimentos - r.gastos;
    r.reservas = Math.max(0, r.populacao * P.MANPOWER * (quartel ? 1 + FIXA.QUARTEL_RESERVAS : 1) - r.soldados);
    r.disciplina = P.BASE_DISCIPLINA + f.apt_mil + mil('DISC'); r.logistica = P.BASE_LOGISTICA + f.apt_adm + mil('LOG'); r.marcha = P.BASE_MARCHA + f.apt_mil + mil('MARCHA');
    r.esprit = P.BASE_ESPRIT + f.elan + M('HAB_ELAN') + mil('ESPRIT'); r.cerco = P.BASE_CERCO + r.logistica * .25 + mil('CERCO'); r.fortificacoes = P.BASE_FORTIF + r.logistica * .25 + mil('FORTIF');
    r.coesao = P.BASE_COESAO + r.disciplina * .2 + mil('COESAO'); r.choque = P.BASE_CHOQUE + r.disciplina * .2 + mil('CHOQUE'); r.fogo = P.BASE_FOGO + (r.disciplina + r.esprit) * .1 + mil('FOGO');
    r.iniciativa = P.BASE_INICIATIVA + r.disciplina * .1 + r.esprit * .2 + mil('INIC'); r.manobra = P.BASE_MANOBRA + (r.esprit + r.marcha) * .1 + mil('MANOBRA');
    r.levies_inf = r.populacao * P.MIL_INF_HAB * (1 + M('LEVIES')); r.levies_cav = r.populacao * P.MIL_CAV_HAB * (1 + M('LEVIES')) * (1 + M('CAV'));
    r.levies_inf_vas = r.populacao_vassalos * (P.LEVY_INF_VASSALO ?? 0); r.levies_cav_vas = r.populacao_vassalos * (P.LEVY_CAV_VASSALO ?? 0);
    r.levas_inf = Math.max(0, Math.floor(r.levies_inf + r.levies_inf_vas - r.levas_inf_mob)); r.levas_cav = Math.max(0, Math.floor(r.levies_cav + r.levies_cav_vas - r.levas_cav_mob));   // ainda por convocar
    r.crescimento = P.CRESCIMENTO; saida[f.id] = r;
  }
  diplomacia(base, T, saida, prim, mod);
  return saida;
}
export const TIPOS_RELACAO = { vassalagem: 'Vassalagem', guerra: 'Guerra', alianca: 'Aliança', defensiva: 'Aliança defensiva', rival: 'Rivalidade', comercio: 'Acordo comercial', paz: 'Paz' };
// Relações entre facções (tabela relacao). Cada uma pesa nos gastos diplomáticos; o acordo comercial e a vassalagem também rendem.
// Custo = população do núcleo × regra DIP_<TIPO> × (1 − reputação) × (1 + modificador DIP), o mesmo desconto da vassalagem.
function diplomacia(base, T, saida, prim, mod) {
  const R = base.regra, desconto = id => (1 - (T.faccao[id].reputacao ?? 0)) * Math.max(0, 1 + (mod[id]?.DIP ?? 0)), custo = (id, k) => saida[id].populacao * (R[k] ?? 0) * desconto(id);
  for (const r of Object.values(saida)) Object.assign(r, { relacoes: [], diplomacia: 0, comercio_acordos: 0, tributo_faccoes: 0, tributo_suserano: 0, subsidio_suserano: 0 });
  const poe = (x, id, outro, papel, gasto, renda) => saida[id].relacoes.push({ id: x.id, tipo: x.tipo, outro, papel, gasto, renda });
  for (const x of linhas(T.relacao ?? {})) {
    const A = saida[x.a], B = saida[x.b]; if (x.situacao !== 'ativa' || !A || !B) continue;
    if (x.tipo === 'vassalagem') {                                   // a é vassalo de b: mesma conta dos vassalos de domínio, com subsídio cheio
      const P = prim[x.b], pop = A.populacao, tributo = pop * (P.TRIBUTO_VASSALO ?? 0), sub = pop * (P.CUSTO_DIP_VASSALO ?? 0), cs = sub * desconto(x.b);
      B.diplomacia += cs; B.tributo_faccoes += tributo; poe(x, x.b, x.a, 'suserano', cs, tributo);
      A.tributo_suserano += tributo; A.subsidio_suserano += sub; poe(x, x.a, x.b, 'vassalo', tributo, sub);
    } else if (x.tipo === 'casamento') {                         // laço de casamento: não custa nada
      poe(x, x.a, x.b, 'parte', 0, 0); poe(x, x.b, x.a, 'parte', 0, 0);
    } else if (x.tipo === 'rival') {
      const g = custo(x.a, 'DIP_RIVAL'); A.diplomacia += g; poe(x, x.a, x.b, 'declarou', g, 0); poe(x, x.b, x.a, 'alvo', 0, 0);
    } else {
      const k = `DIP_${{ guerra: 'GUERRA', alianca: 'ALIANCA', defensiva: 'DEFENSIVA', comercio: 'COMERCIO' }[x.tipo]}`;
      for (const [id, outro] of [[x.a, x.b], [x.b, x.a]]) {
        const g = custo(id, k), renda = x.tipo === 'comercio' ? (R.RENDA_COMERCIO ?? 0) * saida[outro].materias : 0;
        saida[id].diplomacia += g; saida[id].comercio_acordos += renda; poe(x, id, outro, x.tipo === 'guerra' ? (id === x.a ? 'atacante' : 'defensor') : 'parte', g, renda);
      }
    }
  }
  for (const r of Object.values(saida)) { r.rendimentos += r.comercio_acordos + r.tributo_faccoes + r.subsidio_suserano; r.gastos += r.diplomacia + r.tributo_suserano; r.lucro = r.rendimentos - r.gastos; }
}

// Contas de um domínio só: o núcleo de uma facção ou um vassalo. É o 2º clique no mapa e a base da ficha do vassalo.
export function dominio(base, estado, eid) {
  const T = estado.tabelas, e = T.entidade[eid], f = T.faccao[e.faccao_id], P = {}, M = {}, soma = (l, g) => l.reduce((s, x) => s + g(x), 0);
  for (const p of linhas(T.primitivo)) if (p.faccao_id === e.faccao_id) P[p.chave] = p.valor;
  for (const m of linhas(T.modificador)) if (m.faccao_id === e.faccao_id) M[m.alvo] = (M[m.alvo] ?? 0) + m.valor;
  const ps = linhas(T.provincia).filter(p => p.entidade_id === eid), ids = new Set(ps.map(p => p.id)), cons = linhas(T.construcao).filter(c => ids.has(c.cidade_id)), porMil = P.PRODUCAO_POR_MIL ?? base.regra.PRODUCAO_POR_MIL;
  const r = { populacao: soma(ps, p => p.populacao), provincias: ps.length, cidades: linhas(T.cidade).filter(c => ids.has(c.id)), construcoes: cons.length, materias: soma(ps, p => producao(base, p, porMil) * base.bem[p.bem].preco), bens: {} };
  for (const p of ps) r.bens[p.bem] = (r.bens[p.bem] ?? 0) + 1;
  if (!f) return r;
  if (e.tipo === 'núcleo') {
    const centr = P.PODER_COROA + f.apt_adm * 0.5 + f.imperio * 0.3 + (M.CENTR ?? 0), taxa = P.IMPOSTO_BASE + (M.TAXA ?? 0) + f.apt_adm * 0.2;
    r.impostos = soma(ps, p => p.populacao * (centr + taxa) / 100 * (1 + base.nivelP[p.prosperidade].impostos)); r.lucro_construcoes = mercado(base, ps, cons, P).lucro;
    r.rendimentos = r.impostos + r.materias + r.lucro_construcoes;
  } else {
    r.nivel = e.nivel_vassalagem + (M.VASSALAGEM ?? 0); r.tributo = r.populacao * P.TRIBUTO_VASSALO * r.nivel; r.comercio = P.PARTE_COMERCIO_VASSALO * r.materias;
    r.custo_diplomatico = r.populacao * P.CUSTO_DIP_VASSALO * (1 - f.reputacao) * Math.max(0, 1 + (M.DIP ?? 0)); r.saldo = r.tributo + r.comercio - r.custo_diplomatico;
    r.subsidio = r.populacao * P.CUSTO_DIP_VASSALO; r.tributo_liquido = r.tributo + r.comercio - r.subsidio;   // subsídio cheio, sem o desconto de reputação (decisão do autor, 20/12/2026)
  }
  return r;
}
