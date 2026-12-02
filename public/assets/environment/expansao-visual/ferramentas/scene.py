import json
from PIL import Image
ROOT='/mnt/user-data/outputs/aracatexas-expansao-visual'
G='/home/claude/aracatexas-game/public/assets/'
cat={e['id']:e for e in json.load(open(f'{ROOT}/catalogo.json'))}
W,H=640,360
sc=Image.new('RGBA',(W,H),(0,0,0,255))
def tile(name,x0,y0,x1,y1):
    t=Image.open(f"{ROOT}/{cat[name]['arquivo']}").convert('RGBA')
    for y in range(y0,y1,t.height):
        for x in range(x0,x1,t.width): sc.alpha_composite(t,(x,y))
tile('grama_florida',0,0,W,H)
tile('asfalto_liso',0,250,W,330);
tile('asfalto_linha_central',304,250,336,330)
tile('calcada_concreto',0,222,W,250); tile('calcada_concreto',0,330,W,H)
sprites=[]
def put(name,ax,ay):
    e=cat[name]; im=Image.open(f"{ROOT}/{e['arquivo']}").convert('RGBA'); a=e['ancora_px']
    sprites.append((ay,im,(int(ax-a[0]),int(ay-a[1]))))
def putc(name,ax,ay,fix=None):
    e=cat[name]; im=Image.open(f"{ROOT}/{e['arquivo']}").convert('RGBA')
    sprites.append((ay,im,(int(ax),int(ay-im.height))))
# lote 1: casa popular, lote 2: sobrado, lote 3: casa moderna, comércio
put('casa_popular_ceramica',90,210); put('sobrado_ceramico',240,210); put('comercio_padaria',400,210); put('casa_com_varanda',555,210) if False else put('casa_moderna',545,215)
# muro/portão em frente à casa popular
for i,x in enumerate(range(20,160,32)):
    if i!=2: put('muro_baixo_creme',x+16,236)
put('portao_social_grade_preta',16+2*32+16,238)
put('tree_mango',20,226); put('tree_ipe_amarelo',330,230); put('tree_small',470,244); put('tree_palm',615,238)
put('post_light',190,232); put('post_light',500,232); put('bus_stop',130,238) if False else None
put('hydrant',30,246); put('bench',300,246); put('bin_street',376,245)
put('sign_stop',600,247)
put('hatch_vermelho_E',120,302); put('sedan_azul_W',250,278); put('onibus_E',470,310); put('moto_E',590,274)
put('post_power',360,236) if False else None
# jogador (frame 32x48) caminhando na calçada, origem (0.5,0.86)
pl=Image.open(G+'player.png').convert('RGBA').crop((0,0,32,48))
sprites.append((248,pl,(140-16,int(248-48*0.86))))
sprites.append((248,pl.crop((0,0,32,48)),(520-16,int(248-48*0.86))))
for ay,im,pos in sorted(sprites,key=lambda s:s[0]): sc.alpha_composite(im,pos)
sc=sc.resize((W*2,H*2),Image.NEAREST); sc.save(f'{ROOT}/previa/cena_escala_com_jogador.png')
