/* Explicit test/live boundary; callback credentials are removed before SDK loads. */
(function(){
 'use strict';
 const query=new URLSearchParams(location.search);
 const callback={authKey:query.get('authKey'),state:query.get('state'),customerKey:query.get('customerKey'),failed:query.has('code')||query.has('failed')};
 if(location.search)history.replaceState(null,'',location.pathname);
 const api='https://fhdushntttxbfwkxylhz.supabase.co/functions/v1/moadoom-billing';
 const mode=document.documentElement.dataset.billingMode==='live'?'live':'test';
 const live=window.MOADOOM_BILLING_LIVE||{};
 const clientKey=mode==='test'?'test_ck_c19BnCGseTTjcbtrE363ltsaCDipBxgrCX':live.clientKey;
 const storageKey='moadoom:billing-runtime:'+mode+':v1';
 const $=id=>document.getElementById(id);
 let C,uid=null,busy=false,last=null,allowed=false,needsRefresh=false;
 const message=t=>{$('runtimeMessage').textContent=t;};
 function setBusy(value){
   busy=value;for(const id of ['runtimeStart','runtimeRefresh','runtimeCancel','runtimeRefund'])$(id).disabled=value||!uid||!allowed;
   $('runtimeStart').disabled=value||!uid||!allowed||needsRefresh||!!last?.pending||last?.can_begin===false;
   $('runtimeConsent').disabled=value||!allowed;
 }
 async function invoke(action,args={}){
   const {data,error}=await C.sb().auth.getSession();const session=data?.session;
   if(error||!session||session.user.id!==uid)throw Error('login_required');
   const res=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:window.MOADOOM_CENTRAL.publishableKey},body:JSON.stringify({action,...args,expectedMode:mode}),cache:'no-store'});
   const value=await res.json();if(!res.ok)throw Error(value.error||'result_pending_check_status');
   const latest=await C.sb().auth.getSession();if(latest.data?.session?.user.id!==uid)throw Error('login_required');
   return value;
 }
 function paint(value){
   last=value;$('runtimeState').replaceChildren();
   const sub=value.subscription||{};
   const p=document.createElement('p');p.textContent=value.pending?'처리 결과 확인 중':sub.status==='past_due'?'결제 실패 · 자동 재청구 중단':sub.status==='ended'?'구독 종료':sub.cancel_at_period_end?'다음 결제 중단됨':sub.status==='active'?'구독 이용 중':sub.status==='pending'?'카드 등록 준비':'유료 구독 없음';$('runtimeState').append(p);
   if(sub.period_end){const el=document.createElement('p');el.textContent='이용기간 종료: '+C.kst(sub.period_end)+' (한국 시간)';$('runtimeState').append(el);}
   for(const row of value.payments||[]){const el=document.createElement('p');el.textContent=(row.refunded_amount===5990?'전액 취소 완료':row.refunded_amount>0?'일부 환불 완료':mode==='test'?'테스트 승인 완료':'결제 완료')+' · '+row.amount.toLocaleString('ko-KR')+'원 · '+C.kst(row.paid_at);$('runtimeState').append(el);if(row.refunded_amount>0&&row.refunded_amount<5990){const note=document.createElement('p');note.textContent='환불 금액 '+row.refunded_amount.toLocaleString('ko-KR')+'원';$('runtimeState').append(note);}}
   if(!value.payments?.length){const el=document.createElement('p');el.textContent=mode==='test'?'테스트 결제내역이 없습니다.':'결제내역이 없습니다.';$('runtimeState').append(el);}
   $('runtimeCancel').hidden=!value.subscription||value.subscription.cancel_at_period_end||['ended','canceled'].includes(sub.status);
   $('runtimeRefund').hidden=mode!=='test'||!value.payments?.some(p=>p.refunded_amount===0)||value.pending;
 }
 const errors={login_required:'로그인 후 다시 확인해 주세요.',confirmed_email_required:'가입 이메일 확인을 먼저 완료해 주세요.',test_account_required:'지정된 검수 계정에서만 테스트할 수 있습니다. 일반 회원 결제는 아직 열리지 않았습니다.',invalid_checkout:'카드 등록 요청과 로그인 계정이 일치하지 않습니다.',card_review_pending:'카드사 심사가 끝난 뒤 결제를 열 예정입니다.',mode_mismatch:'이 결제 화면은 현재 사용할 수 없습니다. 구독 안내에서 확인해 주세요.',PAY_PROCESS_CANCELED:'카드 등록을 취소했습니다. 이 요청으로 결제되지 않았습니다.',USER_CANCEL:'카드 등록을 취소했습니다. 이 요청으로 결제되지 않았습니다.',PAY_PROCESS_ABORTED:'카드 등록을 완료하지 못했습니다. 상태를 확인한 뒤 다시 진행해 주세요.'};
 async function work(fn){if(busy)return;setBusy(true);try{await fn();}catch(e){const code=e.code||e.message;if(['test_account_required','confirmed_email_required','mode_mismatch'].includes(code))allowed=false;needsRefresh=true;message(errors[code]||'결과를 확인하지 못했습니다. 새 결제를 시도하지 말고 상태 새로고침으로 먼저 확인해 주세요.');}finally{setBusy(false);}}
 function outcome(){message(last.pending?'서버에서 처리 결과를 확인하고 있습니다. 새 결제를 시도하지 말고 잠시 후 새로고침해 주세요.':last.subscription?.status==='past_due'?'결제가 승인되지 않아 자동 재청구를 중단했습니다. 카드사에 확인하거나 고객센터로 문의해 주세요.':mode==='test'?'테스트 결제 상태를 확인했습니다. 실제 청구는 없습니다.':'서버의 결제 상태를 확인했습니다.');}
 async function refresh(){paint(await invoke('status'));needsRefresh=false;outcome();}
 async function sdk(){if(window.TossPayments)return;await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://js.tosspayments.com/v2/standard';s.referrerPolicy='no-referrer';s.onload=ok;s.onerror=no;document.head.append(s);});}
 $('runtimeForm').addEventListener('submit',ev=>{ev.preventDefault();work(async()=>{
   if(!allowed||needsRefresh||last?.pending||last?.can_begin===false)return;
   if(!$('runtimeConsent').checked){message(mode==='test'?'테스트 조건을 먼저 확인해 주세요.':'정기결제 금액·자동갱신·해지 및 환불 조건을 먼저 확인해 주세요.');return;}
   const start=await invoke('begin',{consentVersion:'2026-12-01-monthly-5990-v1'});
   sessionStorage.setItem(storageKey,JSON.stringify({uid,state:start.state,customerKey:start.customerKey,at:Date.now()}));
   paint(await invoke('status'));
   await sdk();const successUrl=new URL(location.pathname,location.origin);successUrl.searchParams.set('state',start.state);const failUrl=new URL(successUrl);failUrl.searchParams.set('failed','1');
   message(mode==='test'?'토스 테스트 카드 등록창을 여는 중입니다.':'토스 카드 등록창을 여는 중입니다.');
   try{await window.TossPayments(clientKey).payment({customerKey:start.customerKey}).requestBillingAuth({method:'CARD',successUrl:successUrl.href,failUrl:failUrl.href});}
   catch(e){sessionStorage.removeItem(storageKey);await refresh();message(errors[e.code||e.message]||'카드 등록을 완료하지 못했습니다. 결제 상태를 확인해 주세요.');}
 });});
 $('runtimeRefresh').addEventListener('click',()=>work(refresh));
 $('runtimeCancel').addEventListener('click',()=>work(async()=>{const result=await invoke('cancel');paint(result);message(result.inflight?'다음 결제를 중단했습니다. 이미 시작한 요청의 결과를 확인 중입니다.':'다음 자동결제를 중단했습니다.');}));
 $('runtimeRefund').addEventListener('click',()=>work(async()=>{const p=last?.payments?.find(p=>p.refunded_amount===0);if(!p)return;paint(await invoke('refund',{paymentId:p.id,amount:5990}));message(last.pending?'취소 결과 확인 중입니다.':'토스에서 확인한 취소 결과를 반영했습니다.');}));
 window.addEventListener('DOMContentLoaded',()=>work(async()=>{
   if(mode==='live'&&(!live.enabled||!/^live_ck_[A-Za-z0-9]+$/.test(clientKey||''))){callback.authKey=null;message('카드사 심사와 최종 검수 후 결제를 열 예정입니다. 현재 청구되지 않습니다.');$('runtimeStart').textContent='정식 결제 준비 중';return;}
   C=window.MoadoomCentral;await C.loadSdk();const {data}=await C.sb().auth.getSession();uid=data?.session?.user?.id||null;
   C.sb().auth.onAuthStateChange((_e,s)=>{if(uid&&s?.user?.id!==uid){uid=null;last=null;allowed=false;sessionStorage.removeItem(storageKey);$('runtimeState').replaceChildren();setBusy(false);message('계정이 바뀌었습니다. 다시 로그인 후 새로고침해 주세요.');}});
   if(!uid){message('마이페이지에서 검수 계정으로 로그인해 주세요.');$('runtimeStart').textContent='로그인 후 테스트';return;}
   allowed=true;$('runtimeStart').textContent=mode==='test'?'카드 등록 · 5,990원 테스트':'월 5,990원 구독 신청';
   if(callback.authKey){
     let local;try{local=JSON.parse(sessionStorage.getItem(storageKey));}catch{}
     sessionStorage.removeItem(storageKey);
     if(!local||local.uid!==uid||local.state!==callback.state||local.customerKey!==callback.customerKey||Date.now()-local.at>30*60*1000){callback.authKey=null;throw Error('invalid_checkout');}
     message('결제 승인을 확인하고 있습니다. 잠시 기다려 주세요.');
     try{paint(await invoke('confirm',callback));outcome();}finally{callback.authKey=null;}
   }else{await refresh();if(callback.failed)message('카드 등록창에서 돌아왔습니다. 상태를 확인한 후 다시 진행할 수 있습니다.');}
 }));
})();
