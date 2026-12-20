-- SQL simples de propósito: com "id" informado pelo motor, roda quase igual no PostgreSQL/Supabase.
-- ---------- REGRAS (mudam pouco; vêm de dados/*.py do projeto do mapa)
CREATE TABLE bem (nome TEXT PRIMARY KEY, tipo TEXT NOT NULL, preco REAL NOT NULL, volume REAL, grupo TEXT, cor TEXT);
CREATE TABLE construcao_tipo (id INTEGER PRIMARY KEY, nome TEXT UNIQUE NOT NULL, produto TEXT NOT NULL REFERENCES bem(nome), setor TEXT, rank_min TEXT NOT NULL, costeira INTEGER NOT NULL, cultura TEXT);
CREATE TABLE receita (id INTEGER PRIMARY KEY, construcao_tipo_id INTEGER NOT NULL REFERENCES construcao_tipo(id), nome TEXT NOT NULL, produto TEXT NOT NULL REFERENCES bem(nome), estagio INTEGER NOT NULL);
CREATE TABLE receita_insumo (receita_id INTEGER NOT NULL REFERENCES receita(id), ordem INTEGER NOT NULL, bem TEXT NOT NULL REFERENCES bem(nome), quantidade REAL NOT NULL, PRIMARY KEY (receita_id, ordem));
CREATE TABLE nivel_construcao (nivel INTEGER PRIMARY KEY, nome TEXT, producao REAL, fator_insumo REAL, manutencao REAL, custo REAL);
CREATE TABLE nivel_exploracao (nivel INTEGER PRIMARY KEY, nome TEXT, coeficiente REAL, custo REAL, turnos INTEGER);
CREATE TABLE nivel_prosperidade (nivel INTEGER PRIMARY KEY, nome TEXT, impostos REAL, crescimento REAL);
CREATE TABLE rank_cidade (nome TEXT PRIMARY KEY, vagas INTEGER, nivel_max INTEGER, ordem INTEGER);
CREATE TABLE construcao_fixa (nome TEXT PRIMARY KEY, categoria TEXT, custo REAL, manutencao REAL, efeito TEXT);
CREATE TABLE regra (chave TEXT PRIMARY KEY, valor REAL NOT NULL, nota TEXT);
-- ---------- GEOGRAFIA (não muda durante a partida)
CREATE TABLE provincia_base (id INTEGER PRIMARY KEY, nome TEXT NOT NULL, regiao TEXT, cultura TEXT, bioma TEXT, area INTEGER, costeira INTEGER, rio INTEGER, x REAL, y REAL, raio REAL, estrada TEXT);
CREATE TABLE vizinho (a INTEGER NOT NULL REFERENCES provincia_base(id), b INTEGER NOT NULL REFERENCES provincia_base(id), rio INTEGER NOT NULL, PRIMARY KEY (a, b));
-- ---------- ESTADO (muda todo turno). Toda tabela de estado tem uma coluna id.
CREATE TABLE partida (id INTEGER PRIMARY KEY CHECK (id = 1), turno INTEGER NOT NULL, revisao INTEGER NOT NULL);
CREATE TABLE faccao (id INTEGER PRIMARY KEY, nome TEXT UNIQUE NOT NULL, cor TEXT NOT NULL, capital_id INTEGER REFERENCES provincia_base(id), rank TEXT, governo TEXT, governante TEXT,
  apt_mil INTEGER, apt_dip INTEGER, apt_adm INTEGER, logica INTEGER, retorica INTEGER, escolastica INTEGER, elan INTEGER, magonia INTEGER, imperio INTEGER, corporal INTEGER,
  tesouro REAL NOT NULL, reputacao REAL NOT NULL, desconto_estabilidade REAL NOT NULL);
CREATE TABLE entidade (id INTEGER PRIMARY KEY, nome TEXT NOT NULL, tipo TEXT NOT NULL CHECK (tipo IN ('núcleo','vassalo','livre')), faccao_id INTEGER REFERENCES faccao(id), nivel_vassalagem REAL NOT NULL);
CREATE TABLE primitivo (id INTEGER PRIMARY KEY, faccao_id INTEGER NOT NULL REFERENCES faccao(id), chave TEXT NOT NULL, valor REAL NOT NULL, UNIQUE (faccao_id, chave));
CREATE TABLE modificador (id INTEGER PRIMARY KEY, faccao_id INTEGER NOT NULL REFERENCES faccao(id), alvo TEXT NOT NULL, valor REAL NOT NULL, fonte TEXT NOT NULL, turnos_restantes INTEGER);
CREATE TABLE tropa (id INTEGER PRIMARY KEY, faccao_id INTEGER NOT NULL REFERENCES faccao(id), ramo TEXT NOT NULL, tipo TEXT NOT NULL, manutencao REAL NOT NULL, recrutamento REAL NOT NULL);
CREATE TABLE provincia (id INTEGER PRIMARY KEY REFERENCES provincia_base(id), entidade_id INTEGER NOT NULL REFERENCES entidade(id), populacao INTEGER NOT NULL, bem TEXT NOT NULL REFERENCES bem(nome), exploracao INTEGER NOT NULL CHECK (exploracao BETWEEN 1 AND 6), prosperidade INTEGER NOT NULL CHECK (prosperidade BETWEEN 1 AND 10));
CREATE INDEX provincia_entidade ON provincia(entidade_id);
CREATE TABLE cidade (id INTEGER PRIMARY KEY REFERENCES provincia_base(id), nome TEXT NOT NULL, rank TEXT NOT NULL REFERENCES rank_cidade(nome), populacao INTEGER NOT NULL, fixas TEXT NOT NULL);
CREATE TABLE construcao (id INTEGER PRIMARY KEY, cidade_id INTEGER NOT NULL REFERENCES cidade(id), receita_id INTEGER NOT NULL REFERENCES receita(id), nivel INTEGER NOT NULL REFERENCES nivel_construcao(nivel));
CREATE INDEX construcao_cidade ON construcao(cidade_id);
CREATE TABLE obra (id INTEGER PRIMARY KEY, faccao_id INTEGER NOT NULL REFERENCES faccao(id), tipo TEXT NOT NULL, provincia_id INTEGER NOT NULL REFERENCES provincia_base(id), dados TEXT NOT NULL, turnos_restantes INTEGER NOT NULL);
CREATE TABLE exercito (id INTEGER PRIMARY KEY, faccao_id INTEGER NOT NULL REFERENCES faccao(id), nome TEXT NOT NULL, tipo TEXT NOT NULL, efetivo INTEGER NOT NULL CHECK (efetivo > 0), provincia_id INTEGER NOT NULL REFERENCES provincia_base(id), rota TEXT NOT NULL DEFAULT '[]');
CREATE TABLE ordem (id INTEGER PRIMARY KEY, faccao_id INTEGER NOT NULL REFERENCES faccao(id), turno INTEGER NOT NULL, tipo TEXT NOT NULL, dados TEXT NOT NULL, descricao TEXT NOT NULL, custo REAL NOT NULL, situacao TEXT NOT NULL CHECK (situacao IN ('pendente','feita','recusada')), resposta TEXT);
CREATE INDEX ordem_situacao ON ordem(situacao);
-- ---------- MEMÓRIA
CREATE TABLE evento (id INTEGER PRIMARY KEY, turno INTEGER NOT NULL, faccao_id INTEGER, tipo TEXT NOT NULL, texto TEXT NOT NULL, dados TEXT);
CREATE TABLE historico (turno INTEGER NOT NULL, faccao_id INTEGER NOT NULL, populacao INTEGER, tesouro REAL, rendimentos REAL, gastos REAL, lucro REAL, PRIMARY KEY (turno, faccao_id));
CREATE TABLE foto_turno (turno INTEGER PRIMARY KEY, estado TEXT NOT NULL);
