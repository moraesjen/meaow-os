"""
gera as molduras em pixel art: python3 ferramentas/molduras/gerar.py
saída: public/novos/molduras/px-<id>.png + o buraco de cada uma (vai pro src/novos.ts)

regras (pra ficarem harmônicas e do mesmo tamanho):
- todas na mesma tela (60 x 60) e com o mesmo buraco no meio (40 x 40, quadrado ou redondo): a foto fica igual em todas
- a borda tem sempre a mesma grossura (4 px no quadrado, de 20 a 24 no redondo)
- enfeite não fica solto: ele faz parte da borda e se repete de forma simétrica (cantos iguais, lados iguais)
- no máximo um enfeite central (laço, coroa), centrado de verdade no eixo do meio
"""
import math, os, sys, json
sys.path.insert(0, os.path.dirname(__file__))
from pixel import Tela, disco, anel_quadrado, buraco_pct, ESTRELA as ESTRELA_V2, BRILHINHO as BRILHINHO_V2, CORACAO_P as CORACAO_P_V2

S = 60
SAIDA = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'novos', 'molduras')
# buraco quadrado: 40 x 40 no meio
QX0, QY0, QX1, QY1 = 10, 10, 50, 50
G = 4  # grossura da borda quadrada (a borda vai de 6 a 53)
# buraco redondo: centro e raio
RCX, RCY, RR = 30, 30, 20
MEIO = 30

molduras = {}


def fora_do_redondo(x, y, r=RR):
    return (x + 0.5 - RCX) ** 2 + (y + 0.5 - RCY) ** 2 > r * r


def salva(id_, t: Tela, redonda):
    t.png(os.path.join(SAIDA, f'px-{id_}.png'))
    molduras[id_] = {'buraco': buraco_pct(S, QX0, QY0, QX1, QY1), 'redonda': redonda}


