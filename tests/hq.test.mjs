import assert from "node:assert/strict";
import { test } from "node:test";
import { stripTypeScriptTypes } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { webcrypto as crypto,randomBytes,createHash,scrypt,timingSafeEqual } from "node:crypto";

const make = (file, names, runtime) => vm.runInNewContext(
  stripTypeScriptTypes(readFileSync(new URL(file, import.meta.url),"utf-8")
    .replace(/^import .*;$/mg,"").replace(/^export /mg,"")) + "\n;({" + names + "})", runtime);
const fn = x => x;
const v = new Proxy({}, {get:()=>()=>null});
const common = {internalMutation:fn, query:fn, mutation:fn, action:fn, crypto, v, TextEncoder};
const session = make("../convex/hqSessions.ts","lookupSession,activeSession,selectInstaller,state,reserve,issue",common);
const auth = make("../convex/hqPassword.ts","authenticate",{
  ...common, internal:{hqSessions:session}, Buffer, createHash,randomBytes,scrypt,timingSafeEqual,
});
const inquiries = make("../convex/inquiries.ts","list,updateStatus,deleteInquiry,signOut,listByPartner",{
  ...common, activeSession:session.activeSession, lookupSession:session.lookupSession,
});
const hash = token => createHash("sha256").update(token).digest("hex");
const user = {login:"test-owner",password:"fake value only, never deployed"};
const origin = "https://120piecoffee.com";
function fixture() {
  const owner = randomBytes(32).toString("hex");
  const previous = randomBytes(32).toString("hex");
  const tables = {
    pieHqSessions:[owner,previous].map((token,i)=>({_id:"old"+i,digest:hash(token),expiresAt:Date.now()+3600000})),
    pieHqAdmin:[], inquiries:[{_id:"demo",status:"보류",name:"테스트"}],
  };
  let serial = 0;
  const get = id => Object.values(tables).flat().find(x=>x._id===id);
  const ctx = {
    runMutation:(f,a)=>f.handler(ctx,a),
    db:{
      query:table=>{
        const rows=tables[table];
        const view=arr=>({unique:async()=>arr[0]??null,take:async n=>arr.slice(0,n),collect:async()=>arr});
        return {...view(rows),withIndex:(name,cb)=>view(rows.filter(cb({
          eq:(k,x)=>row=>row[k]===x, lte:(k,x)=>row=>row[k]<=x,
        })))};
      },
      insert:async(table,values)=>{const _id="r"+(++serial);tables[table].push({...values,_id});return _id;},
      get:async id=>get(id),
      delete:async id=>{for(const rows of Object.values(tables)){const index=rows.findIndex(r=>r._id===id);if(index>=0)rows.splice(index,1);}},
      patch:async(id,data)=>Object.assign(get(id),data),
    },
  };
  class ConvexHttpClient {
    query(f,a){return f.handler(ctx,a)}
    mutation(f,a){return f.handler(ctx,a)}
    action(f,a){return f.handler(ctx,a)}
  }
  const {POST} = make("../app/api/hq-inquiries/route.ts","POST",{
    URL,ConvexHttpClient,api:{inquiries,hqSessions:session,hqPassword:auth},
    process:{env:{NEXT_PUBLIC_CONVEX_URL:"https://example.invalid"}},
    NextResponse:{json:(payload,opt)=>({payload,...opt,cookies:{set(k,t,opts){this.value=t;this.opts=opts;}}})},
  });
  const post=(token,action,fields={},site=origin)=>POST({
    json:async()=>({action,...fields}),
    headers:new Headers({host:"120piecoffee.com",origin:site,"content-type":"application/json","x-pie-hq":"1"}),
    cookies:{get:()=>({value:token})},
  });
  const select = ()=>session.selectInstaller.handler(ctx,{digest:hash(owner)});
  const setup = async()=>{await select();return (await post(owner,"setup",user)).cookies.value;};
  return {ctx,post,owner,previous,tables,select,setup};
}
test("지정한 기존 세션 하나만 첫 계정 설정 가능",async()=>{
  const {ctx,post,owner,previous,select,tables}=fixture();
  assert.equal((await post(owner,"session")).payload.mode,"pending");
  await select();
  assert.equal((await post(owner,"session")).payload.mode,"setup");
  for(const t of ["",previous,hash(owner)]) assert.equal((await post(t,"setup",user)).status,401);
  assert.equal((await post(owner,"setup",{...user,password:"short"})).status,400);
  assert.equal((await post(owner,"setup",user)).status,200);
  assert.equal((await post(previous,"list")).status,401);
  assert.equal((await post(owner,"setup",user)).status,401);
  await assert.rejects(select,/ALREADY_CONFIGURED/);
  assert.equal(tables.pieHqAdmin.length,1);
  assert.ok(!JSON.stringify(tables).includes(user.password));
  assert.equal(await inquiries.list.handler(ctx,{}),null);
});
test("PC 두 대에서 로그인하고 상담 조회, 개별 로그아웃, 만료",async()=>{
  const {post,setup,tables}=fixture();
  const a=await setup();
  assert.equal((await post("","list")).status,401);
  assert.equal((await post("","login",user,"https://example.invalid")).status,403);
  const r=await post("","login",user);
  assert.equal(r.status,200);
  assert.equal(r.cookies.opts.httpOnly,true);
  assert.equal(r.cookies.opts.secure,true);
  assert.equal(r.cookies.opts.sameSite,"strict");
  const b=r.cookies.value;
  assert.notEqual(a,b);
  assert.ok(!JSON.stringify(r.payload).includes(b));
  for (const t of [a,b]) assert.equal((await post(t,"list")).payload.rows.length,1);
  assert.equal((await post(b,"status",{_id:"demo",status:"상담중"})).status,200);
  assert.equal(tables.inquiries[0].status,"상담중");
  assert.equal((await post(a,"logout")).cookies.opts.maxAge,0);
  assert.equal((await post(a,"list")).status,401);
  assert.equal((await post(b,"list")).status,200);
  tables.pieHqSessions.find(s=>s.digest===hash(b)).expiresAt=Date.now()-1;
  assert.equal((await post(b,"list")).status,401);
  assert.equal((await post(b,"session")).payload.mode,"login");
});
test("잘못된 비밀번호, 만료, 무단 변경과 삭제, 연속 로그인 제한",async()=>{
  const {ctx,post,setup,tables}=fixture();
  const a=await setup();
  for(const f of [inquiries.updateStatus,inquiries.deleteInquiry])
    await assert.rejects(f.handler(ctx,{_id:"demo",status:"대기",hqToken:hash(a)}),/HQ_AUTH/);
  assert.equal(tables.inquiries[0].status,"보류");
  assert.equal((await post("","login",{...user,login:"other"})).status,401);
  for(let i=0;i<7;i++) assert.equal((await post("","login",{...user,password:"wrong"})).status,401);
  assert.equal((await post("","login",user)).status,429);
  tables.pieHqAdmin[0].windowStart-=61000;
  assert.equal((await post("","login",user)).status,200);
});
test("계정 변경 시 현재 비밀번호 확인, 세션 재발급, 기존 세션 무효화",async()=>{
  const {post,setup}=fixture();
  const a=await setup();
  const b=(await post("","login",user)).cookies.value;
  const change={login:"updated",password:user.password,nextPassword:"new test credential only"};
  assert.equal((await post("","change",change)).status,401);
  assert.equal((await post(a,"change",{...change,password:"incorrect"})).status,401);
  const result=await post(a,"change",change);
  assert.equal(result.status,200);
  for(const t of [a,b]) assert.equal((await post(t,"list")).status,401);
  assert.equal((await post(result.cookies.value,"list")).status,200);
  assert.equal((await post("","login",user)).status,401);
  assert.equal((await post("","login",{login:change.login,password:change.nextPassword})).status,200);
});
test("만료된 최초 설정 권한과 중복 계정 발급 거절",async()=>{
  const {ctx,owner,tables,select,post}=fixture();
  await select();
  tables.pieHqSessions[0].expiresAt=Date.now()-1;
  assert.equal((await post(owner,"setup",user)).status,401);
  await assert.rejects(select,/NO_CURRENT_GRANT/);
  assert.equal(await session.issue.handler(ctx,{operation:"setup",hqToken:owner,version:0,
    digest:hash("x"),credentials:{login:"demo",salt:"x",verifier:"y"}}),null);
  assert.equal(tables.pieHqAdmin.length,0);
});
