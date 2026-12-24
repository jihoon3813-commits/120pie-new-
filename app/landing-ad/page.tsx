import type { Metadata } from "next";
import AdLandingClient from "../ad/AdLandingClient";

export const metadata: Metadata = {
  title: "우리 동네 디저트, 내가 먼저 | 120PIE",
  description: "120PIE 샵인샵 창업 상담 랜딩페이지",
  robots: {
    index: false,
    follow: false,
  },
};

export default function LandingAdPage() {
  return (
    <AdLandingClient
      landingConfig={{
        slug: "landing-ad",
        title: "기본 광고 랜딩 (우리 동네 디저트, 내가 먼저)",
        channel: "direct",
      }}
    />
  );
}
