/** Pure mapping and fixed-origin reader. Nothing in this module is a public Convex endpoint. */
export type Settings = {
  version: string; token: string; form: string; ads: string[]; regionKey: string;
  start: number; end: number; live: boolean; probe: string;
};
type Env = Record<string, string | undefined>;
const DAY = 86400000;
const digits = (s: unknown): s is string => typeof s === "string" && /^\d{1,32}$/.test(s);
const parseTime = (s: unknown) => typeof s === "string" &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?(Z|[+-]\d\d:?\d\d)$/.test(s) ? Date.parse(s) : NaN;
export function config(e: Env, now: number): Settings | null {
  const mode = e.PIE_META_MODE;
  if (mode !== "check" && mode !== "live" && mode !== "probe") return null;
  const version = e.PIE_META_GRAPH_VERSION || "";
  const token = e.PIE_META_PAGE_TOKEN?.trim() || "";
  const form = e.PIE_META_FORM_ID || "";
  const probe = mode === "probe" ? e.PIE_META_TEST_LEAD_ID || "" : "";
  const ads = (e.PIE_META_AD_IDS || "").split(",").map(s => s.trim());
  const regionKey = e.PIE_META_REGION_KEY?.trim() || "";
  const start = parseTime(e.PIE_META_START);
  const end = parseTime(e.PIE_META_END);
  if (!/^v\d{1,3}\.\d$/.test(version) || !token || !digits(form) || (mode === "probe" ? !digits(probe) : !ads.every(digits))
      || !regionKey || ["full_name","phone_number"].includes(regionKey) ||
      !Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 5 * DAY) {
    throw Error("PIE_META_CONFIG");
  }
  // Late retrieval is allowed for 24h. Submission time remains restricted to the actual flight.
  if (now < start || now >= end + DAY) return null;
  if (mode === "probe" && (end-start > 3600000 || now >= end)) return null;
  if (mode === "live" && e.PIE_META_ADMIN_ACCESS_VERIFIED !== "yes") throw Error("PIE_META_ADMIN_ACCESS");
  return {version, token, form, ads, regionKey, start, end, live:mode === "live", probe};
}
export function phoneKR(value: string) {
  let p = value.replace(/[\s().-]/g, "");
  if (/^\+?82/.test(p)) p = "0" + p.replace(/^\+?820?/, "");
  if (!/^(010\d{8}|01[16789]\d{7,8})$/.test(p)) return "";
  return p.slice(0,3) + "-" + p.slice(3,-4) + "-" + p.slice(-4);
}
type Row = { id?: unknown; ad_id?: unknown; form_id?: unknown; created_time?: unknown; field_data?: unknown };
export type Lead = { key:string; name:string; phone:string; region:string; regDate:string; expires:number; probe:boolean };
function field(fields: unknown, key: string, max: number): string {
  if (!Array.isArray(fields)) return "";
  const hit = fields.filter(x=>x?.name === key);
  if (hit.length !== 1 || !Array.isArray(hit[0].values) || hit[0].values.length !== 1) return "";
  const s = hit[0].values[0];
  if (typeof s !== "string" || s.length > max || /[\x00-\x1f<>]/.test(s) || /^[=+@-]/.test(s.trim()) && key !== "phone_number") return "";
  return s.trim();
}
export function mapLead(r: Row, c: Settings): Lead | "invalid" | "excluded" {
  if (!r || !digits(r.id) || !digits(r.form_id)) return "invalid";
  if (r.form_id !== c.form) return "excluded";
  if (c.probe) {
    // Meta's official test leads are organic. Match one known test ID only.
    if (r.ad_id || r.id !== c.probe) return "excluded";
  } else if (!digits(r.ad_id) || !c.ads.includes(r.ad_id)) return "excluded";
  const when = parseTime(r.created_time);
  if (!Number.isFinite(when)) return "invalid";
  if (when < c.start || when >= c.end) return "excluded";
  const name = field(r.field_data,"full_name",60);
  const phone = phoneKR(field(r.field_data,"phone_number",40));
  const region = field(r.field_data,c.regionKey,80);
  if (c.probe) {
    // Persist ONLY fixed synthetic values. Refuse a real lead or an unrelated form.
    if (name !== "파이연동시험" || phone !== "010-0000-0000" || region !== "연동시험") return "invalid";
  } else if (name === "파이연동시험" || phone === "010-0000-0000") return "excluded";
  if (!name || !phone || !region) return "invalid";
  return {
    probe: Boolean(c.probe), key: c.form + "." + r.id, name, phone, region,
    regDate: new Date(when+9*3600000).toISOString().slice(0,10),
    expires: c.end + 2*DAY,
  };
}
export function toInquiry(x: Lead) {
  return {
    name:x.name, phone:x.phone, existingStoreName:x.region, regDate:x.regDate,
    storeType:"120겹파이 샵인샵 (인스타 리드폼)", status:x.probe ? "보류" : "대기",
    message:x.probe ? "[연동시험] 고객 아님 · 연락 금지" : "[인스타 리드폼] 120겹파이 샵인샵 도입 상담 · 희망 지역 " + x.region,
    adChannel:"instagram", utmSource:"instagram", utmMedium:"instant_form",
    utmCampaign:x.probe ? "pie_ig_test" : "pie_ig_1231_form"
    // Never set landingSlug. These did not convert on the website.
  };
}
export async function sync(c: Settings, save:(x:Lead)=>Promise<boolean>, get:typeof fetch=fetch) {
  const counts = {checked:0, invalid:0, excluded:0, eligible:0, created:0, repeated:0};
  let cursor = "";
  const seen = new Set<string>();
  for (let n=0; n<20; n++) {
    const url = new URL("https://graph.facebook.com/"+c.version+"/"+c.form+"/leads");
    url.searchParams.set("fields","created_time,id,form_id,ad_id,field_data");
    url.searchParams.set("limit","100");
    if (cursor) url.searchParams.set("after",cursor);
    const res = await get(url.toString(),{headers:{Authorization:"Bearer "+c.token},redirect:"error"})
      .catch(()=>{throw Error("PIE_META_NETWORK")});
    if (!res.ok) throw Error("PIE_META_HTTP_" + res.status);
    const page = await res.json().catch(()=>null);
    if (page?.error || !Array.isArray(page?.data)) throw Error("PIE_META_RESPONSE");
    for (const r of page.data) {
      counts.checked++;
      const x = mapLead(r,c);
      if (typeof x === "string") { counts[x]++; continue; }
      counts.eligible++;
      if (c.live || c.probe) {
        if (await save(x)) counts.created++;
        else counts.repeated++;
      }
    }
    if (!page.paging?.next) return counts;
    // Never request paging.next, which may contain credentials or a different host.
    cursor = page.paging?.cursors?.after;
    if (typeof cursor !== "string" || !cursor || seen.has(cursor)) throw Error("PIE_META_CURSOR");
    seen.add(cursor);
  }
  throw Error("PIE_META_LIMIT");
}
