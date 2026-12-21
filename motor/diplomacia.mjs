import { mudar, REP } from './reputacao.mjs';
import { tecFeita } from './unidades.mjs';
import { casar, solteiro, governante, linhaSucessao, quemMuda, lacoDeSangue } from './familia.mjs';
// Casus belli liberados pela árvore (ramo Diplomacia). Guerra com casus belli custa REP.GUERRA_CB em vez de REP.GUERRA.
// Ainda sem regra: diferença religiosa (DIP-10), purificação (DIP-14) e estado pirata (DIP-03), porque não há religião nem pirataria no jogo.
export const CASUS = [
  { id: 'DIP-04', nome: 'Disputa fronteiriça', vale: (base, T, f, a) => Object.values(T.provincia).some(p => T.entidade[p.entidade_id]?.faccao_id === f && (base.viz[p.id] ?? []).some(([v]) => T.entidade[T.provincia[v]?.entidade_id]?.faccao_id === a)) },
  { id: 'DIP-12', nome: 'Diferença cultural', vale: (base, T, f, a) => { const k = x => base.prov[T.faccao[x].capital_id]?.cultura; return !!k(f) && !!k(a) && k(f) !== k(a); } },
  { id: 'DIP-16', nome: 'Direito de conquista', vale: () => true }
];
export const SUBMISSAO_MIN = 4;   // vantagem mínima (capital ocupada vale 3) para exigir a submissão
export const casusBelli = (base, T, f, alvo) => CASUS.find(k => tecFeita(T, f, k.id) && k.vale(base, T, f, alvo)) ?? null;
import { desocupar, ocupadasPor, ceder, placar, vantagem } from './guerra.mjs';
// Regras das relações entre facções, usadas pelas ordens, pela fase do turno e pelo painel.
// Tabela relacao: vassalagem (a é vassalo de b), guerra (a atacou b), rival (a declarou b rival); aliança, defensiva e comércio são simétricas.
export const rels = T => Object.values(T.relacao ??= {});
export const entre = (T, x, y) => rels(T).filter(r => (r.a === x && r.b === y) || (r.a === y && r.b === x));
export const ativa = (T, x, y, tipo) => entre(T, x, y).find(r => r.situacao === 'ativa' && r.tipo === tipo);
export const suseranoDe = (T, f) => rels(T).find(r => r.situacao === 'ativa' && r.tipo === 'vassalagem' && r.a === f)?.b;
export const vassalosDe = (T, f) => rels(T).filter(r => r.situacao === 'ativa' && r.tipo === 'vassalagem' && r.b === f).map(r => r.a);
export const aliados = (T, f, tipos = ['alianca', 'defensiva']) => rels(T).filter(r => r.situacao === 'ativa' && tipos.includes(r.tipo) && (r.a === f || r.b === f)).map(r => r.a === f ? r.b : r.a);
export const emGuerra = (T, x, y) => !!ativa(T, x, y, 'guerra');
// quem recebe a proposta
export const destinatario = r => r.proposta_por === r.a ? r.b : r.a;

