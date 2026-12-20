# Passo 1 da importação: lê o projeto do mapa (pasta acima de jogo/) e gera
#   web/mapa/*.bin  camadas do mapa para a placa de vídeo
#   semente/semente.json  tudo o que entra no banco
# Uso: python importar/exporta_mapa.py   (depois: npm run semear)
import csv, glob, json, os, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
from openpyxl import load_workbook
J = Path(__file__).resolve().parent.parent; M = J.parent
sys.path.insert(0, str(M / 'dados')); sys.path.insert(0, str(M / 'scripts'))
from materias_primas import MATERIAS
from manufaturas import CONSTRUCOES, MANUFATURAS, RECEITAS, NIVEIS
from construcoes import FIXAS, VAGAS
from niveis import EXPLORACAO, PROSPERIDADE
le = lambda p: json.load(open(M / p, encoding='utf8'))
rows = list(csv.DictReader(open(M / 'provincias.csv', encoding='utf-8-sig'), delimiter=';'))

# ================= camadas do mapa
E = 2                                       # ampliação do mapa de IDs
P = np.load(M / 'work/provincias.npy'); H, W = P.shape; N = int(P.max())
ermos, lagos, rios = (np.load(M / f'work/{f}.npy') for f in ('ermos', 'lagos', 'rios'))
MAR, LAGO, RIO, ERMO = N + 1, N + 2, N + 3, N + 4
rot = P.copy(); v = P == 0
rot[v] = MAR; rot[v & ermos] = ERMO; rot[v & lagos] = LAGO; rot[v & rios] = RIO
# cor do chão por bioma; altura, luz, contornos e rios ficam em camadas3d.py
from importlib import util
t = np.load(M / 'work/terreno.npz'); bio, rug = t['biome'], np.nan_to_num(t['rough'])
COR = {'Floresta temperada': (112, 138, 84), 'Campos e pradarias': (168, 176, 106), 'Taiga': (92, 120, 98), 'Estepe fria': (170, 168, 126),
       'Floresta tropical': (66, 116, 66), 'Mato mediterrâneo': (164, 156, 92), 'Estepe seca': (196, 176, 118), 'Savana': (200, 172, 96),
       'Tundra': (176, 180, 168), 'Alta montanha': (140, 130, 120), 'Semiárido': (210, 184, 134), 'Geleira e neve': (232, 236, 238), 'Deserto': (224, 200, 142)}
nomeb = {}
for r in rows:                              # código do bioma -> nome, pelo voto das províncias
    c = np.bincount(bio[P == int(r['id'])] if int(r['id']) % 3 == 0 else [0]).argmax()
    if int(r['id']) % 3 == 0: nomeb.setdefault(int(c), []).append(r['bioma'])
nomeb = {c: max(set(v_), key=v_.count) for c, v_ in nomeb.items()}
cor = np.zeros((H, W, 3), np.float32) + (160, 150, 120)
for c, nb in nomeb.items(): cor[bio == c] = COR.get(nb, (160, 150, 120))
cor = np.stack([ndi.gaussian_filter(cor[..., k], 4) for k in range(3)], -1)
def grava(nome, a): (J / 'web/mapa' / nome).write_bytes(a.tobytes()); return dict(arquivo=nome, l=int(a.shape[1]), a=int(a.shape[0]))
# centro que cai dentro da província, para rótulo e exército
centro = {}
for i, s in enumerate(ndi.find_objects(P), 1):
    m = np.pad(P[s] == i, 1); d = ndi.distance_transform_edt(m); y, x = np.unravel_index(d.argmax(), d.shape)
    centro[i] = (round(x - 1 + s[1].start + .5, 1), round(y - 1 + s[0].start + .5, 1), round(float(d.max()), 1))
import camadas3d; dados, extra = camadas3d.gerar(M, rot, P, N, cor, rug, {int(r['id']): r['assentamento'] for r in rows}, centro, {int(r['id']): r['estrada'] for r in rows})
for f in (J / 'web/mapa').glob('*.bin'): f.unlink()
camadas = {k: grava(k + '.bin', a) for k, a in dados.items()}

# vizinhança: terra com terra; atravessar rio conta, lago e ermo não
livre = rot.copy(); falt = rot == RIO
_, ix = ndi.distance_transform_edt(falt, return_indices=True); livre = rot[ix[0], ix[1]]
pares = {}
for a, b in ((livre[:, :-1], livre[:, 1:]), (livre[:-1], livre[1:])):
    m = (a != b) & (a <= N) & (b <= N); lo, hi = np.minimum(a[m], b[m]), np.maximum(a[m], b[m])
    for q, c in zip(*np.unique(lo.astype(np.int64) * 10000 + hi, return_counts=True)): pares[int(q)] = pares.get(int(q), 0) + int(c)
