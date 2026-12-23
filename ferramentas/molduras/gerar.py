"""
gera as molduras em pixel art: python3 ferramentas/molduras/gerar.py
saída: public/novos/molduras/px-<id>.png + o buraco de cada uma (copiar pro src/novos.ts)
"""
import math, os, sys, json
sys.path.insert(0, os.path.dirname(__file__))
from pixel import Tela, disco, anel_quadrado, buraco_pct, hexa, BRILHINHO, ESTRELA, BRILHO, CORACAO, CORACAO_P

S = 60
SAIDA = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'novos', 'molduras')
# buraco padrão: quadrado de 36 com mais espaço em cima (pros enfeites)
QX0, QY0, QX1, QY1 = 12, 15, 48, 51
# redondo: centro e raio
RCX, RCY, RR = 30, 33, 18

molduras = {}


def fora_do_redondo(x, y, r=RR):
    return (x + 0.5 - RCX) ** 2 + (y + 0.5 - RCY) ** 2 > r * r


def fora_do_quadrado(x, y):
    return not (QX0 <= x < QX1 and QY0 <= y < QY1)


def salva(id_, t: Tela, buraco, redonda):
    t.png(os.path.join(SAIDA, f'px-{id_}.png'))
    molduras[id_] = {'buraco': buraco, 'redonda': redonda}


# ---------------------------------------------------------------- nas nuvens
def bolota(t: Tela, cx, cy, r):
    """uma bolota de nuvem: branca, sombra azulada embaixo à direita e um risquinho de sombra na beirada de baixo"""
    for y in range(int(cy - r - 1), int(cy + r + 2)):
        for x in range(int(cx - r - 1), int(cx + r + 2)):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            d = math.hypot(dx, dy)
            if d > r:
                continue
            # a bolota de cima sempre cobre a de baixo: a beirada de baixo dela vira a linha que separa as duas
            if d > r - 1 and dy > r * 0.15:
                c = '#9DBBE3'
            elif math.hypot(dx + 1.6, dy + 1.8) > r - 0.4 and dy > -r * 0.2:
                c = '#D6E6F8'
            else:
                c = '#FFFFFF'
            t.set(x, y, c)


def nuvens():
    t = Tela(S)
    nuvem = t.camada()
    # coroa de bolotas em volta do buraco: de cima pra baixo (as de baixo ficam por cima, parece fofo)
    bolotas = []
    n = 14
    for k in range(n):
        a = k / n * 2 * math.pi - math.pi / 2
        r = 6.4 + 1.4 * math.sin(a * 2 + 0.7)
        bolotas.append((RCX + 22.5 * math.cos(a), RCY + 21.5 * math.sin(a), r))
    # nuvens extras: uma grande em cima à esquerda e uma embaixo à direita
    bolotas += [(11, 14, 6.0), (18, 9, 5.0), (49, 50, 6.0), (54, 44, 4.6), (42, 55, 4.8)]
    for cx, cy, r in sorted(bolotas, key=lambda b: b[1]):
        bolota(nuvem, cx, cy, r)
    for (x, y) in list(nuvem.px):
        if not fora_do_redondo(x, y, RR + 0.6):
            nuvem.apaga(x, y)
    t.cola(nuvem)
    t.contorno('#7393C4', dentro=lambda x, y: fora_do_redondo(x, y, RR + 0.6))
    # beiradinha azul clara colada na foto
    for y in range(S):
        for x in range(S):
            d = math.hypot(x + 0.5 - RCX, y + 0.5 - RCY)
            if RR < d <= RR + 1.1:
                t.set(x, y, '#A8CDF0')
    # estrelinhas e brilhos
    amarelo = {'Y': '#FFD95A', 'b': '#FFFFFF'}
    t.sprite(ESTRELA, amarelo, 46, 4, contorno='#C8962E')
    t.sprite(BRILHINHO, amarelo, 54, 22, contorno='#C8962E')
    t.sprite(BRILHINHO, amarelo, 2, 33, contorno='#C8962E')
    t.sprite(BRILHINHO, {'Y': '#FFB8D9', 'b': '#FFFFFF'}, 31, 1, contorno='#C77AA0')
    t.sprite(CORACAO_P, {'X': '#FFB8D9'}, 6, 50, contorno='#C77AA0')
    salva('nuvem', t, buraco_pct(S, RCX - RR, RCY - RR, RCX + RR, RCY + RR), True)


