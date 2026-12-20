// Peças básicas com que as cidades são montadas. Todas cabem numa caixa: x e y de -0,5 a 0,5 e z de 0 a 1; cada uso estica a peça para o tamanho certo.
// Cada vértice: posição, normal e material: 0 parede, 1 telhado, 2 madeira escura, 3 tecido ao vento, 4 ameias (faixa recortada), 5 parede redonda, 6 ameias redondas.
const menos = (a, b) => a.map((x, i) => x - b[i]), cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uni = a => { const c = Math.hypot(...a) || 1; return a.map(x => x / c); };

export function criarPecas() {
  const v = [], faixa = {}; let m = 0;
  const face = (...p) => {                       // polígono convexo; a normal aponta para fora da peça
    let n = uni(cruz(menos(p[1], p[0]), menos(p[2], p[0]))); const c = p.reduce((s, q) => s.map((x, i) => x + q[i] / p.length), [0, 0, 0]); if (n[0] * c[0] + n[1] * c[1] + n[2] * (c[2] - .25) < 0) n = n.map(x => -x);
    for (let i = 1; i < p.length - 1; i++) for (const q of [p[0], p[i], p[i + 1]]) v.push(...q, ...n, m);
  };
  const lados = (z0, z1, hx = .5, hy = hx, tx = hx, ty = hy) => { const a = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]], b = [[-tx, -ty], [tx, -ty], [tx, ty], [-tx, ty]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face([...a[i], z0], [...a[j], z0], [...b[j], z1], [...b[i], z1]); } };
  const tampa = (z, hx = .5, hy = hx) => face([-hx, -hy, z], [hx, -hy, z], [hx, hy, z], [-hx, hy, z]);
  const roda = (perfil, L, g = 0) => {           // sólido de revolução: perfil = [[raio, altura], ...]
    for (let k = 0; k < perfil.length - 1; k++) {
      const [r0, z0] = perfil[k], [r1, z1] = perfil[k + 1], nz = r0 - r1, nr = z1 - z0, c = Math.hypot(nz, nr) || 1;
      for (let i = 0; i < L; i++) { const a = (i + g) / L * 2 * Math.PI, b = (i + 1 + g) / L * 2 * Math.PI, P = (r, z, t) => [r * Math.cos(t), r * Math.sin(t), z, Math.cos(t) * nr / c, Math.sin(t) * nr / c, nz / c, m]; const A = P(r0, z0, a), B = P(r0, z0, b), C = P(r1, z1, b), D = P(r1, z1, a); if (r0) v.push(...A, ...B, ...C); if (r1) v.push(...A, ...C, ...D); }
    }
  };
  const peca = (nome, f) => { const a = v.length / 7; f(); faixa[nome] = [a, v.length / 7 - a]; };

  peca('caixa', () => { m = 0; lados(0, 1); m = 1; tampa(1); });
  peca('casa', () => {                           // telhado de duas águas com beiral
    const h = .54, ox = .55, oy = .62, e = h - (oy - .5) * (1 - h) / .5; m = 0; lados(0, h); face([-.5, -.5, h], [-.5, .5, h], [-.5, 0, 1]); face([.5, -.5, h], [.5, .5, h], [.5, 0, 1]);
    m = 1; for (const s of [-1, 1]) face([-ox, s * oy, e], [ox, s * oy, e], [ox, 0, 1], [-ox, 0, 1]);
  });
  peca('quatro', () => { const h = .56, o = .58, e = h - .06; m = 0; lados(0, h); m = 1; const a = [-.22, 0, 1], b = [.22, 0, 1]; for (const s of [-1, 1]) face([-o, s * o, e], [o, s * o, e], b, a); face([-o, -o, e], [-o, o, e], a); face([o, -o, e], [o, o, e], b); });      // quatro águas
  peca('piramide', () => { m = 1; for (const [a, b] of [[[-.5, -.5], [.5, -.5]], [[.5, -.5], [.5, .5]], [[.5, .5], [-.5, .5]], [[-.5, .5], [-.5, -.5]]]) face([...a, 0], [...b, 0], [0, 0, 1]); });
  peca('tronco', () => { m = 0; lados(0, 1, .5, .5, .36, .36); m = 1; tampa(1, .36); });                                                                        // degrau inclinado
  peca('cilindro', () => { m = 5; roda([[.5, 0], [.48, 1]], 10); m = 1; roda([[.48, 1], [0, 1.001]], 10); });
  peca('cone', () => { m = 1; roda([[.5, 0], [0, 1]], 10); });
  peca('domo', () => { m = 1; roda([[.5, 0], [.46, .38], [.35, .71], [.18, .93], [0, 1]], 10); });
  peca('bulbo', () => { m = 1; roda([[.34, 0], [.5, .22], [.42, .45], [.16, .72], [.05, .86], [0, 1]], 8); });
  const recorte = (z0, z1) => { m = 4; lados(z0, z1); };
  peca('torre', () => { m = 0; lados(0, .86); m = 1; tampa(.84, .49); recorte(.86, 1); });
  peca('torreao', () => { m = 5; roda([[.5, 0], [.46, .10], [.44, .78], [.5, .86]], 12); m = 1; roda([[.49, .84], [0, .841]], 12); m = 6; roda([[.5, .86], [.5, 1]], 12); });                     // redondo, com ameias
  peca('muro', () => { m = 0; lados(0, .80); m = 1; tampa(.80); m = 4; face([-.5, -.5, .8], [.5, -.5, .8], [.5, -.5, 1], [-.5, -.5, 1]); face([-.5, .5, .8], [.5, .5, .8], [.5, .5, 1], [-.5, .5, 1]); });
  peca('curvo', () => {                          // telhado oriental: côncavo, com as pontas levantadas
    m = 1; const N = 4, per = []; for (let s = 0; s < 4; s++) for (let i = 0; i < N; i++) { const t = i / N * 2 - 1; per.push([[t, -1], [1, t], [-t, 1], [-1, -t]][s]); }
    const P = (k, q) => { const [a, b] = per[k % per.length], c = Math.min(Math.abs(a), Math.abs(b)); return [a * q / 2, b * q / 2 * (q < .3 ? .3 : 1), (1 - q) ** 1.5 * 1 + (c ** 5) * .30 * q ** 3]; }, R = [1, .68, .38, .12];
    for (let r = 0; r < 3; r++) for (let k = 0; k < per.length; k++) { const A = P(k, R[r]), B = P(k + 1, R[r]), C = P(k + 1, R[r + 1]), D = P(k, R[r + 1]); face(A, B, C); face(A, C, D); }
  });
  peca('bandeira', () => { m = 3; const N = 5; for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N; v.push(...[[a, 0, 0], [b, 0, 0], [b, 0, 1], [a, 0, 0], [b, 0, 1], [a, 0, 1]].flatMap(p => [...p, 0, 1, 0, 3])); } });
  peca('barco', () => {                          // casco, mastro e vela
    m = 2; const C = [[-.5, -.30], [.18, -.36], [.5, 0], [.18, .36], [-.5, .30]]; for (let i = 0; i < 5; i++) { const a = C[i], b = C[(i + 1) % 5]; face([a[0] * .84, a[1] * .55, 0], [b[0] * .84, b[1] * .55, 0], [...b, .26], [...a, .26]); } m = 0; face(...C.map(p => [p[0] * .94, p[1] * .84, .21]));
    m = 2; for (const s of [0, 1]) face([-.02, s ? -.03 : 0, .2], [.02, s ? .03 : 0, .2], [.02, s ? .03 : 0, 1], [-.02, s ? -.03 : 0, 1]); m = 1; face([.03, -.42, .42], [.03, .42, .42], [.13, .38, .68], [.13, -.38, .68]); face([.13, -.38, .68], [.13, .38, .68], [.02, .34, .95], [.02, -.34, .95]);
  });
  return { v: new Float32Array(v), faixa, nomes: Object.keys(faixa) };
}

// Chão: disco (praça, terreiro) e retângulo (plantação), com pontos no meio para acompanhar o terreno
export function criarPisos() {
  const v = [], faixa = {}, nova = (n, f) => { const a = v.length / 3; f(); faixa[n] = [a, v.length / 3 - a]; };
  nova('disco', () => { const L = 20, R = [0, .35, .7, 1]; for (let r = 0; r < 3; r++) for (let i = 0; i < L; i++) { const P = (q, k) => [R[q] * Math.cos(k / L * 2 * Math.PI), R[q] * Math.sin(k / L * 2 * Math.PI), 0], A = P(r, i), B = P(r, i + 1), C = P(r + 1, i + 1), D = P(r + 1, i); v.push(...A, ...C, ...D); if (r) v.push(...A, ...B, ...C); } });
  nova('campo', () => { const N = 3; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const P = (i, j) => [i / N - .5, j / N - .5, 1]; v.push(...P(x, y), ...P(x + 1, y), ...P(x + 1, y + 1), ...P(x, y), ...P(x + 1, y + 1), ...P(x, y + 1)); } });
  return { v: new Float32Array(v), faixa };
}