// Põe a guerra e chama os aliados. Do lado atacado entram aliados (plenos e defensivos), suserano e vassalos;
// do lado de quem ataca, só aliados plenos e vassalos. Ninguém entra contra quem também é seu aliado ou parente de vassalagem.
export function guerra(c, atacante, alvo) {
  const T = c.T, nome = id => T.faccao[id].nome, laco = (x, y) => aliados(T, x).includes(y) || suseranoDe(T, x) === y || suseranoDe(T, y) === x;
  const romper = (x, y) => { for (const r of entre(T, x, y)) if (r.tipo === 'comercio' || r.tipo === 'paz' || (r.situacao === 'proposta' && r.tipo !== 'guerra') || (r.tipo === 'vassalagem' && r.situacao === 'ativa')) delete T.relacao[r.id]; };
  const por = (a, b) => { if (a === b || emGuerra(T, a, b)) return false; romper(a, b); c.novo('relacao', { a, b, tipo: 'guerra', situacao: 'ativa', proposta_por: null, desde: c.estado.turno, termos: null }); return true; };
  const rival = entre(T, atacante, alvo).some(r => r.tipo === 'rival' && r.situacao === 'ativa'), traicao = suseranoDe(T, atacante) === alvo, cb = casusBelli(c.base, T, atacante, alvo);
  por(atacante, alvo); c.evento('diplomacia', atacante, `${nome(atacante)} declarou guerra a ${nome(alvo)}`, { faccoes: [atacante, alvo] });
  const defesa = new Set([...aliados(T, alvo), suseranoDe(T, alvo), ...vassalosDe(T, alvo)].filter(Boolean)), ataque = new Set([...aliados(T, atacante, ['alianca']), ...vassalosDe(T, atacante)]);
  const parente = lacoDeSangue(T, atacante, alvo);   // atacar a família do próprio cônjuge pega mal
  mudar(c, atacante, (cb ? REP.GUERRA_CB : rival ? REP.GUERRA_RIVAL : REP.GUERRA) + (traicao ? REP.TRAI_SUSERANO : 0) + (parente ? REP.GUERRA_PARENTE : 0), `declarou guerra a ${nome(alvo)}${traicao ? ', seu suserano' : ''}${parente ? ', parente pelo casamento' : ''}${cb ? `, com casus belli: ${cb.nome.toLowerCase()}` : rival ? ', seu rival' : ''}`);
  for (const j of defesa) if (j !== atacante && !ataque.has(j) && !laco(j, atacante) && por(atacante, j)) c.evento('diplomacia', j, `${nome(j)} entra na guerra ao lado de ${nome(alvo)}, contra ${nome(atacante)}`, { faccoes: [j, atacante] });
  for (const j of ataque) if (j !== alvo && !defesa.has(j) && !laco(j, alvo) && por(j, alvo)) c.evento('diplomacia', j, `${nome(j)} entra na guerra ao lado de ${nome(atacante)}, contra ${nome(alvo)}`, { faccoes: [j, alvo] });
}
// A proposta vira relação (ou, se é de paz, encerra a guerra)
export function efetivar(c, r) {
  const T = c.T, n = id => T.faccao[id].nome;
  if (r.tipo === 'paz') {
    // termos: branca (cada um fica com o que é seu), exigir (quem propôs leva as províncias que ocupa do outro) ou ceder (quem propôs entrega as que o outro ocupa)
    const t = JSON.parse(r.termos ?? '{}'), de = r.proposta_por, para = destinatario(r);
    const [ganha, perde] = t.tipo === 'exigir' ? [de, para] : t.tipo === 'ceder' ? [para, de] : [];
    const sub = t.tipo === 'submissao';   // o derrotado vira vassalo de quem propôs (Demanda por submissão, DIP-17)
    const ids = ganha ? (t.provincias ?? []).filter(id => ocupadasPor(T, perde, ganha).includes(id)) : [], k = ganha ? ceder(c, ids, ganha) : 0;
    for (const g of entre(T, r.a, r.b)) if (g.tipo === 'guerra') delete T.relacao[g.id]; delete T.relacao[r.id]; desocupar(T, r.a, r.b);
    if (sub) { c.novo('relacao', { a: para, b: de, tipo: 'vassalagem', situacao: 'ativa', proposta_por: de, desde: c.estado.turno, termos: null }); mudar(c, de, REP.SUBMISSAO, `submeteu ${n(para)}`); }
    if (k) mudar(c, ganha, REP.CONQUISTA * k, `tomou ${k === 1 ? '1 província' : `${k} províncias`} de ${n(perde)} na paz`);
    c.evento('diplomacia', r.a, `Paz entre ${n(r.a)} e ${n(r.b)}${sub ? `: ${n(para)} torna-se vassalo de ${n(de)}` : ''}${k ? `: ${n(perde)} cede ${k === 1 ? '1 província' : `${k} províncias`} a ${n(ganha)}` : ''}`, { faccoes: [r.a, r.b] }); return;
  }
  if (r.tipo === 'casamento') {                     // termos: { de, para } = personagens; quem não governa vai para a corte do outro
    const t = JSON.parse(r.termos ?? '{}'), a = T.personagem[t.de], b = T.personagem[t.para];
    if (!solteiro(T, a) || !solteiro(T, b) || a.faccao_id !== r.proposta_por || b.faccao_id !== destinatario(r)) { delete T.relacao[r.id]; return c.evento('diplomacia', r.proposta_por, `O casamento proposto entre ${n(r.a)} e ${n(r.b)} não pôde acontecer`, { faccoes: [r.a, r.b] }); }
    const { vai, fica } = casar(c, a, b); r.situacao = 'ativa'; r.desde = c.estado.turno; for (const x of [r.a, r.b]) mudar(c, x, REP.CASAMENTO, 'casamento real');
    return c.evento('diplomacia', r.a, `Casamento real: ${a.nome} (${n(r.proposta_por)}) casou-se com ${b.nome} (${n(destinatario(r))}); ${vai.nome} vai viver na corte de ${n(fica.faccao_id)}`, { faccoes: [r.a, r.b], personagem: vai.id });
  }
  r.situacao = 'ativa'; r.desde = c.estado.turno; if (['alianca', 'defensiva', 'comercio'].includes(r.tipo)) for (const x of [r.a, r.b]) mudar(c, x, REP.ACORDO, 'firmou um acordo');
  c.evento('diplomacia', r.a, r.tipo === 'vassalagem' ? `${n(r.a)} tornou-se vassalo de ${n(r.b)}` : `${({ alianca: 'Aliança', defensiva: 'Aliança defensiva', comercio: 'Acordo comercial' })[r.tipo]} entre ${n(r.a)} e ${n(r.b)}`, { faccoes: [r.a, r.b] });
}
// por que o NPC recusou um casamento (texto para o diário)
export function recusaCasamento(T, r) {
  const t = JSON.parse(r.termos ?? '{}'), a = T.personagem[t.de], b = T.personagem[t.para], quem = destinatario(r), g = governante(T, quem);
  if (a && b && quemMuda(T, a, b) === b && g && linhaSucessao(T, g)[0] === b) return `: não entrega ${b.nome}, ${JSON.parse(b.aparencia).sex === 'feminino' ? 'sua herdeira' : 'seu herdeiro'}`;
  return (T.faccao[r.proposta_por].reputacao ?? 0) <= REP.NPC_RECUSA ? ': reputação baixa demais' : entre(T, quem, r.proposta_por).some(x => x.tipo === 'rival' && x.situacao === 'ativa') ? ': são rivais' : '';
}
// Uma facção NPC responde às propostas sozinha: aceita comércio, defesa, aliança e paz de quem não é rival; aceita vassalos, nunca vira um.
export function respostaNpc(T, r) {
  const quem = destinatario(r), outro = r.proposta_por, rival = entre(T, quem, outro).some(x => x.tipo === 'rival' && x.situacao === 'ativa');
  if (r.tipo === 'vassalagem') return r.b === quem;
  if (r.tipo === 'casamento') {                     // não entrega o herdeiro a outra corte; o resto como as outras propostas
    const t = JSON.parse(r.termos ?? '{}'), a = T.personagem[t.de], b = T.personagem[t.para], g = governante(T, quem);
    if (!a || !b || (quemMuda(T, a, b) === b && g && linhaSucessao(T, g)[0] === b)) return false;
  }
  if (r.tipo === 'paz') {                                         // o NPC pesa o placar: quantas províncias cada lado ocupa do outro
    const t = JSON.parse(r.termos ?? '{}'), sc = placar(T, quem, outro), v = vantagem(T, quem, outro);   // a capital ocupada pesa 3
    return t.tipo === 'ceder' ? true : t.tipo === 'submissao' ? v <= -SUBMISSAO_MIN : t.tipo === 'exigir' ? sc[outro] >= 1 && v <= -2 : v <= 1;
  }
  return !rival && (T.faccao[outro].reputacao ?? 0) > REP.NPC_RECUSA;   // não confia em quem tem má reputação
}
