"""Materiais, telhados, aberturas e construções (vista oblíqua frontal do jogo:
tela = (x, y - z); sem encurtamento de profundidade; 16 px = 1 m)."""
from lib import *

def R(prefix, n=4):  # rampa clara -> escura
    return [prefix+str(i) for i in range(1, n+1)]
def dk(r):           # rampa uma etapa mais escura (faces à sombra)
    return [r[1], r[2], r[3], r[3]]

# ---------- materiais de parede ----------
def plaster(r, seed, base=('gr2','gr3')):
    def fn(x, y):
        v = h(seed, x, y)
        if v < 0.05: return r[0]
        if v < 0.10: return r[2]
        return r[1]
    return fn

def brick(r, seed):
    def fn(x, y):
        row = y // 4
        off = 4 if row % 2 else 0
        if y % 4 == 3: return 'mort'
        if (x + off) % 8 == 7: return 'mort'
        v = h(seed, x // 8 + row * 7, row)
        return r[0] if v < .2 else (r[2] if v > .8 else r[1])
    return fn

def wood(r, seed):
    def fn(x, y):
        if y % 5 == 4: return r[3]
        if y % 5 == 0: return r[0]
        return r[2] if h(seed, x // 9, y // 5) > .7 else r[1]
    return fn

def concrete(r, seed):
    def fn(x, y):
        if x % 24 == 23: return r[2]
        if y % 24 == 23: return r[2]
        v = h(seed, x, y)
        return r[0] if v < .05 else (r[2] if v > .95 else r[1])
    return fn

def stone(r, seed):
    def fn(x, y):
        row = y // 6
        w = (8, 16, 16, 32)[int(h(seed, row) * 4) % 4]
        off = 8 * int(h(seed, row, 9) * 4)
        col = (x + off) // w
        if y % 6 == 5 or (x + off) % w == w - 1: return r[3]
        v = h(seed, col, row)
        return r[0] if v < .25 else (r[2] if v > .75 else r[1])
    return fn

def wall(cv, x, y, w, hh, matfn, base=('gr2','gr3'), base_h=4, topshadow=('cr3',)):
    cv.rect(x, y, w, hh, matfn)
    if base_h:
        cv.rect(x, y+hh-base_h, w, base_h, base[1])
        cv.hline(x, y+hh-base_h, w, base[0])
    if topshadow:
        cv.hline(x, y, w, topshadow[0])

# ---------- texturas de telhado ----------
def t_ceramic(r, seed, dim=False):
    rr = [r[1], r[2], r[3], r[3]] if dim else r
    col = [0, 1, 1, 2, 2, 1]        # relevo de cada telha: luz, miolo, sombra
    def fn(x, y):
        c = x % 6; k = x // 6
        row = (y + (k % 2) * 3) // 6
        yy = (y + (k % 2) * 3) % 6
        if yy == 5: return rr[3] if c in (3, 4) else rr[2]       # sobreposição entre telhas
        v = col[c]
        if yy == 0 and v == 1: v = 0
        if h(seed, k, row) < .10 and v == 1: v = 0
        return rr[v]
    return fn

def t_fibro(r, seed, dim=False):  # ondulado suave
    rr = dk(r) if dim else r
    pat = [0, 0, 1, 1, 1, 2, 1, 1]
    def fn(x, y):
        v = pat[x % 8]
        if y % 24 == 23: return rr[3]
        return rr[v]
    return fn

def t_metal(r, seed, dim=False):  # nervuras discretas
    rr = dk(r) if dim else r
    def fn(x, y):
        if x % 12 == 0: return rr[0]
        if x % 12 == 1: return rr[2]
        if y % 32 == 31: return rr[2]
        return rr[1]
    return fn

def t_slab(r, seed, dim=False):
    rr = dk(r) if dim else r
    def fn(x, y):
        v = h(seed, x, y)
        if v < .04: return rr[0]
        if v > .96: return rr[2]
        return rr[1]
    return fn

# ---------- telhados ----------
OV = 3  # beiral
def roof_gable(cv, x0, yF, W, D, H, rise, tex, ramp, seed):
    eF, eB = yF - H, yF - D - H
    yr = (eF + eB) // 2 - rise
    xa, xb = x0 - OV, x0 + W + OV
    cv.poly([(xa, eB-OV+2), (xb, eB-OV+2), (xb, yr), (xa, yr)], tex(ramp, seed, True))
    cv.poly([(xa, yr), (xb, yr), (xb, eF+OV), (xa, eF+OV)], tex(ramp, seed))
    cv.hline(xa, yr-1, xb-xa, ramp[0]); cv.hline(xa, yr, xb-xa, ramp[1]); cv.hline(xa, yr+1, xb-xa, ramp[3]); cv.hline(xa, yr+2, xb-xa, 'shadow')   # cumeeira
    cv.hline(xa, eF+OV-1, xb-xa, ramp[3]); cv.hline(xa, eF+OV-2, xb-xa, ramp[2])
    cv.vline(xa, yr+1, eF+OV-yr-1, ramp[2]); cv.vline(xb-1, yr+1, eF+OV-yr-1, ramp[3])
    # sombra do beiral sobre a parede
    cv.hline(x0, eF+OV, W, 'cr4'); cv.hline(x0, eF+OV+1, W, 'cr3')
    return eF+OV+2

def roof_hip(cv, x0, yF, W, D, H, rise, tex, ramp, seed):
    eF, eB = yF - H, yF - D - H
    yr = (eF + eB) // 2 - rise
    xa, xb = x0 - OV, x0 + W + OV
    ins = min(D // 2, W // 2 - 2)
    fB, fF = eB - OV + 2, eF + OV
    cv.poly([(xa, fB), (xb, fB), (xb-ins, yr), (xa+ins, yr)], tex(ramp, seed, True))
    cv.poly([(xa, fB), (xa+ins, yr), (xa, fF)], tex(ramp, seed+'l', True))
    cv.poly([(xb, fB), (xb-ins, yr), (xb, fF)], tex(ramp, seed+'r', True))
    cv.poly([(xa, fF), (xb, fF), (xb-ins, yr), (xa+ins, yr)], tex(ramp, seed))
    cv.line(xa, fF, xa+ins, yr, ramp[3]); cv.line(xb-1, fF, xb-1-ins, yr, ramp[3])
    cv.line(xa, fB, xa+ins, yr, ramp[3]); cv.line(xb-1, fB, xb-1-ins, yr, ramp[3])
    cv.hline(xa+ins, yr, xb-xa-2*ins, ramp[0]); cv.hline(xa+ins, yr+1, xb-xa-2*ins, ramp[3])
    cv.hline(xa, fF-1, xb-xa, ramp[3]); cv.hline(xa, fF-2, xb-xa, ramp[2])
    cv.hline(x0, fF, W, 'cr4'); cv.hline(x0, fF+1, W, 'cr3')
    return fF+2

def roof_flat(cv, x0, yF, W, D, H, wallmat, trim=('cr1','cr2','cr3'), deck=None, par=6):
    """Laje com platibanda. H já inclui a platibanda."""
    eF, eB = yF - H, yF - D - H
    xa, xb = x0 - 1, x0 + W + 1
    deck = deck or t_slab(R('sl'), 'deck')
    cv.rect(xa, eB, xb-xa, eF-eB+2, deck)                  # laje
    cv.rect(xa, eB, xb-xa, par, wallmat)                    # face interna da platibanda do fundo
    cv.hline(xa, eB+par-1, xb-xa, 'cr3')
    cv.rect(xa, eB-2, xb-xa, 2, trim[0]); cv.hline(xa, eB-2, xb-xa, trim[0])  # capa fundo
    cv.vline(xa, eB, eF-eB+2, trim[0]); cv.vline(xb-1, eB, eF-eB+2, trim[1])  # capa laterais
    cv.rect(xa, eF, xb-xa, 3, trim[0]); cv.hline(xa, eF+2, xb-xa, trim[2])    # capa frente
    cv.hline(xa, eF+3, xb-xa, 'cr4')
    return eF+4

# ---------- aberturas ----------
def window_sliding(w=32, hh=28, frame='mt2'):
    c = Canvas(w, hh)
    c.rect(0,0,w,hh-3,'mt3'); c.rect(1,1,w-2,hh-5,'mt1')
    pw = (w-6)//2
    for i,px0 in enumerate((2, 2+pw+2)):
        c.rect(px0,2,pw,hh-7,'gl3')
        c.rect(px0,2,pw,2,'gl2')
        c.line(px0+2,hh-9,px0+pw//2+2,4,'gl2'); c.line(px0+3,hh-9,px0+pw//2+3,5,'gl2')
        c.line(px0+pw-4,hh-8,px0+pw-1,hh-12,'gl1')
    c.vline(w//2-1,1,hh-5,'mt3')
    c.rect(-0,hh-3,w,3,'wh2'); c.hline(0,hh-1,w,'wh3')
    return c

def window_louver(w=24, hh=30):
    c = Canvas(w, hh)
    c.rect(0,0,w,hh-3,'wd4'); c.rect(2,2,w-4,hh-7,'wd2')
    for y in range(3,hh-6,3):
        c.hline(2,y,w-4,'wd1'); c.hline(2,y+1,w-4,'wd3')
    c.vline(w//2,2,hh-7,'wd4')
    c.rect(-0,hh-3,w,3,'wh2'); c.hline(0,hh-1,w,'wh3')
    return c

def window_bars(w=32, hh=32):
    c = Canvas(w, hh)
    c.rect(0,0,w,hh-3,'gr4'); c.rect(2,2,w-4,hh-7,'gl3'); c.rect(2,2,w-4,3,'gl2')
    for x in range(5,w-3,5): c.vline(x,2,hh-7,'gr4'); c.vline(x+1,2,hh-7,'mt3')
    for y in range(10,hh-5,9): c.hline(2,y,w-4,'gr4')
    c.line(5,hh-9,12,10,'gl2')
    c.rect(-0,hh-3,w,3,'wh2'); c.hline(0,hh-1,w,'wh3')
    return c

def window_big(w=48, hh=36):
    c = Canvas(w, hh)
    c.rect(0,0,w,hh,'ink2');
    pw = (w-4)//3
    for i in range(3):
        x = 2+i*(pw)
        c.rect(x,2,pw-1,hh-4,'gl3'); c.rect(x,2,pw-1,3,'gl2')
        c.line(x+2,hh-6,x+pw-3,6,'gl2'); c.line(x+3,hh-6,x+pw-2,7,'gl2')
        c.line(x+pw-6,hh-5,x+pw-2,hh-10,'gl1')
    c.hline(0,hh-1,w,'mt3')
    return c

def window_basc(w=16, hh=10):
    c = Canvas(w, hh)
    c.rect(0,0,w,hh,'mt2'); c.rect(1,1,w-2,hh-2,'gl3'); c.hline(1,1,w-2,'gl2')
    c.line(3,hh-3,7,3,'gl1'); c.hline(0,hh-1,w,'wh3')
    return c

def door_wood(w=32, hh=48, ramp='wd', handle='yl2'):
    c = Canvas(w, hh)
    c.rect(0,0,w,hh,ramp+'4'); c.rect(2,2,w-4,hh-2,ramp+'2'); c.hline(2,2,w-4,ramp+'1')
    for (y0,y1) in ((6,22),(26,44)):
        c.frame(6,y0,w-12,y1-y0,ramp+'3'); c.hline(7,y0+1,w-14,ramp+'1')
    c.px(w-8,hh//2,handle); c.px(w-8,hh//2+1,handle)
    c.rect(0,hh-2,w,2,'mt2')
    return c

def door_glass(w=32, hh=48):
    c = Canvas(w, hh)
    c.rect(0,0,w,hh,'gr4'); c.rect(3,3,w-6,hh-5,'gl3'); c.rect(3,3,w-6,4,'gl2')
    c.line(6,hh-10,14,10,'gl2'); c.line(7,hh-10,15,10,'gl2'); c.line(w-12,hh-6,w-6,hh-16,'gl1')
    c.vline(w-7,hh//2-6,14,'mt1'); c.rect(0,hh-2,w,2,'mt2')
    return c

def door_white(w=32, hh=48):
    c = Canvas(w, hh)
    c.rect(0,0,w,hh,'mt3'); c.rect(2,2,w-4,hh-2,'wh2'); c.hline(2,2,w-4,'wh')
    c.rect(7,7,w-14,16,'gl3'); c.hline(7,7,w-14,'gl2'); c.line(9,20,15,9,'gl2')
    c.frame(7,28,w-14,14,'wh3'); c.px(w-8,30,'yl2'); c.px(w-8,31,'yl2')
    c.rect(0,hh-2,w,2,'mt2')
    return c

def door_shop(w=40, hh=48):
    c = Canvas(w, hh)
    c.rect(0,0,w,hh,'mt4');
    for x0 in (2, w//2+1):
        c.rect(x0,2,w//2-3,hh-4,'gl3'); c.rect(x0,2,w//2-3,3,'gl2'); c.line(x0+2,hh-8,x0+8,8,'gl2')
        c.rect(x0,hh//2-2,w//2-3,1,'mt3')
    c.vline(w//2-3,hh//2-6,12,'mt1'); c.vline(w//2+2,hh//2-6,12,'mt1')
    c.rect(0,hh-2,w,2,'mt2')
    return c

def garage_tilt(w=64, hh=44, colour='mt'):
    c = Canvas(w, hh)
    c.rect(0,0,w,hh,'mt4'); c.rect(2,2,w-4,hh-2,colour+'2')
    for y in range(4,hh-2,8):
        c.hline(2,y,w-4,colour+'1'); c.hline(2,y+1,w-4,colour+'3'); c.hline(2,y+7,w-4,colour+'3') if y+7<hh-2 else None
    c.rect(2,6,w-4,4,'gl3'); c.hline(2,6,w-4,'gl2')   # visor
    c.rect(w//2-4,hh-8,8,2,'mt1')
    return c

def garage_roll(w=48, hh=44):
    c = Canvas(w, hh)
    c.rect(0,0,w,hh,'mt4'); c.rect(2,2,w-4,hh-2,'wh3')
    for y in range(3,hh-2,3): c.hline(2,y,w-4,'wh2'); c.hline(2,y+1,w-4,'mt2')
    c.rect(w//2-3,hh-6,6,2,'mt4')
    return c

def gate_bars(w=32, hh=40, tone='gr4'):
    c = Canvas(w, hh)
    c.frame(0,0,w,hh,tone); c.hline(0,6,w,tone); c.hline(0,hh-8,w,tone)
    for x in range(3,w-1,4): c.vline(x,1,hh-2,tone); c.px(x,0,'mt1')
    c.vline(w-6,hh//2-4,8,'yl2')
    return c

def shopwin(w=64, hh=38, kind=0):
    c = Canvas(w, hh)
    c.rect(0,0,w,hh,'mt4'); c.rect(2,2,w-4,hh-6,'gl3'); c.rect(2,2,w-4,4,'gl2')
    pw = w//2
    c.vline(pw,2,hh-6,'mt4')
    # produtos na vitrine
    items = [('re2','yl2','gg2','bu2'),('or2','wh2','pu2','gg1'),('yl2','re1','bu1','tc2')][kind%3]
    for i in range(5):
        x = 6 + i*((w-14)//5); hgt = 5 + int(h('v',kind,i)*8)
        c.rect(x, hh-6-hgt, 7, hgt, items[i%4]); c.hline(x, hh-6-hgt, 7, 'wh2')
    c.line(6,hh-9,16,5,'gl2'); c.line(w-16,hh-8,w-8,hh-18,'gl1')
    c.rect(0,hh-4,w,4,'gr3'); c.hline(0,hh-4,w,'gr2')
    return c

def awning(w=64, colours=('re2','wh'), hgt=12, scallop=True):
    c = Canvas(w, hgt)
    for x in range(w):
        col = colours[(x//8)%2]
        c.vline(x,0,hgt-3,col)
        c.vline(x,hgt-3,3 if not scallop else (3 if (x%8) in (1,2,3,4,5,6) else 2),col)
    c.hline(0,0,w,colours[0]); c.hline(0,hgt-1,w,'ink2') if False else None
    for x in range(w):
        if c.get(x,hgt-1): c.px(x,hgt-1,'gr3')
    c.hline(0,hgt-4,w,'gr3') if False else None
    return c

def stair(w, c1='cr2', c2='cr3'):
    c = Canvas(w, 4); c.rect(0,0,w,3,c1); c.hline(0,0,w,'cr1'); c.hline(0,3,w,c2); return c

def railing(w=32, hh=10, tone='mt2'):
    c = Canvas(w, hh)
    c.hline(0,0,w,tone); c.hline(0,1,w,'mt1'); c.hline(0,hh-1,w,tone)
    for x in range(0,w,4): c.vline(x,1,hh-2,tone)
    return c

def put(cv, sub, x, y): cv.blit(sub, x, y)


def deck_joints(cv, x, y, w, hh, step=28):
    for xx in range(x+step, x+w-4, step): cv.vline(xx, y+8, hh-10, 'sl3')
    for yy in range(y+step, y+hh-4, step): cv.hline(x+2, yy, w-4, 'sl3')

def tank_round(cv, x, y):
    cv.rect(x, y+6, 26, 14, 'mt1'); cv.vline(x, y+6, 14, 'mt2'); cv.vline(x+25, y+6, 14, 'mt3')
    cv.ellipse(x+13, y+6, 13, 5, 'mt1'); cv.ellipse(x+13, y+6, 9, 3, 'mt2'); cv.hline(x+2, y+13, 22, 'mt3')
    cv.rect(x+4, y+19, 3, 4, 'mt3'); cv.rect(x+19, y+19, 3, 4, 'mt3')

def ac_unit(cv, x, y):
    cv.rect(x, y+4, 20, 12, 'wh2'); cv.hline(x, y+4, 20, 'wh'); cv.hline(x, y+15, 20, 'wh3')
    cv.ellipse(x+10, y+10, 6, 4, 'mt3'); cv.px(x+10, y+10, 'mt1')
    cv.rect(x+1, y+16, 18, 2, 'mt4')

def vent(cv, x, y):
    cv.rect(x, y+2, 8, 10, 'mt2'); cv.vline(x, y+2, 10, 'mt1'); cv.vline(x+7, y+2, 10, 'mt3')
    cv.rect(x-1, y, 10, 3, 'mt1'); cv.hline(x-1, y+2, 10, 'mt3')

def skylight(cv, x, y):
    cv.rect(x, y, 22, 14, 'mt3'); cv.rect(x+2, y+2, 18, 10, 'gl3'); cv.line(x+4, y+10, x+10, y+3, 'gl2'); cv.hline(x, y+13, 22, 'mt4')

def solar(cv, x, y, n=3):
    for i in range(n):
        sx = x + i*28
        cv.rect(sx, y, 25, 17, 'bu3'); cv.frame(sx, y, 25, 17, 'mt2')
        for k in range(1, 4): cv.vline(sx+k*6, y+1, 15, 'bu2')
        cv.hline(sx+1, y+8, 23, 'bu2'); cv.hline(sx+1, y+16, 23, 'mt4')

def clutter(cv, x0, y0, W, hh, seed, kinds):
    """Distribui objetos de laje em células, sem sobreposição (determinístico)."""
    fns = {'tank': (tank_round, 28, 24), 'ac': (ac_unit, 22, 20), 'vent': (vent, 10, 14), 'sky': (skylight, 24, 15)}
    cx = x0 + 10
    i = 0
    cells = []
    for gx in range(x0+8, x0+W-34, 40):
        for gy in range(y0+10, y0+hh-30, 34): cells.append((gx, gy))
    for (gx, gy) in cells:
        k = kinds[int(h(seed, gx, gy)*len(kinds)) % len(kinds)] if h(seed, gx, gy, 1) < .45 else None
        if k:
            fn, w, hh2 = fns[k]; fn(cv, gx + int(h(seed, gx, 3)*8), gy + int(h(seed, gy, 4)*6))
