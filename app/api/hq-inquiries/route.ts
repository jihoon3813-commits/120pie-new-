import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const COOKIE = "__Host-pie-consult";
const json = (data: unknown, status = 200) => NextResponse.json(data, {
  status, headers: {"Cache-Control":"private, no-store, max-age=0","Vary":"Cookie"},
});
function attach(res: NextResponse, token: string) {
  res.cookies.set(COOKIE, token, {httpOnly:true, secure:true, sameSite:"strict",
    path:"/", ...(token ? {} : {maxAge:0})});
  return res;
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || !["https://120piecoffee.com","https://www.120piecoffee.com"].includes(origin)
    || new URL(origin).host !== req.headers.get("host")
    || req.headers.get("x-pie-hq") !== "1"
    || req.headers.get("content-type")?.split(";")[0] !== "application/json") return json({},403);
  const data = await req.json().catch(()=>null);
  const action = data?.action;
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) return json({},503);
  const db = new ConvexHttpClient(url);
  const saved = req.cookies.get(COOKIE)?.value;
  const hqToken = saved && /^[a-f0-9]{64}$/.test(saved) ? saved : "";
  try {
    if (action === "logout") {
      if (hqToken) await db.mutation(api.inquiries.signOut, {hqToken});
      return attach(json({ok:true}),"");
    }
    if (action === "session") return json(await db.query(api.hqSessions.state, {hqToken}));
    if (action === "login" || action === "setup" || action === "change") {
      if (typeof data.login !== "string" || typeof data.password !== "string" ||
          (data.nextPassword !== undefined && typeof data.nextPassword !== "string"))
        return json({error:"format"},400);
      const result = await db.action(api.hqPassword.authenticate, {
        operation:action, login:data.login, password:data.password, hqToken,
        ...(data.nextPassword !== undefined ? {nextPassword:data.nextPassword} : {}),
      });
      if ("error" in result) return json(result,result.error === "limited" ? 429 : result.error === "format" ? 400 : 401);
      return attach(json({mode:"signedIn", login:result.login, expiresAt:result.expiresAt}),result.token);
    }
    if (!hqToken) return json({},401);
    if (action === "list") {
      const state = await db.query(api.inquiries.list, {hqToken});
      if (!state || !state.expiresAt || state.expiresAt <= Date.now()) return json({},401);
      return json(state);
    }
    if (typeof data?._id !== "string") return json({},400);
    if (action === "status" && ["대기","상담중","계약완료","보류"].includes(data.status)) {
      await db.mutation(api.inquiries.updateStatus, {_id:data._id,status:data.status,hqToken});
    } else if (action === "delete") {
      await db.mutation(api.inquiries.deleteInquiry, {_id:data._id,hqToken});
    } else return json({},400);
    return json({ok:true});
  } catch {
    const res = json({},503);
    return action === "logout" ? attach(res,"") : res;
  }
}