def no_centro(t: Tela, grade, pal, cx, cy, contorno=None):
    """sprite centrado em (cx, cy)"""
    w = max(len(l) for l in grade)
    h = len(grade)
    t.sprite(grade, pal, cx - w // 2, cy - h // 2, contorno=contorno)


def em_volta(t: Tela, grade, pal, posicoes, contorno=None):
    for (cx, cy) in posicoes:
        no_centro(t, grade, pal, cx, cy, contorno)


# a linha do meio da borda quadrada (onde os enfeites se apoiam)
BM = QX0 - G // 2  # 8 (esquerda/cima); do outro lado: QX1 + G // 2 - 1 = 51
BM2 = QX1 + G // 2 - 1
CANTOS = [(BM, BM), (BM2, BM), (BM, BM2), (BM2, BM2)]
# três pontos por lado (1/4, 1/2 e 3/4)
def tres_por_lado():
    q = [20, 30, 40]
    return [(x, BM) for x in q] + [(x, BM2) for x in q] + [(BM, y) for y in q] + [(BM2, y) for y in q]
MEIOS = [(MEIO, BM), (MEIO, BM2), (BM, MEIO), (BM2, MEIO)]


def bisel(fora, claro, base, escuro, dentro):
    """borda com relevo: claro em cima/esquerda, escuro embaixo/direita"""
    def cor(x, y, d, lado):
        if d == G - 1:
            return fora
        if d == 0:
            return dentro
        if d == G - 2:
            return claro if lado in ('cima', 'esq') else escuro
        return base
    return cor


# peças
CORACAO_P = ['.X.X.', 'XbXXX', 'XXXXX', '.XXX.', '..X..']
FLOR = ['..P..', '.PPP.', 'PPYPP', '.PPP.', '..P..']
FLOR_G = ['.P.P.', 'PbPPP', '.PYP.', 'PPPPS', '.P.S.']
MOEDA = ['.OOOOO.', 'OYbYYYO', 'OYYDYYO', 'OYDYDYO', 'OYYDYSO', 'OYYYSSO', '.OOOOO.']
JOIA = ['.G.', 'GbG', '.D.']
ESTRELA = ['..Y..', '.YYY.', 'YYbYY', '.YYY.', '.Y.Y.']
BRILHINHO = ['.Y.', 'YbY', '.Y.']
LACO = [
    '.OOO.........OOO.',
    'OLLLOO.....OOLLLO',
    'OLbLLLOO.OOLLLLLO',
    'OLLLLLLLOLLLLLLLO',
    'OLLLLLLOKOLLLLLLO',
    'OLLLLLLLOLLLLLLSO',
    'OLLLLSOO.OOSLLSSO',
    'OLLSOO.....OOSSSO',
    '.OOO.........OOO.',
]
LACO_P = [
    '.OO.......OO.',
    'OLLOO...OOLLO',
    'OLbLLOOOLLLLO',
    'OLLLLOKOLLLSO',
    'OLLLLLOLLLSSO',
    'OLLSOO.OOSSSO',
    '.OO.......OO.',
]
COROA = [
    '..W...W...W..',
    '.OWO.OWO.OWO.',
    '.OYO.OYO.OYO.',
    'OYYYOYYYOYYYO',
    'OYbYYYRYYYYSO',
    'OYYBYYYYYBYSO',
    'OOOOOOOOOOOOO',
]
ORELHA = ['....O....', '...OWO...', '..OWPWO..', '..OWPWO..', '.OWPPPWO.', 'OWWPPPWWO', 'OWWWWWWWO']
PATA = ['.OOOOOOO.', 'OWWWWWWWO', 'OWPWPWPWO', 'OWWWWWWWO', 'OWWPPPWWO', '.OOOOOOO.']
GATO = [
    'O.......O',
    'OO.....OO',
    'OPO...OPO',
    'OCCOOOCCO',
    'OCCCCCCCO',
    'OCKCCCKCO',
    'OCCCPCCCO',
    '.OCCCCCO.',
    '..OOOOO..',
]


# ---------------------------------------------------------------- gatinho: borda branca, orelhinhas e patinhas (simétrico)
def gatinho():
    t = Tela(S)
    anel_quadrado(t, QX0, QY0, QX1, QY1, G, bisel('#2E2A33', '#FFFFFF', '#FFFFFF', '#D9D2DE', '#5A5260'))
    gato = {'O': '#2E2A33', 'W': '#FFFFFF', 'P': '#F7A9C0'}
    no_centro(t, ORELHA, gato, 18, 3)
    no_centro(t, ORELHA, gato, 42, 3)
    no_centro(t, PATA, gato, 20, 54)
    no_centro(t, PATA, gato, 40, 54)
    # bigodes: 3 de cada lado, espelhados
    for dy, inc in [(-3, -1), (0, 0), (3, 1)]:
        for k in range(4):
            y = MEIO + dy + (inc if k >= 2 else 0)
            t.set(4 - k, y, '#5A5260')
            t.set(55 + k, y, '#5A5260')
    salva('gatinho', t, False)


# ---------------------------------------------------------------- brilhinhos: céu à noite com estrelinhas no padrão
def estrelas():
    t = Tela(S)

    def noite(x, y, d, lado):
        if d == G - 1:
            return '#1E1F4A'
        if d == 0:
            return '#8E7CE0'
        if d == 1 and (x + y) % 6 == 0:
            return '#FFE27A'
        return '#3B3F8A' if d == 2 else '#4E4FA6'
    anel_quadrado(t, QX0, QY0, QX1, QY1, G, noite)
    em_volta(t, ESTRELA, {'Y': '#FFE27A', 'b': '#FFFFFF'}, CANTOS, contorno='#5A4A1A')
    em_volta(t, BRILHINHO, {'Y': '#FFF3A6', 'b': '#FFFFFF'}, MEIOS, contorno='#2E2A6A')
    salva('estrelas', t, False)


# ---------------------------------------------------------------- coraçõezinhos: um coraçãozinho em cada canto e no meio de cada lado
def coracoes():
    t = Tela(S)
    anel_quadrado(t, QX0, QY0, QX1, QY1, G, bisel('#8A2E52', '#FFD0E0', '#F7A9C8', '#E87AA6', '#C2507E'))
    em_volta(t, CORACAO_P, {'X': '#F4628A', 'b': '#FFFFFF'}, CANTOS + MEIOS, contorno='#6A1F38')
    salva('coracoes', t, False)


# ---------------------------------------------------------------- coração: borda acolchoada com coraçõezinhos no tecido
def coracao():
    t = Tela(S)
    coraz = ['X.X', 'XXX', '.X.']

    def acolchoado(x, y, d, lado):
        if d == G - 1:
            return '#8A2E52'
        if d == 0:
            return '#C2507E'
        return '#FFC2D6' if d == G - 2 else '#FFDCE8'
    anel_quadrado(t, QX0, QY0, QX1, QY1, G, acolchoado)
    # coraçõezinhos estampados no tecido, a cada 6 px, do mesmo jeito nos 4 lados
    for p in range(QX0, QX1, 6):
        for (x, y) in [(p + 2, BM - 1), (p + 2, BM2 - 1), (BM - 1, p + 2), (BM2 - 1, p + 2)]:
            t.sprite(coraz, {'X': '#F4628A'}, x, y)
    salva('coracao', t, False)


# ---------------------------------------------------------------- jardim: cipó com flores nos cantos e no meio dos lados
def flores():
    t = Tela(S)

    def cipo(x, y, d, lado):
        if d == G - 1:
            return '#2E5A1F'
        if d == 0:
            return '#3E7A2A'
        return '#8FD16F' if d == 1 else '#6CB85A'
    anel_quadrado(t, QX0, QY0, QX1, QY1, G, cipo)
    rosa = {'P': '#F9A8C9', 'S': '#E27AA6', 'Y': '#FFD84D', 'b': '#FFFFFF'}
    ama = {'P': '#FFE27A', 'S': '#E8B830', 'Y': '#F28A3A', 'b': '#FFFFFF'}
    azul = {'P': '#9CC9F2', 'Y': '#FFE27A'}
    # cantos: rosa e amarelo em diagonal (os opostos iguais)
    for (x, y), pal in zip(CANTOS, [rosa, ama, ama, rosa]):
        no_centro(t, FLOR_G, pal, x, y, contorno='#4E3A4A')
    em_volta(t, FLOR, azul, MEIOS, contorno='#2E4A7A')
    salva('flores', t, False)


# ---------------------------------------------------------------- nas nuvens (a versão de 24/12, que ela preferiu)
def bolota_v2(t: Tela, cx, cy, r):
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
    RCX, RCY, RR = 30, 33, 18  # a versão de que ela gostou: buraco redondo um pouco mais embaixo
    fora = lambda x, y, r=18: (x + 0.5 - RCX) ** 2 + (y + 0.5 - RCY) ** 2 > r * r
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
        bolota_v2(nuvem, cx, cy, r)
    for (x, y) in list(nuvem.px):
        if not fora(x, y, RR + 0.6):
            nuvem.apaga(x, y)
    t.cola(nuvem)
    t.contorno('#7393C4', dentro=lambda x, y: fora(x, y, RR + 0.6))
    # beiradinha azul clara colada na foto
    for y in range(S):
        for x in range(S):
            d = math.hypot(x + 0.5 - RCX, y + 0.5 - RCY)
            if RR < d <= RR + 1.1:
                t.set(x, y, '#A8CDF0')
    # estrelinhas e brilhos
    amarelo = {'Y': '#FFD95A', 'b': '#FFFFFF'}
    t.sprite(ESTRELA_V2, amarelo, 46, 4, contorno='#C8962E')
    t.sprite(BRILHINHO_V2, amarelo, 54, 22, contorno='#C8962E')
    t.sprite(BRILHINHO_V2, amarelo, 2, 33, contorno='#C8962E')
    t.sprite(BRILHINHO_V2, {'Y': '#FFB8D9', 'b': '#FFFFFF'}, 31, 1, contorno='#C77AA0')
    t.sprite(CORACAO_P_V2, {'X': '#FFB8D9'}, 6, 50, contorno='#C77AA0')
    t.png(os.path.join(SAIDA, 'px-nuvem.png'))
    molduras['nuvem'] = {'buraco': buraco_pct(S, RCX - RR, RCY - RR, RCX + RR, RCY + RR), 'redonda': True}


# ---------------------------------------------------------------- moedinhas: moldura dourada, moeda em cada canto, pedrinha no meio dos lados
def moedas():
    t = Tela(S)
    anel_quadrado(t, QX0, QY0, QX1, QY1, G, bisel('#7A4E0C', '#FFE98A', '#FFD24A', '#D99A16', '#8A5A10'))
    for p in range(QX0 + 4, QX1 - 3, 4):
        for (x, y) in [(p, BM), (p, BM2), (BM, p), (BM2, p)]:
            t.set(x, y, '#FFF6C2')
    em_volta(t, MOEDA, {'O': '#7A4E0C', 'Y': '#FFD24A', 'b': '#FFFBE0', 'D': '#E3A21A', 'S': '#E3A21A'}, CANTOS)
    em_volta(t, JOIA, {'G': '#6FE0A0', 'D': '#2FA06A', 'b': '#E8FFF2'}, MEIOS, contorno='#7A4E0C')
    salva('moedas', t, False)


# ---------------------------------------------------------------- lacinho: xadrezinho rosa e um laço só, centrado em cima
def laco():
    t = Tela(S)

    def xadrez(x, y, d, lado):
        if d == G - 1:
            return '#8A2E52'
        if d == 0:
            return '#C2507E'
        h, v = (y // 2) % 2, (x // 2) % 2
        return '#F07AA6' if h and v else '#F7B6D2' if h or v else '#FFFFFF'
    anel_quadrado(t, QX0, QY0, QX1, QY1, G, xadrez)
    no_centro(t, LACO, {'O': '#8A2E52', 'L': '#FF9EC4', 'S': '#E26A9A', 'b': '#FFFFFF', 'K': '#E26A9A'}, MEIO, BM)
    salva('laco', t, False)


# ---------------------------------------------------------------- coroinha: ouro com veludo, coroa centrada em cima, pedras nos cantos
def coroa():
    t = Tela(S)

    def real(x, y, d, lado):
        if d == G - 1:
            return '#6E4A0E'
        if d == G - 2:
            return '#FFE98A' if lado in ('cima', 'esq') else '#E3A21A'
        if d == 1:
            return '#C8325A' if (x + y) % 4 else '#F7D2DC'
        return '#6E1A32'
    anel_quadrado(t, QX0, QY0, QX1, QY1, G, real)
    em_volta(t, JOIA, {'G': '#5EB6F2', 'D': '#2E78B8', 'b': '#FFFFFF'}, CANTOS, contorno='#6E4A0E')
    no_centro(t, COROA, {'O': '#6E4A0E', 'Y': '#FFD24A', 'S': '#E3A21A', 'b': '#FFFBE0', 'W': '#FFFFFF', 'R': '#F04A6A', 'B': '#5EB6F2'}, MEIO, BM - 1)
    salva('coroa', t, False)


# ---------------------------------------------------------------- retícula: janelinha de computador antigo
def retro():
    t = Tela(S)
    anel_quadrado(t, QX0, QY0, QX1, QY1, G, bisel('#2E2A33', '#FFFFFF', '#D9D2EA', '#8A82A0', '#5A5270'))
    # a barra de título fica na borda de cima (mesma altura da borda + um pouquinho pra fora, igual nos dois lados)
    x0, x1 = QX0 - G, QX1 + G
    for y in range(0, QY0 - G + 1):
        for x in range(x0, x1):
            t.set(x, y, '#2E2A33' if y == 0 or x in (x0, x1 - 1) else ('#B79CEB' if (x + y) % 2 else '#9C80DE'))
    cor_x = ['#F4628A', '#FFE27A', '#FFFFFF']
    for i, c in enumerate(cor_x):
        t.sprite(['X.X', 'XXX', '.X.'], {'X': c}, x0 + 3 + i * 5, 2)
    for i in range(3):
        bx = x1 - 6 - i * 5
        t.sprite(['OOOO', 'OWWO', 'OWWO', 'OOOO'], {'O': '#2E2A33', 'W': '#F3EEFA'}, bx, 1)
    salva('retro', t, False)


# ---------------------------------------------------------------- lacinho pastel: renda + arco-íris pastel + laço pequeno centrado
def pastel():
    t = Tela(S)
    arco = ['#FFB3C7', '#FFCBA4', '#FFF0A8', '#C9F2C7', '#B8E0FF', '#D9C4FF']
    renda = t.camada()
    n = 24
    for k in range(n):
        a = k / n * 2 * math.pi
        disco(renda, RCX + 24.6 * math.cos(a), RCY + 24.6 * math.sin(a), 2.6, '#FBD3E4')
    disco(renda, RCX, RCY, 24.6, '#FBD3E4')
    for k in range(n):
        a = (k + 0.5) / n * 2 * math.pi
        renda.set(RCX + 25.4 * math.cos(a), RCY + 25.4 * math.sin(a), '#FFFFFF')
    for (x, y) in list(renda.px):
        if not renda.tem(x, y + 1):
            renda.set(x, y, '#F2A7C6')
    t.cola(renda)
    for y in range(S):
        for x in range(S):
            d = math.hypot(x + 0.5 - RCX, y + 0.5 - RCY)
            if RR < d <= RR + 2.6:
                ang = (math.degrees(math.atan2(y + 0.5 - RCY, x + 0.5 - RCX)) + 90) % 360
                t.set(x, y, arco[int(ang / 60) % 6])
            elif RR + 2.6 < d <= RR + 4:
                t.set(x, y, '#FFFFFF')
    for (x, y) in list(t.px):
        if not fora_do_redondo(x, y, RR):
            t.apaga(x, y)
    t.contorno('#D27FA6', dentro=lambda x, y: fora_do_redondo(x, y, RR))
    no_centro(t, LACO_P, {'O': '#8E6CC0', 'L': '#D9C4FF', 'S': '#B79CEB', 'b': '#FFFFFF', 'K': '#FFE27A'}, MEIO, 7)
    salva('lacinho', t, True)


# ---------------------------------------------------------------- gatinhos: círculo simples e 6 gatinhos afastados em volta
def gatinhos():
    # tela maior (72) só pra caber o espaço entre o círculo e os gatinhos; a foto fica do mesmo tamanho (sobra no novos.ts)
    T, cx, cy, r = 72, 36, 36, 20
    t = Tela(T)
    fora = lambda x, y, rr=r: (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > rr * rr
    for y in range(T):
        for x in range(T):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            if r < d <= r + 2:
                t.set(x, y, '#F3EAFB')
    t.contorno('#7A6A90', dentro=lambda x, y: fora(x, y))
    pelos = [('#FFFFFF', '#2E2A33'), ('#F6A75E', '#7A3E12'), ('#B9B4C4', '#3A3442')]
    for k in range(6):
        a = k / 6 * 2 * math.pi - math.pi / 2
        c, o = pelos[k % 3]
        no_centro(t, GATO, {'O': o, 'C': c, 'P': '#F7A9C0', 'K': '#2E2A33'}, round(cx + 30 * math.cos(a)), round(cy + 30 * math.sin(a)))
    t.png(os.path.join(SAIDA, 'px-gatinhos.png'))
    molduras['gatinhos'] = {'buraco': buraco_pct(T, cx - r, cy - r, cx + r, cy + r), 'redonda': True}


TODAS = ['gatinho', 'estrelas', 'coracoes', 'coracao', 'flores', 'nuvens', 'moedas', 'laco', 'coroa', 'retro', 'pastel', 'gatinhos']

if __name__ == '__main__':
    for q in sys.argv[1:] or TODAS:
        globals()[q]()
    print(json.dumps(molduras))
