"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
  Calculator,
  ChefHat,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  MapPin,
  Menu,
  MessageCircle,
  Minus,
  Pause,
  Phone,
  Play,
  Plus,
  ReceiptText,
  RotateCcw,
  Store,
  X,
} from "lucide-react";
import {
  campaign,
  rankRows,
  type Edits,
  type Translate,
} from "@/lib/landing-v4-ad/campaign";
import {
  V4_IMAGE_BASE,
  isMovie,
  menu,
  money,
  type Content,
  type Materials,
} from "@/lib/landing-v4-ad/info";
import {
  KOREA_REGIONS,
  formatRegionValue,
  getSigunguList,
} from "@/lib/landing-v4-ad/regions";
import { useCampaignMotion } from "./motion";
import "./styles.css";

export interface PieV4LandingConfig {
  _id?: string;
  slug: string;
  title?: string;
  channel?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}

const AdContext = createContext(campaign({}));
const useAd = () => useContext(AdContext);

const nav = (t: Translate) => [
  ["day", t("nav0")],
  ["cases", t("nav1")],
  ["product", t("nav2")],
  ["how", t("nav3")],
  ["sales", t("nav4")],
  ["price", t("nav5")],
  ["faq", t("nav6")],
];

const formatNumber = (n: number) =>
  n.toLocaleString("ko-KR", { maximumFractionDigits: 4 });

function pushDataLayer(action: string, position: string, slug: string) {
  if (typeof window === "undefined") return;
  if (window.frameElement || window.location.pathname.includes("/preview")) {
    return;
  }
  const w = window as Window & { dataLayer?: Record<string, string>[] };
  (w.dataLayer ??= []).push({
    event: action,
    position,
    landing: slug || "landing-ad-v4",
  });
}

function trackPhoneClick(landingConfig?: PieV4LandingConfig) {
  if (typeof window === "undefined") return;
  if (window.frameElement || window.location.pathname.includes("/preview")) {
    return;
  }
  const slug = landingConfig?.slug || "landing-ad-v4";
  pushDataLayer("phone_click", "전화연결", slug);
  try {
    const params = new URLSearchParams(window.location.search);
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "phone_click",
        path: window.location.pathname,
        landingSlug: slug,
        landingId: landingConfig?._id,
        channel: landingConfig?.channel,
        source: params.get("utm_source") || params.get("source") || landingConfig?.utmSource,
        utmMedium: params.get("utm_medium") || landingConfig?.utmMedium,
        utmCampaign: params.get("utm_campaign") || landingConfig?.utmCampaign,
        referrer: document.referrer || "direct",
        visitorType: "customer",
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore tracking errors
  }
}

function Media({
  src,
  alt,
  mimeType,
  hero = false,
}: {
  src: string;
  alt: string;
  mimeType?: string;
  hero?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (
      v &&
      hero &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      v.play().catch(() => {});
    }
  }, [src, hero]);

  if (!isMovie(src, mimeType)) {
    return (
      <img
        src={src}
        alt={alt}
        loading={hero ? "eager" : "lazy"}
        {...(hero ? ({ fetchpriority: "high" } as Record<string, string>) : {})}
      />
    );
  }

  return (
    <>
      <video
        ref={ref}
        src={src}
        playsInline
        muted={hero}
        loop={hero}
        controls={!hero}
        preload="metadata"
        aria-label={alt}
        poster={hero ? `${V4_IMAGE_BASE}/cinema.webp` : undefined}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      {hero && (
        <button
          type="button"
          className="video-control"
          aria-label={playing ? "영상 정지" : "영상 재생"}
          onClick={() => (playing ? ref.current?.pause() : ref.current?.play())}
        >
          {playing ? <Pause /> : <Play />}
        </button>
      )}
    </>
  );
}

function Count({ value, unit = "" }: { value: number; unit?: string }) {
  return (
    <span className="counter" data-value={value} data-unit={unit}>
      {formatNumber(value) + unit}
    </span>
  );
}

function Figure({
  label,
  value,
  onValue,
  min,
  max,
  step = 1,
  unit,
}: {
  label: string;
  value: string;
  onValue: (v: string) => void;
  min: number;
  max: number;
  step?: number;
  unit: string;
}) {
  const inputId = `pie-v4-fig-${unit}`;
  const increment = (delta: number) =>
    onValue(String(Math.max(min, Math.min(max, (+value || 0) + delta))));

  return (
    <div className="figure">
      <label htmlFor={inputId}>{label}</label>
      <div>
        <button
          type="button"
          aria-label={label + " 줄이기"}
          disabled={+value <= min}
          onClick={() => increment(-step)}
        >
          <Minus size={19} />
        </button>
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          value={value === "" ? "" : formatNumber(+value)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const v = e.target.value.replace(/[^0-9]/g, "");
            onValue(v ? String(Math.min(+v, max)) : "");
          }}
          onBlur={() => {
            if (+value < min || !value) onValue(String(min));
          }}
        />
        <b>{unit}</b>
        <button
          type="button"
          aria-label={label + " 늘리기"}
          disabled={+value >= max}
          onClick={() => increment(step)}
        >
          <Plus size={19} />
        </button>
      </div>
    </div>
  );
}

function Target({ qty }: { qty: string }) {
  const { t, raw } = useAd();
  const [orders, setOrders] = useState(raw.orders);
  const ratio = +orders > 0 && qty !== "" ? (+qty * 100) / +orders : null;

  return (
    <div className="target">
      <div>
        <h3>{t("calcTarget").replace("{입력수량}", qty || "0")}</h3>
        <p>{t("calc12")}</p>
      </div>
      <div>
        <label>
          {t("goal0")}{" "}
          <input
            type="text"
            inputMode="numeric"
            aria-label="기존 하루 주문 건수"
            value={orders}
            maxLength={5}
            onFocus={(e) => e.target.select()}
            onChange={(e) =>
              setOrders(e.target.value.replace(/\D/g, "").slice(0, 5))
            }
            onBlur={() => {
              if (!+orders) setOrders(raw.orders);
            }}
          />
          건
        </label>
        <p aria-live="polite">
          {ratio === null ? (
            "주문 건수와 판매량을 입력하세요."
          ) : ratio <= 100 ? (
            <>
              {t("goal1")} <b>{formatNumber(+qty)}건</b>
              {t("goal2")}
              <br />
              {t("goal3")}{" "}
              <strong>
                {ratio > 0 && ratio < 0.1
                  ? "0.1% 미만"
                  : Number(ratio.toFixed(1)) + "%"}
              </strong>
              {t("goal4")}
            </>
          ) : (
            <>
              {t("goal5")}
              <br />
              <b>{formatNumber(+qty - +orders)}개</b>
              {t("goal6")}
            </>
          )}
        </p>
      </div>
    </div>
  );
}

