from paint import *

def finish(cv, yF, x0, W, D, extra_front=0, blocked=None):
    """Recorta e devolve (canvas, meta). Âncora = centro da frente no solo; pegada = retângulo no chão."""
    bx0, by0, bx1, by1 = cv.bbox()
    c = cv.crop(bx0, by0, bx1, by1)
    meta = {
      'anchor_px': [x0 + W/2 - bx0, yF + extra_front - by0],
      'footprint_px': [x0 - bx0, yF - D - by0, W, D + extra_front],
    }
    return c, meta

def new(): return Canvas(420, 520)

def sign(cv, x, y, w, hh, text, bg, fg, border='ink2'):
    cv.rect(x, y, w, hh, border); cv.rect(x+1, y+1, w-2, hh-2, bg)
    cv.hline(x+1, y+1, w-2, 'wh2') if False else None
    cv.text(x + w//2, y + (hh-5)//2, text, fg, 'center')

# 1 --------------------------------------------------------------
def casa_popular_ceramica(plaster_ramp='cr', seed='pc1'):
    cv = new(); W, D, H, x0, yF = 112, 96, 56, 150, 460
    wall(cv, x0, yF-H, W, H, plaster(R(plaster_ramp), seed))
    put(cv, door_wood(), x0+14, yF-48)
    put(cv, window_sliding(), x0+W-14-32, yF-14-28)
    put(cv, stair(40), x0+10, yF)  # degrau
    roof_gable(cv, x0, yF, W, D, H, 22, t_ceramic, R('rc'), seed)
    cv.rect(x0+10, yF, 40, 1, 'cr3') if False else None
    return finish(cv, yF, x0, W, D)

# 2 --------------------------------------------------------------
def casa_popular_metalica():
    cv = new(); W, D, H, x0, yF = 96, 88, 56, 150, 460
    wall(cv, x0, yF-H, W, H, plaster(R('oc'), 'pm1'))
    put(cv, window_bars(), x0+10, yF-14-32)
    put(cv, door_white(), x0+W-44, yF-48)
    put(cv, window_basc(), x0+W-14-4, yF-46) if False else None
    put(cv, stair(40), x0+W-48, yF)
    roof_gable(cv, x0, yF, W, D, H, 14, t_metal, R('mr'), 'pm1')
    return finish(cv, yF, x0, W, D)

# 3 --------------------------------------------------------------
def casa_garagem():
    cv = new(); W, D, H, x0, yF = 152, 112, 56, 130, 460
    wall(cv, x0, yF-H, W, H, plaster(R('bl'), 'cg1'))
    put(cv, garage_tilt(64, 46, 'mt'), x0+8, yF-46)
    cv.hline(x0+6, yF-47, 68, 'cr1'); cv.vline(x0+6, yF-47, 47, 'cr1'); cv.vline(x0+73, yF-47, 47, 'cr3')
    put(cv, door_glass(), x0+88, yF-48)
    put(cv, window_sliding(28, 26), x0+W-8-28, yF-14-26)
    put(cv, stair(40), x0+84, yF)
    roof_hip(cv, x0, yF, W, D, H, 20, t_ceramic, R('rd'), 'cg1')
    return finish(cv, yF, x0, W, D)

# 4 --------------------------------------------------------------
def casa_moderna(accent='wd', body='wh'):
    cv = new(); W, D, H, x0, yF = 144, 120, 62, 140, 460
    wall(cv, x0, yF-H, W, H, plaster(R(body, 4) if body!='wh' else ['wh','wh2','wh3','wh4'], 'cm1'), topshadow=('wh3',))
    cv.rect(x0+W-52, yF-H, 52, H, wood(R(accent), 'cm1'))
    cv.rect(x0+W-52, yF-4, 52, 4, 'gr3')
    put(cv, window_big(40, 36), x0+6, yF-12-36)
    put(cv, door_glass(32, 48), x0+54, yF-48)
    put(cv, garage_roll(40, 44), x0+W-46, yF-44)
    # marquise sobre a entrada
    cv.rect(x0+46, yF-58, 48, 4, 'wh3'); cv.hline(x0+46, yF-58, 48, 'wh'); cv.hline(x0+46, yF-55, 48, 'gr3')
    cv.rect(x0+48, yF-54, 44, 1, 'cr4')
    put(cv, stair(40), x0+50, yF)
    roof_flat(cv, x0, yF, W, D, H, plaster(['wh','wh2','wh3','wh4'], 'cm1'), trim=('wh','wh2','wh3'),
              deck=t_slab(R('sl'), 'cm1'))
    # painéis solares no terraço
    deck_joints(cv, x0, yF-D-H, W, D)
    solar(cv, x0+14, yF-D-H+16, 3)
    clutter(cv, x0, yF-D-H+40, W, D-40, 'cm', ['ac', 'vent', 'sky'])
    return finish(cv, yF, x0, W, D)

# 5 --------------------------------------------------------------
def sobrado():
    cv = new(); W, D, H, x0, yF = 120, 104, 104, 140, 470
    wall(cv, x0, yF-H, W, H, plaster(R('pk'), 'so1'))
    cv.rect(x0, yF-56-2, W, 4, 'cr1'); cv.hline(x0, yF-56+2, W, 'cr3')       # cinta entre pisos
    put(cv, door_wood('' if False else 48 and 32, 48, 'wd') if False else door_wood(), x0+14, yF-48)
    put(cv, window_sliding(), x0+W-14-32, yF-14-28)
    put(cv, window_louver(24, 30), x0+14, yF-56-12-30)
    put(cv, window_louver(24, 30), x0+W-14-24, yF-56-12-30)
    # sacada central
    cv.rect(x0+W//2-22, yF-56-46, 44, 46-2, 'gl4') if False else None
    put(cv, door_glass(28, 44), x0+W//2-14, yF-56-44)
    cv.rect(x0+W//2-28, yF-48, 56, 5, 'cr2'); cv.hline(x0+W//2-28, yF-48, 56, 'cr1'); cv.hline(x0+W//2-28, yF-44, 56, 'cr4')
    put(cv, railing(56, 12), x0+W//2-28, yF-60)
    put(cv, stair(40), x0+10, yF)
    roof_gable(cv, x0, yF, W, D, H, 24, t_ceramic, R('rc'), 'so1')
    return finish(cv, yF, x0, W, D)

# 6 --------------------------------------------------------------
def sobrado_moderno():
    cv = new(); W, D, H, x0, yF = 128, 112, 108, 140, 480
    body = plaster(['gr1','gr2','gr3','gr4'], 'sm1')
    wall(cv, x0, yF-H, W, H, body, topshadow=('gr3',))
    cv.rect(x0, yF-56, W, 56, plaster(['wh','wh2','wh3','wh4'], 'sm2'))    # térreo claro
    cv.rect(x0, yF-4, W, 4, 'gr3')
    cv.rect(x0+W-48, yF-56, 48, 56, wood(R('wd'), 'sm1'))
    put(cv, door_glass(), x0+14, yF-48)
    put(cv, window_big(48, 36), x0+W-96, yF-10-36) if False else None
    put(cv, garage_roll(36, 44), x0+W-42, yF-44)
    put(cv, window_sliding(32, 28), x0+56, yF-14-28)
    # piso superior em balanço
    cv.rect(x0-4, yF-60, W+8, 6, 'gr4'); cv.hline(x0-4, yF-60, W+8, 'gr2')
    put(cv, window_big(48, 40), x0+10, yF-58-6-40+0) if False else None
    put(cv, window_big(48, 36), x0+12, yF-60-6-36)
    put(cv, window_big(48, 36), x0+W-12-48, yF-60-6-36)
    cv.rect(x0+W//2-6, yF-60-40, 12, 40, 'gr4')
    put(cv, stair(40), x0+8, yF)
    roof_flat(cv, x0, yF, W, D, H, body, trim=('gr1','gr2','gr3'), deck=t_slab(R('sl'), 'sm1'))
    return finish(cv, yF, x0, W, D)

# 7 --------------------------------------------------------------
def casa_varanda():
    cv = new(); W, D, H, x0, yF = 144, 104, 56, 130, 460
    P = 24  # profundidade da varanda
    wall(cv, x0, yF-H, W, H, plaster(R('oc'), 'cv1'))
    put(cv, door_wood(32, 48, 'wd'), x0+W//2-16, yF-48)
    put(cv, window_louver(24, 30), x0+16, yF-14-30)
    put(cv, window_louver(24, 30), x0+W-16-24, yF-14-30)
    # piso da varanda (cobre só a porta; as janelas ficam livres)
    px0, pw = x0+W//2-36, 72
    cv.rect(px0, yF, pw, P, 'pv2'); cv.hline(px0, yF, pw, 'pv3')
    for y in range(yF+6, yF+P, 6): cv.hline(px0, y, pw, 'pv3')
    for x in range(px0, px0+pw, 12): cv.vline(x, yF, P, 'pv3')
    cv.hline(px0, yF+P-1, pw, 'pv4')
    roof_gable(cv, x0, yF, W, D, H, 24, t_ceramic, R('rc'), 'cv1')
    ty0, ty1 = yF-50, yF+P-40
    cv.poly([(px0-4, ty0), (px0+pw+4, ty0), (px0+pw+6, ty1), (px0-6, ty1)], t_ceramic(R('rc'), 'cv2'))
    cv.hline(px0-6, ty1-1, pw+12, 'rc4'); cv.hline(px0-6, ty1, pw+12, 'tc4'); cv.hline(px0-4, ty0, pw+8, 'rc4')
    for cx in (px0+2, px0+pw-10):
        cv.rect(cx, ty1+1, 8, yF+P-ty1-1, 'cr2'); cv.vline(cx, ty1+1, yF+P-ty1-1, 'cr1'); cv.vline(cx+7, ty1+1, yF+P-ty1-1, 'cr3')
        cv.rect(cx-1, yF+P-4, 10, 4, 'cr3')
    return finish(cv, yF, x0, W, D, extra_front=P)

# 8 --------------------------------------------------------------
def garagem_avulsa():
    cv = new(); W, D, H, x0, yF = 80, 72, 48, 170, 440
    wall(cv, x0, yF-H, W, H, plaster(R('cr'), 'ga1'))
    put(cv, garage_tilt(56, 42, 'mt'), x0+12, yF-42)
    cv.hline(x0+10, yF-43, 60, 'cr1')
    roof_gable(cv, x0, yF, W, D, H, 10, t_fibro, R('fb'), 'ga1')
    return finish(cv, yF, x0, W, D)

# 9/10 prédios ----------------------------------------------------
def predio(floors, W, D, name, ramp, roof='flat', seed='pr'):
    cv = new(); x0, yF = 120, 500
    fh = 44; H = 56 + (floors-1)*fh + (6 if roof=='flat' else 0)
    r = R(ramp) if ramp not in ('wh',) else ['wh','wh2','wh3','wh4']
    body = plaster(r, seed)
    wall(cv, x0, yF-H, W, H, body, topshadow=(r[2],))
    n = 4 if W >= 150 else 3
    gap = (W - n*28)//(n+1)
    for f in range(1, floors):
        zb = 56 + (f-1)*fh      # piso do andar f
        cv.rect(x0, yF-zb-2, W, 3, r[0]); cv.hline(x0, yF-zb+1, W, r[2])
        for i in range(n):
            wx = x0 + gap + i*(28+gap)
            put(cv, window_sliding(28, 24), wx, yF-zb-8-24)
            if i in (1,) or (n==4 and i==2):
                cv.rect(wx-4, yF-zb-8, 36, 3, 'wh2'); cv.hline(wx-4, yF-zb-8, 36, 'wh')   # peitoril/sacada
                put(cv, railing(36, 9), wx-4, yF-zb-8-9+1)
    # térreo: entrada + janelas
    ent = x0 + W//2 - 20
    put(cv, door_shop(40, 48), ent, yF-48)
    cv.rect(ent-8, yF-56, 56, 4, 'wh3'); cv.hline(ent-8, yF-56, 56, 'wh'); cv.hline(ent-8, yF-52, 56, 'gr3')
    for i in range(n):
        wx = x0 + gap + i*(28+gap)
        if wx+28 < ent-6 or wx > ent+46: put(cv, window_bars(28, 28), wx, yF-14-28)
    put(cv, stair(56, 'wh2', 'wh3'), ent-8, yF)
    # número do prédio
    if roof == 'flat':
        roof_flat(cv, x0, yF, W, D, H, body, trim=('wh','wh2','wh3'), deck=t_slab(R('sl'), seed))
        # caixa d'água e casa de máquinas
        deck_joints(cv, x0, yF-D-H, W, D)
        tank_round(cv, x0+W-48, yF-D-H+12); tank_round(cv, x0+W-80, yF-D-H+12)
        cv.rect(x0+14, yF-D-H+14, 30, 18, 'cr2'); cv.frame(x0+14, yF-D-H+14, 30, 18, 'cr3'); cv.rect(x0+26, yF-D-H+22, 6, 10, 'mt3')
        clutter(cv, x0, yF-D-H+44, W, D-44, seed, ['ac', 'vent'])
    else:
        roof_hip(cv, x0, yF, W, D, H, 24, t_ceramic, R('fb'), seed)
    return finish(cv, yF, x0, W, D)

# comércio --------------------------------------------------------
def loja(label, ramp, bg, fg, awn, kind=0, W=120, D=96, H=64, seed='lj', extra=None):
    cv = new(); x0, yF = 140, 470
    r = R(ramp)
    body = plaster(r, seed)
    wall(cv, x0, yF-H, W, H, body, topshadow=(r[2],))
    # fachada: vitrine grande + porta
    vw = 64
    put(cv, shopwin(vw, 36, kind), x0+8, yF-6-36)
    put(cv, door_shop(40, 48), x0+W-8-40, yF-48)
    # letreiro acima do toldo
    sign(cv, x0+10, yF-H+4, W-20, 11, label, bg, fg)
    # toldo
    aw = awning(vw+8, awn, 12)
    put(cv, aw, x0+4, yF-48)
    put(cv, stair(vw+8, 'cr2', 'cr3'), x0+4, yF)
    put(cv, stair(48, 'cr2', 'cr3'), x0+W-12-40-4, yF)
    roof_flat(cv, x0, yF, W, D, H, body, trim=('cr1','cr2','cr3'), deck=t_slab(R('sl'), seed), par=6)
    deck_joints(cv, x0, yF-D-H, W, D)
    clutter(cv, x0, yF-D-H+10, W, D-10, seed, ['ac', 'vent', 'tank', 'sky'])
    if extra: extra(cv, x0, yF, W, D, H)
    return finish(cv, yF, x0, W, D)

def galpao():
    cv = new(); W, D, H, x0, yF = 176, 128, 72, 110, 470
    wall(cv, x0, yF-H, W, H, concrete(R('sl'), 'ga'), base=('gr2','gr3'), base_h=6, topshadow=('sl3',))
    put(cv, garage_roll(64, 52), x0+16, yF-52)
    cv.frame(x0+14, yF-54, 68, 54, 'mt3')
    put(cv, door_white(), x0+104, yF-48) if False else put(cv, door_white(), x0+98, yF-48)
    put(cv, window_basc(24, 12), x0+136, yF-40) if False else None
    for wx in (x0+132,):
        put(cv, window_basc(28, 12), wx, yF-44)
    sign(cv, x0+16, yF-H+6, 70, 11, 'DEPOSITO', 'bu3', 'wh')
    roof_gable(cv, x0, yF, W, D, H, 16, t_metal, R('ml'), 'ga')
    return finish(cv, yF, x0, W, D)

def oficina():
    cv = new(); W, D, H, x0, yF = 128, 96, 64, 130, 470
    body = plaster(R('gr'), 'of')
    wall(cv, x0, yF-H, W, H, body, topshadow=('gr3',))
    put(cv, garage_roll(40, 46), x0+10, yF-46); put(cv, garage_roll(40, 46), x0+56, yF-46)
    put(cv, door_white(), x0+W-10-30, yF-48) if False else put(cv, door_white(30, 48), x0+W-34, yF-48)
    sign(cv, x0+10, yF-H+4, W-20, 11, 'OFICINA', 'yl2', 'ink2')
    cv.rect(x0+W-70, yF-H+22, 22, 8, 're2'); cv.text(x0+W-59, yF-H+23, 'PNEUS', 'wh', 'center') if False else None
    roof_flat(cv, x0, yF, W, D, H, body, trim=('gr1','gr2','gr3'), deck=t_slab(R('sl'), 'of'))
    deck_joints(cv, x0, yF-D-H, W, D)
    clutter(cv, x0, yF-D-H+10, W, D-10, 'of', ['ac', 'vent', 'tank'])
    return finish(cv, yF, x0, W, D)

BUILDINGS = [
 ('casa_popular_ceramica', 'casa_popular', casa_popular_ceramica, 'Casa popular compacta, telhado cerâmico de duas águas, reboco creme.'),
 ('casa_popular_rosa_ceramica', 'casa_popular', lambda: casa_popular_ceramica('pk','pc2'), 'Variante de reboco rosa da casa popular (mesma geometria).'),
 ('casa_popular_metalica', 'casa_popular', casa_popular_metalica, 'Casa popular com telhado metálico vermelho e janela gradeada.'),
 ('casa_com_garagem', 'casa_media', casa_garagem, 'Casa residencial padrão com garagem coberta, telhado de quatro águas.'),
 ('casa_moderna', 'casa_moderna', casa_moderna, 'Casa moderna com platibanda, painel de madeira, janelão e placas solares.'),
 ('casa_com_varanda', 'casa_media', casa_varanda, 'Casa com varanda frontal coberta e colunas.'),
 ('sobrado_ceramico', 'sobrado', sobrado, 'Sobrado de dois pavimentos com sacada central e telhado cerâmico.'),
 ('sobrado_moderno', 'sobrado', sobrado_moderno, 'Sobrado moderno cinza com pavimento superior em balanço e laje plana.'),
 ('garagem_avulsa', 'garagem', garagem_avulsa, 'Edícula/garagem avulsa com portão basculante e telhado de fibrocimento.'),
 ('predio_residencial_4_andares', 'predio', lambda: predio(4, 160, 128, 'p4', 'oc', 'flat', 'p4'), 'Prédio residencial de 4 pavimentos com sacadas, caixa d’água e entrada com marquise.'),
 ('predio_residencial_3_andares', 'predio', lambda: predio(3, 128, 112, 'p3', 'tl', 'hip', 'p3'), 'Prédio baixo de 3 pavimentos com telhado de quatro águas.'),
 ('comercio_padaria', 'comercio', lambda: loja('PADARIA', 'oc', 're2', 'wh', ('re2','wh'), 0), 'Padaria com toldo listrado, vitrine e letreiro.'),
 ('comercio_mercadinho', 'comercio', lambda: loja('MERCADINHO', 'gn', 'bu3', 'wh', ('bu2','wh'), 1, seed='mc'), 'Mercadinho de bairro com toldo azul.'),
 ('comercio_farmacia', 'comercio', lambda: loja('FARMACIA', 'wh', 'gg2', 'wh', ('gg2','wh'), 2, seed='fa'), 'Farmácia com letreiro verde.'),
 ('comercio_lanchonete', 'comercio', lambda: loja('LANCHES', 'pk', 'yl2', 're3', ('yl2','re2'), 0, W=104, D=88, seed='ln'), 'Lanchonete com toldo amarelo e vermelho.'),
 ('comercio_galpao', 'comercio', galpao, 'Galpão/depósito com portão de enrolar e telhado metálico.'),
 ('comercio_oficina', 'comercio', oficina, 'Oficina mecânica com dois portões de enrolar.'),
]
