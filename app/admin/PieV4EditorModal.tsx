"use client";

import React, { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import {
  Check,
  CircleCheck,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Monitor,
  RotateCcw,
  Search,
  Smartphone,
  Type,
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
import "./pie-v4-editor.css";

const groupOrder = [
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

const short = (s: string) => s.normalize().replace(/[\s,]/g, "").toLowerCase();
const formatDateTime = (v: number) =>
  new Date(v).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    dateStyle: "medium",
    timeStyle: "short",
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
      className="ad-preview"
      aria-label="랜딩 미리보기"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div>
        <b>저장 전 미리보기</b>
        <span className="mode">
          <button
            type="button"
            aria-pressed={!mobile}
            onClick={() => setMobile(false)}
          >
            <Monitor size={17} />
            PC
          </button>
          <button
            type="button"
            aria-pressed={mobile}
            onClick={() => setMobile(true)}
          >
            <Smartphone size={17} />
            모바일
          </button>
        </span>
        <button type="button" onClick={close} aria-label="미리보기 닫기">
          <X size={21} />
          닫기
        </button>
      </div>
      <iframe
        key={mobile ? "mobile" : "desktop"}
        title="변경한 랜딩"
        ref={frame}
        className={mobile ? "mobile" : ""}
        src="/landing-ad-v4/preview"
      />
    </dialog>
  );
}

function FieldControl({
  f,
  value,
  update,
  modified,
  t,
}: {
  f: Field;
  value: string;
  update: (key: string, v: string) => void;
  modified: boolean;
  t: (key: string) => string;
}) {
  const edit = (v: string) => update(f.key, v);
  const error = issue(f, value);
  const common = { id: "pie-ad-" + f.key, value, "aria-invalid": !!error };
  const tags = value.match(/\{[^{}]+\}/g) || [];

  return (
    <div
      className={
        "ad-field" +
        (modified ? " changed" : "") +
        (f.kind === "number" ? " numeric" : "")
      }
    >
      <div className="ad-caption">
        <label htmlFor={common.id}>{f.label}</label>
        {value !== f.base && (
          <button
            type="button"
            onClick={() => edit(f.base)}
            title="기본 문구로 되돌리기"
            aria-label={f.label + " 기본값 복원"}
          >
            <RotateCcw size={14} />
            기본값
          </button>
        )}
      </div>
      {f.kind === "toggle" ? (
        <select {...common} onChange={(e) => edit(e.target.value)}>
          <option value="on">켜기 · 화면 밖에서 등장</option>
          <option value="off">끄기 · 원본 배너 표시</option>
        </select>
      ) : f.kind === "pie" ? (
        <select {...common} onChange={(e) => edit(e.target.value)}>
          {menu.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      ) : f.kind === "text" && f.limit > 65 ? (
        <textarea
          rows={Math.max(2, Math.min(6, Math.ceil(value.length / 33)))}
          {...common}
          onChange={(e) => edit(e.target.value)}
          maxLength={f.limit}
        />
      ) : (
        <input
          {...common}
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
          maxLength={f.kind === "number" ? 18 : f.limit}
          onChange={(e) =>
            edit(
              f.kind === "number"
                ? e.target.value.replace(/[,\s]/g, "")
                : e.target.value,
            )
          }
        />
      )}
      {error ? (
        <small className="fieldIssue">{error}</small>
      ) : f.kind === "number" && f.label.includes("(원)") ? (
        <small>{Number(value).toLocaleString("ko-KR")}원</small>
      ) : tags.length ? (
        <small>
          {t(f.key)
            .replace("{입력수량}", t("qty"))
            .replace(
              "{추가금액}",
              Number(t("price")).toLocaleString("ko-KR") + "원",
            )}
        </small>
      ) : null}
    </div>
  );
}

function CopyEditorPanel({
  configKey,
  publicPath,
  media,
  onToast,
}: {
  configKey: string;
  publicPath: string;
  media: Materials;
  onToast: (msg: string) => void;
}) {
  const remoteCopy = useQuery(api.pieV4.getAdminCopy, { configKey });
  const saveCopy = useMutation(api.pieV4.saveCopy);

  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [isInherited, setIsInherited] = useState(false);
  const [draft, setDraft] = useState<Edits>({});
  const [area, setArea] = useState("hero");
  const [find, setFind] = useState("");
  const [only, setOnly] = useState(false);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [conflict, setConflict] = useState(false);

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
    setSnapshot({ rev: row.rev, current: cur, previous: prev, modified: row.modified });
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

  const search = short(find);
  const view = useMemo(() => campaign(draft), [draft]);
  const { t, vars, raw } = view;
  const saved = useMemo(
    () => ({ ...defaults, ...snapshot?.current }),
    [snapshot],
  );
  const changed = fields.filter((f) => raw[f.key] !== saved[f.key]);
  const dirty = changed.length > 0;

  function update(key: string, v: string) {
    setDraft((prev) => ({ ...prev, [key]: v }));
    setMsg("");
    setChecked(false);
  }

  function choose(key: string) {
    setArea(key);
    setFind("");
    setOnly(false);
  }

  function restore(copy: Edits, question: string) {
    if (!confirm(question)) return;
    setDraft(copy);
    setChecked(false);
    setOnly(true);
    setFind("");
    setMsg("변경한 항목을 확인한 뒤 저장하면 반영됩니다.");
  }

  function check() {
    const result = validate(draft);
    if ("error" in result) {
      const f = fields.find((v) => v.key === result.key);
      if (f) {
        choose(f.group);
        window.setTimeout(
          () => document.getElementById("pie-ad-" + f.key)?.focus(),
          60,
        );
      }
      setMsg(result.error);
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
        setMsg(res.error);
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
      setSnapshot({ rev: res.rev, current: cur, previous: prev, modified: res.modified });
      setIsInherited(false);
      setDraft(cur);
      setChecked(false);
      setConflict(false);
      setOnly(false);
      setMsg("저장했습니다. 랜딩페이지를 새로 열면 변경 내용이 즉시 반영됩니다.");
      onToast("v4 문구·매출 수치가 저장되었습니다.");
    } catch (err: any) {
      setMsg(err?.message || "저장 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  }

  if (!snapshot) {
    return (
      <div className="admin-panel text-center py-10 text-sm text-slate-500">
        문구 데이터를 불러오고 있습니다...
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

  const candidates = (only ? changed : fields).filter(
    (f) => (search || only || area === f.group) && match(f),
  );
  const active = groupOrder.filter((g) =>
    candidates.some((x) => x.group === g),
  );
  const visible = search || only ? active[0] || area : area;
  const rows = rankRows(raw);
  const relevant =
    visible === "numbers" ||
    visible.startsWith("hero") ||
    visible === "ticket" ||
    visible === "investment" ||
    visible === "calc";

  return (
    <div className="editing">
      <div className="adTop">
        <div className="adHead">
          <div>
            <h2 className="text-xl font-black">광고 문구와 매출</h2>
            <p>
              {isInherited
                ? "기본 v4 템플릿 값을 상속 중입니다. 저장하면 이 페이지 전용 설정이 생성됩니다."
                : snapshot.rev
                  ? "마지막 저장 " + formatDateTime(snapshot.modified) + ` (v${snapshot.rev})`
                  : "기본 문구 사용 중"}
            </p>
          </div>
          <a href={publicPath} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1">
            <span>현재 랜딩 보기</span>
            <ExternalLink size={14} />
          </a>
        </div>

        <div className="adSearch">
          <Search size={19} />
          <input
            aria-label="문구 검색"
            placeholder="화면에 나온 문구나 금액 검색"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
          {find && (
            <button
              type="button"
              aria-label="검색 지우기"
              onClick={() => setFind("")}
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="adNav">
          <select
            aria-label="편집할 영역"
            value={search || only ? "" : area}
            onChange={(e) => choose(e.target.value)}
          >
            {(search || only) && (
              <option value="" disabled>
                전체 영역에서 찾기
              </option>
            )}
            {groupOrder.map((g) => (
              <option key={g} value={g}>
                {groups[g][0]}
                {changed.some((f) => f.group === g) ? " · 수정" : ""}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setOnly(!only)}
            aria-pressed={only}
          >
            변경 {changed.length}개
          </button>
        </div>

        <div className="adShortcuts">
          {["hero", "numbers", "rows", "investment", "contacts"].map((k, i) => (
            <button
              type="button"
              key={k}
              aria-pressed={area === k && !only && !search}
              onClick={() => choose(k)}
            >
              {["첫 화면", "매출 기준", "TOP 10", "도입비", "상담 버튼"][i]}
            </button>
          ))}
        </div>
      </div>

      {relevant && (
        <div className="adTotals">
          <div>
            월 매출 예시<strong>{vars.월매출}</strong>
          </div>
          <div>
            커피 + 파이<strong>{vars.주문액}</strong>
          </div>
          <div>
            할부 총액<strong>{vars.할부총액}</strong>
          </div>
        </div>
      )}

      <div className="adWork">
        {!candidates.length && (
          <p className="noFind">
            {only && !dirty
              ? "저장 전 변경한 항목이 없습니다."
              : "일치하는 항목이 없습니다."}{" "}
            <button type="button" onClick={() => choose(area)}>
              전체 영역 보기
            </button>
          </p>
        )}

        {active.map((g) => (
          <section key={g} className="editorSet">
            <div className="groupLine">
              <h3>{groups[g][0]}</h3>
              <button
                type="button"
                onClick={() => {
                  if (
                    confirm(
                      "이 영역의 입력값을 기본 상태로 되돌릴까요? 저장 전까지는 랜딩에 반영되지 않습니다.",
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
                    setMsg("");
                  }
                }}
              >
                영역 초기화
              </button>
            </div>
            {g === "hero" && (
              <p>
                두 제품은 배경을 없앤 기본 제품 사진에서 고릅니다. 직접 올린 첫
                배너가 있으면 사진 양옆에서 등장합니다.
              </p>
            )}
            {[
              "hero",
              "hero2",
              "hero3",
              "investment",
              "calc",
              "ticket",
              "rank",
            ].includes(g) && (
              <p>
                <button
                  type="button"
                  className="jumpField"
                  onClick={() => choose("numbers")}
                >
                  매출 기준과 도입 비용
                </button>
                에서 판매량, 가격, 누적 매장 수와 할부 조건을 한 번에 바꿀 수
                있습니다.
              </p>
            )}
            {g === "numbers" && (
              <p>
                금액은 원 단위로 입력하세요. 월 매출은 판매가 × 하루 판매량 × 월
                영업일입니다. 비용 차감 전 판매 예시이며 계산기와 FAQ에도
                반영됩니다.
              </p>
            )}
            {g === "rows" && (
              <>
                <p>
                  매출액이 큰 순서로 막대와 순위가 바뀝니다. 매장 전체 일평균
                  매출과 집계월을 입력하고{" "}
                  <button
                    type="button"
                    className="jumpField"
                    onClick={() => choose("rank")}
                  >
                    출처 설명
                  </button>
                  을 확인하세요.
                </p>
                <div className="miniRanks">
                  {rows.slice(0, 3).map(([name, v], i) => (
                    <div key={i}>
                      <span>
                        {i + 1}위 {name}
                      </span>
                      <b>{v.toLocaleString("ko-KR")}원</b>
                    </div>
                  ))}
                </div>
              </>
            )}
            <fieldset disabled={saving} className={"adFields set-" + g}>
              {candidates
                .filter((f) => f.group === g)
                .map((f) => (
                  <FieldControl
                    key={f.key}
                    f={f}
                    value={raw[f.key]}
                    update={update}
                    modified={raw[f.key] !== saved[f.key]}
                    t={t}
                  />
                ))}
            </fieldset>
          </section>
        ))}

        <details className="adTokens">
          <summary>자동으로 바뀌는 숫자 넣기</summary>
          <p>
            아래의 중괄호 표기를 문구에 넣으면 매출 기준과 함께 바뀝니다. 직접
            적은 고정 문구와 숫자는 그대로 표시됩니다.
          </p>
          <div>
            {Object.entries(vars).map(([k, v]) => (
              <span key={k}>
                <code>{"{" + k + "}"}</code> {v}
              </span>
            ))}
          </div>
        </details>

        <div className="adUndo">
          <button
            type="button"
            disabled={!dirty || saving}
            onClick={() => {
              if (confirm("저장하지 않은 변경을 취소할까요?")) {
                setDraft(snapshot.current);
                setChecked(false);
                setConflict(false);
                setOnly(false);
                setMsg("");
              }
            }}
          >
            수정 취소
          </button>
          <button
            type="button"
            disabled={snapshot.previous === null || saving}
            onClick={() =>
              restore(
                snapshot.previous || {},
                "직전 저장본을 편집할 내용으로 불러올까요?",
              )
            }
          >
            직전 저장본 불러오기
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              restore({}, "모든 문구와 숫자를 최초 기본값으로 되돌릴까요?")
            }
          >
            전체 기본값 복원
          </button>
        </div>
      </div>

      <div className="adPublish">
        {msg && (
          <div role="status">
            {msg}{" "}
            {conflict && remoteCopy && (
              <button
                type="button"
                onClick={() => {
                  syncFromRemote(remoteCopy);
                  setMsg("최신 저장본을 불러왔습니다.");
                }}
              >
                최신본 불러오기
              </button>
            )}
          </div>
        )}
        <label className="tick">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
          />
          수정한 문구와 수치의 근거·공개 동의를 확인했습니다.
        </label>
        <div>
          <button
            type="button"
            className="testCopy"
            onClick={() => {
              const edits = check();
              if (edits) setPreviewOpen(true);
            }}
          >
            <Eye size={18} />
            미리보기
          </button>
          <button
            type="button"
            className="publishCopy"
            disabled={!checked || saving}
            onClick={handleSave}
          >
            <Check size={18} />
            {saving ? "저장 중…" : "저장하고 반영"}
          </button>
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

function MediaPicker({
  slot,
  item,
  busy,
}: {
  slot: Slot;
  item?: Content;
  busy: boolean;
}) {
  const images = "image/jpeg,image/png,image/webp";
  const accept = photoOnly(slot) ? images : images + ",video/mp4,video/webm";
  const [choice, setChoice] = useState<File | null>(null);
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!choice) {
      setUrl("");
      return;
    }
    const src = URL.createObjectURL(choice);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [choice]);

  const src = url || item?.file || fallbackPhoto(slot);
  const movie = url
    ? choice?.type.startsWith("video/")
    : isMovie(src, item?.mimeType);

  return (
    <>
      <div className="fileTitle">
        <b>{labels[slot]}</b>
        <span>
          {url
            ? "저장 전 미리보기"
            : item?.file
              ? "등록된 파일"
              : src
                ? "기본 이미지"
                : "미등록"}
        </span>
      </div>
      {src ? (
        <div className="assetPreview">
          {movie ? (
            <video key={src} controls src={src} playsInline />
          ) : (
            <img src={src} alt={labels[slot] + " 미리보기"} />
          )}
        </div>
      ) : (
        <div className="emptyPhoto">
          사진이나 영상을 등록한 매장만 표시됩니다.
        </div>
      )}
      <label className="uploadField">
        교체할 {photoOnly(slot) ? "사진" : "사진·영상"} 선택
        <input
          name="file"
          type="file"
          disabled={busy}
          required={!item?.file}
          accept={accept}
          onChange={(e) => {
            const input = e.currentTarget;
            const f = input.files?.[0];
            if (
              f &&
              (!accept.split(",").includes(f.type) ||
                f.size > 25 * 1024 * 1024 ||
                f.size === 0)
            ) {
              input.value = "";
              input.setCustomValidity(
                "파일 형식과 25MB 용량 제한을 확인해 주세요.",
              );
              input.reportValidity();
              setChoice(null);
              return;
            }
            input.setCustomValidity("");
            setChoice(f || null);
          }}
        />
      </label>
      <p>
        {choice && <b>{(choice.size / 1048576).toFixed(2)} MB · </b>}
        {slot.startsWith("hero")
          ? "가로 16:9를 권장합니다. 업로드한 첫 화면은 중앙에 문구가 표시됩니다. 파이 모션은 문구·매출 관리에서 조정하세요."
          : slot.startsWith("store")
            ? "등록하면 매출 순위 아래에 표시됩니다. 사진이나 점주 인터뷰 영상을 올려 주세요."
            : slot.startsWith("meal")
              ? "세로 1:2를 권장합니다. 모바일은 가운데 부분을 보여 줍니다."
              : photoOnly(slot)
                ? "가로 16:9의 배경 사진을 권장합니다."
                : "가로 4:3을 권장합니다."}{" "}
        {photoOnly(slot) ? "JPG, PNG, WebP" : "JPG, PNG, WebP, MP4, WebM"} ·
        최대 25MB
      </p>
    </>
  );
}

function MediaEditorPanel({
  configKey,
  items,
  onToast,
}: {
  configKey: string;
  items: Materials;
  onToast: (msg: string) => void;
}) {
  const generateUploadUrl = useMutation(api.pieV4.generateUploadUrl);
  const saveMedia = useMutation(api.pieV4.saveMedia);
  const resetMedia = useMutation(api.pieV4.resetMedia);

  const [slot, setSlot] = useState<Slot>("hero");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [version, setVersion] = useState(0);

  const currentItem = items[slot];
  const isStore = slot.startsWith("store");

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const formData = new FormData(e.currentTarget);
    const file = formData.get("file") as File | null;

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
        setNotice("매장명과 매장 주소를 입력해 주세요.");
        return;
      }
      detailsObj.store = storeName;
      detailsObj.address = address;
      if (quote) detailsObj.quote = quote;

      const hasAnyPos = !!(period1 || period2 || beforeRaw || afterRaw);
      if (hasAnyPos) {
        if (!period1 || !period2 || beforeRaw === "" || afterRaw === "") {
          setNotice("POS 비교를 넣을 때는 두 기간과 두 매출액을 모두 입력해 주세요.");
          return;
        }
        detailsObj.period1 = period1;
        detailsObj.period2 = period2;
        detailsObj.before = Number(beforeRaw);
        detailsObj.after = Number(afterRaw);
      }
    }

    setBusy(true);
    setNotice("업로드 및 저장 중입니다...");
    try {
      let storageId: Id<"_storage"> | undefined;
      let mimeType: string | undefined;

      if (file && file.size > 0) {
        const uploadUrl = await generateUploadUrl({});
        const uploadRes = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });
        if (!uploadRes.ok) {
          throw new Error("파일 업로드에 실패했습니다. 용량과 네트워크 상태를 확인해 주세요.");
        }
        const json = (await uploadRes.json()) as { storageId: Id<"_storage"> };
        storageId = json.storageId;
        mimeType = file.type;
      }

      await saveMedia({
        configKey,
        slot,
        details: JSON.stringify(detailsObj),
        storageId,
        mimeType,
      });

      setVersion((v) => v + 1);
      setNotice("저장했습니다. 랜딩페이지를 새로 열면 반영됩니다.");
      onToast(`${labels[slot]} 소재가 저장되었습니다.`);
    } catch (err: any) {
      setNotice(err?.message || "소재 저장 중 오류가 발생했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    if (
      !confirm(
        "등록한 파일과 해당 영역의 내용을 삭제하고 초기 상태로 되돌릴까요?",
      )
    ) {
      return;
    }
    setBusy(true);
    setNotice("복원 중입니다...");
    try {
      await resetMedia({ configKey, slot });
      setVersion((v) => v + 1);
      setNotice("기본 상태로 복원했습니다.");
      onToast(`${labels[slot]}이(가) 기본 상태로 복원되었습니다.`);
    } catch (err: any) {
      setNotice(err?.message || "복원 중 오류가 발생했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-panel">
      <h2>사진·영상과 매장 사례</h2>
      <p>
        총 {slots.length}곳 중 {slots.filter((x) => items[x]?.file).length}곳에
        새 자료를 등록했습니다. 영역을 선택해 이미지를 확인하고 교체하세요.
      </p>
      {notice && <p role="status">{notice}</p>}
      <div className="subnav">
        {groupNames.map((name, i) => (
          <button
            type="button"
            key={i}
            disabled={busy}
            aria-pressed={i === groupFor(slot)}
            onClick={() => {
              const first = slots.find((s) => groupFor(s) === i);
              if (first) setSlot(first);
              setNotice("");
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <label>
        수정할 영역
        <select
          value={slot}
          disabled={busy}
          onChange={(e) => {
            setSlot(e.target.value as Slot);
            setNotice("");
          }}
        >
          {slots
            .filter((x) => groupFor(x) === groupFor(slot))
            .map((x) => (
              <option value={x} key={x}>
                {labels[x]} {items[x]?.file ? "· 등록됨" : ""}
              </option>
            ))}
        </select>
      </label>

      <form key={slot + "-" + version} onSubmit={handleSave}>
        <MediaPicker item={currentItem} slot={slot} busy={busy} />
        {isStore && (
          <>
            <div className="pair">
              <label>
                매장명
                <input
                  name="store"
                  required
                  maxLength={100}
                  defaultValue={currentItem?.store}
                />
              </label>
              <label>
                매장 주소 또는 지역
                <input
                  required
                  name="address"
                  maxLength={100}
                  defaultValue={currentItem?.address}
                />
              </label>
            </div>
            <label>
              점주 인터뷰 원문 (선택)
              <textarea
                name="quote"
                maxLength={220}
                rows={3}
                defaultValue={currentItem?.quote}
              />
            </label>
            <details open={currentItem?.before != null}>
              <summary>도입 전후 매장 총매출 비교 (선택)</summary>
              <p>
                같은 길이의 두 기간과 동일한 집계 기준의 POS 매출을 입력하세요.
                자료가 없으면 네 칸을 모두 비워 두세요.
              </p>
              <div className="pair">
                <label>
                  도입 전 기간
                  <input
                    name="period1"
                    placeholder="연월 또는 기간"
                    defaultValue={currentItem?.period1}
                  />
                </label>
                <label>
                  도입 전 매출 (원)
                  <input
                    type="number"
                    min="0"
                    max="99999999999"
                    name="before"
                    defaultValue={currentItem?.before}
                  />
                </label>
                <label>
                  도입 후 기간
                  <input
                    name="period2"
                    placeholder="연월 또는 기간"
                    defaultValue={currentItem?.period2}
                  />
                </label>
                <label>
                  도입 후 매출 (원)
                  <input
                    type="number"
                    min="0"
                    max="99999999999"
                    name="after"
                    defaultValue={currentItem?.after}
                  />
                </label>
              </div>
            </details>
          </>
        )}
        <label className="tick">
          <input name="verified" type="checkbox" required />
          사진·영상 사용 권한과 기재한 정보의 근거, 인터뷰 공개 동의를
          확인했습니다.
        </label>
        <div className="admin-tools">
          <button type="submit" className="action black" disabled={busy}>
            <CircleCheck size={20} />
            {busy ? "저장 중…" : "저장하고 반영"}
          </button>
          {currentItem?.file && (
            <button type="button" disabled={busy} onClick={handleReset}>
              기본 상태로 복원
            </button>
          )}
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
  const adminMedia = (useQuery(api.pieV4.getAdminMedia, { configKey }) ||
    {}) as Materials;
  const publicConfig = useQuery(api.pieV4.getPublicConfig, { configKey });
  const mergedPreviewMedia = (publicConfig?.media as Materials) || adminMedia;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center p-2 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#f2f5fa] rounded-2xl shadow-2xl overflow-hidden my-2 sm:my-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-20 bg-[#121d56] text-white px-5 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#ffdc1b] tracking-wide">
              120겹파이 샵인샵 v4 콘텐츠 편집기
            </div>
            <h2 className="text-base sm:text-lg font-black truncate">
              {title}{" "}
              <span className="text-xs font-mono text-white/70 font-normal">
                ({publicPath})
              </span>
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={publicPath}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1"
            >
              <ExternalLink size={13} />
              <span className="hidden sm:inline">페이지 열기</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              aria-label="편집기 닫기"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="pie-v4-editor p-4 sm:p-6">
          <div className="adminNav" style={{ marginTop: 0 }}>
            <button
              type="button"
              aria-pressed={tab === "copy"}
              onClick={() => setTab("copy")}
              className="inline-flex items-center justify-center gap-2"
            >
              <Type size={18} />
              <span>문구·매출 관리</span>
            </button>
            <button
              type="button"
              aria-pressed={tab === "assets"}
              onClick={() => setTab("assets")}
              className="inline-flex items-center justify-center gap-2"
            >
              <ImageIcon size={18} />
              <span>사진·영상·매장 사례</span>
            </button>
          </div>

          <div className="text-xs text-slate-500 bg-white/80 rounded-lg px-3.5 py-2.5 mt-3 border border-slate-200/80">
            상담 접수 내역은 기존 관리자 <strong>상담 관리</strong> 탭과 랜딩페이지 관리의{" "}
            <strong>추적</strong> 상세 화면에서 통합 관리됩니다.
          </div>

          <div hidden={tab !== "copy"}>
            <CopyEditorPanel
              configKey={configKey}
              publicPath={publicPath}
              media={mergedPreviewMedia}
              onToast={onToast}
            />
          </div>

          <div hidden={tab !== "assets"}>
            <MediaEditorPanel
              configKey={configKey}
              items={adminMedia}
              onToast={onToast}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