function Sales({ apply, slug }: { apply: () => void; slug: string }) {
  const { t, n, raw } = useAd();
  const [qty, setQty] = useState(raw.qty);
  const [price, setPrice] = useState(raw.price);
  const [days, setDays] = useState(raw.days);
  const [cost, setCost] = useState("");
  const [other, setOther] = useState("");
  const [detail, setDetail] = useState(true);
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    setQty(raw.qty);
    setPrice(raw.price);
    setDays(raw.days);
  }, [raw.qty, raw.price, raw.days]);

  const count = +qty * +days;
  const gross = count * +price;
  const net = gross - count * +cost - +other;
  const isValid = qty !== "" && +days > 0 && +price > 0;
  const tracked = useRef(false);
  const currency = (x: string) => (x === "" ? "" : formatNumber(+x));

  return (
    <section className="sales" id="sales">
      <div className="inside">
        <p className="brow">{t("calcTag")}</p>
        <h2>
          {t("calc0")}
          <br /> <em>{t("calc1")}</em>
        </h2>
        <p className="lead">
          {t("calc2")}
          <br />
          {t("calc3")}
        </p>
        <div
          className="calc-grid"
          onClick={() => {
            if (!tracked.current) {
              tracked.current = true;
              pushDataLayer("calculator_use", "매출 계산기", slug);
            }
          }}
        >
          <div className="inputs">
            <div className="in-head">
              <h3>{t("calc4")}</h3>
              <button
                type="button"
                className="reset"
                onClick={() => {
                  setQty(raw.qty);
                  setGeneration((g) => g + 1);
                  setPrice(raw.price);
                  setDays(raw.days);
                  setCost("");
                  setOther("");
                  setDetail(true);
                }}
              >
                <RotateCcw size={16} />
                초기화
              </button>
            </div>
            <Figure
              label={t("in0")}
              value={qty}
              onValue={setQty}
              min={0}
              max={999}
              unit="개"
            />
            <div className="presets">
              {[n.preset0, n.preset1, n.preset2, n.preset3].map((preset) => (
                <button
                  type="button"
                  key={preset}
                  aria-label={"하루 " + preset + "개로 계산"}
                  aria-pressed={+qty === preset}
                  onClick={() => setQty(String(preset))}
                >
                  {preset}개
                  <small>
                    {+price > 0 && +days > 0
                      ? ((preset * +price * +days) / 10000).toLocaleString(
                          "ko-KR",
                          { maximumFractionDigits: 1 },
                        ) + "만 원"
                      : "—"}
                  </small>
                </button>
              ))}
            </div>
            <Figure
              label={t("in1")}
              value={price}
              onValue={setPrice}
              min={1}
              max={99999}
              step={100}
              unit="원"
            />
            <Figure
              label={t("in2")}
              value={days}
              onValue={setDays}
              min={1}
              max={31}
              unit="일"
            />
            <button
              type="button"
              className="expand"
              aria-expanded={detail}
              onClick={() => setDetail(!detail)}
            >
              {t("calc5")}
              <ChevronDown size={21} />
            </button>
            {detail && (
              <div className="cost-inputs">
                {[
                  [t("in3"), cost, setCost, 6],
                  [t("in4"), other, setOther, 10],
                ].map(([label, v, set, len]) => (
                  <label key={String(label)}>
                    {String(label)}
                    <span>
                      <input
                        placeholder="직접 입력"
                        inputMode="numeric"
                        value={currency(String(v))}
                        onChange={(e) =>
                          (set as (a: string) => void)(
                            e.target.value.replace(/\D/g, "").slice(0, +len),
                          )
                        }
                      />
                      원
                    </span>
                  </label>
                ))}
                <p>{t("calc6")}</p>
              </div>
            )}
          </div>
          <div className="slip">
            <div className="slip-title">
              <ReceiptText />
              {t("calc7")}
            </div>
            <dl>
              <dt>{t("total0")}</dt>
              <dd>{isValid ? days + "일" : "—"}</dd>
              <dt>{t("total1")}</dt>
              <dd>{isValid ? money(+qty * +price) : "—"}</dd>
              <dt>{t("total2")}</dt>
              <dd>{isValid ? formatNumber(count) + "개" : "—"}</dd>
            </dl>
            <div className="total" aria-live="polite">
              <b>{t("calc8")}</b>
              <strong className={gross > 99999999 ? "long" : ""}>
                {isValid ? (
                  <>
                    <Count value={gross} />
                    <small>원</small>
                  </>
                ) : (
                  "입력 중"
                )}
              </strong>
            </div>
            {detail && (
              <div className="margin">
                {cost !== "" && other !== "" && isValid ? (
                  <>
                    <p>
                      {t("material")} <b>{money(count * +cost)}</b>
                    </p>
                    <p>
                      {t("in4")}
                      <b>{money(+other)}</b>
                    </p>
                    <p>
                      {t("calc9")} <b>{money(net)}</b>
                    </p>
                    <p>
                      {t("calc10")}{" "}
                      <b>
                        {gross > 0
                          ? ((100 * net) / gross).toFixed(1) + "%"
                          : "산출 불가"}
                      </b>
                    </p>
                  </>
                ) : (
                  <p>{t("askCost")}</p>
                )}
              </div>
            )}
            <p className="calc-note">
              {detail ? t("costDisclaimer0") : t("costDisclaimer1")}
            </p>
            <button type="button" className="black action" onClick={apply}>
              <MessageCircle size={22} />
              {t("calc11")}
            </button>
          </div>
        </div>
        <Target key={generation} qty={qty} />
      </div>
    </section>
  );
}

