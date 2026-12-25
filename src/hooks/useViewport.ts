import { useLayoutEffect, useState } from "react";
import { EDITABLE } from "@/lib/interface";

/** Follows the visible height, and tells whether the on-screen keyboard is open. */
export function useViewport() {
  const [keyboard, setKeyboard] = useState(false);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let width = 0;
    let full = 0;
    const resize = () => {
      if (width !== window.innerWidth) {
        width = window.innerWidth;
        full = 0;
      }
      // Android also shrinks the page, so compare with the tallest it has been.
      full = Math.max(full, window.innerHeight);
      const typing = document.activeElement?.matches(EDITABLE);
      const open = !!typing && full - viewport.height > 110 && viewport.scale === 1;
      setKeyboard(open);
      document.documentElement.style.setProperty(
        "--visible-height",
        open ? `${viewport.height}px` : "100dvh"
      );
      if (open && viewport.offsetTop) window.scrollTo(0, 0);
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
      document.documentElement.style.removeProperty("--visible-height");
    };
  }, []);
  return keyboard;
}
