"""
molduras inspiradas nas referências do gemini (26/12): python3 ferramentas/molduras/gerar_v4.py [ids...]
gatinho, coraçõezinhos, jardim, moedinhas, lacinho, coroinha e coração.
(brilhinhos, nas nuvens, retícula e lacinho pastel continuam saindo do gerar.py)

tela de 80 x 80 (mais detalhe) e o buraco no mesmo lugar em todas: 54 x 54 no meio (13 a 67),
então a foto fica do mesmo tamanho. o coração tem o buraco em formato de coração.
"""
import math, os, sys, json
sys.path.insert(0, os.path.dirname(__file__))
from pixel import Tela, disco, anel_quadrado, buraco_pct

S = 80
SAIDA = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'novos', 'molduras')
X0, Y0, X1, Y1 = 13, 13, 67, 67
M = 40  # meio
molduras = {}


def salva(id_, t: Tela, extra=None):
    t.png(os.path.join(SAIDA, f'px-{id_}.png'))
    molduras[id_] = {'buraco': buraco_pct(S, X0, Y0, X1, Y1), 'redonda': False, **(extra or {})}


def sombreia(c: Tela, base, claro, escuro, contorno):
    """pinta uma camada de uma cor só com 3 tons (claro em cima/esquerda, escuro embaixo/direita) e contorno"""
    px = dict(c.px)
    for (x, y) in px:
        cima = (x, y - 1) not in px or (x - 1, y) not in px
        baixo = (x, y + 1) not in px or (x + 1, y) not in px
        c.set(x, y, claro if cima and not baixo else escuro if baixo and not cima else base)
    c.contorno(contorno)
    return c


def coracao_forma(cx, cy, r):
    """pixels de um coração centrado em (cx, cy) com 'raio' r"""
    out = []
    for y in range(int(cy - r * 1.4) - 1, int(cy + r * 1.4) + 2):
        for x in range(int(cx - r * 1.4) - 1, int(cx + r * 1.4) + 2):
            u = (x + 0.5 - cx) / r
            v = -(y + 0.5 - cy) / r + 0.25
            if (u * u + v * v - 1) ** 3 - u * u * v ** 3 <= 0:
                out.append((x, y))
    return out


def coracao(t: Tela, cx, cy, r, base='#FF7AA8', claro='#FFC2D8', escuro='#E04A82', contorno='#8A1F4A', brilho=True):
    c = t.camada()
    for p in coracao_forma(cx, cy, r):
        c.set(*p, base)
    sombreia(c, base, claro, escuro, contorno)
    if brilho and r >= 2.5:
        c.set(int(cx - r * 0.55), int(cy - r * 0.45), '#FFFFFF')
    t.cola(c)


def moeda(t: Tela, cx, cy, r):
    c = t.camada()
    disco(c, cx, cy, r, '#FFD24A')
    for (x, y) in list(c.px):
        d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
        if r - 2 < d <= r - 1:
            c.set(x, y, '#E3A21A')
        elif d > r - 1 and (y + 0.5 - cy) > 0:
            c.set(x, y, '#D08A12')
        elif d > r - 1:
            c.set(x, y, '#FFE98A')
    c.set(int(cx - r * 0.4), int(cy - r * 0.4), '#FFFFFF')
    c.contorno('#7A4E0C')
    t.cola(c)


def pilha(t: Tela, cx, base, n):
    """moedas empilhadas de lado (de baixo pra cima)"""
    for i in range(n):
        y = base - i * 2
        c = t.camada()
        for x in range(cx - 4, cx + 5):
            c.set(x, y, '#FFD24A')
            c.set(x, y + 1, '#D08A12')
        c.set(cx - 2, y, '#FFF6C2')
        c.contorno('#7A4E0C')
        t.cola(c)


def brilho(t: Tela, cx, cy, n=2, cor='#FFE27A'):
    for k in range(-n, n + 1):
        t.set(cx + k, cy, cor)
        t.set(cx, cy + k, cor)
    t.set(cx, cy, '#FFFFFF')


def bisel(fora, claro, base, escuro, dentro, g):
    def cor(x, y, d, lado):
        if d == g - 1:
            return fora
        if d == 0:
            return dentro
        if d == g - 2:
            return claro if lado in ('cima', 'esq') else escuro
        return base
    return cor


