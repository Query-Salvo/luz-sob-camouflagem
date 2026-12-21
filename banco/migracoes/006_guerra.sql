-- Guerra no mapa. ocupante: facção que controla a província tomada em cerco (NULL = o dono).
-- cerco: progresso do cerco em curso, em "turnos-base"; volta a 0 quando o cerco acaba ou é levantado.
ALTER TABLE provincia ADD COLUMN ocupante INTEGER;
ALTER TABLE provincia ADD COLUMN cerco REAL NOT NULL DEFAULT 0;
-- Termos da paz proposta (JSON): { tipo: 'branca' | 'exigir' | 'ceder', provincias: [ids] }
ALTER TABLE relacao ADD COLUMN termos TEXT;
