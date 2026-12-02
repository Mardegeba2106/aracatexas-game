import sys, os, json, subprocess, shutil, inspect, math
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image
from lib import *
import buildings, props, vehicles, parts

ROOT = '/mnt/user-data/outputs/aracatexas-expansao-visual'
PB = '/home/claude/Pixelbolt/bin/pixelbolt.js'
CATS = {
 'construcoes': '01_construcoes', 'partes_fachada': '02_partes_fachada', 'paredes': '03_texturas_parede',
 'telhados': '04_texturas_telhado', 'superficies': '05_superficies_chao', 'vegetacao': '06_vegetacao',
 'mobiliario': '07_mobiliario_urbano', 'muros': '08_muros_cercas_portoes', 'veiculos': '09_veiculos'}
TMP = '/home/claude/work/build_tmp'
catalog = []

def pb_render(cv, name, cat, outline=True, pad=1):
    rec = to_recipe(cv, name, outline=outline, pad=pad)
    rdir = f'{ROOT}/recipes/{CATS[cat]}'; os.makedirs(rdir, exist_ok=True)
    rp = f'{rdir}/{name}.pixelbolt.json'
    json.dump(rec, open(rp, 'w'), ensure_ascii=False)
    tdir = f'{TMP}/{name}'; shutil.rmtree(tdir, ignore_errors=True)
    exp = json.dumps({'width': rec['width'], 'height': rec['height'], 'frames': 1, 'transparent': True})
    r = subprocess.run(['node', PB, 'render', rp, '--out', tdir, '--expect', exp], capture_output=True, text=True)
    try: info = json.loads(r.stdout)
    except Exception: raise RuntimeError(f'{name}: {r.stdout[:300]} {r.stderr[:300]}')
    if not info.get('ok'): raise RuntimeError(f'{name}: {info}')
    odir = f'{ROOT}/{CATS[cat]}'; os.makedirs(odir, exist_ok=True)
    shutil.copy(f'{tdir}/{name}.png', f'{odir}/{name}.png')
    chk = info.get('check', {})
    return Image.open(f'{odir}/{name}.png').convert('RGBA'), info, chk

def add(cat, name, cv, desc, kind, anchor=None, foot=None, layer='', collision='', notes='', outline=True, pad=1, extra=None):
    img, info, chk = pb_render(cv, name, cat, outline, pad)
    W, H = img.size
    ent = {'id': name, 'categoria': CATS[cat], 'tipo': kind, 'arquivo': f'{CATS[cat]}/{name}.png',
           'receita_pixelbolt': f'recipes/{CATS[cat]}/{name}.pixelbolt.json',
           'largura_px': W, 'altura_px': H, 'descricao': desc,
           'ancora_px': [round(anchor[0]+pad, 1), round(anchor[1]+pad, 1)] if anchor else None,
           'ancora_phaser': [round((anchor[0]+pad)/W, 3), round((anchor[1]+pad)/H, 3)] if anchor else None,
           'pegada_colisao_px': [round(foot[0]+pad, 1), round(foot[1]+pad, 1), round(foot[2], 1), round(foot[3], 1)] if foot else None,
           'camada': layer, 'colisao': collision, 'observacoes': notes,
           'cores': info.get('check', {}).get('delivered', {}).get('colors'),
           'checagem_pixelbolt': 'ok' if not chk.get('misses') and not chk.get('problems') else chk}
    if extra: ent.update(extra)
    catalog.append(ent)
    return img

def crop_to(cv):
    bx0, by0, bx1, by1 = cv.bbox(); return cv.crop(bx0, by0, bx1, by1), (bx0, by0)

# ---------------- 01 construções ----------------
def build_buildings():
    for name, kind, fn, desc in buildings.BUILDINGS:
        cv, m = fn()
        fp = m['footprint_px']
        notes = ('Vista oblíqua frontal (face SUL). Origem do desenho = frente da parede no chão. A pegada de colisão é o retângulo do terreno '
                 'ocupado (parede + profundidade); o telhado e o beiral (3 px) são só visual e podem passar por cima do jogador. '
                 'A porta fica na face frontal: ponto de entrada = âncora x da porta (ver catalogo.md).')
        extra = {}
        if 'predio' in kind: extra['pavimentos'] = int(name.split('_')[-2]) if name.split('_')[-2].isdigit() else None
        add('construcoes', name, cv, desc, 'construcao/' + kind, m['anchor_px'], fp, 'estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais)',
            'Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada).', notes, extra=extra)

