# Catálogo — Expansão visual de Araçatexas

176 assets. Escala do jogo: **16 px = 1 m**, jogador e portas **32×48**, parede de casa **56 px**, tile base 32×32. Projeção: tela = (x, y − z), sem encurtamento de profundidade.

Coordenadas de âncora e pegada são em pixels do PNG, origem no canto superior esquerdo. `âncora (Phaser)` pode ir direto em `setOrigin`.

## 01_construcoes

| id | tamanho | âncora | pegada de colisão (x,y,w,h) | camada | observações |
|---|---|---|---|---|---|
| `casa_popular_ceramica` | 120×159 | [60.0, 154] → [0.5, 0.969] | [4, 58, 112, 96] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Casa popular compacta, telhado cerâmico de duas águas, reboco creme.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `casa_popular_rosa_ceramica` | 120×159 | [60.0, 154] → [0.5, 0.969] | [4, 58, 112, 96] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Variante de reboco rosa da casa popular (mesma geometria).. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `casa_popular_metalica` | 104×151 | [52.0, 146] → [0.5, 0.967] | [4, 58, 96, 88] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Casa popular com telhado metálico vermelho e janela gradeada.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `casa_com_garagem` | 160×175 | [80.0, 170] → [0.5, 0.971] | [4, 58, 152, 112] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Casa residencial padrão com garagem coberta, telhado de quatro águas.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `casa_moderna` | 148×190 | [74.0, 185] → [0.5, 0.974] | [2, 65, 144, 120] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Casa moderna com platibanda, painel de madeira, janelão e placas solares.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `casa_com_varanda` | 152×187 | [76.0, 186] → [0.5, 0.995] | [4, 58, 144, 128] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Casa com varanda frontal coberta e colunas.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `sobrado_ceramico` | 128×215 | [64.0, 210] → [0.5, 0.977] | [4, 106, 120, 104] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Sobrado de dois pavimentos com sacada central e telhado cerâmico.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `sobrado_moderno` | 138×228 | [69.0, 223] → [0.5, 0.978] | [5, 111, 128, 112] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Sobrado moderno cinza com pavimento superior em balanço e laje plana.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `garagem_avulsa` | 88×123 | [44.0, 122] → [0.5, 0.992] | [4, 50, 80, 72] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Edícula/garagem avulsa com portão basculante e telhado de fibrocimento.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `predio_residencial_4_andares` | 164×330 | [82.0, 325] → [0.5, 0.985] | [2, 197, 160, 128] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Prédio residencial de 4 pavimentos com sacadas, caixa d’água e entrada com marquise.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `predio_residencial_3_andares` | 136×263 | [68.0, 258] → [0.5, 0.981] | [4, 146, 128, 112] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Prédio baixo de 3 pavimentos com telhado de quatro águas.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `comercio_padaria` | 124×168 | [62.0, 163] → [0.5, 0.97] | [2, 67, 120, 96] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Padaria com toldo listrado, vitrine e letreiro.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `comercio_mercadinho` | 124×168 | [62.0, 163] → [0.5, 0.97] | [2, 67, 120, 96] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Mercadinho de bairro com toldo azul.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `comercio_farmacia` | 124×168 | [62.0, 163] → [0.5, 0.97] | [2, 67, 120, 96] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Farmácia com letreiro verde.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `comercio_lanchonete` | 108×160 | [54.0, 155] → [0.5, 0.969] | [2, 67, 104, 88] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Lanchonete com toldo amarelo e vermelho.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `comercio_galpao` | 184×203 | [92.0, 202] → [0.5, 0.995] | [4, 74, 176, 128] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Galpão/depósito com portão de enrolar e telhado metálico.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |
| `comercio_oficina` | 132×164 | [66.0, 163] → [0.5, 0.994] | [2, 67, 128, 96] | estrutura (profundidade 31–32, abaixo do jogador, como as casas atuais) | Oficina mecânica com dois portões de enrolar.. Bloqueia toda a pegada; entrada pela porta frontal (degrau de 4 px fora da pegada). |

