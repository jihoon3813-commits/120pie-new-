import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { Id } from "./_generated/dataModel";

const BASE_KEY = "landing-ad-v4";
const MAX_MEDIA_BYTES = 25 * 1024 * 1024;
const ALLOWED_MIME_PREFIXES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
];

function normalizeKey(raw?: string): string {
  const k = (raw || BASE_KEY).trim().toLowerCase();
  if (!k || k === "pie") return BASE_KEY;
  return k;
}

export const getPublicConfig = query({
  args: {
    configKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const key = normalizeKey(args.configKey);

    // 1. Copy edits (with fallback to base template if clone has no override)
    let copyRow = await ctx.db
      .query("pieV4Copy")
      .withIndex("by_configKey", (q) => q.eq("configKey", key))
      .unique();
    if (!copyRow && key !== BASE_KEY) {
      copyRow = await ctx.db
        .query("pieV4Copy")
        .withIndex("by_configKey", (q) => q.eq("configKey", BASE_KEY))
        .unique();
    }

    // 2. Media overrides (base first, then clone overrides merge on top)
    const baseMediaRows = await ctx.db
      .query("pieV4Media")
      .withIndex("by_configKey", (q) => q.eq("configKey", BASE_KEY))
      .take(100);

    const specificMediaRows =
      key !== BASE_KEY
        ? await ctx.db
            .query("pieV4Media")
            .withIndex("by_configKey", (q) => q.eq("configKey", key))
            .take(100)
        : [];

    const mergedBySlot = new Map<string, (typeof baseMediaRows)[number]>();
    for (const row of baseMediaRows) mergedBySlot.set(row.slot, row);
    for (const row of specificMediaRows) mergedBySlot.set(row.slot, row);

    const media: Record<string, Record<string, unknown>> = {};
    for (const [slot, row] of Array.from(mergedBySlot.entries())) {
      const url = await ctx.storage.getUrl(row.storageId);
      if (!url) continue;
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(row.details) || {};
      } catch {
        parsed = {};
      }
      media[slot] = {
        ...parsed,
        file: url,
        mimeType: row.mimeType || undefined,
      };
    }

    return {
      configKey: key,
      copy: copyRow
        ? {
            rev: copyRow.rev,
            current: copyRow.current,
            modified: copyRow.modified,
          }
        : null,
      media,
    };
  },
});

export const getAdminCopy = query({
  args: {
    configKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const key = normalizeKey(args.configKey);
    const row = await ctx.db
      .query("pieV4Copy")
      .withIndex("by_configKey", (q) => q.eq("configKey", key))
      .unique();

    if (!row) {
      if (key !== BASE_KEY) {
        const base = await ctx.db
          .query("pieV4Copy")
          .withIndex("by_configKey", (q) => q.eq("configKey", BASE_KEY))
          .unique();
        return {
          configKey: key,
          isInherited: true,
          rev: 0,
          current: base?.current ?? "{}",
          previous: null,
          modified: base?.modified ?? 0,
        };
      }
      return {
        configKey: key,
        isInherited: false,
        rev: 0,
        current: "{}",
        previous: null,
        modified: 0,
      };
    }

    return {
      configKey: key,
      isInherited: false,
      rev: row.rev,
      current: row.current,
      previous: row.previous,
      modified: row.modified,
    };
  },
});

export const saveCopy = mutation({
  args: {
    configKey: v.optional(v.string()),
    rev: v.number(),
    body: v.string(),
    now: v.number(),
  },
  handler: async (ctx, args) => {
    const key = normalizeKey(args.configKey);
    let parsed: unknown;
    try {
      parsed = JSON.parse(args.body);
    } catch {
      return { ok: false as const, conflict: false, error: "JSON 형식이 올바르지 않습니다." };
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false as const, conflict: false, error: "저장할 데이터 형식이 올바르지 않습니다." };
    }

    const row = await ctx.db
      .query("pieV4Copy")
      .withIndex("by_configKey", (q) => q.eq("configKey", key))
      .unique();

    if ((row?.rev ?? 0) !== args.rev) {
      return {
        ok: false as const,
        conflict: true,
        error: "다른 창에서 먼저 저장했습니다. 최신본을 불러온 뒤 다시 반영해 주세요.",
      };
    }

    const nextRev = args.rev + 1;
    const previous = row?.current ?? "{}";

    if (row) {
      await ctx.db.patch(row._id, {
        rev: nextRev,
        current: args.body,
        previous,
        modified: args.now,
      });
    } else {
      await ctx.db.insert("pieV4Copy", {
        configKey: key,
        rev: nextRev,
        current: args.body,
        previous,
        modified: args.now,
      });
    }

    return {
      ok: true as const,
      configKey: key,
      isInherited: false,
      rev: nextRev,
      current: args.body,
      previous,
      modified: args.now,
    };
  },
});