# ---------------------------------------------------------------- lacinho pastel (renda + arco-íris pastel + laço)
LACO = [
    '.OOO.........OOO.',
    'OLLLOO.....OOLLLO',
    'OLbLLLO...OLLLLLO',
    'OLLLLLLOOOLLLLLLO',
    'OLLLLLLOYOLLLLLSO',
    'OLLLLLOYbYOLLLSSO',
    'OLLLLSOYYYOSLSSSO',
    'OLLSSO.OOO.OSSSSO',
    '.OOOO.OLLLO.OOOO.',
    '.....OLLSLLO.....',
    '....OLLSOSLLO....',
    '....OOO...OOO....',
]


def pastel():
    t = Tela(S)
    arco = ['#FFB3C7', '#FFCBA4', '#FFF0A8', '#C9F2C7', '#B8E0FF', '#D9C4FF']
    # renda: bolinhas em volta, com furinho no meio
    renda = t.camada()
    n = 22
    for k in range(n):
        a = k / n * 2 * math.pi
        disco(renda, RCX + 23.5 * math.cos(a), RCY + 23.5 * math.sin(a), 3.4, '#FBD3E4')
    disco(renda, RCX, RCY, 23.5, '#FBD3E4')
    for k in range(n):
        a = (k + 0.5) / n * 2 * math.pi
        renda.set(RCX + 24.5 * math.cos(a), RCY + 24.5 * math.sin(a), '#FFFFFF')
    for (x, y) in list(renda.px):
        if not renda.tem(x, y + 1):
            renda.set(x, y, '#F2A7C6')
    for (x, y) in list(renda.px):
        if not fora_do_redondo(x, y, RR + 4):
            renda.apaga(x, y)
    t.cola(renda)
    # faixa branquinha + arco-íris pastel colado na foto
    for y in range(S):
        for x in range(S):
            d = math.hypot(x + 0.5 - RCX, y + 0.5 - RCY)
            if RR < d <= RR + 2.6:
                ang = (math.degrees(math.atan2(y + 0.5 - RCY, x + 0.5 - RCX)) + 90) % 360
                t.set(x, y, arco[int(ang / 60) % 6])
            elif RR + 2.6 < d <= RR + 4:
                t.set(x, y, '#FFFFFF')
    # brilhinhos no arco-íris
    for k in range(8):
        a = k / 8 * 2 * math.pi + 0.3
        t.set(RCX + (RR + 1.3) * math.cos(a), RCY + (RR + 1.3) * math.sin(a), '#FFFFFF')
    t.contorno('#D27FA6', dentro=lambda x, y: fora_do_redondo(x, y, RR))
    # laço lilás em cima, com estrelinha
    t.sprite(LACO, {'O': '#8E6CC0', 'L': '#D9C4FF', 'S': '#B79CEB', 'b': '#FFFFFF', 'Y': '#FFE27A'}, RCX - 8, 3)
    t.sprite(CORACAO_P, {'X': '#FF9EC4'}, 4, 46, contorno='#C2507E')
    t.sprite(CORACAO_P, {'X': '#FF9EC4'}, 51, 46, contorno='#C2507E')
    salva('lacinho', t, buraco_pct(S, RCX - RR, RCY - RR, RCX + RR, RCY + RR), True)


