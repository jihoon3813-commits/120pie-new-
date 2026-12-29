"use client";

import React, { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import {
  AlertCircle,
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Copy,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Layers,
  Monitor,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
  Video,
  X,
} from "lucide-react";
import {
  campaign,
  defaults,
  fields,
  groups,
  issue,
  rankRows,
  validate,
  type Edits,
  type Field,
  type Snapshot,
} from "@/lib/landing-v4-ad/campaign";
import {
  V4_IMAGE_BASE,
  fallbackPhoto,
  groupFor,
  groupNames,
  isMovie,
  labels,
  menu,
  photoOnly,
  slots,
  type Content,
  type Materials,
  type Slot,
} from "@/lib/landing-v4-ad/info";

const GROUP_ORDER = [
  "hero",
  "hero2",
  "hero3",
  "numbers",
  "rank",
  "rows",
  "case",
  "day",
  "ticket",
  "products",
  "menu",
  "how",
  "support",
  "calc",
  "investment",
  "steps",
  "faq",
  "contacts",
  "nav",
];

const SHORTCUT_GROUPS = new Set([
  "hero",
  "numbers",
  "rows",
  "investment",
  "contacts",
]);

const short = (s: string) => s.normalize().replace(/[\s,]/g, "").toLowerCase();
const formatDateTime = (v: number) =>
  new Date(v).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

function PreviewModal({
  edits,
  area,
  media,
  close,
}: {
  edits: Edits;
  area: string;
  media: Materials;
  close: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const el = modal.current;
    if (!el) return;
    const connect = (e: MessageEvent) => {
      if (
        e.origin === window.location.origin &&
        e.source === frame.current?.contentWindow &&
        e.data?.action === "pie-ready"
      ) {
        frame.current?.contentWindow?.postMessage(
          { edits, area, media, action: "pie-preview" },
          window.location.origin,
        );
      }
    };
    window.addEventListener("message", connect);
    el.showModal();
    return () => {
      window.removeEventListener("message", connect);
      if (el.open) el.close();
    };
  }, [edits, area, media]);

  return (
    <dialog
      ref={modal}
      className="fixed inset-0 m-auto w-[96vw] max-w-[1400px] h-[94vh] max-h-[94vh] rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 p-0 shadow-2xl backdrop:bg-black/80"
      aria-label="랜딩 미리보기"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="flex flex-col h-full w-full">
        <div className="h-14 px-5 bg-[#0F172A] border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 text-white">
            <span className="px-2 py-0.5 rounded-md bg-[#FED422] text-[#0F172A] text-[10px] font-black">
              PREVIEW
            </span>
            <b className="text-sm font-bold">저장 전 실시간 미리보기</b>
            <span className="hidden sm:inline text-xs text-slate-400">
              ({groups[area]?.[0] || area} 위치로 자동 이동)
            </span>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-800/90 border border-slate-700">
            <button
              type="button"
              onClick={() => setMobile(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                !mobile
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Monitor size={14} />
              <span>PC 화면</span>
            </button>
            <button
              type="button"
              onClick={() => setMobile(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                mobile
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Smartphone size={14} />
              <span>모바일 (390px)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={close}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <X size={15} />
            <span>닫기</span>
          </button>
        </div>

        <div className="flex-1 bg-slate-900 flex items-center justify-center overflow-hidden p-0 sm:p-4">
          <iframe
            key={mobile ? "mobile" : "desktop"}
            title="변경한 랜딩"
            ref={frame}
            src="/landing-ad-v4/preview"
            className={
              mobile
                ? "w-[390px] h-full max-w-full bg-white rounded-3xl border-[6px] border-slate-800 shadow-2xl"
                : "w-full h-full bg-white sm:rounded-xl border border-slate-700 shadow-2xl"
            }
          />
        </div>
      </div>
    </dialog>
  );
}

function FieldCard({
  f,
  value,
  update,
  modified,
  t,
  compact = false,
}: {
  f: Field;
  value: string;
  update: (key: string, v: string) => void;
  modified: boolean;
  t: (key: string) => string;
  compact?: boolean;
}) {
  const edit = (v: string) => update(f.key, v);
  const error = issue(f, value);
  const inputId = "pie-ad-" + f.key;
  const tags = value.match(/\{[^{}]+\}/g) || [];
  const isLongText = f.kind === "text" && f.limit > 65;

  const baseInputClass =
    "w-full rounded-lg border px-3 py-2 text-sm text-slate-900 bg-white placeholder:text-slate-400 transition-all focus:outline-none focus:ring-2 " +
    (error
      ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
      : modified
        ? "border-amber-400 bg-amber-50/20 focus:border-amber-500 focus:ring-amber-500/15"
        : "border-slate-200 hover:border-slate-300 focus:border-[#0F172A] focus:ring-[#0F172A]/10");

  return (
    <div
      className={`rounded-xl border transition-all flex flex-col gap-1.5 ${
        compact ? "p-3" : "p-3.5"
      } ${
        error
          ? "border-red-300 bg-red-50/40"
          : modified
            ? "border-amber-300 bg-amber-50/30 shadow-xs"
            : "border-slate-200/90 bg-white hover:border-slate-300"
      } ${isLongText && !compact ? "xl:col-span-2" : ""}`}
    >
      <div className="flex items-center justify-between gap-2 min-h-[20px]">
        <label
          htmlFor={inputId}
          className="text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
        >
          {modified && (
            <span
              className="w-2 h-2 rounded-full bg-amber-500 shrink-0"
              title="수정된 항목"
            />
          )}
          <span>{f.label}</span>
        </label>
        <div className="flex items-center gap-1.5 shrink-0">
          {f.kind === "text" && (
            <span className="text-[10px] font-mono text-slate-400">
              {value.length}/{f.limit}
            </span>
          )}
          {value !== f.base && (
            <button
              type="button"
              onClick={() => edit(f.base)}
              title="기본값으로 되돌리기"
              className="px-1.5 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RotateCcw size={10} />
              <span>기본값</span>
            </button>
          )}
        </div>
      </div>

      {f.kind === "toggle" ? (
        <div className="relative">
          <select
            id={inputId}
            value={value}
            aria-invalid={!!error}
            onChange={(e) => edit(e.target.value)}
            className={baseInputClass + " pr-9 appearance-none font-semibold cursor-pointer"}
          >
            <option value="on">켜기 · 화면 밖에서 등장</option>
            <option value="off">끄기 · 원본 배너 표시</option>
          </select>
          <ChevronDown
            size={15}
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
        </div>
      ) : f.kind === "pie" ? (
        <div className="relative">
          <select
            id={inputId}
            value={value}
            aria-invalid={!!error}
            onChange={(e) => edit(e.target.value)}
            className={baseInputClass + " pr-9 appearance-none font-semibold cursor-pointer"}
          >
            {menu.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <ChevronDown
            size={15}
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
        </div>
      ) : isLongText ? (
        <textarea
          id={inputId}
          rows={Math.max(2, Math.min(5, Math.ceil(value.length / 44)))}
          value={value}
          aria-invalid={!!error}
          onChange={(e) => edit(e.target.value)}
          maxLength={f.limit}
          className={baseInputClass + " resize-y leading-relaxed"}
        />
      ) : (
        <input
          id={inputId}
          type={
            f.kind === "month" ? "month" : f.kind === "url" ? "url" : "text"
          }
          inputMode={
            ["number", "hour", "minute"].includes(f.kind)
              ? "numeric"
              : f.kind === "tel"
                ? "tel"
                : "text"
          }
          value={value}
          aria-invalid={!!error}
          maxLength={f.kind === "number" ? 18 : f.limit}
          onChange={(e) =>
            edit(
              f.kind === "number"
                ? e.target.value.replace(/[,\s]/g, "")
                : e.target.value,
            )
          }
          className={
            baseInputClass +
            (f.kind === "number" ? " font-mono font-bold text-[#0F172A]" : " font-medium")
          }
        />
      )}

      {error ? (
        <div className="flex items-center gap-1 text-[11px] font-bold text-red-600">
          <AlertCircle size={12} className="shrink-0" />
          <span>{error}</span>
        </div>
      ) : f.kind === "number" && f.label.includes("(원)") ? (
        <div className="text-[11px] font-semibold text-slate-500">
          표시값: <span className="text-[#0F172A] font-bold">{Number(value || 0).toLocaleString("ko-KR")}원</span>
        </div>
      ) : tags.length > 0 ? (
        <div className="text-[11px] text-indigo-700 bg-indigo-50/80 border border-indigo-100 rounded-md px-2 py-1 leading-snug">
          <span className="font-bold text-indigo-500 mr-1">미리보기:</span>
          {t(f.key)
            .replace("{입력수량}", t("qty"))
            .replace(
              "{추가금액}",
              Number(t("price")).toLocaleString("ko-KR") + "원",
            )}
        </div>
      ) : null}
    </div>
  );
}

function CopyEditorPanel({
  configKey,
  media,
  onToast,
  onMetaChange,
  jumpToHeroSeq,
}: {
  configKey: string;
  media: Materials;
  onToast: (msg: string) => void;
  onMetaChange: (text: string) => void;
  jumpToHeroSeq: number;
}) {
  const remoteCopy = useQuery(api.pieV4.getAdminCopy, { configKey });
  const saveCopy = useMutation(api.pieV4.saveCopy);

  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [isInherited, setIsInherited] = useState(false);
  const [draft, setDraft] = useState<Edits>({});
  const [area, setArea] = useState("hero");
  const [find, setFind] = useState("");
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ text: string; type: "info" | "success" | "error" } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [tokensOpen, setTokensOpen] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const syncFromRemote = (row: NonNullable<typeof remoteCopy>) => {
    let cur: Edits = {};
    let prev: Edits | null = null;
    try {
      cur = JSON.parse(row.current) || {};
    } catch {
      cur = {};
    }
    try {
      prev = row.previous === null ? null : JSON.parse(row.previous);
    } catch {
      prev = null;
    }
    setSnapshot({
      rev: row.rev,
      current: cur,
      previous: prev,
      modified: row.modified,
    });
    setIsInherited(row.isInherited);
    setDraft(cur);
    setChecked(false);
    setConflict(false);
  };

  useEffect(() => {
    if (remoteCopy && snapshot === null) {
      syncFromRemote(remoteCopy);
    }
  }, [remoteCopy, snapshot]);

  useEffect(() => {
    if (jumpToHeroSeq > 0) {
      setArea("hero");
      setFind("");
      setOnlyChanged(false);
    }
  }, [jumpToHeroSeq]);

  useEffect(() => {
    if (!snapshot) return;
    if (isInherited) {
      onMetaChange("기본 템플릿 상속 중");
    } else if (snapshot.rev > 0) {
      onMetaChange(`저장 v${snapshot.rev} · ${formatDateTime(snapshot.modified)}`);
    } else {
      onMetaChange("기본 문구 사용 중");
    }
  }, [snapshot, isInherited, onMetaChange]);

  const search = short(find);
  const view = useMemo(() => campaign(draft), [draft]);
  const { t, vars, raw } = view;
  const saved = useMemo(
    () => ({ ...defaults, ...snapshot?.current }),
    [snapshot],
  );
  const changed = fields.filter((f) => raw[f.key] !== saved[f.key]);
  const dirty = changed.length > 0;

  const changedCountByGroup = useMemo(() => {
    const map: Record<string, number> = {};
    for (const f of changed) {
      map[f.group] = (map[f.group] || 0) + 1;
    }
    return map;
  }, [changed]);

  const fieldCountByGroup = useMemo(() => {
    const map: Record<string, number> = {};
    for (const f of fields) {
      map[f.group] = (map[f.group] || 0) + 1;
    }
    return map;
  }, []);

  function update(key: string, v: string) {
    setDraft((prev) => ({ ...prev, [key]: v }));
    setMsg(null);
    setChecked(false);
  }

  function choose(key: string) {
    setArea(key);
    setFind("");
    setOnlyChanged(false);
  }

  function restore(copy: Edits, question: string) {
    if (!confirm(question)) return;
    setDraft(copy);
    setChecked(false);
    setOnlyChanged(true);
    setFind("");
    setMsg({
      text: "불러온 변경 사항을 확인한 뒤 하단 '저장하고 반영'을 눌러 주세요.",
      type: "info",
    });
  }

  function check() {
    const result = validate(draft);
    if ("error" in result) {
      const f = fields.find((v) => v.key === result.key);
      if (f) {
        choose(f.group);
        window.setTimeout(
          () => document.getElementById("pie-ad-" + f.key)?.focus(),
          80,
        );
      }
      setMsg({ text: result.error, type: "error" });
      return null;
    }
    return result.edits;
  }

  async function handleSave() {
    if (!checked || saving || !snapshot) return;
    const edits = check();
    if (!edits) return;
    setSaving(true);
    try {
      const res = await saveCopy({
        configKey,
        rev: snapshot.rev,
        body: JSON.stringify(edits),
        now: Date.now(),
      });
      if (!res.ok) {
        if (res.conflict) setConflict(true);
        setMsg({ text: res.error, type: "error" });
        return;
      }
      let cur: Edits = {};
      let prev: Edits | null = null;
      try {
        cur = JSON.parse(res.current) || {};
      } catch {
        cur = {};
      }
      try {
        prev = JSON.parse(res.previous) || {};
      } catch {
        prev = null;
      }
      setSnapshot({
        rev: res.rev,
        current: cur,
        previous: prev,
        modified: res.modified,
      });
      setIsInherited(false);
      setDraft(cur);
      setChecked(false);
      setConflict(false);
      setOnlyChanged(false);
      setMsg({
        text: "저장 완료! 실제 랜딩페이지에 즉시 반영되었습니다.",
        type: "success",
      });
      onToast("v4 문구·매출 수치가 저장되었습니다.");
    } catch (err: any) {
      setMsg({
        text: err?.message || "저장 중 오류가 발생했습니다.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  const copyToken = (tokenKey: string) => {
    const tokenStr = `{${tokenKey}}`;
    navigator.clipboard?.writeText(tokenStr).then(() => {
      setCopiedToken(tokenKey);
      onToast(`치환 변수 ${tokenStr} 가 복사되었습니다.`);
      setTimeout(() => setCopiedToken(null), 1500);
    });
  };

  if (!snapshot) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-500 p-12">
        <div className="w-8 h-8 border-2 border-[#0F172A] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-semibold">문구 및 매출 데이터를 불러오는 중...</p>
      </div>
    );
  }

  const match = (f: Field) =>
    !search ||
    short(
      [
        groups[f.group][0],
        f.label,
        raw[f.key],
        t(f.key),
        f.base,
        saved[f.key],
      ].join(" "),
    ).includes(search);

  const candidates = (onlyChanged ? changed : fields).filter(
    (f) => (search || onlyChanged || area === f.group) && match(f),
  );
  const activeGroups = GROUP_ORDER.filter((g) =>
    candidates.some((x) => x.group === g),
  );
  const rows = rankRows(raw);

  // Organize TOP 10 rows neatly for better visual editing
  const renderGroupFields = (g: string) => {
    const groupFields = candidates.filter((f) => f.group === g);
    if (g === "rows" && !search && !onlyChanged) {
      return (
        <div className="space-y-3">
          {Array.from({ length: 10 }, (_, idx) => {
            const storeField = groupFields.find((f) => f.key === `row${idx}store`);
            const grossField = groupFields.find((f) => f.key === `row${idx}gross`);
            const monthField = groupFields.find((f) => f.key === `row${idx}month`);
            if (!storeField && !grossField && !monthField) return null;
            return (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 bg-white p-3 grid grid-cols-1 md:grid-cols-[44px_1.2fr_1fr_1fr] gap-2.5 items-center"
              >
                <div className="w-9 h-9 rounded-lg bg-[#0F172A] text-[#FED422] font-black text-xs flex items-center justify-center shrink-0">
                  {String(idx + 1).padStart(2, "0")}
                </div>
                {storeField && (
                  <FieldCard
                    f={storeField}
                    value={raw[storeField.key]}
                    update={update}
                    modified={raw[storeField.key] !== saved[storeField.key]}
                    t={t}
                    compact
                  />
                )}
                {grossField && (
                  <FieldCard
                    f={grossField}
                    value={raw[grossField.key]}
                    update={update}
                    modified={raw[grossField.key] !== saved[grossField.key]}
                    t={t}
                    compact
                  />
                )}
                {monthField && (
                  <FieldCard
                    f={monthField}
                    value={raw[monthField.key]}
                    update={update}
                    modified={raw[monthField.key] !== saved[monthField.key]}
                    t={t}
                    compact
                  />
                )}
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {groupFields.map((f) => (
          <FieldCard
            key={f.key}
            f={f}
            value={raw[f.key]}
            update={update}
            modified={raw[f.key] !== saved[f.key]}
            t={t}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Live Calculated KPI Ribbon */}
      <div className="px-4 sm:px-5 py-2.5 bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0F172A] border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-300">월 매출 예시</span>
            <strong className="text-sm sm:text-base font-black text-[#FED422]">
              {vars.월매출}
            </strong>
          </div>
          <div className="h-4 w-px bg-slate-600/70 hidden sm:block" />
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-300">커피 + 파이</span>
            <strong className="text-sm sm:text-base font-black text-white">
              {vars.주문액}
            </strong>
          </div>
          <div className="h-4 w-px bg-slate-600/70 hidden sm:block" />
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-300">할부 총액</span>
            <strong className="text-sm sm:text-base font-black text-emerald-300">
              {vars.할부총액}
            </strong>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            const edits = check();
            if (edits) setPreviewOpen(true);
          }}
          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Eye size={14} className="text-[#FED422]" />
          <span>실시간 미리보기</span>
        </button>
      </div>

      {/* Main 2-Column Split Area */}
      <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
        {/* Left Navigation Sidebar */}
        <aside className="w-full md:w-64 lg:w-72 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col shrink-0 max-h-56 md:max-h-none">
          <div className="p-3 border-b border-slate-200 space-y-2.5 shrink-0">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                aria-label="문구 검색"
                placeholder="문구·금액·항목 검색..."
                value={find}
                onChange={(e) => setFind(e.target.value)}
                className="w-full pl-8 pr-8 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0F172A] focus:ring-2 focus:ring-[#0F172A]/10"
              />
              {find && (
                <button
                  type="button"
                  aria-label="검색 지우기"
                  onClick={() => setFind("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-200/70">
              <button
                type="button"
                onClick={() => setOnlyChanged(false)}
                className={`py-1.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                  !onlyChanged
                    ? "bg-white text-[#0F172A] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                전체 영역 ({GROUP_ORDER.length})
              </button>
              <button
                type="button"
                onClick={() => setOnlyChanged(true)}
                className={`py-1.5 rounded-md text-[11px] font-bold transition-all inline-flex items-center justify-center gap-1 cursor-pointer ${
                  onlyChanged
                    ? "bg-amber-400 text-[#0F172A] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>변경됨</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    dirty
                      ? onlyChanged
                        ? "bg-[#0F172A] text-[#FED422]"
                        : "bg-amber-500 text-white"
                      : "bg-slate-300/70 text-slate-600"
                  }`}
                >
                  {changed.length}
                </span>
              </button>
            </div>
          </div>

          {/* Section List */}
          <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {GROUP_ORDER.map((g) => {
              const isSelected = !search && !onlyChanged && area === g;
              const modCount = changedCountByGroup[g] || 0;
              const totalCount = fieldCountByGroup[g] || 0;
              const isKey = SHORTCUT_GROUPS.has(g);
              return (
                <button
                  type="button"
                  key={g}
                  onClick={() => choose(g)}
                  className={`w-full px-3 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#0F172A] text-white font-bold shadow-xs"
                      : "text-slate-700 hover:bg-slate-200/60 font-medium"
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {modCount > 0 ? (
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isSelected ? "bg-[#FED422]" : "bg-amber-500"
                        }`}
                      />
                    ) : isKey ? (
                      <Sparkles
                        size={11}
                        className={`shrink-0 ${
                          isSelected ? "text-[#FED422]" : "text-indigo-500"
                        }`}
                      />
                    ) : (
                      <span className="w-2 h-2 shrink-0" />
                    )}
                    <span className="truncate">{groups[g][0]}</span>
                  </span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                      modCount > 0
                        ? isSelected
                          ? "bg-[#FED422] text-[#0F172A] font-black"
                          : "bg-amber-100 text-amber-800 font-bold"
                        : isSelected
                          ? "bg-white/15 text-slate-200"
                          : "text-slate-400"
                    }`}
                  >
                    {modCount > 0 ? `수정 ${modCount}` : totalCount}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Auto Variables Drawer */}
          <div className="border-t border-slate-200 bg-white shrink-0 hidden md:block">
            <button
              type="button"
              onClick={() => setTokensOpen(!tokensOpen)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Calculator size={13} className="text-indigo-500" />
                <span>자동 치환 변수</span>
              </span>
              <ChevronRight
                size={14}
                className={`text-slate-400 transition-transform ${tokensOpen ? "rotate-90" : ""}`}
              />
            </button>
            {tokensOpen && (
              <div className="px-3 pb-3 max-h-44 overflow-y-auto space-y-1.5">
                <p className="text-[10px] text-slate-400 leading-snug">
                  클릭하면 복사됩니다. 문구에 넣으면 매출 기준과 자동 연동됩니다.
                </p>
                <div className="flex flex-wrap gap-1">
                  {Object.entries(vars).map(([k, v]) => (
                    <button
                      type="button"
                      key={k}
                      onClick={() => copyToken(k)}
                      title={`현재값: ${v} (클릭해 복사)`}
                      className="px-1.5 py-1 rounded bg-slate-100 hover:bg-indigo-100 hover:text-indigo-800 border border-slate-200 text-[10px] font-mono text-slate-700 inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      {copiedToken === k ? (
                        <Check size={10} className="text-emerald-600" />
                      ) : (
                        <Copy size={9} className="text-slate-400" />
                      )}
                      <span>{`{${k}}`}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Right Form Workspace */}
        <div className="flex-1 overflow-y-auto bg-slate-100/70 p-4 sm:p-5 space-y-5">
          {isInherited && (
            <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-4 py-2.5 text-xs text-indigo-800 flex items-center gap-2">
              <Layers size={15} className="shrink-0 text-indigo-600" />
              <span>
                현재 <strong>기본 v4 템플릿</strong>의 값을 상속 중입니다. 저장하면 이 페이지 전용 설정이 새로 생성됩니다.
              </span>
            </div>
          )}

          {!candidates.length ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
              <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Search size={18} />
              </div>
              <p className="text-sm font-bold text-slate-700">
                {onlyChanged && !dirty
                  ? "저장 전 변경한 항목이 없습니다."
                  : "조건과 일치하는 항목이 없습니다."}
              </p>
              <button
                type="button"
                onClick={() => choose(area)}
                className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                전체 영역으로 돌아가기
              </button>
            </div>
          ) : (
            activeGroups.map((g) => (
              <section
                key={g}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden"
              >
                <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-[#0F172A] flex items-center gap-2">
                      <span>{groups[g][0]}</span>
                      {(changedCountByGroup[g] || 0) > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black">
                          수정 {changedCountByGroup[g]}건
                        </span>
                      )}
                    </h3>
                    {g === "hero" && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        두 제품은 배경 없는 기본 제품 컷에서 선택됩니다. 외부 배너 등록 시 사진 양옆에서 등장합니다.
                      </p>
                    )}
                    {g === "numbers" && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        금액은 원 단위 정수로 입력하세요. 월 매출 예시, 계산기, FAQ에 자동 반영됩니다.
                      </p>
                    )}
                    {g === "rows" && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        일평균 매출이 큰 순서로 순위·막대가 자동 정렬됩니다.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {[
                      "hero",
                      "hero2",
                      "hero3",
                      "investment",
                      "calc",
                      "ticket",
                      "rank",
                    ].includes(g) && (
                      <button
                        type="button"
                        onClick={() => choose("numbers")}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        매출 기준 일괄 수정 →
                      </button>
                    )}
                    {g === "rows" && (
                      <button
                        type="button"
                        onClick={() => choose("rank")}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        출처 설명 보기
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          confirm(
                            `'${groups[g][0]}' 영역을 기본값으로 되돌릴까요? 저장 전까지는 반영되지 않습니다.`,
                          )
                        ) {
                          setDraft({
                            ...draft,
                            ...Object.fromEntries(
                              fields
                                .filter((f) => f.group === g)
                                .map((f) => [f.key, f.base]),
                            ),
                          });
                          setChecked(false);
                          setMsg(null);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <RotateCcw size={12} />
                      <span>영역 초기화</span>
                    </button>
                  </div>
                </div>

                <div className="p-4 sm:p-5 bg-slate-50/40 space-y-4">
                  {g === "rows" && (
                    <div className="rounded-xl bg-[#0F172A] text-white p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {rows.slice(0, 3).map(([name, val], i) => (
                        <div
                          key={i}
                          className="rounded-lg bg-white/10 px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[11px] font-black text-[#FED422]">
                              {i + 1}위
                            </span>
                            <span className="text-xs font-bold truncate">
                              {name}
                            </span>
                          </div>
                          <b className="text-xs font-mono text-white shrink-0">
                            {val.toLocaleString("ko-KR")}원
                          </b>
                        </div>
                      ))}
                    </div>
                  )}

                  <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0">
                    {renderGroupFields(g)}
                  </fieldset>
                </div>
              </section>
            ))
          )}
        </div>
      </div>

      {/* Compact Sticky Footer Action Bar */}
      <div className="border-t border-slate-200 bg-white px-4 sm:px-5 py-3 shrink-0 space-y-2.5">
        {msg && (
          <div
            role="status"
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
              msg.type === "error"
                ? "bg-red-50 text-red-700 border border-red-200"
                : msg.type === "success"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-indigo-50 text-indigo-700 border border-indigo-200"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {msg.type === "error" ? (
                <AlertCircle size={14} />
              ) : (
                <CircleCheck size={14} />
              )}
              <span>{msg.text}</span>
            </span>
            {conflict && remoteCopy && (
              <button
                type="button"
                onClick={() => {
                  syncFromRemote(remoteCopy);
                  setMsg({ text: "최신 저장본을 불러왔습니다.", type: "info" });
                }}
                className="underline font-black cursor-pointer"
              >
                최신본 불러오기
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => {
                if (confirm("저장하지 않은 변경을 취소할까요?")) {
                  setDraft(snapshot.current);
                  setChecked(false);
                  setConflict(false);
                  setOnlyChanged(false);
                  setMsg(null);
                }
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer disabled:cursor-default"
            >
              <Undo2 size={13} />
              <span>수정 취소</span>
            </button>
            <button
              type="button"
              disabled={snapshot.previous === null || saving}
              onClick={() =>
                restore(
                  snapshot.previous || {},
                  "직전 저장본을 편집 화면으로 불러올까요?",
                )
              }
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 text-xs font-bold disabled:opacity-40 cursor-pointer disabled:cursor-default"
            >
              직전 저장본
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                restore({}, "모든 문구와 숫자를 최초 기본값으로 되돌릴까요?")
              }
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-slate-500 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              전체 기본값
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
                className="w-4 h-4 rounded accent-[#0F172A] cursor-pointer"
              />
              <span>문구·수치 근거 및 공개 동의를 확인했습니다</span>
            </label>

            <div className="flex items-center gap-2 ml-auto sm:ml-0">
              <button
                type="button"
                onClick={() => {
                  const edits = check();
                  if (edits) setPreviewOpen(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-black inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye size={14} />
                <span>미리보기</span>
              </button>
              <button
                type="button"
                disabled={!checked || saving}
                onClick={handleSave}
                className="px-5 py-2 rounded-xl bg-[#FED422] hover:brightness-95 text-[#0F172A] text-xs font-black inline-flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-45 cursor-pointer disabled:cursor-default"
              >
                <Check size={15} />
                <span>{saving ? "저장 중..." : "저장하고 반영"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {previewOpen && (
        <PreviewModal
          edits={check() || draft}
          area={area}
          media={media}
          close={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}

function HeroImpactComposite({
  flavour1,
  flavour2,
  curveText,
  compact = false,
}: {
  flavour1: string;
  flavour2: string;
  curveText?: string;
  compact?: boolean;
}) {
  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      style={{
        background:
          "radial-gradient(ellipse 62% 86% at 72% 44%, #2349b7, #172c83 56%, #0b1749 100%)",
      }}
    >
      {/* Subtle blurred cinema.webp underneath, matching .stage.impact .film */}
      <img
        src={`${V4_IMAGE_BASE}/cinema.webp`}
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity blur-[3px] scale-105"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(100deg, #071341dd 12%, #0b1e5c44 68%, #09133a55)",
        }}
      />

      {/* Yellow Sun Plate */}
      <div
        className={
          compact
            ? "absolute right-[10%] top-1/2 -translate-y-1/2 w-[56%] aspect-square rounded-full bg-[#ffdc1b] shadow-md"
            : "absolute right-[11%] top-1/2 -translate-y-1/2 w-[44%] max-w-[240px] aspect-square rounded-full bg-[#ffdc1b] shadow-xl"
        }
      >
        {!compact && curveText && (
          <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-black tracking-[0.2em] text-[#ffdc1b] whitespace-nowrap opacity-95">
            {curveText}
          </div>
        )}
      </div>

      {/* Far Pie (flavour2) */}
      <img
        src={`${V4_IMAGE_BASE}/${flavour2}.webp`}
        alt=""
        className={
          compact
            ? "absolute right-[4%] top-[10%] w-[42%] object-contain drop-shadow-md rotate-[8deg]"
            : "absolute right-[7%] top-[10%] w-[31%] max-w-[175px] object-contain drop-shadow-2xl rotate-[8deg]"
        }
      />
      {/* Near Pie (flavour1) */}
      <img
        src={`${V4_IMAGE_BASE}/${flavour1}.webp`}
        alt=""
        className={
          compact
            ? "absolute right-[24%] bottom-[6%] w-[44%] object-contain drop-shadow-md -rotate-[10deg]"
            : "absolute right-[22%] bottom-[6%] w-[33%] max-w-[185px] object-contain drop-shadow-2xl -rotate-[10deg]"
        }
      />

      {/* Left Mini Copy Silhouette (so user instantly recognizes Hero slide 1) */}
      <div
        className={
          compact
            ? "absolute left-[7%] top-1/2 -translate-y-1/2 space-y-0.5 max-w-[42%]"
            : "absolute left-[8%] top-1/2 -translate-y-1/2 space-y-1.5 max-w-[44%]"
        }
      >
        <div
          className={
            compact
              ? "text-[6px] font-bold text-[#ffdc1b] leading-none truncate"
              : "text-[11px] font-extrabold text-[#ffdc1b] leading-tight"
          }
        >
          120겹파이 샵인샵
        </div>
        <div
          className={
            compact
              ? "text-[9px] font-black text-white leading-[1.08]"
              : "text-xl sm:text-2xl font-black text-white leading-[1.12] tracking-tight"
          }
        >
          커피 한 잔에
          <br />
          <span className="text-[#ffdc1b]">파이 하나 더!</span>
        </div>
      </div>
    </div>
  );
}

function MediaEditorPanel({
  configKey,
  items,
  copyVars,
  onToast,
  onJumpToHeroCopy,
}: {
  configKey: string;
  items: Materials;
  copyVars: {
    fly: string;
    flavour1: string;
    flavour2: string;
    curve: string;
  };
  onToast: (msg: string) => void;
  onJumpToHeroCopy: () => void;
}) {
  const generateUploadUrl = useMutation(api.pieV4.generateUploadUrl);
  const saveMedia = useMutation(api.pieV4.saveMedia);
  const resetMedia = useMutation(api.pieV4.resetMedia);

  const [groupFilter, setGroupFilter] = useState<number>(-1); // -1 = all
  const [slot, setSlot] = useState<Slot>("hero");
  const [choice, setChoice] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [showHiddenHeroBase, setShowHiddenHeroBase] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; type: "info" | "success" | "error" } | null>(null);
  const [version, setVersion] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setChoice(null);
    setNotice(null);
    setShowHiddenHeroBase(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [slot]);

  useEffect(() => {
    if (!choice) {
      setPreviewUrl("");
      return;
    }
    const src = URL.createObjectURL(choice);
    setPreviewUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [choice]);

  const currentItem = items[slot];
  const isStore = slot.startsWith("store");
  const isHeroImpactActive =
    slot === "hero" && copyVars.fly === "on" && !currentItem?.file && !previewUrl;
  const flavour1Name = menu.find((m) => m.id === copyVars.flavour1)?.name || copyVars.flavour1;
  const flavour2Name = menu.find((m) => m.id === copyVars.flavour2)?.name || copyVars.flavour2;
  const acceptImages = "image/jpeg,image/png,image/webp";
  const accept = photoOnly(slot)
    ? acceptImages
    : `${acceptImages},video/mp4,video/webm`;

  const displaySrc = previewUrl || currentItem?.file || fallbackPhoto(slot);
  const displayIsMovie = previewUrl
    ? !!choice?.type.startsWith("video/")
    : isMovie(displaySrc, currentItem?.mimeType);

  const visibleSlots = useMemo(
    () =>
      groupFilter === -1 ? slots : slots.filter((s) => groupFor(s) === groupFilter),
    [groupFilter],
  );

  const uploadedCount = slots.filter((s) => items[s]?.file).length;

  function validateAndPick(f: File | null | undefined) {
    if (!f) {
      setChoice(null);
      return;
    }
    if (
      !accept.split(",").includes(f.type) ||
      f.size > 25 * 1024 * 1024 ||
      f.size === 0
    ) {
      setNotice({
        text: `파일 형식(${photoOnly(slot) ? "JPG/PNG/WebP" : "JPG/PNG/WebP/MP4/WebM"}) 및 25MB 용량 제한을 확인해 주세요.`,
        type: "error",
      });
      setChoice(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setChoice(f);
    setNotice(null);
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (!choice && !currentItem?.file) {
      setNotice({ text: "교체할 사진 또는 영상을 먼저 선택해 주세요.", type: "error" });
      return;
    }

    const formData = new FormData(e.currentTarget);
    const detailsObj: Record<string, string | number> = {};

    if (isStore) {
      const storeName = String(formData.get("store") || "").trim();
      const address = String(formData.get("address") || "").trim();
      const quote = String(formData.get("quote") || "").trim();
      const period1 = String(formData.get("period1") || "").trim();
      const period2 = String(formData.get("period2") || "").trim();
      const beforeRaw = String(formData.get("before") || "").trim();
      const afterRaw = String(formData.get("after") || "").trim();

      if (!storeName || !address) {
        setNotice({ text: "매장명과 매장 주소를 입력해 주세요.", type: "error" });
        return;
      }
      detailsObj.store = storeName;
      detailsObj.address = address;
      if (quote) detailsObj.quote = quote;

      const hasAnyPos = !!(period1 || period2 || beforeRaw || afterRaw);
      if (hasAnyPos) {
        if (!period1 || !period2 || beforeRaw === "" || afterRaw === "") {
          setNotice({
            text: "POS 비교를 넣을 때는 두 기간과 두 매출액을 모두 입력해 주세요.",
            type: "error",
          });
          return;
        }
        detailsObj.period1 = period1;
        detailsObj.period2 = period2;
        detailsObj.before = Number(beforeRaw);
        detailsObj.after = Number(afterRaw);
      }
    }

    setBusy(true);
    setNotice({ text: "파일을 업로드하고 저장하는 중입니다...", type: "info" });
    try {
      let storageId: Id<"_storage"> | undefined;
      let mimeType: string | undefined;

      if (choice) {
        const uploadUrl = await generateUploadUrl({});
        const uploadRes = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": choice.type || "application/octet-stream" },
          body: choice,
        });
        if (!uploadRes.ok) {
          throw new Error("파일 업로드에 실패했습니다. 용량과 네트워크 상태를 확인해 주세요.");
        }
        const json = (await uploadRes.json()) as { storageId: Id<"_storage"> };
        storageId = json.storageId;
        mimeType = choice.type;
      }

      await saveMedia({
        configKey,
        slot,
        details: JSON.stringify(detailsObj),
        storageId,
        mimeType,
      });

      setChoice(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setVersion((v) => v + 1);
      setNotice({
        text: "저장 완료! 실제 랜딩페이지에 즉시 반영됩니다.",
        type: "success",
      });
      onToast(`${labels[slot]} 소재가 저장되었습니다.`);
    } catch (err: any) {
      setNotice({
        text: err?.message || "소재 저장 중 오류가 발생했습니다.",
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    if (
      !confirm("등록한 파일과 해당 영역의 내용을 삭제하고 기본 상태로 되돌릴까요?")
    ) {
      return;
    }
    setBusy(true);
    setNotice({ text: "기본 상태로 복원 중입니다...", type: "info" });
    try {
      await resetMedia({ configKey, slot });
      setChoice(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setVersion((v) => v + 1);
      setNotice({ text: "기본 상태로 복원했습니다.", type: "success" });
      onToast(`${labels[slot]}이(가) 기본 상태로 복원되었습니다.`);
    } catch (err: any) {
      setNotice({
        text: err?.message || "복원 중 오류가 발생했습니다.",
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
      {/* Left Thumbnail Grid */}
      <aside className="w-full md:w-80 lg:w-96 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col shrink-0 max-h-64 md:max-h-none">
        <div className="p-3 border-b border-slate-200 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-[#0F172A]">
              미디어 슬롯 ({slots.length}곳)
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black">
              교체됨 {uploadedCount}곳
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setGroupFilter(-1)}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                groupFilter === -1
                  ? "bg-[#0F172A] text-[#FED422]"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              전체
            </button>
            {groupNames.map((name, i) => (
              <button
                type="button"
                key={name}
                onClick={() => setGroupFilter(i)}
                className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  groupFilter === i
                    ? "bg-[#0F172A] text-[#FED422]"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 gap-2 content-start">
          {visibleSlots.map((s) => {
            const item = items[s];
            const thumb = item?.file || fallbackPhoto(s);
            const movie = isMovie(thumb, item?.mimeType);
            const selected = slot === s;
            return (
              <button
                type="button"
                key={s}
                onClick={() => setSlot(s)}
                className={`group rounded-xl overflow-hidden border text-left transition-all cursor-pointer bg-white ${
                  selected
                    ? "border-[#0F172A] ring-2 ring-[#0F172A] shadow-sm"
                    : "border-slate-200 hover:border-slate-400"
                }`}
              >
                <div className="relative aspect-[4/3] bg-slate-100 flex items-center justify-center overflow-hidden">
                  {s === "hero" && !item?.file && copyVars.fly === "on" ? (
                    <HeroImpactComposite
                      flavour1={copyVars.flavour1}
                      flavour2={copyVars.flavour2}
                      compact
                    />
                  ) : thumb ? (
                    movie ? (
                      <div className="w-full h-full bg-slate-900 text-white flex flex-col items-center justify-center gap-1">
                        <Video size={20} className="text-[#FED422]" />
                        <span className="text-[10px] font-bold">VIDEO</span>
                      </div>
                    ) : (
                      <img
                        src={thumb}
                        alt={labels[s]}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    )
                  ) : (
                    <div className="text-center px-2">
                      <ImageIcon size={18} className="text-slate-300 mx-auto" />
                      <span className="text-[10px] font-bold text-slate-400 block mt-0.5">
                        미등록
                      </span>
                    </div>
                  )}
                  {item?.file ? (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black shadow-xs">
                      등록됨
                    </span>
                  ) : s === "hero" && copyVars.fly === "on" ? (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#0F172A]/90 text-[#FED422] text-[9px] font-black shadow-xs">
                      파이모션
                    </span>
                  ) : null}
                </div>
                <div className="px-2 py-1.5">
                  <div
                    className={`text-[11px] font-bold truncate ${
                      selected ? "text-[#0F172A]" : "text-slate-700"
                    }`}
                  >
                    {labels[s]}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Asset Inspector */}
      <form
        key={`${slot}-${version}`}
        onSubmit={handleSave}
        className="flex-1 flex flex-col min-h-0 bg-slate-100/70"
      >
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black text-indigo-600 uppercase">
                  {groupNames[groupFor(slot)]}
                </span>
                <h3 className="text-base font-black text-[#0F172A]">
                  {labels[slot]}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isHeroImpactActive && (
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setShowHiddenHeroBase(false)}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold cursor-pointer transition-all ${
                        !showHiddenHeroBase
                          ? "bg-[#0F172A] text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      실제 노출 화면
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowHiddenHeroBase(true)}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold cursor-pointer transition-all ${
                        showHiddenHeroBase
                          ? "bg-[#0F172A] text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      배경 원본 (흐림 처리됨)
                    </button>
                  </div>
                )}
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-black ${
                    previewUrl
                      ? "bg-amber-100 text-amber-800"
                      : currentItem?.file
                        ? "bg-emerald-100 text-emerald-700"
                        : isHeroImpactActive
                          ? "bg-blue-100 text-blue-800"
                          : displaySrc
                            ? "bg-slate-100 text-slate-600"
                            : "bg-slate-100 text-slate-400"
                  }`}
                >
                  {previewUrl
                    ? "저장 전 미리보기"
                    : currentItem?.file
                      ? "직접 등록된 파일"
                      : isHeroImpactActive
                        ? "기본 · 파란 배경 + 파이 모션"
                        : displaySrc
                          ? "기본 이미지"
                          : "미등록 (랜딩 숨김)"}
                </span>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Visual Preview Box */}
              {isHeroImpactActive && !showHiddenHeroBase ? (
                <div className="rounded-xl overflow-hidden border border-slate-300 shadow-inner aspect-[16/8.2] max-h-[340px] w-full">
                  <HeroImpactComposite
                    flavour1={copyVars.flavour1}
                    flavour2={copyVars.flavour2}
                    curveText={copyVars.curve}
                  />
                </div>
              ) : (
                <div className="rounded-xl bg-slate-900/5 border border-slate-200 min-h-[220px] max-h-[340px] flex items-center justify-center overflow-hidden p-3">
                  {displaySrc ? (
                    displayIsMovie ? (
                      <video
                        key={displaySrc}
                        controls
                        src={displaySrc}
                        playsInline
                        className="max-h-[310px] w-full object-contain rounded-lg"
                      />
                    ) : (
                      <img
                        src={displaySrc}
                        alt={`${labels[slot]} 미리보기`}
                        className="max-h-[310px] w-full object-contain rounded-lg"
                      />
                    )
                  ) : (
                    <div className="text-center py-8 space-y-1.5">
                      <ImageIcon size={32} className="text-slate-300 mx-auto" />
                      <p className="text-xs font-bold text-slate-500">
                        사진이나 영상을 등록한 매장만 랜딩페이지에 표시됩니다.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {slot === "hero" && copyVars.fly === "on" && (
                <div className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-blue-900">
                  <div className="leading-snug">
                    {currentItem?.file || previewUrl ? (
                      <>
                        <strong>파이 등장 효과 켜짐</strong> — 업로드한 배너 양옆에{" "}
                        <strong>{flavour1Name} · {flavour2Name}</strong>가 함께 표시됩니다. 배너만 단독 노출하려면 효과를 끄세요.
                      </>
                    ) : (
                      <>
                        현재 <strong>파이 등장 효과 켜짐</strong> 상태라 실제 첫 화면에는 파란 배경과{" "}
                        <strong>{flavour1Name} · {flavour2Name}</strong>가 표시됩니다. (새 사진을 올리면 배너가 전면에 보입니다.)
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onJumpToHeroCopy}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shrink-0 cursor-pointer transition-colors"
                  >
                    파이 효과/제품 변경 →
                  </button>
                </div>
              )}

              {/* Upload Zone */}
              <label className="block rounded-xl border-2 border-dashed border-slate-300 hover:border-[#0F172A] hover:bg-slate-50/80 transition-all p-4 cursor-pointer">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#0F172A] text-[#FED422] flex items-center justify-center shrink-0">
                      <Upload size={18} />
                    </div>
                    <div>
                      <div className="text-xs font-black text-[#0F172A]">
                        {choice
                          ? choice.name
                          : `교체할 ${photoOnly(slot) ? "사진" : "사진 또는 영상"} 선택`}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {choice
                          ? `${(choice.size / 1048576).toFixed(2)} MB 선택됨 · 저장 버튼을 눌러 반영하세요`
                          : `${photoOnly(slot) ? "JPG, PNG, WebP" : "JPG, PNG, WebP, MP4, WebM"} · 최대 25MB`}
                      </div>
                    </div>
                  </div>
                  <span className="px-3.5 py-2 rounded-lg bg-slate-100 text-[#0F172A] text-xs font-bold text-center shrink-0">
                    파일 찾기
                  </span>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  disabled={busy}
                  accept={accept}
                  onChange={(e) => validateAndPick(e.currentTarget.files?.[0])}
                  className="sr-only"
                />
              </label>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                {slot.startsWith("hero")
                  ? "권장 비율: 가로 16:9. 업로드한 첫 화면은 중앙에 문구가 표시됩니다. 파이 등장 효과는 문구·매출 관리에서 제어하세요."
                  : slot.startsWith("store")
                    ? "등록 시 매출 순위 아래에 실제 매장 사례 카드로 노출됩니다."
                    : slot.startsWith("meal")
                      ? "권장 비율: 세로 1:2. 모바일 화면에서는 중앙 영역을 기준으로 표시됩니다."
                      : photoOnly(slot)
                        ? "권장 비율: 가로 16:9 배경 사진 (동영상 불가)."
                        : "권장 비율: 가로 4:3 정돈된 제품/운영 컷."}
              </p>
            </div>
          </div>

          {isStore && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
              <h4 className="text-sm font-black text-[#0F172A]">
                매장 사례 상세 정보
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    매장명 *
                  </label>
                  <input
                    name="store"
                    required
                    maxLength={100}
                    defaultValue={currentItem?.store}
                    placeholder="예: 120PIE 강남역점"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#0F172A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    매장 주소 또는 지역 *
                  </label>
                  <input
                    name="address"
                    required
                    maxLength={100}
                    defaultValue={currentItem?.address}
                    placeholder="예: 서울 강남구 역삼동"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#0F172A]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  점주 인터뷰 원문 (선택)
                </label>
                <textarea
                  name="quote"
                  maxLength={220}
                  rows={3}
                  defaultValue={currentItem?.quote}
                  placeholder="점주가 공개에 동의한 실제 인터뷰 원문을 입력하세요."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#0F172A]"
                />
              </div>

              <details
                open={currentItem?.before != null}
                className="rounded-xl bg-slate-50 border border-slate-200 p-4"
              >
                <summary className="text-xs font-black text-slate-700 cursor-pointer select-none">
                  도입 전후 매장 총매출 비교 (선택)
                </summary>
                <p className="text-[11px] text-slate-500 mt-1.5 mb-3">
                  동일 길이의 두 기간과 같은 집계 기준의 POS 매출을 입력하세요. 자료가 없으면 모두 비워 두세요.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    name="period1"
                    placeholder="도입 전 기간 (예: 2026년 3월)"
                    defaultValue={currentItem?.period1}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    max="99999999999"
                    name="before"
                    placeholder="도입 전 매출 (원)"
                    defaultValue={currentItem?.before}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono"
                  />
                  <input
                    name="period2"
                    placeholder="도입 후 기간 (예: 2026년 5월)"
                    defaultValue={currentItem?.period2}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    max="99999999999"
                    name="after"
                    placeholder="도입 후 매출 (원)"
                    defaultValue={currentItem?.after}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono"
                  />
                </div>
              </details>
            </div>
          )}
        </div>

        {/* Sticky Media Footer Bar */}
        <div className="border-t border-slate-200 bg-white px-4 sm:px-5 py-3 shrink-0 space-y-2.5">
          {notice && (
            <div
              role="status"
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                notice.type === "error"
                  ? "bg-red-50 text-red-700 border border-red-200"
                  : notice.type === "success"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-indigo-50 text-indigo-700 border border-indigo-200"
              }`}
            >
              {notice.type === "error" ? (
                <AlertCircle size={14} />
              ) : (
                <CircleCheck size={14} />
              )}
              <span>{notice.text}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
              <input
                name="verified"
                type="checkbox"
                required
                className="w-4 h-4 rounded accent-[#0F172A] cursor-pointer"
              />
              <span>사용 권한·근거·인터뷰 공개 동의를 확인했습니다</span>
            </label>

            <div className="flex items-center gap-2 ml-auto sm:ml-0">
              {currentItem?.file && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleReset}
                  className="px-3 py-2 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
                >
                  <Trash2 size={14} />
                  <span>기본 상태로 복원</span>
                </button>
              )}
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-xl bg-[#FED422] hover:brightness-95 text-[#0F172A] text-xs font-black inline-flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-45"
              >
                <CircleCheck size={15} />
                <span>{busy ? "저장 중..." : "저장하고 반영"}</span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function PieV4EditorModal({
  configKey,
  title,
  publicPath,
  onClose,
  onToast,
}: {
  configKey: string;
  title: string;
  publicPath: string;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<"copy" | "assets">("copy");
  const [metaText, setMetaText] = useState("불러오는 중...");
  const [jumpToHeroSeq, setJumpToHeroSeq] = useState(0);

  const adminMedia = (useQuery(api.pieV4.getAdminMedia, { configKey }) ||
    {}) as Materials;
  const publicConfig = useQuery(api.pieV4.getPublicConfig, { configKey });
  const mergedPreviewMedia = (publicConfig?.media as Materials) || adminMedia;

  const heroCopyVars = useMemo(() => {
    let edits: Edits = {};
    if (publicConfig?.copy?.current) {
      try {
        edits = JSON.parse(publicConfig.copy.current) || {};
      } catch {
        edits = {};
      }
    }
    const { raw } = campaign(edits);
    return {
      fly: raw.fly || "on",
      flavour1: raw.flavour1 || "apple",
      flavour2: raw.flavour2 || "blue",
      curve: raw.curve || "120PIE & COFFEE",
    };
  }, [publicConfig?.copy?.current]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1440px] h-[94vh] bg-white rounded-2xl shadow-2xl border border-slate-700/40 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sleek Studio Header */}
        <header className="bg-[#0F172A] text-white px-4 sm:px-5 py-3 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <span className="px-2 py-1 rounded-lg bg-[#FED422] text-[#0F172A] text-[11px] font-black shrink-0">
              v4
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-black truncate">
                  {title}
                </h2>
                <code className="hidden sm:inline px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-slate-300 shrink-0">
                  {publicPath}
                </code>
              </div>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {metaText} · 상담 접수는 기존 관리자 <strong className="text-slate-200">상담 관리</strong> 및 <strong className="text-slate-200">추적</strong>에 자동 통합됩니다
              </p>
            </div>
          </div>

          {/* Center Segmented Tab Switcher */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-800 border border-slate-700 shrink-0 order-3 lg:order-2 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => setTab("copy")}
              className={`flex-1 lg:flex-none px-4 py-1.5 rounded-lg text-xs font-black inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                tab === "copy"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Type size={14} />
              <span>문구·매출 관리</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("assets")}
              className={`flex-1 lg:flex-none px-4 py-1.5 rounded-lg text-xs font-black inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                tab === "assets"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <ImageIcon size={14} />
              <span>사진·영상·매장 사례</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0 order-2 lg:order-3">
            <a
              href={publicPath}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink size={13} />
              <span className="hidden sm:inline">페이지 열기</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="편집기 닫기"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Tab Bodies */}
        <div
          className={
            tab === "copy" ? "flex-1 flex flex-col min-h-0" : "hidden"
          }
        >
          <CopyEditorPanel
            configKey={configKey}
            media={mergedPreviewMedia}
            onToast={onToast}
            onMetaChange={setMetaText}
            jumpToHeroSeq={jumpToHeroSeq}
          />
        </div>

        <div
          className={
            tab === "assets" ? "flex-1 flex flex-col min-h-0" : "hidden"
          }
        >
          <MediaEditorPanel
            configKey={configKey}
            items={adminMedia}
            copyVars={heroCopyVars}
            onToast={onToast}
            onJumpToHeroCopy={() => {
              setJumpToHeroSeq((n) => n + 1);
              setTab("copy");
            }}
          />
        </div>
      </div>
    </div>
  );
}
