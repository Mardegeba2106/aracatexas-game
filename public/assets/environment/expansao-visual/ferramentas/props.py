from paint import *
import math

def blob(cv, circles, ramp, seed, light=(-0.5, -0.75)):
    top = min(c[1]-c[2] for c in circles); bot = max(c[1]+c[2] for c in circles)
    for (cx, cy, r) in circles:
        for y in range(int(cy-r)-1, int(cy+r)+2):
            for x in range(int(cx-r)-1, int(cx+r)+2):
                nx, ny = (x+.5-cx)/r, (y+.5-cy)/r
                if nx*nx + ny*ny > 1: continue
                lc = -(nx*light[0] + ny*light[1])            # sombra própria do tufo
                gy = ((y - top) / max(1, bot - top)) * 1.4 - 0.7   # sombra global (parte baixa mais escura)
                l = 0.45*lc + 0.75*gy
                t = 3 if l > .62 else (2 if l > .12 else (1 if l > -.38 else 0))
                v = h(seed, x, y)
                if v < .08: t = max(0, t-1)
                elif v > .94: t = min(3, t+1)
                cv.px(x, y, ramp[t])

def shadow_ellipse(cv, cx, cy, rx, ry):
    cv.ellipse(cx, cy, rx, ry, 'shadow'); cv.base = (cx, cy-1)

