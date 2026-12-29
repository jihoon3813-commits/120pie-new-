import type { Metadata } from "next";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import ClonedLandingClient from "./ClonedLandingClient";

const PIE_OG_TITLE = "커피 한 잔에 파이 하나 더! | 120겹파이 샵인샵";
const PIE_OG_DESCRIPTION =
  "기존 카페에 바로 더하는 120겹파이 샵인샵. 하루 20개 기준 월 270만 원 추가 매출 예시, 18종 라인업, 1km 상권보장 및 매장별 맞춤 계산기 확인!";
const PIE_OG_IMAGE = "https://120piecoffee.com/landing-v4-ad/og-pie.png";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const slug = params.slug.trim().toLowerCase();
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

  let isPieTemplate = false;
  let customTitle: string | undefined;
  let customDescription: string | undefined;

  if (convexUrl) {
    try {
      const client = new ConvexHttpClient(convexUrl);
      const doc = await client.query(api.landingPages.getBySlug, { slug });
      if (doc) {
        isPieTemplate = doc.templateKey === "landing-ad-v4";
        customTitle = doc.customTitle;
        customDescription = doc.customDescription;
      }
    } catch {
      // Fallback to default metadata
    }
  }

  if (isPieTemplate) {
    const title = customTitle || PIE_OG_TITLE;
    const description = customDescription || PIE_OG_DESCRIPTION;
    return {
      title,
      description,
      robots: { index: false, follow: false },
      openGraph: {
        type: "website",
        locale: "ko_KR",
        siteName: "120PIE & COFFEE",
        url: `https://120piecoffee.com/l/${slug}`,
        title,
        description,
        images: [
          {
            url: PIE_OG_IMAGE,
            width: 1200,
            height: 630,
            alt: "120겹파이 샵인샵 — 커피 한 잔에 파이 하나 더! 월 270만 원 매출 예시",
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [PIE_OG_IMAGE],
      },
    };
  }

  return {
    title: customTitle || "우리 동네 디저트, 내가 먼저 | 120PIE",
    description: customDescription || "120PIE 샵인샵 창업 상담 랜딩페이지",
    robots: { index: false, follow: false },
  };
}

export default function ClonedLandingPage({
  params,
}: {
  params: { slug: string };
}) {
  return <ClonedLandingClient slug={params.slug} />;
}
