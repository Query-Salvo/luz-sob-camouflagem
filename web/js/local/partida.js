// A partida da versão do site: as mesmas regras do servidor (motor/partida.mjs), rodando neste navegador.
// Responde às mesmas rotas de servidor/index.mjs, para as páginas não saberem a diferença.
import * as B from './banco.js';
import { abrirPartida } from '../../motor/partida.mjs';

export async function abrir() {
  const db = await B.abrirBanco(), ouvintes = new Set();
  const p = abrirPartida(db, msg => { const m = structuredClone(msg); for (const f of ouvintes) setTimeout(() => f(m)); }, { B });
  const ROTAS = {
    'GET regras': () => p.regras,
    'GET estado': () => p.inicio(),
    'POST ordens': b => p.ordenar(b.faccao, b.tipo, b.dados ?? {}),
    'POST ordens/cancelar': b => p.cancelar(b.id, b.faccao),
    'POST turno': b => p.turno({ simular: !!b.simular, eu: b.eu }),
    'POST turno/voltar': () => p.voltar(),
    ...Object.fromEntries(['salvar', 'gerar', 'criar', 'excluir', 'evento', 'historico', 'anosPorTurno'].map(a => [`POST personagem/${a}`, b => p.personagens[a](b)])),
    'GET retratos': () => ({ ia: false, pintor: false, pinturas: {} }),
    'POST retratos/pintar': () => ({ erro: 'A pintura por IA só funciona com o jogo rodando no computador.' }),
    'POST reiniciar': async () => { await B.apagar(); return { ok: true }; }
  };
  return {
    async pedir(metodo, rota, corpo) {
      const f = ROTAS[`${metodo} ${rota}`]; if (!f) return { erro: 'Rota inexistente.' };
      try { return structuredClone(await f(corpo ?? {})); } catch (e) { console.error(e); return { erro: 'Erro no jogo: ' + e.message }; }
    },
    ouvir(f) { ouvintes.add(f); setTimeout(() => f({ revisao: p.estado.revisao, ola: true })); }
  };
}
