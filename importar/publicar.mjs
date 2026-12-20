// Monta a versão do site (GitHub Pages): as páginas, o motor e uma partida nova no turno 1, tudo rodando no navegador de quem abre o link.
//   npm run publicar           -> monta numa pasta temporária e mostra onde ficou
//   npm run publicar -- --enviar   -> monta e envia para o ramo gh-pages do GitHub (o site se atualiza sozinho em um ou dois minutos)
// Não mexe na sua partida (banco/jogo.db): a do site é criada do zero a partir da semente.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { semear, completar } from '../banco/semear.mjs';
import { historico, lerEstado, lerRegras, ultimosEventos } from '../banco/banco.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), SAIDA = join(tmpdir(), 'luz-sob-camouflagem-site'), enviar = process.argv.includes('--enviar');
rmSync(SAIDA, { recursive: true, force: true }); mkdirSync(SAIDA, { recursive: true });

// 1. páginas: tudo de web/, menos pinturas por IA; as camadas .bin do mapa (web/mapa) vão só comprimidas (.bin.gz)
// (cópia arquivo a arquivo: o cpSync do Node 24 no Windows quebra com acento no caminho, como em "Área de Trabalho")
function copiar(de, para, site = true) {
  for (const n of readdirSync(de)) {
    const a = join(de, n), b = join(para, n);
    if (statSync(a).isDirectory()) { if (a === join(RAIZ, 'web', 'retratos')) continue; mkdirSync(b, { recursive: true }); copiar(a, b, site); continue; }
    const mapa = site && de === join(RAIZ, 'web', 'mapa');
    if (mapa && n.endsWith('.gz')) continue;
    if (mapa && n.endsWith('.bin')) { writeFileSync(b + '.gz', existsSync(a + '.gz') ? readFileSync(a + '.gz') : gzipSync(readFileSync(a), { level: 9 })); continue; }
    copyFileSync(a, b);
  }
}
copiar(join(RAIZ, 'web'), SAIDA);
// 2. motor (regras), que as páginas importam de ../motor
mkdirSync(join(SAIDA, 'motor')); copiar(join(RAIZ, 'motor'), join(SAIDA, 'motor'), false);
// 3. modo site: a partida roda no navegador
writeFileSync(join(SAIDA, 'js', 'modo.js'), '// Versão do site: a partida roda e é salva no navegador (gerado por importar/publicar.mjs).\nexport const LOCAL = true;\n');
const ind = join(SAIDA, 'index.html'), html = readFileSync(ind, 'utf8'); if (!html.includes('window.cedo = {};')) throw new Error('index.html mudou: confira a linha de window.cedo');
writeFileSync(ind, html.replace('window.cedo = {};', 'window.LOCAL = true; window.cedo = {};'));
// 4. partida inicial, criada do zero num banco temporário
const tmp = join(tmpdir(), `luz-semente-${process.pid}.db`); rmSync(tmp, { force: true });
const db = semear(tmp); completar(db);
const inicial = { regras: lerRegras(db), estado: lerEstado(db), eventos: ultimosEventos(db, 400).reverse(), historico: historico(db) }; db.close(); rmSync(tmp, { force: true });
inicial.versao = createHash('sha1').update(JSON.stringify(inicial)).digest('hex').slice(0, 12);       // muda quando a partida inicial muda; aí o navegador começa de novo
writeFileSync(join(SAIDA, 'inicial.json'), JSON.stringify(inicial));
writeFileSync(join(SAIDA, '.nojekyll'), '');
const tamanho = d => readdirSync(d).reduce((s, n) => { const a = join(d, n); return s + (statSync(a).isDirectory() ? tamanho(a) : statSync(a).size); }, 0);
console.log(`Site montado em ${SAIDA} (${(tamanho(SAIDA) / 1048576).toFixed(0)} MB, partida inicial ${(statSync(join(SAIDA, 'inicial.json')).size / 1048576).toFixed(1)} MB, versão ${inicial.versao})`);

// 5. envio: um commit novo no ramo gh-pages com exatamente o conteúdo da pasta montada
if (enviar) {
  const git = (args, env = {}) => execFileSync('git', args, { cwd: RAIZ, env: { ...process.env, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const indice = join(tmpdir(), `luz-site-index-${process.pid}`), E = { GIT_INDEX_FILE: indice }; rmSync(indice, { force: true });
  git(['--work-tree', SAIDA, 'add', '-A', '--force', '.'], E); const arvore = git(['write-tree'], E); rmSync(indice, { force: true });
  let pai = null; try { git(['fetch', '-q', 'origin', 'gh-pages:refs/remotes/origin/gh-pages']); pai = git(['rev-parse', 'refs/remotes/origin/gh-pages']); } catch { try { pai = git(['rev-parse', '--verify', '-q', 'refs/heads/gh-pages']); } catch {} }
  if (pai && git(['rev-parse', `${pai}^{tree}`]) === arvore) { console.log('O site já está igual a esta versão; nada a enviar.'); process.exit(0); }
  const origem = git(['rev-parse', '--short', 'HEAD']);
  const commit = git(['commit-tree', arvore, ...(pai ? ['-p', pai] : []), '-m', `Site: versão ${inicial.versao} (código ${origem})`]);
  git(['update-ref', 'refs/heads/gh-pages', commit]); git(['push', 'origin', 'gh-pages']);
  console.log('Enviado para o ramo gh-pages.');
}
