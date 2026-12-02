"""Biblioteca de pintura para os assets da expansão visual de Araçatexas.
Desenha em uma grade de nomes de cor e emite receitas Pixelbolt (JSON) que são
validadas/renderizadas pelo CLI do Pixelbolt (outline, atlas, checagem)."""
import json, hashlib, math

PAL = {
 # contornos e neutros
 'ink':'#1c1a20','ink2':'#2c2a32','shadow':'#00000038',
 'wh':'#f7f7f7','wh1':'#f7f7f7','wh2':'#ededed','wh3':'#c9c9c9','wh4':'#a8a8a8',
 # reboco creme (igual ao v4)
 'cr1':'#f4ecde','cr2':'#e2d6c2','cr3':'#c0b29e','cr4':'#a09484',
 'pk1':'#f0c4bc','pk2':'#dca49c','pk3':'#b97c76','pk4':'#96615d',
 'oc1':'#f3dc96','oc2':'#dcc070','oc3':'#b8984e','oc4':'#957a3c',
 'tl1':'#8fcbc0','tl2':'#68ab9f','tl3':'#4c877d','tl4':'#3a6a62',
 'gr1':'#7a8088','gr2':'#626872','gr3':'#4c525a','gr4':'#3a4048',
 'bl1':'#9cc0e0','bl2':'#7aa2c8','bl3':'#5c82a8','bl4':'#46668a',
 'gn1':'#b4d098','gn2':'#92b478','gn3':'#6f9458','gn4':'#557842',
 'tc1':'#e0a07a','tc2':'#c47c58','tc3':'#a05f42','tc4':'#7e4934',
 # telhados
 'rc1':'#ec9a5c','rc2':'#d4763e','rc3':'#b25a2e','rc4':'#8a4224',
 'rd1':'#b8654a','rd2':'#984e38','rd3':'#783c2c','rd4':'#5a2c22',
 'fb1':'#b4bac0','fb2':'#9aa1a9','fb3':'#7c838c','fb4':'#5f6670',
 'mr1':'#d8605a','mr2':'#b44846','mr3':'#8c3436','mr4':'#6a2828',
 'ml1':'#d4dae2','ml2':'#b4bcc8','ml3':'#8f99a6','ml4':'#6c7684',
 'sl1':'#c8c3b9','sl2':'#aaa59b','sl3':'#898479','sl4':'#686359',
 # tijolo
 'br1':'#d68460','br2':'#bc6a4a','br3':'#9a533a','br4':'#76402e','mort':'#dccab0',
 # madeira
 'wd1':'#d4a66a','wd2':'#b4864c','wd3':'#8f6638','wd4':'#684826',
 # metal / vidro
 'mt1':'#c4ccd6','mt2':'#949eac','mt3':'#606874','mt4':'#3a4048',
 'gl1':'#e8f4fa','gl2':'#8cc0e0','gl3':'#4a80a8','gl4':'#2f5675',
 # vegetação
 'lf1':'#9bb865','lf2':'#748b4b','lf3':'#548047','lf4':'#416940','lf5':'#2f5233',
 'tk1':'#8a6a48','tk2':'#6f573c','tk3':'#4f3c2a',
 # piso
 'as1':'#808477','as2':'#717569','as3':'#5a5e56','as4':'#4c534f',
 'pv1':'#d8d0b4','pv2':'#c4bc9e','pv3':'#a09e87','pv4':'#8a8872',
 # cores vivas
 'yl1':'#fbe27a','yl2':'#f2c14e','yl3':'#c9962c',
 're1':'#ec6a62','re2':'#d94f4a','re3':'#a83a3a',
 'bu1':'#6aa0e0','bu2':'#4a7cc4','bu3':'#34589a',
 'gg1':'#76c46a','gg2':'#4aa04a','gg3':'#347a3a',
 'or1':'#f6a04a','or2':'#e07a2a',
 'pu1':'#a884cc','pu2':'#7c5aa8',
 'sk':'#c38f69','sk2':'#b77d57','hair':'#362b23',
}
_CH = [c for c in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"]

def h(*a):
    s = hashlib.md5(('|'.join(map(str,a))).encode()).digest()
    return int.from_bytes(s[:4],'big')/4294967296.0

class Canvas:
    def __init__(self, w, hgt):
        self.w, self.h = w, hgt
        self.g = [[None]*w for _ in range(hgt)]
        self.texts = []
        self.base = None
    def px(self, x, y, c):
        if callable(c): c = c(x, y)
        if 0 <= x < self.w and 0 <= y < self.h and c is not None:
            self.g[y][x] = c
    def get(self, x, y):
        return self.g[y][x] if 0 <= x < self.w and 0 <= y < self.h else None
    def rect(self, x, y, w, hh, c):
        for j in range(int(y), int(y+hh)):
            for i in range(int(x), int(x+w)):
                self.px(i, j, c)
    def hline(self, x, y, w, c):
        self.rect(x, y, w, 1, c)
    def vline(self, x, y, hh, c):
        self.rect(x, y, 1, hh, c)
    def frame(self, x, y, w, hh, c):
        self.hline(x,y,w,c); self.hline(x,y+hh-1,w,c); self.vline(x,y,hh,c); self.vline(x+w-1,y,hh,c)
    def line(self, x0, y0, x1, y1, c):
        dx, dy = abs(x1-x0), -abs(y1-y0); sx = 1 if x0<x1 else -1; sy = 1 if y0<y1 else -1
        err = dx+dy
        while True:
            self.px(x0,y0,c)
            if x0==x1 and y0==y1: break
            e2 = 2*err
            if e2 >= dy: err += dy; x0 += sx
            if e2 <= dx: err += dx; y0 += sy
    def poly(self, pts, c):
        ys = [p[1] for p in pts]; y0, y1 = int(min(ys)), int(max(ys))
        n = len(pts)
        for y in range(y0, y1+1):
            yc = y+0.5; xs = []
            for i in range(n):
                (xa,ya),(xb,yb) = pts[i], pts[(i+1)%n]
                if (ya<=yc<yb) or (yb<=yc<ya):
                    xs.append(xa+(yc-ya)*(xb-xa)/(yb-ya))
            xs.sort()
            for k in range(0,len(xs)-1,2):
                for x in range(int(math.floor(xs[k]+0.5)), int(math.floor(xs[k+1]+0.5))):
                    self.px(x,y,c)
    def ellipse(self, cx, cy, rx, ry, c):
        for y in range(int(cy-ry), int(cy+ry)+1):
            for x in range(int(cx-rx), int(cx+rx)+1):
                if ((x+0.5-cx)/rx)**2 + ((y+0.5-cy)/ry)**2 <= 1: self.px(x,y,c)
    def blit(self, other, ox, oy):
        for j in range(other.h):
            for i in range(other.w):
                c = other.g[j][i]
                if c is not None: self.px(ox+i, oy+j, c)
        for t in other.texts:
            self.texts.append((t[0]+ox,t[1]+oy)+t[2:])
    def text(self, x, y, s, c, align='left'):
        self.texts.append((x,y,s,c,align))
    def flipx(self):
        n = Canvas(self.w,self.h)
        for j in range(self.h): n.g[j] = self.g[j][::-1]
        return n
    def bbox(self):
        xs=[];ys=[]
        for j in range(self.h):
            for i in range(self.w):
                if self.g[j][i] is not None: xs.append(i); ys.append(j)
        return (min(xs),min(ys),max(xs)+1,max(ys)+1) if xs else None
    def crop(self, x0,y0,x1,y1):
        n = Canvas(x1-x0,y1-y0)
        for j in range(n.h):
            for i in range(n.w):
                n.g[j][i] = self.get(x0+i,y0+j)
        n.texts = [(t[0]-x0,t[1]-y0)+t[2:] for t in self.texts]
        return n

def to_recipe(cv, name, outline=True, pad=1):
    """Converte o canvas em receita Pixelbolt (com margem para o contorno externo)."""
    w, hh = cv.w+2*pad, cv.h+2*pad
    used = []
    for row in cv.g:
        for c in row:
            if c is not None and c not in used: used.append(c)
    for t in cv.texts:
        if t[3] not in used: used.append(t[3])
    if outline and 'ink' not in used: used.append('ink')
    key = {n: _CH[i] for i,n in enumerate(used)}
    pal = {key[n]: PAL[n] for n in used}
    rows = []
    for j in range(-pad, cv.h+pad):
        r = ''
        for i in range(-pad, cv.w+pad):
            c = cv.get(i,j)
            r += key[c] if c is not None else '.'
        rows.append(r)
    ops = [{"op":"grid","x":0,"y":0,"rows":rows}]
    for (x,y,s,c,al) in cv.texts:
        ops.append({"op":"text","x":x+pad,"y":y+pad,"text":s,"color":key[c],"align":al})
    if outline:
        ops.append({"op":"outline","color":key['ink'],"position":"outside"})
    return {"version":1,"name":name,"width":w,"height":hh,"palette":pal,
            "frames":[{"name":"still","ops":ops}]}
