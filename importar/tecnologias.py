# Lê arvore/arvore_tecnologia.json e transforma cada efeito em texto num efeito que o motor entende.
# Roda sozinho (atualiza a semente) ou chamado pelo exporta_mapa.py.
import json, re
from pathlib import Path
J = Path(__file__).resolve().parent.parent; M = J.parent
# (padrão no texto, alvo do modificador, é porcentagem)
ALVOS = [(r'centraliza', 'CENTR', 0), (r'taxa base', 'TAXA', 0), (r'estabilidade', 'ESTAB', 1), (r'custo diplom', 'DIP', 1), (r'levies', 'LEVIES', 1), (r'autoridade sobre vassalos', 'VASSALAGEM', 0),
         (r'disciplina', 'DISC', 0), (r"corps", 'ESPRIT', 0), (r'marcha', 'MARCHA', 0), (r'log[íi]stica', 'LOG', 0), (r'cerco', 'CERCO', 0), (r'fortifica', 'FORTIF', 0), (r'iniciativa', 'INIC', 0),
         (r'coes', 'COESAO', 0), (r'choque', 'CHOQUE', 0), (r'fogo', 'FOGO', 0), (r'manobra', 'MANOBRA', 0),
         (r'escol', 'HAB_ESCOLASTICA', 0), (r'ret[óo]rica', 'HAB_RETORICA', 0), (r'[ée]lan', 'HAB_ELAN', 0), (r'mag[oô]nia', 'HAB_MAGONIA', 0), (r'l[óo]gica', 'HAB_LOGICA', 0), (r'instrumento f', 'HAB_CORPORAL', 0)]
def efeito(txt):
    t = txt.lower()
    if 'manpower' in t or 'na presença' in t: return 'pendente', None, None
    if re.match(r'(permite|libera|habilita|desbloqueia)', t): return 'libera', None, None
    n = re.search(r'([+-]?)\s*(\d+(?:,\d+)?)\s*(%?)', t)
    for pad, alvo, pct in ALVOS:
        if n and re.search(pad, t):
            assert bool(n[3]) == bool(pct), txt
            v = float(n[2].replace(',', '.')) * (-1 if n[1] == '-' or t.startswith('redução') else 1)
            return 'bonus', alvo, round(v / 100 if pct else v, 4)
    raise ValueError('efeito não reconhecido: ' + txt)
def montar(S):
    T = json.load(open(M / 'arvore/arvore_tecnologia.json', encoding='utf8')); por = {t['id']: t for t in T}
    prof = lambda t: 1 + (prof(por[t['requer']]) if t['requer'] else 0)
    S['tecnologia'] = [dict(id=t['id'], nome=t['nome'].strip(), rotulo=t['rotulo'], ramo=t['ramo'], requer=t['requer'], profundidade=prof(t)) for t in T]
    S['tecnologia_efeito'] = []
    for t in T:
        for o, m in enumerate(t['modificadores'], 1):
            tipo, alvo, v = efeito(m.strip()); S['tecnologia_efeito'].append(dict(tecnologia_id=t['id'], ordem=o, texto=m.strip(), tipo=tipo, alvo=alvo, valor=v))
    # Tecnologias com que cada facção começa. Os bônus delas já estão nos números das fichas, então não somam de novo.
    nv = {}; gov = json.load(open(M / 'dados/governantes.json', encoding='utf8'))['governantes']
    for e in S['entidade']:
        if e['tipo'] == 'vassalo': nv[e['faccao_id']] = max(nv.get(e['faccao_id'], 1), e['nivel_vassalagem'])
    S['pesquisa'] = []
    for f in S['faccao']:
        tem = {'MIL-01', 'MIL-02'}                                        # todas as fichas já têm levas e exército regular
        if f['nome'] == 'Espadaflama': tem |= {t['id'] for t in T if t['pesquisada']}
        n = max(nv.get(f['id'], 1), gov.get(f['nome'], {}).get('nivel_vassalagem', 1))
        if n >= 1.2: tem |= {'DIP-01', 'DIP-06'}                          # nível de vassalagem 1,2 e 1,4 = +0,2 por tecnologia
        if n >= 1.4: tem |= {'DIP-07'}
        assert all(not por[t]['requer'] or por[t]['requer'] in tem for t in tem), f['nome']
        for t in sorted(tem): S['pesquisa'].append(dict(id=len(S['pesquisa']) + 1, faccao_id=f['id'], tecnologia_id=t, situacao='concluída', turnos_restantes=0, origem='ficha'))
def referencia_militar(ref):                                              # valores das fichas, para o teste do motor
    import sys; sys.path.insert(0, str(M / 'dados')); from npcs import ficha; from openpyxl import load_workbook
    for f, r in ref.items():
        w = load_workbook(M / ficha(f), data_only=True); s = w['Militar']
        for l, k in enumerate(('disciplina', 'esprit', 'marcha', 'logistica', 'cerco', 'fortificacoes', 'coesao', 'choque', 'fogo', 'iniciativa', 'manobra'), 4): r[k] = s.cell(l, 2).value
        r['levies_inf'] = w['Levies']['B5'].value; r['levies_cav'] = w['Levies']['B6'].value
if __name__ == '__main__':
    p = J / 'semente/semente.json'; d = json.load(open(p, encoding='utf8')); montar(d['tabelas'])
    referencia_militar(d['referencia'])
    json.dump(d, open(p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    from collections import Counter
    print(len(d['tabelas']['tecnologia']), 'tecnologias', Counter(e['tipo'] for e in d['tabelas']['tecnologia_efeito']), Counter(e['alvo'] for e in d['tabelas']['tecnologia_efeito']))
    print('iniciais', {f['nome']: [p['tecnologia_id'] for p in d['tabelas']['pesquisa'] if p['faccao_id'] == f['id']] for f in d['tabelas']['faccao']})
