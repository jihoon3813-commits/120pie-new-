import { v } from "convex/values";
import { internalMutation, query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";

const account = (ctx: QueryCtx) => ctx.db.query("pieHqAdmin").unique();
const byDigest = (ctx: QueryCtx, digest: string) => ctx.db.query("pieHqSessions")
  .withIndex("by_digest", q => q.eq("digest", digest)).unique();

export async function lookupSession(ctx: QueryCtx, token?: string) {
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const digest = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,"0")).join("");
  return byDigest(ctx, digest);
}

export async function activeSession(ctx: QueryCtx, token?: string) {
  const session = await lookupSession(ctx, token);
  if (!session || session.expiresAt <= Date.now()) return null;
  const owner = await account(ctx);
  // Keep previous grants usable only during the cutover. They cannot be renewed.
  if (!owner) return session.version === undefined ? session : null;
  return session.version === owner.version ? session : null;
}

// Production operator selects an existing unexpired grant for first setup.
// This cannot issue a session, extend a grant, or reset an existing password.
export const selectInstaller = internalMutation({
  args: {digest: v.string()},
  handler: async (ctx, {digest}) => {
    if (await account(ctx)) throw new Error("ALREADY_CONFIGURED");
    const selected = await byDigest(ctx, digest);
    if (!selected || selected.version !== undefined || selected.expiresAt <= Date.now())
      throw new Error("NO_CURRENT_GRANT");
    const sessions = await ctx.db.query("pieHqSessions").take(101);
    if (sessions.length > 100) throw new Error("REVIEW_SESSIONS");
    for (const s of sessions) {
      if (s.setup && s._id !== selected._id) await ctx.db.patch(s._id, {setup:false});
    }
    await ctx.db.patch(selected._id, {setup:true});
    return {expiresAt:selected.expiresAt};
  },
});

export const state = query({
  args: {hqToken:v.string()},
  handler: async (ctx, {hqToken}) => {
    const owner = await account(ctx);
    const session = await activeSession(ctx, hqToken);
    if (!owner) return {mode: session?.setup ? "setup" : "pending"} as const;
    if (!session) return {mode:"login"} as const;
    return {mode:"signedIn", login:owner.login, expiresAt:session.expiresAt} as const;
  },
});

const operation = v.union(v.literal("setup"),v.literal("login"),v.literal("change"));
const sessionArgs = {operation, hqToken:v.string()};

export const reserve = internalMutation({
  args: sessionArgs,
  handler: async (ctx, {operation, hqToken}) => {
    const owner = await account(ctx);
    if (operation === "setup") {
      if (owner || !(await activeSession(ctx, hqToken))?.setup) return null;
      return {version:0} as const;
    }
    if (!owner || (operation === "change" && !await activeSession(ctx,hqToken))) return null;
    const now = Date.now();
    const fresh = now - owner.windowStart >= 60000;
    if (!fresh && owner.attempts >= 8) return {limited:true} as const;
    await ctx.db.patch(owner._id, {
      attempts:fresh ? 1 : owner.attempts + 1, windowStart:fresh ? now : owner.windowStart,
    });
    return {version:owner.version, login:owner.login, salt:owner.salt, verifier:owner.verifier};
  },
});

export const issue = internalMutation({
  args: {...sessionArgs, version:v.number(), digest:v.string(),
    credentials:v.optional(v.object({login:v.string(),salt:v.string(),verifier:v.string()}))},
  handler: async (ctx, {operation, hqToken, version, digest, credentials}) => {
    const owner = await account(ctx);
    const now = Date.now();
    const reset = {attempts:0, windowStart:now};
    if (operation === "setup") {
      if (owner || version !== 0 || !credentials || !(await activeSession(ctx,hqToken))?.setup) return null;
      version = 1;
      await ctx.db.insert("pieHqAdmin", {...credentials, version, ...reset});
    } else {
      // Reject a concurrent password change or logout while verifying the password.
      if (!owner || owner.version !== version) return null;
      if (operation === "change") {
        if (!credentials || !await activeSession(ctx,hqToken)) return null;
        version++;
        await ctx.db.patch(owner._id,{...credentials, version, ...reset});
      } else {
        await ctx.db.patch(owner._id, reset);
      }
    }
    const previous = await lookupSession(ctx,hqToken);
    if (previous) await ctx.db.delete(previous._id);
    const stale = await ctx.db.query("pieHqSessions")
      .withIndex("by_expiry", q=>q.lte("expiresAt",now)).take(50);
    for (const s of stale) await ctx.db.delete(s._id);
    const expiresAt = now + 12 * 60 * 60 * 1000;
    await ctx.db.insert("pieHqSessions",{digest, expiresAt, version});
    return {login: credentials?.login ?? owner!.login, expiresAt};
  },
});
