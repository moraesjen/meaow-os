"""
molduras inspiradas nas referências do gemini (26/12): python3 ferramentas/molduras/gerar_v4.py [ids...]
gatinho, coraçõezinhos, jardim, moedinhas, lacinho, coroinha e coração.
(brilhinhos, nas nuvens, retícula e lacinho pastel continuam saindo do gerar.py)

tela de 80 x 80 (mais detalhe) e o buraco no mesmo lugar em todas: 54 x 54 no meio (13 a 67),
então a foto fica do mesmo tamanho. o coração tem o buraco em formato de coração.
"""
import math, os, sys, json
sys.path.insert(0, os.path.dirname(__file__))
from pixel import Tela, disco, anel_quadrado, buraco_pct, hexa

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


# ---------------------------------------------------------------- coraçõezinhos: gatinho redondo (orelhas, bigodes, patinhas e bolhas com coração)
PATINHA = [
    '...OOOOO...',
    '.OOWWWWWOO.',
    'OWWPWPWPWWO',
    'OWWWWWWWWWO',
    'OWWWPPPWWWO',
    'OWWPPPPPWWO',
    'OWWWPPPWWWO',
    '.OWWWWWWWO.',
    '..OOOOOOO..',
]
BRACO = '.OWWWWWWWO.'
MINI_CORACAO = ['PP.PP', 'PPPPP', '.PPP.', '..P..']
ESTRELINHA = ['.Y.', 'YYY', '.Y.']


def _poligono(pts, x, y):
    dentro = False
    for i in range(len(pts)):
        (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % len(pts)]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            dentro = not dentro
    return dentro


