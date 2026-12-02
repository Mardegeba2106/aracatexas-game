import json, os, sys
from PIL import Image
ROOT='/mnt/user-data/outputs/aracatexas-expansao-visual'
cat=json.load(open(f'{ROOT}/catalogo.json'))
issues=[]; stats={}
for e in cat:
    im=Image.open(f"{ROOT}/{e['arquivo']}").convert('RGBA'); W,H=im.size
    if (W,H)!=(e['largura_px'],e['altura_px']): issues.append((e['id'],'dimensão divergente'))
    px=im.getdata();
    semi=sum(1 for p in px if 0<p[3]<255 and p[3]!=0x38)
    if semi: issues.append((e['id'],f'{semi} px semitransparentes fora da sombra'))
    colors=len({p for p in px if p[3]==255})
    stats[e['id']]=colors
    if e['ancora_px']:
        ax,ay=e['ancora_px']
        if not(0<=ax<=W and 0<=ay<=H): issues.append((e['id'],'âncora fora do sprite'))
    if e['pegada_colisao_px']:
        x,y,w,h=e['pegada_colisao_px']
        if x<-0.5 or y<-0.5 or x+w>W+0.5 or y+h>H+0.5: issues.append((e['id'],f'pegada fora do sprite {e["pegada_colisao_px"]} em {W}x{H}'))
    # recorte: nenhuma borda opaca encostada (exceto texturas)
    if e['categoria'][:2] in ('01','06','07','09'):
        a=im.split()[3]; bb=a.getbbox()
        if bb!=(0,0,W,H): issues.append((e['id'],f'sobra de transparência nas bordas bbox={bb}'))
# emenda dos tiles
def pairs(img,axis):
    a=img.load(); W,H=img.size; res=[]
    if axis=='x':
        for x in range(W):
            res.append(sum(sum(abs(a[x,y][i]-a[(x+1)%W,y][i]) for i in range(3)) for y in range(H))/H/3)
    else:
        for y in range(H):
            res.append(sum(sum(abs(a[x,y][i]-a[x,(y+1)%H][i]) for i in range(3)) for x in range(W))/W/3)
    return res   # último item = junta
rep=[]
for e in cat:
    c=e['categoria'][:2]
    if c in('03','04','05'):
        im=Image.open(f"{ROOT}/{e['arquivo']}").convert('RGB')
        for ax in ('x','y'):
            if ax=='y' and c=='03': continue
            if ax=='y' and e['id'] in ('asfalto_faixa_pedestre',): continue
            p=pairs(im,ax); seam=p[-1]; worst=max(p[:-1])
            ok = seam<=worst*1.3+1
            rep.append((e['id'],ax,round(seam,1),round(worst,1),'OK' if ok else 'REVISAR'))
            if not ok: issues.append((e['id'],f'emenda {ax} pior que qualquer junta interna ({seam:.1f} > {worst:.1f})'))
print('assets',len(cat)); print('problemas:',len(issues))
for i in issues: print(' -',i)
print('max cores',max(stats.values()),'média',round(sum(stats.values())/len(stats),1))
json.dump({'problemas':issues,'cores_por_asset':stats,'emendas':rep},open(f'{ROOT}/qa_report.json','w'),ensure_ascii=False,indent=1)
