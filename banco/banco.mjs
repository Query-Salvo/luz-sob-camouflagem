// Único arquivo que fala com o banco. Para migrar ao PostgreSQL/Supabase, troque só este.
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { REGRAS, ESTADO, diferenca } from '../motor/tabelas.mjs';
export { REGRAS, ESTADO, diferenca };

const AQUI = dirname(fileURLToPath(import.meta.url));
export const CAMINHO = process.env.JOGO_DB || join(AQUI, 'jogo.db');
export function abrir(caminho = CAMINHO) {
  const db = new DatabaseSync(caminho);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = TRUNCATE; PRAGMA busy_timeout = 3000;');
  const versao = db.prepare('PRAGMA user_version').get().user_version;
  for (const f of readdirSync(join(AQUI, 'migracoes')).filter(f => f.endsWith('.sql')).sort()) {
    const n = parseInt(f);
    if (n > versao) transacao(db, () => { db.exec(readFileSync(join(AQUI, 'migracoes', f), 'utf8')); db.exec(`PRAGMA user_version = ${n}`); });
  }
  return db;
}
export function transacao(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export function inserir(db, tabela, linha) {
  const c = Object.keys(linha);
  db.prepare(`INSERT INTO ${tabela} (${c}) VALUES (${c.map(() => '?')})`).run(...Object.values(linha));
}
const todas = (db, t) => db.prepare(`SELECT * FROM ${t}`).all().map(l => ({ ...l }));
export const lerRegras = db => Object.fromEntries(REGRAS.map(t => [t, todas(db, t)]));
export function lerEstado(db) {
  const p = db.prepare('SELECT turno, revisao FROM partida').get();
  if (!p) throw new Error('Banco vazio. Rode antes: npm run semear');
  return { turno: p.turno, revisao: p.revisao, tabelas: Object.fromEntries(ESTADO.map(t => [t, Object.fromEntries(todas(db, t).map(l => [l.id, l]))])) };
}
export function gravar(db, estado, delta) {
  for (const t of ESTADO) {
    const ls = delta[t]?.mudou; if (!ls?.length) continue;
    // linhas de fotos antigas podem não ter colunas novas: cada formato de linha tem seu comando, e a coluna que falta fica com o padrão do banco
    const qs = new Map();
    for (const l of ls) {
      const c = Object.keys(l).filter(k => l[k] !== undefined), k = c.join();
      if (!qs.has(k)) qs.set(k, db.prepare(`INSERT INTO ${t} (${c}) VALUES (${c.map(() => '?')}) ON CONFLICT (id) DO UPDATE SET ${c.filter(k => k !== 'id').map(k => `${k} = excluded.${k}`)}`));
      qs.get(k).run(...c.map(k => l[k]));
    }
  }
  // apaga depois de gravar: quem apontava para a linha apagada (províncias de um vassalo anexado) já foi mudado
  for (const t of [...ESTADO].reverse()) for (const id of delta[t]?.saiu ?? []) db.prepare(`DELETE FROM ${t} WHERE id = ?`).run(id);
  db.prepare('UPDATE partida SET turno = ?, revisao = ?').run(estado.turno, estado.revisao);
}
export function anotar(db, eventos) {
  return eventos.map(e => {
    const r = db.prepare('INSERT INTO evento (turno, faccao_id, tipo, texto, dados) VALUES (?, ?, ?, ?, ?)').run(e.turno, e.faccao_id ?? null, e.tipo, e.texto, e.dados ? JSON.stringify(e.dados) : null);
    return { id: Number(r.lastInsertRowid), ...e };
  });
}
// os últimos acontecimentos, mais os diplomáticos e alertas recentes, que num turno cheio de obras sumiriam
export const ultimosEventos = (db, n = 80) => db.prepare(`SELECT * FROM (SELECT * FROM evento ORDER BY id DESC LIMIT ?) UNION SELECT * FROM (SELECT * FROM evento WHERE tipo IN ('sucessao', 'diplomacia', 'batalha', 'cerco', 'alerta', 'recusada') ORDER BY id DESC LIMIT 60) ORDER BY id DESC`).all(n).map(e => ({ ...e, dados: e.dados && JSON.parse(e.dados) }));
export const historico = db => todas(db, 'historico');
export function guardarFoto(db, estado) { db.prepare('INSERT OR REPLACE INTO foto_turno VALUES (?, ?)').run(estado.turno, JSON.stringify(estado.tabelas)); }
export function lerFoto(db, turno) { const f = db.prepare('SELECT estado FROM foto_turno WHERE turno = ?').get(turno); return f && JSON.parse(f.estado); }
// aparência de um personagem em cada turno guardado: [{ turno, aparencia }]
export const aparenciasAntigas = (db, id) => db.prepare('SELECT turno, json_extract(estado, ?) aparencia FROM foto_turno ORDER BY turno').all(`$.personagem."${+id}".aparencia`).filter(l => l.aparencia).map(l => ({ turno: l.turno, aparencia: JSON.parse(l.aparencia) }));
export function esquecerDesde(db, turno) { for (const t of ['foto_turno', 'historico', 'evento']) db.prepare(`DELETE FROM ${t} WHERE turno >= ?`).run(turno); }
export function mudarRegra(db, chave, valor) { db.prepare('UPDATE regra SET valor = ? WHERE chave = ?').run(valor, chave); }
