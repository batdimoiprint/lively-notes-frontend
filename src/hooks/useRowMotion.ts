import { useLayoutEffect, useRef } from "react";

export function useRowMotion(items: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  const prev = useRef(
    new Map<string, { node: HTMLElement; top: number; version: string | undefined }>()
  );
  useLayoutEffect(() => {
    const list = ref.current;
    if (!list || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || !list.animate)
      return;
    const before = prev.current;
    const next: typeof before = new Map();
    const rows = list.querySelectorAll<HTMLElement>(":scope > [data-row]");
    const short = rows.length < 80;
    for (const node of rows) {
      const id = node.dataset.row!;
      next.set(id, { node, top: short ? node.offsetTop : 0, version: node.dataset.version });
    }
    for (const [id, { node, top, version }] of next) {
      const old = before.get(id);
      if (!old) continue;
      if (old.version !== version) {
        node.setAttribute("data-changed", "");
        node.addEventListener("animationend", () => node.removeAttribute("data-changed"), {
          once: true,
        });
      }
      const dy = old.top - top;
      if (short && dy && Math.abs(dy) < list.clientHeight)
        node.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], {
          duration: 170,
          easing: "ease-out",
        });
    }
    if (short && before.size - next.size === 1) {
      for (const [id, { node, top }] of before) {
        if (next.has(id) || node.isConnected) continue;
        const ghost = node.cloneNode(true) as HTMLElement;
        ghost.inert = true;
        ghost.removeAttribute("data-row");
        ghost.style.cssText = `position:absolute;top:${top}px;width:100%;pointer-events:none`;
        list.append(ghost);
        ghost.animate(
          [{ opacity: 0.9 }, { opacity: 0, transform: "translateX(-6px)" }],
          120
        ).onfinish = () => ghost.remove();
      }
    }
    prev.current = next;
  }, [items]);
  return ref;
}
