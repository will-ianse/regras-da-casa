"""Desenha as bordas de token prontas da Oficina (arte própria): relevo iluminado em volta de um anel.
   uso: python3 ferramentas/desenhar-bordas.py modulos/regras-casa-oficina/imagens/bordas"""
import sys, os, numpy as np, cv2
SAIDA = sys.argv[1]; N = 2048; C = N / 2; F = np.float32
yy, xx = np.mgrid[0:N, 0:N].astype(F); X = (xx + .5 - C) / C; Y = (yy + .5 - C) / C; R = np.hypot(X, Y); A = np.arctan2(Y, X)
RI, RE = .822, .985; T = (R - RI) / (RE - RI)
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], F)
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def ruido(esc, semente, oit=4):  # nuvens macias
    r = np.random.default_rng(semente); o = np.zeros((N, N), F); a = 1; s = 0
    for k in range(oit):
        n = max(2, int(esc * 2 ** k)); o += a * cv2.resize(r.random((n + 3, n + 3)).astype(F), (N, N), interpolation=cv2.INTER_CUBIC); s += a; a *= .5
    return o / s
def polar(n, fase=0): # repetição em volta: índice e posição de -1 a 1 dentro da casa
    u = (A / (2 * np.pi) * n + fase) % n; i = np.floor(u); return i.astype(int), (u - i) * 2 - 1
def arco(n): return np.pi * (RI + RE) / 2 / n  # meia largura de cada casa, na escala do raio
def trilho(t0, t1): m = (T - (t0 + t1) / 2) / ((t1 - t0) / 2); return np.sqrt(np.clip(1 - m * m, 0, 1))  # cordão redondo
def bola(cx, cy, r): d = 1 - ((X - cx) ** 2 + (Y - cy) ** 2) / r ** 2; return np.sqrt(np.clip(d, 0, 1))
def bolas(n, t, r, fase=0):
    o = np.zeros((N, N), F); q = RI + (RE - RI) * t
    for k in range(n): a = (k + fase) / n * 2 * np.pi; o = np.maximum(o, bola(q * np.cos(a), q * np.sin(a), r))
    return o
def luz(h, forca=1.0, brilho=.5, dureza=24):  # h em fração do raio
    h = cv2.GaussianBlur(h.astype(F), (0, 0), 1.6) * C * forca; gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8; n = 1 / np.sqrt(gx * gx + gy * gy + 1); lx, ly, lz = -.52, -.62, .59
    d = np.clip((-gx * lx - gy * ly + lz) * n, 0, 1); hx, hy, hz = lx, ly, lz + 1; q = np.sqrt(hx * hx + hy * hy + hz * hz); e = np.clip((-gx * hx - gy * hy + hz) * n / q, 0, 1) ** dureza; return .28 + 1.05 * d, e * brilho