def coracoes():
    """"adesivo de gatinho": aro redondo creme (cor neutra), orelhinhas, bigodes e patinhas apoiadas no aro. simétrico."""
    t = Tela(S)
    cx, cy, rb, ra = 40, 40, 24, 28  # meio, raio do buraco, raio de fora do aro
    creme, contorno, rosa = '#FFF7EC', '#7A6A62', '#F4A9BA'
    def em(x, y, r):
        return (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r
    buraco = {(x, y) for y in range(S) for x in range(S) if em(x, y, rb)}
    corpo = {(x, y) for y in range(S) for x in range(S) if em(x, y, ra)} - buraco
    # orelhas: triângulos pontudos pra cima, um de cada lado (espelhados)
    orelhas_rosa = set()
    for lado in (-1, 1):
        def ponto(ang, r):
            a = math.radians(ang)
            return (cx + lado * r * math.cos(a), cy - r * math.sin(a))
        base1, base2 = ponto(100, ra - 2), ponto(142, ra - 2)
        ponta = (cx + lado * (-23), 4.5)
        p1, p2 = ponto(108, ra - 1), ponto(134, ra - 1)
        p3 = (cx + lado * (-21.5), 9.5)
        for y in range(S):
            for x in range(S):
                if _poligono([base1, ponta, base2], x + 0.5, y + 0.5) and (x, y) not in buraco:
                    corpo.add((x, y))
                if _poligono([p1, p3, p2], x + 0.5, y + 0.5):
                    orelhas_rosa.add((x, y))
    c = t.camada()
    for p in corpo:
        c.set(*p, rosa if p in orelhas_rosa else creme)
    c.contorno(contorno, dentro=lambda x, y: (x, y) not in buraco)
    # linha fininha colada na foto
    for (x, y) in list(buraco):
        if any(n in corpo for n in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]):
            c.set(x, y, contorno)
    t.cola(c)
    # bigodes: dois risquinhos retos de cada lado, centrados na altura do meio da foto
    for y in (cy - 2, cy + 2):
        for k in range(7):
            t.set(2 + k, y, contorno)
            t.set(S - 3 - k, y, contorno)
    # patinhas apoiadas no aro, embaixo dos dois lados (sem encostar na foto)
    pal = {'O': contorno, 'W': '#FFFFFF', 'P': rosa}
    w = len(PATINHA[0])
    # o mais pra cima possível sem cobrir a foto
    for dx, y0 in [(dx, y0) for y0 in range(52, 66) for dx in (19, 20, 21)]:
        xs0 = (cx - dx - w // 2, cx + dx - w // 2)
        cobre = any((x0 + i, y0 + j) in buraco for x0 in xs0 for j, l in enumerate(PATINHA) for i, ch in enumerate(l) if ch != '.')
        if not cobre:
            break
    for x0 in xs0:
        t.sprite(PATINHA, pal, x0, y0)
    # centraliza o desenho todo na vertical (orelhas em cima, patinhas embaixo)
    ys = [y for (_, y) in t.px]
    desce = (S - 1 - max(ys) - min(ys)) // 2
    t.px = {(x, y + desce): c for (x, y), c in t.px.items()}
    x0, y0 = cx - rb, cy - rb + desce
    t.png(os.path.join(SAIDA, 'px-coracoes.png'))
    molduras['coracoes'] = {'buraco': buraco_pct(S, x0, y0, x0 + 2 * rb, y0 + 2 * rb), 'redonda': True}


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
def _dentro_coracao(px, py, cx, topo, R):
    """coração de pixel art "normal": duas bolinhas em cima e lados retos em diagonal (45°) até a ponta"""
    d = 0.8 * R  # as bolinhas se encostam um pouco: o "v" de cima não fica fundo demais
    c = topo + R
    for sx in (-1, 1):
        if (px - (cx + sx * d)) ** 2 + (py - c) ** 2 <= R * R:
            return True
    # parte de baixo: entre as diagonais que saem tangentes às bolinhas e se encontram na ponta
    ponta = c + d + R * math.sqrt(2)
    tangente = c + R / math.sqrt(2)  # altura onde a diagonal encosta na bolinha
    if c <= py < tangente:
        return abs(px - cx) <= d  # o meio, entre as duas bolinhas
    if tangente <= py <= ponta:
        return abs(px - cx) <= ponta - py  # a 45°: a meia largura diminui 1 por linha
    return False


def coracao_moldura(janela='redonda'):
    """coração de renda grande, com a foto inteira no meio (janela 'inteira' = quadrada, 'redonda' = redonda).
    beirada ondulada, furinhos de renda, renda fininha em volta da foto e lacinho rosa claro em cima."""
    t = Tela(S)
    R = 21.5
    alto = R + 0.8 * R + R * math.sqrt(2)
    topo = (S - alto) / 2
    cx = S / 2
    cheio = {(x, y) for y in range(S) for x in range(S) if _dentro_coracao(x + 0.5, y + 0.5, cx, topo, R)}
    for _ in range(2):
        cheio = {(x, y) for (x, y) in cheio if sum(n in cheio for n in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]) >= 2}
    folga = [(i, j) for i in range(-4, 5) for j in range(-4, 5) if i * i + j * j <= 16]
    def cabe(conj):
        return all((x + i, y + j) in cheio for (x, y) in conj for (i, j) in folga)
    # a maior janela que cabe no coração com 4 px de renda em volta
    if janela == 'inteira':
        for lado in range(50, 20, -1):
            x0 = int(cx - lado / 2)
            achou = next((y0 for y0 in range(S - lado) if cabe({(x, y) for x in range(x0, x0 + lado) for y in range(y0, y0 + lado)})), None)
            if achou is not None:
                y0 = achou
                buraco = {(x, y) for x in range(x0, x0 + lado) for y in range(y0, y0 + lado)}
                break
    else:
        for r in range(30, 10, -1):
            achou = None
            for cy in range(10, 70):
                circ = {(x, y) for x in range(S) for y in range(S) if (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r}
                if cabe(circ):
                    achou = circ
                    break
            if achou:
                buraco = achou
                x0, y0, lado = int(cx - r), cy - r, 2 * r
                break
    # beirada ondulada: bolinhas em volta da borda do coração
    borda = [(x, y) for (x, y) in cheio if any(n not in cheio for n in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])]
    my = sum(y for _, y in cheio) / len(cheio)
    borda.sort(key=lambda p: math.atan2(p[1] + 0.5 - my, p[0] + 0.5 - cx))
    corpo = set(cheio)
    andou, ult = 99.0, None
    for p in borda:
        if ult is not None:
            andou += math.hypot(p[0] - ult[0], p[1] - ult[1])
        if andou >= 5:
            for y in range(p[1] - 3, p[1] + 4):
                for x in range(p[0] - 3, p[0] + 4):
                    if (x - p[0]) ** 2 + (y - p[1]) ** 2 <= 6.5 and 0 <= x < S and 0 <= y < S:
                        corpo.add((x, y))
            andou = 0.0
        ult = p
    corpo -= buraco
    beira = [(x, y) for (x, y) in buraco if any(n not in buraco for n in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])]
    c = t.camada()
    for (x, y) in corpo:
        d = min(math.hypot(x - bx, y - by) for (bx, by) in beira)
        cor = '#FFFFFF'
        if d <= 1.5:
            cor = '#D9CCD5'  # renda fininha em volta da foto
        elif d <= 2.5 and (x + y) % 3 == 0:
            cor = '#E6DCE2'  # bolinhas da renda
        elif (x * 3 + y) % 11 == 0:
            cor = '#F1ECEF'  # furinhos do papel rendado
        c.set(x, y, cor)
    c.contorno('#A898A4', dentro=lambda x, y: (x, y) not in buraco)
    t.cola(c)
    t.sprite(LACINHO, {'O': '#C27A92', 'L': '#F9D3DE', 'S': '#F0B4C6', 'b': '#FFFFFF', 'K': '#F0B4C6'}, int(cx) - 5, y0 - 6)
    t.png(os.path.join(SAIDA, 'px-coracao.png'))
    molduras['coracao'] = {'buraco': buraco_pct(S, x0, y0, x0 + lado, y0 + lado), 'redonda': janela == 'redonda'}


