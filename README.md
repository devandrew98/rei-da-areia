# Rei da Areia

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
- **Final**: pódio animado e foto dos campeões com coroa na cabeça, troféu e três molduras, em tamanho de Story e de Feed.
- **Sem internet**: depois de abrir uma vez, funciona sem sinal. Fechou sem querer? Volta de onde parou.

A foto é editada dentro do próprio aparelho e não é enviada para lugar nenhum.

## Rodar no computador

```
npm install
npm run dev
```

| Comando | Para que serve |
| --- | --- |
| `npm run dev` | abre o app para mexer no código |
| `npm test` | testa as regras do jogo |
| `npm run build` | gera a versão final na pasta `dist` |
| `npm run preview` | abre a versão final no computador |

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
| `src/foto` | molduras, detector de rostos e montagem da foto |
| `src/estilo` | aparência |

Para trocar o nome do app: `src/marca.ts`, `index.html` e `public/manifest.webmanifest`.

## Créditos

Detecção de rostos: [@vladmandic/face-api](https://github.com/vladmandic/face-api) (MIT). Letras: Unbounded e Figtree (SIL Open Font License).
