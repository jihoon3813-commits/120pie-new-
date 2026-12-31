import { internalAction, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { config, sync, toInquiry } from "./pieLeadCore";

// Convex transaction prevents duplicate imports, including overlapping sync jobs.
export const record = internalMutation({
  args: {
    key:v.string(), name:v.string(), phone:v.string(), region:v.string(),
    regDate:v.string(), expires:v.number(), probe:v.boolean(),
  },
  handler:async (ctx,x):Promise<boolean> => {
    if (x.probe) {
      if (process.env.PIE_META_MODE !== "probe" ||
          x.key !== process.env.PIE_META_FORM_ID + "." + process.env.PIE_META_TEST_LEAD_ID ||
          x.name !== "파이연동시험" || x.phone !== "010-0000-0000" || x.region !== "연동시험")
        throw Error("PIE_META_TEST_ONLY");
    } else if (process.env.PIE_META_MODE !== "live" || process.env.PIE_META_ADMIN_ACCESS_VERIFIED !== "yes")
      throw Error("PIE_META_DISABLED");
    const seen = await ctx.db.query("pieMetaReceipts").withIndex("by_key",q=>q.eq("key",x.key)).first();
    if (seen) return false;
    await ctx.db.insert("inquiries",toInquiry(x));
    await ctx.db.insert("pieMetaReceipts",{key:x.key,expires:x.expires});
    return true;
  }
});

export const pull = internalAction({
  args:{},
  handler:async (ctx):Promise<Record<string, number | string>> => {
    const c = config(process.env,Date.now());
    if (!c) return {mode:"off"};
    const result = await sync(c,x=>ctx.runMutation(internal.pieMeta.record,x));
    return {mode:c.probe?"probe":c.live?"live":"check", ...result};
  }
});

export const clearReceipts = internalMutation({
  args:{},
  handler:async (ctx):Promise<number>=>{
    const now=Date.now();
    const rows=await ctx.db.query("pieMetaReceipts").withIndex("by_expiry",q=>q.lte("expires",now)).take(500);
    for (const x of rows) await ctx.db.delete(x._id);
    return rows.length;
  }
});
