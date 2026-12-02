# VALE TUDO

Jogo de luta de rua 2D para navegador, no estilo arcade: cinco lutadores, modo
dupla, cinco mapas urbanos e partidas online. HTML5 Canvas + JavaScript
moderno, sem frameworks de UI — apenas Vite como servidor de
desenvolvimento/build.

## Como rodar

```bash
npm install
npm run dev       # servidor de desenvolvimento (http://localhost:5173)
npm run build      # build de producao em dist/
npm run preview    # serve o build de producao localmente
```

Requer Node.js 18+.

## Modos de jogo

- **Lutar contra a CPU** — melhor de 3 rodadas.
- **Treinamento** — tempo infinito, sua barra de super sempre cheia e o nome do
  golpe na tela.
- **PVP local** — dois jogadores no mesmo teclado.
- **PVP online** — cada jogador no seu dispositivo.

Em todos eles voce escolhe **1 x 1** ou **DUPLA**, os lutadores e o mapa (ou
**Aleatorio**). Cada partida abre com a provocacao dos dois lutadores (qualquer
golpe, Enter ou toque pula).

## Comandos

| Acao | J1 | J2 |
|---|---|---|
| Mover / pular / agachar | A D W S | setas |
| Soco / soco forte | U / I | Num4 / Num5 |
| Chute / chute forte | J / K | Num1 / Num2 |
| Especial | O | Num6 |
| Parceiro (dupla) | L | Num3 |
| Trocar (dupla) | P | Num+ |

Teclas remapeaveis em **Configuracoes** (notebooks sem teclado numerico precisam
remapear o J2). `Esc` pausa; o menu de pausa tem a lista de golpes. No toque, os
botoes aparecem sozinhos.

- **Defender:** segure para tras. Golpes baixos: tras + baixo. Golpes aereos e
  "por cima" furam a defesa agachada.
- **Golpes por direcao:** cada botao muda com a direcao. **→ + golpe** avanca
  para cima do rival (pressao); **← + golpe** recua enquanto bate (espaco,
  empurrao, anti-aereo); **↓ + golpe** e agachado. Veja a lista completa no
  menu de pausa.
- **Especiais:** Especial, → + Especial, ← + Especial, ↓ + Especial.
- **Especiais EX (meio-termo):** Especial + soco forte (ou chute forte) com a
  direcao do especial que quer (neutro, →, ←, ↓), gastando **25% da barra**. Fica
  mais rapido e mais forte, com armadura contra um golpe ou um acerto a mais
  (projeteis acertam duas vezes). Abaixo de 25% sai o especial normal.
- **Cancelamentos:** um golpe que acertou pode ser cancelado em **pulo** (aperte
  cima) ou em **dash** (dois toques). Dash cancelando um golpe que errou custa 15%
  da barra. Golpes fracos encadeiam ate 4 vezes.
- **Super:** barra cheia, Especial + soco forte (ou chute forte).
- **Agarrao:** soco + chute.
- **Correr:** dois toques para frente e segure (soltou, parou). Pular saindo da
  corrida faz um salto longo.
- **Salto curto:** toque rapido em cima. Segurando, e o salto completo.
- **Rolamento / esquiva:** soco forte + chute forte. Com → rola para frente, com
  ← para tras, sem direcao e uma esquiva no lugar. Intocavel no comeco, aberto
  no fim.
- **Parry:** toque → um instante antes do golpe acertar (janela de ~7 frames). O
  golpe e desviado, voce ganha barra e o rival fica aberto. Errou o toque? Fica
  meio segundo sem poder tentar de novo.
- **Punicao:** acertar quem esta se recuperando de um golpe que errou da +25% de
  dano e mostra "Punicao!".
- **Modo Furia:** Especial + soco fraco + chute fraco, com pelo menos metade da
  barra. Gasta a barra; quanto mais barra, mais tempo dura (ate ~11 s). Dano +25%
  e movimento mais rapido, com aura laranja.
- **Combos:** acertou, aperte o proximo: soco → soco forte → especial → super.

Quem prefere o comando classico tambem pode usar as sequencias, iguais para
todos: ↓↘→ + soco, →↓↘ + soco, ↓↙← + chute, e ↓↘→↓↘→ + soco para o super.

## Lutadores

