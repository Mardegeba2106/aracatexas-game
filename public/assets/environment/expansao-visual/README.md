# Expansão visual de Araçatexas — assets prontos para implementação futura

Nada aqui está ligado ao jogo. Pasta separada, nenhum arquivo do projeto foi alterado, sem commit/push.

## Conteúdo (176 PNGs RGBA)
| Pasta | Qtde | O que é |
|---|---|---|
| 01_construcoes | 17 | Casas populares, com garagem, com varanda, moderna, sobrados, garagem avulsa, prédios de 3 e 4 andares, padaria, mercadinho, farmácia, lanchonete, galpão, oficina |
| 02_partes_fachada | 23 | Janelas, portas, portões, vitrines, toldos, guarda-corpo, soleira (peças para o sistema procedural) |
| 03_texturas_parede | 12 | Painéis 64×56 (reboco em 6 cores, tijolo, madeira, concreto, pedra, pastilha, cobogó) |
| 04_texturas_telhado | 9 | Telhas repetíveis 48×24 (cerâmica nova, escura, cinza, fibrocimento, metálicas, laje, shingle) |
| 05_superficies_chao | 14 | Tiles 32×32 (calçadas, piso tátil, intertravado, paralelepípedo, asfalto, faixa, terra, gramas, areia, bueiro) |
| 06_vegetacao | 11 | Mangueira, ipês, palmeira, árvore de calçada, arbustos, cerca-viva, bananeira, canteiro, vaso |
| 07_mobiliario_urbano | 25 | Postes, semáforo, placas, ponto de ônibus, banco, lixeiras, orelhão, banca, outdoor, mesas etc. |
| 08_muros_cercas_portoes | 17 | Muros, grades, alambrado, cerca, pilar, portões |
| 09_veiculos | 48 | 14 veículos (carros, viatura, táxi, ambulância, kombi, moto, bicicleta, ônibus, caminhão) em 4 direções (E/W; N/S nos carros) |

- `catalogo.md` / `catalogo.json`: nome, dimensões, âncora, pegada de colisão, camada e observações de cada asset.
- `previa/`: folhas de contato por categoria e `cena_escala_com_jogador.png` (teste de escala com o sprite do jogador).
- `atlas/`: um atlas por categoria (Phaser JSON hash, com `pivot` quando há âncora).
- `recipes/`: receitas Pixelbolt (`.pixelbolt.json`) de cada asset, editáveis.
- `ferramentas/`: gerador Python que cria as receitas e chama o Pixelbolt; `qa.py` refaz as verificações.

## Convenções
- 16 px = 1 m; jogador/portas 32×48; parede 56 px; contorno `#1c1a20`; paleta herdada dos assets atuais.
- Projeção do jogo: tela = (x, y − z). Construções estão na vista oblíqua frontal (face sul).
- Âncora = base no chão. Pegada de colisão = retângulo no chão; telhado, beiral e copas são só visuais.

## Limites conhecidos
- Construções só existem virada para sul. Lotes girados (cerca de metade tem frente a ~25–30°) e frentes N/E/W precisam do sistema procedural usando as peças modulares, ou de novas orientações.
- Não testado dentro do jogo: profundidade e colisão são propostas inferidas do código (casas 31/32, jogador 60, origem 0,5/0,86).
- Veículos N/S e a cabine do caminhão/kombi são a parte menos refinada.
