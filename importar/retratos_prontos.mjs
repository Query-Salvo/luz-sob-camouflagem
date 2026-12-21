// Pinta em lote, com o navegador do computador sem janela, os retratos em 3D de todos os personagens da partida.
//   node importar/retratos_prontos.mjs                 -> web/retrato3d/prontos/*.webp e prontos.json (o que o painel e a galeria mostram sem desenhar nada)
//   ... --so 1,10,11                                   -> só esses personagens (teste rápido; com --fichas)
//   node importar/retratos_prontos.mjs --fichas PASTA  -> PASTA/<id>.jpg com moldura, 600 x 750, e PASTA/lista.json (usado pelo script das fichas em Excel)
import http from 'node:http'; import { spawn } from 'node:child_process'; import { existsSync } from 'node:fs'; import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { extname, join, normalize, sep } from 'node:path'; import { fileURLToPath } from 'node:url'; import { DatabaseSync } from 'node:sqlite';
import { molduraDoPosto } from '../motor/retrato/cenas.mjs';

const ko = process.argv.indexOf('--op'), OP = ko > 0 ? JSON.parse(process.argv[ko + 1]) : {};   // --op '{"semTinta":true}': opções extras para obra.pintar (teste)
const k = process.argv.indexOf('--so'), SO = k > 0 ? new Set(process.argv[k + 1].split(',').map(Number)) : null;   // --so 1,10: só esses ids (para testar)
const RAIZ = fileURLToPath(new URL('..', import.meta.url)), i = process.argv.indexOf('--fichas'), FICHAS = i > 0 ? process.argv[i + 1] : null, SAIDA = FICHAS ?? join(RAIZ, 'web/retrato3d/prontos');
const NAV = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync); if (!NAV) throw new Error('Precisa do Edge ou do Chrome instalado.');
const TIPO = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.bin': 'application/octet-stream' };
const db = new DatabaseSync(join(RAIZ, 'banco/jogo.db'), { readOnly: true }), gente = db.prepare('SELECT p.id, p.nome, p.papel, p.estado, p.aparencia, f.nome faccao, f.rank, f.governo FROM personagem p LEFT JOIN faccao f ON f.id = p.faccao_id ORDER BY p.id').all().map(p => ({ ...p, aparencia: JSON.parse(p.aparencia), moldura: molduraDoPosto(p.rank ?? '', p.governo ?? '') })).filter(p => !SO || SO.has(p.id)); db.close();
const PAGINA = `<!doctype html><meta charset="utf-8"><script type="module">
const manda = (u, b) => fetch(u, { method: 'POST', body: b }); addEventListener('unhandledrejection', e => manda('/fim', 'ERRO ' + (e.reason?.stack ?? e.reason)));
const { gente, fichas, op } = await (await fetch('/gente')).json(), { Obra } = await import('/js/retrato3d/obra.js'), { PRONTO, estavel, nomePronto } = await import('/js/retrato3d.js'), { completar } = await import('/motor/retrato/dna.mjs'), { sobreposicao } = await import('/motor/retrato/svg.mjs');
const tela = new OffscreenCanvas(8, 8), obra = new Obra(tela), lista = [];
for (const p of gente) {
  if (!fichas) { const ap = estavel(p.aparencia), n = nomePronto(ap); await obra.pintar(ap, PRONTO); await manda('/salvar/' + n + '.webp', await tela.convertToBlob({ type: 'image/webp', quality: .9 })); lista.push(n); continue; }
  if (p.papel !== 'governante' || !p.faccao) continue; const ap = completar(p.aparencia), c = new OffscreenCanvas(600, 750), x = c.getContext('2d'); await obra.pintar(ap, { largura: 600, altura: 750, amostras: 40, ...op });
  if (p.estado !== 'vivo') x.filter = p.estado === 'morto' ? 'grayscale(.92) brightness(.72)' : 'brightness(.8) saturate(.75)'; x.drawImage(tela, 0, 0); x.filter = 'none';
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sobreposicao({ ap, moldura: p.moldura, estado: p.estado }).replace('<svg ', '<svg width="600" height="750" ')); await im.decode(); x.drawImage(im, 0, 0, 600, 750);
  await manda('/salvar/' + p.id + '.jpg', await c.convertToBlob({ type: 'image/jpeg', quality: .92 })); lista.push({ id: p.id, nome: p.nome, faccao: p.faccao });
}
await manda('/fim', JSON.stringify(lista));
</script>`;
await mkdir(SAIDA, { recursive: true }); const perfil = await mkdtemp(join(tmpdir(), 'retratos-')); let nav, feitos = 0;
async function fim(cod, msg) { console.log(msg); nav?.kill(); servidor.close(); servidor.closeAllConnections(); await new Promise(r => setTimeout(r, 600)); await rm(perfil, { recursive: true, force: true, maxRetries: 5 }).catch(() => {}); process.exit(cod); }
const servidor = http.createServer(async (q, r) => {
  const u = normalize(decodeURIComponent(q.url.split('?')[0])).replaceAll('\\', '/');
  if (q.method === 'POST') {
    const p = []; for await (const d of q) p.push(d); const b = Buffer.concat(p); r.end();
    if (u.startsWith('/salvar/') && /^[\w-]+\.(webp|jpg)$/.test(u.slice(8))) { await writeFile(join(SAIDA, u.slice(8)), b); if (++feitos % 20 === 0) console.log(`${feitos} de ${gente.length}`); }
    if (u === '/fim') { const t = b.toString(); if (t.startsWith('ERRO')) return fim(1, t); await writeFile(FICHAS ? join(SAIDA, 'lista.json') : join(RAIZ, 'web/retrato3d/prontos.json'), t); if (!FICHAS) { const bons = new Set(JSON.parse(t).map(n => n + '.webp')); for (const f of await readdir(SAIDA)) if (!bons.has(f)) await rm(join(SAIDA, f)); } return fim(0, `${feitos} retratos em ${SAIDA}`); } return;
  }
  if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(PAGINA); } if (u === '/gente') return r.end(JSON.stringify({ gente, fichas: !!FICHAS, op: OP }));
  const base = join(RAIZ, u.startsWith('/motor/') ? 'motor' : 'web'), f = u.startsWith('/motor/') ? join(RAIZ, u) : join(base, u); try { if (!f.startsWith(base + sep)) throw 0; const d = await readFile(f); r.writeHead(200, { 'content-type': TIPO[extname(f)] ?? 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); }
}).listen(0, '127.0.0.1', () => { nav = spawn(NAV, ['--headless=new', `--user-data-dir=${perfil}`, '--no-first-run', '--force_high_performance_gpu', '--enable-gpu', `http://127.0.0.1:${servidor.address().port}/`], { stdio: 'ignore' }); });
setTimeout(() => fim(1, 'tempo esgotado'), 15 * 60e3).unref();
