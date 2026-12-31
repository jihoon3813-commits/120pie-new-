import assert from 'node:assert/strict'
import {test} from 'node:test'
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {webcrypto as crypto,randomBytes,createHash} from 'node:crypto'
const make=(file,exports,runtime)=>vm.runInNewContext(stripTypeScriptTypes(readFileSync(new URL(file,import.meta.url),'utf-8').replace(/^import .*;$/mg,'').replace(/^export /mg,''))+'\n;({'+exports+'})',runtime)
const fn=x=>x
const v=new Proxy({},{get:()=>()=>null})
const f=make('../convex/inquiries.ts','list,approveDevice,revokeDevice,updateStatus,deleteInquiry,signOut,listByPartner',{internalMutation:fn,query:fn,mutation:fn,crypto,v,TextEncoder})
const session=[],inquiries=[{_id:'demo',status:'보류',name:'연동시험'}]
const ctx={db:{
  query:table=>({collect:async()=>inquiries,withIndex:(name,fn)=>{
    assert.equal(table,'pieHqSessions')
    const p=fn({eq:(k,x)=>row=>row[k]===x,lte:(k,x)=>row=>row[k]<=x})
    return {unique:async()=>session.find(p),take:async n=>session.filter(p).slice(0,n)}
  }}),
  insert:async(table,values)=>{assert.equal(table,'pieHqSessions');session.push({...values,_id:'d'+session.length})},
  get:async id=>inquiries.find(x=>x._id===id),
  delete:async id=>{for(const table of [inquiries,session]){const i=table.findIndex(x=>x._id===id);if(i>=0)table.splice(i,1)}},
  patch:async(id,data)=>Object.assign(inquiries.find(x=>x._id===id),data),
}}
class ConvexHttpClient {
  query(f,a) {return f.handler(ctx,a)}
  mutation(f,a) {return f.handler(ctx,a)}
}
const {POST}=make('../app/api/hq-inquiries/route.ts','POST',{createHash,randomBytes,URL,ConvexHttpClient,api:{inquiries:f},process:{env:{NEXT_PUBLIC_CONVEX_URL:'https://example.invalid'}},NextResponse:{json:(payload,opt)=>({payload,...opt,cookies:{set(k,t,opts){this.k=k;this.t=t;this.opts=opts}}})}})
let token
const post=(action,data={},origin='https://120piecoffee.com')=>POST({json:async()=>({action,...data}),headers:new Headers({host:'120piecoffee.com',origin,'content-type':'application/json','x-pie-hq':'1'}),cookies:{get:()=>({value:token})}})
test('승인 전 본사 조회 및 변경 제한',async()=>{
 assert.equal((await post('list')).status,401)
 assert.equal(await f.list.handler(ctx,{}),null)
 for(const method of [f.deleteInquiry,f.updateStatus]) await assert.rejects(method.handler(ctx,{_id:'demo',status:'대기'}),/HQ_AUTH/)
 assert.equal(inquiries[0].status,'보류')
})
test('쿠키는 브라우저에만 저장하고 승인 확인값은 열람에 사용할 수 없음',async()=>{
 const r=await post('enroll')
 assert.equal(r.cookies.opts.httpOnly,true);assert.equal(r.cookies.opts.secure,true)
 assert.equal(r.cookies.opts.sameSite,'strict')
 token=r.cookies.t
 assert.ok(!JSON.stringify(r.payload).includes(token))
 assert.equal((await post('list')).status,401)
 await f.approveDevice.handler(ctx,r.payload)
 assert.equal(await f.list.handler(ctx,{hqToken:r.payload.digest}),null)
 assert.equal((await post('list')).payload.rows.length,1)
 assert.equal((await post('list',{},'https://example.invalid')).status,403)
})
test('승인 후 본사 등록 건만 상태 변경, 로그아웃 및 만료 확인',async()=>{
 assert.equal((await post('status',{_id:'demo',status:'대기'})).status,200)
 assert.equal(inquiries[0].status,'대기')
 assert.equal((await post('logout')).cookies.opts.maxAge,0)
 assert.equal((await post('list')).status,401)
 const {payload}=await post('enroll')
 await f.approveDevice.handler(ctx,payload)
 session[0].expiresAt=Date.now()-1
 assert.equal((await post('list')).status,401)
 await assert.rejects(f.deleteInquiry.handler(ctx,{_id:'demo',hqToken:token}),/HQ_AUTH/)
 await f.revokeDevice.handler(ctx,payload)
 assert.equal(session.length,0);assert.equal(inquiries.length,1)
})