def grava(nome, cor, h, alfa=None, brilho=.5, dureza=24, forca=1.0, claro=(1, .97, .9), emite=None):
    d, e = luz(h, forca, brilho, dureza); im = cor * d[..., None] + e[..., None] * np.array(claro, F)
    if alfa is None: alfa = sm(-.012, .012, T) * (1 - sm(.988, 1.012, T))
    beira = np.clip(cv2.GaussianBlur(alfa.astype(F), (0, 0), 7) * 2 - 1, 0, 1); im *= (.25 + .75 * sm(0, .55, beira))[..., None]  # contorno escuro
    if emite is not None: im = im + emite
    fora = np.clip(cv2.GaussianBlur(alfa.astype(F), (0, 0), 9) * .55, 0, 1) * (1 - alfa) * (R < 1)  # sombra em cima da arte
    a = alfa + fora; im = im * (alfa / np.maximum(a, 1e-4))[..., None]
    o = np.dstack([np.clip(im, 0, 1)[..., ::-1], np.clip(a, 0, 1)]) ; pm = o.copy(); pm[..., :3] *= pm[..., 3:]; pm = cv2.resize(pm, (1024, 1024), interpolation=cv2.INTER_AREA); al = np.maximum(pm[..., 3:], 1e-4); pm[..., :3] = pm[..., :3] / al
    cv2.imwrite(os.path.join(SAIDA, nome + ".webp"), (np.clip(pm, 0, 1) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
mistura = lambda a, b, m: a * (1 - m[..., None]) + b * m[..., None]
cheio = lambda c: np.broadcast_to(rgb(c), (N, N, 3)).astype(F)
G1, G2 = ruido(9, 1), ruido(60, 2, 3)

# ouro com rebites: dois cordões, faixa funda azul-escura e rebites
h = .030 * trilho(.0, .24) + .030 * trilho(.76, 1) + .004 * G2; reb = bolas(16, .5, .022); h = h + .024 * reb; faixa = (T > .24) & (T < .76) & (reb <= 0)
grava("ouro", np.where(faixa[..., None], cheio("#3a1420") * (.8 + .5 * G1[..., None]), cheio("#d9a531") * (.85 + .3 * G2[..., None])), h, brilho=.75, dureza=30)
# prata martelada: covinhas
r = np.random.default_rng(5); h = .036 * trilho(-.05, 1.05); cov = np.zeros((N, N), F)
for k in range(520):
    a, q, s = r.random() * 6.2832, RI + (RE - RI) * r.random(), r.uniform(.016, .03); cx, cy = q * np.cos(a), q * np.sin(a); x0, x1 = [int((v + 1) * C) for v in (cx - s, cx + s)]; y0, y1 = [int((v + 1) * C) for v in (cy - s, cy + s)]; x0, y0 = max(0, x0), max(0, y0); fx, fy = X[y0:y1, x0:x1], Y[y0:y1, x0:x1]; b = np.clip(1 - ((fx - cx) ** 2 + (fy - cy) ** 2) / s ** 2, 0, 1); cov[y0:y1, x0:x1] = np.maximum(cov[y0:y1, x0:x1], b)
fil = np.maximum(trilho(.0, .1), trilho(.9, 1)); h = h - .008 * cov * (fil <= 0) + .014 * fil; grava("prata", cheio("#aeb8c4") * (.85 + .3 * G2[..., None]), h, brilho=.7, dureza=26, claro=(.95, .98, 1))
# madeira com cravos: tábuas curvas
i, u = polar(12); tom = np.random.default_rng(3).uniform(.8, 1.15, 12).astype(F)[i % 12]; veio = np.sin((T * 26 + 5 * G1 * 3 + i * 1.7) * 2.2 + 3 * G2) * .5 + .5; junta = sm(.0, .022, (1 - np.abs(u)) * arco(12)); h = .02 * junta + .004 * veio + .014 * trilho(-.1, 1.1); cr = bolas(24, .5, .0125, .22) + bolas(24, .5, .0125, -.22 + 1); cr = np.minimum(cr, 1) * 0 + np.maximum(bolas(12, .28, .014, .12), bolas(12, .72, .014, .12)); cr = np.maximum(cr, np.maximum(bolas(12, .28, .014, .88), bolas(12, .72, .014, .88)))
cor = mistura(cheio("#7d4a22"), cheio("#4a2811"), veio * .75) * tom[..., None] * (.35 + .65 * junta[..., None]); grava("madeira", np.where((cr > 0)[..., None], cheio("#6d7078"), cor), h + .014 * cr, brilho=.25, dureza=14)
# pedra com runas gravadas
i, u = polar(16); junta = sm(.0, .02, (1 - np.abs(u)) * arco(16)); r = np.random.default_rng(8); runa = np.zeros((N, N), F)
TR = [[(-1, -1, -1, 1), (-1, -1, 1, 0), (1, 0, -1, .4)], [(0, -1, 0, 1), (0, -1, 1, -.3), (0, 0, 1, .7)], [(-1, -1, 1, 1), (1, -1, -1, 1)], [(-1, 1, 0, -1), (0, -1, 1, 1)], [(-.6, -1, -.6, 1), (.6, -1, .6, 1), (-.6, -.4, .6, .4)], [(0, -1, 0, 1), (-1, -.2, 0, -1), (1, -.2, 0, -1)], [(0, -1, 1, 0), (1, 0, 0, 1), (0, 1, -1, 0), (-1, 0, 0, -1)], [(-.7, -1, -.7, 1), (-.7, -1, .8, -.2), (-.7, -.1, .8, .7)]]
for k in range(16):
    a = (k + .5) / 16 * 2 * np.pi; q = (RI + RE) / 2; g = TR[(k * 5 + 1) % 8]; E = .042
    for x0, y0, x1, y1 in g:
        P = [((q - v * E) * np.cos(a) - u2 * E * .62 * np.sin(a), (q - v * E) * np.sin(a) + u2 * E * .62 * np.cos(a)) for u2, v in ((x0, y0), (x1, y1))]; cv2.line(runa, *[(int((px + 1) * C), int((py + 1) * C)) for px, py in P], 1, 13, cv2.LINE_AA)
runa = cv2.GaussianBlur(runa, (0, 0), 2.5); h = .022 * junta + .03 * trilho(-.2, 1.2) + .018 * G1 + .008 * G2 - .016 * runa
grava("pedra", cheio("#83827c") * (.55 + .8 * (G1 * .5 + G2 * .5))[..., None] * (.4 + .6 * junta[..., None]) * (1 - .45 * runa[..., None]), h, brilho=.12, dureza=10, emite=(runa ** 2)[..., None] * rgb("#2f6f8c") * .75)
# corrente: elos de frente e de lado, sobre couro
h = np.zeros((N, N), F); mask = np.zeros((N, N), bool); n = 30; q = (RI + RE) / 2; L = 2 * np.pi * q / n / 2
for par in (0, 1):
    i, u = polar(n, .5 * par); sx = u * L * (1.0); sy = (R - q); 
    if par == 0: a_, b_ = L * 1.42, .066; v = np.abs(np.hypot(np.maximum(np.abs(u) * L - (a_ - b_), 0), sy) - (b_ - .019)); w = .019
    else: v = np.hypot(np.maximum(np.abs(u) * L - L * .55, 0), sy); w = .021
    e = np.sqrt(np.clip(1 - (v / w) ** 2, 0, 1)); alto = e * w * 1.5 + (.012 if par else 0) * (e > 0); h = np.maximum(h, alto); mask |= e > .02
fundo = .012 * trilho(-.1, 1.1) + .004 * G2; m = cv2.GaussianBlur(mask.astype(F), (0, 0), 1.5); som = 1 - .55 * cv2.GaussianBlur(np.roll(mask.astype(F), (9, 9), (0, 1)), (0, 0), 7)
grava("corrente", mistura(cheio("#3b2418") * (.7 + .6 * G2[..., None]) * som[..., None], cheio("#8f959e") * (.8 + .4 * G2[..., None]), m), fundo * (1 - m) + (h + .012) * m, brilho=.7, dureza=22, claro=(.95, .97, 1))
# espinhos: aro escuro com pontas para fora e para dentro
i, u = polar(28); p1 = np.clip((1 - np.abs(u)) - np.clip((T - .42) / .58, 0, 9), 0, 1) * (T > .3); i2, u2 = polar(28, .5); p2 = np.clip((1 - np.abs(u2)) - np.clip((.38 - T) / .36, 0, 9), 0, 1) * (T < .5); aro = trilho(.24, .56); h = .034 * aro + .05 * np.minimum(p1, .6) * arco(28) * 12 * .5 + .04 * np.minimum(p2, .6) * .5 * arco(28) * 12
alfa = np.clip(np.maximum.reduce([sm(0, .03, p1) * (T < 1.0), sm(0, .03, p2) * (T > 0), (aro > 0).astype(F)]), 0, 1); grava("espinhos", mistura(cheio("#4a4550"), cheio("#7c1f24"), sm(.72, 1, T) * .8) * (.75 + .5 * G2[..., None]), h, alfa=cv2.GaussianBlur(alfa.astype(F), (0, 0), 1), brilho=.6, dureza=26)
# coroa de folhas
h = np.zeros((N, N), F); cor = cheio("#4a321c").copy(); alfa = (trilho(.42, .58) > 0).astype(F); h += .012 * trilho(.42, .58); r = np.random.default_rng(12)
for k in range(76):
    a = k / 76 * 2 * np.pi; lado = 1 if k % 2 else -1; q = (RI + RE) / 2 + lado * .034; cx, cy = q * np.cos(a), q * np.sin(a); d = a + np.pi / 2 + lado * -.55 + r.uniform(-.12, .12); s = r.uniform(.078, .088); ux, uy = np.cos(d), np.sin(d); x0, x1, y0, y1 = [int(np.clip((v + 1) * C, 0, N)) for v in (cx - .12, cx + .12, cy - .12, cy + .12)]; fx, fy = X[y0:y1, x0:x1] - cx, Y[y0:y1, x0:x1] - cy
    l = (fx * ux + fy * uy) / s; w = (-fx * uy + fy * ux) / s; larg = .5 * np.clip(1 - np.abs(l) ** 1.8, 0, 1) * (1.05 - .3 * l); m = np.abs(w) < larg; nerv = np.exp(-(w / .035) ** 2) + .4 * np.exp(-((((np.abs(w) * 1.3 - l) * 5) % 1 - .5) / .13) ** 2); alt = .018 + .016 * np.sqrt(np.clip(1 - (w / np.maximum(larg, 1e-3)) ** 2, 0, 1)) - .003 * nerv
    c = mistura(np.broadcast_to(rgb(["#3f7a35", "#568f3a", "#2f6433", "#6f9a3c"][k * 7 % 4]), fx.shape + (3,)), np.broadcast_to(rgb("#b7c86a"), fx.shape + (3,)), np.clip(nerv, 0, 1) * .4) * (.55 + .45 * np.clip((larg - np.abs(w)) * 9, 0, 1))[..., None]
    h[y0:y1, x0:x1][m] = alt[m]; cor[y0:y1, x0:x1][m] = c[m]; alfa[y0:y1, x0:x1][m] = 1
grava("folhas", cor, h, alfa=cv2.GaussianBlur(alfa, (0, 0), 1.2) * (R < .992), brilho=.22, dureza=12)
# gelo: facetas e pingentes
r = np.random.default_rng(21); P = r.uniform(0, N, (900, 2)); q = r.uniform(RI, RE + .01, 900); a = r.uniform(0, 6.2832, 900); P = np.stack([(q * np.cos(a) + 1) * C, (q * np.sin(a) + 1) * C], 1); sem = np.ones((N, N), np.uint8); 
for x, y in P: sem[int(np.clip(y, 0, N - 1)), int(np.clip(x, 0, N - 1))] = 0
dist, lab = cv2.distanceTransformWithLabels(sem, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); nl = lab.max() + 1; dir_ = r.uniform(-1, 1, (nl, 2)).astype(F); t_ = r.uniform(0, 1, nl).astype(F)[lab]; h = (dir_[lab, 0] * (X * 6 % 1) + dir_[lab, 1] * (Y * 6 % 1)) * 0 + .0012 * dist / 2 + .02 * trilho(-.15, 1.15)
i, u = polar(40, .3); comp = r.uniform(.05, .34, 40).astype(F)[i % 40]; ponta = (1 - np.abs(u)) - np.clip(-T / comp, 0, 9); alfa = np.maximum(sm(0, .03, T), sm(0, .08, ponta) * (T > -.4) * (T < .1)) * (1 - sm(.96 + .04 * G2, 1.0 + .02 * G2, T))
grava("gelo", mistura(cheio("#5fa9d8"), cheio("#e6f7ff"), np.clip(t_ * .75 + .3 * G2, 0, 1)), h, alfa=alfa, brilho=.6, dureza=16, claro=(1, 1, 1))
# brasa: rocha rachada com fogo por dentro
P = np.stack([(r.uniform(RI - .02, RE + .02, 170) * np.cos(b := r.uniform(0, 6.2832, 170)) + 1) * C, 0 * b], 1); q = np.random.default_rng(4).uniform(RI - .02, RE + .02, 170); P[:, 0] = (q * np.cos(b) + 1) * C; P[:, 1] = (q * np.sin(b) + 1) * C; sem[:] = 1
for x, y in P: sem[int(np.clip(y, 0, N - 1)), int(np.clip(x, 0, N - 1))] = 0
_, lab = cv2.distanceTransformWithLabels(sem, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); b_ = ((lab != np.roll(lab, 1, 0)) | (lab != np.roll(lab, 1, 1))).astype(np.uint8); d = cv2.distanceTransform(1 - b_, cv2.DIST_L2, 5); racha = np.exp(-(d / (4 + 8 * G1)) ** 2); halo = np.exp(-(d / 26) ** 2); lumi = sm(.28, .7, G1)
em = (racha * (.15 + .8 * lumi))[..., None] * rgb("#ffb347") * 1.25 + (halo * (.1 + .55 * lumi))[..., None] * rgb("#c2320a") * .6; grava("brasa", cheio("#2c2422") * (.7 + .7 * G2[..., None]), .02 * sm(0, 26, d) + .02 * trilho(-.2, 1.2) + .008 * G2, brilho=.2, dureza=12, emite=em)
# arcano: aro índigo com linhas e estrelas que brilham
i, u = polar(8, .5); lin = np.maximum(np.exp(-((T - .17) / .022) ** 2), np.exp(-((T - .83) / .022) ** 2)); i3, u3 = polar(48); tick = np.exp(-(u3 * arco(48) / .0022) ** 2) * (T > .17) * (T < np.where(i3 % 6 == 0, .45, .28)); on = np.exp(-((T - .5 - .2 * np.sin(A * 24)) / .02) ** 2); on2 = np.exp(-((T - .5 + .2 * np.sin(A * 24)) / .02) ** 2); sx, sy = u * arco(8), R - (RI + RE) / 2; est = np.clip(1.25 - (np.abs(sx) ** .6 + np.abs(sy) ** .6) / .058 ** .6, 0, 1); perto = sm(.05, .085, np.hypot(sx, sy)); traco = np.clip(lin + tick + (on + on2) * perto * .8 + 2.5 * est, 0, 1); br = cv2.GaussianBlur(traco.astype(F), (0, 0), 11); cl = np.where((i % 2 == 0)[..., None], rgb("#8fe3ff"), rgb("#c9a2ff"))
grava("arcano", cheio("#1f1b46") * (.6 + .9 * G1[..., None]), .026 * trilho(-.12, 1.12), brilho=.35, dureza=20, emite=traco[..., None] * cl * .9 + br[..., None] * cl * .55)
