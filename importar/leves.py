# Versão leve das camadas do mapa (metade do tamanho), para a página abrir rápido, e cópias já comprimidas (.gz) de todas.
# É chamado no fim de exporta_mapa.py. Também roda sozinho: python importar/leves.py
import gzip, json
from pathlib import Path
import numpy as np
WEB = Path(__file__).resolve().parent.parent / 'web/mapa'
CANAIS = {'ids': (np.uint16, 1), 'dist': (np.uint8, 1), 'costa': (np.uint8, 1), 'rio': (np.uint8, 1), 'fluxo': (np.uint8, 2), 'relevo': (np.uint8, 4), 'terreno': (np.uint8, 4)}
def gerar():
    info = json.loads((WEB / 'mapa.json').read_text(encoding='utf8')); info['leves'] = {}
    for k, c in info['camadas'].items():
        tipo, n = CANAIS[k]; a = np.frombuffer((WEB / c['arquivo']).read_bytes(), tipo).reshape(c['a'], c['l'], n)
        if k in ('ids', 'dist'): m = a[::2, ::2]                                  # número de província não tem média; a distância acompanha o mesmo ponto
        else: m = (a[:c['a'] // 2 * 2, :c['l'] // 2 * 2].reshape(c['a'] // 2, 2, c['l'] // 2, 2, n).mean((1, 3)) + .5).astype(tipo)
        (WEB / f'leve_{k}.bin').write_bytes(np.ascontiguousarray(m).tobytes()); info['leves'][k] = dict(arquivo=f'leve_{k}.bin', l=m.shape[1], a=m.shape[0])
    (WEB / 'mapa.json').write_text(json.dumps(info, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    for f in WEB.glob('*.gz'): f.unlink()
    for f in WEB.glob('*.bin'): f.with_name(f.name + '.gz').write_bytes(gzip.compress(f.read_bytes(), 9, mtime=0))
    print('camadas leves:', round(sum(f.stat().st_size for f in WEB.glob('leve_*.gz')) / 1e6, 1), 'MB para abrir |', round(sum(f.stat().st_size for f in WEB.glob('*.gz')) / 1e6, 1), 'MB no total')
if __name__ == '__main__': gerar()