# ---------------------------------------------------------------- moedinhas (moldura dourada + pilha de moedas)
MOEDA = [
    '..OOOOO..',
    '.OYYYYYO.',
    'OYbYYYYYO',
    'OYYYDYYYO',
    'OYYDYDYYO',
    'OYYYDYYSO',
    'OYYYYYSSO',
    '.OYSSSSO.',
    '..OOOOO..',
]
MOEDA_LADO = [
    '.OOOOOOOOO.',
    'OYYbYYYYYYO',
    'OSSSSSSSSSO',
    '.OOOOOOOOO.',
]
OURO = {'O': '#7A4E0C', 'Y': '#FFD24A', 'b': '#FFFBE0', 'D': '#E3A21A', 'S': '#E3A21A'}


def moedas():
    t = Tela(S)

    def ouro(x, y, d, lado):
        if d == 4:
            return '#7A4E0C'  # contorno de fora
        if d == 0:
            return '#8A5A10'  # filete de dentro
        if d == 2 and (x + y) % 4 == 0:
            return '#FFF6C2'  # pontinhos em relevo
        if lado in ('cima', 'esq'):
            return '#FFE98A' if d == 3 else '#FFD24A'
        return '#D99A16' if d == 3 else '#F2BE3A'
    anel_quadrado(t, QX0, QY0, QX1, QY1, 5, ouro)
    # pedrinhas verdes no meio de cada lado
    for (x, y) in [((QX0 + QX1) // 2 - 1, QY0 - 4), ((QX0 + QX1) // 2 - 1, QY1 + 1), (QX0 - 4, (QY0 + QY1) // 2 - 1), (QX1 + 1, (QY0 + QY1) // 2 - 1)]:
        t.sprite(['GG', 'GD'], {'G': '#6FE0A0', 'D': '#2FA06A'}, x, y)
        t.set(x, y, '#E8FFF2')
    # moedas grandes presas nos cantos de cima
    t.sprite(MOEDA, OURO, QX0 - 8, QY0 - 9)
    t.sprite(MOEDA, OURO, QX1 - 1, QY0 - 9)
    # pilha de moedas embaixo à direita e um montinho embaixo à esquerda
    for (x, y) in [(46, 55), (47, 52), (45, 49), (46, 46)]:
        t.sprite(MOEDA_LADO, OURO, x, y)
    t.sprite(MOEDA, OURO, 50, 38)
    for (x, y) in [(2, 55), (3, 52)]:
        t.sprite(MOEDA_LADO, OURO, x, y)
    # brilhos em cima
    t.sprite(BRILHO, {'Y': '#FFE27A', 'b': '#FFFFFF'}, 26, 1, contorno='#B07A12')
    t.sprite(BRILHINHO, {'Y': '#FFE27A', 'b': '#FFFFFF'}, 18, 4, contorno='#B07A12')
    t.sprite(BRILHINHO, {'Y': '#FFE27A', 'b': '#FFFFFF'}, 39, 4, contorno='#B07A12')
    salva('moedas', t, buraco_pct(S, QX0, QY0, QX1, QY1), False)


# ---------------------------------------------------------------- peças maiores
COROA = [
    '..W.....W.....W..',
    '.OWO...OWO...OWO.',
    '.OYO...OYO...OYO.',
    'OYYYO.OYYYO.OYYYO',
    'OYYYYOYYYYYOYYYYO',
    'OYbYYYYYRYYYYYYYO',
    'OYYYYYYRRRYYYYYSO',
    'OYYBYYYYRYYYYBYSO',
    'OYYYYYYYYYYYYYSSO',
    'OOOOOOOOOOOOOOOOO',
    'OPPPPPPPPPPPPPPPO',
    'OOOOOOOOOOOOOOOOO',
]
CORACAO_G = [
    '..OOO...OOO..',
    '.ORRRO.ORRRO.',
    'ORbbRRORRRRRO',
    'ORbRRRRRRRRRO',
    'ORRRRRRRRRRSO',
    'ORRRRRRRRRRSO',
    '.ORRRRRRRRSO.',
    '..ORRRRRRSO..',
    '...ORRRRSO...',
    '....ORRSO....',
    '.....OSO.....',
    '......O......',
]
ORELHA = [
    '....O....',
    '...OWO...',
    '...OWO...',
    '..OWPWO..',
    '..OWPWO..',
    '.OWPPPWO.',
    '.OWPPPWO.',
    'OWWWWWWWO',
]
PATA = [
    '.OOOOOOO.',
    'OWWWWWWWO',
    'OWPWPWPWO',
    'OWWWWWWWO',
    'OWWPPPWWO',
    'OSWPPPWSO',
    '.OOOOOOO.',
]
FLOR = ['..PPP..', '.PbPPP.', 'PPPYPPP', 'PPYYYPP', 'PPPYPPS', '.PPPPS.', '..PSS..']
FLORZINHA = ['.P.', 'PYP', '.P.']
FOLHA = ['..GG', '.GGG', 'GGD.', 'GD..']
LUA = ['..YYY..', '.YYb...', 'YYY....', 'YYY....', 'YYY....', '.YYY...', '..YYYY.']
ESTRELA_G = ['....Y....', '....Y....', '...YYY...', 'YYYYbYYYY', '.YYYYYYY.', '..YYYYY..', '..YY.YY..', '.YY...YY.', '.Y.....Y.']
BOTAO_MIN = ['OOOOO', 'OWWWO', 'OWWWO', 'OKKKO', 'OOOOO']
BOTAO_MAX = ['OOOOO', 'OKKKO', 'OKWKO', 'OKKKO', 'OOOOO']
BOTAO_X = ['OOOOO', 'OKWKO', 'OWKWO', 'OKWKO', 'OOOOO']


def bisel(claro, base, escuro, fora, dentro):
    """moldura com relevo: claro em cima/esquerda, escuro embaixo/direita, contorno fora e filete dentro"""
    def cor(x, y, d, lado, g=4):
        if d == g - 1:
            return fora
        if d == 0:
            return dentro
        return claro if lado in ('cima', 'esq') and d == g - 2 else escuro if lado in ('baixo', 'dir') and d == g - 2 else base
    return cor


# ---------------------------------------------------------------- lacinho (xadrezinho rosa + laço grande)
def laco():
    t = Tela(S)

    def xadrez(x, y, d, lado):
        if d == 4:
            return '#8A2E52'
        if d == 0:
            return '#C2507E'
        h, v = (y // 2) % 2, (x // 2) % 2
        return '#F07AA6' if h and v else '#F7B6D2' if h or v else '#FFFFFF'
    anel_quadrado(t, QX0, QY0, QX1, QY1, 5, xadrez)
    rosa = {'O': '#8A2E52', 'L': '#FF9EC4', 'S': '#E26A9A', 'b': '#FFFFFF', 'Y': '#FFFFFF'}
    t.sprite(LACO_G, rosa, RCX - 10, 1)
    t.sprite(CORACAO_P, {'X': '#FF9EC4'}, 4, 53, contorno='#8A2E52')
    t.sprite(CORACAO_P, {'X': '#FF9EC4'}, 51, 53, contorno='#8A2E52')
    salva('laco', t, buraco_pct(S, QX0, QY0, QX1, QY1), False)


LACO_G = [
    '.OOOO.............OOOO.',
    'OLLLLOO.........OOLLLLO',
    'OLbLLLLOO.....OOLLLLLLO',
    'OLbLLLLLLO...OLLLLLLLLO',
    'OLLLLLLLLLOOOLLLLLLLLSO',
    'OLLLLLLLLOLLLOLLLLLLSSO',
    'OLLLLLLLLOLbLOLLLLLSSSO',
    'OLLLLLLSSOLLSOSSLLSSSSO',
    '.OLLLSSSSOLSSOSSSSSSSO.',
    '..OOOOOOOOOOOOOOOOOOO..',
    '.......OLLSOLLSO.......',
    '......OLLSO.OLLSO......',
    '.....OLLSO...OLLSO.....',
    '.....OOOO.....OOOO.....',
]


# ---------------------------------------------------------------- coroinha (ouro + veludo + coroa)
def coroa():
    t = Tela(S)

    def real(x, y, d, lado):
        if d == 5:
            return '#6E4A0E'
        if d == 4:
            return '#FFE98A' if lado in ('cima', 'esq') else '#E3A21A'
        if d == 3:
            return '#FFD24A'
        if d in (1, 2):
            return '#C8325A' if (x + y) % 5 else '#F7D2DC'  # veludo com pontinho
        return '#6E1A32'
    anel_quadrado(t, QX0, QY0, QX1, QY1, 6, real)
    # pedras nos cantos
    joia = {'G': '#5EB6F2', 'D': '#2E78B8', 'b': '#FFFFFF'}
    for (x, y) in [(QX0 - 6, QY0 - 6), (QX1 + 2, QY0 - 6), (QX0 - 6, QY1 + 2), (QX1 + 2, QY1 + 2)]:
        t.sprite(['.GG.', 'GbGG', 'GGGD', '.GD.'], joia, x, y, contorno='#6E4A0E')
    pal = {'O': '#6E4A0E', 'Y': '#FFD24A', 'S': '#E3A21A', 'b': '#FFFBE0', 'W': '#FFFFFF', 'R': '#F04A6A', 'B': '#5EB6F2', 'P': '#C8325A'}
    t.sprite(COROA, pal, RCX - 8, 0)
    t.sprite(BRILHINHO, {'Y': '#FFE27A', 'b': '#FFFFFF'}, 12, 3, contorno='#B07A12')
    t.sprite(BRILHINHO, {'Y': '#FFE27A', 'b': '#FFFFFF'}, 45, 3, contorno='#B07A12')
    salva('coroa', t, buraco_pct(S, QX0, QY0, QX1, QY1), False)


# ---------------------------------------------------------------- coração (moldura rosa com ondinha + coração grande)
def coracao():
    t = Tela(S)

    def rosa(x, y, d, lado):
        if d == 4:
            return '#8A2E52'
        if d == 0:
            return '#C2507E'
        if d == 3:
            return '#FFD0E0' if lado in ('cima', 'esq') else '#F28AAE'
        return '#FFB3CF' if (x + y) % 6 < 3 else '#FFE7A1' if d == 2 else '#F7A9C8'
    anel_quadrado(t, QX0, QY0, QX1, QY1, 5, rosa)
    t.sprite(CORACAO_G, {'O': '#5A1A2E', 'R': '#F4628A', 'S': '#D2416C', 'b': '#FFFFFF'}, RCX - 6, 1)
    for (x, y) in [(8, 7), (46, 7), (3, 55), (52, 55)]:
        t.sprite(CORACAO_P, {'X': '#FF9EC4'}, x, y, contorno='#8A2E52')
    t.sprite(BRILHINHO, {'Y': '#FFFFFF', 'b': '#FFFFFF'}, 20, 3, contorno='#C2507E')
    t.sprite(BRILHINHO, {'Y': '#FFFFFF', 'b': '#FFFFFF'}, 38, 3, contorno='#C2507E')
    salva('coracao', t, buraco_pct(S, QX0, QY0, QX1, QY1), False)


# ---------------------------------------------------------------- coraçõezinhos (corrente de coraçõezinhos)
def coracoes():
    t = Tela(S)

    def fino(x, y, d, lado):
        return '#8A2E52' if d == 2 else '#FFD0E0' if d == 1 else '#F07AA6'
    anel_quadrado(t, QX0, QY0, QX1, QY1, 3, fino)
    cores = ['#F4628A', '#FF9EC4', '#C9A0F0']
    pts = []
    for x in range(QX0 - 4, QX1 + 1, 6):
        pts += [(x, QY0 - 6), (x, QY1 + 2)]
    for y in range(QY0 + 2, QY1 - 3, 6):
        pts += [(QX0 - 7, y), (QX1 + 2, y)]
    for i, (x, y) in enumerate(pts):
        t.sprite(CORACAO_P, {'X': cores[i % 3]}, x, y, contorno='#8A2E52')
    t.sprite(CORACAO_G, {'O': '#5A1A2E', 'R': '#F4628A', 'S': '#D2416C', 'b': '#FFFFFF'}, RCX - 6, 0)
    salva('coracoes', t, buraco_pct(S, QX0, QY0, QX1, QY1), False)


# ---------------------------------------------------------------- jardim (cipó verde + flores)
def flores():
    t = Tela(S)

    def cipo(x, y, d, lado):
        if d == 3:
            return '#2E5A1F'
        if d == 0:
            return '#3E7A2A'
        return '#8FD16F' if (x + 2 * y) % 5 else '#C8EBAA'
    anel_quadrado(t, QX0, QY0, QX1, QY1, 4, cipo)
    verde = {'G': '#7CC45E', 'D': '#4E8E3A'}
    for (x, y, e) in [(QX0 + 6, QY0 - 7, False), (QX0 + 22, QY0 - 7, True), (QX1 + 1, QY0 + 8, False), (QX0 - 6, QY0 + 20, True), (QX1 + 1, QY0 + 26, True), (QX0 + 14, QY1 + 3, False)]:
        t.sprite(FOLHA, verde, x, y, contorno='#2E5A1F', espelho=e)
    rosa = {'P': '#F9A8C9', 'S': '#E27AA6', 'Y': '#FFD84D', 'b': '#FFFFFF'}
    azul = {'P': '#9CC9F2', 'S': '#6A9AD6', 'Y': '#FFE27A', 'b': '#FFFFFF'}
    ama = {'P': '#FFE27A', 'S': '#E8B830', 'Y': '#F28A3A', 'b': '#FFFFFF'}
    t.sprite(FLOR, rosa, 4, 6, contorno='#7A2E52')
    t.sprite(FLOR, ama, 12, 3, contorno='#7A5212')
    t.sprite(FLOR, azul, 47, 47, contorno='#2E4A7A')
    t.sprite(FLOR, rosa, 40, 52, contorno='#7A2E52')
    for (x, y, p) in [(30, 9, rosa), (52, 20, azul), (5, 40, ama), (24, 54, azul), (54, 8, rosa)]:
        t.sprite(FLORZINHA, p, x, y, contorno='#4E3A4A')
    salva('flores', t, buraco_pct(S, QX0, QY0, QX1, QY1), False)


# ---------------------------------------------------------------- brilhinhos (céu à noite: lua e estrelas)
def estrelas():
    t = Tela(S)

    def noite(x, y, d, lado):
        if d == 4:
            return '#1E1F4A'
        if d == 0:
            return '#8E7CE0'
        if (x * 7 + y * 3) % 11 == 0:
            return '#FFE27A'
        return '#3B3F8A' if d == 3 else '#4E4FA6' if d == 2 else '#6A5AC0'
    anel_quadrado(t, QX0, QY0, QX1, QY1, 5, noite)
    amarelo = {'Y': '#FFE27A', 'b': '#FFFFFF'}
    t.sprite(LUA, amarelo, 3, 2, contorno='#8A6A1A')
    t.sprite(ESTRELA_G, amarelo, 47, 1, contorno='#8A6A1A')
    for (x, y) in [(20, 4), (36, 6), (2, 30), (55, 30), (29, 0)]:
        t.sprite(BRILHINHO, {'Y': '#FFF3A6', 'b': '#FFFFFF'}, x, y, contorno='#6A5AA6')
    t.sprite(ESTRELA, {'Y': '#C9B8FF', 'b': '#FFFFFF'}, 52, 52, contorno='#4E3A8A')
    t.sprite(ESTRELA, {'Y': '#FFE27A', 'b': '#FFFFFF'}, 2, 52, contorno='#8A6A1A')
    salva('estrelas', t, buraco_pct(S, QX0, QY0, QX1, QY1), False)


# ---------------------------------------------------------------- gatinho (orelhas, patinhas e bigodes)
def gatinho():
    t = Tela(S)

    def pelo(x, y, d, lado):
        if d == 4:
            return '#2E2A33'
        if d == 0:
            return '#5A5260'
        if lado in ('baixo', 'dir') and d == 1:
            return '#D9D2DE'
        return '#FFFFFF'
    anel_quadrado(t, QX0, QY0, QX1, QY1, 5, pelo)
    gato = {'O': '#2E2A33', 'W': '#FFFFFF', 'P': '#F7A9C0', 'S': '#D9D2DE'}
    t.sprite(ORELHA, gato, QX0 - 2, QY0 - 12)
    t.sprite(ORELHA, gato, QX1 - 7, QY0 - 12, espelho=True)
    t.sprite(PATA, gato, QX0 + 3, QY1 + 1)
    t.sprite(PATA, gato, QX1 - 12, QY1 + 1)
    for dy in (-3, 0, 3):
        for k in range(4):
            t.set(QX0 - 6 - k, (QY0 + QY1) // 2 + dy - (k // 2) * (1 if dy < 0 else -1 if dy > 0 else 0), '#5A5260')
            t.set(QX1 + 5 + k, (QY0 + QY1) // 2 + dy - (k // 2) * (1 if dy < 0 else -1 if dy > 0 else 0), '#5A5260')
    t.sprite(CORACAO_P, {'X': '#F7A9C0'}, RCX - 2, 7, contorno='#2E2A33')
    salva('gatinho', t, buraco_pct(S, QX0, QY0, QX1, QY1), False)


# ---------------------------------------------------------------- retícula (janelinha de computador antigo)
def retro():
    t = Tela(S)
    x0, x1 = QX0 - 4, QX1 + 4

    def janela(x, y, d, lado):
        if d == 3:
            return '#2E2A33'
        if d == 0:
            return '#5A5270'
        if d == 2:
            return '#FFFFFF' if lado in ('cima', 'esq') else '#8A82A0'
        return '#D9D2EA'
    anel_quadrado(t, QX0, QY0, QX1, QY1, 4, janela)
    # barra de título com retícula (pontinhos)
    for y in range(QY0 - 12, QY0 - 3):
        for x in range(x0, x1):
            borda = y in (QY0 - 12,) or x in (x0, x1 - 1)
            if borda:
                t.set(x, y, '#2E2A33')
            else:
                t.set(x, y, '#B79CEB' if (x + y) % 2 else '#9C80DE')
    for y in range(QY0 - 11, QY0 - 4):
        t.set(x0 + 1, y, '#D9C4FF')
    coracoes = [('#F4628A', x0 + 3), ('#FFE27A', x0 + 9), ('#FFFFFF', x0 + 15)]
    for cor, x in coracoes:
        t.sprite(CORACAO_P, {'X': cor}, x, QY0 - 10, contorno='#2E2A33')
    bot = {'O': '#2E2A33', 'W': '#FFFFFF', 'K': '#2E2A33'}
    for i, b in enumerate([BOTAO_MIN, BOTAO_MAX, BOTAO_X]):
        t.sprite(b, {**bot, 'W': '#2E2A33', 'K': '#F3EEFA'} if False else {'O': '#2E2A33', 'W': '#2E2A33', 'K': '#F3EEFA'}, x1 - 19 + i * 6, QY0 - 10)
    salva('retro', t, buraco_pct(S, QX0, QY0, QX1, QY1), False)


if __name__ == '__main__':
    quais = sys.argv[1:] or ['nuvens', 'pastel', 'moedas', 'laco', 'coroa', 'coracao', 'coracoes', 'flores', 'estrelas', 'gatinho', 'retro']
    for q in quais:
        globals()[q]()
    print(json.dumps(molduras))