def trunk(cv, x, y, w, hh, taper=0):
    for j in range(hh):
        ww = w - (taper if j < hh//3 else 0)
        xx = x + (w-ww)//2
        cv.rect(xx, y+j, ww, 1, 'tk2'); cv.px(xx, y+j, 'tk1'); cv.px(xx+ww-1, y+j, 'tk3')
        if h('tr', x, j) < .18: cv.px(xx+1+int(h('t2', j)*(ww-2)), y+j, 'tk3')

def tree_mango():
    cv = Canvas(120, 130); shadow_ellipse(cv, 60, 122, 30, 6)
    trunk(cv, 54, 84, 12, 38); cv.rect(50, 117, 20, 5, 'tk2'); cv.hline(50, 117, 20, 'tk1')
    c = [(36,70,20),(84,70,20),(60,58,26),(44,44,22),(76,44,22),(60,34,22),(28,56,14),(92,56,14),(60,76,18)]
    blob(cv, c, R('lf'), 'mg'); return cv, 'base'

def tree_ipe(col='yl'):
    cv = Canvas(100, 120); shadow_ellipse(cv, 50, 112, 24, 5)
    trunk(cv, 45, 70, 9, 42); cv.rect(42, 107, 15, 5, 'tk2'); cv.hline(42, 107, 15, 'tk1')
    c = [(30,58,16),(70,58,16),(50,46,22),(36,36,16),(64,36,16),(50,26,16)]
    blob(cv, c, R(col) if col!='yl' else ['yl1','yl2','yl3','or2'], 'ip'+col)
    for i in range(24):
        x = 24 + int(h('f', i, col)*52); y = 16 + int(h('g', i, col)*50)
        if cv.get(x, y): cv.px(x, y, 'wh2' if col=='pk' else 'yl1')
    return cv, 'base'

def tree_palm():
    cv = Canvas(100, 150); shadow_ellipse(cv, 50, 142, 14, 4)
    for j in range(90):
        y = 140-j; w = 8 if j < 80 else 6
        cv.rect(46, y, w, 1, 'tk1' if (j//4)%2 else 'tk2'); cv.px(46, y, 'tk1'); cv.px(46+w-1, y, 'tk3')
        if j % 4 == 0: cv.hline(46, y, w, 'tk3')
    cv.rect(42, 136, 16, 6, 'tk2'); cv.hline(42, 136, 16, 'tk1')
    cx, cy = 50, 48
    cv.rect(46, 44, 9, 10, 'gn4')
    ang = [(-46,-6),(-40,10),(-26,22),(-10,26),(10,26),(26,22),(40,10),(46,-6),(-30,-18),(30,-18),(-12,-24),(12,-24),(0,-30)]
    for (dx, dy) in ang:
        cv.line(cx, cy, cx+dx, cy+dy, 'lf3'); cv.line(cx, cy+1, cx+dx, cy+dy+1, 'lf4')
        # folíolos
        for t in range(1, 8):
            px_, py_ = cx+dx*t//8, cy+dy*t//8
            cv.line(px_, py_, px_ + (3 if dx>=0 else -3), py_+3, 'lf2'); cv.line(px_, py_, px_ + (3 if dx>=0 else -3), py_-2, 'lf3')
    cv.ellipse(cx+2, cy+2, 4, 4, 'lf4'); cv.px(cx, cy, 'lf1')
    return cv, 'base'

def tree_small():
    cv = Canvas(64, 84); shadow_ellipse(cv, 32, 78, 16, 4)
    trunk(cv, 28, 48, 7, 28)
    blob(cv, [(20,40,13),(44,40,13),(32,30,17),(32,48,12)], R('lf'), 'sm')
    cv.rect(24, 72, 16, 5, 'mt3'); cv.hline(24, 72, 16, 'mt2')  # grade de proteção da base
    return cv, 'base'

def bush(w=40):
    cv = Canvas(w, 28); shadow_ellipse(cv, w//2, 25, w//2-4, 3)
    blob(cv, [(w*.28,16,10),(w*.72,16,10),(w*.5,12,12)], R('lf'), 'bu'+str(w)); return cv, 'base'

def hedge(w=32):
    cv = Canvas(w, 34)
    for y in range(4, 32):
        for x in range(0, w):
            v = h('hg', x, y); t = 0 if (y < 9 and v < .5) else (1 if y < 20 else 2)
            if y > 27: t = 3
            if v < .08: t = max(0, t-1)
            cv.px(x, y, R('lf')[t])
    cv.hline(0, 3, w, 'lf2')
    for x in range(1, w, 3): cv.px(x, 4, 'lf1')
    return cv, 'base'

def banana():
    cv = Canvas(72, 84); shadow_ellipse(cv, 36, 78, 14, 3)
    cv.rect(33, 38, 6, 38, 'gn3'); cv.vline(33, 38, 38, 'gn2'); cv.vline(38, 38, 38, 'gn4')
    leaves = [(-30,-6,1),(-26,12,1),(-12,-14,0),(12,-14,0),(26,12,1),(30,-6,1),(-18,22,1),(18,22,1)]
    for (dx, dy, d) in leaves:
        cx, cy = 36, 36
        pts = []
        for t in range(0, 11):
            x = cx + dx*t//10; y = cy + dy*t//10 + (t*t)//9
            half = 1 + int(4*math.sin(math.pi*t/10))
            pts.append((x, y, half))
        for (x, y, half) in pts:
            cv.rect(x-half, y-1, 2*half+1, 3, 'lf3'); cv.rect(x-half, y-1, 2*half+1, 1, 'lf2'); cv.px(x, y, 'lf4')
        for (x, y, half) in pts[::2]:
            cv.px(x-half, y, 'lf1')
    cv.rect(31, 34, 10, 6, 'lf4'); cv.rect(30, 40, 3, 8, 'yl2'); cv.rect(34, 42, 3, 8, 'yl3')
    return cv, 'base'

def flowerbed(w=48):
    cv = Canvas(w, 22)
    cv.rect(0, 10, w, 12, 'tk2'); cv.hline(0, 10, w, 'tk1'); cv.hline(0, 21, w, 'tk3')
    cv.rect(2, 2, w-4, 10, 'lf3')
    for i in range(18):
        x = 3 + int(h('fl', i, w)*(w-8)); y = 1 + int(h('fm', i, w)*8)
        cv.px(x, y, ['re1','yl1','wh','pu1','or1'][i % 5]); cv.px(x+1, y, 'lf4')
    return cv, 'base'

def pot_plant():
    cv = Canvas(22, 32)
    cv.rect(4, 18, 14, 12, 'tc2'); cv.hline(3, 18, 16, 'tc1'); cv.hline(4, 29, 14, 'tc4'); cv.vline(16, 19, 10, 'tc3')
    blob(cv, [(11,10,8),(6,13,6),(16,13,6)], R('lf'), 'pt')
    return cv, 'base'

# ---------- mobiliário urbano ----------
def post_light():
    cv = Canvas(52, 132); shadow_ellipse(cv, 12, 128, 8, 2)
    cv.rect(10, 8, 5, 120, 'mt2'); cv.vline(10, 8, 120, 'mt1'); cv.vline(14, 8, 120, 'mt3')
    cv.rect(8, 120, 9, 8, 'mt3'); cv.hline(8, 120, 9, 'mt2')
    cv.rect(10, 6, 34, 4, 'mt2'); cv.hline(10, 6, 34, 'mt1')
    cv.rect(34, 10, 14, 5, 'mt4'); cv.rect(35, 15, 12, 2, 'yl1')
    return cv, 'pole'

def post_power():
    cv = Canvas(64, 140); shadow_ellipse(cv, 32, 136, 10, 2)
    cv.rect(28, 6, 8, 130, 'sl2'); cv.vline(28, 6, 130, 'sl1'); cv.vline(35, 6, 130, 'sl3')
    for y in range(20, 130, 14): cv.hline(28, y, 8, 'sl3')
    cv.rect(10, 14, 44, 4, 'wd3'); cv.rect(10, 14, 44, 1, 'wd2')
    for x in (12, 28, 50): cv.rect(x, 9, 3, 5, 'mt1'); cv.px(x+1, 9, 'wh')
    cv.rect(38, 36, 16, 20, 'gr3'); cv.frame(38, 36, 16, 20, 'gr4'); cv.hline(38, 40, 16, 'gr2'); cv.rect(44, 56, 4, 4, 'mt4')
    cv.rect(24, 124, 16, 12, 'sl3'); cv.hline(24, 124, 16, 'sl2')
    return cv, 'pole'

def traffic_light():
    cv = Canvas(36, 116); shadow_ellipse(cv, 12, 112, 7, 2)
    cv.rect(10, 30, 5, 82, 'mt3'); cv.vline(10, 30, 82, 'mt2'); cv.rect(8, 106, 9, 6, 'mt4')
    cv.rect(6, 4, 14, 32, 'gr4'); cv.frame(6, 4, 14, 32, 'ink2')
    for i, c in enumerate(('re2', 'yl2', 'gg2')):
        cv.ellipse(13, 10+i*10, 4, 4, c); cv.px(11, 8+i*10, 'wh')
    cv.rect(20, 8, 3, 3, 'gr4')
    return cv, 'pole'

def hydrant():
    cv = Canvas(20, 26); shadow_ellipse(cv, 10, 23, 8, 2)
    cv.rect(5, 6, 10, 16, 're2'); cv.vline(5, 6, 16, 're1'); cv.vline(14, 6, 16, 're3')
    cv.rect(3, 12, 14, 4, 're2'); cv.hline(3, 12, 14, 're1'); cv.ellipse(10, 5, 5, 3, 're2'); cv.hline(7, 3, 6, 're1')
    cv.rect(4, 21, 12, 3, 're3'); cv.px(1, 13, 'mt2'); cv.px(18, 13, 'mt2')
    return cv, 'base'

def bin_street():
    cv = Canvas(24, 32); shadow_ellipse(cv, 12, 29, 9, 2)
    cv.rect(4, 8, 16, 20, 'gg3'); cv.vline(4, 8, 20, 'gg2'); cv.vline(19, 8, 20, 'gg3')
    cv.rect(3, 6, 18, 4, 'gg2'); cv.hline(3, 6, 18, 'gg1')
    for x in range(7, 19, 3): cv.vline(x, 12, 12, 'gg3')
    cv.rect(2, 27, 4, 2, 'mt4'); cv.rect(18, 27, 4, 2, 'mt4')
    return cv, 'base'

def dumpster():
    cv = Canvas(72, 44); shadow_ellipse(cv, 36, 41, 32, 3)
    cv.rect(2, 10, 68, 26, 'bu2'); cv.hline(2, 10, 68, 'bu1'); cv.hline(2, 35, 68, 'bu3')
    for x in range(6, 68, 12): cv.vline(x, 12, 22, 'bu3')
    cv.rect(0, 6, 72, 6, 'bu3'); cv.hline(0, 6, 72, 'bu2')
    cv.rect(4, 36, 6, 3, 'mt4'); cv.rect(62, 36, 6, 3, 'mt4')
    cv.text(36, 20, 'CACAMBA', 'wh', 'center') if False else None
    return cv, 'base'

def bench():
    cv = Canvas(56, 32); shadow_ellipse(cv, 28, 29, 24, 3)
    cv.rect(2, 4, 52, 4, 'wd2'); cv.hline(2, 4, 52, 'wd1'); cv.rect(2, 10, 52, 4, 'wd2'); cv.hline(2, 10, 52, 'wd1')
    cv.rect(2, 16, 52, 5, 'wd2'); cv.hline(2, 16, 52, 'wd1'); cv.hline(2, 20, 52, 'wd4')
    for x in (4, 46): cv.rect(x, 4, 4, 24, 'mt3'); cv.vline(x, 4, 24, 'mt2'); cv.rect(x-1, 26, 6, 2, 'mt4')
    return cv, 'base'

def bus_stop():
    cv = Canvas(100, 100); shadow_ellipse(cv, 50, 95, 42, 4)
    cv.rect(8, 8, 84, 8, 'bu3'); cv.hline(8, 8, 84, 'bu2'); cv.rect(10, 4, 80, 5, 'bu2'); cv.hline(10, 4, 80, 'bu1')
    for x in (10, 86): cv.rect(x, 16, 4, 76, 'mt3'); cv.vline(x, 16, 76, 'mt2')
    cv.rect(14, 16, 72, 52, 'gl3'); cv.rect(14, 16, 72, 4, 'gl2')
    cv.line(22, 62, 36, 22, 'gl2'); cv.line(24, 62, 38, 22, 'gl2'); cv.line(58, 62, 70, 30, 'gl1')
    cv.rect(18, 70, 64, 4, 'wd2'); cv.hline(18, 70, 64, 'wd1'); cv.rect(18, 76, 64, 4, 'wd2'); cv.hline(18, 76, 64, 'wd1')
    cv.rect(20, 80, 3, 10, 'mt3'); cv.rect(77, 80, 3, 10, 'mt3')
    cv.rect(70, 20, 14, 20, 'wh2'); cv.frame(70, 20, 14, 20, 'mt3'); cv.text(77, 24, 'ONIBUS', 'bu3', 'center') if False else None
    cv.rect(72, 22, 10, 4, 'bu2'); cv.rect(72, 28, 10, 2, 'mt2'); cv.rect(72, 32, 10, 2, 'mt2')
    return cv, 'base'

def payphone():
    cv = Canvas(30, 50); shadow_ellipse(cv, 15, 46, 10, 2)
    cv.ellipse(15, 18, 13, 14, 'or2'); cv.rect(2, 18, 26, 6, 'or2')
    cv.ellipse(15, 16, 9, 9, 'or1'); cv.ellipse(15, 18, 7, 7, 'ink2'); cv.rect(10, 12, 10, 8, 'gl3')
    cv.hline(6, 6, 14, 'or1')
    cv.rect(11, 30, 8, 14, 'mt3'); cv.rect(8, 42, 14, 3, 'mt4'); cv.rect(12, 28, 6, 3, 'mt2')
    return cv, 'base'

def mailbox():
    cv = Canvas(20, 40); shadow_ellipse(cv, 10, 37, 8, 2)
    cv.rect(8, 16, 4, 20, 'mt3'); cv.rect(2, 2, 16, 14, 'yl2'); cv.ellipse(10, 3, 8, 3, 'yl2'); cv.hline(3, 6, 14, 'yl1')
    cv.rect(5, 10, 10, 2, 'ink2'); cv.rect(5, 14, 10, 1, 'yl3')
    return cv, 'base'

def sign_stop():
    cv = Canvas(30, 70); shadow_ellipse(cv, 15, 67, 6, 2)
    cv.rect(13, 22, 4, 46, 'mt2'); cv.vline(13, 22, 46, 'mt1'); cv.vline(16, 22, 46, 'mt3')
    cv.poly([(9,2),(21,2),(28,9),(28,21),(21,28),(9,28),(2,21),(2,9)], 'wh'); cv.poly([(10,4),(20,4),(26,10),(26,20),(20,26),(10,26),(4,20),(4,10)], 're2')
    cv.text(15, 12, 'PARE', 'wh', 'center')
    return cv, 'pole'

def sign_street(label='AV. BRASIL'):
    cv = Canvas(60, 76); shadow_ellipse(cv, 30, 73, 6, 2)
    cv.rect(28, 14, 4, 58, 'mt2'); cv.vline(28, 14, 58, 'mt1'); cv.vline(31, 14, 58, 'mt3')
    cv.rect(2, 2, 56, 14, 'bu3'); cv.frame(2, 2, 56, 14, 'wh'); cv.text(30, 7, label, 'wh', 'center')
    return cv, 'pole'

def sign_speed(n='40'):
    cv = Canvas(30, 70); shadow_ellipse(cv, 15, 67, 6, 2)
    cv.rect(13, 28, 4, 40, 'mt2'); cv.vline(13, 28, 40, 'mt1')
    cv.ellipse(15, 14, 14, 14, 're2'); cv.ellipse(15, 14, 10, 10, 'wh'); cv.text(15, 11, n, 'ink', 'center')
    return cv, 'pole'

def sign_noparking():
    cv = Canvas(30, 70); shadow_ellipse(cv, 15, 67, 6, 2)
    cv.rect(13, 28, 4, 40, 'mt2'); cv.vline(13, 28, 40, 'mt1')
    cv.ellipse(15, 14, 14, 14, 're2'); cv.ellipse(15, 14, 10, 10, 'bu2'); cv.text(15, 11, 'E', 'wh', 'center')
    cv.line(7, 22, 23, 6, 're2'); cv.line(8, 22, 24, 6, 're2')
    return cv, 'pole'

def billboard():
    cv = Canvas(130, 130); shadow_ellipse(cv, 65, 126, 40, 3)
    for x in (30, 92): cv.rect(x, 60, 8, 66, 'mt3'); cv.vline(x, 60, 66, 'mt2')
    cv.rect(4, 6, 122, 60, 'mt4'); cv.rect(8, 10, 114, 52, 'wh2')
    cv.rect(8, 10, 114, 52, 'bu2'); cv.rect(8, 10, 114, 8, 'bu3')
    cv.text(65, 28, 'ANUNCIE AQUI', 'wh', 'center'); cv.text(65, 42, 'ARACATEXAS', 'yl1', 'center')
    cv.rect(4, 66, 122, 4, 'mt3'); cv.hline(4, 66, 122, 'mt2')
    return cv, 'base'

def table_set():
    cv = Canvas(70, 52); shadow_ellipse(cv, 35, 48, 30, 3)
    cv.ellipse(35, 22, 20, 8, 'wh'); cv.ellipse(35, 22, 18, 6, 'wh2'); cv.rect(33, 26, 4, 18, 'wh3')
    cv.ellipse(35, 44, 8, 2, 'wh3')
    for (x, y) in ((8, 20), (54, 20)):
        cv.rect(x, y, 10, 8, 're2'); cv.hline(x, y, 10, 're1'); cv.rect(x, y+8, 2, 12, 'wh3'); cv.rect(x+8, y+8, 2, 12, 'wh3')
        cv.rect(x, y-8, 10, 8, 're2'); cv.hline(x, y-8, 10, 're1')
    return cv, 'base'

def umbrella():
    cv = Canvas(60, 74); shadow_ellipse(cv, 30, 70, 14, 3)
    cv.rect(29, 24, 3, 46, 'mt2');
    cv.poly([(2, 24), (30, 4), (58, 24)], 'yl2')
    for i, x in enumerate(range(2, 58, 9)):
        cv.poly([(x, 24), (30, 4), (x+9, 24)], 're2' if i % 2 == 0 else 'wh')
    cv.hline(2, 24, 56, 're3'); cv.rect(24, 66, 13, 3, 'mt4')
    return cv, 'base'

def cone():
    cv = Canvas(16, 22); shadow_ellipse(cv, 8, 19, 7, 2)
    cv.poly([(3, 17), (13, 17), (10, 3), (6, 3)], 'or2'); cv.rect(5, 8, 6, 2, 'wh'); cv.rect(4, 12, 8, 2, 'wh'); cv.rect(1, 17, 14, 3, 'mt4')
    return cv, 'base'

def newsstand():
    cv = Canvas(76, 84); shadow_ellipse(cv, 38, 80, 34, 3)
    cv.rect(6, 22, 64, 54, 'bu2'); cv.rect(6, 22, 64, 4, 'bu1'); cv.hline(6, 75, 64, 'bu3')
    cv.rect(10, 34, 56, 28, 'gl3'); cv.rect(10, 34, 56, 3, 'gl2')
    for i in range(7):
        c = ['re2', 'yl2', 'gg2', 'wh', 'pu1', 'or2', 'bu1'][i]; cv.rect(12+i*8, 46, 6, 14, c); cv.hline(12+i*8, 46, 6, 'wh2')
    cv.rect(2, 8, 72, 16, 'yl2'); cv.hline(2, 8, 72, 'yl1')
    for x in range(2, 72, 9): cv.rect(x, 8, 5, 16, 're2')
    cv.hline(2, 23, 72, 'yl3'); cv.rect(10, 64, 56, 10, 'gr3')
    return cv, 'base'

def popcorn():
    cv = Canvas(52, 60); shadow_ellipse(cv, 26, 56, 18, 3)
    cv.rect(10, 22, 32, 26, 'wh2'); cv.hline(10, 22, 32, 'wh'); cv.rect(12, 26, 28, 14, 'gl3'); cv.rect(13, 28, 10, 8, 'yl1')
    cv.ellipse(26, 16, 14, 9, 're2'); cv.rect(12, 16, 28, 4, 're2'); cv.hline(14, 12, 24, 're1')
    cv.rect(24, 4, 3, 8, 'mt3'); cv.ellipse(12, 52, 5, 5, 'ink2'); cv.ellipse(40, 52, 5, 5, 'ink2'); cv.ellipse(12, 52, 2, 2, 'mt2'); cv.ellipse(40, 52, 2, 2, 'mt2')
    cv.rect(10, 48, 32, 3, 'mt3')
    return cv, 'base'

def bike_rack():
    cv = Canvas(56, 30); shadow_ellipse(cv, 28, 27, 24, 2)
    for x in range(6, 52, 10):
        cv.rect(x, 6, 3, 18, 'mt2'); cv.hline(x-2, 5, 7, 'mt1'); cv.rect(x-2, 22, 7, 2, 'mt4')
    return cv, 'base'

def planter_box():
    cv = Canvas(40, 30)
    cv.rect(2, 12, 36, 14, 'sl2'); cv.hline(2, 12, 36, 'sl1'); cv.hline(2, 25, 36, 'sl4'); cv.vline(37, 13, 12, 'sl3')
    blob(cv, [(12,8,7),(20,6,8),(29,8,7)], R('lf'), 'plb')
    return cv, 'base'

def water_fountain():
    cv = Canvas(24, 44); shadow_ellipse(cv, 12, 41, 9, 2)
    cv.rect(8, 16, 8, 24, 'mt2'); cv.vline(8, 16, 24, 'mt1'); cv.rect(3, 10, 18, 8, 'mt1'); cv.hline(3, 10, 18, 'wh'); cv.rect(5, 12, 14, 3, 'gl3')
    cv.rect(10, 6, 4, 5, 'mt3'); cv.rect(6, 38, 12, 3, 'mt4')
    return cv, 'base'

# ---------- muros, cercas, portões (peças de 32 px de largura, vista frontal) ----------
def muro_baixo(ramp='cr', hh=36, seed='mb'):
    r = R(ramp) if ramp != 'wh' else ['wh','wh2','wh3','wh4']
    cv = Canvas(32, hh+4)
    cv.rect(0, 4, 32, hh, plaster(r, seed)); cv.rect(0, hh+4-4, 32, 4, 'gr3'); cv.hline(0, hh+4-4, 32, 'gr2')
    cv.rect(-0, 0, 32, 4, r[0]); cv.hline(0, 3, 32, r[2])
    return cv, 'wall'

def muro_alto(ramp='cr', seed='ma'):
    r = R(ramp) if ramp != 'wh' else ['wh','wh2','wh3','wh4']
    cv = Canvas(32, 72)
    cv.rect(0, 12, 32, 56, plaster(r, seed)); cv.rect(0, 64, 32, 4, 'gr3'); cv.hline(0, 64, 32, 'gr2')
    cv.rect(0, 8, 32, 4, r[0]); cv.hline(0, 11, 32, r[2])
    for x in (2, 10, 18, 26): cv.vline(x, 0, 8, 'mt3'); cv.px(x, 0, 'mt1')   # cerca/arame
    cv.hline(0, 2, 32, 'mt3'); cv.hline(0, 5, 32, 'mt3')
    return cv, 'wall'

def grade_metal(tone='gr4', hh=48):
    cv = Canvas(32, hh+2)
    cv.rect(0, hh-10, 32, 10, 'cr2'); cv.hline(0, hh-10, 32, 'cr1'); cv.hline(0, hh-1, 32, 'gr3')
    cv.hline(0, 4, 32, tone); cv.hline(0, hh-12, 32, tone)
    for x in range(1, 32, 4): cv.vline(x, 2, hh-12, tone); cv.px(x, 1, 'mt1'); cv.px(x, 2, 'mt2')
    return cv, 'wall'

def alambrado():
    cv = Canvas(32, 56)
    for x in (0, 31): cv.rect(x, 4, 2, 50, 'mt3'); cv.px(x, 3, 'mt1')
    cv.hline(0, 4, 32, 'mt2'); cv.hline(0, 52, 32, 'mt2')
    for y in range(6, 52):
        for x in range(2, 30):
            if (x + y) % 8 == 0 or (x - y) % 8 == 0: cv.px(x, y, 'mt2')
    cv.rect(0, 52, 32, 2, 'gr3')
    return cv, 'wall'

def cerca_madeira():
    cv = Canvas(32, 40)
    for x in range(1, 32, 6):
        cv.rect(x, 4, 5, 34, 'wd2'); cv.vline(x, 4, 34, 'wd1'); cv.vline(x+4, 4, 34, 'wd3'); cv.hline(x, 4, 5, 'wd1'); cv.px(x, 3, 'wd2'); cv.px(x+4, 3, 'wd2')
    cv.hline(0, 12, 32, 'wd4'); cv.hline(0, 13, 32, 'wd3'); cv.hline(0, 28, 32, 'wd4'); cv.hline(0, 29, 32, 'wd3')
    return cv, 'wall'

def pilar(ramp='cr'):
    r = R(ramp)
    cv = Canvas(16, 62)
    cv.rect(0, 8, 16, 54, plaster(r, 'pil')); cv.rect(0, 56, 16, 6, 'gr3'); cv.hline(0, 56, 16, 'gr2')
    cv.rect(-0, 2, 16, 6, r[0]); cv.hline(0, 7, 16, r[2]); cv.rect(3, 0, 10, 3, r[1]); cv.rect(5, -0, 6, 1, r[0])
    cv.rect(5, 20, 6, 8, 'mt4'); cv.rect(6, 22, 4, 2, 'yl1')  # interfone
    return cv, 'wall'

def portao_social(tone='gr4', kind='grade'):
    cv = Canvas(32, 52)
    if kind == 'grade':
        cv.frame(0, 0, 32, 52, tone); cv.hline(0, 8, 32, tone); cv.hline(0, 44, 32, tone)
        for x in range(3, 31, 4): cv.vline(x, 1, 50, tone); cv.px(x, 0, 'mt1')
        cv.rect(24, 24, 5, 3, 'yl2')
    else:
        cv.rect(0, 0, 32, 52, 'wd2'); cv.frame(0, 0, 32, 52, 'wd4')
        for y in range(3, 50, 4): cv.hline(1, y, 30, 'wd1'); cv.hline(1, y+2, 30, 'wd3')
        cv.rect(24, 26, 4, 3, 'yl2')
    return cv, 'gate'

def portao_correr(tone='wh3'):
    cv = Canvas(72, 54)
    cv.frame(0, 0, 72, 54, 'mt3'); cv.hline(0, 8, 72, 'mt3'); cv.hline(0, 46, 72, 'mt3')
    for x in range(4, 70, 5): cv.vline(x, 1, 52, tone); cv.vline(x+1, 1, 52, 'mt2')
    cv.rect(0, 52, 72, 2, 'gr4')
    return cv, 'gate'
