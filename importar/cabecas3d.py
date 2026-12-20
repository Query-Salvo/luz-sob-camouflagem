# Empacota a base 3D dos retratos a partir do MakeHuman (CC0): malha do busto, formas do rosto, olhos, cílios, sobrancelhas e peles.
# Uso: python importar/cabecas3d.py <pasta com repo/ e assets/>   ->   web/retrato3d/{busto.json, busto.bin, pele_*.webp, cilios.webp}
# Origem: github.com/makehumancommunity/makehuman (makehuman/data) e makehuman_system_assets_cc0.zip
import json, re, sys
from pathlib import Path
import numpy as np
from PIL import Image

O = Path(sys.argv[1]); D = O / 'repo/makehuman-master/makehuman/data'; AS = O / 'assets'
S = Path(__file__).resolve().parent.parent / 'web/retrato3d'; S.mkdir(exist_ok=True)
CORTE_Y, CORTE_X = 3.1, 3.3

V, T, F, grupo = [], [], [], None
JUNTAS = {}
for l in open(D / '3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': T.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': grupo = p[1]
    elif p[0] == 'f':
        f = [tuple(int(a) - 1 for a in q.split('/')[:2]) for q in p[1:]]; F.append((grupo, f))
        if grupo.startswith('joint'): JUNTAS.setdefault(grupo[6:], set()).update(a for a, _ in f)
V, T = np.array(V), np.array(T)
faces = [f for g, f in F if g == 'body' and all(V[a][1] > CORTE_Y and abs(V[a][0]) < CORTE_X for a, _ in f)]

# ---------- peças presas à malha (olhos, cílios, sobrancelhas): cada ponto segue três pontos da base
def mhclo(p):
    obj = None; esc = {}; pts = []; em = False
    for l in open(p):
        q = l.split()
        if not q or q[0].startswith('#'): continue
        if q[0] == 'obj_file': obj = p.parent / q[1]
        elif q[0] in ('x_scale', 'y_scale', 'z_scale'): esc[q[0][0]] = (int(q[1]), int(q[2]), float(q[3]))
        elif q[0] == 'verts': em = True
        elif em and re.match(r'^-?\d', q[0]):
            pts.append(([int(q[0])] * 3, [1, 0, 0], [0, 0, 0]) if len(q) == 1 else ([int(x) for x in q[:3]], [float(x) for x in q[3:6]], [float(x) for x in q[6:9]]))
        elif em: em = False
    t, fs = [], []
    for l in open(obj):
        q = l.split()
        if not q: continue
        if q[0] == 'vt': t.append([float(x) for x in q[1:3]])
        elif q[0] == 'f': fs.append([tuple(int(a) - 1 for a in x.split('/')[:2]) for x in q[1:]])
    k = [abs(V[esc[e][0]][i] - V[esc[e][1]][i]) / esc[e][2] if e in esc else 1 for i, e in enumerate('xyz')]
    return [(a, w, [o * s for o, s in zip(d, k)]) for a, w, d in pts], np.array(t), fs
pecas = {'olhos': mhclo(AS / 'eyes/high-poly/high-poly.mhclo'), 'cilios': mhclo(AS / 'eyelashes/eyelashes01/eyelashes01.mhclo')}
SOBR = [mhclo(AS / f'eyebrows/eyebrow{i:03d}/eyebrow{i:03d}.mhclo') for i in (1, 4, 9, 11)]

usados = {a for f in faces for a, _ in f}
for P, _, _ in [*pecas.values(), *SOBR]:
    for a, _, _ in P: usados.update(a)
JN = [j for j in JUNTAS if V[list(JUNTAS[j])].mean(0)[1] > 3 or 'shoulder' in j or 'clav' in j]
for j in JN: usados.update(JUNTAS[j])
ordem = sorted(usados); novo = {a: i for i, a in enumerate(ordem)}; base = V[ordem]

# ---------- atlas da pele: recorte da cabeça + tronco
CAB, TRO = (.635, .13, 1, .83), (0, .62, .80, 1); LC, AC = 748, 1434; LT, AT = 748, 355
def uv(t):
    u, v = t
    if u > CAB[0] and CAB[1] < v < CAB[3] and not (u < .68 and v > .8): return [(u - CAB[0]) / (CAB[2] - CAB[0]) * LC / LC, (CAB[3] - v) / (CAB[3] - CAB[1]) * AC / (AC + AT)]
    return [min(1, max(0, (u - TRO[0]) / (TRO[2] - TRO[0]))), (AC + min(1, max(0, (TRO[3] - v) / (TRO[3] - TRO[1]))) * AT) / (AC + AT)]
cantos, idx, uvs, dono = {}, [], [], []
def canto(a, t):
    k = (a, t)
    if k not in cantos: cantos[k] = len(uvs); uvs.append(uv(T[t])); dono.append(novo[a])
    return cantos[k]
for f in faces:
    c = [canto(a, t) for a, t in f]; idx += [c[0], c[1], c[2]]
    if len(c) == 4: idx += [c[0], c[2], c[3]]

# ---------- onde nasce cabelo: o couro cabeludo é a parte escura das peles de cabelo raspado
def lum(f):
    return np.asarray(Image.open(f).convert('L').resize((1024, 1024), Image.LANCZOS)).astype(float)
def amostra(img, r=3):
    A = np.zeros(len(ordem)); N = np.zeros(len(ordem))
    for f in faces:
        for a, t in f:
            x, y = int(T[t][0] * 1023), int((1 - T[t][1]) * 1023); A[novo[a]] += img[max(0, y - r):y + r + 1, max(0, x - r):x + r + 1].mean(); N[novo[a]] += 1
    return A / np.maximum(N, 1)
a1, a2 = amostra(lum(next((AS / 'skins/young_african_male').glob('*diffuse*.png')))), amostra(lum(next((AS / 'skins/young_caucasian_male').glob('*diffuse*.png'))))

# ---------- formas (morphs)
bufs, desc, pos = [], {}, 0
def guarda(nome, arr, tipo):
    global pos
    b = np.asarray(arr, dtype=tipo).tobytes(); b += b'\0' * (-len(b) % 4); desc[nome] = [pos, int(np.asarray(arr).size), tipo]; bufs.append(b); pos += len(b)
def alvo(p):
    i, d = [], []
    for l in open(p):
        q = l.split()
        if len(q) == 4 and q[0].isdigit() and int(q[0]) in novo: i.append(novo[int(q[0])]); d.append([float(x) for x in q[1:]])
    return dict(zip(i, d))
morfos = {}
for p in sorted((D / 'targets/macrodetails').glob('*.target')): morfos['m/' + p.stem] = alvo(p)
for pasta in ('head', 'nose', 'mouth', 'eyes', 'chin', 'cheek', 'forehead', 'ears', 'neck', 'eyebrows'):
    for p in sorted((D / 'targets' / pasta).glob('*.target')):
        n = p.stem
        if n.startswith('r-'): continue
        m = alvo(p)
        if n.startswith('l-'):
            for k, v in alvo(p.with_name('r-' + p.name[2:])).items(): m[k] = [a + b for a, b in zip(m[k], v)] if k in m else v
            n = n[2:]
        morfos[n] = m
# expressões (um lado de cada vez, para a sobrancelha erguida de um lado só) e as pequenas diferenças entre um lado e outro do rosto
for p in sorted((D / 'targets/expression/units/caucasian').glob('*.target')): morfos['x/' + p.stem] = alvo(p)
for p in sorted((D / 'targets/asym').glob('asym-*.target')): morfos['a/' + p.stem[5:]] = alvo(p)
M = {}
for n, m in morfos.items():
    k = sorted(m)
    if not k: continue
    d = np.array([m[i] for i in k]); e = max(1e-6, np.abs(d).max() / 32767); guarda('i/' + n, k, 'uint16'); guarda('d/' + n, np.round(d / e).ravel(), 'int16'); M[n] = float(e)

# ---------- pesos dos braços, para baixá-los da pose em A
W = json.load(open(D / 'rigs/default_weights.mhw'))['weights']; braco = np.zeros(len(ordem)); clav = np.zeros(len(ordem))
for osso, l in W.items():
    if re.match(r'(upperarm|lowerarm|wrist|finger|metacarpal)', osso):
        for a, w in l:
            if a in novo: braco[novo[a]] += w
    elif re.match(r'shoulder01', osso):
        for a, w in l:
            if a in novo: clav[novo[a]] += w

guarda('base', base.ravel(), 'float32'); guarda('uv', np.array(uvs).ravel(), 'float32'); guarda('dono', dono, 'uint16'); guarda('idx', idx, 'uint16'); guarda('braco', braco, 'float32'); guarda('clav', clav, 'float32')
guarda('couroA', a1, 'float32'); guarda('couroB', a2, 'float32')
info = {'morfos': M, 'juntas': {j: [novo[a] for a in sorted(JUNTAS[j])] for j in JN}, 'pecas': {}, 'sobr': []}
for n, (P, t, fs) in pecas.items():
    c, ix, dn, tt = {}, [], [], []
    for f in fs:
        k = []
        for a, b in f:
            if (a, b) not in c: c[a, b] = len(dn); dn.append(a); tt.append(t[b])
            k.append(c[a, b])
        ix += [k[0], k[1], k[2]] + ([k[0], k[2], k[3]] if len(k) == 4 else [])
    guarda(n + '.ref', [novo[x] for a, _, _ in P for x in a], 'uint16'); guarda(n + '.peso', [x for _, w, _ in P for x in w], 'float32'); guarda(n + '.des', [x for _, _, o in P for x in o], 'float32'); guarda(n + '.dono', dn, 'uint16'); guarda(n + '.uv', np.array(tt).ravel(), 'float32'); guarda(n + '.idx', ix, 'uint16')
# fios das sobrancelhas: pontos sorteados onde a textura da sobrancelha é opaca
rng = np.random.default_rng(7)
for k, (P, t, fs) in zip((1, 4, 9, 11), SOBR):
    alfa = np.asarray(Image.open(AS / f'eyebrows/eyebrow{k:03d}/eyebrow{k:03d}.png').convert('RGBA'))[..., 3] / 255; pt = np.array([sum(np.array(V[a]) * w for a, w in zip(A, Wt)) + o for A, Wt, o in P]); R, tri = [], []
    for f in fs:
        for q in ([0, 1, 2], [0, 2, 3]) if len(f) == 4 else ([0, 1, 2],): tri.append([f[i] for i in q])
    ar = np.array([np.linalg.norm(np.cross(pt[b[0]] - pt[a[0]], pt[c[0]] - pt[a[0]])) for a, b, c in tri]); ar /= ar.sum(); tent = 0
    while len(R) < 1400 and tent < 90000:
        tent += 1; a, b, c = tri[rng.choice(len(tri), p=ar)]; u, v = rng.random(2)
        if u + v > 1: u, v = 1 - u, 1 - v
        w = (1 - u - v, u, v); q = sum(t[x[1]] * y for x, y in zip((a, b, c), w)); o = alfa[min(alfa.shape[0] - 1, max(0, int((1 - q[1]) * alfa.shape[0]))), min(alfa.shape[1] - 1, max(0, int(q[0] * alfa.shape[1])))]
        if o > rng.random() and o > .25: R.append((a[0], b[0], c[0], *w))
    n = f'sobr{k}'; guarda(n + '.ref', [novo[x] for a, _, _ in P for x in a], 'uint16'); guarda(n + '.peso', [x for _, w, _ in P for x in w], 'float32'); guarda(n + '.des', [x for _, _, o in P for x in o], 'float32'); guarda(n + '.raiz', [x for r in R for x in r[:3]], 'uint16'); guarda(n + '.bar', [x for r in R for x in r[3:]], 'float32'); info['sobr'].append(n); print(n, len(R), tent)
info['buf'] = desc
(S / 'busto.bin').write_bytes(b''.join(bufs)); (S / 'busto.json').write_text(json.dumps(info, separators=(',', ':')))
print('pontos', len(ordem), 'cantos', len(uvs), 'tri', len(idx) // 3, 'formas', len(M), 'bytes', pos)

# ---------- peles: guarda só a variação em torno do tom médio, para o jogo pintar com qualquer cor
for d in sorted((AS / 'skins').iterdir()):
    if re.search('toon|suit|2$', d.name): continue
    im = Image.open(next(d.glob('*diffuse*.png'))).convert('RGB'); L = im.size[0]; r = lambda c: (round(c[0] * L), round((1 - c[3]) * L), round(c[2] * L), round((1 - c[1]) * L))
    at = Image.new('RGB', (LC, AC + AT)); at.paste(im.crop(r(CAB)).resize((LC, AC), Image.LANCZOS), (0, 0)); at.paste(im.crop(r(TRO)).resize((LT, AT), Image.LANCZOS), (0, AC))
    x = np.asarray(at).astype(float); x = (x / 255) ** 2.2; cara = x[int(AC * .40):int(AC * .60), int(LC * .42):int(LC * .62)].reshape(-1, 3); med = np.median(cara, 0); y = np.clip(x / med / 2, 0, 1) ** (1 / 2.2)
    ida, etnia, sexo = d.name.split('_')[:3]; Image.fromarray((y * 255).round().astype('uint8')).save(S / f'pele_{ida}_{etnia}_{sexo}.webp', quality=88); print(d.name, (med ** (1 / 2.2) * 255).round())
Image.open(next((AS / 'eyelashes/eyelashes01').glob('*.png'))).convert('RGBA').resize((512, 512), Image.LANCZOS).save(S / 'cilios.webp', quality=92)
