import type { Metadata } from "next";
import PieV4LandingClient from "../landing-ad-v4/PieV4LandingClient";

export const dynamic = "force-dynamic";

const OG_TITLE = "커피 한 잔에 파이 하나 더! | 120겹파이 샵인샵";
const OG_DESCRIPTION =
  "기존 카페에 바로 더하는 120겹파이 샵인샵. 하루 20개 기준 월 270만 원 추가 매출 예시, 18종 라인업, 1km 상권보장 및 매장별 맞춤 계산기 확인!";
const OG_IMAGE = "https://120piecoffee.com/landing-v4-ad/og-pie.png";

export const metadata: Metadata = {
  title: OG_TITLE,
  description: OG_DESCRIPTION,
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "120PIE & COFFEE",
    url: "https://120piecoffee.com/pie",
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "120겹파이 샵인샵 — 커피 한 잔에 파이 하나 더! 월 270만 원 매출 예시",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    images: [OG_IMAGE],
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
