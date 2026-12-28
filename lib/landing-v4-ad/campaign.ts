import catalog from "./fields.json";
import { menu } from "./info";

export const fields = catalog.fields;
export type Field = (typeof fields)[number];
export type Edits = Record<string, string>;
export type Translate = (key: string) => string;
export const groups: Record<string, string[]> = catalog.groups;

export const defaults: Edits = Object.fromEntries(
  fields.map((f) => [f.key, f.base]),
);

export function rankRows(raw: Edits) {
  return Array.from({ length: 10 }, (_, i) => {
    const k = "row" + i;
    return [raw[k + "store"], +raw[k + "gross"], raw[k + "month"]] as const;
  }).sort((a, b) => b[1] - a[1]);
}

const digits = (n: number) =>
  n.toLocaleString("ko-KR", { maximumFractionDigits: 4 });

const scaled = (v: number) =>
  v >= 10000 ? digits(v / 10000) + "만 원" : digits(v) + "원";

export function campaign(diff: Edits) {
  const raw: Edits = { ...defaults, ...diff };
  const n: Record<string, number> = {};
  for (const f of fields) {
    if (f.kind === "number") n[f.key] = Number(raw[f.key]) || 0;
  }
  const periods = Array.from(new Set(rankRows(raw).map((v) => v[2]))).sort();
  const dates = periods
    .map(
      (s, i) =>
        (!i || periods[i - 1].slice(0, 4) !== s.slice(0, 4)
          ? s.slice(0, 4) + "년 "
          : "") +
        Number(s.slice(-2)) +
        "월",
    )
    .join("·");
  const vars: Edits = {
    판매가: digits(n.price),
    판매량: digits(n.qty),
    영업일: digits(n.days),
    커피값: digits(n.coffee),
    월매출: scaled(n.qty * n.price * n.days),
    주문액: digits(n.price + n.coffee) + "원",
    누적매장: digits(n.stores),
    기준월: dates,
    할부기간: digits(n.months),
    할부총액: scaled(n.pay * n.months),
    도입가: scaled(n.fee),
    월납입: scaled(n.pay),
    초도수량: digits(n.batch),
    재고일수: n.qty ? digits(Math.round((n.batch / n.qty) * 10) / 10) : "—",
    겹수: digits(n.layers),
  };
  const t: Translate = (k) =>
    (raw[k] ?? "").replace(/\{([^{}]+)\}/g, (s, x) =>
      Object.prototype.hasOwnProperty.call(vars, x) ? vars[x] : s,
    );
  return { t, raw, n, vars };
}

const tags = new Set(Object.keys(campaign({}).vars));

export function issue(f: Field, value: string) {
  const v = value.trim();
  if (!v) return "내용을 입력해 주세요.";
  if (f.kind === "number") {
    if (!/^(0|[1-9]\d*)$/.test(v) || +v < (f.min ?? 1) || +v > f.limit) {
      return (
        (f.min ?? 1) + "~" + digits(f.limit) + " 범위의 정수로 적어 주세요."
      );
    }
    return "";
  }
  if (v.length > f.limit) return f.limit + "자까지 입력해 주세요.";
  if (f.kind === "tel" && !/^(?:\d{2,3}-\d{3,4}-\d{4}|\d{4}-\d{4})$/.test(v)) {
    return "번호에 하이픈을 포함해 주세요.";
  }
  if (f.kind === "pie" && !menu.some((m) => m.id === v)) {
    return "제품을 선택해 주세요.";
  }
  if (f.kind === "toggle" && !["on", "off"].includes(v)) {
    return "효과를 선택해 주세요.";
  }
  if (f.kind === "month" && !/^20\d\d-(0[1-9]|1[0-2])$/.test(v)) {
    return "연도와 월을 확인해 주세요.";
  }
  if (f.kind === "hour" && !/^(0?[1-9]|1[012])$/.test(v)) {
    return "01~12시를 입력해 주세요.";
  }
  if (f.kind === "minute" && !/^[0-5][0-9]$/.test(v)) {
    return "00~59분을 입력해 주세요.";
  }
  if (f.kind === "url") {
    try {
      const u = new URL(v);
      if (u.protocol !== "https:" || u.username || u.password) throw Error();
    } catch {
      return "https로 시작하는 주소를 입력하세요.";
    }
  }
  if (f.kind === "text") {
    const rest = v.replace(/\{([^{}]+)\}/g, (m, key) =>
      tags.has(key) ||
      (key === "추가금액" && f.key === "ticketPlus") ||
      (key === "입력수량" && f.key === "calcTarget")
        ? ""
        : m,
    );
    if (/[{}]/.test(rest)) return "자동 숫자 표기를 확인해 주세요.";
  }
  return "";
}

export function validate(
  input: unknown,
): { error: string; key: string } | { edits: Edits } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "입력 내용을 확인해 주세요.", key: "" };
  }
  const raw: Edits = {};
  const idx = new Map(fields.map((f) => [f.key, f]));
  for (const [key, value] of Object.entries(input)) {
    const field = idx.get(key);
    if (!field || typeof value !== "string") {
      return { error: "지원하지 않는 항목입니다.", key };
    }
    const warning = issue(field, value);
    if (warning) return { error: field.label + " · " + warning, key };
    if (value.trim() !== field.base) raw[key] = value.trim();
  }
  const choices = [0, 1, 2, 3].map(
    (i) => raw["preset" + i] ?? defaults["preset" + i],
  );
  if (new Set(choices).size !== 4) {
    return {
      error: "빠른 선택 수량은 서로 다르게 설정해 주세요.",
      key: "preset0",
    };
  }
  return { edits: raw };
}

export type Snapshot = {
  rev: number;
  current: Edits;
  previous: Edits | null;
  modified: number;
};

export type Stored = {
  rev: number;
  current: string;
  previous: string | null;
  modified: number;
};

export function decode(row: Stored | undefined | null): Snapshot {
  if (!row) {
    return { rev: 0, current: {}, previous: null, modified: 0 };
  }
  let current: Edits = {};
  let previous: Edits | null = null;
  try {
    current = JSON.parse(row.current) || {};
  } catch {
    current = {};
  }
  try {
    previous = row.previous === null ? null : JSON.parse(row.previous);
  } catch {
    previous = null;
  }
  return {
    rev: row.rev,
    current,
    previous,
    modified: row.modified,
  };
}
