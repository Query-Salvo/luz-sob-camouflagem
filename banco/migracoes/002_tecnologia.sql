-- REGRAS
CREATE TABLE tecnologia (id TEXT PRIMARY KEY, nome TEXT NOT NULL, rotulo TEXT, ramo TEXT NOT NULL, requer TEXT, profundidade INTEGER NOT NULL);
CREATE TABLE tecnologia_efeito (tecnologia_id TEXT NOT NULL REFERENCES tecnologia(id), ordem INTEGER NOT NULL, texto TEXT NOT NULL, tipo TEXT NOT NULL CHECK (tipo IN ('bonus','libera','pendente')), alvo TEXT, valor REAL, PRIMARY KEY (tecnologia_id, ordem));
-- ESTADO. origem 'ficha' = a facção já começa com ela e o bônus já está nos primitivos
CREATE TABLE pesquisa (id INTEGER PRIMARY KEY, faccao_id INTEGER NOT NULL REFERENCES faccao(id), tecnologia_id TEXT NOT NULL REFERENCES tecnologia(id), situacao TEXT NOT NULL CHECK (situacao IN ('em curso','concluída')), turnos_restantes INTEGER NOT NULL, origem TEXT NOT NULL CHECK (origem IN ('ficha','jogo')), UNIQUE (faccao_id, tecnologia_id));
