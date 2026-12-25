"""Desenha as peças prontas da Oficina de mapas (vistas de cima, 200 px por quadrado). Arte própria.
   uso: python3 ferramentas/desenhar-pecas.py modulos/regras-casa-oficina/imagens/pecas"""
import sys, math, random, os
import cairocffi as C, numpy as np
from PIL import Image, ImageFilter
Q = 200; SAIDA = sys.argv[1]; os.makedirs(SAIDA, exist_ok=True)
hx = lambda c: tuple(int(c[i:i+2], 16) / 255 for i in (1, 3, 5))
mix = lambda a, b, t: tuple(x + (y - x) * t for x, y in zip(a, b))
PRETO, BRANCO = (0, 0, 0), (1, 1, 1)
class D:
    def __init__(s, w, h, semente=1):
        s.W, s.H = int(w * Q), int(h * Q); s.sf = C.ImageSurface(C.FORMAT_ARGB32, s.W, s.H); s.g = C.Context(s.sf); s.g.set_line_join(C.LINE_JOIN_ROUND); s.g.set_line_cap(C.LINE_CAP_ROUND); s.r = random.Random(semente); s.brilhos = []
    def cor(s, c, a=1): s.g.set_source_rgba(*c, a)
    def grad(s, cx, cy, r, c, luz=.35, sombra=.4):  # luz vindo do alto à esquerda
        p = C.RadialGradient(cx - r * .35, cy - r * .4, r * .05, cx, cy, r * 1.05); p.add_color_stop_rgba(0, *mix(c, BRANCO, luz), 1); p.add_color_stop_rgba(.5, *c, 1); p.add_color_stop_rgba(1, *mix(c, PRETO, sombra), 1); s.g.set_source(p)
    def linear(s, x0, y0, x1, y1, *cs):
        p = C.LinearGradient(x0, y0, x1, y1); [p.add_color_stop_rgba(i / (len(cs) - 1), *c, 1) for i, c in enumerate(cs)]; s.g.set_source(p)
    def fim(s, borda=None, lw=4, a=.85):
        if borda is None: s.g.fill()
        else: s.g.fill_preserve(); s.cor(borda, a); s.g.set_line_width(lw); s.g.stroke()
    def circ(s, x, y, r): s.g.new_path(); s.g.arc(x, y, r, 0, 7)
    def elip(s, x, y, a, b, giro=0): s.g.new_path(); s.g.save(); s.g.translate(x, y); s.g.rotate(giro); s.g.scale(a, b); s.g.arc(0, 0, 1, 0, 7); s.g.restore()
    def rr(s, x, y, w, h, r=8):
        g = s.g; g.new_path(); g.arc(x + w - r, y + r, r, -math.pi / 2, 0); g.arc(x + w - r, y + h - r, r, 0, math.pi / 2); g.arc(x + r, y + h - r, r, math.pi / 2, math.pi); g.arc(x + r, y + r, r, math.pi, 1.5 * math.pi); g.close_path()
    def mancha(s, x, y, r, n=10, var=.18, ax=1, ay=1):  # contorno irregular e macio
        fase = [s.r.uniform(1 - var, 1 + var) for _ in range(n)]; p = [(x + math.cos(i / n * 6.2832) * r * f * ax, y + math.sin(i / n * 6.2832) * r * f * ay) for i, f in enumerate(fase)]; s.suave(p)
    def suave(s, p):
        g = s.g; g.new_path(); n = len(p); m = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); g.move_to(*m(p[-1], p[0]))
        for i in range(n):
            a, b = m(p[i - 1], p[i]), m(p[i], p[(i + 1) % n]); c = p[i]; g.curve_to(a[0] + (c[0] - a[0]) * .66, a[1] + (c[1] - a[1]) * .66, b[0] + (c[0] - b[0]) * .66, b[1] + (c[1] - b[1]) * .66, *b)
        g.close_path()
    def poli(s, p): s.g.new_path(); [s.g.line_to(*q) for q in p]; s.g.close_path()
    def linha(s, x0, y0, x1, y1, c, lw=3, a=.6): s.g.new_path(); s.g.move_to(x0, y0); s.g.line_to(x1, y1); s.cor(c, a); s.g.set_line_width(lw); s.g.stroke()
    def tabua(s, x, y, w, h, c, deitada=True, borda=hx("#24160c")):
        c = mix(c, PRETO if s.r.random() < .5 else BRANCO, s.r.uniform(0, .13)); s.rr(x, y, w, h, 5)
        s.linear(x, y, x if deitada else x + w, y + h if deitada else y, mix(c, BRANCO, .16), c, mix(c, PRETO, .25)); s.fim(borda, 3.5)
        s.g.save(); s.rr(x + 2, y + 2, w - 4, h - 4, 4); s.g.clip()
        for _ in range(4):
            t = s.r.uniform(.15, .85); d = s.r.uniform(-4, 4)
            if deitada: s.linha(x, y + h * t, x + w, y + h * t + d, PRETO, 1.6, .22)
            else: s.linha(x + w * t, y, x + w * t + d, y + h, PRETO, 1.6, .22)
        s.g.restore()
    def halo(s, x, y, r, c, a=.7):
        p = C.RadialGradient(x, y, 0, x, y, r); p.add_color_stop_rgba(0, *mix(c, BRANCO, .6), a); p.add_color_stop_rgba(.35, *c, a * .55); p.add_color_stop_rgba(1, *c, 0); s.g.set_source(p); s.g.new_path(); s.g.arc(x, y, r, 0, 7); s.g.fill()
    def chama(s, x, y, r):  # vista de cima: línguas de fogo em roda
        s.halo(x, y, r * 2.1, hx("#ff8a1f"), .6)
        for k, (c, f) in enumerate(((hx("#d6340c"), 1), (hx("#ff7a12"), .74), (hx("#ffc22e"), .48), (hx("#fff3b8"), .24))):
            n = 9; p = []
            for i in range(n * 2): a = i / (n * 2) * 6.2832 + k * .35; q = r * f * (s.r.uniform(.95, 1.25) if i % 2 == 0 else s.r.uniform(.6, .75)); p.append((x + math.cos(a) * q, y + math.sin(a) * q))
            s.cor(c, .95); s.suave(p); s.g.fill()
    def salvar(s, nome, sombra=9, dx=5, dy=7, forca=.55, grao=9):
        a = np.ndarray((s.H, s.W, 4), np.uint8, bytes(s.sf.get_data()), strides=(s.sf.get_stride(), 4, 1)).astype(np.float32); al = a[..., 3:4]; rgb = np.where(al > 0, a[..., 2::-1] * 255 / np.maximum(al, 1), 0)
        rng = np.random.default_rng(7); n = rng.normal(0, 1, (s.H, s.W)); n2 = np.asarray(Image.fromarray((n * 40 + 128).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)), np.float32) - 128
        rgb = (rgb + (n * grao * .5 + n2 * grao * .22)[..., None]).clip(0, 255); im = Image.fromarray(np.concatenate([rgb, al], 2).astype(np.uint8), "RGBA")
        if sombra:
            m = Image.new("L", im.size); m.paste(im.getchannel("A").point(lambda v: int(v * forca)), (dx, dy)); so = Image.new("RGBA", im.size, (0, 0, 0, 0)); so.putalpha(m.filter(ImageFilter.GaussianBlur(sombra))); im = Image.alpha_composite(so, im)
        im.save(f"{SAIDA}/{nome}.webp", quality=88, method=6)