function Case({ story }: { story: Content }) {
  const { t } = useAd();
  const { before, after } = story;

  return (
    <article className="store">
      <div className="footage">
        <Media
          src={story.file!}
          mimeType={story.mimeType}
          alt={story.store + " 매장"}
        />
      </div>
      <div>
        <h3>{story.store}</h3>
        <p>
          <MapPin size={18} />
          {story.address}
        </p>
        {story.quote && (
          <blockquote>
            “{story.quote}”
            <cite>
              {story.store} {t("case0")}
            </cite>
          </blockquote>
        )}
        {before != null && after != null && (
          <div className="comparison">
            <b>{t("case1")}</b>
            <p>
              {story.period1}
              <strong>{money(before)}</strong>
            </p>
            <p>
              {story.period2}
              <strong>{money(after)}</strong>
            </p>
            <p>
              {t("case2")}
              <strong>
                {after > before ? "+" : ""}
                {money(after - before)}
              </strong>
            </p>
            <small>{t("case3")}</small>
          </div>
        )}
      </div>
    </article>
  );
}

function formatTel(x: string) {
  const d = x.replace(/\D/g, "").slice(0, 11);
  return [d.slice(0, 3), d.slice(3, 7), d.slice(7)].filter(Boolean).join("-");
}

type Contact = {
  name: string;
  phone: string;
  sido: string;
  sigungu: string;
  agree: boolean;
};
const blank: Contact = { name: "", phone: "", sido: "", sigungu: "", agree: false };

