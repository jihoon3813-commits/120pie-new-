export const POPUP_TARGETS = ["portal", "brand", "franchise"] as const;

export type PopupTarget = (typeof POPUP_TARGETS)[number];
export type PopupPageKey = PopupTarget | "landing";

export const POPUP_TARGET_META: Record<
  PopupTarget,
  { label: string; shortLabel: string; path: string; badgeClass: string; activeBtnClass: string }
> = {
  portal: {
    label: "점주 포털 (/portal)",
    shortLabel: "점주 포털",
    path: "/portal",
    badgeClass: "bg-amber-50 text-amber-700 border border-amber-200/70",
    activeBtnClass: "bg-amber-50 border-amber-400 text-amber-900 ring-1 ring-amber-400/40",
  },
  brand: {
    label: "브랜드 홈페이지 (/brand)",
    shortLabel: "브랜드",
    path: "/brand",
    badgeClass: "bg-rose-50 text-rose-700 border border-rose-200/70",
    activeBtnClass: "bg-rose-50 border-rose-400 text-rose-900 ring-1 ring-rose-400/40",
  },
  franchise: {
    label: "창업 홈페이지 (/franchise)",
    shortLabel: "창업",
    path: "/franchise",
    badgeClass: "bg-blue-50 text-blue-700 border border-blue-200/70",
    activeBtnClass: "bg-blue-50 border-blue-400 text-blue-900 ring-1 ring-blue-400/40",
  },
};

/**
 * 한국 시간(KST, UTC+9) 기준 YYYY-MM-DD 문자열을 반환합니다.
 */
export function getKstToday(): string {
  const offset = 9 * 60 * 60 * 1000;
  return new Date(Date.now() + offset).toISOString().split("T")[0];
}

/**
 * DB의 targetPage 문자열("all" | "portal" | "brand" | "franchise" | "landing" | "brand,franchise" 등)을
 * 체크박스 UI용 PopupTarget 배열로 파싱합니다.
 */
export function parsePopupTargets(targetPage?: string): PopupTarget[] {
  const raw = (targetPage || "all").trim();
  if (!raw || raw === "all") {
    return [...POPUP_TARGETS];
  }

  const parts = raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  const selected = new Set<PopupTarget>();
  for (const part of parts) {
    if (part === "all") {
      return [...POPUP_TARGETS];
    }
    if (part === "portal" || part === "brand" || part === "franchise") {
      selected.add(part);
    } else if (part === "landing") {
      // 기존 "landing" 값은 창업 랜딩 페이지로 매핑
      selected.add("franchise");
    }
  }

  return POPUP_TARGETS.filter((t) => selected.has(t));
}

/**
 * 선택된 대상 배열을 DB 저장용 문자열로 직렬화합니다.
 * 3곳 모두 선택 시 기존 호환성을 위해 "all"로 저장합니다.
 */
export function serializePopupTargets(targets: PopupTarget[]): string {
  const unique = POPUP_TARGETS.filter((t) => targets.includes(t));
  if (unique.length === 0) return "";
  if (unique.length === POPUP_TARGETS.length) return "all";
  return unique.join(",");
}

/**
 * 해당 팝업이 요청 페이지(portal | brand | franchise | landing)에 노출 대상인지 판단합니다.
 */
export function matchesPopupTarget(
  popupTargetPage: string | undefined,
  page: PopupPageKey
): boolean {
  const raw = (popupTargetPage || "all").trim();
  if (!raw || raw === "all") return true;

  const parts = raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.includes("all")) return true;
  if (parts.includes(page)) return true;

  // 기존 "landing" 값은 /franchise 및 /v3(landing)에서 호환 유지
  if (page === "franchise" && parts.includes("landing")) return true;
  if (page === "landing" && (parts.includes("landing") || parts.includes("franchise"))) return true;

  return false;
}

/**
 * 활성화 여부, 타겟 페이지, KST 게시 기간을 기준으로 현재 노출 가능한 팝업인지 판단합니다.
 */
export function isPopupCurrentlyActive(
  popup: {
    isActive?: boolean;
    targetPage?: string;
    startDate?: string;
    endDate?: string;
  },
  page: PopupPageKey,
  today: string = getKstToday()
): boolean {
  if (!popup?.isActive) return false;
  if (!matchesPopupTarget(popup.targetPage, page)) return false;
  if (popup.startDate && popup.startDate > today) return false;
  if (popup.endDate && popup.endDate < today) return false;
  return true;
}
