# Lugar de cada cidade e traçado das estradas para o mapa 3D.
#  - sítio: onde a cidade de cada província fica (um por província, mesmo as que ainda não têm cidade)
#  - estradas: a rede de estradas.json sem trechos repetidos, presa às cidades, longe da água e com pontes retas
import heapq, json
import numpy as np
from scipy import ndimage as ndi
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
RAIO = {'Cidade pequena': 2.1, 'Cidade média': 2.9, 'Cidade grande': 3.9, 'Sede de vassalo': 3.9, 'Capital de facção': 5.4}   # px do mapa; igual a RAIO em web/js/montagem.js
ORDEM = ['Capital de facção', 'Sede de vassalo', 'Cidade grande', 'Cidade média', 'Cidade pequena', 'Vilarejo']
CLASSE = {'principal': 0, 'secundária': 1, 'caminho': 2}
PASSO = .5                                     # distância entre amostras de uma estrada, em px do mapa
JUNTO = 2.2                                    # estradas mais próximas que isto viram uma só

# ---------- linhas
def reamostra(p, passo=PASSO):
    if len(p) < 2: return None
    a = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; f = np.r_[True, np.diff(a) > 1e-9]; p, a = p[f], a[f]
    if len(p) < 2 or a[-1] < .3: return None
    u = np.linspace(0, a[-1], max(int(round(a[-1] / passo)), 2) + 1); return np.c_[np.interp(u, a, p[:, 0]), np.interp(u, a, p[:, 1])]
def suaviza(p, s):                             # suaviza sem mexer nas pontas
    n = min(len(p) - 1, int(4 * s) + 1); g = lambda v: ndi.gaussian_filter1d(np.pad(v, n, mode='reflect', reflect_type='odd'), s)[n:-n]
    q = np.c_[g(p[:, 0]), g(p[:, 1])]; q[0], q[-1] = p[0], p[-1]; return q
def trechos(m):                                # [início, fim) de cada sequência de True
    d = np.diff(np.r_[0, m.astype(int), 0]); return list(zip(np.nonzero(d == 1)[0].tolist(), np.nonzero(d == -1)[0].tolist()))

