// Única porta das páginas para a partida. No computador, pede ao servidor; no site, à partida que roda no próprio navegador (local/partida.js).
import { LOCAL } from './modo.js';

let motor; const local = () => motor ??= import('./local/partida.js').then(m => m.abrir());
// rota sem corpo é leitura (GET); com corpo, ordem (POST). Devolve o JSON da resposta, com { erro } quando algo foi recusado.
export async function api(rota, corpo) {
  if (LOCAL) return (await local()).pedir(corpo === undefined ? 'GET' : 'POST', rota, corpo);
  const r = await fetch('api/' + rota, corpo === undefined ? undefined : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  return r.json();
}
// avisos de mudança na partida (turno, ordens de outra janela)
export function aoVivo(f) {
  if (LOCAL) return void local().then(m => m.ouvir(f));
  new EventSource('api/aovivo').onmessage = e => f(JSON.parse(e.data));
}
// arquivo do mapa: no site as camadas .bin vão comprimidas (.bin.gz) e são abertas aqui
export async function arquivo(u) {
  if (!LOCAL || !u.endsWith('.bin')) return fetch(u);
  const r = await fetch(u + '.gz'); if (!r.ok) return r;
  const b = new Uint8Array(await r.arrayBuffer()); if (b[0] !== 0x1f || b[1] !== 0x8b) return new Response(b);
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')));
}