ESC = hx("#1c140d"); MAD = hx("#8a5a32"); MADE = hx("#6a4425"); FERRO = hx("#4c5057"); PEDRA = hx("#8b8a84")

def copa(nome, tam, cor, semente, sec=None, frutos=None):
    d = D(tam, tam, semente); c = d.W / 2; R = c * .8; esc = mix(cor, PRETO, .62)
    pts = []
    for anel, n, k in ((.74, 15, .3), (.5, 11, .3), (.24, 6, .3), (0, 1, .32)):
        for i in range(n): a = i / n * 6.2832 + d.r.uniform(-.2, .2) + anel; q = R * anel * d.r.uniform(.94, 1.06); pts.append((c + math.cos(a) * q, c + math.sin(a) * q, R * k * d.r.uniform(.88, 1.14), anel))
    for x, y, r, k in pts: d.cor(esc); d.mancha(x, y, r + 5, 11, .12); d.g.fill()
    for x, y, r, k in pts:
        t = 1 - k; base = mix(mix(cor, PRETO, .3), mix(cor, hx("#fff2a0"), .16), t * .75 + d.r.uniform(-.1, .1)); base = tuple(min(1, max(0, v)) for v in base)
        d.mancha(x, y, r, 11, .13); d.grad(x, y, r, sec if sec and d.r.random() < .25 else base, .16, .42); d.g.fill()
        for _ in range(int(r / 2.2)):
            a, q = d.r.uniform(0, 6.28), r * math.sqrt(d.r.random()) * .85; f = d.r.uniform(5, 9) * (tam / 3) ** .4; px, py = x + math.cos(a) * q, y + math.sin(a) * q; claro = (px - x) + (py - y) < 0
            d.elip(px, py, f, f * .5, d.r.uniform(0, 3.14)); d.cor(mix(base, hx("#fff7c0") if claro else PRETO, d.r.uniform(.1, .3)), .75); d.g.fill()
    if frutos:
        for _ in range(int(26 * tam / 3)): a, q = d.r.uniform(0, 6.28), R * math.sqrt(d.r.random()) * .95; x, y = c + math.cos(a) * q, c + math.sin(a) * q; r = d.r.uniform(6, 9); d.circ(x, y, r); d.grad(x, y, r, frutos, .5, .3); d.fim(mix(frutos, PRETO, .6), 1.5)
    d.salvar(nome, 12, 8, 11)
copa("arvore-verde", 3, hx("#4f7d33"), 3); copa("arvore-grande", 5, hx("#3f6b2e"), 5); copa("arvore-outono", 3, hx("#c4702a"), 8, hx("#d9a531")); copa("arvore-florida", 3, hx("#d58aa6"), 9, hx("#f0c2cf"))
copa("macieira", 3, hx("#5b8a3a"), 12, None, hx("#c8281f")); copa("arbusto", 1, hx("#52803a"), 4); copa("arbusto-flores", 1, hx("#55843f"), 6, None, hx("#e7d14a")); copa("arbusto-seco", 1, hx("#9a8347"), 7)

