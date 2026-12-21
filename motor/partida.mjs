// A partida em memória: toda mudança passa por aplicar(), que grava pelo banco recebido (B) e avisa quem está olhando.
// O servidor passa o banco SQLite (banco/banco.mjs); a versão web passa um banco no navegador (web/js/local/banco.js).
import { prepararRegras } from './economia.mjs';
import { contexto } from './contexto.mjs';
import { executar } from './ordens/index.mjs';
import { processarTurno } from './turno.mjs';
import { ordensDeTeste } from './simulador.mjs';
import { linhaPersonagem } from './personagem.mjs';
import { limpar, REGRAS, validar } from './retrato/dna.mjs';
import { applyEvent } from './retrato/idade.mjs';
import { generateAppearanceFromBio } from './retrato/ficha.mjs';
import { familiaInicial, senhores, faltaGerar } from './familia.mjs';

export function abrirPartida(db, avisar = () => {}, { B, catalogosEmDia = () => {}, ia = { temIA: () => false, lerFicha: null } } = {}) {
  const regras = B.lerRegras(db), base = prepararRegras(structuredClone(regras)); let estado = B.lerEstado(db);
  function aplicar(novo, { eventos = [], historico = [], antes, regra } = {}) {
    novo.revisao = estado.revisao + 1; const delta = B.diferenca(estado, novo);
    const evs = B.transacao(db, () => { antes?.(); B.gravar(db, novo, delta); for (const h of historico) B.inserir(db, 'historico', h); return B.anotar(db, eventos); });
    estado = novo;                                             // só troca a memória depois que o banco confirmou
    const msg = { revisao: novo.revisao, turno: novo.turno, delta, eventos: evs, historico, voltou: !!antes, ...(regra && { regra }) }; avisar(msg); return msg;
  }
  // partida sem famílias (criada antes delas): gera cônjuges, filhos e irmãos dos governantes agora, sem passar turno
  { const novo = structuredClone(estado); if (faltaGerar(novo.tabelas)) { const c = contexto(base, novo); familiaInicial(c); senhores(c); aplicar(novo); } }
  const pendentes = f => Object.values(estado.tabelas.ordem).filter(o => o.situacao === 'pendente' && o.faccao_id === f).sort((a, b) => a.id - b.id);
  const linhaOrdem = (o, r) => ({ faccao_id: o.faccao_id, turno: estado.turno, tipo: o.tipo, dados: JSON.stringify(o.dados), descricao: r.descricao, custo: r.custo, situacao: 'pendente', resposta: null });
  // ---------- personagens e retratos
  const ESTADOS = ['vivo', 'morto', 'prisioneiro'], texto = (v, n = 4000) => v == null ? undefined : String(v).slice(0, n);
  const limparFicha = f => { const r = {}; for (const k of ['nome', 'apelido', 'dinastia', 'idade', 'sexo', 'especie', 'cultura', 'cargo', 'rank', 'historia', 'descricao_fisica', 'descricao_foto', 'cor', 'corporal']) if (f?.[k] != null && f[k] !== '') r[k] = typeof f[k] === 'number' ? f[k] : texto(f[k]); if (f?.sugestao && typeof f.sugestao === 'object') r.sugestao = f.sugestao; return r; };
  const mudarPersonagem = (id, muda, eventos) => { const novo = structuredClone(estado); Object.assign(novo.tabelas.personagem[id], muda); aplicar(novo, { eventos }); return { ok: true, id }; };
  const personagens = {
    salvar({ id, aparencia, palpites, ficha, estado: vida, nome }) {
      catalogosEmDia(); const p = estado.tabelas.personagem[id]; if (!p) return { erro: 'Personagem inexistente.' }; const muda = {};
      if (aparencia) { const e = validar(aparencia); if (e.length) return { erro: e[0] }; muda.aparencia = JSON.stringify(limpar(aparencia)); }
      if (palpites) { if (!Array.isArray(palpites)) return { erro: 'Lista de palpites inválida.' }; muda.palpites = JSON.stringify(palpites.filter(x => typeof x === 'string').slice(0, 60)); }
      if (vida) { if (!ESTADOS.includes(vida)) return { erro: 'Estado inválido.' }; muda.estado = vida; }
      if (ficha) muda.ficha = JSON.stringify({ ...JSON.parse(p.ficha), ...limparFicha(ficha) });
      if (nome != null) { const n = texto(nome, 120).trim(); if (!n) return { erro: 'Dê um nome ao personagem.' }; muda.nome = n; }
      return mudarPersonagem(id, muda);
    },
    async gerar({ ficha, semente, turno }) {
      catalogosEmDia(); if (!ficha?.nome) return { erro: 'A ficha precisa de um nome.' };
      return { ok: true, ...await generateAppearanceFromBio(limparFicha(ficha), { llm: ia.temIA() ? ia.lerFicha : null, turno: estado.turno, ...(Number.isInteger(semente) && { seed: semente }) }) };
    },
    criar({ ficha, faccao }) {
      const f = limparFicha(ficha); if (!f.nome?.trim()) return { erro: 'Dê um nome ao personagem.' }; if (faccao && !estado.tabelas.faccao[faccao]) return { erro: 'Facção inexistente.' };
      const novo = structuredClone(estado), c = contexto(base, novo), { id, papel, ...l } = linhaPersonagem(0, faccao || null, f, 'proposta', estado.turno), p = c.novo('personagem', { ...l, papel: 'personagem' }); aplicar(novo); return { ok: true, id: p.id };
    },
    excluir({ id }) { const p = estado.tabelas.personagem[id]; if (!p) return { erro: 'Personagem inexistente.' }; if (p.papel === 'governante') return { erro: 'Um governante não pode ser excluído.' }; const novo = structuredClone(estado); delete novo.tabelas.personagem[id]; aplicar(novo); return { ok: true }; },
    evento({ id, evento }) {
      const p = estado.tabelas.personagem[id]; if (!p) return { erro: 'Personagem inexistente.' }; let n; try { n = applyEvent(JSON.parse(p.aparencia), evento); } catch (e) { return { erro: e.message }; }
      const nome = base.eventoRetrato[evento]; return mudarPersonagem(id, { aparencia: JSON.stringify(n) }, [{ turno: estado.turno, tipo: 'personagem', faccao_id: p.faccao_id, texto: `${p.nome}: ${nome[0].toLowerCase()}${nome.slice(1)}`, dados: { personagem: id } }]);
    },
    historico: ({ id }) => ({ ok: true, lista: [...B.aparenciasAntigas(db, id), ...(estado.tabelas.personagem[id] ? [{ turno: estado.turno, aparencia: JSON.parse(estado.tabelas.personagem[id].aparencia) }] : [])] }),
    anosPorTurno({ valor }) {
      if (typeof valor !== 'number' || !(valor >= 0 && valor <= 50)) return { erro: 'Use de 0 a 50 anos por turno.' };
      const novo = structuredClone(estado); B.mudarRegra(db, 'ANOS_POR_TURNO', valor); base.regra.ANOS_POR_TURNO = valor; regras.regra.find(r => r.chave === 'ANOS_POR_TURNO').valor = valor; aplicar(novo, { regra: { chave: 'ANOS_POR_TURNO', valor } }); return { ok: true, valor };
    }
  };
  base.eventoRetrato = Object.fromEntries(REGRAS.eventos.map(e => [e.id, e.nome]));
  return {
    regras, base, personagens, get estado() { return estado; },
    inicio: () => ({ ...estado, eventos: B.ultimosEventos(db), historico: B.historico(db) }),
    ordenar(faccao_id, tipo, dados) {
      if (!estado.tabelas.faccao[faccao_id]) return { erro: 'Facção inexistente.' };
      const proj = contexto(base, structuredClone(estado));    // testa a ordem com as pendentes já descontadas
      for (const o of pendentes(faccao_id)) executar(proj, o.tipo, JSON.parse(o.dados), faccao_id);
      const r = executar(proj, tipo, dados, faccao_id); if (r.erro) return r;
      const novo = structuredClone(estado); contexto(base, novo).novo('ordem', linhaOrdem({ faccao_id, tipo, dados }, r)); aplicar(novo); return { ok: true, ...r };
    },
    cancelar(id, faccao_id) {
      const o = estado.tabelas.ordem[id]; if (!o || o.situacao !== 'pendente' || o.faccao_id !== faccao_id) return { erro: 'Ordem não encontrada ou já executada.' };
      const novo = structuredClone(estado); delete novo.tabelas.ordem[id]; aplicar(novo); return { ok: true };
    },
    turno({ simular = false, eu = null } = {}) {
      let partida = estado;
      if (simular) { partida = structuredClone(estado); const c = contexto(base, partida); const com = Object.values(partida.tabelas.ordem).filter(o => o.situacao === 'pendente').map(o => o.faccao_id); for (const o of ordensDeTeste(base, estado, [...com, eu])) c.novo('ordem', linhaOrdem(o, o)); }
      const foto = estado, r = processarTurno(base, partida);
      // ordens resolvidas há mais de 5 turnos saem da memória (continuam nas fotos dos turnos)
      for (const o of Object.values(r.estado.tabelas.ordem)) if (o.situacao !== 'pendente' && o.turno < r.estado.turno - 5) delete r.estado.tabelas.ordem[o.id];
      B.guardarFoto(db, foto); aplicar(r.estado, r); return { ok: true, turno: estado.turno };
    },
    voltar() {
      const t = estado.turno - 1, foto = B.lerFoto(db, t); if (!foto) return { erro: 'Não há turno anterior guardado.' };
      aplicar({ turno: t, tabelas: foto }, { antes: () => B.esquecerDesde(db, t) }); return { ok: true, turno: t };
    }
  };
}
