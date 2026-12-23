"""
kit de pixel art das molduras da foto (gera os png de public/novos/molduras/px-*.png).
cada moldura é uma tela S x S; a foto entra no "buraco" (quadrado ou redondo) e o desenho fica em volta.
regras de pixel art usadas aqui: contorno escuro puxado pra cor (nunca preto puro), 3 tons por cor
(brilho em cima/esquerda, base, sombra embaixo/direita) e um pixel branco de brilho nos enfeites.
"""
from PIL import Image
import math

Cor = tuple


def hexa(h: str) -> Cor:
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


class Tela:
    def __init__(self, S: int):
        self.S = S
        self.px: dict[tuple[int, int], Cor] = {}

    def set(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.S and 0 <= y < self.S and c is not None:
            self.px[(x, y)] = hexa(c) if isinstance(c, str) else c

    def tem(self, x, y):
        return (x, y) in self.px

    def apaga(self, x, y):
        self.px.pop((x, y), None)

    def camada(self):
        return Tela(self.S)

    def cola(self, outra: 'Tela'):
        self.px.update(outra.px)

    def contorno(self, cor, dentro=None, diagonais=False):
        """põe contorno em volta de tudo que está desenhado (só nos pixels vazios). dentro(x,y)=False pula aquele pixel"""
        viz = [(1, 0), (-1, 0), (0, 1), (0, -1)] + ([(1, 1), (1, -1), (-1, 1), (-1, -1)] if diagonais else [])
        novos = []
        for (x, y) in list(self.px):
            for dx, dy in viz:
                n = (x + dx, y + dy)
                if n not in self.px and 0 <= n[0] < self.S and 0 <= n[1] < self.S and (dentro is None or dentro(*n)):
                    novos.append(n)
        for n in novos:
            self.set(*n, cor)
        return self

    def sprite(self, grade: list[str], pal: dict, x0: int, y0: int, contorno=None, espelho=False):
        """desenha uma gradinha (cada letra uma cor da paleta, '.' vazio) com contorno próprio opcional"""
        c = self.camada()
        for y, linha in enumerate(grade):
            if espelho:
                linha = linha[::-1]
            for x, ch in enumerate(linha):
                if ch != '.' and ch in pal:
                    c.set(x0 + x, y0 + y, pal[ch])
        if contorno:
            c.contorno(contorno)
        self.cola(c)
        return self

    def png(self, caminho: str):
        im = Image.new('RGBA', (self.S, self.S), (0, 0, 0, 0))
        p = im.load()
        for (x, y), c in self.px.items():
            p[x, y] = c
        im.save(caminho)
        return im


def disco(t: Tela, cx, cy, r, cor):
    for y in range(int(cy - r - 1), int(cy + r + 2)):
        for x in range(int(cx - r - 1), int(cx + r + 2)):
            if (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r:
                t.set(x, y, cor)


def anel_quadrado(t: Tela, x0, y0, x1, y1, grossura, cor_fn):
    """faixa quadrada em volta do retângulo [x0,x1) x [y0,y1). cor_fn(x, y, d, lado) -> cor; d = 0 é o pixel colado no buraco"""
    for y in range(y0 - grossura, y1 + grossura):
        for x in range(x0 - grossura, x1 + grossura):
            if x0 <= x < x1 and y0 <= y < y1:
                continue
            d = max(x0 - x - 1, x - x1, y0 - y - 1, y - y1)
            lado = 'cima' if y < y0 and abs(y - y0) > max(x0 - x, x - x1 + 1) else 'baixo' if y >= y1 and abs(y - y1) >= max(x0 - x, x - x1 + 1) else 'esq' if x < x0 else 'dir' if x >= x1 else ('cima' if y < y0 else 'baixo')
            t.set(x, y, cor_fn(x, y, d, lado))


def buraco_pct(S, x0, y0, x1, y1):
    """o buraco em % da tela (x, y, largura, altura), pro novos.ts"""
    return [round(x0 / S * 100, 2), round(y0 / S * 100, 2), round((x1 - x0) / S * 100, 2), round((y1 - y0) / S * 100, 2)]


# enfeites prontos (paleta: letras maiúsculas = cores, b = brilho branco)
BRILHINHO = ['.Y.', 'YbY', '.Y.']
ESTRELA = ['..Y..', '..Y..', 'YYbYY', '.YYY.', '.Y.Y.']
BRILHO = ['...Y...', '...Y...', '..YYY..', 'YYYbYYY', '..YYY..', '...Y...', '...Y...']
CORACAO = ['.XX.XX.', 'XbXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...']
CORACAO_P = ['XX.XX', 'XXXXX', '.XXX.', '..X..']