d = D(3, 3, 2); c = d.W / 2  # pinheiro: camadas de pontas
for k in range(6):
    R = c * (.88 - k * .145); n = 17 - k * 2; p = []
    for i in range(n * 2): a = i / (n * 2) * 6.2832 + k * .4; q = R * (d.r.uniform(.94, 1.06) if i % 2 == 0 else .72); p.append((c + math.cos(a) * q, c + math.sin(a) * q))
    d.poli(p); d.grad(c, c, R, mix(hx("#1f4a35"), hx("#6fa06a"), k * .13), .12, .45); d.fim(hx("#0e2419"), 4)
    for i in range(n): a = i / n * 6.2832 + k * .4; d.linha(c, c, c + math.cos(a) * R * .9, c + math.sin(a) * R * .9, hx("#0e2419"), 2, .35)
d.salvar("pinheiro", 12, 8, 11)

d = D(3, 3, 5); c = d.W / 2  # árvore seca
def galho(x, y, a, t, lw, n):
    x1, y1 = x + math.cos(a) * t, y + math.sin(a) * t; d.linha(x, y, x1, y1, ESC, lw + 6, 1); fila.append((x, y, x1, y1, lw))
    if n: [galho(x1, y1, a + v + d.r.uniform(-.15, .15), t * d.r.uniform(.62, .8), lw * .62, n - 1) for v in (-.5, .45)]
fila = []; [galho(c, c, i / 6 * 6.2832 + d.r.uniform(-.2, .2), c * .32, 17, 3) for i in range(6)]
for x, y, x1, y1, lw in fila: d.linha(x, y, x1, y1, hx("#6d5a48"), lw, 1); d.linha(x - 2, y - 2, x1 - 2, y1 - 2, hx("#a08a72"), lw * .3, .8)
d.circ(c, c, 24); d.grad(c, c, 24, hx("#6d5a48")); d.fim(ESC, 4); d.salvar("arvore-seca", 10, 7, 10)

d = D(1, 1, 3); c = 100; d.mancha(c, c, 72, 14, .14); d.grad(c, c, 76, hx("#5f432b")); d.fim(ESC, 4); d.circ(c, c, 52); d.grad(c, c, 52, hx("#c79c62"), .25, .25); d.fim(ESC, 2.5)
for r in (42, 33, 24, 15, 7): d.mancha(c + 3, c + 2, r, 12, .05); d.cor(hx("#7a5227"), .75); d.g.set_line_width(2); d.g.stroke()
d.linha(c, c, c + 40, c - 22, ESC, 3, .6); d.salvar("toco")

d = D(3, 1, 4); d.rr(24, 52, 552, 96, 40); d.linear(0, 52, 0, 148, hx("#9a7350"), hx("#6e4c30"), hx("#3b2717")); d.fim(ESC, 5)
for _ in range(38): y = d.r.uniform(60, 140); x = d.r.uniform(40, 480); d.linha(x, y, x + d.r.uniform(30, 90), y + d.r.uniform(-3, 3), PRETO, 2.4, .35)
d.elip(558, 100, 20, 46); d.grad(558, 100, 46, hx("#c79c62")); d.fim(ESC, 4); d.elip(558, 100, 11, 28); d.cor(hx("#7a5227"), .8); d.g.set_line_width(2.5); d.g.stroke()
for x, y, r in ((130, 66, 26), (165, 76, 17), (350, 128, 24), (320, 135, 15)): d.mancha(x, y, r, 9, .2, 1.3, .7); d.grad(x, y, r, hx("#6b8f3c")); d.fim(hx("#2b3d18"), 2)
d.salvar("tronco-caido")

def rocha(d, x, y, r, c=PEDRA):
    n = 9; p = [(x + math.cos(i / n * 6.2832) * r * d.r.uniform(.8, 1.05), y + math.sin(i / n * 6.2832) * r * d.r.uniform(.72, 1)) for i in range(n)]; topo = [(x - r * .1 + (px - x) * .58, y - r * .12 + (py - y) * .58) for px, py in p]
    d.poli(p); d.cor(mix(c, PRETO, .45)); d.fim(ESC, 4.5)
    for i in range(n):
        q, w = p[i], p[(i + 1) % n]; a = math.atan2((q[1] + w[1]) / 2 - y, (q[0] + w[0]) / 2 - x); l = math.cos(a + 2.3 + math.pi) * -1; d.poli([q, w, topo[(i + 1) % n], topo[i]]); l = -(math.cos(a) * .6 + math.sin(a) * .8); d.cor(mix(c, BRANCO if l > 0 else PRETO, abs(l) * (.28 if l > 0 else .5))); d.fim(ESC, 1.5, .4)
    d.poli(topo); d.cor(mix(c, BRANCO, .2)); d.fim(ESC, 1.5, .35)
    for _ in range(4): a = d.r.uniform(0, 6.28); d.linha(x, y, x + math.cos(a) * r * .5, y + math.sin(a) * r * .45, PRETO, 1.8, .25)
