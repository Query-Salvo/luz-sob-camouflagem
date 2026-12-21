-- Relações entre facções. Simétricas (aliança, defensiva, comércio): a e b tanto faz. Direcionais: vassalagem (a é vassalo de b),
-- guerra (a declarou contra b), rival (a declarou b rival). "proposta" espera a resposta de quem não propôs; paz só existe como proposta.
CREATE TABLE relacao (
  id INTEGER PRIMARY KEY,
  a INTEGER NOT NULL REFERENCES faccao (id),
  b INTEGER NOT NULL REFERENCES faccao (id),
  tipo TEXT NOT NULL CHECK (tipo IN ('vassalagem', 'guerra', 'alianca', 'defensiva', 'rival', 'comercio', 'paz')),
  situacao TEXT NOT NULL DEFAULT 'ativa' CHECK (situacao IN ('proposta', 'ativa')),
  proposta_por INTEGER,
  desde INTEGER NOT NULL
);
CREATE INDEX relacao_a ON relacao (a);
CREATE INDEX relacao_b ON relacao (b);
-- Levas convocadas viram exército com leva = 1: custam a manutenção de milícia e saem do total de levas, não das reservas.
ALTER TABLE exercito ADD COLUMN leva INTEGER NOT NULL DEFAULT 0;
