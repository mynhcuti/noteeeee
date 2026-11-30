"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from "react";
import Lenis from "lenis";
import { usePathname } from "next/navigation";

interface LenisContextValue {
  scrollTo: (
    target: string | number | HTMLElement,
    options?: { offset?: number; immediate?: boolean }
  ) => void;
}

const LenisContext = createContext<LenisContextValue>({
  scrollTo: () => {},
});

export function useLenisScroll() {
  return useContext(LenisContext);
}

interface LenisProviderProps {
  children: React.ReactNode;
  forceReducedMotion?: boolean;
}

export function LenisProvider({
  children,
  forceReducedMotion = false,
}: LenisProviderProps) {
  const lenisRef = useRef<Lenis | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (forceReducedMotion || mediaQuery.matches) {
      lenisRef.current = null;
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      syncTouch: false,
      autoRaf: false,
      anchors: true,
      prevent: (node: HTMLElement) => {
        if (!node) return false;
        return Boolean(
          node.closest(
            '[data-lenis-prevent], [role="dialog"], [role="listbox"], [role="menu"], [data-radix-popper-content-wrapper]'
          )
        );
      },
    });

    lenisRef.current = lenis;

    const onRaf = (time: number) => {
      lenis.raf(time);
      rafIdRef.current = window.requestAnimationFrame(onRaf);
    };

    rafIdRef.current = window.requestAnimationFrame(onRaf);

    const handleMotionPreferenceChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        if (rafIdRef.current !== null) {
          window.cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
        lenis.destroy();
        lenisRef.current = null;
      }
    };

    mediaQuery.addEventListener("change", handleMotionPreferenceChange);

    return () => {
      mediaQuery.removeEventListener("change", handleMotionPreferenceChange);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [forceReducedMotion]);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis || typeof window === "undefined") return;
    if (window.location.hash) {
      const targetEl = document.querySelector(window.location.hash);
      if (targetEl instanceof HTMLElement) {
        lenis.scrollTo(targetEl, { offset: -88 });
        return;
      }
    }
    lenis.scrollTo(0, { immediate: true });
  }, [pathname]);

  const scrollTo = useCallback(
    (
      target: string | number | HTMLElement,
      options?: { offset?: number; immediate?: boolean }
    ) => {
      const lenis = lenisRef.current;
      if (lenis) {
        lenis.scrollTo(target, options);
        return;
      }
      if (typeof window !== "undefined") {
        if (typeof target === "number") {
          window.scrollTo({
            top: target,
            behavior: options?.immediate ? "auto" : "smooth",
          });
        } else if (typeof target === "string") {
          document.querySelector(target)?.scrollIntoView({
            behavior: options?.immediate ? "auto" : "smooth",
          });
        } else {
          target.scrollIntoView({
            behavior: options?.immediate ? "auto" : "smooth",
          });
        }
      }
    },
    []
  );

  return (
    <LenisContext.Provider value={{ scrollTo }}>
      {children}
    </LenisContext.Provider>
  );
}
