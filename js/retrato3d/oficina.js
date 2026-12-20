// Oficina: o worker que pinta os retratos, um por vez, sem tocar na linha do mapa.
import { completar } from '../../motor/retrato/dna.mjs';
import { Obra } from './obra.js';

const tela = new OffscreenCanvas(8, 8); let obra, fila = Promise.resolve();
tela.addEventListener('webglcontextlost', () => postMessage({ fatal: 'contexto perdido' }));
onmessage = ({ data: d }) => { fila = fila.then(async () => {
  try {
    obra ??= new Obra(tela); const t = performance.now(); await obra.pintar(completar(d.ap), d.op);
    const blob = await tela.convertToBlob({ type: 'image/webp', quality: d.op.largura > 300 ? .94 : .9 }); postMessage({ id: d.id, blob, ms: Math.round(performance.now() - t) });
  } catch (e) { postMessage({ id: d.id, erro: String(e?.stack ?? e), fatal: obra ? undefined : 'sem WebGL2' }); }
}); };
