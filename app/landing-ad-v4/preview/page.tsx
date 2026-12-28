"use client";

import { useEffect, useState } from "react";
import PieV4LandingClient from "../PieV4LandingClient";
import { validate, groups, type Edits } from "@/lib/landing-v4-ad/campaign";
import type { Materials } from "@/lib/landing-v4-ad/info";

export default function PieV4PreviewPage() {
  const [view, setView] = useState<{
    edits: Edits;
    area: string;
    media?: Materials;
  } | null>(null);

  useEffect(() => {
    if (window.parent === window) return;
    function receive(e: MessageEvent) {
      if (
        e.origin !== window.location.origin ||
        e.source !== window.parent ||
        e.data?.action !== "pie-preview"
      ) {
        return;
      }
      const result = validate(e.data.edits);
      if ("error" in result || !Object.prototype.hasOwnProperty.call(groups, e.data.area)) {
        return;
      }
      setView({
        edits: result.edits,
        area: e.data.area,
        media: e.data.media && typeof e.data.media === "object" ? e.data.media : undefined,
      });
    }
    window.addEventListener("message", receive);
    window.parent.postMessage({ action: "pie-ready" }, window.location.origin);
    return () => window.removeEventListener("message", receive);
  }, []);

  useEffect(() => {
    if (!view) return;
    const anchor = groups[view.area]?.[1];
    if (!anchor || anchor === "top") return;
    const timer = window.setTimeout(
      () =>
        document
          .getElementById(anchor)
          ?.scrollIntoView({ behavior: "instant" as ScrollBehavior }),
      240,
    );
    return () => window.clearTimeout(timer);
  }, [view]);

  if (!view) {
    return (
      <div style={{ padding: 24, background: "white", fontFamily: "sans-serif", color: "#111" }}>
        관리자의 미리보기에서 열어 주세요.
      </div>
    );
  }

  return (
    <PieV4LandingClient
      initial={view.edits}
      media={view.media}
      preview
      banner={view.area === "hero2" ? 1 : view.area === "hero3" ? 2 : 0}
    />
  );
}
