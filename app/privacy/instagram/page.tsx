import type { Metadata } from "next";
import { DEFAULT_PRIVACY } from "@/app/constants/policies";

export const metadata: Metadata = {
  title: "120겹파이 샵인샵 상담 | 개인정보처리방침",
  description: "㈜고우웰라이프의 120겹파이 샵인샵 상담 개인정보 수집·이용 안내",
  alternates: { canonical: "https://120piecoffee.com/privacy/instagram" },
};

const items = [
  ["수집 주체", "㈜고우웰라이프"],
  ["수집 항목", "성함, 휴대폰 번호, 매장 지역"],
  ["이용 목적", "샵인샵 도입 상담 및 안내"],
  ["보유 기간", "상담 목적 달성 시 파기"],
] as const;

export default function InstagramConsultationPrivacy() {
  return (
    <main lang="ko" className="min-h-screen bg-white text-neutral-900">
      <article className="mx-auto max-w-3xl px-6 py-12 leading-relaxed sm:py-16">
        <div className="border-l-4 border-yellow-400 pl-3 font-bold text-sm">
          120PIE &amp; COFFEE
        </div>
        <h1 className="mt-6 mb-8 text-3xl font-bold tracking-tight">개인정보처리방침</h1>
        <section aria-labelledby="consultation" className="rounded-2xl bg-amber-50 p-5 sm:p-7">
          <h2 id="consultation" className="text-xl font-bold">인스타그램 샵인샵 상담</h2>
          <h3 className="mt-2 font-semibold">개인정보 수집·이용 안내</h3>
          <dl className="my-4 divide-y divide-amber-200">
            {items.map(([label, value]) => (
              <div key={label} className="flex gap-3 py-3">
                <dt className="shrink-0 w-20 font-semibold">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-neutral-700">
            동의를 거부할 수 있으며, 거부하시면 온라인 상담 신청이 어렵습니다.
          </p>
        </section>
        <section aria-labelledby="company" className="mt-10">
          <h2 id="company" className="mb-4 font-bold text-xl">홈페이지 개인정보처리방침</h2>
          <div className="whitespace-pre-line text-base leading-7">{DEFAULT_PRIVACY}</div>
        </section>
        <footer className="mt-10 border-t pt-5 text-sm">
          ㈜고우웰라이프 · 문의 <a className="underline" href="tel:15663594">1566-3594</a>
        </footer>
      </article>
    </main>
  );
}
