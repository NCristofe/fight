# Como colocar a arte dos lutadores

O jogo desenha cada lutador a partir de **imagens PNG** que você coloca em
`public/sprites/<lutador>/`. Lutador sem imagens continua com o desenho feito por
código, então dá para trocar um de cada vez.

Ids: `raio`, `touro`, `jade`, `beto`, `onca`.

## 0. Atalho: folha de sprites

Se a arte veio numa **folha unica** (uma linha por animacao, com um rotulo escuro
a esquerda, e um bloco de linhas por lutador), o fatiador faz tudo sozinho:

```
node tools/slice-sheet.mjs minha-folha.png raio,touro
```

Os ids sao dados de cima para baixo, na ordem dos lutadores da folha. Ele:

- tira o fundo (inclusive um xadrez "pintado" na imagem, sem transparencia real),
- separa cada sprite, sem deixar um quadro vazar para o vizinho,
- coloca todos os quadros de um lutador na mesma tela, com os pes no mesmo ponto,
- grava os PNGs e o `manifest.json` em `public/sprites/<id>/`.

Layout aceito: linhas `idle(4) walk(6) crouch(4) block(4) jump(5)`, uma linha de 5
com 3 quadros de golpe sofrido e 2 deitado, depois **ou** `punch(5)` e `kick(5)`
em linhas separadas, **ou** uma unica linha de ataque (5), e por fim `special(6)`.
Se a folha tiver outra grade, ele avisa quantos sprites achou. Com a linha de
ataque unica, o mesmo ataque serve de soco e de chute.

### Folha fora do padrao

Se a grade nao e a padrao (quadros espalhados, linhas sobrepostas, personagens
de outros lutadores no meio), use uma **receita**: um JSON que diz, para cada
animacao, o canto superior esquerdo `[x, y]` de cada sprite na folha.

```
node tools/slice-manual.mjs folha.png beto tools/recipes/beto-folha5.json
```

Veja `tools/recipes/beto-folha5.json` como exemplo (fundo preto, sprites colados
cortados com `"top"` ou `"bottom"`). Para achar as coordenadas, abra a folha num
editor de imagens e anote o canto de cada sprite.

## 1. Regras da imagem

- **PNG com fundo transparente.**
- **Visto de lado, olhando para a direita** (se a arte olhar para a esquerda, ponha
  `"faces": "left"` no manifesto).
- **Todos os quadros do mesmo lutador com o mesmo tamanho de tela** (por exemplo
  512 x 512) e **os pés sempre no mesmo lugar** do quadro. Isso e o que evita o
  personagem "pular" de um quadro para o outro. O padrao e pes no centro-baixo.
- Deixe folga em volta: chutes e golpes esticam o corpo para o lado e para cima.
- O mesmo personagem, com a mesma roupa, em todos os quadros.

## 2. Nome dos arquivos

`<animacao>_<NN>.png`, comecando em `00` e sem pular numero:

```
public/sprites/raio/idle_00.png  idle_01.png  idle_02.png  idle_03.png
public/sprites/raio/walk_00.png  walk_01.png ...
public/sprites/raio/lp_00.png    lp_01.png    lp_02.png
```

Opcional: `portrait.png` (quadrado) para o retrato da selecao e da barra de vida.
Sem ele, o jogo recorta o rosto do primeiro quadro de `idle`.

## 3. Animacoes

So **`idle` e obrigatoria**. O que faltar usa uma parecida (veja "Se faltar").

**Estados**

| Nome | Quando |
|---|---|
| `idle` | parado (loop) |
| `walk` (ou `walk_forward` e `walk_back`) | andando (loop) |
| `run`, `dash`, `backdash` | corrida, avanco, recuo |
| `roll` | rolamento |
| `crouch`, `block`, `crouchblock` | agachado, defesa em pe, defesa agachado |
| `jump` | pulo: primeiro quadro subindo, ultimo caindo |
| `land`, `getup` | aterrissagem, levantar |
| `hit_high`, `hit_mid`, `hit_low` (ou so `hit`) | levando golpe na cabeca, corpo, pernas |
| `blockstun` | recuo ao defender |
| `airhit` | no ar apos golpe |
| `knockdown` | caindo e no chao |
| `grabbed` | sendo agarrado |
| `taunt`, `win`, `lose`, `enter` | provocacao, vitoria, derrota, entrada |