# ---------------- 02–05 partes ----------------
def build_parts():
    for name, cv, desc in parts.openings():
        add('partes_fachada', name, cv, desc, 'abertura/componente', None, None, 'decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral)',
            'Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite.',
            'Dimensões compatíveis com os frames atuais: portas 32×48, janelas 32×28–32, textura de parede 64×56. Soleira fica na base do sprite.')
    for name, cv, desc in parts.wall_textures():
        add('paredes', name, cv, desc, 'textura/parede', None, None, 'face frontal da casa (64×56, repete só na horizontal)',
            'Sem colisão.', 'Mesmo formato de wall_reboco do atlas houses_proto (64×56 com rodapé de 4 px). Emenda horizontal perfeita.', outline=False, pad=0)
    for name, cv, desc in parts.roof_textures():
        add('telhados', name, cv, desc, 'textura/telhado', None, None, 'planos de telhado (usar como TileSprite com máscara do polígono)',
            'Sem colisão.', 'Tile repetível de %d×%d. Use a variante *_sombra (ou tint escuro) para águas viradas para trás.' % (cv.w, cv.h), outline=False, pad=0)
    for name, cv, desc in parts.surface_textures():
        add('superficies', name, cv, desc, 'textura/chao', None, None, 'chão (profundidade negativa, abaixo de tudo)',
            'Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve).', 'Tile repetível 32×32 (= 1 tile base, 2×2 m).', outline=False, pad=0)

# ---------------- 06–08 props ----------------
VEG_P = ('tree_', 'bush', 'hedge', 'banana', 'flowerbed', 'pot_plant')
FENCE_P = ('muro_', 'grade_', 'alambrado', 'cerca_', 'pilar', 'portao_')
COLL = {  # (largura, altura) da pegada na base, centrada na âncora
 'tree_mango': (14, 8), 'tree_ipe': (12, 8), 'tree_palm': (10, 8), 'tree_small': (10, 8), 'banana': (10, 8),
 'post_light': (8, 6), 'post_power': (10, 6), 'traffic_light': (8, 6), 'sign_stop': (6, 6), 'sign_street': (6, 6),
 'sign_speed': (6, 6), 'sign_noparking': (6, 6), 'hydrant': (10, 6), 'bin_street': (14, 8), 'mailbox': (6, 6),
 'payphone': (12, 8), 'water_fountain': (10, 6), 'cone': (8, 6), 'pot_plant': (14, 8),
}
def prop_foot(name, cv, anchor, cropped):
    ax, ay = anchor
    if name in COLL:
        w, hh = COLL[name]; return [ax-w/2, ay-hh, w, hh]
    if name.startswith('hedge') or name.startswith('flowerbed') or name.startswith('planter'): return [2, ay-12, cropped.w-4, 12]
    if name.startswith('bush'): return [4, ay-10, cropped.w-8, 10]
    if name in ('bench', 'bike_rack', 'dumpster', 'table_set', 'newsstand', 'popcorn', 'billboard', 'umbrella'):
        w = {'billboard': 12}.get(name, cropped.w-8); hh = {'billboard': 8, 'umbrella': 6}.get(name, 12)
        if name == 'umbrella': return [ax-4, ay-hh, 8, hh]
        if name == 'billboard': return [30, ay-hh, 76, hh]   # dois pés
        return [ax-w/2, ay-hh, w, hh]
    if name == 'bus_stop': return [8, ay-10, cropped.w-16, 10]
    return None

