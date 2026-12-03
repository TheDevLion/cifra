# Atividade: 001 cifra de violão

## Objetivo

Montar uma cifra no celular, ouvir o acorde e tocar a sequência.

## Aceite

- [x] Tocar um acorde soa e arma o desenho
- [x] A palavra recebe o acorde e a batida percorre a cifra
- [x] A cifra aberta volta depois de recarregar
- [x] A página não estoura na horizontal em 390 e 375

## Escopo e decisões

App React único, sem conta. Som por Karplus-Strong num buffer, porque DelayNode desafina. Cada acorde dura os tempos do bpm. Biblioteca com os acordes comuns, sem capo nem transposição.

## Plano e estado

- [x] Implementar folha, som e persistência
- [x] Validar no Chrome em 390, 375 e 1280
- [x] Publicar no GitHub Pages

## Evidências

| Verificação | Resultado real |
| --- | --- |
| npm test | 6 testes passaram |
| npx tsc --noEmit | sem erros |
| Chrome 390 | overflow 0, C entra e sai da palavra, tocar destaca a palavra, RMS do C em 0,068 |
| Chrome 375 | overflow 0, botão tocar com 343px e o texto visível |
| Chrome 1280 | C em "hoje" e Am em "embora", braço na coluna esquerda |
| Recarregar | título "ensaio" e 2 cifras continuam |

## Commits

feat: ✨ add a guitar chord sheet you can hear

## Retomada

Publicar e conferir o workflow do Pages.