def coracao_fofo():
    """coração no estilo do coelhinho: borda branca com faixa rosinha e linha rosa colada na foto,
    contorno rosa e o mesmo laço com pingente de coração. coração grande; a foto é recortada no coração."""
    t = Tela(S)
    contorno, rosa, rosinha, branco = '#C97A9A', '#F2A9C4', '#FBD3E2', '#FFF6FA'
    R = 19
    alto = R + 0.8 * R + R * math.sqrt(2)
    topo = (S - alto) / 2 + 1
    cx = S / 2
    buraco = {(x, y) for y in range(S) for x in range(S) if _dentro_coracao(x + 0.5, y + 0.5, cx, topo, R)}
    for _ in range(2):
        buraco = {(x, y) for (x, y) in buraco if sum(n in buraco for n in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]) >= 2}
    perto = [(i, j) for i in range(-4, 5) for j in range(-4, 5) if i * i + j * j <= 16]
    aro = {(x + i, y + j) for (x, y) in buraco for (i, j) in perto} - buraco
    perto2 = [(i, j) for i in range(-2, 3) for j in range(-2, 3) if i * i + j * j <= 4]
    meio = {(x + i, y + j) for (x, y) in buraco for (i, j) in perto2} - buraco
    c = t.camada()
    for p in aro:
        c.set(*p, rosinha if p in meio else branco)
    for (x, y) in meio:
        if any(n in buraco for n in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]):
            c.set(x, y, rosa)
    c.contorno(contorno, dentro=lambda x, y: (x, y) not in buraco)
    t.cola(c)
    # o laço do coelhinho, no "v" de cima do coração
    v = min(y for (x, y) in buraco if x in (39, 40))
    t.sprite(LACO_COELHO, {'O': contorno, 'W': rosinha, 'P': rosa, 'b': '#FFFFFF', 'K': '#E68AAE'}, int(cx) - 7, v - 7)
    xs = [x for x, _ in buraco]
    ys = [y for _, y in buraco]
    x0, y0 = min(xs), min(ys)
    L = max(xs) + 1 - x0
    from PIL import Image
    masc = Image.new('RGBA', (L, L), (0, 0, 0, 0))
    for (x, y) in buraco:
        if y - y0 < L:
            masc.putpixel((x - x0, y - y0), (0, 0, 0, 255))
    masc.save(os.path.join(SAIDA, 'px-coracao-mascara.png'))
    t.png(os.path.join(SAIDA, 'px-coracao.png'))
    molduras['coracao'] = {'buraco': buraco_pct(S, x0, y0, x0 + L, y0 + L), 'redonda': False, 'mascara': 'molduras/px-coracao-mascara.png'}


def coracao_quadrada():
    """coração: moldura quadrada lisa no estilo do coelhinho (branca, faixa rosinha e linha rosa) e um coraçãozinho em cada canto"""
    t = Tela(S)
    g = 4
    contorno, rosa, rosinha, branco = '#C97A9A', '#F2A9C4', '#FBD3E2', '#FFF6FA'
    anel_quadrado(t, X0, Y0, X1, Y1, g, lambda x, y, d, lado: [rosa, rosinha, branco, contorno][d])
    # um coraçãozinho em cada cantinho, com o meio dele em cima do canto da moldura
    mini = [
        '.OO.OO.',
        'ORROSRO',
        'ObRRRSO',
        'ORRRRSO',
        '.ORRSO.',
        '..OSO..',
        '...O...',
    ]
    cor = {'O': '#A33E6A', 'R': '#F27BA5', 'S': '#D9558A', 'b': '#FFFFFF'}
    for (x, y) in [(X0 - g, Y0 - g), (X1 + g - 1, Y0 - g), (X0 - g, Y1 + g - 1), (X1 + g - 1, Y1 + g - 1)]:
        t.sprite(mini, cor, x - 3, y - 3)
    t.png(os.path.join(SAIDA, 'px-coracao.png'))
    molduras['coracao'] = {'buraco': buraco_pct(S, X0, Y0, X1, Y1), 'redonda': False}


# ---------------------------------------------------------------- coelhinho: aro ondulado, orelhas de coelho (uma caída) e laço
LACO_COELHO = [
    '.OOO.......OOO.',
    'OWWWOO...OOWWWO',
    'OWbWWWOOOWWWWPO',
    'OWWWWWOKOWWWPPO',
    'OWWWPPOKOPPWPPO',
    '.OOPPOOOOOPPOO.',
    '...OO..OWO.OO..',
    '........O......',
]