def build_props():
    items = []
    for n, f in inspect.getmembers(props, inspect.isfunction):
        if f.__module__ != 'props' or n in ('blob', 'shadow_ellipse', 'trunk'): continue
        items.append((n, f))
    for n, f in items:
        variants = [(n, {})]
        if n == 'tree_ipe': variants = [('tree_ipe_amarelo', {}), ('tree_ipe_rosa', {'col': 'pk'})]
        if n == 'sign_street': variants = [('sign_street_av_brasil', {}), ('sign_street_rua_generica', {'label': 'RUA 1'})]
        if n == 'sign_speed': variants = [('sign_speed_40', {}), ('sign_speed_60', {'n': '60'})]
        if n == 'muro_baixo': variants = [('muro_baixo_creme', {}), ('muro_baixo_branco', {'ramp': 'wh'}), ('muro_baixo_rosa', {'ramp': 'pk'}), ('muro_baixo_ocre', {'ramp': 'oc'}), ('muro_baixo_grafite', {'ramp': 'gr'})]
        if n == 'muro_alto': variants = [('muro_alto_creme_cerca', {}), ('muro_alto_branco_cerca', {'ramp': 'wh'}), ('muro_alto_azul_cerca', {'ramp': 'bl'})]
        if n == 'grade_metal': variants = [('grade_metal_preta', {}), ('grade_metal_branca', {'tone': 'wh3'})]
        if n == 'pilar': variants = [('pilar_portao_creme', {}), ('pilar_portao_branco', {'ramp': 'wh'})] if False else [('pilar_portao_creme', {})]
        if n == 'portao_social': variants = [('portao_social_grade_preta', {}), ('portao_social_grade_branca', {'tone': 'wh3'}), ('portao_social_madeira', {'kind': 'madeira'})]
        if n == 'portao_correr': variants = [('portao_garagem_correr_grade', {})]
        if n == 'bush': variants = [('bush_pequeno', {'w': 32}), ('bush_grande', {'w': 48})]
        if n == 'hedge': variants = [('hedge_cerca_viva_32', {})]
        if n == 'flowerbed': variants = [('flowerbed_canteiro_48', {})]
        for (vn, kw) in variants:
            cv, tag = f(**kw)
            is_veg = n.startswith(VEG_P); is_fence = n.startswith(FENCE_P)
            c, (bx0, by0) = crop_to(cv)
            if cv.base: anchor = (cv.base[0]-bx0, cv.base[1]-by0)
            else: anchor = (c.w/2, c.h-1)
            foot = prop_foot(n, cv, anchor, c)
            if is_fence: foot = [0, c.h-8, c.w, 8]
            cat = 'vegetacao' if is_veg else ('muros' if is_fence else 'mobiliario')
            desc = {'tree_mango': 'Mangueira de copa larga', 'tree_ipe': 'Ipê em floração', 'tree_palm': 'Palmeira imperial', 'tree_small': 'Árvore pequena de calçada com grade de proteção',
                    'bush': 'Arbusto arredondado', 'hedge': 'Cerca-viva (segmento 2 m)', 'banana': 'Bananeira', 'flowerbed': 'Canteiro florido', 'pot_plant': 'Vaso de planta',
                    'post_light': 'Poste de iluminação pública com braço', 'post_power': 'Poste de concreto com transformador', 'traffic_light': 'Semáforo de pedestal',
                    'hydrant': 'Hidrante', 'bin_street': 'Lixeira de coleta', 'dumpster': 'Caçamba de entulho', 'bench': 'Banco de praça',
                    'bus_stop': 'Ponto de ônibus com abrigo e banco', 'payphone': 'Orelhão', 'mailbox': 'Caixa de correio', 'sign_stop': 'Placa PARE',
                    'sign_street': 'Placa de nome de rua', 'sign_speed': 'Placa de velocidade', 'sign_noparking': 'Placa proibido estacionar', 'billboard': 'Outdoor',
                    'table_set': 'Mesa e cadeiras plásticas', 'umbrella': 'Guarda-sol', 'cone': 'Cone de trânsito', 'newsstand': 'Banca de jornal', 'popcorn': 'Carrinho de pipoca',
                    'bike_rack': 'Bicicletário', 'planter_box': 'Floreira de concreto', 'water_fountain': 'Bebedouro',
                    'muro_baixo': 'Muro baixo de reboco (segmento 2 m)', 'muro_alto': 'Muro alto com cerca de arame no topo (2 m)', 'grade_metal': 'Grade metálica sobre mureta',
                    'alambrado': 'Alambrado de tela', 'cerca_madeira': 'Cerca de madeira', 'pilar': 'Pilar de portão com interfone', 'portao_social': 'Portão social',
                    'portao_correr': 'Portão de garagem de correr (grade)'}.get(n, n)
            d = desc + ('' if vn == n else f' — variante {vn}')
            if is_fence:
                layer = 'estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência)'
                coll = 'Bloqueia a faixa de 8 px da base × largura total; portões: colisão desligável (aberto/fechado).' if 'portao' in n else 'Bloqueia a faixa de 8 px da base × largura total.'
                notes = 'Segmento para corrida horizontal (vista frontal), largura 32 px (2 m). Para corrida vertical use a peça lateral do pacote v4 existente (lot-walls) ou solicite a variante lateral.'
            elif is_veg:
                layer = 'y-sort pela âncora; copa pode ficar acima do jogador (recomendado dividir copa/tronco na implementação)'
                coll = 'Só o tronco/base bloqueia; a copa é decorativa.'
                notes = 'Sombra projetada embutida (alpha). Âncora = pé do tronco.'
            else:
                layer = 'y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base)'
                coll = 'Pegada pequena na base.' if foot else 'Sem colisão (decorativo).'
                notes = 'Sombra projetada embutida (alpha). Âncora = base do objeto no chão.'
            add(cat, vn, c, d, ('vegetacao' if is_veg else ('muro' if is_fence else 'urbano')), anchor, foot, layer, coll, notes)