function LeadFields({
  val,
  change,
  open,
  busy,
  err,
  compact = false,
}: {
  val: Contact;
  change: (v: Contact) => void;
  open: () => void;
  busy: boolean;
  err: string;
  compact?: boolean;
}) {
  const { t } = useAd();
  const sigunguOptions = getSigunguList(val.sido);

  const handleSidoChange = (nextSido: string) => {
    const list = getSigunguList(nextSido);
    const autoSigungu = list.length === 1 ? list[0] : "";
    change({ ...val, sido: nextSido, sigungu: autoSigungu });
  };

  return (
    <>
      <label className="entry name">
        <span>성함</span>
        <input
          name="name"
          aria-label="성함"
          placeholder={t("contactPlace0")}
          required
          maxLength={30}
          autoComplete="name"
          type="text"
          value={val.name}
          onChange={(e) => change({ ...val, name: e.target.value })}
        />
      </label>
      <label className="entry phone">
        <span>휴대폰 번호</span>
        <input
          name="phone"
          aria-label="휴대폰 번호"
          placeholder={compact ? t("contactPlace3") : t("contactPlace1")}
          required
          maxLength={13}
          autoComplete="tel"
          type="tel"
          inputMode="tel"
          pattern="01[016789]-[0-9]{3,4}-[0-9]{4}"
          title="010으로 시작하는 휴대폰 번호를 입력해 주세요."
          value={val.phone}
          onChange={(e) => change({ ...val, phone: formatTel(e.target.value) })}
        />
      </label>
      <div className="entry region">
        <span>매장 지역</span>
        <div className="region-selects">
          <select
            name="sido"
            aria-label="시·도 선택"
            required
            value={val.sido}
            data-empty={!val.sido ? "true" : undefined}
            onChange={(e) => handleSidoChange(e.target.value)}
          >
            <option value="">{compact ? "시·도" : "시·도 선택"}</option>
            {KOREA_REGIONS.map((r) => (
              <option key={r.sido} value={r.sido}>
                {compact ? r.short : r.sido}
              </option>
            ))}
          </select>
          <select
            name="sigungu"
            aria-label="시·군·구 선택"
            required
            disabled={!val.sido || val.sido === "세종특별자치시"}
            value={val.sigungu}
            data-empty={!val.sigungu ? "true" : undefined}
            onChange={(e) => change({ ...val, sigungu: e.target.value })}
          >
            <option value="">
              {!val.sido
                ? compact
                  ? "시·군·구"
                  : "시·도를 먼저 선택"
                : val.sido === "세종특별자치시"
                  ? "세종시 전체"
                  : compact
                    ? "시·군·구"
                    : "시·군·구 선택"}
            </option>
            {sigunguOptions.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="agree">
        <label>
          <input
            name="agree"
            required
            type="checkbox"
            checked={val.agree}
            onChange={(e) => change({ ...val, agree: e.target.checked })}
          />
          개인정보 수집·이용 동의{!compact && " (필수)"}
        </label>
        <button type="button" onClick={open}>
          보기
        </button>
      </div>
      <input type="hidden" name="website" value="" readOnly />
      {err && (
        <div className="error" role="alert">
          {err}
        </div>
      )}
      <button className="black action submit" type="submit" disabled={busy}>
        {busy ? "저장 중…" : compact ? t("submit1") : t("submit2")}
      </button>
    </>
  );
}

const slideData = [
  { id: "hero", file: "cinema", link: "sales" },
  { id: "hero2", file: "hero", link: "order" },
  { id: "hero3", file: "baked", link: "price" },
] as const;

function FlyingPies({ overlay }: { overlay: boolean }) {
  const { t, raw } = useAd();
  return (
    <div
      className={"airSpace" + (overlay ? " flyOver" : "")}
      aria-hidden="true"
    >
      <div className="sunPlate">
        <svg className="pieStamp" viewBox="0 0 500 500" fill="none">
          <defs>
            <path id="pieV4CrownPath" d="M 36 250 A 214 214 0 1 1 464 250" />
          </defs>
          <text
            fill="currentColor"
            textAnchor="middle"
            fontWeight="900"
            fontSize="23"
            letterSpacing="5"
          >
            <textPath href="#pieV4CrownPath" startOffset="50%">
              {t("curve")}
            </textPath>
          </text>
          <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M54 166 A214 214 0 0 1 84 115 M416 115 A214 214 0 0 1 446 166" />
          </g>
        </svg>
      </div>
      <div className="flyPiece farPie">
        <img
          alt=""
          src={`${V4_IMAGE_BASE}/${raw.flavour2}.webp`}
          {...({ fetchpriority: "high" } as Record<string, string>)}
        />
      </div>
      <div className="flyPiece nearPie">
        <img
          alt=""
          src={`${V4_IMAGE_BASE}/${raw.flavour1}.webp`}
          {...({ fetchpriority: "high" } as Record<string, string>)}
        />
      </div>
      <svg
        viewBox="0 0 600 520"
        className="pieSparks"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="6"
      >
        <path d="M107 132l-25 -31 M92 148l-38 -9 M128 118l-7 -27M497 355l30 6M485 373l27 20M473 389l8 20" />
        <path
          fill="currentColor"
          stroke="none"
          d="M525 55q3 32 27 33q-25 2-27 34q-3-31-27-34q24-1 27-33M562 32q2 17 15 18q-13 2-15 19q-1-17-15-19q14-1 15-18M67 400q2 26 24 28q-22 2-24 28q-2-26-23-28q21-3 23-28"
        />
      </svg>
    </div>
  );
}

function Hero({
  items,
  apply,
  start = 0,
  landingConfig,
}: {
  items: Materials;
  apply: () => void;
  start?: number;
  landingConfig?: PieV4LandingConfig;
}) {
  const { t, n, raw } = useAd();
  const phone = "tel:" + raw.tel.replace(/-/g, "");
  const slug = landingConfig?.slug || "landing-ad-v4";

  const navList = nav(t);
  const [index, setIndex] = useState(start);
  const [expanded, setExpanded] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [replay, setReplay] = useState(0);
  const touch = useRef<number | null>(null);

  useEffect(() => {
    setIndex(start);
  }, [start]);

  useEffect(() => {
    const scroll = () => setStuck(window.scrollY > 80);
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, []);

  const base = slideData[index];
  const actual = [n.qty * n.price * n.days, n.coffee + n.price, n.fee][index];
  const scaled = index !== 1 && actual >= 10000;
  const factor = scaled ? 10000 : 1;
  const current = {
    ...base,
    start: t("s" + index + "3"),
    amount: actual / factor,
    end: scaled ? "만 원" : "원",
    hint: t("s" + index + "0"),
    note: t("s" + index + "4"),
    cta: t("s" + index + "5"),
  };
  const flight = index === 0 && raw.fly === "on";
  const photo = !!items.hero?.file;
  const special = flight && !photo;
  const heading = [t("s" + index + "1"), t("s" + index + "2")];

  function turn(next: number) {
    setIndex((next + 3) % 3);
    pushDataLayer("slide_view", "첫 화면 " + (((next + 3) % 3) + 1), slug);
  }

  return (
    <>
      <div
        role="banner"
        className={
          "mast " +
          (stuck || expanded ? "solid " : "") +
          (expanded ? "expanded" : "")
        }
        onKeyDown={(e) => {
          if (e.key === "Escape") setExpanded(false);
        }}
      >
        <div className="mastInner">
          <button
            type="button"
            className="burger"
            aria-expanded={expanded}
            aria-controls="guide"
            onClick={() => setExpanded(!expanded)}
            aria-label={expanded ? "메뉴 닫기" : "메뉴 열기"}
          >
            {expanded ? <X /> : <Menu />}
          </button>
          <div id="guide" role="navigation" aria-label="창업 안내">
            {navList.map(([id, label]) => (
              <a key={id} href={"#" + id} onClick={() => setExpanded(false)}>
                {label}
              </a>
            ))}
          </div>
          <a
            className="wordmark"
            href="#top"
            onClick={() => setExpanded(false)}
          >
            <img src={`${V4_IMAGE_BASE}/logo.webp`} alt="120PIE COFFEE" />
          </a>
          <div className="calling">
            <a
              href={phone}
              onClick={() => trackPhoneClick(landingConfig)}
              aria-label={"전화 상담 " + raw.tel}
            >
              <Phone size={20} fill="currentColor" />
              <span>{raw.tel}</span>
            </a>
            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                apply();
              }}
            >
              {t("contacthead")}{" "}
            </button>
          </div>
        </div>
      </div>
      <section
        className={
          "stage frame" +
          index +
          (special ? " impact" : "") +
          (String(current.amount).length > 4 ? " bigTotal" : "") +
          (heading.some((s) => s.length > 9) ? " longLine" : "")
        }
        aria-label="120겹파이 샵인샵 안내"
        onTouchStart={(e) => {
          touch.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touch.current == null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 65) turn(index - Math.sign(dx));
          touch.current = null;
        }}
      >
        <div className="film" key={current.id}>
          <Media
            src={
              items[current.id]?.file || `${V4_IMAGE_BASE}/${current.file}.webp`
            }
            mimeType={items[current.id]?.mimeType}
            hero
            alt={
              special
                ? ""
                : [
                    "120겹 애플파이와 블루베리파이",
                    "애플파이와 아이스 아메리카노",
                    "오븐에서 구운 페이스트리",
                  ][index]
            }
          />
        </div>
        {flight && <FlyingPies key={"flight" + replay} overlay={photo} />}
        <div className="stageCopy" aria-live="polite" key={current.file}>
          <p className="pre">{current.hint}</p>
          <h1>
            {heading[0]} <span>{heading[1]}</span>
          </h1>
          <div className="mainFigure">
            <b>{current.start}</b>
            <strong>
              <Count value={current.amount} />
              <svg
                aria-hidden="true"
                viewBox="0 0 320 165"
                preserveAspectRatio="none"
              >
                <path
                  pathLength="1"
                  d="M247 16C153 -1 8 19 8 88C8 168 198 165 272 123C346 80 309 -14 133 22C92 29 69 32 44 48"
                />
              </svg>
            </strong>
            <b>{current.end}</b>
          </div>
          <p className="math">{current.note}</p>
        </div>
        {flight && (
          <button
            type="button"
            className={"replayPie" + (special ? "" : " photoReplay")}
            aria-label="파이 모션 다시 보기"
            title="파이 모션 다시 보기"
            onClick={() => setReplay((val) => val + 1)}
          >
            <RotateCcw size={21} />
          </button>
        )}
        <div className="stageBottom">
          <div className="change">
            <button
              type="button"
              aria-label="이전 배너"
              onClick={() => turn(index - 1)}
            >
              <ChevronLeft />
            </button>
            <span>0{index + 1}</span>
            <i>
              <u style={{ left: (index * 100) / 3 + "%" }} />
            </i>
            03
            <button
              type="button"
              aria-label="다음 배너"
              onClick={() => turn(index + 1)}
            >
              <ChevronRight />
            </button>
          </div>
          <a className="jump" href={"#" + current.link}>
            {index === 0 ? <Calculator size={20} /> : <ReceiptText size={20} />}
            {current.cta}
          </a>
        </div>
      </section>
      {stuck && (
        <a href="#top" className="goTop" aria-label="맨 위로">
          TOP
        </a>
      )}
    </>
  );
}

