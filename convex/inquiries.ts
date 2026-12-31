import { internalMutation, query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";

// The private browser cookie never appears in the approval request.
// Issue grants only through the authenticated Convex dashboard (internal).
async function device(ctx: any, token?: string) {
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const digest = Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
  return await ctx.db.query("pieHqSessions")
    .withIndex("by_digest", (q:any) => q.eq("digest", digest)).unique();
}

export const approveDevice = internalMutation({
  args: { digest: v.string() },
  handler: async (ctx, {digest}) => {
    if (!/^[0-9a-f]{64}$/.test(digest)) throw Error("Invalid device identifier");
    const now = Date.now();
    const expired = await ctx.db.query("pieHqSessions")
      .withIndex("by_expiry", q=>q.lte("expiresAt", now)).take(50);
    for (const old of expired) await ctx.db.delete(old._id);
    const existing = await ctx.db.query("pieHqSessions")
      .withIndex("by_digest", q=>q.eq("digest",digest)).unique();
    if (existing) return {expiresAt:existing.expiresAt};
    const expiresAt = now + 7 * 86400000;
    await ctx.db.insert("pieHqSessions", {digest, expiresAt});
    return {expiresAt};
  },
});

export const revokeDevice = internalMutation({
  args: {digest: v.string()},
  handler: async (ctx, {digest}) => {
    const grant = await ctx.db.query("pieHqSessions")
      .withIndex("by_digest", q=>q.eq("digest",digest)).unique();
    if (grant) await ctx.db.delete(grant._id);
  },
});

export const signOut = mutation({
  args: {hqToken: v.string()},
  handler: async (ctx, {hqToken}) => {
    const grant = await device(ctx, hqToken);
    if (grant) await ctx.db.delete(grant._id);
  },
});

async function authorized(ctx: any, token?: string) {
  const grant = await device(ctx, token);
  return !!grant && grant.expiresAt > Date.now();
}

export const list = query({
  args: {hqToken:v.optional(v.string())},
  handler: async (ctx: any, {hqToken}) => {
    const grant = await device(ctx, hqToken);
    if (!grant || grant.expiresAt <= Date.now()) return null;
    return {expiresAt:grant.expiresAt, rows:await ctx.db.query("inquiries").collect()};
  },
});

// 파트너별 본인 귀속 상담 내역 조회
export const listByPartner = query({
  args: { partnerId: v.string() },
  handler: async (ctx: any, args: { partnerId: string }) => {
    if (!args.partnerId.trim()) return [];
    const list = await ctx.db
      .query("inquiries")
      .withIndex("by_partner_id", (q: any) => q.eq("partnerId", args.partnerId))
      .collect();
    return list.sort(
      (a: any, b: any) =>
        b.regDate.localeCompare(a.regDate) || (b._creationTime || 0) - (a._creationTime || 0)
    );
  },
});

export const add = mutation({
  args: {
    name: v.string(),
    phone: v.string(),
    storeType: v.string(),
    existingStoreName: v.optional(v.string()),
    message: v.optional(v.string()),
    regDate: v.string(),
    partnerId: v.optional(v.string()),
    partnerName: v.optional(v.string()),
    partnerCompany: v.optional(v.string()),
    status: v.optional(v.string()),
    partnerMemo: v.optional(v.string()),
    landingSlug: v.optional(v.string()),
    landingTitle: v.optional(v.string()),
    adChannel: v.optional(v.string()),
    utmSource: v.optional(v.string()),
    utmMedium: v.optional(v.string()),
    utmCampaign: v.optional(v.string()),
  },
  handler: async (ctx: any, args: any) => {
    let pName = args.partnerName;
    let pCompany = args.partnerCompany;

    // partnerId가 있는데 partnerName이 전달되지 않은 경우 DB에서 자동 조회 매핑
    if (args.partnerId && (!pName || !pCompany)) {
      const partner = await ctx.db
        .query("partners")
        .withIndex("by_partner_id", (q: any) => q.eq("id", args.partnerId))
        .first();
      if (partner) {
        pName = pName || partner.name;
        pCompany = pCompany || partner.companyName;
      }
    }

    const doc = {
      name: args.name,
      phone: args.phone,
      storeType: args.storeType,
      existingStoreName: args.existingStoreName,
      message: args.message,
      regDate: args.regDate,
      partnerId: args.partnerId || undefined,
      partnerName: pName || undefined,
      partnerCompany: pCompany || undefined,
      status: args.status || "대기",
      partnerMemo: args.partnerMemo || undefined,
      landingSlug: args.landingSlug || undefined,
      landingTitle: args.landingTitle || undefined,
      adChannel: args.adChannel || undefined,
      utmSource: args.utmSource || undefined,
      utmMedium: args.utmMedium || undefined,
      utmCampaign: args.utmCampaign || undefined,
    };

    const id = await ctx.db.insert("inquiries", doc);

    // 디스코드 알림 발송 (파트너 및 광고 랜딩 유입 여부 표기)
    const discordMessage = [
      args.message || "",
      args.landingSlug
        ? `\n[유입 랜딩: ${args.landingTitle ? `${args.landingTitle} ` : ""}(/${args.landingSlug === "landing-ad" ? "landing-ad" : `l/${args.landingSlug}`})${args.adChannel ? ` · 채널: ${args.adChannel}` : ""}]`
        : "",
      args.partnerId
        ? `\n[유치 파트너: ${pName || args.partnerId}${pCompany ? ` (${pCompany})` : ""} - 전용 분양 사이트 접수]`
        : "",
    ]
      .join("")
      .trim();

    await ctx.scheduler.runAfter(0, internal.discord.notifyConsultation, {
      name: args.name,
      phone: args.phone,
      storeType: args.storeType,
      existingStoreName: args.existingStoreName,
      message: discordMessage || "상담 신청",
      regDate: args.regDate,
    });

    return id;
  },
});

// 상담 진행 상태 및 파트너 메모 업데이트
export const updateStatus = mutation({
  args: {
    _id: v.id("inquiries"),
    hqToken: v.optional(v.string()),
    status: v.optional(v.string()),
    partnerMemo: v.optional(v.string()),
    landingSlug: v.optional(v.string()),
    landingTitle: v.optional(v.string()),
    adChannel: v.optional(v.string()),
    utmSource: v.optional(v.string()),
    utmMedium: v.optional(v.string()),
    utmCampaign: v.optional(v.string()),
  },
  handler: async (ctx: any, args: any) => {
    const row = await ctx.db.get(args._id);
    if (!row || ((!row.partnerId || args.hqToken !== undefined) && !(await authorized(ctx, args.hqToken)))) throw Error("HQ_AUTH");
    const patch: any = {};
    if (args.status !== undefined) patch.status = args.status;
    if (args.partnerMemo !== undefined) patch.partnerMemo = args.partnerMemo;
    await ctx.db.patch(args._id, patch);
    return true;
  },
});

export const deleteInquiry = mutation({
  args: { _id: v.id("inquiries"), hqToken:v.optional(v.string()) },
  handler: async (ctx: any, args: any) => {
    if (!(await authorized(ctx, args.hqToken))) throw Error("HQ_AUTH");
    await ctx.db.delete(args._id);
    return true;
  },
});

