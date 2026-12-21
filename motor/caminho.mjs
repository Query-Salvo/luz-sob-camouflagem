// Menor caminho por terra entre duas províncias (Dijkstra). Estrada barateia, rio encarece.
export function custoEntrar(base, para, rio) {
  const R = base.regra, e = base.prov[para].estrada;
  return ({ 'Estrada principal': R.CUSTO_PRINCIPAL, 'Estrada secundária': R.CUSTO_SECUNDARIA, Caminho: R.CUSTO_CAMINHO }[e] ?? R.CUSTO_SEM_ESTRADA) + (rio && e !== 'Estrada principal' ? R.CUSTO_RIO : 0);
}
export function caminho(base, de, para) {
  const d = { [de]: 0 }, ant = {}, feito = new Set(), fila = [[0, de]];
  while (fila.length) {
    let k = 0; for (let i = 1; i < fila.length; i++) if (fila[i][0] < fila[k][0]) k = i;
    const [c, n] = fila.splice(k, 1)[0]; if (feito.has(n)) continue; feito.add(n);
    if (n === para) { const r = []; for (let x = para; x !== de; x = ant[x]) r.unshift(x); return { rota: r, custo: c }; }
    for (const [v, rio] of base.viz[n] ?? []) { const nc = c + custoEntrar(base, v, rio); if (nc < (d[v] ?? Infinity)) { d[v] = nc; ant[v] = n; fila.push([nc, v]); } }
  }
  return null;
}
// Quantos turnos uma marcha leva, com as mesmas regras da fase de movimento (sempre anda pelo menos uma província)
export function turnosDaRota(base, de, rota, pontos) {
  let t = 0, i = 0, aqui = de;
  while (i < rota.length) {
    t++; let p = pontos, n = 0;
    while (i < rota.length) { const c = custoEntrar(base, rota[i], base.viz[aqui].find(v => v[0] === rota[i])[1]); if (c > p && n) break; p -= c; aqui = rota[i++]; n++; if (p <= 0) break; }
  }
  return t;
}
