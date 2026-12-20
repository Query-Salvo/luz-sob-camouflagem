// Único arquivo que fala com o banco. Para migrar ao PostgreSQL/Supabase, troque só este.
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const AQUI = dirname(fileURLToPath(import.meta.url));
export const CAMINHO = process.env.JOGO_DB || join(AQUI, 'jogo.db');
export const REGRAS = ['bem', 'construcao_tipo', 'receita', 'receita_insumo', 'nivel_construcao', 'nivel_exploracao', 'nivel_prosperidade', 'rank_cidade', 'construcao_fixa', 'regra', 'provincia_base', 'vizinho', 'tecnologia', 'tecnologia_efeito'];
// Tabela de estado nova? Crie na próxima migração e ponha o nome aqui, depois das que ela referencia.
// Gravação, atualização ao vivo e "voltar turno" passam a valer para ela sem mais código.
export const ESTADO = ['faccao', 'entidade', 'primitivo', 'modificador', 'pesquisa', 'tropa', 'provincia', 'cidade', 'construcao', 'obra', 'exercito', 'ordem', 'personagem'];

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
// O que mudou entre dois estados: { tabela: { mudou: [linhas], saiu: [ids] } }
export function diferenca(antes, depois) {
  const d = {};
  for (const t of ESTADO) {
    const a = antes.tabelas[t], b = depois.tabelas[t], mudou = [], saiu = [];
    for (const id in b) if (!a[id] || JSON.stringify(a[id]) !== JSON.stringify(b[id])) mudou.push(b[id]);
    for (const id in a) if (!b[id]) saiu.push(+id);
    if (mudou.length || saiu.length) d[t] = { mudou, saiu };
  }
  return d;
}
export function gravar(db, estado, delta) {
  for (const t of [...ESTADO].reverse()) for (const id of delta[t]?.saiu ?? []) db.prepare(`DELETE FROM ${t} WHERE id = ?`).run(id);
  for (const t of ESTADO) {
    const ls = delta[t]?.mudou; if (!ls?.length) continue;
    const c = Object.keys(ls[0]);
    const q = db.prepare(`INSERT INTO ${t} (${c}) VALUES (${c.map(() => '?')}) ON CONFLICT (id) DO UPDATE SET ${c.filter(k => k !== 'id').map(k => `${k} = excluded.${k}`)}`);
    for (const l of ls) q.run(...c.map(k => l[k]));
  }
  db.prepare('UPDATE partida SET turno = ?, revisao = ?').run(estado.turno, estado.revisao);
}
export function anotar(db, eventos) {
  return eventos.map(e => {
    const r = db.prepare('INSERT INTO evento (turno, faccao_id, tipo, texto, dados) VALUES (?, ?, ?, ?, ?)').run(e.turno, e.faccao_id ?? null, e.tipo, e.texto, e.dados ? JSON.stringify(e.dados) : null);
    return { id: Number(r.lastInsertRowid), ...e };
  });
}
export const ultimosEventos = (db, n = 80) => db.prepare('SELECT * FROM evento ORDER BY id DESC LIMIT ?').all(n).map(e => ({ ...e, dados: e.dados && JSON.parse(e.dados) }));
export const historico = db => todas(db, 'historico');
export function guardarFoto(db, estado) { db.prepare('INSERT OR REPLACE INTO foto_turno VALUES (?, ?)').run(estado.turno, JSON.stringify(estado.tabelas)); }
export function lerFoto(db, turno) { const f = db.prepare('SELECT estado FROM foto_turno WHERE turno = ?').get(turno); return f && JSON.parse(f.estado); }
// aparência de um personagem em cada turno guardado: [{ turno, aparencia }]
export const aparenciasAntigas = (db, id) => db.prepare('SELECT turno, json_extract(estado, ?) aparencia FROM foto_turno ORDER BY turno').all(`$.personagem."${+id}".aparencia`).filter(l => l.aparencia).map(l => ({ turno: l.turno, aparencia: JSON.parse(l.aparencia) }));
export function esquecerDesde(db, turno) { for (const t of ['foto_turno', 'historico', 'evento']) db.prepare(`DELETE FROM ${t} WHERE turno >= ?`).run(turno); }