d = D(1, 1, 5); rocha(d, 98, 98, 82); d.salvar("pedra"); d = D(2, 2, 8); rocha(d, 198, 200, 172); d.salvar("pedra-grande", 11, 7, 10)
d = D(1, 1, 9); [rocha(d, *p) for p in ((62, 70, 38), (134, 58, 26), (120, 128, 42), (52, 142, 24), (164, 100, 16))]; d.salvar("pedras-pequenas", 6, 4, 5)
d = D(1, 1, 3)
for _ in range(120): a, q = d.r.uniform(0, 6.28), 48 * math.sqrt(d.r.random()); x, y = 100 + math.cos(a) * q, 104 + math.sin(a) * q; b = a + d.r.uniform(-.5, .5); t = d.r.uniform(20, 38); d.linha(x, y, x + math.cos(b) * t, y + math.sin(b) * t, mix(hx("#4c6f2a"), hx("#c2c46a"), d.r.random() * .7), 4, 1)
d.salvar("capim", 5, 3, 4)

def fogueira(nome, acesa):
    d = D(1, 1, 6); d.circ(100, 100, 60); d.grad(100, 100, 60, hx("#3a322c"), .05, .4); d.g.fill()
    for i in range(11): a = i / 11 * 6.2832; rocha(d, 100 + math.cos(a) * 70, 100 + math.sin(a) * 70, 21)
    for a in (.3, 1.4, 2.4):
        x, y = math.cos(a) * 50, math.sin(a) * 50; d.linha(100 - x, 100 - y, 100 + x, 100 + y, ESC, 21, 1); d.linha(100 - x, 100 - y, 100 + x, 100 + y, hx("#5b3a22"), 15, 1); d.linha(98 - x, 97 - y, 98 + x, 97 + y, hx("#8f6440"), 4, .8)
    if acesa: d.chama(100, 100, 40)
    d.salvar(nome)
fogueira("fogueira", True); fogueira("fogueira-apagada", False)

d = D(1, 1, 2)  # tocha: suporte no alto, chama para baixo
d.rr(78, 6, 44, 24, 5); d.linear(0, 6, 0, 30, hx("#7b8089"), FERRO, hx("#25272b")); d.fim(ESC, 3); d.rr(90, 22, 20, 74, 7); d.linear(90, 0, 110, 0, hx("#a87446"), MAD, hx("#4a2f1a")); d.fim(ESC, 3); d.rr(82, 74, 36, 20, 5); d.linear(0, 74, 0, 94, hx("#7b8089"), FERRO, hx("#25272b")); d.fim(ESC, 3); d.chama(100, 116, 27); d.salvar("tocha-de-parede", 6, 4, 5)
d = D(1, 1, 3); d.circ(100, 100, 50); d.grad(100, 100, 50, FERRO); d.fim(ESC, 4)  # poste
for i in range(4): a = i * math.pi / 2 + .785; d.linha(100, 100, 100 + math.cos(a) * 64, 100 + math.sin(a) * 64, ESC, 15, 1); d.linha(100, 100, 100 + math.cos(a) * 62, 100 + math.sin(a) * 62, hx("#6b7079"), 9, 1)
d.halo(100, 100, 92, hx("#ffc45a"), .55); d.poli([(100 + math.cos(i * 1.0472) * 38, 100 + math.sin(i * 1.0472) * 38) for i in range(6)]); d.grad(100, 100, 40, hx("#ffcf5c"), .7, .25); d.fim(hx("#2a2c31"), 7, 1)
for i in range(6): d.linha(100, 100, 100 + math.cos(i * 1.0472) * 36, 100 + math.sin(i * 1.0472) * 36, hx("#2a2c31"), 4, .9)
d.circ(100, 100, 10); d.grad(100, 100, 10, hx("#6b7079")); d.fim(ESC, 2.5); d.salvar("poste-de-luz", 7, 5, 7)
d = D(.5, .5, 3); d.halo(50, 50, 48, hx("#ffc45a"), .6); d.circ(50, 50, 25); d.grad(50, 50, 25, hx("#ffcf5c"), .7, .2); d.fim(hx("#3a2c18"), 5, 1); [d.linha(50, 50, 50 + math.cos(i * 1.57) * 23, 50 + math.sin(i * 1.57) * 23, hx("#3a2c18"), 4, 1) for i in range(4)]; d.circ(50, 50, 8); d.grad(50, 50, 8, hx("#b98a3d")); d.fim(ESC, 2); d.salvar("lampiao", 4, 3, 3)
def vela(d, x, y, r=11):
    d.halo(x, y, r * 2.9, hx("#ffb84a"), .6); d.mancha(x, y, r, 9, .1); d.grad(x, y, r, hx("#efe3c4"), .4, .22); d.fim(hx("#6b5a38"), 2); d.elip(x, y, r * .4, r * .4); d.cor(hx("#ff9a1f")); d.g.fill(); d.circ(x, y, r * .2); d.cor(hx("#fff7cf")); d.g.fill()