export const getAdminMedia = query({
  args: {
    configKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const key = normalizeKey(args.configKey);
    const rows = await ctx.db
      .query("pieV4Media")
      .withIndex("by_configKey", (q) => q.eq("configKey", key))
      .take(100);

    const items: Record<string, Record<string, unknown>> = {};
    for (const row of rows) {
      const url = await ctx.storage.getUrl(row.storageId);
      if (!url) continue;
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(row.details) || {};
      } catch {
        parsed = {};
      }
      items[row.slot] = {
        ...parsed,
        file: url,
        mimeType: row.mimeType || undefined,
      };
    }
    return items;
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const saveMedia = mutation({
  args: {
    configKey: v.optional(v.string()),
    slot: v.string(),
    details: v.string(),
    storageId: v.optional(v.id("_storage")),
    mimeType: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const key = normalizeKey(args.configKey);
    const existing = await ctx.db
      .query("pieV4Media")
      .withIndex("by_configKey_and_slot", (q) =>
        q.eq("configKey", key).eq("slot", args.slot)
      )
      .unique();

    if (!args.storageId) {
      if (!existing) {
        throw new Error("등록된 파일이 없습니다. 사진 또는 영상을 선택해 주세요.");
      }
      await ctx.db.patch(existing._id, {
        details: args.details,
        updatedAt: Date.now(),
      });
      return { ok: true as const };
    }

    const storageId: Id<"_storage"> = args.storageId;
    const meta = await ctx.db.system.get("_storage", storageId);
    if (!meta) {
      throw new Error("업로드된 파일을 찾을 수 없습니다.");
    }
    if (meta.size === 0 || meta.size > MAX_MEDIA_BYTES) {
      await ctx.storage.delete(storageId);
      throw new Error("파일 크기는 25MB 이하여야 합니다.");
    }
    const effectiveMime = (args.mimeType || meta.contentType || "").toLowerCase();
    if (
      effectiveMime &&
      !ALLOWED_MIME_PREFIXES.some((prefix) => effectiveMime.startsWith(prefix))
    ) {
      await ctx.storage.delete(storageId);
      throw new Error("JPG, PNG, WebP, MP4, WebM 형식만 등록할 수 있습니다.");
    }

    if (existing) {
      const oldStorageId = existing.storageId;
      await ctx.db.patch(existing._id, {
        storageId,
        mimeType: effectiveMime || undefined,
        details: args.details,
        updatedAt: Date.now(),
      });
      if (oldStorageId !== storageId) {
        await ctx.storage.delete(oldStorageId).catch(() => {});
      }
    } else {
      await ctx.db.insert("pieV4Media", {
        configKey: key,
        slot: args.slot,
        storageId,
        mimeType: effectiveMime || undefined,
        details: args.details,
        updatedAt: Date.now(),
      });
    }

    return { ok: true as const };
  },
});

export const resetMedia = mutation({
  args: {
    configKey: v.optional(v.string()),
    slot: v.string(),
  },
  handler: async (ctx, args) => {
    const key = normalizeKey(args.configKey);
    const existing = await ctx.db
      .query("pieV4Media")
      .withIndex("by_configKey_and_slot", (q) =>
        q.eq("configKey", key).eq("slot", args.slot)
      )
      .unique();
    if (existing) {
      await ctx.db.delete(existing._id);
      await ctx.storage.delete(existing.storageId).catch(() => {});
    }
    return { ok: true as const };
  },
});