class Agua:
    """Distância até a água em cada ponto e a linha central dos rios."""
    def __init__(self, ids, rio, classes, linha_rio, E):
        self.E = E; self.seco = ndi.distance_transform_edt(~np.isin(ids, classes)) / E; self.rio = np.where(rio == 0, 30, (128. - rio) / 20)     # até mar ou lago; até o rio
        self.livre = np.minimum(self.seco, self.rio); gy, gx = np.gradient(self.livre); self.gx, self.gy = gx * E, gy * E
        self.C, self.V, self.M, self.Q = linha_rio; self.T = cKDTree(self.C)                        # pontos, direção, meia largura e número do rio
    def em(self, campo, p): p = np.atleast_2d(p); return ndi.map_coordinates(campo, [p[:, 1] * self.E - .5, p[:, 0] * self.E - .5], order=1, mode='nearest')
    def longe(self, p): return self.em(self.livre, p)                                                # > 0 em terra
    def travessias(self, p): return trechos(self.longe(p) < .25)
    def raspa(self, p, a, b):                  # entrou e saiu do rio pela mesma margem?
        k = self.T.query(p[[a - 1, b]])[1]; d = p[[a - 1, b]] - self.C[k]; l = np.sign(self.V[k][:, 0] * d[:, 1] - self.V[k][:, 1] * d[:, 0])
        return l[0] if self.em(self.rio, p[(a + b) // 2])[0] < .3 and self.Q[k[0]] == self.Q[k[1]] and l[0] == l[1] else 0
    def margem(self, p, lado):                 # leva os pontos molhados para a margem indicada
        k = self.T.query(p)[1]; n = np.c_[-self.V[k][:, 1], self.V[k][:, 0]] * lado; f = ((p - self.C[k]) * n).sum(1) < self.M[k] + 1; p[f] = self.C[k[f]] + n[f] * (self.M[k[f]] + 1.05)[:, None]; return p
    def vao(self, a, b):                       # cabeceiras da ponte entre a e b; no rio, quase perpendicular à corrente
        c = (a + b) / 2; d = (b - a) / (np.hypot(*(b - a)) or 1); k = self.T.query(c)[1]
        if self.em(self.rio, c)[0] < .3: n = np.array([-self.V[k][1], self.V[k][0]]); d = .72 * n * (np.sign(n @ d) or 1) + .28 * d; d /= np.hypot(*d); c = self.C[k]
        t = np.arange(0, 9, .25); ini, fim = (np.nonzero(self.longe(c + s * d * t[:, None]) > .75)[0] for s in (-1, 1))
        return np.array([c - d * t[ini[0]], c + d * t[fim[0]]]) if len(ini) and len(fim) else np.array([a, b])
    def empurra(self, p, campo, quais):        # afasta da água o que chegou perto demais, sem mexer nas pontas
        for _ in range(25):
            c = self.em(campo, p); m = (c < .9) & quais(p); m[[0, -1]] = False
            if not m.any(): break
            p = p.copy(); p[m, 0] += self.em(self.gx, p[m]) * (.95 - c[m]) * .6; p[m, 1] += self.em(self.gy, p[m]) * (.95 - c[m]) * .6; p = suaviza(p, .8)
        return p

class Rede:
    """Estradas prontas. Cada nova já entra lisa, com pontes e presa às anteriores."""
    def __init__(self, agua): self.agua, self.lista, self.cortadas = agua, [], []
    def acaba(self, p):                        # traçado pronto e vãos das pontes [(início, fim)]
        A = self.agua; p = reamostra(p)
        if p is None: return None
        if len(p) >= 6: p = suaviza(p, 2.6)
        for _ in range(4):
            r = [(a, b, l) for a, b in A.travessias(p) if a > 0 and b < len(p) for l in [A.raspa(p, a, b)] if l]
            if not r: break
            for a, b, l in r: i, j = max(a - 2, 1), min(b + 2, len(p) - 1); p[i:j] = A.margem(p[i:j], l)
            p = reamostra(suaviza(p, 1.5))
        p = A.empurra(p, A.seco, lambda q: A.em(A.rio, q) > .9); v = A.travessias(p)
        if v and v[-1][1] == len(p) > v[-1][0]: self.cortadas.append(p[max(v[-1][0] - 1, 0)]); p = p[:v[-1][0]]              # ponta dentro da água: corta na margem
        if v and v[0][0] == 0: self.cortadas.append(p[min(v[0][1], len(p) - 1)]) if len(p) else None; p = p[v[0][1]:]
        if len(p) < 2: return None
        blocos, ini, ponta = [], 0, p[:1]
        for a, b in A.travessias(p):
            v = A.vao(p[a - 1], p[b])
            if blocos and np.hypot(*(v[0] - ponta[0])) < 2.2: v[0] = blocos.pop()[1][0]             # duas travessias coladas viram uma ponte
            else: blocos.append((False, np.vstack([ponta, p[ini:max(a - 4, ini)], v[:1]])))
            blocos.append((True, v)); ponta = v[1:]; ini = min(b + 4, len(p) - 1)
        blocos.append((False, np.vstack([ponta, p[ini:]]))); o, vaos = [], []
        for ponte, q in blocos:
            q = reamostra(q)
            if q is None: continue
            if not ponte and len(q) > 3: q = A.empurra(q, A.livre, lambda x: np.ones(len(x), bool)); q = reamostra(suaviza(q, 1.4))
            n = len(o); o += q.tolist() if not o else q[1:].tolist()
            if ponte: vaos.append((max(n - 1, 0), len(o) - 1))
        return (np.array(o), vaos) if len(o) > 2 else None
    def poe(self, tipo, p):
        r = self.acaba(np.asarray(p, float)) if p is not None and len(p) > 1 else None
        if r: self.lista.append(dict(tipo=tipo, p=r[0], vaos=r[1]))
        return bool(r)
    def pontos(self):                          # todos os pontos, a estrada de cada um e, para os que estão em ponte, as duas cabeceiras
        pts = np.vstack([r['p'] for r in self.lista]); qual = np.repeat(np.arange(len(self.lista)), [len(r['p']) for r in self.lista]); cab = np.full((len(pts), 2, 2), np.nan); n = 0
        for r in self.lista:
            for a, b in r['vaos']: cab[n + a + 1:n + b] = r['p'][[a, b]]
            n += len(r['p'])
        return pts, qual, cab
    def entra(self, p, k, pts, cab, a, b):     # começo do trecho p[a:b], preso à estrada que já existe
        ponte = lambda i: not np.isnan(cab[k[i], 0, 0])
        if ponte(a):                           # junção em cima de uma ponte: passa para a cabeceira mais próxima
            c = cab[k[a]]
            while a < b - 1 and self.agua.longe(p[a])[0] < .6: a += 1
            return np.vstack([c[np.hypot(*(c - p[a]).T).argmin()], p[a:b]])
        i = a
        while i > max(a - 8, 0) and not ponte(i - 1): i -= 1
        t = np.clip((a - np.arange(i, b)) / max(a - i, 1), 0, 1)[:, None]; q = p[i:b] * (1 - t) + pts[k[i:b]] * t; return q if a > i else np.vstack([pts[k[a]], q])        # entra aos poucos, não em ângulo reto
    def junta(self, tipo, p):                  # só os trechos de p que ainda não existem
        if not self.lista: self.poe(tipo, p); return
        pts, _, cab = self.pontos(); d, k = cKDTree(pts).query(p); perto = d < JUNTO
        for a, b in trechos(perto):            # cruzamento rápido não quebra a estrada
            if a > 0 and b < len(p) and (b - a) * PASSO < 6.5: perto[a:b] = False
        for a, b in trechos(~perto):
            if (b - a) * PASSO < 4: continue
            m = (a + b) // 2; ida = self.entra(p, k, pts, cab, a, m) if a > 0 else p[a:m]; n = len(p); volta = self.entra(p[::-1], k[::-1], pts, cab, n - b, n - m)[::-1] if b < n else p[m:b]; self.poe(tipo, np.vstack([ida, volta]))
    def ramal(self, tipo, de, limite, evita=None):                                                   # ligação curta de um ponto solto até a estrada mais próxima
        pts, qual, cab = self.pontos(); ok = np.isnan(cab[:, 0, 0]) & (np.hypot(*(pts - de).T) > .6)
        if evita is not None: ok &= qual != evita
        if not ok.any(): return False
        pts, qual = pts[ok], qual[ok]; d = np.hypot(*(pts - de).T); i = d.argmin(); return d[i] < limite and self.poe(tipo or self.lista[qual[i]]['tipo'], np.array([de, pts[i]]))
    def podar(self, destinos, prov, precisa):  # corta o que não leva a cidade nem a outra estrada, sem deixar sem estrada uma província que tem
        TD = cKDTree(destinos)
        while True:
            conta = np.bincount(np.concatenate([prov(r['p']) for r in self.lista]), minlength=len(precisa)); pontas = np.vstack([r['p'][[0, -1]] for r in self.lista]); de = np.repeat(np.arange(len(self.lista)), 2); fica, mudou = [], False
            for j, r in enumerate(self.lista):
                p, n = r['p'], len(r['p']); t = cKDTree(p); d, k = t.query(pontas[de != j]); pres = set(k[d < 1.2].tolist()); outros = cKDTree(np.vstack([q['p'] for i, q in enumerate(self.lista) if i != j]))
                pres |= {e for e in (0, n - 1) if outros.query(p[e])[0] < 1.2 or TD.query(p[e])[0] < 1.5}; d, k = t.query(destinos); pres |= set(k[d < 1.5].tolist())
                a, b = (min(pres), max(pres)) if pres else (0, 0); i = prov(p); fora = np.ones(n, bool); fora[a:b + 1] = False; perde = np.bincount(i[fora], minlength=len(precisa))
                guarda = np.nonzero(fora & precisa[i] & (conta[i] - perde[i] < 4))[0]
                if len(guarda): a, b = min(a, guarda[0]), max(b, guarda[-1])
                if not pres or (b - a) * PASSO < 1: mudou = True; conta -= np.bincount(i, minlength=len(precisa)); continue
                for x, y in r['vaos']:         # nunca corta no meio de uma ponte
                    if x < a < y: a = x
                    if x < b < y: b = y
                if a > 0 or b < n - 1: mudou = True; conta -= np.bincount(np.r_[i[:a], i[b + 1:]], minlength=len(precisa)); r = dict(tipo=r['tipo'], p=p[a:b + 1], vaos=[(x - a, y - a) for x, y in r['vaos'] if x >= a and y <= b])
                fica.append(r)
            self.lista = fica
            if not mudou: return
    def enxugar(self, destinos, prov, precisa):                                                      # tira o trecho que só repete um caminho quase igual por estradas da mesma classe ou melhores
        TD = cKDTree(destinos); ev, pos = [], []; pontas = np.vstack([r['p'][[0, -1]] for r in self.lista]); de = np.repeat(np.arange(len(self.lista)), 2)
        for j, r in enumerate(self.lista):     # nós: pontas, entroncamentos e cidades
            p, n = r['p'], len(r['p']); t = cKDTree(p); d, k = t.query(pontas[de != j]); s = {0, n - 1} | set(k[d < 1.2].tolist()); d, k = t.query(destinos); s |= set(k[d < 1.5].tolist())
            for x, y in r['vaos']: s = {(x if i - x < y - i else y) if x < i < y else i for i in s}
            s = sorted(s); ev.append(s); pos += p[s].tolist()
        par = np.array(list(cKDTree(pos).query_pairs(1.3))); no = connected_components(coo_matrix((np.ones(len(par)), par.T), (len(pos),) * 2))[1]; n = 0; arestas, viz = [], {}
        for j, s in enumerate(ev):
            for q in range(len(s) - 1): arestas.append((CLASSE[self.lista[j]['tipo']], (s[q + 1] - s[q]) * PASSO, int(no[n + q]), int(no[n + q + 1]), j, q))
            n += len(s)
        for i, (c, L, u, v, _, _) in enumerate(arestas): viz.setdefault(u, []).append((v, L, c, i)); viz.setdefault(v, []).append((u, L, c, i))
        conta = np.bincount(np.concatenate([prov(r['p']) for r in self.lista]), minlength=len(precisa)); fora = set()
        def desvio(u, v, sem, classe, teto):
            m, fila = {u: 0}, [(0, u)]
            while fila:
                d, x = heapq.heappop(fila)
                if x == v: return True
                for y, L, c, i in viz[x]:
                    if i != sem and i not in fora and c <= classe and d + L <= teto and d + L < m.get(y, 1e9): m[y] = d + L; heapq.heappush(fila, (d + L, y))
            return False
        for i in sorted(range(len(arestas)), key=lambda i: (-arestas[i][0], arestas[i][1])):
            c, L, u, v, j, q = arestas[i]
            if L < 2 if u == v else not desvio(u, v, i, c, 1.35 * L + 5): continue
            s = ev[j]; perde = np.bincount(prov(self.lista[j]['p'][s[q] + 1:s[q + 1]]), minlength=len(precisa))
            if (precisa & (perde > 0) & (conta - perde < 4)).any(): continue
            fora.add(i); conta -= perde
        tira = {}; nova = []
        for i in fora: tira.setdefault(arestas[i][4], set()).add(arestas[i][5])
        for j, r in enumerate(self.lista):
            s = ev[j]
            for a, b in trechos(np.array([q not in tira.get(j, ()) for q in range(len(s) - 1)])): x, y = s[a], s[b]; nova.append(dict(tipo=r['tipo'], p=r['p'][x:y + 1], vaos=[(g - x, h - x) for g, h in r['vaos'] if g >= x and h <= y]))
        self.lista = nova; return len(fora)
    def soltas(self, destinos):                # pontas que não chegam a cidade, vilarejo ou outra estrada
        o, TD = [], cKDTree(destinos)
        for j, r in enumerate(self.lista): outros = cKDTree(np.vstack([q['p'] for i, q in enumerate(self.lista) if i != j])); o += [(j, e) for e in (0, -1) if outros.query(r['p'][e])[0] > 1.5 and TD.query(r['p'][e])[0] > 1.6]
        return o
    def exporta(self, destinos):               # pontos de controle a cada 2 px; a ponte ocupa um intervalo só dela; solta = ponta que não chega a lugar nenhum
        o, soltas = [], self.soltas(destinos)
        for j, r in enumerate(self.lista):
            p, vaos = r['p'], r['vaos']; t = cKDTree(np.vstack([q['p'] for i, q in enumerate(self.lista) if i != j])); d, k = t.query(p[[0, -1]])
            if .1 < d[1] < 1.6: p = np.vstack([p, t.data[k[1]]])                                     # fecha a frestinha até a estrada vizinha
            if .1 < d[0] < 1.6: p = np.vstack([t.data[k[0]], p]); vaos = [(a + 1, b + 1) for a, b in vaos]
            ks = sorted({0, len(p) - 1} | {x for v in vaos for x in v}); guia = [ks[0]]
            for a, b in zip(ks[:-1], ks[1:]): n = 1 if (a, b) in vaos else max(int(round((b - a) * PASSO / 2)), 1); guia += np.linspace(a, b, n + 1).round().astype(int).tolist()[1:]
            guia = sorted(set(guia)); e = dict(tipo=r['tipo'], pontos=np.round(p[guia], 1).tolist(), pontes=[guia.index(a) for a, _ in vaos]); s = [int((j, x) in soltas) for x in (0, -1)]
            if any(s): e['solta'] = s
            o.append(e)
        return o

def lugares(M, P, N, ids, dist, agua, alt, rank, centro, E, ERMO):
    H, W = P.shape; d_ermo = ndi.distance_transform_edt(ids != ERMO) / E; gy, gx = np.gradient(ndi.gaussian_filter(alt, 1.5)); ladeira = np.hypot(gx, gy).repeat(E, 0).repeat(E, 1)
    # marcador de cada província no mapa de relevo (o de maior rank)
    ix = ndi.distance_transform_edt(P == 0, return_distances=False, return_indices=True); marca = {}
    for a in sorted(json.load(open(M / 'assentamentos.json', encoding='utf8')), key=lambda a: ORDEM.index(a['tipo'])):
        x, y = int(np.clip(round(a['x']), 0, W - 1)), int(np.clip(round(a['y']), 0, H - 1)); marca.setdefault(int(P[ix[0][y, x], ix[1][y, x]]), np.array((a['x'] + .5, a['y'] + .5)))
    # sítio: perto do marcador, com a cidade inteira em terra firme, plana, dentro da província e sem encostar em outra cidade (a de maior rank escolhe primeiro)
    sitio = np.zeros((N + 1, 2)); areas = ndi.find_objects(np.where(ids <= N, ids, 0).astype(np.int32), N); postas = []
    for i in sorted(range(1, N + 1), key=lambda i: (-RAIO.get(rank.get(i), 0), i)):
        s = areas[i - 1]; R = RAIO.get(rank.get(i), RAIO['Cidade pequena']); y, x = np.nonzero(ids[s] == i); q = (y + s[0].start, x + s[1].start); px, py = (q[1] + .5) / E, (q[0] + .5) / E; tx, ty = marca.get(i, centro[i][:2])
        custo = np.hypot(px - tx, py - ty) + 5 * np.clip(R * 1.05 - agua.livre[q], 0, None) + 2 * np.clip(R * .6 - d_ermo[q], 0, None) + 1.5 * np.clip(R * .6 - dist[q], 0, None) + 2.5 * R * ladeira[q]
        for a, b, r in postas if rank.get(i) in RAIO else []:
            if px.min() - 10 < a < px.max() + 10 and py.min() - 10 < b < py.max() + 10: custo = custo + 4 * np.clip((R + r) * 1.10 - np.hypot(px - a, py - b), 0, None)
        k = custo.argmin(); sitio[i] = px[k], py[k]
        if rank.get(i) in RAIO: postas.append((px[k], py[k], R))
    return sitio, marca

def preparar(M, P, N, ids, dist, rio, alt, rank, centro, estrada, E, AGUA, ERMO, linha_rio):
    agua = Agua(ids, rio, AGUA, linha_rio, E); sitio, marca = lugares(M, P, N, ids, dist, agua, alt, rank, centro, E, ERMO)
    com = [i for i in range(1, N + 1) if rank.get(i) in RAIO]; destinos = [i for i in range(1, N + 1) if rank.get(i) in ORDEM]
    bruto = [(e['tipo'], reamostra(np.array(e['pontos'], float))) for e in json.load(open(M / 'estradas.json', encoding='utf8'))]; bruto = [b for b in bruto if b[1] is not None]
    # o nó de cada cidade (onde as estradas terminavam) vai para o sítio novo e puxa o traçado em volta
    pontas = np.vstack([p[[0, -1]] for _, p in bruto]); T = cKDTree(pontas); nos, desl = [], []
    for i in destinos:
        d, k = T.query(marca.get(i, sitio[i]))
        if d < 14: nos.append(pontas[k]); desl.append(sitio[i] - pontas[k])
    nos, desl = np.array(nos), np.array(desl); TN = cKDTree(nos); raio = np.maximum(9, 3 * np.hypot(*desl.T))
    def puxa(p):
        o = p.copy()
        for j, viz in enumerate(TN.query_ball_point(p, 36)):
            if not viz: continue
            w = np.clip(1 - (np.hypot(*(nos[viz] - p[j]).T) / raio[viz]) ** 2, 0, 1) ** 2; t = w.sum()
            if t > 0: o[j] = p[j] + (w[:, None] * desl[viz]).sum(0) / max(1, t)
        return o
    bruto = [(t, puxa(p)) for t, p in bruto]; encontro = {}
    for j, (t, p) in enumerate(bruto):         # estradas que se encontram dentro da água: a maior segue pela outra até a margem e vira uma ponte só
        for e in (0, -1):
            if agua.longe(p[e])[0] < .6: encontro.setdefault(tuple(p[e].round()), []).append((CLASSE[t], -len(p), j, e))
    for l in encontro.values():
        l.sort(); (_, _, ja, ea), *resto = l; resto = [x for x in resto if x[2] != ja]
        if not resto: continue
        _, _, jb, eb = resto[0]; b = bruto[jb][1][::1 if eb == 0 else -1]; f = np.nonzero(agua.longe(b) > 1)[0]
        if len(f): c = b[1:f[0] + 4]; t, p = bruto[ja]; bruto[ja] = (t, np.vstack([p, c]) if ea == -1 else np.vstack([c[::-1], p]))
    rede = Rede(agua)
    for tipo, p in sorted(bruto, key=lambda b: (CLASSE[b[0]], -len(b[1]))): rede.junta(tipo, p)
    # ligações que faltaram: pontas cortadas na margem e cidades sem estrada na porta
    ramais = 0; D = sitio[destinos]
    for c in list(rede.cortadas):
        j = next((j for j, r in enumerate(rede.lista) if min(np.hypot(*(r['p'][e] - c)) for e in (0, -1)) < 1), None)
        if j is not None: e = min((0, -1), key=lambda e: np.hypot(*(rede.lista[j]['p'][e] - c))); ramais += rede.ramal(rede.lista[j]['tipo'], rede.lista[j]['p'][e].copy(), 11, j)
    prov = lambda p: (lambda k: np.where(k <= N, k, 0))(ids[np.clip((p[:, 1] * E).astype(int), 0, ids.shape[0] - 1), np.clip((p[:, 0] * E).astype(int), 0, ids.shape[1] - 1)].astype(int))
    precisa = np.array([False] + [estrada.get(i, 'Sem estrada') != 'Sem estrada' for i in range(1, N + 1)]); antes = sum(len(r['p']) for r in rede.lista) * PASSO
    for volta in range(2):
        rede.podar(D, prov, precisa); repetidos = rede.enxugar(D, prov, precisa); rede.podar(D, prov, precisa); T = cKDTree(rede.pontos()[0])
        for i in destinos:
            if .6 < T.query(sitio[i])[0] < 18: ramais += rede.ramal(None, sitio[i].copy(), 18)
        for j, e in rede.soltas(D): ramais += rede.ramal(rede.lista[j]['tipo'], rede.lista[j]['p'][e].copy(), 10, j)
        print('  volta %d: %d trechos repetidos fora, %d ramais até aqui' % (volta + 1, repetidos, ramais))
    saida = rede.exporta(D)
    vao = [np.hypot(*(r['p'][b] - r['p'][a])) for r in rede.lista for a, b in r['vaos']]; tot = sum(len(r['p']) for r in rede.lista) * PASSO; linhas = np.vstack([r['p'] for r in rede.lista])
    print('cidades: deslocamento mediano %.1f px, água a menos de 70%% do raio em %d de %d' % (np.median([np.hypot(*(sitio[i] - marca[i])) for i in com if i in marca]), sum(agua.longe(sitio[i])[0] < RAIO[rank[i]] * .7 for i in com), len(com)))
    print('estradas: %d trechos, %d px (podados %d), %d pontes (vão médio %.1f, maior %.1f), %d ramais, %d pontas soltas' % (len(saida), tot, antes - tot, len(vao), np.mean(vao), max(vao), ramais, sum(sum(e.get('solta', ())) for e in saida)))
    return sitio, saida, linhas, com

def aplainar(alt, sitio, com, rank, linhas):   # o chão fica plano sob as cidades e mais liso sob as estradas
    H, W = alt.shape; suave = ndi.gaussian_filter(alt, 2.4); m = np.ones((H, W), bool); q = np.floor(linhas).astype(int).clip(0, [W - 1, H - 1]); m[q[:, 1], q[:, 0]] = 0
    w = .8 * np.exp(-(ndi.distance_transform_edt(m) / 1.1) ** 2); alt = alt * (1 - w) + suave * w
    for i in com:
        R = RAIO[rank[i]]; cx, cy = sitio[i] - .5; r = int(R * 2.2) + 3; s = np.s_[max(int(cy) - r, 0):int(cy) + r + 1, max(int(cx) - r, 0):int(cx) + r + 1]; y, x = np.mgrid[s]; d = np.hypot(x - cx, y - cy); a = alt[s]; dentro = (d < R) & (a > .3)
        if not dentro.any(): continue
        k = np.clip((R * 1.9 + 1 - d) / (R * .9 + 1), 0, 1); k = k * k * (3 - 2 * k) * .88 * (a > .3); alt[s] = a * (1 - k) + np.median(a[dentro]) * k
    return alt