## 02_partes_fachada

| id | tamanho | âncora | pegada de colisão (x,y,w,h) | camada | observações |
|---|---|---|---|---|---|
| `janela_correr` | 34×30 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Janela de correr 2 folhas. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `janela_correr_larga` | 42×30 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Janela de correr larga. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `janela_veneziana` | 26×32 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Janela de madeira com veneziana. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `janela_grade` | 34×34 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Janela com grade. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `janela_panoramica` | 50×38 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Janelão moderno 3 folhas. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `janela_basculante` | 18×12 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Basculante de banheiro (16x10). Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `porta_madeira` | 34×50 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Porta de madeira almofadada. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `porta_vidro` | 34×50 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Porta de vidro/alumínio. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `porta_branca` | 34×50 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Porta branca com visor. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `porta_loja_dupla` | 42×50 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Porta dupla de comércio. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `portao_basculante_cinza` | 66×48 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Portão basculante (64x46). Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `portao_basculante_madeira` | 66×48 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Portão basculante imitando madeira. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `portao_enrolar` | 50×46 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Portão de enrolar de lamelas. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `portao_grade_social` | 34×42 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Portão social em grade. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `vitrine_loja` | 66×40 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Vitrine com produtos coloridos (kind 0). Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `vitrine_mercado` | 66×40 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Vitrine de mercado (kind 1). Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `vitrine_variedades` | 66×40 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Vitrine de variedades (kind 2). Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `toldo_vermelho_branco` | 74×14 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Toldo listrado vermelho/branco. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `toldo_azul_branco` | 74×14 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Toldo listrado azul/branco. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `toldo_verde_branco` | 74×14 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Toldo listrado verde/branco. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `toldo_amarelo_vermelho` | 74×14 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Toldo listrado amarelo/vermelho. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `guarda_corpo_sacada` | 34×12 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Guarda-corpo metálico de sacada. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |
| `degrau_entrada` | 42×6 | — | — | decalque aplicado sobre a parede frontal (acima do reboco, abaixo do beiral) | Soleira/degrau de entrada. Sem colisão própria (a parede já bloqueia). Portões/portas: marcar trigger de interação na área do sprite. |

## 03_texturas_parede

| id | tamanho | âncora | pegada de colisão (x,y,w,h) | camada | observações |
|---|---|---|---|---|---|
| `parede_reboco_rosa` | 64×56 | — | — | face frontal da casa (64×56, repete só na horizontal) | Reboco rosa. Sem colisão. |
| `parede_reboco_ocre` | 64×56 | — | — | face frontal da casa (64×56, repete só na horizontal) | Reboco ocre. Sem colisão. |
| `parede_reboco_verde_agua` | 64×56 | — | — | face frontal da casa (64×56, repete só na horizontal) | Reboco verde-água. Sem colisão. |
| `parede_reboco_grafite` | 64×56 | — | — | face frontal da casa (64×56, repete só na horizontal) | Reboco grafite. Sem colisão. |
| `parede_reboco_azul` | 64×56 | — | — | face frontal da casa (64×56, repete só na horizontal) | Reboco azul. Sem colisão. |
| `parede_reboco_terracota` | 64×56 | — | — | face frontal da casa (64×56, repete só na horizontal) | Reboco terracota. Sem colisão. |
| `parede_tijolo_aparente` | 64×56 | — | — | face frontal da casa (64×56, repete só na horizontal) | Tijolo aparente. Sem colisão. |
| `parede_madeira_ripada` | 64×56 | — | — | face frontal da casa (64×56, repete só na horizontal) | Madeira horizontal (deck de fachada). Sem colisão. |
| `parede_concreto_aparente` | 64×56 | — | — | face frontal da casa (64×56, repete só na horizontal) | Concreto aparente com juntas de forma. Sem colisão. |
| `parede_pedra_sao_tome` | 64×56 | — | — | face frontal da casa (64×56, repete só na horizontal) | Revestimento em pedra. Sem colisão. |
| `parede_pastilha_azulejo` | 64×56 | — | — | face frontal da casa (64×56, repete só na horizontal) | Pastilha cerâmica. Sem colisão. |
| `parede_cobogo` | 64×56 | — | — | face frontal da casa (64×56, repete só na horizontal) | Cobogó vazado (muros e varandas). Sem colisão. |