# laço grande (fitas caindo) e laço pequeno
LACO = [
    '..OOO.............OOO..',
    '.OLLLOO.........OOLLLO.',
    'OLbLLLLOO.....OOLLLLLLO',
    'OLbLLLLLLO...OLLLLLLLLO',
    'OLLLLLLLLLOOOLLLLLLLLSO',
    'OLLLLLLLLOKKKOLLLLLLSSO',
    'OLLLLLLLLOKbKOLLLLLSSSO',
    'OLLLLLLSSOKKKOSSLLSSSSO',
    '.OLLLSSSSOOOOOSSSSSSSO.',
    '..OOOOOOOOLLLOOOOOOOO..',
    '.........OLLSLO........',
    '........OLLSOSLO.......',
    '.......OLLSO.OSLO......',
    '.......OOOO...OOOO.....',
]
# coração desenhado pixel por pixel (fica mais bonito que o calculado nesse tamanho)
CORACAO_DES = [
    '.OOO...OOO.',
    'ORRRO.ORRRO',
    'ORbRROORRRO',
    'ORbRRRRRRRO',
    'ORRRRRRRRSO',
    '.ORRRRRRSO.',
    '..ORRRRSO..',
    '...ORRSO...',
    '....OSO....',
    '.....O.....',
]
# laço novo (fica apoiado em cima da moldura, sem fitas)
LACO_CIMA = [
    '.OOOO...........OOOO.',
    'OLLLLOO.......OOLLLLO',
    'OLbbLLLOO...OOLLLLLLO',
    'OLbLLLLLLOOOLLLLLLLLO',
    'OLLLLLLLLOKOLLLLLLLSO',
    'OLLLLLLLLOKOLLLLLLSSO',
    'OLLLLLLLOOOOOLLLLSSSO',
    'OLLLLSSOO...OOSSSSSSO',
    'OLLSSOO.......OOSSSSO',
    '.OOOO...........OOOO.',
]
# coroa simples (apoiada em cima da moldura)
COROA_CIMA = [
    '.O.....O.....O.',
    'OYO...OYO...OYO',
    'OYYO.OYYYO.OYYO',
    'OYYYOYYRYYOYYYO',
    'OYbYYYYYYYYYYSO',
    'OYYYYYYYYYYYSSO',
    'OOOOOOOOOOOOOOO',
]
LACINHO = [
    '.OO.....OO.',
    'OLLO...OLLO',
    'OLbLOOOLLLO',
    'OLLLOKOLLSO',
    'OLLSOOOSSSO',
    '.OO.....OO.',
]
ORELHA = [
    '.....O.....',
    '....OWO....',
    '...OWWWO...',
    '...OWPWO...',
    '..OWPPPWO..',
    '..OWPPPWO..',
    '.OWWPPPWWO.',
    'OWWWWWWWWWO',
]
PATA = ['.OOOOOOOOO.', 'OWWWWWWWWWO', 'OWPWWPWWPWO', 'OWWWWWWWWWO', 'OWWWPPPWWWO', 'OSWWPPPWWSO', '.OOOOOOOOO.']
ASA = ['.....OOO', '...OOWWO', '.OOWWWWO', 'OWWWWWSO', 'OWWWWSO.', '.OOSSO..', '...OO...']
COROA = [
    '....W.......W.......W....',
    '...OWO.....OWO.....OWO...',
    '...OYO.....OYO.....OYO...',
    '..OYYYO...OYYYO...OYYYO..',
    '..OYYYYO.OYYYYYO.OYYYYO..',
    '.OYYYYYYOYYYRYYYOYYYYYYO.',
    '.OYbYYYYYYYRRRYYYYYYYYSO.',
    'OYYYBYYYYYYYRYYYYYYYBYSSO',
    'OYYYYYYYYYYYYYYYYYYYYYSSO',
    'OOOOOOOOOOOOOOOOOOOOOOOOO',
    'OPPWPPPWPPPWPPPWPPPWPPPWO',
    'OOOOOOOOOOOOOOOOOOOOOOOOO',
]
COGUMELO = ['..OOOOO..', '.ORRWRRO.', 'ORWRRRWRO', 'ORRRRRRRO', '.OOWWWOO.', '..OWWWO..', '..OWSWO..', '..OOOOO..']
MARGARIDA = ['..W.W..', '.WWWWW.', 'WWWYWWW', '.WYYYW.', 'WWWYWWW', '.WWWWW.', '..W.W..']
ROSA = ['.OOOO.', 'ORRDRO', 'ODRRDO', 'ORDDRO', 'ORRRRO', '.OOOO.']
SINO = ['..O..', '.OBO.', 'OBBBO', 'OBBBO', 'OBOBO', '.O.O.']
FLORZINHA = ['.P.', 'PYP', '.P.']
FOLHA = ['..GG', '.GGG', 'GGD.', 'GD..']


