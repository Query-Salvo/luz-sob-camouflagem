// Servidor local: páginas, API e aviso ao vivo (SSE). Escuta só neste computador.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrir } from '../banco/banco.mjs';
import { completar } from '../banco/semear.mjs';
import { abrirPartida } from './partida.mjs';
import { temIA } from './ia.mjs';
import { listarPinturas, pintar } from './pinturas.mjs';

const PORTA = +(process.env.PORT || 4810), RAIZ = fileURLToPath(new URL('..', import.meta.url)), zip = promisify(gzip);
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.bin': 'application/octet-stream', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const ouvintes = new Set(), cache = new Map();
const db = abrir(); for (const x of completar(db)) console.log('Partida atualizada:', x);
const partida = abrirPartida(db, msg => { const t = `data: ${JSON.stringify(msg)}\n\n`; for (const r of ouvintes) r.write(t); });

async function corpo(req) { let s = ''; for await (const p of req) { s += p; if (s.length > 1e5) throw new Error('grande demais'); } return s ? JSON.parse(s) : {}; }
async function envia(req, res, cod, tipo, dados, extra = {}) {
  if (dados.length > 1500 && /gzip/.test(req.headers['accept-encoding'] ?? '')) { dados = await zip(dados, { level: 5 }); extra['Content-Encoding'] = 'gzip'; }
  res.writeHead(cod, { 'Content-Type': tipo, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', ...extra }); res.end(dados);
}
const json = (req, res, o, cod = o?.erro ? 400 : 200) => envia(req, res, cod, TIPO['.json'], JSON.stringify(o));
const ROTAS = {
  'GET /api/regras': () => partida.regras,
  'GET /api/estado': () => partida.inicio(),
  'POST /api/ordens': b => partida.ordenar(b.faccao, b.tipo, b.dados ?? {}),
  'POST /api/ordens/cancelar': b => partida.cancelar(b.id, b.faccao),
  'POST /api/turno': b => partida.turno({ simular: !!b.simular, eu: b.eu }),
  'POST /api/turno/voltar': () => partida.voltar(),
  ...Object.fromEntries(['salvar', 'gerar', 'criar', 'excluir', 'evento', 'historico', 'anosPorTurno'].map(a => [`POST /api/personagem/${a}`, b => partida.personagens[a](b)])),
  'GET /api/retratos': async () => ({ ia: temIA(), ...await listarPinturas() }),
  'POST /api/retratos/pintar': b => pintar(partida.estado.tabelas.personagem[b.id])
};
async function arquivo(req, res, url) {
  const rel = normalize(decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)), motor = rel.startsWith(sep + 'motor' + sep);
  const pasta = join(RAIZ, motor ? 'motor' : 'web'), f = motor ? join(RAIZ, rel) : join(pasta, rel);
  if (!f.startsWith(pasta + sep) || !TIPO[extname(f)]) return envia(req, res, 404, 'text/plain', 'não encontrado');
  const s = await stat(f).catch(() => null); if (!s?.isFile()) return envia(req, res, 404, 'text/plain', 'não encontrado');
  const tag = `"${s.size}-${Math.floor(s.mtimeMs)}"`; if (req.headers['if-none-match'] === tag) { res.writeHead(304, { ETag: tag, 'Cache-Control': 'no-cache' }); return res.end(); }
  let c = cache.get(f); if (c?.tag !== tag) { c = { tag, dados: await readFile(f + '.gz').catch(() => null) ?? await zip(await readFile(f), { level: 5 }) };          // as camadas do mapa já vêm comprimidas da importação
    cache.set(f, c); }
  res.writeHead(200, { 'Content-Type': TIPO[extname(f)], 'Content-Encoding': 'gzip', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', ETag: tag }); res.end(c.dados);
}
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    // só aceita este computador; outra página aberta no navegador não consegue mandar ordens
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '')) return envia(req, res, 403, 'text/plain', 'acesso só local');
    if (req.method === 'POST' && !/^application\/json/.test(req.headers['content-type'] ?? '')) return json(req, res, { erro: 'Envie JSON.' }, 415);
    if (url.pathname === '/api/aovivo') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' }); res.write(`data: ${JSON.stringify({ revisao: partida.estado.revisao, ola: true })}\n\n`);
      ouvintes.add(res); req.on('close', () => ouvintes.delete(res)); return;
    }
    const rota = ROTAS[`${req.method} ${url.pathname}`];
    if (rota) return await json(req, res, await rota(req.method === 'POST' ? await corpo(req) : null));
    if (url.pathname.startsWith('/api/')) return json(req, res, { erro: 'Rota inexistente.' }, 404);
    await arquivo(req, res, url);
  } catch (e) { console.error(e); if (!res.headersSent) json(req, res, { erro: e instanceof SyntaxError ? 'Pedido inválido.' : 'Erro no servidor.' }, e instanceof SyntaxError ? 400 : 500); }
}).listen(PORTA, '127.0.0.1', () => console.log(`Jogo em http://localhost:${PORTA}  (Ctrl+C para parar)`));