# ---------------- 09 veículos ----------------
VEH = [('hatch', 're', 'Hatch popular'), ('hatch', 'bu', 'Hatch popular azul'), ('hatch', 'gg', 'Hatch popular verde'), ('sedan', 'bu', 'Sedã'), ('sedan', 'wh', 'Sedã branco'),
       ('picape', 'gg', 'Picape'), ('kombi', 'wh', 'Kombi'), ('viatura', 'ml', 'Viatura policial'), ('taxi', 'yl', 'Táxi'), ('ambulancia', 'wh', 'Ambulância'),
       ('moto', 're', 'Motocicleta'), ('bicicleta', 'bu', 'Bicicleta'), ('onibus', 'yl', 'Ônibus urbano'), ('caminhao', 'bu', 'Caminhão baú')]
def build_vehicles():
    seen = {}
    for kind, col, desc in VEH:
        d = vehicles.make(kind, col)
        tag = kind if not (kind in ('hatch', 'sedan') and col not in ('re', 'bu') or (kind == 'sedan' and col == 'wh') or (kind == 'hatch' and col != 're')) else kind
        suffix = {'re': 'vermelho', 'bu': 'azul', 'gg': 'verde', 'wh': 'branco', 'ml': '', 'yl': '', 'bu_': ''}.get(col, col)
        base = kind if kind not in ('hatch', 'sedan', 'picape') else f'{kind}_{suffix}'
        for dr, (cv, a) in d.items():
            c, (bx0, by0) = crop_to(cv)
            anchor = (a[0]-bx0, a[1]-by0)
            if dr in ('E', 'W'):
                L = {'hatch': 68, 'sedan': 78, 'picape': 84, 'kombi': 78, 'viatura': 78, 'taxi': 78, 'ambulancia': 92, 'moto': 40, 'bicicleta': 30, 'onibus': 160, 'caminhao': 132}[kind]
                Dp = {'moto': 10, 'bicicleta': 8, 'onibus': 34, 'caminhao': 34}.get(kind, 28)
                foot = [anchor[0]-L/2, anchor[1]-Dp, L, Dp]
            else:
                foot = [anchor[0]-15, anchor[1]-66, 30, 66]
            nm = f'{base}_{dr}'
            add('veiculos', nm, c, f'{desc} virado para {dict(E="leste",W="oeste",S="sul (vemos a frente)",N="norte (vemos a traseira)")[dr]}', 'veiculo', anchor, foot,
                'y-sort pela âncora', 'Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada.',
                'Direções E/W em perfil, N/S em vista frontal/traseira na projeção do jogo (y − z). W é o espelho de E. Variantes de cor: trocar a rampa da carroceria.',
                extra={'direcao': dr})

if __name__ == '__main__':
    shutil.rmtree(ROOT, ignore_errors=True); os.makedirs(ROOT)
    build_buildings(); build_parts(); build_props(); build_vehicles()
    json.dump(catalog, open(f'{ROOT}/catalogo.json', 'w'), ensure_ascii=False, indent=1)
    print(len(catalog), 'assets')
