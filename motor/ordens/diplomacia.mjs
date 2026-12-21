// Ordens diplomáticas. dados = { acao, alvo, tipo } ou { acao, id }.
// declarar: guerra ou rival, vale sozinha. propor: alianca, defensiva, comercio, paz, vassalo (eu viro vassalo do alvo) ou suserano (o alvo vira meu vassalo); o outro aceita ou recusa.
// aceitar / recusar: id da proposta recebida. romper: id da relação (guerra só acaba com paz).
import { entre, ativa, suseranoDe, destinatario, guerra, efetivar, SUBMISSAO_MIN } from '../diplomacia.mjs';
import { tecFeita } from '../unidades.mjs';
import { ocupadasPor, vantagem } from '../guerra.mjs';
import { mudar, REP } from '../reputacao.mjs';
import { solteiro, quemMuda } from '../familia.mjs';
// paz: dados.termos = 'branca' (padrão), 'exigir' (as províncias do alvo que você ocupa) ou 'ceder' (as suas que o alvo ocupa)
const PROPOSTAS = { alianca: 'uma aliança', defensiva: 'uma aliança defensiva', comercio: 'um acordo comercial', paz: 'a paz', vassalo: 'tornar-se seu vassalo', suserano: 'que se torne seu vassalo', casamento: 'um casamento real' };
const casal = (c, de, para) => `${c.T.personagem[de]?.nome ?? '?'} com ${c.T.personagem[para]?.nome ?? '?'}`;
const n = (c, id) => c.T.faccao[id]?.nome ?? '?';
export default {
  tipo: 'diplomacia', nome: 'Diplomacia',
  validar(c, { acao, alvo, tipo, id, termos, de, para }, f) {
    const T = c.T;
    if (acao === 'aceitar' || acao === 'recusar') { const r = T.relacao?.[id]; if (!r || r.situacao !== 'proposta' || destinatario(r) !== f) return 'Proposta não encontrada.'; if (acao === 'aceitar' && r.tipo === 'vassalagem' && r.a === f && suseranoDe(T, f)) return 'Você já é vassalo de outra facção.'; return; }
    if (acao === 'romper') {
      const r = T.relacao?.[id]; if (!r || r.situacao !== 'ativa' || (r.a !== f && r.b !== f)) return 'Relação não encontrada.';
      if (r.tipo === 'guerra') return 'A guerra só acaba com a paz: proponha a paz.';
      if (r.tipo === 'casamento') return 'O casamento só acaba com a morte de um dos cônjuges.';
      if (r.tipo === 'rival' && r.a !== f) return 'Só quem declarou a rivalidade pode desfazê-la.';
      if (r.tipo === 'vassalagem' && r.b !== f) return 'O vassalo só sai da vassalagem pela guerra.'; return;
    }
    if (!T.faccao[alvo] || alvo === f) return 'Escolha outra facção.';
    const tem = t => ativa(T, f, alvo, t), aliado = tem('alianca') || tem('defensiva'), rival = entre(T, f, alvo).some(r => r.tipo === 'rival' && r.situacao === 'ativa');
    if (acao === 'declarar') {
      if (tipo === 'guerra') { if (tem('guerra')) return 'Já estão em guerra.'; if (aliado) return 'Rompa a aliança antes de declarar guerra.'; if (suseranoDe(T, alvo) === f) return 'Liberte o vassalo antes de atacá-lo.'; return; }
      if (tipo === 'rival') { if (entre(T, f, alvo).some(r => r.tipo === 'rival' && r.a === f)) return 'Já é seu rival.'; if (aliado) return 'Rompa a aliança antes.'; return; }
      return 'Declaração desconhecida.';
    }
    if (acao !== 'propor' || !PROPOSTAS[tipo]) return 'Ação diplomática desconhecida.';
    const t = tipo === 'vassalo' || tipo === 'suserano' ? 'vassalagem' : tipo;
    if (entre(T, f, alvo).some(r => r.situacao === 'proposta' && r.tipo === t)) return 'Já há uma proposta dessas esperando resposta.';
    if (tipo === 'paz') {
      if (!tem('guerra')) return 'Não estão em guerra.'; if (termos && !['branca', 'exigir', 'ceder', 'submissao'].includes(termos)) return 'Termos de paz desconhecidos.';
      if (termos === 'submissao') { if (!tecFeita(T, f, 'DIP-17')) return 'Exigir a submissão pede a tecnologia Demanda por submissão.'; if (vantagem(T, f, alvo) < SUBMISSAO_MIN) return `Para exigir a submissão é preciso vantagem de ${SUBMISSAO_MIN} (cada província ocupada vale 1, a capital 3); você tem ${vantagem(T, f, alvo)}.`; if (suseranoDe(T, alvo)) return `${n(c, alvo)} já é vassalo de alguém.`; if (suseranoDe(T, f) === alvo) return 'Ele é o seu suserano.'; return; }
      if (termos === 'exigir' && !ocupadasPor(T, alvo, f).length) return 'Você não ocupa nenhuma província dele que possa exigir (capitais não se cedem).';
      if (termos === 'ceder' && !ocupadasPor(T, f, alvo).length) return 'Ele não ocupa nenhuma província sua.'; return;
    }
    if (tem('guerra')) return 'Estão em guerra: proponha a paz primeiro.';
    if (tipo === 'casamento') {
      const a = T.personagem[de], b = T.personagem[para];
      if (!a || a.faccao_id !== f || !solteiro(T, a)) return 'Escolha alguém solteiro e adulto da sua corte.';
      if (!b || b.faccao_id !== alvo || !solteiro(T, b)) return 'Escolha alguém solteiro e adulto da outra corte.';
      if (a.papel === 'governante' && b.papel === 'governante') return 'Dois governantes não se casam: as cortes não se juntam.'; return;
    }
    if (t !== 'vassalagem' && tem(t)) return 'Esse acordo já existe.';
    if ((t === 'alianca' || t === 'defensiva') && rival) return 'Rivais não se aliam.';
    if (t === 'alianca' && tem('defensiva') || t === 'defensiva' && tem('alianca')) return 'Já são aliados; rompa a aliança atual para trocar de tipo.';
    if (t === 'vassalagem') { const [v, s] = tipo === 'vassalo' ? [f, alvo] : [alvo, f]; if (suseranoDe(T, v)) return `${n(c, v)} já é vassalo de alguém.`; if (suseranoDe(T, s) === v) return 'Seria vassalo do próprio vassalo.'; }
  },
  custo: () => 0,
  descrever(c, { acao, alvo, tipo, id, termos, de, para }, f) {
    const r = c.T.relacao?.[id], par = r && `${n(c, r.a)} e ${n(c, r.b)}`;
    if (acao === 'declarar') return tipo === 'guerra' ? `Declarar guerra a ${n(c, alvo)}` : `Declarar ${n(c, alvo)} rival`;
    if (acao === 'propor' && tipo === 'paz') { const k = termos === 'exigir' ? ocupadasPor(c.T, alvo, f).length : termos === 'ceder' ? ocupadasPor(c.T, f, alvo).length : 0, pv = k === 1 ? '1 província' : `${k} províncias`; return `Propor a ${n(c, alvo)} a paz${termos === 'exigir' ? `, exigindo ${pv} que você ocupa` : termos === 'ceder' ? `, cedendo ${pv} que ele ocupa` : termos === 'submissao' ? ', exigindo que se torne seu vassalo' : ' branca'}`; }
    if (acao === 'propor' && tipo === 'casamento') return `Propor a ${n(c, alvo)} o casamento de ${casal(c, de, para)}`;
    if (acao === 'propor') return `Propor a ${n(c, alvo)} ${PROPOSTAS[tipo]}`;
    if (acao === 'aceitar') return `Aceitar a proposta (${r.tipo === 'vassalagem' ? `vassalagem de ${n(c, r.a)} a ${n(c, r.b)}` : `${r.tipo === 'paz' ? 'paz' : { alianca: 'aliança', defensiva: 'aliança defensiva', comercio: 'acordo comercial', casamento: 'casamento real' }[r.tipo]} entre ${par}`})`;
    if (acao === 'recusar') return `Recusar a proposta de ${n(c, r.proposta_por)}`;
    return r.tipo === 'vassalagem' ? `Libertar ${n(c, r.a)} da vassalagem` : `Romper ${({ alianca: 'a aliança', defensiva: 'a aliança defensiva', comercio: 'o acordo comercial', rival: 'a rivalidade' })[r.tipo]} entre ${par}`;
  },
  aplicar(c, { acao, alvo, tipo, id, termos, de, para }, f) {
    const T = c.T;
    if (acao === 'declarar') { if (tipo === 'guerra') return guerra(c, f, alvo); c.novo('relacao', { a: f, b: alvo, tipo: 'rival', situacao: 'ativa', proposta_por: null, desde: c.estado.turno, termos: null }); return c.evento('diplomacia', f, `${n(c, f)} declarou ${n(c, alvo)} seu rival`, { faccoes: [f, alvo] }); }
    if (acao === 'propor') {
      const [a, b] = tipo === 'vassalo' ? [f, alvo] : tipo === 'suserano' ? [alvo, f] : [f, alvo];
      const t = tipo === 'casamento' ? JSON.stringify({ de, para }) : tipo === 'paz' ? JSON.stringify({ tipo: termos ?? 'branca', provincias: termos === 'exigir' ? ocupadasPor(T, alvo, f) : termos === 'ceder' ? ocupadasPor(T, f, alvo) : [] }) : null;
      c.novo('relacao', { a, b, tipo: tipo === 'vassalo' || tipo === 'suserano' ? 'vassalagem' : tipo, situacao: 'proposta', proposta_por: f, desde: c.estado.turno, termos: t });
      const k = tipo === 'paz' ? JSON.parse(t).provincias.length : 0, pv = k === 1 ? '1 província' : `${k} províncias`, oque = tipo !== 'paz' ? PROPOSTAS[tipo] : termos === 'exigir' ? `a paz, exigindo ${pv} que ocupa` : termos === 'ceder' ? `a paz, cedendo ${pv} que perdeu` : termos === 'submissao' ? 'a paz, exigindo que se torne seu vassalo' : 'a paz branca';
      return c.evento('diplomacia', alvo, tipo === 'casamento' ? `${n(c, f)} propõe a ${n(c, alvo)} o casamento de ${casal(c, de, para)}` : `${n(c, f)} propõe a ${n(c, alvo)} ${oque}`, { faccoes: [f, alvo] });
    }
    const r = T.relacao[id];
    if (acao === 'aceitar') return efetivar(c, r);
    delete T.relacao[id];
    if (acao === 'romper' && r.situacao === 'ativa' && REP.ROMPER[r.tipo]) mudar(c, f, REP.ROMPER[r.tipo], r.tipo === 'vassalagem' ? `libertou ${n(c, r.a)}` : `rompeu ${({ alianca: 'a aliança', defensiva: 'a aliança defensiva', comercio: 'o acordo comercial' })[r.tipo]} com ${n(c, r.a === f ? r.b : r.a)}`);
    c.evento('diplomacia', f, acao === 'recusar' ? `${n(c, f)} recusou a proposta de ${n(c, r.proposta_por)}` : `${n(c, f)} rompeu: ${r.tipo === 'vassalagem' ? `${n(c, r.a)} deixa de ser vassalo` : `${({ alianca: 'aliança', defensiva: 'aliança defensiva', comercio: 'acordo comercial', rival: 'rivalidade' })[r.tipo]} com ${n(c, r.a === f ? r.b : r.a)}`}`, { faccoes: [r.a, r.b] });
  }
};
