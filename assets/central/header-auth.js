/* Header status is presentation only; every protected action checks server auth. */
(function () {
  'use strict';
  const root=document.querySelector('[data-auth-nav]');
  if(!root)return;
  const C=window.MoadoomCentral,login=root.querySelector('[data-auth-login]'),signup=root.querySelector('[data-auth-signup]'),account=root.querySelector('[data-auth-account]'),logout=root.querySelector('[data-auth-logout]'),state=root.querySelector('[data-auth-state]');
  let busy=false;
  function paint(session){
    const signed=!!session?.user;
    login.hidden=signed;signup.hidden=signed;logout.hidden=!signed;
    if(account)account.hidden=!signed;
    state.textContent=signed?'로그인됨':'';
    root.setAttribute('aria-busy','false');
  }
  logout.addEventListener('click',async()=>{
    if(busy)return;busy=true;logout.disabled=true;
    try{
      const {error}=await C.sb().auth.signOut({scope:'local'});if(error)throw error;
      for(const key of Object.keys(sessionStorage))if(key.startsWith('moadoom:billing-runtime:'))sessionStorage.removeItem(key);
      paint(null);
      // Refresh protected screens so private member/checkout content is cleared.
      if(document.getElementById('meCard')||document.getElementById('runtimeForm'))location.reload();
      else state.textContent='로그아웃됐습니다';
    }catch{state.textContent='로그아웃하지 못했습니다. 다시 시도해 주세요.';}
    finally{busy=false;logout.disabled=false;}
  });
  if(!C?.configured()){state.textContent='계정 연결 준비 중';return;}
  C.loadSdk().then(async()=>{
    let changed=false;
    C.sb().auth.onAuthStateChange((_event,session)=>{changed=true;paint(session);});
    const {data,error}=await C.sb().auth.getSession();if(error)throw error;
    if(!changed)paint(data?.session);
  }).catch(()=>{state.textContent='로그인 상태 확인 불가';root.setAttribute('aria-busy','false');});
})();
