"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

// Destaque único que desliza até o item ativo (barra lateral, alternadores), em vez de um fundo por botão.
// O container (box) precisa ser posicionado e conter o item com data-active="true"; pill é o destaque absoluto.
// Lista rolável dentro do container: marcar com data-pill-scroll para o destaque acompanhar a rolagem.
// deps: tudo que troca o item ativo ou muda os itens de lugar.
export default function useSlidingIndicator(deps) {
  const box = useRef(null);
  const pill = useRef(null);

  const place = (animate) => {
    const el = pill.current;
    if (!box.current || !el) return;
    // no celular alguns itens ficam escondidos (display: none): usa o que está na tela
    const item = [...box.current.querySelectorAll('[data-active="true"]')].find((n) => n.offsetWidth);
    if (!item) {
      el.style.opacity = "0";
      return;
    }
    // offset* e não getBoundingClientRect: o botão ainda está voltando do toque (escala)
    let top = item.offsetTop;
    let bottom = top + item.offsetHeight;
    const scroller = item.closest("[data-pill-scroll]");
    if (scroller) {
      top = Math.max(top - scroller.scrollTop, scroller.offsetTop);
      bottom = Math.min(bottom - scroller.scrollTop, scroller.offsetTop + scroller.offsetHeight);
    }
    // estava escondido: aparece no lugar, sem voar do último ponto
    el.style.transition = animate && el.style.opacity === "1" ? "" : "none";
    el.style.opacity = bottom > top ? "1" : "0";
    el.style.width = `${item.offsetWidth}px`;
    el.style.height = `${Math.max(0, bottom - top)}px`;
    el.style.transform = `translate(${item.offsetLeft}px, ${top}px)`;
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => place(true), deps);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const follow = () => place(false);
    let first = true; // o observer avisa uma vez ao começar: não pode cortar uma animação em curso
    const observer = new ResizeObserver(() => (first ? (first = false) : follow()));
    observer.observe(el);
    el.addEventListener("scroll", follow, true);
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", follow, true);
    };
  }, []);

  return { box, pill };
}
