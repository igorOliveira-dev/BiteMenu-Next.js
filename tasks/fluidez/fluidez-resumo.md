# Fluidez: movimento e curvas do painel e do cardápio

Sem biblioteca. CSS na seção "Fluidez" de `src/app/globals.css`, mais `src/lib/fluid.js` (modais, menus e listas) e
`src/hooks/useSlidingIndicator.js` (destaque que desliza).

## Como usar

| Quero | Uso |
|---|---|
| Modal novo | `GenericModal`: já vem com tudo |
| Janela própria | `ref={fluid}` e `fluid-overlay` no fundo, `fluid-panel` no filho direto, `fluid-body` em volta do conteúdo (altura animada) |
| Menu que abre de um botão | `ref={fluid}` + `fluid-pop`; se ele mede a própria posição, só pôr a classe depois de posicionado |
| Conteúdo que empurra o resto | `ref={fluid}` + `fluid-expand` |
| Troca de tela ou etapa | `key={etapa}` + `fluid-step`; com filho `fixed` dentro, usar `fluid-fade` |
| Número que muda | `key={valor}` + `fluid-tick` |
| Cartão clicável que não é `<button>` | `fluid-press` |

- Curva única: `--ease-fluid`, também aplicada ao `transition` e ao `ease-in-out` do Tailwind.
- `ref={fluid}` precisa ser a própria função. Inline (`ref={(n) => fluid(n)}`) recria a cada render.
- Botão que mede a si mesmo ao abrir uma lista leva `aria-haspopup`, para não encolher no toque.
- Na saída, uma cópia inerte do elemento termina a animação e some. Durante o arraste de itens isso fica desligado.
- Com "reduzir movimento" ativado no aparelho, nada disso anima.

## Curvas G2

`corner-shape: superellipse(...)`, com raios 1,4x maiores para o canto parecer do mesmo tamanho. Só navegadores
baseados no Chromium 139 ou mais novo mostram; Safari e Firefox seguem com o arredondado comum. Círculos não mudam.