const scenes = (t: Translate) =>
  [
    [
      "meal0",
      t("scene0tm"),
      t("scene0h"),
      t("scene0m"),
      t("scene0label"),
      t("scene0desc"),
    ],
    [
      "meal1",
      t("scene1tm"),
      t("scene1h"),
      t("scene1m"),
      t("scene1label"),
      t("scene1desc"),
    ],
    [
      "meal2",
      t("scene2tm"),
      t("scene2h"),
      t("scene2m"),
      t("scene2label"),
      t("scene2desc"),
    ],
  ] as const;

function Day({ items }: { items: Materials }) {
  const { t } = useAd();
  return (
    <section className="day" id="day">
      <div className="intro">
        <p className="brow">{t("dayTag")}</p>
        <h2>
          {t("dayTitle")}
          <br />
          <em>{t("dayTheme")}</em>
        </h2>
      </div>
      <div className="triptych">
        {scenes(t).map(([key, ampm, h, m, label, text]) => (
          <article
            key={key}
            className={
              isMovie(items[key]?.file, items[key]?.mimeType) ? "clip" : ""
            }
          >
            <Media
              src={items[key]?.file || `${V4_IMAGE_BASE}/${key}.webp`}
              mimeType={items[key]?.mimeType}
              alt={label}
            />
            <div className="clock">
              {ampm}{" "}
              <b>
                {h}
                <i>:</i>
                {m}
              </b>
            </div>
            <div className="occasion">
              <h3>{label}</h3>
              <p>{text}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Ticket() {
  const { t, n, raw } = useAd();
  const [size, set] = useState(1);
  const amount = n.coffee + n.price * size;

  return (
    <section className="order" id="order">
      <div className="inside orderIn">
        <div>
          <p className="brow">{t("tickettop")}</p>
          <h2>
            {t("tickettitle")}
            <br />
            {t("ticketask")} <em>{t("ticketamt")}</em>
          </h2>
          <p className="lead">
            {t("ticketbuy")}
            <br />
            {t("ticketmore")}
          </p>
          <div className="choice">
            {[0, 1, 2, 4].map((val) => (
              <button
                type="button"
                key={val}
                aria-pressed={val === size}
                onClick={() => set(val)}
              >
                {val === 0 ? t("ticketOnly") : "+" + val + "개"}
              </button>
            ))}
          </div>
        </div>
        <div className="ticketWrap">
          <div className="ticket" aria-live="polite">
            <div className="ticketTop">
              <img src={`${V4_IMAGE_BASE}/seal.webp`} alt="120PIE" />
              <span>{t("ticketpaper")}</span>
            </div>
            <dl>
              <dt>{t("ticketitem")}</dt>
              <dd>{money(n.coffee)}</dd>
              <dt>
                {t("ticketpie")} {size}
              </dt>
              <dd>{money(n.price * size)}</dd>
            </dl>
            <div>
              <span>{t("ticketsum")}</span>
              <b key={size}>
                <Count value={amount} unit="원" />
              </b>
            </div>
            <p>
              {size
                ? t("ticketPlus").replace("{추가금액}", money(n.price * size))
                : t("ticketZero")}
            </p>
          </div>
        </div>
      </div>
      <p className="annotation">
        <a target="_blank" rel="noreferrer" href={raw.priceLink}>
          {t("ticketsource")}
        </a>{" "}
        {t("ticketref")} <br className="small" />
        {t("ticketvar")}
      </p>
    </section>
  );
}

function Ranking({ cases, apply }: { cases: Content[]; apply: () => void }) {
  const { t, n, raw } = useAd();
  const records = rankRows(raw);
  const months = Array.from(new Set(records.map((r) => r[2])))
    .sort()
    .reverse();
  const [month, filter] = useState("");

  return (
    <section className="records" id="cases">
      <div className="inside">
        <div className="recordLayout">
          <div className="recordCopy">
            <p className="brow">{t("rankintro")}</p>
            <h2>
              {t("rankname")}
              <br />
              <strong>
                <Count value={n.stores} />
              </strong>
              {t("rankend")}
            </h2>
            <p className="lead">
              {t("rankdesc")}
              <br />
              {t("rankdesc2")}
            </p>
            <button type="button" className="sunBtn" onClick={apply}>
              <MessageCircle size={22} />
              {t("rankask")}
            </button>
          </div>
          <div className="ranking">
            <h3>
              {t("rankchart")} <b>{t("rankCount")}</b>
            </h3>
            <div className="filter">
              {["", ...months].map((mKey) => (
                <button
                  type="button"
                  aria-pressed={month === mKey}
                  onClick={() => filter(mKey)}
                  key={mKey}
                >
                  {mKey
                    ? mKey.slice(0, 4) + "년 " + Number(mKey.slice(-2)) + "월"
                    : t("allMonths")}
                </button>
              ))}
            </div>
            <ol aria-live="polite" key={month}>
              {records.map(([store, value, m], i) =>
                !month || month === m ? (
                  <li key={i}>
                    <b>{("0" + (i + 1)).slice(-2)}</b>
                    <span>{store}</span>
                    <small>{Number(m.slice(-2))}월</small>
                    <strong>
                      <Count value={value} unit="원" />
                    </strong>
                    <i
                      style={{
                        width: (100 * value) / Math.max(1, records[0][1]) + "%",
                      }}
                    />
                  </li>
                ) : null,
              )}
            </ol>
          </div>
        </div>
        <div className="rankNote">
          <a href={raw.homeLink} rel="noreferrer" target="_blank">
            {t("ranklink")}
          </a>
          {t("rankNote")}
        </div>
        {cases.length > 0 && (
          <div className="storyList">
            <p className="brow">{t("rankstories")}</p>
            <h2>
              {t("ranksay")}
              <br />
              {t("rankstory")}
            </h2>
            {cases.map((s, i) => (
              <Case story={s} key={i} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Selection({ items }: { items: Materials }) {
  const { t, n, raw } = useAd();
  const [type, change] = useState(0);

  return (
    <section className="variety" id="product">
      <div className="inside">
        <p className="brow">{t("menutag")}</p>
        <h2>
          {t("menutop")}{" "}
          <em>
            <Count value={n.layers} />
            {t("layerSuffix")}
          </em>{" "}
          {t("menuAfter")}
          <br />
          {t("menuline")}
        </h2>
        <p className="lead">
          {t("menudesc")}
          <br className="small" /> {t("menudesc2")}
        </p>
        <div className="typeTabs">
          {[t("category0"), t("category1"), t("category2")].map((label, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={type === i}
              onClick={() => change(i)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="lineup" aria-live="polite" key={type}>
          {menu.slice(type * 6, type * 6 + 6).map((m) => (
            <article key={m.id}>
              <div
                className={"flavour" + (items[m.id]?.file ? " replace" : "")}
              >
                <Media
                  src={items[m.id]?.file || `${V4_IMAGE_BASE}/${m.id}.webp`}
                  mimeType={items[m.id]?.mimeType}
                  alt={t("menu_" + m.id)}
                />
              </div>
              <h3>{t("menu_" + m.id)}</h3>
              <p>{t("note_" + m.id)}</p>
            </article>
          ))}
        </div>
        <p className="annotation">{t("menuNote")}</p>
      </div>
      <div
        className="appleReview"
        style={
          items.reviewPhoto?.file
            ? ({
                "--photo": 'url("' + items.reviewPhoto.file + '")',
              } as CSSProperties)
            : undefined
        }
      >
        <div className="inside">
          <p className="brow">{t("menureview")}</p>
          <blockquote>
            {t("menuquote")}
            <br />
            {t("menuquote2")}
          </blockquote>
          <a target="_blank" rel="noreferrer" href={raw.reviewLink}>
            {t("menulink")}{" "}
          </a>
        </div>
      </div>
    </section>
  );
}

const taskList = (t: Translate) =>
  [
    ["machine", t("prep1_1"), t("prep1_2"), t("prep1_3")],
    ["bake", t("prep2_1"), t("prep2_2"), t("prep2_3")],
    ["wrap", t("prep3_1"), t("prep3_2"), t("prep3_3")],
    ["box", t("prep4_1"), t("prep4_2"), t("prep4_3")],
  ] as const;

function Prep({ items, apply }: { items: Materials; apply: () => void }) {
  const { t, n } = useAd();
  const [index, set] = useState(0);
  const [k, label, title, copy] = taskList(t)[index];

  return (
    <section className="operations" id="how">
      <div className="inside">
        <p className="brow">{t("howtag")}</p>
        <h2>
          {t("howtitle")}
          <br />
          <em>{t("howtheme")}</em>
        </h2>
        <div className="typeTabs prepTabs">
          {taskList(t).map((item, i) => (
            <button
              type="button"
              key={item[0]}
              aria-pressed={i === index}
              onClick={() => set(i)}
            >
              {item[1]}
            </button>
          ))}
        </div>
        <div className="showHow" key={k}>
          <div className={"station " + k}>
            <Media
              src={items[k]?.file || `${V4_IMAGE_BASE}/${k}.webp`}
              mimeType={items[k]?.mimeType}
              alt={label}
            />
          </div>
          <div className="howCopy">
            <b>STEP 0{index + 1}</b>
            <h3>{title}</h3>
            <p>{copy}</p>
            <div className="howControls">
              <button
                type="button"
                aria-label="이전 운영 단계"
                onClick={() => set((index + 3) % 4)}
              >
                <ChevronLeft />
              </button>
              <span>{index + 1} / 4</span>
              <button
                type="button"
                aria-label="다음 운영 단계"
                onClick={() => set((index + 1) % 4)}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
        </div>
        <div className="checkSite">
          <h3>{t("howsetup")}</h3>
          <div>
            {[
              [t("spec0"), "60cm 이상"],
              [t("spec1"), "220V"],
              [t("spec2"), t("freezer")],
            ].map(([text, main]) => (
              <div key={text}>
                {text}
                <b>
                  {main === "60cm 이상" ? (
                    <Count value={n.width} unit="cm 이상" />
                  ) : main === "220V" ? (
                    <Count value={n.volts} unit="V" />
                  ) : (
                    main
                  )}
                </b>
              </div>
            ))}
          </div>
          <p>{t("hownote")}</p>
          <button type="button" className="textLink" onClick={apply}>
            {t("howcta")}{" "}
          </button>
        </div>
      </div>
    </section>
  );
}

const help = (t: Translate) =>
  [
    [t("support1_1"), t("support1_2")],
    [t("support2_1"), t("support2_2")],
    [t("support3_1"), t("support3_2")],
  ] as const;

function Support({ items }: { items: Materials }) {
  const { t } = useAd();
  return (
    <section id="support" className="boost">
      <div className="inside">
        <p className="brow">{t("helptag")}</p>
        <h2>
          {t("helptitle")}
          <br />
          <em>{t("helptheme")}</em>
        </h2>
        <div className="helpLayout">
          <div className="helpPhoto">
            <Media
              src={items.takeout?.file || `${V4_IMAGE_BASE}/takeout.webp`}
              mimeType={items.takeout?.mimeType}
              alt="실제 120겹파이 낱개 포장과 박스, 커피 세트"
            />
          </div>
          <div>
            {help(t).map(([a, b], i) => (
              <article key={i}>
                <h3>
                  <b>0{i + 1}</b>
                  {a}
                </h3>
                <p>{b}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const bundleList = (t: Translate) =>
  [
    [t("pack1_1"), t("pack1_2")],
    [t("pack2_1"), t("pack2_2")],
    [t("pack3_1"), t("pack3_2")],
    [t("pack4_1"), t("pack4_2")],
    [t("pack5_1"), t("pack5_2")],
  ] as const;

function Investment({ apply }: { apply: () => void }) {
  const { t, n, raw } = useAd();
  return (
    <section className="investment" id="price">
      <div className="inside">
        <p className="brow">{t("investtag")}</p>
        <h2>
          {t("investtitle")}
          <br className="small" /> <em>{t("investask")}</em>
        </h2>
        <div className="prices">
          <div>
            <p>{t("investoffer")}</p>
            <strong>
              <Count value={n.fee / 10000} />만 원
            </strong>
            <p>{t("investvat")}</p>
          </div>
          <div>
            <p>{t("investcard")}</p>
            <strong>
              {t("perMonth")} <Count value={n.pay / 10000} />만 원
            </strong>
            <p>{t("investTerm")}</p>
          </div>
        </div>
        <table className="packageTable">
          <caption>{t("investtable")}</caption>
          <tbody>
            {bundleList(t).map(([h, desc], i) => (
              <tr key={i}>
                <th scope="row">{h}</th>
                <td>{desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="annotation">
          <a href={raw.homeLink} target="_blank" rel="noreferrer">
            {t("investref")}
          </a>{" "}
          {t("investNote")}
        </p>
        <button type="button" className="sunBtn" onClick={apply}>
          <ReceiptText size={22} />
          {t("investcta")}
        </button>
      </div>
    </section>
  );
}

const steps = (t: Translate) =>
  [
    [MessageCircle, t("step1_1"), t("step1_2")],
    [MapPin, t("step2_1"), t("step2_2")],
    [ReceiptText, t("step3_1"), t("step3_2")],
    [ChefHat, t("step4_1"), t("step4_2")],
    [Store, t("step5_1"), t("step5_2")],
  ] as const;

const questions = (t: Translate) =>
  [
    [t("faq1_1"), t("faq1_2")],
    [t("faq2_1"), t("faq2_2")],
    [t("faq3_1"), t("faq3_2")],
    [t("faq4_1"), t("faq4_2")],
    [t("faq5_1"), t("faq5_2")],
    [t("faq6_1"), t("faq6_2")],
  ] as const;

function FinalSteps({ items, apply }: { items: Materials; apply: () => void }) {
  const { t } = useAd();
  return (
    <>
      <section id="steps" className="pathway">
        <div className="inside">
          <p className="brow">{t("stepTag")}</p>
          <h2>
            {t("stepTitle")} <em>{t("stepHot")}</em>
          </h2>
          <ol>
            {steps(t).map(([Icon, key, d], i) => (
              <li key={i}>
                <div>
                  <Icon size={40} strokeWidth={1.75} />
                </div>
                <section>
                  <b>STEP 0{i + 1}</b>
                  <h3>{key}</h3>
                  <p>{d}</p>
                </section>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="answers" id="faq">
        <div className="inside">
          <h2>{t("faqTitle")}</h2>
          <div>
            {questions(t).map(([q, a], i) => (
              <details key={i} name="faq">
                <summary>
                  <b>Q</b>
                  <span>{q}</span>
                  <Plus />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <section
        id="last"
        className="lastAsk"
        style={
          items.closingPhoto?.file
            ? ({
                "--photo": 'url("' + items.closingPhoto.file + '")',
              } as CSSProperties)
            : undefined
        }
      >
        <div className="inside">
          <p className="brow">{t("contactarea")}</p>
          <h2>
            {t("contacttitle")}
            <br />
            {t("contactcta")}
          </h2>
          <p className="lead">
            {t("contactdesc")}
            <br className="small" /> {t("contactdesc2")}
          </p>
          <button type="button" className="sunBtn" onClick={apply}>
            <MessageCircle size={22} />
            {t("contactbutton")}
          </button>
        </div>
      </section>
    </>
  );
}

export default function PieV4LandingClient({
  initial,
  preview = false,
  banner = 0,
  media,
  landingConfig,
}: {
  initial?: Edits;
  preview?: boolean;
  banner?: number;
  media?: Materials;
  landingConfig?: PieV4LandingConfig;
}) {
  const configKey = (landingConfig?.slug || "landing-ad-v4").toLowerCase();
  const remoteConfig = useQuery(
    api.pieV4.getPublicConfig,
    preview ? "skip" : { configKey },
  );

  const effectiveEdits = useMemo<Edits>(() => {
    if (preview) return initial || {};
    if (initial && !remoteConfig?.copy?.current) return initial;
    if (!remoteConfig?.copy?.current) return {};
    try {
      return JSON.parse(remoteConfig.copy.current) || {};
    } catch {
      return {};
    }
  }, [preview, initial, remoteConfig?.copy?.current]);

  const effectiveMedia = useMemo<Materials>(() => {
    if (preview) return media || {};
    return (remoteConfig?.media as Materials) || media || {};
  }, [preview, media, remoteConfig?.media]);

  const ad = useMemo(() => campaign(effectiveEdits), [effectiveEdits]);

  return (
    <div className="pie-v4-app">
      <AdContext.Provider value={ad}>
        <MainLanding
          preview={preview}
          banner={banner}
          items={effectiveMedia}
          landingConfig={landingConfig}
        />
      </AdContext.Provider>
    </div>
  );
}

function MainLanding({
  preview,
  banner,
  items,
  landingConfig,
}: {
  preview: boolean;
  banner: number;
  items: Materials;
  landingConfig?: PieV4LandingConfig;
}) {
  const { t, raw } = useAd();
  const phone = "tel:" + raw.tel.replace(/-/g, "");
  const slug = landingConfig?.slug || "landing-ad-v4";

  useCampaignMotion();

  const [val, setVal] = useState(blank);
  const [source, setSource] = useState("고정바");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const terms = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);

  const cases = [items.store, items.store2, items.store3].filter(
    (x): x is Content => !!x?.file,
  );

  useEffect(() => {
    if (!preview) pushDataLayer("landing_view", "첫 화면", slug);
  }, [preview, slug]);

  function contact(where: string) {
    setSource(where);
    setErr("");
    setDone("");
    modal.current?.showModal();
    pushDataLayer("consult_open", where, slug);
  }

  function edit(v: Contact) {
    if (!busy) {
      setVal(v);
      setErr("");
    }
  }

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (preview) {
      setErr("미리보기에서는 상담을 접수하지 않습니다.");
      return;
    }
    if (lock.current) return;
    const cleanPhone = val.phone.replace(/\D/g, "");
    const regionValue = formatRegionValue(val.sido, val.sigungu);
    if (
      !val.name.trim() ||
      !regionValue ||
      !/^01[016789]\d{7,8}$/.test(cleanPhone) ||
      !val.agree
    ) {
      setErr("성함, 휴대폰 번호, 시·도/시·군·구와 동의를 확인해 주세요.");
      return;
    }

    const place = modal.current?.open ? source : "고정바";
    const params = new URLSearchParams(window.location.search);
    const utmSource =
      params.get("utm_source") || params.get("source") || landingConfig?.utmSource;
    const utmMedium = params.get("utm_medium") || landingConfig?.utmMedium;
    const utmCampaign = params.get("utm_campaign") || landingConfig?.utmCampaign;

    lock.current = true;
    setBusy(true);
    setErr("");

    try {
      const r = await fetch("/api/ad-inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: val.name.trim(),
          phone: val.phone,
          region: regionValue,
          type: `120겹파이 샵인샵 v4 (${place})`,
          consent: val.agree,
          landingSlug: slug,
          landingTitle: landingConfig?.title || "120겹파이 샵인샵 광고 랜딩 v4",
          adChannel: landingConfig?.channel,
          utmSource: utmSource || undefined,
          utmMedium: utmMedium || undefined,
          utmCampaign: utmCampaign || undefined,
          path: window.location.pathname,
          referrer: document.referrer || "direct",
        }),
      });
      const data = (await r.json().catch(() => ({}))) as {
        success?: boolean;
        code?: string;
        message?: string;
      };

      if (r.status === 409 || data.code === "DUPLICATE_SUBMISSION") {
        setDone(t("dup"));
        setVal(blank);
        if (!modal.current?.open) modal.current?.showModal();
        return;
      }

      if (!r.ok || !data.success) {
        throw new Error(
          data.message || "신청을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",
        );
      }

      pushDataLayer("generate_lead", place, slug);
      setDone(t("saved"));
      setVal(blank);
      if (!modal.current?.open) modal.current?.showModal();
    } catch (error) {
      setErr(
        error instanceof Error && /[가-힣]/.test(error.message)
          ? error.message
          : "접수가 확인되지 않았습니다. 다시 시도하거나 " +
              raw.tel +
              "로 전화해 주세요.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  const formProps = {
    val,
    change: edit,
    busy,
    open: () => terms.current?.showModal(),
    err,
  };

  return (
    <>
      <main id="top">
        <Hero
          start={banner}
          items={items}
          apply={() => contact("첫 화면")}
          landingConfig={landingConfig}
        />
        <Day items={items} />
        <Ticket />
        <Ranking cases={cases} apply={() => contact("매장 사례")} />
        <Selection items={items} />
        <Prep items={items} apply={() => contact("운영 방법")} />
        <Support items={items} />
        <Sales apply={() => contact("매출 계산기")} slug={slug} />
        <Investment apply={() => contact("도입 비용")} />
        <FinalSteps items={items} apply={() => contact("하단 상담")} />
      </main>
      <footer>
        <div className="inside">
          <img src={`${V4_IMAGE_BASE}/logo.webp`} alt="120PIE COFFEE" />
          <p>㈜고우웰라이프 ㅣ 대표 이사근 ㅣ 사업자등록번호 787-88-00444</p>
          <p>
            <a href={phone} onClick={() => trackPhoneClick(landingConfig)}>
              {raw.tel}
            </a>{" "}
            ㅣ 120piecoffee@gmail.com
          </p>
          <button type="button" onClick={formProps.open}>
            개인정보 수집·이용 안내
          </button>
        </div>
      </footer>
      <aside className="dock">
        <div className="wide">
          <div className="dock-title">
            <MessageCircle size={31} strokeWidth={2.6} />
            {t("contactdock")}
          </div>
          <form onSubmit={send} className="dock-form">
            <LeadFields {...formProps} compact />
          </form>
          <div className="quick">
            <a href={phone} onClick={() => trackPhoneClick(landingConfig)}>
              <Phone size={22} fill="currentColor" />
              {t("contactcall")}
            </a>
            <button
              type="button"
              className="black action"
              onClick={() => contact("모바일")}
            >
              <MessageCircle size={23} />
              {t("contactquick")}
            </button>
          </div>
        </div>
      </aside>
      <dialog
        ref={modal}
        className="popup"
        aria-label="샵인샵 상담 신청"
        onClose={() => {
          setDone("");
          setErr("");
        }}
      >
        <button
          type="button"
          className="close"
          aria-label="닫기"
          onClick={() => modal.current?.close()}
        >
          <X />
        </button>
        {done ? (
          <div className="success">
            <CircleCheck size={55} />
            <h3>{done}</h3>
            <p>{t("contactthanks")}</p>
            <button
              type="button"
              className="action black"
              onClick={() => modal.current?.close()}
            >
              확인
            </button>
          </div>
        ) : (
          <>
            <h3>{t("contactmodal")}</h3>
            <p>{t("contacttext")}</p>
            <form onSubmit={send}>
              <LeadFields {...formProps} />
            </form>
          </>
        )}
      </dialog>
      <dialog
        className="popup terms"
        aria-label="개인정보 수집 및 이용"
        ref={terms}
      >
        <button
          type="button"
          className="close"
          aria-label="안내 닫기"
          onClick={() => terms.current?.close()}
        >
          <X />
        </button>
        <h3>개인정보 수집·이용</h3>
        <dl>
          <dt>수집 주체</dt>
          <dd>㈜고우웰라이프</dd>
          <dt>수집 항목</dt>
          <dd>성함, 휴대폰 번호, 매장 지역</dd>
          <dt>이용 목적</dt>
          <dd>샵인샵 도입 상담 및 안내</dd>
          <dt>보유 기간</dt>
          <dd>상담 목적 달성 시 파기</dd>
        </dl>
        <p>
          동의를 거부할 수 있으며, 거부하시면 온라인 상담 신청이 어렵습니다.
        </p>
        <button
          type="button"
          className="action black"
          onClick={() => terms.current?.close()}
        >
          확인
        </button>
      </dialog>
    </>
  );
}
