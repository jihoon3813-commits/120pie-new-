import test from "node:test";
import assert from "node:assert/strict";
import {config, phoneKR, mapLead, sync, toInquiry} from "../convex/pieLeadCore.ts";
const env = {
  PIE_META_MODE:"check", PIE_META_FORM_ID:"33001", PIE_META_AD_IDS:"990,991",
  PIE_META_START:"2026-12-31T16:30:00+09:00", PIE_META_END:"2027-01-05T16:30:00+09:00",
  PIE_META_REGION_KEY:"store_region",PIE_META_PAGE_TOKEN:"mock-only",PIE_META_GRAPH_VERSION:"v99.0"
};
const now = Date.parse(env.PIE_META_START);
const c = config(env,now);
const live = config({...env,PIE_META_MODE:"live",PIE_META_ADMIN_ACCESS_VERIFIED:"yes"},now);
const row = {id:"777",form_id:"33001",ad_id:"991",created_time:"2026-12-31T15:15:00+0000",
  field_data:[{name:"full_name",values:[" 테스트 "]},{name:"phone_number",values:["+82 10-0000-0001"]},
    {name:"store_region",values:["서울 강남구"]},{name:"email",values:["notstored@example.invalid"]}]};
const send = (data,paging)=>async()=>Response.json({data,paging});
const never = async()=>assert.fail("write");
test("기본 비활성 및 권한 확인 전 운영 쓰기 금지",()=>{
  assert.equal(config({},now),null);
  assert.throws(()=>config({...env,PIE_META_MODE:"live"},now),/ADMIN_ACCESS/);
  assert.throws(()=>config({...env,PIE_META_END:"2027-01-06T16:30:00+09:00"},now),/CONFIG/);
  assert.throws(()=>config({...env,PIE_META_AD_IDS:""},now),/CONFIG/);
  assert.equal(config(env,now-1),null); assert.equal(config(env,c.end+86400000),null);
});
test("한국 휴대전화 형식 통일과 비정상 번호 제외",()=>{
  for (const p of ["+82 10 0000 0001","01000000001","82 (0)10-0000-0001"]) assert.equal(phoneKR(p),"010-0000-0001");
  for (const p of ["+1 202 555 0123","00000000000","010test00000000",""]) assert.equal(phoneKR(p),"");
});
test("어드민 대기 등록, 한국 날짜, 불필요한 필드와 사이트 전환 제외",()=>{
  const x=toInquiry(mapLead(row,c));
  assert.equal(x.regDate,"2027-01-01");assert.equal(x.phone,"010-0000-0001");assert.equal(x.status,"대기");
  assert.equal(x.name,"테스트");assert.equal(x.existingStoreName,"서울 강남구");
  assert.equal(x.utmMedium,"instant_form");assert.ok(!("landingSlug" in x));
  assert.ok(!JSON.stringify(x).includes("notstored"));
});
test("다른 광고·폼·기간은 제외하고 누락 필드는 무효 처리",async()=>{
  const data=[{...row,form_id:"100"},{...row,ad_id:"100"},{...row,created_time:env.PIE_META_END},
    {...row,created_time:"2026-12-31T07:29:59Z"},{...row,field_data:row.field_data.slice(0,2)},
    {...row,created_time:"오류"},{...row,id:undefined},{...row,field_data:[]}];
  assert.deepEqual(await sync(live,never,send(data)),{checked:8,excluded:4,invalid:4,eligible:0,created:0,repeated:0});
});
test("점검 모드에서 쓰기 없이 건수만 반환",async()=>{
  const a=await sync(c,never,send([row]));assert.equal(a.eligible,1);assert.equal(a.created,0);
  assert.ok(!JSON.stringify(a).includes("테스트"));
});
test("모의 저장소에서 같은 리드 재수신 방지와 신규 신청 분리",async()=>{
  const receipts=new Set();
  const save=async x=>{if(receipts.has(x.key))return false;receipts.add(x.key);return true};
  const result=await sync(live,save,send([row,row,{...row,id:"778"}]));
  assert.equal(result.created,2);assert.equal(result.repeated,1);
  assert.equal((await sync(live,save,send([row]))).repeated,1);
});
test("페이지 넘김에서 발급자 도메인만 사용하고 토큰을 URL에 넣지 않음",async()=>{
  let calls=0;
  const r=await sync(c,never,async(url,opt)=>{
    const u=new URL(url);assert.equal(u.origin,"https://graph.facebook.com");assert.ok(!url.includes(c.token));
    assert.equal(opt.headers.Authorization,"Bearer "+c.token);assert.equal(opt.redirect,"error");
    if(!calls++)return send([row],{next:"https://example.invalid",cursors:{after:"b"}})();
    assert.equal(u.searchParams.get("after"),"b");return send([{...row,id:"779"}])()
  });
  assert.equal(r.checked,2);
});
test("인증 실패·오류 응답·무한 페이지 순환 차단",async()=>{
  await assert.rejects(sync(c,never,async()=>new Response("private",{status:403})),/^Error: PIE_META_HTTP_403$/);
  await assert.rejects(sync(c,never,async()=>Response.json({error:"private"})),/PIE_META_RESPONSE/);
  await assert.rejects(sync(c,never,send([],{next:"n",cursors:{after:"x"}})),/PIE_META_CURSOR/);
});
test("Convex 모의 처리기로 두 번 접수해도 대기 상담 한 건만 생성",async()=>{
  const fs = await import("node:fs/promises");
  const {stripTypeScriptTypes}=await import("node:module");
  const vm=await import("node:vm");
  const source=await fs.readFile(new URL("../convex/pieMeta.ts",import.meta.url),"utf8");
  const body=stripTypeScriptTypes(source.replace(/^import .*;$/gm,"").replace(/^export const /gm,"const "));
  const tables={inquiries:[],pieMetaReceipts:[]};
  const result=vm.runInNewContext(body+"\n;({record,pull})",{
    internalMutation:x=>x,internalAction:x=>x,v:{string:()=>null,number:()=>null,boolean:()=>null},
    process:{env:{PIE_META_MODE:"live",PIE_META_ADMIN_ACCESS_VERIFIED:"yes"}}, toInquiry
  });
  const ctx={db:{query:table=>({withIndex:(label,f)=>{
    assert.equal(table,"pieMetaReceipts");assert.equal(label,"by_key");
    const id=f({eq:(k,v)=>{assert.equal(k,"key");return v}});
    return {first:async()=>tables[table].find(y=>y.key===id)};
  }}),insert:async(table,x)=>tables[table].push(x)}};
  assert.equal(await result.record.handler(ctx,mapLead(row,live)),true);
  assert.equal(await result.record.handler(ctx,mapLead(row,live)),false);
  assert.equal(tables.inquiries.length,1);assert.equal(tables.inquiries[0].status,"대기");
  assert.equal(tables.pieMetaReceipts.length,1);
  assert.equal(tables.pieMetaReceipts[0].phone,undefined);
  tables.inquiries.length=0;
  assert.equal(await result.record.handler(ctx,mapLead(row,live)),false);
  assert.equal(tables.inquiries.length,0);
});
test("광고 ID가 없는 Meta 시험 건은 지정한 한 건만 가상 정보로 저장",async()=>{
  const e={...env,PIE_META_MODE:"probe",PIE_META_TEST_LEAD_ID:"777",PIE_META_AD_IDS:"",
    PIE_META_END:"2026-12-31T17:00:00+09:00"};
  const options=config(e,now);
  const fake={...row,ad_id:undefined,created_time:env.PIE_META_START,
    field_data:[{name:"full_name",values:["파이연동시험"]},{name:"phone_number",values:["+82 10 0000 0000"]},
    {name:"store_region",values:["연동시험"]}]};
  const records=[];
  const stats=await sync(options,async x=>{records.push(toInquiry(x));return true},
    send([fake,{...fake,ad_id:"990"},{...fake,field_data:row.field_data},{...fake,id:"778"}]));
  assert.equal(stats.created,1);assert.equal(records[0].status,"보류");
  assert.equal(records[0].utmCampaign,"pie_ig_test");
  assert.equal(mapLead(fake,live),"excluded");
  assert.equal(config(e,options.end),null);
  assert.throws(()=>config({...e,PIE_META_TEST_LEAD_ID:""},now),/CONFIG/);
});