# ---------------------------------------------------------------- gatinho: orelhinhas com lacinho no meio, bigodes e patinhas
def gatinho():
    t = Tela(S)
    g = 5
    anel_quadrado(t, X0, Y0, X1, Y1, g, bisel('#2E2A33', '#FFFFFF', '#FFFFFF', '#D9D2DE', '#5A5260', g))
    gato = {'O': '#2E2A33', 'W': '#FFFFFF', 'P': '#F7A9C0'}
    t.sprite(ORELHA, gato, 14, 1)
    t.sprite(ORELHA, gato, 55, 1)
    t.sprite(LACINHO, {'O': '#8A2E52', 'L': '#FF9EC4', 'S': '#E26A9A', 'b': '#FFFFFF', 'K': '#E26A9A'}, M - 5, 5)
    t.sprite(PATA, gato, 21, 68)
    t.sprite(PATA, gato, 48, 68)
    for dy, inc in [(-4, -1), (0, 0), (4, 1)]:
        for k in range(5):
            y = M + dy + (inc if k >= 3 else 0)
            t.set(5 - k, y, '#5A5260')
            t.set(74 + k, y, '#5A5260')
    salva('gatinho', t)


# ---------------------------------------------------------------- coraçõezinhos: poucos corações, um em cada canto e um com asinhas em cima
def coracoes():
    t = Tela(S)
    g = 4
    anel_quadrado(t, X0, Y0, X1, Y1, g, bisel('#8A2E52', '#FFE0EC', '#FFC2D8', '#F28AB6', '#C2507E', g))
    # poucos corações: um em cada canto e o coraçãozinho com asinhas no meio de cima
    cor = {'O': '#8A1F4A', 'R': '#FF7AA8', 'S': '#E04A82', 'b': '#FFFFFF'}
    for (x, y) in [(10, 10), (70, 10), (10, 70), (70, 70)]:
        t.sprite(CORACAO_DES, cor, x - 5, y - 5)
    asa = {'O': '#8A7AA8', 'W': '#FFFFFF', 'S': '#D6E6F8'}
    t.sprite(ASA, asa, M - 13, 3)
    t.sprite([l[::-1] for l in ASA], asa, M + 5, 3)
    t.sprite(CORACAO_DES, cor, M - 5, 3)
    salva('coracoes', t)


# ---------------------------------------------------------------- jardim: moldura de madeira com cipó, flores, cogumelos e grama
def flores():
    t = Tela(S)
    g = 5
    anel_quadrado(t, X0, Y0, X1, Y1, g, bisel('#4A2E1A', '#C79A68', '#A8774A', '#7A4E2A', '#5A3A22', g))
    # cipó em cima da madeira (no meio da borda), ondulando
    cipo = t.camada()
    mid = 2.5
    pts = []
    for i in range(X0 - 5, X1 + 5):
        k = i - X0
        o = math.sin(k / 3.2) * 1.6
        pts += [(i, round(Y0 - mid + o)), (i, round(Y1 + mid - 1 - o)), (round(X0 - mid + o), i), (round(X1 + mid - 1 - o), i)]
    for (x, y) in pts:
        cipo.set(x, y, '#5FAE4A')
    t.cola(cipo)
    # folhas presas no cipó, alternando pra fora e pra dentro da borda
    verde = {'G': '#7CC45E', 'D': '#3E7A2A'}
    for i, x in enumerate(range(19, 62, 7)):
        t.sprite(FOLHA, verde, x, 5 if i % 2 else 8, contorno='#2E5A1F', espelho=bool(i % 2))
    for i, y in enumerate(range(19, 62, 8)):
        t.sprite(FOLHA, verde, 4 if i % 2 else 7, y, contorno='#2E5A1F', espelho=bool(i % 2))
        t.sprite(FOLHA, verde, 69 if i % 2 else 72, y + 3, contorno='#2E5A1F', espelho=not (i % 2))
    branca = {'W': '#FFFFFF', 'Y': '#FFD84D'}
    # canto de cima à esquerda: margarida + florzinha amarela; à direita: rosa + florzinha rosa
    t.sprite(MARGARIDA, branca, 4, 4, contorno='#6A6A7A')
    t.sprite(FLORZINHA, {'P': '#FFE27A', 'Y': '#F28A3A'}, 12, 2, contorno='#7A5212')
    t.sprite(ROSA, {'O': '#8A1F3A', 'R': '#FF8FB0', 'D': '#E0507E'}, 69, 4)
    t.sprite(FLORZINHA, {'P': '#F9A8C9', 'Y': '#FFE27A'}, 64, 2, contorno='#7A2E52')
    # florzinhas no meio de cima e sininhos azuis pendurados nos lados
    t.sprite(FLORZINHA, {'P': '#F9A8C9', 'Y': '#FFE27A'}, M - 1, 8, contorno='#7A2E52')
    t.sprite(SINO, {'O': '#3A4A8A', 'B': '#8CB6F2'}, 9, 34)
    t.sprite(SINO, {'O': '#3A4A8A', 'B': '#8CB6F2'}, 66, 44)
    t.sprite(FLORZINHA, {'P': '#FFE27A', 'Y': '#F28A3A'}, 68, 26, contorno='#7A5212')
    t.sprite(FLORZINHA, {'P': '#9CC9F2', 'Y': '#FFE27A'}, 9, 54, contorno='#2E4A7A')
    # grama na beirada de baixo, com cogumelos e uma margarida
    for x in range(X0 - 6, X1 + 6):
        h = 3 + (x * 7) % 3
        for k in range(h):
            t.set(x, 77 - k, '#6CC45A' if k < h - 1 else '#9BE07A')
        t.set(x, 78, '#3E7A2A')
    t.sprite(COGUMELO, {'O': '#6A1A1A', 'R': '#F0505A', 'W': '#FFF6EC', 'S': '#E8D8C8'}, 58, 67)
    t.sprite(COGUMELO, {'O': '#6A1A1A', 'R': '#F0505A', 'W': '#FFF6EC', 'S': '#E8D8C8'}, 13, 68)
    t.sprite(MARGARIDA, branca, 36, 70, contorno='#6A6A7A')
    t.sprite(FLORZINHA, {'P': '#F9A8C9', 'Y': '#FFE27A'}, 26, 72, contorno='#7A2E52')
    t.sprite(FLORZINHA, {'P': '#FFE27A', 'Y': '#F28A3A'}, 48, 72, contorno='#7A5212')
    salva('flores', t)


