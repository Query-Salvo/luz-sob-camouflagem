// Pinturas feitas por IA de imagem: ficam em web/retratos/<chave>.png (ou .jpg, .webp). Dá para pôr o arquivo lá à mão.
// Para o jogo pintar sozinho, crie servidor/pintor.mjs com: export async function pintar({ pedido, semente }) { return Buffer com a imagem PNG }
import { access, mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chavePintura, pedidoPintura } from '../motor/retrato/renderizador.mjs';

const PASTA = fileURLToPath(new URL('../web/retratos/', import.meta.url)), PINTOR = new URL('./pintor.mjs', import.meta.url);
const temPintor = () => access(PINTOR).then(() => true, () => false);
export async function listarPinturas() { const l = await readdir(PASTA).catch(() => []); return { pintor: await temPintor(), pinturas: Object.fromEntries(l.filter(f => /\.(png|jpg|webp)$/.test(f)).map(f => [f.replace(/\.\w+$/, ''), '/retratos/' + f])) }; }
export async function pintar(p) {
  if (!p) return { erro: 'Personagem inexistente.' }; if (!await temPintor()) return { erro: 'Nenhum gerador de imagem ligado. Veja "Retratos" no README.' };
  const ap = JSON.parse(p.aparencia), chave = chavePintura(ap, p.id), { pinturas } = await listarPinturas(); if (pinturas[chave]) return { ok: true, chave, url: pinturas[chave] };
  try { const dados = await (await import(PINTOR)).pintar({ pedido: pedidoPintura(ap), semente: ap.seed }); await mkdir(PASTA, { recursive: true }); await writeFile(join(PASTA, chave + '.png'), dados); return { ok: true, chave, url: `/retratos/${chave}.png` }; } catch (e) { console.error(e); return { erro: 'O gerador de imagem falhou: ' + e.message }; }
}
