// Oficina de modelos 3D: formas básicas que, juntas, viram um soldado, um cavalo ou um navio. Só contas, sem desenho.
// Eixos de um modelo: x para a frente, y para a direita, z para cima. Um soldado tem altura 1.
// Cada vértice: posição (3), normal (3), cor (4 bytes), animação (4) e tipo de animação (1).
// Material, no 4º byte da cor: 0 fosco, 1 metal, 2 cor da facção, 3 cor da facção clareada (nos dois últimos, 128 = sem mudar o brilho).
// Animação: 0 corpo (z = quanto sobe no passo); 1 perna ou braço (x, y = eixo em x e z; z = abertura; w = atraso); 2 roda (x, y = eixo);
//           3 pano ao vento (x = 0 no mastro a 1 na ponta; z = força); 4 remo (x, y, w = ponto de apoio; z = lado).
export const PASSO = 48;                       // bytes por vértice
const soma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vezes = (a, k) => [a[0] * k, a[1] * k, a[2] * k], esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uni = a => { const c = Math.hypot(...a) || 1; return [a[0] / c, a[1] / c, a[2] / c]; };
export { soma, sub, vezes, uni, cruz };

export function criarMalha() {
  const f = []; let M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], cor = 0, an = [0, 0, 0, 0, 0];
  const leva = p => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2] + M[3], M[4] * p[0] + M[5] * p[1] + M[6] * p[2] + M[7], M[8] * p[0] + M[9] * p[1] + M[10] * p[2] + M[11]], gira = n => [M[0] * n[0] + M[1] * n[1] + M[2] * n[2], M[4] * n[0] + M[5] * n[1] + M[6] * n[2], M[8] * n[0] + M[9] * n[1] + M[10] * n[2]];
  const v = (p, n, u) => { const a = leva(p), b = uni(gira(n)); f.push([a[0], a[1], a[2], b[0], b[1], b[2], cor, u ?? an[0], an[1], an[2], an[3], an[4]]); };
  const tri = (a, b, c, n, ua, ub, uc) => { v(a, n, ua); v(b, n, ub); v(c, n, uc); };
  const m = {
    get n() { return f.length; },
    cor(h, mat = 0, k = 1) { const n = parseInt(h.slice(1), 16), c = s => Math.min(255, Math.round((n >> s & 255) * k)); cor = (c(16) | c(8) << 8 | c(0) << 16 | mat << 24) >>> 0; return m; },
    time(k = 1, claro = 0) { const c = Math.min(255, Math.round(128 * k)); cor = (c | c << 8 | c << 16 | (claro ? 3 : 2) << 24) >>> 0; return m; },
    anima(tipo = 0, x = 0, y = 0, z = 0, w = 0) { const p = leva(tipo === 4 ? [x, y, w] : [x, 0, y]); an = tipo === 1 || tipo === 2 ? [p[0], p[2], z, w, tipo] : tipo === 4 ? [p[0], p[1], z, p[2], 4] : [x, y, z, w, tipo]; return m; },
    // desenha fn num lugar, giro (em volta de x, y e z) e tamanho próprios
    em([x, y, z], [a, b, c] = [0, 0, 0], k, fn) {
      const A = M, [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)], [kx, ky, kz] = Array.isArray(k) ? k : [k, k, k];
      const R = [cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa, sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa, -sb, cb * sa, cb * ca], B = [R[0] * kx, R[1] * ky, R[2] * kz, x, R[3] * kx, R[4] * ky, R[5] * kz, y, R[6] * kx, R[7] * ky, R[8] * kz, z];
      M = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) M.push(A[i * 4] * B[j] + A[i * 4 + 1] * B[4 + j] + A[i * 4 + 2] * B[8 + j] + (j === 3 ? A[i * 4 + 3] : 0)); fn(m); M = A; return m;
    },
    // tubo que passa pelos pontos [x, y, z, raio de lado, raio na outra direção]
    tubo(P, L = 8, tampa = true) {
      const n = P.length, d = uni(sub(P[n - 1], P[0])), ref = Math.abs(d[1]) > .8 ? [1, 0, 0] : [0, 1, 0], an = [];
      for (let i = 0; i < n; i++) {
        const t = uni(sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])), s = uni(sub(ref, vezes(t, esc(t, ref)))), u = cruz(t, s), ra = P[i][3], rb = P[i][4] ?? ra, a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], inc = ((a[3] + (a[4] ?? a[3])) - (b[3] + (b[4] ?? b[3]))) / 2 / (Math.hypot(...sub(b.slice(0, 3), a.slice(0, 3))) || 1);
        an.push(Array.from({ length: L }, (_, k) => { const g = (k + .5) / L * 2 * Math.PI, c = Math.cos(g), z = Math.sin(g), nn = uni(soma(vezes(s, c * rb), vezes(u, z * ra))); return [soma(P[i], soma(vezes(s, c * ra), vezes(u, z * rb))), uni(soma(nn, vezes(t, inc)))]; }));
        if (tampa && (i === 0 || i === n - 1) && ra > .002) { const N = vezes(t, i ? 1 : -1); for (let k = 0; k < L; k++) tri(P[i], an[i][k][0], an[i][(k + 1) % L][0], N); }
      }
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < L; k++) { const q = (k + 1) % L, [A, B, C, D] = [an[i][k], an[i][q], an[i + 1][q], an[i + 1][k]]; for (const w of [A, B, C, A, C, D]) v(...w); }
      return m;
    },
    vara(a, b, r = .012, r2 = r, L = 5) { return m.tubo([[...a, r], [...b, r2]], L); },
    bola([x, y, z], r, L = 8, K = 6, de = 0, ate = 1) {           // elipsoide; de..ate corta em fatias, de baixo (0) para cima (1)
      const [a, b, c] = Array.isArray(r) ? r : [r, r, r], P = (i, k) => { const t = (de + (ate - de) * i / K) * Math.PI, g = k / L * 2 * Math.PI, n = [Math.sin(t) * Math.cos(g), Math.sin(t) * Math.sin(g), -Math.cos(t)]; return [[x + n[0] * a, y + n[1] * b, z + n[2] * c], uni([n[0] / a, n[1] / b, n[2] / c])]; };
      for (let i = 0; i < K; i++) for (let k = 0; k < L; k++) { const A = P(i, k), B = P(i, k + 1), C = P(i + 1, k + 1), D = P(i + 1, k); for (const w of [A, B, C, A, C, D]) v(...w); } return m;
    },
    caixa([x, y, z], [sx, sy, sz], tx = 1, ty = tx) {             // z = base; tx, ty = quanto o topo afina
      const a = [[-1, -1], [1, -1], [1, 1], [-1, 1]], p = a.map(([i, j]) => [x + i * sx / 2, y + j * sy / 2, z]), q = a.map(([i, j]) => [x + i * sx / 2 * tx, y + j * sy / 2 * ty, z + sz]), F = (A, B, C, D) => { const n = uni(cruz(sub(B, A), sub(C, A))); tri(A, B, C, n); tri(A, C, D, n); };
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; F(p[i], p[j], q[j], q[i]); } F(q[0], q[1], q[2], q[3]); F(p[3], p[2], p[1], p[0]); return m;
    },
    // chapa recortada: contorno em (a, b) levado para o espaço por O + a·U + b·V, com espessura e. fio = afina as bordas como lâmina
    chapa(P, O, U, V, e = .012, fio = 0) {
      const N = uni(cruz(U, V)), c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]), L = (p, h) => soma(soma(O, soma(vezes(U, p[0]), vezes(V, p[1]))), vezes(N, h)), g = fio ? 0 : e / 2;
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; for (const s of [1, -1]) { const A = L(c, s * e / 2), B = L(a, s * g), C = L(b, s * g); tri(A, B, C, vezes(uni(cruz(sub(B, A), sub(C, A))), Math.sign(esc(cruz(sub(B, A), sub(C, A)), N)) * s)); } if (!fio) { const A = L(a, g), B = L(b, g), C = L(b, -g), D = L(a, -g), n = uni(cruz(sub(B, A), sub(C, A))); tri(A, B, C, n); tri(A, C, D, n); } }
      return m;
    },
    // superfície dada por uma função (u, v) -> ponto; serve para velas, capas e bandeiras. vento = força do balanço (0 = parada)
    pano(P, nu = 4, nv = 4, vento = 0) {
      const e = .01, N = (u, w) => uni(cruz(sub(P(u + e, w), P(u - e, w)), sub(P(u, w + e), P(u, w - e)))), g = an; if (vento) an = [0, 0, vento, 0, 3];
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const Q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a / nu, b / nv]); for (const k of [0, 1, 2, 0, 2, 3]) v(P(...Q[k]), N(...Q[k]), vento ? Q[k][0] : undefined); } an = g; return m;
    },
    roda([x, y, z], r, larg = .05, raios = 8) {                   // roda de carroça, com o eixo em y
      m.anima(2, x, z); const L = 14; for (let i = 0; i < L; i++) { const a = i / L * 2 * Math.PI, b = (i + 1) / L * 2 * Math.PI, P = (g, q, w) => [x + Math.cos(g) * q, y + w, z + Math.sin(g) * q], R = r * .84, h = larg / 2, n = [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)]; for (const [p, q, s, t, N] of [[P(a, r, -h), P(b, r, -h), P(b, r, h), P(a, r, h), n], [P(a, R, -h), P(b, R, -h), P(b, R, h), P(a, R, h), vezes(n, -1)], [P(a, r, h), P(b, r, h), P(b, R, h), P(a, R, h), [0, 1, 0]], [P(a, r, -h), P(b, r, -h), P(b, R, -h), P(a, R, -h), [0, -1, 0]]]) { tri(p, q, s, N); tri(p, s, t, N); } }
      for (let i = 0; i < raios; i++) { const g = (i + .5) / raios * 2 * Math.PI; m.vara([x, y, z], [x + Math.cos(g) * r * .88, y, z + Math.sin(g) * r * .88], larg * .28, larg * .22, 4); } m.tubo([[x, y - larg, z, r * .17], [x, y + larg, z, r * .17]], 7); return m.anima();
    },
    // pronto para a placa de vídeo
    fim() { const b = new ArrayBuffer(f.length * PASSO), F = new Float32Array(b), U = new Uint32Array(b); f.forEach((q, i) => { for (let k = 0; k < 12; k++) if (k === 6) U[i * 12 + 6] = q[6]; else F[i * 12 + k] = q[k]; }); return { dados: b, n: f.length }; }
  };
  return m;
}
