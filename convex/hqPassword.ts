"use node";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { v } from "convex/values";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";

const derive = (password:string, salt:string) => new Promise<Buffer>((resolve,reject) => {
  scrypt(password, salt, 64, {N:32768,r:8,p:3,maxmem:64*1024*1024}, (err,key) =>
    err ? reject(err) : resolve(key));
});
type AuthResult = {error:"invalid"|"limited"|"format"} |
  {token:string, login:string, expiresAt:number};

export const authenticate = action({
  args: {operation:v.union(v.literal("setup"),v.literal("login"),v.literal("change")),
    login:v.string(), password:v.string(), nextPassword:v.optional(v.string()), hqToken:v.string()},
  handler: async (ctx, {operation,login,password,nextPassword,hqToken}):Promise<AuthResult> => {
    login = login.trim();
    if (!login || login.length > 80 || !password || password.length > 256 ||
        (operation === "setup" && password.length < 12) ||
        (nextPassword !== undefined && (operation !== "change" || nextPassword.length < 12 || nextPassword.length > 256)))
      return {error:"format"};
    const saved = await ctx.runMutation(internal.hqSessions.reserve, {operation,hqToken});
    if (!saved) return {error:"invalid"};
    if ("limited" in saved) return {error:"limited"};
    if (operation !== "setup") {
      if (!saved.salt || !saved.verifier) return {error:"invalid"};
      const key = await derive(password,saved.salt);
      if (!timingSafeEqual(key,Buffer.from(saved.verifier,"hex")) ||
          (operation === "login" && saved.login !== login)) return {error:"invalid"};
    }
    let credentials;
    if (operation !== "login") {
      const salt = randomBytes(24).toString("hex");
      const verifier = (await derive(nextPassword ?? password,salt)).toString("hex");
      credentials = {login,salt,verifier};
    }
    const token = randomBytes(32).toString("hex");
    const digest = createHash("sha256").update(token).digest("hex");
    const session = await ctx.runMutation(internal.hqSessions.issue, {
      operation,hqToken,version:saved.version,digest,...(credentials ? {credentials} : {}),
    });
    return session ? {...session,token} : {error:"invalid"};
  },
});