| Lutador | Estilo | Especial | → + Especial | ↓ + Especial | Super | Diferencial |
|---|---|---|---|---|---|---|
| **Raio** | striker | Esfera de Choque | Joelho Relampago | Gancho Trovao | Tempestade | projetil, pulo duplo |
| **Touro** | vale tudo | Pilao (agarrao) | Investida do Touro | Terremoto | Fim da Linha | armadura, furia |
| **Jade** | capoeira | Meia Lua de Compasso | Au Batido | Rabo de Arraia | Roda de Fogo | passa por baixo de golpes |
| **Beto** | boxe | Direto Foguete | Metralhadora | Contragolpe | Nocaute | devolve ataques |
| **Onça** | fera | Rugido | Bote | Garras ao Alto | Frenesi | recupera vida ao bater |

## Dupla

Um lutador luta e o outro espera. A **vida (em %) e a barra de super sao da
dupla**, entao trocar muda o estilo de luta sem mudar quem esta ganhando.

- **Parceiro:** o outro entra, ataca e sai (recarrega em 6 s).
- **Trocar:** troca quem luta, sem pausar (recarrega em 3 s; so quando voce esta
  livre, nao serve para escapar de um combo).
- **Ataque em dupla:** Parceiro + Especial, os dois atacam juntos por 60% da
  barra (marcada na barra).

## Mapas

Avenida Neon, Beco do Grafite, Laje no Fim de Tarde, Estacao de Metro e Quadra
da Quebrada, todos desenhados por codigo em `game/arenas.js`.

## Jogando online (dois dispositivos)

O servidor de salas ja vem junto: `npm run dev` sobe o jogo **e** o servidor
(WebSocket em `/ws`, mesma porta).

1. Rode `npm run dev`. O terminal mostra dois enderecos: `Local` e `Network`
   (ex.: `http://192.168.0.10:5173`).
2. Os dois dispositivos precisam abrir **o mesmo endereco**. Para jogar de dois
   aparelhos diferentes, use o endereco `Network` (nao o `localhost`), com os
   dois no mesmo wifi. Se o firewall do Windows perguntar, permita o acesso.
3. Um escolhe **PVP ONLINE**, o modo (1x1 ou dupla) e **CRIAR SALA**; o outro
   escolhe **ENTRAR EM UMA SALA** e digita o codigo de 4 letras.
4. Cada um escolhe seus lutadores e quem criou a sala escolhe o mapa.

Quem cria a sala roda a luta inteira (fica a esquerda) e envia o estado a cada
passo; quem entra so envia comandos e desenha o que recebe, por isso sente um
pequeno atraso (uma ida e volta de rede). Online o jogo nao pausa.

Para jogar pela internet: `npm run build && npm start` (porta 3000, ou
`PORT=...`) em um servidor publico, ou exponha a porta com um tunel.

## Estrutura do projeto

```
src/
  main.js                  ponto de entrada
  game/                    loop, camera, combate, dupla, cutscene, IA, rede, mapas
  characters/              lutador (Character.js), desenho, poses
  characters/fighters/     um arquivo por personagem (+ golpes basicos em common.js)
  controls/                teclado, toque, sequencias (motions.js)
  ui/                      menu, selecao, mapa, golpes, HUD, config, creditos
  audio/                   efeitos e musica sintetizados via Web Audio API
  styles/                  CSS por tela
  utils/                   constantes e wrapper de localStorage
```

## Arte dos lutadores (sprites)

Cada lutador pode usar imagens PNG em `public/sprites/<id>/` no lugar do desenho
feito por codigo. O formato, os nomes das animacoes e como conferir estao em
[docs/ARTE.md](docs/ARTE.md). Resumo: solte os PNGs (`idle_00.png`, `lp_01.png`...),
rode `node tools/make-manifest.mjs raio` e veja em `/tools/sprites.html?id=raio`.

## Como criar ou ajustar um lutador

`characters/fighters/common.js` define os golpes basicos que todos tem. Cada
lutador ajusta velocidade, forca e alcance (`tune`) e define aparencia (`look`: corpo, proporcoes e cores), golpes
especiais, golpe de parceiro (`assist`), ataque em dupla (`moves.duo`) e a
provocacao (`intro`). Tempos em **frames** (60 por segundo); a animacao vem das
poses `windup` → `strike`. Para adicionar um personagem, crie o arquivo e inclua
em `characters/roster.js`; um visual novo precisa de um plano de corpo em
`characters/art/bodies.js`. `tools/poses.html` (com `npm run dev`) desenha todos os
lutadores em varias poses para conferir o desenho sem jogar.
