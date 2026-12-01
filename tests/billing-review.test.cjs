const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../assets/billing/review.js'), 'utf8');
function run({mode='review', key='test_ck_synthetic', origin='https://nasawon0-beep.github.io', search='', stored=null, sdkError=null}={}) {
  const nodes=new Map(), requests=[], scripts=[], replacements=[], saved=new Map();
  if (stored) saved.set('moadoom:billing-window-review:v1', JSON.stringify(stored));
  const el=id=>{ if(!nodes.has(id))nodes.set(id,{textContent:'',disabled:true,hidden:true,checked:false,addEventListener(e,f){this[e]=f;},focus(){this.focused=true;}});return nodes.get(id); };
  const u=new URL(origin+'/insurance-ai-updates/subscription/checkout.html'+search);
  const context={URL,URLSearchParams,Date,crypto:require('node:crypto').webcrypto,
    location:{origin:u.origin,hostname:u.hostname,protocol:u.protocol,pathname:u.pathname,search,hash:''},
    history:{replaceState(...args){replacements.push(args);}},
    sessionStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},
    document:{getElementById:el,createElement:()=>({}),head:{appendChild:s=>scripts.push(s)}},
    fetch(){throw new Error('Review must never call approval or membership APIs');},
    window:{MOADOOM_BILLING:{mode,clientKey:key,apiBase:''},TossPayments:clientKey=>({payment:({customerKey})=>({requestBillingAuth:async opts=>{requests.push({clientKey,customerKey,...opts});if(sdkError)throw sdkError;}})})}};
  vm.runInNewContext(source,context);return{el,requests,scripts,replacements,saved};
}
const submit=h=>h.el('billingForm').submit({preventDefault(){}});
test('review requires unchecked consent before opening any card window',async()=>{
  const h=run();await submit(h);assert.equal(h.requests.length,0);assert.equal(h.saved.size,0);assert.ok(h.el('billingConsent').focused);
});
test('only the test SDK card flow is requested, with a fresh non-personal customer and same-site callback',async()=>{
  const h=run();h.el('billingConsent').checked=true;await submit(h);
  assert.equal(h.requests.length,1);const r=h.requests[0];assert.equal(r.method,'CARD');assert.match(r.customerKey,/^review_[\da-f-]+$/);
  assert.equal(new URL(r.successUrl).origin,'https://nasawon0-beep.github.io');assert.equal(new URL(r.successUrl).pathname,'/insurance-ai-updates/subscription/checkout.html');
  assert.ok(new URL(r.successUrl).searchParams.get('state'));assert.equal(r.amount,undefined);
});
test('live keys and unrelated origins keep the button locked',()=>{
  for(const options of [{key:'live_ck_bad'},{origin:'https://untrusted.example'}]){const h=run(options);assert.equal(h.el('billingSubmit').disabled,true);assert.equal(h.requests.length,0);}
});
test('forged callbacks are stripped and never marked successful or stored',()=>{
  const h=run({search:'?authKey=secret&customerKey=forged&state=forged'});assert.equal(h.replacements[0][2],'/insurance-ai-updates/subscription/checkout.html');
  assert.equal(h.saved.size,0);assert.equal(h.el('billingResult').hidden,true);assert.match(h.el('billingMessage').textContent,/완료된 것은 아닙니다/);
});
test('even a matching callback never claims payment or issues a billing key',()=>{
  const h=run({search:'?authKey=secret&customerKey=review_test&state=nonce',stored:{state:'nonce',customerKey:'review_test',createdAt:Date.now()}});
  assert.equal(h.saved.size,0);assert.equal(h.requests.length,0);assert.equal(h.el('billingResult').hidden,false);
  assert.match(h.el('resultText').textContent,/결제 승인이나 유료 구독 신청이 완료된 것은 아닙니다/);assert.ok(h.el('testRefund').hidden);
});
test('expired and wrong-customer returns do not show a successful result',()=>{
  for(const stored of [{state:'nonce',customerKey:'wrong',createdAt:Date.now()},{state:'nonce',customerKey:'review_test',createdAt:Date.now()-21*60*1000}]){
    const h=run({search:'?authKey=secret&customerKey=review_test&state=nonce',stored});assert.equal(h.el('billingResult').hidden,true);assert.equal(h.saved.size,0);
  }
});
test('canceling the provider window clears the attempt and permits retry',async()=>{
  const h=run({sdkError:{code:'USER_CANCEL'}});h.el('billingConsent').checked=true;await submit(h);assert.equal(h.saved.size,0);assert.equal(h.el('billingSubmit').disabled,false);assert.match(h.el('billingMessage').textContent,/취소/);
});
