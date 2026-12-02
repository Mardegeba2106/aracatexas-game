import json, os, shutil
from PIL import Image
ROOT='/mnt/user-data/outputs/aracatexas-expansao-visual'
cat=json.load(open(f'{ROOT}/catalogo.json'))
groups={}
for e in cat: groups.setdefault(e['categoria'],[]).append(e)
os.makedirs(f'{ROOT}/atlas',exist_ok=True)
for c,items in groups.items():
    ims=[(e['id'],Image.open(f"{ROOT}/{e['arquivo']}").convert('RGBA')) for e in items]
    ims.sort(key=lambda t:-t[1].height)
    maxw=1024; x=y=2; rowh=0; place={}
    for n,im in ims:
        if x+im.width+2>maxw: x=2; y+=rowh+2; rowh=0
        place[n]=(x,y); x+=im.width+2; rowh=max(rowh,im.height)
    H=y+rowh+2; sheet=Image.new('RGBA',(maxw,H),(0,0,0,0))
    frames={}
    for n,im in ims:
        px,py=place[n]; sheet.alpha_composite(im,(px,py))
        frames[n]={'frame':{'x':px,'y':py,'w':im.width,'h':im.height},'rotated':False,'trimmed':False,
                   'spriteSourceSize':{'x':0,'y':0,'w':im.width,'h':im.height},'sourceSize':{'w':im.width,'h':im.height}}
        e=next(i for i in items if i['id']==n)
        if e['ancora_phaser']: frames[n]['pivot']={'x':e['ancora_phaser'][0],'y':e['ancora_phaser'][1]}
    sheet.save(f'{ROOT}/atlas/{c}.png')
    json.dump({'frames':frames,'meta':{'app':'Pixelbolt + gerador Araçatexas','image':f'{c}.png','format':'RGBA8888','size':{'w':maxw,'h':H},'scale':'1'}},open(f'{ROOT}/atlas/{c}.json','w'),indent=1)
# catálogo legível
L=['# Catálogo — Expansão visual de Araçatexas','',
 f'{len(cat)} assets. Escala do jogo: **16 px = 1 m**, jogador e portas **32×48**, parede de casa **56 px**, tile base 32×32. Projeção: tela = (x, y − z), sem encurtamento de profundidade.',
 '','Coordenadas de âncora e pegada são em pixels do PNG, origem no canto superior esquerdo. `âncora (Phaser)` pode ir direto em `setOrigin`.','']
for c,items in groups.items():
    L+= [f'## {c}','', '| id | tamanho | âncora | pegada de colisão (x,y,w,h) | camada | observações |','|---|---|---|---|---|---|']
    for e in items:
        a=f"{e['ancora_px']} → {e['ancora_phaser']}" if e['ancora_px'] else '—'
        f=str(e['pegada_colisao_px']) if e['pegada_colisao_px'] else '—'
        L.append(f"| `{e['id']}` | {e['largura_px']}×{e['altura_px']} | {a} | {f} | {e['camada']} | {e['descricao']}. {e['colisao']} |")
    L.append('')
open(f'{ROOT}/catalogo.md','w').write('\n'.join(L))
# ferramentas e fonte
os.makedirs(f'{ROOT}/ferramentas',exist_ok=True)
for f in ('lib.py','paint.py','buildings.py','props.py','vehicles.py','parts.py','build.py','qa.py','scene.py','finish.py'):
    shutil.copy(f,f'{ROOT}/ferramentas/{f}')
print('ok')
