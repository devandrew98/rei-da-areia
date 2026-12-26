# Rei da Arena

Sorteio, placar e campeões do futevôlei. Feito para usar no celular, na beira da quadra.

**Abrir o app: https://devandrew98.github.io/rei-da-areia/**

Para ficar como aplicativo no celular: no Android, menu do Chrome e "Adicionar à tela inicial"; no iPhone, botão de compartilhar do Safari e "Adicionar à Tela de Início".

## O que ele faz

- **Sorteia as duplas** com animação e locutor, um nome de cada vez. Também dá para montar na mão.
- **Dois jeitos de contar**
  - *Rodízio*: a vitória vale para cada pessoa. Quem perde sai e tira par ou ímpar para jogar com quem está sozinho de fora.
  - *Duplas fixas*: a vitória vale para a dupla, que fica junta até o fim.
- **Placar de toque**: metade da tela para cada dupla. Quem ganha fica, quem perde sai, e o próximo jogo já vem montado.
- **Vai a 3**: empatou faltando um ponto (9 a 9), zera e quem fizer 3 primeiro ganha. Dá para desligar.
- **Pontos à escolha**: 7, 10, 12, 15, 20 ou qualquer outro. O padrão é 10.
- **Turma**: chegou gente, alguém foi embora, trocar de lugar, sortear de novo, tudo no meio da noite e sem perder as vitórias.
- **Voz do locutor**: qualquer um grava a própria voz pelo app, uma frase atrás da outra e mais os nomes da turma, e passa a narrar o sorteio, o placar e o final. Dá para mandar a gravação para outro celular.
- **Final**: pódio animado e foto dos campeões com troféu e três molduras, em tamanho de Story e de Feed. A foto é opcional: dá para desligar antes de começar.
- **Prêmios na foto**: coroa para o 1º lugar, medalha de prata para o 2º, de bronze para o 3º e lanterna para o último. O app acha os rostos; dá para inverter a ordem ou arrastar cada prêmio até a pessoa. O título é livre.
- **Só a foto**: na tela inicial, "Foto dos campeões" abre direto a câmera ou a galeria, sem ter marcado nenhum jogo.
- **Sem internet**: depois de abrir uma vez, funciona sem sinal. Fechou sem querer? Volta de onde parou.

A foto e a gravação da voz ficam dentro do próprio aparelho. Só saem dele se a pessoa mandar.

## Rodar no computador

```
npm install
npm run dev
```

| Comando | Para que serve |
| --- | --- |
| `npm run dev` | abre o app para mexer no código |
| `npm test` | testa as regras do jogo, a foto, o detector de rostos e a voz gravada |
| `npm run build` | gera a versão final na pasta `dist` |
| `npm run preview` | abre a versão final no computador |
| `npm run detector` | recompila as contas do detector (só precisa se mexer em `detector/contas.ts`) |

## Publicar mudança

Todo envio para a `main` é testado, compilado e publicado sozinho no GitHub Pages (`.github/workflows/publicar.yml`). Se algum teste falhar, o site continua como estava. No celular, a versão nova entra na próxima vez que o app for aberto com internet.

## Onde fica cada coisa

| Pasta | Conteúdo |
| --- | --- |
| `src/regras` | as regras do futevôlei, sem nada de tela (é o que os testes cobrem) |
| `src/estado` | o que fica guardado no aparelho e o desfazer |
| `src/telas` | uma tela por arquivo |
| `src/paineis` | painéis que sobem de baixo: ranking, turma e finalizar |
| `src/desenhos` | jogadores, praia, coroa, troféu e pódio, tudo em SVG |
| `src/efeitos` | sons, locutor, confete, máquina do sorteio e compartilhar |
| `src/foto` | molduras, prêmios, detector de rostos e montagem da foto |
| `src/voz` | microfone, limpeza da gravação, onde ela fica guardada e como toca |
| `detector` | as contas pesadas do detector, em AssemblyScript; o resultado compilado fica em `src/foto/contas.gerado.ts` |
| `public/modelos` | a rede treinada que reconhece rostos (270 KB) |
| `src/estilo` | aparência |

Para trocar o nome do app: `src/marca.ts`, `index.html` e `public/manifest.webmanifest`.

## Como a foto fica rápida

O detector de rostos tem 13 KB e roda separado da tela (num worker), então os botões e os dedos nunca travam. A prévia usa uma cópia menor da foto e guarda pronto tudo o que não mudou; a imagem em tamanho cheio só é montada para salvar ou postar.

## Som no iPhone

O iPhone tem regras próprias, todas resolvidas em `src/efeitos/audio.ts`:

- só libera o som de um site depois de um toque, e pode calar de novo (ligação, tela bloqueada). O app acorda o som a cada toque;
- cala os sons comuns de um site quando está no silencioso. No sorteio e no final o app pede para tocar mesmo assim;
- enquanto a voz do próprio aparelho fala, abafa todo o resto. Por isso, no iPhone, o locutor é só a voz gravada, a não ser que a pessoa escolha a outra.

As frases do locutor ficam em `src/regras/falas.ts`. Cada uma tem o texto inteiro, para a voz do aparelho, e os pedaços, para a voz gravada, que junta frase pronta com nome.

## Créditos

A rede que acha os rostos veio do projeto [face-api](https://github.com/vladmandic/face-api) (MIT, licença em `public/modelos/LICENCA.txt`). Letras: Unbounded e Figtree (SIL Open Font License).