# ---------------------------------------------------------------- moedinhas: moldura de ouro, moedas nos cantos e pilhas embaixo
def moedas():
    t = Tela(S)
    g = 6
    anel_quadrado(t, X0, Y0, X1, Y1, g, bisel('#7A4E0C', '#FFE98A', '#FFD24A', '#D99A16', '#8A5A10', g))
    for p in range(X0 + 3, X1 - 2, 5):
        for (x, y) in [(p, Y0 - 3), (p, Y1 + 2), (X0 - 3, p), (X1 + 2, p)]:
            t.set(x, y, '#FFF6C2')
    for (x, y) in [(10, 10), (70, 10)]:
        moeda(t, x, y, 5.5)
    for (x, y) in [(10, 40), (70, 40)]:
        moeda(t, x, y, 3.5)
    pilha(t, 9, 76, 4)
    pilha(t, 18, 77, 2)
    pilha(t, 71, 76, 4)
    pilha(t, 62, 77, 2)
    moeda(t, M, 72, 4.5)
    for (x, y) in [(25, 5), (55, 5), (4, 25), (76, 25), (M, 4)]:
        brilho(t, x, y, 2 if (x, y) == (M, 4) else 1)
    salva('moedas', t)


# ---------------------------------------------------------------- lacinho: moldura rosa de uma cor só e um laço em cima
def laco():
    t = Tela(S)
    g = 4
    anel_quadrado(t, X0, Y0, X1, Y1, g, bisel('#8A2E52', '#FFD0E0', '#F7A9C8', '#E87AA6', '#C2507E', g))
    # o laço fica todo acima da moldura: a última linha dele encosta no contorno de cima
    no_topo = Y0 - g - len(LACO_CIMA)
    t.sprite(LACO_CIMA, {'O': '#8A2E52', 'L': '#FF9EC4', 'S': '#E26A9A', 'b': '#FFFFFF', 'K': '#F07AA6'}, M - 10, no_topo + 1)
    salva('laco', t)


# ---------------------------------------------------------------- coroinha: moldura dourada lisa e uma coroa em cima
def coroa():
    t = Tela(S)
    g = 4
    anel_quadrado(t, X0, Y0, X1, Y1, g, bisel('#6E4A0E', '#FFE98A', '#FFD24A', '#D99A16', '#8A5A10', g))
    no_topo = Y0 - g - len(COROA_CIMA)
    t.sprite(COROA_CIMA, {'O': '#6E4A0E', 'Y': '#FFD24A', 'S': '#E3A21A', 'b': '#FFFBE0', 'R': '#F04A6A'}, M - 7, no_topo + 1)
    salva('coroa', t)


