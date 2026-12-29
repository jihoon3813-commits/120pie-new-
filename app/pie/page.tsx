import type { Metadata } from "next";
import PieV4LandingClient from "../landing-ad-v4/PieV4LandingClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "120겹파이 샵인샵 | 기존 카페 디저트 매출 솔루션",
  description:
    "기존 카페에 바로 더하는 120겹파이 샵인샵. 월 매출 계산기, 매장 사례, 도입 비용 안내 및 무료 상담.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PieLandingPage() {
  return (
    <PieV4LandingClient
      landingConfig={{
        slug: "pie",
        title: "120겹파이 샵인샵 광고 랜딩",
        channel: "direct",
      }}
    />
  );
}
