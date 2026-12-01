/* Review of the provider's TEST card window, without billing-key issuance or charges. */
(function () {
  'use strict';
  const cfg = window.MOADOOM_BILLING || {};
  if (cfg.mode !== 'review') return;
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const callback = {state: params.get('state'), customerKey: params.get('customerKey'),
    returned: params.has('authKey'), failed: params.has('code') || params.has('failed')};
  // Never retain, display or send the one-time authKey to another service.
  params.delete('authKey');
  if (location.search) history.replaceState(null, '', location.pathname + location.hash);
  const storageKey = 'moadoom:billing-window-review:v1';
  const trustedOrigin = location.origin === 'https://nasawon0-beep.github.io'
    || (location.hostname === '127.0.0.1' && location.protocol === 'http:');
  const allowed = trustedOrigin && /^test_ck_[A-Za-z0-9]+$/.test(cfg.clientKey || '') && !cfg.apiBase;
  let busy = false, sdkPromise;
  function message(text, error = false) {
    $('billingMessage').textContent = text;
    $('billingMessage').className = 'msg' + (error ? ' err' : '');
  }
  function clearAttempt() { try { sessionStorage.removeItem(storageKey); } catch (_) {} }
  function loadToss() {
    if (window.TossPayments) return Promise.resolve();
    sdkPromise ||= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://js.tosspayments.com/v2/standard';
      script.referrerPolicy = 'no-referrer';
      script.onload = resolve;
      script.onerror = () => { sdkPromise = null; script.remove(); reject(new Error('카드 등록창을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.')); };
      document.head.appendChild(script);
    });
    return sdkPromise;
  }
  if (!allowed) { message('현재 카드 등록창 테스트를 사용할 수 없습니다.', true); return; }
  $('testConsent').hidden = false;
  $('billingSubmit').disabled = false;
  $('billingSubmit').textContent = '토스 카드 등록창 열기 · 테스트';
  if (callback.returned || callback.failed) {
    let attempt;
    try { attempt = JSON.parse(sessionStorage.getItem(storageKey)); } catch (_) {}
    clearAttempt();
    const valid = attempt && callback.state === attempt.state
      && Date.now() - attempt.createdAt >= 0 && Date.now() - attempt.createdAt < 20 * 60 * 1000;
    if (!valid || (callback.returned && callback.customerKey !== attempt.customerKey)) {
      message('이 브라우저의 테스트 요청을 확인할 수 없습니다. 결제나 구독 신청이 완료된 것은 아닙니다.', true);
    } else if (callback.failed) {
      message('카드 등록창 테스트가 취소되었거나 완료되지 않았습니다. 실제 청구는 없습니다.');
    } else {
      // A browser callback alone is NOT proof of payment or card validation.
      $('billingResult').hidden = false;
      $('resultTitle').textContent = '카드 등록창 테스트 종료';
      $('resultText').textContent = '토스 테스트 화면에서 돌아왔습니다. 결제 승인이나 유료 구독 신청이 완료된 것은 아닙니다. 자동결제용 카드 등록, 실제 청구, 이용권 변경은 진행하지 않았습니다.';
      $('resultOrder').textContent = attempt.customerKey;
      $('testRefund').hidden = true;
      $('resultTitle').focus();
    }
  }
  $('billingForm').addEventListener('submit', async ev => {
    ev.preventDefault();
    if (busy) return;
    if (!$('billingConsent').checked) {
      message('구독 조건과 테스트 안내를 확인해 주세요.', true);
      $('billingConsent').focus(); return;
    }
    busy = true; $('billingSubmit').disabled = true;
    message('토스 테스트 카드 등록창을 여는 중입니다. 실제 청구는 없습니다.');
    try {
      const attempt = {state: crypto.randomUUID(), customerKey: 'review_' + crypto.randomUUID(), createdAt: Date.now()};
      sessionStorage.setItem(storageKey, JSON.stringify(attempt));
      await loadToss();
      const successUrl = new URL(location.pathname, location.origin);
      successUrl.searchParams.set('state', attempt.state);
      const failUrl = new URL(successUrl); failUrl.searchParams.set('failed', '1');
      await window.TossPayments(cfg.clientKey).payment({customerKey: attempt.customerKey})
        .requestBillingAuth({method: 'CARD', successUrl: successUrl.href, failUrl: failUrl.href});
      message('테스트 화면을 닫았습니다. 실제 청구나 구독 변경은 없습니다.');
    } catch (error) {
      clearAttempt();
      const canceled = ['USER_CANCEL', 'PAY_PROCESS_CANCELED'].includes(error.code);
      message(canceled ? '카드 등록창 테스트를 취소했습니다. 실제 청구는 없습니다.'
        : '카드 등록창을 열지 못했습니다. 잠시 후 다시 시도하거나 고객센터로 문의해 주세요.', !canceled);
    } finally { busy = false; $('billingSubmit').disabled = false; }
  });
})();
