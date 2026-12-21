// Banco da versão do site: a partida fica na memória e é guardada no IndexedDB deste navegador.
// Tem as mesmas funções de banco/banco.mjs que motor/partida.mjs usa. Cada pessoa tem a própria partida.
export { diferenca } from '../../motor/tabelas.mjs';

const NOME = 'luz-sob-camouflagem', FOTOS = 6, EVENTOS = 400;
const idb = () => new Promise((ok, falha) => { const r = indexedDB.open(NOME, 1); r.onupgradeneeded = () => r.result.createObjectStore('partida'); r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
const pedido = (loja, modo, f) => idb().then(d => new Promise((ok, falha) => { const t = d.transaction('partida', modo), r = f(t.objectStore('partida')); t.oncomplete = () => { ok(r?.result); d.close(); }; t.onerror = () => falha(t.error); }));

// partida guardada, ou a inicial (inicial.json, gerado na publicação). Uma versão nova do jogo começa partida nova.
export async function abrirBanco() {
  const inicial = await (await fetch('inicial.json')).json(); let salvo = null;
  try { salvo = await pedido('partida', 'readonly', l => l.get('atual')); } catch (e) { console.warn('Sem IndexedDB; a partida não será guardada.', e); }
  const db = salvo?.versao === inicial.versao ? salvo : { versao: inicial.versao, estado: inicial.estado, eventos: inicial.eventos, historico: inicial.historico, fotos: {}, regra: {} };
  db.regras = inicial.regras; for (const [k, v] of Object.entries(db.regra ?? {})) { const r = db.regras.regra.find(r => r.chave === k); if (r) r.valor = v; }
  db.seqEv = Math.max(0, ...db.eventos.map(e => e.id)); db.seqH = Math.max(0, ...db.historico.map(h => h.id ?? 0)); return db;
}
let espera = null;
function guardar(db) {                           // grava logo depois da mudança, uma vez só por rajada
  clearTimeout(espera); espera = setTimeout(() => { const { versao, estado, eventos, historico, fotos, regra } = db; pedido('partida', 'readwrite', l => l.put({ versao, estado, eventos, historico, fotos, regra }, 'atual')).catch(e => console.warn('Não consegui guardar a partida:', e)); }, 300);
}
export async function apagar() { clearTimeout(espera); await pedido('partida', 'readwrite', l => l.delete('atual')); }

export function transacao(db, fn) { const r = fn(); guardar(db); return r; }
export const lerRegras = db => db.regras;
export const lerEstado = db => db.estado;
export function gravar(db, estado) { db.estado = estado; }
export function inserir(db, tabela, linha) { if (tabela === 'historico') db.historico.push({ id: ++db.seqH, ...linha }); }
export function anotar(db, eventos) { const l = eventos.map(e => ({ id: ++db.seqEv, ...e, faccao_id: e.faccao_id ?? null, dados: e.dados ?? null })); db.eventos.push(...l); if (db.eventos.length > EVENTOS) db.eventos.splice(0, db.eventos.length - EVENTOS); return l; }
export const ultimosEventos = (db, n = 80) => { const ult = new Set(db.eventos.slice(-n)), imp = db.eventos.filter(e => ['sucessao', 'diplomacia', 'batalha', 'cerco', 'alerta', 'recusada'].includes(e.tipo)).slice(-60); return db.eventos.filter(e => ult.has(e) || imp.includes(e)).reverse(); };
export const historico = db => db.historico;
export function guardarFoto(db, estado) { db.fotos[estado.turno] = estado.tabelas; const ts = Object.keys(db.fotos).map(Number).sort((a, b) => a - b); for (const t of ts.slice(0, -FOTOS)) delete db.fotos[t]; }
export const lerFoto = (db, t) => db.fotos[t] && structuredClone(db.fotos[t]);
export const aparenciasAntigas = (db, id) => Object.keys(db.fotos).map(Number).sort((a, b) => a - b).map(t => db.fotos[t].personagem?.[id] && { turno: t, aparencia: JSON.parse(db.fotos[t].personagem[id].aparencia) }).filter(Boolean);
export function esquecerDesde(db, t) { for (const k of Object.keys(db.fotos)) if (+k >= t) delete db.fotos[k]; db.historico = db.historico.filter(h => h.turno < t); db.eventos = db.eventos.filter(e => e.turno < t); }
export function mudarRegra(db, chave, valor) { (db.regra ??= {})[chave] = valor; }
