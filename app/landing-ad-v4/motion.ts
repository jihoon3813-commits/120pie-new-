"use client";
import { useEffect } from "react";

/* One observer for the whole landing. Final copy stays in HTML, including when
   scripting is unavailable. Scroll never drives a React render. */
const shots = [
  [".brow", "eyebrow"],
  ["h2", "headline"],
  [".triptych article", "scene"],
  [".ticket", "receipt"],
  [".ranking li", "rank"],
  [".lineup article", "pastry"],
  [".appleReview blockquote", "quote"],
  [".station,.helpPhoto,.store .footage", "photo"],
  [".helpLayout article,.howCopy,.checkSite>div>div", "support"],
  [".sales .slip", "slip"],
  [".prices>div", "price"],
  [".pathway li", "step"],
  [".lastAsk .sunBtn", "cta"],
] as const;

const targetSelector = shots.map((x) => x[0]).join(",") + ",.counter";
const ko = new Intl.NumberFormat("ko-KR");

export function useCampaignMotion() {
  useEffect(() => {
    const root = document.getElementById("top");
    if (!root || !window.IntersectionObserver || !window.MutationObserver) {
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const narrow = window.matchMedia("(max-width: 760px)");
    const observed = new WeakSet<Element>();
    const active = new Map<HTMLElement, () => void>();
    let observer: IntersectionObserver;

    function animateNumber(el: HTMLElement, delay: number) {
      const value = Number(el.dataset.value);
      const suffix = el.dataset.unit || "";
      if (!Number.isFinite(value) || value <= 0 || reduced.matches) return;
      const ms = el.closest(".ranking")
        ? 740
        : el.closest(".ticket,.slip")
          ? 650
          : 1040;
      const color = getComputedStyle(el).color;
      const start = performance.now() + delay;
      let id = 0;

      function finish() {
        cancelAnimationFrame(id);
        delete el.dataset.readout;
        el.style.removeProperty("--number-color");
        active.delete(el);
      }

      function tick(now: number) {
        if (
          !el.isConnected ||
          value !== Number(el.dataset.value) ||
          now - start >= ms ||
          reduced.matches
        ) {
          finish();
          return;
        }
        const t = Math.max(0, (now - start) / ms);
        el.dataset.readout =
          ko.format(Math.floor(value * (1 - Math.pow(1 - t, 3)))) + suffix;
        id = requestAnimationFrame(tick);
      }

      active.set(el, finish);
      el.style.setProperty("--number-color", color);
      tick(start);
    }

    function show(el: HTMLElement) {
      observer.unobserve(el);
      if (reduced.matches || !el.isConnected) return;
      const rank = el.closest(".ranking li");
      const row = rank || el;
      const n = row.parentElement
        ? Array.prototype.indexOf.call(row.parentElement.children, row)
        : 0;
      const lag = rank ? Math.min(n, 7) * 48 : 0;
      if (el.classList.contains("counter")) {
        animateNumber(el, lag + (rank ? 80 : el.closest(".stage") ? 70 : 125));
        return;
      }
      const kind = shots.find(([selector]) => el.matches(selector))?.[1];
      if (!kind) return;
      const delay =
        kind === "scene"
          ? narrow.matches
            ? 0
            : n * 125
          : kind === "pastry"
            ? (n % (narrow.matches ? 2 : 3)) * 95
            : kind === "rank"
              ? lag
              : kind === "price" || kind === "step" || kind === "support"
                ? narrow.matches
                  ? 0
                  : Math.min(n, 4) * 85
                : kind === "headline"
                  ? 65
                  : 0;
      el.style.setProperty("--beat", delay + "ms");
      el.dataset.cue = kind;
    }

    function enroll(el: HTMLElement) {
      if (observed.has(el)) return;
      observed.add(el);
      if (!reduced.matches) observer.observe(el);
    }

    function scan(node: Element) {
      if (node instanceof HTMLElement && node.matches(targetSelector)) {
        enroll(node);
      }
      node.querySelectorAll<HTMLElement>(targetSelector).forEach(enroll);
    }

    const dock = Math.round(
      document.querySelector(".pie-v4-app .dock")?.getBoundingClientRect()
        .height || 76,
    );
    observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) show(e.target as HTMLElement);
        }
      },
      {
        rootMargin:
          "0px 0px -" +
          Math.min(dock, Math.round(innerHeight * 0.26)) +
          "px 0px",
        threshold: 0,
      },
    );

    const watch = new MutationObserver((changes) => {
      for (const c of changes) {
        if (c.type === "attributes") {
          active.get(c.target as HTMLElement)?.();
          continue;
        }
        c.addedNodes.forEach((node) => {
          if (node instanceof Element) scan(node);
        });
      }
    });

    function settle() {
      active.forEach((finish) => finish());
    }
    function preference() {
      if (reduced.matches) settle();
    }
    function visible() {
      if (document.hidden) settle();
    }

    root.dataset.motion = "ready";
    scan(root);
    watch.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-value"],
    });
    reduced.addEventListener("change", preference);
    document.addEventListener("visibilitychange", visible);
    root.addEventListener("input", settle);
    root.addEventListener("pointerdown", settle);

    return () => {
      observer.disconnect();
      watch.disconnect();
      settle();
      delete root.dataset.motion;
      root.querySelectorAll<HTMLElement>("[data-cue]").forEach((el) => {
        delete el.dataset.cue;
        el.style.removeProperty("--beat");
      });
      reduced.removeEventListener("change", preference);
      document.removeEventListener("visibilitychange", visible);
      root.removeEventListener("input", settle);
      root.removeEventListener("pointerdown", settle);
    };
  }, []);
}