d = D(.5, .5, 3); [vela(d, *p) for p in ((36, 38, 13), (64, 46, 11), (46, 66, 9))]; d.salvar("velas", 3, 2, 3)
d = D(1, 1, 3)
for i in range(5): a = i / 5 * 6.2832 - 1.57; x, y = 100 + math.cos(a) * 56, 100 + math.sin(a) * 56; d.linha(100, 100, x, y, ESC, 13, 1); d.linha(100, 100, x, y, hx("#b98a3d"), 7, 1); d.circ(x, y, 18); d.grad(x, y, 18, hx("#b98a3d")); d.fim(ESC, 3); vela(d, x, y)
d.circ(100, 100, 24); d.grad(100, 100, 24, hx("#b98a3d")); d.fim(ESC, 3.5); vela(d, 100, 100, 13); d.salvar("candelabro", 6, 4, 5)
d = D(1, 1, 4); [(d.linha(100, 100, 100 + math.cos(a) * 82, 100 + math.sin(a) * 82, ESC, 18, 1), d.linha(100, 100, 100 + math.cos(a) * 80, 100 + math.sin(a) * 80, FERRO, 10, 1)) for a in (.52, 2.62, 4.71)]; d.circ(100, 100, 62); d.grad(100, 100, 62, hx("#5d626b")); d.fim(ESC, 5); d.circ(100, 100, 48); d.cor(hx("#241a16")); d.fim(ESC, 3)
for _ in range(38): a, q = d.r.uniform(0, 6.28), 40 * math.sqrt(d.r.random()); x, y = 100 + math.cos(a) * q, 100 + math.sin(a) * q; d.mancha(x, y, d.r.uniform(6, 10), 6, .2); d.cor(mix(hx("#7a1c08"), hx("#ff8a24"), d.r.random())); d.fim(hx("#1c0a05"), 1.5)
d.chama(100, 100, 26); d.salvar("braseiro")
d = D(3, 1, 3); [d.tabua(0, 0, 0, 0, PEDRA) if 0 else None]  # lareira: encosta na parede de cima
d.rr(12, 8, 576, 150, 8); d.cor(mix(PEDRA, PRETO, .45)); d.fim(ESC, 5)
for l in range(3):
    x = 14 - (l % 2) * 26
    while x < 586: w = d.r.uniform(54, 82); a, b = max(14, x), min(586, x + w); (d.rr(a + 2, 12 + l * 48, b - a - 4, 44, 9), d.cor(mix(PEDRA, PRETO if d.r.random() < .5 else BRANCO, d.r.uniform(0, .2))), d.fim(ESC, 2.5)) if b - a > 24 else None; x += w
d.rr(150, 50, 300, 112, 10); d.linear(0, 50, 0, 162, hx("#0d0806"), hx("#3a1c10")); d.fim(ESC, 5)
for x0, x1, y in ((190, 410, 126), (205, 395, 104)): d.linha(x0, y, x1, y, ESC, 26, 1); d.linha(x0, y, x1, y, hx("#6b4326"), 18, 1)
[d.chama(x, 112, r) for x, r in ((240, 24), (355, 25), (298, 32))]; d.salvar("lareira", 8, 0, 9)
def cristal(nome, c):
    d = D(1, 1, 4); d.halo(100, 100, 98, c, .55)
    for a, t, w in ((.4, 62, 17), (1.5, 70, 20), (2.7, 60, 16), (3.7, 72, 21), (4.8, 66, 18), (5.6, 58, 15)):
        x, y = math.cos(a), math.sin(a); n = (-y, x); p = [(100 + n[0] * w * .8, 100 + n[1] * w * .8), (100 + x * t * .7 + n[0] * w, 100 + y * t * .7 + n[1] * w), (100 + x * t * 1.15, 100 + y * t * 1.15), (100 + x * t * .7 - n[0] * w, 100 + y * t * .7 - n[1] * w), (100 - n[0] * w * .8, 100 - n[1] * w * .8)]
        d.poli(p); d.linear(100, 100, 100 + x * t, 100 + y * t, mix(c, PRETO, .3), mix(c, BRANCO, .4)); d.fim(mix(c, PRETO, .7), 3.5); d.poli([(100, 100), p[1], p[2]]); d.cor(BRANCO, .28); d.g.fill()
    d.poli([(100 + math.cos(i * 1.0472) * 25, 100 + math.sin(i * 1.0472) * 25) for i in range(6)]); d.grad(100, 100, 25, mix(c, BRANCO, .45), .6, .2); d.fim(mix(c, PRETO, .7), 3.5); d.salvar(nome, 6, 4, 5)
cristal("cristal-azul", hx("#3fa6e8")); cristal("cristal-roxo", hx("#9a55e0"))
d = D(1, 1, 8)
for x, y, r in ((70, 64, 30), (128, 82, 38), (74, 130, 34), (134, 142, 22), (40, 100, 16)): d.halo(x, y, r * 1.7, hx("#4fe0b0"), .5)
for x, y, r in ((70, 64, 30), (128, 82, 38), (74, 130, 34), (134, 142, 22), (40, 100, 16)):
    d.mancha(x, y, r, 12, .07); d.grad(x, y, r, hx("#3fbf9a"), .5, .4); d.fim(hx("#0d3a30"), 3); [(d.circ(x + d.r.uniform(-.6, .6) * r, y + d.r.uniform(-.6, .6) * r, r * d.r.uniform(.07, .15)), d.cor(hx("#dcfff0"), .85), d.g.fill()) for _ in range(6)]
