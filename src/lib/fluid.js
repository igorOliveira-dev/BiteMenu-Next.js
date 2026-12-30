// Movimento do Bite Menu, sem biblioteca: `ref={fluid}` num elemento que entra e sai da tela.
// As animações ficam em globals.css ("Fluidez"); aqui só o que o CSS não consegue fazer:
//  - saída: o React remove o elemento na hora, então uma cópia inerte termina a animação no lugar dele
//  - origem: o modal (.fluid-panel) cresce do ponto tocado e volta para ele
//  - altura: quando o conteúdo do modal (.fluid-body) muda de tamanho, o painel acompanha em vez de pular
// A referência é a própria função (estável): não passar ref={(n) => fluid(n)} inline, que recria a cada render.
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const press = { x: 0, y: 0, at: -Infinity };

if (typeof window !== "undefined") {
  window.addEventListener(
    "pointerdown",
    (e) => Object.assign(press, { x: e.clientX, y: e.clientY, at: performance.now() }),
    { capture: true, passive: true },
  );
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function smoothHeight(panel, body) {
  let shown = null; // altura que o usuário está vendo
  let anim = null;
  const observer = new ResizeObserver(() => {
    if (anim) shown = panel.offsetHeight; // interrompida no meio: continua de onde está
    anim?.cancel();
    anim = null;
    const from = shown;
    shown = panel.offsetHeight;
    if (from === null || Math.abs(from - shown) < 2 || reducedMotion()) return;
    anim = panel.animate(
      [
        { height: `${from}px`, overflowY: "hidden" },
        { height: `${shown}px`, overflowY: "hidden" },
      ],
      { duration: 320, easing: EASE },
    );
    anim.onfinish = () => (anim = null);
  });
  observer.observe(body);
  return () => observer.disconnect();
}

function playExit(node) {
  if (reducedMotion() || document.body.hasAttribute("data-dragging")) return;

  // roda antes de o React remover o elemento: ainda dá para ler posição, altura e rolagem
  const parent = node.parentNode;
  const next = node.nextSibling;
  const ghost = node.cloneNode(true);
  const copies = [...ghost.querySelectorAll("*")];
  const scrolled = [];
  node.querySelectorAll("*").forEach((el, i) => {
    if (el.scrollTop || el.scrollLeft) scrolled.push([copies[i], el.scrollTop, el.scrollLeft]);
  });
  const overlay = !node.classList.contains("fluid-expand");
  if (!overlay) ghost.style.height = `${node.offsetHeight}px`;

  ghost.setAttribute("data-closing", "");
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  // mídia recarregaria, e um radio com o mesmo nome desmarcaria o original
  ghost.querySelectorAll("iframe, video, audio").forEach((el) => el.remove());
  ghost.querySelectorAll("[name]").forEach((el) => el.removeAttribute("name"));

  queueMicrotask(() => {
    if (node.isConnected) return; // não saiu de verdade (Strict Mode)
    if (parent?.isConnected) parent.insertBefore(ghost, next?.parentNode === parent ? next : null);
    else if (overlay) document.body.append(ghost);
    else return;
    scrolled.forEach(([el, top, left]) => el.scrollTo({ top, left, behavior: "instant" }));
    const remove = () => ghost.remove();
    ghost.addEventListener("animationend", (e) => e.target === ghost && remove());
    setTimeout(remove, 500);
  });
}

export function fluid(node) {
  if (!node) return;
  const panel = node.querySelector(":scope > .fluid-panel");
  const body = panel?.querySelector(":scope > .fluid-body");

  if (panel && performance.now() - press.at < 800) {
    // offset* ignora a escala da animação de entrada, que já começou
    panel.style.setProperty("--fluid-x", `${press.x - panel.offsetLeft}px`);
    panel.style.setProperty("--fluid-y", `${press.y - panel.offsetTop}px`);
  }
  const stop = body && smoothHeight(panel, body);

  return () => {
    stop?.();
    playExit(node);
  };
}
