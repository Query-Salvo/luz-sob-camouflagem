-- Reputação dinâmica: a da ficha vira a base, para onde a reputação volta aos poucos
ALTER TABLE faccao ADD COLUMN reputacao_base REAL;
UPDATE faccao SET reputacao_base = reputacao;