d.salvar("cogumelos-luminosos", 5, 3, 4)

def barril(d, x, y, R, tampa=True):
    d.circ(x, y, R); d.grad(x, y, R, MADE); d.fim(ESC, 4.5); d.circ(x, y, R * .92); d.cor(hx("#7b8089")); d.g.set_line_width(R * .09); d.g.stroke(); d.g.save(); d.circ(x, y, R * .82); d.g.clip(); n = 6; w = R * 1.64 / n
    for i in range(n): d.tabua(x - R * .82 + i * w, y - R, w, R * 2, MAD, False)
    d.g.restore(); d.circ(x, y, R * .82); d.cor(ESC); d.g.set_line_width(3.5); d.g.stroke(); d.circ(x + R * .42, y + R * .3, R * .1); d.cor(ESC); d.g.fill()
d = D(1, 1, 3); barril(d, 97, 97, 78); d.salvar("barril")
d = D(2, 2, 6); [barril(d, *p) for p in ((112, 116, 80), (282, 126, 76), (190, 278, 80))]; d.salvar("barris")
def caixa(d, x, y, t):
    for i in range(5): d.tabua(x, y + i * t / 5, t, t / 5, hx("#a87a48"))
    for p in ((x, y, t, t * .13), (x, y + t * .87, t, t * .13)): d.tabua(*p, MAD)
    for p in ((x, y, t * .13, t), (x + t * .87, y, t * .13, t)): d.tabua(*p, MAD, False)
    for a, b in ((.065, .065), (.935, .065), (.065, .935), (.935, .935)): d.circ(x + t * a, y + t * b, 4); d.cor(hx("#2a2c31")); d.g.fill()
d = D(1, 1, 3); caixa(d, 20, 20, 154); d.salvar("caixote")
d = D(2, 2, 3)
for x, y, t, a in ((36, 40, 160, 0), (220, 60, 130, .12), (90, 226, 140, -.08)): d.g.save(); d.g.translate(x + t / 2, y + t / 2); d.g.rotate(a); caixa(d, -t / 2, -t / 2, t); d.g.restore()
d.salvar("caixotes")
def saco(d, x, y, r):
    d.mancha(x, y, r, 9, .1); d.grad(x, y, r, hx("#b39a6b")); d.fim(ESC, 4); [d.linha(x, y, x + math.cos(i * .7) * r * .7, y + math.sin(i * .7) * r * .7, hx("#5c4a2c"), 2.5, .55) for i in range(9)]; d.mancha(x, y, r * .27, 8, .2); d.grad(x, y, r * .27, hx("#cdb585")); d.fim(ESC, 3); d.circ(x, y, r * .33); d.cor(hx("#6b4a24")); d.g.set_line_width(4); d.g.stroke()
d = D(1, 1, 4); [saco(d, *p) for p in ((68, 72, 46), (134, 92, 42), (84, 142, 42))]; d.salvar("sacos", 7, 4, 6)
d = D(1, 1, 5); d.rr(18, 44, 164, 112, 12); d.linear(0, 44, 0, 156, hx("#a06a38"), MAD, hx("#4a2f1a")); d.fim(ESC, 5); [d.linha(20, y, 180, y, ESC, 3, .55) for y in (72, 100, 128)]
for x in (32, 146): d.rr(x, 42, 22, 116, 4); d.linear(x, 0, x + 22, 0, hx("#d3ad58"), hx("#a57c2e"), hx("#6b4d18")); d.fim(ESC, 3)
d.rr(82, 128, 36, 36, 6); d.grad(100, 146, 22, hx("#c99a3a")); d.fim(ESC, 3.5); d.circ(100, 142, 5); d.cor(ESC); d.g.fill(); d.poli([(97, 143), (103, 143), (105, 156), (95, 156)]); d.g.fill(); d.salvar("bau")

