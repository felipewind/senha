# Senha

Descubra a senha de quatro cores antes que a bomba exploda. Jogo de dedução para navegador, com visual de jogo de MS-DOS do início dos anos 90.

**Jogar:** https://felipewind.github.io/senha/

## Como jogar

A senha pode ter 4 cores diferentes, entre 6, ou as 6 cores, em que falta descobrir só a ordem. Jogue sozinho, contra o computador, ou em duelo: uma pessoa arma a bomba, passa o celular e depois os papéis se invertem. Quem usa menos tentativas marca 1 ponto.

A bomba explode quando acabam as tentativas ou o tempo.

| Nível | Tentativas (4 cores) | Tentativas (6 cores) | Tempo |
| --- | --- | --- | --- |
| Só vim olhar | 10 | 12 | Sem limite |
| Sei o que faço | 8 | 10 | 5 minutos |
| Me dê o alicate | 6 | 8 | 3 minutos |

A primeira partida sozinho é guiada: começa direto no nível mais fácil, com avisos curtos até a primeira resposta. Em toda partida nova, o relógio só anda depois da primeira cor.

Depois de cada palpite, a bomba mostra dois números, sem dizer de quais cores está falando:

- **Verde:** quantas cores estão no lugar certo.
- **Âmbar:** quantas cores estão na senha, mas no lugar errado (só na senha de 4 cores).

Tocar na tela pula a revelação da resposta e a explosão.

No teclado: `1` a `6` colocam as cores, `Backspace` apaga, `Enter` corta o fio e `Esc` pausa.

## Instalar

- **Android:** no menu do jogo, toque em "Instalar no aparelho". O botão aparece depois da primeira partida.
- **iPhone e iPad:** no Safari, toque em Compartilhar e em "Adicionar à Tela de Início".

Depois da primeira abertura, o jogo funciona sem internet. Quando há versão nova, o menu mostra "Versão nova: atualizar".

## Fluxo do jogo

O arquivo [docs/fluxo-do-jogo-senha-v1.6.pdf](docs/fluxo-do-jogo-senha-v1.6.pdf) mostra todas as telas da versão 1.6, numeradas e comentadas, para quem for avaliar o jogo.

## Desenvolvimento

```sh
npm install
npm run dev     # servidor local
npm test        # regras
npm run e2e     # partidas completas no navegador (npx playwright install chromium)
npm run build   # gera dist/
```

Cada envio para a `main` roda os testes e publica no GitHub Pages. A versão exibida no jogo vem do `package.json`, junto com o commit publicado.