# ---------------------------------------------------------------- coração: moldura em formato de coração, com renda e laço
def _curva_coracao(cx, cy, esc, n=400):
    """a linha do coração (a de sempre: x = 16 sen³t, y = 13 cos t − 5 cos 2t − 2 cos 3t − cos 4t)"""
    pts = []
    for k in range(n):
        u = 2 * math.pi * k / n
        x = 16 * math.sin(u) ** 3
        y = 13 * math.cos(u) - 5 * math.cos(2 * u) - 2 * math.cos(3 * u) - math.cos(4 * u)
        pts.append((cx + x * esc, cy - y * esc))
    return pts


def _distancia(px, py, pts):
    """distância com sinal até a linha (negativa = dentro do coração)"""
    melhor = 1e9
    dentro = False
    for i in range(len(pts)):
        (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % len(pts)]
        if (y1 > py) != (y2 > py) and px < x1 + (py - y1) * (x2 - x1) / (y2 - y1):
            dentro = not dentro
        vx, vy = x2 - x1, y2 - y1
        L = vx * vx + vy * vy or 1
        t = max(0, min(1, ((px - x1) * vx + (py - y1) * vy) / L))
        melhor = min(melhor, math.hypot(px - x1 - t * vx, py - y1 - t * vy))
    return -melhor if dentro else melhor


def coracao_moldura():
    """só o formato de coração: borda rosa lisa, da mesma largura em volta toda, com contorno escuro. sem enfeite."""
    t = Tela(S)
    esc = 1.95  # o coração tem 32 de largura: 32 x 1,95 = 62 px de buraco
    pts = _curva_coracao(0, 0, esc)
    # centraliza (com a borda) na tela
    xs_ = [x for x, _ in pts]
    ys_ = [y for _, y in pts]
    ox = S / 2 - (max(xs_) + min(xs_)) / 2
    oy = S / 2 - (max(ys_) + min(ys_)) / 2
    pts = [(x + ox, y + oy) for (x, y) in pts]
    buraco = set()
    for y in range(S):
        for x in range(S):
            d = _distancia(x + 0.5, y + 0.5, pts)
            if d < 0.5:
                buraco.add((x, y))  # a foto vai até aqui (a linha de dentro cobre a beirada)
            if -0.5 <= d < 0.5:
                t.set(x, y, '#8A2E52')  # linha fininha colada na foto
            elif 0.5 <= d < 3.5:
                t.set(x, y, '#FF9EC4')  # borda rosa lisa
            elif 3.5 <= d < 4.5:
                t.set(x, y, '#8A2E52')  # contorno de fora
    # no bico de cima a linha de dentro forma um risquinho descendo: o que tem foto dos dois lados vira foto
    for y in range(S):
        x = 0
        while x < S:
            if (x, y) in t.px:
                ini = x
                while x < S and (x, y) in t.px:
                    x += 1
                vazio = lambda q: (q, y) in buraco and (q, y) not in t.px
                if x - ini <= 2 and vazio(ini - 1) and vazio(x):
                    for q in range(ini, x):
                        t.apaga(q, y)
            else:
                x += 1
    xs = [x for x, _ in buraco]
    ys = [y for _, y in buraco]
    bx0, by0, bx1, by1 = min(xs), min(ys), max(xs) + 1, max(ys) + 1
    # a foto é quadrada: um quadrado que cobre o coração inteiro, com uma máscara no formato do buraco
    L = max(bx1 - bx0, by1 - by0)
    qx0, qy0 = (bx0 + bx1 - L) // 2, (by0 + by1 - L) // 2
    from PIL import Image
    masc = Image.new('RGBA', (L, L), (0, 0, 0, 0))
    mp = masc.load()
    for (x, y) in buraco:
        if 0 <= x - qx0 < L and 0 <= y - qy0 < L:
            mp[x - qx0, y - qy0] = (0, 0, 0, 255)
    masc.save(os.path.join(SAIDA, 'px-coracao-mascara.png'))
    t.png(os.path.join(SAIDA, 'px-coracao.png'))
    molduras['coracao'] = {'buraco': buraco_pct(S, qx0, qy0, qx0 + L, qy0 + L), 'redonda': False, 'mascara': 'molduras/px-coracao-mascara.png'}


TODAS = ['gatinho', 'coracoes', 'flores', 'moedas', 'laco', 'coroa', 'coracao_moldura']

if __name__ == '__main__':
    for q in sys.argv[1:] or TODAS:
        globals()[q]()
    print(json.dumps(molduras))
