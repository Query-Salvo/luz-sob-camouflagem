// Operário: faz em segundo plano o que travaria a tela. Calcula as fronteiras e busca as camadas em tamanho cheio.
// no site (?local) as camadas vêm comprimidas, como .bin.gz
const LOCAL = location.search.includes('local'), baixar = async u => { if (!LOCAL) return fetch(u); const r = await fetch(u + '.gz'); if (!r.ok) return r; const b = new Uint8Array(await r.arrayBuffer()); return b[0] === 0x1f && b[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))) : new Response(b); };
let ids, L, A; const pronto = baixar('../mapa/leve_ids.bin').then(r => r.arrayBuffer()).then(b => { ids = new Uint16Array(b); });
onmessage = async ({ data: d }) => {
  if (d.tipo === 'fronteiras') {                 // distância de cada ponto até terra de outro dono, em dezesseis avos de px do mapa
    await pronto; L = d.l; A = d.a; const n = L * A, O = new Int32Array(n), D = new Uint16Array(n).fill(2560), tab = d.tab;
    for (let i = 0; i < n; i++) O[i] = tab[ids[i]];
    for (let y = 1; y < A - 1; y++) for (let i = y * L + 1, f = i + L - 2; i < f; i++) { const o = O[i]; if (o < 0) continue; const a = O[i - 1], b = O[i + 1], c = O[i - L], e = O[i + L]; if (a >= 0 && a !== o || b >= 0 && b !== o || c >= 0 && c !== o || e >= 0 && e !== o) D[i] = 80; }
    for (let y = 1; y < A - 1; y++) for (let i = y * L + 1, f = i + L - 2; i < f; i++) { let v = D[i], q = D[i - 1] + 160; if (q < v) v = q; q = D[i - L] + 160; if (q < v) v = q; q = D[i - L - 1] + 226; if (q < v) v = q; q = D[i - L + 1] + 226; if (q < v) v = q; D[i] = v; }
    for (let y = A - 2; y > 0; y--) for (let i = y * L + L - 2, f = y * L; i > f; i--) { let v = D[i], q = D[i + 1] + 160; if (q < v) v = q; q = D[i + L] + 160; if (q < v) v = q; q = D[i + L + 1] + 226; if (q < v) v = q; q = D[i + L - 1] + 226; if (q < v) v = q; D[i] = v; }
    const r = new Uint8Array(n); for (let i = 0; i < n; i++) { const v = D[i] / 10; r[i] = v > 255 ? 255 : v; } postMessage({ tipo: 'fronteiras', n: d.n, dono: r }, [r.buffer]);
  }
  if (d.tipo === 'camadas') for (const [nome, arquivo] of d.lista) {
    try { const r = await baixar('../mapa/' + arquivo); if (!r.ok) throw new Error(r.status); const b = await r.arrayBuffer(); postMessage({ tipo: 'camada', nome, b }, [b]); } catch (e) { postMessage({ tipo: 'camada', nome, erro: String(e) }); }
  }
};