## 04_texturas_telhado

| id | tamanho | âncora | pegada de colisão (x,y,w,h) | camada | observações |
|---|---|---|---|---|---|
| `telha_ceramica_laranja` | 48×24 | — | — | planos de telhado (usar como TileSprite com máscara do polígono) | Telha cerâmica capa-canal laranja (substitui a faixa plana). Sem colisão. |
| `telha_ceramica_sombra` | 48×24 | — | — | planos de telhado (usar como TileSprite com máscara do polígono) | Telha cerâmica laranja em água sombreada. Sem colisão. |
| `telha_ceramica_escura` | 48×24 | — | — | planos de telhado (usar como TileSprite com máscara do polígono) | Telha cerâmica envelhecida. Sem colisão. |
| `telha_ceramica_cinza` | 48×24 | — | — | planos de telhado (usar como TileSprite com máscara do polígono) | Telha cerâmica esmaltada cinza. Sem colisão. |
| `telha_fibrocimento` | 48×24 | — | — | planos de telhado (usar como TileSprite com máscara do polígono) | Fibrocimento ondulado discreto. Sem colisão. |
| `telha_metalica_vermelha` | 48×24 | — | — | planos de telhado (usar como TileSprite com máscara do polígono) | Telha metálica trapezoidal vermelha (nervura sutil). Sem colisão. |
| `telha_metalica_cinza` | 48×24 | — | — | planos de telhado (usar como TileSprite com máscara do polígono) | Telha metálica galvanizada. Sem colisão. |
| `laje_concreto` | 32×32 | — | — | planos de telhado (usar como TileSprite com máscara do polígono) | Laje impermeabilizada/concreto. Sem colisão. |
| `telha_shingle_cinza` | 48×24 | — | — | planos de telhado (usar como TileSprite com máscara do polígono) | Telha asfáltica (shingle) cinza. Sem colisão. |

## 05_superficies_chao

| id | tamanho | âncora | pegada de colisão (x,y,w,h) | camada | observações |
|---|---|---|---|---|---|
| `calcada_concreto` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Calçada de concreto com juntas 16 px. Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `calcada_portuguesa` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Mosaico português preto e branco. Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `piso_tatil` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Piso tátil de alerta. Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `piso_intertravado` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Bloco intertravado terracota. Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `paralelepipedo` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Paralelepípedo. Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `asfalto_liso` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Asfalto. Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `asfalto_trincado` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Asfalto com trincas. Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `asfalto_faixa_pedestre` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Faixa de pedestres (repetir na vertical). Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `asfalto_linha_central` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Linha central tracejada (repetir na vertical). Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `terra_batida` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Terra batida. Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `grama_florida` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Grama com flores miúdas. Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `grama_seca` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Grama seca / mista. Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `areia_clara` | 32×32 | — | — | chão (profundidade negativa, abaixo de tudo) | Areia clara. Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |
| `boca_de_lobo` | 32×16 | — | — | chão (profundidade negativa, abaixo de tudo) | Grelha de bueiro (32x16, objeto de chão). Sem colisão (boca_de_lobo: pode ser decoração ou obstáculo leve). |

## 08_muros_cercas_portoes

