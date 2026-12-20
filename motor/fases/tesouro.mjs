export default function tesouro(c) {
  c.resumo = c.economia();
  for (const f of Object.values(c.T.faccao)) {
    const antes = f.tesouro; f.tesouro += c.resumo[f.id].lucro;
    if (f.tesouro < 0 && antes >= 0) c.evento('alerta', f.id, `${f.nome}: o tesouro ficou negativo`, { provincia: f.capital_id });
  }
}
