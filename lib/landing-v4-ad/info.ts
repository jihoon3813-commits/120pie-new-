export const slots = [
  "hero",
  "hero2",
  "hero3",
  "store",
  "store2",
  "store3",
  "meal0",
  "meal1",
  "meal2",
  "machine",
  "bake",
  "wrap",
  "box",
  "takeout",
  "reviewPhoto",
  "closingPhoto",
  "apple",
  "blue",
  "cream",
  "custard",
  "mango",
  "sweet",
  "pepper",
  "buldak",
  "beef",
  "potato",
  "hamburg",
  "rose",
  "corn",
  "honey",
  "bean",
  "kaya",
  "pizza",
  "bacon",
] as const;

export type Slot = (typeof slots)[number];

export type Content = {
  file: string | null;
  mimeType?: string;
  store?: string;
  address?: string;
  quote?: string;
  period1?: string;
  period2?: string;
  before?: number;
  after?: number;
};

export type Materials = Partial<Record<Slot, Content>>;

export const V4_ASSET_BASE = "/landing-v4-ad";
export const V4_IMAGE_BASE = `${V4_ASSET_BASE}/images`;

export const isMovie = (src?: string | null, mimeType?: string) => {
  if (mimeType && mimeType.startsWith("video/")) return true;
  if (!src) return false;
  return /\.(mp4|webm)(\?|#|$)/i.test(src);
};

export const money = (n: number) => n.toLocaleString("ko-KR") + "원";

export const consent =
  "120겹파이 샵인샵 상담 · 이름, 휴대폰 번호, 매장 지역 · 상담 종료 시 파기";

export const menu = [
  { id: "apple", name: "애플파이", note: "아삭한 사과와 부드러운 치즈" },
  { id: "blue", name: "블루베리파이", note: "새콤달콤한 블루베리" },
  { id: "cream", name: "크림치즈파이", note: "부드럽고 진한 크림치즈" },
  { id: "custard", name: "커스터드파이", note: "입안 가득 달콤한 커스터드" },
  { id: "mango", name: "망고파이", note: "향긋한 열대 과일의 단맛" },
  { id: "sweet", name: "고구마파이", note: "포근하고 달콤한 고구마" },
  { id: "pepper", name: "페페로니 피자파이", note: "짭짤한 페페로니와 치즈" },
  { id: "buldak", name: "불닭치즈파이", note: "매콤한 불닭에 녹아든 치즈" },
  { id: "beef", name: "불고기파이", note: "달큰한 양념의 불고기" },
  { id: "potato", name: "감자베이컨 피자파이", note: "포슬한 감자와 베이컨" },
  { id: "hamburg", name: "함박치즈파이", note: "두툼한 함박과 고소한 치즈" },
  { id: "rose", name: "로제미트파이", note: "부드러운 로제 소스와 고기" },
  { id: "corn", name: "콘치즈파이", note: "톡톡 터지는 옥수수와 치즈" },
  { id: "honey", name: "꿀호떡파이", note: "고소한 견과와 달콤한 속" },
  { id: "bean", name: "팥치즈파이", note: "달콤한 팥과 짭짤한 치즈" },
  { id: "kaya", name: "카야치즈파이", note: "달콤한 카야와 치즈" },
  { id: "pizza", name: "불고기 피자파이", note: "불고기를 피자처럼 든든하게" },
  {
    id: "bacon",
    name: "고구마베이컨 피자파이",
    note: "달콤한 고구마에 베이컨 한 입",
  },
] as const;

export const labels: Record<Slot, string> = {
  hero: "첫 화면 · 매출 예시",
  hero2: "첫 화면 · 주문 금액",
  hero3: "첫 화면 · 도입 비용",
  store: "매장 사례 1",
  store2: "매장 사례 2",
  store3: "매장 사례 3",
  meal0: "오전 · 테이크아웃",
  meal1: "오후 · 매장",
  meal2: "저녁 · 포장 배달",
  machine: "전용 머신과 설치",
  bake: "전용 머신과 조리",
  wrap: "개별 포장",
  box: "세트 포장",
  takeout: "본사 지원과 패키지",
  reviewPhoto: "고객 후기 배경",
  closingPhoto: "마지막 상담 배경",
  apple: "애플파이",
  blue: "블루베리파이",
  cream: "크림치즈파이",
  custard: "커스터드파이",
  mango: "망고파이",
  sweet: "고구마파이",
  pepper: "페페로니 피자파이",
  buldak: "불닭치즈파이",
  beef: "불고기파이",
  potato: "감자베이컨 피자파이",
  hamburg: "함박치즈파이",
  rose: "로제미트파이",
  corn: "콘치즈파이",
  honey: "꿀호떡파이",
  bean: "팥치즈파이",
  kaya: "카야치즈파이",
  pizza: "불고기 피자파이",
  bacon: "고구마베이컨 피자파이",
};

export const groupNames = [
  "첫 화면",
  "시간대별 판매",
  "매장 사례",
  "제품 메뉴",
  "운영과 지원",
  "배경 사진",
] as const;

export function groupFor(x: Slot) {
  if (x.startsWith("hero")) return 0;
  if (x.startsWith("meal")) return 1;
  if (x.startsWith("store")) return 2;
  if (menu.some((m) => m.id === x)) return 3;
  if (photoOnly(x)) return 5;
  return 4;
}

export function photoOnly(x: Slot) {
  return x === "reviewPhoto" || x === "closingPhoto";
}

export function fallbackPhoto(x: Slot) {
  if (x.startsWith("store")) return "";
  const files: Partial<Record<Slot, string>> = {
    hero: "cinema",
    hero2: "hero",
    hero3: "baked",
    reviewPhoto: "hero",
    closingPhoto: "baked",
  };
  return `${V4_IMAGE_BASE}/${files[x] || x}.webp`;
}
