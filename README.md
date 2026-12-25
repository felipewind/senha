# Senha

Descubra a senha de quatro cores antes que a bomba exploda. Jogo de dedução para navegador, com visual de jogo de MS-DOS do início dos anos 90.

**Jogar:** https://felipewind.github.io/senha/

## Como jogar

A senha tem 4 cores diferentes, entre 6. A bomba explode quando acabam as tentativas ou o tempo.

| Nível | Tentativas | Tempo |
| --- | --- | --- |
| Só vim olhar | 10 | Sem limite |
| Sei o que faço | 8 | 5 minutos |
| Me dê o alicate | 6 | 3 minutos |

Depois de cada palpite as luzes respondem:

- **LED verde cheio:** cor certa no lugar certo.
- **Anel âmbar:** cor certa no lugar errado.
- **Apagado:** cor que não está na senha.

No teclado: `1` a `6` colocam as cores, `Backspace` apaga, `Enter` corta o fio e `Esc` pausa.

## Desenvolvimento

```sh
npm install
npm run dev     # servidor local
npm test        # regras
npm run e2e     # partidas completas no navegador (npx playwright install chromium)
npm run build   # gera dist/
```

Cada envio para a `main` roda os testes e publica no GitHub Pages. A versão exibida no jogo vem do `package.json`, junto com o commit publicado.