def _elipse(x, y, cx, cy, rx, ry, ang):
    a = math.radians(ang)
    dx, dy = x - cx, y - cy
    u = dx * math.cos(a) + dy * math.sin(a)
    v = -dx * math.sin(a) + dy * math.cos(a)
    return (u / rx) ** 2 + (v / ry) ** 2 <= 1


def coelhinho():
    """aro com beirada ondulada (rosa e branco), orelha de pé e orelha caída, laço com pingente de coração"""
    t = Tela(S)
    cx, cy = 40, 48
    contorno, rosa, rosinha, branco = '#C97A9A', '#F2A9C4', '#FBD3E2', '#FFF6FA'
    n = 12
    def dentro_buraco(x, y):
        if (x - cx) ** 2 + (y - cy) ** 2 <= 19.5 ** 2:
            return True
        return any((x - (cx + 18.5 * math.cos(2 * math.pi * (k + 0.5) / n))) ** 2 + (y - (cy + 18.5 * math.sin(2 * math.pi * (k + 0.5) / n))) ** 2 <= 5.6 ** 2 for k in range(n))
    buraco = {(x, y) for y in range(S) for x in range(S) if dentro_buraco(x + 0.5, y + 0.5)}
    perto = [(i, j) for i in range(-4, 5) for j in range(-4, 5) if i * i + j * j <= 16]
    aro = {(x + i, y + j) for (x, y) in buraco for (i, j) in perto} - buraco
    perto2 = [(i, j) for i in range(-2, 3) for j in range(-2, 3) if i * i + j * j <= 4]
    meio = {(x + i, y + j) for (x, y) in buraco for (i, j) in perto2} - buraco
    # orelhas (atrás do aro): a da direita de pé, a da esquerda caída pro lado
    orelha, dentro_orelha = set(), set()
    for y in range(S):
        for x in range(S):
            px, py = x + 0.5, y + 0.5
            # igual à original: a da direita em pé (inclinada pra direita), a da esquerda caída na horizontal
            if _elipse(px, py, 54, 12, 6.2, 11.5, 15) or _elipse(px, py, 22, 14, 10.5, 6.5, 12):
                orelha.add((x, y))
            # rosinha: na da direita, o meio de baixo (com bolinhas); na da esquerda, só a base perto do laço
            if _elipse(px, py, 53.6, 14, 3.2, 7.5, 15) or _elipse(px, py, 28, 18, 4.2, 2.6, 12):
                dentro_orelha.add((x, y))
    c = t.camada()
    for p in orelha:
        c.set(*p, rosinha if p in dentro_orelha else branco)
    for p in dentro_orelha:
        if p[0] > 45 and (p[0] + 2 * p[1]) % 5 == 0 and p in orelha:
            c.set(*p, rosa)  # bolinhas na orelha de pé
    c.contorno(contorno)
    t.cola(c)
    c = t.camada()
    for p in aro:
        c.set(*p, rosinha if p in meio else branco)
    for (x, y) in meio:
        if any(n in buraco for n in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]):
            c.set(x, y, rosa)  # linha rosa colada na foto
    c.contorno(contorno, dentro=lambda x, y: (x, y) not in buraco)
    t.cola(c)
    t.sprite(LACO_COELHO, {'O': contorno, 'W': rosinha, 'P': rosa, 'b': '#FFFFFF', 'K': '#E68AAE'}, cx - 7, 19)
    # quadrado da foto em volta do buraco ondulado + máscara no formato do buraco
    xs = [x for x, _ in buraco]
    ys = [y for _, y in buraco]
    x0, y0 = min(xs), min(ys)
    L = max(max(xs) + 1 - x0, max(ys) + 1 - y0)
    from PIL import Image
    masc = Image.new('RGBA', (L, L), (0, 0, 0, 0))
    for (x, y) in buraco:
        masc.putpixel((x - x0, y - y0), (0, 0, 0, 255))
    masc.save(os.path.join(SAIDA, 'px-coelhinho-mascara.png'))
    t.png(os.path.join(SAIDA, 'px-coelhinho.png'))
    molduras['coelhinho'] = {'buraco': buraco_pct(S, x0, y0, x0 + L, y0 + L), 'redonda': False, 'mascara': 'molduras/px-coelhinho-mascara.png'}


TODAS = ['gatinho', 'coracoes', 'flores', 'moedas', 'laco', 'coroa', 'coracao_moldura']

if __name__ == '__main__':
    for q in sys.argv[1:] or TODAS:
        nome, _, arg = q.partition('=')
        globals()[nome](*([arg] if arg else []))
    print(json.dumps(molduras))