seco = set()
for a, b in ((rot[:, :-1], rot[:, 1:]), (rot[:-1], rot[1:])):
    m = (a != b) & (a <= N) & (b <= N); seco |= set(np.unique(np.minimum(a[m], b[m]).astype(np.int64) * 10000 + np.maximum(a[m], b[m])).tolist())
viz = [[q // 10000, q % 10000, 0 if q in seco else 1] for q, c in sorted(pares.items()) if c >= 2]
json.dump(dict(largura=W, altura=H, escala=E, **extra, provincias=N, classes=dict(mar=MAR, lago=LAGO, rio=RIO, ermo=ERMO), camadas=camadas),
          open(J / 'web/mapa/mapa.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
import leves; leves.gerar()                 # versão leve para abrir rápido e cópias comprimidas

# ================= semente do banco
num = lambda v_: 0 if v_ in (None, '') else v_
gov = le('dados/governantes.json'); G = gov['governantes']; EXC = gov['nivel_excecoes']; cid = le('cidades.json')
from npcs import NPCS, ficha
CORES = le('dados/cores_faccoes.json') | le('dados/cores_npcs.json')
faccoes, prims, mods, tropas, exer, ref = [], [], [], [], [], {}
from camadas import COLUNAS
CH = [c for c, _, _ in COLUNAS] + ['ATRIBUTOS_MILITARES']
cap = {r['faccao']: int(r['id']) for r in rows if r['sede'] == 'Capital de facção'}
CAMPOS = ('apt_mil', 'apt_dip', 'apt_adm', 'logica', 'retorica', 'escolastica', 'elan', 'magonia', 'imperio', 'corporal')
for fid, f in enumerate([f for f in [*G, *NPCS] if os.path.exists(M / ficha(f))], 1):                # jogadores primeiro: os números deles não mudam
    w = load_workbook(M / ficha(f), data_only=True); R = w['Resumo']
    g = G.get(f) or dict(personagem=R['B7'].value, tesouro=num(R['B18'].value), **{k: num(R.cell(l, 2).value) for l, k in enumerate(CAMPOS, 8)})   # NPC: tudo vem da própria ficha
    nm = lambda n: w[w.defined_names[n].attr_text.split('!')[0].strip("'")][w.defined_names[n].attr_text.split('!')[1].replace('$', '')].value
    faccoes.append(dict(id=fid, nome=f, cor=CORES[f], capital_id=cap[f], rank=R['B5'].value, governo=R['B6'].value, governante=g['personagem'],
        npc=int(f in NPCS), **{k: g[k] for k in (*CAMPOS, 'tesouro')},
        reputacao=num(R['B19'].value), desconto_estabilidade=num(R['B20'].value)))
    sh = w['Primitivos']; l = 5
    while sh.cell(l, 4).value: prims.append(dict(faccao_id=fid, chave=sh.cell(l, 4).value, valor=sh.cell(l, 3).value)); l += 1
    while sh.cell(l, 1).value != 'Ramo': l += 1
    for q in range(l + 1, l + 10): tropas.append(dict(faccao_id=fid, ramo=sh.cell(q, 1).value, tipo=sh.cell(q, 2).value, manutencao=num(sh.cell(q, 3).value), recrutamento=num(sh.cell(q, 4).value)))
    sh = w['Modificadores']; dur = num(sh['B12'].value)
    for l, fonte in ((5, 'rank'), (6, 'governo'), (7, 'tecnologia'), (8, 'outros')):
        for k, c in enumerate(CH, 2):
            x = num(sh.cell(l, k).value)
            if x: mods.append(dict(faccao_id=fid, alvo=c, valor=x, fonte=fonte, turnos_restantes=dur if c == 'ATRIBUTOS_MILITARES' else None))
    sh = w['Exército']
    for l in range(5, 35):
        ef = num(sh.cell(l, 6).value)
        if sh.cell(l, 2).value and ef: exer.append(dict(faccao_id=fid, nome=sh.cell(l, 1).value, tipo=sh.cell(l, 2).value, efetivo=ef, provincia_id=cap[f]))
    ref[f] = {k: nm(n) for k, n in dict(centralizacao='CENTRALIZACAO', taxa='TAXA_BASE', impostos='IMPOSTOS', construcoes='LUCRO_CONSTR', tributos='VAS_TRIB', comercio_vassalos='VAS_COM',
              rendimentos='RENDIMENTOS', estabilidade='CUSTO_ESTAB', vassalagem='CUSTO_VASSALAGEM', exercito='MANUT_EXERCITO', gastos='GASTOS', lucro='LUCRO', reservas='RESERVAS', disciplina='M_DISC', logistica='M_LOG').items()}
FI = {f['nome']: f['id'] for f in faccoes}; ents, EI = [], {}
for r in rows:
    k = r['entidade'] or r['regiao']
    if k in EI: continue
    EI[k] = len(ents) + 1; fac = FI.get(r['faccao']); t_ = 'núcleo' if r['tipo'] == 'facção' else 'vassalo' if fac else 'livre'
    ents.append(dict(id=EI[k], nome=k, tipo=t_, faccao_id=fac, nivel_vassalagem=EXC.get(k, G[r['faccao']]['nivel_vassalagem']) if t_ == 'vassalo' else 1))
BT = {b: i for i, b in enumerate(CONSTRUCOES, 1)}; RI = {r['metodo']: i for i, r in enumerate(RECEITAS, 1)}
hx = lambda c: '#%02x%02x%02x' % tuple(c)
S = dict(
    provincia_base=[dict(id=int(r['id']), nome=r['nome'], regiao=r['regiao'], cultura=r['cultura'], bioma=r['bioma'], area=int(r['area_px']), costeira=int(r['costeira']), rio=int(r['rio']),
                         x=centro[int(r['id'])][0], y=centro[int(r['id'])][1], raio=centro[int(r['id'])][2], estrada=r['estrada']) for r in rows],
    vizinho=[dict(a=a, b=b, rio=c) for a, b, c in viz],
    bem=[dict(nome=k, tipo='matéria-prima', preco=x['preco'], volume=x['volume'], grupo=x['grupo'], cor=hx(x['cor'])) for k, x in MATERIAS.items()] +
        [dict(nome=k, tipo='manufatura', preco=x['preco'], volume=None, grupo=x['setor'], cor=None) for k, x in MANUFATURAS.items()],
    construcao_tipo=[dict(id=BT[b], nome=b, produto=d['produto'], setor=d['setor'], rank_min=d['rank_min'], costeira=int(d.get('costeira', False)), cultura=d.get('cultura')) for b, d in CONSTRUCOES.items()],
    receita=[dict(id=RI[r['metodo']], construcao_tipo_id=BT[r['construcao']], nome=r['nome'], produto=r['produto'], estagio=r['estagio']) for r in RECEITAS],
    receita_insumo=[dict(receita_id=RI[r['metodo']], ordem=o, bem=b, quantidade=q) for r in RECEITAS for o, (b, q) in enumerate(r['insumos'].items(), 1)],
    nivel_construcao=[dict(nivel=k, nome=x['nome'], producao=x['producao'], fator_insumo=x['fator_insumo'], manutencao=x['manut_pct'], custo=x['custo']) for k, x in NIVEIS.items()],
    nivel_exploracao=[dict(nivel=k, nome=x['nome'], coeficiente=x['coef'], custo=x['custo'], turnos=x['turnos']) for k, x in EXPLORACAO.items()],
    nivel_prosperidade=[dict(nivel=k, nome=x['nome'], impostos=x['mod_impostos'], crescimento=x['mod_crescimento']) for k, x in PROSPERIDADE.items()],
    rank_cidade=[dict(nome=k, vagas=x['producao'], nivel_max=x['nivel_max'], ordem={'Cidade pequena': 0, 'Cidade média': 1, 'Cidade grande': 2, 'Sede de vassalo': 3, 'Capital de facção': 4}[k]) for k, x in VAGAS.items()],
    construcao_fixa=[dict(nome=k, categoria=x['categoria'], custo=x['custo'], manutencao=x['manut'], efeito=x['efeito']) for k, x in FIXAS.items()],
    faccao=faccoes, entidade=ents, primitivo=prims, modificador=mods, tropa=tropas, exercito=exer,
    provincia=[dict(id=int(r['id']), entidade_id=EI[r['entidade'] or r['regiao']], populacao=int(r['populacao']), bem=r['materia_prima'], exploracao=int(r['nivel_exploracao']), prosperidade=int(r['prosperidade'])) for r in rows],
    cidade=[dict(id=c['id'], nome=c['cidade'], rank=c['rank'], populacao=c['populacao_cidade'], fixas=', '.join(c['construcoes_fixas'])) for c in cid],
    construcao=[dict(cidade_id=c['id'], receita_id=RI[f"{b['construcao']}: {b['metodo']}"], nivel=b['nivel']) for c in cid for b in c['construcoes']])
for t_ in ('primitivo', 'modificador', 'tropa', 'exercito', 'construcao'):
    for i, x in enumerate(S[t_], 1): x['id'] = i
import tecnologias; tecnologias.montar(S); tecnologias.referencia_militar(ref)
json.dump(dict(tabelas=S, referencia=ref), open(J / 'semente/semente.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print({k: len(x) for k, x in S.items()}); print(sum((J / 'web/mapa' / f).stat().st_size for f in os.listdir(J / 'web/mapa')) // 2**20, 'MB de camadas')
