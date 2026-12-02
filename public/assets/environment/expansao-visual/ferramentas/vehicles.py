from paint import *
import math

def box_side(cv, x, yF, w, d, z0, z1, side, top, dsh=None):
    """Caixa na projeção do jogo: face frontal (z0..z1) + tampo (profundidade d)."""
    cv.rect(x, yF-z1, w, z1-z0, side)
    cv.rect(x, yF-z1-d, w, d, top)
    cv.hline(x, yF-z1-d, w, 'wh2') if False else None

def wheel(cv, cx, cy, r=5):
    cv.ellipse(cx, cy, r, r, 'ink2'); cv.ellipse(cx, cy, r-2, r-2, 'mt2'); cv.px(cx, cy, 'mt4')

def car_E(body='re', L=72, D=28, cab=(20, 34), long_hood=True, kind='hatch'):
    """Carro virado para a direita (leste). Retorna canvas, âncora (centro da base)."""
    cv = Canvas(L+10, 80); yF = 70; x = 4
    r = R(body); side, top, dark = r[1], r[0], r[2]
    # sombra
    cv.ellipse(x+L/2, yF-2, L/2+2, 5, 'shadow')
    # corpo inferior (z 3..14)
    box_side(cv, x, yF, L, D, 3, 14, side, top)
    cv.hline(x, yF-14, L, r[0]); cv.hline(x, yF-4, L, r[2]); cv.rect(x, yF-6, L, 1, r[2])
    # tampo: capô à direita, porta-malas à esquerda
    cv.hline(x+L-18, yF-14-D, 18, r[0])
    cv.rect(x+L-2, yF-14-D, 2, D, r[1])            # frente (leve)
    # cabine (z 14..27), inset
    cx0, cx1 = x+cab[0], x+cab[1]+ (L-72)
    inset = 4
    box_side(cv, cx0, yF-0, cx1-cx0, D-2*inset, 14, 27, 'gl3', r[0])
    cv.rect(cx0, yF-27-(D-2*inset), cx1-cx0, D-2*inset, r[0])
    cv.rect(cx0+2, yF-27-(D-2*inset)+2, cx1-cx0-4, D-2*inset-4, r[1])   # teto
    # janelas laterais
    wx = cx0+2; ww = (cx1-cx0-6)//2
    for i in range(2):
        cv.rect(wx+i*(ww+2), yF-25, ww, 9, 'gl3'); cv.hline(wx+i*(ww+2), yF-25, ww, 'gl2'); cv.line(wx+i*(ww+2)+1, yF-17, wx+i*(ww+2)+4, yF-24, 'gl1')
    cv.vline((cx0+cx1)//2, yF-26, 11, r[0])
    # parabrisa (inclinado, na frente da cabine)
    cv.poly([(cx1, yF-27-(D-2*inset)), (cx1+7, yF-14-(D-2*inset)), (cx1+7, yF-14-2), (cx1, yF-27-2)], 'gl2')
    cv.line(cx1+1, yF-27-(D-2*inset)+2, cx1+5, yF-14-(D-2*inset)+2, 'gl1')
    # portas, maçanetas, para-choques
    for dx in (cx0+1, (cx0+cx1)//2+1, cx1-1):
        cv.vline(dx, yF-13, 8, r[2])
    cv.px(cx0+8, yF-11, 'mt1'); cv.px((cx0+cx1)//2+8, yF-11, 'mt1')
    cv.rect(x-1, yF-8, 3, 5, 'mt3'); cv.rect(x+L-2, yF-8, 3, 5, 'mt3')
    cv.hline(x+2, yF-3, L-4, 'ink2')
    # rodas
    wheel(cv, x+14, yF-5); wheel(cv, x+L-14, yF-5)
    # faróis (cantos do capô) e lanterna
    cv.rect(x+L-2, yF-14-3, 2, 4, 'yl1'); cv.rect(x+L-2, yF-14-D+1, 2, 4, 'yl1')
    cv.rect(x, yF-14-3, 2, 4, 're2'); cv.rect(x, yF-14-D+1, 2, 4, 're2')
    return cv, (x+L/2, yF)

def car_S(body='re', Wd=30, Ln=66, back=False):
    """Carro virado para baixo (sul, vemos a frente) ou para cima (norte, vemos a traseira)."""
    cv = Canvas(Wd+8, 112); yF = 100; x = 4
    r = R(body)
    cv.ellipse(x+Wd/2, yF-3, Wd/2+3, 5, 'shadow')
    # lateral frente: face (z 3..13)
    box_side(cv, x, yF, Wd, Ln, 3, 13, r[1], r[0])
    top_y = yF-13-Ln
    # capô/teto/porta-malas no tampo
    cv.rect(x, top_y, Wd, Ln, r[0])
    cv.rect(x, top_y, Wd, 2, r[1])
    # cabine: parte central do tampo, mais alta (z 27)
    cb0 = top_y + 18; cb1 = top_y + 18 + 28
    cv.rect(x+3, cb0-12, Wd-6, 12, 'gl3') if not back else None
    cv.rect(x+3, cb0-14, Wd-6, 14, r[1])
    # teto
    cv.rect(x+3, cb0-14, Wd-6, 28, r[0]); cv.rect(x+5, cb0-12, Wd-10, 24, r[1])
    # vidros
    gy = cb0+14
    if not back:
        cv.rect(x+4, cb0+16, Wd-8, 10, 'gl2'); cv.hline(x+4, cb0+16, Wd-8, 'gl1')   # parabrisa
        cv.rect(x+4, cb0-14, Wd-8, 5, 'gl3')                                          # vidro traseiro
    else:
        cv.rect(x+4, cb0+16, Wd-8, 10, 'gl3'); cv.rect(x+4, cb0-14, Wd-8, 5, 'gl3')
    cv.rect(x+Wd//2-1, top_y+1, 2, 14, r[2])
    # frente: face (grade + faróis) — a face z 3..13 é a parte baixa do sprite
    fy = yF-13
    if not back:
        cv.rect(x+2, fy+2, Wd-4, 8, 'ink2'); cv.hline(x+2, fy+2, Wd-4, 'mt3')
        cv.rect(x+2, fy+1, 6, 4, 'yl1'); cv.rect(x+Wd-8, fy+1, 6, 4, 'yl1'); cv.rect(x+Wd//2-4, fy+5, 8, 3, 'mt2')
    else:
        cv.rect(x+2, fy+1, 6, 4, 're2'); cv.rect(x+Wd-8, fy+1, 6, 4, 're2'); cv.rect(x+Wd//2-6, fy+5, 12, 4, 'wh'); cv.hline(x+Wd//2-6, fy+5, 12, 'mt3')
    # rodas aparecendo
    cv.rect(x-2, yF-9, 3, 8, 'ink2'); cv.rect(x+Wd-1, yF-9, 3, 8, 'ink2')
    cv.rect(x-2, top_y+10, 3, 8, 'ink2'); cv.rect(x+Wd-1, top_y+10, 3, 8, 'ink2')
    return cv, (x+Wd/2, yF)

def moto_E():
    cv = Canvas(52, 44); yF = 36
    cv.ellipse(26, yF+1, 22, 4, 'shadow')
    wheel(cv, 10, yF-7, 7); wheel(cv, 42, yF-7, 7)
    cv.rect(14, yF-16, 24, 7, 're2'); cv.hline(14, yF-16, 24, 're1'); cv.rect(30, yF-20, 10, 5, 're2')
    cv.rect(18, yF-20, 14, 4, 'ink2')
    cv.line(36, yF-20, 40, yF-27, 'mt2'); cv.rect(38, yF-29, 6, 2, 'ink2'); cv.px(44, yF-27, 'yl1')
    cv.rect(10, yF-14, 6, 3, 'mt3'); cv.rect(18, yF-9, 14, 3, 'mt3')
    cv.rect(22, yF-30, 9, 10, 'bu3'); cv.ellipse(25, yF-33, 4, 4, 'sk'); cv.rect(22, yF-37, 7, 4, 'bu2')  # piloto
    return cv, (26, yF)

def bike_E():
    cv = Canvas(40, 34); yF = 30
    wheel(cv, 8, yF-7, 7); wheel(cv, 32, yF-7, 7)
    cv.ellipse(8, yF-7, 4, 4, 'ink2') if False else None
    cv.line(8, yF-7, 18, yF-7, 'bu2'); cv.line(18, yF-7, 15, yF-16, 'bu2'); cv.line(15, yF-16, 28, yF-16, 'bu2'); cv.line(28, yF-16, 32, yF-7, 'bu2'); cv.line(18, yF-7, 28, yF-16, 'bu2')
    cv.rect(11, yF-20, 7, 2, 'ink2'); cv.line(28, yF-16, 30, yF-22, 'mt3'); cv.rect(28, yF-24, 6, 2, 'ink2')
    return cv, (20, yF)

def bus_E():
    cv = Canvas(176, 96); yF = 86; x = 6; L = 160; D = 34
    cv.ellipse(x+L/2, yF-1, L/2, 6, 'shadow')
    r = R('yl')
    box_side(cv, x, yF, L, D, 4, 38, 'wh2', 'wh')
    cv.rect(x, yF-14, L, 10, 'bu2'); cv.hline(x, yF-14, L, 'bu1')    # faixa azul
    cv.rect(x, yF-6, L, 3, 'bu3')
    for i in range(6):
        cv.rect(x+10+i*24, yF-36, 18, 18, 'gl3'); cv.hline(x+10+i*24, yF-36, 18, 'gl2'); cv.line(x+12+i*24, yF-20, x+17+i*24, yF-34, 'gl1')
    cv.rect(x+L-26, yF-36, 22, 22, 'gl3'); cv.hline(x+L-26, yF-36, 22, 'gl2')       # porta
    cv.vline(x+L-27, yF-36, 22, 'mt3'); cv.vline(x+L-15, yF-36, 22, 'mt3')
    cv.rect(x+L-2, yF-38-D, 2, D, 'wh3')
    # teto com ar-condicionado
    cv.rect(x+30, yF-38-D+8, 40, 18, 'wh2'); cv.frame(x+30, yF-38-D+8, 40, 18, 'wh3')
    cv.rect(x+L-50, yF-38-D+4, 34, 8, 'mt1')
    cv.rect(x+L-1, yF-34, 1, 8, 'yl1')
    wheel(cv, x+34, yF-5, 7); wheel(cv, x+L-30, yF-5, 7); wheel(cv, x+L-44, yF-5, 7)
    cv.rect(x+L-38, yF-36-D-0, 0, 0, 'wh')
    cv.text(x+L//2, yF-30-D+24, 'ARACATEXAS', 'bu3', 'center') if False else None
    cv.rect(x+L-8, yF-D-38+2, 6, 4, 'yl2')   # letreiro destino
    return cv, (x+L/2, yF)

def truck_E():
    cv = Canvas(150, 92); yF = 82; x = 6; L = 132
    cv.ellipse(x+L/2, yF-1, L/2, 6, 'shadow')
    box_side(cv, x, yF, 92, 34, 8, 50, 'wh2', 'wh')                            # baú
    cv.rect(x, yF-8, 92, 4, 'mt3')
    cv.rect(x+8, yF-40, 76, 22, 'bu2'); cv.hline(x+8, yF-40, 76, 'bu1'); cv.text(x+46, yF-34, 'TRANSPORTES', 'wh', 'center')
    box_side(cv, x+94, yF, 38, 30, 8, 26, 'bu2', 'bu1')                        # cabine/capô
    cv.rect(x+96, yF-44, 22, 20, 'bu2'); cv.rect(x+98, yF-42, 16, 12, 'gl3'); cv.hline(x+98, yF-42, 16, 'gl2')
    cv.rect(x+94, yF-26-30, 38, 30, 'bu1'); cv.rect(x+94, yF-26-30, 38, 3, 'bu2')
    wheel(cv, x+18, yF-6, 7); wheel(cv, x+34, yF-6, 7); wheel(cv, x+L-14, yF-6, 7)
    cv.rect(x+L-2, yF-26-28, 2, 6, 'yl1')
    return cv, (x+L/2, yF)

def make(kind, color='re'):
    """Retorna dict dir -> (canvas, anchor)."""
    out = {}
    if kind in ('hatch', 'sedan', 'picape', 'kombi', 'viatura', 'taxi', 'ambulancia'):
        L = {'hatch': 68, 'sedan': 78, 'picape': 84, 'kombi': 78, 'viatura': 78, 'taxi': 78, 'ambulancia': 92}[kind]
        body = {'viatura': 'ml', 'taxi': 'yl', 'ambulancia': 'wh', 'kombi': 'wh'}.get(kind, color)
        cab = {'hatch': (18, 44), 'sedan': (20, 48), 'picape': (14, 40), 'kombi': (6, 70), 'viatura': (20, 48), 'taxi': (20, 48), 'ambulancia': (6, 80)}[kind]
        e, ea = car_E(body, L, 28, cab)
        if kind == 'kombi':
            r = R('bu')
            e.rect(4, 56, L, 4, r[1]);
        if kind == 'viatura':
            e.rect(30, 70-14-28-14, 18, 5, 'bu2'); e.rect(30, 70-14-28-14, 9, 5, 're2')
        if kind == 'taxi':
            e.rect(32, 70-14-28-14, 12, 4, 'wh'); e.text(38, 70-14-28-13, 'T', 'ink', 'center') if False else None
        if kind == 'ambulancia':
            e.rect(14, 70-4-14, 44, 4, 're2'); e.rect(30, 70-30, 12, 12, 'wh'); e.rect(35, 70-29, 2, 10, 're2'); e.rect(31, 70-25, 10, 2, 're2')
        s, sa = car_S(body, 30, 66, False)
        n, na = car_S(body, 30, 66, True)
        if kind == 'viatura':
            s.rect(8, 37, 8, 4, 're2'); s.rect(18, 37, 8, 4, 'bu2')
        if kind == 'picape':
            n.rect(6, 26, 22, 22, 'mt3'); n.frame(6, 26, 22, 22, 'ink2')
        out['E'] = (e, ea); out['W'] = (e.flipx(), (e.w-ea[0], ea[1])); out['S'] = (s, sa); out['N'] = (n, na)
    elif kind == 'moto':
        e, ea = moto_E(); out['E'] = (e, ea); out['W'] = (e.flipx(), (e.w-ea[0], ea[1]))
    elif kind == 'bicicleta':
        e, ea = bike_E(); out['E'] = (e, ea); out['W'] = (e.flipx(), (e.w-ea[0], ea[1]))
    elif kind == 'onibus':
        e, ea = bus_E(); out['E'] = (e, ea); out['W'] = (e.flipx(), (e.w-ea[0], ea[1]))
    elif kind == 'caminhao':
        e, ea = truck_E(); out['E'] = (e, ea); out['W'] = (e.flipx(), (e.w-ea[0], ea[1]))
    return out
