/* Member billing management. No PG SDK, client-side charging, or entitlement writes. */
(function () {
  'use strict';
  const PAYMENT = {paid:'결제 완료',partially_refunded:'일부 환불',refunded:'환불 완료',failed:'결제 실패'};
  const REQUEST = {requested:'접수',processing:'확인 중',resolved:'처리 완료',rejected:'처리 결과 안내'};
  const REASON = {unused:'사용하지 않았어요',not_needed:'이용 계획이 바뀌었어요',duplicate:'중복 결제 확인',service_issue:'서비스 이용 문제',other:'기타 문의'};
  const amount = n => Number(n).toLocaleString('ko-KR') + '원';
  function element(tag,text,cls) { const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e; }
  function button(text,click) {const e=element('button',text);e.type='button';e.addEventListener('click',click);return e;}
  function errorText(e) {
    if(/confirmed account|JWT|token|session|authentication/i.test(e?.message||''))return '다시 로그인한 뒤 확인해 주세요.';
    if(/payment unavailable|payment not refundable/.test(e?.message||''))return '환불 요청이 가능한 본인 결제인지 확인해 주세요.';
    return '요청 결과를 확인하지 못했습니다. 새로고침으로 상태를 확인하거나 고객센터로 문의해 주세요.';
  }
  function mount(root,C,admin=false) {
    let userId=null,version=0,busy=false,latest=null;
    const status=element('p','로그인하면 확인할 수 있습니다.','msg'); status.setAttribute('role','status');
    const content=element('div',undefined,'billing-management-content');
    const refresh=button('결제 상태 새로고침',()=>load(userId)); refresh.hidden=true;
    const actions=element('div',undefined,'row');actions.append(refresh);
    root.append(status,content,actions);
    // Clear rendered private records on cross-tab logout or account switching.
    // Do not start an async Supabase call inside the auth callback.
    C.loadSdk().then(()=>C.sb().auth.onAuthStateChange((_event,session)=>{
      if(userId&&session?.user?.id!==userId)reset();
    })).catch(()=>reset());
    const sessionCheck=async(id)=>{const {data,error}=await C.sb().auth.getSession();if(error||data?.session?.user?.id!==id)throw Error('session changed');};
    async function rpc(name,args,id) {
      await sessionCheck(id);
      const {data,error}=await C.sb().rpc(name,args);
      if(error)throw error;
      await sessionCheck(id);
      return data;
    }
    function reset() {++version;userId=null;latest=null;busy=false;content.replaceChildren();refresh.hidden=true;refresh.disabled=false;status.textContent='로그인하면 확인할 수 있습니다.';}
    function paint(data) {
      latest=data;content.replaceChildren();
      if(admin){
        if(!Array.isArray(data))throw Error('invalid billing response');
        if(!data.length){content.append(element('p','접수된 환불 요청이 없습니다.','muted'));return;}
        for(const r of data){
          const item=element('article',undefined,'billing-record');
          item.append(element('strong',r.email||'탈퇴한 계정'),element('p',(REQUEST[r.status]||'확인 필요')+' · '+C.kst(r.created_at)),
            element('p',REASON[r.reason]||'문의'),element('p','결제 '+amount(r.amount)+' · 환불 '+amount(r.refunded_amount)),element('p',r.order_id,'billing-order'));
          if(r.runtime_supported&&window.MOADOOM_BILLING_LIVE?.enabled===true)item.append(button('환불 검토·실행',()=>operatorRefund(item,r)));
          content.append(item);
        }
        return;
      }
      if(data?.schema_version!==1||!Array.isArray(data.payments)||!Array.isArray(data.refund_requests))throw Error('invalid billing response');
      const s=data.subscription||{};
      const summary=element('div',undefined,'billing-summary');
      const label=s.status==='none'?'유료 구독 없음':s.status==='ended'?'구독 종료':s.cancel_at_period_end?'해지 예약됨':s.status==='past_due'?'결제 확인 필요':'구독 이용 중';
      summary.append(element('strong',label));
      if(data.processing)summary.append(element('p','결제 처리 결과를 확인하고 있습니다. 새 결제를 시도하지 말고 상태를 새로고침해 주세요.'));
      else if(data.runtime_status==='past_due')summary.append(element('p','결제가 승인되지 않아 자동 재청구를 중단했습니다. 카드사에 확인하거나 고객센터로 문의해 주세요. 기존에 결제한 이용기간과 별도 지급 이용권은 유지됩니다.'));
      if(s.period_end&&s.status!=='ended')summary.append(element('p','이용기간 종료: '+C.kst(s.period_end)+' (한국 시간)'));
      if(s.cancel_at_period_end)summary.append(element('p','다음 자동결제를 중단하도록 해지 예약됐습니다. 남은 이용기간은 유지됩니다.'));
      if(data.payments_enabled!==true)summary.append(element('p','현재 새 결제는 받지 않습니다. 기존 무료체험·이용권은 그대로 유지됩니다.','muted'));
      if(s.can_cancel)summary.append(button('정기결제 해지',()=>confirmCancellation(s)));
      content.append(summary,element('h3','결제내역'));
      if(!data.payments.length)content.append(element('p','결제내역이 없습니다. 무료체험에는 카드대금이 청구되지 않습니다.','muted'));
      for(const p of data.payments){
        const item=element('article',undefined,'billing-record');
        item.append(element('strong',amount(p.amount)+' · '+(PAYMENT[p.status]||'확인 필요')),
          element('p',C.kst(p.paid_at||p.created_at)+' (한국 시간)'));
        if(p.refunded_amount)item.append(element('p','환불 금액 '+amount(p.refunded_amount)));
        item.append(element('p',p.order_id,'billing-order'));
        if(p.can_request_refund)item.append(button('환불 요청',()=>refundForm(item,p)));
        content.append(item);
      }
      if(data.refund_requests.length){
        content.append(element('h3','환불 요청 현황'));
        for(const r of data.refund_requests)content.append(element('p',(REQUEST[r.status]||'확인 필요')+' · '+(REASON[r.reason]||'문의')+' · '+C.kst(r.created_at)));
      }
    }
    async function load(id) {
      if(!id){reset();return;}
      if(busy&&id===userId)return;
      const ticket=++version;userId=id;busy=true;latest=null;
      refresh.hidden=false;refresh.disabled=true;content.replaceChildren();status.textContent='결제 상태를 확인하고 있습니다.';
      try {const data=await rpc(admin?'moadoom_admin_billing_refunds':'moadoom_my_billing',undefined,id);if(ticket!==version)return;paint(data);status.textContent='';
        if(admin){
          const health=await rpc('moadoom_admin_pay_health',undefined,id);if(ticket!==version)return;
          const panel=element('section',undefined,'billing-summary');panel.append(element('h3','결제 운영 상태'));
          for(const m of health.modes||[])panel.append(element('p',(m.mode==='live'?'실결제':'테스트')+' · 신규 결제 '+(m.enabled?'허용':'잠금')+' · 자동갱신 '+(m.renewals_enabled?'허용':'중단')+' · 작업 확인 '+(m.worker_stale?(m.enabled?'15분 이상 응답 없음 — 점검 필요':'미가동'):'정상')+' · '+C.kst(m.last_worker_at)));
          panel.append(element('p','처리 대기 '+health.waiting+'건 · 확인 필요 '+health.attention+'건 · 실패 '+health.failed+'건 · 환불 요청 '+health.refund_requests+'건'),element('p','실패·장기 미확인 건은 상점관리자와 원장을 대조하세요. 중복 주문을 만들지 마세요. 이 화면은 새로고침 시 조회되며 별도 경고 이메일은 발송하지 않습니다.'));
          content.append(panel);
        }
      }
      catch(e){if(ticket===version){content.replaceChildren();status.textContent=errorText(e);}}
      finally{if(ticket===version){busy=false;refresh.disabled=false;}}
    }
    async function mutate(name,args,success) {
      if(!userId||busy)return;
      const id=userId,ticket=version;busy=true;refresh.disabled=true;
      content.querySelectorAll('button,select').forEach(e=>{e.disabled=true;});status.textContent='요청을 처리하고 있습니다.';
      try {const data=await rpc(name,args,id);if(ticket!==version)return;paint(data.billing||data);status.textContent=success;}
      catch(e){if(ticket===version){content.replaceChildren();latest=null;status.textContent=errorText(e);}}
      finally{if(ticket===version){busy=false;refresh.disabled=false;}}
    }
    function confirmCancellation(s) {
      if(busy)return;
      const box=element('div',undefined,'billing-confirm');box.setAttribute('role','group');box.setAttribute('aria-label','구독 해지 확인');
      box.append(element('p',C.kst(s.period_end)+'까지 이용하고 다음 결제를 중단할까요? 이번 결제 환불은 별도로 요청할 수 있습니다.'));
      const yes=button('해지 예약하기',()=>mutate('moadoom_cancel_billing',undefined,'해지 예약을 반영했습니다. 남은 이용기간은 유지됩니다.'));
      const no=button('계속 이용하기',()=>paint(latest));box.append(yes,no);content.replaceChildren(box);yes.focus();
    }
    function refundForm(item,p) {
      if(busy)return;
      const box=element('form',undefined,'billing-confirm');
      const label=element('label','환불 요청 사유');const select=element('select');select.setAttribute('aria-label','환불 요청 사유');
      for(const [value,text] of Object.entries(REASON)){const option=element('option',text);option.value=value;select.append(option);}
      label.append(select);box.append(label,element('p','요청을 접수한 뒤 이용내역과 환불 기준을 확인합니다. 접수만으로 환불이 완료되지는 않습니다.','muted'));
      const submit=element('button','환불 요청 접수');submit.type='submit';box.append(submit,button('닫기',()=>paint(latest)));
      box.addEventListener('submit',ev=>{ev.preventDefault();mutate('moadoom_request_billing_refund',{payment:p.id,reason_code:select.value},'환불 요청을 접수했습니다. 담당자가 확인 후 안내합니다.');});
      item.replaceChildren(box);select.focus();
    }
    function operatorRefund(item,r){
      if(busy||!admin)return;
      const form=element('form',undefined,'billing-confirm');const label=element('label','확인한 환불 금액 (원)');const input=element('input');
      input.type='number';input.min='1';input.max=String(r.amount-r.refunded_amount);input.step='1';input.required=true;input.setAttribute('aria-label','확인한 환불 금액');label.append(input);
      form.append(element('p','결제일·이용내역·환불 기준을 검토한 뒤 금액을 입력하세요. 현재 이용기간을 환불하면 해당 유료 이용기간이 종료되고 다음 결제가 중단됩니다. 무료·별도 지급 이용권은 유지됩니다.'),label);
      const review=element('button','금액 확인');review.type='submit';form.append(review,button('닫기',()=>paint(latest)));
      form.addEventListener('submit',ev=>{ev.preventDefault();const value=Number(input.value);if(!Number.isInteger(value)||value<1||value>r.amount-r.refunded_amount)return;
        form.replaceChildren(element('p',r.order_id+' 주문에서 '+amount(value)+'을 토스를 통해 실제 환불합니다.'),button('실제 환불 실행',async()=>{
          if(busy)return;const id=userId,ticket=version;busy=true;refresh.disabled=true;form.querySelectorAll('button').forEach(b=>b.disabled=true);status.textContent='토스의 환불 결과를 확인하고 있습니다.';
          try{
            await sessionCheck(id);const session=(await C.sb().auth.getSession()).data.session;
            const res=await fetch('https://fhdushntttxbfwkxylhz.supabase.co/functions/v1/moadoom-billing',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token,apikey:window.MOADOOM_CENTRAL.publishableKey},body:JSON.stringify({action:'refund',expectedMode:'live',paymentId:r.payment_id,requestId:r.id,amount:value})});
            const result=await res.json();if(!res.ok)throw Error('refund result pending');await sessionCheck(id);if(ticket!==version)return;
            paint(await rpc('moadoom_admin_billing_refunds',undefined,id));status.textContent=result.refundResult?.refunded?'토스에서 확인한 환불을 반영했습니다.':'처리 결과 확인 중입니다. 새 금액으로 다시 요청하지 말고 상태를 새로고침해 주세요.';
          }catch(e){if(ticket===version){content.replaceChildren();status.textContent=errorText(e);}}
          finally{if(ticket===version){busy=false;refresh.disabled=false;}}
        }),button('금액 다시 입력',()=>operatorRefund(item,r)));
      });item.replaceChildren(form);input.focus();
    }
    return {load,reset};
  }
  window.MoadoomBillingManagement={mount};
})();