d = D(2, 2, 3); d.circ(196, 196, 168); d.cor(MADE); d.fim(ESC, 6); d.g.save(); d.circ(196, 196, 162); d.g.clip(); [d.tabua(30, 30 + i * 48, 336, 48, MAD) for i in range(7)]; d.g.restore(); d.circ(196, 196, 156); d.cor(MADE); d.g.set_line_width(12); d.g.stroke(); d.circ(196, 196, 162); d.cor(ESC, .8); d.g.set_line_width(4); d.g.stroke(); d.salvar("mesa-redonda", 11, 7, 10)
d = D(3, 1.5, 4); [d.tabua(24, 26 + i * 60, 544, 60, MAD) for i in range(4)]; d.tabua(24, 26, 30, 240, MADE, False); d.tabua(538, 26, 30, 240, MADE, False); d.salvar("mesa-comprida", 11, 7, 10)
d = D(.8, .8, 4); [d.tabua(32, 40 + i * 24, 92, 24, hx("#96643a")) for i in range(4)]; d.tabua(26, 20, 104, 22, MADE); d.salvar("cadeira", 6, 4, 6)
d = D(2, .6, 5); [d.tabua(16, 20 + i * 36, 366, 36, hx("#96643a")) for i in range(2)]; d.salvar("banco", 6, 4, 6)
d = D(1.2, 2.1, 5); d.tabua(14, 12, 208, 32, MADE); d.rr(18, 40, 200, 358, 10); d.cor(MADE); d.fim(ESC, 5); d.rr(26, 46, 184, 344, 14); d.linear(26, 0, 210, 0, hx("#f2ead8"), hx("#d8ccb2")); d.fim(ESC, 3); d.rr(48, 58, 140, 70, 24); d.grad(118, 90, 72, hx("#fbf6ea"), .5, .15); d.fim(hx("#8a7d63"), 3); d.rr(22, 150, 192, 242, 14); d.linear(22, 0, 214, 0, hx("#b04a3c"), hx("#8a2f2a"), hx("#5c1d1c")); d.fim(ESC, 4); d.rr(22, 150, 192, 36, 12); d.linear(0, 150, 0, 186, hx("#f2ead8"), hx("#cfc2a4")); d.fim(ESC, 3)
for _ in range(7): x = d.r.uniform(40, 190); d.linha(x, 196, x + d.r.uniform(-16, 16), 380, PRETO, 5, .13)
d.salvar("cama", 9, 6, 8)
d = D(2, .6, 6); d.tabua(10, 14, 378, 84, MADE); d.rr(20, 26, 358, 62, 4); d.cor(hx("#1a100a")); d.g.fill(); x = 24
while x < 362: w = d.r.uniform(9, 20); t = d.r.uniform(38, 54); d.rr(x, 86 - t, min(w, 374 - x), t, 2); cc = hx(d.r.choice(["#8a2f2a", "#2f5a7a", "#3f6b3a", "#b98a3d", "#5a3a6b", "#7a5a3a"])); d.linear(x, 0, x + w, 0, mix(cc, BRANCO, .25), cc, mix(cc, PRETO, .4)); d.fim(ESC, 2); x += w + 1
d.salvar("estante", 7, 4, 7)
def tapete(nome, w, h, c, c2):
    d = D(w, h, 6); W, H = d.W, d.H
    for y in range(26, H - 26, 9): [d.linha(a, y, b, y + d.r.uniform(-3, 3), hx("#d9c9a0"), 4, 1) for a, b in ((18, 6), (W - 18, W - 6))]
    d.rr(16, 16, W - 32, H - 32, 4); d.cor(c); d.fim(mix(c, PRETO, .6), 4); d.rr(34, 34, W - 68, H - 68, 3); d.cor(c2); d.g.set_line_width(10); d.g.stroke(); d.rr(52, 52, W - 104, H - 104, 3); d.cor(c2, .7); d.g.set_line_width(3); d.g.stroke(); n = max(1, round((W - 120) / 130))
    for i in range(n):
        x = 60 + (W - 120) * (i + .5) / n; r = min(52, H * .2); [(d.poli([(x, H / 2 - r * k), (x + r * k, H / 2), (x, H / 2 + r * k), (x - r * k, H / 2)]), d.cor(cc), d.fim(mix(c, PRETO, .6), 2.5)) for k, cc in ((1.15, c2), (.75, mix(c, PRETO, .25)), (.35, hx("#f0e2bd")))]
    d.salvar(nome, 4, 2, 3, .4, 14)
tapete("tapete-vermelho", 3, 2, hx("#8a2b2b"), hx("#d0a24c")); tapete("tapete-azul", 3, 2, hx("#28476f"), hx("#cdb26a"))
d = D(1.6, 1.6, 3); c = 156
for i in range(14): a = i / 14 * 6.2832; d.g.save(); d.g.translate(c, c); d.g.rotate(a); d.rr(94, -32, 48, 62, 9); d.cor(mix(PEDRA, PRETO if d.r.random() < .5 else BRANCO, d.r.uniform(0, .2))); d.fim(ESC, 4); d.g.restore()
d.circ(c, c, 95); d.grad(c, c, 95, hx("#1c4258"), .25, .75); d.fim(ESC, 5); [(d.elip(c - 10, c - 8, r, r * .8, .4), d.cor(hx("#9fd0e0"), .3), d.g.set_line_width(3), d.g.stroke()) for r in (26, 48)]; d.tabua(6, c - 12, 300, 24, MAD); d.circ(c, c, 22); d.grad(c, c, 22, hx("#a8875a")); d.fim(ESC, 3); d.salvar("poco", 10, 6, 9)

