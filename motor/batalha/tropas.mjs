// Como cada unidade do jogo luta numa batalha campal. Regras em português, a partir do manual do Pike and Shot.
// homens = efetivo inicial; pa = pontos de ação por turno; arm = armadura de 0 a 100; q = qualidade (-1 recruta, 0 comum, 1 veterana, 2 elite)
// pontos = capacidades: ver NOMES. custo = pontos para montar o exército do sandbox.
export const CLASSES = {
  leve: { nome: 'Infantaria dispersa', ligeira: true }, medio: { nome: 'Infantaria de ordem aberta' }, pesado: { nome: 'Infantaria de ordem cerrada' }, turba: { nome: 'Turba' },
  cav: { nome: 'Cavalaria', montado: true }, couraca: { nome: 'Cavalaria couraçada', montado: true }, cavleve: { nome: 'Cavalaria ligeira', montado: true, ligeira: true }, dragao: { nome: 'Dragões', montado: true, ligeira: true },
  artleve: { nome: 'Artilharia leve', art: true }, artmedia: { nome: 'Artilharia média', art: true, atrela: true }, artpesada: { nome: 'Artilharia pesada', art: true, atrela: true }
};
export const NOMES = {
  pique: ['Pique', 'Parado, barra a cavalaria. Protege o atirador amigo na casa ao lado.'],
  quadro: ['Quadrado de piques', 'Com 600 homens ou mais: vantagem em campo aberto, não sofre pelo flanco e ignora a zona de controle.'],
  espada: ['Espada', 'Vantagem no corpo a corpo, menos contra pique ou atirador protegido que esteja firme.'],
  haste: ['Arma pesada', 'Vantagem contra quem não tem pique protegido. Anula a armadura do inimigo.'],
  lancaleve: ['Lança curta', 'Pequena vantagem no primeiro choque, menos contra piques.'],
  quebra: ['Quebra-piques', 'Luta por baixo dos piques: a formação inimiga não anula sua arma.'],
  impeto: ['Choque a pé', 'Vantagem no primeiro choque contra infantaria.'],
  lanca: ['Lança pesada', 'Grande vantagem na carga em campo aberto, menos contra piques parados e firmes.'],
  investida: ['Investida', 'Vantagem na carga em campo aberto, menos contra lança pesada ou piques firmes.'],
  pistola: ['Pistola', 'Vantagem no corpo a corpo, menos contra piques firmes.'],
  estacas: ['Estacas', 'Se não se moveu, conta como protegida da cavalaria.'],
  paves: ['Pavês', 'Se não se moveu, sofre um terço a menos de tiro pela frente.'],
  sapa: ['Sapa', 'Cava trincheira e ignora a vantagem da trincheira inimiga.']
};
// curto e longo em casas; fator = baixas por atirador a curta distância; fogo = arma de pólvora (a armadura quase não ajuda); forca = peso do canhão, em atiradores
export const ARMAS = {
  mosquete: { nome: 'Mosquete', curto: 2, longo: 4, fator: .054, fogo: true }, arcabuz: { nome: 'Arcabuz', curto: 2, longo: 0, fator: .052, fogo: true },
  carabina: { nome: 'Carabina', curto: 2, longo: 0, fator: .060, fogo: true }, pistola: { nome: 'Pistola', curto: 1, longo: 0, fator: .062, fogo: true },
  arco: { nome: 'Arco', curto: 2, longo: 4, fator: .042 }, arcolongo: { nome: 'Arco longo', curto: 2, longo: 4, fator: .046 }, besta: { nome: 'Besta', curto: 2, longo: 4, fator: .044 }, azagaia: { nome: 'Azagaia', curto: 1, longo: 0, fator: .050 },
  falconete: { nome: 'Falconete', curto: 6, longo: 0, fator: .050, fogo: true, forca: 240 }, colubrina: { nome: 'Colubrina', curto: 8, longo: 16, fator: .050, fogo: true, forca: 380 }, bombarda: { nome: 'Bombarda', curto: 10, longo: 20, fator: .050, fogo: true, forca: 460 }
};
const t = (classe, homens, pa, arm, q, custo, arma, ...pontos) => ({ classe, homens, pa, arm, q, custo, arma, pontos });
export const TROPAS = {
  levas: t('turba', 800, 8, 0, -1, 15, null),
  infleve: t('medio', 500, 8, 25, 0, 32, null, 'lancaleve', 'espada'),
  infpesada: t('pesado', 500, 8, 75, 0, 48, null, 'espada'),
  guarda: t('pesado', 500, 8, 80, 2, 96, null, 'haste'),
  alabardeiros: t('pesado', 500, 8, 50, 0, 56, null, 'haste'),
  piqueiros: t('pesado', 500, 8, 15, 0, 44, null, 'pique'),
  piqpesados: t('pesado', 800, 8, 60, 0, 122, null, 'pique', 'quadro'),
  rodeleiros: t('medio', 500, 10, 50, 0, 70, null, 'espada', 'impeto', 'quebra'),
  zweihanders: t('pesado', 400, 8, 40, 1, 70, null, 'haste', 'impeto', 'quebra'),
  arqueiros: t('leve', 300, 12, 5, 0, 32, 'arco'),
  arqlongos: t('medio', 500, 8, 20, 0, 58, 'arcolongo', 'estacas'),
  besteiros: t('medio', 500, 8, 30, 0, 56, 'besta', 'paves'),
  arcabuzeiros: t('medio', 500, 8, 20, 0, 50, 'arcabuz'),
  mosqueteiros: t('medio', 500, 8, 5, 0, 58, 'mosquete'),
  sapadores: t('medio', 300, 8, 10, 0, 26, null, 'sapa'),
  levascav: t('cav', 240, 16, 5, -1, 36, null),
  homensarmas: t('couraca', 240, 16, 85, 0, 86, null, 'lanca', 'espada'),
  gendarmes: t('couraca', 240, 16, 100, 1, 122, null, 'lanca', 'espada'),
  hussardos: t('cav', 240, 18, 40, 1, 90, null, 'investida', 'espada'),
  reiters: t('cav', 240, 16, 70, 0, 76, 'pistola', 'pistola'),
  cavleve: t('cavleve', 240, 20, 10, 0, 48, 'azagaia'),
  arqcav: t('cavleve', 240, 20, 10, 0, 60, 'arco'),
  arccav: t('dragao', 240, 16, 10, 0, 46, 'carabina'),
  falconete: t('artleve', 60, 8, 0, 0, 34, 'falconete'),
  colubrina: t('artmedia', 80, 8, 0, 0, 74, 'colubrina'),
  bombarda: t('artpesada', 100, 4, 0, 0, 72, 'bombarda')
};
export const QUALIDADE = { '-1': 'Recruta', 0: 'Comum', 1: 'Veterana', 2: 'Elite' }, COESAO = ['Firme', 'Abalada', 'Fragmentada', 'Em fuga'];
export const tem = (u, p) => TROPAS[u.tipo].pontos.includes(p), classe = u => CLASSES[TROPAS[u.tipo].classe], arma = u => ARMAS[TROPAS[u.tipo].arma];
export const montado = u => !!classe(u).montado, ligeira = u => !!classe(u).ligeira, art = u => !!classe(u).art;
export const ehPique = u => tem(u, 'pique'), atirador = u => !!arma(u) && !montado(u) && !art(u), quadro = u => tem(u, 'quadro') && u.homens >= 600 && u.coesao < 2;
export const deChoque = u => quadro(u) || ['impeto', 'lanca', 'investida'].some(p => tem(u, p));
