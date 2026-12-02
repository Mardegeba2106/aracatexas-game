"""Texturas modulares: paredes (64x56), telhados (48x24), superfícies (32x32) — todas sem emenda horizontal."""
from paint import *

def panel(name, fnmat, w=64, hh=56, base_h=4, base=('gr2','gr3'), top=None):
    cv = Canvas(w, hh); cv.rect(0, 0, w, hh, fnmat)
    if base_h: cv.rect(0, hh-base_h, w, base_h, base[1]); cv.hline(0, hh-base_h, w, base[0])
    if top: cv.hline(0, 0, w, top)
    return cv

def per(fn, w, hh=None):
    """Torna um gerador periódico em x (e opcionalmente y)."""
    return lambda x, y: fn(x % w, y % hh if hh else y)

def wall_textures():
    out = []
    pl = lambda ramp, seed: panel(seed, per(plaster(R(ramp), seed), 64), top=R(ramp)[2])
    out += [('parede_reboco_rosa', pl('pk', 'rp'), 'Reboco rosa'), ('parede_reboco_ocre', pl('oc', 'ro'), 'Reboco ocre'),
            ('parede_reboco_verde_agua', pl('tl', 'rt'), 'Reboco verde-água'), ('parede_reboco_grafite', pl('gr', 'rg'), 'Reboco grafite'),
            ('parede_reboco_azul', pl('bl', 'rb'), 'Reboco azul'), ('parede_reboco_terracota', pl('tc', 'rc'), 'Reboco terracota')]
    out.append(('parede_tijolo_aparente', panel('tj', per(brick(R('br'), 'tj'), 64), top='br3'), 'Tijolo aparente'))
    out.append(('parede_madeira_ripada', panel('mr', per(wood(R('wd'), 'mr'), 64), base_h=4, top='wd3'), 'Madeira horizontal (deck de fachada)'))
    out.append(('parede_concreto_aparente', panel('ca', per(concrete(R('sl'), 'ca'), 64, 24), top='sl3'), 'Concreto aparente com juntas de forma'))
    out.append(('parede_pedra_sao_tome', panel('ps', per(stone(R('sl'), 'ps'), 64), top='sl3'), 'Revestimento em pedra'))
    # pastilha cerâmica (azulejo de fachada)
    def pastilha(x, y):
        if x % 4 == 3 or y % 4 == 3: return 'tl4'
        v = h('pa', x//4, y//4); return 'tl1' if v < .2 else ('tl3' if v > .8 else 'tl2')
    out.append(('parede_pastilha_azulejo', panel('pa', per(pastilha, 64), top='tl4'), 'Pastilha cerâmica'))
    # cobogó (elemento vazado)
    def cobogo(x, y):
        a, b = x % 16, y % 16
        if a < 2 or b < 2: return 'cr2'
        d = abs(a-8)+abs(b-8)
        if d < 6: return 'gr4' if d > 3 else 'gl2'
        return 'cr1' if (a+b) % 7 else 'cr3'
    out.append(('parede_cobogo', panel('cb', per(cobogo, 64, 16), top='cr3'), 'Cobogó vazado (muros e varandas)'))
    return out

def roof_textures():
    out = []
    mk = lambda fn, w=48, hh=24: (lambda: (lambda c: c)(Canvas(w, hh)))
    def tile(fn, w=48, hh=24):
        c = Canvas(w, hh)
        for y in range(hh):
            for x in range(w): c.px(x, y, fn(x, y))
        return c
    out.append(('telha_ceramica_laranja', tile(t_ceramic(R('rc'), 'tcl')), 'Telha cerâmica capa-canal laranja (substitui a faixa plana)'))
    out.append(('telha_ceramica_sombra', tile(t_ceramic(R('rc'), 'tcl', True)), 'Telha cerâmica laranja em água sombreada'))
    out.append(('telha_ceramica_escura', tile(t_ceramic(R('rd'), 'tce')), 'Telha cerâmica envelhecida'))
    out.append(('telha_ceramica_cinza', tile(t_ceramic(R('fb'), 'tci')), 'Telha cerâmica esmaltada cinza'))
    out.append(('telha_fibrocimento', tile(t_fibro(R('fb'), 'tfi')), 'Fibrocimento ondulado discreto'))
    out.append(('telha_metalica_vermelha', tile(t_metal(R('mr'), 'tmv')), 'Telha metálica trapezoidal vermelha (nervura sutil)'))
    out.append(('telha_metalica_cinza', tile(t_metal(R('ml'), 'tmc')), 'Telha metálica galvanizada'))
    out.append(('laje_concreto', tile(t_slab(R('sl'), 'lj'), 32, 32), 'Laje impermeabilizada/concreto'))
    def shingle(x, y):
        row = y // 4; off = (row * 5) % 8
        if y % 4 == 3: return 'gr4'
        if (x + off) % 8 == 0: return 'gr3'
        return 'gr1' if h('sh', (x+off)//8, row) < .2 else 'gr2'
    out.append(('telha_shingle_cinza', tile(shingle), 'Telha asfáltica (shingle) cinza'))
    return out

def surface_textures():
    out = []
    def tl(fn, w=32, hh=32):
        c = Canvas(w, hh)
        for y in range(hh):
            for x in range(w): c.px(x, y, fn(x, y))
        return c
    def calcada(x, y):
        if x % 16 == 15 or y % 16 == 15: return 'pv4'
        v = h('ca', x, y); return 'pv1' if v < .04 else ('pv3' if v > .95 else 'pv2')
    def portuguesa(x, y):
        a, b = x % 8, y % 8
        d = (a-3.5)**2 + (b-3.5)**2
        pat = (x//8 + y//8) % 2
        if d < 8: return 'wh' if pat else 'ink2'
        return 'ink2' if pat else 'wh'
    def tatil(x, y):
        a, b = x % 8, y % 8
        if (a-3.5)**2+(b-3.5)**2 < 6: return 'yl1'
        return 'yl2'
    def intertravado(x, y):
        row = y // 8; off = 8 if row % 2 else 0
        if y % 8 == 7 or (x + off) % 16 == 15: return 'as4'
        v = h('it', (x+off)//16, row); return 'tc2' if v < .35 else ('tc3' if v < .7 else 'tc1')
    def asfalto(x, y):
        v = h('as', x, y); return 'as1' if v < .06 else ('as3' if v > .90 else 'as2')
    def asfalto_trinca(x, y):
        c = asfalto(x, y)
        if (x*3 + y*2) % 41 == 0 or ((x+7)*2 - y) % 53 == 0: return 'as4'
        return c
    def faixa(x, y):
        if 4 <= x < 28: return 'wh2' if h('fz', x, y) > .08 else 'wh3'
        return asfalto(x, y)
    def faixa_central(x, y):
        if 14 <= x < 18 and (y % 32) < 20: return 'yl2'
        return asfalto(x, y)
    def terra(x, y):
        v = h('te', x, y); return 'tk1' if v < .06 else ('tk3' if v > .93 else 'tk2')
    def grama_flor(x, y):
        v = h('gf', x, y)
        if v < .012: return ['wh','yl1','re1','pu1'][int(h('g2', x, y)*4)]
        return 'lf4' if v > .93 else ('lf2' if v < .10 else 'lf3')
    def grama_seca(x, y):
        v = h('gs', x, y); return 'oc3' if v < .05 else ('lf2' if v > .75 else ('lf3' if v > .3 else 'lf2'))
    def areia(x, y):
        v = h('ar', x, y); return 'pv1' if v < .1 else ('pv3' if v > .92 else 'pv2')
    def paralelepipedo(x, y):
        row = y // 8; off = 8 if row % 2 else 0
        if y % 8 == 7 or (x + off) % 16 == 15: return 'gr3'
        v = h('pa', (x+off)//16, row); return 'gr1' if v < .3 else ('gr2' if v < .8 else 'gr1')
    def grelha(x, y):
        a = x % 8
        return 'ink2' if a < 5 else 'mt3'
    out += [('calcada_concreto', tl(calcada), 'Calçada de concreto com juntas 16 px'),
            ('calcada_portuguesa', tl(portuguesa), 'Mosaico português preto e branco'),
            ('piso_tatil', tl(tatil), 'Piso tátil de alerta'),
            ('piso_intertravado', tl(intertravado), 'Bloco intertravado terracota'),
            ('paralelepipedo', tl(paralelepipedo), 'Paralelepípedo'),
            ('asfalto_liso', tl(asfalto), 'Asfalto'),
            ('asfalto_trincado', tl(asfalto_trinca), 'Asfalto com trincas'),
            ('asfalto_faixa_pedestre', tl(faixa), 'Faixa de pedestres (repetir na vertical)'),
            ('asfalto_linha_central', tl(faixa_central), 'Linha central tracejada (repetir na vertical)'),
            ('terra_batida', tl(terra), 'Terra batida'),
            ('grama_florida', tl(grama_flor), 'Grama com flores miúdas'),
            ('grama_seca', tl(grama_seca), 'Grama seca / mista'),
            ('areia_clara', tl(areia), 'Areia clara'),
            ('boca_de_lobo', tl(grelha, 32, 16), 'Grelha de bueiro (32x16, objeto de chão)')]
    return out

def openings():
    return [
     ('janela_correr', window_sliding(32, 28), 'Janela de correr 2 folhas'),
     ('janela_correr_larga', window_sliding(40, 28), 'Janela de correr larga'),
     ('janela_veneziana', window_louver(24, 30), 'Janela de madeira com veneziana'),
     ('janela_grade', window_bars(32, 32), 'Janela com grade'),
     ('janela_panoramica', window_big(48, 36), 'Janelão moderno 3 folhas'),
     ('janela_basculante', window_basc(16, 10), 'Basculante de banheiro (16x10)'),
     ('porta_madeira', door_wood(32, 48, 'wd'), 'Porta de madeira almofadada'),
     ('porta_vidro', door_glass(32, 48), 'Porta de vidro/alumínio'),
     ('porta_branca', door_white(32, 48), 'Porta branca com visor'),
     ('porta_loja_dupla', door_shop(40, 48), 'Porta dupla de comércio'),
     ('portao_basculante_cinza', garage_tilt(64, 46, 'mt'), 'Portão basculante (64x46)'),
     ('portao_basculante_madeira', garage_tilt(64, 46, 'wd'), 'Portão basculante imitando madeira'),
     ('portao_enrolar', garage_roll(48, 44), 'Portão de enrolar de lamelas'),
     ('portao_grade_social', gate_bars(32, 40, 'gr4'), 'Portão social em grade'),
     ('vitrine_loja', shopwin(64, 38, 0), 'Vitrine com produtos coloridos (kind 0)'),
     ('vitrine_mercado', shopwin(64, 38, 1), 'Vitrine de mercado (kind 1)'),
     ('vitrine_variedades', shopwin(64, 38, 2), 'Vitrine de variedades (kind 2)'),
     ('toldo_vermelho_branco', awning(72, ('re2','wh'), 12), 'Toldo listrado vermelho/branco'),
     ('toldo_azul_branco', awning(72, ('bu2','wh'), 12), 'Toldo listrado azul/branco'),
     ('toldo_verde_branco', awning(72, ('gg2','wh'), 12), 'Toldo listrado verde/branco'),
     ('toldo_amarelo_vermelho', awning(72, ('yl2','re2'), 12), 'Toldo listrado amarelo/vermelho'),
     ('guarda_corpo_sacada', railing(32, 10), 'Guarda-corpo metálico de sacada'),
     ('degrau_entrada', stair(40), 'Soleira/degrau de entrada'),
    ]