def telhado(nome, w, h, palha, c):
    d = D(w, h, 5); W, H = d.W, d.H; m = 16; meio = H / 2
    d.rr(m, m, W - 2 * m, H - 2 * m, 5); d.cor(mix(c, PRETO, .5)); d.g.fill(); d.g.save(); d.rr(m, m, W - 2 * m, H - 2 * m, 5); d.g.clip()
    for lado in (-1, 1):
        tom = 0 if lado < 0 else .3
        if palha:
            for y in range(int(meio - m), -8, -5):
                for x in range(m - 6, W, 7): d.linha(x + d.r.uniform(-4, 4), meio + lado * (y + 16), x + d.r.uniform(-7, 7), meio + lado * (y - 14), mix(mix(c, BRANCO if d.r.random() < .5 else PRETO, d.r.uniform(0, .28)), PRETO, tom), 5, 1) if 0 else None
            for k in range(int((meio - m) / 26) + 1, -1, -1):
                y = k * 26
                for x in range(m - 6, W, 6): t = d.r.uniform(26, 44); d.linha(x + d.r.uniform(-3, 3), meio + lado * y, x + d.r.uniform(-6, 6), meio + lado * (y + t), mix(mix(c, BRANCO if d.r.random() < .5 else PRETO, d.r.uniform(0, .3)), PRETO, tom + (.12 if k % 2 else 0)), 5, 1)
                d.linha(m, meio + lado * (y + 2), W - m, meio + lado * (y + 2), PRETO, 3, .18)
        else:
            for k in range(int((meio - m) / 34) + 1, -1, -1):
                y = k * 34; x = m - 22 - (k % 2) * 22
                while x < W: cc = mix(mix(c, BRANCO if d.r.random() < .5 else PRETO, d.r.uniform(0, .22)), PRETO, tom); y0 = meio + lado * y; y1 = meio + lado * (y + 46); a, b = min(y0, y1), max(y0, y1); d.rr(x, a, 42, b - a, 12); d.linear(x, 0, x + 42, 0, mix(cc, BRANCO, .15), cc, mix(cc, PRETO, .3)); d.fim(mix(c, PRETO, .75), 3); x += 44
    d.g.restore(); d.rr(m - 6, meio - 13, W - 2 * m + 12, 26, 8); d.linear(0, meio - 13, 0, meio + 13, mix(c, BRANCO, .3), c, mix(c, PRETO, .5)); d.fim(ESC, 4); d.rr(m, m, W - 2 * m, H - 2 * m, 5); d.cor(ESC); d.g.set_line_width(5); d.g.stroke(); d.salvar(nome, 14, 7, 11)
telhado("telhado-de-palha", 5, 4, True, hx("#b8954f")); telhado("telhado-de-telha", 5, 4, False, hx("#a3492f")); telhado("telhado-de-ardosia", 5, 4, False, hx("#566270"))
def tenda(nome, c, c2):
    d = D(3, 3, 5); W = 600; m = 34; p = [(m, m), (W - m, m), (W - m, W - m), (m, W - m)]; o = (300, 300)
    for x, y in ((14, 14), (586, 14), (586, 586), (14, 586)): d.linha(x, y, 300 + (x - 300) * .8, 300 + (y - 300) * .8, hx("#cdb585"), 4, 1)
    for i, s in enumerate((.12, -.15, -.45, -.1)):
        a, b = p[i], p[(i + 1) % 4]
        for k in range(6): q = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); d.poli([q(k / 6), q((k + 1) / 6), o]); cc = c if k % 2 else c2; d.cor(mix(cc, BRANCO if s > 0 else PRETO, abs(s))); d.g.fill()
        d.poli([a, b, o]); d.cor(ESC, .85); d.g.set_line_width(5); d.g.stroke()
    d.circ(*o, 14); d.grad(*o, 14, MAD); d.fim(ESC, 4); d.salvar(nome, 14, 8, 12)
tenda("tenda-crua", hx("#cdbb90"), hx("#c2ae80")); tenda("tenda-listrada", hx("#a5362f"), hx("#e6d9b8"))
d = D(3, 1.5, 5); n = 12
for i in range(n): x = 14 + i * 47.4; d.g.new_path(); d.g.move_to(x, 14); d.g.line_to(x + 47.4, 14); d.g.line_to(x + 47.4, 250); d.g.arc(x + 23.7, 250, 23.7, 0, math.pi); d.g.close_path(); cc = hx("#2f6a5c") if i % 2 else hx("#e6d9b8"); d.linear(0, 14, 0, 274, mix(cc, PRETO, .3), cc, mix(cc, BRANCO, .15)); d.fim(ESC, 3)
d.tabua(10, 6, 576, 20, MADE); d.salvar("toldo", 13, 4, 14)
d = D(2, 3.4, 6)  # carroça, varais para cima
for x in (110, 266): d.tabua(x, 10, 20, 250, MADE, False)
for y in (300, 540):
    for x in (24, 344): d.rr(x, y - 62, 30, 124, 10); d.linear(x, 0, x + 30, 0, hx("#8f6440"), MADE, hx("#2e1d10")); d.fim(ESC, 4); [d.linha(x + 3, y + k, x + 27, y + k, ESC, 3, .5) for k in (-34, 0, 34)]
    d.tabua(50, y - 9, 298, 18, FERRO)
for i in range(7): d.tabua(66 + i * 38, 220, 38, 420, MAD, False)
[d.tabua(*p) for p in ((60, 214, 278, 20, MADE), (60, 630, 278, 20, MADE), (60, 214, 18, 436, MADE, False), (320, 214, 18, 436, MADE, False))]; d.salvar("carroca", 11, 6, 10)
