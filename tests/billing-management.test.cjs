const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../assets/central/billing-management.js'),'utf8');
class Element {
  constructor(tag){this.tag=tag;this.children=[];this.events={};this.ownText='';this.hidden=false;this.disabled=false;}
  set textContent(v){this.ownText=String(v);this.children=[];}
  get textContent(){return this.ownText+this.children.map(c=>c.textContent).join('');}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.ownText='';this.children=children;}
  setAttribute(k,v){this[k]=v;}
  addEventListener(k,fn){this.events[k]=fn;}
  querySelectorAll(tags){const names=tags.split(',');return this.children.flatMap(c=>[...(names.includes(c.tag)?[c]:[]),...c.querySelectorAll(tags)]);}
  focus(){}
}
const tick=()=>new Promise(r=>setImmediate(r));
const empty=()=>({schema_version:1,payments_enabled:false,subscription:{status:'none'},payments:[],refund_requests:[]});
const active=()=>({...empty(),subscription:{status:'active',period_end:'2026-12-29',can_cancel:true},payments:[{id:'p1',order_id:'own-order',status:'paid',amount:5990,can_request_refund:true}]});
function setup(respond=async()=>({data:empty()}),admin=false){
  let session={user:{id:'member-a'}},authCallback;
  const calls=[],root=new Element('div');
  const client={auth:{getSession:async()=>({data:{session}}),onAuthStateChange:cb=>{authCallback=cb;}},rpc:async(name,args)=>{calls.push({name,args});return respond(name,args);}};
  const context={window:{},document:{createElement:tag=>new Element(tag)}};
  vm.runInNewContext(source,context);
  const view=context.window.MoadoomBillingManagement.mount(root,{sb:()=>client,loadSdk:async()=>{},kst:x=>x||'—'},admin);
  const change=id=>{session=id?{user:{id}}:null;authCallback?.('SIGNED_OUT',session);};
  const click=text=>{const el=root.querySelectorAll('button').find(e=>e.textContent===text);assert.ok(el,text);if(!el.disabled)el.events.click();};
  return {view,root,calls,change,click};
}
test('empty member sees no payment or refund controls and no charge',async()=>{
  const t=setup();await t.view.load('member-a');assert.match(t.root.textContent,/결제내역이 없습니다/);
  assert.equal(t.calls.length,1);assert.equal(t.calls[0].name,'moadoom_my_billing');
  assert.ok(!t.root.querySelectorAll('button').some(e=>e.textContent==='정기결제 해지'));
});
test('confirmation required and repeated cancellation clicks send only one request',async()=>{
  let finish;
  const t=setup(async name=>name==='moadoom_my_billing'?{data:active()}:new Promise(r=>{finish=r;}));
  await t.view.load('member-a');t.click('정기결제 해지');assert.equal(t.calls.length,1);
  t.click('계속 이용하기');assert.equal(t.calls.length,1);
  t.click('정기결제 해지');t.click('해지 예약하기');t.click('해지 예약하기');await tick();
  assert.equal(t.calls.length,2);
  finish({data:{...active(),subscription:{status:'active',cancel_at_period_end:true,can_cancel:false,period_end:'2026-12-29'}}});await tick();
  assert.match(t.root.textContent,/해지 예약됨/);assert.match(t.root.textContent,/남은 이용기간은 유지/);
});
test('refund submits payment id and enum reason without pretending refund completed',async()=>{
  const t=setup(async name=>({data:name==='moadoom_my_billing'?active():{billing:{...empty(),refund_requests:[{status:'requested',reason:'unused'}]}}}));
  await t.view.load('member-a');t.click('환불 요청');
  const form=t.root.querySelectorAll('form')[0];form.querySelectorAll('select')[0].value='unused';
  form.events.submit({preventDefault(){}});await tick();
  assert.equal(t.calls[1].name,'moadoom_request_billing_refund');assert.equal(t.calls[1].args.payment,'p1');
  assert.equal(t.calls[1].args.reason_code,'unused');assert.match(t.root.textContent,/요청을 접수했습니다/);assert.doesNotMatch(t.root.textContent,/환불 완료/);
});
test('account switch while RPC is pending rejects the old response',async()=>{
  let finish;const t=setup(()=>new Promise(r=>{finish=r;}));
  const loading=t.view.load('member-a');await tick();t.change('member-b');finish({data:active()});await loading;
  assert.doesNotMatch(t.root.textContent,/own-order/);assert.match(t.root.textContent,/로그인하면/);
});
test('cross-tab signout clears already rendered private payment records',async()=>{
  const t=setup(async()=>({data:active()}));await t.view.load('member-a');assert.match(t.root.textContent,/own-order/);
  t.change(null);assert.doesNotMatch(t.root.textContent,/own-order/);
});
test('an ambiguous cancellation error clears action buttons until state refresh',async()=>{
  const t=setup(async name=>name==='moadoom_my_billing'?{data:active()}:{error:{message:'network timeout'}});
  await t.view.load('member-a');t.click('정기결제 해지');t.click('해지 예약하기');await tick();
  assert.match(t.root.textContent,/결과를 확인하지 못했습니다/);assert.doesNotMatch(t.root.textContent,/해지 예약을 반영했습니다/);
  assert.deepEqual(t.root.querySelectorAll('button').map(e=>e.textContent),['결제 상태 새로고침']);
});
test('admin permission failure does not display any queue record',async()=>{
  const t=setup(async()=>({error:{message:'insufficient privilege'}}),true);await t.view.load('member-a');
  assert.equal(t.calls[0].name,'moadoom_admin_billing_refunds');assert.match(t.root.textContent,/결과를 확인하지 못했습니다/);
  assert.equal(t.root.querySelectorAll('article').length,0);
});

test('a member sees failed renewal and unresolved processing as different states',async()=>{
  const t=setup(async()=>({data:{...empty(),runtime_status:'past_due'}}));await t.view.load('member-a');
  assert.match(t.root.textContent,/자동 재청구를 중단/);
  const p=setup(async()=>({data:{...empty(),runtime_status:'active',processing:true}}));await p.view.load('member-a');
  assert.match(p.root.textContent,/새 결제를 시도하지/);
});
test('operator monitoring reports a stalled worker without announcing successful processing',async()=>{
  const t=setup(async name=>({data:name==='moadoom_admin_billing_refunds'?[]:{modes:[{mode:'test',enabled:true,renewals_enabled:false,worker_stale:true}],waiting:1,attention:1,failed:0,refund_requests:0}}),true);
  await t.view.load('operator');assert.match(t.root.textContent,/다시 로그인/);
  await t.view.load('member-a');assert.match(t.root.textContent,/15분 이상 응답 없음/);assert.match(t.root.textContent,/확인 필요 1건/);
});