| id | tamanho | âncora | pegada de colisão (x,y,w,h) | camada | observações |
|---|---|---|---|---|---|
| `alambrado` | 34×53 | [17.0, 51] → [0.5, 0.962] | [1, 44, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Alambrado de tela. Bloqueia a faixa de 8 px da base × largura total. |
| `cerca_madeira` | 34×37 | [17.0, 35] → [0.5, 0.946] | [1, 28, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Cerca de madeira. Bloqueia a faixa de 8 px da base × largura total. |
| `grade_metal_preta` | 34×49 | [17.0, 47] → [0.5, 0.959] | [1, 40, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Grade metálica sobre mureta — variante grade_metal_preta. Bloqueia a faixa de 8 px da base × largura total. |
| `grade_metal_branca` | 34×49 | [17.0, 47] → [0.5, 0.959] | [1, 40, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Grade metálica sobre mureta — variante grade_metal_branca. Bloqueia a faixa de 8 px da base × largura total. |
| `muro_alto_creme_cerca` | 34×70 | [17.0, 68] → [0.5, 0.971] | [1, 61, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Muro alto com cerca de arame no topo (2 m) — variante muro_alto_creme_cerca. Bloqueia a faixa de 8 px da base × largura total. |
| `muro_alto_branco_cerca` | 34×70 | [17.0, 68] → [0.5, 0.971] | [1, 61, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Muro alto com cerca de arame no topo (2 m) — variante muro_alto_branco_cerca. Bloqueia a faixa de 8 px da base × largura total. |
| `muro_alto_azul_cerca` | 34×70 | [17.0, 68] → [0.5, 0.971] | [1, 61, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Muro alto com cerca de arame no topo (2 m) — variante muro_alto_azul_cerca. Bloqueia a faixa de 8 px da base × largura total. |
| `muro_baixo_creme` | 34×42 | [17.0, 40] → [0.5, 0.952] | [1, 33, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Muro baixo de reboco (segmento 2 m) — variante muro_baixo_creme. Bloqueia a faixa de 8 px da base × largura total. |
| `muro_baixo_branco` | 34×42 | [17.0, 40] → [0.5, 0.952] | [1, 33, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Muro baixo de reboco (segmento 2 m) — variante muro_baixo_branco. Bloqueia a faixa de 8 px da base × largura total. |
| `muro_baixo_rosa` | 34×42 | [17.0, 40] → [0.5, 0.952] | [1, 33, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Muro baixo de reboco (segmento 2 m) — variante muro_baixo_rosa. Bloqueia a faixa de 8 px da base × largura total. |
| `muro_baixo_ocre` | 34×42 | [17.0, 40] → [0.5, 0.952] | [1, 33, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Muro baixo de reboco (segmento 2 m) — variante muro_baixo_ocre. Bloqueia a faixa de 8 px da base × largura total. |
| `muro_baixo_grafite` | 34×42 | [17.0, 40] → [0.5, 0.952] | [1, 33, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Muro baixo de reboco (segmento 2 m) — variante muro_baixo_grafite. Bloqueia a faixa de 8 px da base × largura total. |
| `pilar_portao_creme` | 18×64 | [9.0, 62] → [0.5, 0.969] | [1, 55, 16, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Pilar de portão com interfone — variante pilar_portao_creme. Bloqueia a faixa de 8 px da base × largura total. |
| `portao_garagem_correr_grade` | 74×56 | [37.0, 54] → [0.5, 0.964] | [1, 47, 72, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Portão de garagem de correr (grade) — variante portao_garagem_correr_grade. Bloqueia a faixa de 8 px da base × largura total; portões: colisão desligável (aberto/fechado). |
| `portao_social_grade_preta` | 34×54 | [17.0, 52] → [0.5, 0.963] | [1, 45, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Portão social — variante portao_social_grade_preta. Bloqueia a faixa de 8 px da base × largura total; portões: colisão desligável (aberto/fechado). |
| `portao_social_grade_branca` | 34×54 | [17.0, 52] → [0.5, 0.963] | [1, 45, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Portão social — variante portao_social_grade_branca. Bloqueia a faixa de 8 px da base × largura total; portões: colisão desligável (aberto/fechado). |
| `portao_social_madeira` | 34×54 | [17.0, 52] → [0.5, 0.963] | [1, 45, 32, 8] | estrutura linear (profundidade pela base; segmentos de 32 px encaixam em sequência) | Portão social — variante portao_social_madeira. Bloqueia a faixa de 8 px da base × largura total; portões: colisão desligável (aberto/fechado). |

## 06_vegetacao

| id | tamanho | âncora | pegada de colisão (x,y,w,h) | camada | observações |
|---|---|---|---|---|---|
| `banana` | 65×53 | [32, 48] → [0.492, 0.906] | [27.0, 40, 10, 8] | y-sort pela âncora; copa pode ficar acima do jogador (recomendado dividir copa/tronco na implementação) | Bananeira. Só o tronco/base bloqueia; a copa é decorativa. |
| `bush_pequeno` | 34×30 | [17, 25] → [0.5, 0.833] | [5, 15, 24, 10] | y-sort pela âncora; copa pode ficar acima do jogador (recomendado dividir copa/tronco na implementação) | Arbusto arredondado — variante bush_pequeno. Só o tronco/base bloqueia; a copa é decorativa. |
| `bush_grande` | 44×30 | [22, 25] → [0.5, 0.833] | [5, 15, 34, 10] | y-sort pela âncora; copa pode ficar acima do jogador (recomendado dividir copa/tronco na implementação) | Arbusto arredondado — variante bush_grande. Só o tronco/base bloqueia; a copa é decorativa. |
| `flowerbed_canteiro_48` | 50×23 | [25.0, 21] → [0.5, 0.913] | [3, 9, 44, 12] | y-sort pela âncora; copa pode ficar acima do jogador (recomendado dividir copa/tronco na implementação) | Canteiro florido — variante flowerbed_canteiro_48. Só o tronco/base bloqueia; a copa é decorativa. |
| `hedge_cerca_viva_32` | 34×31 | [17.0, 29] → [0.5, 0.935] | [3, 17, 28, 12] | y-sort pela âncora; copa pode ficar acima do jogador (recomendado dividir copa/tronco na implementação) | Cerca-viva (segmento 2 m) — variante hedge_cerca_viva_32. Só o tronco/base bloqueia; a copa é decorativa. |
| `pot_plant` | 24×30 | [12.0, 28] → [0.5, 0.933] | [5.0, 20, 14, 8] | y-sort pela âncora; copa pode ficar acima do jogador (recomendado dividir copa/tronco na implementação) | Vaso de planta. Só o tronco/base bloqueia; a copa é decorativa. |
| `tree_ipe_amarelo` | 74×109 | [37, 102] → [0.5, 0.936] | [31.0, 94, 12, 8] | y-sort pela âncora; copa pode ficar acima do jogador (recomendado dividir copa/tronco na implementação) | Ipê em floração — variante tree_ipe_amarelo. Só o tronco/base bloqueia; a copa é decorativa. |
| `tree_ipe_rosa` | 74×109 | [37, 102] → [0.5, 0.936] | [31.0, 94, 12, 8] | y-sort pela âncora; copa pode ficar acima do jogador (recomendado dividir copa/tronco na implementação) | Ipê em floração — variante tree_ipe_rosa. Só o tronco/base bloqueia; a copa é decorativa. |
| `tree_mango` | 94×118 | [47, 110] → [0.5, 0.932] | [40.0, 102, 14, 8] | y-sort pela âncora; copa pode ficar acima do jogador (recomendado dividir copa/tronco na implementação) | Mangueira de copa larga. Só o tronco/base bloqueia; a copa é decorativa. |
| `tree_palm` | 95×130 | [47, 124] → [0.495, 0.954] | [42.0, 116, 10, 8] | y-sort pela âncora; copa pode ficar acima do jogador (recomendado dividir copa/tronco na implementação) | Palmeira imperial. Só o tronco/base bloqueia; a copa é decorativa. |
| `tree_small` | 52×71 | [26, 65] → [0.5, 0.915] | [21.0, 57, 10, 8] | y-sort pela âncora; copa pode ficar acima do jogador (recomendado dividir copa/tronco na implementação) | Árvore pequena de calçada com grade de proteção. Só o tronco/base bloqueia; a copa é decorativa. |

## 07_mobiliario_urbano

| id | tamanho | âncora | pegada de colisão (x,y,w,h) | camada | observações |
|---|---|---|---|---|---|
| `bench` | 54×30 | [27, 25] → [0.5, 0.833] | [5.0, 13, 44, 12] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Banco de praça. Pegada pequena na base. |
| `bike_rack` | 49×26 | [25, 22] → [0.51, 0.846] | [5.5, 10, 39, 12] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Bicicletário. Pegada pequena na base. |
| `billboard` | 124×125 | [62, 120] → [0.5, 0.96] | [31, 112, 76, 8] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Outdoor. Pegada pequena na base. |
| `bin_street` | 22×27 | [11, 23] → [0.5, 0.852] | [4.0, 15, 14, 8] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Lixeira de coleta. Pegada pequena na base. |
| `bus_stop` | 86×97 | [43, 91] → [0.5, 0.938] | [9, 81, 68, 10] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Ponto de ônibus com abrigo e banco. Pegada pequena na base. |
| `cone` | 16×20 | [8, 16] → [0.5, 0.8] | [4.0, 10, 8, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Cone de trânsito. Pegada pequena na base. |
| `dumpster` | 74×40 | [37, 35] → [0.5, 0.875] | [5.0, 23, 64, 12] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Caçamba de entulho. Pegada pequena na base. |
| `hydrant` | 20×25 | [10, 21] → [0.5, 0.84] | [5.0, 15, 10, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Hidrante. Pegada pequena na base. |
| `mailbox` | 18×41 | [9, 37] → [0.5, 0.902] | [6.0, 31, 6, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Caixa de correio. Pegada pequena na base. |
| `newsstand` | 74×77 | [37, 72] → [0.5, 0.935] | [5.0, 60, 64, 12] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Banca de jornal. Pegada pequena na base. |
| `payphone` | 28×46 | [14, 42] → [0.5, 0.913] | [8.0, 34, 12, 8] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Orelhão. Pegada pequena na base. |
| `planter_box` | 38×28 | [19.0, 26] → [0.5, 0.929] | [3, 14, 32, 12] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Floreira de concreto. Pegada pequena na base. |
| `popcorn` | 40×57 | [20, 52] → [0.5, 0.912] | [5.0, 40, 30, 12] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Carrinho de pipoca. Pegada pequena na base. |
| `post_light` | 46×126 | [9, 122] → [0.196, 0.968] | [5.0, 116, 8, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Poste de iluminação pública com braço. Pegada pequena na base. |
| `post_power` | 46×134 | [23, 130] → [0.5, 0.97] | [18.0, 124, 10, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Poste de concreto com transformador. Pegada pequena na base. |
| `sign_noparking` | 30×71 | [15, 67] → [0.5, 0.944] | [12.0, 61, 6, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Placa proibido estacionar. Pegada pequena na base. |
| `sign_speed_40` | 30×71 | [15, 67] → [0.5, 0.944] | [12.0, 61, 6, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Placa de velocidade — variante sign_speed_40. Pegada pequena na base. |
| `sign_speed_60` | 30×71 | [15, 67] → [0.5, 0.944] | [12.0, 61, 6, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Placa de velocidade — variante sign_speed_60. Pegada pequena na base. |
| `sign_stop` | 28×69 | [14, 65] → [0.5, 0.942] | [11.0, 59, 6, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Placa PARE. Pegada pequena na base. |
| `sign_street_av_brasil` | 58×75 | [29, 71] → [0.5, 0.947] | [26.0, 65, 6, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Placa de nome de rua — variante sign_street_av_brasil. Pegada pequena na base. |
| `sign_street_rua_generica` | 58×75 | [29, 71] → [0.5, 0.947] | [26.0, 65, 6, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Placa de nome de rua — variante sign_street_rua_generica. Pegada pequena na base. |
| `table_set` | 62×41 | [31, 36] → [0.5, 0.878] | [5.0, 24, 52, 12] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Mesa e cadeiras plásticas. Pegada pequena na base. |
| `traffic_light` | 20×112 | [8, 108] → [0.4, 0.964] | [4.0, 102, 8, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Semáforo de pedestal. Pegada pequena na base. |
| `umbrella` | 60×71 | [29, 66] → [0.483, 0.93] | [25, 60, 8, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Guarda-sol. Pegada pequena na base. |
| `water_fountain` | 20×39 | [10, 35] → [0.5, 0.897] | [5.0, 29, 10, 6] | y-sort pela âncora (profundidade entre estruturas 31–32 e jogador 60 conforme a base) | Bebedouro. Pegada pequena na base. |

## 09_veiculos

| id | tamanho | âncora | pegada de colisão (x,y,w,h) | camada | observações |
|---|---|---|---|---|---|
| `hatch_vermelho_E` | 74×52 | [37.0, 48] → [0.5, 0.923] | [3.0, 20, 68, 28] | y-sort pela âncora | Hatch popular virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `hatch_vermelho_W` | 74×52 | [37.0, 48] → [0.5, 0.923] | [3.0, 20, 68, 28] | y-sort pela âncora | Hatch popular virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `hatch_vermelho_S` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Hatch popular virado para sul (vemos a frente). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `hatch_vermelho_N` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Hatch popular virado para norte (vemos a traseira). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `hatch_azul_E` | 74×52 | [37.0, 48] → [0.5, 0.923] | [3.0, 20, 68, 28] | y-sort pela âncora | Hatch popular azul virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `hatch_azul_W` | 74×52 | [37.0, 48] → [0.5, 0.923] | [3.0, 20, 68, 28] | y-sort pela âncora | Hatch popular azul virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `hatch_azul_S` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Hatch popular azul virado para sul (vemos a frente). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `hatch_azul_N` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Hatch popular azul virado para norte (vemos a traseira). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `hatch_verde_E` | 74×52 | [37.0, 48] → [0.5, 0.923] | [3.0, 20, 68, 28] | y-sort pela âncora | Hatch popular verde virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `hatch_verde_W` | 74×52 | [37.0, 48] → [0.5, 0.923] | [3.0, 20, 68, 28] | y-sort pela âncora | Hatch popular verde virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `hatch_verde_S` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Hatch popular verde virado para sul (vemos a frente). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `hatch_verde_N` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Hatch popular verde virado para norte (vemos a traseira). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `sedan_azul_E` | 84×52 | [42.0, 48] → [0.5, 0.923] | [3.0, 20, 78, 28] | y-sort pela âncora | Sedã virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `sedan_azul_W` | 84×52 | [42.0, 48] → [0.5, 0.923] | [3.0, 20, 78, 28] | y-sort pela âncora | Sedã virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `sedan_azul_S` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Sedã virado para sul (vemos a frente). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `sedan_azul_N` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Sedã virado para norte (vemos a traseira). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `sedan_branco_E` | 84×52 | [42.0, 48] → [0.5, 0.923] | [3.0, 20, 78, 28] | y-sort pela âncora | Sedã branco virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `sedan_branco_W` | 84×52 | [42.0, 48] → [0.5, 0.923] | [3.0, 20, 78, 28] | y-sort pela âncora | Sedã branco virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `sedan_branco_S` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Sedã branco virado para sul (vemos a frente). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `sedan_branco_N` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Sedã branco virado para norte (vemos a traseira). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `picape_verde_E` | 90×52 | [45.0, 48] → [0.5, 0.923] | [3.0, 20, 84, 28] | y-sort pela âncora | Picape virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `picape_verde_W` | 90×52 | [45.0, 48] → [0.5, 0.923] | [3.0, 20, 84, 28] | y-sort pela âncora | Picape virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `picape_verde_S` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Picape virado para sul (vemos a frente). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `picape_verde_N` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Picape virado para norte (vemos a traseira). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `kombi_E` | 87×52 | [42.0, 48] → [0.483, 0.923] | [3.0, 20, 78, 28] | y-sort pela âncora | Kombi virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `kombi_W` | 87×52 | [45.0, 48] → [0.517, 0.923] | [6.0, 20, 78, 28] | y-sort pela âncora | Kombi virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `kombi_S` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Kombi virado para sul (vemos a frente). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `kombi_N` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Kombi virado para norte (vemos a traseira). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `viatura_E` | 84×61 | [42.0, 57] → [0.5, 0.934] | [3.0, 29, 78, 28] | y-sort pela âncora | Viatura policial virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `viatura_W` | 84×61 | [42.0, 57] → [0.5, 0.934] | [3.0, 29, 78, 28] | y-sort pela âncora | Viatura policial virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `viatura_S` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Viatura policial virado para sul (vemos a frente). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `viatura_N` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Viatura policial virado para norte (vemos a traseira). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `taxi_E` | 84×61 | [42.0, 57] → [0.5, 0.934] | [3.0, 29, 78, 28] | y-sort pela âncora | Táxi virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `taxi_W` | 84×61 | [42.0, 57] → [0.5, 0.934] | [3.0, 29, 78, 28] | y-sort pela âncora | Táxi virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `taxi_S` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Táxi virado para sul (vemos a frente). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `taxi_N` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Táxi virado para norte (vemos a traseira). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `ambulancia_E` | 102×52 | [49.0, 48] → [0.48, 0.923] | [3.0, 20, 92, 28] | y-sort pela âncora | Ambulância virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `ambulancia_W` | 102×52 | [53.0, 48] → [0.52, 0.923] | [7.0, 20, 92, 28] | y-sort pela âncora | Ambulância virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `ambulancia_S` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Ambulância virado para sul (vemos a frente). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `ambulancia_N` | 38×83 | [19.0, 80] → [0.5, 0.964] | [4.0, 14, 30, 66] | y-sort pela âncora | Ambulância virado para norte (vemos a traseira). Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `moto_E` | 48×43 | [24, 37] → [0.5, 0.86] | [4.0, 27, 40, 10] | y-sort pela âncora | Motocicleta virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `moto_W` | 48×43 | [24, 37] → [0.5, 0.86] | [4.0, 27, 40, 10] | y-sort pela âncora | Motocicleta virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `bicicleta_E` | 40×26 | [20, 25] → [0.5, 0.962] | [5.0, 17, 30, 8] | y-sort pela âncora | Bicicleta virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `bicicleta_W` | 40×26 | [20, 25] → [0.5, 0.962] | [5.0, 17, 30, 8] | y-sort pela âncora | Bicicleta virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `onibus_E` | 162×79 | [81.0, 73] → [0.5, 0.924] | [1.0, 39, 160, 34] | y-sort pela âncora | Ônibus urbano virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `onibus_W` | 162×79 | [81.0, 73] → [0.5, 0.924] | [1.0, 39, 160, 34] | y-sort pela âncora | Ônibus urbano virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `caminhao_E` | 134×89 | [67.0, 83] → [0.5, 0.933] | [1.0, 49, 132, 34] | y-sort pela âncora | Caminhão baú virado para leste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
| `caminhao_W` | 134×89 | [67.0, 83] → [0.5, 0.933] | [1.0, 49, 132, 34] | y-sort pela âncora | Caminhão baú virado para oeste. Pegada = retângulo no chão (comprimento × profundidade); veículos em movimento usam a mesma pegada. |
