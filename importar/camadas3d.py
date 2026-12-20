# Camadas do mapa 3D. Guarda distâncias contínuas (não só "esta célula é da província X"), por isso as bordas ficam lisas em qualquer zoom.
import json
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from scipy.special import erfinv
import tracado
E = 2; SIG = 3.0; ALTURA = 30                  # ampliação, suavização dos contornos (células), altura do pico mais alto (px do mapa)
def gerar(M, rot, P, N, cor, rug, rank, centro, estrada):
    H, W = rot.shape; MAR, LAGO, RIO, ERMO = N + 1, N + 2, N + 3, N + 4
    # ---- províncias: continuam por baixo do rio, que é desenhado por cima
    _, ix = ndi.distance_transform_edt(rot == RIO, return_indices=True); lab = rot[ix[0], ix[1]]
    pri = np.zeros((H * E, W * E), np.float32); seg = pri.copy(); ids = np.full(pri.shape, MAR, np.uint16)
    for i, s in enumerate(ndi.find_objects(lab), 1):
        if s is None: continue
        y0, y1 = max(s[0].start - 7, 0), min(s[0].stop + 7, H); x0, x1 = max(s[1].start - 7, 0), min(s[1].stop + 7, W)
        m = np.pad((lab[y0:y1, x0:x1] == i).astype(np.float32), 5, mode='edge').repeat(E, 0).repeat(E, 1); c = 5 * E; m = ndi.gaussian_filter(m, SIG)[c:-c, c:-c]
        q = np.s_[y0 * E:y1 * E, x0 * E:x1 * E]; p, g, k = pri[q], seg[q], ids[q]; ganha = m > p
        g[:] = np.where(ganha, p, np.maximum(g, m)); k[ganha] = i; p[ganha] = m[ganha]
    assert not set(range(1, N + 1)) - set(np.unique(ids).tolist())
    edt = np.zeros(pri.shape, np.float32)
    for i, s in enumerate(ndi.find_objects(ids.astype(np.int32)), 1):
        if s is None: continue
        q = tuple(slice(max(a.start - 1, 0), a.stop + 1) for a in s); m = ids[q] == i; edt[q][m] = ndi.distance_transform_edt(m)[m] - .5
    dif = np.clip((pri - seg) / np.maximum(pri + seg, 1e-6), 0, .9995); fino = np.sqrt(2) * SIG * erfinv(dif); w = np.clip((dif - .7) / .25, 0, 1)
    dist = (fino * (1 - w) + edt * w) / E; dist8 = np.clip(dist * 32, 0, 255).round().astype(np.uint8)
    agua = (ids == MAR) | (ids == LAGO); costa = np.clip(ndi.distance_transform_edt(agua)[::2, ::2] * 2, 0, 255).astype(np.uint8)
    # ---- rios: distância até a linha do traçado, menos meia largura
    R = json.load(open(M / 'rios.json', encoding='utf8')); C, L, F, V, Q = [], [], [], [], []
    vaz = np.load(M / 'work/vazao.npy'); vaz = vaz.repeat(H // vaz.shape[0], 0).repeat(W // vaz.shape[1], 1)
    for r in R:
        p = np.array(r['pontos'], float); l = np.array(r['larguras'], float); q = np.clip(p[:, ::-1].round().astype(int), 0, [H - 1, W - 1]); k = max(len(q) // 5, 1)
        if np.median(vaz[q[:k, 0], q[:k, 1]]) > np.median(vaz[q[-k:, 0], q[-k:, 1]]): p, l = p[::-1], l[::-1]
        a = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; n = max(int(a[-1] / .2), 2); u = np.linspace(0, a[-1], n)
        g = lambda v, s: ndi.gaussian_filter1d(np.pad(v, 200, mode='reflect', reflect_type='odd'), s)[200:-200]          # pontas ficam no lugar
        C.append(np.c_[g(np.interp(u, a, p[:, 0]), 12), g(np.interp(u, a, p[:, 1]), 12)]); L.append(np.maximum(g(np.interp(u, a, l), 40), .8)); F.append(u); v = np.gradient(C[-1], axis=0); V.append(v / np.maximum(np.hypot(*v.T), 1e-9)[:, None]); Q.append(np.full(len(u), len(Q)))
    C, L, F = np.vstack(C), np.concatenate(L), np.concatenate(F); perto = np.zeros((H, W), bool); q = C.round().astype(int).clip(0, [W - 1, H - 1]); perto[q[:, 1], q[:, 0]] = 1
    drio = ndi.distance_transform_edt(~perto); fx = drio < 12; T = cKDTree(C)
    def consulta(m, e):                        # centro da célula em px do mapa
        y, x = np.nonzero(m); d, k = T.query(np.c_[(x + .5) / e, (y + .5) / e], workers=-1); return y, x, d, k
    melhor, nota = 1, -1                       # desloc. do traçado em relação às células e fator de largura que mais batem com o rio aprovado
    y, x, d, k = consulta(fx, 1); real = (rot == RIO)[y, x]
    for f in np.arange(.8, 2.6, .1):
        m = d < L[k] / 2 * f; i = (m & real).sum() / (m | real).sum()
        if i > nota: melhor, nota = f, i
    print('rio: fator de largura %.1f, coincidência %.2f, largura média %.1f px' % (melhor, nota, (L * melhor).mean()))
    y, x, d, k = consulta(fx.repeat(E, 0).repeat(E, 1), E); rio = np.zeros((H * E, W * E), np.uint8); rio[y, x] = np.clip(128 - (d - L[k] / 2 * melhor) * 20, 0, 255)
    y, x, d, k = consulta(fx, 1); a = F[k] / 14 * 2 * np.pi; fluxo = np.full((H, W, 2), 128, np.uint8); fluxo[y, x] = np.c_[np.cos(a), np.sin(a)] * 127 + 128
    # ---- altura: cristas guiadas pela rugosidade do mapa de relevo; desce até rio e costa
    rng = np.random.default_rng(7); oit = lambda f: ndi.zoom(rng.standard_normal((H // f + 4, W // f + 4)), f, order=3)[f:f + H, f:f + W]
    crista = np.zeros((H, W)); peso = 1.0; colina = np.zeros((H, W))
    for f, a in ((48, 1), (24, .55), (12, .3), (6, .16), (3, .07)):
        n = oit(f); c = np.clip(1 - np.abs(n) * .95, 0, 1) ** 2; crista += a * c * peso; peso = np.clip(c * 1.6, .25, 1); colina += a * n
    crista /= np.percentile(crista, 99.7); colina = np.clip(colina / colina.std() * .5 + .5, 0, 1.6); ermo = lab == ERMO
    rg = ndi.gaussian_filter(rug, 4); rg = np.clip(rg / np.percentile(rg[lab <= N], 97), 0, 1.15); mont = np.clip(rg ** 1.5 * .55 + .75 * ndi.gaussian_filter(ermo.astype(float), 5), 0, 1)
    terra = (lab != MAR) & (lab != LAGO); dc = ndi.gaussian_filter(ndi.distance_transform_edt(terra), 1.2); dr = np.clip(drio - 2, 0, None)
    base = 1.1 * (1 - np.exp(-dc / 3)); sobe = (1 - np.exp(-dc / 9)) * (.12 + .88 * np.clip(dr / 13, 0, 1) ** .8)
    alt = base + sobe * (colina * 1.3 + mont * (.18 + crista) * ALTURA * .8); alt = ndi.gaussian_filter(alt, .9); alt[~terra] = 0
    sitio, estradas, linhas, com = tracado.preparar(M, P, N, ids, dist, rio, alt, rank, centro, estrada, E, (MAR, LAGO), ERMO, (C, np.vstack(V), L / 2 * melhor, np.concatenate(Q)))
    alt = np.clip(tracado.aplainar(alt, sitio, com, rank, linhas), 0, ALTURA); alt[~terra] = 0
    gy, gx = np.gradient(alt); k = 1.5; n = 1 / np.sqrt(1 + k * k * (gx ** 2 + gy ** 2)); nx, ny = -gx * k * n, -gy * k * n
    # sombra projetada pelo sol (noroeste, baixo) + vales mais escuros
    luz = np.ones((H, W)); sol = np.array([-.68, -.73])
    for d in (1.5, 3, 5, 7, 10, 14, 18, 23, 29, 36):
        s = ndi.shift(alt, (-sol[1] * d, -sol[0] * d), order=1, mode='nearest'); luz = np.minimum(luz, 1 - np.clip((s - alt - d * .62) / (1 + d * .12), 0, 1))
    luz = ndi.gaussian_filter(luz, .8); vale = np.clip(1 + (alt - ndi.gaussian_filter(alt, 5)) * .09, .62, 1.1)
    b = lambda v: np.clip(v * 255, 0, 255).round().astype(np.uint8)
    terreno = np.dstack([b(nx * .5 + .5), b(ny * .5 + .5), b(alt / ALTURA), b(mont)]); relevo = np.dstack([np.clip(cor, 0, 255).astype(np.uint8), b((.42 + .58 * luz) * vale / 1.1)])
    print('altura: média em terra %.1f, p95 %.1f, máx %.1f' % (alt[terra].mean(), np.percentile(alt[terra], 95), alt.max()))
    return dict(ids=ids, dist=dist8, costa=costa, rio=rio, fluxo=fluxo, relevo=relevo, terreno=terreno), dict(altura_max=ALTURA, sitios=np.round(sitio[1:], 1).tolist(), estradas=estradas)