**Golpes** (nome = nome do golpe no jogo)

- Normais: `lp hp lk hk`, agachado `crouchLp crouchHp crouchLk crouchHk`, para
  frente `fLp fHp fLk fHk`, para tras `bLp bHp bLk bHk`
- Aereos: `jumpPunch jumpKick`
- Agarrao: `throw`
- Especiais: `spNeutral spForward spBack spDown`, versoes EX `exSpNeutral...`,
  `super`, `duo` (e `counterStrike` no Beto)

**Se faltar**, o jogo usa, nesta ordem: o golpe especifico, o golpe basico
(`fHp` usa `hp`), o generico (`punch`, `kick`, `special`, `jump_attack`), `attack`
e por fim `idle`. Um bom comeco: `idle walk crouch jump block hit punch kick
special knockdown`.

## 4. Como os quadros de um golpe sao usados

O golpe tem tres fases no jogo: **preparacao**, **ativo** (onde acerta) e
**recuperacao**. Os quadros do golpe sao distribuidos assim:

1. os primeiros quadros tocam durante a preparacao,
2. **um quadro** (o do golpe esticado) fica durante todo o ativo,
3. os ultimos quadros tocam na recuperacao.

Por isso, ponha o quadro do golpe esticado mais ou menos no meio e desenhe 1 a 3
quadros de preparacao e 2 a 3 de volta. Para escolher outro quadro como o do
golpe, use `"hitFrame": 2` na animacao (conta a partir de 0).

## 5. Manifesto

Depois de soltar os PNGs, gere o manifesto:

```
node tools/make-manifest.mjs raio
```

Ele cria `public/sprites/raio/manifest.json`. Edite se precisar (rodar de novo
mantem o que voce editou):

```json
{
  "faces": "right",
  "anchor": [256, 500],
  "standHeight": 400,
  "altHue": 140,
  "animations": {
    "idle": { "frames": 4, "fps": 8, "loop": true },
    "lp":   { "frames": 3, "fps": 12, "loop": false, "hitFrame": 1 }
  }
}
```

- `anchor`: onde ficam os pes no quadro, em pixels `[x, y]`.
- `standHeight`: altura em pixels do personagem em pe no `idle`. **Define o
  tamanho no jogo** (a caixa de colisao tem ~150 de altura).
- `altHue`: giro de cor (graus) para a segunda paleta, usada quando os dois
  jogadores escolhem o mesmo lutador.
- `fps`, `loop`: velocidade e repeticao. Em `walk`, a velocidade acompanha o passo.

## 6. Conferir antes de jogar

Com `npm run dev` rodando, abra:

```
http://localhost:5173/tools/sprites.html?id=raio
```

Mostra cada animacao rodando, com um retangulo verde do tamanho da caixa de
colisao e uma linha no chao. Confira se os pes ficam na linha, se o tamanho bate
com o retangulo e se nada pula de um quadro para o outro.

## O que a arte nao muda

Caixas de acerto, alcance, dano e tempos continuam vindo dos dados do lutador
(`src/characters/fighters/`). A arte so decide **como aparece**. Se o desenho do
golpe estica mais ou menos que a caixa de acerto, ajuste `hitbox` do golpe no
arquivo do lutador.

## Dicas se for gerar a arte com IA

- Gere primeiro **uma folha de personagem** (frente, lado, costas) e use sempre
  como referencia.
- Peca "fundo liso" e remova o fundo depois; precisa sair transparente.
- Quadros de uma mesma animacao devem sair do mesmo quadro-base para o corpo nao
  mudar de proporcao. Ferramentas que animam a partir de uma imagem (ou de
  poses/esqueleto) mantem o personagem consistente melhor do que gerar quadro a
  quadro do zero.
- Centralize os pes no mesmo ponto em todos os quadros antes de exportar.
